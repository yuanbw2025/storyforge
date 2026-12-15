import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { parseProductInstructionLocaleV1 } from '../../i18n/product-production'
import { parseWorldSourcePurposeProofV1 } from '../world-engine/source-purpose-contract'
import { parseAvgAssemblyBrief, AVG_ASSEMBLY_GATE_IDS_V1 } from '../avg/assembly-contract'
import { assertAvgVisualProductionPolicyV2 } from '../avg/media-production-policy'
import { parseAvgStoredAssemblyBriefV3 } from '../avg/voice-assembly-storage'
import { assertAvgVoiceProductionPolicyV3 } from '../avg/voice-production-policy'
import { parseAvgSettingsForLegacyProduction } from '../avg/settings-v2'
import { parseAvgVisualPlanningBrief } from '../avg/visual-planning-brief-codec'
import { assertAvgVisualPlanningPolicyV5 } from '../avg/visual-planning-policy-v5'
import { assertAvgVisualPlanningPolicyV4 } from '../avg/visual-planning-policy'
import { parseAvgSoundPlanningBrief } from '../avg/sound-production-brief'
import { assertAvgSoundProductionPolicy } from '../avg/sound-production-policy'
import { parseAvgAudioProductionProcessingPlan } from '../avg/audio-production-contract'
import { assertAvgAudioProcessingBriefV1 } from '../avg/audio-production-brief'
import {chatVisualMediaProfileV1} from '../character-interaction/visual-intent'
import { parseChatAuthoringSettings } from '../character-interaction/authoring-contract'
import {parseChatMediaProductionDecisionV1} from '../character-interaction/media-selection'
import {parseChatRoleProfileSetV1} from '../character-interaction/role-profile'
import {parseChatSourceUnitSetV1} from '../character-interaction/source-unit-authorization'
import type {
  TextAdventureContentRevisionV1,
  TtrpgOpenContentRevisionV1,
  TextOpenWorldContentRevisionV1,
  ProductConsultationBudgetV1,
  ProductProductionBlockerResolutionV1,
  ProductProductionBriefV3,
  ProductProductionBudgetV3,
  ProductProductionCommandV1,
  ProductProductionCompletionContractV1,
  ProductProductionExternalDataPolicyV1,
  ProductProductionFallbackPolicyV1,
  ProductProductionMediaProfileV1,
  ProductProductionScaleV1,
  ProductTaskBudgetReservationV1,
  ProductEvolutionAffectedLaneV1,
  ProductEvolutionBaseV1,
  ProductEvolutionImpactV1,
  ProductStartingPointV1,
  ProviderCapabilityRequirementV1,
} from '../types'
import { PRODUCT_MEDIA_KINDS, PRODUCT_PRODUCTION_COMMAND_TYPES, PRODUCTION_PRODUCT_KINDS_V1 } from '../types'
import { isSha256Hash, canonicalProductProductionJsonV2 } from './hash'
import { parseProductRuntimePackageV1, parseProductWorldSourceSelection } from './runtime-package'
import { parseTtrpgProductionBriefV2 } from '../ttrpg/production-brief'
import { parseTtrpgProductionBriefContentShapeV3 } from '../ttrpg/production-brief-v3'
import { parseAiTownProductionBriefV1 } from '../ai-town/contracts'
import { parseTextAdventureProductionBriefV1 } from '../adventure/production-brief'
import {
  parseTextOpenWorldCreatorBriefV1,
  parseTextOpenWorldCreatorSourceLocatorV1,
} from '../open-world/creator-brief-persistence'

const STABLE_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

/** One frozen task accounting policy for dispatch, producer proof and recovery.
 * This delta never enlarges the author-approved aggregate Build budget. Keep
 * measured usage unchanged in candidates, receipts and the lifetime ledger. */
