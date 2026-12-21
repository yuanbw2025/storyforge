import { readServiceMessage } from '../../i18n/service-message'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import type {
  OnlineRoomCommandEvidenceV1,
  OnlineRoomCommandReceiptV1,
  OnlineRoomCommandV1,
  OnlineRoomManagementReviewV1,
  OnlineRoomMemberV1,
  OnlineRoomReviewedInviteReceiptV1,
  OnlineRoomSeatSetupEvidenceV1,
  OnlineRoomSeatSetupRequestV1,
  OnlineRoomVisibleEventV1,
} from "./room-authority";
import type {
  OnlineRoomReconnectResultV1,
  OnlineRoomTransportV1,
} from "./room-client";

export class OnlineRoomTransportErrorV1 extends SfNativeDiagnosticError {
  constructor(
    public readonly code: string,
    message: string | SfNativeDiagnosticFragment,
    public readonly retryable: boolean,
    public readonly status: number | null = null,
  ) {
    super(message, `[online-room-transport:${code}] `);
    this.name = "OnlineRoomTransportErrorV1";
  }
}

interface FetchLikeResponseV1 {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}

type FetchLikeV1 = (
  input: string,
  init: {
    method: "POST";
    headers: Record<string, string>;
    body: string;
    signal: AbortSignal;
  },
) => Promise<FetchLikeResponseV1>;

export interface OnlineRoomCredentialBundleV1 {
  roomId: string;
  releaseHash: string;
  member: OnlineRoomMemberV1;
  authToken: string;
  cursor: number;
}

/**
 * Ephemeral navigation payload produced by an accepted LFG application.
 * It deliberately contains no persistence helpers: the account and invite
 * credentials may only travel through mounted product state until the player
 * explicitly confirms the join.
 */
export interface OnlineRoomJoinHandoffV1 {
  roomId: string;
  releaseHash: string;
  actorKey: string;
  inviteId: string;
  inviteToken: string;
  displayName: string;
  memberAccessToken: string;
  expiresAt: number;
}

export interface OnlineRoomRosterV1 {
  members: OnlineRoomMemberV1[];
  playerCharacterKeys: string[] | null;
}

interface OnlineRoomMemberLookupV1 {
  roomId: string;
  memberId: string;
  authToken: string;
}

export interface HostedOnlineRoomTransportV1 extends OnlineRoomTransportV1 {
  readonly authorityKey?: string;
  createRoom(input: {
    requestId: string;
    roomId: string;
    releaseHash: string;
    selectedCharacterKeys: string[];
    creatorAccessToken: string;
    gmDisplayName: string;
    setupProof?: string;
  }): Promise<OnlineRoomCredentialBundleV1>;
  issueInvite(input: {
    roomId: string;
    gmMemberId: string;
    gmAuthToken: string;
    role: "player" | "spectator";
    actorKey: string | null;
    expiresAt: number;
    maximumUses: number;
    review?: OnlineRoomManagementReviewV1;
  }): Promise<{ inviteId: string; inviteToken: string }>;
  readReviewedInvite?(input: OnlineRoomMemberLookupV1 & { requestId: string }): Promise<OnlineRoomReviewedInviteReceiptV1 | null>;
  readCommandEvidence?(input: OnlineRoomMemberLookupV1 & { requestId: string }): Promise<OnlineRoomCommandEvidenceV1 | null>;
  readSeatSetupEvidence?(input: OnlineRoomMemberLookupV1 & OnlineRoomSeatSetupRequestV1): Promise<OnlineRoomSeatSetupEvidenceV1 | null>;
  joinRoom(input: {
    roomId: string;
    inviteId: string;
    inviteToken: string;
    displayName: string;
  }): Promise<OnlineRoomCredentialBundleV1>;
  joinAuthenticatedRoom(input: {
    requestId: string;
    roomId: string;
    inviteId: string;
    inviteToken: string;
    memberAccessToken: string;
    displayName: string;
    setupProof?: string;
  }): Promise<OnlineRoomCredentialBundleV1>;
  resumeAuthenticatedRoom(input: {
    roomId: string;
    memberAccessToken: string;
    seatSetup?: OnlineRoomSeatSetupRequestV1;
  }): Promise<OnlineRoomCredentialBundleV1>;
  waitForAdvance(input: {
    roomId: string;
    memberId: string;
    authToken: string;
    afterSequence: number;
    timeoutMs: number;
    signal?: AbortSignal;
  }): Promise<{ cursor: number; timedOut: boolean }>;
  listMembers(input: OnlineRoomMemberLookupV1): Promise<OnlineRoomMemberV1[]>;
  listRoster?(input: OnlineRoomMemberLookupV1): Promise<OnlineRoomRosterV1>;
  proposeGmTransfer(input: {
    roomId: string;
    gmMemberId: string;
    gmAuthToken: string;
    targetMemberId: string;
    expiresAt: number;
    review?: OnlineRoomManagementReviewV1;
  }): Promise<{
    transferId: string;
    target: OnlineRoomMemberV1;
    expiresAt: number;
    acceptedSequence: number;
  }>;
  acceptGmTransfer(input: {
    roomId: string;
    memberId: string;
    authToken: string;
    transferId: string;
    review?: OnlineRoomManagementReviewV1;
  }): Promise<{
    formerGm: OnlineRoomMemberV1;
    gm: OnlineRoomMemberV1;
    acceptedSequence: number;
  }>;
  cancelGmTransfer(input: {
    roomId: string;
    gmMemberId: string;
    gmAuthToken: string;
    transferId: string;
    review?: OnlineRoomManagementReviewV1;
  }): Promise<{ cancelled: true; acceptedSequence: number }>;
}

