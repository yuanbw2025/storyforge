import { ProjectCopyText as SfProjectCopyText2, captureProjectCopyParameter as sfCopyParameter2, type ProjectCopyFragment as SfProjectCopyFragment2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { parseTtrpgPrivateGuidanceReceiptV1 } from './private-guidance-model'
import { parseTtrpgDirectorReceiptV1 } from './director-model'
/** TTRPG-owned runtime state parsing and deterministic reducers. */
import type { RuleCheckResolutionV1 } from "./rule-pack";
import { assertProductRuntimeIntegerV1 as assertFiniteInteger, isProductRuntimeJsonObjectV1 as isObject } from "../product/runtime-values";
import { assertTtrpgDiceRollTraceV2 } from "./dice";
import { parseProductRuntimeDiceExpressionV1 } from "../product/runtime-dice";
import { parseTtrpgAbilityRuntimeStateV2, parseTtrpgUsagePoolStateV2, ttrpgAbilityStateKeyV2 } from "./ability-ledger";
import { parseTtrpgActionEconomyV2 } from "./action-economy";
import { parseTtrpgActionReceiptV2, parseTtrpgGmSynthesisFrameV2 } from "./action-feedback";
import { parseTtrpgEffectLedgerStateV2 } from "./effect-runtime";
import { parseTtrpgInventoryStateV2 } from "./item-ledger";
import { type TtrpgRuntimeScene, type TtrpgRuntimeAction, type TtrpgRuntimeCheck, type TtrpgDegreeV2, type TtrpgRuntimeIntentReceiptV2, type TtrpgRuntimeHumanResponseV2, type TtrpgRuntimeRestReceiptV2, type TtrpgRuntimeResource, type TtrpgRuntimeCondition, type TtrpgRuntimeCombatant, type TtrpgRuntimeEncounter, type TtrpgRuntimeAttackResult, type TtrpgRuntimeState, type TtrpgRuntimeModelEvidenceV1, type TtrpgRuntimeTabletopStateV1, type TtrpgCharacterSheetV2, type TtrpgRuntimeItemReceiptV2, type TtrpgRuntimeCampaignState, type TtrpgRuntimeQuest, type TtrpgRuntimeQuestStatus, SIMULATION_TTRPG_QUEST_STATUSES, type TtrpgRuntimeNpcSchedule, type TtrpgRuntimeCampaignSessionV2, type TtrpgRuntimeRosterEntryV2, type TtrpgRuntimeCampaignMemoryV2, type TtrpgRuntimeSupplementReceiptV2, type TtrpgRuntimeWorldEvolutionV2, type TtrpgRuntimeVersionTransitionV2, type ProductRuntimeState, type RuntimeEntityState, type TtrpgRuntimeTurnCandidate, type TtrpgRuntimeCheckRequest } from "../types";

function assertExactKeys(
  value: Record<string, unknown>,
  expected: readonly string[],
  label: string | SfProjectCopyFragment,
): void {
  const actual = Object.keys(value).sort();
  const wanted = [...expected].sort();
  if (
    actual.length !== wanted.length ||
    actual.some((key, index) => key !== wanted[index])
  ) {
    throw ((sfErrorP062, sfErrorP12) => new SfProjectCopyError("/source_b448d08f608b7da9391c8a35", `${sfErrorP062} 字段不精确：${sfErrorP12}`, {p0: sfErrorP062, p1: sfErrorP12}))(sfCopyParameter(label), `${(actual.join(", "))}`);
  }
}

export function isNpcRuntimeEntity(entity: RuntimeEntityState): boolean {
  return entity.kind === "npc" || (entity.kind === "character"
    && (entity.attributes.role === "npc" || entity.attributes.roleWeight === "npc"));
}
export function assertTtrpgScene(value: unknown): TtrpgRuntimeScene {
  if (!isObject(value)) throw new SfProjectCopyError("/source_1167ac895cb6c0c07b91dc8e", "跑团场景必须是对象。");
  assertExactKeys(
    value,
    ["sceneId", "sceneKey", "title", "description", "locationKey", "status"],
    new SfProjectCopyText("/source_3b4041d92f222370be75bfd2","跑团场景"),
  );
  const sceneId = String(value.sceneId ?? "").trim();
  const sceneKey = String(value.sceneKey ?? "").trim();
  const title = String(value.title ?? "").trim();
  const description = String(value.description ?? "").trim();
  const locationKey =
    value.locationKey == null ? null : String(value.locationKey).trim() || null;
  const status = String(value.status ?? "");
  if (!sceneId || sceneId.length > 160)
    throw new SfProjectCopyError("/source_3817486aba0e75693642958c", "跑团场景缺少有效 ID。");
  if (
    !sceneKey || sceneKey.length > 200 || !/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(sceneKey)
  ) {
    throw new SfProjectCopyError("/source_468ae2f22357eb152f63bcb9", "跑团 Campaign 场景 key 无效。");
  }
  if (!title || title.length > 200) throw new SfProjectCopyError("/source_f7e4bb6dcc489ebeb5e84c7f", "跑团场景标题无效。");
  if (description.length > 8_000) throw new SfProjectCopyError("/source_f729231032de99efe675cbac", "跑团场景描述过长。");
  if (status !== "active" && status !== "resolved")
    throw new SfProjectCopyError("/source_b23a6df08b028bb40ee11492", "跑团场景状态无效。");
  return {
    sceneId,
    sceneKey,
    title,
    description,
    locationKey,
    status: status as TtrpgRuntimeScene["status"],
  };
}

export function assertTtrpgAction(value: unknown): TtrpgRuntimeAction {
  if (!isObject(value)) throw new SfProjectCopyError("/source_a41a401b6b27c1699af0b93b", "跑团动作必须是对象。");
  assertExactKeys(value, ["eventSequence", "actorKey", "text"], new SfProjectCopyText("/source_ad8eb85c93fbb11622546acc","跑团动作"));
  const eventSequence = assertFiniteInteger(
    value.eventSequence,
    new SfForwardedCopy("/source_6bd9c12237fbc00b2e91d7ec","跑团动作事件序号"),
    1,
    Number.MAX_SAFE_INTEGER,
  );
  const actorKey = String(value.actorKey ?? "").trim();
  const text = String(value.text ?? "").trim();
  if (!actorKey || actorKey.length > 160)
    throw new SfProjectCopyError("/source_764ee309183d5061c4ab1a14", "跑团动作缺少行动者。");
  if (!text || text.length > 4_000) throw new SfProjectCopyError("/source_59e5fa4b044e63dbab0f7082", "跑团动作文本无效。");
  return { eventSequence, actorKey, text };
}

export function ttrpgDegreeSucceededV2(
  degree: RuleCheckResolutionV1["degree"],
): boolean {
  return [
    "partial-success",
    "success",
    "hard-success",
    "extreme-success",
    "critical-success",
  ].includes(degree);
}

export function assertTtrpgCheck(value: unknown): TtrpgRuntimeCheck {
  if (!isObject(value)) throw new SfProjectCopyError("/source_2744482c99f9f78dceb9d868", "跑团检定必须是对象。");
  assertExactKeys(
    value,
    [
      "eventSequence", "actorKey", "skill", "expression", "dice", "modifier",
      "total", "dc", "success", "visibility", "rule",
    ],
    new SfProjectCopyText("/source_2920619abe880e5c55bf57bd","跑团检定"),
  );
  const eventSequence = assertFiniteInteger(
    value.eventSequence,
    new SfForwardedCopy("/source_d163733232fc4f66dea5f142","跑团检定事件序号"),
    1,
    Number.MAX_SAFE_INTEGER,
  );
  const actorKey = String(value.actorKey ?? "").trim();
  const skill = String(value.skill ?? "").trim();
  const expression = String(value.expression ?? "").trim();
  const dc = assertFiniteInteger(value.dc, new SfForwardedCopy("/source_67b7a657bd0daa60801a3fa8","检定难度"), 0, 1_000);
  const dice = value.dice;
  if (!actorKey || actorKey.length > 160)
    throw new SfProjectCopyError("/source_f8d52e4d733ea017155256dd", "跑团检定缺少行动者。");
  if (!skill || skill.length > 120) throw new SfProjectCopyError("/source_4d6f5347084f3181fe2446c4", "跑团检定技能无效。");
  if (!Array.isArray(dice)) throw new SfProjectCopyError("/source_78e959f2d3c76a8f370e264d", "跑团检定缺少骰子结果。");
  const parsed = parseProductRuntimeDiceExpressionV1(expression);
  if (dice.length !== parsed.count)
    throw new SfProjectCopyError("/source_e33fce548870a48d93038631", "跑团检定骰子数量与骰式不一致。");
  const normalizedDice = dice.map((die) =>
    assertFiniteInteger(die, new SfForwardedCopy("/source_7a36951b932e02d7751e1252","检定骰子点数"), 1, parsed.sides),
  );
  const modifier = Number(value.modifier);
  const total = Number(value.total);
  const success = value.success;
  const visibility = String(value.visibility ?? "");
  if (!["public", "gm-only"].includes(visibility)) {
    throw new SfProjectCopyError("/source_7e34556a34e7b2e58d077361", "跑团检定可见性无效。");
  }
  if (!isObject(value.rule)) throw new SfProjectCopyError("/source_55523356d0ff736cb664e2b4", "正式规则检定证据必须是对象。");
  assertExactKeys(
    value.rule,
    [
      "actionKey", "checkKey", "attributeKey", "skillKey", "skillValue",
      "diceModelKey", "rolledDice", "keptDice", "degree", "mode", "successes",
      "winnerRef", "tiedRefs", "calculationTrace", "opponent", "rollTrace",
      "seedCommitment", "nonce", "proofHash", "rulePackContentHash",
    ],
    new SfProjectCopyText("/source_854cd53c6ae4a64e7c153422","正式规则检定证据"),
  );
  const formalDegree = String(value.rule.degree ?? "");
  if (
    modifier !== parsed.modifier ||
    total !== normalizedDice.reduce((sum, die) => sum + die, modifier)
  ) {
    throw new SfProjectCopyError("/source_ce3ee093492f13277d9b68a7", "跑团检定合计与骰式不一致。");
  }
  const expectedSuccess = [
          "partial-success",
          "success",
          "hard-success",
          "extreme-success",
          "critical-success",
        ].includes(formalDegree);
  if (success !== expectedSuccess)
    throw new SfProjectCopyError("/source_8800652f5dec6a65526a7d07", "跑团检定成功状态与合计不一致。");
  let rule: TtrpgRuntimeCheck["rule"];
  {
    const actionKey = String(value.rule.actionKey ?? "").trim();
    const checkKey = String(value.rule.checkKey ?? "").trim();
    const attributeKey = String(value.rule.attributeKey ?? "").trim();
    const skillKey =
      value.rule.skillKey == null ? null : String(value.rule.skillKey).trim();
    const skillValue =
      value.rule.skillValue == null ? null : Number(value.rule.skillValue);
    const diceModelKey = String(value.rule.diceModelKey ?? "").trim();
    const degree = String(value.rule.degree ?? "");
    const mode = String(value.rule.mode ?? "");
    const seedCommitment =
      value.rule.seedCommitment == null
        ? null
        : String(value.rule.seedCommitment);
    const nonce = value.rule.nonce == null ? null : String(value.rule.nonce);
    const proofHash = String(value.rule.proofHash ?? "");
    const rulePackContentHash = String(value.rule.rulePackContentHash ?? "");
    if (
      ![actionKey, checkKey, attributeKey, diceModelKey].every((key) =>
        /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(key),
      )
    ) {
      throw new SfProjectCopyError("/source_d20d1ef84b79010bbc3949ce", "正式规则检定 key 无效。");
    }
    if (
      (skillKey == null) !== (skillValue == null) ||
      (skillKey != null &&
        (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(skillKey) ||
          !Number.isFinite(skillValue) ||
          Math.abs(skillValue!) > 1_000))
    ) {
      throw new SfProjectCopyError("/source_d2cd5cbb8b28e923507245ef", "正式规则检定技能证据无效。");
    }
    if (
      ![
        "critical-failure",
        "failure",
        "partial-success",
        "success",
        "hard-success",
        "extreme-success",
        "critical-success",
      ].includes(degree)
    ) {
      throw new SfProjectCopyError("/source_4b548416277008bd443238a3", "正式规则检定结果等级无效。");
    }
    if (
      !["total-vs-target", "roll-under", "success-pool", "opposed"].includes(
        mode,
      )
    ) {
      throw new SfProjectCopyError("/source_ad352cfc97ce7ccc2cf2b54b", "正式规则检定裁决模式无效。");
    }
    if (
      !/^[0-9a-f]{64}$/.test(proofHash) ||
      !/^[0-9a-f]{64}$/.test(rulePackContentHash)
    ) {
      throw new SfProjectCopyError("/source_7fd12ef852eb9bbe11e752e5", "正式规则检定 hash 无效。");
    }
    if (
      (seedCommitment != null && !/^[0-9a-f]{64}$/.test(seedCommitment)) ||
      (nonce != null && (!nonce || nonce.length > 10_000))
    ) {
      throw new SfProjectCopyError("/source_552bc5f879b39c0c64875ec7", "正式规则检定承诺证据无效。");
    }
    if (
      !Array.isArray(value.rule.rolledDice) ||
      !Array.isArray(value.rule.keptDice)
    ) {
      throw new SfProjectCopyError("/source_58797fa19afef50218e21c80", "正式规则检定骰子证据无效。");
    }
    const rolledDice = value.rule.rolledDice.map((die) =>
      assertFiniteInteger(die, new SfForwardedCopy("/source_0d9c11c9042da3d7f26d211a","正式规则原始骰点"), 1, 100),
    );
    const keptDice = value.rule.keptDice.map((die) =>
      assertFiniteInteger(die, new SfForwardedCopy("/source_b96bec91c61dc24736ba605f","正式规则保留骰点"), 1, 100),
    );
    if (!keptDice.length || keptDice.some((die) => !rolledDice.includes(die))) {
      throw new SfProjectCopyError("/source_381eaa6976b44d4431ad7f28", "正式规则保留骰点不属于原始骰点。");
    }
    const stableKeyPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;
    const winnerRef =
      value.rule.winnerRef == null ? null : String(value.rule.winnerRef).trim();
    const tiedRefs = Array.isArray(value.rule.tiedRefs)
      ? value.rule.tiedRefs.map((item) => String(item).trim())
      : [];
    const calculationTrace = Array.isArray(value.rule.calculationTrace)
      ? value.rule.calculationTrace.map((item) => String(item))
      : [];
    if (
      (winnerRef != null && !stableKeyPattern.test(winnerRef)) ||
      tiedRefs.some((item) => !stableKeyPattern.test(item)) ||
      new Set(tiedRefs).size !== tiedRefs.length ||
      calculationTrace.length > 100 ||
      calculationTrace.some((item) => !item || item.length > 500)
    ) {
      throw new SfProjectCopyError("/source_c4af18de6c85a5d9dd1bd7f4", "正式规则检定裁决轨迹无效。");
    }
    let opponent: NonNullable<TtrpgRuntimeCheck["rule"]>["opponent"] = null;
    if (value.rule.opponent != null) {
      if (!isObject(value.rule.opponent))
        throw new SfProjectCopyError("/source_16557f9ed5ad10a3199c7eb2", "对抗检定目标证据必须是对象。");
      const contestantRef = String(
        value.rule.opponent.contestantRef ?? "",
      ).trim();
      const opponentAttributeKey = String(
        value.rule.opponent.attributeKey ?? "",
      ).trim();
      const opponentDegree = String(value.rule.opponent.degree ?? "");
      if (
        !stableKeyPattern.test(contestantRef) ||
        !stableKeyPattern.test(opponentAttributeKey) ||
        ![
          "critical-failure",
          "failure",
          "partial-success",
          "success",
          "hard-success",
          "extreme-success",
          "critical-success",
        ].includes(opponentDegree) ||
        !/^[0-9a-f]{64}$/.test(String(value.rule.opponent.proofHash ?? ""))
      ) {
        throw new SfProjectCopyError("/source_9072f51dc5db7b46b5b427ae", "对抗检定目标证据字段无效。");
      }
      if (
        !Array.isArray(value.rule.opponent.rolledDice) ||
        !Array.isArray(value.rule.opponent.keptDice)
      ) {
        throw new SfProjectCopyError("/source_df1be4aabf108441aee6be06", "对抗检定目标骰子证据无效。");
      }
      const opponentRolledDice = value.rule.opponent.rolledDice.map((die) =>
        assertFiniteInteger(die, new SfForwardedCopy("/source_d90f644576995f447ab9615f","对抗检定目标原始骰点"), 1, 100),
      );
      const opponentKeptDice = value.rule.opponent.keptDice.map((die) =>
        assertFiniteInteger(die, new SfForwardedCopy("/source_c8f0e7a6e0f89eca233dd880","对抗检定目标保留骰点"), 1, 100),
      );
      const opponentModifier = Number(value.rule.opponent.attributeModifier);
      const opponentTotal = Number(value.rule.opponent.total);
      if (
        !opponentKeptDice.length ||
        opponentKeptDice.some((die) => !opponentRolledDice.includes(die)) ||
        !Number.isFinite(opponentModifier) ||
        opponentModifier < -1_000 ||
        opponentModifier > 1_000 ||
        opponentTotal !==
          opponentKeptDice.reduce((sum, die) => sum + die, opponentModifier)
      ) {
        throw new SfProjectCopyError("/source_4a072a4b3c253dea9da9c4d6", "对抗检定目标合计证据无效。");
      }
      opponent = {
        contestantRef,
        attributeKey: opponentAttributeKey,
        rolledDice: opponentRolledDice,
        keptDice: opponentKeptDice,
        attributeModifier: opponentModifier,
        total: opponentTotal,
        degree: opponentDegree as TtrpgDegreeV2,
        rollTrace: assertTtrpgDiceRollTraceV2(value.rule.opponent.rollTrace),
        proofHash: String(value.rule.opponent.proofHash),
      };
    }
    if (
      (mode === "opposed" && opponent == null) ||
      (mode !== "opposed" && opponent != null)
    ) {
      throw new SfProjectCopyError("/source_8bd5533fe7d6195760511784", "正式规则对抗证据与裁决模式不一致。");
    }
    rule = {
      actionKey,
      checkKey,
      attributeKey,
      skillKey,
      skillValue,
      diceModelKey,
      rolledDice,
      keptDice,
      degree: degree as NonNullable<TtrpgRuntimeCheck["rule"]>["degree"],
      mode: mode as TtrpgRuntimeCheck["rule"]["mode"],
      successes:
        value.rule.successes == null
          ? null
          : assertFiniteInteger(value.rule.successes, new SfForwardedCopy("/source_937b3b680b1bf541f155e811","正式规则成功数"), 0, 10_000),
      winnerRef,
      tiedRefs,
      calculationTrace,
      opponent,
      rollTrace: assertTtrpgDiceRollTraceV2(value.rule.rollTrace),
      seedCommitment: seedCommitment ?? "",
      nonce: nonce ?? "",
      proofHash,
      rulePackContentHash,
    };
    if (!rule.seedCommitment || !rule.nonce) throw new SfProjectCopyError("/source_00089ed0b73394baf508151d", "正式规则随机数承诺证据不完整。");
  }
  return {
    eventSequence,
    actorKey,
    skill,
    expression: parsed.normalized,
    dice: normalizedDice,
    modifier,
    total,
    dc,
    success: Boolean(success),
    visibility: visibility as "public" | "gm-only",
    rule,
  };
}

export function assertTtrpgRuleActionResult(
  value: unknown,
): import("../types").TtrpgRuntimeRuleActionResultV1 {
  if (!isObject(value)) throw new SfProjectCopyError("/source_93d1d2d0948feadaee97f4a1", "正式规则行动结果必须是对象。");
  assertExactKeys(
    value,
    [
      "eventSequence", "actionKey", "actionName", "actorKey", "targetKey",
      "actionPhase", "outcome", "check", "resourceChanges", "conditionChanges",
      "abilityChange", "actorAuthority", "receipt", "nextActorKey", "nextRound",
    ],
    new SfProjectCopyText("/source_2afbf8853c020b5f0c6a82f7","正式规则行动结果"),
  );
  const eventSequence = assertFiniteInteger(
    value.eventSequence,
    new SfForwardedCopy("/source_d82741d6acc3426dc07abcb5","规则行动事件序号"),
    1,
    Number.MAX_SAFE_INTEGER,
  );
  const actionKey = String(value.actionKey ?? "").trim();
  const actionName = String(value.actionName ?? "").trim();
  const actorKey = String(value.actorKey ?? "").trim();
  const targetKey =
    value.targetKey == null ? null : String(value.targetKey).trim() || null;
  const actionPhase = String(
    value.actionPhase ?? "",
  ) as import("../types").TtrpgRuntimeRuleActionResultV1["actionPhase"];
  const outcome = String(
    value.outcome ?? "",
  ) as import("../types").TtrpgRuntimeRuleActionResultV1["outcome"];
  if (
    !actionKey ||
    !actionName ||
    !actorKey ||
    !["free", "action", "reaction", "downtime"].includes(actionPhase) ||
    ![
      "automatic",
      "critical-failure",
      "failure",
      "partial-success",
      "success",
      "hard-success",
      "extreme-success",
      "critical-success",
    ].includes(outcome)
  ) {
    throw new SfProjectCopyError("/source_f44472b486520c0c55035d1e", "正式规则行动身份或结果无效。");
  }
  const check =
    value.check == null
      ? null
      : assertTtrpgCheck({ ...(value.check as object), eventSequence });
  if (
    !Array.isArray(value.resourceChanges) ||
    !Array.isArray(value.conditionChanges)
  ) {
    throw new SfProjectCopyError("/source_80a6187f59d3c54a4eed22fe", "正式规则行动效果必须是数组。");
  }
  const resourceChanges = value.resourceChanges.map((raw, index) => {
    if (!isObject(raw)) throw ((sfErrorP061) => new SfProjectCopyError("/source_6926bfe76bb98832e9d0016c", `规则资源变化 ${sfErrorP061} 无效。`, {p0: sfErrorP061}))(`${(index)}`);
    const entityKey = String(raw.entityKey ?? "").trim();
    const resourceKey = String(raw.resourceKey ?? "").trim();
    const before = assertFiniteInteger(
      raw.before,
      new SfForwardedCopy("/source_0829b7099cb0967d14c17eb9","规则资源原值"),
      0,
      1_000_000_000,
    );
    const delta = assertFiniteInteger(
      raw.delta,
      new SfForwardedCopy("/source_2aadfe6bcd33dcd99e877814","规则资源变化"),
      -1_000_000_000,
      1_000_000_000,
    );
    const after = assertFiniteInteger(
      raw.after,
      new SfForwardedCopy("/source_f6cf1ba362705bd2da57a330","规则资源结果"),
      0,
      1_000_000_000,
    );
    const maximum = assertFiniteInteger(
      raw.maximum,
      new SfForwardedCopy("/source_6c73711e26c576c6fbbaddb7","规则资源上限"),
      1,
      1_000_000_000,
    );
    const proofHash = raw.proofHash == null ? null : String(raw.proofHash);
    if (
      !entityKey ||
      !resourceKey ||
      after > maximum ||
      (proofHash != null && !/^[0-9a-f]{64}$/.test(proofHash))
    ) {
      throw ((sfErrorP060) => new SfProjectCopyError("/source_7c3c589821061c66b4b1a9b7", `规则资源变化 ${sfErrorP060} 字段无效。`, {p0: sfErrorP060}))(`${(index)}`);
    }
    return { entityKey, resourceKey, before, delta, after, maximum, proofHash };
  });
  const conditionChanges = value.conditionChanges.map((raw, index) => {
    if (!isObject(raw)) throw ((sfErrorP059) => new SfProjectCopyError("/source_8cf58ab5ab0e3eabcca69ed8", `规则状态变化 ${sfErrorP059} 无效。`, {p0: sfErrorP059}))(`${(index)}`);
    const entityKey = String(raw.entityKey ?? "").trim();
    const conditionKey = String(raw.conditionKey ?? "").trim();
    const stacks = assertFiniteInteger(raw.stacks, new SfForwardedCopy("/source_fbbc4968491acfb8021fc6d8","规则状态层数"), 0, 1_000);
    const duration =
      raw.duration == null
        ? null
        : assertFiniteInteger(raw.duration, new SfForwardedCopy("/source_89baa166e07290a446a7819a","规则状态持续时间"), 0, 1_000_000);
    if (!entityKey || !conditionKey)
      throw ((sfErrorP058) => new SfProjectCopyError("/source_3217844880cbfd7cd9887e32", `规则状态变化 ${sfErrorP058} 字段无效。`, {p0: sfErrorP058}))(`${(index)}`);
    return { entityKey, conditionKey, stacks, duration };
  });
  let abilityChange: import("../types").TtrpgRuntimeRuleActionResultV1["abilityChange"] =
    null;
  if (value.abilityChange != null) {
    if (!isObject(value.abilityChange))
      throw new SfProjectCopyError("/source_8dc0f32da2cdaee479b68c30", "规则能力变化必须是对象。");
    const change = value.abilityChange;
    const stateKey = String(change.stateKey ?? "").trim();
    const before = parseTtrpgAbilityRuntimeStateV2(change.before);
    const after = parseTtrpgAbilityRuntimeStateV2(change.after);
    const sharedPoolKey =
      change.sharedPoolKey == null
        ? null
        : String(change.sharedPoolKey).trim() || null;
    const sharedPoolBefore =
      change.sharedPoolBefore == null
        ? null
        : parseTtrpgUsagePoolStateV2(change.sharedPoolBefore);
    const sharedPoolAfter =
      change.sharedPoolAfter == null
        ? null
        : parseTtrpgUsagePoolStateV2(change.sharedPoolAfter);
    if (
      stateKey !== ttrpgAbilityStateKeyV2(actorKey, actionKey) ||
      before.actorInstanceId !== actorKey ||
      after.actorInstanceId !== actorKey ||
      before.abilityKey !== actionKey ||
      after.abilityKey !== actionKey ||
      (sharedPoolKey == null) !== (sharedPoolBefore == null) ||
      (sharedPoolKey == null) !== (sharedPoolAfter == null) ||
      (sharedPoolKey != null &&
        (sharedPoolBefore?.poolKey !== sharedPoolKey ||
          sharedPoolAfter?.poolKey !== sharedPoolKey))
    ) {
      throw new SfProjectCopyError("/source_7d5cc140e660540bd0d59b5f", "规则能力变化身份不一致。");
    }
    abilityChange = {
      stateKey,
      before,
      after,
      sharedPoolKey,
      sharedPoolBefore,
      sharedPoolAfter,
    };
  }
  let actorAuthority: import("../types").TtrpgRuntimeRuleActionResultV1["actorAuthority"] =
    null;
  if (value.actorAuthority != null) {
    if (!isObject(value.actorAuthority))
      throw new SfProjectCopyError("/source_2baf35dc2d510e1bdc679919", "AI 行动授权必须是对象。");
    const source = String(value.actorAuthority.source ?? "");
    const viewerKey = String(value.actorAuthority.viewerKey ?? "").trim();
    const runId = assertFiniteInteger(
      value.actorAuthority.runId,
      new SfForwardedCopy("/source_de1cf9d8403071e7a0454d5a","AI 玩家 Run ID"),
      1,
      Number.MAX_SAFE_INTEGER,
    );
    const candidateHash = String(value.actorAuthority.candidateHash ?? "");
    const contextManifestHash = String(
      value.actorAuthority.contextManifestHash ?? "",
    );
    const approach = String(value.actorAuthority.approach ?? "")
      .trim()
      .normalize("NFC");
    const spokenIntent =
      value.actorAuthority.spokenIntent == null
        ? null
        : String(value.actorAuthority.spokenIntent).trim().normalize("NFC") ||
          null;
    if (
      ![
        "ai-player",
        "hybrid-confirmed",
        "ai-gm-npc",
        "hybrid-gm-confirmed",
      ].includes(source) ||
      !viewerKey ||
      !/^[0-9a-f]{64}$/.test(candidateHash) ||
      !/^[0-9a-f]{64}$/.test(contextManifestHash) ||
      !approach ||
      approach.length > 4_000 ||
      (spokenIntent?.length ?? 0) > 2_000
    ) {
      throw new SfProjectCopyError("/source_78849559bae71591c30524cf", "AI 行动授权字段无效。");
    }
    actorAuthority = {
      source: source as
        "ai-player" | "hybrid-confirmed" | "ai-gm-npc" | "hybrid-gm-confirmed",
      viewerKey,
      runId,
      candidateHash,
      contextManifestHash,
      approach,
      spokenIntent,
    };
  }
  const receipt = parseTtrpgActionReceiptV2(value.receipt);
  if (
    receipt.actionSequence !== eventSequence ||
      receipt.context.actorKey !== actorKey ||
      receipt.context.targetKey !== targetKey ||
      receipt.context.actionKey !== actionKey ||
      receipt.context.actionPhase !== actionPhase ||
      receipt.nextActorKey !==
        (value.nextActorKey == null
          ? null
          : String(value.nextActorKey).trim() || null) ||
      receipt.nextRound !== Number(value.nextRound)
  ) {
    throw new SfProjectCopyError("/source_7997051fa25ddd7452af9548", "ActionReceipt 与规则行动结果身份或回合推进不一致。");
  }
  return {
    eventSequence,
    actionKey,
    actionName,
    actorKey,
    targetKey,
    actionPhase,
    outcome,
    check,
    resourceChanges,
    conditionChanges,
    abilityChange,
    actorAuthority,
    receipt,
    nextActorKey:
      value.nextActorKey == null
        ? null
        : String(value.nextActorKey).trim() || null,
    nextRound: assertFiniteInteger(
      value.nextRound,
      new SfForwardedCopy("/source_4343afe85a14f398f604606a","规则行动下一回合"),
      1,
      Number.MAX_SAFE_INTEGER,
    ),
  };
}

export function parseTtrpgIntentReceiptV2(
  value: unknown,
): TtrpgRuntimeIntentReceiptV2 {
  if (
    !isObject(value) ||
    value.schema !== "storyforge.ttrpg-intent-receipt" ||
    value.version !== 2
  ) {
    throw new SfProjectCopyError("/source_4f7018ed43a1e257c78e6a95", "正式行动意图收据 schema/version 无效。");
  }
  const allowed = [
    "schema",
    "version",
    "receiptKey",
    "eventSequence",
    "intentKey",
    "actorKey",
    "rawInput",
    "proposedActionKey",
    "targetKey",
    "terminalStatus",
    "reason",
    "suggestedActionKeys",
  ];
  if (Object.keys(value).some((field) => !allowed.includes(field))) {
    throw new SfProjectCopyError("/source_53078505b771cc2fdfe8c830", "正式行动意图收据包含未知字段。");
  }
  const eventSequence = assertFiniteInteger(
    value.eventSequence,
    new SfForwardedCopy("/source_e43a42d0d62841b30d441680","行动意图事件序号"),
    1,
    Number.MAX_SAFE_INTEGER,
  );
  const stable = (raw: unknown, label: string | SfProjectCopyFragment, nullable = false) => {
    if (nullable && raw == null) return null;
    const parsed = String(raw ?? "").trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(parsed))
      throw ((sfErrorP057) => new SfProjectCopyError("/source_7a8e18cbd69095bac521f89b", `${sfErrorP057} 无效。`, {p0: sfErrorP057}))(sfCopyParameter(label));
    return parsed;
  };
  const receiptKey = stable(value.receiptKey, new SfProjectCopyText("/source_0f6a36092435dc024775282f","行动意图收据 key"))!;
  const intentKey = stable(value.intentKey, new SfProjectCopyText("/source_66403fa31a6fb51ef35f7d1a","行动意图 key"))!;
  const actorKey = stable(value.actorKey, new SfProjectCopyText("/source_a682d0f65a78855d6bc85a4b","行动意图角色"))!;
  const proposedActionKey = stable(
    value.proposedActionKey,
    new SfProjectCopyText("/source_97aa63502509ee827e667985","行动意图规则行动"),
    true,
  );
  const targetKey = stable(value.targetKey, new SfProjectCopyText("/source_df10d2564cf4b3fc7dc4b897","行动意图目标"), true);
  const rawInput = String(value.rawInput ?? "")
    .trim()
    .normalize("NFC");
  const reason = String(value.reason ?? "")
    .trim()
    .normalize("NFC");
  const terminalStatus = String(value.terminalStatus ?? "");
  const suggestedActionKeys = Array.isArray(value.suggestedActionKeys)
    ? value.suggestedActionKeys.map((item) => stable(item, new SfProjectCopyText("/source_eb82622d125f3ecbcd533ae3","建议规则行动 key"))!)
    : [];
  if (
    receiptKey !== `intent-receipt.${eventSequence}` ||
    !rawInput ||
    rawInput.length > 10_000 ||
    !reason ||
    reason.length > 2_000 ||
    ![
      "needs-clarification",
      "rejected-illegal",
      "interrupted",
      "queued/deferred",
      "cancelled",
    ].includes(terminalStatus) ||
    suggestedActionKeys.length > 32 ||
    new Set(suggestedActionKeys).size !== suggestedActionKeys.length
  ) {
    throw new SfProjectCopyError("/source_4ab72e8ec0981a8489fc05ca", "正式行动意图收据字段无效。");
  }
  return {
    schema: "storyforge.ttrpg-intent-receipt",
    version: 2,
    receiptKey,
    eventSequence,
    intentKey,
    actorKey,
    rawInput,
    proposedActionKey,
    targetKey,
    terminalStatus:
      terminalStatus as TtrpgRuntimeIntentReceiptV2["terminalStatus"],
    reason,
    suggestedActionKeys,
  };
}