export function productProductionTaskUsageBudgetViolationsV1(
  usage: Omit<ProductTaskBudgetReservationV1, 'maximumCostUsd'> & { costUsd: number | null },
  reservation: ProductTaskBudgetReservationV1,
): string[] {
  const integerFields = ['modelCalls', 'inputTokens', 'outputTokens', 'mediaCalls', 'durationMs', 'storageBytes'] as const
  if (integerFields.some(field => !Number.isSafeInteger(usage[field]) || usage[field] < 0)
    || usage.costUsd != null && (!Number.isFinite(usage.costUsd) || usage.costUsd < 0)) return ['usage-invalid']
  return [
    ['modelCalls', usage.modelCalls, reservation.modelCalls],
    ['mediaCalls', usage.mediaCalls, reservation.mediaCalls],
    ['durationMs', usage.durationMs, reservation.durationMs],
    ['storageBytes', usage.storageBytes, reservation.storageBytes],
    ...(reservation.maximumCostUsd == null ? [] : [['costUsd', usage.costUsd ?? 0, reservation.maximumCostUsd] as const]),
  ].filter(([, actual, maximum]) => actual > maximum)
    .map(([field, actual, maximum]) => `${field}=${actual}/${maximum}`)
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_957c99e5e70670bb0e93c1af", `[product-production-contract] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const expected = new Set(keys)
  const actual = Object.keys(value)
  const unknown = actual.filter(key => !expected.has(key))
  const missing = keys.filter(key => !Object.prototype.hasOwnProperty.call(value, key))
  if (unknown.length || missing.length) fail(((sfDetailP02,sfDetailP1,sfDetailP2)=>new SfProjectCopyText("/source_368eef7ecfaf43c97843cdcb",`${sfDetailP02} 字段不精确 unknown=${sfDetailP1} missing=${sfDetailP2}`,{p0:sfDetailP02,p1:sfDetailP1,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(unknown.join(',')),sfCopyParameter(missing.join(','))))
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 10_000): string {
  if (typeof value !== 'string') fail(((sfDetailP03)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP03} 必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const normalized = value.trim().normalize('NFC')
  if (!normalized || normalized.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_cf7a17e1a1147277c73b3e4b",`${sfDetailP04} 为空或过长`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return normalized
}

function stableKey(value: unknown, label: string | SfProjectCopyFragment): string {
  const parsed = text(value, label, 200)
  if (!STABLE_KEY.test(parsed)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP05} 不是稳定 key`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return parsed
}

function finite(value: unknown, label: string | SfProjectCopyFragment, maximum: number, integer = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > maximum
    || (integer && !Number.isInteger(value))) fail(((sfDetailP06)=>new SfProjectCopyText("/source_5777b60ebcd7a3db65d896f2",`${sfDetailP06} 数值无效`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value
}

function positiveId(value: unknown, label: string | SfProjectCopyFragment): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) fail(((sfDetailP07)=>new SfProjectCopyText("/source_297411e126a7e0d1e12ac064",`${sfDetailP07} 必须是正整数`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return value
}

function nullableCost(value: unknown, label: string | SfProjectCopyFragment): number | null {
  return value === null ? null : finite(value, label, 1_000_000)
}

function boolean(value: unknown, label: string | SfProjectCopyFragment): boolean {
  if (typeof value !== 'boolean') fail(((sfDetailP08)=>new SfProjectCopyText("/source_ffcc1906c85709f3851d8e6c",`${sfDetailP08} 必须是 boolean`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return value
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP09)=>new SfProjectCopyText("/source_4cf67ba1216c2dd752c87a4f",`${sfDetailP09} 枚举无效`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return value as T
}

function stringArray(value: unknown, label: string | SfProjectCopyFragment, maximumItems = 100, stable = false): string[] {
  if (!Array.isArray(value) || value.length > maximumItems) fail(((sfDetailP010)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP010} 必须是有界数组`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  const result = value.map((item, index) => stable ? stableKey(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])) : text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 2000))
  if (new Set(result).size !== result.length) fail(((sfDetailP011)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP011} 不允许重复`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  return result
}

function parseStartingPoint(value: unknown): ProductStartingPointV1 {
  const row = record(value, 'source.startingPoint')
  exactKeys(row, ['kind', 'title', 'summary', 'sourceRefs', 'protagonistRefs', 'openingConflict'], 'source.startingPoint')
  return {
    kind: enumValue(row.kind, ['mainline', 'branch', 'character', 'history', 'custom'], 'startingPoint.kind'),
    title: text(row.title, 'startingPoint.title', 300),
    summary: text(row.summary, 'startingPoint.summary', 4000),
    sourceRefs: stringArray(row.sourceRefs, 'startingPoint.sourceRefs', 100, true),
    protagonistRefs: stringArray(row.protagonistRefs, 'startingPoint.protagonistRefs', 50, true),
    openingConflict: text(row.openingConflict, 'startingPoint.openingConflict', 4000),
  }
}

function parseScale(value: unknown): ProductProductionScaleV1 {
  const row = record(value, 'scale')
  exactKeys(row, ['scope', 'targetPlayMinutes', 'targetWordCount', 'targetEndingCount'], 'scale')
  return {
    scope: enumValue(row.scope, ['scene', 'short-arc', 'chapter', 'multi-chapter', 'campaign'], 'scale.scope'),
    targetPlayMinutes: finite(row.targetPlayMinutes, 'scale.targetPlayMinutes', 100_000, true),
    targetWordCount: finite(row.targetWordCount, 'scale.targetWordCount', 20_000_000, true),
    targetEndingCount: finite(row.targetEndingCount, 'scale.targetEndingCount', 1000, true),
  }
}

function parseMedia(value: unknown): ProductProductionMediaProfileV1 {
  const row = record(value, 'media')
  exactKeys(row, ['visualLevel', 'audioLevel', 'imageCount', 'musicTrackCount', 'sfxCount', 'voiceLineCount', 'requiredMediaKinds'], 'media')
  const requiredMediaKinds = stringArray(row.requiredMediaKinds, 'media.requiredMediaKinds', PRODUCT_MEDIA_KINDS.length) as ProductProductionMediaProfileV1['requiredMediaKinds']
  if (requiredMediaKinds.some(kind => !PRODUCT_MEDIA_KINDS.includes(kind))) fail(new SfProjectCopyText("/source_29e6dcd08747d9af4afb55e6",'media.requiredMediaKinds 枚举无效'))
  return {
    visualLevel: enumValue(row.visualLevel, ['none', 'key-scenes', 'illustrated'], 'media.visualLevel'),
    audioLevel: enumValue(row.audioLevel, ['none', 'music-sfx', 'full'], 'media.audioLevel'),
    imageCount: finite(row.imageCount, 'media.imageCount', 10_000, true),
    musicTrackCount: finite(row.musicTrackCount, 'media.musicTrackCount', 1000, true),
    sfxCount: finite(row.sfxCount, 'media.sfxCount', 10_000, true),
    voiceLineCount: finite(row.voiceLineCount, 'media.voiceLineCount', 1_000_000, true),
    requiredMediaKinds,
  }
}

function parseConsultationBudget(value: unknown, label: string | SfProjectCopyFragment): ProductConsultationBudgetV1 {
  const row = record(value, label)
  exactKeys(row, ['maximumModelCalls', 'maximumInputTokens', 'maximumOutputTokens', 'maximumCostUsd'], label)
  return {
    maximumModelCalls: finite(row.maximumModelCalls, sfCopyPath(["",".maximumModelCalls"],[sfCopyParameter(label)]), 100_000, true),
    maximumInputTokens: finite(row.maximumInputTokens, sfCopyPath(["",".maximumInputTokens"],[sfCopyParameter(label)]), Number.MAX_SAFE_INTEGER, true),
    maximumOutputTokens: finite(row.maximumOutputTokens, sfCopyPath(["",".maximumOutputTokens"],[sfCopyParameter(label)]), Number.MAX_SAFE_INTEGER, true),
    maximumCostUsd: nullableCost(row.maximumCostUsd, sfCopyPath(["",".maximumCostUsd"],[sfCopyParameter(label)])),
  }
}

function parseProductionBudget(value: unknown): ProductProductionBudgetV3 {
  const row = record(value, 'productionBudget')
  exactKeys(row, [
    'maximumModelCalls', 'maximumInputTokens', 'maximumOutputTokens', 'maximumCostUsd',
    'maximumMediaCalls', 'maximumDurationMs', 'maximumStorageBytes',
  ], 'productionBudget')
  return {
    ...parseConsultationBudget({
      maximumModelCalls: row.maximumModelCalls, maximumInputTokens: row.maximumInputTokens,
      maximumOutputTokens: row.maximumOutputTokens, maximumCostUsd: row.maximumCostUsd,
    }, 'productionBudget.base'),
    maximumMediaCalls: finite(row.maximumMediaCalls, 'productionBudget.maximumMediaCalls', 100_000, true),
    maximumDurationMs: finite(row.maximumDurationMs, 'productionBudget.maximumDurationMs', 31_536_000_000, true),
    maximumStorageBytes: finite(row.maximumStorageBytes, 'productionBudget.maximumStorageBytes', 1_000_000_000_000, true),
  }
}

function parseCapability(value: unknown, index: number): ProviderCapabilityRequirementV1 {
  const row = record(value, `capabilityRequirements[${index}]`)
  exactKeys(row, [
    'requirementKey', 'mediaClass', 'operation', 'adapterFamily', 'minimumCapabilityVersion',
    'allowedDataClasses', 'maximumRequestCost', 'maximumTotalCost', 'rightsPolicyVersion',
    'capabilityHash', 'required',
  ], `capabilityRequirements[${index}]`)
  if (!isSha256Hash(row.capabilityHash)) fail(((sfDetailP012)=>new SfProjectCopyText("/source_f2e6e2b997a910a703974a0b",`capabilityRequirements[${sfDetailP012}].capabilityHash 无效`,{p0:sfDetailP012}))(sfCopyParameter(index)))
  return {
    requirementKey: stableKey(row.requirementKey, `capabilityRequirements[${index}].requirementKey`),
    mediaClass: enumValue(row.mediaClass, ['text', 'image', 'music', 'sfx', 'voice', 'transcode'], `capabilityRequirements[${index}].mediaClass`),
    operation: stableKey(row.operation, `capabilityRequirements[${index}].operation`),
    adapterFamily: stableKey(row.adapterFamily, `capabilityRequirements[${index}].adapterFamily`),
    minimumCapabilityVersion: text(row.minimumCapabilityVersion, `capabilityRequirements[${index}].minimumCapabilityVersion`, 100),
    allowedDataClasses: stringArray(row.allowedDataClasses, `capabilityRequirements[${index}].allowedDataClasses`, 100, true),
    maximumRequestCost: nullableCost(row.maximumRequestCost, `capabilityRequirements[${index}].maximumRequestCost`),
    maximumTotalCost: nullableCost(row.maximumTotalCost, `capabilityRequirements[${index}].maximumTotalCost`),
    rightsPolicyVersion: stableKey(row.rightsPolicyVersion, `capabilityRequirements[${index}].rightsPolicyVersion`),
    capabilityHash: row.capabilityHash,
    required: boolean(row.required, `capabilityRequirements[${index}].required`),
  }
}

function parseExternalDataPolicy(value: unknown): ProductProductionExternalDataPolicyV1 {
  const row = record(value, 'externalDataPolicy')
  exactKeys(row, ['allowedDataClasses', 'forbiddenDataClasses', 'allowReferenceImages', 'allowVoiceScripts'], 'externalDataPolicy')
  const allowedDataClasses = stringArray(row.allowedDataClasses, 'externalDataPolicy.allowedDataClasses', 100, true)
  const forbiddenDataClasses = stringArray(row.forbiddenDataClasses, 'externalDataPolicy.forbiddenDataClasses', 100, true)
  if (allowedDataClasses.some(item => forbiddenDataClasses.includes(item))) fail(new SfProjectCopyText("/source_7d519f0a0f63a94ddb6c5b5f",'externalDataPolicy 允许与禁止类别冲突'))
  return {
    allowedDataClasses, forbiddenDataClasses,
    allowReferenceImages: boolean(row.allowReferenceImages, 'externalDataPolicy.allowReferenceImages'),
    allowVoiceScripts: boolean(row.allowVoiceScripts, 'externalDataPolicy.allowVoiceScripts'),
  }
}

function parseFallbackPolicy(value: unknown): ProductProductionFallbackPolicyV1 {
  const row = record(value, 'fallbackPolicy')
  exactKeys(row, ['allowTextOnly', 'allowExistingProjectMedia', 'allowProceduralAudio', 'onRequiredCapabilityMissing'], 'fallbackPolicy')
  return {
    allowTextOnly: boolean(row.allowTextOnly, 'fallbackPolicy.allowTextOnly'),
    allowExistingProjectMedia: boolean(row.allowExistingProjectMedia, 'fallbackPolicy.allowExistingProjectMedia'),
    allowProceduralAudio: boolean(row.allowProceduralAudio, 'fallbackPolicy.allowProceduralAudio'),
    onRequiredCapabilityMissing: enumValue(row.onRequiredCapabilityMissing, ['pause', 'fail'], 'fallbackPolicy.onRequiredCapabilityMissing'),
  }
}

function parseCompletionContract(value: unknown): ProductProductionCompletionContractV1 {
  const row = record(value, 'completionContract')
  exactKeys(row, ['requiresPlayablePreview', 'requiredGateIds', 'minimumMediaCoverage', 'allowSoftWaivers'], 'completionContract')
  return {
    requiresPlayablePreview: boolean(row.requiresPlayablePreview, 'completionContract.requiresPlayablePreview'),
    requiredGateIds: stringArray(row.requiredGateIds, 'completionContract.requiredGateIds', 100, true),
    minimumMediaCoverage: finite(row.minimumMediaCoverage, 'completionContract.minimumMediaCoverage', 1),
    allowSoftWaivers: boolean(row.allowSoftWaivers, 'completionContract.allowSoftWaivers'),
  }
}

function parseEvolutionBase(value: unknown, label: string | SfProjectCopyFragment): ProductEvolutionBaseV1 {
  const base = record(value, label)
  if (base.kind === 'build') {
    exactKeys(base, ['kind', 'buildNumber', 'manifestHash'], label)
    if (!isSha256Hash(base.manifestHash)) fail(((sfDetailP013)=>new SfProjectCopyText("/source_f13a9d881a3e6d7551473a64",`${sfDetailP013}.manifestHash 无效`,{p0:sfDetailP013}))(sfCopyParameter(label)))
    return { kind: 'build', buildNumber: positiveId(base.buildNumber, sfCopyPath(["",".buildNumber"],[sfCopyParameter(label)])), manifestHash: base.manifestHash }
  }
  if (base.kind === 'recovery-build') {
    exactKeys(base, ['kind', 'buildNumber', 'briefHash', 'planHash', 'controlEpoch'], label)
    if (!isSha256Hash(base.briefHash) || !isSha256Hash(base.planHash)) fail(((sfDetailP014)=>new SfProjectCopyText("/source_3d87b1f625071f11915e9dc6",`${sfDetailP014} recovery hash 无效`,{p0:sfDetailP014}))(sfCopyParameter(label)))
    return {
      kind: 'recovery-build',
      buildNumber: positiveId(base.buildNumber, sfCopyPath(["",".buildNumber"],[sfCopyParameter(label)])),
      briefHash: base.briefHash,
      planHash: base.planHash,
      controlEpoch: finite(base.controlEpoch, sfCopyPath(["",".controlEpoch"],[sfCopyParameter(label)]), Number.MAX_SAFE_INTEGER, true),
    }
  }
  exactKeys(base, ['kind', 'productReleaseId', 'contentHash'], label)
  if (base.kind !== 'release' || !isSha256Hash(base.contentHash)) fail(((sfDetailP015)=>new SfProjectCopyText("/source_daa4e2d52b42797e560142ae",`${sfDetailP015} release 无效`,{p0:sfDetailP015}))(sfCopyParameter(label)))
  return { kind: 'release', productReleaseId: positiveId(base.productReleaseId, sfCopyPath(["",".productReleaseId"],[sfCopyParameter(label)])), contentHash: base.contentHash }
}

const EVOLUTION_LANES: readonly ProductEvolutionAffectedLaneV1[] = [
  'content', 'product', 'visual', 'audio', 'runtime', 'world-source', 'production-budget', 'execution-plan',
]

function parseEvolutionImpact(value: unknown): ProductEvolutionImpactV1 {
  const row = record(value, 'evolution')
  exactKeys(row, ['schema', 'version', 'base', 'userGoal', 'affectedLanes'], 'evolution')
  if (row.schema !== 'storyforge.product-evolution-impact' || row.version !== 1) fail(new SfProjectCopyText("/source_de19bda71e497b2ac22a310f",'evolution schema/version 无效'))
  const affectedLanes = stringArray(row.affectedLanes, 'evolution.affectedLanes', EVOLUTION_LANES.length, true)
    .map((lane, index) => enumValue(lane, EVOLUTION_LANES, `evolution.affectedLanes[${index}]`))
  if (!affectedLanes.length) fail(new SfProjectCopyText("/source_5524c4f85918686cae99a44d",'evolution.affectedLanes 不能为空'))
  return {
    schema: 'storyforge.product-evolution-impact', version: 1,
    base: parseEvolutionBase(row.base, 'evolution.base'),
    userGoal: text(row.userGoal, 'evolution.userGoal', 2000), affectedLanes,
  }
}

export function parseProductProductionBriefV3(value: unknown): ProductProductionBriefV3 {
  let candidate = value
  if (typeof candidate === 'string') {
    try { candidate = JSON.parse(candidate) } catch { fail(new SfProjectCopyText("/source_4117ca4c38347ecc19dcf64b",'brief 不是合法 JSON')) }
  }
  const row = record(candidate, 'brief')
  exactKeys(row, [
    'schema', 'version', 'source', 'intent', 'scale', 'media', 'consultationBudget',
    'productionBudget', 'qualityProfile', 'capabilityRequirements', 'externalDataPolicy',
    'fallbackPolicy', 'completionContract', 'unresolvedDecisionKeys',
    ...(Object.prototype.hasOwnProperty.call(row, 'instructionLocale') ? ['instructionLocale'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'characterChat') ? ['characterChat'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'characterChatProfiles') ? ['characterChatProfiles'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'characterChatSourceUnits') ? ['characterChatSourceUnits'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'avg') ? ['avg'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'avgRevision') ? ['avgRevision'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'avgAssembly') ? ['avgAssembly'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'avgVisualPlanning') ? ['avgVisualPlanning'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'avgSoundPlanning') ? ['avgSoundPlanning'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'avgAudioProcessing') ? ['avgAudioProcessing'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'ttrpg') ? ['ttrpg'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'ttrpgOpen') ? ['ttrpgOpen'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'aiTown') ? ['aiTown'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'textAdventure') ? ['textAdventure'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'authorConfirmations') ? ['authorConfirmations'] : []),
    ...(Object.prototype.hasOwnProperty.call(row, 'evolution') ? ['evolution'] : []),
  ], 'brief')
  if (row.schema !== 'storyforge.product-production-brief' || row.version !== 3) fail(new SfProjectCopyText("/source_a9299a056d75d1354da07424",'brief schema/version 无效'))
  const source = record(row.source, 'source')
  const hasSourcePurpose = Object.prototype.hasOwnProperty.call(source, 'sourcePurpose')
  exactKeys(source, ['worldReleaseId', 'worldContentHash', 'selection', 'startingPoint',
    ...(hasSourcePurpose ? ['sourcePurpose'] : [])], 'source')
  if (!isSha256Hash(source.worldContentHash)) fail(new SfProjectCopyText("/source_0d6daebe9d9abf4336da0d16",'source.worldContentHash 无效'))
  const selection = parseProductWorldSourceSelection(source.selection)

  const intent = record(row.intent, 'intent')
  exactKeys(intent, [
    'productType', 'playerRole', 'protagonistRefs', 'openingSituation', 'coreExperience',
    'requiredFacts', 'forbiddenChanges', 'contentBoundaries', 'tone',
  ], 'intent')
  const productType = enumValue(intent.productType, PRODUCTION_PRODUCT_KINDS_V1, 'intent.productType')
  const sourcePurpose = hasSourcePurpose ? parseWorldSourcePurposeProofV1(source.sourcePurpose) : undefined
  if (sourcePurpose && (sourcePurpose.purpose !== productType ||
    sourcePurpose.selectedRelease.releaseHash !== source.worldContentHash)) fail(new SfProjectCopyText("/source_21df2932a79f059d52317ac1",'sourcePurpose 与产品或版本不一致'))
  if (productType !== selection.productType) fail(new SfProjectCopyText("/source_393a1707edfaf840daddc35d",'intent.productType 与 selection 不一致'))
  if (!Array.isArray(row.capabilityRequirements) || row.capabilityRequirements.length > 100) fail(new SfProjectCopyText("/source_2507bd814b7a401d2117423a",'capabilityRequirements 必须是有界数组'))
  const capabilityRequirements = row.capabilityRequirements.map(parseCapability)
  if (new Set(capabilityRequirements.map(item => item.requirementKey)).size !== capabilityRequirements.length) fail(new SfProjectCopyText("/source_392f265ed587bb1f94cdc684",'capability requirementKey 重复'))

  if (row.characterChat && productType !== 'character-interaction') fail(new SfProjectCopyText("/source_4908203d9a1ca80278d82cf9",'角色聊天设置不能用于其他产品'))
  if (row.characterChatProfiles !== undefined && (productType !== 'character-interaction' || !row.characterChat || parseChatAuthoringSettings(row.characterChat).version === 1)) fail(new SfProjectCopyText("/source_9f43fc44c8c54e22e2b6ac70",'人物整理仅适用于带完整来源的角色聊天'))
  if (row.characterChatSourceUnits !== undefined && (productType !== 'character-interaction' || !row.characterChat || parseChatAuthoringSettings(row.characterChat).version !== 3)) fail(new SfProjectCopyText("/source_3fb2610002a30395c44dbba8",'逐项事实仅适用于实验角色聊天方案'))
  if (row.avg && productType !== 'avg') fail(new SfProjectCopyText("/source_5fd12315ecb361ac1f03ac7c",'AVG 设置只能用于 AVG'))
  let avgRevision: ProductProductionBriefV3['avgRevision']
  if (row.avgRevision != null) {
    const revision = record(row.avgRevision, 'avgRevision')
    exactKeys(revision, ['version','basePackageHash','runtimePackage'], 'avgRevision')
    if (productType !== 'avg' || revision.version !== 1 || !isSha256Hash(revision.basePackageHash)) fail(new SfProjectCopyText("/source_e0719a92a0e333d0631009db",'AVG 修订身份无效'))
    const runtimePackage = parseProductRuntimePackageV1(revision.runtimePackage)
    if (runtimePackage.productType !== 'avg' || runtimePackage.sourceWorld.contentHash !== source.worldContentHash || canonicalProductProductionJsonV2(runtimePackage.sourceWorld.selection)!==canonicalProductProductionJsonV2(selection)) fail(new SfProjectCopyText("/source_f49e500e9fefd2e89c04f411",'AVG 修订不得替换冻结来源'))
    avgRevision = { version: 1, basePackageHash: revision.basePackageHash, runtimePackage }
  }
  const parsed: ProductProductionBriefV3 = {
    ...(avgRevision ? { avgRevision } : {}),
    ...(Object.prototype.hasOwnProperty.call(row, 'avgAssembly') ? { avgAssembly: parseAvgAssemblyBrief(row.avgAssembly) } : {}),
    ...(Object.prototype.hasOwnProperty.call(row, 'avgVisualPlanning') ? { avgVisualPlanning: parseAvgVisualPlanningBrief(row.avgVisualPlanning) } : {}),
    ...(Object.prototype.hasOwnProperty.call(row, 'avgSoundPlanning') ? { avgSoundPlanning: parseAvgSoundPlanningBrief(row.avgSoundPlanning) } : {}),
    ...(Object.prototype.hasOwnProperty.call(row, 'avgAudioProcessing') ? { avgAudioProcessing: parseAvgAudioProductionProcessingPlan(row.avgAudioProcessing) } : {}),
    ...(row.avg ? { avg: parseAvgSettingsForLegacyProduction(row.avg) } : {}),
    ...(row.characterChat ? { characterChat: parseChatAuthoringSettings(row.characterChat) } : {}),
    ...(row.characterChatProfiles !== undefined ? {characterChatProfiles: parseChatRoleProfileSetV1(row.characterChatProfiles)} : {}),
    ...(row.characterChatSourceUnits !== undefined ? {characterChatSourceUnits: parseChatSourceUnitSetV1(row.characterChatSourceUnits)} : {}),
    schema: 'storyforge.product-production-brief', version: 3,
    ...(Object.prototype.hasOwnProperty.call(row, 'instructionLocale') ? { instructionLocale: parseProductInstructionLocaleV1(row.instructionLocale) } : {}),
    source: {
      worldReleaseId: positiveId(source.worldReleaseId, 'source.worldReleaseId'),
      worldContentHash: source.worldContentHash,
      ...(sourcePurpose ? { sourcePurpose } : {}),
      selection,
      startingPoint: parseStartingPoint(source.startingPoint),
    },
    intent: {
      productType,
      playerRole: text(intent.playerRole, 'intent.playerRole', 1000),
      protagonistRefs: stringArray(intent.protagonistRefs, 'intent.protagonistRefs', 50, true),
      openingSituation: text(intent.openingSituation, 'intent.openingSituation', 5000),
      coreExperience: stringArray(intent.coreExperience, 'intent.coreExperience', 50),
      requiredFacts: stringArray(intent.requiredFacts, 'intent.requiredFacts', 200),
      forbiddenChanges: stringArray(intent.forbiddenChanges, 'intent.forbiddenChanges', 200),
      contentBoundaries: stringArray(intent.contentBoundaries, 'intent.contentBoundaries', 200),
      tone: stringArray(intent.tone, 'intent.tone', 50),
    },
    scale: parseScale(row.scale), media: parseMedia(row.media),
    consultationBudget: parseConsultationBudget(row.consultationBudget, 'consultationBudget'),
    productionBudget: parseProductionBudget(row.productionBudget),
    qualityProfile: enumValue(row.qualityProfile, ['prototype', 'internal', 'commercial-candidate'], 'qualityProfile'),
    capabilityRequirements, externalDataPolicy: parseExternalDataPolicy(row.externalDataPolicy),
    fallbackPolicy: parseFallbackPolicy(row.fallbackPolicy),
    completionContract: parseCompletionContract(row.completionContract),
    unresolvedDecisionKeys: stringArray(row.unresolvedDecisionKeys, 'unresolvedDecisionKeys', 100, true),
    ...(Object.prototype.hasOwnProperty.call(row, 'ttrpg')
      ? { ttrpg: parseTtrpgProductionBriefV2(row.ttrpg) }
      : {}),
    ...(Object.prototype.hasOwnProperty.call(row, 'ttrpgOpen')
      ? { ttrpgOpen: parseTtrpgProductionBriefContentShapeV3(row.ttrpgOpen) }
      : {}),
    ...(Object.prototype.hasOwnProperty.call(row, 'aiTown')
      ? { aiTown: parseAiTownProductionBriefV1(row.aiTown) }
      : {}),
    ...(Object.prototype.hasOwnProperty.call(row, 'textAdventure')
      ? { textAdventure: parseTextAdventureProductionBriefV1(row.textAdventure) }
      : {}),
    ...(Object.prototype.hasOwnProperty.call(row, 'authorConfirmations')
      ? { authorConfirmations: (() => {
        const confirmations = record(row.authorConfirmations, 'authorConfirmations')
        exactKeys(confirmations, ['ttrpgDefaultRuleMappings'], 'authorConfirmations')
        return {
          ttrpgDefaultRuleMappings: boolean(
            confirmations.ttrpgDefaultRuleMappings,
            'authorConfirmations.ttrpgDefaultRuleMappings',
          ),
        }
      })() }
      : {}),
    ...(Object.prototype.hasOwnProperty.call(row, 'evolution')
      ? { evolution: parseEvolutionImpact(row.evolution) }
      : {}),
  }
  assertAvgAudioProcessingBriefV1(parsed)
  if (parsed.avgSoundPlanning) assertAvgSoundProductionPolicy(parsed)
  if (parsed.avgVisualPlanning) {
    if(parsed.avgVisualPlanning.version===5)assertAvgVisualPlanningPolicyV5(parsed)
    else assertAvgVisualPlanningPolicyV4(parsed)
  }
  if (parsed.avgAssembly?.version === 2) assertAvgVisualProductionPolicyV2(parsed)
  if (parsed.avgAssembly?.version === 3) {
    const { assembly } = parseAvgStoredAssemblyBriefV3(parsed.avgAssembly)
    assertAvgVoiceProductionPolicyV3({ ...parsed, avgAssembly: assembly })
  }
  if (parsed.avgAssembly?.version === 1 && (productType !== 'avg' || parsed.avgRevision || parsed.qualityProfile === 'commercial-candidate'
    || parsed.capabilityRequirements.length || parsed.productionBudget.maximumModelCalls !== 0 || parsed.productionBudget.maximumMediaCalls !== 0
    || parsed.productionBudget.maximumOutputTokens !== 0 || parsed.productionBudget.maximumCostUsd !== 0
    || canonicalProductProductionJsonV2([...parsed.completionContract.requiredGateIds].sort()) !== canonicalProductProductionJsonV2([...AVG_ASSEMBLY_GATE_IDS_V1].sort()))) {
    fail(new SfProjectCopyText("/source_4e57eed3c5fc750334792bd0",'AVG 作者组装必须使用独立零 Provider 预算、准确技术门与 prototype/internal 质量边界'))
  }
  if (productType === 'character-interaction' && (parsed.media.imageCount > 0 || parsed.media.visualLevel !== 'none')) {
    const expected = chatVisualMediaProfileV1(parsed.characterChat, parsed.media.visualLevel)
    const imageRequirements = parsed.capabilityRequirements.filter(item => item.mediaClass === 'image')
    if (parsed.media.imageCount !== expected.imageCount
      || canonicalProductProductionJsonV2([...parsed.media.requiredMediaKinds].sort()) !== canonicalProductProductionJsonV2([...expected.requiredMediaKinds].sort())
      || parsed.media.audioLevel !== 'none' || parsed.media.musicTrackCount + parsed.media.sfxCount + parsed.media.voiceLineCount !== 0
      || imageRequirements.length !== 1 || imageRequirements[0].requirementKey !== 'media.visual' || !imageRequirements[0].required
      || canonicalProductProductionJsonV2(imageRequirements[0].allowedDataClasses) !== '["author-intent"]'
      || !parsed.externalDataPolicy.allowedDataClasses.includes('author-intent')
      || parsed.externalDataPolicy.forbiddenDataClasses.includes('author-intent')) fail(new SfProjectCopyText("/source_2ea4f1af6e8632d02222241d",'角色聊天图片必须对应明确的画面数量、类型与作者输入授权'))
  }
  if (parsed.intent.protagonistRefs.some(ref => !parsed.source.startingPoint.protagonistRefs.includes(ref))) {
    fail(new SfProjectCopyText("/source_4db1c979cc6df7d974434baa",'intent.protagonistRefs 必须来自 startingPoint 候选'))
  }
  if ((parsed.intent.productType === 'ttrpg') !== (parsed.ttrpg != null || parsed.ttrpgOpen != null)
    || (parsed.ttrpg != null && parsed.ttrpgOpen != null)) {
    fail(new SfProjectCopyText("/source_0fdc5b0800e7089e4c6f6446",'ttrpg 产品必须且只能绑定一个 scripted/open 制作契约'))
  }
  if (parsed.ttrpgOpen) {
    const open = parsed.ttrpgOpen
    if (open.worldReference.localReleaseRecordId !== parsed.source.worldReleaseId
      || open.worldReference.releaseHash !== parsed.source.worldContentHash
      || open.worldReference.referenceHash !== parsed.source.selection.worldReferenceHash
      || open.sourcePlan.productType !== parsed.intent.productType
      || open.settings.openingSituation !== parsed.intent.openingSituation
      || open.settings.playerRole !== parsed.intent.playerRole
      || parsed.scale.targetEndingCount !== 0) {
      fail(new SfProjectCopyText("/source_b9ac887bae7cb2f8236c597d",'open 跑团方向/来源与共同制作合同不一致，不能伪造结局下限'))
    }
  }
  if ((parsed.intent.productType === 'ai-town') !== (parsed.aiTown != null)) {
    fail(new SfProjectCopyText("/source_2cd046b07c1191db855a2674",'ai-town 产品与 AiTownProductionBriefV1 不闭合'))
  }
  if (parsed.aiTown) {
    const townSource = parsed.aiTown.sourceSelection
    if (townSource.worldReleaseId !== parsed.source.worldReleaseId
      || townSource.worldContentHash !== parsed.source.worldContentHash
      || townSource.worldReferenceHash !== parsed.source.selection.worldReferenceHash) {
      fail(new SfProjectCopyText("/source_3429dfece0e18f746710eb5f",'AI 小镇专属来源与产品冻结来源不一致'))
    }
    const selected = new Set(parsed.source.selection.resourceKeys)
    const relationKeys = new Set(townSource.relationSubgraphResourceKeys)
    const explicitKeys = [
      ...townSource.endingResourceKeys, ...townSource.residentResourceKeys,
      ...townSource.locationResourceKeys, ...townSource.ruleAndLoreResourceKeys,
      ...townSource.artifactResourceKeys,
    ]
    if (explicitKeys.some(key => !selected.has(key))) fail(new SfProjectCopyText("/source_c98fe64cb843bda278647d8a",'AI 小镇显式来源超出产品冻结选择'))
    if ([...selected].some(key => !townSource.dependencyClosureResourceKeys.includes(key))
      || townSource.dependencyClosureResourceKeys.some(key => !selected.has(key) && !relationKeys.has(key))) {
      fail(new SfProjectCopyText("/source_da9d1db516ff22d71be9f03c",'AI 小镇来源闭包与产品冻结选择/关系子图不一致'))
    }
    if (!parsed.aiTown.authorConfirmed && !parsed.unresolvedDecisionKeys.includes('ai-town-author-confirmation')) {
      fail(new SfProjectCopyText("/source_cb472958d00e0289b71ae793",'AI 小镇未确认状态必须登记 unresolved decision'))
    }
  }
  if ((parsed.intent.productType === 'text-adventure') !== (parsed.textAdventure != null)) {
    fail(new SfProjectCopyText("/source_e3eeef56d959348bfcffcd47",'text-adventure 产品与 TextAdventureProductionBriefV1 不闭合'))
  }
  if (parsed.textAdventure) {
    if (parsed.scale.targetPlayMinutes > 120 || ['multi-chapter', 'campaign'].includes(parsed.scale.scope)) {
      fail(new SfProjectCopyText("/source_82bea79cd16a8166df9e599c",'文字冒险第一阶段只允许 15–120 分钟的有限篇幅'))
    }
    if (parsed.textAdventure.narrative.targetEndingCount !== parsed.scale.targetEndingCount) {
      fail(new SfProjectCopyText("/source_d9216f81a8a48ed3d156f8a0",'文字冒险结局目标与通用规模不一致'))
    }
    const confirmationUnresolved = parsed.unresolvedDecisionKeys.includes('text-adventure-boundary-confirmation')
    if (confirmationUnresolved === Object.values(parsed.textAdventure.confirmations).every(Boolean)) {
      fail(new SfProjectCopyText("/source_afef7b3eb2a85ead15058809",'文字冒险边界确认状态与 unresolvedDecisionKeys 不一致'))
    }
  }
  if (parsed.ttrpg) {
    if (parsed.ttrpg.campaignDesign.sourceWorldContentHash !== parsed.source.worldContentHash) {
      fail(new SfProjectCopyText("/source_83409899edeb55525440d355",'TTRPG 战役提案来源与冻结 WorldRelease 不一致'))
    }
    const proposalDecisionUnresolved = parsed.unresolvedDecisionKeys.includes('ttrpg-campaign-proposal-selection')
    if (proposalDecisionUnresolved === parsed.ttrpg.campaignDesign.selection.confirmed) {
      fail(new SfProjectCopyText("/source_9e7ca035c01495a7ae97caf5",'TTRPG 战役提案确认状态与 unresolvedDecisionKeys 不一致'))
    }
    const allowedCharacters = new Set(parsed.source.selection.roleBindings.participants ?? [])
    if (parsed.ttrpg.table.seats.some(seat => seat.sourceCharacterResourceKey != null
      && !allowedCharacters.has(seat.sourceCharacterResourceKey))) {
      fail(new SfProjectCopyText("/source_29ab927842bbb10f94a4ef73",'TTRPG 席位引用了未进入冻结选择的世界角色'))
    }
    if (parsed.authorConfirmations?.ttrpgDefaultRuleMappings !== parsed.ttrpg.confirmations.numericMappings) {
      fail(new SfProjectCopyText("/source_430dd645a73cb8ced061b0ed",'数值映射确认与 TTRPG Brief 不一致'))
    }
  }
  return parsed
}

function commandHeader(row: Record<string, unknown>, type: ProductProductionCommandV1['type'], keys: string[]): string {
  exactKeys(row, ['type', 'commandId', ...keys], `command.${type}`)
  if (row.type !== type) fail(((sfDetailP016)=>new SfProjectCopyText("/source_f77cb41689971895a3de8aed",`command type 应为 ${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(type)))
  return stableKey(row.commandId, 'command.commandId')
}

function expectedRevision(value: unknown): number {
  return finite(value, 'command.expectedStateRevision', Number.MAX_SAFE_INTEGER, true)
}

function parseResolution(value: unknown): ProductProductionBlockerResolutionV1 {
  const row = record(value, 'resolution')
  const hasOriginalSource = Object.prototype.hasOwnProperty.call(row, 'originalResponseSource')
  const hasUnknownReservation = Object.prototype.hasOwnProperty.call(row, 'unknownResultReservation')
  if (row.action === 'confirm-chat-media' && hasUnknownReservation) fail(new SfProjectCopyText("/source_856b46c0611679fef2b1176a",'图片确认不能同时处置未知费用'))
  exactKeys(row, [
    'action', 'note',
    ...(row.action === 'author-edit' ? ['authorDraftJson'] : []),
    ...(row.action === 'confirm-chat-situation' ? ['chatSituation'] : []),
    ...(row.action === 'confirm-chat-media' ? ['chatMedia'] : []),
    ...(hasUnknownReservation ? ['unknownResultReservation'] : []),
    ...(hasOriginalSource ? ['originalResponseSource'] : []),
  ], 'resolution')
  if (row.action === 'author-edit') record(JSON.parse(text(row.authorDraftJson, 'resolution.authorDraftJson', 120000)), 'authorDraft')
  const originalResponseSource = hasOriginalSource ? (() => {
    if (row.action !== 'author-edit') fail(new SfProjectCopyText("/source_8eb855e396584666a119bb06",'原完整回答来源只允许明确作者修订'))
    const source = record(row.originalResponseSource, 'resolution.originalResponseSource')
    exactKeys(source, ['captureRunId', 'captureReceiptHash'], 'resolution.originalResponseSource')
    if (!isSha256Hash(source.captureReceiptHash)) fail(new SfProjectCopyText("/source_33191a411a7e26afa1e8c7b1",'原回答来源缺少准确终验 hash'))
    return { captureRunId: positiveId(source.captureRunId, 'originalResponseSource.captureRunId'), captureReceiptHash: source.captureReceiptHash }
  })() : undefined
  const unknownResultReservation = hasUnknownReservation
    ? (() => {
        const reservation = record(row.unknownResultReservation, 'resolution.unknownResultReservation')
        exactKeys(reservation, ['runId', 'attempt', 'controlEpoch', 'disposition'], 'resolution.unknownResultReservation')
        return {
          runId: positiveId(reservation.runId, 'resolution.unknownResultReservation.runId'),
          attempt: positiveId(reservation.attempt, 'resolution.unknownResultReservation.attempt'),
          controlEpoch: finite(reservation.controlEpoch, 'resolution.unknownResultReservation.controlEpoch', Number.MAX_SAFE_INTEGER, true),
          disposition: enumValue(reservation.disposition, [
            'confirmed-not-charged', 'charge-reservation-upper-bound',
          ], 'resolution.unknownResultReservation.disposition'),
        }
      })()
    : undefined
  return {
    action: enumValue(row.action, [
      'retry', 'author-edit', 'fallback', 'waive-soft-gate', 'change-capability',
      'accept-product-private-expansion', 'confirm-character-anchors', 'confirm-chat-situation', 'confirm-chat-media', 'cancel',
    ], 'resolution.action'),
    note: text(row.note, 'resolution.note', 4000),
    ...(row.action === 'confirm-chat-media' ? {chatMedia: parseChatMediaProductionDecisionV1(row.chatMedia)} : {}),
    ...(row.action === 'author-edit' ? { authorDraftJson: text(row.authorDraftJson, 'resolution.authorDraftJson', 120000) } : {}),
    ...(row.action === 'confirm-chat-situation' ? {chatSituation: (() => {
      const choice = record(row.chatSituation, 'resolution.chatSituation')
      exactKeys(choice, ['candidatesHash', 'sourceHash', 'selectedOptionKey'], 'resolution.chatSituation')
      if (!isSha256Hash(choice.candidatesHash) || !isSha256Hash(choice.sourceHash)) fail(new SfProjectCopyText("/source_d01f05947d6e2762b09fc732",'情境选择需要精确候选与来源 hash'))
      return {candidatesHash: choice.candidatesHash, sourceHash: choice.sourceHash, selectedOptionKey: stableKey(choice.selectedOptionKey, 'selectedOptionKey')}
    })()} : {}),
    ...(unknownResultReservation ? { unknownResultReservation } : {}),
    ...(originalResponseSource ? { originalResponseSource } : {}),
  }
}

export function parseTextAdventureContentRevisionV1(value: unknown): TextAdventureContentRevisionV1 {
  const revision = record(value, 'contentRevision')
  exactKeys(revision, ['artifactKey', 'expectedArtifactVersion', 'expectedArtifactHash', 'note', 'authorDraftJson'], 'contentRevision')
  const expectedArtifactHash = text(revision.expectedArtifactHash, 'contentRevision.expectedArtifactHash', 64)
  if (!/^[a-f0-9]{64}$/.test(expectedArtifactHash)) fail(new SfProjectCopyText("/source_61d9c9c97d1916cbd8408003",'contentRevision.expectedArtifactHash 无效'))
  const authorDraftJson = text(revision.authorDraftJson, 'contentRevision.authorDraftJson', 120_000)
  try { record(JSON.parse(authorDraftJson), 'contentRevision.authorDraftJson') } catch { fail(new SfProjectCopyText("/source_896f63c45c09891adef32e01",'contentRevision.authorDraftJson 必须是 JSON 对象')) }
  return {
    artifactKey: enumValue(revision.artifactKey, ['content.product-module', 'content.story-bible', 'content.cast-bible', 'content.adventure-architecture', 'content.narrative-arc-scenes', 'content.narrative-decision-plan', 'content.ending-route-plan', 'content.main-quest-plan', 'content.adventure-side-quests', 'content.adventure-ambient-events', 'content.scene-script.act-1.part-1', 'content.scene-script.act-1.part-2', 'content.scene-script.act-2.part-1', 'content.scene-script.act-2.part-2', 'content.scene-script.act-3.part-1', 'content.scene-script.act-3.part-2', 'content.dialogue-pass.act-1', 'content.dialogue-pass.act-2', 'content.dialogue-pass.act-3', 'content.quest-script.main.act-1.single', 'content.quest-script.main.act-1.multi', 'content.quest-script.main.act-2.single', 'content.quest-script.main.act-2.multi', 'content.quest-script.main.act-3.single', 'content.quest-script.main.act-3.multi', 'content.quest-script.supplemental'], 'contentRevision.artifactKey'),
    expectedArtifactVersion: positiveId(revision.expectedArtifactVersion, 'contentRevision.expectedArtifactVersion'),
    expectedArtifactHash,
    note: text(revision.note, 'contentRevision.note', 2000),
    authorDraftJson,
  }
}

export function parseTtrpgOpenContentRevisionV1(value: unknown): TtrpgOpenContentRevisionV1 {
  const r = record(value, 'ttrpgContentRevision')
  exactKeys(r, ['artifactKey', 'expectedArtifactVersion', 'expectedArtifactHash', 'expectedPlanHash',
    'expectedControlEpoch', 'note', 'authorDraftJson',
    ...(Object.prototype.hasOwnProperty.call(r, 'expectedImpactHash') ? ['expectedImpactHash'] : [])], 'ttrpgContentRevision')
  const expectedArtifactHash = text(r.expectedArtifactHash, 'expectedArtifactHash', 64)
  const expectedPlanHash = text(r.expectedPlanHash, 'expectedPlanHash', 64)
  if (!isSha256Hash(expectedArtifactHash) || !isSha256Hash(expectedPlanHash)) fail(new SfProjectCopyText("/source_7cc56ad3c03a014f100f9294",'跑团内容修订 Hash 无效'))
  if (Object.prototype.hasOwnProperty.call(r, 'expectedImpactHash') && !isSha256Hash(r.expectedImpactHash)) fail(new SfProjectCopyText("/source_60ba2b8f58c39a31cbeb63f6",'跑团修订影响 Hash 无效'))
  const authorDraftJson = text(r.authorDraftJson, 'authorDraftJson', 120_000)
  try { record(JSON.parse(authorDraftJson), 'authorDraftJson') } catch { fail(new SfProjectCopyText("/source_03ef6299b650c08fff946501",'authorDraftJson 必须是 JSON 对象')) }
  return {
    artifactKey: enumValue(r.artifactKey, ['ttrpg.open.source-facts', 'ttrpg.open.rule-system', 'ttrpg.open.situation-layer'], 'artifactKey'),
    expectedArtifactVersion: positiveId(r.expectedArtifactVersion, 'expectedArtifactVersion'),
    expectedArtifactHash, expectedPlanHash,
    expectedControlEpoch: expectedRevision(r.expectedControlEpoch),
    ...(isSha256Hash(r.expectedImpactHash) ? { expectedImpactHash: r.expectedImpactHash } : {}),
    note: text(r.note, 'note', 2000), authorDraftJson,
  }
}

export function parseTextOpenWorldContentRevisionV1(value: unknown): TextOpenWorldContentRevisionV1 {
  const revision = record(value, 'openWorldContentRevision')
  exactKeys(revision, ['taskKey', 'expectedPlanHash', 'expectedControlEpoch', 'expectedArtifacts', 'note', 'authorDraftJson'], 'openWorldContentRevision')
  const expectedPlanHash = text(revision.expectedPlanHash, 'openWorldContentRevision.expectedPlanHash', 64)
  if (!isSha256Hash(expectedPlanHash)) fail(new SfProjectCopyText("/source_900b515a7ff65a5c531e6d2e",'openWorldContentRevision.expectedPlanHash 无效'))
  const authorDraftJson = text(revision.authorDraftJson, 'openWorldContentRevision.authorDraftJson', 120_000)
  try { record(JSON.parse(authorDraftJson), 'openWorldContentRevision.authorDraftJson') } catch { fail(new SfProjectCopyText("/source_f986fd25e0b59ff9fbef8679",'完整修订稿必须是 JSON 对象')) }
  if (!Array.isArray(revision.expectedArtifacts) || !revision.expectedArtifacts.length || revision.expectedArtifacts.length > 64) fail(new SfProjectCopyText("/source_5d61f0da9c30ffeebe727c46",'修订必须绑定 1～64 个原稿输出'))
  const expectedArtifacts = revision.expectedArtifacts.map(value => {
    const item = record(value, 'openWorldContentRevision.expectedArtifacts')
    exactKeys(item, ['artifactKey', 'version', 'contentHash'], 'openWorldContentRevision.expectedArtifacts')
    const contentHash = text(item.contentHash, 'expectedArtifacts.contentHash', 64)
    if (!isSha256Hash(contentHash)) fail(new SfProjectCopyText("/source_41b6169c3c1a4450707b9efe",'expectedArtifacts.contentHash 无效'))
    return { artifactKey: stableKey(item.artifactKey, 'expectedArtifacts.artifactKey'),
      version: positiveId(item.version, 'expectedArtifacts.version'), contentHash }
  })
  if (new Set(expectedArtifacts.map(item => item.artifactKey)).size !== expectedArtifacts.length) fail(new SfProjectCopyText("/source_123c0a0c6b28f108925c51a9",'修订原稿输出重复'))
  return { taskKey: stableKey(revision.taskKey, 'openWorldContentRevision.taskKey'), expectedPlanHash,
    expectedControlEpoch: finite(revision.expectedControlEpoch, 'openWorldContentRevision.expectedControlEpoch', Number.MAX_SAFE_INTEGER, true),
    expectedArtifacts, note: text(revision.note, 'openWorldContentRevision.note', 2000), authorDraftJson }
}

export function parseProductProductionCommandV1(value: unknown): ProductProductionCommandV1 {
  const row = record(value, 'command')
  const type = enumValue(row.type, PRODUCT_PRODUCTION_COMMAND_TYPES, 'command.type')
  if (type === 'create-intent') return {
    type, commandId: commandHeader(row, type, ['productionKey', 'productType', 'worldReleaseId', 'userText']),
    productionKey: stableKey(row.productionKey, 'productionKey'), worldReleaseId: positiveId(row.worldReleaseId, 'worldReleaseId'),
    productType: enumValue(row.productType, PRODUCTION_PRODUCT_KINDS_V1, 'productType'),
    userText: text(row.userText, 'userText', 20_000),
  }
  if (type === 'create-text-open-world-intent') {
    const commandId = commandHeader(row, type, [
      'productionKey', 'productType', 'sourceLocator', 'expectedSourceBindingHash', 'userText',
    ])
    if (row.productType !== 'text-open-world' || !isSha256Hash(row.expectedSourceBindingHash)) {
      fail(new SfProjectCopyText("/source_52d11546b23ac28c68b83101",'文字开放世界 intent 的产品身份或来源 Hash 无效'))
    }
    return {
      type,
      commandId,
      productionKey: stableKey(row.productionKey, 'productionKey'),
      productType: 'text-open-world',
      sourceLocator: parseTextOpenWorldCreatorSourceLocatorV1(row.sourceLocator),
      expectedSourceBindingHash: row.expectedSourceBindingHash,
      userText: text(row.userText, 'userText', 20_000),
    }
  }
  if (type === 'save-brief-revision') return {
    type, commandId: commandHeader(row, type, ['expectedStateRevision', 'parentRevision', 'brief']),
    expectedStateRevision: expectedRevision(row.expectedStateRevision),
    parentRevision: row.parentRevision === null ? null : finite(row.parentRevision, 'parentRevision', Number.MAX_SAFE_INTEGER, true),
    brief: parseProductProductionBriefV3(row.brief),
  }
  if (type === 'save-text-open-world-creator-brief') return {
    type,
    commandId: commandHeader(row, type, [
      'expectedStateRevision', 'parentRevision', 'sourceLocator', 'candidateRunId', 'brief',
    ]),
    expectedStateRevision: expectedRevision(row.expectedStateRevision),
    parentRevision: row.parentRevision === null
      ? null
      : finite(row.parentRevision, 'parentRevision', Number.MAX_SAFE_INTEGER, true),
    sourceLocator: parseTextOpenWorldCreatorSourceLocatorV1(row.sourceLocator),
    candidateRunId: positiveId(row.candidateRunId, 'candidateRunId'),
    brief: parseTextOpenWorldCreatorBriefV1(row.brief),
  }
  if (type === 'authorize-start') {
    const commandId = commandHeader(row, type, ['expectedStateRevision', 'briefRevision', 'briefHash', 'authorizationNonce'])
    if (!isSha256Hash(row.briefHash)) fail(new SfProjectCopyText("/source_c567eecdc051abbf39e26429",'briefHash 无效'))
    return { type, commandId, expectedStateRevision: expectedRevision(row.expectedStateRevision), briefRevision: positiveId(row.briefRevision, 'briefRevision'), briefHash: row.briefHash, authorizationNonce: stableKey(row.authorizationNonce, 'authorizationNonce') }
  }
  if (type === 'adopt-avg-artifact') {
    const commandId = commandHeader(row, type, ['expectedStateRevision', 'expectedBuildRevision', 'controlEpoch',
      'buildNumber', 'artifactKey', 'candidateVersion', 'candidateHash'])
    if (!isSha256Hash(row.candidateHash)) fail(new SfProjectCopyText("/source_c1fe963690bbd3d2972d957b",'AVG candidateHash 无效'))
    return { type, commandId, expectedStateRevision: expectedRevision(row.expectedStateRevision),
      expectedBuildRevision: expectedRevision(row.expectedBuildRevision), controlEpoch: expectedRevision(row.controlEpoch),
      buildNumber: positiveId(row.buildNumber, 'buildNumber'), artifactKey: stableKey(row.artifactKey, 'artifactKey'),
      candidateVersion: positiveId(row.candidateVersion, 'candidateVersion'), candidateHash: row.candidateHash }
  }
  if (type === 'authorize-text-open-world-creator-start') {
    const commandId = commandHeader(row, type, [
      ...(Object.prototype.hasOwnProperty.call(row, 'instructionLocale') ? ['instructionLocale'] : []),
      'expectedStateRevision', 'briefRevision', 'briefHash', 'sourceLocator', 'preflight',
      'confirmation', 'rightsBasis', 'rightsNote', 'authorizationNonce', 'expectedPlanHash',
      'authorizedAt',
    ])
    if (!isSha256Hash(row.briefHash) || !isSha256Hash(row.expectedPlanHash)) {
      fail(new SfProjectCopyText("/source_48a5430b8a029eaf72e960e5",'Creator start 的 briefHash/expectedPlanHash 无效'))
    }
    if (!['author-owned', 'licensed', 'public-domain'].includes(String(row.rightsBasis))) {
      fail(new SfProjectCopyText("/source_dcf81c2f977aed5f7f67a158",'Creator start 的 rightsBasis 无效'))
    }
    if (typeof row.rightsNote !== 'string' || !row.rightsNote.trim()
      || row.rightsNote.trim().length > 2_000) {
      fail(new SfProjectCopyText("/source_f0d736d2ca99cec4c92625f0",'Creator start 的 rightsNote 无效'))
    }
    record(row.preflight, 'command.preflight')
    record(row.confirmation, 'command.confirmation')
    return {
      type,
      commandId,
      expectedStateRevision: expectedRevision(row.expectedStateRevision),
      briefRevision: positiveId(row.briefRevision, 'briefRevision'),
      briefHash: row.briefHash,
      sourceLocator: parseTextOpenWorldCreatorSourceLocatorV1(row.sourceLocator),
      preflight: structuredClone(row.preflight) as Extract<
        ProductProductionCommandV1,
        { type: 'authorize-text-open-world-creator-start' }
      >['preflight'],
      confirmation: structuredClone(row.confirmation) as Extract<
        ProductProductionCommandV1,
        { type: 'authorize-text-open-world-creator-start' }
      >['confirmation'],
      rightsBasis: row.rightsBasis as 'author-owned' | 'licensed' | 'public-domain',
      rightsNote: row.rightsNote.trim().normalize('NFC'),
      authorizationNonce: stableKey(row.authorizationNonce, 'authorizationNonce'),
      expectedPlanHash: row.expectedPlanHash,
      authorizedAt: finite(row.authorizedAt, 'authorizedAt', Number.MAX_SAFE_INTEGER, true),
      ...(Object.prototype.hasOwnProperty.call(row, 'instructionLocale')
        ? { instructionLocale: parseProductInstructionLocaleV1(row.instructionLocale) } : {}),
    }
  }
  if (type === 'authorize-text-open-world-creator-repair') {
    const commandId = commandHeader(row, type, [
      'expectedStateRevision', 'baseBuildNumber', 'expectedBasePlanHash',
      'expectedHandoffSetHash', 'expectedImpactPlanHash', 'expectedTargetPlanHash',
      'authorizationNonce', 'authorizedAt',
    ])
    for (const key of [
      'expectedBasePlanHash', 'expectedHandoffSetHash',
      'expectedImpactPlanHash', 'expectedTargetPlanHash',
    ] as const) {
      if (!isSha256Hash(row[key])) fail(((sfDetailP017)=>new SfProjectCopyText("/source_34b16e8ad0a9177bfc0f049c",`Creator repair 的 ${sfDetailP017} 无效`,{p0:sfDetailP017}))(sfCopyParameter(key)))
    }
    return {
      type,
      commandId,
      expectedStateRevision: expectedRevision(row.expectedStateRevision),
      baseBuildNumber: positiveId(row.baseBuildNumber, 'baseBuildNumber'),
      expectedBasePlanHash: row.expectedBasePlanHash as string,
      expectedHandoffSetHash: row.expectedHandoffSetHash as string,
      expectedImpactPlanHash: row.expectedImpactPlanHash as string,
      expectedTargetPlanHash: row.expectedTargetPlanHash as string,
      authorizationNonce: stableKey(row.authorizationNonce, 'authorizationNonce'),
      authorizedAt: finite(row.authorizedAt, 'authorizedAt', Number.MAX_SAFE_INTEGER, true),
    }
  }
  if (type === 'authorize-text-open-world-creator-budget-recovery') {
    const commandId = commandHeader(row, type, [
      'expectedStateRevision', 'baseBuildNumber', 'expectedBasePlanHash',
      'expectedPrefixHash', 'expectedTargetPlanHash', 'authorizationNonce', 'authorizedAt',
    ])
    for (const key of ['expectedBasePlanHash', 'expectedPrefixHash', 'expectedTargetPlanHash'] as const) {
      if (!isSha256Hash(row[key])) fail(((sfDetailP018)=>new SfProjectCopyText("/source_71e83f3da7139c39375e9097",`Creator budget recovery 的 ${sfDetailP018} 无效`,{p0:sfDetailP018}))(sfCopyParameter(key)))
    }
    return { type, commandId, expectedStateRevision: expectedRevision(row.expectedStateRevision),
      baseBuildNumber: positiveId(row.baseBuildNumber, 'baseBuildNumber'),
      expectedBasePlanHash: row.expectedBasePlanHash as string,
      expectedPrefixHash: row.expectedPrefixHash as string,
      expectedTargetPlanHash: row.expectedTargetPlanHash as string,
      authorizationNonce: stableKey(row.authorizationNonce, 'authorizationNonce'),
      authorizedAt: finite(row.authorizedAt, 'authorizedAt', Number.MAX_SAFE_INTEGER, true),
    }
  }
  if (type === 'authorize-text-open-world-creator-media') {
    const commandId = commandHeader(row, type, [
      'expectedStateRevision', 'baseBuildNumber', 'expectedBasePlanHash',
      'expectedMediaPlanHash', 'expectedTargetPlanHash', 'mode',
      'acknowledgement', 'authorizationNonce', 'authorizedAt',
    ])
    for (const key of [
      'expectedBasePlanHash', 'expectedMediaPlanHash', 'expectedTargetPlanHash',
    ] as const) {
      if (!isSha256Hash(row[key])) fail(((sfDetailP019)=>new SfProjectCopyText("/source_0e4bffab5e308d5638421235",`Creator media 的 ${sfDetailP019} 无效`,{p0:sfDetailP019}))(sfCopyParameter(key)))
    }
    if (row.mode !== 'provider-generate' && row.mode !== 'author-import') {
      fail(new SfProjectCopyText("/source_91fbb7c6e3d8fad61a624de9",'Creator media 的 mode 无效'))
    }
    const acknowledgement = record(row.acknowledgement, 'command.acknowledgement')
    exactKeys(acknowledgement, [
      'completeBundle', 'rightsAndProvenance', 'costAndProvider', 'oldBuildImmutable',
    ], 'command.acknowledgement')
    if (Object.values(acknowledgement).some(value => value !== true)) {
      fail(new SfProjectCopyText("/source_9148267b01a3ce5ab9e80710",'Creator media 的四项作者确认不完整'))
    }
    return {
      type,
      commandId,
      expectedStateRevision: expectedRevision(row.expectedStateRevision),
      baseBuildNumber: positiveId(row.baseBuildNumber, 'baseBuildNumber'),
      expectedBasePlanHash: row.expectedBasePlanHash as string,
      expectedMediaPlanHash: row.expectedMediaPlanHash as string,
      expectedTargetPlanHash: row.expectedTargetPlanHash as string,
      mode: row.mode,
      acknowledgement: {
        completeBundle: true,
        rightsAndProvenance: true,
        costAndProvider: true,
        oldBuildImmutable: true,
      },
      authorizationNonce: stableKey(row.authorizationNonce, 'authorizationNonce'),
      authorizedAt: finite(row.authorizedAt, 'authorizedAt', Number.MAX_SAFE_INTEGER, true),
    }
  }
  if (type === 'pause') return { type, commandId: commandHeader(row, type, ['expectedStateRevision', 'reason']), expectedStateRevision: expectedRevision(row.expectedStateRevision), reason: text(row.reason, 'reason', 4000) }
  if (type === 'resume') {
    const hasContentRevision = Object.prototype.hasOwnProperty.call(row, 'contentRevision')
    const hasTtrpgContentRevision = Object.prototype.hasOwnProperty.call(row, 'ttrpgContentRevision')
    const hasOpenWorldRevision = Object.prototype.hasOwnProperty.call(row, 'openWorldContentRevision')
    if ([hasContentRevision, hasTtrpgContentRevision, hasOpenWorldRevision].filter(Boolean).length > 1) fail(new SfProjectCopyText("/source_03cbbacf231f1c0642689c6b",'一次恢复只能修订一个产品的内容，不能混用不同产品的修订'))
    const hasPausedReservations = Object.prototype.hasOwnProperty.call(row, 'pausedReservationDispositions')
    const commandId = commandHeader(row, type, [
      'expectedStateRevision',
      ...(hasPausedReservations ? ['pausedReservationDispositions'] : []),
      ...(hasContentRevision ? ['contentRevision'] : []),
      ...(hasTtrpgContentRevision ? ['ttrpgContentRevision'] : []),
      ...(hasOpenWorldRevision ? ['openWorldContentRevision'] : []),
    ])
    const contentRevision = hasContentRevision ? parseTextAdventureContentRevisionV1(row.contentRevision) : undefined
    const ttrpgContentRevision = hasTtrpgContentRevision ? parseTtrpgOpenContentRevisionV1(row.ttrpgContentRevision) : undefined
    const openWorldContentRevision = hasOpenWorldRevision ? parseTextOpenWorldContentRevisionV1(row.openWorldContentRevision) : undefined
    const pausedReservationDispositions = hasPausedReservations
      ? (() => {
          if (!Array.isArray(row.pausedReservationDispositions)
            || row.pausedReservationDispositions.length < 1
            || row.pausedReservationDispositions.length > 64) {
            fail(new SfProjectCopyText("/source_23fb019b2e706bfb3ce3f05f",'resume.pausedReservationDispositions 必须是 1～64 项数组'))
          }
          const seen = new Set<string>()
          return row.pausedReservationDispositions.map((value, index) => {
            const reservation = record(value, `resume.pausedReservationDispositions[${index}]`)
            exactKeys(reservation, [
              'taskKey', 'runId', 'attempt', 'controlEpoch', 'disposition',
            ], `resume.pausedReservationDispositions[${index}]`)
            const parsed = {
              taskKey: stableKey(reservation.taskKey, `resume.pausedReservationDispositions[${index}].taskKey`),
              runId: positiveId(reservation.runId, `resume.pausedReservationDispositions[${index}].runId`),
              attempt: positiveId(reservation.attempt, `resume.pausedReservationDispositions[${index}].attempt`),
              controlEpoch: finite(
                reservation.controlEpoch,
                `resume.pausedReservationDispositions[${index}].controlEpoch`,
                Number.MAX_SAFE_INTEGER,
                true,
              ),
              disposition: enumValue(reservation.disposition, [
                'confirmed-not-charged', 'charge-reservation-upper-bound',
              ], `resume.pausedReservationDispositions[${index}].disposition`),
            }
            const identity = `${parsed.runId}:${parsed.attempt}`
            if (seen.has(identity)) fail(new SfProjectCopyText("/source_cf88543b26039139d8904f04",'resume.pausedReservationDispositions 存在重复 attempt'))
            seen.add(identity)
            return parsed
          })
        })()
      : undefined
    return {
      type,
      commandId,
      expectedStateRevision: expectedRevision(row.expectedStateRevision),
      ...(pausedReservationDispositions ? { pausedReservationDispositions } : {}),
      ...(contentRevision ? { contentRevision } : {}),
      ...(ttrpgContentRevision ? { ttrpgContentRevision } : {}),
      ...(openWorldContentRevision ? { openWorldContentRevision } : {}),
    }
  }
  if (type === 'stop') return { type, commandId: commandHeader(row, type, ['expectedStateRevision', 'retention']), expectedStateRevision: expectedRevision(row.expectedStateRevision), retention: enumValue(row.retention, ['keep-build', 'discard-unreleased'], 'retention') }
  if (type === 'archive') return { type, commandId: commandHeader(row, type, ['expectedStateRevision', 'reason']), expectedStateRevision: expectedRevision(row.expectedStateRevision), reason: text(row.reason, 'reason', 4000) }
  if (type === 'restore') return { type, commandId: commandHeader(row, type, ['expectedStateRevision']), expectedStateRevision: expectedRevision(row.expectedStateRevision) }
  if (type === 'book-local-no-dispatch') {
    const commandId = commandHeader(row, type, ['expectedStateRevision', 'buildNumber', 'controlEpoch', 'planHash', 'ledgerHash', 'anchor', 'proofs'])
    const anchor = record(row.anchor, 'anchor')
    exactKeys(anchor, ['artifactKey', 'version', 'contentHash'], 'anchor')
    if (!isSha256Hash(row.planHash) || !isSha256Hash(row.ledgerHash) || !isSha256Hash(anchor.contentHash)) fail(new SfProjectCopyText("/source_e23e5aec23bae36ef9b0832c",'未发送记账必须绑定原计划、账本和原稿 Hash'))
    if (!Array.isArray(row.proofs) || row.proofs.length < 1 || row.proofs.length > 16) fail(new SfProjectCopyText("/source_6e825dc4a2561dbd1c580aa7",'未发送记账必须明确核对 1～16 条证明'))
    const proofs = row.proofs.map(value => {
      const proof = record(value, 'proof')
      exactKeys(proof, ['attemptKeyHash', 'proofHash'], 'proof')
      if (!isSha256Hash(proof.attemptKeyHash) || !isSha256Hash(proof.proofHash)) fail(new SfProjectCopyText("/source_37206a3c0485e2e081f8b318",'未发送记账证明 Hash 无效'))
      return { attemptKeyHash: proof.attemptKeyHash, proofHash: proof.proofHash }
    })
    if (new Set(proofs.map(proof => proof.attemptKeyHash)).size !== proofs.length) fail(new SfProjectCopyText("/source_68c2828f83254089ffd75dfd",'未发送记账证明重复'))
    return { type, commandId, expectedStateRevision: expectedRevision(row.expectedStateRevision),
      buildNumber: positiveId(row.buildNumber, 'buildNumber'), controlEpoch: expectedRevision(row.controlEpoch),
      planHash: row.planHash, ledgerHash: row.ledgerHash,
      anchor: { artifactKey: enumValue(anchor.artifactKey, ['ttrpg.open.source-facts', 'ttrpg.open.rule-system', 'ttrpg.open.situation-layer'], 'anchor.artifactKey'),
        version: positiveId(anchor.version, 'anchor.version'), contentHash: anchor.contentHash }, proofs }
  }
  if (type === 'book-original-response') {
    const commandId = commandHeader(row, type, ['expectedStateRevision', 'buildNumber', 'controlEpoch', 'planHash',
      'taskKey', 'originalRunId', 'originalAttempt', 'captureRunId', 'captureReceiptHash', 'disposition'])
    if (!isSha256Hash(row.planHash) || !isSha256Hash(row.captureReceiptHash)) fail(new SfProjectCopyText("/source_9153a422e2476f245f259f73",'原回答记账必须绑定准确 Plan 与保留回执 hash'))
    return { type, commandId, expectedStateRevision: expectedRevision(row.expectedStateRevision),
      buildNumber: positiveId(row.buildNumber, 'buildNumber'),
      controlEpoch: finite(row.controlEpoch, 'controlEpoch', Number.MAX_SAFE_INTEGER, true),
      planHash: row.planHash, taskKey: stableKey(row.taskKey, 'taskKey'),
      originalRunId: positiveId(row.originalRunId, 'originalRunId'), originalAttempt: positiveId(row.originalAttempt, 'originalAttempt'),
      captureRunId: positiveId(row.captureRunId, 'captureRunId'), captureReceiptHash: row.captureReceiptHash,
      disposition: enumValue(row.disposition, ['use-native-token-usage', 'charge-reservation-upper-bound'], 'disposition') }
  }
  if (type === 'resolve-blocker') return { type, commandId: commandHeader(row, type, ['expectedStateRevision', 'blockerKey', 'resolution']), expectedStateRevision: expectedRevision(row.expectedStateRevision), blockerKey: stableKey(row.blockerKey, 'blockerKey'), resolution: parseResolution(row.resolution) }
  if (type === 'request-preview') return { type, commandId: commandHeader(row, type, ['expectedStateRevision', 'buildNumber']), expectedStateRevision: expectedRevision(row.expectedStateRevision), buildNumber: positiveId(row.buildNumber, 'buildNumber') }
  if (type === 'revise-text-content') {
    const commandId = commandHeader(row, type, ['expectedStateRevision', 'buildNumber', 'revisions', 'retainedImages', 'preserveVisualContract'])
    if (row.preserveVisualContract !== true) fail(new SfProjectCopyText("/source_49c26cc10ccc9f11fc191ae5",'文字修订必须明确保留视觉合同；视觉变化请使用视觉演化'))
    if (!Array.isArray(row.revisions) || row.revisions.length < 1 || row.revisions.length > 24) fail(new SfProjectCopyText("/source_c5b8566b124fece1c9cf8978",'内容修订必须是 1～24 项数组'))
    const revisions = row.revisions.map(parseTextAdventureContentRevisionV1)
    if (new Set(revisions.map(item => item.artifactKey)).size !== revisions.length
      || revisions.reduce((sum, item) => sum + item.authorDraftJson.length, 0) > 600_000) fail(new SfProjectCopyText("/source_06cc1845044185fa9b92c71c",'内容修订重复或超过总长度预算'))
    if (!Array.isArray(row.retainedImages) || row.retainedImages.length > 24) fail(new SfProjectCopyText("/source_990b7a8f88ffa074550b222d",'保留图片必须是有界数组'))
    const retainedImages = row.retainedImages.map((value, index) => {
      const item = record(value, `retainedImages[${index}]`)
      exactKeys(item, ['artifactKey', 'expectedArtifactHash'], 'retainedImages')
      const artifactKey = stableKey(item.artifactKey, 'retainedImages.artifactKey')
      if (!/^media\.visual\.\d{3}$/.test(artifactKey) || !isSha256Hash(item.expectedArtifactHash)) fail(new SfProjectCopyText("/source_3e5e8da48793630b67ad79eb",'保留图片 key/hash 无效'))
      return { artifactKey, expectedArtifactHash: item.expectedArtifactHash }
    })
    if (new Set(retainedImages.map(item => item.artifactKey)).size !== retainedImages.length) fail(new SfProjectCopyText("/source_f8c319880a8944613e004c66",'保留图片重复'))
    return { type, commandId, expectedStateRevision: expectedRevision(row.expectedStateRevision),
      buildNumber: positiveId(row.buildNumber, 'buildNumber'), revisions, retainedImages, preserveVisualContract: true }
  }
  if (type === 'revise-media-asset') {
    const commandId = commandHeader(row, type, [
      'expectedStateRevision', 'buildNumber', 'artifactKey', 'expectedArtifactHash', 'action',
      ...(Object.prototype.hasOwnProperty.call(row, 'repairFeedback') ? ['repairFeedback'] : []), 'replacement',
    ])
    if (!isSha256Hash(row.expectedArtifactHash)) fail(new SfProjectCopyText("/source_5d1bd83ff82c0216ca54ba45",'expectedArtifactHash 无效'))
    const action = enumValue(row.action, ['upload-replacement', 'regenerate', 'lock', 'unlock'], 'action')
    let repairFeedback: Extract<ProductProductionCommandV1, { type: 'revise-media-asset' }>['repairFeedback'] = null
    if (row.repairFeedback != null) {
      const item = record(row.repairFeedback, 'repairFeedback')
      exactKeys(item, [
        'sourceGateReceiptHash', 'sourceEvidenceHash', 'priorContentHash', 'note',
      ], 'repairFeedback')
      if (!isSha256Hash(item.sourceGateReceiptHash) || !isSha256Hash(item.sourceEvidenceHash)
        || !isSha256Hash(item.priorContentHash)) fail(new SfProjectCopyText("/source_cf0f36fe7d9963c5aac06ebf",'repairFeedback hash 无效'))
      repairFeedback = {
        sourceGateReceiptHash: item.sourceGateReceiptHash,
        sourceEvidenceHash: item.sourceEvidenceHash,
        priorContentHash: item.priorContentHash,
        note: text(item.note, 'repairFeedback.note', 2_000),
      }
    }
    let replacement: Extract<ProductProductionCommandV1, { type: 'revise-media-asset' }>['replacement'] = null
    if (row.replacement != null) {
      const item = record(row.replacement, 'replacement')
      exactKeys(item, [
        'blobObjectId', 'contentHash', 'mimeType', 'byteSize', 'width', 'height', 'altText',
        'license', 'commercialUse', 'redistribution', 'declaration', 'attribution',
      ], 'replacement')
      if (!isSha256Hash(item.contentHash)) fail(new SfProjectCopyText("/source_1174352cf5ac73137853b6bf",'replacement.contentHash 无效'))
      if (typeof item.commercialUse !== 'boolean' || typeof item.redistribution !== 'boolean') {
        fail(new SfProjectCopyText("/source_249ce6702d164fb2dc7543ee",'replacement 权利布尔值无效'))
      }
      const byteSize = finite(item.byteSize, 'replacement.byteSize', 100 * 1024 * 1024, true)
      const width = finite(item.width, 'replacement.width', 10_000, true)
      const height = finite(item.height, 'replacement.height', 10_000, true)
      if (byteSize < 1 || width < 1 || height < 1) fail(new SfProjectCopyText("/source_9e05cd4eb2d6281e547fde5a",'replacement 大小与尺寸必须为正整数'))
      replacement = {
        blobObjectId: positiveId(item.blobObjectId, 'replacement.blobObjectId'),
        contentHash: item.contentHash,
        mimeType: enumValue(item.mimeType, ['image/png', 'image/jpeg', 'image/webp'], 'replacement.mimeType'),
        byteSize, width, height,
        altText: text(item.altText, 'replacement.altText', 1_000),
        license: text(item.license, 'replacement.license', 500),
        commercialUse: item.commercialUse,
        redistribution: item.redistribution,
        declaration: text(item.declaration, 'replacement.declaration', 4_000),
        attribution: text(item.attribution, 'replacement.attribution', 1_000),
      }
    }
    if ((action === 'upload-replacement') !== (replacement != null)) {
      fail(new SfProjectCopyText("/source_3c71bad6c8e4c4c1970e8d70",'仅 upload-replacement 必须携带 replacement'))
    }
    if ((action === 'regenerate') !== (repairFeedback != null)) {
      fail(new SfProjectCopyText("/source_b37c2db4697e8994792c5b24",'仅 regenerate 必须携带已冻结的作者退回证据'))
    }
    return {
      type, commandId, expectedStateRevision: expectedRevision(row.expectedStateRevision),
      buildNumber: positiveId(row.buildNumber, 'buildNumber'),
      artifactKey: stableKey(row.artifactKey, 'artifactKey'),
      expectedArtifactHash: row.expectedArtifactHash,
      action, repairFeedback, replacement,
    }
  }
  if (type === 'revise-media-assets') {
    const commandId = commandHeader(row, type, [
      'expectedStateRevision', 'buildNumber', 'action', 'targets',
      ...(Object.prototype.hasOwnProperty.call(row, 'authorReview') ? ['authorReview'] : []),
    ])
    let authorReview: Extract<ProductProductionCommandV1, { type: 'revise-media-assets' }>['authorReview']
    if (row.authorReview != null) {
      const review = record(row.authorReview, 'authorReview')
      exactKeys(review, ['sourceGateReceiptHash', 'sourceEvidenceHash'], 'authorReview')
      if (!isSha256Hash(review.sourceGateReceiptHash) || !isSha256Hash(review.sourceEvidenceHash)) {
        fail(new SfProjectCopyText("/source_dd337d73bc993ea1a6fa98b2",'authorReview hash 无效'))
      }
      authorReview = { sourceGateReceiptHash: review.sourceGateReceiptHash, sourceEvidenceHash: review.sourceEvidenceHash }
    }
    if (row.action !== 'regenerate' || !Array.isArray(row.targets)
      || row.targets.length < 1 || row.targets.length > 24) {
      fail(new SfProjectCopyText("/source_1b93b7854509c9bdeddad3fc",'批量媒资修订只允许 1–24 个 regenerate 目标'))
    }
    const targets = row.targets.map((value, index) => {
      const target = record(value, `targets[${index}]`)
      exactKeys(target, ['artifactKey', 'expectedArtifactHash'], `targets[${index}]`)
      if (!isSha256Hash(target.expectedArtifactHash)) fail(((sfDetailP020)=>new SfProjectCopyText("/source_5d3fa0853f22ecfc9a5d0256",`targets[${sfDetailP020}].expectedArtifactHash 无效`,{p0:sfDetailP020}))(sfCopyParameter(index)))
      return {
        artifactKey: stableKey(target.artifactKey, `targets[${index}].artifactKey`),
        expectedArtifactHash: target.expectedArtifactHash,
      }
    })
    if (new Set(targets.map(target => target.artifactKey)).size !== targets.length) {
      fail(new SfProjectCopyText("/source_9e2118be0919fe35aed97fb5",'批量媒资修订目标重复'))
    }
    return {
      type, commandId, expectedStateRevision: expectedRevision(row.expectedStateRevision),
      buildNumber: positiveId(row.buildNumber, 'buildNumber'), action: 'regenerate', targets,
      ...(authorReview ? { authorReview } : {}),
    }
  }
  if (type === 'publish') {
    const creatorReleaseAuthorizationHash = row.creatorReleaseAuthorizationHash == null
      ? undefined
      : row.creatorReleaseAuthorizationHash
    const commandId = commandHeader(row, type, [
      'expectedStateRevision', 'buildNumber', 'expectedManifestHash', 'adoptionIntentHash',
      ...(creatorReleaseAuthorizationHash == null ? [] : ['creatorReleaseAuthorizationHash']),
    ])
    if (!isSha256Hash(row.expectedManifestHash) || !isSha256Hash(row.adoptionIntentHash)) fail(new SfProjectCopyText("/source_162e9f4d8eae75417c8908f8",'publish hash 无效'))
    if (creatorReleaseAuthorizationHash != null && !isSha256Hash(creatorReleaseAuthorizationHash)) {
      fail(new SfProjectCopyText("/source_d9df134eac1a4f797ca2bb1e",'creatorReleaseAuthorizationHash 无效'))
    }
    return {
      type, commandId, expectedStateRevision: expectedRevision(row.expectedStateRevision),
      buildNumber: positiveId(row.buildNumber, 'buildNumber'),
      expectedManifestHash: row.expectedManifestHash, adoptionIntentHash: row.adoptionIntentHash,
      ...(creatorReleaseAuthorizationHash == null ? {} : { creatorReleaseAuthorizationHash }),
    }
  }
  const commandId = commandHeader(row, type, ['expectedStateRevision', 'base', 'userText', 'affectedLanes'])
  const affectedLanes = stringArray(row.affectedLanes, 'affectedLanes', EVOLUTION_LANES.length, true)
    .map((lane, index) => enumValue(lane, EVOLUTION_LANES, `affectedLanes[${index}]`))
  if (!affectedLanes.length) fail(new SfProjectCopyText("/source_293d33630e0e7d79dde92f84",'affectedLanes 不能为空'))
  return {
    type, commandId, expectedStateRevision: expectedRevision(row.expectedStateRevision),
    base: parseEvolutionBase(row.base, 'base'), userText: text(row.userText, 'userText', 20_000),
    affectedLanes,
  }
}