function fail(
  code: string,
  message: string | SfProjectCopyFragment,
  retryable = false,
  status: number | null = null,
): never {
  throw new OnlineRoomTransportErrorV1(code, message, retryable, status);
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    fail("protocol", ((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)));
  return value as Record<string, unknown>;
}

function exactKeys(
  value: Record<string, unknown>,
  expected: string[],
  label: string | SfProjectCopyFragment,
): void {
  const actual = Object.keys(value);
  if (
    actual.length !== expected.length ||
    actual.some((key) => !expected.includes(key))
  ) {
    fail("protocol", ((sfDetailP02)=>new SfProjectCopyText("/source_cd969de5c20c1f5600d04789",`${sfDetailP02} 字段不符合协议`,{p0:sfDetailP02}))(sfCopyParameter(label)));
  }
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum = 0): number {
  if (!Number.isInteger(value) || Number(value) < minimum)
    fail("protocol", ((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)));
  return Number(value);
}

function string(value: unknown, label: string | SfProjectCopyFragment, maximum = 500): string {
  if (typeof value !== "string" || !value.trim() || value.length > maximum)
    fail("protocol", ((sfDetailP04)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP04} 无效`,{p0:sfDetailP04}))(sfCopyParameter(label)));
  return value;
}

function parseMember(value: unknown): OnlineRoomMemberV1 {
  const member = record(value, "member");
  exactKeys(
    member,
    [
      "memberId",
      "displayName",
      "role",
      "actorKey",
      "connected",
      "joinedAt",
      "lastSeenAt",
    ],
    "member",
  );
  if (!["gm", "player", "spectator"].includes(String(member.role)))
    fail("protocol", new SfProjectCopyText("/source_90d629c0b44dfcaef3d48933","member.role 无效"));
  if (typeof member.connected !== "boolean")
    fail("protocol", new SfProjectCopyText("/source_915d80bbdd6afee330ed0f41","member.connected 无效"));
  return {
    memberId: string(member.memberId, "member.memberId", 200),
    displayName: string(member.displayName, "member.displayName", 100),
    role: member.role as OnlineRoomMemberV1["role"],
    actorKey:
      member.actorKey == null
        ? null
        : string(member.actorKey, "member.actorKey", 200),
    connected: member.connected,
    joinedAt: integer(member.joinedAt, "member.joinedAt"),
    lastSeenAt: integer(member.lastSeenAt, "member.lastSeenAt"),
  };
}

function parseVisibleEvent(value: unknown): OnlineRoomVisibleEventV1 {
  const event = record(value, "event");
  exactKeys(
    event,
    [
      "sequence",
      "eventType",
      "publicPayload",
      "privatePayload",
      "resultingStateHash",
      "createdAt",
    ],
    "event",
  );
  const resultingStateHash = string(
    event.resultingStateHash,
    "event.resultingStateHash",
    64,
  );
  if (!/^[0-9a-f]{64}$/.test(resultingStateHash))
    fail("protocol", new SfProjectCopyText("/source_23f30393cdcb9e76995e7378","event.resultingStateHash 不是 sha256"));
  return {
    sequence: integer(event.sequence, "event.sequence", 1),
    eventType: string(event.eventType, "event.eventType", 200),
    publicPayload: structuredClone(event.publicPayload),
    privatePayload: structuredClone(event.privatePayload),
    resultingStateHash,
    createdAt: integer(event.createdAt, "event.createdAt"),
  };
}

function parseReceipt(value: unknown): OnlineRoomCommandReceiptV1 {
  const receipt = record(value, "receipt");
  exactKeys(
    receipt,
    ["requestId", "acceptedSequence", "event", "duplicate"],
    "receipt",
  );
  if (typeof receipt.duplicate !== "boolean")
    fail("protocol", new SfProjectCopyText("/source_3c8fdd9c19e9052c46c80cf2","receipt.duplicate 无效"));
  const event = parseVisibleEvent(receipt.event);
  const acceptedSequence = integer(
    receipt.acceptedSequence,
    "receipt.acceptedSequence",
    1,
  );
  if (acceptedSequence !== event.sequence)
    fail("protocol", new SfProjectCopyText("/source_e37b7f068255cebe2323ffe8","receipt sequence 不一致"));
  return {
    requestId: string(receipt.requestId, "receipt.requestId", 200),
    acceptedSequence,
    event,
    duplicate: receipt.duplicate,
  };
}

function parseReconnect(value: unknown): OnlineRoomReconnectResultV1 {
  const reconnect = record(value, "reconnect");
  exactKeys(
    reconnect,
    ["cursor", "member", "events", "projection"],
    "reconnect",
  );
  const cursor = integer(reconnect.cursor, "reconnect.cursor");
  if (!Array.isArray(reconnect.events))
    fail("protocol", new SfProjectCopyText("/source_2082f302babeba7e50106ead","reconnect.events 必须是数组"));
  const events = reconnect.events.map(parseVisibleEvent);
  if (
    events.some(
      (event, index) =>
        event.sequence > cursor ||
        (index > 0 && event.sequence <= events[index - 1].sequence),
    )
  ) {
    fail("protocol", new SfProjectCopyText("/source_1c6753c08d5810f8edc4c96b","reconnect.events 游标顺序无效"));
  }
  return {
    cursor,
    member: parseMember(reconnect.member),
    events,
    projection: structuredClone(reconnect.projection),
  };
}

function normalizedBaseUrl(baseUrl: string): string {
  const value = baseUrl.trim().replace(/\/+$/, "");
  if (!value || /[?#]/.test(value)) fail("configuration", new SfProjectCopyText("/source_d1e9f8d460a96be1c4cc6340","在线服务地址无效"));
  return value;
}

/**
 * Strict HTTP adapter for the authoritative room API. Credentials are sent in
 * JSON bodies only, never query strings, so reconnects and commands do not
 * leak bearer material through URLs or intermediary access logs.
 */
export class HttpOnlineRoomTransportV1 implements HostedOnlineRoomTransportV1 {
  private readonly baseUrl: string;

  get authorityKey(): string { return this.baseUrl; }

  constructor(input: {
    baseUrl: string;
    fetch?: FetchLikeV1;
    timeoutMs?: number;
  }) {
    this.baseUrl = normalizedBaseUrl(input.baseUrl);
    this.fetchImpl =
      input.fetch ?? (globalThis.fetch as unknown as FetchLikeV1);
    this.timeoutMs = input.timeoutMs ?? 15_000;
    if (typeof this.fetchImpl !== "function")
      fail("configuration", new SfProjectCopyText("/source_dd9383fe613ffb15c5b5acd1","运行环境没有 fetch"));
    if (
      !Number.isInteger(this.timeoutMs) ||
      this.timeoutMs < 100 ||
      this.timeoutMs > 120_000
    ) {
      fail("configuration", new SfProjectCopyText("/source_86d78574d901b8edb89c7ab0","timeoutMs 必须为 100～120000"));
    }
  }

  private readonly fetchImpl: FetchLikeV1;
  private readonly timeoutMs: number;

  async createRoom(input: {
    requestId: string;
    roomId: string;
    releaseHash: string;
    selectedCharacterKeys: string[];
    creatorAccessToken: string;
    gmDisplayName: string;
    setupProof?: string;
  }): Promise<OnlineRoomCredentialBundleV1> {
    const value = record(
      await this.post("/v1/rooms", { protocolVersion: 1, ...input }),
      new SfProjectCopyText("/source_9b63534902ac12a6a8e6fb08","create room"),
    );
    exactKeys(
      value,
      ["roomId", "releaseHash", "member", "authToken", "cursor"],
      new SfProjectCopyText("/source_9b63534902ac12a6a8e6fb08","create room"),
    );
    const releaseHash = string(
      value.releaseHash,
      new SfProjectCopyText("/source_fa23887ad2fa4a5db0cfc8cc","create room.releaseHash"),
      64,
    );
    if (!/^[0-9a-f]{64}$/.test(releaseHash))
      fail("protocol", new SfProjectCopyText("/source_fbe78f72f9d9bed5202e2a31","create room.releaseHash 不是 sha256"));
    return {
      roomId: string(value.roomId, new SfProjectCopyText("/source_d681f2e9c4f3cde735cb380e","create room.roomId"), 200),
      releaseHash,
      member: parseMember(value.member),
      authToken: string(value.authToken, new SfProjectCopyText("/source_e3505e3f3bf8e92d18406942","create room.authToken"), 500),
      cursor: integer(value.cursor, new SfProjectCopyText("/source_868f6c10f82ca422a77f74d8","create room.cursor")),
    };
  }

  async issueInvite(input: {
    roomId: string;
    gmMemberId: string;
    gmAuthToken: string;
    role: "player" | "spectator";
    actorKey: string | null;
    expiresAt: number;
    maximumUses: number;
    review?: OnlineRoomManagementReviewV1;
  }): Promise<{ inviteId: string; inviteToken: string }> {
    const value = record(
      await this.post("/v1/rooms/invites", { protocolVersion: 1, ...input }),
      new SfProjectCopyText("/source_b06d6e771d69ba8f69d69812","room invite"),
    );
    exactKeys(value, ["inviteId", "inviteToken"], new SfProjectCopyText("/source_b06d6e771d69ba8f69d69812","room invite"));
    return {
      inviteId: string(value.inviteId, new SfProjectCopyText("/source_82dda77da11c7c103d4b014d","room invite.inviteId"), 200),
      inviteToken: string(value.inviteToken, new SfProjectCopyText("/source_f29d2c0cb497435711eb2eb1","room invite.inviteToken"), 500),
    };
  }

  async readReviewedInvite(input: OnlineRoomMemberLookupV1 & { requestId: string }): Promise<OnlineRoomReviewedInviteReceiptV1 | null> {
    const responseLabel = new SfProjectCopyText('/source_e9fea51ec4b6ee2ea556a631', 'invitation receipt');
    const response = record(await this.post('/v1/rooms/invites/receipt', { protocolVersion: 1, ...input }), responseLabel);
    exactKeys(response, ['receipt'], responseLabel);
    if (response.receipt === null) return null;
    const receiptLabel = new SfProjectCopyText('/source_7f3a1079b68d5ef5da47233d', 'reviewed invitation');
    const row = record(response.receipt, receiptLabel);
    exactKeys(row, ['inviteId', 'role', 'actorKey', 'expiresAt', 'inviteStatus', 'inviteToken'], receiptLabel);
    const id = string(row.inviteId, sfCopyPath(['', '.inviteId'], [receiptLabel]), 200);
    const { role, inviteStatus } = row;
    if (!/^invite\.reviewed\.[0-9a-f]{64}$/.test(id) || (role !== 'player' && role !== 'spectator') ||
      (inviteStatus !== 'active' && inviteStatus !== 'used' && inviteStatus !== 'expired' && inviteStatus !== 'revoked') ||
      (role === 'spectator' && row.actorKey !== null) || (inviteStatus !== 'active' && row.inviteToken !== null)) {
      fail('protocol', new SfProjectCopyText('/source_d3d89e2a78970f9fbf0e5c76', '审核邀请回执无效'));
    }
    return {
      inviteId: id, role, actorKey: role === 'player' ? string(row.actorKey, sfCopyPath(['', '.actorKey'], [receiptLabel]), 200) : null,
      expiresAt: integer(row.expiresAt, sfCopyPath(['', '.expiresAt'], [receiptLabel]), 1), inviteStatus,
      inviteToken: inviteStatus === 'active' ? string(row.inviteToken, sfCopyPath(['', '.inviteToken'], [receiptLabel]), 500) : null,
    };
  }

  async readCommandEvidence(input: OnlineRoomMemberLookupV1 & { requestId: string }): Promise<OnlineRoomCommandEvidenceV1 | null> {
    const responseLabel = new SfProjectCopyText('/source_014b1adb1149689a62952167', 'room command evidence');
    const response = record(await this.post('/v1/rooms/commands/receipt', { protocolVersion: 1, ...input }), responseLabel);
    exactKeys(response, ['receipt'], responseLabel);
    if (response.receipt === null) return null;
    const receiptLabel = new SfProjectCopyText('/source_40b1b7981e3cd86226ed4758', 'command receipt');
    const row = record(response.receipt, receiptLabel);
    exactKeys(row, ['requestId', 'acceptedSequence', 'eventType', 'resultingStateHash'], receiptLabel);
    const hash = string(row.resultingStateHash, sfCopyPath(['', '.resultingStateHash'], [receiptLabel]), 64);
    if (row.requestId !== input.requestId || !/^[0-9a-f]{64}$/.test(hash)) fail('protocol', new SfProjectCopyText('/source_b797095fa1c1e43cd5973cf9', '命令回执与原请求不一致'));
    return { requestId: input.requestId, acceptedSequence: integer(row.acceptedSequence, sfCopyPath(['', '.acceptedSequence'], [receiptLabel]), 1),
      eventType: string(row.eventType, sfCopyPath(['', '.eventType'], [receiptLabel]), 200), resultingStateHash: hash };
  }

  async readSeatSetupEvidence(input: OnlineRoomMemberLookupV1 & OnlineRoomSeatSetupRequestV1): Promise<OnlineRoomSeatSetupEvidenceV1 | null> {
    const { proof, ...request } = input;
    const responseLabel = new SfProjectCopyText('/source_f153c67711e6f4134423c6b5', 'seat setup evidence');
    const response = record(await this.post('/v1/rooms/session/receipt', { protocolVersion: 1, ...request, setupProof: proof }), responseLabel);
    exactKeys(response, ['receipt'], responseLabel);
    if (response.receipt === null) return null;
    const receiptLabel = new SfProjectCopyText('/source_4a4444911101bac5bbefad35', 'seat setup receipt');
    const row = record(response.receipt, receiptLabel);
    exactKeys(row, ['requestId', 'mode', 'outcome', 'memberId', 'acceptedCursor'], receiptLabel);
    const { mode, outcome } = row;
    const validOutcome = mode === 'create' ? outcome === 'created' : mode === 'join' ? outcome === 'joined' || outcome === 'resumed'
      : mode === 'resume' && outcome === 'resumed';
    if (row.requestId !== input.requestId || row.memberId !== input.memberId || !validOutcome) fail('protocol', new SfProjectCopyText('/source_1bed3983c9bb1d0ecccb2238', '回执与房间连接审核不一致'));
    return { requestId: input.requestId, mode: mode as OnlineRoomSeatSetupEvidenceV1['mode'], outcome: outcome as OnlineRoomSeatSetupEvidenceV1['outcome'],
      memberId: input.memberId, acceptedCursor: integer(row.acceptedCursor, sfCopyPath(['', '.acceptedCursor'], [receiptLabel])) };
  }

  async joinRoom(input: {
    roomId: string;
    inviteId: string;
    inviteToken: string;
    displayName: string;
  }): Promise<OnlineRoomCredentialBundleV1> {
    const value = record(
      await this.post("/v1/rooms/join", { protocolVersion: 1, ...input }),
      new SfProjectCopyText("/source_3dae84e3ca54867a4341dd4b","join room"),
    );
    exactKeys(
      value,
      ["roomId", "releaseHash", "member", "authToken", "cursor"],
      new SfProjectCopyText("/source_3dae84e3ca54867a4341dd4b","join room"),
    );
    const releaseHash = string(value.releaseHash, new SfProjectCopyText("/source_fac2278a805914e56ed6dcb3","join room.releaseHash"), 64);
    if (!/^[0-9a-f]{64}$/.test(releaseHash))
      fail("protocol", new SfProjectCopyText("/source_ed7fb1b2fceae225134106ec","join room.releaseHash 不是 sha256"));
    return {
      roomId: string(value.roomId, new SfProjectCopyText("/source_f083510c29128598a9503a7d","join room.roomId"), 200),
      releaseHash,
      member: parseMember(value.member),
      authToken: string(value.authToken, new SfProjectCopyText("/source_fec2281e41b4645e10ae4e38","join room.authToken"), 500),
      cursor: integer(value.cursor, new SfProjectCopyText("/source_b6d7c95d0595b0f7fe8bd580","join room.cursor")),
    };
  }

  async joinAuthenticatedRoom(input: {
    requestId: string;
    roomId: string;
    inviteId: string;
    inviteToken: string;
    memberAccessToken: string;
    displayName: string;
    setupProof?: string;
  }): Promise<OnlineRoomCredentialBundleV1> {
    return this.parseCredentialBundle(
      await this.post("/v1/rooms/join-account", {
        protocolVersion: 1,
        ...input,
      }),
      new SfProjectCopyText('/source_38df906baf24fb25d4662e0d', "account room join"),
    );
  }

  async resumeAuthenticatedRoom(input: {
    roomId: string;
    memberAccessToken: string;
    seatSetup?: OnlineRoomSeatSetupRequestV1;
  }): Promise<OnlineRoomCredentialBundleV1> {
    const { seatSetup, ...request } = input;
    return this.parseCredentialBundle(
      await this.post("/v1/rooms/session", {
        protocolVersion: 1,
        ...request,
        ...(seatSetup ? { requestId: seatSetup.requestId, setupProof: seatSetup.proof } : {}),
      }),
      new SfProjectCopyText('/source_d0f51654e885dc7e87473736', "account room session"),
    );
  }

  async waitForAdvance(input: {
    roomId: string;
    memberId: string;
    authToken: string;
    afterSequence: number;
    timeoutMs: number;
    signal?: AbortSignal;
  }): Promise<{ cursor: number; timedOut: boolean }> {
    const { signal, ...body } = input;
    const value = record(
      await this.post(
        "/v1/rooms/wait",
        {
          protocolVersion: 1,
          ...body,
        },
        signal,
      ),
      new SfProjectCopyText("/source_3be343ac09baa83ad13325a9","room realtime wait"),
    );
    exactKeys(value, ["cursor", "timedOut"], new SfProjectCopyText("/source_3be343ac09baa83ad13325a9","room realtime wait"));
    if (typeof value.timedOut !== "boolean")
      fail("protocol", new SfProjectCopyText("/source_700a87a91b3f8fec3c70b551","room realtime wait.timedOut 无效"));
    const cursor = integer(value.cursor, new SfProjectCopyText("/source_d9b37fa92cda3a0b9acc7add","room realtime wait.cursor"));
    if (
      cursor < input.afterSequence ||
      (value.timedOut && cursor !== input.afterSequence)
    ) {
      fail("protocol", new SfProjectCopyText("/source_4dcdb38cfb453f04dcac887e","room realtime wait.cursor 与请求不一致"));
    }
    return { cursor, timedOut: value.timedOut };
  }

  async listMembers(input: OnlineRoomMemberLookupV1): Promise<OnlineRoomMemberV1[]> {
    return (await this.loadRoster(input, false)).members;
  }

  listRoster(input: OnlineRoomMemberLookupV1): Promise<OnlineRoomRosterV1> {
    return this.loadRoster(input, true);
  }

  private async loadRoster(input: OnlineRoomMemberLookupV1, includePlayerCharacterKeys: boolean): Promise<OnlineRoomRosterV1> {
    const value = record(
      await this.post("/v1/rooms/members", {
        protocolVersion: 1,
        ...input,
        ...(includePlayerCharacterKeys ? { includePlayerCharacterKeys: true } : {}),
      }),
      new SfProjectCopyText("/source_73684a03c9e8fa0b88149a3a","room members"),
    );
    exactKeys(value, includePlayerCharacterKeys ? ["members", "playerCharacterKeys"] : ["members"], new SfProjectCopyText("/source_73684a03c9e8fa0b88149a3a","room members"));
    if (!Array.isArray(value.members) || value.members.length > 100)
      fail("protocol", new SfProjectCopyText("/source_1b508e8224bd5cc8bf90b606","room members.members 无效"));
    const members = value.members.map(parseMember);
    const memberIds = members.map((member) => member.memberId);
    const actorKeys = members.flatMap((member) =>
      member.actorKey == null ? [] : [member.actorKey],
    );
    if (
      members.filter(
        (member) => member.role === "gm" && member.actorKey == null,
      ).length !== 1 ||
      members.some(
        (member) => (member.role === "player") !== (member.actorKey != null),
      ) ||
      new Set(memberIds).size !== memberIds.length ||
      new Set(actorKeys).size !== actorKeys.length
    ) {
      fail("protocol", new SfProjectCopyText("/source_d8e64b4886bf31b71bc29c9b","room members 成员权限或角色席位不一致"));
    }
    const keys = value.playerCharacterKeys;
    if (keys != null && (!Array.isArray(keys) || keys.length > 20 ||
      keys.some(key => typeof key !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(key)) || new Set(keys).size !== keys.length)) {
      fail("protocol", new SfProjectCopyText('/source_453a110c995b29f5b26568dc', "room members.playerCharacterKeys 无效"));
    }
    return { members, playerCharacterKeys: Array.isArray(keys) ? keys as string[] : null };
  }

  async proposeGmTransfer(input: {
    roomId: string;
    gmMemberId: string;
    gmAuthToken: string;
    targetMemberId: string;
    expiresAt: number;
    review?: OnlineRoomManagementReviewV1;
  }): Promise<{
    transferId: string;
    target: OnlineRoomMemberV1;
    expiresAt: number;
    acceptedSequence: number;
  }> {
    const value = record(
      await this.post("/v1/rooms/gm-transfer", {
        protocolVersion: 1,
        ...input,
      }),
      new SfProjectCopyText("/source_8b416caab6cf929bbf481ccf","gm transfer"),
    );
    exactKeys(
      value,
      ["transferId", "target", "expiresAt", "acceptedSequence"],
      new SfProjectCopyText("/source_8b416caab6cf929bbf481ccf","gm transfer"),
    );
    const transferId = string(value.transferId, new SfProjectCopyText("/source_3845d0bf571e75126fb6dbfc","gm transfer.transferId"), 200);
    const target = parseMember(value.target);
    if (
      !/^transfer\.[A-Za-z0-9-]+$/.test(transferId) ||
      target.role !== "player" ||
      !target.connected ||
      !target.actorKey ||
      target.memberId !== input.targetMemberId ||
      value.expiresAt !== input.expiresAt
    ) {
      fail("protocol", new SfProjectCopyText("/source_c32f699df326216304902906","gm transfer 目标或编号无效"));
    }
    return {
      transferId,
      target,
      expiresAt: integer(value.expiresAt, new SfProjectCopyText("/source_2c9e46c2d7b77b5680af7e98","gm transfer.expiresAt"), 1),
      acceptedSequence: integer(
        value.acceptedSequence,
        new SfProjectCopyText("/source_3049ab97371623dbabab2ff8","gm transfer.acceptedSequence"),
        1,
      ),
    };
  }

  async acceptGmTransfer(input: {
    roomId: string;
    memberId: string;
    authToken: string;
    transferId: string;
    review?: OnlineRoomManagementReviewV1;
  }): Promise<{
    formerGm: OnlineRoomMemberV1;
    gm: OnlineRoomMemberV1;
    acceptedSequence: number;
  }> {
    const value = record(
      await this.post("/v1/rooms/gm-transfer/accept", {
        protocolVersion: 1,
        ...input,
      }),
      new SfProjectCopyText("/source_08ffe966fa010ff1db53a177","accept gm transfer"),
    );
    exactKeys(
      value,
      ["formerGm", "gm", "acceptedSequence"],
      new SfProjectCopyText("/source_08ffe966fa010ff1db53a177","accept gm transfer"),
    );
    const formerGm = parseMember(value.formerGm);
    const gm = parseMember(value.gm);
    if (
      formerGm.role !== "player" ||
      !formerGm.actorKey ||
      gm.role !== "gm" ||
      gm.memberId !== input.memberId ||
      gm.actorKey != null ||
      formerGm.memberId === gm.memberId
    ) {
      fail("protocol", new SfProjectCopyText("/source_686ba2e0044bd296dc5a2dfc","accept gm transfer 成员权限交换无效"));
    }
    return {
      formerGm,
      gm,
      acceptedSequence: integer(
        value.acceptedSequence,
        new SfProjectCopyText("/source_4da9672ab9eef3d2041f1bca","accept gm transfer.acceptedSequence"),
        1,
      ),
    };
  }

  async cancelGmTransfer(input: {
    roomId: string;
    gmMemberId: string;
    gmAuthToken: string;
    transferId: string;
    review?: OnlineRoomManagementReviewV1;
  }): Promise<{ cancelled: true; acceptedSequence: number }> {
    const value = record(
      await this.post("/v1/rooms/gm-transfer/cancel", {
        protocolVersion: 1,
        ...input,
      }),
      new SfProjectCopyText("/source_b3c4e15e93b4b25bc7add8dc","cancel gm transfer"),
    );
    exactKeys(value, ["cancelled", "acceptedSequence"], new SfProjectCopyText("/source_b3c4e15e93b4b25bc7add8dc","cancel gm transfer"));
    if (value.cancelled !== true)
      fail("protocol", new SfProjectCopyText("/source_78b478cfea75e0fb34ffee2d","cancel gm transfer.cancelled 无效"));
    return {
      cancelled: true,
      acceptedSequence: integer(
        value.acceptedSequence,
        new SfProjectCopyText("/source_d87ecb87352eedfd87712098","cancel gm transfer.acceptedSequence"),
        1,
      ),
    };
  }

  submit(command: OnlineRoomCommandV1): Promise<OnlineRoomCommandReceiptV1> {
    return this.post("/v1/rooms/commands", command).then(parseReceipt);
  }

  reconnect(input: {
    roomId: string;
    memberId: string;
    authToken: string;
    afterSequence: number;
  }): Promise<OnlineRoomReconnectResultV1> {
    return this.post("/v1/rooms/reconnect", {
      protocolVersion: 1,
      ...input,
    }).then(parseReconnect);
  }

  async disconnect(input: {
    roomId: string;
    memberId: string;
    authToken: string;
  }): Promise<void> {
    const result = record(
      await this.post("/v1/rooms/disconnect", { protocolVersion: 1, ...input }),
      "disconnect",
    );
    exactKeys(result, ["disconnected"], "disconnect");
    if (result.disconnected !== true) fail("protocol", new SfProjectCopyText("/source_d3992ffc500adc4af3fc34e4","disconnect 回执无效"));
  }

  private parseCredentialBundle(
    value: unknown,
    label: string | SfProjectCopyFragment,
  ): OnlineRoomCredentialBundleV1 {
    const bundle = record(value, label);
    exactKeys(
      bundle,
      ["roomId", "releaseHash", "member", "authToken", "cursor"],
      label,
    );
    const releaseHash = string(bundle.releaseHash, sfCopyPath(["",".releaseHash"],[sfCopyParameter(label)]), 64);
    if (!/^[0-9a-f]{64}$/.test(releaseHash))
      fail("protocol", ((sfDetailP05)=>new SfProjectCopyText("/source_c969cac40b87b0fca5087d66",`${sfDetailP05}.releaseHash 不是 sha256`,{p0:sfDetailP05}))(sfCopyParameter(label)));
    return {
      roomId: string(bundle.roomId, sfCopyPath(["",".roomId"],[sfCopyParameter(label)]), 200),
      releaseHash,
      member: parseMember(bundle.member),
      authToken: string(bundle.authToken, sfCopyPath(["",".authToken"],[sfCopyParameter(label)]), 500),
      cursor: integer(bundle.cursor, sfCopyPath(["",".cursor"],[sfCopyParameter(label)])),
    };
  }

  private async post(
    path: string,
    body: unknown,
    externalSignal?: AbortSignal,
  ): Promise<unknown> {
    const controller = new AbortController();
    const abortFromCaller = () => controller.abort();
    if (externalSignal?.aborted) controller.abort();
    else
      externalSignal?.addEventListener("abort", abortFromCaller, {
        once: true,
      });
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      let payload: unknown;
      try {
        payload = await response.json();
      } catch (error) {
        // A native fetch body is still cancellable after its headers arrive.
        // Preserve timeout/caller-abort classification in the outer catch.
        if (controller.signal.aborted) throw error;
        fail(
          "invalid_response",
          new SfProjectCopyText("/source_2b30b0ca029d535795583f22","在线房间服务返回了非 JSON 响应"),
          response.status >= 500,
          response.status,
        );
      }
      if (!response.ok) {
        const error = record(payload, new SfProjectCopyText("/source_b29ea827089649e3d948d9da","error response"));
        const code =
          typeof error.code === "string" && error.code
            ? error.code
            : `http_${response.status}`;
        const message =
          typeof error.message === "string" && error.message
            ? readServiceMessage(error, error.message)
            : new SfProjectCopyText('/source_0db45c5b179dd719ecad8293', "在线房间请求失败");
        fail(
          code,
          message,
          response.status === 408 ||
            response.status === 429 ||
            response.status >= 500,
          response.status,
        );
      }
      return payload;
    } catch (error) {
      if (externalSignal?.aborted)
        fail("request_aborted", new SfProjectCopyText("/source_ebc5991e7a97f0ecb98d74cf","在线房间请求已取消"), true);
      if (controller.signal.aborted) fail("timeout", new SfProjectCopyText("/source_3c332e11794d3572ac775b97","在线房间请求超时"), true);
      if (error instanceof OnlineRoomTransportErrorV1) throw error;
      fail(
        "transport_unavailable",
        error instanceof Error ? error.message : new SfForwardedCopy("/source_8b92232a280eedf67ef684bc","在线房间服务不可达"),
        true,
      );
    } finally {
      clearTimeout(timeout);
      externalSignal?.removeEventListener("abort", abortFromCaller);
    }
  }
}

export function configuredOnlineRoomTransportV1(): HttpOnlineRoomTransportV1 | null {
  const baseUrl = import.meta.env.VITE_STORYFORGE_ONLINE_SERVICE_URL?.trim();
  return baseUrl ? new HttpOnlineRoomTransportV1({ baseUrl }) : null;
}
