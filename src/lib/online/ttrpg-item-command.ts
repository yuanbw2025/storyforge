import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import type { TtrpgRuntimeItemReceiptV2 } from "../types";
import type { TtrpgItemCommandV2 } from "../ttrpg/item-ledger";
import { OnlineRoomAuthorityError, type OnlineRoomMemberV1 } from "./room-authority";

function fail(message: string | SfProjectCopyFragment): never {
  throw new OnlineRoomAuthorityError("domain_protocol", message);
}

function row(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)));
  }
  return value as Record<string, unknown>;
}

function exact(value: Record<string, unknown>, fields: string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value);
  if (actual.length !== fields.length || actual.some(field => !fields.includes(field))) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_facb6b2f1c12a4570b2d1344",`${sfDetailP02} 字段不符合闭集协议`,{p0:sfDetailP02}))(sfCopyParameter(label)));
  }
}

function key(value: unknown, label: string | SfProjectCopyFragment, nullable = false): string | null {
  if (nullable && value == null) return null;
  if (typeof value !== "string") fail(((sfDetailP03)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP03} 必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)));
  const result = value.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(result)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP04} 无效`,{p0:sfDetailP04}))(sfCopyParameter(label)));
  return result;
}

function integer(value: unknown, label: string | SfProjectCopyFragment): number {
  if (!Number.isInteger(value) || Number(value) < 1 || Number(value) > 100_000) {
    fail(((sfDetailP05)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP05} 无效`,{p0:sfDetailP05}))(sfCopyParameter(label)));
  }
  return Number(value);
}

/**
 * Converts a credential-free client operation into the formal item command.
 * commandId and grant eventId are always derived by the authoritative adapter.
 */
export function buildOnlineTtrpgItemCommandV1(input: {
  payload: unknown;
  commandId: string;
  eventSequence: number;
}): TtrpgItemCommandV2 {
  const payload = row(input.payload, "item.command.payload");
  exact(payload, ["operation"], "item.command.payload");
  const operation = row(payload.operation, "item.command.operation");
  const kind = String(operation.kind) as TtrpgItemCommandV2["kind"];
  const instanceId = key(operation.instanceId, "instanceId")!;
  if (kind === "grant") {
    exact(operation, ["kind", "instanceId", "definitionRef", "ownerRef", "locationRef", "quantity"], new SfProjectCopyText("/source_aaa24df6f1da665817c2f934","grant operation"));
    return {
      commandId: input.commandId,
      kind,
      instanceId,
      definitionRef: key(operation.definitionRef, "definitionRef")!,
      ownerRef: key(operation.ownerRef, "ownerRef", true),
      locationRef: key(operation.locationRef, "locationRef", true),
      quantity: integer(operation.quantity, "quantity"),
      eventId: `event.${input.eventSequence}`,
    };
  }
  if (kind === "remove") {
    exact(operation, ["kind", "instanceId", "expectedOwnerRef", "quantity"], new SfProjectCopyText("/source_79b3633e051f7d615511a1a6","remove operation"));
    return {
      commandId: input.commandId,
      kind,
      instanceId,
      expectedOwnerRef: key(operation.expectedOwnerRef, "expectedOwnerRef", true),
      quantity: integer(operation.quantity, "quantity"),
    };
  }
  if (kind === "transfer") {
    exact(operation, ["kind", "instanceId", "expectedOwnerRef", "destinationOwnerRef"], new SfProjectCopyText("/source_f6e04a0a1aec46bd07991251","transfer operation"));
    return {
      commandId: input.commandId,
      kind,
      instanceId,
      expectedOwnerRef: key(operation.expectedOwnerRef, "expectedOwnerRef", true),
      destinationOwnerRef: key(operation.destinationOwnerRef, "destinationOwnerRef", true),
    };
  }
  if (kind === "use") {
    exact(operation, ["kind", "instanceId", "expectedOwnerRef", "amount"], new SfProjectCopyText("/source_0edfd1ca42f4b12c4ba9ace7","use operation"));
    return {
      commandId: input.commandId,
      kind,
      instanceId,
      expectedOwnerRef: key(operation.expectedOwnerRef, "expectedOwnerRef", true),
      amount: integer(operation.amount, "amount"),
    };
  }
  if (kind === "equip") {
    exact(operation, ["kind", "instanceId", "expectedOwnerRef", "slots"], new SfProjectCopyText("/source_9ca35be4ccc2dd32df244825","equip operation"));
    if (!Array.isArray(operation.slots) || !operation.slots.length || operation.slots.length > 20) {
      fail(new SfProjectCopyText("/source_2153d8232dbfc9801fbe444d","slots 无效"));
    }
    return {
      commandId: input.commandId,
      kind,
      instanceId,
      expectedOwnerRef: key(operation.expectedOwnerRef, "expectedOwnerRef")!,
      slots: operation.slots.map((slot, index) => key(slot, `slots[${index}]`)!),
    };
  }
  if (kind === "unequip" || kind === "attune") {
    exact(operation, ["kind", "instanceId", "expectedOwnerRef"], `${kind} operation`);
    return {
      commandId: input.commandId,
      kind,
      instanceId,
      expectedOwnerRef: key(operation.expectedOwnerRef, "expectedOwnerRef")!,
    };
  }
  if (kind === "damage" || kind === "repair") {
    exact(operation, ["kind", "instanceId", "amount"], `${kind} operation`);
    return {
      commandId: input.commandId,
      kind,
      instanceId,
      amount: integer(operation.amount, "amount"),
    };
  }
  fail(new SfProjectCopyText("/source_a1ad90d1f80a5d4c3dc1e771","item operation kind 无效"));
}

export function createOnlineTtrpgItemVisiblePayloadsV1(input: {
  receipt: TtrpgRuntimeItemReceiptV2;
  members: OnlineRoomMemberV1[];
  requesterMemberId: string;
}): {
  publicPayload: unknown;
  gmPrivatePayload: unknown;
  privatePayloadByMemberId: Record<string, unknown>;
} {
  const safeReceipt = structuredClone(input.receipt);
  const actorKeys = new Set([
    input.receipt.before?.ownerRef ?? null,
    input.receipt.after?.ownerRef ?? null,
  ].filter((value): value is string => value != null));
  const ownerMemberIds = input.members
    .filter(member => member.role === "player" && member.actorKey != null && actorKeys.has(member.actorKey))
    .map(member => member.memberId);
  const privateMemberIds = new Set([input.requesterMemberId, ...ownerMemberIds]);
  return {
    publicPayload: {
      operation: input.receipt.operation,
      itemInstanceId: input.receipt.itemInstanceId,
      changed: true,
    },
    gmPrivatePayload: safeReceipt,
    privatePayloadByMemberId: Object.fromEntries(
      [...privateMemberIds].map(memberId => [memberId, safeReceipt]),
    ),
  };
}
