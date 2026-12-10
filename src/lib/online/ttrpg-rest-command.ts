import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import type { TtrpgRuntimeRestReceiptV2 } from "../types";
import { OnlineRoomAuthorityError } from "./room-authority";

export interface OnlineTtrpgRestCommandV1 {
  restKey: string;
  restKind: "short-rest" | "long-rest";
  actorKeys: string[];
  reason: string;
}

function fail(message: string | SfProjectCopyFragment): never {
  throw new OnlineRoomAuthorityError("domain_protocol", message);
}

function key(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== "string") fail(((sfDetailP0)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP0} 必须是字符串`,{p0:sfDetailP0}))(sfCopyParameter(label)));
  const result = value.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(result)) fail(((sfDetailP02)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP02} 无效`,{p0:sfDetailP02}))(sfCopyParameter(label)));
  return result;
}

export function parseOnlineTtrpgRestCommandV1(value: unknown): OnlineTtrpgRestCommandV1 {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(new SfProjectCopyText("/source_5d7b270d000a4b91adb8399f","rest.complete.payload 必须是对象"));
  }
  const row = value as Record<string, unknown>;
  const expected = ["restKey", "restKind", "actorKeys", "reason"];
  const actual = Object.keys(row);
  if (actual.length !== expected.length || actual.some(field => !expected.includes(field))) {
    fail(new SfProjectCopyText("/source_0e1f3ea85a8075a7ff0ca76e","rest.complete.payload 字段不符合闭集协议"));
  }
  const restKind = String(row.restKind);
  if (restKind !== "short-rest" && restKind !== "long-rest") fail(new SfProjectCopyText("/source_0a80d352e0c50bfaac4d0737","restKind 无效"));
  if (!Array.isArray(row.actorKeys) || !row.actorKeys.length || row.actorKeys.length > 100) {
    fail(new SfProjectCopyText("/source_7b64be31404de67568fd431c","actorKeys 无效"));
  }
  const actorKeys = row.actorKeys.map((actor, index) => key(actor, `actorKeys[${index}]`));
  if (new Set(actorKeys).size !== actorKeys.length) fail(new SfProjectCopyText("/source_756755a09ee9f3872d282edf","actorKeys 重复"));
  if (typeof row.reason !== "string") fail(new SfProjectCopyText("/source_105caf70528dba9f03cba1c5","reason 必须是字符串"));
  const reason = row.reason.trim().normalize("NFC");
  if (!reason || reason.length > 2_000) fail(new SfProjectCopyText("/source_d80c986bdf3c4279c12e56b9","reason 无效"));
  return {
    restKey: key(row.restKey, "restKey"),
    restKind,
    actorKeys,
    reason,
  };
}

export function createOnlineTtrpgRestVisiblePayloadV1(receipt: TtrpgRuntimeRestReceiptV2): unknown {
  return {
    eventSequence: receipt.eventSequence,
    restKey: receipt.restKey,
    kind: receipt.kind,
    actorKeys: [...receipt.actorKeys],
    reason: receipt.reason,
    resetAbilityKeys: receipt.abilityChanges.map(change => change.abilityKey),
  };
}