export function parseTtrpgHumanResponseV2(
  value: unknown,
): TtrpgRuntimeHumanResponseV2 {
  if (
    !isObject(value) ||
    value.schema !== "storyforge.ttrpg-human-response" ||
    value.version !== 2
  ) {
    throw new SfProjectCopyError("/source_8d62c3edfc6ca4c21d61484c", "真人角色回应 schema/version 无效。");
  }
  const expected = [
    "schema",
    "version",
    "responseKey",
    "eventSequence",
    "actionSequence",
    "actionReceiptKey",
    "actorKey",
    "kind",
    "text",
    "audience",
    "viewerKey",
  ];
  if (Object.keys(value).sort().join(",") !== expected.sort().join(",")) {
    throw new SfProjectCopyError("/source_f8b66d67d76db9b32057c708", "真人角色回应字段不精确。");
  }
  const eventSequence = assertFiniteInteger(
    value.eventSequence,
    new SfForwardedCopy("/source_71c1113bae3725cee1aa312e","真人回应事件序号"),
    1,
    Number.MAX_SAFE_INTEGER,
  );
  const actionSequence = assertFiniteInteger(
    value.actionSequence,
    new SfForwardedCopy("/source_d17eff4f0a75549480c78340","真人回应行动序号"),
    1,
    Number.MAX_SAFE_INTEGER,
  );
  const stable = (raw: unknown, label: string | SfProjectCopyFragment) => {
    const parsed = String(raw ?? "").trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(parsed))
      throw ((sfErrorP056) => new SfProjectCopyError("/source_7a8e18cbd69095bac521f89b", `${sfErrorP056} 无效。`, {p0: sfErrorP056}))(sfCopyParameter(label));
    return parsed;
  };
  const responseKey = stable(value.responseKey, new SfProjectCopyText("/source_195e5c50ea3a23531a0339ae","真人回应 key"));
  const actionReceiptKey = stable(value.actionReceiptKey, new SfProjectCopyText("/source_66ee6da38a8b54bb54689a88","行动收据 key"));
  const actorKey = stable(value.actorKey, new SfProjectCopyText("/source_c585b4263f16d503e5e9e475","真人回应角色"));
  const viewerKey = stable(value.viewerKey, new SfProjectCopyText("/source_45f6381a67cebe85f7a4843e","真人回应 viewer"));
  const kind = String(value.kind);
  const audience = String(value.audience);
  const text = String(value.text ?? "")
    .trim()
    .normalize("NFC");
  if (
    responseKey !== `human-response.${actionSequence}.${actorKey}` ||
    !["speak", "act-narratively", "decline"].includes(kind) ||
    !["party", "gm-only"].includes(audience) ||
    !text ||
    text.length > 10_000 ||
    (kind === "decline" && text !== "本角色选择不作额外回应。")
  ) {
    throw new SfProjectCopyError("/source_1326ad75e332ee29216a7726", "真人角色回应内容无效。");
  }
  return {
    schema: "storyforge.ttrpg-human-response",
    version: 2,
    responseKey,
    eventSequence,
    actionSequence,
    actionReceiptKey,
    actorKey,
    kind: kind as TtrpgRuntimeHumanResponseV2["kind"],
    text,
    audience: audience as TtrpgRuntimeHumanResponseV2["audience"],
    viewerKey,
  };
}

export function parseTtrpgRestReceiptV2(value: unknown): TtrpgRuntimeRestReceiptV2 {
  if (
    !isObject(value) ||
    value.schema !== "storyforge.ttrpg-rest-receipt" ||
    value.version !== 2
  ) {
    throw new SfProjectCopyError("/source_7687e1b1364dac07ae49fd7e", "正式休息收据 schema/version 无效。");
  }
  const eventSequence = assertFiniteInteger(
    value.eventSequence,
    new SfForwardedCopy("/source_388fa7201c8283af9e42d297","休息事件序号"),
    1,
    Number.MAX_SAFE_INTEGER,
  );
  const restKey = String(value.restKey ?? "").trim();
  const kind = String(value.kind ?? "");
  const completedBy = String(value.completedBy ?? "").trim();
  const reason = String(value.reason ?? "")
    .trim()
    .normalize("NFC");
  const actorKeys = Array.isArray(value.actorKeys)
    ? value.actorKeys.map((item) => String(item).trim())
    : [];
  if (
    !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(restKey) ||
    !["short-rest", "long-rest"].includes(kind) ||
    !completedBy ||
    !reason ||
    reason.length > 2_000 ||
    !actorKeys.length ||
    actorKeys.some((key) => !key) ||
    new Set(actorKeys).size !== actorKeys.length ||
    !Array.isArray(value.abilityChanges)
  ) {
    throw new SfProjectCopyError("/source_0847dbb7e20f3f4800c16087", "正式休息收据字段无效。");
  }
  const abilityChanges = value.abilityChanges.map((raw, index) => {
    if (!isObject(raw)) throw ((sfErrorP055) => new SfProjectCopyError("/source_2e94e23fdebc2ccd4751fd46", `休息能力恢复 ${sfErrorP055} 无效。`, {p0: sfErrorP055}))(`${(index)}`);
    const stateKey = String(raw.stateKey ?? "").trim();
    const actorKey = String(raw.actorKey ?? "").trim();
    const abilityKey = String(raw.abilityKey ?? "").trim();
    const before = parseTtrpgAbilityRuntimeStateV2(raw.before);
    const after = parseTtrpgAbilityRuntimeStateV2(raw.after);
    if (
      stateKey !== ttrpgAbilityStateKeyV2(actorKey, abilityKey) ||
      before.actorInstanceId !== actorKey ||
      after.actorInstanceId !== actorKey ||
      before.abilityKey !== abilityKey ||
      after.abilityKey !== abilityKey ||
      !actorKeys.includes(actorKey)
    ) {
      throw ((sfErrorP054) => new SfProjectCopyError("/source_d1c2a97dbe565b74d4f85738", `休息能力恢复 ${sfErrorP054} 身份不一致。`, {p0: sfErrorP054}))(`${(index)}`);
    }
    return { stateKey, actorKey, abilityKey, before, after };
  });
  if (
    new Set(abilityChanges.map((item) => item.stateKey)).size !==
    abilityChanges.length
  ) {
    throw new SfProjectCopyError("/source_af26479666d68e2c02a736f5", "正式休息收据包含重复能力状态。");
  }
  return {
    schema: "storyforge.ttrpg-rest-receipt",
    version: 2,
    eventSequence,
    restKey,
    kind: kind as "short-rest" | "long-rest",
    actorKeys,
    completedBy,
    reason,
    abilityChanges,
  };
}

