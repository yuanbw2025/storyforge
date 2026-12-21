import { ProjectCopyText as SfForwardedCopy, captureProjectCopyParameter as sfForwardedParameter } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  OnlineRoomCommandKindV1,
  OnlineRoomCommandReceiptV1,
  OnlineRoomCommandV1,
  OnlineRoomMemberV1,
  OnlineRoomVisibleEventV1,
} from "./room-authority";

export type OnlineRoomConnectionStateV1 =
  "offline" | "connecting" | "online" | "recovering" | "error";

export interface OnlineRoomReconnectResultV1 {
  cursor: number;
  member: OnlineRoomMemberV1;
  events: OnlineRoomVisibleEventV1[];
  projection: unknown;
}

export interface OnlineRoomTransportV1 {
  submit(command: OnlineRoomCommandV1): Promise<OnlineRoomCommandReceiptV1>;
  reconnect(input: {
    roomId: string;
    memberId: string;
    authToken: string;
    afterSequence: number;
  }): Promise<OnlineRoomReconnectResultV1>;
  disconnect?(input: {
    roomId: string;
    memberId: string;
    authToken: string;
  }): Promise<void>;
}

export interface OnlineRoomClientProjectionV1 {
  connection: OnlineRoomConnectionStateV1;
  cursor: number;
  member: OnlineRoomMemberV1 | null;
  projection: unknown;
  events: OnlineRoomVisibleEventV1[];
  pendingRequestIds: string[];
  lastErrorCode: string | null;
}

interface PendingCommandV1 {
  command: OnlineRoomCommandV1;
  state: "queued" | "sending";
  exactSequence: boolean;
  beforeFirstSend?: () => void;
  dispatched: boolean;
}

/** A definitive rejection is visible to the caller and is no longer retryable in the outbox. */
export class OnlineRoomCommandRejectedErrorV1 extends SfNativeDiagnosticError {
  constructor(
    public readonly requestId: string,
    public readonly code: "domain_rejected" | "forbidden" | "stale_cursor",
    message: string | SfNativeDiagnosticFragment,
    public readonly cause: unknown,
  ) {
    super(message);
    this.name = "OnlineRoomCommandRejectedErrorV1";
  }
}

function errorCode(error: unknown): string {
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    typeof error.code === "string"
  )
    return error.code;
  return "transport_unavailable";
}

/**
 * Client reliability shell. It never applies optimistic game state: only
 * authority receipts, replay events, and per-viewer projections advance UI.
 */
export class OnlineRoomClientV1 {
  private connection: OnlineRoomConnectionStateV1 = "offline";
  private cursor = 0;
  private projection: unknown = null;
  private member: OnlineRoomMemberV1 | null = null;
  private readonly events: OnlineRoomVisibleEventV1[] = [];
  private readonly pending: PendingCommandV1[] = [];
  private readonly receipts = new Map<string, OnlineRoomCommandReceiptV1>();
  private lastErrorCode: string | null = null;
  private operationTail: Promise<void> = Promise.resolve();

  constructor(
    private readonly identity: {
      roomId: string;
      releaseHash: string;
      memberId: string;
      authToken: string;
      actorKey: string | null;
    },
    private readonly transport: OnlineRoomTransportV1,
  ) {}

  inspect(): OnlineRoomClientProjectionV1 {
    return {
      connection: this.connection,
      cursor: this.cursor,
      member: this.member == null ? null : structuredClone(this.member),
      projection: structuredClone(this.projection),
      events: structuredClone(this.events),
      pendingRequestIds: this.pending.map((item) => item.command.requestId),
      lastErrorCode: this.lastErrorCode,
    };
  }

  readReceipt(requestId: string): OnlineRoomCommandReceiptV1 | null {
    const receipt = this.receipts.get(requestId);
    return receipt ? structuredClone(receipt) : null;
  }

