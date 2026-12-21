import { ProjectCopyText as SfForwardedCopy, captureProjectCopyParameter as sfForwardedParameter } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { hashCanonicalValue } from "../agent/run/hash";

export type OnlineRoomRoleV1 = "gm" | "player" | "spectator";
export type OnlineRoomCommandKindV1 =
  | "safety.pause"
  | "safety.resume"
  | "scene.open"
  | "clue.reveal"
  | "ending.choose"
  | "gm.narrate"
  | "intent.submit"
  | "rule.action"
  | "human.response"
  | "item.command"
  | "rest.complete"
  | "effects.apply"
  | "effects.choice.propose"
  | "effects.choice.resolve"
  | "campaign.session.start"
  | "campaign.session.complete"
  | "ai.player.run"
  | "ai.gm.act"
  | "ai.gm.narrate"
  | "chat.message"
  | "dice.request"
  | "tabletop.move"
  | "tabletop.fog"
  | "tabletop.layer";

export interface OnlineRoomMemberV1 {
  memberId: string;
  displayName: string;
  role: OnlineRoomRoleV1;
  actorKey: string | null;
  connected: boolean;
  joinedAt: number;
  lastSeenAt: number;
}

export interface OnlineRoomManagementReviewV1 {
  expectedSequence: number;
  requestId: string;
}

export interface OnlineRoomReviewedInviteReceiptV1 {
  inviteId: string;
  role: 'player' | 'spectator';
  actorKey: string | null;
  expiresAt: number;
  inviteStatus: 'active' | 'used' | 'expired' | 'revoked';
  inviteToken: string | null;
}

export type OnlineRoomReviewedInviteSignerV1 = (input: {
  roomId: string;
  releaseHash: string;
  issuerMemberId: string;
  requestId: string;
  role: OnlineRoomReviewedInviteReceiptV1['role'];
  actorKey: string | null;
  expiresAt: number;
}) => Promise<string>;

export interface OnlineRoomCommandV1 {
  protocolVersion: 1;
  roomId: string;
  releaseHash: string;
  requestId: string;
  memberId: string;
  authToken: string;
  expectedSequence: number;
  kind: OnlineRoomCommandKindV1;
  actorKey: string | null;
  payload: unknown;
}

export interface OnlineRoomDomainEventV1 {
  eventType: string;
  publicPayload: unknown;
  gmPrivatePayload?: unknown;
  privatePayloadByMemberId?: Record<string, unknown>;
  resultingStateHash: string;
}

export interface OnlineRoomDomainAdapterV1 {
  listSelectedPlayerCharacterKeys?(): readonly string[];
  apply(input: {
    roomId: string;
    releaseHash: string;
    sequence: number;
    member: OnlineRoomMemberV1;
    /** Credential-free roster snapshot used for actor-seat private routing. */
    members: OnlineRoomMemberV1[];
    command: Omit<OnlineRoomCommandV1, "authToken">;
  }): Promise<OnlineRoomDomainEventV1>;
  project(input: {
    roomId: string;
    releaseHash: string;
    sequence: number;
    member: OnlineRoomMemberV1;
    members: OnlineRoomMemberV1[];
  }): Promise<unknown>;
  /**
   * Durable rooms require both hooks. The checkpoint must contain only the
   * deterministic domain state needed to continue applying room commands.
   */
  exportCheckpoint?(): Promise<unknown>;
  restoreCheckpoint?(checkpoint: unknown): Promise<void>;
}

export interface OnlineRoomVisibleEventV1 {
  sequence: number;
  eventType: string;
  publicPayload: unknown;
  privatePayload: unknown | null;
  resultingStateHash: string;
  createdAt: number;
}

export interface OnlineRoomCommandReceiptV1 {
  requestId: string;
  acceptedSequence: number;
  event: OnlineRoomVisibleEventV1;
  duplicate: boolean;
}

export interface OnlineRoomCommandEvidenceV1 {
  requestId: string;
  acceptedSequence: number;
  eventType: string;
  resultingStateHash: string;
}

export type OnlineRoomSeatSetupModeV1 = 'create' | 'join' | 'resume';

export interface OnlineRoomSeatSetupRequestV1 {
  requestId: string;
  proof: string;
}

export interface OnlineRoomSeatSetupEvidenceV1 {
  requestId: string;
  mode: OnlineRoomSeatSetupModeV1;
  outcome: 'created' | 'joined' | 'resumed';
  memberId: string;
  acceptedCursor: number;
}

interface StoredSeatSetupV1 {
  kind: 'seat-setup';
  evidence: OnlineRoomSeatSetupEvidenceV1;
  proofHash: string;
  inputHash: string;
}

type StoredRoomReceiptV1 = { fingerprint: string; receipt: OnlineRoomCommandReceiptV1 } | StoredSeatSetupV1;

interface StoredRoomEventV1 extends OnlineRoomDomainEventV1 {
  sequence: number;
  createdAt: number;
}

interface StoredMemberV1 extends OnlineRoomMemberV1 {
  tokenHash: string;
  /** Hash of a deployment-authenticated account principal; never projected. */
  principalHash?: string;
  /** Additional account-resume credentials, bounded to avoid snapshot growth. */
  secondaryTokenHashes?: string[];
}

interface StoredInviteV1 {
  inviteId: string;
  tokenHash: string;
  role: Exclude<OnlineRoomRoleV1, 'gm'>;
  actorKey: string | null;
  expiresAt: number;
  remainingUses: number;
  reviewed?: { issuerMemberId: string; fingerprint: string; revokedAt?: number };
}

interface StoredGmTransferV1 {
  transferId: string;
  fromGmMemberId: string;
  targetMemberId: string;
  targetActorKey: string;
  expiresAt: number;
  createdAt: number;
}

export interface OnlineRoomSnapshotV1 {
  schema: "storyforge.online-room-snapshot";
  version: 1;
  revision: number;
  roomId: string;
  releaseHash: string;
  sequence: number;
  members: StoredMemberV1[];
  invites: StoredInviteV1[];
  events: StoredRoomEventV1[];
  receipts: Array<[string, StoredRoomReceiptV1]>;
  rateWindows: Array<[string, number[]]>;
  /** Optional only for reading snapshots created before two-party GM transfer existed. */
  pendingGmTransfer?: StoredGmTransferV1 | null;
  domainCheckpoint: unknown;
  updatedAt: number;
  integrityHash: string;
}

export interface OnlineRoomPersistenceV1 {
  load(roomId: string): Promise<OnlineRoomSnapshotV1 | null>;
  compareAndSwap(input: {
    roomId: string;
    expectedRevision: number | null;
    snapshot: OnlineRoomSnapshotV1;
  }): Promise<boolean>;
}

interface LocalRoomStateV1 {
  revision: number;
  sequence: number;
  members: Map<string, StoredMemberV1>;
  invites: Map<string, StoredInviteV1>;
  events: StoredRoomEventV1[];
  receipts: Map<string, StoredRoomReceiptV1>;
  rateWindows: Map<string, number[]>;
  pendingGmTransfer: StoredGmTransferV1 | null;
}

export class OnlineRoomAuthorityError extends SfNativeDiagnosticError {
  constructor(
    public readonly code: string,
    message: string | SfNativeDiagnosticFragment,
  ) {
    super(message, `[online-room:${code}] `);
    this.name = "OnlineRoomAuthorityError";
  }
}

function fail(code: string, message: string | SfProjectCopyFragment): never {
  throw new OnlineRoomAuthorityError(code, message);
}

function token(): string {
  return `${crypto.randomUUID()}.${crypto.randomUUID()}`;
}