function assertTtrpgResource(value: unknown): TtrpgRuntimeResource {
  if (!isObject(value)) throw new SfProjectCopyError("/source_b0b33e9d8a39a920d9accc7d", "跑团资源必须是对象。");
  const current = assertFiniteInteger(
    value.current,
    new SfForwardedCopy("/source_4dc9b506f2bcf837c6ac867c","资源当前值"),
    0,
    1_000_000_000,
  );
  const maximum = assertFiniteInteger(
    value.maximum,
    new SfForwardedCopy("/source_89d419958e1122b9b505d224","资源上限"),
    1,
    1_000_000_000,
  );
  if (current > maximum) throw new SfProjectCopyError("/source_700c0c1185f2b0d60bb541bd", "资源当前值不能超过上限。");
  return { current, maximum };
}

export function assertTtrpgCondition(value: unknown): TtrpgRuntimeCondition {
  if (!isObject(value)) throw new SfProjectCopyError("/source_a9fa45264c60d3b9c7eedfad", "跑团状态效果必须是对象。");
  const conditionId = String(value.conditionId ?? "").trim();
  const name = String(value.name ?? "").trim();
  const description = String(value.description ?? "").trim();
  const duration =
    value.duration == null
      ? null
      : assertFiniteInteger(value.duration, new SfForwardedCopy("/source_3b14f993e33db805d1ace310","状态效果持续回合"), 0, 1_000_000);
  const stacks = assertFiniteInteger(
    value.stacks ?? 1,
    new SfForwardedCopy("/source_69bcf2753f388fd78b6a2938","状态效果层数"),
    1,
    1_000,
  );
  if (!conditionId || conditionId.length > 160)
    throw new SfProjectCopyError("/source_c4ae4485bc63982011731228", "状态效果缺少有效 ID。");
  if (!name || name.length > 120) throw new SfProjectCopyError("/source_0ab0a387aa840627077e381b", "状态效果名称无效。");
  if (description.length > 2_000) throw new SfProjectCopyError("/source_64cd461fa87d38224564eddb", "状态效果描述过长。");
  return { conditionId, name, description, duration, stacks };
}

function assertTtrpgCombatant(value: unknown): TtrpgRuntimeCombatant {
  if (!isObject(value)) throw new SfProjectCopyError("/source_41a6e131c18ebfd32ce88fc2", "战斗参与者必须是对象。");
  const entityKey = String(value.entityKey ?? "").trim();
  const initiative = assertFiniteInteger(value.initiative, new SfForwardedCopy("/source_40b6a7890a02ec5430cf5b61","先攻值"), 0, 1_000);
  const armorClass = assertFiniteInteger(
    value.armorClass,
    new SfForwardedCopy("/source_25ed50561f13a0438e87e39a","护甲等级"),
    0,
    1_000,
  );
  if (!entityKey || entityKey.length > 160)
    throw new SfProjectCopyError("/source_11cb22b8918f026b9ded7666", "战斗参与者缺少实体键。");
  if (!isObject(value.resources)) throw new SfProjectCopyError("/source_df37434e317d58bf1936a253", "战斗资源必须是对象。");
  const resources: Record<string, TtrpgRuntimeResource> = {};
  for (const [key, resource] of Object.entries(value.resources)) {
    if (!key.trim() || key.length > 80) throw new SfProjectCopyError("/source_4794f06a677e9de8c0fadca6", "战斗资源键无效。");
    resources[key] = assertTtrpgResource(resource);
  }
  if (!resources.hp) throw new SfProjectCopyError("/source_6a2e7d7b2f0280d872577b84", "战斗参与者必须拥有 hp 资源。");
  if (!Array.isArray(value.conditions))
    throw new SfProjectCopyError("/source_f283658eadf8e10146c0dd72", "战斗状态效果必须是数组。");
  const conditions = value.conditions.map(assertTtrpgCondition);
  if (
    new Set(conditions.map((condition) => condition.conditionId)).size !==
    conditions.length
  ) {
    throw new SfProjectCopyError("/source_6151b3c703bec8bb81609d27", "战斗状态效果不能重复。");
  }
  return { entityKey, initiative, armorClass, resources, conditions };
}

export function assertTtrpgEncounter(value: unknown): TtrpgRuntimeEncounter {
  if (!isObject(value)) throw new SfProjectCopyError("/source_2386011f0727af13ab8cac77", "跑团遭遇必须是对象。");
  const encounterId = String(value.encounterId ?? "").trim();
  const title = String(value.title ?? "").trim();
  const description = String(value.description ?? "").trim();
  const status = String(value.status ?? "active");
  const round = assertFiniteInteger(
    value.round,
    new SfForwardedCopy("/source_a295db4f09a5acb33f0269fd","战斗回合"),
    1,
    Number.MAX_SAFE_INTEGER,
  );
  const activeActorKey =
    value.activeActorKey == null
      ? null
      : String(value.activeActorKey).trim() || null;
  if (!encounterId || encounterId.length > 160)
    throw new SfProjectCopyError("/source_a904a224dab91d6224329f19", "遭遇缺少有效 ID。");
  if (!title || title.length > 200) throw new SfProjectCopyError("/source_11de45df71e5dbd60c8318ba", "遭遇标题无效。");
  if (description.length > 8_000) throw new SfProjectCopyError("/source_867e89024525dd6c36a12f5e", "遭遇描述过长。");
  if (status !== "active" && status !== "resolved")
    throw new SfProjectCopyError("/source_a4dadf87a2d4391e9dc96b53", "遭遇状态无效。");
  if (!Array.isArray(value.turnOrder) || value.turnOrder.length === 0)
    throw new SfProjectCopyError("/source_43ea6391ba0e4c662414c079", "遭遇必须有回合顺序。");
  const turnOrder = value.turnOrder.map((raw) => String(raw).trim());
  if (
    turnOrder.some((key) => !key || key.length > 160) ||
    new Set(turnOrder).size !== turnOrder.length
  ) {
    throw new SfProjectCopyError("/source_b5e0c037d84114e8cb694296", "遭遇回合顺序包含无效或重复参与者。");
  }
  if (activeActorKey != null && !turnOrder.includes(activeActorKey))
    throw new SfProjectCopyError("/source_8e64e2491a39788e40d4df75", "遭遇当前行动者不在回合顺序中。");
  if (!isObject(value.combatants)) throw new SfProjectCopyError("/source_b930e0ae24747d254a3b410a", "遭遇缺少战斗参与者。");
  const combatants: Record<string, TtrpgRuntimeCombatant> = {};
  for (const [key, raw] of Object.entries(value.combatants)) {
    const combatant = assertTtrpgCombatant(raw);
    if (combatant.entityKey !== key)
      throw ((sfErrorP053) => new SfProjectCopyError("/source_5a6bbca6ee222eeecceb33d0", `遭遇参与者索引与实体键不一致: ${sfErrorP053}`, {p0: sfErrorP053}))(`${(key)}`);
    combatants[key] = combatant;
  }
  if (
    turnOrder.some((key) => !combatants[key]) ||
    Object.keys(combatants).some((key) => !turnOrder.includes(key))
  ) {
    throw new SfProjectCopyError("/source_6016fe2ff4e254b11b952b00", "遭遇回合顺序与参与者不一致。");
  }
  return {
    encounterId,
    title,
    description,
    status: status as TtrpgRuntimeEncounter["status"],
    round,
    activeActorKey,
    turnOrder,
    combatants,
  };
}

export function assertTtrpgAttackResult(value: unknown): TtrpgRuntimeAttackResult {
  if (!isObject(value)) throw new SfProjectCopyError("/source_9140ea25edad9b0277dd8244", "攻击结果必须是对象。");
  const actorKey = String(value.actorKey ?? "").trim();
  const targetKey = String(value.targetKey ?? "").trim();
  const attackExpression = String(value.attackExpression ?? "").trim();
  const damageExpression =
    value.damageExpression == null
      ? null
      : String(value.damageExpression).trim() || null;
  const resourceKey = String(value.resourceKey ?? "hp").trim();
  const reason = String(value.reason ?? "").trim();
  if (
    !actorKey ||
    !targetKey ||
    actorKey.length > 160 ||
    targetKey.length > 160
  )
    throw new SfProjectCopyError("/source_18f0f3a66eab7a67e408bfab", "攻击缺少有效行动者或目标。");
  const attack = parseProductRuntimeDiceExpressionV1(attackExpression);
  const attackDice = value.attackDice;
  if (!Array.isArray(attackDice) || attackDice.length !== attack.count)
    throw new SfProjectCopyError("/source_db3c454b735bdde65b94e758", "攻击骰子数量与骰式不一致。");
  const normalizedAttackDice = attackDice.map((die) =>
    assertFiniteInteger(die, new SfForwardedCopy("/source_5b6d6bfd7b5250b6183a4b90","攻击骰子点数"), 1, attack.sides),
  );
  const attackModifier = Number(value.attackModifier);
  const attackTotal = Number(value.attackTotal);
  const armorClass = assertFiniteInteger(
    value.armorClass,
    new SfForwardedCopy("/source_25ed50561f13a0438e87e39a","护甲等级"),
    0,
    1_000,
  );
  const hit = value.hit;
  if (
    attackModifier !== attack.modifier ||
    attackTotal !==
      normalizedAttackDice.reduce((sum, die) => sum + die, attackModifier)
  ) {
    throw new SfProjectCopyError("/source_b0250c5e5dc0826bfadd5b7e", "攻击合计与骰式不一致。");
  }
  if (hit !== attackTotal >= armorClass)
    throw new SfProjectCopyError("/source_a48618dbb9003d0a16098f82", "攻击命中状态与合计不一致。");
  let normalizedDamageExpression: string | null = null;
  let damageDice: number[] = [];
  let damageModifier = 0;
  const damageTotal = Number(value.damageTotal ?? 0);
  if (damageExpression) {
    const damage = parseProductRuntimeDiceExpressionV1(damageExpression);
    if (
      !Array.isArray(value.damageDice) ||
      value.damageDice.length !== damage.count
    )
      throw new SfProjectCopyError("/source_5c1a73395760a49619acb0a1", "伤害骰子数量与骰式不一致。");
    damageDice = value.damageDice.map((die) =>
      assertFiniteInteger(die, new SfForwardedCopy("/source_36336508e454794e400bead7","伤害骰子点数"), 1, damage.sides),
    );
    damageModifier = Number(value.damageModifier);
    if (
      damageModifier !== damage.modifier ||
      damageTotal !== damageDice.reduce((sum, die) => sum + die, damageModifier)
    ) {
      throw new SfProjectCopyError("/source_ffa6e68a0463949e04613a17", "伤害合计与骰式不一致。");
    }
    if (damageTotal < 0) throw new SfProjectCopyError("/source_c43b9bf6a9e3d4ecb9e44ac8", "伤害合计不能为负数。");
    normalizedDamageExpression = damage.normalized;
  } else if (
    damageTotal !== 0 ||
    (Array.isArray(value.damageDice) && value.damageDice.length > 0)
  ) {
    throw new SfProjectCopyError("/source_59d60bf6f0bcf3cb58ec4c97", "没有伤害骰式时不能提交伤害结果。");
  }
  const resourceDelta = assertFiniteInteger(
    value.resourceDelta,
    new SfForwardedCopy("/source_ab78fc63cc07ad7f4f9e80a1","资源变化量"),
    -1_000_000_000,
    1_000_000_000,
  );
  if (!hit && (damageTotal !== 0 || resourceDelta !== 0))
    throw new SfProjectCopyError("/source_d7a502f90c9c9a8263ee29ef", "未命中攻击不能造成伤害。");
  if (hit && resourceDelta !== -damageTotal)
    throw new SfProjectCopyError("/source_f0efaf19c6409b73df321d73", "攻击资源变化必须等于伤害负值。");
  if (!resourceKey || resourceKey.length > 80)
    throw new SfProjectCopyError("/source_4baca8916df460852c8a37d7", "攻击资源键无效。");
  if (reason.length > 2_000) throw new SfProjectCopyError("/source_ee2b72dfccca0f74946fabd2", "攻击理由过长。");
  return {
    actorKey,
    targetKey,
    attackExpression: attack.normalized,
    attackDice: normalizedAttackDice,
    attackModifier,
    attackTotal,
    armorClass,
    hit: Boolean(hit),
    damageExpression: normalizedDamageExpression,
    damageDice,
    damageModifier,
    damageTotal,
    resourceKey,
    resourceDelta,
    reason,
  };
}

export function parseTtrpgModelEvidenceV1(
  value: unknown,
): TtrpgRuntimeModelEvidenceV1 | null {
  if (value == null) return null;
  if (!isObject(value)) throw new SfProjectCopyError("/source_1563b26f83f77eade35d3c35", "正式 TTRPG 模型调用证据无效。");
  const provider = String(value.provider ?? "").trim();
  const model = String(value.model ?? "").trim();
  const usageSource = String(value.usageSource ?? "");
  const inputTokens = assertFiniteInteger(
    value.inputTokens,
    new SfForwardedCopy("/source_be5a959ff3644dcffac00e21","AI GM 输入 tokens"),
    0,
    Number.MAX_SAFE_INTEGER,
  );
  const outputTokens = assertFiniteInteger(
    value.outputTokens,
    new SfForwardedCopy("/source_f10d9d4277cace5ad98ff654","AI GM 输出 tokens"),
    0,
    Number.MAX_SAFE_INTEGER,
  );
  const totalTokens = assertFiniteInteger(
    value.totalTokens,
    new SfForwardedCopy("/source_6ec0959c3b6d11c7ea11d210","AI GM 总 tokens"),
    0,
    Number.MAX_SAFE_INTEGER,
  );
  const latencyMs = assertFiniteInteger(
    value.latencyMs,
    new SfForwardedCopy("/source_119cbf18365b02bccc9ea50b","AI GM 延迟"),
    0,
    Number.MAX_SAFE_INTEGER,
  );
  const estimatedCostUsd =
    value.estimatedCostUsd == null ? null : Number(value.estimatedCostUsd);
  if (
    !provider ||
    provider.length > 100 ||
    !model ||
    model.length > 200 ||
    !["provider", "estimated"].includes(usageSource) ||
    totalTokens !== inputTokens + outputTokens ||
    (estimatedCostUsd != null &&
      (!Number.isFinite(estimatedCostUsd) || estimatedCostUsd < 0))
  ) {
    throw new SfProjectCopyError("/source_e250acdfd9ca47ee1d8f939b", "正式 TTRPG 模型调用证据字段无效。");
  }
  return {
    provider,
    model,
    usageSource: usageSource as "provider" | "estimated",
    inputTokens,
    outputTokens,
    totalTokens,
    latencyMs,
    estimatedCostUsd,
  };
}

