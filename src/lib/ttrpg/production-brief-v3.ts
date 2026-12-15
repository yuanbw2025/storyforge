import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { parseTtrpgCompatibleOpeningRevision, type TtrpgCompatibleOpeningRevision } from './open-compatible-opening-contract';
import type { ConfirmedProductBriefV1, ProductSourcePlanV1, WorldReferenceV1 } from "../types";
import { hashProductProductionValueV2 } from "../product-production/hash";
import {
  validateConfirmedProductBriefV1,
  validateProductSourcePlanV1,
} from "../product/source-contracts";
import { validatePortableWorldReferenceV1 } from "../world-engine/world-reference";
import { validateWorldSourcePurposeProofV1 } from "../world-engine/source-purpose-contract";
import { parseTtrpgAuthoringSettingsV2, type TtrpgAuthoringSettingsV2 } from "./authoring-contract-v2";
import type { RulePackV2 } from "./open-contract";
import { parseRulePackV2 } from "./rule-pack-v2";
import { assertTtrpgOpenAuthoringSeatPlanCurrentV1 } from './open-authoring-seat-plan';

/** Detached open handoff only. No DB writes, start command or model execution. */
export interface TtrpgProductionBriefContentV3 {
  schema: "storyforge.ttrpg-production-brief";
  version: 3;
  runFormat: "open";
  settingsRevision: number;
  settings: Extract<TtrpgAuthoringSettingsV2, { runFormat: "open" }>;
  rulePack: RulePackV2;
  rulePackHash: string;
  worldReference: WorldReferenceV1;
  sourcePlan: ProductSourcePlanV1;
  compatibleOpeningRevision?: TtrpgCompatibleOpeningRevision;
}

export interface TtrpgProductionBriefV3 extends TtrpgProductionBriefContentV3 {
  /** Evidence from the existing production start contract, never a new permission. */
  startAuthorization: ConfirmedProductBriefV1;
}

const CONTENT_FIELDS = [
  "schema", "version", "runFormat", "settingsRevision", "settings",
  "rulePack", "rulePackHash", "worldReference", "sourcePlan",
] as const;
function contentFields(value: unknown): string[] {
  return [...CONTENT_FIELDS, ...(value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'compatibleOpeningRevision') ? ['compatibleOpeningRevision'] : [])];
}
const HASH = /^[a-f0-9]{64}$/;

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_900132225854b75ee43d1806", `[ttrpg-brief-v3] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message));
}
function object(value: unknown, fields: readonly string[], label: string | SfProjectCopyFragment, optional: readonly string[] = []): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)));
  const row = value as Record<string, unknown>;
  if (Object.keys(row).some((key) => !fields.includes(key) && !optional.includes(key)) ||
    fields.some((key) => !Object.prototype.hasOwnProperty.call(row, key))) fail(((sfDetailP02)=>new SfProjectCopyText("/source_0be1a948e58c59e33ff0fa50",`${sfDetailP02} 含未知字段或缺少必填字段`,{p0:sfDetailP02}))(sfCopyParameter(label)));
  return row;
}
function integer(value: unknown, minimum: number, label: string | SfProjectCopyFragment): number {
  if (!Number.isSafeInteger(value) || Number(value) < minimum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)));
  return value as number;
}
function readJson(input: unknown): unknown {
  if (typeof input !== "string") return structuredClone(input);
  try { return JSON.parse(input); } catch { return fail(new SfProjectCopyText("/source_65bc7b87468838e0685e95a2","JSON 无效")); }
}
function parseWorldReferenceShape(input: unknown): WorldReferenceV1 {
  const row = object(input, [
    "schema", "version", "worldCode", "releaseUid", "releaseVersion", "releaseHash",
    "localReleaseRecordId", "manifestIdentity", "capabilityIdentity", "referenceHash",
  ], "WorldReference");
  object(row.manifestIdentity, ["schema", "version", "semanticContract", "schemaHash"], "manifestIdentity");
  object(row.capabilityIdentity, ["catalogHash", "profileHash"], "capabilityIdentity");
  return row as unknown as WorldReferenceV1;
}

