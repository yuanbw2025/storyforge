import type { LangCode } from "../../i18n/catalog"
import { formatProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { parseTtrpgSettingsV1, type TtrpgAuthoringSettingsV1 } from "./authoring-contract";
import { createDefaultTtrpgProductionWizardValueV2 } from "./authoring-settings";
import type { TtrpgOpenAuthoringV1 } from "./open-contract";
import { parseTtrpgOpenAuthoringV1 } from "./open-contract-parse";
import { parseTtrpgOpenAuthoringSeatPlanV1, type TtrpgOpenAuthoringSeatPlanV1 } from './open-authoring-seat-plan';

type CommonSettings = Pick<TtrpgAuthoringSettingsV1,
  "wizard" | "openingSituation" | "playerRole" | "qualityProfile">;

/** Work-owned draft. Revision and remappable rule IDs remain in the existing row. */
export type TtrpgAuthoringSettingsV2 = CommonSettings & {
  schema: "storyforge.ttrpg-authoring-settings";
  version: 2;
} & (
  | { runFormat: "scripted"; openAuthoring: null }
  | { runFormat: "open"; openAuthoring: TtrpgOpenAuthoringV1; authoringSeatPlan?: TtrpgOpenAuthoringSeatPlanV1 }
);

export function defaultTtrpgSettingsV2(
  runFormat: "scripted" | "open" = "scripted",
  locale?: LangCode,
): TtrpgAuthoringSettingsV2 {
  const common: CommonSettings & { schema: "storyforge.ttrpg-authoring-settings"; version: 2 } = {
    schema: "storyforge.ttrpg-authoring-settings",
    version: 2,
    wizard: createDefaultTtrpgProductionWizardValueV2(locale),
    openingSituation: "",
    playerRole: "",
    qualityProfile: "prototype",
  };
  if (runFormat === "scripted") return { ...common, runFormat, openAuthoring: null };
  return {
    ...common,
    wizard: { ...common.wizard, ruleOrigin: 'saved-rule-pack', targetSceneCount: 0, targetEndingCount: 0, structure: 'sandbox', freeRoam: true,
      seats: [...common.wizard.seats, { ...common.wizard.seats[1], seatKey: 'player.3', label: formatProjectCopyText(locale, "/source_821748ff3a69ff46736b7463", "玩家 3") }] },
    runFormat,
    openAuthoring: {
      factPolicy: [],
      situationTemplates: [],
      openingSituationKeys: [],
      effectPlanTemplates: [],
      pressure: { clocks: [], fronts: [] },
      companionPolicy: null,
      stageClosurePolicy: null,
      dynamicEntityTemplates: [],
      runtimePolicy: null,
    },
  };
}

export function parseTtrpgAuthoringSettingsV2(input: unknown): TtrpgAuthoringSettingsV2 {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new SfProjectCopyError("/source_0cd3f805500fc66fe12cb36f", "跑团 Settings V2 必须是对象");
  const row = input as Record<string, unknown>;
  const hasSeatPlan = Object.prototype.hasOwnProperty.call(row, 'authoringSeatPlan');
  const fields = [
    "schema", "version", "runFormat", "wizard", "openingSituation",
    "playerRole", "qualityProfile", "openAuthoring", ...(hasSeatPlan ? ['authoringSeatPlan'] : []),
  ];
  if (Object.keys(row).some((key) => !fields.includes(key)) ||
    fields.some((key) => !Object.prototype.hasOwnProperty.call(row, key)))
    throw new SfProjectCopyError("/source_e5b5e1566e654a6e4945a0dc", "跑团 Settings V2 含未知字段或缺少必填字段");
  if (row.schema !== "storyforge.ttrpg-authoring-settings" || row.version !== 2)
    throw new SfProjectCopyError("/source_cb2580551a8989ef0df824dc", "跑团 Settings schema/version 无效");
  if (row.runFormat !== "scripted" && row.runFormat !== "open")
    throw new SfProjectCopyError("/source_60c3a6c119d7ffec943cc8ff", "跑团 Settings runFormat 无效");
  const common = parseTtrpgSettingsV1({
    wizard: row.wizard,
    openingSituation: row.openingSituation,
    playerRole: row.playerRole,
    qualityProfile: row.qualityProfile,
  });
  const wizard = common.wizard;
  if (wizard.savedRulePackId !== null &&
    (!Number.isSafeInteger(wizard.savedRulePackId) || wizard.savedRulePackId < 1))
    throw new SfProjectCopyError("/source_a049a5f4daafa0e73ccaad5a", "跑团 Settings 规则引用无效");
  for (const value of Object.values(wizard))
    if (typeof value === "number" && !Number.isSafeInteger(value))
      throw new SfProjectCopyError("/source_e8838c9adb58da6bf94ab6bb", "跑团 Settings 数量必须为安全整数");
  for (const seat of wizard.seats) {
    if (!["human", "ai", "open"].includes(seat.controller) ||
      !["player", "assistant-gm"].includes(seat.role) ||
      !["world-template", "manual", "ai-generated", "quick-card"].includes(seat.characterMode) ||
      (seat.rankTier !== null && !["D", "C", "B", "A"].includes(seat.rankTier)))
      throw new SfProjectCopyError("/source_f5739b7c33f937812785e178", "跑团 Settings 席位选项无效");
    if (seat.sourceCharacterResourceKey !== null && typeof seat.sourceCharacterResourceKey !== "string")
      throw new SfProjectCopyError("/source_b3b96fe1def2fce76d6648ff", "跑团 Settings 角色来源必须是 resource key");
  }
  const base = {
    ...common,
    schema: "storyforge.ttrpg-authoring-settings" as const,
    version: 2 as const,
  };
  if (row.runFormat === "scripted") {
    if (hasSeatPlan) throw new SfProjectCopyError("/source_3b2399ed3b7a51d9643df8c8", 'scripted Settings 不接受开放角色预留计划');
    if (row.openAuthoring !== null)
      throw new SfProjectCopyError("/source_9d19f9368ce8ea8b969d61cc", "scripted Settings 的 openAuthoring 必须为 null");
    return { ...base, runFormat: "scripted", openAuthoring: null };
  }
  return { ...base, runFormat: "open", openAuthoring: parseTtrpgOpenAuthoringV1(row.openAuthoring),
    ...(hasSeatPlan ? { authoringSeatPlan: parseTtrpgOpenAuthoringSeatPlanV1(row.authoringSeatPlan) } : {}) };
}