function parseTtrpgTabletopStateV1(
  value: unknown,
): TtrpgRuntimeTabletopStateV1 | null {
  if (value == null) return null;
  if (
    !isObject(value) ||
    !Array.isArray(value.maps) ||
    !Array.isArray(value.tokens) ||
    !Array.isArray(value.visibleLayerKeys) ||
    !Array.isArray(value.revealedFogKeys)
  ) {
    throw new SfProjectCopyError("/source_74d483d85178aa5a1d8c08b0", "正式 TTRPG 桌面状态无效。");
  }
  assertExactKeys(
    value,
    [
      "currentMapKey", "maps", "tokens", "visibleLayerKeys",
      "revealedFogKeys", "updatedAtSequence",
    ],
    new SfProjectCopyText("/source_a5de0ce9347be8ac2908af57","正式 TTRPG 桌面状态"),
  );
  const maps = value.maps.map((raw, index) => {
    if (
      !isObject(raw) ||
      !Array.isArray(raw.sceneKeys) ||
      !Array.isArray(raw.publicLayerKeys) ||
      !Array.isArray(raw.gmLayerKeys) ||
      !Array.isArray(raw.areaKeys) ||
      !Array.isArray(raw.gmAreaKeys) ||
      !Array.isArray(raw.fogKeys)
    ) {
      throw ((sfErrorP052) => new SfProjectCopyError("/source_ab522e18296b0f577b72aa7f", `正式 TTRPG 桌面地图 ${sfErrorP052} 无效。`, {p0: sfErrorP052}))(`${(index)}`);
    }
    const mapKey = String(raw.mapKey ?? "").trim();
    const toKeys = (items: unknown[], label: string | SfProjectCopyFragment) => {
      const keys = items.map((item) => String(item).trim());
      if (keys.some((key) => !key) || new Set(keys).size !== keys.length)
        throw ((sfErrorP051) => new SfProjectCopyError("/source_096f852afcc4edfd94ddacb8", `${sfErrorP051} 无效或重复。`, {p0: sfErrorP051}))(sfCopyParameter(label));
      return keys;
    };
    const sceneKeys = toKeys(raw.sceneKeys, new SfProjectCopyText("/source_a195d2238a71ceb2678d9f68","桌面场景索引"));
    const publicLayerKeys = toKeys(raw.publicLayerKeys, new SfProjectCopyText("/source_862cfce49d4c75c631b3f435","桌面公开图层"));
    const gmLayerKeys = toKeys(raw.gmLayerKeys, new SfProjectCopyText("/source_e80278e119e523a7eb8179e8","桌面 GM 图层"));
    const areaKeys = toKeys(raw.areaKeys, new SfProjectCopyText("/source_6740e43177722be36f6ecc40","桌面公开区域"));
    const gmAreaKeys = toKeys(raw.gmAreaKeys, new SfProjectCopyText("/source_a1c996b0daf6610e47a6be1b","桌面 GM 区域"));
    const fogKeys = toKeys(raw.fogKeys, new SfProjectCopyText("/source_21d96c22c19c6323f4f79041","桌面迷雾索引"));
    if (
      !mapKey ||
      publicLayerKeys.some((key) => gmLayerKeys.includes(key)) ||
      areaKeys.some((key) => gmAreaKeys.includes(key))
    ) {
      throw ((sfErrorP050) => new SfProjectCopyError("/source_b684bb75f7c4aed9e94d6032", `正式 TTRPG 桌面地图 ${sfErrorP050} 字段冲突。`, {p0: sfErrorP050}))(`${(index)}`);
    }
    return {
      mapKey,
      sceneKeys,
      width: assertFiniteInteger(raw.width, new SfForwardedCopy("/source_850970cbb0ab686bfa9d6cb7","桌面地图宽度"), 4, 100),
      height: assertFiniteInteger(raw.height, new SfForwardedCopy("/source_d45a510548215129bcd3f53c","桌面地图高度"), 4, 100),
      publicLayerKeys,
      gmLayerKeys,
      areaKeys,
      gmAreaKeys,
      fogKeys,
    };
  });
  if (
    !maps.length ||
    new Set(maps.map((map) => map.mapKey)).size !== maps.length
  )
    throw new SfProjectCopyError("/source_b8519fe126816175df3f4583", "正式 TTRPG 桌面地图索引无效。");
  const knownLayers = new Set(
    maps.flatMap((map) => [...map.publicLayerKeys, ...map.gmLayerKeys]),
  );
  const knownFog = new Set(maps.flatMap((map) => map.fogKeys));
  const visibleLayerKeys = value.visibleLayerKeys.map((item) =>
    String(item).trim(),
  );
  const revealedFogKeys = value.revealedFogKeys.map((item) =>
    String(item).trim(),
  );
  if (
    visibleLayerKeys.some((key) => !knownLayers.has(key)) ||
    new Set(visibleLayerKeys).size !== visibleLayerKeys.length ||
    revealedFogKeys.some((key) => !knownFog.has(key)) ||
    new Set(revealedFogKeys).size !== revealedFogKeys.length
  ) {
    throw new SfProjectCopyError("/source_6dfcfa1e0e9a68c11b8fcb7b", "正式 TTRPG 桌面图层或迷雾投影无效。");
  }
  const tokens = value.tokens.map((raw, index) => {
    if (!isObject(raw))
      throw ((sfErrorP049) => new SfProjectCopyError("/source_0e24e7cdfb4d7919804f35ce", `正式 TTRPG 桌面 token ${sfErrorP049} 无效。`, {p0: sfErrorP049}))(`${(index)}`);
    const tokenKey = String(raw.tokenKey ?? "").trim();
    const entityKey = String(raw.entityKey ?? "").trim();
    const mapKey = String(raw.mapKey ?? "").trim();
    const controllerKey =
      raw.controllerKey == null
        ? null
        : String(raw.controllerKey).trim() || null;
    if (
      !tokenKey ||
      !entityKey ||
      !maps.some((map) => map.mapKey === mapKey) ||
      typeof raw.hidden !== "boolean"
    ) {
      throw ((sfErrorP048) => new SfProjectCopyError("/source_d38095bd4328c4f0b49eac35", `正式 TTRPG 桌面 token ${sfErrorP048} 字段无效。`, {p0: sfErrorP048}))(`${(index)}`);
    }
    return {
      tokenKey,
      entityKey,
      mapKey,
      x: assertFiniteInteger(raw.x, new SfForwardedCopy("/source_0478a611a0dad793b1f8a883","桌面 token x"), 0, 100),
      y: assertFiniteInteger(raw.y, new SfForwardedCopy("/source_09b556feaf42667a7c5f8f97","桌面 token y"), 0, 100),
      size: assertFiniteInteger(raw.size, new SfForwardedCopy("/source_72f52e67638fde297be21d86","桌面 token 大小"), 1, 20),
      controllerKey,
      hidden: raw.hidden,
    };
  });
  if (new Set(tokens.map((token) => token.tokenKey)).size !== tokens.length)
    throw new SfProjectCopyError("/source_4e6d66a50223fe1d3f064295", "正式 TTRPG 桌面 token 重复。");
  const currentMapKey =
    value.currentMapKey == null
      ? null
      : String(value.currentMapKey).trim() || null;
  if (currentMapKey && !maps.some((map) => map.mapKey === currentMapKey))
    throw new SfProjectCopyError("/source_8e251edcf6451f388e768a3b", "正式 TTRPG 当前桌面地图无效。");
  return {
    currentMapKey,
    maps,
    tokens,
    visibleLayerKeys,
    revealedFogKeys,
    updatedAtSequence:
      value.updatedAtSequence == null
        ? null
        : assertFiniteInteger(
            value.updatedAtSequence,
            new SfForwardedCopy("/source_f32ea117f126a524e3b371a8","桌面更新序号"),
            1,
            Number.MAX_SAFE_INTEGER,
          ),
  };
}

function parseTtrpgMediaStateV1(
  value: unknown,
): TtrpgRuntimeState["product"]["media"] {
  if (
    !isObject(value) ||
    !isObject(value.runtimePolicy) ||
    !Array.isArray(value.slots)
  ) {
    throw new SfProjectCopyError("/source_026ffcdac3bf176a7160f921", "正式 TTRPG 媒资状态无效。");
  }
  assertExactKeys(
    value,
    ["visualBibleHash", "generatedCount", "runtimePolicy", "slots"],
    new SfProjectCopyText("/source_0d1c4c512436bea575693c58","正式 TTRPG 媒资状态"),
  );
  const visualBibleHash =
    value.visualBibleHash == null ? null : String(value.visualBibleHash);
  if (visualBibleHash != null && !/^[a-f0-9]{64}$/.test(visualBibleHash))
    throw new SfProjectCopyError("/source_bd996ffe655152f5fe243bed", "正式 TTRPG 视觉圣经 hash 无效。");
  const generatedCount = assertFiniteInteger(
    value.generatedCount,
    new SfForwardedCopy("/source_b07cb6d56da77576db34cc23","运行时已生成媒资数"),
    0,
    4_096,
  );
  const policy = value.runtimePolicy;
  if (
    typeof policy.enabled !== "boolean" ||
    !["any", "wifi-only", "disabled"].includes(String(policy.networkPolicy)) ||
    typeof policy.maximumSessionCostUsd !== "number" ||
    !Number.isFinite(policy.maximumSessionCostUsd) ||
    policy.maximumSessionCostUsd < 0 ||
    policy.maximumSessionCostUsd > 10_000 ||
    typeof policy.allowProviderFallback !== "boolean"
  )
    throw new SfProjectCopyError("/source_05c81f92f8501206c2f8c1fa", "正式 TTRPG 媒资策略无效。");
  const runtimePolicy = {
    enabled: policy.enabled,
    networkPolicy: String(policy.networkPolicy) as
      "any" | "wifi-only" | "disabled",
    maximumSessionCostUsd: policy.maximumSessionCostUsd,
    maximumConcurrentRequests: assertFiniteInteger(
      policy.maximumConcurrentRequests,
      new SfForwardedCopy("/source_1d991575d284966446a4de7f","媒资最大并发"),
      1,
      16,
    ),
    maximumAttempts: assertFiniteInteger(
      policy.maximumAttempts,
      new SfForwardedCopy("/source_f3f14b088776680efea142e7","媒资最大重试"),
      1,
      10,
    ),
    maximumGeneratedAssets: assertFiniteInteger(
      policy.maximumGeneratedAssets,
      new SfForwardedCopy("/source_c0cc7f78fd109d031e276457","媒资最大数量"),
      0,
      4_096,
    ),
    allowProviderFallback: policy.allowProviderFallback,
  };
  if (!runtimePolicy.enabled && runtimePolicy.maximumGeneratedAssets !== 0)
    throw new SfProjectCopyError("/source_05028f3ba8c08f3aab82dcd8", "禁用媒资策略仍声明生成数量。");
  const slots = value.slots.map((raw, index) => {
    if (!isObject(raw)) throw ((sfErrorP047) => new SfProjectCopyError("/source_c573c8bb230a51e0baa8bda4", `正式 TTRPG 媒资槽 ${sfErrorP047} 无效。`, {p0: sfErrorP047}))(`${(index)}`);
    const slotKey = String(raw.slotKey ?? "").trim();
    const targetRef = String(raw.targetRef ?? "").trim();
    const kind = String(raw.kind);
    const audience = String(raw.audience);
    const status = String(raw.status);
    const requestKey =
      raw.requestKey == null ? null : String(raw.requestKey).trim() || null;
    const assetKey =
      raw.assetKey == null ? null : String(raw.assetKey).trim() || null;
    const mediaAssetId =
      raw.mediaAssetId == null
        ? null
        : assertFiniteInteger(
            raw.mediaAssetId,
            new SfForwardedCopy("/source_bbb7306bf98ba4c082c61b7c","媒资槽资产 ID"),
            1,
            Number.MAX_SAFE_INTEGER,
          );
    const mediaAssetVersion =
      raw.mediaAssetVersion == null
        ? null
        : assertFiniteInteger(
            raw.mediaAssetVersion,
            new SfForwardedCopy("/source_9b474fbcdf6ea4e4dc28bc07","媒资槽资产版本"),
            1,
            Number.MAX_SAFE_INTEGER,
          );
    const mediaContentHash =
      raw.mediaContentHash == null ? null : String(raw.mediaContentHash);
    const lastErrorCode =
      raw.lastErrorCode == null
        ? null
        : String(raw.lastErrorCode).trim() || null;
    const fallbackText = String(raw.fallbackText ?? "").trim();
    const altText = String(raw.altText ?? "").trim();
    if (
      !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(slotKey) ||
      !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(targetRef) ||
      ![
        "scene",
        "map",
        "character-portrait",
        "character-expression",
        "token",
        "item-icon",
        "handout",
      ].includes(kind) ||
      !["public", "party", "private", "gm-only"].includes(audience) ||
      !["placeholder", "queued", "available", "failed", "cancelled"].includes(
        status,
      ) ||
      !fallbackText ||
      fallbackText.length > 20_000 ||
      !altText ||
      altText.length > 2_000 ||
      (requestKey != null &&
        !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(requestKey)) ||
      (assetKey != null &&
        !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(assetKey)) ||
      (mediaContentHash != null && !/^[a-f0-9]{64}$/.test(mediaContentHash)) ||
      (lastErrorCode != null &&
        !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(lastErrorCode))
    ) {
      throw ((sfErrorP046) => new SfProjectCopyError("/source_c2e5961f84e729ab0aaf198d", `正式 TTRPG 媒资槽 ${sfErrorP046} 字段无效。`, {p0: sfErrorP046}))(`${(index)}`);
    }
    if (
      (status === "queued" || status === "failed" || status === "cancelled") &&
      requestKey == null
    ) {
      throw ((sfErrorP045) => new SfProjectCopyError("/source_ad8563eff3a1a29ccb50c875", `正式 TTRPG 媒资槽 ${sfErrorP045} 缺少请求身份。`, {p0: sfErrorP045}))(`${(index)}`);
    }
    if (
      mediaAssetId != null &&
      (status !== "available" ||
        mediaAssetVersion == null ||
        mediaContentHash == null ||
        assetKey == null)
    ) {
      throw ((sfErrorP044) => new SfProjectCopyError("/source_0cd9adb3265e8b14cf674c42", `正式 TTRPG 媒资槽 ${sfErrorP044} 动态资产证据不完整。`, {p0: sfErrorP044}))(`${(index)}`);
    }
    if (
      mediaAssetId == null &&
      (mediaAssetVersion != null || mediaContentHash != null)
    )
      throw new SfProjectCopyError("/source_5a014f923c7785983c450708", "媒资槽存在悬空动态资产元数据。");
    return {
      slotKey,
      kind: kind as import("../types").TtrpgRuntimeMediaKindV1,
      targetRef,
      audience: audience as import("../types").TtrpgRuntimeMediaAudienceV1,
      fallbackText,
      altText,
      status: status as
        "placeholder" | "queued" | "available" | "failed" | "cancelled",
      requestKey,
      assetKey,
      mediaAssetId,
      mediaAssetVersion,
      mediaContentHash,
      lastErrorCode,
      updatedAtSequence:
        raw.updatedAtSequence == null
          ? null
          : assertFiniteInteger(
              raw.updatedAtSequence,
              new SfForwardedCopy("/source_40cda18eb56e38df7d8babe8","媒资槽更新序号"),
              1,
              Number.MAX_SAFE_INTEGER,
            ),
    };
  });
  if (
    new Set(slots.map((slot) => slot.slotKey)).size !== slots.length ||
    generatedCount !==
      slots.filter(
        (slot) => slot.status === "available" && slot.mediaAssetId != null,
      ).length ||
    generatedCount > runtimePolicy.maximumGeneratedAssets
  )
    throw new SfProjectCopyError("/source_681c60687741213ad4dd29d2", "正式 TTRPG 媒资槽重复或计数不一致。");
  return { visualBibleHash, generatedCount, runtimePolicy, slots };
}

