import { useEditableDefault } from '../../i18n/project-copy-react'
import { intentReasonText, intentStatusText } from '../../i18n/ttrpg-intent-receipt'
import { useTranslation } from '../../i18n'
import {getProjectCopy as getSfInitialCopy} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { projectUiFailure, projectUiMessageParameter, projectUiMessageText, useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BookOpenText,
  Copy,
  Dices,
  Eye,
  Link2,
  MessageSquareText,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  ScrollText,
  Target,
  Unplug,
  Users,
  Wifi,
} from "lucide-react";
import {
  configuredOnlineRoomTransportV1,
  OnlineRoomTransportErrorV1,
  type HostedOnlineRoomTransportV1,
  type OnlineRoomCredentialBundleV1,
  type OnlineRoomJoinHandoffV1,
} from "../../lib/online/http-transport";
import {
  OnlineRoomClientV1,
  type OnlineRoomClientProjectionV1,
} from "../../lib/online/room-client";
import type { OnlineRoomManagementReviewV1, OnlineRoomMemberV1, OnlineRoomSeatSetupRequestV1 } from "../../lib/online/room-authority";
import { readPendingGmTransfer, type OnlineRoomInvitationAction, type OnlineRoomInvitationResult, type OnlineRoomManagementAction, type OnlineRoomManagementResult } from '../../lib/online/room-management';
import { parseOnlineTtrpgRoomProjectionV1 } from "../../lib/online/ttrpg-projection";
import { hashCanonicalValueInTransactionV1 } from '../../lib/agent/run/hash';
import { registerMountedOnlineRoom, type MountedOnlineRoom, type OnlineRoomSetupMode, type OnlineRoomSetupReview } from '../../lib/online/mounted-room';
import type { WorkspaceScope } from '../../lib/types';
import { StoryForgeMcpOnlineRoom } from '../settings/StoryForgeMcp';
import {
  currentProductPlatformEnvironmentV1,
  productPlatformCapabilityViewV1,
} from "../../lib/product-platform/capability-status";
import TtrpgTabletopSurface from "./TtrpgTabletopSurface";
import { parseTtrpgDiceExpressionV2 } from "../../lib/ttrpg/dice";

function generatedRoomId(): string {
  return `room.${crypto.randomUUID()}`;
}