function key(value: unknown, label: string | SfProjectCopyFragment, maximum = 200): string {
  if (typeof value !== "string") fail("protocol", ((sfDetailP0)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP0} 必须是字符串`,{p0:sfDetailP0}))(sfCopyParameter(label)));
  const result = value.trim();
  if (
    !result ||
    result.length > maximum ||
    !/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(result)
  ) {
    fail("protocol", ((sfDetailP02)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP02} 无效`,{p0:sfDetailP02}))(sfCopyParameter(label)));
  }
  return result;
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string {
  if (typeof value !== "string") fail("protocol", ((sfDetailP03)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP03} 必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)));
  const result = value.trim().normalize("NFC");
  if (!result || result.length > maximum) fail("protocol", ((sfDetailP04)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP04} 无效`,{p0:sfDetailP04}))(sfCopyParameter(label)));
  return result;
}

function sha(value: unknown, label: string | SfProjectCopyFragment): string {
  const result = text(value, label, 64);
  if (!/^[0-9a-f]{64}$/.test(result))
    fail("protocol", ((sfDetailP05)=>new SfProjectCopyText("/source_9bba2feb61571f15b5adbcdf",`${sfDetailP05} 必须是 sha256`,{p0:sfDetailP05}))(sfCopyParameter(label)));
  return result;
}

function parseCommand(value: OnlineRoomCommandV1): OnlineRoomCommandV1 {
  if (!value || typeof value !== "object" || Array.isArray(value))
    fail("protocol", new SfProjectCopyText("/source_4102f2b831cdaa7c42dbd9c0","命令必须是对象"));
  const expected = [
    "protocolVersion",
    "roomId",
    "releaseHash",
    "requestId",
    "memberId",
    "authToken",
    "expectedSequence",
    "kind",
    "actorKey",
    "payload",
  ];
  const actual = Object.keys(value);
  if (
    actual.length !== expected.length ||
    actual.some((field) => !expected.includes(field))
  )
    fail("protocol", new SfProjectCopyText("/source_4a67d80653dd6934aff9b4c5","命令字段不在闭集"));
  if (value.protocolVersion !== 1) fail("protocol_version", new SfProjectCopyText("/source_e493a7f07dee5539b66f0dba","协议版本不受支持"));
  const kinds: OnlineRoomCommandKindV1[] = [
    "safety.pause",
    "safety.resume",
    "scene.open",
    "clue.reveal",
    "ending.choose",
    "gm.narrate",
    "intent.submit",
    "rule.action",
    "human.response",
    "item.command",
    "rest.complete",
    "effects.apply",
    "effects.choice.propose",
    "effects.choice.resolve",
    "campaign.session.start",
    "campaign.session.complete",
    "ai.player.run",
    "ai.gm.act",
    "ai.gm.narrate",
    "chat.message",
    "dice.request",
    "tabletop.move",
    "tabletop.fog",
    "tabletop.layer",
  ];
  if (!kinds.includes(value.kind)) fail("protocol", new SfProjectCopyText("/source_f66fe89873604e14747ac859","命令 kind 无效"));
  if (!Number.isInteger(value.expectedSequence) || value.expectedSequence < 0)
    fail("protocol", new SfProjectCopyText("/source_95b1a7d17a85d3b19ff39be1","expectedSequence 无效"));
  const encoded = JSON.stringify(value.payload);
  if (encoded === undefined || encoded.length > 64_000)
    fail("payload_too_large", new SfProjectCopyText("/source_1c18bfaec3c0f3bb94b9526f","命令 payload 超过 64KB"));
  return {
    protocolVersion: 1,
    roomId: key(value.roomId, "roomId"),
    releaseHash: sha(value.releaseHash, "releaseHash"),
    requestId: key(value.requestId, "requestId"),
    memberId: key(value.memberId, "memberId"),
    authToken: text(value.authToken, "authToken", 500),
    expectedSequence: value.expectedSequence,
    kind: value.kind,
    actorKey: value.actorKey == null ? null : key(value.actorKey, "actorKey"),
    payload: structuredClone(value.payload),
  };
}

export function assertOnlineRoomCommandRoleV1(
  member: OnlineRoomMemberV1,
  command: Pick<OnlineRoomCommandV1, 'kind' | 'actorKey'>,
): void {
  if (member.role === "spectator" && command.kind !== "chat.message") {
    fail("forbidden", new SfProjectCopyText("/source_0ec9d1649905dbb325b3cbd9","观战者不能提交游戏命令"));
  }
  if (
    [
      "scene.open", "ending.choose", "gm.narrate", "safety.resume", "effects.apply", "effects.choice.propose",
      "campaign.session.start", "campaign.session.complete",
      "ai.player.run",
      "ai.gm.act",
      "ai.gm.narrate",
    ].includes(
      command.kind,
    ) &&
    member.role !== "gm"
  ) {
    fail("forbidden", new SfProjectCopyText("/source_4df1ec0589ef7807ba805fb9","该命令只允许 GM 提交"));
  }
  if (
    ["tabletop.fog", "tabletop.layer"].includes(command.kind) &&
    member.role !== "gm"
  ) {
    fail("forbidden", new SfProjectCopyText("/source_f9abb2db70aa513ccaea01ea","迷雾和图层命令只允许 GM 提交"));
  }
  if (command.kind === "tabletop.move") {
    if (
      member.role === "player" &&
      (!member.actorKey || command.actorKey !== member.actorKey)
    ) {
      fail("actor_spoof", new SfProjectCopyText("/source_616df706af0d2ff6bff59524","玩家只能移动自己角色的桌面 token"));
    }
    if (member.role !== "gm" && member.role !== "player")
      fail("forbidden", new SfProjectCopyText("/source_ff55bb3dea23b5fce57f7945","桌面移动需要游戏席位"));
  }
  if (["intent.submit", "rule.action", "dice.request"].includes(command.kind)) {
    if (
      member.role === "player" &&
      (!member.actorKey || command.actorKey !== member.actorKey)
    ) {
      fail("actor_spoof", new SfProjectCopyText("/source_3de6acf473128cb90180695b","玩家只能为自己的已分配角色提交命令"));
    }
    if (member.role !== "gm" && member.role !== "player")
      fail("forbidden", new SfProjectCopyText("/source_6df4b2b22028b232e9abe0dc","该命令需要游戏席位"));
  }
  if (command.kind === "human.response") {
    if (member.role !== "player") {
      fail("forbidden", new SfProjectCopyText("/source_5abaa3057679e7b9b5506270","真人角色回应只能由已认证的玩家席位提交"));
    }
    if (!member.actorKey || command.actorKey !== member.actorKey) {
      fail("actor_spoof", new SfProjectCopyText("/source_2915c62b3779530726ab5b93","玩家只能回应自己已分配的角色窗口"));
    }
  }
  if (command.kind === "item.command") {
    if (member.role === "player" && (!member.actorKey || command.actorKey !== member.actorKey)) {
      fail("actor_spoof", new SfProjectCopyText("/source_0e862e3516d2a805392bb77c","玩家只能操作自己角色持有的物品"));
    }
    if (member.role !== "gm" && member.role !== "player") {
      fail("forbidden", new SfProjectCopyText("/source_eae63cb8920728eb8d3cda9d","物品命令需要游戏席位"));
    }
  }
  if (command.kind === "rest.complete") {
    if (member.role !== "gm" || command.actorKey != null) {
      fail("forbidden", new SfProjectCopyText("/source_dd225905d450933fc7b45531","休息结算只能由 GM 提交"));
    }
  }
  if (command.kind === "effects.apply" && command.actorKey != null) {
    fail("protocol", new SfProjectCopyText("/source_306237b3bd6ba47daa50a5ae","GM 提交后果计划不得伪装成玩家角色命令"));
  }
  if (command.kind === "effects.choice.propose" && command.actorKey != null) {
    fail("protocol", new SfProjectCopyText("/source_3b40c6bdcb8512eda21b92a6","GM 提交玩家后果选择不得伪装成玩家角色命令"));
  }
  if (command.kind === "effects.choice.resolve") {
    if (member.role === "player" && (!member.actorKey || command.actorKey !== member.actorKey)) {
      fail("actor_spoof", new SfProjectCopyText("/source_1a735afd1f44fe17853e45d8","玩家只能确认自己角色的后果选择"));
    }
    if (member.role === "gm" && command.actorKey == null) {
      fail("protocol", new SfProjectCopyText("/source_e3391e6c6caf90a0eb336c83","GM 代管纯 AI 席位选择时必须明确角色"));
    }
    if (member.role !== "gm" && member.role !== "player") {
      fail("forbidden", new SfProjectCopyText("/source_46e772ab1174189db71ca57f","后果选择需要已认证的游戏席位"));
    }
  }
  if (
    ["campaign.session.start", "campaign.session.complete", "ai.player.run", "ai.gm.act", "ai.gm.narrate"].includes(command.kind) &&
    command.actorKey != null
  ) {
    fail("protocol", new SfProjectCopyText("/source_b0e6c608ea73b17de73121f1","GM 服务命令不得由客户端绑定或伪装成玩家角色"));
  }
  if (command.kind === "clue.reveal") {
    if (
      member.role === "player" &&
      (!member.actorKey || command.actorKey !== member.actorKey)
    ) {
      fail("actor_spoof", new SfProjectCopyText("/source_7e03f997815555a85a430e00","玩家只能为自己的已分配角色发现线索"));
    }
    if (member.role !== "gm" && member.role !== "player")
      fail("forbidden", new SfProjectCopyText("/source_fde630a8df0453eeb76e1087","线索命令需要游戏席位"));
  }
  if (command.kind === "gm.narrate" && command.actorKey != null)
    fail("protocol", new SfProjectCopyText("/source_ff048046797e997dbbe31deb","GM 叙事不得伪装成玩家角色命令"));
}

function visibleEvent(
  event: StoredRoomEventV1,
  member: OnlineRoomMemberV1,
): OnlineRoomVisibleEventV1 {
  return {
    sequence: event.sequence,
    eventType: event.eventType,
    publicPayload: structuredClone(event.publicPayload),
    privatePayload: structuredClone(
      member.role === "gm"
        ? (event.gmPrivatePayload ?? null)
        : (event.privatePayloadByMemberId?.[member.memberId] ?? null),
    ),
    resultingStateHash: event.resultingStateHash,
    createdAt: event.createdAt,
  };
}

export class AuthoritativeOnlineRoomV1 {
  readonly protocolVersion = 1 as const;
  private revision = 0;
  private sequence = 0;
  private readonly members = new Map<string, StoredMemberV1>();
  private readonly invites = new Map<string, StoredInviteV1>();
  private readonly events: StoredRoomEventV1[] = [];
  private readonly receipts = new Map<string, StoredRoomReceiptV1>();
  private readonly rateWindows = new Map<string, number[]>();
  private pendingGmTransfer: StoredGmTransferV1 | null = null;
  private mutationTail: Promise<void> = Promise.resolve();
  private pendingRollback: {
    local: LocalRoomStateV1;
    domain: unknown;
    originalError: unknown;
  } | null = null;

  private constructor(
    readonly roomId: string,
    readonly releaseHash: string,
    private readonly adapter: OnlineRoomDomainAdapterV1,
    private readonly now: () => number,
    private readonly rateLimit: { commands: number; windowMs: number },
    private readonly persistence?: OnlineRoomPersistenceV1,
  ) {}

  static async create(input: {
    roomId: string;
    releaseHash: string;
    gmDisplayName: string;
    /**
     * Hosted deployments may inject a server-issued, replay-stable credential
     * so a lost create response can be recovered with the same provisioning
     * request. Local/offline callers omit it and receive a fresh random token.
     */
    gmAuthToken?: string;
    /** Hosted identity binding; omitted by local and anonymous rooms. */
    gmPrincipalBinding?: string;
    seatSetup?: OnlineRoomSeatSetupRequestV1;
    adapter: OnlineRoomDomainAdapterV1;
    now?: () => number;
    rateLimit?: { commands: number; windowMs: number };
    persistence?: OnlineRoomPersistenceV1;
  }): Promise<{
    room: AuthoritativeOnlineRoomV1;
    gm: { member: OnlineRoomMemberV1; authToken: string };
  }> {
    assertDurableAdapter(input.adapter, input.persistence);
    const now = input.now ?? (() => Date.now());
    const room = new AuthoritativeOnlineRoomV1(
      key(input.roomId, "roomId"),
      sha(input.releaseHash, "releaseHash"),
      input.adapter,
      now,
      input.rateLimit ?? { commands: 30, windowMs: 10_000 },
      input.persistence,
    );
    const authToken =
      input.gmAuthToken == null
        ? token()
        : text(input.gmAuthToken, "gmAuthToken", 500);
    const member: StoredMemberV1 = {
      memberId: `member.${crypto.randomUUID()}`,
      displayName: text(input.gmDisplayName, "gmDisplayName", 100),
      role: "gm",
      actorKey: null,
      connected: true,
      joinedAt: now(),
      lastSeenAt: now(),
      tokenHash: await hashCanonicalValue(authToken),
      ...(input.gmPrincipalBinding == null
        ? {}
        : {
            principalHash: await hashCanonicalValue(
              text(input.gmPrincipalBinding, "gmPrincipalBinding", 500),
            ),
          }),
    };
    if (input.seatSetup && !member.principalHash) fail('protocol', new SfProjectCopyText('/source_0da07f30670de05e1862dc82', '房间创建回执需要托管账号身份'));
    const creation = await room.prepareSeatSetup(input.seatSetup, 'create', 'created', member, {
      roomId: room.roomId, releaseHash: room.releaseHash, displayName: member.displayName,
    });
    room.commitSeatSetup(creation);
    room.members.set(member.memberId, member);
    await room.persistNewRoom();
    const publicMember = room.publicMember(member);
    return { room, gm: { member: publicMember, authToken } };
  }

  /**
   * Rehydrates the sole GM session using a credential already bound into the
   * durable room snapshot. This is deliberately credential-only: the hosted
   * registry must first authenticate the account and deterministically issue
   * the same opaque credential for the exact original create request.
   */
  async resumeGmWithCredential(authToken: string, seatSetup?: OnlineRoomSeatSetupRequestV1): Promise<{
    member: OnlineRoomMemberV1;
    authToken: string;
    cursor: number;
  }> {
    return this.runMutation(async () => {
      const normalized = text(authToken, "gmAuthToken", 500);
      const presented = await hashCanonicalValue(normalized);
      const gm = [...this.members.values()].find(
        (member) => member.role === "gm",
      );
      if (!gm || gm.tokenHash !== presented)
        fail("unauthorized", new SfProjectCopyText("/source_fd46a5539b0485ff5084cc41","主持凭据不属于该房间"));
      if (seatSetup && (await this.matchSeatSetup(gm, seatSetup))?.mode !== 'create') {
        fail('request_conflict', new SfProjectCopyText('/source_eb63dad32059c410203f0c87', '当前房间未记录这次创建审核'));
      }
      gm.connected = true;
      gm.lastSeenAt = this.now();
      return {
        member: this.publicMember(gm),
        authToken: normalized,
        cursor: this.sequence,
      };
    });
  }

  static async restore(input: {
    roomId: string;
    adapter: OnlineRoomDomainAdapterV1;
    persistence: OnlineRoomPersistenceV1;
    now?: () => number;
    rateLimit?: { commands: number; windowMs: number };
  }): Promise<AuthoritativeOnlineRoomV1> {
    assertDurableAdapter(input.adapter, input.persistence);
    const roomId = key(input.roomId, "roomId");
    const snapshot = await input.persistence.load(roomId);
    if (!snapshot) fail("room_not_found", new SfProjectCopyText("/source_c6e0cfeb9f77e7680015b644","持久化房间不存在"));
    await verifyOnlineRoomSnapshotV1(snapshot, roomId);
    const room = new AuthoritativeOnlineRoomV1(
      snapshot.roomId,
      snapshot.releaseHash,
      input.adapter,
      input.now ?? (() => Date.now()),
      input.rateLimit ?? { commands: 30, windowMs: 10_000 },
      input.persistence,
    );
    room.restoreLocalState({
      revision: snapshot.revision,
      sequence: snapshot.sequence,
      members: new Map(
        snapshot.members.map((member) => [
          member.memberId,
          structuredClone(member),
        ]),
      ),
      invites: new Map(
        snapshot.invites.map((invite) => [
          invite.inviteId,
          structuredClone(invite),
        ]),
      ),
      events: structuredClone(snapshot.events),
      receipts: new Map(structuredClone(snapshot.receipts)),
      rateWindows: new Map(structuredClone(snapshot.rateWindows)),
      pendingGmTransfer: structuredClone(snapshot.pendingGmTransfer ?? null),
    });
    await input.adapter.restoreCheckpoint!(
      structuredClone(snapshot.domainCheckpoint),
    );
    return room;
  }

  async issueInvite(input: {
    gmMemberId: string;
    gmAuthToken: string;
    role: Exclude<OnlineRoomRoleV1, "gm">;
    actorKey?: string | null;
    expiresAt: number;
    maximumUses?: number;
    review?: OnlineRoomManagementReviewV1;
    signReviewedInvite?: OnlineRoomReviewedInviteSignerV1;
    /** Server-only deterministic capability used by matchmaking recovery. */
    stableInvite?: { inviteId: string; inviteToken: string };
  }): Promise<{ inviteId: string; inviteToken: string }> {
    return this.runMutation(async () => {
      const gm = await this.authenticate(input.gmMemberId, input.gmAuthToken);
      if (gm.role !== "gm") fail("forbidden", new SfProjectCopyText("/source_1a9acd6b65b21412ee17f142","只有 GM 可以签发邀请"));
      const actorKey = input.actorKey == null ? null : key(input.actorKey, "actorKey");
      const maximumUses = input.maximumUses ?? 1;
      const reviewed = input.review && {
        issuerMemberId: gm.memberId,
        fingerprint: await hashCanonicalValue({ review: input.review, role: input.role, actorKey, expiresAt: input.expiresAt, maximumUses }),
      };
      const reviewedId = input.review && await this.reviewedInviteId(gm.memberId, input.review.requestId);
      const prior = reviewedId && this.invites.get(reviewedId);
      if (prior && input.review) {
        if (prior.reviewed?.fingerprint !== reviewed?.fingerprint) fail('request_conflict', new SfProjectCopyText('/source_3dcf379be93d5acece930d6a', '邀请请求编号已用于不同的审核内容'));
        const recovered = await this.describeReviewedInvite(prior, gm.memberId, input.review.requestId, input.signReviewedInvite);
        if (!recovered.inviteToken) fail('invite_invalid', new SfProjectCopyText('/source_68dbfb542ea3ea8710e5051b', '原邀请已使用、过期或撤销'));
        return { inviteId: recovered.inviteId, inviteToken: recovered.inviteToken };
      }
      this.assertManagementReview(input.review);
      if (!Number.isFinite(input.expiresAt) || input.expiresAt <= this.now())
        fail("invite", new SfProjectCopyText("/source_05c14ef40ea705f6f91bf4bd","邀请过期时间无效"));
      if (!Number.isInteger(maximumUses) || maximumUses < 1 || maximumUses > 20)
        fail("invite", new SfProjectCopyText("/source_7de534008c3ab739fa29d077","邀请使用次数无效"));
      if (input.role === "player" && !actorKey)
        fail("invite", new SfProjectCopyText("/source_5b2fec8e7ddd86ea95968602","玩家邀请必须绑定角色席位"));
      if (input.role === "spectator" && actorKey)
        fail("invite", new SfProjectCopyText("/source_2529737295d9afbf78194014","观战邀请不能绑定角色"));
      const selectedPlayerKeys = this.adapter.listSelectedPlayerCharacterKeys?.();
      if (actorKey && selectedPlayerKeys && !selectedPlayerKeys.includes(actorKey))
        fail("invite", new SfProjectCopyText('/source_f20e44814f3c716b52ce60f0', "玩家邀请只能绑定当前房间已选角色"));
      if (input.review && (maximumUses !== 1 || input.stableInvite)) fail('invite', new SfProjectCopyText('/source_c50179c62ed27bfa02b90432', '审核邀请必须为单次原生邀请'));
      const stableInvite =
        input.stableInvite == null
          ? null
          : {
              inviteId: key(
                input.stableInvite.inviteId,
                "stableInvite.inviteId",
              ),
              inviteToken: text(
                input.stableInvite.inviteToken,
                "stableInvite.inviteToken",
                500,
              ),
            };
      if (stableInvite) {
        const existing = this.invites.get(stableInvite.inviteId);
        if (existing) {
          const tokenHash = await hashCanonicalValue(stableInvite.inviteToken);
          if (
            existing.tokenHash !== tokenHash ||
            existing.role !== input.role ||
            existing.actorKey !== actorKey ||
            existing.expiresAt !== input.expiresAt
          ) {
            fail("request_conflict", new SfProjectCopyText("/source_101cc5b5843e3cdb5b853c3c","稳定邀请 ID 已被不同邀请占用"));
          }
          return stableInvite;
        }
      }
      if (
        actorKey &&
        [...this.members.values()].some(
          (member) => member.actorKey === actorKey,
        )
      )
        fail("seat_taken", new SfProjectCopyText("/source_8255d187588e3a5663e3e467","角色席位已经占用"));
      const inviteToken = input.review ? await this.signNativeInvite(input.signReviewedInvite, {
        issuerMemberId: gm.memberId, requestId: input.review.requestId, role: input.role, actorKey, expiresAt: input.expiresAt,
      }) : stableInvite?.inviteToken ?? token();
      const invite: StoredInviteV1 = {
        inviteId: reviewedId || stableInvite?.inviteId || `invite.${crypto.randomUUID()}`,
        tokenHash: await hashCanonicalValue(inviteToken),
        role: input.role,
        actorKey,
        expiresAt: input.expiresAt,
        remainingUses: maximumUses,
        ...(reviewed ? { reviewed } : {}),
      };
      this.invites.set(invite.inviteId, invite);
      return { inviteId: invite.inviteId, inviteToken };
    });
  }

  async readReviewedInvite(input: {
    gmMemberId: string;
    gmAuthToken: string;
    requestId: string;
    signReviewedInvite?: OnlineRoomReviewedInviteSignerV1;
  }): Promise<OnlineRoomReviewedInviteReceiptV1 | null> {
    return this.withRoomLock(async () => {
      const latest = await this.readNewerSnapshot();
      const gm = await this.authenticate(input.gmMemberId, input.gmAuthToken, latest?.members);
      if (gm.role !== 'gm') fail('forbidden', new SfProjectCopyText('/source_539a52e74cc240c6d33eb1b0', '只有当前主持人可查询本人签发的审核邀请'));
      const inviteId = await this.reviewedInviteId(gm.memberId, input.requestId);
      const invite = latest ? latest.invites.find(row => row.inviteId === inviteId) : this.invites.get(inviteId);
      if (invite?.reviewed?.issuerMemberId !== gm.memberId) return null;
      return this.describeReviewedInvite(invite, gm.memberId, input.requestId, input.signReviewedInvite);
    });
  }

  private async readNewerSnapshot() {
    const snapshot = await this.persistence?.load(this.roomId);
    if (this.persistence && !snapshot) fail('room_not_found', new SfForwardedCopy('/source_102c568095aed73b0ba1b83e', '在线房间不存在'));
    if (!snapshot || snapshot.revision === this.revision) return undefined;
    await verifyOnlineRoomSnapshotV1(snapshot, this.roomId);
    return snapshot;
  }

  private async reviewedInviteId(issuerMemberId: string, requestId: string) {
    const scope = { roomId: this.roomId, releaseHash: this.releaseHash, issuerMemberId, requestId: key(requestId, 'requestId') };
    return `invite.reviewed.${await hashCanonicalValue(scope)}`;
  }

  private async signNativeInvite(signer: OnlineRoomReviewedInviteSignerV1 | undefined,
    input: Omit<Parameters<OnlineRoomReviewedInviteSignerV1>[0], 'roomId' | 'releaseHash'>): Promise<string> {
    if (!signer) fail('domain_configuration', new SfProjectCopyText('/source_204fc6d927479e0a3456d4a3', '房间服务缺少审核邀请签发器'));
    return text(await signer({ ...input, roomId: this.roomId, releaseHash: this.releaseHash }), 'inviteToken', 500);
  }

  private async describeReviewedInvite(invite: StoredInviteV1, issuerMemberId: string, requestId: string,
    signer?: OnlineRoomReviewedInviteSignerV1): Promise<OnlineRoomReviewedInviteReceiptV1> {
    const { inviteId, role, actorKey, expiresAt } = invite;
    const inviteStatus = invite.reviewed?.revokedAt != null ? 'revoked' : invite.remainingUses === 0 ? 'used'
      : expiresAt <= this.now() ? 'expired' : 'active';
    const inviteToken = inviteStatus === 'active' ? await this.signNativeInvite(signer, { issuerMemberId, requestId, role, actorKey, expiresAt }) : null;
    if (inviteToken && await hashCanonicalValue(inviteToken) !== invite.tokenHash) fail('domain_configuration', new SfProjectCopyText('/source_489e4d07e85428f4dac4170e', '签发器不能恢复原邀请凭据'));
    return { inviteId, role, actorKey, expiresAt, inviteStatus, inviteToken };
  }

  async join(input: {
    inviteId: string;
    inviteToken: string;
    displayName: string;
    /** Hosted account join. Both values must be supplied together. */
    principalBinding?: string;
    memberAuthToken?: string;
    seatSetup?: OnlineRoomSeatSetupRequestV1;
  }): Promise<{
    member: OnlineRoomMemberV1;
    authToken: string;
    cursor: number;
  }> {
    return this.runMutation(async () => {
      if (
        (input.principalBinding == null) !==
        (input.memberAuthToken == null)
      ) {
        fail("protocol", new SfProjectCopyText("/source_821a5f2adb39aa2522fa420e","账号身份绑定和成员凭据必须同时提供"));
      }
      const principalHash =
        input.principalBinding == null
          ? null
          : await hashCanonicalValue(
              text(input.principalBinding, "principalBinding", 500),
            );
      const suppliedAuthToken =
        input.memberAuthToken == null
          ? null
          : text(input.memberAuthToken, "memberAuthToken", 500);
      if (input.seatSetup && !principalHash) fail('protocol', new SfProjectCopyText('/source_370e8ff5874a64f1bf4897f6', '房间加入回执需要托管账号身份'));
      const setupInput = input.seatSetup ? { inviteId: key(input.inviteId, 'inviteId'),
        inviteHash: await hashCanonicalValue(text(input.inviteToken, 'inviteToken', 500)),
        displayName: text(input.displayName, 'displayName', 100) } : null;
      if (principalHash && suppliedAuthToken) {
        const existing = [...this.members.values()].find(
          (member) => member.principalHash === principalHash,
        );
        if (existing) {
          const presented = await hashCanonicalValue(suppliedAuthToken);
          if (!this.memberAcceptsTokenHash(existing, presented)) {
            fail("unauthorized", new SfProjectCopyText("/source_4a766b4e2fb9e18da9a861d1","账号已绑定房间席位，但恢复凭据无效"));
          }
          const setup = await this.prepareSeatSetup(input.seatSetup, 'join', 'resumed', existing, setupInput);
          existing.connected = true;
          existing.lastSeenAt = this.now();
          this.commitSeatSetup(setup);
          return {
            member: this.publicMember(existing),
            authToken: suppliedAuthToken,
            cursor: this.sequence,
          };
        }
      }
      const invite = this.invites.get(key(input.inviteId, "inviteId"));
      if (
        !invite ||
        invite.expiresAt <= this.now() ||
        invite.remainingUses < 1 ||
        invite.tokenHash !==
          (await hashCanonicalValue(
            text(input.inviteToken, "inviteToken", 500),
          ))
      ) {
        fail("invite_invalid", new SfProjectCopyText("/source_d01e652ef5384f4599bb7dbc","邀请不存在、已过期或凭据无效"));
      }
      if (
        invite.actorKey &&
        [...this.members.values()].some(
          (member) => member.actorKey === invite.actorKey,
        )
      ) {
        fail("seat_taken", new SfProjectCopyText("/source_8255d187588e3a5663e3e467","角色席位已经占用"));
      }
      const authToken = suppliedAuthToken ?? token();
      const member: StoredMemberV1 = {
        memberId: `member.${crypto.randomUUID()}`,
        displayName: text(input.displayName, "displayName", 100),
        role: invite.role,
        actorKey: invite.actorKey,
        connected: true,
        joinedAt: this.now(),
        lastSeenAt: this.now(),
        tokenHash: await hashCanonicalValue(authToken),
        ...(principalHash ? { principalHash } : {}),
      };
      const setup = await this.prepareSeatSetup(input.seatSetup, 'join', 'joined', member, setupInput);
      this.commitSeatSetup(setup);
      this.members.set(member.memberId, member);
      invite.remainingUses -= 1;
      const publicMember = this.publicMember(member);
      return { member: publicMember, authToken, cursor: this.sequence };
    });
  }

  /**
   * Server-side account recovery boundary. The caller must authenticate the
   * external account before presenting its principal binding here. No account
   * identifier or credential is ever included in player projections/events.
   */
  async resumeMemberByPrincipal(input: {
    principalBinding: string;
    memberAuthToken: string;
    seatSetup?: OnlineRoomSeatSetupRequestV1;
  }): Promise<{
    member: OnlineRoomMemberV1;
    authToken: string;
    cursor: number;
  }> {
    return this.runMutation(async () => {
      const principalHash = await hashCanonicalValue(
        text(input.principalBinding, "principalBinding", 500),
      );
      const member = [...this.members.values()].find(
        (row) => row.principalHash === principalHash,
      );
      if (!member) fail("room_not_found", new SfProjectCopyText("/source_c158edbdfb67956908772440","账号尚未绑定该房间席位"));
      const authToken = text(input.memberAuthToken, "memberAuthToken", 500);
      const tokenHash = await hashCanonicalValue(authToken);
      const setup = await this.prepareSeatSetup(input.seatSetup, 'resume', 'resumed', member, { memberId: member.memberId });
      if (!this.memberAcceptsTokenHash(member, tokenHash)) {
        const hashes = [...(member.secondaryTokenHashes ?? []), tokenHash];
        member.secondaryTokenHashes = [...new Set(hashes)].slice(-4);
      }
      member.connected = true;
      member.lastSeenAt = this.now();
      this.commitSeatSetup(setup);
      return {
        member: this.publicMember(member),
        authToken,
        cursor: this.sequence,
      };
    });
  }

  private async prepareSeatSetup(request: OnlineRoomSeatSetupRequestV1 | undefined, mode: OnlineRoomSeatSetupModeV1,
    outcome: OnlineRoomSeatSetupEvidenceV1['outcome'], member: StoredMemberV1, input: unknown): Promise<StoredSeatSetupV1 | undefined> {
    if (!request) return undefined;
    const requestId = key(request.requestId, 'requestId');
    const proofHash = await hashCanonicalValue(sha(request.proof, 'setupProof'));
    const inputHash = await hashCanonicalValue(input);
    const stored = this.receipts.get(`setup:${requestId}`);
    if (stored) {
      if (!('kind' in stored) || stored.evidence.memberId !== member.memberId || stored.evidence.mode !== mode ||
        stored.proofHash !== proofHash || stored.inputHash !== inputHash) {
        fail('request_conflict', new SfProjectCopyText('/source_24f4a4f18c3707752845cad0', '房间连接请求编号已用于其他审核或席位'));
      }
      return undefined;
    }
    return { kind: 'seat-setup', evidence: { requestId, mode, outcome, memberId: member.memberId, acceptedCursor: this.sequence }, proofHash, inputHash };
  }

  private commitSeatSetup(receipt?: StoredSeatSetupV1) {
    if (receipt) this.receipts.set(`setup:${receipt.evidence.requestId}`, receipt);
  }

  async readSeatSetupEvidence(input: OnlineRoomSeatSetupRequestV1 & { memberId: string; authToken: string }): Promise<OnlineRoomSeatSetupEvidenceV1 | null> {
    return this.withRoomLock(async () => {
      const latest = await this.readNewerSnapshot();
      const member = await this.authenticate(input.memberId, input.authToken, latest?.members);
      return await this.matchSeatSetup(member, input, latest) ?? null;
    });
  }

  private async matchSeatSetup(member: StoredMemberV1, input: OnlineRoomSeatSetupRequestV1, snapshot?: OnlineRoomSnapshotV1) {
    const receipt = this.readStoredReceipt(`setup:${key(input.requestId, 'requestId')}`, snapshot);
    if (!receipt || !('kind' in receipt) || receipt.evidence.memberId !== member.memberId ||
      receipt.proofHash !== await hashCanonicalValue(sha(input.proof, 'setupProof'))) return undefined;
    return structuredClone(receipt.evidence);
  }

  private readStoredReceipt(id: string, snapshot?: OnlineRoomSnapshotV1) {
    return snapshot ? snapshot.receipts.find(([receiptId]) => receiptId === id)?.[1] : this.receipts.get(id);
  }

  async submit(
    value: OnlineRoomCommandV1,
  ): Promise<OnlineRoomCommandReceiptV1> {
    return this.runMutation(async () => {
      const command = parseCommand(value);
      if (command.roomId !== this.roomId)
        fail("room_mismatch", new SfProjectCopyText("/source_7342904eefa17f2ddefcdaba","命令 roomId 不属于当前房间"));
      if (command.releaseHash !== this.releaseHash)
        fail("release_spoof", new SfProjectCopyText("/source_7a9f79fb5526869bd6cf2e35","命令伪造或使用了过期 ProductRelease"));
      const member = await this.authenticate(
        command.memberId,
        command.authToken,
      );
      assertOnlineRoomCommandRoleV1(member, command);
      const fingerprint = await hashCanonicalValue({
        ...command,
        authToken: undefined,
      });
      const receiptKey = `${member.memberId}\u0000${command.requestId}`;
      const prior = this.receipts.get(receiptKey);
      if (prior) {
        if (!('receipt' in prior) || prior.fingerprint !== fingerprint)
          fail("request_conflict", new SfProjectCopyText("/source_d53c9e55f17c3fb58fd138ed","requestId 已被不同命令使用"));
        return { ...structuredClone(prior.receipt), duplicate: true };
      }
      if (command.expectedSequence !== this.sequence)
        fail("stale_cursor", ((sfDetailP06)=>new SfProjectCopyText("/source_aa0877ffa2946ad7ea36e2aa",`房间已推进到 #${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(this.sequence)));
      this.enforceRateLimit(member.memberId);
      const { authToken: _authToken, ...safeCommand } = command;
      const applied = await this.adapter.apply({
        roomId: this.roomId,
        releaseHash: this.releaseHash,
        sequence: this.sequence + 1,
        member: this.publicMember(member),
        members: [...this.members.values()].map((row) =>
          this.publicMember(row),
        ),
        command: safeCommand,
      });
      if (
        !applied.eventType.trim() ||
        !/^[0-9a-f]{64}$/.test(applied.resultingStateHash)
      ) {
        fail("adapter_invalid", new SfProjectCopyText("/source_14d134a4dc116efe1f2e94a8","领域适配器返回了无效事件或状态哈希"));
      }
      const event: StoredRoomEventV1 = {
        ...structuredClone(applied),
        sequence: this.sequence + 1,
        createdAt: this.now(),
      };
      this.sequence = event.sequence;
      this.events.push(event);
      member.lastSeenAt = this.now();
      const receipt: OnlineRoomCommandReceiptV1 = {
        requestId: command.requestId,
        acceptedSequence: event.sequence,
        event: visibleEvent(event, member),
        duplicate: false,
      };
      this.receipts.set(receiptKey, {
        fingerprint,
        receipt: structuredClone(receipt),
      });
      return receipt;
    });
  }

  async readCommandEvidence(input: { memberId: string; authToken: string; requestId: string }): Promise<OnlineRoomCommandEvidenceV1 | null> {
    return this.withRoomLock(async () => {
      const latest = await this.readNewerSnapshot();
      const member = await this.authenticate(input.memberId, input.authToken, latest?.members);
      const receiptKey = `${member.memberId}\u0000${key(input.requestId, 'requestId')}`;
      const stored = this.readStoredReceipt(receiptKey, latest);
      if (!stored || !('receipt' in stored)) return null;
      const { requestId, acceptedSequence, event } = stored.receipt;
      return { requestId, acceptedSequence, eventType: event.eventType, resultingStateHash: event.resultingStateHash };
    });
  }

  async reconnect(input: {
    memberId: string;
    authToken: string;
    afterSequence: number;
  }): Promise<{
    cursor: number;
    member: OnlineRoomMemberV1;
    events: OnlineRoomVisibleEventV1[];
    projection: unknown;
  }> {
    return this.runMutation(async () => {
      const member = await this.authenticate(input.memberId, input.authToken);
      if (
        !Number.isInteger(input.afterSequence) ||
        input.afterSequence < 0 ||
        input.afterSequence > this.sequence
      ) {
        fail("cursor_invalid", new SfProjectCopyText("/source_fe4ed057244957a70a56e605","重连 cursor 无效"));
      }
      member.connected = true;
      member.lastSeenAt = this.now();
      const publicMember = this.publicMember(member);
      return {
        cursor: this.sequence,
        member: publicMember,
        events: this.events
          .filter((event) => event.sequence > input.afterSequence)
          .map((event) => visibleEvent(event, publicMember)),
        projection: structuredClone(
          await this.adapter.project({
            roomId: this.roomId,
            releaseHash: this.releaseHash,
            sequence: this.sequence,
            member: publicMember,
            members: [...this.members.values()].map((row) =>
              this.publicMember(row),
            ),
          }),
        ),
      };
    });
  }

  async disconnect(memberId: string, authToken: string): Promise<void> {
    return this.runMutation(async () => {
      const member = await this.authenticate(memberId, authToken);
      member.connected = false;
      member.lastSeenAt = this.now();
    });
  }

  listMembersForGm(
    memberId: string,
    authToken: string,
  ): Promise<OnlineRoomMemberV1[]> {
    return this.authenticate(memberId, authToken).then((member) => {
      if (member.role !== "gm")
        fail("forbidden", new SfProjectCopyText("/source_167a235e0efbfad3bc0647ec","只有 GM 可以读取完整房间成员"));
      return [...this.members.values()].map((row) => this.publicMember(row));
    });
  }

  async readRosterForGm(memberId: string, authToken: string) {
    const members = await this.listMembersForGm(memberId, authToken);
    return { members, playerCharacterKeys: this.adapter.listSelectedPlayerCharacterKeys?.() ?? null };
  }

  /**
   * Two-party GM handover. The current GM proposes an online player; only that
   * player's own credential can accept. The former GM then takes the player's
   * actor seat, so the table never gains a vacant or double-controlled PC.
   */
  async proposeGmTransfer(input: {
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
    return this.runMutation(async () => {
      const gm = await this.authenticate(input.gmMemberId, input.gmAuthToken);
      if (gm.role !== "gm") fail("forbidden", new SfProjectCopyText("/source_f76f46a4c833957b72b57c6a","只有当前 GM 可以发起主持移交"));
      this.assertManagementReview(input.review);
      const target = this.members.get(
        key(input.targetMemberId, "targetMemberId"),
      );
      if (
        !target ||
        target.role !== "player" ||
        !target.actorKey ||
        !target.connected
      ) {
        fail("transfer_invalid", new SfProjectCopyText("/source_7fadb183c75ac2c9d2af8115","主持只能移交给当前在线且已绑定角色的玩家"));
      }
      if (
        !Number.isInteger(input.expiresAt) ||
        input.expiresAt <= this.now() ||
        input.expiresAt > this.now() + 10 * 60_000
      ) {
        fail("transfer_invalid", new SfProjectCopyText("/source_d352e5af7da7397f6e8c0481","主持移交有效期必须在未来 10 分钟内"));
      }
      const transfer: StoredGmTransferV1 = {
        transferId: `transfer.${crypto.randomUUID()}`,
        fromGmMemberId: gm.memberId,
        targetMemberId: target.memberId,
        targetActorKey: target.actorKey,
        expiresAt: input.expiresAt,
        createdAt: this.now(),
      };
      this.pendingGmTransfer = transfer;
      const event = await this.appendAuthorityEvent(
        "room.gm-transfer.proposed",
        {
          transferId: transfer.transferId,
          fromDisplayName: gm.displayName,
          targetMemberId: target.memberId,
          targetDisplayName: target.displayName,
          expiresAt: transfer.expiresAt,
        },
        input.review,
      );
      return {
        transferId: transfer.transferId,
        target: this.publicMember(target),
        expiresAt: transfer.expiresAt,
        acceptedSequence: event.sequence,
      };
    });
  }

  async acceptGmTransfer(input: {
    memberId: string;
    authToken: string;
    transferId: string;
    review?: OnlineRoomManagementReviewV1;
  }): Promise<{
    formerGm: OnlineRoomMemberV1;
    gm: OnlineRoomMemberV1;
    acceptedSequence: number;
  }> {
    return this.runMutation(async () => {
      const target = await this.authenticate(input.memberId, input.authToken);
      this.assertManagementReview(input.review);
      const transfer = this.pendingGmTransfer;
      if (
        !transfer ||
        transfer.transferId !== key(input.transferId, "transferId") ||
        transfer.targetMemberId !== target.memberId ||
        transfer.expiresAt <= this.now()
      ) {
        fail("transfer_invalid", new SfProjectCopyText("/source_68fd3488159c37eb799cc088","主持移交不存在、已过期或不属于当前成员"));
      }
      const formerGm = this.members.get(transfer.fromGmMemberId);
      if (
        !formerGm ||
        formerGm.role !== "gm" ||
        target.role !== "player" ||
        target.actorKey !== transfer.targetActorKey
      ) {
        fail("transfer_conflict", new SfProjectCopyText("/source_7c0bd190e9b2f93eb1e24251","主持或目标席位在确认前已经变化"));
      }
      formerGm.role = "player";
      formerGm.actorKey = transfer.targetActorKey;
      formerGm.lastSeenAt = this.now();
      target.role = "gm";
      target.actorKey = null;
      target.lastSeenAt = this.now();
      this.pendingGmTransfer = null;
      // Outstanding invites were issued under the former GM's authority and
      // must not survive the handover.
      for (const [id, invite] of this.invites) {
        if (!invite.reviewed) {
          this.invites.delete(id);
        } else if (invite.remainingUses > 0 && invite.expiresAt > this.now()) {
          invite.remainingUses = 0;
          invite.reviewed.revokedAt = this.now();
        }
      }
      const event = await this.appendAuthorityEvent("room.gm-transferred", {
        transferId: transfer.transferId,
        formerGmDisplayName: formerGm.displayName,
        gmDisplayName: target.displayName,
        transferredActorKey: transfer.targetActorKey,
      }, input.review);
      return {
        formerGm: this.publicMember(formerGm),
        gm: this.publicMember(target),
        acceptedSequence: event.sequence,
      };
    });
  }

  async cancelGmTransfer(input: {
    gmMemberId: string;
    gmAuthToken: string;
    transferId: string;
    review?: OnlineRoomManagementReviewV1;
  }): Promise<{ cancelled: true; acceptedSequence: number }> {
    return this.runMutation(async () => {
      const gm = await this.authenticate(input.gmMemberId, input.gmAuthToken);
      this.assertManagementReview(input.review);
      const transfer = this.pendingGmTransfer;
      if (
        gm.role !== "gm" ||
        !transfer ||
        transfer.fromGmMemberId !== gm.memberId ||
        transfer.transferId !== key(input.transferId, "transferId")
      ) {
        fail("transfer_invalid", new SfProjectCopyText("/source_6eba2ac9ee27b0dab408382e","当前成员不能取消该主持移交"));
      }
      this.pendingGmTransfer = null;
      const event = await this.appendAuthorityEvent(
        "room.gm-transfer.cancelled",
        {
          transferId: transfer.transferId,
        },
        input.review,
      );
      return { cancelled: true, acceptedSequence: event.sequence };
    });
  }

  private async authenticate(
    memberId: string,
    authToken: string,
    storedMembers?: readonly StoredMemberV1[],
  ): Promise<StoredMemberV1> {
    const id = key(memberId, "memberId");
    const member = storedMembers ? storedMembers.find(row => row.memberId === id) : this.members.get(id);
    const presented = await hashCanonicalValue(
      text(authToken, "authToken", 500),
    );
    if (!member || !this.memberAcceptsTokenHash(member, presented))
      fail("unauthorized", new SfProjectCopyText("/source_691594835c1b77dc0f22244c","成员凭据无效"));
    return member;
  }

  private memberAcceptsTokenHash(
    member: StoredMemberV1,
    presented: string,
  ): boolean {
    return (
      member.tokenHash === presented ||
      (member.secondaryTokenHashes ?? []).includes(presented)
    );
  }

  private publicMember(member: StoredMemberV1): OnlineRoomMemberV1 {
    const {
      tokenHash: _tokenHash,
      principalHash: _principalHash,
      secondaryTokenHashes: _secondaryTokenHashes,
      ...publicMember
    } = member;
    return structuredClone(publicMember);
  }

  private enforceRateLimit(memberId: string): void {
    const cutoff = this.now() - this.rateLimit.windowMs;
    const recent = (this.rateWindows.get(memberId) ?? []).filter(
      (timestamp) => timestamp > cutoff,
    );
    if (recent.length >= this.rateLimit.commands)
      fail("rate_limited", new SfProjectCopyText("/source_6467c72f39dd2715b0a1e47e","命令速率超过房间上限"));
    recent.push(this.now());
    this.rateWindows.set(memberId, recent);
  }

  private async runMutation<T>(operation: () => Promise<T>): Promise<T> {
    return this.withRoomLock(async () => {
      const localBackup = this.persistence ? this.captureLocalState() : null;
      const domainBackup = this.persistence ? structuredClone(await this.adapter.exportCheckpoint!()) : null;
      try {
        const result = await operation();
        if (this.persistence) await this.persistExistingRoom();
        return result;
      } catch (error) {
        if (localBackup) {
          this.pendingRollback = { local: localBackup, domain: domainBackup, originalError: error };
          await this.restorePendingRollback();
        }
        throw error;
      }
    });
  }

  private async withRoomLock<T>(operation: () => Promise<T>): Promise<T> {
    let releaseLock!: () => void;
    const previous = this.mutationTail;
    this.mutationTail = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    await previous;
    try {
      // Failed rollback must finish before another operation can observe or
      // persist the partial domain state. One recovery attempt per public call.
      await this.restorePendingRollback();
      return await operation();
    } finally {
      releaseLock();
    }
  }

  private async restorePendingRollback(): Promise<void> {
    const rollback = this.pendingRollback;
    if (!rollback) return;
    const errors: unknown[] = [];
    try { this.restoreLocalState(rollback.local); } catch (error) { errors.push(error); }
    try {
      await this.adapter.restoreCheckpoint!(structuredClone(rollback.domain));
    } catch (error) { errors.push(error); }
    if (errors.length) {
      const message = (error: unknown) => error instanceof Error ? error.message : String(error);
      throw Object.assign(new OnlineRoomAuthorityError(
        "rollback_failed",
        ((sfForwardedP0,sfForwardedP1) => new SfForwardedCopy("/source_2b47c2570c8468003412c4d9",`${sfForwardedP0}；恢复失败：${sfForwardedP1}`,{p0:sfForwardedP0,p1:sfForwardedP1}))(sfForwardedParameter(message(rollback.originalError)),sfForwardedParameter(errors.map(message).join("；"))),
      ), { cause: rollback.originalError, rollbackErrors: errors });
    }
    this.pendingRollback = null;
  }

  private captureLocalState(): LocalRoomStateV1 {
    return {
      revision: this.revision,
      sequence: this.sequence,
      members: new Map(
        [...this.members].map(([id, member]) => [id, structuredClone(member)]),
      ),
      invites: new Map(
        [...this.invites].map(([id, invite]) => [id, structuredClone(invite)]),
      ),
      events: structuredClone(this.events),
      receipts: new Map(structuredClone([...this.receipts])),
      rateWindows: new Map(structuredClone([...this.rateWindows])),
      pendingGmTransfer: structuredClone(this.pendingGmTransfer),
    };
  }

  private restoreLocalState(state: LocalRoomStateV1): void {
    this.revision = state.revision;
    this.sequence = state.sequence;
    replaceMap(this.members, state.members);
    replaceMap(this.invites, state.invites);
    this.events.splice(0, this.events.length, ...structuredClone(state.events));
    replaceMap(this.receipts, state.receipts);
    replaceMap(this.rateWindows, state.rateWindows);
    this.pendingGmTransfer = structuredClone(state.pendingGmTransfer);
  }

  private async persistNewRoom(): Promise<void> {
    if (!this.persistence) return;
    const snapshot = await this.buildSnapshot(1);
    const stored = await this.persistence.compareAndSwap({
      roomId: this.roomId,
      expectedRevision: null,
      snapshot,
    });
    if (!stored) fail("room_conflict", new SfProjectCopyText("/source_b4d1ccce23db0ce46e505f97","房间 ID 已存在"));
    this.revision = 1;
  }

  private async persistExistingRoom(): Promise<void> {
    if (!this.persistence) return;
    const snapshot = await this.buildSnapshot(this.revision + 1);
    const stored = await this.persistence.compareAndSwap({
      roomId: this.roomId,
      expectedRevision: this.revision,
      snapshot,
    });
    if (!stored) fail("persistence_conflict", new SfProjectCopyText("/source_8aaf40e278023939bbbc99de","房间持久化版本冲突，请重新加载"));
    this.revision = snapshot.revision;
  }

  private async buildSnapshot(revision: number): Promise<OnlineRoomSnapshotV1> {
    const payload = {
      schema: "storyforge.online-room-snapshot" as const,
      version: 1 as const,
      revision,
      roomId: this.roomId,
      releaseHash: this.releaseHash,
      sequence: this.sequence,
      members: structuredClone([...this.members.values()]),
      invites: structuredClone([...this.invites.values()]),
      events: structuredClone(this.events),
      receipts: structuredClone([...this.receipts]),
      rateWindows: structuredClone([...this.rateWindows]),
      pendingGmTransfer: structuredClone(this.pendingGmTransfer),
      domainCheckpoint: structuredClone(await this.adapter.exportCheckpoint!()),
      updatedAt: this.now(),
    };
    return { ...payload, integrityHash: await hashCanonicalValue(payload) };
  }

  private assertManagementReview(review?: OnlineRoomManagementReviewV1) {
    if (!review) return;
    key(review.requestId, "requestId");
    if (review.expectedSequence !== this.sequence)
      fail("stale_cursor", ((p0) => new SfForwardedCopy('/source_aa0877ffa2946ad7ea36e2aa', `房间已推进到 #${p0}`, { p0 }))(sfForwardedParameter(this.sequence)));
  }

  private async appendAuthorityEvent(
    eventType: string,
    publicPayload: Record<string, unknown>,
    review?: OnlineRoomManagementReviewV1,
  ): Promise<StoredRoomEventV1> {
    const sequence = this.sequence + 1;
    const resultingStateHash = await hashCanonicalValue({
      roomId: this.roomId,
      releaseHash: this.releaseHash,
      sequence,
      members: [...this.members.values()].map((member) => ({
        memberId: member.memberId,
        role: member.role,
        actorKey: member.actorKey,
      })),
      domainCheckpoint: this.adapter.exportCheckpoint
        ? await this.adapter.exportCheckpoint()
        : null,
    });
    const event: StoredRoomEventV1 = {
      sequence,
      eventType,
      publicPayload: structuredClone(review ? {
        ...publicPayload,
        operationRef: await hashCanonicalValue(review.requestId),
      } : publicPayload),
      gmPrivatePayload: null,
      privatePayloadByMemberId: undefined,
      resultingStateHash,
      createdAt: this.now(),
    };
    this.sequence = sequence;
    this.events.push(event);
    return event;
  }
}

