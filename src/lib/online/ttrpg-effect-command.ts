import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TtrpgEffectLedgerEntryV2,
  TtrpgEffectPlanV2,
  TtrpgPendingEffectChoiceV2,
} from "../types";
import { parseTtrpgEffectPlanV2 } from "../ttrpg/effect-plan";
import type { OnlineRoomMemberV1 } from "./room-authority";

export interface OnlineTtrpgEffectCommandV1 {
  actionSequence: number;
  plan: TtrpgEffectPlanV2;
}

export interface OnlineTtrpgEffectChoiceProposalCommandV1 {
  actionSequence: number;
  ownerActorKey: string;
  plan: TtrpgEffectPlanV2;
}

export interface OnlineTtrpgEffectChoiceResolutionCommandV1 {
  choiceKey: string;
  selectedEffectKey: string;
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_57aab3b0d8abe1b61039f5e8", `[online-ttrpg-effect] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message));
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)));
  }
  return value as Record<string, unknown>;
}

function exact(
  value: Record<string, unknown>,
  expected: readonly string[],
  label: string | SfProjectCopyFragment,
): void {
  const actual = Object.keys(value);
  if (
    actual.length !== expected.length ||
    actual.some((field) => !expected.includes(field))
  ) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_facb6b2f1c12a4570b2d1344",`${sfDetailP02} 字段不符合闭集协议`,{p0:sfDetailP02}))(sfCopyParameter(label)));
  }
}

/**
 * The client is never allowed to choose the EffectPlan idempotency key. The
 * authoritative adapter binds it to the authenticated room request commandId.
 */
export function buildOnlineTtrpgEffectCommandV1(input: {
  payload: unknown;
  commandId: string;
}): OnlineTtrpgEffectCommandV1 {
  const root = record(input.payload, "effects.apply.payload");
  exact(root, ["actionSequence", "plan"], "effects.apply.payload");
  if (
    !Number.isInteger(root.actionSequence) ||
    Number(root.actionSequence) < 1 ||
    Number(root.actionSequence) > Number.MAX_SAFE_INTEGER
  ) {
    fail(new SfProjectCopyText("/source_a2978ff8f86eb76e58162940","actionSequence 无效"));
  }
  const plan = record(root.plan, "effects.apply.payload.plan");
  exact(
    plan,
    [
      "schema",
      "version",
      "planKey",
      "degree",
      "sourceEventId",
      "ruleRef",
      "reason",
      "audience",
      "status",
      "effects",
    ],
    "effects.apply.payload.plan",
  );
  return {
    actionSequence: Number(root.actionSequence),
    plan: parseTtrpgEffectPlanV2({
      ...structuredClone(plan),
      idempotencyKey: input.commandId,
    }),
  };
}

export function buildOnlineTtrpgEffectChoiceProposalCommandV1(input: {
  payload: unknown;
  commandId: string;
}): OnlineTtrpgEffectChoiceProposalCommandV1 {
  const root = record(input.payload, "effects.choice.propose.payload");
  exact(root, ["actionSequence", "ownerActorKey", "plan"], "effects.choice.propose.payload");
  if (!Number.isInteger(root.actionSequence) || Number(root.actionSequence) < 1) {
    fail(new SfProjectCopyText("/source_a2978ff8f86eb76e58162940","actionSequence 无效"));
  }
  if (typeof root.ownerActorKey !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(root.ownerActorKey)) {
    fail(new SfProjectCopyText("/source_5fcd14e460a6e94f28b65dbe","ownerActorKey 无效"));
  }
  const plan = record(root.plan, "effects.choice.propose.payload.plan");
  exact(
    plan,
    [
      "schema", "version", "planKey", "degree", "sourceEventId", "ruleRef",
      "reason", "audience", "status", "effects",
    ],
    "effects.choice.propose.payload.plan",
  );
  return {
    actionSequence: Number(root.actionSequence),
    ownerActorKey: root.ownerActorKey,
    plan: parseTtrpgEffectPlanV2({
      ...structuredClone(plan),
      idempotencyKey: input.commandId,
    }),
  };
}

export function parseOnlineTtrpgEffectChoiceResolutionCommandV1(
  payload: unknown,
): OnlineTtrpgEffectChoiceResolutionCommandV1 {
  const root = record(payload, "effects.choice.resolve.payload");
  exact(root, ["choiceKey", "selectedEffectKey"], "effects.choice.resolve.payload");
  for (const field of ["choiceKey", "selectedEffectKey"] as const) {
    if (typeof root[field] !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(root[field])) {
      fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(field)));
    }
  }
  return { choiceKey: root.choiceKey as string, selectedEffectKey: root.selectedEffectKey as string };
}

export function createOnlineTtrpgEffectChoiceVisiblePayloadsV1(input: {
  choice: TtrpgPendingEffectChoiceV2;
  members: OnlineRoomMemberV1[];
}): {
  publicPayload: unknown;
  gmPrivatePayload: TtrpgPendingEffectChoiceV2;
  privatePayloadByMemberId?: Record<string, TtrpgPendingEffectChoiceV2>;
} {
  const choice = structuredClone(input.choice);
  const memberId = input.members.find(
    member => member.role === "player" && member.actorKey === choice.ownerActorKey,
  )?.memberId;
  return {
    publicPayload: { proposed: true, visibility: "restricted", ownerActorKey: choice.ownerActorKey },
    gmPrivatePayload: choice,
    privatePayloadByMemberId: memberId ? { [memberId]: choice } : undefined,
  };
}

export function createOnlineTtrpgEffectVisiblePayloadsV1(input: {
  entry: TtrpgEffectLedgerEntryV2;
  members: OnlineRoomMemberV1[];
}): {
  publicPayload: unknown;
  gmPrivatePayload: TtrpgEffectLedgerEntryV2;
  privatePayloadByMemberId?: Record<string, TtrpgEffectLedgerEntryV2>;
} {
  const entry = structuredClone(input.entry);
  if (entry.audience === "public" || entry.audience === "party") {
    return {
      publicPayload: { applied: true, receipt: entry },
      gmPrivatePayload: entry,
    };
  }
  if (entry.audience === "gm") {
    return {
      publicPayload: { applied: true, visibility: "restricted" },
      gmPrivatePayload: entry,
    };
  }
  const actorKey = entry.audience.slice("actor:".length);
  const memberId = input.members.find(
    (member) => member.role === "player" && member.actorKey === actorKey,
  )?.memberId;
  return {
    publicPayload: { applied: true, visibility: "restricted" },
    gmPrivatePayload: entry,
    privatePayloadByMemberId: memberId ? { [memberId]: entry } : undefined,
  };
}