function parseTtrpgProductState(
  value: unknown,
  format: "scripted" | "open" = "scripted",
): TtrpgRuntimeState["product"] {
  if (
    !isObject(value) ||
    !/^[0-9a-f]{64}$/.test(String(value.rulePackContentHash ?? ""))
  ) {
    throw new SfProjectCopyError("/source_07e16610e6796df71ff25d28", "正式 TTRPG 产品状态无效。");
  }
  assertExactKeys(
    value,
    [
      "rulePackContentHash", "campaignKey", "campaignTitle", "openingSceneKey",
      "sessionZero", "safety", "hiddenDicePolicy", "sceneKeys", "openedSceneKeys",
      "clueCatalog", "clockCatalog", "discoveredClues", "conditions",
      "actionEconomy", "inventory", "itemHistory", "abilityStates", "usagePools",
      "effectLedger", "characterProgression", "characterCustomizations",
      "actionHistory", "intentReceipts", "humanResponses", "restHistory",
      "gmNarrations", "questProgress", "endingCatalog", "ending", "advancement",
      "tabletop", "media",
      ...(Object.prototype.hasOwnProperty.call(value, "privateGuidance") ? ["privateGuidance"] : []),
      ...(Object.prototype.hasOwnProperty.call(value, "directorDecisions") ? ["directorDecisions"] : []),
    ],
    new SfProjectCopyText("/source_92605b3ae7b10d81016c71fd","正式 TTRPG 产品状态"),
  );
  const campaignKey = String(value.campaignKey ?? "").trim();
  const campaignTitle = String(value.campaignTitle ?? "").trim();
  const openingSceneKey = String(value.openingSceneKey ?? "").trim();
  if (!campaignKey || !campaignTitle || (format === "scripted" && !openingSceneKey)
    || (format === "open" && typeof value.openingSceneKey !== "string"))
    throw new SfProjectCopyError("/source_4f575c539a488199a9788af3", "正式 TTRPG 产品身份不完整。");
  if (
    !isObject(value.sessionZero) ||
    !Array.isArray(value.sessionZero.requiredItemKeys) ||
    !Array.isArray(value.sessionZero.acceptedItemKeys)
  ) {
    throw new SfProjectCopyError("/source_5e0948f2cef0550c7aec250c", "正式 TTRPG Session Zero 状态无效。");
  }
  assertExactKeys(
    value.sessionZero,
    [
      "completed", "requiredItemKeys", "acceptedItemKeys", "selectedCharacterKeys",
      "completedBy", "completedAtSequence",
    ],
    new SfProjectCopyText("/source_451556f35ebe58bfcaa22fae","正式 TTRPG Session Zero"),
  );
  const requiredItemKeys = value.sessionZero.requiredItemKeys.map((item) =>
    String(item).trim(),
  );
  const acceptedItemKeys = value.sessionZero.acceptedItemKeys.map((item) =>
    String(item).trim(),
  );
  if (!Array.isArray(value.sessionZero.selectedCharacterKeys)) {
    throw new SfProjectCopyError("/source_43e866583ec92fd040ff0caf", "正式 TTRPG Session Zero 缺少角色选择。");
  }
  const selectedCharacterKeys = value.sessionZero.selectedCharacterKeys.map(
    (item) => String(item).trim(),
  );
  if (
    !requiredItemKeys.length ||
    [...requiredItemKeys, ...acceptedItemKeys].some((item) => !item) ||
    new Set(requiredItemKeys).size !== requiredItemKeys.length ||
    new Set(acceptedItemKeys).size !== acceptedItemKeys.length ||
    selectedCharacterKeys.some((item) => !item) ||
    new Set(selectedCharacterKeys).size !== selectedCharacterKeys.length
  ) {
    throw new SfProjectCopyError("/source_a190531a1cb84b1aba5c7065", "Session Zero 确认项无效或重复。");
  }
  const completed = value.sessionZero.completed === true;
  const completedBy =
    value.sessionZero.completedBy == null
      ? null
      : String(value.sessionZero.completedBy).trim() || null;
  const completedAtSequence =
    value.sessionZero.completedAtSequence == null
      ? null
      : assertFiniteInteger(
          value.sessionZero.completedAtSequence,
          new SfForwardedCopy("/source_584adff440b5dab3a3e26f10","Session Zero 完成序号"),
          1,
          Number.MAX_SAFE_INTEGER,
        );
  if (completed !== (completedBy != null && completedAtSequence != null))
    throw new SfProjectCopyError("/source_e2a746eb8b7b7773ca6b576c", "Session Zero 完成状态不一致。");
  const rawSafety = value.safety;
  if (!isObject(rawSafety)) throw new SfProjectCopyError("/source_8bb0e30ae2818e253ca9a13a", "正式 TTRPG 安全状态无效。");
  assertExactKeys(
    rawSafety,
    ["status", "reason", "changedBy", "changedAtSequence"],
    new SfProjectCopyText("/source_3ff3197187c0482676dc978f","正式 TTRPG 安全状态"),
  );
  const safetyStatus = String(rawSafety.status ?? "");
  const safetyReason =
    rawSafety.reason != null
      ? String(rawSafety.reason).trim() || null
      : null;
  const safetyChangedBy =
    rawSafety.changedBy != null
      ? String(rawSafety.changedBy).trim() || null
      : null;
  const safetyChangedAtSequence =
    rawSafety.changedAtSequence != null
      ? assertFiniteInteger(
          rawSafety.changedAtSequence,
          new SfForwardedCopy("/source_d754a5939636773a45f1d46c","安全状态变更序号"),
          1,
          Number.MAX_SAFE_INTEGER,
        )
      : null;
  if (
    !["active", "paused"].includes(safetyStatus) ||
    (safetyChangedAtSequence == null) !== (safetyChangedBy == null) ||
    (safetyStatus === "paused" && !safetyReason)
  ) {
    throw new SfProjectCopyError("/source_8bb0e30ae2818e253ca9a13a", "正式 TTRPG 安全状态无效。");
  }
  const hiddenDicePolicy = String(value.hiddenDicePolicy ?? "");
  if (!["never", "gm-only", "allowed"].includes(hiddenDicePolicy)) {
    throw new SfProjectCopyError("/source_06fbe0f01576d67ac7fe5f31", "正式 TTRPG 暗骰策略无效。");
  }
  if (
    !Array.isArray(value.sceneKeys) ||
    !Array.isArray(value.openedSceneKeys) ||
    !Array.isArray(value.clueCatalog) ||
    !Array.isArray(value.clockCatalog) ||
    !Array.isArray(value.discoveredClues)
  ) {
    throw new SfProjectCopyError("/source_f0514a9381dd6ca20f7075e6", "正式 TTRPG 战役索引无效。");
  }
  const sceneKeys = value.sceneKeys.map((item) => String(item).trim());
  if (
    (format === "scripted" && !sceneKeys.length) ||
    sceneKeys.some((item) => !item) ||
    new Set(sceneKeys).size !== sceneKeys.length
  ) {
    throw new SfProjectCopyError("/source_51961a0798c74532e879dabc", "正式 TTRPG 场景索引无效。");
  }
  const openedSceneKeys = value.openedSceneKeys.map((item) =>
    String(item).trim(),
  );
  if (
    openedSceneKeys.some((key) => !sceneKeys.includes(key)) ||
    new Set(openedSceneKeys).size !== openedSceneKeys.length
  ) {
    throw new SfProjectCopyError("/source_68eee42457ac460eaa5750c0", "正式 TTRPG 已开启场景索引无效。");
  }
  const clueCatalog = value.clueCatalog.map((raw, index) => {
    if (!isObject(raw)) throw ((sfErrorP043) => new SfProjectCopyError("/source_8c429bf1cf1ccd25f71ac21b", `正式 TTRPG 线索索引 ${sfErrorP043} 无效。`, {p0: sfErrorP043}))(`${(index)}`);
    const clueKey = String(raw.clueKey ?? "").trim();
    const conclusionKey = String(raw.conclusionKey ?? "").trim();
    const sourceVisibility = String(raw.sourceVisibility ?? "");
    if (
      !clueKey ||
      !conclusionKey ||
      typeof raw.required !== "boolean" ||
      !["gm-only", "discoverable", "public"].includes(sourceVisibility)
    ) {
      throw ((sfErrorP042) => new SfProjectCopyError("/source_d4f8800dbedec4184f6e5215", `正式 TTRPG 线索索引 ${sfErrorP042} 字段无效。`, {p0: sfErrorP042}))(`${(index)}`);
    }
    return {
      clueKey,
      conclusionKey,
      required: raw.required,
      sourceVisibility: sourceVisibility as
        "gm-only" | "discoverable" | "public",
    };
  });
  if (
    new Set(clueCatalog.map((item) => item.clueKey)).size !== clueCatalog.length
  ) {
    throw new SfProjectCopyError("/source_e325f983b472abaa18fb158e", "正式 TTRPG 线索索引重复。");
  }
  const clockCatalog = value.clockCatalog.map((raw, index) => {
    if (!isObject(raw)) throw ((sfErrorP041) => new SfProjectCopyError("/source_7a3456ad4141cb02ab5316c9", `正式 TTRPG Clock ${sfErrorP041} 无效。`, {p0: sfErrorP041}))(`${(index)}`);
    const clockKey = String(raw.clockKey ?? "").trim();
    const title = String(raw.title ?? "").trim();
    const visibility = String(raw.visibility ?? "");
    const onComplete = String(raw.onComplete ?? "").trim();
    const initialValue = assertFiniteInteger(
      raw.initialValue,
      new SfForwardedCopy("/source_7b3483e911ce24b7a3914fc5","Clock 初值"),
      0,
      99,
    );
    const maximum = assertFiniteInteger(raw.maximum, new SfForwardedCopy("/source_ec0ee2e51ccbda26c26afe39","Clock 上限"), 2, 100);
    if (
      !clockKey ||
      !title ||
      !onComplete ||
      initialValue >= maximum ||
      !["gm-only", "party", "public"].includes(visibility)
    ) {
      throw ((sfErrorP040) => new SfProjectCopyError("/source_07d5bb408cff8213403f654e", `正式 TTRPG Clock ${sfErrorP040} 字段无效。`, {p0: sfErrorP040}))(`${(index)}`);
    }
    return {
      clockKey,
      title,
      initialValue,
      maximum,
      visibility: visibility as "gm-only" | "party" | "public",
      onComplete,
    };
  });
  if (
    new Set(clockCatalog.map((item) => item.clockKey)).size !==
    clockCatalog.length
  ) {
    throw new SfProjectCopyError("/source_33190d4b5e14e2f7e774ced1", "正式 TTRPG Clock 索引重复。");
  }
  const discoveredClues = value.discoveredClues.map((raw, index) => {
    if (!isObject(raw)) throw ((sfErrorP039) => new SfProjectCopyError("/source_ab9169b7788668be05df2ace", `已发现线索 ${sfErrorP039} 无效。`, {p0: sfErrorP039}))(`${(index)}`);
    const clueKey = String(raw.clueKey ?? "").trim();
    const actorKey = String(raw.actorKey ?? "").trim();
    const visibility = String(raw.visibility ?? "");
    if (!clueKey || !actorKey || !["private", "party"].includes(visibility))
      throw ((sfErrorP038) => new SfProjectCopyError("/source_8f0fccb0284e35feb23528be", `已发现线索 ${sfErrorP038} 字段无效。`, {p0: sfErrorP038}))(`${(index)}`);
    return {
      clueKey,
      actorKey,
      visibility: visibility as "private" | "party",
      eventSequence: assertFiniteInteger(
        raw.eventSequence,
        new SfForwardedCopy("/source_d7f8ed532cc74a5fda109b15","线索发现序号"),
        1,
        Number.MAX_SAFE_INTEGER,
      ),
    };
  });
  if (
    new Set(discoveredClues.map((item) => item.clueKey)).size !==
    discoveredClues.length
  )
    throw new SfProjectCopyError("/source_819b0676ffba386df289f98f", "同一线索不能重复发现。");
  if (
    !isObject(value.conditions) ||
    !Array.isArray(value.actionHistory) ||
    !Array.isArray(value.gmNarrations) ||
    !Array.isArray(value.questProgress) ||
    !Array.isArray(value.endingCatalog) ||
    !isObject(value.advancement)
  ) {
    throw new SfProjectCopyError("/source_6d9f3b72f1fe54802848fd86", "正式 TTRPG 规则效果状态无效。");
  }
  const conditions: NonNullable<TtrpgRuntimeState["product"]>["conditions"] =
    {};
  for (const [entityKey, rawConditions] of Object.entries(value.conditions)) {
    if (!entityKey || !Array.isArray(rawConditions))
      throw new SfProjectCopyError("/source_6328a1da37d565677dfedc0f", "正式 TTRPG 状态效果索引无效。");
    const parsed = rawConditions.map((raw, index) => {
      if (!isObject(raw))
        throw ((sfErrorP037) => new SfProjectCopyError("/source_915236c8025e9b7ec4e0b735", `正式 TTRPG 状态效果 ${sfErrorP037} 无效。`, {p0: sfErrorP037}))(`${(index)}`);
      const conditionKey = String(raw.conditionKey ?? "").trim();
      if (!conditionKey)
        throw ((sfErrorP036) => new SfProjectCopyError("/source_39606c9b79a5670b3928f7f2", `正式 TTRPG 状态效果 ${sfErrorP036} key 无效。`, {p0: sfErrorP036}))(`${(index)}`);
      return {
        conditionKey,
        stacks: assertFiniteInteger(
          raw.stacks,
          new SfForwardedCopy("/source_ab15251fd75aa75a84ac8b4c","正式 TTRPG 状态层数"),
          1,
          1_000,
        ),
        duration:
          raw.duration == null
            ? null
            : assertFiniteInteger(
                raw.duration,
                new SfForwardedCopy("/source_ca1dd43d40549656a9084f6a","正式 TTRPG 状态时长"),
                1,
                1_000_000,
              ),
      };
    });
    if (new Set(parsed.map((item) => item.conditionKey)).size !== parsed.length)
      throw new SfProjectCopyError("/source_584e64fc73549d0c6fea1940", "正式 TTRPG 状态效果重复。");
    conditions[entityKey] = parsed;
  }
  if (
    !Array.isArray(value.characterCustomizations) ||
    !Array.isArray(value.intentReceipts) ||
    !Array.isArray(value.humanResponses) ||
    !Array.isArray(value.restHistory) ||
    !Array.isArray(value.itemHistory)
  ) {
    throw new SfProjectCopyError("/source_09ed3b4fb6037bf37730b0e6", "正式 TTRPG 当前账本不完整。");
  }
  const characterCustomizations = value.characterCustomizations.map((raw, index) => {
    if (
      !isObject(raw) ||
      !isObject(raw.attributes) ||
      !isObject(raw.characterSheet)
    )
      throw ((sfErrorP035) => new SfProjectCopyError("/source_1a327303b51d33d4d807ae95", `正式 TTRPG 自定义角色 ${sfErrorP035} 无效。`, {p0: sfErrorP035}))(`${(index)}`);
    const characterKey = String(raw.characterKey ?? "").trim();
    const name = String(raw.name ?? "").trim();
    const description = String(raw.description ?? "").trim();
    const attributes = Object.fromEntries(
      Object.entries(raw.attributes).map(([key, rawValue]) => {
        const parsed = Number(rawValue);
        if (
          !key.trim() ||
          !Number.isFinite(parsed) ||
          parsed < -1_000_000 ||
          parsed > 1_000_000
        ) {
          throw ((sfErrorP034) => new SfProjectCopyError("/source_85af356c571800ca8471ceef", `正式 TTRPG 自定义角色 ${sfErrorP034} 属性无效。`, {p0: sfErrorP034}))(`${(index)}`);
        }
        return [key.trim(), parsed];
      }),
    );
    if (
      !characterKey ||
      !name ||
      name.length > 300 ||
      !description ||
      description.length > 20_000 ||
      !Object.keys(attributes).length
    )
      throw ((sfErrorP033) => new SfProjectCopyError("/source_489c26866a9a9d046b724641", `正式 TTRPG 自定义角色 ${sfErrorP033} 字段无效。`, {p0: sfErrorP033}))(`${(index)}`);
    return {
      characterKey,
      name,
      description,
      attributes,
      characterSheet: structuredClone(
        raw.characterSheet,
      ) as unknown as TtrpgCharacterSheetV2,
      customizedAtSequence: assertFiniteInteger(
        raw.customizedAtSequence,
        new SfForwardedCopy("/source_8d43411a1520e418649d1d2c","角色定制事件序号"),
        1,
        Number.MAX_SAFE_INTEGER,
      ),
    };
  });
  if (
    new Set(characterCustomizations.map((item) => item.characterKey)).size !==
    characterCustomizations.length
  ) {
    throw new SfProjectCopyError("/source_e2eea2c1a95c6d229a05bf80", "同一正式角色不能存在多份当前定制。");
  }
  const actionHistory = value.actionHistory.map(assertTtrpgRuleActionResult);
  const intentReceipts = value.intentReceipts.map(parseTtrpgIntentReceiptV2);
  if (
    new Set(intentReceipts.map((item) => item.intentKey)).size !==
      intentReceipts.length ||
    intentReceipts.some(
      (item, index) =>
        index > 0 &&
        item.eventSequence <= intentReceipts[index - 1].eventSequence,
    )
  ) {
    throw new SfProjectCopyError("/source_052099fac45f45ed5905a969", "正式 TTRPG 行动意图收据重复或乱序。");
  }
  const humanResponses = value.humanResponses.map(parseTtrpgHumanResponseV2);
  if (
    new Set(humanResponses.map((item) => item.responseKey)).size !==
      humanResponses.length ||
    humanResponses.some(
      (item, index) =>
        index > 0 &&
        item.eventSequence <= humanResponses[index - 1].eventSequence,
    )
  ) {
    throw new SfProjectCopyError("/source_f6860e34a1c796623075f5a7", "真人角色回应重复或乱序。");
  }
  const restHistory = value.restHistory.map(parseTtrpgRestReceiptV2);
  if (
    new Set(restHistory.map((item) => item.restKey)).size !==
      restHistory.length ||
    restHistory.some(
      (item, index) =>
        index > 0 && item.eventSequence <= restHistory[index - 1].eventSequence,
    )
  ) {
    throw new SfProjectCopyError("/source_a818350a105daa0db5a2c838", "正式 TTRPG 休息账本重复或乱序。");
  }
  const gmNarrations = value.gmNarrations.map((raw, index) => {
    if (!isObject(raw)) throw ((sfErrorP032) => new SfProjectCopyError("/source_d3f1385a6a8f5836b318b526", `正式 TTRPG GM 叙事 ${sfErrorP032} 无效。`, {p0: sfErrorP032}))(`${(index)}`);
    const text = String(raw.text ?? "").trim();
    const source = String(raw.source ?? "");
    const candidateHash =
      raw.candidateHash == null ? null : String(raw.candidateHash);
    const runId =
      raw.runId == null
        ? null
        : assertFiniteInteger(
            raw.runId,
            new SfForwardedCopy("/source_01ef31bd7e43cda1831c1676","GM 叙事 Run ID"),
            1,
            Number.MAX_SAFE_INTEGER,
          );
    const modelEvidence = parseTtrpgModelEvidenceV1(raw.modelEvidence);
    if (!Array.isArray(raw.modelCalls)) {
      throw ((sfErrorP031) => new SfProjectCopyError("/source_aaaa04d790f9e3167c3b9de3", `正式 TTRPG GM 叙事 ${sfErrorP031} 缺少模型调用账本。`, {p0: sfErrorP031}))(`${(index)}`);
    }
    const modelCalls = raw.modelCalls
      .map(parseTtrpgModelEvidenceV1)
      .filter((item): item is TtrpgRuntimeModelEvidenceV1 => item != null);
    const repairApplied = raw.repairApplied === true;
    const actionSequence = assertFiniteInteger(
      raw.actionSequence,
      new SfForwardedCopy("/source_abe190e139a0853ae78cbaf3","GM 叙事动作序号"),
      1,
      Number.MAX_SAFE_INTEGER,
    );
    const actionReceipt =
      actionHistory.find((action) => action.eventSequence === actionSequence)
        ?.receipt ?? null;
    if (!actionReceipt) {
      throw ((sfErrorP030) => new SfProjectCopyError("/source_2cf45840ff8f54f55aae627d", `正式 TTRPG GM 叙事 ${sfErrorP030} 的综合帧缺少 ActionReceipt。`, {p0: sfErrorP030}))(`${(index)}`);
    }
    const synthesisFrame = parseTtrpgGmSynthesisFrameV2(
      raw.synthesisFrame,
      actionReceipt,
    );
    if (
      !text ||
      text.length > 20_000 ||
      !["human-gm", "ai-confirmed", "deterministic-fallback"].includes(
        source,
      ) ||
      (source === "ai-confirmed" &&
        (!candidateHash ||
          !/^[0-9a-f]{64}$/.test(candidateHash) ||
          runId == null)) ||
      modelCalls.length > 2 ||
      ((source === "human-gm" || source === "deterministic-fallback") &&
        (candidateHash != null ||
          runId != null ||
          modelEvidence != null ||
          modelCalls.length ||
          repairApplied))
    ) {
      throw ((sfErrorP029) => new SfProjectCopyError("/source_364404f86b62a7f7e0482c21", `正式 TTRPG GM 叙事 ${sfErrorP029} 字段无效。`, {p0: sfErrorP029}))(`${(index)}`);
    }
    return {
      eventSequence: assertFiniteInteger(
        raw.eventSequence,
        new SfForwardedCopy("/source_60154c521f706bbe5c1e5f01","GM 叙事事件序号"),
        1,
        Number.MAX_SAFE_INTEGER,
      ),
      actionSequence,
      checkSequence:
        raw.checkSequence == null
          ? null
          : assertFiniteInteger(
              raw.checkSequence,
              new SfForwardedCopy("/source_e475493501f7191e2580c75a","GM 叙事检定序号"),
              1,
              Number.MAX_SAFE_INTEGER,
            ),
      text,
      candidateHash,
      runId,
      modelEvidence,
      modelCalls,
      repairApplied,
      synthesisFrame,
      source: source as "human-gm" | "ai-confirmed" | "deterministic-fallback",
    };
  });
  if (
    new Set(gmNarrations.map((item) => item.actionSequence)).size !==
    gmNarrations.length
  ) {
    throw new SfProjectCopyError("/source_627f94200d480cc5e5621e8f", "同一正式规则行动不能记录多份 GM 叙事。");
  }
  const questProgress = value.questProgress.map((raw, index) => {
    if (!isObject(raw) || !Array.isArray(raw.requiredConclusionKeys)) {
      throw ((sfErrorP028) => new SfProjectCopyError("/source_bb92522805ed49fad3c99756", `正式 TTRPG 任务进度 ${sfErrorP028} 无效。`, {p0: sfErrorP028}))(`${(index)}`);
    }
    const questKey = String(raw.questKey ?? "").trim();
    const requiredConclusionKeys = raw.requiredConclusionKeys.map((item) =>
      String(item).trim(),
    );
    const status = String(raw.status ?? "");
    const completedAtSequence =
      raw.completedAtSequence == null
        ? null
        : assertFiniteInteger(
            raw.completedAtSequence,
            new SfForwardedCopy("/source_a2966baf130fbcd24efe8356","任务完成序号"),
            1,
            Number.MAX_SAFE_INTEGER,
          );
    if (
      !questKey ||
      !requiredConclusionKeys.length ||
      requiredConclusionKeys.some((item) => !item) ||
      new Set(requiredConclusionKeys).size !== requiredConclusionKeys.length ||
      !["active", "completed"].includes(status) ||
      (status === "completed") !== (completedAtSequence != null)
    ) {
      throw ((sfErrorP027) => new SfProjectCopyError("/source_836a93aed057723fe1be356e", `正式 TTRPG 任务进度 ${sfErrorP027} 字段无效。`, {p0: sfErrorP027}))(`${(index)}`);
    }
    return {
      questKey,
      requiredConclusionKeys,
      status: status as "active" | "completed",
      completedAtSequence,
    };
  });
  if (
    (format === "scripted" && !questProgress.length) ||
    new Set(questProgress.map((item) => item.questKey)).size !==
      questProgress.length
  ) {
    throw new SfProjectCopyError("/source_e0035e194cacbd15ce18bfd1", "正式 TTRPG 任务索引无效或重复。");
  }
  const endingCatalog = value.endingCatalog.map((raw, index) => {
    if (!isObject(raw)) throw ((sfErrorP026) => new SfProjectCopyError("/source_497cd5fa8f3e78060757a1ae", `正式 TTRPG 结局 ${sfErrorP026} 无效。`, {p0: sfErrorP026}))(`${(index)}`);
    const endingKey = String(raw.endingKey ?? "").trim();
    const title = String(raw.title ?? "").trim();
    const epilogue = String(raw.epilogue ?? "").trim();
    if (
      !endingKey ||
      !title ||
      !epilogue ||
      title.length > 300 ||
      epilogue.length > 20_000
    ) {
      throw ((sfErrorP025) => new SfProjectCopyError("/source_21aa6a138c6d9d1bd9d33f8a", `正式 TTRPG 结局 ${sfErrorP025} 字段无效。`, {p0: sfErrorP025}))(`${(index)}`);
    }
    if (
      !isObject(raw.trigger) ||
      !Array.isArray(raw.trigger.requiredConclusionKeys) ||
      !Array.isArray(raw.trigger.forbiddenConclusionKeys)
    ) {
      throw ((sfErrorP024) => new SfProjectCopyError("/source_be82c36436228020f917c054", `正式 TTRPG 结局 ${sfErrorP024} trigger 无效。`, {p0: sfErrorP024}))(`${(index)}`);
    }
    const sceneKey = String(raw.trigger.sceneKey ?? "").trim();
    const requiredConclusionKeys = raw.trigger.requiredConclusionKeys.map(
      (item) => String(item).trim(),
    );
    const forbiddenConclusionKeys = raw.trigger.forbiddenConclusionKeys.map(
      (item) => String(item).trim(),
    );
      const knownConclusions = new Set(
        clueCatalog.map((item) => item.conclusionKey),
      );
      if (
        !sceneKeys.includes(sceneKey) ||
        requiredConclusionKeys.some((key) => !knownConclusions.has(key)) ||
        forbiddenConclusionKeys.some((key) => !knownConclusions.has(key)) ||
        requiredConclusionKeys.some((key) =>
          forbiddenConclusionKeys.includes(key),
        ) ||
        new Set(requiredConclusionKeys).size !==
          requiredConclusionKeys.length ||
        new Set(forbiddenConclusionKeys).size !== forbiddenConclusionKeys.length
      ) {
        throw ((sfErrorP023) => new SfProjectCopyError("/source_1ed30d7e4a2ca2c87e302d8a", `正式 TTRPG 结局 ${sfErrorP023} trigger 字段无效。`, {p0: sfErrorP023}))(`${(index)}`);
      }
    const trigger = { sceneKey, requiredConclusionKeys, forbiddenConclusionKeys };
    return { endingKey, title, epilogue, trigger };
  });
  if (
    (format === "scripted" && endingCatalog.length < 2) ||
    new Set(endingCatalog.map((item) => item.endingKey)).size !==
      endingCatalog.length
  ) {
    throw new SfProjectCopyError("/source_197786a26633b5a91329177d", "正式 TTRPG 结局索引无效或重复。");
  }
  let ending: NonNullable<TtrpgRuntimeState["product"]>["ending"] = null;
  if (value.ending != null) {
    if (!isObject(value.ending)) throw new SfProjectCopyError("/source_48f2ba8d78dfa732115920ee", "正式 TTRPG 已选结局无效。");
    const endingKey = String(value.ending.endingKey ?? "").trim();
    if (!endingCatalog.some((item) => item.endingKey === endingKey))
      throw new SfProjectCopyError("/source_122045b219efde309605e94e", "正式 TTRPG 已选结局不在目录中。");
    ending = {
      endingKey,
      eventSequence: assertFiniteInteger(
        value.ending.eventSequence,
        new SfForwardedCopy("/source_5d4360e26c80dc7b759e8b29","战役结局序号"),
        1,
        Number.MAX_SAFE_INTEGER,
      ),
    };
  }
  const currencyKey = String(value.advancement.currencyKey ?? "").trim();
  const currencyName = String(value.advancement.currencyName ?? "").trim();
  const totalAwarded = assertFiniteInteger(
    value.advancement.totalAwarded,
    new SfForwardedCopy("/source_1ffd2cd85923b79ac6504520","成长奖励总额"),
    0,
    1_000_000_000,
  );
  if (
    !Array.isArray(value.advancement.milestones) ||
    !Array.isArray(value.advancement.awardedMilestoneKeys)
  ) {
    throw new SfProjectCopyError("/source_d0256dd2db2cba0ec852ed82", "正式 TTRPG 成长里程碑无效。");
  }
  const milestones = value.advancement.milestones.map((raw, index) => {
    if (!isObject(raw)) throw ((sfErrorP022) => new SfProjectCopyError("/source_f05108130f9685076e084a88", `成长里程碑 ${sfErrorP022} 无效。`, {p0: sfErrorP022}))(`${(index)}`);
    const milestoneKey = String(raw.milestoneKey ?? "").trim();
    const title = String(raw.title ?? "").trim();
    const award = assertFiniteInteger(
      raw.award,
      new SfForwardedCopy("/source_3c5db4bc2a7f6750e306c912","成长里程碑奖励"),
      0,
      1_000_000,
    );
    if (!milestoneKey || !title || title.length > 300)
      throw ((sfErrorP021) => new SfProjectCopyError("/source_8cfb51d45d71854bfe307286", `成长里程碑 ${sfErrorP021} 字段无效。`, {p0: sfErrorP021}))(`${(index)}`);
    return { milestoneKey, title, award };
  });
  const awardedMilestoneKeys = value.advancement.awardedMilestoneKeys.map(
    (item) => String(item).trim(),
  );
  if (
    !currencyKey ||
    !currencyName ||
    (format === "scripted" && !milestones.length) ||
    new Set(milestones.map((item) => item.milestoneKey)).size !==
      milestones.length ||
    awardedMilestoneKeys.some(
      (key) => !milestones.some((item) => item.milestoneKey === key),
    ) ||
    new Set(awardedMilestoneKeys).size !== awardedMilestoneKeys.length ||
    totalAwarded !==
      milestones
        .filter((item) => awardedMilestoneKeys.includes(item.milestoneKey))
        .reduce((sum, item) => sum + item.award, 0)
  ) {
    throw new SfProjectCopyError("/source_0570260c6baafc530841cc41", "正式 TTRPG 成长投影不一致。");
  }
  const tabletop = parseTtrpgTabletopStateV1(value.tabletop);
  const media = parseTtrpgMediaStateV1(value.media);
  const actionEconomy = parseTtrpgActionEconomyV2(value.actionEconomy);
  const inventory = parseTtrpgInventoryStateV2(value.inventory);
  const itemSnapshot = (
    raw: unknown,
    itemInstanceId: string,
    label: string | SfProjectCopyFragment,
  ): TtrpgRuntimeItemReceiptV2["before"] => {
    if (raw == null) return null;
    try {
      return parseTtrpgInventoryStateV2({
        schema: "storyforge.ttrpg-inventory",
        version: 2,
        items: { [itemInstanceId]: raw },
        appliedCommandIds: [],
      }).items[itemInstanceId];
    } catch (error) {
      throw ((sfErrorP020, sfErrorP1) => new SfProjectCopyError("/source_f4381f65ae3e090d8709e32c", `${sfErrorP020} 无效：${sfErrorP1}`, {p0: sfErrorP020, p1: sfErrorP1}))(sfCopyParameter(label), `${(error instanceof Error ? error.message : String(error))}`);
    }
  };
  const itemHistory: TtrpgRuntimeItemReceiptV2[] = value.itemHistory.map((raw, index) => {
        if (!isObject(raw) || !isObject(raw.requestedBy)) {
          throw ((sfErrorP019) => new SfProjectCopyError("/source_b4c3689acde34e8c110c40aa", `正式 TTRPG 物品收据 ${sfErrorP019} 无效。`, {p0: sfErrorP019}))(`${(index)}`);
        }
        const itemInstanceId = String(raw.itemInstanceId ?? "").trim();
        const definitionRef = String(raw.definitionRef ?? "").trim();
        const commandId = String(raw.commandId ?? "").trim();
        const operation = String(
          raw.operation ?? "",
        ) as TtrpgRuntimeItemReceiptV2["operation"];
        const role = String(raw.requestedBy.role ?? "");
        const actorKey = String(raw.requestedBy.actorKey ?? "").trim();
        const eventSequence = assertFiniteInteger(
          raw.eventSequence,
          new SfForwardedCopy("/source_0a6f1c0b65b5ffd73e794eff","物品收据事件序号"),
          1,
          Number.MAX_SAFE_INTEGER,
        );
        if (
          raw.schema !== "storyforge.ttrpg-item-receipt" ||
          raw.version !== 2 ||
          !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(itemInstanceId) ||
          !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(definitionRef) ||
          !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(commandId) ||
          ![
            "grant",
            "remove",
            "transfer",
            "use",
            "equip",
            "unequip",
            "attune",
            "damage",
            "repair",
          ].includes(operation) ||
          !["gm", "player"].includes(role) ||
          !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(actorKey)
        ) {
          throw ((sfErrorP018) => new SfProjectCopyError("/source_eeccf4457aaa9bf687a65ea1", `正式 TTRPG 物品收据 ${sfErrorP018} 字段无效。`, {p0: sfErrorP018}))(`${(index)}`);
        }
        const before = itemSnapshot(
          raw.before,
          itemInstanceId,
          ((sfDetailP0)=>new SfProjectCopyText("/source_78a05a9116438490cff9d7f8",`物品收据 ${sfDetailP0}.before`,{p0:sfDetailP0}))(sfCopyParameter(index)),
        );
        const after = itemSnapshot(
          raw.after,
          itemInstanceId,
          ((sfDetailP02)=>new SfProjectCopyText("/source_a34491445cb3be8cdf3c4616",`物品收据 ${sfDetailP02}.after`,{p0:sfDetailP02}))(sfCopyParameter(index)),
        );
        if (
          (!before && !after) ||
          (before?.definitionRef ?? after?.definitionRef) !== definitionRef
        ) {
          throw ((sfErrorP017) => new SfProjectCopyError("/source_713cc3a91087167f79711d4d", `正式 TTRPG 物品收据 ${sfErrorP017} 前后状态不一致。`, {p0: sfErrorP017}))(`${(index)}`);
        }
        return {
          schema: "storyforge.ttrpg-item-receipt",
          version: 2,
          eventSequence,
          commandId,
          operation,
          itemInstanceId,
          definitionRef,
          requestedBy: { role: role as "gm" | "player", actorKey },
          before,
          after,
        };
      });
  if (
    itemHistory.length > 100_000 ||
    new Set(itemHistory.map((item) => item.eventSequence)).size !==
      itemHistory.length ||
    new Set(itemHistory.map((item) => item.commandId)).size !==
      itemHistory.length
  ) {
    throw new SfProjectCopyError("/source_3681018c112d112b5b5f56f8", "正式 TTRPG 物品收据过多或重复。");
  }
  const abilityStates = (() => {
          if (
            !isObject(value.abilityStates) ||
            Object.keys(value.abilityStates).length > 10_000
          ) {
            throw new SfProjectCopyError("/source_ad444f32dd6df35a32203f27", "正式 TTRPG 能力状态无效。");
          }
          return Object.fromEntries(
            Object.entries(value.abilityStates).map(([stateKey, raw]) => {
              const parsed = parseTtrpgAbilityRuntimeStateV2(raw);
              if (
                stateKey !==
                ttrpgAbilityStateKeyV2(
                  parsed.actorInstanceId,
                  parsed.abilityKey,
                )
              ) {
                throw ((sfErrorP016) => new SfProjectCopyError("/source_0a6a0e3b9a8cb39ecc154611", `正式 TTRPG 能力状态索引不一致:${sfErrorP016}`, {p0: sfErrorP016}))(`${(stateKey)}`);
              }
              return [stateKey, parsed];
            }),
          );
        })();
  const usagePools = (() => {
          if (
            !isObject(value.usagePools) ||
            Object.keys(value.usagePools).length > 1_000
          ) {
            throw new SfProjectCopyError("/source_95f4047b0beb054037d0904a", "正式 TTRPG 共享次数池无效。");
          }
          return Object.fromEntries(
            Object.entries(value.usagePools).map(([poolKey, raw]) => {
              const parsed = parseTtrpgUsagePoolStateV2(raw);
              if (parsed.poolKey !== poolKey)
                throw ((sfErrorP015) => new SfProjectCopyError("/source_dad76cbc36890347d3b59755", `正式 TTRPG 共享次数池索引不一致:${sfErrorP015}`, {p0: sfErrorP015}))(`${(poolKey)}`);
              return [poolKey, parsed];
            }),
          );
        })();
  const effectLedger = parseTtrpgEffectLedgerStateV2(value.effectLedger);
  const characterProgression: NonNullable<
    TtrpgRuntimeState["product"]
  >["characterProgression"] = (() => {
          if (
            !isObject(value.characterProgression) ||
            Object.keys(value.characterProgression).length > 256
          ) {
            throw new SfProjectCopyError("/source_f44216bb996e40a20dcaf934", "正式 TTRPG 角色成长索引无效。");
          }
          return Object.fromEntries(
            Object.entries(value.characterProgression).map(
              ([characterKey, raw]) => {
                if (
                  !characterKey.trim() ||
                  !isObject(raw) ||
                  !isObject(raw.attributeIncreases) ||
                  !isObject(raw.skillIncreases) ||
                  !Array.isArray(raw.history) ||
                  raw.history.length > 10_000
                ) {
                  throw ((sfErrorP014) => new SfProjectCopyError("/source_01ae72a171a34ee3acbda25b", `正式 TTRPG 角色成长无效:${sfErrorP014}`, {p0: sfErrorP014}))(`${(characterKey)}`);
                }
                const model = String(raw.model);
                if (
                  !["numeric-level", "rank", "point-buy", "classless"].includes(
                    model,
                  )
                )
                  throw new SfProjectCopyError("/source_88334d50dfcb227405a0d174", "角色成长模式无效。");
                const level =
                  raw.level == null
                    ? null
                    : assertFiniteInteger(raw.level, new SfForwardedCopy("/source_6e5025fd18b2ecca5440c6bc","角色等级"), 1, 1_000);
                const rankKey =
                  raw.rankKey == null
                    ? null
                    : String(raw.rankKey).trim() || null;
                if (
                  (model === "numeric-level") !== (level != null) ||
                  (model === "rank") !== (rankKey != null)
                ) {
                  throw ((sfErrorP013) => new SfProjectCopyError("/source_58fdc15630516f43407d52a7", `角色成长等级/阶位与模式不一致:${sfErrorP013}`, {p0: sfErrorP013}))(`${(characterKey)}`);
                }
                const parseIncreases = (
                  source: Record<string, unknown>,
                  label: string | SfProjectCopyFragment2,
                ) =>
                  Object.fromEntries(
                    Object.entries(source).map(([entryKey, amount]) => {
                      if (!entryKey.trim())
                        throw ((sfErrorP012) => new SfProjectCopyError("/source_94b035ecfee9f631d1ea0328", `${sfErrorP012} key 无效。`, {p0: sfErrorP012}))(sfCopyParameter2(label));
                      return [
                        entryKey,
                        assertFiniteInteger(amount, label, 0, 1_000_000),
                      ];
                    }),
                  );
                const history = raw.history.map((entry, index) => {
                  if (
                    !isObject(entry) ||
                    !["attribute", "skill", "level", "rank"].includes(
                      String(entry.kind),
                    )
                  ) {
                    throw ((sfErrorP011) => new SfProjectCopyError("/source_6d3c179bbd7b5eb06f278134", `角色成长历史 ${sfErrorP011} 无效。`, {p0: sfErrorP011}))(`${(index)}`);
                  }
                  const targetKey = String(entry.targetKey ?? "").trim();
                  const before = entry.before;
                  const after = entry.after;
                  if (
                    !targetKey ||
                    !["string", "number"].includes(typeof before) ||
                    !["string", "number"].includes(typeof after) ||
                    typeof before !== typeof after
                  )
                    throw ((sfErrorP010) => new SfProjectCopyError("/source_3b0388aad2faa6eef9407953", `角色成长历史 ${sfErrorP010} 前后值无效。`, {p0: sfErrorP010}))(`${(index)}`);
                  return {
                    eventSequence: assertFiniteInteger(
                      entry.eventSequence,
                      new SfForwardedCopy("/source_ab77561371035497a5fc2189","成长事件序号"),
                      1,
                      Number.MAX_SAFE_INTEGER,
                    ),
                    kind: String(entry.kind) as
                      "attribute" | "skill" | "level" | "rank",
                    targetKey,
                    before: before as number | string,
                    after: after as number | string,
                    cost: assertFiniteInteger(
                      entry.cost,
                      new SfForwardedCopy("/source_b0b68a592cc95586d2d2868c","成长消耗"),
                      1,
                      1_000_000,
                    ),
                  };
                });
                const spentCurrency = assertFiniteInteger(
                  raw.spentCurrency,
                  new SfForwardedCopy("/source_8287073b03e9dc1b2ee65c0e","成长已消费货币"),
                  0,
                  1_000_000_000,
                );
                if (
                  history.reduce((sum, entry) => sum + entry.cost, 0) !==
                  spentCurrency
                )
                  throw new SfProjectCopyError("/source_0c1b7449199611536e3ee585", "成长历史消费与余额不一致。");
                return [
                  characterKey,
                  {
                    model: model as
                      "numeric-level" | "rank" | "point-buy" | "classless",
                    level,
                    rankKey,
                    spentCurrency,
                    attributeIncreases: parseIncreases(
                      raw.attributeIncreases,
                      new SfProjectCopyText2("/source_6a9438d570485ef04949ff9c","属性成长次数"),
                    ),
                    skillIncreases: parseIncreases(
                      raw.skillIncreases,
                      new SfProjectCopyText2("/source_b49f9cc83e9f6659b1a7232c","技能成长次数"),
                    ),
                    history,
                  },
                ];
              },
            ),
          );
        })();
  return {
    rulePackContentHash: String(value.rulePackContentHash),
    campaignKey,
    campaignTitle,
    openingSceneKey,
    sessionZero: {
      completed,
      requiredItemKeys,
      acceptedItemKeys,
      selectedCharacterKeys,
      completedBy,
      completedAtSequence,
    },
    safety: {
      status: safetyStatus as "active" | "paused",
      reason: safetyReason,
      changedBy: safetyChangedBy,
      changedAtSequence: safetyChangedAtSequence,
    },
    hiddenDicePolicy: hiddenDicePolicy as "never" | "gm-only" | "allowed",
    sceneKeys,
    openedSceneKeys,
    clueCatalog,
    clockCatalog,
    discoveredClues,
    conditions,
    actionEconomy,
    inventory,
    itemHistory,
    abilityStates,
    usagePools,
    effectLedger,
    characterProgression,
    characterCustomizations,
    actionHistory,
    intentReceipts,
    humanResponses,
    restHistory,
    gmNarrations,
    ...(Object.prototype.hasOwnProperty.call(value, 'privateGuidance') ? {
      privateGuidance: (() => {
        if (!Array.isArray(value.privateGuidance)) throw new SfProjectCopyError("/source_f42faa71c5595ea3f2525f90", '私密指引账本无效');
        return value.privateGuidance.map(parseTtrpgPrivateGuidanceReceiptV1);
      })(),
    } : {}),
    ...(Object.prototype.hasOwnProperty.call(value, 'directorDecisions') ? {
      directorDecisions: (() => {
        if (!Array.isArray(value.directorDecisions)) throw new SfProjectCopyError("/source_17dcacacc7e354bb4aecca55", '主持决策账本无效');
        const receipts = value.directorDecisions.map(parseTtrpgDirectorReceiptV1);
        if (new Set(receipts.map(item => item.basisActionSequence)).size !== receipts.length) throw new SfProjectCopyError("/source_4466f85d97837bf1c9fad83f", '主持决策重复');
        return receipts;
      })(),
    } : {}),
    questProgress,
    endingCatalog,
    ending,
    advancement: {
      currencyKey,
      currencyName,
      totalAwarded,
      milestones,
      awardedMilestoneKeys,
    },
    tabletop,
    media,
  };
}