  connect(): Promise<OnlineRoomClientProjectionV1> {
    return this.serial(async () => {
      this.connection = "connecting";
      await this.recoverInternal();
      return this.inspect();
    });
  }

  enqueue(input: {
    kind: OnlineRoomCommandKindV1;
    payload: unknown;
    actorKey?: string | null;
    requestId?: string;
    expectedSequence?: number;
    assertMaySend?: () => void;
  }): Promise<OnlineRoomClientProjectionV1> {
    return this.serial(async () => {
      input.assertMaySend?.();
      const requestId = input.requestId ?? `request.${crypto.randomUUID()}`;
      if (input.expectedSequence !== undefined && input.expectedSequence !== this.cursor) {
        throw new OnlineRoomCommandRejectedErrorV1(requestId, "stale_cursor", new SfForwardedCopy('/source_ee2129a1c15500bbd955d81a', "房间已推进，请复核当前游标再提交。"), null);
      }
      if (this.pending.some((item) => item.command.requestId === requestId)) {
        throw new SfProjectCopyError("/source_a6447148e4241ddf13d15a72", `[online-client:request_conflict] requestId 已在本地 outbox 中`);
      }
      this.pending.push({
        state: "queued",
        exactSequence: input.expectedSequence !== undefined,
        beforeFirstSend: input.assertMaySend,
        dispatched: false,
        command: {
          protocolVersion: 1,
          roomId: this.identity.roomId,
          releaseHash: this.identity.releaseHash,
          requestId,
          memberId: this.identity.memberId,
          authToken: this.identity.authToken,
          expectedSequence: this.cursor,
          kind: input.kind,
          actorKey:
            input.actorKey === undefined
              ? this.identity.actorKey
              : input.actorKey,
          payload: structuredClone(input.payload),
        },
      });
      await this.flushInternal();
      return this.inspect();
    });
  }

  recover(): Promise<OnlineRoomClientProjectionV1> {
    return this.serial(async () => {
      await this.recoverInternal();
      return this.inspect();
    });
  }

  disconnect(): Promise<OnlineRoomClientProjectionV1> {
    return this.serial(async () => {
      try {
        await this.transport.disconnect?.({
          roomId: this.identity.roomId,
          memberId: this.identity.memberId,
          authToken: this.identity.authToken,
        });
      } finally {
        this.connection = "offline";
      }
      return this.inspect();
    });
  }

  private async recoverInternal(): Promise<void> {
    this.connection = "recovering";
    try {
      const recovered = await this.transport.reconnect({
        roomId: this.identity.roomId,
        memberId: this.identity.memberId,
        authToken: this.identity.authToken,
        afterSequence: this.cursor,
      });
      this.acceptRecoveredMember(recovered.member);
      this.consumeEvents(recovered.events);
      if (recovered.cursor !== this.cursor) {
        throw new SfProjectCopyError("/source_f0462c9c4ac904ca7666eacc", "[online-client:cursor_mismatch] 重连响应 cursor 与事件流不一致");
      }
      this.projection = structuredClone(recovered.projection);
      this.connection = "online";
      this.lastErrorCode = null;
      await this.flushInternal();
    } catch (error) {
      this.connection = error instanceof OnlineRoomCommandRejectedErrorV1 ? "online" : "error";
      this.lastErrorCode = errorCode(error);
      throw error;
    }
  }

