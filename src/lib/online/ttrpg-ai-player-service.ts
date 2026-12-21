import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import type { TtrpgViewerProjectionV1 } from "../ttrpg/viewer-projection";
import { OnlineRoomAuthorityError } from "./room-authority";

export interface OnlineTtrpgAiPlayerServiceV1 {
  /**
   * Deployment-owned model boundary. The room passes a single-character safe
   * projection; the service returns intent only and must never roll dice or
   * invent consequences.
   */
  propose(input: {
    roomId: string;
    releaseHash: string;
    actorKey: string;
    objective: string;
    projection: TtrpgViewerProjectionV1;
  }): Promise<unknown>;
}

export interface OnlineTtrpgAiPlayerProposalV1 {
  runId: number;
  actionKey: string;
  targetKey: string | null;
  approach: string;
  spokenIntent: string | null;
}

function fail(message: string | SfProjectCopyFragment): never {
  throw new OnlineRoomAuthorityError("ai_player_protocol", message);
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum: number, nullable = false): string | null {
  if (nullable && value == null) return null;
  if (typeof value !== "string") fail(((sfDetailP0,sfDetailP1)=>new SfProjectCopyText("/source_48bafc23d8e9e571a54a4e28",`${sfDetailP0} 必须是文本${sfDetailP1}`,{p0:sfDetailP0,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(nullable ? new SfProjectCopyText('/source_9da31a59a00ea4fb100d6c8f', "或 null") : "")));
  const result = value.trim().normalize("NFC");
  if (!result || result.length > maximum) fail(((sfDetailP02)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP02} 无效`,{p0:sfDetailP02}))(sfCopyParameter(label)));
  return result;
}

export function parseOnlineTtrpgAiPlayerObjectiveV1(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(new SfProjectCopyText("/source_3bb02b36582b0a0a4bebb04b","ai.player.run.payload 必须是对象"));
  }
  const row = value as Record<string, unknown>;
  if (Object.keys(row).length !== 1 || !("objective" in row)) {
    fail(new SfProjectCopyText("/source_8f8d645b95e7354370a8d436","ai.player.run.payload 字段不符合闭集协议"));
  }
  return text(row.objective, "objective", 4_000)!;
}

export function parseOnlineTtrpgAiPlayerProposalV1(input: {
  value: unknown;
  projection: TtrpgViewerProjectionV1;
  actorKey: string;
}): OnlineTtrpgAiPlayerProposalV1 {
  if (!input.value || typeof input.value !== "object" || Array.isArray(input.value)) {
    fail(new SfProjectCopyText("/source_881e8ad3fe0bf87e8f4859d8","AI 玩家服务返回值必须是对象"));
  }
  const row = input.value as Record<string, unknown>;
  const expected = ["runId", "actionKey", "targetKey", "approach", "spokenIntent"];
  const actual = Object.keys(row);
  if (actual.length !== expected.length || actual.some(field => !expected.includes(field))) {
    fail(new SfProjectCopyText("/source_618065d9e1e7b3a7f89fd66d","AI 玩家服务返回字段不在闭集"));
  }
  if (!Number.isInteger(row.runId) || Number(row.runId) < 1 || Number(row.runId) > Number.MAX_SAFE_INTEGER) {
    fail(new SfProjectCopyText("/source_203b1c8b7da1b43846eed97d","AI 玩家 runId 无效"));
  }
  const actionKey = text(row.actionKey, "actionKey", 200)!;
  const targetKey = text(row.targetKey, "targetKey", 200, true);
  const approach = text(row.approach, "approach", 4_000)!;
  const spokenIntent = text(row.spokenIntent, "spokenIntent", 2_000, true);
  const action = input.projection.availableActions.find(item => item.actionKey === actionKey);
  const actor = input.projection.actors.find(item => item.actorKey === input.actorKey);
  const target = targetKey == null
    ? null
    : input.projection.actors.find(item => item.actorKey === targetKey);
  if (!action || !actor) fail(new SfProjectCopyText("/source_57febc7969deaee32bf73c57","AI 玩家引用了投影闭集之外的角色或行动"));
  if (action.target === "self" && targetKey !== actor.actorKey) fail(new SfProjectCopyText("/source_e60294cb083eb4078d32ca9c","自身行动目标必须是 AI 角色本人"));
  if (action.target === "scene" && targetKey != null) fail(new SfProjectCopyText("/source_0b0a4eacdcf891b428e4a712","场景行动不得指定目标角色"));
  if (action.target === "single-ally" && (!target || target.actorKey === actor.actorKey || target.role !== "player")) {
    fail(new SfProjectCopyText("/source_f3d3150212b338587eb6c648","友方单体行动目标无效"));
  }
  if (action.target === "single-enemy" && (!target || target.role !== "npc")) {
    fail(new SfProjectCopyText("/source_4c7bc1b3686c8157b10b04d2","敌方单体行动目标无效"));
  }
  if (/(?:掷|骰|d\d+|dc\s*\d+|难度\s*\d+|成功|失败|伤害\s*\d+|获得\s*\d+|失去\s*\d+)/iu.test(approach)) {
    fail(new SfProjectCopyText("/source_b7d1753a550c38cdf8dbea15","AI 玩家意图夹带尚未结算的机械结果"));
  }
  return { runId: Number(row.runId), actionKey, targetKey, approach, spokenIntent };
}