function parseTtrpgMechanicalState(
  value: unknown,
  format: "scripted" | "open",
): TtrpgRuntimeState | null {
  if (value == null) return null;
  if (!isObject(value)) throw new SfProjectCopyError("/source_77ebf293b490cb67e39729bd", "跑团状态必须是对象或 null。");
  assertExactKeys(
    value,
    [
      "scene", "round", "activeActorKey", "turnOrder", "initiative", "actions",
      "checks", "attacks", "encounter", "campaign", "product",
    ],
    new SfProjectCopyText("/source_906aa0f6884dc700e7736eae","正式 TTRPG 运行态"),
  );
  const scene = value.scene == null ? null : assertTtrpgScene(value.scene);
  const round = assertFiniteInteger(
    value.round,
    new SfForwardedCopy("/source_ee484c8ff027e3b68230271f","跑团回合"),
    0,
    Number.MAX_SAFE_INTEGER,
  );
  const activeActorKey =
    value.activeActorKey == null
      ? null
      : String(value.activeActorKey).trim() || null;
  if (!Array.isArray(value.turnOrder))
    throw new SfProjectCopyError("/source_483ce909543e8ea5dcd8839d", "跑团回合顺序必须是数组。");
  const turnOrder = value.turnOrder.map((raw) => String(raw).trim());
  if (
    turnOrder.some((key) => !key || key.length > 160) ||
    new Set(turnOrder).size !== turnOrder.length
  ) {
    throw new SfProjectCopyError("/source_cdd007dba75662901b76bfbf", "跑团回合顺序包含无效或重复行动者。");
  }
  if (activeActorKey != null && !turnOrder.includes(activeActorKey))
    throw new SfProjectCopyError("/source_387e9f5da798335792071b3f", "跑团当前行动者不在回合顺序中。");
  const initiative: TtrpgRuntimeState["initiative"] =
    value.initiative == null
      ? null
      : (() => {
          if (
            !isObject(value.initiative) ||
            !Array.isArray(value.initiative.entries)
          )
            throw new SfProjectCopyError("/source_f19530c30c837f7d8a1bbd27", "跑团先攻收据无效。");
          const sceneKey = String(value.initiative.sceneKey ?? "").trim();
          const diceModelKey = String(
            value.initiative.diceModelKey ?? "",
          ).trim();
          const attributeKey = String(
            value.initiative.attributeKey ?? "",
          ).trim();
          const entries = value.initiative.entries.map((raw, index) => {
            if (
              !isObject(raw) ||
              !Array.isArray(raw.rolledDice) ||
              !Array.isArray(raw.keptDice)
            )
              throw ((sfErrorP09) => new SfProjectCopyError("/source_9a83c950b996e3b45c355e16", `跑团先攻项 ${sfErrorP09} 无效。`, {p0: sfErrorP09}))(`${(index)}`);
            const actorKey = String(raw.actorKey ?? "").trim();
            const rolledDice = raw.rolledDice.map((die) =>
              assertFiniteInteger(die, new SfForwardedCopy("/source_f9767c7df24596d4927b55cc","先攻原始骰点"), 1, 100),
            );
            const keptDice = raw.keptDice.map((die) =>
              assertFiniteInteger(die, new SfForwardedCopy("/source_aebd4e9845391196829eb6aa","先攻保留骰点"), 1, 100),
            );
            const modifier = assertFiniteInteger(
              raw.modifier,
              new SfForwardedCopy("/source_fd22d8dd678811de5a9b55f4","先攻修正"),
              -1_000,
              1_000,
            );
            const total = assertFiniteInteger(
              raw.total,
              new SfForwardedCopy("/source_7dad7ce3af7aa32459a11ee1","先攻总值"),
              -100_000,
              100_000,
            );
            const seedCommitment = String(raw.seedCommitment ?? "");
            const nonce = String(raw.nonce ?? "");
            const proofHash = String(raw.proofHash ?? "");
            if (
              !actorKey ||
              !keptDice.length ||
              total !== keptDice.reduce((sum, die) => sum + die, modifier) ||
              !/^[a-f0-9]{64}$/.test(seedCommitment) ||
              !nonce ||
              nonce.length > 10_000 ||
              !/^[a-f0-9]{64}$/.test(proofHash)
            ) {
              throw ((sfErrorP08) => new SfProjectCopyError("/source_4325d5122cdddbfff567b51c", `跑团先攻项 ${sfErrorP08} 证据不一致。`, {p0: sfErrorP08}))(`${(index)}`);
            }
            return {
              actorKey,
              rolledDice,
              keptDice,
              modifier,
              total,
              rollTrace: assertTtrpgDiceRollTraceV2(raw.rollTrace),
              seedCommitment,
              nonce,
              proofHash,
            };
          });
          if (
            !sceneKey ||
            !diceModelKey ||
            !attributeKey ||
            entries.length !== turnOrder.length ||
            entries.some((entry, index) => entry.actorKey !== turnOrder[index])
          )
            throw new SfProjectCopyError("/source_223a38103339ae5883d2eb01", "跑团先攻顺序与回合顺序不一致。");
          return { sceneKey, diceModelKey, attributeKey, entries };
        })();
  if (
    !Array.isArray(value.actions) ||
    !Array.isArray(value.checks) ||
    !Array.isArray(value.attacks) ||
    !isObject(value.campaign) ||
    !isObject(value.product)
  ) {
    throw new SfProjectCopyError("/source_a26a7f8c84a2ce88256408a1", "跑团当前运行态结构不完整。");
  }
  return {
    scene,
    round,
    activeActorKey,
    turnOrder,
    initiative,
    actions: value.actions.map(assertTtrpgAction),
    checks: value.checks.map(assertTtrpgCheck),
    attacks: value.attacks.map(assertTtrpgAttackResult),
    encounter:
      value.encounter == null ? null : assertTtrpgEncounter(value.encounter),
    campaign: parseTtrpgCampaignState(value.campaign),
    product: parseTtrpgProductState(value.product, format),
  };
}