/** Shape parsing is synchronous for the shared production envelope. It does not grant source rights or prove hashes. */
export function parseTtrpgProductionBriefContentShapeV3(input: unknown): TtrpgProductionBriefContentV3 {
  const row = object(input, contentFields(input), "Brief V3");
  if (row.schema !== "storyforge.ttrpg-production-brief" || row.version !== 3 || row.runFormat !== "open")
    fail(new SfProjectCopyText("/source_c04f48eec388dedf518266af","schema/version/runFormat 无效，Brief V3 只接受 open"));
  const settingsRevision = integer(row.settingsRevision, 0, new SfProjectCopyText("/source_bc2663a14c9de623ab073af3","Settings revision"));
  const settings = parseTtrpgAuthoringSettingsV2(row.settings);
  if (settings.runFormat !== "open") fail(new SfProjectCopyText("/source_f4a01bfb17f85ffde9057adc","Brief V3 必须冻结 open Settings V2"));
  // The frozen rule payload, not a host-local rule row, owns the rule identity.
  if (settings.wizard.savedRulePackId !== null) fail(new SfProjectCopyText("/source_71da8ac424af87d19cf1b2a3","冻结 Settings 不得含本地规则行 ID"));
  if (!settings.openingSituation.trim() || !settings.playerRole.trim() || !settings.wizard.confirmAll)
    fail(new SfProjectCopyText("/source_7ba8d075db60e07eec8f24e1","正式 Brief 缺少开场、玩家身份或作者确认"));
  const authoring = settings.openAuthoring;
  if (!authoring.companionPolicy || !authoring.stageClosurePolicy || !authoring.runtimePolicy ||
    !authoring.situationTemplates.length || !authoring.openingSituationKeys.length)
    fail(new SfProjectCopyText("/source_169b40d7fc28467f30037546","正式 Brief 的 openAuthoring 尚未完成"));
  if (settings.authoringSeatPlan) assertTtrpgOpenAuthoringSeatPlanCurrentV1({ plan: settings.authoringSeatPlan,
    seats: settings.wizard.seats, companionPolicy: authoring.companionPolicy });
  const templates = new Set(authoring.situationTemplates.map((item) => item.templateKey));
  if (authoring.openingSituationKeys.some((key) => !templates.has(key)))
    fail(new SfProjectCopyText("/source_d67e1f5e49382c8c1d5b6cdd","开局局势引用不存在"));
  if (authoring.factPolicy.some((item) => !item.authorConfirmed))
    fail(new SfProjectCopyText("/source_097bb9a017d1dda5b65f8892","正式 Brief 的事实候选尚未经作者确认"));
  const rulePack = parseRulePackV2(row.rulePack);
  if (typeof row.rulePackHash !== "string" || !HASH.test(row.rulePackHash))
    fail(new SfProjectCopyText("/source_f8ebd3e70e3aec91980eaa9a","RulePack V2 canonical hash 不一致"));
  const worldReference = parseWorldReferenceShape(row.worldReference);
  const planRow = object(row.sourcePlan, [
    "schema", "version", "productType", "productInstanceKey", "worldReference", "adapter",
    "requirements", "initialResourceKeys", "permission", "gatewayPolicy", "gatewayPolicyHash",
    "missingStrategy", "consultationContextManifests", "readiness", "createdAt", "planHash",
  ], "SourcePlan", ["sourcePurpose"]);
  parseWorldReferenceShape(planRow.worldReference);
  const sourcePlan = planRow as unknown as ProductSourcePlanV1;
  if (sourcePlan.schema !== 'storyforge.product-source-plan' || sourcePlan.version !== 1
    || sourcePlan.productType !== "ttrpg" || sourcePlan.adapter?.productType !== "ttrpg" ||
    !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(sourcePlan.productInstanceKey))
    fail(new SfProjectCopyText("/source_7dd9b2c711a1cb138a15b0a2","SourcePlan 不属于有效的 ttrpg production"));
  if (Object.prototype.hasOwnProperty.call(planRow, "sourcePurpose"))
    validateWorldSourcePurposeProofV1(planRow.sourcePurpose, sourcePlan.worldReference, "ttrpg");
  if (sourcePlan.readiness === "blocked" || !Array.isArray(sourcePlan.initialResourceKeys) || !sourcePlan.initialResourceKeys.length)
    fail(new SfProjectCopyText("/source_bb9d0d1b4fed73fb48624ba7","SourcePlan 尚未就绪"));
  if (worldReference.referenceHash !== sourcePlan.worldReference.referenceHash ||
    worldReference.localReleaseRecordId !== sourcePlan.worldReference.localReleaseRecordId)
    fail(new SfProjectCopyText("/source_14b64134739e6e362f62554b","WorldReference 与 SourcePlan 不一致"));
  return {
    schema: "storyforge.ttrpg-production-brief",
    version: 3,
    runFormat: "open",
    settingsRevision,
    settings,
    rulePack,
    rulePackHash: row.rulePackHash,
    worldReference,
    sourcePlan,
    ...(Object.prototype.hasOwnProperty.call(row, 'compatibleOpeningRevision') ? { compatibleOpeningRevision: parseTtrpgCompatibleOpeningRevision(row.compatibleOpeningRevision) } : {}),
  };
}

