import { ProjectCopyText, projectCopyParts, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { LangCode } from "../../i18n/catalog"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {
  createDefaultTtrpgProductionWizardValueV2,
  type TtrpgProductionWizardValueV2,
} from "./authoring-settings";
import {
  parseTtrpgAuthoringSettingsV2,
  type TtrpgAuthoringSettingsV2,
} from "./authoring-contract-v2";
export interface TtrpgAuthoringSettingsV1 {
  schema?: never;
  version?: never;
  runFormat?: never;
  openAuthoring?: never;
  wizard: TtrpgProductionWizardValueV2;
  openingSituation: string;
  playerRole: string;
  qualityProfile: "prototype" | "internal" | "commercial-candidate";
}
/** Keep the version in UI state inferred from defaultTtrpgSettings. */
export type TtrpgAuthoringSettings = TtrpgAuthoringSettingsV1 | TtrpgAuthoringSettingsV2;
const defaultLegacySettings = (locale?: LangCode): TtrpgAuthoringSettingsV1 => ({
  wizard: createDefaultTtrpgProductionWizardValueV2(locale),
  openingSituation: "",
  playerRole: "",
  qualityProfile: "prototype",
});
export const defaultTtrpgSettings = (locale?: LangCode): TtrpgAuthoringSettings => defaultLegacySettings(locale);
export interface TtrpgAuthoringDraftV1 {
  id?: number;
  projectId: number;
  worldId: number;
  workId: number;
  revision: number;
  settingsJson: string;
  savedRulePackId: number | null;
  worldReleaseId: number | null;
  sourcePurpose?: import('../world-engine/source-purpose-contract').WorldSourcePurposeProofV1;
  productionId: number | null;
  selectionJson: string | null;
  suggestionKey: string | null;
  preparedRevision: number | null;
  createdAt: number;
  updatedAt: number;
}
/** Partial author drafts allow blank text; exact Brief validation remains the production gate. */
export function parseTtrpgSettingsV1(value: unknown): TtrpgAuthoringSettingsV1 {
  const defaults = defaultLegacySettings();
  function check(v: unknown, d: unknown, path: ProjectCopyFragment): void {
    if (Array.isArray(d)) {
      if (!Array.isArray(v) || v.length > 100)
        throw ((sfErrorP06) => new SfProjectCopyError("/source_3f3821e06a909f04f491fbfa", `${sfErrorP06} 列表无效`, {p0: sfErrorP06}))(path);
      return;
    }
    if (d === null) {
      if (
        (path.original.endsWith("sourceCharacterResourceKey") ||
          path.original.endsWith("rankTier")) &&
        typeof v === "string" &&
        v.length <= 1000
      )
        return;
      if (v !== null && (!Number.isSafeInteger(v) || Number(v) < 0))
        throw ((sfErrorP05) => new SfProjectCopyError("/source_5777b60ebcd7a3db65d896f2", `${sfErrorP05} 数值无效`, {p0: sfErrorP05}))(path);
      return;
    }
    if (typeof d === "object") {
      if (!v || typeof v !== "object" || Array.isArray(v))
        throw ((sfErrorP04) => new SfProjectCopyError("/source_f700172d585cd7cb0ab89cde", `${sfErrorP04} 对象无效`, {p0: sfErrorP04}))(path);
      const row = v as Record<string, unknown>,
        base = d as Record<string, unknown>;
      if (Object.keys(row).some((k) => !Object.prototype.hasOwnProperty.call(base, k)))
        throw ((sfErrorP03) => new SfProjectCopyError("/source_29eb8f156c845ac7e1425748", `${sfErrorP03} 含未知字段`, {p0: sfErrorP03}))(path);
      for (const k of Object.keys(base)) check(row[k], base[k], projectCopyParts([path, ".", k]));
      return;
    }
    if (
      typeof v !== typeof d || (typeof v === "number" && (!Number.isFinite(v) || v < 0 || v > 100000))
    )
      throw ((sfErrorP02) => new SfProjectCopyError("/source_04d6fb3de8072eea8d7bef94", `${sfErrorP02} 值无效`, {p0: sfErrorP02}))(path);
  }
  check(value, defaults, new ProjectCopyText('/source_62ebdc5c910c64a488df534b', "跑团配置"));
  const settings = structuredClone(value) as TtrpgAuthoringSettingsV1;
  if (
    !["prototype", "internal", "commercial-candidate"].includes(
      settings.qualityProfile,
    )
  )
    throw new SfProjectCopyError("/source_273ccc5905e8f90ff7564319", "制作质量无效");
  if (settings.wizard.seats.length < 1 || settings.wizard.seats.length > 12)
    throw new SfProjectCopyError("/source_78e3440315ad3115ddd31c37", "需要 1～12 个席位");
  const enums: Partial<Record<keyof TtrpgProductionWizardValueV2, string[]>> = {
    creationMode:['quick','advanced'], difficulty:['introductory','standard','challenging'],
    ruleOrigin:['builtin-storyforge','builtin-rank-lite','builtin-d20-fantasy','builtin-d100-investigation','saved-rule-pack'],
    gmMode:['human','ai','hybrid'], progressionMode:['rule-native','rank-lite','none'],
    structure:['linear','branching','node-based','sandbox'], hiddenDice:['never','gm-only','allowed'],
    generationTiming:['prebuild','background-during-play','hybrid']
  };
  for(const [key,options] of Object.entries(enums))if(!options.includes(String(settings.wizard[key as keyof TtrpgProductionWizardValueV2])))throw ((sfErrorP0) => new SfProjectCopyError("/source_91e7d1dbd02ab5b5fbff99d4", `跑团 ${sfErrorP0} 选项无效`, {p0: sfErrorP0}))(`${(key)}`);
  const sample = defaults.wizard.seats[0];
  for (const seat of settings.wizard.seats) check(seat, sample, new ProjectCopyText('/source_336fe29b82bc96e65d47edb0', "席位"));
  for (const patch of settings.wizard.customHouseRulePatches)
    check(patch, { path: "", value: "", reason: "" }, new ProjectCopyText('/source_3dcca4e8ffc4781b9a955fb9', "村规"));
  return settings;
}
/** Unknown or partial version markers must never fall back to legacy. */
export function parseTtrpgSettings(value: unknown): TtrpgAuthoringSettings {
  if (value && typeof value === "object" &&
    ["schema", "version", "runFormat", "openAuthoring"].some((key) => key in value))
    return parseTtrpgAuthoringSettingsV2(value);
  return parseTtrpgSettingsV1(value);
}
export function isTtrpgAuthoringSettingsV2(
  settings: TtrpgAuthoringSettings,
): settings is TtrpgAuthoringSettingsV2 {
  return settings.schema === "storyforge.ttrpg-authoring-settings" && settings.version === 2;
}
/** Format interpretation is a view; never add runFormat to legacy JSON. */
export function ttrpgSettingsRunFormat(settings: TtrpgAuthoringSettings): "scripted" | "open" {
  return isTtrpgAuthoringSettingsV2(settings) ? settings.runFormat : "scripted";
}
export function settingsFromTtrpgDraft(row: TtrpgAuthoringDraftV1): TtrpgAuthoringSettings {
  const settings = parseTtrpgSettings(JSON.parse(row.settingsJson));
  settings.wizard.savedRulePackId = row.savedRulePackId;
  return parseTtrpgSettings(settings);
}
export function serializeTtrpgSettings(settings: TtrpgAuthoringSettings) {
  const parsed = parseTtrpgSettings(settings);
  const savedRulePackId = parsed.wizard.savedRulePackId;
  parsed.wizard.savedRulePackId = null;
  return { settingsJson: JSON.stringify(parsed), savedRulePackId };
}