/** Legacy exact parser and scene requirements stay unchanged. */
export function parseTtrpgState(value: unknown): TtrpgRuntimeState | null {
  return parseTtrpgMechanicalState(value, "scripted");
}

/** Only the versioned open-state owner may validate a scene-free mechanical view. */
export function parseTtrpgOpenMechanicalStateV1(value: unknown): TtrpgRuntimeState | null {
  return parseTtrpgMechanicalState(value, "open");
}

export function emptyTtrpgCampaignState(): TtrpgRuntimeCampaignState {
  return {
    summary: "",
    quests: [],
    npcSchedules: [],
    activeSessionKey: null,
    playSessions: [],
    roster: [],
    memories: [],
    supplements: [],
    worldEvolution: [],
    versionTransitions: [],
  };
}

export function assertTtrpgQuest(value: unknown): TtrpgRuntimeQuest {
  if (!isObject(value)) throw new SfProjectCopyError("/source_1181f713b8b2c6f11b67f946", "战役任务必须是对象。");
  const questId = String(value.questId ?? "").trim();
  const title = String(value.title ?? "").trim();
  const description = String(value.description ?? "").trim();
  const status = String(value.status ?? "") as TtrpgRuntimeQuestStatus;
  if (!questId || questId.length > 160) throw new SfProjectCopyError("/source_6643314c4c63e364df2154e9", "战役任务 ID 无效。");
  if (!title || title.length > 240) throw new SfProjectCopyError("/source_fe63f9682384bfcf184d56a9", "战役任务标题无效。");
  if (description.length > 8_000) throw new SfProjectCopyError("/source_113f46b07387e18e2e325b74", "战役任务描述过长。");
  if (!SIMULATION_TTRPG_QUEST_STATUSES.includes(status))
    throw ((sfErrorP07) => new SfProjectCopyError("/source_64e67d2c6e0f53d41c433bff", `未知战役任务状态: ${sfErrorP07}`, {p0: sfErrorP07}))(`${(status)}`);
  const dueClock =
    value.dueClock == null
      ? null
      : assertFiniteInteger(
          value.dueClock,
          new SfForwardedCopy("/source_10bdc3554dafb9384b7cb47b","任务期限"),
          0,
          Number.MAX_SAFE_INTEGER,
        );
  return {
    questId,
    title,
    description,
    status,
    priority: assertFiniteInteger(value.priority ?? 0, new SfForwardedCopy("/source_a10abc806ce480927f3f6a05","任务优先级"), 0, 5),
    dueClock,
    updatedSequence: assertFiniteInteger(
      value.updatedSequence,
      new SfForwardedCopy("/source_97b60d6e751f906f7be41a08","任务更新时间序号"),
      1,
      Number.MAX_SAFE_INTEGER,
    ),
  };
}

export function assertTtrpgNpcSchedule(value: unknown): TtrpgRuntimeNpcSchedule {
  if (!isObject(value)) throw new SfProjectCopyError("/source_1af515d0c950b67fd87c22a6", "NPC 日程必须是对象。");
  const scheduleId = String(value.scheduleId ?? "").trim();
  const entityKey = String(value.entityKey ?? "").trim();
  const activity = String(value.activity ?? "").trim();
  const recurrence = String(value.recurrence ?? "once");
  if (!scheduleId || scheduleId.length > 160)
    throw new SfProjectCopyError("/source_76a2e81c53b6a8598472d47d", "NPC 日程 ID 无效。");
  if (!entityKey || entityKey.length > 160)
    throw new SfProjectCopyError("/source_55fa3e0851a242e30f29218c", "NPC 日程缺少 NPC。");
  if (!activity || activity.length > 2_000)
    throw new SfProjectCopyError("/source_d17abe4b75beb97c37060436", "NPC 日程活动无效。");
  if (!["once", "daily", "weekly"].includes(recurrence))
    throw ((sfErrorP06) => new SfProjectCopyError("/source_1b640b3f92189aa34553b7f7", `未知 NPC 日程重复方式: ${sfErrorP06}`, {p0: sfErrorP06}))(`${(recurrence)}`);
  const startClock = assertFiniteInteger(
    value.startClock,
    new SfForwardedCopy("/source_e1dd31c9439fc0b6089480e2","NPC 日程开始时间"),
    0,
    Number.MAX_SAFE_INTEGER,
  );
  const endClock =
    value.endClock == null
      ? null
      : assertFiniteInteger(
          value.endClock,
          new SfForwardedCopy("/source_6568f6bdf0efff39d78665c8","NPC 日程结束时间"),
          startClock,
          Number.MAX_SAFE_INTEGER,
        );
  const locationKey =
    value.locationKey == null ? null : String(value.locationKey).trim() || null;
  return {
    scheduleId,
    entityKey,
    startClock,
    endClock,
    locationKey,
    activity,
    recurrence: recurrence as TtrpgRuntimeNpcSchedule["recurrence"],
    updatedSequence: assertFiniteInteger(
      value.updatedSequence,
      new SfForwardedCopy("/source_ee415fbf09d83923dbbdf5f9","日程更新时间序号"),
      1,
      Number.MAX_SAFE_INTEGER,
    ),
  };
}

const TTRPG_LONG_CAMPAIGN_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;
export const TTRPG_SHA256 = /^[0-9a-f]{64}$/;

export function longCampaignKey(value: unknown, label: string | SfProjectCopyFragment): string {
  const parsed = String(value ?? "").trim();
  if (!TTRPG_LONG_CAMPAIGN_KEY.test(parsed))
    throw ((sfErrorP05) => new SfProjectCopyError("/source_e7a67f7255d6c9f3f06d019a", `${sfErrorP05} 不是稳定 key。`, {p0: sfErrorP05}))(sfCopyParameter(label));
  return parsed;
}

export function longCampaignText(
  value: unknown,
  label: string | SfProjectCopyFragment,
  maximum: number,
  allowEmpty = false,
): string {
  const parsed = String(value ?? "")
    .trim()
    .normalize("NFC");
  if ((!allowEmpty && !parsed) || parsed.length > maximum)
    throw ((sfErrorP04) => new SfProjectCopyError("/source_eb98c64c838e6e28f62244e0", `${sfErrorP04} 为空或过长。`, {p0: sfErrorP04}))(sfCopyParameter(label));
  return parsed;
}

export function assertTtrpgCampaignPlaySessionV2(
  value: unknown,
): TtrpgRuntimeCampaignSessionV2 {
  if (!isObject(value)) throw new SfProjectCopyError("/source_6439ddedc817ff8b9cef4179", "长期战役分场必须是对象。");
  const status = String(value.status ?? "");
  if (!Array.isArray(value.participantKeys))
    throw new SfProjectCopyError("/source_77c6aa6f55488b0f341f610c", "长期战役分场缺少参与者。");
  const participantKeys = value.participantKeys.map((item) =>
    longCampaignKey(item, new SfProjectCopyText("/source_b004add9b313e015997e7732","长期战役参与者")),
  );
  if (
    participantKeys.length < 1 ||
    participantKeys.length > 12 ||
    new Set(participantKeys).size !== participantKeys.length ||
    !["active", "completed", "cancelled"].includes(status) ||
    !TTRPG_SHA256.test(String(value.rulePackContentHash ?? ""))
  ) {
    throw new SfProjectCopyError("/source_d56875a8d792bafa357048b5", "长期战役分场字段无效。");
  }
  const completedSequence =
    value.completedSequence == null
      ? null
      : assertFiniteInteger(
          value.completedSequence,
          new SfForwardedCopy("/source_4a079f004ac0f1b041de2fe9","长期战役分场完成序号"),
          1,
          Number.MAX_SAFE_INTEGER,
        );
  if ((status === "active") !== (completedSequence == null))
    throw new SfProjectCopyError("/source_613fa5895c933ceb9610d88f", "长期战役分场状态与完成序号不一致。");
  return {
    sessionKey: longCampaignKey(value.sessionKey, new SfProjectCopyText("/source_334212cd103f6bd8ba29ae1c","长期战役分场 key")),
    ordinal: assertFiniteInteger(value.ordinal, new SfForwardedCopy("/source_2faa3b1920174e1ba851e626","长期战役分场序号"), 1, 10_000),
    title: longCampaignText(value.title, new SfProjectCopyText("/source_084f529c6d2f8783fdf5b360","长期战役分场标题"), 300),
    status: status as TtrpgRuntimeCampaignSessionV2["status"],
    participantKeys,
    startedSequence: assertFiniteInteger(
      value.startedSequence,
      new SfForwardedCopy("/source_027268003f334b3361e73c74","长期战役分场开始序号"),
      1,
      Number.MAX_SAFE_INTEGER,
    ),
    completedSequence,
    summary: longCampaignText(
      value.summary,
      new SfProjectCopyText("/source_c4bd605a521a7696daeb74c0","长期战役分场摘要"),
      20_000,
      status === "active",
    ),
    rulePackContentHash: String(value.rulePackContentHash),
    campaignKey: longCampaignKey(value.campaignKey, new SfProjectCopyText("/source_a58903089242b61f0f071624","长期战役 Campaign key")),
  };
}

export function assertTtrpgRosterEntryV2(
  value: unknown,
): TtrpgRuntimeRosterEntryV2 {
  if (!isObject(value)) throw new SfProjectCopyError("/source_a425f99f29785d025a5e7ac1", "长期战役编组必须是对象。");
  const status = String(value.status ?? "");
  if (!["active", "reserve", "retired"].includes(status))
    throw new SfProjectCopyError("/source_d4695c794f8eac40cace6870", "长期战役编组状态无效。");
  const joinedSessionKey =
    value.joinedSessionKey == null
      ? null
      : longCampaignKey(value.joinedSessionKey, new SfProjectCopyText("/source_842c53ed606e59050af89eda","角色加入分场"));
  const leftSessionKey =
    value.leftSessionKey == null
      ? null
      : longCampaignKey(value.leftSessionKey, new SfProjectCopyText("/source_062c2ddfc1a989ed6d9ea8d8","角色离开分场"));
  const replacementFor =
    value.replacementFor == null
      ? null
      : longCampaignKey(value.replacementFor, new SfProjectCopyText("/source_b51901436060ccf036e74b48","补员替代角色"));
  if ((status === "retired") !== (leftSessionKey != null))
    throw new SfProjectCopyError("/source_175d0c2e4b9ac516a176e2b5", "退场角色必须记录离开分场，未退场角色不得记录离开分场。");
  return {
    characterKey: longCampaignKey(value.characterKey, new SfProjectCopyText("/source_b1198b253506b3f15969da72","长期战役角色")),
    status: status as TtrpgRuntimeRosterEntryV2["status"],
    joinedSessionKey,
    leftSessionKey,
    replacementFor,
    reason: longCampaignText(value.reason, new SfProjectCopyText("/source_d7808ad702060f874f49a165","编组变更理由"), 2_000, true),
    updatedSequence: assertFiniteInteger(
      value.updatedSequence,
      new SfForwardedCopy("/source_cd8c6d0e74bb2d85de2f2c80","编组更新序号"),
      0,
      Number.MAX_SAFE_INTEGER,
    ),
  };
}