  private async flushInternal(): Promise<void> {
    if (this.connection !== "online") return;
    while (this.pending.length) {
      const pending = this.pending[0];
      if (!pending.dispatched) {
        try { pending.beforeFirstSend?.(); }
        catch (error) { this.pending.shift(); throw error; }
      }
      pending.state = "sending";
      pending.dispatched = true;
      let accepted = false;
      try {
        const receipt = await this.transport.submit(
          structuredClone(pending.command),
        );
        if (receipt.requestId !== pending.command.requestId || receipt.acceptedSequence !== receipt.event.sequence) {
          throw new SfProjectCopyError('/source_34ad95daf528afc9618848d0', "[online-client:receipt_mismatch] 房间回执与原请求不匹配");
        }
        accepted = true;
        this.receipts.set(receipt.requestId, structuredClone(receipt));
        if (this.receipts.size > 100) this.receipts.delete(this.receipts.keys().next().value!);
        this.consumeEvents([receipt.event]);
        this.pending.shift();
        // A receipt proves the event, while the per-viewer projection remains
        // the authority for UI state. Refresh it immediately instead of asking
        // clients to reduce domain events or display stale secrets/turn state.
        const refreshed = await this.transport.reconnect({
          roomId: this.identity.roomId,
          memberId: this.identity.memberId,
          authToken: this.identity.authToken,
          afterSequence: this.cursor,
        });
        this.acceptRecoveredMember(refreshed.member);
        this.consumeEvents(refreshed.events);
        if (refreshed.cursor !== this.cursor) {
          throw new SfProjectCopyError("/source_9b8d83db474e6db4ff7ebc31", "[online-client:cursor_mismatch] 命令后投影 cursor 与事件流不一致");
        }
        this.projection = structuredClone(refreshed.projection);
        this.lastErrorCode = null;
      } catch (error) {
        pending.state = "queued";
        const code = errorCode(error);
        this.lastErrorCode = code;
        // Only explicit pre-acceptance rejection can leave the outbox. A lost
        // receipt, timeout or failed post-acceptance projection stays recoverable.
        if (!accepted && (code === "domain_rejected" || code === "forbidden" || code === "stale_cursor" && pending.exactSequence)) {
          this.pending.shift();
          this.connection = "online";
          throw new OnlineRoomCommandRejectedErrorV1(
            pending.command.requestId,
            code,
            error instanceof Error ? error.message : ((sfForwardedP0) => new SfForwardedCopy("/source_d67cf18d9e58baa517e06565",`房间拒绝了此命令：${sfForwardedP0}`,{p0:sfForwardedP0}))(sfForwardedParameter(code)),
            error,
          );
        }
        if (!accepted && code === "stale_cursor") {
          const recovered = await this.transport.reconnect({
            roomId: this.identity.roomId,
            memberId: this.identity.memberId,
            authToken: this.identity.authToken,
            afterSequence: this.cursor,
          });
          this.acceptRecoveredMember(recovered.member);
          this.consumeEvents(recovered.events);
          this.projection = structuredClone(recovered.projection);
          pending.command.expectedSequence = this.cursor;
          continue;
        }
        this.connection =
          code === "transport_unavailable" ? "recovering" : "error";
        break;
      }
    }
  }

  private consumeEvents(incoming: OnlineRoomVisibleEventV1[]): void {
    for (const event of [...incoming].sort(
      (left, right) => left.sequence - right.sequence,
    )) {
      if (event.sequence <= this.cursor) continue;
      if (event.sequence !== this.cursor + 1) {
        throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_9d82d640f0de54dd4db91cee", `[online-client:event_gap] 事件从 #${sfErrorP0} 跳到 #${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(this.cursor)}`, `${(event.sequence)}`);
      }
      this.events.push(structuredClone(event));
      this.cursor = event.sequence;
    }
  }

  private acceptRecoveredMember(member: OnlineRoomMemberV1): void {
    if (member.memberId !== this.identity.memberId) {
      throw new SfProjectCopyError("/source_f6c11d2bbee1579cc53d8104", "[online-client:identity_mismatch] 重连返回了其他成员身份");
    }
    if (this.member && (this.member.role !== member.role || this.member.actorKey !== member.actorKey)) {
      for (const event of this.events) event.privatePayload = null;
      this.projection = null;
    }
    this.member = structuredClone(member);
    this.identity.actorKey = member.actorKey;
  }

  private async serial<T>(operation: () => Promise<T>): Promise<T> {
    let release!: () => void;
    const previous = this.operationTail;
    this.operationTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }
}