function displayError(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

export default function TtrpgOnlineRoomPanel(props: {
  releaseHash: string;
  selectedCharacterKeys: string[];
  characterNames: Record<string, string>;
  /** Test/embedded-host seam; production uses the configured HTTP service. */
  transport?: HostedOnlineRoomTransportV1 | null;
  initialHandoff?: OnlineRoomJoinHandoffV1 | null;
  onInitialHandoffConsumed?: () => void;
  publicPresentation?: boolean;
  workspaceScope?: WorkspaceScope;
  sessionId?: number;
}) {
  const { lang } = useTranslation()
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const transport = useMemo(
    () =>
      props.transport === undefined
        ? configuredOnlineRoomTransportV1()
        : props.transport,
    [props.transport],
  );
  const capabilityDecision = productPlatformCapabilityViewV1(lang, 'online-authoritative-room', {
    environment: currentProductPlatformEnvironmentV1(), experimentalProject: false, authorOptIn: false,
    onlineServiceConfigured: Boolean(transport), aiGmBetaGatePassed: false,
  });
  const setupAttempts = useRef(new Map<string, string>());
  const performingRef = useRef(false);
  const latestRoomPort = useRef<Omit<MountedOnlineRoom, 'scope' | 'sessionId' | 'releaseHash' | 'authorityKey'> | null>(null);
  const [onlineBindingKey] = useState(() => crypto.randomUUID());
  const clientRef = useRef<OnlineRoomClientV1 | null>(null);
  const credentialsRef = useRef<OnlineRoomCredentialBundleV1 | null>(null);
  const connectionKeyRef = useRef<string | null>(null);
  const appliedHandoffRef = useRef("");
  const [roomId, setRoomId] = useState(generatedRoomId);
  const [displayName, setDisplayName] = useEditableDefault(sfProjectCopy.text("/source_f6ed44ed7a95b06e53444ad1"));
  const [creatorAccessToken, setCreatorAccessToken] = useState("");
  const [inviteId, setInviteId] = useState("");
  const [inviteToken, setInviteToken] = useState("");
  const [inviteRole, setInviteRole] = useState<"player" | "spectator">(
    "player",
  );
  const [inviteActorKey, setInviteActorKey] = useState(
    props.selectedCharacterKeys[0] ?? "",
  );
  const [issuedInvite, setIssuedInvite] = useState<{
    inviteId: string;
    inviteToken: string;
  } | null>(null);
  const [roomMembers, setRoomMembers] = useState<OnlineRoomMemberV1[]>([]);
  const [roomPlayerCharacterKeys, setRoomPlayerCharacterKeys] = useState<string[] | null>(null);
  const [transferTargetMemberId, setTransferTargetMemberId] = useState("");
  const [incomingGmTransferId, setIncomingGmTransferId] = useState("");
  const [snapshot, setSnapshot] = useState<OnlineRoomClientProjectionV1 | null>(
    null,
  );
  const [chatText, setChatText] = useState("");
  const [diceExpression, setDiceExpression] = useState("1d20");
  const [actionTargetKey, setActionTargetKey] = useState("");
  const [onlineIntentText, setOnlineIntentText] = useState("");
  const [onlineIntentActionKey, setOnlineIntentActionKey] = useState("");
  const [actionDifficulty, setActionDifficulty] = useState("");
  const [situationalModifier, setSituationalModifier] = useState("0");
  const [narrationText, setNarrationText] = useState("");
  const [humanResponseText, setHumanResponseText] = useState("");
  const [humanResponseKind, setHumanResponseKind] = useState<
    "speak" | "act-narratively"
  >("speak");
  const [humanResponseAudience, setHumanResponseAudience] = useState<
    "party" | "gm-only"
  >("party");
  const [clueActorKey, setClueActorKey] = useState(
    props.selectedCharacterKeys[0] ?? "",
  );
  const [selectedOnlineTokenKey, setSelectedOnlineTokenKey] = useState("");
  const [onlineGrantItemKey, setOnlineGrantItemKey] = useState("");
  const [onlineGrantOwnerKey, setOnlineGrantOwnerKey] = useState(
    props.selectedCharacterKeys[0] ?? "",
  );
  const [onlineEffectKind, setOnlineEffectKind] = useState<
    "clock" | "xp" | "relationship" | "resource.gain" | "resource.spend"
  >("clock");
  const [onlineEffectActorKey, setOnlineEffectActorKey] = useState(
    props.selectedCharacterKeys[0] ?? "",
  );
  const [onlineEffectClockKey, setOnlineEffectClockKey] = useState("");
  const [onlineEffectResourceKey, setOnlineEffectResourceKey] = useState("");
  const [onlineEffectAmount, setOnlineEffectAmount] = useState("1");
  const [onlineEffectAudience, setOnlineEffectAudience] = useState<
    "party" | "gm" | "actor"
  >("party");
  const [onlineEffectReason, setOnlineEffectReason] = useEditableDefault(sfProjectCopy.text("/source_2fa04bda1e157ee0e4c3db99"));
  const [onlineEffectRequiresChoice, setOnlineEffectRequiresChoice] = useState(false);
  const [onlineAlternativeEffectKind, setOnlineAlternativeEffectKind] = useState<
    "clock" | "xp" | "relationship" | "resource.gain" | "resource.spend"
  >("xp");
  const [onlineAlternativeEffectAmount, setOnlineAlternativeEffectAmount] = useState("1");
  const [onlineSessionTitle, setOnlineSessionTitle] = useState("");
  const [onlineSessionPublicNote, setOnlineSessionPublicNote] = useState("");
  const [onlineSessionMemory, setOnlineSessionMemory] = useState("");
  const [onlineSessionMemoryAudience, setOnlineSessionMemoryAudience] = useState<
    "party" | "gm-only" | `actor:${string}`
  >("party");
  const [onlineAiPlayerObjective, setOnlineAiPlayerObjective] = useEditableDefault(sfProjectCopy.text("/source_e66a7e41fd341069952c4a1c"));
  const [onlineAiGmObjective, setOnlineAiGmObjective] = useEditableDefault(sfProjectCopy.text("/source_6a9c8cfb53bd25918b75e69d"));
  const [onlineAiGmActorObjective, setOnlineAiGmActorObjective] = useEditableDefault(sfProjectCopy.text("/source_57af79855949240daf5b96ce"));
  const [safetyReason, setSafetyReason] =
    useEditableDefault(sfProjectCopy.text("/source_9837fc4764ad6a3ad21c0647"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useSfProjectMessageState('');
  const diceValidation = useMemo(() => {
    try {
      parseTtrpgDiceExpressionV2(diceExpression);
      return "";
    } catch (cause) {
      return projectUiFailure(cause);
    }
  }, [diceExpression]);
  const diceValidationError = projectUiMessageText(diceValidation, lang);

  useEffect(() => {
    const handoff = props.initialHandoff;
    if (!handoff) return;
    const key = `${handoff.roomId}:${handoff.inviteId}:${handoff.expiresAt}`;
    if (appliedHandoffRef.current === key) return;
    appliedHandoffRef.current = key;
    if (handoff.releaseHash !== props.releaseHash) {
      setError(
        new SfProjectCopyText("/source_1c940a80b855c6ccb704098b", "该招募席位绑定了另一份 ProductRelease，请先下载并从对应发布进入。"),
      );
      return;
    }
    if (handoff.expiresAt <= Date.now()) {
      setError(new SfProjectCopyText("/source_5790020ed6fbbf568302de04", "该招募席位已经过期，请联系主持人重新分配。"));
      return;
    }
    setRoomId(handoff.roomId);
    setInviteId(handoff.inviteId);
    setInviteToken(handoff.inviteToken);
    setDisplayName(handoff.displayName);
    setCreatorAccessToken(handoff.memberAccessToken);
    setInviteActorKey(handoff.actorKey);
    setClueActorKey(handoff.actorKey);
    setError("");
  }, [props.initialHandoff, props.releaseHash, setError, setDisplayName]);

  useEffect(() => {
    const credentials = credentialsRef.current;
    const client = clientRef.current;
    if (
      !transport ||
      !credentials ||
      !client ||
      snapshot?.connection !== "online"
    )
      return;
    const controller = new AbortController();
    let stopped = false;
    void (async () => {
      while (!stopped) {
        try {
          const current = client.inspect();
          const signal = await transport.waitForAdvance({
            roomId: credentials.roomId,
            memberId: credentials.member.memberId,
            authToken: credentials.authToken,
            afterSequence: current.cursor,
            timeoutMs: 10_000,
            signal: controller.signal,
          });
          if (stopped) return;
          if (signal.cursor > current.cursor) {
            setSnapshot(await client.recover());
            setError("");
          }
        } catch (cause) {
          if (stopped || controller.signal.aborted) return;
          const reason = projectUiMessageParameter(cause, displayError(cause));
          setError(new SfProjectCopyText("/source_c24d0e4e75ff0cfb215a23d7", `实时同步暂时中断：${reason}；正在重试。`, {p0: reason}));
          const code =
            cause && typeof cause === "object" && "code" in cause
              ? String(cause.code)
              : "";
          if (["unauthorized", "forbidden", "room_not_found"].includes(code))
            return;
          await new Promise((resolve) => setTimeout(resolve, 1_000));
        }
      }
    })();
    return () => {
      stopped = true;
      controller.abort();
    };
  }, [snapshot?.connection, snapshot?.cursor, transport, setError]);

  const performOperation = async <T,>(operation: () => Promise<T>) => {
    if (performingRef.current) throw new SfProjectCopyError('/source_80aab8cbdb75a2a98f521c61', '在线房间已有操作正在处理。');
    performingRef.current = true;
    setBusy(true);
    setError("");
    try {
      return await operation();
    } catch (cause) {
      setError(projectUiFailure(cause));
      throw cause;
    } finally {
      performingRef.current = false;
      setBusy(false);
    }
  };
  const run = (operation: () => Promise<unknown>) => performOperation(operation).then(() => {}, () => {});
  const connectCredentials = async (
    credentials: OnlineRoomCredentialBundleV1,
  ) => {
    if (credentials.releaseHash !== props.releaseHash) {
      throw new SfProjectCopyError("/source_f7d514a891a06cde59b9d762", "该邀请绑定了另一份 ProductRelease，请从对应发布进入。");
    }
    const client = new OnlineRoomClientV1(
      {
        roomId: credentials.roomId,
        releaseHash: credentials.releaseHash,
        memberId: credentials.member.memberId,
        authToken: credentials.authToken,
        actorKey: credentials.member.actorKey,
      },
      transport!,
    );
    credentialsRef.current = credentials;
    connectionKeyRef.current = crypto.randomUUID();
    clientRef.current = client;
    setRoomId(credentials.roomId);
    setSnapshot(await client.connect());
  };
  const enqueue = async (
    kind: Parameters<OnlineRoomClientV1["enqueue"]>[0]["kind"],
    payload: unknown,
    actorKey?: string | null,
  ) => {
    const client = clientRef.current;
    if (!client) throw new SfProjectCopyError("/source_121d9f5e7a6794342df07fb9", "请先创建或加入在线房间。");
    setSnapshot(await client.enqueue({ kind, payload, actorKey }));
  };

  function readOnlineRoom() {
    const active = clientRef.current?.inspect() ?? null;
    const credentials = credentialsRef.current;
    return { roomId: credentials?.roomId ?? roomId.trim(), connectionKey: connectionKeyRef.current,
      member: active?.member ?? credentials?.member ?? null, snapshot: active };
  }

  function reviewSetup(mode: OnlineRoomSetupMode): OnlineRoomSetupReview {
    const cleanRoomId = roomId.trim();
    const cleanName = displayName.trim();
    const hasAccount = Boolean(creatorAccessToken.trim());
    const selectedCharacterKeys = mode === 'create' ? [...props.selectedCharacterKeys] : [];
    const revision = hashCanonicalValueInTransactionV1({ mode, roomId: cleanRoomId, releaseHash: props.releaseHash,
      account: creatorAccessToken, displayName: mode === 'resume' ? '' : cleanName, selectedCharacterKeys,
      invite: mode === 'join' ? [inviteId.trim(), inviteToken] : null });
    let requestId = setupAttempts.current.get(revision);
    if (!requestId) {
      requestId = `${mode}.${crypto.randomUUID()}`;
      if (setupAttempts.current.size >= 32) setupAttempts.current.delete(setupAttempts.current.keys().next().value!);
      setupAttempts.current.set(revision, requestId);
    }
    const ready = !credentialsRef.current && Boolean(cleanRoomId && hasAccount && (mode === 'resume' || cleanName)
      && (mode !== 'join' || inviteId.trim() && inviteToken) && (mode !== 'create' || selectedCharacterKeys.length));
    return { mode, roomId: cleanRoomId, displayName: mode === 'resume' ? '' : cleanName, releaseHash: props.releaseHash,
      selectedCharacterKeys, ready, revision, requestId };
  }

  async function connectFromForm(review: OnlineRoomSetupReview, assertMaySend?: () => void, setupProof?: string) {
    const current = reviewSetup(review.mode);
    if (!transport || !capabilityDecision.enabled || !current.ready || current.revision !== review.revision || current.requestId !== review.requestId) {
      throw new SfProjectCopyError('/source_ce193dbe601ac2d471ac216c', '在线房间资料已变化，请重新核对。');
    }
    assertMaySend?.();
    const credentials = review.mode === 'create' ? await transport.createRoom({
      requestId: review.requestId, roomId: review.roomId, releaseHash: review.releaseHash,
      selectedCharacterKeys: [...review.selectedCharacterKeys], creatorAccessToken, gmDisplayName: review.displayName,
      ...(setupProof ? { setupProof } : {}),
    }) : review.mode === 'join' ? await transport.joinAuthenticatedRoom({
      requestId: review.requestId, roomId: review.roomId, inviteId: inviteId.trim(), inviteToken,
      memberAccessToken: creatorAccessToken, displayName: review.displayName,
      ...(setupProof ? { setupProof } : {}),
    }) : await transport.resumeAuthenticatedRoom({ roomId: review.roomId, memberAccessToken: creatorAccessToken,
      ...(setupProof ? { seatSetup: { requestId: review.requestId, proof: setupProof } } : {}) });
    if (credentials.roomId !== review.roomId || credentials.releaseHash !== review.releaseHash) {
      throw new SfProjectCopyError('/source_779fdaac5fde102529be4f9e', '托管服务返回了其他房间或发行版本。');
    }
    const resumedHandoff = review.mode === 'resume' && props.initialHandoff?.roomId === review.roomId &&
      props.initialHandoff.memberAccessToken === creatorAccessToken;
    setCreatorAccessToken('');
    if (review.mode === 'join' || resumedHandoff) {
      setInviteToken('');
      props.onInitialHandoffConsumed?.();
    }
    await connectCredentials(credentials);
    return readOnlineRoom();
  }

  async function recoverRoom(assertMaySend?: () => void) {
    const client = clientRef.current;
    if (!client) throw new SfProjectCopyError('/source_fbe0ad482aba76ad3ad2da2b', '请先连接在线房间。');
    assertMaySend?.();
    setSnapshot(await client.recover());
    return readOnlineRoom();
  }

  async function leaveRoom(assertMaySend?: () => void) {
    const client = clientRef.current;
    if (!client) throw new SfProjectCopyError('/source_fbe0ad482aba76ad3ad2da2b', '请先连接在线房间。');
    assertMaySend?.();
    await client.disconnect();
    clientRef.current = null;
    credentialsRef.current = null;
    connectionKeyRef.current = null;
    setSnapshot(null);
    setIssuedInvite(null);
  }

  async function listRoomMembers(assertMaySend?: () => void) {
    const { member, roomId: activeRoomId } = readOnlineRoom();
    const credentials = credentialsRef.current;
    if (!transport || !credentials || member?.role !== 'gm') throw new SfProjectCopyError('/source_342d6f0c69cde4694ac30137', '只有当前主持人可以查看房间成员。');
    assertMaySend?.();
    const lookup = { roomId: activeRoomId, memberId: member.memberId, authToken: credentials.authToken };
    const readLegacyRoster = async () => ({ members: await transport.listMembers(lookup), playerCharacterKeys: null });
    const roster = await (transport.listRoster?.(lookup).catch(error => {
      if (!assertMaySend && error instanceof OnlineRoomTransportErrorV1 && error.status === 422 && error.code === 'protocol') return readLegacyRoster();
      throw error;
    }) ?? readLegacyRoster());
    const latest = readOnlineRoom().member;
    if (credentialsRef.current !== credentials || latest?.memberId !== member.memberId || latest.role !== 'gm') {
      throw new SfProjectCopyError('/source_4aab924029d736d6885f88f2', '房间或主持席位已变化。');
    }
    setRoomMembers(roster.members);
    setRoomPlayerCharacterKeys(roster.playerCharacterKeys);
    const targets = roster.members.filter(row => row.role === 'player' && row.connected && row.actorKey);
    setTransferTargetMemberId(current => targets.some(row => row.memberId === current) ? current : (targets[0]?.memberId ?? ''));
    return roster;
  }

  async function manageRoom(action: OnlineRoomManagementAction, review?: OnlineRoomManagementReviewV1,
    assertMaySend?: () => void): Promise<OnlineRoomManagementResult> {
    const { member, roomId: activeRoomId } = readOnlineRoom();
    const credentials = credentialsRef.current;
    if (!transport || !credentials || member?.role !== (action.kind === 'accept-transfer' ? 'player' : 'gm')) {
      throw new SfProjectCopyError('/source_8a841e2bc0d0a583f6f5cee3', '当前房间席位没有此项权限。');
    }
    const auth = { roomId: activeRoomId, memberId: member.memberId, authToken: credentials.authToken };
    const gm = { roomId: activeRoomId, gmMemberId: member.memberId, gmAuthToken: credentials.authToken };
    const now = Date.now();
    if (action.kind === 'invite') {
      const actorKey = action.actorKey ?? null;
      const characterKeys = roomPlayerCharacterKeys ?? props.selectedCharacterKeys;
      if (action.role === 'player' ? !actorKey || (!review && !characterKeys.includes(actorKey)) : actorKey !== null) {
        throw new SfProjectCopyError('/source_533085f116f94ad38c0b5e0c', '选择该房间发行版本内的玩家角色，或签发观战邀请。');
      }
      const expiresAt = now + 30 * 60_000;
      assertMaySend?.();
      const invite = await transport.issueInvite({ ...gm, role: action.role, actorKey, expiresAt, maximumUses: 1, review });
      if (credentialsRef.current === credentials && readOnlineRoom().member?.role === 'gm') setIssuedInvite(invite);
      return { action: action.kind, inviteId: invite.inviteId, role: action.role, actorKey, expiresAt, inviteStatus: 'active' };
    }
    assertMaySend?.();
    let result: OnlineRoomManagementResult;
    if (action.kind === 'propose-transfer') {
      const proposed = await transport.proposeGmTransfer({ ...gm, targetMemberId: action.targetMemberId, expiresAt: now + 5 * 60_000, review });
      result = { action: action.kind, ...proposed };
    } else if (action.kind === 'cancel-transfer') {
      const cancelled = await transport.cancelGmTransfer({ ...gm, transferId: action.transferId, review });
      result = { action: action.kind, transferId: action.transferId, ...cancelled };
    } else {
      const accepted = await transport.acceptGmTransfer({ ...auth, transferId: action.transferId, review });
      setIncomingGmTransferId('');
      result = { action: action.kind, transferId: action.transferId, ...accepted };
    }
    if (credentialsRef.current === credentials) await recoverRoom().catch(cause => { setError(displayError(cause)); });
    return result;
  }

  async function readRoomInvitation(requestId: string, action: OnlineRoomInvitationAction,
    assertMaySend: () => void): Promise<OnlineRoomInvitationResult | null> {
    const { roomId: activeRoomId, member } = readOnlineRoom();
    const credentials = credentialsRef.current;
    if (!transport?.readReviewedInvite || !credentials || member?.role !== 'gm') return null;
    assertMaySend();
    const invitation = await transport.readReviewedInvite({ roomId: activeRoomId, memberId: member.memberId,
      authToken: credentials.authToken, requestId });
    assertMaySend();
    if (!invitation || credentialsRef.current !== credentials || readOnlineRoom().member?.role !== 'gm') return null;
    if (invitation.role !== action.role || invitation.actorKey !== (action.actorKey ?? null)) throw new SfProjectCopyError('/source_aa40a9f4bbda5d53c0b8b133', '回执与原邀请范围不一致。');
    const { inviteToken: restoredToken, ...receipt } = invitation;
    if (restoredToken) setIssuedInvite({ inviteId: receipt.inviteId, inviteToken: restoredToken });
    else setIssuedInvite(current => current?.inviteId === receipt.inviteId ? null : current);
    return { action: 'invite', ...receipt };
  }

  async function readRoomCommandEvidence(requestId: string, assertMaySend: () => void) {
    const credentials = credentialsRef.current;
    if (!transport?.readCommandEvidence || !credentials) return null;
    assertMaySend();
    const evidence = await transport.readCommandEvidence({ roomId: credentials.roomId, memberId: credentials.member.memberId,
      authToken: credentials.authToken, requestId });
    assertMaySend();
    return credentialsRef.current === credentials ? evidence : null;
  }

  async function readRoomSeatSetupEvidence(request: OnlineRoomSeatSetupRequestV1, assertMaySend: () => void) {
    const credentials = credentialsRef.current;
    if (!transport?.readSeatSetupEvidence || !credentials) return null;
    assertMaySend();
    const evidence = await transport.readSeatSetupEvidence({ roomId: credentials.roomId, memberId: credentials.member.memberId,
      authToken: credentials.authToken, ...request });
    assertMaySend();
    return credentialsRef.current === credentials ? evidence : null;
  }

  useEffect(() => {
    if (snapshot?.member?.role === 'gm') return;
    setIssuedInvite(null);
    setRoomMembers([]);
    setRoomPlayerCharacterKeys(null);
    setTransferTargetMemberId('');
  }, [snapshot?.member?.role]);

  useLayoutEffect(() => {
    latestRoomPort.current = {
      read: readOnlineRoom, reviewSetup,
      listMembers: authorize => performOperation(() => listRoomMembers(authorize)),
      manage: (action, review, authorize) => performOperation(() => manageRoom(action, review, authorize)),
      readInvitation: readRoomInvitation,
      connect: (review, authorize, proof) => performOperation(() => connectFromForm(review, authorize, proof)),
      submit: input => performOperation(async () => {
        const client = clientRef.current;
        if (!client) throw new SfProjectCopyError('/source_fbe0ad482aba76ad3ad2da2b', '请先连接在线房间。');
        setSnapshot(await client.enqueue(input));
        return readOnlineRoom();
      }),
      readReceipt: id => clientRef.current?.readReceipt(id) ?? null,
      readCommandEvidence: readRoomCommandEvidence,
      readSeatSetupEvidence: readRoomSeatSetupEvidence,
      resume: authorize => performOperation(() => recoverRoom(authorize)),
      disconnect: authorize => performOperation(() => leaveRoom(authorize)),
    };
  });
  const { projectId, worldId, workId } = props.workspaceScope ?? {};
  const mayRegister = capabilityDecision.enabled && Boolean(transport) && !props.publicPresentation;
  useLayoutEffect(() => {
    if (!mayRegister || !projectId || !worldId || !workId || !props.sessionId) return;
    return registerMountedOnlineRoom(onlineBindingKey, {
      scope: { projectId, worldId, workId }, sessionId: props.sessionId, releaseHash: props.releaseHash,
      authorityKey: transport?.authorityKey ?? null,
      read: () => latestRoomPort.current!.read(), reviewSetup: mode => latestRoomPort.current!.reviewSetup(mode),
      listMembers: authorize => latestRoomPort.current!.listMembers(authorize),
      manage: (action, review, authorize) => latestRoomPort.current!.manage(action, review, authorize),
      readInvitation: (requestId, action, authorize) => latestRoomPort.current!.readInvitation(requestId, action, authorize),
      connect: (review, authorize, proof) => latestRoomPort.current!.connect(review, authorize, proof),
      submit: input => latestRoomPort.current!.submit(input), readReceipt: id => latestRoomPort.current!.readReceipt(id),
      readCommandEvidence: (id, authorize) => latestRoomPort.current!.readCommandEvidence(id, authorize),
      readSeatSetupEvidence: (request, authorize) => latestRoomPort.current!.readSeatSetupEvidence(request, authorize),
      resume: authorize => latestRoomPort.current!.resume(authorize), disconnect: authorize => latestRoomPort.current!.disconnect(authorize),
    });
  }, [mayRegister, onlineBindingKey, projectId, worldId, workId, props.sessionId, props.releaseHash, transport]);

  if (props.publicPresentation) {
    return (
      <section
        className="rounded border border-border bg-bg-base p-4"
        data-testid="ttrpg-online-room-public-presentation"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_885f6a9a43d2b806eb135b31" params={{p0: (<Wifi className="h-4 w-4 text-text-muted" />)}} /></div>
        <p className="mt-2 text-xs leading-5 text-text-muted">
          <SfProjectMessage id="/source_46540ba1a97185ae3b369321" /></p>
      </section>
    );
  }

  if (!transport) {
    return (
      <section
        className="rounded border border-border bg-bg-base p-4"
        data-testid="ttrpg-online-room-unconfigured"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_885f6a9a43d2b806eb135b31" params={{p0: (<Wifi className="h-4 w-4 text-text-muted" />)}} /></div>
        <p className="mt-2 text-xs leading-5 text-text-muted"><SfProjectMessage id="/source_bd9cc96874a820dc3c7804c6" params={{p0: (" "), p1: (<code>VITE_STORYFORGE_ONLINE_SERVICE_URL</code>), p2: (" ")}} /></p>
      </section>
    );
  }

  if (!capabilityDecision.enabled) {
    return (
      <section
        className="rounded border border-warning/40 bg-warning/5 p-4"
        data-testid="ttrpg-online-room-rollout-blocked"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_0fb5df46ff836042f5171e94" params={{p0: (<Wifi className="h-4 w-4 text-warning" />)}} /></div>
        <p className="mt-2 text-xs leading-5 text-text-muted">
          {sfProjectCopy.text('/source_b77eff35bbabddd2e3cc2bf6')}
        </p>
        <p className="mt-2 text-[10px] text-warning">
          {capabilityDecision.notice}
        </p>
        <p className="mt-2 text-[10px] text-text-muted">
          <SfProjectMessage id="/source_813c5dc5c202e256d508fa57" /></p>
      </section>
    );
  }

  const member = snapshot?.member ?? credentialsRef.current?.member ?? null;
  let roomProjection: ReturnType<
    typeof parseOnlineTtrpgRoomProjectionV1
  > | null = null;
  let projectionError = "";
  if (snapshot?.projection != null) {
    try {
      roomProjection = parseOnlineTtrpgRoomProjectionV1(snapshot.projection);
    } catch (cause) {
      projectionError = projectUiMessageText(projectUiFailure(cause), lang);
    }
  }
  const campaignView = roomProjection?.campaign ?? null;
  const inviteCharacterKeys = roomPlayerCharacterKeys ?? props.selectedCharacterKeys;
  const selectedInviteActorKey = inviteCharacterKeys.includes(inviteActorKey) ? inviteActorKey : (inviteCharacterKeys[0] ?? '');
  const activeActorKey = campaignView?.turn.activeActorKey ?? null;
  const actionActorKey =
    member?.role === "player" ? member.actorKey : activeActorKey;
  const otherActors =
    campaignView?.actors.filter((actor) => actor.actorKey !== actionActorKey) ??
    [];
  const resolvedActionTarget = otherActors.some(
    (actor) => actor.actorKey === actionTargetKey,
  )
    ? actionTargetKey
    : (otherActors[0]?.actorKey ?? "");
  const latestAction =
    campaignView?.recentActions[campaignView.recentActions.length - 1] ?? null;
  const resolvedEffectActorKey =
    campaignView?.actors.some(
      (actor) => actor.actorKey === onlineEffectActorKey && actor.role === "player",
    )
      ? onlineEffectActorKey
      : (campaignView?.actors.find((actor) => actor.role === "player")?.actorKey ?? "");
  const resolvedEffectActor = campaignView?.actors.find(
    (actor) => actor.actorKey === resolvedEffectActorKey,
  );
  const resolvedEffectClockKey = campaignView?.clocks.some(
    (clock) => clock.clockKey === onlineEffectClockKey,
  )
    ? onlineEffectClockKey
    : (campaignView?.clocks[0]?.clockKey ?? "");
  const resolvedEffectResourceKey = resolvedEffectActor?.resources.some(
    (resource) => resource.key === onlineEffectResourceKey,
  )
    ? onlineEffectResourceKey
    : (resolvedEffectActor?.resources[0]?.key ?? "");
  const latestActionHasEffect = !!latestAction && !!campaignView?.effectReceipts.some(
    (receipt) => receipt.sourceEventId === `event.${latestAction.eventSequence}`,
  ) || !!latestAction && !!campaignView?.pendingEffectChoices.some(
    choice => choice.actionSequence === latestAction.eventSequence,
  );
  const buildOnlineEffect = (
    kind: typeof onlineEffectKind,
    amount: number,
    suffix: string,
  ) => {
    const effectKey = `online.effect.${latestAction?.eventSequence ?? 0}.${suffix}.${kind}.${resolvedEffectActorKey}`;
    return kind === "clock"
      ? {
          effectKey, family: "story", operation: "clock.advance",
          targetRef: resolvedEffectActorKey, storyKey: resolvedEffectClockKey, value: amount,
        }
      : kind === "xp"
        ? {
            effectKey, family: "advancement", operation: "xp",
            targetRef: resolvedEffectActorKey, advancementKey: "session-xp", amount,
          }
        : kind === "relationship"
          ? {
              effectKey, family: "social", operation: "relationship",
              targetRef: resolvedEffectActorKey, socialKey: "campaign-relationship", amount,
            }
          : {
              effectKey, family: "numeric", operation: kind,
              targetRef: resolvedEffectActorKey, valueKey: resolvedEffectResourceKey,
              amount: Math.abs(amount),
            };
  };
  const activeOnlineCampaignSession = campaignView?.continuity.activeSessionKey
    ? campaignView.continuity.playSessions.find(
        session => session.sessionKey === campaignView.continuity.activeSessionKey,
      ) ?? null
    : null;
  const activeOnlineActor = campaignView?.actors.find(
    actor => actor.actorKey === campaignView.turn.activeActorKey,
  ) ?? null;
  const pendingHumanResponse =
    member?.role === "player" && member.actorKey
      ? (campaignView?.pendingHumanResponses
          .filter((item) => item.actorKey === member.actorKey)
          .slice(-1)[0] ?? null)
      : null;
  const selectedOnlineIntentAction = campaignView?.availableActions.find(
    action => action.actionKey === onlineIntentActionKey,
  ) ?? null;
  const invitationText = issuedInvite
    ? `${roomId}\n${issuedInvite.inviteId}\n${issuedInvite.inviteToken}`
    : "";
  const pendingTransfer = readPendingGmTransfer(snapshot?.events ?? []);
  const incomingTransfer = member?.role === 'player' && pendingTransfer?.targetMemberId === member.memberId &&
    pendingTransfer.expiresAt > Date.now() ? pendingTransfer : null;
  return (
    <section
      className="rounded border border-accent/30 bg-bg-base p-4"
      data-testid="ttrpg-online-room"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_885f6a9a43d2b806eb135b31" params={{p0: (<Wifi className="h-4 w-4 text-accent" />)}} /></div>
          <p className="mt-1 text-xs text-text-muted">
            <SfProjectMessage id="/source_fc1095be25a7840573df23a0" /></p>
        </div>
        <span
          className={`rounded px-2 py-1 text-[10px] ${snapshot?.connection === "online" ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}
        >
          {snapshot?.connection ?? <SfProjectMessage2 id="/source_3d52574ce15005618ef3b4bf" />}
          {snapshot ? ` · #${snapshot.cursor}` : ""}
        </span>
      </div>
      {mayRegister && props.sessionId && props.workspaceScope && <StoryForgeMcpOnlineRoom bindingKey={onlineBindingKey} roomId={roomId.trim()} />}

      {!member && props.initialHandoff?.releaseHash === props.releaseHash && (
        <p
          className="mt-3 rounded border border-success/30 bg-success/10 p-2 text-xs text-success"
          data-testid="online-room-lfg-handoff"
        >
          <SfProjectMessage id="/source_acf9de8e6fdc701cb64fead7" /></p>
      )}

      {!member ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <form
            className="rounded border border-border bg-bg-surface p-3"
            onSubmit={(event) => {
              event.preventDefault();
              void run(() => connectFromForm(reviewSetup('create')));
            }}
          >
            <strong className="text-xs text-text-primary"><SfProjectMessage id="/source_294e868dd0d7f21961c577dd" /></strong>
            <div className="mt-2 grid gap-2">
              <input
                value={roomId}
                onChange={(event) => setRoomId(event.target.value)}
                aria-label={sfProjectCopy.text("/source_93cb10e627564fa9879c15c7")}
                placeholder={sfProjectCopy.text("/source_a1bc628cf12b2366fe030b7e")}
                className="rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
              />
              <input
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                aria-label={sfProjectCopy.text("/source_cb3681f71d6aa86d0c79aae2")}
                placeholder={sfProjectCopy.text("/source_cb3681f71d6aa86d0c79aae2")}
                className="rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
              />
              <input
                type="password"
                autoComplete="off"
                value={creatorAccessToken}
                onChange={(event) => setCreatorAccessToken(event.target.value)}
                aria-label={sfProjectCopy.text("/source_0055928732d668215a437f9b")}
                placeholder={sfProjectCopy.text("/source_0055928732d668215a437f9b")}
                className="rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
              />
            </div>
            <p className="mt-2 text-[10px] text-text-muted">
              <SfProjectMessage id="/source_7dedfdf12d0ba6b5f87ff83c" /></p>
            <button
              type="submit"
              disabled={
                busy ||
                !roomId.trim() ||
                !displayName.trim() ||
                !creatorAccessToken.trim() ||
                !props.selectedCharacterKeys.length
              }
              className="mt-3 rounded bg-accent px-3 py-1.5 text-xs text-white disabled:opacity-40"
            >
              <SfProjectMessage id="/source_072e597ce2665b340575534a" /></button>
          </form>
          <form
            className="rounded border border-border bg-bg-surface p-3"
            onSubmit={(event) => {
              event.preventDefault();
              void run(() => connectFromForm(reviewSetup('join')));
            }}
          >
            <strong className="text-xs text-text-primary">
              <SfProjectMessage id="/source_fc2def098db78fe4e4474462" /></strong>
            <div className="mt-2 grid gap-2">
              <input
                value={roomId}
                onChange={(event) => setRoomId(event.target.value)}
                aria-label={sfProjectCopy.text("/source_eff469ef7beb428b204baa63")}
                placeholder={sfProjectCopy.text("/source_a1bc628cf12b2366fe030b7e")}
                className="rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
              />
              <input
                value={inviteId}
                onChange={(event) => setInviteId(event.target.value)}
                aria-label={sfProjectCopy.text("/source_4f3afa17d81b8e2b7392be4c")}
                placeholder={sfProjectCopy.text("/source_4f3afa17d81b8e2b7392be4c")}
                className="rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
              />
              <input
                type="password"
                autoComplete="off"
                value={inviteToken}
                onChange={(event) => setInviteToken(event.target.value)}
                aria-label={sfProjectCopy.text("/source_031f5fdace6479d021a1ada9")}
                placeholder={sfProjectCopy.text("/source_031f5fdace6479d021a1ada9")}
                className="rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
              />
              <input
                type="password"
                autoComplete="off"
                value={creatorAccessToken}
                onChange={(event) => setCreatorAccessToken(event.target.value)}
                aria-label={sfProjectCopy.text("/source_80b68be9c01939feb35f5369")}
                placeholder={sfProjectCopy.text("/source_9d2380e25159b9c5e92509ca")}
                className="rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
              />
              <input
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                aria-label={sfProjectCopy.text("/source_8b6211d30d1108cbb896564e")}
                placeholder={sfProjectCopy.text("/source_4587cc06a981e3cd5eb8b805")}
                className="rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={
                  busy ||
                  !roomId.trim() ||
                  !inviteId.trim() ||
                  !inviteToken ||
                  !creatorAccessToken.trim() ||
                  !displayName.trim()
                }
                className="rounded border border-accent px-3 py-1.5 text-xs text-accent disabled:opacity-40"
              >
                <SfProjectMessage id="/source_afc36413aa1eaa2cfab329d1" /></button>
              <button
                type="button"
                disabled={busy || !roomId.trim() || !creatorAccessToken.trim()}
                onClick={() => void run(() => connectFromForm(reviewSetup('resume')))}
                className="rounded border border-border px-3 py-1.5 text-xs text-text-secondary disabled:opacity-40"
              >
                <SfProjectMessage id="/source_4563d2699d4287bc0de70d3e" /></button>
            </div>
          </form>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded border border-border bg-bg-surface p-3 text-xs text-text-secondary">
            <Users className="h-4 w-4 text-accent" />
            <strong className="text-text-primary">{member.displayName}</strong>
            <span>{member.role}</span>
            {member.actorKey && (
              <span>
                · {props.characterNames[member.actorKey] ?? member.actorKey}
              </span>
            )}
            <span className="font-mono text-[10px] text-text-muted">
              {roomId}
            </span>
            <div className="ml-auto flex gap-1">
              <button
                disabled={busy}
                onClick={() => void run(() => recoverRoom())}
                className="rounded border border-border p-1.5"
                aria-label={sfProjectCopy.text("/source_2b5256378ac17556472cd4a3")}
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
              <button
                disabled={busy}
                onClick={() => void run(() => leaveRoom())}
                className="rounded border border-border p-1.5"
                aria-label={sfProjectCopy.text("/source_27d6b8beba2bd7a095381204")}
              >
                <Unplug className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {projectionError && (
            <p
              role="alert"
              className="rounded border border-danger/30 bg-danger/10 p-2 text-xs text-danger"
            ><SfProjectMessage id="/source_4a897ca6f86b5a2248884a0b" params={{p0: (projectionError)}} /></p>
          )}

          {campaignView && (
            <>
              <div
                className="grid gap-3 lg:grid-cols-[1.25fr_.75fr]"
                data-testid="online-ttrpg-authoritative-game-view"
              >
                <section className="rounded border border-border bg-bg-surface p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Eye className="h-4 w-4 text-accent" />
                    <strong className="text-xs text-text-primary">
                      <SfProjectMessage id="/source_9129ace927bbc39667de9070" /></strong>
                    <span className="rounded bg-bg-base px-2 py-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_4225ce3bac5cb5d74c414c4e" params={{p0: (campaignView.turn.round)}} /></span>
                    <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_e4628c86d475365ff06fd093" params={{p0: (campaignView.actors.find(
                        (actor) => actor.actorKey === activeActorKey,
                      )?.name ?? getSfHelperCopy().text("/source_332278caf3542b6f2304687e"))}} /></span>
                  </div>
                  {campaignView.turn.initiative.length > 0 && (
                    <div
                      className="mt-2 flex flex-wrap gap-1 text-[9px] text-text-muted"
                      data-testid="online-ttrpg-initiative"
                    ><SfProjectMessage id="/source_46f81c4afac7cf045e388082" params={{p0: (campaignView.turn.initiative.map((entry) => (
                        <span
                          key={entry.actorKey}
                          className="rounded bg-bg-base px-2 py-1"
                        >
                          {campaignView.actors.find(
                            (actor) => actor.actorKey === entry.actorKey,
                          )?.name ?? entry.actorKey}{" "}
                          {entry.total}
                        </span>
                      )))}} /></div>
                  )}
                  <div className="mt-3 space-y-2">
                    {campaignView.scenes
                      .filter((scene) => scene.status !== "locked")
                      .map((scene) => (
                        <article
                          key={scene.sceneKey ?? scene.title}
                          className={`rounded border p-3 ${scene.status === "current" ? "border-accent bg-accent/5" : "border-border bg-bg-base"}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <strong className="text-xs text-text-primary">
                                {scene.title}
                              </strong>
                              <p className="mt-1 text-xs leading-5 text-text-secondary">
                                {scene.description}
                              </p>
                            </div>
                            <span className="text-[10px] text-text-muted">
                              {scene.status === "current" ? <SfProjectMessage2 id="/source_cb62ebd689ee8f2076e71579" /> : <SfProjectMessage2 id="/source_67c49a2fd24d6bd65a104e9b" />}
                            </span>
                          </div>
                          {scene.gmSecret && (
                            <details className="mt-2 text-[10px] text-warning">
                              <summary><SfProjectMessage id="/source_97084064ae64609946254c87" /></summary>
                              <p className="mt-1">{scene.gmSecret}</p>
                            </details>
                          )}
                        </article>
                      ))}
                    {campaignView.scenes.every(
                      (scene) => scene.status === "locked",
                    ) && (
                      <p className="text-xs text-text-muted">
                        <SfProjectMessage id="/source_acbe38a54194658987798736" /></p>
                    )}
                  </div>
                </section>
                <section className="rounded border border-border bg-bg-surface p-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-accent" />
                    <strong className="text-xs text-text-primary">
                      <SfProjectMessage id="/source_0abece3a51f222589d557712" /></strong>
                  </div>
                  <div className="mt-2 space-y-2">
                    {campaignView.actors.map((actor) => (
                      <article
                        key={actor.actorKey}
                        className={`rounded border p-2 ${actor.actorKey === activeActorKey ? "border-accent/50 bg-accent/5" : "border-border bg-bg-base"}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-xs text-text-primary">
                            {actor.name}
                          </strong>
                          <span className="text-[9px] text-text-muted">
                            {actor.controlledByViewer ? <SfProjectMessage2 id="/source_2314307389cff087f9e59dad" /> : actor.role}
                          </span>
                        </div>
                        {actor.resources.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {actor.resources.map((resource) => (
                              <span
                                key={resource.key}
                                className="rounded bg-bg-surface px-1.5 py-0.5 text-[9px] text-text-secondary"
                              >
                                {resource.name} {resource.current}/
                                {resource.maximum}
                              </span>
                            ))}
                          </div>
                        )}
                        {actor.conditions.length > 0 && (
                          <div className="mt-1 text-[9px] text-warning">
                            {actor.conditions
                              .map(
                                (condition) =>
                                  `${condition.name}×${condition.stacks}`,
                              )
                              .join(" · ")}
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              </div>

              {(member.role === "gm" || member.role === "player") && (
                <section className="rounded border border-accent/30 bg-accent/5 p-3">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-accent" />
                    <strong className="text-xs text-text-primary">
                      <SfProjectMessage id="/source_5ef50e0b5cabc3c2000eb1bd" /></strong>
                  </div>
                  {campaignView.turn.budget && (
                    <div
                      className="mt-2 flex flex-wrap gap-2 text-[10px] text-text-muted"
                      data-testid="online-ttrpg-action-budget"
                    >
                      <span className="rounded bg-bg-surface px-2 py-1"><SfProjectMessage id="/source_be6ef6eb799dda5f8ff3dd16" params={{p0: (campaignView.turn.budget.actionsRemaining)}} /></span>
                      <span className="rounded bg-bg-surface px-2 py-1"><SfProjectMessage id="/source_0bfe9df31d57a8ef302a893d" params={{p0: (campaignView.turn.budget.reactionsRemaining)}} /></span>
                      <span className="rounded bg-bg-surface px-2 py-1"><SfProjectMessage id="/source_90b566b4468307d392885baf" params={{p0: (campaignView.turn.budget.freeActionsRemaining)}} /></span>
                    </div>
                  )}
                  {campaignView.availableActions.length === 0 ? (
                    <p className="mt-2 text-xs text-text-muted">
                      {activeActorKey
                        ? <SfProjectMessage2 id="/source_5933a4204cad68bcb292e335" params={{p0: (`${(campaignView.actors.find((actor) => actor.actorKey === activeActorKey)?.name ?? activeActorKey)}`)}} />
                        : <SfProjectMessage2 id="/source_1c43e738aa9fc7d4a26c907c" />}
                    </p>
                  ) : (
                    <>
                    <div
                      className="mt-3 rounded border border-accent/30 bg-accent/5 p-3"
                      data-testid="online-ttrpg-natural-intent"
                    >
                      <strong className="text-xs text-text-primary">
                        <SfProjectMessage id="/source_c2c6958003a96654bb10a26f" /></strong>
                      <p className="mt-1 text-[10px] leading-4 text-text-muted">
                        <SfProjectMessage id="/source_ff455a2761349b4186a7cdfc" /></p>
                      <textarea
                        aria-label={sfProjectCopy.text("/source_6467cb88e198ca4ca31e40bb")}
                        rows={3}
                        maxLength={10_000}
                        value={onlineIntentText}
                        onChange={(event) => setOnlineIntentText(event.target.value)}
                        className="mt-2 w-full rounded border border-border bg-bg-base p-2 text-xs text-text-primary"
                      />
                      <div className="mt-2 grid gap-2 sm:grid-cols-3">
                        <select
                          aria-label={sfProjectCopy.text("/source_7fd246161a7996e82387955d")}
                          value={onlineIntentActionKey}
                          onChange={(event) => setOnlineIntentActionKey(event.target.value)}
                          className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                        >
                          <option value=""><SfProjectMessage id="/source_3fef6ecc12eb5d1dd991d192" /></option>
                          {campaignView.availableActions.map(action => (
                            <option key={action.actionKey} value={action.actionKey}>{action.name}</option>
                          ))}
                        </select>
                        {selectedOnlineIntentAction && selectedOnlineIntentAction.target !== "self" && selectedOnlineIntentAction.target !== "scene" ? (
                          <select
                            aria-label={sfProjectCopy.text("/source_04b341319ff3d826d58893e6")}
                            value={resolvedActionTarget}
                            onChange={(event) => setActionTargetKey(event.target.value)}
                            className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                          >
                            {otherActors.map(actor => (
                              <option key={actor.actorKey} value={actor.actorKey}>{actor.name}</option>
                            ))}
                          </select>
                        ) : <span />}
                        <button
                          disabled={
                            busy ||
                            campaignView.safety.status === "paused" ||
                            !onlineIntentText.trim() ||
                            !actionActorKey ||
                            (!!selectedOnlineIntentAction &&
                              (selectedOnlineIntentAction.target === "single-ally" || selectedOnlineIntentAction.target === "single-enemy") &&
                              !resolvedActionTarget)
                          }
                          onClick={() => void run(async () => {
                            const action = selectedOnlineIntentAction;
                            await enqueue("intent.submit", {
                              intentKey: `intent.online.${roomProjection!.roomSequence + 1}`,
                              rawInput: onlineIntentText,
                              actionKey: action?.actionKey ?? null,
                              targetKey: !action
                                ? null
                                : action.target === "self"
                                  ? actionActorKey
                                  : action.target === "scene"
                                    ? null
                                    : resolvedActionTarget,
                              goal: null,
                              method: onlineIntentText,
                              difficulty: action?.defaultDifficulty ?? null,
                              situationalModifier: Number(situationalModifier || 0),
                              rollVisibility: "public",
                            }, actionActorKey);
                            setOnlineIntentText("");
                          })}
                          className="rounded bg-accent px-2 py-1 text-[10px] text-white disabled:opacity-40"
                        >
                          <SfProjectMessage id="/source_988a07714e8e87eb30535fbe" /></button>
                      </div>
                    </div>
                    <div className="mt-3 grid gap-2 lg:grid-cols-2">
                      {campaignView.availableActions.map((action) => (
                        <article
                          key={action.actionKey}
                          className="rounded border border-border bg-bg-surface p-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <strong className="text-xs text-text-primary">
                                {action.name}
                              </strong>
                              <p className="mt-1 text-[10px] leading-4 text-text-muted">
                                {action.description}
                              </p>
                            </div>
                            <span className="text-[9px] text-text-muted">
                              {action.phase}
                            </span>
                          </div>
                          {action.target !== "self" &&
                            action.target !== "scene" && (
                              <select
                                value={resolvedActionTarget}
                                onChange={(event) =>
                                  setActionTargetKey(event.target.value)
                                }
                                aria-label={sfProjectCopy2.text("/source_b9b9cf5a518b12a84d78cee2", {p0: (`${(action.name)}`)})}
                                className="mt-2 w-full rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                              >
                                {otherActors.map((actor) => (
                                  <option
                                    key={actor.actorKey}
                                    value={actor.actorKey}
                                  >
                                    {actor.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          <div className="mt-2 flex flex-wrap gap-2">
                            {action.defaultDifficulty != null && (
                              <input
                                type="number"
                                value={
                                  actionDifficulty ||
                                  String(action.defaultDifficulty)
                                }
                                onChange={(event) =>
                                  setActionDifficulty(event.target.value)
                                }
                                aria-label={sfProjectCopy2.text("/source_a8407cda0c1c27c508263534", {p0: (`${(action.name)}`)})}
                                className="w-20 rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                              />
                            )}
                            <input
                              type="number"
                              value={situationalModifier}
                              onChange={(event) =>
                                setSituationalModifier(event.target.value)
                              }
                              aria-label={sfProjectCopy.text("/source_4c001199201768ab56503b68")}
                              title={sfProjectCopy.text("/source_4c001199201768ab56503b68")}
                              className="w-20 rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                            />
                            <button
                              disabled={
                                busy ||
                                campaignView.safety.status === "paused" ||
                                !actionActorKey ||
                                ((action.target === "single-ally" ||
                                  action.target === "single-enemy") &&
                                  !resolvedActionTarget)
                              }
                              onClick={() =>
                                void run(() =>
                                  enqueue(
                                    "rule.action",
                                    {
                                      actionKey: action.actionKey,
                                      targetKey:
                                        action.target === "self"
                                          ? actionActorKey
                                          : action.target === "scene"
                                            ? null
                                            : resolvedActionTarget,
                                      difficulty:
                                        action.defaultDifficulty == null
                                          ? null
                                          : Number(
                                              actionDifficulty ||
                                                action.defaultDifficulty,
                                            ),
                                      situationalModifier: Number(
                                        situationalModifier || 0,
                                      ),
                                    },
                                    actionActorKey,
                                  ),
                                )
                              }
                              className="rounded bg-accent px-2 py-1 text-[10px] text-white disabled:opacity-40"
                            ><SfProjectMessage id="/source_4032c01d36d03231066553d5" params={{p0: (action.costResourceName && action.costAmount > 0
                                ? ` · ${action.costResourceName}-${action.costAmount}`
                                : "")}} /></button>
                          </div>
                        </article>
                      ))}
                    </div>
                    </>
                  )}
                  {campaignView.recentIntentReceipts.slice(-5).map(receipt => (
                    <div
                      key={receipt.receiptKey}
                      className="mt-2 rounded border border-warning/30 bg-warning/5 p-2 text-[10px]"
                    >
                      <strong className="text-text-primary">{intentStatusText(lang, receipt.terminalStatus)}</strong>
                      <p className="mt-1 text-text-muted">{intentReasonText(lang, receipt)}</p>
                      {receipt.suggestedActionKeys.length > 0 && (
                        <p className="mt-1 text-text-muted"><SfProjectMessage id="/source_961dc5cd783a3351bccdd575" params={{p0: (receipt.suggestedActionKeys.join("、"))}} /></p>
                      )}
                    </div>
                  ))}
                  {latestAction && (
                    <div className="mt-3 rounded border border-success/30 bg-success/5 p-3 text-xs">
                      <strong className="text-text-primary"><SfProjectMessage id="/source_116a5d44f3b2e0a394f36cc0" params={{p0: (latestAction.actionName), p1: (" "), p2: (latestAction.outcome)}} /></strong>
                      {latestAction.total != null && (
                        <div className="mt-1 text-text-secondary">
                          {latestAction.dice.join(" + ")}{" "}
                          {latestAction.modifier != null &&
                          latestAction.modifier >= 0
                            ? "+"
                            : ""}
                          {latestAction.modifier ?? ""} = {latestAction.total} /{" "}
                          {latestAction.difficulty}
                        </div>
                      )}
                      {campaignView.recentNarrations.find(
                        (item) =>
                          item.actionSequence === latestAction.eventSequence,
                      ) && (
                        <p className="mt-2 whitespace-pre-wrap leading-5 text-text-secondary">
                          {
                            campaignView.recentNarrations.find(
                              (item) =>
                                item.actionSequence ===
                                latestAction.eventSequence,
                            )!.text
                          }
                        </p>
                      )}
                    </div>
                  )}
                  {campaignView.pendingEffectChoices.length > 0 && (
                    <div
                      className="mt-3 space-y-2 rounded border border-warning/40 bg-warning/5 p-3"
                      data-testid="online-ttrpg-pending-effect-choices"
                    >
                      <strong className="text-xs text-text-primary"><SfProjectMessage id="/source_ed53f35051ee1f1ecae12d39" /></strong>
                      {campaignView.pendingEffectChoices.map(choice => {
                        const owner = campaignView.actors.find(actor => actor.actorKey === choice.ownerActorKey);
                        const canResolve = member.role === "player"
                          ? member.actorKey === choice.ownerActorKey
                          : owner?.controller === "ai";
                        return (
                          <article key={choice.choiceKey} className="rounded bg-bg-base p-2 text-[10px]">
                            <p className="text-text-secondary">
                              {owner?.name ?? choice.ownerActorKey} · {choice.reason}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {choice.options.map(option => (
                                <button
                                  key={option.effectKey}
                                  disabled={busy || !canResolve}
                                  onClick={() => void run(() => enqueue(
                                    "effects.choice.resolve",
                                    { choiceKey: choice.choiceKey, selectedEffectKey: option.effectKey },
                                    choice.ownerActorKey,
                                  ))}
                                  className="rounded border border-warning/50 px-2 py-1 text-text-primary disabled:opacity-40"
                                ><SfProjectMessage id="/source_576330a170f939f4750a97eb" params={{p0: (option.detail)}} /></button>
                              ))}
                            </div>
                            {!canResolve && member.role === "gm" && (
                              <p className="mt-1 text-text-muted"><SfProjectMessage id="/source_0799803434c5730ac0eb3b8d" /></p>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                  {member.role === "gm" && activeOnlineActor?.controller === "ai" && (
                    <div
                      className="mt-3 rounded border border-purple-500/30 bg-purple-500/5 p-3 text-xs"
                      data-testid="online-ttrpg-ai-player"
                    >
                      <strong className="text-text-primary"><SfProjectMessage id="/source_65f8ce97518a3bcb0a6d5da7" params={{p0: (activeOnlineActor.name)}} /></strong>
                      <p className="mt-1 text-[10px] leading-4 text-text-muted">
                        <SfProjectMessage id="/source_14c7e225e534c8f3b9d8295c" /></p>
                      <textarea
                        aria-label={sfProjectCopy.text("/source_5e70a9e4c9e9038ba7c590bb")}
                        rows={2}
                        maxLength={4_000}
                        value={onlineAiPlayerObjective}
                        onChange={(event) => setOnlineAiPlayerObjective(event.target.value)}
                        className="mt-2 w-full rounded border border-border bg-bg-base p-2 text-[10px] text-text-primary"
                      />
                      <button
                        disabled={
                          busy ||
                          campaignView.safety.status === "paused" ||
                          !onlineAiPlayerObjective.trim()
                        }
                        onClick={() => void run(() => enqueue("ai.player.run", {
                          objective: onlineAiPlayerObjective,
                        }, null))}
                        className="mt-2 rounded bg-purple-600 px-3 py-1.5 text-[10px] text-white disabled:opacity-40"
                      >
                        <SfProjectMessage id="/source_0b02e8f2f450ff9fbfb5dfc3" /></button>
                    </div>
                  )}
                  {member.role === "gm" &&
                    activeOnlineActor?.role === "npc" &&
                    (campaignView.gmController === "ai" ||
                      campaignView.gmController === "hybrid") && (
                      <div
                        className="mt-3 rounded border border-purple-500/30 bg-purple-500/5 p-3 text-xs"
                        data-testid="online-ttrpg-ai-gm-actor"
                      >
                        <strong className="text-text-primary">
                          {campaignView.gmController === "ai"
                            ? <SfProjectMessage2 id="/source_2aa2cf654c5302d8d061389d" />
                            : <SfProjectMessage2 id="/source_8e3f216234e7fc981a5d6d7f" />}
                          · {activeOnlineActor.name}
                        </strong>
                        <p className="mt-1 text-[10px] leading-4 text-text-muted"><SfProjectMessage id="/source_30a10b0e65a57b9ba75afbf9" params={{p0: (campaignView.gmController === "hybrid"
                            ? getSfHelperCopy().text("/source_f50aab3facf61429c2d2eb0f")
                            : getSfHelperCopy().text("/source_8199cb554baf560314903b36"))}} /></p>
                        <textarea
                          aria-label={sfProjectCopy.text("/source_0bb4a9aa023e88c8e50ce17c")}
                          rows={2}
                          maxLength={4_000}
                          value={onlineAiGmActorObjective}
                          onChange={(event) =>
                            setOnlineAiGmActorObjective(event.target.value)
                          }
                          className="mt-2 w-full rounded border border-border bg-bg-base p-2 text-[10px] text-text-primary"
                        />
                        <button
                          disabled={
                            busy ||
                            campaignView.safety.status === "paused" ||
                            !onlineAiGmActorObjective.trim()
                          }
                          onClick={() =>
                            void run(() =>
                              enqueue(
                                "ai.gm.act",
                                { objective: onlineAiGmActorObjective },
                                null,
                              ),
                            )
                          }
                          className="mt-2 rounded bg-purple-600 px-3 py-1.5 text-[10px] text-white disabled:opacity-40"
                        >
                          <SfProjectMessage id="/source_0048a9ba292e36b50b3434d9" /></button>
                      </div>
                    )}
                  {member.role === "player" && pendingHumanResponse && (
                    <div
                      className="mt-3 rounded border border-accent/30 bg-accent/5 p-3 text-xs"
                      data-testid="online-ttrpg-human-response"
                    >
                      <strong className="text-text-primary"><SfProjectMessage id="/source_e4c65424f15a50fffa9eae64" /></strong>
                      <p className="mt-1 leading-5 text-text-muted">
                        <SfProjectMessage id="/source_3b7de321983b7d2f80d0cdcd" /></p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <select
                          aria-label={sfProjectCopy.text("/source_11def7e91bb85692894a2cd1")}
                          value={humanResponseKind}
                          onChange={(event) =>
                            setHumanResponseKind(
                              event.target.value as
                                | "speak"
                                | "act-narratively",
                            )
                          }
                          className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                        >
                          <option value="speak"><SfProjectMessage id="/source_f43cf910c5acdb3de89999f8" /></option>
                          <option value="act-narratively"><SfProjectMessage id="/source_be7c776eca377d03dde365f9" /></option>
                        </select>
                        <select
                          aria-label={sfProjectCopy.text("/source_3797b3f4de86ef3c45eea494")}
                          value={humanResponseAudience}
                          onChange={(event) =>
                            setHumanResponseAudience(
                              event.target.value as "party" | "gm-only",
                            )
                          }
                          className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                        >
                          <option value="party"><SfProjectMessage id="/source_c738a9940a2d73e3f8cd6856" /></option>
                          <option value="gm-only"><SfProjectMessage id="/source_7f1d4cf2105b0489f36bc572" /></option>
                        </select>
                      </div>
                      <textarea
                        aria-label={sfProjectCopy.text("/source_69ef1ffcefc0befe2b4b5518")}
                        value={humanResponseText}
                        onChange={(event) => setHumanResponseText(event.target.value)}
                        rows={3}
                        maxLength={10_000}
                        className="mt-2 w-full rounded border border-border bg-bg-base p-2 text-xs text-text-primary"
                      />
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          disabled={busy || !humanResponseText.trim()}
                          onClick={() =>
                            void run(async () => {
                              await enqueue(
                                "human.response",
                                {
                                  actionSequence:
                                    pendingHumanResponse.actionSequence,
                                  actionReceiptKey:
                                    pendingHumanResponse.actionReceiptKey,
                                  responseKind: humanResponseKind,
                                  text: humanResponseText,
                                  audience: humanResponseAudience,
                                },
                                member.actorKey,
                              );
                              setHumanResponseText("");
                            })
                          }
                          className="rounded bg-accent px-2 py-1 text-[10px] text-white disabled:opacity-40"
                        >
                          <SfProjectMessage id="/source_5a0f689337ce2b2285d0ff27" /></button>
                        <button
                          disabled={busy}
                          onClick={() =>
                            void run(() =>
                              enqueue(
                                "human.response",
                                {
                                  actionSequence:
                                    pendingHumanResponse.actionSequence,
                                  actionReceiptKey:
                                    pendingHumanResponse.actionReceiptKey,
                                  responseKind: "decline",
                                  text: "",
                                  audience: humanResponseAudience,
                                },
                                member.actorKey,
                              ),
                            )
                          }
                          className="rounded border border-border px-2 py-1 text-[10px] text-text-primary disabled:opacity-40"
                        >
                          <SfProjectMessage id="/source_13fa4ab1649039e3c1fc4770" /></button>
                      </div>
                    </div>
                  )}
                  {(campaignView?.humanResponses ?? [])
                    .filter(
                      (response) =>
                        latestAction == null ||
                        response.actionSequence === latestAction.eventSequence,
                    )
                    .slice(-10)
                    .map((response) => (
                      <div
                        key={response.responseKey}
                        className="mt-2 rounded border border-border bg-bg-surface p-2 text-xs"
                      >
                        <strong className="text-text-primary">
                          {props.characterNames[response.actorKey] ??
                            response.actorKey}
                          {response.audience === "gm-only"
                            ? <SfProjectMessage2 id="/source_8a4c7bd7ccc75ee4418c93cb" />
                            : <SfProjectMessage2 id="/source_96094d3c56bab343241d286f" />}
                        </strong>
                        <p className="mt-1 whitespace-pre-wrap text-text-secondary">
                          {response.text}
                        </p>
                      </div>
                    ))}
                </section>
              )}

              {member.role === "gm" && campaignView.gmControls && (
                <section
                  className="rounded border border-warning/30 bg-warning/5 p-3"
                  data-testid="online-ttrpg-gm-controls"
                >
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-warning" />
                    <strong className="text-xs text-text-primary">
                      <SfProjectMessage id="/source_d0c24872f6f5e41d379e6276" /></strong>
                  </div>
                  <div className="mt-3 grid gap-3 lg:grid-cols-3">
                    <div className="rounded border border-border bg-bg-surface p-2">
                      <strong className="text-[10px] text-text-secondary">
                        <SfProjectMessage id="/source_5224c4a808a112380ecbd037" /></strong>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {campaignView.gmControls.openableScenes.map((scene) => (
                          <button
                            key={scene.sceneKey}
                            disabled={
                              busy || campaignView.safety.status === "paused"
                            }
                            onClick={() =>
                              void run(() =>
                                enqueue(
                                  "scene.open",
                                  { sceneKey: scene.sceneKey },
                                  null,
                                ),
                              )
                            }
                            className="rounded border border-border px-2 py-1 text-[10px] text-text-primary disabled:opacity-40"
                          >
                            {scene.title}
                          </button>
                        ))}
                        {campaignView.gmControls.openableScenes.length ===
                          0 && (
                          <span className="text-[10px] text-text-muted">
                            <SfProjectMessage id="/source_7ad7064f4bfefd77c299ea0b" /></span>
                        )}
                      </div>
                    </div>
                    <div className="rounded border border-border bg-bg-surface p-2">
                      <strong className="text-[10px] text-text-secondary">
                        <SfProjectMessage id="/source_2d3e6755f7a89b328bf637a4" /></strong>
                      <select
                        value={clueActorKey}
                        onChange={(event) =>
                          setClueActorKey(event.target.value)
                        }
                        aria-label={sfProjectCopy.text("/source_577420c6d89ae40d2751513f")}
                        className="mt-2 w-full rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                      >
                        {props.selectedCharacterKeys.map((key) => (
                          <option key={key} value={key}>
                            {props.characterNames[key] ?? key}
                          </option>
                        ))}
                      </select>
                      <div className="mt-2 space-y-1">
                        {campaignView.gmControls.currentClues.map((clue) => (
                          <div
                            key={clue.clueKey}
                            className="rounded bg-bg-base p-2 text-[10px]"
                          >
                            <strong className="text-text-primary">
                              {clue.title}
                            </strong>
                            <p className="mt-1 text-text-muted">
                              {clue.description}
                            </p>
                            {clue.visibility !== "gm-only" && (
                              <div className="mt-1 flex gap-1">
                                <button
                                  disabled={
                                    busy ||
                                    clue.discoveryVisibility != null ||
                                    !clueActorKey
                                  }
                                  onClick={() =>
                                    void run(() =>
                                      enqueue(
                                        "clue.reveal",
                                        {
                                          clueKey: clue.clueKey,
                                          actorKey: clueActorKey,
                                          visibility: "private",
                                        },
                                        clueActorKey,
                                      ),
                                    )
                                  }
                                  className="rounded border border-border px-1.5 py-0.5 disabled:opacity-40"
                                >
                                  <SfProjectMessage id="/source_1312879be7dbac294366ece3" /></button>
                                <button
                                  disabled={
                                    busy ||
                                    clue.discoveryVisibility === "party" ||
                                    !clueActorKey
                                  }
                                  onClick={() =>
                                    void run(() =>
                                      enqueue(
                                        "clue.reveal",
                                        {
                                          clueKey: clue.clueKey,
                                          actorKey: clueActorKey,
                                          visibility: "party",
                                        },
                                        clueActorKey,
                                      ),
                                    )
                                  }
                                  className="rounded border border-border px-1.5 py-0.5 disabled:opacity-40"
                                >
                                  {clue.discoveryVisibility === "private"
                                    ? <SfProjectMessage2 id="/source_ccfc314043e8728ab44006d1" />
                                    : <SfProjectMessage2 id="/source_5f2677518d3b83c1bbf58c1e" />}
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="rounded border border-border bg-bg-surface p-2">
                      <strong className="text-[10px] text-text-secondary">
                        <SfProjectMessage id="/source_cf929ea8759c5a325309e125" /></strong>
                      <textarea
                        value={narrationText}
                        onChange={(event) =>
                          setNarrationText(event.target.value)
                        }
                        rows={3}
                        aria-label={sfProjectCopy.text("/source_1cab2bd2fbdbc406b87e718f")}
                        className="mt-2 w-full rounded border border-border bg-bg-base p-2 text-[10px] text-text-primary"
                      />
                      <button
                        disabled={
                          busy ||
                          !latestAction ||
                          !narrationText.trim() ||
                          campaignView.recentNarrations.some(
                            (item) =>
                              item.actionSequence ===
                              latestAction.eventSequence,
                          )
                        }
                        onClick={() =>
                          void run(async () => {
                            await enqueue(
                              "gm.narrate",
                              {
                                actionSequence: latestAction!.eventSequence,
                                text: narrationText,
                              },
                              null,
                            );
                            setNarrationText("");
                          })
                        }
                        className="mt-1 rounded border border-border px-2 py-1 text-[10px] disabled:opacity-40"
                      >
                        <SfProjectMessage id="/source_760e1c4923f3ac5589b19095" /></button>
                      <textarea
                        aria-label={sfProjectCopy.text("/source_66da7bacf677d741bcf2958e")}
                        rows={2}
                        maxLength={4_000}
                        value={onlineAiGmObjective}
                        onChange={(event) => setOnlineAiGmObjective(event.target.value)}
                        className="mt-2 w-full rounded border border-border bg-bg-base p-2 text-[10px] text-text-primary"
                      />
                      <button
                        disabled={
                          busy ||
                          campaignView.safety.status === "paused" ||
                          !latestAction ||
                          !onlineAiGmObjective.trim() ||
                          campaignView.recentNarrations.some(
                            item => item.actionSequence === latestAction.eventSequence,
                          )
                        }
                        onClick={() => void run(() => enqueue("ai.gm.narrate", {
                          objective: onlineAiGmObjective,
                        }, null))}
                        className="mt-1 rounded bg-purple-600 px-2 py-1 text-[10px] text-white disabled:opacity-40"
                      >
                        <SfProjectMessage id="/source_3243d5c0f4f249088ac8766e" /></button>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {campaignView.gmControls.endings.map((ending) => (
                          <button
                            key={ending.endingKey}
                            disabled={busy || !ending.enabled}
                            onClick={() =>
                              void run(() =>
                                enqueue(
                                  "ending.choose",
                                  { endingKey: ending.endingKey },
                                  null,
                                ),
                              )
                            }
                            className="rounded border border-border px-2 py-1 text-[10px] disabled:opacity-40"
                          >
                            {ending.title}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div
                      className="rounded border border-border bg-bg-surface p-2"
                      data-testid="online-ttrpg-effect-plan"
                    >
                      <strong className="text-[10px] text-text-secondary">
                        <SfProjectMessage id="/source_7baf99d644f39b4bc2a4c2c0" /></strong>
                      <p className="mt-1 text-[9px] leading-4 text-text-muted">
                        <SfProjectMessage id="/source_52b62c577de3e875154925cf" /></p>
                      <div className="mt-2 grid gap-1.5">
                        <select
                          aria-label={sfProjectCopy.text("/source_5ad964ef83b854c8cb1b4425")}
                          value={onlineEffectKind}
                          onChange={(event) => setOnlineEffectKind(event.target.value as typeof onlineEffectKind)}
                          className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                        >
                          <option value="clock"><SfProjectMessage id="/source_8d58b2ceb684704d8e98501e" /></option>
                          <option value="xp"><SfProjectMessage id="/source_2ca7c437c5e480c77596a696" /></option>
                          <option value="relationship"><SfProjectMessage id="/source_b4e96a07d324b568ff4efefb" /></option>
                          <option value="resource.gain"><SfProjectMessage id="/source_e45a070e24ec96a8082bb8da" /></option>
                          <option value="resource.spend"><SfProjectMessage id="/source_67a7e03e87b3e3e49798a71d" /></option>
                        </select>
                        <select
                          aria-label={sfProjectCopy.text("/source_1c8e6bb457db12e67929284f")}
                          value={resolvedEffectActorKey}
                          onChange={(event) => setOnlineEffectActorKey(event.target.value)}
                          className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                        >
                          {campaignView.actors.filter(actor => actor.role === "player").map(actor => (
                            <option key={actor.actorKey} value={actor.actorKey}>{actor.name}</option>
                          ))}
                        </select>
                        {onlineEffectKind === "clock" && (
                          <select
                            aria-label={sfProjectCopy.text("/source_dee059e9680aa9b697ad9a55")}
                            value={resolvedEffectClockKey}
                            onChange={(event) => setOnlineEffectClockKey(event.target.value)}
                            className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                          >
                            {campaignView.clocks.map(clock => (
                              <option key={clock.clockKey} value={clock.clockKey}>
                                {clock.title} · {clock.current}/{clock.maximum}
                              </option>
                            ))}
                          </select>
                        )}
                        {(onlineEffectKind === "resource.gain" || onlineEffectKind === "resource.spend") && (
                          <select
                            aria-label={sfProjectCopy.text("/source_21ee9f58242f149912c34d1b")}
                            value={resolvedEffectResourceKey}
                            onChange={(event) => setOnlineEffectResourceKey(event.target.value)}
                            className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                          >
                            {(resolvedEffectActor?.resources ?? []).map(resource => (
                              <option key={resource.key} value={resource.key}>
                                {resource.name} · {resource.current}/{resource.maximum}
                              </option>
                            ))}
                          </select>
                        )}
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="number"
                            aria-label={sfProjectCopy.text("/source_56b7754a995c4dcd2677560b")}
                            value={onlineEffectAmount}
                            onChange={(event) => setOnlineEffectAmount(event.target.value)}
                            className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                          />
                          <select
                            aria-label={sfProjectCopy.text("/source_077481face23ff48a37942d7")}
                            value={onlineEffectAudience}
                            onChange={(event) => setOnlineEffectAudience(event.target.value as typeof onlineEffectAudience)}
                            className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                          >
                            <option value="party"><SfProjectMessage id="/source_c738a9940a2d73e3f8cd6856" /></option>
                            <option value="actor"><SfProjectMessage id="/source_3c3b588b1e5043fc433f71bf" /></option>
                            <option value="gm"><SfProjectMessage id="/source_8630d54991dfaab24bee9156" /></option>
                          </select>
                        </div>
                        <textarea
                          aria-label={sfProjectCopy.text("/source_e8070f7453207679a0984e53")}
                          rows={2}
                          maxLength={4_000}
                          value={onlineEffectReason}
                          onChange={(event) => setOnlineEffectReason(event.target.value)}
                          className="rounded border border-border bg-bg-base p-2 text-[10px] text-text-primary"
                        />
                        <label className="flex items-center gap-2 text-[10px] text-text-secondary"><SfProjectMessage id="/source_052014376a0fa69e2ccfbafc" params={{p0: (<input
                            type="checkbox"
                            aria-label={sfProjectCopy.text("/source_ffb6f0c09c11ea1d00558ad8")}
                            checked={onlineEffectRequiresChoice}
                            onChange={(event) => setOnlineEffectRequiresChoice(event.target.checked)}
                          />)}} /></label>
                        {onlineEffectRequiresChoice && (
                          <div className="grid grid-cols-2 gap-1.5">
                            <select
                              aria-label={sfProjectCopy.text("/source_ece3b148b5b1a79a63d45cdd")}
                              value={onlineAlternativeEffectKind}
                              onChange={(event) => setOnlineAlternativeEffectKind(event.target.value as typeof onlineAlternativeEffectKind)}
                              className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                            >
                              <option value="clock"><SfProjectMessage id="/source_8d58b2ceb684704d8e98501e" /></option>
                              <option value="xp"><SfProjectMessage id="/source_2ca7c437c5e480c77596a696" /></option>
                              <option value="relationship"><SfProjectMessage id="/source_b4e96a07d324b568ff4efefb" /></option>
                              <option value="resource.gain"><SfProjectMessage id="/source_e45a070e24ec96a8082bb8da" /></option>
                              <option value="resource.spend"><SfProjectMessage id="/source_67a7e03e87b3e3e49798a71d" /></option>
                            </select>
                            <input
                              type="number"
                              aria-label={sfProjectCopy.text("/source_9a77101340f8159afaf09464")}
                              value={onlineAlternativeEffectAmount}
                              onChange={(event) => setOnlineAlternativeEffectAmount(event.target.value)}
                              className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                            />
                          </div>
                        )}
                        <button
                          disabled={
                            busy ||
                            campaignView.safety.status === "paused" ||
                            !latestAction ||
                            latestAction.outcome === "hidden" ||
                            latestActionHasEffect ||
                            !resolvedEffectActorKey ||
                            !onlineEffectReason.trim() ||
                            !Number.isFinite(Number(onlineEffectAmount)) ||
                            Number(onlineEffectAmount) === 0 ||
                            (onlineEffectRequiresChoice && (!Number.isFinite(Number(onlineAlternativeEffectAmount)) || Number(onlineAlternativeEffectAmount) === 0)) ||
                            (onlineEffectKind === "clock" && (!resolvedEffectClockKey || !Number.isInteger(Number(onlineEffectAmount)) || Number(onlineEffectAmount) < 1)) ||
                            (onlineEffectRequiresChoice && onlineAlternativeEffectKind === "clock" && (!resolvedEffectClockKey || !Number.isInteger(Number(onlineAlternativeEffectAmount)) || Number(onlineAlternativeEffectAmount) < 1)) ||
                            ((onlineEffectKind === "resource.gain" || onlineEffectKind === "resource.spend") && !resolvedEffectResourceKey)
                          }
                          onClick={() => void run(async () => {
                            const action = latestAction!;
                            const amount = Number(onlineEffectAmount);
                            const effects = [
                              buildOnlineEffect(onlineEffectKind, amount, "primary"),
                              ...(onlineEffectRequiresChoice
                                ? [buildOnlineEffect(onlineAlternativeEffectKind, Number(onlineAlternativeEffectAmount), "alternative")]
                                : []),
                            ];
                            await enqueue(onlineEffectRequiresChoice ? "effects.choice.propose" : "effects.apply", {
                              actionSequence: action.eventSequence,
                              ...(onlineEffectRequiresChoice ? { ownerActorKey: resolvedEffectActorKey } : {}),
                              plan: {
                                schema: "storyforge.ttrpg-effect-plan",
                                version: 2,
                                planKey: `online.effect.${action.eventSequence}`,
                                degree: action.outcome === "automatic" ? "success" : action.outcome,
                                sourceEventId: `event.${action.eventSequence}`,
                                ruleRef: action.actionKey,
                                reason: onlineEffectReason,
                                audience: onlineEffectRequiresChoice
                                  ? `actor:${resolvedEffectActorKey}`
                                  : onlineEffectAudience === "actor"
                                  ? `actor:${resolvedEffectActorKey}`
                                  : onlineEffectAudience,
                                status: onlineEffectRequiresChoice ? "pending-choice" : "immediate",
                                effects,
                              },
                            }, null);
                          })}
                          className="rounded bg-accent px-2 py-1 text-[10px] text-white disabled:opacity-40"
                        >
                          {latestActionHasEffect
                            ? <SfProjectMessage2 id="/source_e1480b01868f05c8926215f3" />
                            : onlineEffectRequiresChoice
                              ? <SfProjectMessage2 id="/source_ef1a674a9035f86795553c26" />
                              : <SfProjectMessage2 id="/source_278ef4077aac07104fdbfed2" />}
                        </button>
                      </div>
                      <div className="mt-2 space-y-1">
                        {campaignView.effectReceipts.slice(-5).map(receipt => (
                          <div key={receipt.eventSequence} className="rounded bg-bg-base p-1.5 text-[9px] text-text-muted">
                            #{receipt.eventSequence} · {receipt.degree} · {receipt.reason}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div
                      className="rounded border border-border bg-bg-surface p-2"
                      data-testid="online-ttrpg-campaign-session"
                    >
                      <strong className="text-[10px] text-text-secondary">
                        <SfProjectMessage id="/source_0620a46fdc8a08ae6758dbcd" /></strong>
                      {!activeOnlineCampaignSession ? (
                        <div className="mt-2 grid gap-1.5">
                          <input
                            aria-label={sfProjectCopy.text("/source_25f3fd4ba9d00ebb3fb39fd0")}
                            value={onlineSessionTitle}
                            onChange={(event) => setOnlineSessionTitle(event.target.value)}
                            placeholder={sfProjectCopy2.text("/source_12516c33c9eca7ed66798073", {p0: (`${(campaignView.continuity.playSessions.length + 1)}`)})}
                            className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                          />
                          <button
                            disabled={busy || campaignView.safety.status === "paused"}
                            onClick={() => void run(async () => {
                              const ordinal = campaignView.continuity.playSessions.length + 1;
                              await enqueue("campaign.session.start", {
                                title: onlineSessionTitle.trim() || getSfInitialCopy().text("/source_12516c33c9eca7ed66798073", {p0: `${(ordinal)}`}),
                              }, null);
                              setOnlineSessionTitle("");
                            })}
                            className="rounded border border-accent/40 bg-accent/5 px-2 py-1 text-[10px] text-accent disabled:opacity-40"
                          >
                            <SfProjectMessage id="/source_408b28b14d968d7fc3184c41" /></button>
                        </div>
                      ) : (
                        <div className="mt-2 grid gap-1.5">
                          <p className="text-[9px] text-text-muted"><SfProjectMessage id="/source_e5837e0d360beac82466ee79" params={{p0: (activeOnlineCampaignSession.title)}} /></p>
                          <textarea
                            aria-label={sfProjectCopy.text("/source_c1596b3f8b0ea63485987fef")}
                            rows={2}
                            value={onlineSessionPublicNote}
                            onChange={(event) => setOnlineSessionPublicNote(event.target.value)}
                            placeholder={sfProjectCopy.text("/source_1cfdce34f0c98c5f6296cc99")}
                            className="rounded border border-border bg-bg-base p-2 text-[10px] text-text-primary"
                          />
                          <textarea
                            aria-label={sfProjectCopy.text("/source_b4b1ea3b74aabd9fd727512c")}
                            rows={2}
                            value={onlineSessionMemory}
                            onChange={(event) => setOnlineSessionMemory(event.target.value)}
                            placeholder={sfProjectCopy.text("/source_92ef64e1a5988336e6043c9e")}
                            className="rounded border border-border bg-bg-base p-2 text-[10px] text-text-primary"
                          />
                          <select
                            aria-label={sfProjectCopy.text("/source_74d13a548a3fffc8a550bf03")}
                            value={onlineSessionMemoryAudience}
                            onChange={(event) => setOnlineSessionMemoryAudience(
                              event.target.value as "party" | "gm-only" | `actor:${string}`,
                            )}
                            className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                          >
                            <option value="party"><SfProjectMessage id="/source_8dcf9604dd0663551e9b7b2b" /></option>
                            <option value="gm-only"><SfProjectMessage id="/source_8630d54991dfaab24bee9156" /></option>
                            {activeOnlineCampaignSession.participantKeys.map(actorKey => (
                              <option key={actorKey} value={`actor:${actorKey}`}><SfProjectMessage id="/source_8213e503419ee907f059e39b" params={{p0: (props.characterNames[actorKey] ?? actorKey)}} /></option>
                            ))}
                          </select>
                          <button
                            disabled={busy || campaignView.safety.status === "paused"}
                            onClick={() => void run(async () => {
                              await enqueue("campaign.session.complete", {
                                publicNote: onlineSessionPublicNote,
                                memorySummary: onlineSessionMemory,
                                memoryAudience: onlineSessionMemoryAudience,
                              }, null);
                              setOnlineSessionPublicNote("");
                              setOnlineSessionMemory("");
                              setOnlineSessionMemoryAudience("party");
                            })}
                            className="rounded border border-success/40 bg-success/5 px-2 py-1 text-[10px] text-success disabled:opacity-40"
                          >
                            <SfProjectMessage id="/source_af6186be4d06d62c6873a04e" /></button>
                        </div>
                      )}
                      <div className="mt-2 space-y-1">
                        {campaignView.continuity.playSessions.slice(-5).map(session => (
                          <div key={session.sessionKey} className="rounded bg-bg-base p-1.5 text-[9px] text-text-muted">
                            {session.title} · {session.status === "active" ? <SfProjectMessage2 id="/source_dc9591e56d502b436c29bdd2" /> : <SfProjectMessage2 id="/source_d79b1d0e5c61745ba89a882e" />}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {campaignView.tabletop && (
                <TtrpgTabletopSurface
                  tabletop={campaignView.tabletop}
                  viewerRole={member.role}
                  viewerActorKey={member.actorKey}
                  selectedTokenKey={selectedOnlineTokenKey}
                  disabled={busy || campaignView.safety.status === "paused"}
                  resolveEntityName={(entityKey) =>
                    campaignView.actors.find(
                      (actor) => actor.actorKey === entityKey,
                    )?.name ?? entityKey
                  }
                  onSelectToken={setSelectedOnlineTokenKey}
                  onMoveToken={({ tokenKey, x, y, controllerKey }) =>
                    run(() =>
                      enqueue(
                        "tabletop.move",
                        { tokenKey, x, y },
                        controllerKey,
                      ),
                    )
                  }
                  onSetFog={({ fogKey, revealed }) =>
                    run(() =>
                      enqueue("tabletop.fog", { fogKey, revealed }, null),
                    )
                  }
                  onSetLayer={({ layerKey, visible }) =>
                    run(() =>
                      enqueue("tabletop.layer", { layerKey, visible }, null),
                    )
                  }
                  testId="online-ttrpg-tabletop-controls"
                  label={sfProjectCopy.text("/source_566e1bcf824d86e14e0d193c")}
                />
              )}

              <div className="grid gap-3 lg:grid-cols-4">
                <section
                  className="rounded border border-border bg-bg-surface p-3"
                  data-testid="online-ttrpg-inventory"
                >
                  <div className="flex items-center gap-2">
                    <ScrollText className="h-4 w-4 text-accent" />
                    <strong className="text-xs text-text-primary">
                      <SfProjectMessage id="/source_bbeea35b6864f485501275d5" /></strong>
                  </div>
                  {member.role === "gm" && campaignView.gmControls && (
                    <div className="mt-2 space-y-2 rounded border border-border bg-bg-base p-2">
                      <select
                        aria-label={sfProjectCopy.text("/source_fabc871c11a046e6048160ff")}
                        value={onlineGrantItemKey}
                        onChange={(event) => setOnlineGrantItemKey(event.target.value)}
                        className="w-full rounded border border-border bg-bg-surface px-2 py-1 text-[10px] text-text-primary"
                      >
                        <option value=""><SfProjectMessage id="/source_bd549cf82872550548a9778e" /></option>
                        {campaignView.gmControls.itemDefinitions.map(item => (
                          <option key={item.itemKey} value={item.itemKey}>{item.title}</option>
                        ))}
                      </select>
                      <select
                        aria-label={sfProjectCopy.text("/source_bcaa2e98d611923fbf5d1e19")}
                        value={onlineGrantOwnerKey}
                        onChange={(event) => setOnlineGrantOwnerKey(event.target.value)}
                        className="w-full rounded border border-border bg-bg-surface px-2 py-1 text-[10px] text-text-primary"
                      >
                        {campaignView.actors.filter(actor => actor.role === "player").map(actor => (
                          <option key={actor.actorKey} value={actor.actorKey}>{actor.name}</option>
                        ))}
                      </select>
                      <button
                        disabled={busy || !onlineGrantItemKey || !onlineGrantOwnerKey}
                        onClick={() => void run(async () => {
                          await enqueue("item.command", { operation: {
                            kind: "grant",
                            instanceId: `item.online.${roomProjection!.roomSequence + 1}.${onlineGrantItemKey}`,
                            definitionRef: onlineGrantItemKey,
                            ownerRef: onlineGrantOwnerKey,
                            locationRef: null,
                            quantity: 1,
                          } }, null);
                          setOnlineGrantItemKey("");
                        })}
                        className="rounded bg-accent px-2 py-1 text-[10px] text-white disabled:opacity-40"
                      >
                        <SfProjectMessage id="/source_bb30b018f00232b242325a89" /></button>
                      <div className="flex flex-wrap gap-1">
                        {(["short-rest", "long-rest"] as const).map(restKind => (
                          <button
                            key={restKind}
                            disabled={busy || campaignView.safety.status === "paused"}
                            onClick={() => void run(() => enqueue("rest.complete", {
                              restKey: `rest.online.${roomProjection!.roomSequence + 1}.${restKind}`,
                              restKind,
                              actorKeys: props.selectedCharacterKeys,
                              reason: restKind === "short-rest"
                                ? getSfInitialCopy().text("/source_45705e112e9baf83fd0b76a4")
                                : getSfInitialCopy().text("/source_3ebeba231fb45fc148dbd23a"),
                            }, null))}
                            className="rounded border border-border px-2 py-1 text-[10px] text-text-primary disabled:opacity-40"
                          >
                            {restKind === "short-rest" ? <SfProjectMessage2 id="/source_1cf8ee69922944e31d9dcf9b" /> : <SfProjectMessage2 id="/source_e8702ff6400d838e80866580" />}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="mt-2 space-y-1">
                    {campaignView.inventory.map((item) => (
                      <div
                        key={item.itemInstanceId}
                        className="rounded bg-bg-base p-2 text-[10px]"
                      >
                        <strong className="text-text-primary">
                          {item.title}
                        </strong>
                        <p className="mt-1 text-text-muted"><SfProjectMessage id="/source_01a35849853710126955418c" params={{p0: (item.quantity), p1: (item.charges == null
                            ? ""
                            : getSfHelperCopy().text("/source_1bb8fd33bc573bb8d3c7c9e7",{p0:(`${(item.charges)}`)})), p2: (item.durability == null
                            ? ""
                            : getSfHelperCopy().text("/source_ad8ea2d97a0759d92c92bbcc",{p0:(`${(item.durability)}`)})), p3: (item.equippedSlots.length
                            ? ` · ${item.equippedSlots.join("、")}`
                            : "")}} /></p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {item.canUse && (
                            <button
                              disabled={busy || campaignView.safety.status === "paused"}
                              onClick={() => void run(() => enqueue("item.command", { operation: {
                                kind: "use",
                                instanceId: item.itemInstanceId,
                                expectedOwnerRef: item.ownerRef,
                                amount: 1,
                              } }, member.role === "player" ? member.actorKey : null))}
                              className="rounded border border-border px-1.5 py-0.5 disabled:opacity-40"
                            ><SfProjectMessage id="/source_305f493c60a6baac885188a8" /></button>
                          )}
                          {item.requiresAttunement && item.attunedToActorRef !== item.ownerRef && item.ownerRef && (
                            <button
                              disabled={busy || campaignView.safety.status === "paused"}
                              onClick={() => void run(() => enqueue("item.command", { operation: {
                                kind: "attune",
                                instanceId: item.itemInstanceId,
                                expectedOwnerRef: item.ownerRef,
                              } }, member.role === "player" ? member.actorKey : null))}
                              className="rounded border border-border px-1.5 py-0.5 disabled:opacity-40"
                            ><SfProjectMessage id="/source_3dd97f4d27669a7fd47f2e20" /></button>
                          )}
                          {item.allowedEquipSlots.length > 0 && item.equippedSlots.length === 0 && item.ownerRef && (
                            <button
                              disabled={busy || campaignView.safety.status === "paused" || item.stateTags.includes("broken")}
                              onClick={() => void run(() => enqueue("item.command", { operation: {
                                kind: "equip",
                                instanceId: item.itemInstanceId,
                                expectedOwnerRef: item.ownerRef,
                                slots: item.allowedEquipSlots,
                              } }, member.role === "player" ? member.actorKey : null))}
                              className="rounded border border-border px-1.5 py-0.5 disabled:opacity-40"
                            ><SfProjectMessage id="/source_144a327039fee815aaee2481" /></button>
                          )}
                          {item.equippedSlots.length > 0 && item.ownerRef && (
                            <button
                              disabled={busy || campaignView.safety.status === "paused"}
                              onClick={() => void run(() => enqueue("item.command", { operation: {
                                kind: "unequip",
                                instanceId: item.itemInstanceId,
                                expectedOwnerRef: item.ownerRef,
                              } }, member.role === "player" ? member.actorKey : null))}
                              className="rounded border border-border px-1.5 py-0.5 disabled:opacity-40"
                            ><SfProjectMessage id="/source_048e6cea31c1f6bbb7f37a48" /></button>
                          )}
                          {item.ownerRef && campaignView.actors.filter(actor => actor.role === "player" && actor.actorKey !== item.ownerRef).length > 0 && (
                            <select
                              aria-label={sfProjectCopy2.text("/source_43e3f5fb2daa6ca0278110ee", {p0: (`${(item.title)}`)})}
                              defaultValue=""
                              disabled={busy || campaignView.safety.status === "paused"}
                              onChange={(event) => {
                                const destinationOwnerRef = event.target.value;
                                if (!destinationOwnerRef) return;
                                void run(() => enqueue("item.command", { operation: {
                                  kind: "transfer",
                                  instanceId: item.itemInstanceId,
                                  expectedOwnerRef: item.ownerRef,
                                  destinationOwnerRef,
                                } }, member.role === "player" ? member.actorKey : null));
                              }}
                              className="rounded border border-border bg-bg-surface px-1 py-0.5"
                            >
                              <option value=""><SfProjectMessage id="/source_89aa6aece7df41db5c30b8d9" /></option>
                              {campaignView.actors.filter(actor => actor.role === "player" && actor.actorKey !== item.ownerRef).map(actor => (
                                <option key={actor.actorKey} value={actor.actorKey}>{actor.name}</option>
                              ))}
                            </select>
                          )}
                          {member.role === "gm" && item.durability != null && item.maximumDurability != null && item.durability < item.maximumDurability && (
                            <button
                              disabled={busy || campaignView.safety.status === "paused"}
                              onClick={() => void run(() => enqueue("item.command", { operation: {
                                kind: "repair", instanceId: item.itemInstanceId, amount: 1,
                              } }, null))}
                              className="rounded border border-border px-1.5 py-0.5 disabled:opacity-40"
                            ><SfProjectMessage id="/source_661c15f75e7b1004c7085c57" /></button>
                          )}
                        </div>
                      </div>
                    ))}
                    {campaignView.inventory.length === 0 && (
                      <p className="text-[10px] text-text-muted">
                        <SfProjectMessage id="/source_53e800e0a64c4b94f10de035" /></p>
                    )}
                  </div>
                </section>
                <section className="rounded border border-border bg-bg-surface p-3">
                  <div className="flex items-center gap-2">
                    <ScrollText className="h-4 w-4 text-accent" />
                    <strong className="text-xs text-text-primary">
                      <SfProjectMessage id="/source_8be420a7fb63fe79e111f62a" /></strong>
                  </div>
                  <div className="mt-2 space-y-1">
                    {campaignView.visibleClues.map((clue) => (
                      <div
                        key={clue.clueKey}
                        className="rounded bg-bg-base p-2 text-[10px]"
                      >
                        <strong className="text-text-primary">
                          {clue.title}
                        </strong>
                        <p className="mt-1 text-text-muted">
                          {clue.description}
                        </p>
                      </div>
                    ))}
                    {campaignView.visibleClues.length === 0 && (
                      <p className="text-[10px] text-text-muted">
                        <SfProjectMessage id="/source_978b545bea93dcd73ed233a3" /></p>
                    )}
                    {campaignView.quests.map((quest) => (
                      <div
                        key={quest.questKey}
                        className="mt-2 text-[10px] text-text-secondary"
                      >
                        <strong>
                          {quest.status === "completed" ? "✓" : "○"}{" "}
                          {quest.title}
                        </strong>
                        <p className="text-text-muted">{quest.objective}</p>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="rounded border border-border bg-bg-surface p-3">
                  <div className="flex items-center gap-2">
                    <BookOpenText className="h-4 w-4 text-accent" />
                    <strong className="text-xs text-text-primary">
                      <SfProjectMessage id="/source_f60a3f9fc7bf51fbb5d29988" /></strong>
                  </div>
                  <div className="mt-2 space-y-1">
                    {campaignView.visibleHandouts.map((handout) => (
                      <details
                        key={handout.handoutKey}
                        className="rounded bg-bg-base p-2 text-[10px]"
                      >
                        <summary className="cursor-pointer text-text-primary">
                          {handout.title}
                        </summary>
                        <p className="mt-1 whitespace-pre-wrap text-text-muted">
                          {handout.body}
                        </p>
                      </details>
                    ))}
                  </div>
                </section>
                <section className="rounded border border-border bg-bg-surface p-3">
                  <div className="flex items-center gap-2">
                    <BookOpenText className="h-4 w-4 text-accent" />
                    <strong className="text-xs text-text-primary">
                      <SfProjectMessage id="/source_1c1ead382993398e9967417d" /></strong>
                  </div>
                  <div className="mt-2 max-h-48 space-y-1 overflow-auto">
                    {campaignView.ruleReference.map((entry) => (
                      <details
                        key={entry.key}
                        className="rounded bg-bg-base p-2 text-[10px]"
                      >
                        <summary className="cursor-pointer text-text-primary">
                          {entry.title}
                        </summary>
                        <p className="mt-1 text-text-muted">{entry.body}</p>
                      </details>
                    ))}
                  </div>
                </section>
              </div>
            </>
          )}

          {member.role === "gm" && (
            <div className="rounded border border-border bg-bg-surface p-3">
              <strong className="text-xs text-text-primary"><SfProjectMessage id="/source_8218f6a077a9cb5041381db8" params={{p0: (<Link2 className="mr-1 inline h-3.5 w-3.5" />)}} /></strong>
              <div className="mt-2 flex flex-wrap gap-2">
                <select
                  value={inviteRole}
                  onChange={(event) =>
                    setInviteRole(event.target.value as "player" | "spectator")
                  }
                  aria-label={sfProjectCopy.text("/source_e9458a5b75b398d25669dcc4")}
                  className="rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                >
                  <option value="player"><SfProjectMessage id="/source_991e63fe292063b64ae00e6a" /></option>
                  <option value="spectator"><SfProjectMessage id="/source_bea61c9e5cb386f1f3650dec" /></option>
                </select>
                {inviteRole === "player" && (
                  <select
                    value={selectedInviteActorKey}
                    onChange={(event) => setInviteActorKey(event.target.value)}
                    aria-label={sfProjectCopy.text("/source_ee09c4f46ecbaead337178d4")}
                    className="rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
                  >
                    {inviteCharacterKeys.map((key) => (
                      <option key={key} value={key}>
                        {campaignView?.actors.find(actor => actor.actorKey === key)?.name ?? props.characterNames[key] ?? key}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  disabled={
                    busy || (inviteRole === "player" && !selectedInviteActorKey)
                  }
                  onClick={() => void run(() => manageRoom({ kind: 'invite', role: inviteRole,
                    actorKey: inviteRole === 'player' ? selectedInviteActorKey : undefined }))}
                  className="rounded border border-accent px-3 py-1.5 text-xs text-accent disabled:opacity-40"
                >
                  <SfProjectMessage id="/source_fb23aa3c6faccf5f2ba5ee45" /></button>
              </div>
              {issuedInvite && (
                <div className="mt-2 rounded bg-bg-base p-2">
                  <div className="break-all font-mono text-[10px] text-text-secondary"><SfProjectMessage id="/source_210c98a07998bf0907d8d263" params={{p0: (roomId), p1: (<br />), p2: (issuedInvite.inviteId), p3: (<br />), p4: (issuedInvite.inviteToken)}} /></div>
                  <button
                    onClick={() =>
                      void navigator.clipboard?.writeText(invitationText)
                    }
                    className="mt-2 rounded border border-border px-2 py-1 text-[10px] text-text-secondary"
                  ><SfProjectMessage id="/source_bce26d18845f89b64d0e79b8" params={{p0: (<Copy className="mr-1 inline h-3 w-3" />)}} /></button>
                </div>
              )}
            </div>
          )}

          <div
            className="rounded border border-border bg-bg-surface p-3"
            data-testid="online-gm-transfer"
          >
            <strong className="text-xs text-text-primary">
              <SfProjectMessage id="/source_0c59bea320b153b60769db9a" /></strong>
            <p className="mt-1 text-[10px] leading-4 text-text-muted">
              <SfProjectMessage id="/source_d1be89d62c5b31a070be1ac8" /></p>
            {member.role === "gm" ? (
              <>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    disabled={busy}
                    onClick={() => void run(() => listRoomMembers())}
                    className="rounded border border-border px-2 py-1 text-[10px] text-text-secondary disabled:opacity-40"
                  >
                    <SfProjectMessage id="/source_b1d3d385ca424d732d04cedc" /></button>
                  <select
                    value={transferTargetMemberId}
                    onChange={(event) =>
                      setTransferTargetMemberId(event.target.value)
                    }
                    aria-label={sfProjectCopy.text("/source_66cfed71fe13ac2cc3f80cea")}
                    className="rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                  >
                    <option value=""><SfProjectMessage id="/source_cf24f29f4c0b6a6a5bc28577" /></option>
                    {roomMembers
                      .filter(
                        (row) =>
                          row.role === "player" &&
                          row.connected &&
                          row.actorKey,
                      )
                      .map((row) => (
                        <option key={row.memberId} value={row.memberId}>
                          {row.displayName} · {row.actorKey}
                        </option>
                      ))}
                  </select>
                  <button
                    disabled={busy || !transferTargetMemberId}
                    onClick={() => void run(() => manageRoom({ kind: 'propose-transfer', targetMemberId: transferTargetMemberId }))}
                    className="rounded border border-warning/60 px-2 py-1 text-[10px] text-warning disabled:opacity-40"
                  >
                    <SfProjectMessage id="/source_ca23b1896c04f04f6d3eb9db" /></button>
                </div>
                {pendingTransfer && (
                  <div className="mt-2 rounded bg-bg-base p-2 text-[10px] text-text-secondary"><SfProjectMessage id="/source_979200ef346513fa3368dfb1" params={{p0: (pendingTransfer.targetDisplayName ?? pendingTransfer.targetMemberId), p1: (<br />), p2: (<span className="font-mono">
                      {pendingTransfer.transferId}
                    </span>), p3: (<button
                      disabled={busy}
                      onClick={() => void run(() => manageRoom({ kind: 'cancel-transfer', transferId: pendingTransfer.transferId }))}
                      className="ml-2 rounded border border-danger/40 px-2 py-0.5 text-danger disabled:opacity-40"
                    >
                      <SfProjectMessage id="/source_147d53df94c3c665296d30ff" /></button>)}} /></div>
                )}
              </>
            ) : (
              <form
                className="mt-2 flex flex-wrap gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void run(async () => {
                    const transferId =
                      incomingGmTransferId.trim() ||
                      incomingTransfer?.transferId ||
                      "";
                    if (!transferId)
                      throw new SfProjectCopyError("/source_a2e5cff61c08e44617df2670", "请输入当前主持人发出的移交编号。");
                    await manageRoom({ kind: 'accept-transfer', transferId });
                  });
                }}
              >
                {incomingTransfer && (
                  <p
                    className="w-full rounded border border-warning/40 bg-warning/5 p-2 text-[10px] text-warning"
                    data-testid="incoming-gm-transfer"
                  ><SfProjectMessage id="/source_49fcf864a813d317e6527af0" params={{p0: (new Date(incomingTransfer.expiresAt).toLocaleTimeString(lang))}} /></p>
                )}
                <input
                  value={incomingGmTransferId}
                  onChange={(event) =>
                    setIncomingGmTransferId(event.target.value)
                  }
                  aria-label={sfProjectCopy.text("/source_af84c96fb4b85d73a45a113f")}
                  placeholder={sfProjectCopy.text("/source_34827908671ff17c0668891e")}
                  className="min-w-[260px] flex-1 rounded border border-border bg-bg-base px-2 py-1 text-[10px] text-text-primary"
                />
                <button
                  disabled={
                    busy || (!incomingGmTransferId.trim() && !incomingTransfer)
                  }
                  className="rounded border border-accent px-2 py-1 text-[10px] text-accent disabled:opacity-40"
                >
                  <SfProjectMessage id="/source_c72fbf239997347ba54f5c27" /></button>
              </form>
            )}
          </div>

          <div className="grid gap-3 lg:grid-cols-3">
            <form
              className="rounded border border-border bg-bg-surface p-3"
              onSubmit={(event) => {
                event.preventDefault();
                void run(async () => {
                  await enqueue("chat.message", { text: chatText });
                  setChatText("");
                });
              }}
            >
              <strong className="text-xs text-text-primary"><SfProjectMessage id="/source_6827bdc29358221e219352e5" params={{p0: (<MessageSquareText className="mr-1 inline h-3.5 w-3.5" />)}} /></strong>
              <div className="mt-2 max-h-28 space-y-1 overflow-auto">
                {roomProjection?.recentChat.map((message) => (
                  <div
                    key={message.sequence}
                    className="rounded bg-bg-base px-2 py-1 text-[10px]"
                  >
                    <strong className="text-text-primary">
                      {message.displayName}
                    </strong>
                    <span className="ml-2 text-text-secondary">
                      {message.text}
                    </span>
                  </div>
                ))}
              </div>
              <textarea
                value={chatText}
                onChange={(event) => setChatText(event.target.value)}
                rows={2}
                aria-label={sfProjectCopy.text("/source_7d87874b3aebd9aca1a0b952")}
                className="mt-2 w-full rounded border border-border bg-bg-base p-2 text-xs text-text-primary"
              />
              <button
                disabled={busy || !chatText.trim()}
                className="mt-2 rounded border border-border px-2 py-1 text-[10px] text-text-secondary disabled:opacity-40"
              >
                <SfProjectMessage3 id="/source_23f2bda03bd53f9ef78d0060" /></button>
            </form>
            <form
              className="rounded border border-border bg-bg-surface p-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (diceValidationError) {
                  setError(diceValidation);
                  return;
                }
                void run(() =>
                  enqueue("dice.request", { expression: diceExpression }),
                );
              }}
            >
              <strong className="text-xs text-text-primary"><SfProjectMessage id="/source_73d5ff877728ec2480b3413d" params={{p0: (<Dices className="mr-1 inline h-3.5 w-3.5" />)}} /></strong>
              <input
                value={diceExpression}
                onChange={(event) => setDiceExpression(event.target.value)}
                aria-label={sfProjectCopy.text("/source_740f0ad09f9aff12fb72f756")}
                aria-invalid={Boolean(diceValidationError)}
                pattern="[0-9]{1,3}[dD][0-9]{1,3}([+-][0-9]{1,5})?"
                title={sfProjectCopy.text("/source_9ef713fa613b597ba33f0d12")}
                className="mt-2 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
              />
              {diceValidationError && (
                <p className="mt-1 text-[9px] text-danger">
                  {diceValidationError}
                </p>
              )}
              <button
                disabled={
                  busy || !diceExpression.trim() || Boolean(diceValidationError)
                }
                className="mt-2 rounded border border-border px-2 py-1 text-[10px] text-text-secondary disabled:opacity-40"
              >
                <SfProjectMessage id="/source_c87d3093f0a9a65e7109ffdc" /></button>
            </form>
            <div className="rounded border border-border bg-bg-surface p-3">
              <strong className="text-xs text-text-primary"><SfProjectMessage id="/source_edc919b4fbc920659c199874" /></strong>
              <input
                value={safetyReason}
                onChange={(event) => setSafetyReason(event.target.value)}
                aria-label={sfProjectCopy.text("/source_bb99446b97c85ef7ae1e6af3")}
                className="mt-2 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
              />
              <div className="mt-2 flex gap-2">
                <button
                  disabled={busy || !safetyReason.trim()}
                  onClick={() =>
                    void run(() =>
                      enqueue("safety.pause", { reason: safetyReason }),
                    )
                  }
                  className="rounded border border-warning px-2 py-1 text-[10px] text-warning disabled:opacity-40"
                ><SfProjectMessage id="/source_ffe80dd3eb29e7eb3605537e" params={{p0: (<PauseCircle className="mr-1 inline h-3 w-3" />)}} /></button>
                {member.role === "gm" && (
                  <button
                    disabled={busy}
                    onClick={() => void run(() => enqueue("safety.resume", {}))}
                    className="rounded border border-success px-2 py-1 text-[10px] text-success disabled:opacity-40"
                  ><SfProjectMessage id="/source_2a8bd20f368f321db6224135" params={{p0: (<PlayCircle className="mr-1 inline h-3 w-3" />)}} /></button>
                )}
              </div>
            </div>
          </div>
          <div className="rounded border border-border bg-bg-surface p-3">
            <strong className="text-xs text-text-primary"><SfProjectMessage id="/source_c6fbcb93041ca37d4103f0b9" /></strong>
            <div className="mt-2 max-h-48 space-y-1 overflow-auto">
              {(snapshot?.events ?? []).slice(-20).map((event) => (
                <div
                  key={event.sequence}
                  className="flex gap-2 rounded bg-bg-base px-2 py-1 text-[10px]"
                >
                  <span className="font-mono text-text-muted">
                    #{event.sequence}
                  </span>
                  <span className="text-text-secondary">{event.eventType}</span>
                  <span className="ml-auto font-mono text-text-muted">
                    {event.resultingStateHash.slice(0, 10)}…
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="mt-3 rounded border border-danger/30 bg-danger/10 p-2 text-xs text-danger"
        >
          {error}
        </p>
      )}
    </section>
  );
}