export function assertTtrpgCampaignMemoryV2(
  value: unknown,
): TtrpgRuntimeCampaignMemoryV2 {
  if (!isObject(value)) throw new SfProjectCopyError("/source_dc92e2ecf360f740d966c19c", "长期战役记忆必须是对象。");
  const audience = String(value.audience ?? "");
  if (
    audience !== "party" &&
    audience !== "gm-only" &&
    !/^actor:[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(audience)
  ) {
    throw new SfProjectCopyError("/source_63718ea8fb1e71fa09022273", "长期战役记忆受众无效。");
  }
  return {
    memoryKey: longCampaignKey(value.memoryKey, new SfProjectCopyText("/source_59b7901c6591494e8dd0ddfc","长期战役记忆 key")),
    subjectKey: longCampaignKey(value.subjectKey, new SfProjectCopyText("/source_5e5d8fcbe24ec5b2566e558d","长期战役记忆主体")),
    summary: longCampaignText(value.summary, new SfProjectCopyText("/source_e99137fbfab8754bcf66a3a7","长期战役记忆摘要"), 4_000),
    audience: audience as TtrpgRuntimeCampaignMemoryV2["audience"],
    sourceSessionKey: longCampaignKey(value.sourceSessionKey, new SfProjectCopyText("/source_88695aec9c0480c5b9f5dacf","记忆来源分场")),
    updatedSequence: assertFiniteInteger(
      value.updatedSequence,
      new SfForwardedCopy("/source_90d8ecb10dc3fb0667555234","记忆更新序号"),
      1,
      Number.MAX_SAFE_INTEGER,
    ),
  };
}

export function assertTtrpgSupplementReceiptV2(
  value: unknown,
): TtrpgRuntimeSupplementReceiptV2 {
  if (!isObject(value)) throw new SfProjectCopyError("/source_e5da69ef5b7249e51ba49123", "补充包收据必须是对象。");
  const compatibility = String(value.compatibility ?? "");
  if (
    !["same-release", "next-release"].includes(compatibility) ||
    !TTRPG_SHA256.test(String(value.contentHash ?? ""))
  ) {
    throw new SfProjectCopyError("/source_b40079d6768dfc3caceeadfe", "补充包收据字段无效。");
  }
  return {
    supplementKey: longCampaignKey(value.supplementKey, new SfProjectCopyText("/source_90c0b0bc39dd49b1e639312d","补充包 key")),
    title: longCampaignText(value.title, new SfProjectCopyText("/source_1909a53f52c1bf74c8a8da12","补充包标题"), 300),
    contentHash: String(value.contentHash),
    compatibility:
      compatibility as TtrpgRuntimeSupplementReceiptV2["compatibility"],
    sourceRef: longCampaignKey(value.sourceRef, new SfProjectCopyText("/source_1e7418846911c2bdfa69f214","补充包来源")),
    activatedSessionKey:
      value.activatedSessionKey == null
        ? null
        : longCampaignKey(value.activatedSessionKey, new SfProjectCopyText("/source_32265450c39c72c5688a4f0f","补充包激活分场")),
    approvedBy: longCampaignKey(value.approvedBy, new SfProjectCopyText("/source_9dd438edf0cfac060c0a6e38","补充包批准者")),
    updatedSequence: assertFiniteInteger(
      value.updatedSequence,
      new SfForwardedCopy("/source_e1c0d91840e375f2e3a7db1b","补充包更新序号"),
      1,
      Number.MAX_SAFE_INTEGER,
    ),
  };
}

export function assertTtrpgWorldEvolutionV2(
  value: unknown,
): TtrpgRuntimeWorldEvolutionV2 {
  if (!isObject(value)) throw new SfProjectCopyError("/source_ee35cc33ea9a7da1ebdaa0c3", "世界演化候选必须是对象。");
  const category = String(value.category ?? "");
  const status = String(value.status ?? "");
  if (
    !["character", "location", "faction", "artifact", "event", "lore"].includes(
      category,
    ) ||
    !["proposed", "approved-for-world-review", "rejected"].includes(status)
  ) {
    throw new SfProjectCopyError("/source_6c41547c0db8feee9fe10701", "世界演化候选字段无效。");
  }
  return {
    candidateKey: longCampaignKey(value.candidateKey, new SfProjectCopyText("/source_4bc9b163fc8d7246c28540dd","世界演化候选 key")),
    category: category as TtrpgRuntimeWorldEvolutionV2["category"],
    summary: longCampaignText(value.summary, new SfProjectCopyText("/source_35c61d062572bf42e3f3f43e","世界演化摘要"), 8_000),
    sourceSessionKey: longCampaignKey(
      value.sourceSessionKey,
      new SfProjectCopyText("/source_a0f39a9ee693b6b9afc13906","世界演化来源分场"),
    ),
    status: status as TtrpgRuntimeWorldEvolutionV2["status"],
    targetWorldRef:
      value.targetWorldRef == null
        ? null
        : longCampaignKey(value.targetWorldRef, new SfProjectCopyText("/source_68435dc1c265d5915097d9bc","世界演化目标")),
    reviewedBy:
      value.reviewedBy == null
        ? null
        : longCampaignKey(value.reviewedBy, new SfProjectCopyText("/source_e095e93018a2ee02d966ab1f","世界演化审核者")),
    updatedSequence: assertFiniteInteger(
      value.updatedSequence,
      new SfForwardedCopy("/source_6ed621164c38086a44a750bc","世界演化更新序号"),
      1,
      Number.MAX_SAFE_INTEGER,
    ),
  };
}

export function assertTtrpgVersionTransitionV2(
  value: unknown,
): TtrpgRuntimeVersionTransitionV2 {
  if (!isObject(value)) throw new SfProjectCopyError("/source_6d28fdb829e53bb82c10f247", "版本迁移记录必须是对象。");
  const compatibility = String(value.compatibility ?? "");
  const status = String(value.status ?? "");
  if (
    !["same-content", "compatible", "manual-migration", "breaking"].includes(
      compatibility,
    ) ||
    !["planned", "activated", "rejected"].includes(status) ||
    !TTRPG_SHA256.test(String(value.fromRulePackContentHash ?? "")) ||
    !TTRPG_SHA256.test(String(value.toRulePackContentHash ?? ""))
  ) {
    throw new SfProjectCopyError("/source_53871f02c8fc0e7926678493", "版本迁移记录字段无效。");
  }
  return {
    transitionKey: longCampaignKey(value.transitionKey, new SfProjectCopyText("/source_a7a07ecfcea40475a023f487","版本迁移 key")),
    fromRulePackContentHash: String(value.fromRulePackContentHash),
    toRulePackContentHash: String(value.toRulePackContentHash),
    fromCampaignKey: longCampaignKey(
      value.fromCampaignKey,
      new SfProjectCopyText("/source_6d4ec1f622fefd0c813e40d9","迁移前 Campaign key"),
    ),
    toCampaignKey: longCampaignKey(value.toCampaignKey, new SfProjectCopyText("/source_cacf15b0b1346954fd054fa8","迁移后 Campaign key")),
    compatibility:
      compatibility as TtrpgRuntimeVersionTransitionV2["compatibility"],
    status: status as TtrpgRuntimeVersionTransitionV2["status"],
    notes: longCampaignText(value.notes, new SfProjectCopyText("/source_a029c17deeef657f9e0f8e58","版本迁移说明"), 8_000),
    approvedBy: longCampaignKey(value.approvedBy, new SfProjectCopyText("/source_62f86f360248bfbc6a6f64bd","版本迁移批准者")),
    updatedSequence: assertFiniteInteger(
      value.updatedSequence,
      new SfForwardedCopy("/source_eb102aaecf75de7b6bbf7179","版本迁移更新序号"),
      1,
      Number.MAX_SAFE_INTEGER,
    ),
  };
}

function parseTtrpgCampaignState(value: unknown): TtrpgRuntimeCampaignState {
  if (!isObject(value)) throw new SfProjectCopyError("/source_0e6f28645022aed0ac2781d6", "长期战役状态必须是对象。");
  assertExactKeys(
    value,
    [
      "summary", "quests", "npcSchedules", "activeSessionKey", "playSessions",
      "roster", "memories", "supplements", "worldEvolution", "versionTransitions",
    ],
    new SfProjectCopyText("/source_b1704a657bf1292ab8ce27fb","长期战役状态"),
  );
  const summary = String(value.summary ?? "").trim();
  if (summary.length > 20_000) throw new SfProjectCopyError("/source_fe873bab81f21c6fdd31d77d", "长期战役摘要过长。");
  if (
    !Array.isArray(value.quests) ||
    !Array.isArray(value.npcSchedules) ||
    !Array.isArray(value.playSessions) ||
    !Array.isArray(value.roster) ||
    !Array.isArray(value.memories) ||
    !Array.isArray(value.supplements) ||
    !Array.isArray(value.worldEvolution) ||
    !Array.isArray(value.versionTransitions)
  ) {
    throw new SfProjectCopyError("/source_77224eb2130f0c7f253017ec", "长期战役当前账本结构不完整。");
  }
  const quests = value.quests.map(assertTtrpgQuest);
  const npcSchedules = value.npcSchedules.map(assertTtrpgNpcSchedule);
  if (new Set(quests.map((quest) => quest.questId)).size !== quests.length)
    throw new SfProjectCopyError("/source_d12047808516df9b8b4faa46", "战役任务 ID 不能重复。");
  if (
    new Set(npcSchedules.map((schedule) => schedule.scheduleId)).size !==
    npcSchedules.length
  )
    throw new SfProjectCopyError("/source_14e3b1162935daa75749c01e", "NPC 日程 ID 不能重复。");
  const playSessions = value.playSessions.map(assertTtrpgCampaignPlaySessionV2);
  const roster = value.roster.map(assertTtrpgRosterEntryV2);
  const memories = value.memories.map(assertTtrpgCampaignMemoryV2);
  const supplements = value.supplements.map(assertTtrpgSupplementReceiptV2);
  const worldEvolution = value.worldEvolution.map(assertTtrpgWorldEvolutionV2);
  const versionTransitions = value.versionTransitions.map(
    assertTtrpgVersionTransitionV2,
  );
  const activeSessionKey =
    value.activeSessionKey == null
      ? null
      : longCampaignKey(value.activeSessionKey, new SfProjectCopyText("/source_4bc3647dafe353feb0967c46","当前长期战役分场"));
  const unique = <T>(items: T[], pick: (item: T) => string, label: string | SfProjectCopyFragment) => {
    if (new Set(items.map(pick)).size !== items.length)
      throw ((sfErrorP03) => new SfProjectCopyError("/source_3f9f415d47a4fb4cce1311a9", `${sfErrorP03} 不能重复。`, {p0: sfErrorP03}))(sfCopyParameter(label));
  };
  unique(playSessions, (item) => item.sessionKey, new SfProjectCopyText("/source_334212cd103f6bd8ba29ae1c","长期战役分场 key"));
  unique(playSessions, (item) => String(item.ordinal), new SfProjectCopyText("/source_2faa3b1920174e1ba851e626","长期战役分场序号"));
  unique(roster, (item) => item.characterKey, new SfProjectCopyText("/source_b1198b253506b3f15969da72","长期战役角色"));
  unique(memories, (item) => item.memoryKey, new SfProjectCopyText("/source_59b7901c6591494e8dd0ddfc","长期战役记忆 key"));
  unique(supplements, (item) => item.supplementKey, new SfProjectCopyText("/source_90c0b0bc39dd49b1e639312d","补充包 key"));
  unique(worldEvolution, (item) => item.candidateKey, new SfProjectCopyText("/source_4bc9b163fc8d7246c28540dd","世界演化候选 key"));
  unique(versionTransitions, (item) => item.transitionKey, new SfProjectCopyText("/source_a7a07ecfcea40475a023f487","版本迁移 key"));
  const active = playSessions.filter((item) => item.status === "active");
  if (
    active.length > 1 ||
    (activeSessionKey == null) !== (active.length === 0) ||
    (activeSessionKey != null && active[0]?.sessionKey !== activeSessionKey)
  ) {
    throw new SfProjectCopyError("/source_696185fd7793379fde2f164e", "长期战役当前分场索引不一致。");
  }
  const sessionKeys = new Set(playSessions.map((item) => item.sessionKey));
  if (
    roster.some(
      (item) =>
        (item.joinedSessionKey != null &&
          !sessionKeys.has(item.joinedSessionKey)) ||
        (item.leftSessionKey != null && !sessionKeys.has(item.leftSessionKey)),
    ) ||
    memories.some((item) => !sessionKeys.has(item.sourceSessionKey)) ||
    worldEvolution.some((item) => !sessionKeys.has(item.sourceSessionKey))
  ) {
    throw new SfProjectCopyError("/source_7442893a71f9c6689e0c414d", "长期战役引用了不存在的分场。");
  }
  return {
    summary,
    quests,
    npcSchedules,
    activeSessionKey,
    playSessions,
    roster,
    memories,
    supplements,
    worldEvolution,
    versionTransitions,
  };
}

export function requireTtrpgState(
  state: ProductRuntimeState,
): TtrpgRuntimeState {
  if (!state.ttrpg) {
    throw new SfProjectCopyError("/source_6658b028fc461ad073a17b9b", "当前产品实例尚未初始化正式 TTRPG 运行态。");
  }
  return state.ttrpg;
}

export function parseTtrpgRuntimeTurnCandidate(
  value: unknown,
): TtrpgRuntimeTurnCandidate {
  if (!isObject(value)) throw new SfProjectCopyError("/source_048df91c053c020b07350b24", "跑团回合候选必须是对象。");
  const allowed = new Set([
    "baseSequence",
    "actorKey",
    "action",
    "narrative",
    "check",
    "outcomes",
    "nextActorKey",
  ]);
  const unknown = Object.keys(value).filter((key) => !allowed.has(key));
  if (unknown.length)
    throw ((sfErrorP02) => new SfProjectCopyError("/source_234b4731fe92405157d9f5f7", `跑团回合候选包含未知字段: ${sfErrorP02}`, {p0: sfErrorP02}))(`${(unknown.join(", "))}`);
  const baseSequence = assertFiniteInteger(
    value.baseSequence,
    new SfForwardedCopy("/source_537052ded9f4ec75687c0baa","跑团候选基线序号"),
    0,
    Number.MAX_SAFE_INTEGER,
  );
  const actorKey = String(value.actorKey ?? "").trim();
  const action = String(value.action ?? "").trim();
  const narrative = String(value.narrative ?? "").trim();
  const nextActorKey =
    value.nextActorKey == null
      ? null
      : String(value.nextActorKey).trim() || null;
  if (!actorKey || actorKey.length > 160)
    throw new SfProjectCopyError("/source_42acc76c5ec984bfe750efbd", "跑团候选缺少行动者。");
  if (!action || action.length > 4_000) throw new SfProjectCopyError("/source_46091e9621593b9d94c3d338", "跑团候选动作无效。");
  if (!narrative || narrative.length > 20_000)
    throw new SfProjectCopyError("/source_34d7858c41179281b2d35b82", "跑团候选叙事无效。");
  let check: TtrpgRuntimeCheckRequest | null = null;
  if (value.check != null) {
    if (!isObject(value.check))
      throw new SfProjectCopyError("/source_a7ca4469a191942334a12f4e", "跑团检定候选必须是对象或 null。");
    const skill = String(value.check.skill ?? "").trim();
    const expression = String(value.check.expression ?? "").trim();
    const reason = String(value.check.reason ?? "").trim();
    const dc = assertFiniteInteger(value.check.dc, new SfForwardedCopy("/source_67b7a657bd0daa60801a3fa8","检定难度"), 0, 1_000);
    parseProductRuntimeDiceExpressionV1(expression);
    if (!skill || skill.length > 120) throw new SfProjectCopyError("/source_f4eb8f49ba2848c8e25b0d5f", "跑团候选技能无效。");
    if (!reason || reason.length > 1_000)
      throw new SfProjectCopyError("/source_0354535e16a9eaec00d57c11", "跑团候选检定理由无效。");
    check = { skill, expression, dc, reason };
  }
  let outcomes: TtrpgRuntimeTurnCandidate["outcomes"] = null;
  if (value.outcomes != null) {
    if (!isObject(value.outcomes))
      throw new SfProjectCopyError("/source_8c54eef05ff7a9ee5d63f92b", "跑团检定分支叙事必须是对象或 null。");
    const success = String(value.outcomes.success ?? "").trim();
    const failure = String(value.outcomes.failure ?? "").trim();
    if (
      !success ||
      !failure ||
      success.length > 20_000 ||
      failure.length > 20_000
    ) {
      throw new SfProjectCopyError("/source_87e81e5d6590c1e5a8a66080", "跑团检定成功/失败叙事无效。");
    }
    outcomes = { success, failure };
  }
  if ((check == null) !== (outcomes == null))
    throw new SfProjectCopyError("/source_64788f5ccc4d66dfb95d2730", "跑团检定与成功/失败叙事必须同时提供。");
  return {
    baseSequence,
    actorKey,
    action,
    narrative,
    check,
    outcomes,
    nextActorKey,
  };
}

export type TtrpgTabletopOperationV1 =
  | { kind: "move-token"; tokenKey: string; x: number; y: number }
  | { kind: "set-token-hidden"; tokenKey: string; hidden: boolean }
  | { kind: "set-fog"; fogKey: string; revealed: boolean }
  | { kind: "set-layer"; layerKey: string; visible: boolean };

export function parseTtrpgTabletopOperationV1(
  value: unknown,
): TtrpgTabletopOperationV1 {
  if (!isObject(value)) throw new SfProjectCopyError("/source_c7386678958fc33f69ff56b4", "桌面操作必须是对象。");
  const kind = String(value.kind ?? "");
  const actual = Object.keys(value).sort().join(",");
  const key = (raw: unknown, label: string | SfProjectCopyFragment) => {
    const result = String(raw ?? "").trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(result))
      throw ((sfErrorP0) => new SfProjectCopyError("/source_7a8e18cbd69095bac521f89b", `${sfErrorP0} 无效。`, {p0: sfErrorP0}))(sfCopyParameter(label));
    return result;
  };
  if (kind === "move-token") {
    if (actual !== "kind,tokenKey,x,y")
      throw new SfProjectCopyError("/source_2bb01354d639a0da772fa308", "移动 token 操作字段不精确。");
    return {
      kind,
      tokenKey: key(value.tokenKey, new SfProjectCopyText("/source_cc83a08c6b7c067f95c88ec8","桌面 token key")),
      x: assertFiniteInteger(value.x, new SfForwardedCopy("/source_0478a611a0dad793b1f8a883","桌面 token x"), 0, 100),
      y: assertFiniteInteger(value.y, new SfForwardedCopy("/source_09b556feaf42667a7c5f8f97","桌面 token y"), 0, 100),
    };
  }
  if (kind === "set-token-hidden") {
    if (actual !== "hidden,kind,tokenKey" || typeof value.hidden !== "boolean")
      throw new SfProjectCopyError("/source_d7eb9799835e24bcbdd93cd8", "token 可见性操作字段无效。");
    return {
      kind,
      tokenKey: key(value.tokenKey, new SfProjectCopyText("/source_cc83a08c6b7c067f95c88ec8","桌面 token key")),
      hidden: value.hidden,
    };
  }
  if (kind === "set-fog") {
    if (
      actual !== "fogKey,kind,revealed" ||
      typeof value.revealed !== "boolean"
    )
      throw new SfProjectCopyError("/source_96ad27f6628c9ec9ec4910a9", "迷雾操作字段无效。");
    return {
      kind,
      fogKey: key(value.fogKey, new SfProjectCopyText("/source_ee194856db1233d1204b5db2","桌面迷雾 key")),
      revealed: value.revealed,
    };
  }
  if (kind === "set-layer") {
    if (
      actual !== "kind,layerKey,visible" ||
      typeof value.visible !== "boolean"
    )
      throw new SfProjectCopyError("/source_f94f27b7908355a13257084a", "图层操作字段无效。");
    return {
      kind,
      layerKey: key(value.layerKey, new SfProjectCopyText("/source_655daff54ee2208b822d8a9e","桌面图层 key")),
      visible: value.visible,
    };
  }
  throw new SfProjectCopyError("/source_bbab777cc293b06dea2dfcc0", "桌面操作 kind 无效。");
}

export function applyTtrpgTabletopOperationV1(input: {
  tabletop: TtrpgRuntimeTabletopStateV1;
  role: "gm" | "player";
  actorKey: string;
  operation: TtrpgTabletopOperationV1;
  sequence: number;
}): void {
  const mapKey = input.tabletop.currentMapKey;
  const map = input.tabletop.maps.find((item) => item.mapKey === mapKey);
  if (!map) throw new SfProjectCopyError("/source_0171b9ae17d9d3e8cc8ade8a", "当前场景没有可操作的冻结桌面地图。");
  const operation = input.operation;
  if (
    operation.kind === "move-token" ||
    operation.kind === "set-token-hidden"
  ) {
    const token = input.tabletop.tokens.find(
      (item) =>
        item.tokenKey === operation.tokenKey && item.mapKey === map.mapKey,
    );
    if (!token) throw new SfProjectCopyError("/source_f746e9edc24e98abead6a706", "桌面 token 不属于当前地图。");
    if (
      input.role === "player" &&
      (operation.kind !== "move-token" ||
        token.controllerKey !== input.actorKey ||
        token.hidden)
    ) {
      throw new SfProjectCopyError("/source_659651cf3099bf2bd2f44a85", "玩家只能移动自己控制且已公开的 token。");
    }
    if (operation.kind === "move-token") {
      token.x = operation.x;
      token.y = operation.y;
    } else {
      if (input.role !== "gm")
        throw new SfProjectCopyError("/source_9828d2c10e121c9cb7767b1f", "只有 GM 可以改变 token 可见性。");
      token.hidden = operation.hidden;
    }
  } else if (operation.kind === "set-fog") {
    if (input.role !== "gm" || !map.fogKeys.includes(operation.fogKey))
      throw new SfProjectCopyError("/source_e117a41d96ad942e6e4268af", "只有 GM 可以操作当前地图迷雾。");
    input.tabletop.revealedFogKeys = operation.revealed
      ? [...new Set([...input.tabletop.revealedFogKeys, operation.fogKey])]
      : input.tabletop.revealedFogKeys.filter(
          (key) => key !== operation.fogKey,
        );
  } else {
    if (
      input.role !== "gm" ||
      ![...map.publicLayerKeys, ...map.gmLayerKeys].includes(operation.layerKey)
    ) {
      throw new SfProjectCopyError("/source_1130e83d53dd7d3c09847b41", "只有 GM 可以操作当前地图图层。");
    }
    input.tabletop.visibleLayerKeys = operation.visible
      ? [...new Set([...input.tabletop.visibleLayerKeys, operation.layerKey])]
      : input.tabletop.visibleLayerKeys.filter(
          (key) => key !== operation.layerKey,
        );
  }
  input.tabletop.updatedAtSequence = input.sequence;
}