function assertDurableAdapter(
  adapter: OnlineRoomDomainAdapterV1,
  persistence: OnlineRoomPersistenceV1 | undefined,
): void {
  if (
    persistence &&
    (!adapter.exportCheckpoint || !adapter.restoreCheckpoint)
  ) {
    fail(
      "adapter_not_durable",
      new SfProjectCopyText("/source_c5c4bbcf52f38557ab929c4f","持久化房间要求领域适配器实现 checkpoint 导出与恢复"),
    );
  }
}

function replaceMap<K, V>(target: Map<K, V>, source: Map<K, V>): void {
  target.clear();
  for (const [key, value] of source) target.set(key, structuredClone(value));
}

export async function verifyOnlineRoomSnapshotV1(
  snapshot: OnlineRoomSnapshotV1,
  roomId: string,
): Promise<void> {
  if (
    snapshot.schema !== "storyforge.online-room-snapshot" ||
    snapshot.version !== 1 ||
    snapshot.roomId !== roomId ||
    !Number.isInteger(snapshot.revision) ||
    snapshot.revision < 1 ||
    !Number.isInteger(snapshot.sequence) ||
    snapshot.sequence < 0 ||
    !Array.isArray(snapshot.members) ||
    !Array.isArray(snapshot.invites) ||
    !Array.isArray(snapshot.events) ||
    !Array.isArray(snapshot.receipts) ||
    !Array.isArray(snapshot.rateWindows) ||
    !/^[0-9a-f]{64}$/.test(snapshot.integrityHash)
  ) {
    fail("snapshot_invalid", new SfProjectCopyText("/source_4f20e074db0ce5b4f5c519e8","房间快照结构无效"));
  }
  const { integrityHash, ...payload } = snapshot;
  if ((await hashCanonicalValue(payload)) !== integrityHash)
    fail("snapshot_corrupt", new SfProjectCopyText("/source_69a60288c6481fe13d44cac2","房间快照完整性校验失败"));
  sha(snapshot.releaseHash, "releaseHash");
  if (
    snapshot.events.length !== snapshot.sequence ||
    snapshot.events.some((event, index) => event.sequence !== index + 1)
  ) {
    fail("snapshot_corrupt", new SfProjectCopyText("/source_a444be37d40232d6a3051fc3","房间事件序列不连续"));
  }
  const gmMembers = snapshot.members.filter((member) => member.role === "gm");
  const actorKeys = snapshot.members.flatMap((member) =>
    member.actorKey == null ? [] : [member.actorKey],
  );
  if (
    gmMembers.length !== 1 ||
    gmMembers[0].actorKey != null ||
    new Set(actorKeys).size !== actorKeys.length
  ) {
    fail(
      "snapshot_corrupt",
      new SfProjectCopyText("/source_5ebc609f5063a9f9923d0beb","房间必须且只能有一个无角色绑定 GM，玩家角色绑定不得重复"),
    );
  }
  const transfer = snapshot.pendingGmTransfer;
  const setupIds = new Set<string>();
  for (const [id, proof] of snapshot.receipts) {
    if (!('kind' in proof)) continue;
    const { mode, outcome, requestId, memberId, acceptedCursor } = proof.evidence;
    const validOutcome = mode === 'create' ? outcome === 'created' : mode === 'join'
      ? outcome === 'joined' || outcome === 'resumed' : mode === 'resume' && outcome === 'resumed';
    if (proof.kind !== 'seat-setup' || !validOutcome || id !== `setup:${requestId}` || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(requestId) ||
      setupIds.has(id) || !snapshot.members.some(member => member.memberId === memberId && member.principalHash) ||
      !/^[0-9a-f]{64}$/.test(proof.proofHash) || !/^[0-9a-f]{64}$/.test(proof.inputHash) ||
      !Number.isInteger(acceptedCursor) || acceptedCursor < 0 || acceptedCursor > snapshot.sequence) {
      fail('snapshot_corrupt', new SfProjectCopyText('/source_6fd5073498a7d39e0e937d51', '房间连接回执无效'));
    }
    setupIds.add(id);
  }
  for (const invite of snapshot.invites) {
    if (invite.reviewed && (!/^invite\.reviewed\.[0-9a-f]{64}$/.test(invite.inviteId) ||
      !/^[0-9a-f]{64}$/.test(invite.reviewed.fingerprint) || !/^[0-9a-f]{64}$/.test(invite.tokenHash) ||
      !snapshot.members.some(member => member.memberId === invite.reviewed?.issuerMemberId) ||
      !Number.isInteger(invite.expiresAt) || (invite.remainingUses !== 0 && invite.remainingUses !== 1) ||
      (invite.role === 'player' ? typeof invite.actorKey !== 'string' || !invite.actorKey : invite.role !== 'spectator' || invite.actorKey !== null) ||
      (invite.reviewed.revokedAt !== undefined && (!Number.isInteger(invite.reviewed.revokedAt) || invite.remainingUses !== 0)))) {
      fail('snapshot_corrupt', new SfProjectCopyText('/source_d3d89e2a78970f9fbf0e5c76', '审核邀请回执无效'));
    }
  }
  if (transfer != null) {
    const from = snapshot.members.find(
      (member) => member.memberId === transfer.fromGmMemberId,
    );
    const target = snapshot.members.find(
      (member) => member.memberId === transfer.targetMemberId,
    );
    if (
      !/^transfer\.[A-Za-z0-9-]+$/.test(transfer.transferId) ||
      !Number.isInteger(transfer.expiresAt) ||
      !Number.isInteger(transfer.createdAt) ||
      !from ||
      from.role !== "gm" ||
      !target ||
      target.role !== "player" ||
      target.actorKey !== transfer.targetActorKey
    ) {
      fail("snapshot_corrupt", new SfProjectCopyText("/source_b6d542152a8a2e87055f1a3b","待确认主持移交引用无效"));
    }
  }
}