async function parseContent(input: unknown): Promise<TtrpgProductionBriefContentV3> {
  const content = parseTtrpgProductionBriefContentShapeV3(input);
  if (await hashProductProductionValueV2(content.rulePack) !== content.rulePackHash) fail(new SfProjectCopyText("/source_f8ebd3e70e3aec91980eaa9a","RulePack V2 canonical hash 不一致"));
  const worldReference = await validatePortableWorldReferenceV1(content.worldReference);
  const sourcePlan = await validateProductSourcePlanV1(content.sourcePlan);
  await validatePortableWorldReferenceV1(sourcePlan.worldReference);
  return { ...content, worldReference, sourcePlan };
}

/** Full immutable proof for plan/save/start boundaries; caller must still verify actual local source resources. */
export async function validateTtrpgProductionBriefContentV3(input: unknown): Promise<TtrpgProductionBriefContentV3> {
  return parseContent(input);
}

function portableContent(content: TtrpgProductionBriefContentV3): TtrpgProductionBriefContentV3 {
  return {
    ...content,
    worldReference: { ...content.worldReference, localReleaseRecordId: 0 },
    sourcePlan: {
      ...content.sourcePlan,
      worldReference: { ...content.sourcePlan.worldReference, localReleaseRecordId: 0 },
    },
  };
}

/** Build a reviewable snapshot; this function never manufactures start authorization. */
export async function createTtrpgProductionBriefContentV3(input: {
  settingsRevision: number;
  settings: TtrpgAuthoringSettingsV2;
  rulePack: RulePackV2;
  worldReference: WorldReferenceV1;
  sourcePlan: ProductSourcePlanV1;
  compatibleOpeningRevision?: TtrpgCompatibleOpeningRevision;
}): Promise<TtrpgProductionBriefContentV3> {
  const snapshot = structuredClone(input);
  const settings = parseTtrpgAuthoringSettingsV2(snapshot.settings);
  settings.wizard.savedRulePackId = null;
  const rulePack = parseRulePackV2(snapshot.rulePack);
  return parseContent({
    schema: "storyforge.ttrpg-production-brief",
    version: 3,
    runFormat: "open",
    settingsRevision: snapshot.settingsRevision,
    settings,
    rulePack,
    rulePackHash: await hashProductProductionValueV2(rulePack),
    worldReference: snapshot.worldReference,
    sourcePlan: snapshot.sourcePlan,
    ...(snapshot.compatibleOpeningRevision ? { compatibleOpeningRevision: snapshot.compatibleOpeningRevision } : {}),
  });
}

/** Excludes the confirmation itself to avoid a circular hash; includes every frozen goal. */
export async function hashTtrpgProductionBriefContentV3(input: TtrpgProductionBriefContentV3): Promise<string> {
  return hashProductProductionValueV2(portableContent(await parseContent(structuredClone(input))));
}

export async function parseTtrpgProductionBriefV3(input: unknown): Promise<TtrpgProductionBriefV3> {
  const raw = readJson(input);
  const row = object(raw, [...contentFields(raw), "startAuthorization"], "Brief V3");
  const { startAuthorization: rawAuthorization, ...rawContent } = row;
  const content = await parseContent(rawContent);
  const authRow = object(rawAuthorization, [
    "schema", "version", "productType", "productInstanceKey", "sourcePlanHash", "briefRevision",
    "briefContentHash", "authorStartRevision", "confirmedBy", "confirmedAt", "confirmationHash",
  ], "startAuthorization");
  integer(authRow.briefRevision, 1, new SfProjectCopyText("/source_a792eec7e6871bb37925beb8","Brief revision"));
  integer(authRow.authorStartRevision, 1, new SfProjectCopyText("/source_ae42e182173f1c0e11016e64","开始授权 revision"));
  integer(authRow.confirmedAt, 1, new SfProjectCopyText("/source_1a3d93c8f4c34bbb8e45df70","开始确认时间"));
  if (authRow.confirmedBy !== "author") fail(new SfProjectCopyText("/source_b5295880465e4f3ba971e546","必须由作者明确开始"));
  const startAuthorization = await validateConfirmedProductBriefV1({
    brief: authRow as unknown as ConfirmedProductBriefV1,
    sourcePlan: content.sourcePlan,
  });
  if (startAuthorization.briefContentHash !== await hashProductProductionValueV2(portableContent(content)))
    fail(new SfProjectCopyText("/source_2002ef99fede79a2a744d5d9","开始授权未绑定此 Brief 内容或 Settings revision 已 stale"));
  return { ...content, startAuthorization };
}

/** Attach only an existing confirmed production contract; does not authorize or start a run. */
export async function createTtrpgProductionBriefV3(input: {
  content: TtrpgProductionBriefContentV3;
  startAuthorization: ConfirmedProductBriefV1;
}): Promise<TtrpgProductionBriefV3> {
  return parseTtrpgProductionBriefV3({ ...input.content, startAuthorization: input.startAuthorization });
}
