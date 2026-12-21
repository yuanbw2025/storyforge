import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import { isLangCode, type LangCode } from '../../i18n/catalog'
import { formatProjectCopyText as sfProductionInstructionText } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { captureTextOpenWorldTaskExecutionInputV1, assertTextOpenWorldBuildNewWorkV1 } from './source-admission'
import type { ChatResult } from '../ai/client'
import { estimateTokens } from '../ai/context-budget'
import { ProductProductionDraftRejectedErrorV1 } from '../product-production/scheduler'
import { resolveTextOpenWorldVendorServiceV1 } from './npc-runtime-catalog-production'
import { db } from '../db/schema'
import { readAcceptedBuildArtifacts } from '../product-production/artifact-store'
import { runConfiguredProductionTextV1, type ProviderBindingReceiptV1 } from '../product-production/capabilities'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash } from '../product-production/hash'
import { parseProductionModelJsonObjectV1 } from '../product-production/production-executor'
import type { ProductProductionTaskExecutionResultV1, ProductProductionTaskExecutorV1 } from '../product-production/scheduler'
import type { AssembleContextInput } from '../registry/types'
import type {
  ProductBuildArtifactRecordV1,
  TextOpenWorldActionDefinitionV1,
  TextOpenWorldConditionDefinitionV1,
  TextOpenWorldContentRequirementManifestV1,
  TextOpenWorldCraftingEconomyCatalogV1,
  TextOpenWorldDirectorDecksV1,
  TextOpenWorldEffectDefinitionV1,
  TextOpenWorldEnemyEncounterCatalogV1,
  TextOpenWorldItemRewardCatalogV1,
  TextOpenWorldItemAcquisitionSelectionV1,
  TextOpenWorldMainlineRecognitionSelectionV1,
  TextOpenWorldMainlineThreadV1,
  TextOpenWorldMapInteractionCatalogV1,
  TextOpenWorldNpcRuntimeCatalogV1,
  TextOpenWorldProgressionCatalogsV1,
  TextOpenWorldQuestBindingDefinitionKindV1,
  TextOpenWorldQuestDesignDocumentsV1,
  TextOpenWorldQuestFulfillmentSelectionsV1,
  TextOpenWorldQuestSkeletonsV1,
  TextOpenWorldRegionNarrativePacksV1,
  TextOpenWorldSignificantThreadsV1,
  WorkspaceScope,
} from '../types'
import { assertTextOpenWorldSceneDemandCapacityV1 } from './scene-demand-capacity'
import { assertRecordInScope } from '../workspace/scope'
import {
  compileTextOpenWorldSkillMechanicV2,
  compileTextOpenWorldStatusDefinitionV2,
} from './combat-mechanics-production'
import { validateTextOpenWorldKnowledgeProductionClosureV1 } from './knowledge-production'
import {
  buildTextOpenWorldObjectiveFulfillmentDemandsV1,
  compileTextOpenWorldObjectiveFulfillmentV1,
  parseTextOpenWorldQuestFulfillmentSelectionsV1,
  projectTextOpenWorldObjectiveFulfillmentTableV1,
} from './objective-fulfillment-production'
import { compileTextOpenWorldItemAcquisitionsV1, parseTextOpenWorldItemAcquisitionsV1 } from './item-acquisition-production'
import { assertTextOpenWorldItemSourceClosureV1 } from './item-source-production'

import { MAINLINE_RECOGNITION_CONTRACT_V1, buildTextOpenWorldMainlineRecognitionCandidatesV1,
  parseTextOpenWorldMainlineRecognitionSelectionsV1, compileTextOpenWorldMainlineRecognitionV1 } from './mainline-recognition-production'

const SKILL_ID = 'text-open-world.production.quest-finalize.v1'
const TRIGGERS = ['arrival', 'explore', 'talk', 'rest', 'quest-complete', 'time-batch', 'activity'] as const
type TriggerKind = typeof TRIGGERS[number]
type DirectorKind = TextOpenWorldDirectorDecksV1['randomEvents'][number]['kind']

interface ObjectiveBindingDemandV1 {
  objectiveNumber: number
  objectiveKey: string
}

type KnowledgeConfirmationSourceKindV1 = 'quest-reward-claim' | 'ending-action'

interface KnowledgeConfirmationCandidateV1 {
  candidateNumber: number
  sourceKind: KnowledgeConfirmationSourceKindV1
  sourceKey: string
}

interface KnowledgeBindingDemandV1 {
  rumorNumber: number
  sourceRumorKey: string
  regionKey: string
  propagationLocationCandidates: Array<{
    candidateNumber: number
    locationKey: string
  }>
  confirmationCandidates: KnowledgeConfirmationCandidateV1[]
}

type EndingEligibilityCandidateKindV1 = 'quest-complete' | 'faction-affinity' | 'recipe-known'

interface EndingEligibilityCandidateV1 {
  candidateNumber: number
  kind: EndingEligibilityCandidateKindV1
  sourceKey: string
  title: string
  summary: string
  questType: 'significant' | 'ordinary' | null
  storylineKey: string | null
}

interface EndingEligibilityDemandV1 {
  endingNumber: number
  endingKey: string
  title: string
  eligiblePathSummary: string
  candidates: EndingEligibilityCandidateV1[]
}

type AchievementBindingCandidateV1 = KnowledgeConfirmationCandidateV1

export interface TextOpenWorldQuestFinalizeInputContextV1 {
  schema: 'storyforge.text-open-world-quest-finalize-input'
  version: 1
  productInstanceKey: string
  mainlineThread: TextOpenWorldMainlineThreadV1
  significantThreads: TextOpenWorldSignificantThreadsV1
  regionNarrativePacks: TextOpenWorldRegionNarrativePacksV1
  questSkeletons: TextOpenWorldQuestSkeletonsV1
  contentRequirementManifest: TextOpenWorldContentRequirementManifestV1
  progressionCatalogs: TextOpenWorldProgressionCatalogsV1
  enemyEncounterCatalog: TextOpenWorldEnemyEncounterCatalogV1
  itemRewardCatalog: TextOpenWorldItemRewardCatalogV1
  craftingEconomyCatalog: TextOpenWorldCraftingEconomyCatalogV1
  npcRuntimeCatalog: TextOpenWorldNpcRuntimeCatalogV1
  mapInteractionCatalog: TextOpenWorldMapInteractionCatalogV1
  objectiveBindingDemands: ObjectiveBindingDemandV1[]
  /** Missing from the pre-G4-05 durable P8F context; omission compiles the legacy contract. */
  questLifecycleContract?: 'governed-v16'
  /** Missing from pre-G4-09 durable contexts; omission preserves v15/v16 combat bindings. */
  combatMechanicsContract?: 'governed-v17'
  /** Missing from pre-G4-11 durable contexts; omission preserves the legacy Knowledge path. */
  knowledgeProgressContract?: 'governed-v18'
  knowledgeBindingDemands?: KnowledgeBindingDemandV1[]
  achievementBindingCandidates?: AchievementBindingCandidateV1[]
  /** Missing from pre-G7 durable contexts; omission preserves the historical ending/consequence graph. */
  storyOutcomeContract?: 'governed-v19'
  /** Fresh contexts require draft v3; frozen v19 contexts may explicitly opt in. */
  objectiveFulfillmentContract?: 'fixed-objectives-v1'
  /** Fresh v4 drafts declare actual pickup paths; old frozen requests omit it. */
  itemAcquisitionContract?: 'fixed-objective-items-v1'
  /** Fresh v5 drafts preserve unique items already granted by another reward. */
  uniqueRewardGrantContract?: 'preserve-held-v1'
  /** New requests only; historical frozen Contexts keep draft v1-v5 semantics. */
  objectiveEvidenceContract?: 'action-paths-v2'
  /** Fresh v7 only; frozen v6 contexts retain their original proof/effect graph. */
  mainlineRecognitionContract?: typeof MAINLINE_RECOGNITION_CONTRACT_V1
  endingEligibilityDemands?: EndingEligibilityDemandV1[]
  contextSelectionHash: string
}

type QuestFinalizeContextWithoutHashV1 = Omit<TextOpenWorldQuestFinalizeInputContextV1, 'contextSelectionHash'>

export interface TextOpenWorldQuestFinalizeArtifactsV1 {
  questDesignDocuments: TextOpenWorldQuestDesignDocumentsV1
  directorDecks: TextOpenWorldDirectorDecksV1
}

export interface TextOpenWorldQuestFinalizeModelExecutionV1 {
  output: string
  bindingReceipt: ProviderBindingReceiptV1
  usage: { inputTokens: number; outputTokens: number } | null
}

export type TextOpenWorldQuestFinalizeModelRunnerV1 = (input: {
  instructionLocale?: LangCode
  projectId: number
  requirementKey: string
  expectedCapabilityHash: string
  category: string
  system: string
  contextText: string
  maximumOutputTokens: number
  signal: AbortSignal
}) => Promise<TextOpenWorldQuestFinalizeModelExecutionV1>

interface QuestFinalizeDraftV1 {
  mainlineRecognitionSelections?: TextOpenWorldMainlineRecognitionSelectionV1[]
  fulfillmentSelections?: TextOpenWorldQuestFulfillmentSelectionsV1
  itemAcquisitionSelections?: TextOpenWorldItemAcquisitionSelectionV1[]
  uniqueRewardGrantPolicy?: 'preserve-held-v1'
  consequenceSelections?: Array<{
    consequenceNumber: number
    direction: 'increase' | 'decrease' | 'change'
    targetCandidateNumbers: number[]
  }>
  quests: Array<{ questNumber: number; description: string; tags: string[] }>
  objectives: Array<{
    objectiveNumber: number
    description: string
    successDescription: string
    timeCostMinutes: number
  }>
  decks: Array<{
    regionNumber: number
    triggerKinds: TriggerKind[]
    maximumRevealed: number
    maximumActive: number
    cooldownMinutes: number
    blankWeight: number
  }>
  templates: Array<{
    templateNumber: number
    category: TextOpenWorldDirectorDecksV1['templates'][number]['category']
    intensity: number
    weight: number
    cooldownMinutes: number
  }>
  randomEvents: Array<{
    seedNumber: number
    description: string
    kind: DirectorKind
    intensity: number
    weight: number
    cooldownMinutes: number
    upgradeTemplateNumber: number | null
  }>
  knowledgeSelections?: Array<{
    rumorNumber: number
    propagationLocationNumber: number
    confirmationCandidateNumbers: number[]
  }>
  achievementCandidateNumbers?: number[]
  endingEligibilitySelections?: Array<{
    endingNumber: number
    requiredQuestCandidateNumbers: number[]
    anyQuestCandidateGroups: number[][]
    requiredFactionAffinities: Array<{ candidateNumber: number; minimum: number }>
    requiredRecipeCandidateNumbers: number[]
  }>
}

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_4855444663c7e1ace64c3fc6", `[text-open-world-quest-finalize] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort(); const expected = [...keys].sort()
  if (actual.length !== expected.length || expected.some((key, index) => actual[index] !== key)) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_6fd80426339873303a06df72",`${sfDetailP02}字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
}
function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 2_000): string {
  if (typeof value !== 'string') fail(((sfDetailP03)=>new SfProjectCopyText("/source_b4ca52f044d53279bba2a7f2",`${sfDetailP03}必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const normalized = value.trim().normalize('NFC')
  if (!normalized || normalized.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_403a0f05f6331beee3ce5a19",`${sfDetailP04}为空或过长`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return normalized
}
function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isSafeInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP05,sfDetailP12,sfDetailP2)=>new SfProjectCopyText("/source_517e7535b4cf8b9f18b8d611",`${sfDetailP05}必须是${sfDetailP12}到${sfDetailP2}之间的整数`,{p0:sfDetailP05,p1:sfDetailP12,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(minimum),sfCopyParameter(maximum)))
  return Number(value)
}
function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_dccb469b768192b0eb854f95",`${sfDetailP06}不在允许闭集`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value as T
}
function stringArray(value: unknown, label: string | SfProjectCopyFragment, maximum = 12): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP07,sfDetailP13)=>new SfProjectCopyText("/source_0304db48f782d874b2187b53",`${sfDetailP07}必须是最多${sfDetailP13}项数组`,{p0:sfDetailP07,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  const values = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 120))
  if (new Set(values.map(item => item.toLocaleLowerCase('zh-CN'))).size !== values.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_7f039c11a031e6ab37de339b",`${sfDetailP08}不能重复`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return values
}
function unique(rows: ProductBuildArtifactRecordV1[], key: string): ProductBuildArtifactRecordV1 {
  const matched = rows.filter(row => row.artifactKey === key && (row.status === 'accepted' || row.status === 'carried-forward'))
  if (matched.length !== 1) fail(((sfDetailP09)=>new SfProjectCopyText("/source_be48d5009907a9769ab3c7c9",`需要唯一已验收Artifact:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(key)))
  return matched[0]!
}
function artifact<T>(row: ProductBuildArtifactRecordV1, key: string): T {
  if (row.artifactKey !== key || row.kind !== key) fail(((sfDetailP010)=>new SfProjectCopyText("/source_5e8ef2e4a10523dc4e014d32",`Artifact身份错误:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(key)))
  try { return JSON.parse(row.payloadJson) as T } catch { return fail(((sfDetailP011)=>new SfProjectCopyText("/source_e00cbb72251a1e215b2ff871",`Artifact JSON损坏:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(key))) }
}
async function assertOwnHash(value: Record<string, unknown>, hashKey: string, label: string | SfProjectCopyFragment): Promise<void> {
  const ownHash = value[hashKey]
  if (!isSha256Hash(ownHash)) fail(((sfDetailP012)=>new SfProjectCopyText("/source_c933927cb7ea114e38c0c600",`${sfDetailP012} Hash字段无效`,{p0:sfDetailP012}))(sfCopyParameter(label)))
  const body = { ...value }; delete body[hashKey]
  if (await hashProductProductionValueV2(body) !== ownHash) fail(((sfDetailP013)=>new SfProjectCopyText("/source_c50946ff4b2b5f961eb74149",`${sfDetailP013} Hash不匹配`,{p0:sfDetailP013}))(sfCopyParameter(label)))
}
function same(left: string[], right: string[]): boolean {
  return canonicalProductProductionJsonV2([...left].sort()) === canonicalProductProductionJsonV2([...right].sort())
}
function pushUnique<T extends { key: string }>(rows: T[], value: T, label: string | SfProjectCopyFragment): void {
  if (rows.some(row => row.key === value.key)) fail(((sfDetailP014,sfDetailP14)=>new SfProjectCopyText("/source_9d02ea06e9ca88f40b3e5a89",`${sfDetailP014}稳定键重复:${sfDetailP14}`,{p0:sfDetailP014,p1:sfDetailP14}))(sfCopyParameter(label),sfCopyParameter(value.key)))
  rows.push(value)
}

function definitionsForRequirement(
  context: Omit<TextOpenWorldQuestFinalizeInputContextV1, 'objectiveBindingDemands' | 'contextSelectionHash'>,
  requirement: TextOpenWorldContentRequirementManifestV1['requirements'][number],
): { kind: TextOpenWorldQuestBindingDefinitionKindV1; keys: string[] } {
  const matched = <T extends { key: string; fulfilledRequirementKeys: string[] }>(rows: T[]) => rows
    .filter(row => row.fulfilledRequirementKeys.includes(requirement.key)).map(row => row.key)
  if (requirement.kind === 'actor') return { kind: 'actor', keys: matched(context.npcRuntimeCatalog.actors) }
  if (requirement.kind === 'faction') return { kind: 'faction', keys: matched(context.npcRuntimeCatalog.factions) }
  if (requirement.kind === 'enemy') return { kind: 'enemy', keys: matched(context.enemyEncounterCatalog.enemies) }
  if (requirement.kind === 'encounter') return { kind: 'encounter', keys: matched(context.enemyEncounterCatalog.encounters) }
  if (requirement.kind === 'item' || requirement.kind === 'equipment' || requirement.kind === 'material') {
    return { kind: 'item', keys: matched(context.itemRewardCatalog.items) }
  }
  if (requirement.kind === 'skill') return { kind: 'skill', keys: matched(context.progressionCatalogs.skills) }
  if (requirement.kind === 'recipe') return { kind: 'recipe', keys: matched(context.craftingEconomyCatalog.recipes) }
  if (requirement.kind === 'vendor') return { kind: 'vendor', keys: matched(context.craftingEconomyCatalog.vendors) }
  if (requirement.kind === 'reward') return { kind: 'reward', keys: matched(context.itemRewardCatalog.rewardContracts) }
  if (requirement.kind === 'location-interaction') return { kind: 'interaction', keys: matched(context.mapInteractionCatalog.interactions) }
  return { kind: 'action', keys: [] }
}

function buildObjectiveDemands(
  context: Omit<TextOpenWorldQuestFinalizeInputContextV1, 'objectiveBindingDemands' | 'contextSelectionHash'>,
): ObjectiveBindingDemandV1[] {
  return context.questSkeletons.objectives.map((objective, index) => ({
    objectiveNumber: index + 1,
    objectiveKey: objective.key,
  }))
}

type RegionRumorV1 = TextOpenWorldRegionNarrativePacksV1['packs'][number]['rumors'][number]
type GovernedRegionRumorV1 = RegionRumorV1 & {
  truthSummary: string
  reliability: 'uncertain' | 'likely' | 'confirmed'
  subjectKind: 'location' | 'actor' | 'faction' | 'lore' | 'quest-clue'
  subjectSourceKey: string | null
  minimumRevealGate: {
    kind: 'regional-public' | 'mainline-stage-complete' | 'significant-stage-complete'
    stageKey: string | null
  }
}

function governedRumor(value: RegionRumorV1): value is GovernedRegionRumorV1 {
  return typeof value.truthSummary === 'string'
    && ['uncertain', 'likely', 'confirmed'].includes(value.reliability ?? '')
    && ['location', 'actor', 'faction', 'lore', 'quest-clue'].includes(value.subjectKind ?? '')
    && (typeof value.subjectSourceKey === 'string' || value.subjectSourceKey === null)
    && value.minimumRevealGate != null
    && ['regional-public', 'mainline-stage-complete', 'significant-stage-complete'].includes(value.minimumRevealGate.kind)
    && (typeof value.minimumRevealGate.stageKey === 'string' || value.minimumRevealGate.stageKey === null)
}

function protectedQuestCandidates(context: QuestFinalizeContextWithoutHashV1): KnowledgeConfirmationCandidateV1[] {
  return context.questSkeletons.quests.filter(quest => (
    (quest.type === 'mainline' || quest.type === 'significant')
    && quest.lifecyclePlan.lifecyclePolicy === 'protected-wait'
    && !quest.lifecyclePlan.repeatable
    && context.itemRewardCatalog.rewardContracts.some(reward => reward.sourceKind === 'quest' && reward.sourceSemanticKey === quest.key)
  )).map(quest => ({
    candidateNumber: 0,
    sourceKind: 'quest-reward-claim' as const,
    sourceKey: quest.key,
  }))
}

function endingCandidates(context: QuestFinalizeContextWithoutHashV1): KnowledgeConfirmationCandidateV1[] {
  return [...context.mainlineThread.endingRoutes]
    .sort((left, right) => context.mainlineThread.thread.endingKeys.indexOf(left.endingKey)
      - context.mainlineThread.thread.endingKeys.indexOf(right.endingKey))
    .map(route => ({
      candidateNumber: 0,
      sourceKind: 'ending-action' as const,
      sourceKey: route.endingKey,
    }))
}

function numberedCandidates(values: KnowledgeConfirmationCandidateV1[]): KnowledgeConfirmationCandidateV1[] {
  const uniqueValues = values.filter((value, index) => values.findIndex(candidate => (
    candidate.sourceKind === value.sourceKind && candidate.sourceKey === value.sourceKey
  )) === index)
  return uniqueValues.map((value, index) => ({ ...value, candidateNumber: index + 1 }))
}

function confirmationCandidatesForRumor(input: {
  context: QuestFinalizeContextWithoutHashV1
  regionKey: string
  rumor: GovernedRegionRumorV1
}): KnowledgeConfirmationCandidateV1[] {
  const protectedQuests = protectedQuestCandidates(input.context)
  const endings = endingCandidates(input.context)
  const gate = input.rumor.minimumRevealGate
  let quests: KnowledgeConfirmationCandidateV1[] = []
  if (gate.kind === 'regional-public') {
    quests = protectedQuests.filter(candidate => input.context.questSkeletons.quests
      .find(quest => quest.key === candidate.sourceKey)?.regionKeys.includes(input.regionKey))
    if (!quests.length) quests = protectedQuests
  } else if (gate.kind === 'mainline-stage-complete') {
    const gateStage = input.context.mainlineThread.stages.find(stage => stage.key === gate.stageKey)
      ?? fail(((sfDetailP015)=>new SfProjectCopyText("/source_d43c848c71a7a71b9b53a41c",`传闻主线门槛不存在:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(input.rumor.key)))
    quests = protectedQuests.filter(candidate => {
      const quest = input.context.questSkeletons.quests.find(item => item.key === candidate.sourceKey)
      const stage = quest?.source.kind === 'mainline-stage'
        ? input.context.mainlineThread.stages.find(item => item.key === quest.source.sourceKey)
        : null
      // The reward for the quest compiled from the gate stage is claimed only
      // after that quest has completed, so the gate stage itself is a valid
      // confirmation owner. Never require an artificial later mainline stage.
      return stage != null && stage.order >= gateStage.order
    })
  } else {
    const gateStage = input.context.significantThreads.stages.find(stage => stage.key === gate.stageKey)
      ?? fail(((sfDetailP016)=>new SfProjectCopyText("/source_4bb73612a1cd3cc9b294f5b8",`传闻重要支线门槛不存在:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(input.rumor.key)))
    quests = protectedQuests.filter(candidate => {
      const quest = input.context.questSkeletons.quests.find(item => item.key === candidate.sourceKey)
      const stage = quest?.source.kind === 'significant-stage'
        ? input.context.significantThreads.stages.find(item => item.key === quest.source.sourceKey)
        : null
      return stage != null && stage.threadKey === gateStage.threadKey && stage.order >= gateStage.order
    })
  }
  // A global ending is not proof that an arbitrary significant thread reached
  // its gated stage. Significant rumors therefore stay confirmable only by a
  // reward in that same thread at or after the gate.
  const result = numberedCandidates([
    ...quests,
    ...(gate.kind === 'significant-stage-complete' ? [] : endings),
  ])
  if (!result.length) fail(((sfDetailP017)=>new SfProjectCopyText("/source_0667631fd42eaa7bd7c97878",`传闻缺少可保证到达的确认候选:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(input.rumor.key)))
  return result
}

function buildKnowledgeProductionDemands(context: QuestFinalizeContextWithoutHashV1): {
  governed: boolean
  knowledgeBindingDemands: KnowledgeBindingDemandV1[]
  achievementBindingCandidates: AchievementBindingCandidateV1[]
} {
  const rows = context.regionNarrativePacks.packs.flatMap(pack => pack.rumors.map(rumor => ({ pack, rumor })))
  const governedCount = rows.filter(row => governedRumor(row.rumor)).length
  const anyGovernedField = rows.some(({ rumor }) => rumor.truthSummary !== undefined
    || rumor.reliability !== undefined || rumor.subjectKind !== undefined
    || rumor.subjectSourceKey !== undefined || rumor.minimumRevealGate !== undefined)
  if (anyGovernedField && governedCount !== rows.length) fail(new SfProjectCopyText("/source_dd0c192508c8ce43ba997388",'P7传闻治理字段只能全部存在或全部缺失'))
  if (!rows.length || governedCount === 0) {
    return { governed: false, knowledgeBindingDemands: [], achievementBindingCandidates: [] }
  }
  const knowledgeBindingDemands = rows.map(({ pack, rumor }, index) => {
    if (!governedRumor(rumor)) fail(((sfDetailP018)=>new SfProjectCopyText("/source_09fec40001c0870bc5b1ef8d",`P7传闻治理字段缺失:${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(rumor.key)))
    const propagationLocationCandidates = context.mapInteractionCatalog.locations
      .filter(location => location.regionKey === pack.regionKey)
      .sort((left, right) => left.order - right.order || left.key.localeCompare(right.key))
      .map((location, locationIndex) => ({ candidateNumber: locationIndex + 1, locationKey: location.key }))
    if (!propagationLocationCandidates.length) fail(((sfDetailP019)=>new SfProjectCopyText("/source_97a4e86dba5f9d343857c2c3",`传闻地区缺少传播地点:${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(rumor.key)))
    return {
      rumorNumber: index + 1,
      sourceRumorKey: rumor.key,
      regionKey: pack.regionKey,
      propagationLocationCandidates,
      confirmationCandidates: confirmationCandidatesForRumor({ context, regionKey: pack.regionKey, rumor }),
    }
  })
  const achievementBindingCandidates = numberedCandidates([
    ...protectedQuestCandidates(context),
    ...endingCandidates(context),
  ])
  if (achievementBindingCandidates.length < 3
    || !achievementBindingCandidates.some(candidate => candidate.sourceKind === 'quest-reward-claim')
    || !achievementBindingCandidates.some(candidate => candidate.sourceKind === 'ending-action')) {
    fail(new SfProjectCopyText("/source_829b0575ae47cac67a6a9f1e",'首版需要至少三个且同时覆盖受保护任务与结局的成就候选'))
  }
  return { governed: true, knowledgeBindingDemands, achievementBindingCandidates }
}

function buildEndingEligibilityDemands(context: QuestFinalizeContextWithoutHashV1, locale?: LangCode): EndingEligibilityDemandV1[] {
  const candidates: EndingEligibilityCandidateV1[] = []
  const addCandidate = (candidate: Omit<EndingEligibilityCandidateV1, 'candidateNumber'>) => {
    if (candidates.some(item => item.kind === candidate.kind && item.sourceKey === candidate.sourceKey)) return
    candidates.push({ ...candidate, candidateNumber: candidates.length + 1 })
  }
  for (const thread of context.significantThreads.threads) {
    const orderedStages = context.significantThreads.stages
      .filter(stage => stage.threadKey === thread.key)
      .sort((left, right) => left.order - right.order)
    const finalStage = orderedStages[orderedStages.length - 1] ?? fail(((sfDetailP020)=>new SfProjectCopyText("/source_9e268dafd5e12bf8732579b3",`重要故事线缺少最终阶段:${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(thread.key)))
    const quest = context.questSkeletons.quests.find(item => (
      item.type === 'significant'
      && item.storylineKey === thread.key
      && item.source.kind === 'significant-stage'
      && item.source.sourceKey === finalStage.key
    )) ?? fail(((sfDetailP021)=>new SfProjectCopyText("/source_e58c4dbb7c605149a5bf5c31",`重要故事线最终阶段缺少任务骨架:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(thread.key)))
    addCandidate({
      kind: 'quest-complete', sourceKey: quest.key, title: quest.title,
      summary: ((p0) => sfProductionInstructionText(locale, "/source_6d9f822cd069d6e2a74b8677", `完成重要故事线“${p0}”的最终任务。`, { p0: p0 }))(String(thread.title)), questType: 'significant', storylineKey: thread.key,
    })
  }
  context.questSkeletons.quests
    .filter(quest => quest.type === 'ordinary' && quest.lifecyclePlan.instantiationPolicy === 'session-start')
    .sort((left, right) => left.order - right.order || left.key.localeCompare(right.key))
    .forEach(quest => addCandidate({
      kind: 'quest-complete', sourceKey: quest.key, title: quest.title,
      summary: sfProductionInstructionText(locale, "/source_273ae8b618bdb91d4705fd50", '完成一项发布时已存在、可以永久记录结果的普通支线。'), questType: 'ordinary', storylineKey: quest.storylineKey,
    }))
  ;[...context.npcRuntimeCatalog.factions]
    .sort((left, right) => left.order - right.order || left.key.localeCompare(right.key))
    .forEach(faction => addCandidate({
      kind: 'faction-affinity', sourceKey: faction.key, title: faction.title,
      summary: faction.publicGoal, questType: null, storylineKey: null,
    }))
  ;[...context.craftingEconomyCatalog.recipes]
    .sort((left, right) => left.order - right.order || left.key.localeCompare(right.key))
    .forEach(recipe => addCandidate({
      kind: 'recipe-known', sourceKey: recipe.key, title: recipe.title,
      summary: recipe.description, questType: null, storylineKey: null,
    }))
  if (candidates.length < 2) fail(new SfProjectCopyText("/source_38b8569cfe4c575b2633f0e8",'结局资格至少需要两个可区分的闭集候选'))
  return [...context.mainlineThread.endingRoutes]
    .sort((left, right) => context.mainlineThread.thread.endingKeys.indexOf(left.endingKey)
      - context.mainlineThread.thread.endingKeys.indexOf(right.endingKey))
    .map((route, index) => ({
      endingNumber: index + 1,
      endingKey: route.endingKey,
      title: route.decisivePlayerValue,
      eligiblePathSummary: route.routeSummary,
      candidates: candidates.map(candidate => ({ ...candidate })),
    }))
}

/** P6 reserves semantics, not final catalog identities. Never infer people from a thread number. */
function buildStoryConsequenceDemands(context: QuestFinalizeContextWithoutHashV1, locale?: LangCode) {
  let consequenceNumber = 0
  return context.significantThreads.stages.flatMap(stage => stage.localConsequencePlans.map(plan => {
    const thread = context.significantThreads.threads.find(item => item.key === stage.threadKey)
      ?? fail(((sfDetailP022)=>new SfProjectCopyText("/source_06907d2b23d99cb528857f04",`重要故事后果缺少来源故事:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(plan.key)))
    const storyQuestKeys = new Set(context.questSkeletons.quests
      .filter(quest => quest.storylineKey === thread.key).map(quest => quest.key))
    const objectiveKeys = new Set(context.questSkeletons.objectives
      .filter(objective => storyQuestKeys.has(objective.questKey)).map(objective => objective.key))
    const itemRequirementKeys = new Set(context.contentRequirementManifest.requirements
      .filter(requirement => requirement.kind === 'item' && requirement.consumerRefs.some(ref => (
        ref.kind === 'quest-objective' && objectiveKeys.has(ref.consumerKey)
      ))).map(requirement => requirement.key))
    const candidates: Array<{ kind: 'actor' | 'faction' | 'region' | 'morality' | 'currency' | 'item'; key: string; title: string }> = []
    if (plan.kind === 'npc-attitude') {
      context.npcRuntimeCatalog.actors.filter(actor => actor.demandKind !== 'service-replacement'
        && thread.regionKeys.includes(actor.regionKey)).forEach(actor => candidates.push({ kind: 'actor', key: actor.key, title: actor.name }))
    } else if (plan.kind === 'faction-affinity') {
      context.npcRuntimeCatalog.factions.forEach(faction => candidates.push({ kind: 'faction', key: faction.key, title: faction.title }))
    } else if (plan.kind === 'regional-state') {
      context.mapInteractionCatalog.regions.filter(region => thread.regionKeys.includes(region.key))
        .forEach(region => candidates.push({ kind: 'region', key: region.key, title: region.title }))
    } else if (plan.kind === 'morality') {
      candidates.push({ kind: 'morality', key: 'player.morality', title: sfProductionInstructionText(locale, "/source_e5287671f03ff86c8b6c3a71", '玩家道德倾向') })
    } else {
      candidates.push({ kind: 'currency', key: 'player.currency', title: sfProductionInstructionText(locale, "/source_588adfacc6db27ce4a5126c2", '玩家货币（仅适用于明确的金钱得失）') })
      // Story evidence is an inventory item, not currency. Only this story's declared items
      // may be granted; removals are excluded to avoid an unguarded completion cost.
      if (plan.direction !== 'decrease') context.itemRewardCatalog.items
        .filter(item => item.fulfilledRequirementKeys.some(key => itemRequirementKeys.has(key)))
        .forEach(item => candidates.push({ kind: 'item', key: item.key, title: item.title }))
    }
    if (!candidates.length) fail(((sfDetailP023)=>new SfProjectCopyText("/source_589b8ecd113253dfcc7662e0",`重要故事后果缺少可绑定的目录目标:${sfDetailP023}`,{p0:sfDetailP023}))(sfCopyParameter(plan.key)))
    return {
      consequenceNumber: ++consequenceNumber, consequencePlanKey: plan.key, kind: plan.kind,
      description: plan.description,
      allowedDirections: plan.direction === 'change' && plan.kind !== 'regional-state'
        ? ['increase', 'decrease'] as const : [plan.direction],
      targetCandidates: candidates.map((candidate, index) => ({ ...candidate, candidateNumber: index + 1 })),
    }
  }))
}

function projectStoryConsequenceTable(context: QuestFinalizeContextWithoutHashV1, locale?: LangCode) {
  const fields = ['consequenceNumber', 'consequencePlanKey', 'kind', 'description', 'allowedDirections', 'targetCandidateSet'] as const
  const candidateFields = ['candidateNumber', 'kind', 'key', 'title'] as const
  const candidateSets: unknown[][][] = []
  const encodedSets: string[] = []
  const rows = buildStoryConsequenceDemands(context, locale).map(demand => {
    const candidates = demand.targetCandidates.map(candidate => candidateFields.map(key => candidate[key]))
    const encoded = canonicalProductProductionJsonV2(candidates)
    let targetCandidateSet = encodedSets.indexOf(encoded)
    if (targetCandidateSet < 0) {
      targetCandidateSet = candidateSets.length
      candidateSets.push(candidates); encodedSets.push(encoded)
    }
    return fields.map(field => field === 'targetCandidateSet' ? targetCandidateSet : demand[field])
  })
  return { format: 'story-consequence-table-v1', fields, candidateFields, candidateSets, rows }
}

async function validateUpstream(context: Omit<TextOpenWorldQuestFinalizeInputContextV1, 'contextSelectionHash'>): Promise<void> {
  if (context.mainlineRecognitionContract !== undefined && (context.mainlineRecognitionContract !== MAINLINE_RECOGNITION_CONTRACT_V1
    || context.objectiveEvidenceContract !== 'action-paths-v2')) fail(new SfProjectCopyText("/source_b4c6a706552b60cc881f50aa",'主线认可合同缺少有效的实际操作路径基线'))
  if (context.uniqueRewardGrantContract !== undefined
    && (context.uniqueRewardGrantContract !== 'preserve-held-v1'
      || context.itemAcquisitionContract !== 'fixed-objective-items-v1'
      || context.objectiveFulfillmentContract !== 'fixed-objectives-v1'
      || context.storyOutcomeContract !== 'governed-v19')) {
    fail(new SfProjectCopyText("/source_7d38118e101c7046470f6c77",'唯一物品奖励合同缺少有效的固定任务获取基线'))
  }
  if (context.objectiveEvidenceContract !== undefined && (context.objectiveEvidenceContract !== 'action-paths-v2'
    || context.uniqueRewardGrantContract !== 'preserve-held-v1')) fail(new SfProjectCopyText("/source_c2f27949006891277064d54c",'实际操作路径合同缺少唯一物品保护基线'))
  if (context.objectiveFulfillmentContract !== undefined
    && (context.objectiveFulfillmentContract !== 'fixed-objectives-v1' || context.storyOutcomeContract !== 'governed-v19')) {
    fail(new SfProjectCopyText("/source_a2ef8efae28063878aaee3d8",'固定任务操作证据合同无效'))
  }
  if (context.questLifecycleContract !== undefined && context.questLifecycleContract !== 'governed-v16') {
    fail(new SfProjectCopyText("/source_718beaf635060cf56fc74093",'Quest生命周期生产合同无效'))
  }
  if (context.combatMechanicsContract !== undefined && context.combatMechanicsContract !== 'governed-v17') {
    fail(new SfProjectCopyText("/source_8a5d2dae1ec5b93d2e2d289c",'结构化战斗机制生产合同无效'))
  }
  if (context.knowledgeProgressContract !== undefined && context.knowledgeProgressContract !== 'governed-v18') {
    fail(new SfProjectCopyText("/source_7cddf5a9c90e8aa4215f23da",'Knowledge进展生产合同无效'))
  }
  if (context.storyOutcomeContract !== undefined && context.storyOutcomeContract !== 'governed-v19') {
    fail(new SfProjectCopyText("/source_48081b453b4b9b6a97a77037",'重要故事后果与结局资格生产合同无效'))
  }
  if (context.combatMechanicsContract === 'governed-v17'
    && context.progressionCatalogs.governance.structuredCombatSemanticsReady !== true) {
    fail(new SfProjectCopyText("/source_d3dd3087b414ed2768fb1d62",'结构化战斗机制合同缺少已验收的P8语义'))
  }
  const knowledgeProduction = buildKnowledgeProductionDemands(context)
  if (knowledgeProduction.governed !== (context.knowledgeProgressContract === 'governed-v18')) {
    fail(new SfProjectCopyText("/source_73f5e4d52289e131644ea173",'Knowledge进展合同与P7传闻治理状态不一致'))
  }
  if (context.knowledgeProgressContract === 'governed-v18') {
    if (canonicalProductProductionJsonV2(context.knowledgeBindingDemands)
        !== canonicalProductProductionJsonV2(knowledgeProduction.knowledgeBindingDemands)
      || canonicalProductProductionJsonV2(context.achievementBindingCandidates)
        !== canonicalProductProductionJsonV2(knowledgeProduction.achievementBindingCandidates)) {
      fail(new SfProjectCopyText("/source_cf9b593489ed75505bdc2825",'Knowledge/成就候选不是上游目录的确定性投影'))
    }
  } else if (context.knowledgeBindingDemands !== undefined || context.achievementBindingCandidates !== undefined) {
    fail(new SfProjectCopyText("/source_34e6e33261f4c3236e87c3e8",'历史P8F Context不能携带Knowledge/成就候选'))
  }
  if (context.storyOutcomeContract === 'governed-v19') {
    const expectedDemands = buildEndingEligibilityDemands(context)
    if (canonicalProductProductionJsonV2(context.endingEligibilityDemands)
      !== canonicalProductProductionJsonV2(expectedDemands)) {
      fail(new SfProjectCopyText("/source_4481c103ce6d6dca94d3a44c",'结局资格候选不是受治理上游目录的确定性投影'))
    }
    for (const stage of context.significantThreads.stages) {
      for (const consequence of stage.localConsequencePlans) {
        if (consequence.runtimeBinding.status !== 'effect-unbound'
          || consequence.runtimeBinding.conditionKeys.length
          || consequence.runtimeBinding.effectKeys.length) {
          fail(((sfDetailP024)=>new SfProjectCopyText("/source_9077d3ac9a2314ef284e7571",`重要故事后果已经被上游越权绑定:${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(consequence.key)))
        }
      }
    }
  } else if (context.endingEligibilityDemands !== undefined) {
    fail(new SfProjectCopyText("/source_560e59a356a8a3dff68a4948",'历史P8F Context不能携带结局资格候选'))
  }
  const artifacts: Array<[Record<string, unknown>, string, string]> = [
    [context.mainlineThread as unknown as Record<string, unknown>, 'mainlineThreadHash', 'MainlineThread'],
    [context.significantThreads as unknown as Record<string, unknown>, 'significantThreadsHash', 'SignificantThreads'],
    [context.regionNarrativePacks as unknown as Record<string, unknown>, 'regionNarrativePacksHash', 'RegionNarrativePacks'],
    [context.questSkeletons as unknown as Record<string, unknown>, 'questSkeletonsHash', 'QuestSkeletons'],
    [context.contentRequirementManifest as unknown as Record<string, unknown>, 'contentRequirementManifestHash', 'Manifest'],
    [context.progressionCatalogs as unknown as Record<string, unknown>, 'progressionCatalogsHash', 'ProgressionCatalogs'],
    [context.enemyEncounterCatalog as unknown as Record<string, unknown>, 'enemyEncounterCatalogHash', 'EncounterCatalog'],
    [context.itemRewardCatalog as unknown as Record<string, unknown>, 'itemRewardCatalogHash', 'ItemRewardCatalog'],
    [context.craftingEconomyCatalog as unknown as Record<string, unknown>, 'craftingEconomyCatalogHash', 'CraftingEconomyCatalog'],
    [context.npcRuntimeCatalog as unknown as Record<string, unknown>, 'npcRuntimeCatalogHash', 'NpcRuntimeCatalog'],
    [context.mapInteractionCatalog as unknown as Record<string, unknown>, 'mapInteractionCatalogHash', 'MapInteractionCatalog'],
  ]
  for (const [value, hashKey, label] of artifacts) await assertOwnHash(value, hashKey, label)
  const productValues = artifacts.map(([value]) => value.productInstanceKey)
  if (productValues.some(key => key !== context.productInstanceKey)
    || context.questSkeletons.mainlineThreadHash !== context.mainlineThread.mainlineThreadHash
    || context.questSkeletons.significantThreadsHash !== context.significantThreads.significantThreadsHash
    || context.questSkeletons.regionNarrativePacksHash !== context.regionNarrativePacks.regionNarrativePacksHash
    || context.contentRequirementManifest.questSkeletonsHash !== context.questSkeletons.questSkeletonsHash
    || context.progressionCatalogs.questSkeletonsHash !== context.questSkeletons.questSkeletonsHash
    || context.enemyEncounterCatalog.questSkeletonsHash !== context.questSkeletons.questSkeletonsHash
    || context.itemRewardCatalog.questSkeletonsHash !== context.questSkeletons.questSkeletonsHash
    || context.craftingEconomyCatalog.questSkeletonsHash !== context.questSkeletons.questSkeletonsHash
    || context.npcRuntimeCatalog.questSkeletonsHash !== context.questSkeletons.questSkeletonsHash
    || context.mapInteractionCatalog.questSkeletonsHash !== context.questSkeletons.questSkeletonsHash) {
    fail(new SfProjectCopyText("/source_7910d4c4f694651f4a2b88cc",'P8F上游身份或Hash链不一致'))
  }
  const requirementManifestHash = context.contentRequirementManifest.contentRequirementManifestHash
  if ([
    context.progressionCatalogs.contentRequirementManifestHash,
    context.enemyEncounterCatalog.contentRequirementManifestHash,
    context.itemRewardCatalog.contentRequirementManifestHash,
    context.craftingEconomyCatalog.contentRequirementManifestHash,
    context.npcRuntimeCatalog.contentRequirementManifestHash,
    context.mapInteractionCatalog.contentRequirementManifestHash,
  ].some(hash => hash !== requirementManifestHash)
    || context.enemyEncounterCatalog.progressionCatalogsHash !== context.progressionCatalogs.progressionCatalogsHash
    || context.itemRewardCatalog.progressionCatalogsHash !== context.progressionCatalogs.progressionCatalogsHash
    || context.itemRewardCatalog.enemyEncounterCatalogHash !== context.enemyEncounterCatalog.enemyEncounterCatalogHash
    || context.craftingEconomyCatalog.itemRewardCatalogHash !== context.itemRewardCatalog.itemRewardCatalogHash
    || context.npcRuntimeCatalog.craftingEconomyCatalogHash !== context.craftingEconomyCatalog.craftingEconomyCatalogHash
    || context.enemyEncounterCatalog.playerBuildHash !== context.progressionCatalogs.playerBuildHash
    || context.itemRewardCatalog.playerBuildHash !== context.progressionCatalogs.playerBuildHash
    || [
      context.enemyEncounterCatalog.gameplayRulesetHash,
      context.itemRewardCatalog.gameplayRulesetHash,
      context.craftingEconomyCatalog.gameplayRulesetHash,
      context.npcRuntimeCatalog.gameplayRulesetHash,
    ].some(hash => hash !== context.progressionCatalogs.gameplayRulesetHash)
    || [
      context.enemyEncounterCatalog.regionNarrativePacksHash,
      context.craftingEconomyCatalog.regionNarrativePacksHash,
      context.npcRuntimeCatalog.regionNarrativePacksHash,
      context.mapInteractionCatalog.regionNarrativePacksHash,
    ].some(hash => hash !== context.regionNarrativePacks.regionNarrativePacksHash)) {
    fail(new SfProjectCopyText("/source_8c1ff308343dc7352288695a",'P8F Gameplay Catalog来源链不一致'))
  }
  if (!context.questSkeletons.governance.allRuntimeBindingsUnbound
    || !context.progressionCatalogs.governance.allRuntimeBindingsUnbound
    || !context.itemRewardCatalog.governance.allRuntimeBindingsUnbound
    || !context.craftingEconomyCatalog.governance.allRuntimeBindingsUnbound
    || !context.mapInteractionCatalog.governance.allRuntimeBindingsUnbound
    || !context.npcRuntimeCatalog.governance.dialogueAndActionsDeferred
    || !context.enemyEncounterCatalog.governance.rewardsAndDropsDeferred) fail(new SfProjectCopyText("/source_862f515c1ccf3b991e1f901b",'P8F只能消费尚未跨模块绑定的目录'))
  for (const requirement of context.contentRequirementManifest.requirements) {
    const resolved = definitionsForRequirement(context, requirement)
    if (requirement.kind !== 'action' && resolved.keys.length < requirement.minimumCount) fail(((sfDetailP025)=>new SfProjectCopyText("/source_8b7557b76386904e74f6c6fb",`内容需求没有足量真实定义:${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(requirement.key)))
  }
  const expectedDemands = buildObjectiveDemands(context)
  if (canonicalProductProductionJsonV2(expectedDemands) !== canonicalProductProductionJsonV2(context.objectiveBindingDemands)) {
    fail(new SfProjectCopyText("/source_9e0a90a632562d219e895372",'objectiveBindingDemands不是上游目录的确定性投影'))
  }
}

async function loadContext(input: { scope: WorkspaceScope; productionId: number; buildId: number }): Promise<TextOpenWorldQuestFinalizeInputContextV1> {
  const [production, build, rows] = await Promise.all([
    db.productProductions.get(input.productionId), db.productBuilds.get(input.buildId),
    readAcceptedBuildArtifacts({ scope: input.scope, buildId: input.buildId }),
  ])
  if (!production || production.productType !== 'text-open-world'
    || !await assertRecordInScope(input.scope, 'productProductions', production, { owner: 'work' })) fail(new SfProjectCopyText("/source_20b37e88b30e27589ed461bf",'Production不存在、跨Work或类型错误'))
  if (!build || build.productionId !== production.id
    || !await assertRecordInScope(input.scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_403d7d07be76a6a31efc5de6",'Build不属于当前Production/Work'))
  const keys = [
    'text-open-world.mainline-thread', 'text-open-world.significant-threads', 'text-open-world.region-narrative-packs',
    'text-open-world.quest-skeletons', 'text-open-world.content-requirement-manifest',
    'text-open-world.progression-catalogs', 'text-open-world.enemy-encounter-catalog', 'text-open-world.item-reward-catalog',
    'text-open-world.crafting-economy-catalog', 'text-open-world.npc-runtime-catalog', 'text-open-world.map-interaction-catalog',
  ] as const
  const selected = Object.fromEntries(keys.map(key => [key, unique(rows, key)])) as Record<typeof keys[number], ProductBuildArtifactRecordV1>
  const values = keys.map(key => artifact<unknown>(selected[key], key))
  for (let index = 0; index < keys.length; index += 1) {
    if (await hashProductProductionValueV2(values[index]) !== selected[keys[index]].contentHash) fail(((sfDetailP026)=>new SfProjectCopyText("/source_b9da61e79ac71dadf8662531",`Artifact行Hash不匹配:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(keys[index])))
  }
  const base = {
    schema: 'storyforge.text-open-world-quest-finalize-input' as const, version: 1 as const,
    productInstanceKey: production.productionKey,
    mainlineThread: values[0] as TextOpenWorldMainlineThreadV1,
    significantThreads: values[1] as TextOpenWorldSignificantThreadsV1,
    regionNarrativePacks: values[2] as TextOpenWorldRegionNarrativePacksV1,
    questSkeletons: values[3] as TextOpenWorldQuestSkeletonsV1,
    contentRequirementManifest: values[4] as TextOpenWorldContentRequirementManifestV1,
    progressionCatalogs: values[5] as TextOpenWorldProgressionCatalogsV1,
    enemyEncounterCatalog: values[6] as TextOpenWorldEnemyEncounterCatalogV1,
    itemRewardCatalog: values[7] as TextOpenWorldItemRewardCatalogV1,
    craftingEconomyCatalog: values[8] as TextOpenWorldCraftingEconomyCatalogV1,
    npcRuntimeCatalog: values[9] as TextOpenWorldNpcRuntimeCatalogV1,
    mapInteractionCatalog: values[10] as TextOpenWorldMapInteractionCatalogV1,
  }
  const body: Omit<TextOpenWorldQuestFinalizeInputContextV1, 'contextSelectionHash'> = {
    ...base,
    objectiveBindingDemands: buildObjectiveDemands(base),
    questLifecycleContract: 'governed-v16',
    ...(base.progressionCatalogs.governance.structuredCombatSemanticsReady === true
      ? { combatMechanicsContract: 'governed-v17' as const }
      : {}),
  }
  const knowledgeProduction = buildKnowledgeProductionDemands(body)
  if (knowledgeProduction.governed) {
    body.knowledgeProgressContract = 'governed-v18'
    body.knowledgeBindingDemands = knowledgeProduction.knowledgeBindingDemands
    body.achievementBindingCandidates = knowledgeProduction.achievementBindingCandidates
  }
  body.storyOutcomeContract = 'governed-v19'
  body.objectiveFulfillmentContract = 'fixed-objectives-v1'
  body.itemAcquisitionContract = 'fixed-objective-items-v1'
  body.uniqueRewardGrantContract = 'preserve-held-v1'
  body.objectiveEvidenceContract = 'action-paths-v2'
  body.mainlineRecognitionContract = MAINLINE_RECOGNITION_CONTRACT_V1
  body.endingEligibilityDemands = buildEndingEligibilityDemands(body)
  await validateUpstream(body)
  const context = { ...body, contextSelectionHash: await hashProductProductionValueV2(body) }
  return context
}

export async function readTextOpenWorldQuestFinalizeInputContextV1(input: AssembleContextInput): Promise<string> {
  if (!input.scope || !Number.isSafeInteger(input.productProductionId) || !Number.isSafeInteger(input.productBuildId)) fail(new SfProjectCopyText("/source_c0b49ecc6b1fbd8757c9ccf2",'Context读取缺少scope/production/build selector'))
  const context = await loadContext({ scope: input.scope, productionId: input.productProductionId!, buildId: input.productBuildId! })
  const text = canonicalProductProductionJsonV2(context)
  if (context.objectiveEvidenceContract) assertModelInputBudget(context, text, input.inputBudgetTokens ?? input.inputBudgetMaxTokens, input.locale)
  return text
}

async function parseContext(value: string): Promise<TextOpenWorldQuestFinalizeInputContextV1> {
  let context: TextOpenWorldQuestFinalizeInputContextV1
  try { context = JSON.parse(value) as TextOpenWorldQuestFinalizeInputContextV1 } catch { return fail(new SfProjectCopyText("/source_a4a7993371d492fa2bcb3cbe",'Context JSON损坏')) }
  if (context.schema !== 'storyforge.text-open-world-quest-finalize-input' || context.version !== 1) fail(new SfProjectCopyText("/source_7ae0abd42dc46a8c697bbe5d",'Context身份无效'))
  const { contextSelectionHash, ...body } = context
  await validateUpstream(body)
  if (!isSha256Hash(contextSelectionHash) || await hashProductProductionValueV2(body) !== contextSelectionHash) fail(new SfProjectCopyText("/source_efc339741d1d8f6fbff06ee7",'Context选择Hash不匹配'))
  return context
}

function parseDraft(value: unknown, context: TextOpenWorldQuestFinalizeInputContextV1): QuestFinalizeDraftV1 {
  const root = record(value, 'draft')
  const governedKnowledge = context.knowledgeProgressContract === 'governed-v18'
  const governedStoryOutcome = context.storyOutcomeContract === 'governed-v19'
  const hasKnowledgeSelections = Object.prototype.hasOwnProperty.call(root, 'knowledgeSelections')
  const hasAchievementSelections = Object.prototype.hasOwnProperty.call(root, 'achievementCandidateNumbers')
  if (governedKnowledge && hasKnowledgeSelections !== hasAchievementSelections) {
    fail(new SfProjectCopyText("/source_2efb7e311f5d264555076ad3",'Knowledge与成就模型选择字段必须同时存在或同时缺失'))
  }
  const explicitKnowledgeSelections = governedKnowledge && hasKnowledgeSelections && hasAchievementSelections
  const actionEvidence = context.objectiveEvidenceContract === 'action-paths-v2'
  const authorBound = Object.prototype.hasOwnProperty.call(root, 'authorContextSelectionHash')
  if (authorBound && (!actionEvidence || root.authorContextSelectionHash !== context.contextSelectionHash)) {
    fail(new SfProjectCopyText("/source_f6bc276b7601644f979b5a24",'作者修订候选的上下文已变化，请重新读取当前候选'))
  }
  const recognition = context.mainlineRecognitionContract === MAINLINE_RECOGNITION_CONTRACT_V1
  if (actionEvidence ? root.version !== (recognition ? 7 : 6) : root.version === 6 || root.version === 7) {
    fail(((sfDetailP027)=>new SfProjectCopyText("/source_7b875581a32fbc5588585254",`实际操作路径合同必须使用精确对应的draft v${sfDetailP027}`,{p0:sfDetailP027}))(sfCopyParameter(recognition ? 7 : 6)))
  }
  const preserveUniqueRewards = governedStoryOutcome && (root.version === 5 || actionEvidence)
  const explicitAcquisitions = governedStoryOutcome && (root.version === 4 || preserveUniqueRewards)
  const explicitFulfillment = governedStoryOutcome && (root.version === 3 || explicitAcquisitions)
  if (context.objectiveFulfillmentContract && !explicitFulfillment) fail(new SfProjectCopyText("/source_f28ec3dc6e6ef030227f84a6",'固定任务操作证据合同必须使用draft v3'))
  if (context.itemAcquisitionContract && !explicitAcquisitions) fail(new SfProjectCopyText("/source_255e4d78bc55f57de2aed8be",'任务物品获取合同必须使用draft v4'))
  if (context.uniqueRewardGrantContract && !preserveUniqueRewards) fail(new SfProjectCopyText("/source_b41bee0c5af8fdc87b1fb734",'唯一物品奖励合同必须使用draft v5'))
  if (explicitFulfillment && (context.questLifecycleContract !== 'governed-v16'
    || context.combatMechanicsContract !== 'governed-v17' || !governedKnowledge)) {
    fail(new SfProjectCopyText("/source_d7f8c7753780af425a9e89de",'固定任务操作证据需要完整的受治理生命周期、战斗与Knowledge基线'))
  }
  const explicitConsequences = governedStoryOutcome && (root.version === 2
    || explicitFulfillment && Object.prototype.hasOwnProperty.call(root, 'consequenceSelections'))
  exactKeys(root, [
    'schema', 'version', 'quests', 'objectives', 'decks', 'templates', 'randomEvents',
    ...(authorBound ? ['authorContextSelectionHash'] : []),
    ...(recognition ? ['mainlineRecognitionSelections'] : []),
    ...(explicitKnowledgeSelections ? ['knowledgeSelections', 'achievementCandidateNumbers'] : []),
    ...(governedStoryOutcome ? ['endingEligibilitySelections'] : []),
    ...(explicitConsequences ? ['consequenceSelections'] : []),
    ...(explicitFulfillment ? ['fulfillmentSelections'] : []),
    ...(explicitAcquisitions ? ['itemAcquisitionSelections'] : []),
  ], 'draft')
  if (root.schema !== 'storyforge.text-open-world-quest-finalize-draft'
    || (root.version !== 1 && !explicitConsequences && !explicitFulfillment)) fail(new SfProjectCopyText("/source_2e1053776524519cfa76c83f",'draft schema/version无效'))
  if (!Array.isArray(root.quests) || root.quests.length !== context.questSkeletons.quests.length) fail(((sfDetailP028)=>new SfProjectCopyText("/source_9bd03d05a491f24e2fba2cab",`quests必须与${sfDetailP028}项骨架一一对应`,{p0:sfDetailP028}))(sfCopyParameter(context.questSkeletons.quests.length)))
  const quests = root.quests.map((value, index) => {
    const row = record(value, `quests[${index}]`); exactKeys(row, ['questNumber', 'description', 'tags'], `quests[${index}]`)
    return {
      questNumber: integer(row.questNumber, `quests[${index}].questNumber`, 1, context.questSkeletons.quests.length),
      description: text(row.description, `quests[${index}].description`), tags: stringArray(row.tags, `quests[${index}].tags`, 8),
    }
  })
  if (quests.some((quest, index) => quest.questNumber !== index + 1)) fail(new SfProjectCopyText("/source_b9ba74d2574344118d467cf8",'quests必须按序精确覆盖'))
  if (!Array.isArray(root.objectives) || root.objectives.length !== context.objectiveBindingDemands.length) fail(((sfDetailP029)=>new SfProjectCopyText("/source_76e4781e9fb4ff6a52e51840",`objectives必须与${sfDetailP029}项目标一一对应`,{p0:sfDetailP029}))(sfCopyParameter(context.objectiveBindingDemands.length)))
  const objectives = root.objectives.map((value, index) => {
    const row = record(value, `objectives[${index}]`)
    exactKeys(row, ['objectiveNumber', 'description', 'successDescription', 'timeCostMinutes'], `objectives[${index}]`)
    return {
      objectiveNumber: integer(row.objectiveNumber, `objectives[${index}].objectiveNumber`, 1, context.objectiveBindingDemands.length),
      description: text(row.description, `objectives[${index}].description`),
      successDescription: text(row.successDescription, `objectives[${index}].successDescription`),
      timeCostMinutes: integer(row.timeCostMinutes, `objectives[${index}].timeCostMinutes`, 0, 60),
    }
  })
  if (objectives.some((objective, index) => objective.objectiveNumber !== index + 1)) fail(new SfProjectCopyText("/source_18938d94ca12a578a33c7715",'objectives必须按序精确覆盖'))
  if (!Array.isArray(root.decks) || root.decks.length !== context.mapInteractionCatalog.regions.length) fail(new SfProjectCopyText("/source_cbf9223c53760e3e43764b7f",'decks必须逐地区覆盖'))
  const decks = root.decks.map((value, index) => {
    const row = record(value, `decks[${index}]`)
    exactKeys(row, ['regionNumber', 'triggerKinds', 'maximumRevealed', 'maximumActive', 'cooldownMinutes', 'blankWeight'], `decks[${index}]`)
    const triggerKinds = stringArray(row.triggerKinds, `decks[${index}].triggerKinds`, TRIGGERS.length)
      .map((trigger, triggerIndex) => enumValue(trigger, TRIGGERS, `decks[${index}].triggerKinds[${triggerIndex}]`))
    if (!triggerKinds.length) fail(((sfDetailP030)=>new SfProjectCopyText("/source_efb1403af8ac8f40017db7eb",`decks[${sfDetailP030}]至少需要一种触发`,{p0:sfDetailP030}))(sfCopyParameter(index)))
    const maximumRevealed = integer(row.maximumRevealed, `decks[${index}].maximumRevealed`, 1, 4)
    const maximumActive = integer(row.maximumActive, `decks[${index}].maximumActive`, 1, 3)
    if (maximumActive > maximumRevealed) fail(((sfDetailP031)=>new SfProjectCopyText("/source_1cf054f71147c9b6e5c9d2e3",`decks[${sfDetailP031}] active不能超过revealed`,{p0:sfDetailP031}))(sfCopyParameter(index)))
    return {
      regionNumber: integer(row.regionNumber, `decks[${index}].regionNumber`, 1, context.mapInteractionCatalog.regions.length),
      triggerKinds, maximumRevealed, maximumActive,
      cooldownMinutes: integer(row.cooldownMinutes, `decks[${index}].cooldownMinutes`, 60, 1_440),
      blankWeight: integer(row.blankWeight, `decks[${index}].blankWeight`, 1, 100),
    }
  })
  if (decks.some((deck, index) => deck.regionNumber !== index + 1)) fail(new SfProjectCopyText("/source_c5432a87a1d529cfc1013e75",'decks必须按地区顺序精确覆盖'))
  if (governedKnowledge) {
    const knowledgeRegionKeys = new Set((context.knowledgeBindingDemands ?? []).map(demand => demand.regionKey))
    decks.forEach((deck, index) => {
      const region = context.mapInteractionCatalog.regions[index]!
      if (knowledgeRegionKeys.has(region.key)
        && !deck.triggerKinds.includes('rest')) {
        fail(((sfDetailP032)=>new SfProjectCopyText("/source_96e9a69a07b9f9895ca4dc7d",`decks[${sfDetailP032}]承载Knowledge传播时必须包含编译器保证可达的rest触发`,{p0:sfDetailP032}))(sfCopyParameter(index)))
      }
    })
  }
  const templateQuests = context.questSkeletons.quests.filter(quest => quest.type === 'template')
  if (!Array.isArray(root.templates) || root.templates.length !== templateQuests.length) fail(new SfProjectCopyText("/source_7d27ca1f7b1ae32081e767ce",'templates必须逐模板任务覆盖'))
  const categories = ['help', 'resource', 'exploration', 'conflict', 'mystery'] as const
  const templates = root.templates.map((value, index) => {
    const row = record(value, `templates[${index}]`)
    exactKeys(row, ['templateNumber', 'category', 'intensity', 'weight', 'cooldownMinutes'], `templates[${index}]`)
    return {
      templateNumber: integer(row.templateNumber, `templates[${index}].templateNumber`, 1, templateQuests.length),
      category: enumValue(row.category, categories, `templates[${index}].category`),
      intensity: integer(row.intensity, `templates[${index}].intensity`, 1, 6),
      weight: integer(row.weight, `templates[${index}].weight`, 1, 100),
      cooldownMinutes: integer(row.cooldownMinutes, `templates[${index}].cooldownMinutes`, 60, 10_080),
    }
  })
  if (templates.some((template, index) => template.templateNumber !== index + 1)) fail(new SfProjectCopyText("/source_4d81532b36381a0900853095",'templates必须按序精确覆盖'))
  const eventSeeds = context.regionNarrativePacks.packs.flatMap(pack => pack.randomEventSeeds.map(seed => ({ pack, seed })))
  if (!Array.isArray(root.randomEvents) || root.randomEvents.length !== eventSeeds.length) fail(new SfProjectCopyText("/source_2dece21a95c949f2ce64f42b",'randomEvents必须逐地区事件种子覆盖'))
  const eventKinds = ['atmosphere', 'resource', 'encounter', 'clue', 'quest-upgrade'] as const
  const randomEvents = root.randomEvents.map((value, index) => {
    const row = record(value, `randomEvents[${index}]`)
    exactKeys(row, ['seedNumber', 'description', 'kind', 'intensity', 'weight', 'cooldownMinutes', 'upgradeTemplateNumber'], `randomEvents[${index}]`)
    const seedNumber = integer(row.seedNumber, `randomEvents[${index}].seedNumber`, 1, eventSeeds.length)
    const source = eventSeeds[seedNumber - 1]!
    const regionTemplateIndexes = templateQuests.flatMap((quest, templateIndex) => quest.regionKeys.includes(source.pack.regionKey) ? [templateIndex + 1] : [])
    const upgradeTemplateNumber = row.upgradeTemplateNumber === null ? null
      : integer(row.upgradeTemplateNumber, `randomEvents[${index}].upgradeTemplateNumber`, 1, templateQuests.length)
    const kind = enumValue(row.kind, eventKinds, `randomEvents[${index}].kind`)
    if (governedKnowledge && kind === 'clue') fail(((sfDetailP033)=>new SfProjectCopyText("/source_72ed3e6570dc81576439b875",`randomEvents[${sfDetailP033}]不能绕过P7传闻绑定创建线索`,{p0:sfDetailP033}))(sfCopyParameter(index)))
    if ((kind === 'quest-upgrade') !== (upgradeTemplateNumber !== null)
      || (upgradeTemplateNumber !== null && !regionTemplateIndexes.includes(upgradeTemplateNumber))) fail(((sfDetailP034)=>new SfProjectCopyText("/source_d45789afaaa824b33367fead",`randomEvents[${sfDetailP034}]升级模板与地区或类型不一致`,{p0:sfDetailP034}))(sfCopyParameter(index)))
    if (kind === 'resource' && !context.itemRewardCatalog.items.some(item => item.kind === 'material' && !item.critical)) {
      fail(((sfDetailP035)=>new SfProjectCopyText("/source_a2f30c8e802b7304c38ede14",`randomEvents[${sfDetailP035}]资源事件缺少非关键材料定义`,{p0:sfDetailP035}))(sfCopyParameter(index)))
    }
    if (kind === 'encounter' && !context.enemyEncounterCatalog.encounters.some(encounter => encounter.regionKey === source.pack.regionKey)) {
      fail(((sfDetailP036)=>new SfProjectCopyText("/source_f586d8c8fc28eaf8c8410ee9",`randomEvents[${sfDetailP036}]遭遇事件缺少本地区遭遇定义`,{p0:sfDetailP036}))(sfCopyParameter(index)))
    }
    return {
      seedNumber, description: text(row.description, `randomEvents[${index}].description`), kind,
      intensity: integer(row.intensity, `randomEvents[${index}].intensity`, 1, 6),
      weight: integer(row.weight, `randomEvents[${index}].weight`, 1, 100),
      cooldownMinutes: integer(row.cooldownMinutes, `randomEvents[${index}].cooldownMinutes`, 60, 10_080),
      upgradeTemplateNumber,
    }
  })
  if (randomEvents.some((event, index) => event.seedNumber !== index + 1)) fail(new SfProjectCopyText("/source_db12876798b10911f3533ef0",'randomEvents必须按序精确覆盖'))
  const baseDraft: QuestFinalizeDraftV1 = { quests, objectives, decks, templates, randomEvents }
  if (preserveUniqueRewards) baseDraft.uniqueRewardGrantPolicy = 'preserve-held-v1'
  if (explicitFulfillment) baseDraft.fulfillmentSelections = parseTextOpenWorldQuestFulfillmentSelectionsV1(root.fulfillmentSelections, context)
  if (explicitAcquisitions) baseDraft.itemAcquisitionSelections = parseTextOpenWorldItemAcquisitionsV1(
    root.itemAcquisitionSelections, context, baseDraft.fulfillmentSelections!,
  )
  if (explicitConsequences) {
    const demands = buildStoryConsequenceDemands(context)
    if (!Array.isArray(root.consequenceSelections) || root.consequenceSelections.length !== demands.length) {
      fail(((sfDetailP037)=>new SfProjectCopyText("/source_26e27116f00e43821086f5dc",`consequenceSelections必须逐项覆盖${sfDetailP037}条故事后果`,{p0:sfDetailP037}))(sfCopyParameter(demands.length)))
    }
    baseDraft.consequenceSelections = root.consequenceSelections.map((value, index) => {
      const label = `consequenceSelections[${index}]`; const row = record(value, label)
      exactKeys(row, ['consequenceNumber', 'direction', 'targetCandidateNumbers'], label)
      const demand = demands[index]!
      if (row.consequenceNumber !== demand.consequenceNumber) fail(((sfDetailP038)=>new SfProjectCopyText("/source_54c9669d9da1a82335ebe4c3",`${sfDetailP038}必须按来源顺序精确覆盖`,{p0:sfDetailP038}))(sfCopyParameter(label)))
      const direction = enumValue(row.direction, demand.allowedDirections, sfCopyPath(["",".direction"],[sfCopyParameter(label)]))
      if (!Array.isArray(row.targetCandidateNumbers) || !row.targetCandidateNumbers.length
        || row.targetCandidateNumbers.length > (['faction-affinity', 'resource', 'regional-state'].includes(demand.kind) ? 3 : 1)) {
        fail(((sfDetailP039)=>new SfProjectCopyText("/source_e7fa9e313f1a69ab8e55733f",`${sfDetailP039}目录目标数量无效`,{p0:sfDetailP039}))(sfCopyParameter(label)))
      }
      const targetCandidateNumbers = row.targetCandidateNumbers.map((number, targetIndex) => (
        integer(number, sfCopyPath(["",".targetCandidateNumbers[","]"],[sfCopyParameter(label),sfCopyParameter(targetIndex)]), 1, demand.targetCandidates.length)
      ))
      if (targetCandidateNumbers.some((number, targetIndex) => targetIndex > 0 && number <= targetCandidateNumbers[targetIndex - 1]!)) {
        fail(((sfDetailP040)=>new SfProjectCopyText("/source_1f73252d66fba38b9189539d",`${sfDetailP040}目录目标必须严格升序且不重复`,{p0:sfDetailP040}))(sfCopyParameter(label)))
      }
      const targets = targetCandidateNumbers.map(number => demand.targetCandidates[number - 1]!)
      if (targets.some(target => target.kind === 'item') && (direction !== 'increase'
        || targets.some(target => target.kind !== 'item'))) fail(((sfDetailP041)=>new SfProjectCopyText("/source_bc1530932d101c44f07f7219",`${sfDetailP041}物品后果只能增加已声明物品，不能混入货币或扣除物品`,{p0:sfDetailP041}))(sfCopyParameter(label)))
      return { consequenceNumber: demand.consequenceNumber, direction, targetCandidateNumbers }
    })
  } else if (governedStoryOutcome && context.significantThreads.stages.some(stage => (
    stage.localConsequencePlans.some(plan => plan.direction === 'change')
  ))) {
    fail(new SfProjectCopyText("/source_3b6c0da9f00466e9575ce8d6",'未明确方向的故事后果必须通过draft v2 consequenceSelections显式收口'))
  }
  if (governedStoryOutcome) {
    const demands = context.endingEligibilityDemands ?? fail(new SfProjectCopyText("/source_63a38da77d6412e76e0ced4e",'结局资格选择缺少候选合同'))
    if (!Array.isArray(root.endingEligibilitySelections)
      || root.endingEligibilitySelections.length !== demands.length) {
      fail(((sfDetailP042)=>new SfProjectCopyText("/source_75cc36363aa6d2d43f821fb6",`endingEligibilitySelections必须与${sfDetailP042}个结局一一对应`,{p0:sfDetailP042}))(sfCopyParameter(demands.length)))
    }
    const numberArray = (candidateValue: unknown, label: string, maximum: number): number[] => {
      if (!Array.isArray(candidateValue) || candidateValue.length > maximum) fail(((sfDetailP043,sfDetailP15)=>new SfProjectCopyText("/source_0304db48f782d874b2187b53",`${sfDetailP043}必须是最多${sfDetailP15}项数组`,{p0:sfDetailP043,p1:sfDetailP15}))(sfCopyParameter(label),sfCopyParameter(maximum)))
      const values = candidateValue.map((item, index) => integer(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 1, maximum))
      if (new Set(values).size !== values.length
        || values.some((number, index) => index > 0 && number <= values[index - 1]!)) {
        fail(((sfDetailP044)=>new SfProjectCopyText("/source_9c2f717c102c6ad83acf0071",`${sfDetailP044}必须严格升序且不重复`,{p0:sfDetailP044}))(sfCopyParameter(label)))
      }
      return values
    }
    const endingEligibilitySelections = root.endingEligibilitySelections.map((value, index) => {
      const row = record(value, `endingEligibilitySelections[${index}]`)
      exactKeys(row, [
        'endingNumber', 'requiredQuestCandidateNumbers', 'anyQuestCandidateGroups',
        'requiredFactionAffinities', 'requiredRecipeCandidateNumbers',
      ], `endingEligibilitySelections[${index}]`)
      const demand = demands[index]!
      const endingNumber = integer(row.endingNumber, `endingEligibilitySelections[${index}].endingNumber`, 1, demands.length)
      if (endingNumber !== index + 1 || endingNumber !== demand.endingNumber) {
        fail(new SfProjectCopyText("/source_a69adaa3727b160af2a57601",'endingEligibilitySelections必须按结局顺序精确覆盖'))
      }
      const requiredQuestCandidateNumbers = numberArray(
        row.requiredQuestCandidateNumbers,
        `endingEligibilitySelections[${index}].requiredQuestCandidateNumbers`,
        demand.candidates.length,
      )
      if (!Array.isArray(row.anyQuestCandidateGroups) || row.anyQuestCandidateGroups.length > 4) {
        fail(((sfDetailP045)=>new SfProjectCopyText("/source_e92bac9f37d2e1d8f9da622e",`endingEligibilitySelections[${sfDetailP045}].anyQuestCandidateGroups必须是最多4组数组`,{p0:sfDetailP045}))(sfCopyParameter(index)))
      }
      const anyQuestCandidateGroups = row.anyQuestCandidateGroups.map((group, groupIndex) => {
        const values = numberArray(
          group,
          `endingEligibilitySelections[${index}].anyQuestCandidateGroups[${groupIndex}]`,
          demand.candidates.length,
        )
        if (values.length < 2) fail(((sfDetailP046)=>new SfProjectCopyText("/source_d2aebe4aebede1a4b0aded35",`endingEligibilitySelections[${sfDetailP046}]任一任务组至少需要两个替代候选`,{p0:sfDetailP046}))(sfCopyParameter(index)))
        return values
      })
      if (!Array.isArray(row.requiredFactionAffinities)
        || row.requiredFactionAffinities.length > demand.candidates.length) {
        fail(((sfDetailP047)=>new SfProjectCopyText("/source_ffc9a36e23e5ce89ed21d6a8",`endingEligibilitySelections[${sfDetailP047}].requiredFactionAffinities无效`,{p0:sfDetailP047}))(sfCopyParameter(index)))
      }
      const requiredFactionAffinities = row.requiredFactionAffinities.map((value, affinityIndex) => {
        const affinity = record(value, `endingEligibilitySelections[${index}].requiredFactionAffinities[${affinityIndex}]`)
        exactKeys(affinity, ['candidateNumber', 'minimum'], `endingEligibilitySelections[${index}].requiredFactionAffinities[${affinityIndex}]`)
        const minimum = integer(
          affinity.minimum,
          `endingEligibilitySelections[${index}].requiredFactionAffinities[${affinityIndex}].minimum`,
          context.npcRuntimeCatalog.relationshipPolicy.factionAffinity.minimum,
          context.npcRuntimeCatalog.relationshipPolicy.factionAffinity.maximum,
        )
        if (minimum <= context.npcRuntimeCatalog.relationshipPolicy.factionAffinity.initial) {
          fail(((sfDetailP048)=>new SfProjectCopyText("/source_4233d1a4b75f8e17f18a5330",`endingEligibilitySelections[${sfDetailP048}]阵营资格必须高于初始亲合度`,{p0:sfDetailP048}))(sfCopyParameter(index)))
        }
        return {
          candidateNumber: integer(
            affinity.candidateNumber,
            `endingEligibilitySelections[${index}].requiredFactionAffinities[${affinityIndex}].candidateNumber`,
            1,
            demand.candidates.length,
          ),
          minimum,
        }
      })
      if (new Set(requiredFactionAffinities.map(item => item.candidateNumber)).size !== requiredFactionAffinities.length
        || requiredFactionAffinities.some((item, affinityIndex) => affinityIndex > 0
          && item.candidateNumber <= requiredFactionAffinities[affinityIndex - 1]!.candidateNumber)) {
        fail(((sfDetailP049)=>new SfProjectCopyText("/source_57e9c923f82dcd149fd3e516",`endingEligibilitySelections[${sfDetailP049}]阵营亲和候选必须严格升序且不重复`,{p0:sfDetailP049}))(sfCopyParameter(index)))
      }
      const requiredRecipeCandidateNumbers = numberArray(
        row.requiredRecipeCandidateNumbers,
        `endingEligibilitySelections[${index}].requiredRecipeCandidateNumbers`,
        demand.candidates.length,
      )
      const questNumbers = [requiredQuestCandidateNumbers, ...anyQuestCandidateGroups].flat()
      if (questNumbers.some(number => demand.candidates[number - 1]?.kind !== 'quest-complete')) {
        fail(((sfDetailP050)=>new SfProjectCopyText("/source_8ec632711779277b4da26c7f",`endingEligibilitySelections[${sfDetailP050}]任务资格引用了错误候选类型`,{p0:sfDetailP050}))(sfCopyParameter(index)))
      }
      if (requiredFactionAffinities.some(item => demand.candidates[item.candidateNumber - 1]?.kind !== 'faction-affinity')) {
        fail(((sfDetailP051)=>new SfProjectCopyText("/source_f2b0b297f10639a5d5f39c0e",`endingEligibilitySelections[${sfDetailP051}]阵营资格引用了错误候选类型`,{p0:sfDetailP051}))(sfCopyParameter(index)))
      }
      if (requiredRecipeCandidateNumbers.some(number => demand.candidates[number - 1]?.kind !== 'recipe-known')) {
        fail(((sfDetailP052)=>new SfProjectCopyText("/source_c0b48eac803066518a808f4a",`endingEligibilitySelections[${sfDetailP052}]配方资格引用了错误候选类型`,{p0:sfDetailP052}))(sfCopyParameter(index)))
      }
      const allCandidateNumbers = [
        ...questNumbers,
        ...requiredFactionAffinities.map(item => item.candidateNumber),
        ...requiredRecipeCandidateNumbers,
      ]
      if (!allCandidateNumbers.length) fail(((sfDetailP053)=>new SfProjectCopyText("/source_daca069d036868b70e672a91",`endingEligibilitySelections[${sfDetailP053}]必须至少选择一项路线资格`,{p0:sfDetailP053}))(sfCopyParameter(index)))
      if (new Set(allCandidateNumbers).size !== allCandidateNumbers.length) {
        fail(((sfDetailP054)=>new SfProjectCopyText("/source_23b63dd0ed19a6da16384a05",`endingEligibilitySelections[${sfDetailP054}]同一候选不能重复承担路线资格`,{p0:sfDetailP054}))(sfCopyParameter(index)))
      }
      return {
        endingNumber, requiredQuestCandidateNumbers, anyQuestCandidateGroups,
        requiredFactionAffinities, requiredRecipeCandidateNumbers,
      }
    })
    const signatures = endingEligibilitySelections.map(selection => canonicalProductProductionJsonV2({
      requiredQuestCandidateNumbers: selection.requiredQuestCandidateNumbers,
      anyQuestCandidateGroups: selection.anyQuestCandidateGroups,
      requiredFactionAffinities: selection.requiredFactionAffinities,
      requiredRecipeCandidateNumbers: selection.requiredRecipeCandidateNumbers,
    }))
    if (new Set(signatures).size !== signatures.length) fail(new SfProjectCopyText("/source_e0eb5b3dafe183d733d14034",'每个结局必须拥有可区分的路线资格'))
    baseDraft.endingEligibilitySelections = endingEligibilitySelections
  }
  if (recognition) baseDraft.mainlineRecognitionSelections = parseTextOpenWorldMainlineRecognitionSelectionsV1(
    root.mainlineRecognitionSelections, context, baseDraft.fulfillmentSelections!,
  )
  if (!governedKnowledge) return baseDraft
  const demands = context.knowledgeBindingDemands ?? fail(new SfProjectCopyText("/source_8f6ab308e4281405079cf43c",'Knowledge选择缺少候选合同'))
  if (!explicitKnowledgeSelections) {
    const achievementCandidates = context.achievementBindingCandidates ?? fail(new SfProjectCopyText("/source_caa54952e8b1b3685498a07c",'成就选择缺少候选合同'))
    const firstQuest = achievementCandidates.find(candidate => candidate.sourceKind === 'quest-reward-claim')
      ?? fail(new SfProjectCopyText("/source_aed9e64008c05c0cedc46884",'成就默认选择缺少任务来源'))
    const firstEnding = achievementCandidates.find(candidate => candidate.sourceKind === 'ending-action')
      ?? fail(new SfProjectCopyText("/source_7aa317d3a2b7c0fa91244699",'成就默认选择缺少结局来源'))
    const achievementCandidateNumbers = [firstQuest.candidateNumber, firstEnding.candidateNumber]
    for (const candidate of achievementCandidates) {
      if (achievementCandidateNumbers.length >= 3) break
      if (!achievementCandidateNumbers.includes(candidate.candidateNumber)) achievementCandidateNumbers.push(candidate.candidateNumber)
    }
    achievementCandidateNumbers.sort((left, right) => left - right)
    return {
      ...baseDraft,
      knowledgeSelections: demands.map(demand => ({
        rumorNumber: demand.rumorNumber,
        propagationLocationNumber: 1,
        confirmationCandidateNumbers: [1],
      })),
      achievementCandidateNumbers,
    }
  }
  if (!Array.isArray(root.knowledgeSelections) || root.knowledgeSelections.length !== demands.length) {
    fail(((sfDetailP055)=>new SfProjectCopyText("/source_885a2c16381bc38072c9209a",`knowledgeSelections必须与${sfDetailP055}条传闻一一对应`,{p0:sfDetailP055}))(sfCopyParameter(demands.length)))
  }
  const knowledgeSelections = root.knowledgeSelections.map((value, index) => {
    const row = record(value, `knowledgeSelections[${index}]`)
    exactKeys(row, ['rumorNumber', 'propagationLocationNumber', 'confirmationCandidateNumbers'], `knowledgeSelections[${index}]`)
    const demand = demands[index]!
    const rumorNumber = integer(row.rumorNumber, `knowledgeSelections[${index}].rumorNumber`, 1, demands.length)
    if (rumorNumber !== index + 1 || rumorNumber !== demand.rumorNumber) fail(new SfProjectCopyText("/source_94a4819e557352813fe0bb56",'knowledgeSelections必须按传闻顺序精确覆盖'))
    const propagationLocationNumber = integer(
      row.propagationLocationNumber,
      `knowledgeSelections[${index}].propagationLocationNumber`,
      1,
      demand.propagationLocationCandidates.length,
    )
    if (!Array.isArray(row.confirmationCandidateNumbers)
      || row.confirmationCandidateNumbers.length < 1 || row.confirmationCandidateNumbers.length > 3) {
      fail(((sfDetailP056)=>new SfProjectCopyText("/source_db0e40a8db46db6106f3c19c",`knowledgeSelections[${sfDetailP056}]必须选择1到3个确认候选`,{p0:sfDetailP056}))(sfCopyParameter(index)))
    }
    const confirmationCandidateNumbers = row.confirmationCandidateNumbers.map((value, candidateIndex) => integer(
      value,
      `knowledgeSelections[${index}].confirmationCandidateNumbers[${candidateIndex}]`,
      1,
      demand.confirmationCandidates.length,
    ))
    if (new Set(confirmationCandidateNumbers).size !== confirmationCandidateNumbers.length
      || confirmationCandidateNumbers.some((number, candidateIndex) => candidateIndex > 0 && number <= confirmationCandidateNumbers[candidateIndex - 1]!)) {
      fail(((sfDetailP057)=>new SfProjectCopyText("/source_b9bb7999cf4b9def99da9400",`knowledgeSelections[${sfDetailP057}]确认候选必须严格升序且不重复`,{p0:sfDetailP057}))(sfCopyParameter(index)))
    }
    return { rumorNumber, propagationLocationNumber, confirmationCandidateNumbers }
  })
  const achievementCandidates = context.achievementBindingCandidates ?? fail(new SfProjectCopyText("/source_caa54952e8b1b3685498a07c",'成就选择缺少候选合同'))
  if (!Array.isArray(root.achievementCandidateNumbers)
    || root.achievementCandidateNumbers.length < 3 || root.achievementCandidateNumbers.length > 6) {
    fail(new SfProjectCopyText("/source_f8480fad91133f4f6ea73dbd",'achievementCandidateNumbers必须选择3到6个候选'))
  }
  const achievementCandidateNumbers = root.achievementCandidateNumbers.map((value, index) => integer(
    value,
    `achievementCandidateNumbers[${index}]`,
    1,
    achievementCandidates.length,
  ))
  if (new Set(achievementCandidateNumbers).size !== achievementCandidateNumbers.length
    || achievementCandidateNumbers.some((number, index) => index > 0 && number <= achievementCandidateNumbers[index - 1]!)) {
    fail(new SfProjectCopyText("/source_927d2c5b4585f1f61cd83ccd",'achievementCandidateNumbers必须严格升序且不重复'))
  }
  const selectedAchievements = achievementCandidateNumbers.map(number => achievementCandidates[number - 1]!)
  if (!selectedAchievements.some(candidate => candidate.sourceKind === 'quest-reward-claim')
    || !selectedAchievements.some(candidate => candidate.sourceKind === 'ending-action')) {
    fail(new SfProjectCopyText("/source_2bd0bd7e9854e4daabcd4f59",'首版成就必须同时覆盖受保护任务与结局'))
  }
  return { ...baseDraft, knowledgeSelections, achievementCandidateNumbers }
}

function action(input: Partial<TextOpenWorldActionDefinitionV1> & Pick<TextOpenWorldActionDefinitionV1, 'key' | 'category' | 'label' | 'description'>): TextOpenWorldActionDefinitionV1 {
  return {
    actorScope: 'player', targetScope: 'none', locationKeys: [], requirementConditionKeys: [], costEffectKeys: [],
    successEffectKeys: [], failureEffectKeys: [], timeCostMinutes: 0, confirmationPolicy: 'never', repeatPolicy: 'repeatable', cooldownMinutes: null,
    ...input,
  }
}

export type TextOpenWorldQuestFinalizeRuntimeItemInputV1 = Pick<
  TextOpenWorldItemRewardCatalogV1['items'][number],
  'key' | 'title' | 'description' | 'kind' | 'consumable' | 'critical' | 'droppable'
>

export interface TextOpenWorldQuestFinalizeItemRuntimeContractV1 {
  conditions: TextOpenWorldConditionDefinitionV1[]
  effects: TextOpenWorldEffectDefinitionV1[]
  actions: TextOpenWorldActionDefinitionV1[]
  binding: TextOpenWorldQuestDesignDocumentsV1['catalogBindings']['items'][number]
}

/** Deterministic P8F item contract. No model-authored Action/Condition/Effect is accepted here. */
export function compileTextOpenWorldQuestFinalizeItemRuntimeContractV1(
  item: TextOpenWorldQuestFinalizeRuntimeItemInputV1,
  locale?: LangCode,
): TextOpenWorldQuestFinalizeItemRuntimeContractV1 {
  const conditions: TextOpenWorldConditionDefinitionV1[] = []
  const effects: TextOpenWorldEffectDefinitionV1[] = []
  const actions: TextOpenWorldActionDefinitionV1[] = []
  let useActionKey: string | null = null
  let equipActionKey: string | null = null
  let unequipActionKey: string | null = null
  const equipConditionKeys: string[] = []
  const itemEffectKeys: string[] = []

  if (item.consumable) {
    useActionKey = `action.use.${item.key}`
    const usableCondition = `condition.use.${item.key}.health-below-maximum`
    const consume = `effect.use.${item.key}.consume`
    const restore = `effect.use.${item.key}.restore`
    conditions.push({
      key: usableCondition,
      expression: { op: 'player-resource-below-maximum', resource: 'health' },
      failureMessage: sfProductionInstructionText(locale, "/source_e403bdd2e4ab6551a4f1160e", '生命已经满了。'),
    })
    effects.push(
      { key: consume, operation: 'remove-item', payload: { itemKey: item.key, quantity: 1, reason: 'consume' } },
      { key: restore, operation: 'change-player-resource', payload: { resource: 'health', amount: 10 } },
    )
    itemEffectKeys.push(restore)
    actions.push(
      action({
        key: useActionKey, category: 'use', label: ((p0) => sfProductionInstructionText(locale, "/source_e1b5ae8aaf0e81c43f3e62a5", `使用${p0}`, { p0: p0 }))(String(item.title)), description: item.description,
        targetScope: 'item', requirementConditionKeys: [usableCondition], costEffectKeys: [consume], successEffectKeys: [restore],
      }),
      action({
        key: `action.combat.item.${item.key}`, category: 'combat-item', label: ((p0) => sfProductionInstructionText(locale, "/source_f643acf21fd18a5062d5d797", `战斗中使用${p0}`, { p0: p0 }))(String(item.title)), description: item.description,
        targetScope: 'item', requirementConditionKeys: [usableCondition], costEffectKeys: [consume],
        successEffectKeys: [restore, `effect.combat.item.${item.key}`],
      }),
    )
    effects.push({
      key: `effect.combat.item.${item.key}`,
      operation: 'perform-combat-action',
      payload: { kind: 'item', skillKey: null, itemKey: item.key },
    })
  }

  if (item.kind === 'equipment') {
    equipActionKey = `action.equip.${item.key}`
    unequipActionKey = `action.unequip.${item.key}`
    const equipCondition = `condition.equip.${item.key}.not-equipped`
    const unequipCondition = `condition.unequip.${item.key}.equipped`
    const equip = `effect.equip.${item.key}`
    const unequip = `effect.unequip.${item.key}`
    equipConditionKeys.push(equipCondition)
    conditions.push(
      { key: equipCondition, expression: { op: 'inventory-equipped', itemKey: item.key, equipped: false }, failureMessage: sfProductionInstructionText(locale, "/source_9ecd3cd5ffb5b9b8c978dfaa", '该物品已经装备。') },
      { key: unequipCondition, expression: { op: 'inventory-equipped', itemKey: item.key, equipped: true }, failureMessage: sfProductionInstructionText(locale, "/source_ea42bf312a1b664a7c0a947c", '该物品当前未装备。') },
    )
    effects.push(
      { key: equip, operation: 'equip-item', payload: { itemKey: item.key } },
      { key: unequip, operation: 'unequip-item', payload: { itemKey: item.key } },
    )
    actions.push(
      action({
        key: equipActionKey, category: 'equip', label: ((p0) => sfProductionInstructionText(locale, "/source_95e8249cce1d1ec0c7e8455b", `装备${p0}`, { p0: p0 }))(String(item.title)), description: item.description,
        targetScope: 'item', requirementConditionKeys: [equipCondition], successEffectKeys: [equip],
      }),
      action({
        key: unequipActionKey, category: 'unequip', label: ((p0) => sfProductionInstructionText(locale, "/source_c568789df8177238cadb55d1", `卸下${p0}`, { p0: p0 }))(String(item.title)), description: item.description,
        targetScope: 'item', requirementConditionKeys: [unequipCondition], successEffectKeys: [unequip],
      }),
    )
  }

  if (item.droppable && !item.critical) {
    const remove = `effect.drop.${item.key}.remove`
    effects.push({ key: remove, operation: 'remove-item', payload: { itemKey: item.key, quantity: 1, reason: 'drop' } })
    actions.push(action({
      key: `action.drop.${item.key}`, category: 'drop', label: ((p0) => sfProductionInstructionText(locale, "/source_fc78a00c99e928d48f165bca", `丢弃${p0}`, { p0: p0 }))(String(item.title)),
      description: ((p0) => sfProductionInstructionText(locale, "/source_2f18a408f06b2e82614f6747", `从背包中丢弃一件${p0}。`, { p0: p0 }))(String(item.title)), targetScope: 'item', costEffectKeys: [remove], confirmationPolicy: 'always',
    }))
  }

  return {
    conditions,
    effects,
    actions,
    binding: { itemKey: item.key, useActionKey, equipActionKey, unequipActionKey, equipConditionKeys, effectKeys: itemEffectKeys },
  }
}

export function deriveTextOpenWorldQuestUnlockConditionV1(input: {
  quest: TextOpenWorldQuestSkeletonsV1['quests'][number]
  context: TextOpenWorldQuestFinalizeInputContextV1
}, locale?: LangCode): TextOpenWorldConditionDefinitionV1 | null {
  if (input.quest.type === 'mainline') {
    const stageOrder = new Map(input.context.mainlineThread.stages.map(stage => [stage.key, stage.order]))
    const mainQuests = input.context.questSkeletons.quests
      .filter(quest => quest.type === 'mainline')
      .sort((left, right) => (stageOrder.get(left.source.sourceKey) ?? Number.MAX_SAFE_INTEGER)
        - (stageOrder.get(right.source.sourceKey) ?? Number.MAX_SAFE_INTEGER)
        || left.key.localeCompare(right.key))
    const index = mainQuests.findIndex(quest => quest.key === input.quest.key)
    if (index < 0) fail(((sfDetailP058)=>new SfProjectCopyText("/source_0426bf10c0cbfa8886990b56",`主线任务没有来源Stage:${sfDetailP058}`,{p0:sfDetailP058}))(sfCopyParameter(input.quest.key)))
    if (index === 0) return null
    return {
      key: `condition.unlock.${input.quest.key}`,
      expression: { op: 'quest-status', questKey: mainQuests[index - 1]!.key, statuses: ['completed'] },
      failureMessage: sfProductionInstructionText(locale, "/source_1921830e53a90d31e89f4a94", '需要先完成上一项主线任务。'),
    }
  }
  if (input.quest.type === 'significant') {
    const sourceStage = input.context.significantThreads.stages.find(stage => stage.key === input.quest.source.sourceKey)
    const thread = sourceStage ? input.context.significantThreads.threads.find(item => item.key === sourceStage.threadKey) : null
    if (!sourceStage || !thread || input.quest.storylineKey !== thread.key) {
      fail(((sfDetailP059)=>new SfProjectCopyText("/source_1b014c2af4e86f98efbbe211",`重要任务没有唯一所属故事线:${sfDetailP059}`,{p0:sfDetailP059}))(sfCopyParameter(input.quest.key)))
    }
    const sameThreadQuests = input.context.questSkeletons.quests
      .filter(quest => quest.type === 'significant' && quest.storylineKey === thread.key)
      .sort((left, right) => {
        const leftOrder = input.context.significantThreads.stages.find(stage => stage.key === left.source.sourceKey)?.order
          ?? Number.MAX_SAFE_INTEGER
        const rightOrder = input.context.significantThreads.stages.find(stage => stage.key === right.source.sourceKey)?.order
          ?? Number.MAX_SAFE_INTEGER
        return leftOrder - rightOrder || left.key.localeCompare(right.key)
      })
    const index = sameThreadQuests.findIndex(quest => quest.key === input.quest.key)
    if (index < 0) fail(((sfDetailP060)=>new SfProjectCopyText("/source_e32968ac84b9f9369496e3e6",`重要任务没有来源Stage:${sfDetailP060}`,{p0:sfDetailP060}))(sfCopyParameter(input.quest.key)))
    if (index > 0) {
      return {
        key: `condition.unlock.${input.quest.key}`,
        expression: { op: 'quest-status', questKey: sameThreadQuests[index - 1]!.key, statuses: ['completed'] },
        failureMessage: sfProductionInstructionText(locale, "/source_fe5f7c146c9d19c3a7593b97", '需要先完成这条重要故事的上一阶段。'),
      }
    }
    const mainlineStage = thread
      ? input.context.mainlineThread.stages.find(stage => stage.key === thread.mainlineCompatibility.availableAfterStageKey)
      : null
    const mainQuest = mainlineStage
      ? input.context.questSkeletons.quests.find(quest => quest.type === 'mainline' && quest.source.sourceKey === mainlineStage.key)
      : null
    if (!mainQuest) fail(((sfDetailP061)=>new SfProjectCopyText("/source_d46c2073459b7e6aa3adc7fd",`重要任务缺少主线揭示窗口:${sfDetailP061}`,{p0:sfDetailP061}))(sfCopyParameter(input.quest.key)))
    return {
      key: `condition.unlock.${input.quest.key}`,
      expression: { op: 'quest-status', questKey: mainQuest.key, statuses: ['completed'] },
      failureMessage: sfProductionInstructionText(locale, "/source_6b6d9d01aa002631c36bc229", '这条重要故事还没有进入可以公开推进的阶段。'),
    }
  }
  return null
}

function ownerBinding(quest: TextOpenWorldQuestSkeletonsV1['quests'][number], context: TextOpenWorldQuestFinalizeInputContextV1) {
  if (quest.owner.kind === 'global') return { ownerKind: 'global' as const, ownerKey: null }
  if (quest.owner.kind === 'region') return { ownerKind: 'region' as const, ownerKey: quest.owner.semanticKey }
  const key = quest.owner.semanticKey
  if (!key) fail(((sfDetailP062)=>new SfProjectCopyText("/source_60030eda481442b3fc148051",`任务owner缺少语义键:${sfDetailP062}`,{p0:sfDetailP062}))(sfCopyParameter(quest.key)))
  if (quest.owner.kind === 'actor') {
    if (!context.npcRuntimeCatalog.actors.some(actor => actor.key === key)) fail(((sfDetailP063,sfDetailP16)=>new SfProjectCopyText("/source_710bc5a65fdea43ef7f1ded2",`任务Actor owner未兑现:${sfDetailP063}:${sfDetailP16}`,{p0:sfDetailP063,p1:sfDetailP16}))(sfCopyParameter(quest.key),sfCopyParameter(key)))
    return { ownerKind: 'actor' as const, ownerKey: key }
  }
  if (!context.npcRuntimeCatalog.factions.some(faction => faction.key === key)) fail(((sfDetailP064,sfDetailP17)=>new SfProjectCopyText("/source_517103206cf17b0cfb8fcd89",`任务Faction owner未兑现:${sfDetailP064}:${sfDetailP17}`,{p0:sfDetailP064,p1:sfDetailP17}))(sfCopyParameter(quest.key),sfCopyParameter(key)))
  return { ownerKind: 'faction' as const, ownerKey: key }
}

function supportActionsForDefinitions(input: {
  definitionKeys: string[]
  objective: TextOpenWorldQuestSkeletonsV1['objectives'][number]
  context: TextOpenWorldQuestFinalizeInputContextV1
}): string[] {
  const result: string[] = []
  input.definitionKeys.forEach(key => {
    if (input.context.npcRuntimeCatalog.actors.some(item => item.key === key)) result.push(`action.talk.${key}`)
    const enemy = input.context.enemyEncounterCatalog.enemies.find(item => item.key === key)
    const encounter = input.context.enemyEncounterCatalog.encounters.find(item => item.key === key)
      ?? (enemy ? input.context.enemyEncounterCatalog.encounters.find(item => item.enemyGroups.some(group => group.enemyKey === enemy.key)) : null)
    if (encounter) result.push(`action.start.${encounter.key}`)
    if (input.context.progressionCatalogs.skills.some(item => item.key === key && item.activation === 'active')) result.push(`action.combat.${key}`)
    const item = input.context.itemRewardCatalog.items.find(candidate => candidate.key === key)
    if (item?.consumable) result.push(`action.use.${key}`)
    if (item?.kind === 'equipment') result.push(`action.equip.${key}`)
    if (input.context.craftingEconomyCatalog.recipes.some(item => item.key === key)) result.push(`action.craft.${key}`)
    if (input.context.craftingEconomyCatalog.vendors.some(item => item.key === key)) result.push(`action.buy.${key}`)
    if (input.context.mapInteractionCatalog.interactions.some(item => item.key === key)) result.push(`action.interaction.${key}`)
    if (key.startsWith('action.requirement.')) result.push(key)
  })
  return [...new Set(result)]
}

function stableRumorSuffix(sourceRumorKey: string): string {
  const matched = /^rumor-seed\.(\d{3})$/.exec(sourceRumorKey)
  if (!matched) fail(((sfDetailP065)=>new SfProjectCopyText("/source_11d27ae64bb7a7d7b8d3a5fb",`传闻稳定键无效:${sfDetailP065}`,{p0:sfDetailP065}))(sfCopyParameter(sourceRumorKey)))
  return matched[1]!
}

function subjectDefinitionKey(input: {
  context: TextOpenWorldQuestFinalizeInputContextV1
  rumor: GovernedRegionRumorV1
}): string | null {
  const sourceKey = input.rumor.subjectSourceKey
  if (input.rumor.subjectKind === 'lore') return null
  if (!sourceKey) fail(((sfDetailP066)=>new SfProjectCopyText("/source_199f763d2ec1ec71ff064fca",`传闻主题缺少来源键:${sfDetailP066}`,{p0:sfDetailP066}))(sfCopyParameter(input.rumor.key)))
  if (input.rumor.subjectKind === 'location') {
    return input.context.mapInteractionCatalog.locations.find(item => item.key === sourceKey)?.key
      ?? fail(((sfDetailP067,sfDetailP18)=>new SfProjectCopyText("/source_5158f1804372cb6bb8300e4f",`传闻地点主题未兑现:${sfDetailP067}:${sfDetailP18}`,{p0:sfDetailP067,p1:sfDetailP18}))(sfCopyParameter(input.rumor.key),sfCopyParameter(sourceKey)))
  }
  if (input.rumor.subjectKind === 'actor') {
    const matches = input.context.npcRuntimeCatalog.actors.filter(item => item.key === sourceKey
      || item.fulfilledRequirementKeys.includes(sourceKey))
    if (matches.length !== 1) fail(((sfDetailP068,sfDetailP19)=>new SfProjectCopyText("/source_d6e5f22d3b0307d8a9d36421",`传闻Actor主题必须唯一兑现:${sfDetailP068}:${sfDetailP19}`,{p0:sfDetailP068,p1:sfDetailP19}))(sfCopyParameter(input.rumor.key),sfCopyParameter(sourceKey)))
    return matches[0]!.key
  }
  if (input.rumor.subjectKind === 'faction') {
    const matches = input.context.npcRuntimeCatalog.factions.filter(item => item.key === sourceKey
      || item.fulfilledRequirementKeys.includes(sourceKey))
    if (matches.length !== 1) fail(((sfDetailP069,sfDetailP110)=>new SfProjectCopyText("/source_48b40394501023d85c59dc0f",`传闻Faction主题必须唯一兑现:${sfDetailP069}:${sfDetailP110}`,{p0:sfDetailP069,p1:sfDetailP110}))(sfCopyParameter(input.rumor.key),sfCopyParameter(sourceKey)))
    return matches[0]!.key
  }
  const quest = input.context.questSkeletons.quests.find(item => item.key === sourceKey || item.source.sourceKey === sourceKey)
  if (quest) return quest.key
  const eventIndex = input.context.regionNarrativePacks.packs.flatMap(pack => pack.randomEventSeeds)
    .findIndex(item => item.key === sourceKey)
  if (eventIndex >= 0) return `event.director.${String(eventIndex + 1).padStart(3, '0')}`
  fail(((sfDetailP070,sfDetailP111)=>new SfProjectCopyText("/source_4f4863b3a59c38bfa6b7e655",`传闻任务线索主题未兑现:${sfDetailP070}:${sfDetailP111}`,{p0:sfDetailP070,p1:sfDetailP111}))(sfCopyParameter(input.rumor.key),sfCopyParameter(sourceKey)))
}

async function createArtifacts(input: {
  compiledLabelLocale?: LangCode
  context: TextOpenWorldQuestFinalizeInputContextV1
  draft: QuestFinalizeDraftV1
  createdAt: number
  lifecycleContract?: 'legacy' | 'governed-v16'
  combatMechanicsContract?: 'legacy' | 'governed-v17'
  knowledgeProgressContract?: 'legacy' | 'governed-v18'
  storyOutcomeContract?: 'legacy' | 'governed-v19'
}): Promise<TextOpenWorldQuestFinalizeArtifactsV1> {
  // Rebuild with the original label language even after an application language change.
  // Pre-localization and Chinese documents keep the original byte representation.
  const locale = input.compiledLabelLocale === 'zh-CN' ? undefined : input.compiledLabelLocale
  if (locale !== undefined) {
    if (!isLangCode(locale)) throw new Error('I18N_INVALID_QUEST_LOCALE')
    const { prepareProjectCopyLocale } = await import('../../i18n/project-copy')
    await prepareProjectCopyLocale(locale)
  }
  const governedLifecycle = input.lifecycleContract !== 'legacy'
  const governedCombatMechanics = input.combatMechanicsContract === 'governed-v17'
  const governedKnowledge = input.knowledgeProgressContract === 'governed-v18'
  const governedStoryOutcome = input.storyOutcomeContract === 'governed-v19'
  const governedProtectedStoryReveal = governedLifecycle && governedCombatMechanics && governedKnowledge
  if (governedCombatMechanics) {
    input.context.progressionCatalogs.statuses.forEach(compileTextOpenWorldStatusDefinitionV2)
    input.context.progressionCatalogs.skills.forEach(skill => {
      compileTextOpenWorldSkillMechanicV2({
        skill,
        statuses: input.context.progressionCatalogs.statuses,
      })
    })
  }
  const conditions: TextOpenWorldConditionDefinitionV1[] = []
  const effects: TextOpenWorldEffectDefinitionV1[] = []
  const actions: TextOpenWorldActionDefinitionV1[] = []
  const addCondition = (value: TextOpenWorldConditionDefinitionV1) => pushUnique(conditions, value, new SfProjectCopyText("/source_39b36d38d6eb03c89206f3b7",'Condition'))
  const addEffect = (value: TextOpenWorldEffectDefinitionV1) => pushUnique(effects, value, new SfProjectCopyText("/source_2252d5cf93767a43ecc53f07",'Effect'))
  const addAction = (value: TextOpenWorldActionDefinitionV1) => pushUnique(actions, value, new SfProjectCopyText("/source_a49a9c5f38692f1d881fa86b",'Action'))

  addCondition({ key: 'condition.system.ready', expression: { op: 'player-number', field: 'level', comparator: 'gte', value: 1 }, failureMessage: sfProductionInstructionText(locale, "/source_546908b2ec2e03d8fbdb1453", '角色尚未进入可行动状态。') })

  const requirementBindings: TextOpenWorldQuestDesignDocumentsV1['requirementBindings'] = input.context.contentRequirementManifest.requirements.map(requirement => {
    const resolved = definitionsForRequirement(input.context, requirement)
    const definitionKeys = resolved.keys.length ? resolved.keys : [`action.requirement.${requirement.key}`]
    return {
      requirementKey: requirement.key, kind: requirement.kind,
      consumerObjectiveKeys: requirement.consumerRefs.filter(ref => ref.kind === 'quest-objective').map(ref => ref.consumerKey),
      definitionKind: resolved.kind, definitionKeys,
    }
  })

  requirementBindings.filter(binding => binding.definitionKind === 'action').forEach(binding => {
    const requirement = input.context.contentRequirementManifest.requirements.find(item => item.key === binding.requirementKey)!
    addAction(action({
      key: binding.definitionKeys[0]!, category: 'observe', label: requirement.title,
      description: requirement.description, actorScope: 'player', targetScope: 'quest',
    }))
  })

  const rewardBindings: TextOpenWorldQuestDesignDocumentsV1['catalogBindings']['rewards'] = []
  input.context.itemRewardCatalog.rewardContracts.forEach(reward => {
    const rewardEffects: string[] = []
    if (reward.sourceKind === 'quest') {
      const key = `effect.claim.${reward.key}`
      addEffect({ key, operation: 'claim-quest-reward', payload: { questKey: reward.sourceSemanticKey, rewardKey: reward.key } })
      rewardEffects.push(key)
    }
    if (reward.grants.experience > 0) {
      const key = `effect.reward.${reward.key}.experience`; addEffect({ key, operation: 'grant-experience', payload: { amount: reward.grants.experience } }); rewardEffects.push(key)
    }
    if (reward.grants.currency > 0) {
      const key = `effect.reward.${reward.key}.currency`; addEffect({ key, operation: 'change-currency', payload: { amount: reward.grants.currency } }); rewardEffects.push(key)
    }
    reward.grants.items.forEach((grant, index) => {
      const key = `effect.reward.${reward.key}.item.${String(index + 1).padStart(3, '0')}`
      const definition = input.context.itemRewardCatalog.items.find(item => item.key === grant.itemKey)!
      const alreadyAcquirable = input.draft.itemAcquisitionSelections?.some(selection => selection.items.some(item => (
        input.context.itemRewardCatalog.items[item.itemNumber - 1]!.key === grant.itemKey
      ))) && definition.unique
      const preserveHeldUnique = input.draft.uniqueRewardGrantPolicy === 'preserve-held-v1' && definition.unique
      if (preserveHeldUnique && grant.quantity !== 1) fail(((sfDetailP071,sfDetailP112)=>new SfProjectCopyText("/source_14d7adec566bec6ad38edfa4",`唯一物品奖励数量必须为1:${sfDetailP071}:${sfDetailP112}`,{p0:sfDetailP071,p1:sfDetailP112}))(sfCopyParameter(reward.key),sfCopyParameter(grant.itemKey)))
      addEffect({ key, operation: 'grant-item', payload: {
        itemKey: grant.itemKey, quantity: grant.quantity,
        ...(alreadyAcquirable || preserveHeldUnique ? { ifAbsent: true as const } : {}),
      } }); rewardEffects.push(key)
    })
    reward.grants.skillKeys.forEach((skillKey, index) => {
      const key = `effect.reward.${reward.key}.skill.${String(index + 1).padStart(3, '0')}`
      addEffect({ key, operation: 'learn-skill', payload: { skillKey, ...(input.context.objectiveEvidenceContract ? { ifUnknown: true as const } : {}) } }); rewardEffects.push(key)
    })
    if (reward.sourceKind === 'combat') {
      const key = `effect.reward.${reward.key}.victory-flag`
      addEffect({ key, operation: 'set-world-flag', payload: { flagKey: `flag.encounter.${reward.sourceSemanticKey}.completed`, value: true } })
      rewardEffects.push(key)
    }
    rewardBindings.push({
      rewardContractKey: reward.key, conditionKeys: [], effectKeys: rewardEffects,
      dropTableKeys: reward.runtimeBinding.dropTableKeys,
      sourceQuestKey: reward.sourceKind === 'quest' ? reward.sourceSemanticKey : null,
      sourceEncounterKey: reward.sourceKind === 'combat' ? reward.sourceSemanticKey : null,
    })
  })

  const dropBindings: TextOpenWorldQuestDesignDocumentsV1['catalogBindings']['dropTables'] = input.context.itemRewardCatalog.dropTables.map(table => {
    const quantityEffectBindings = table.entries.flatMap(entry => entry.quantityEffectBindings.map(mapping => {
      const key = `effect.drop.${table.key}.${entry.itemKey}.${mapping.quantity}`
      addEffect({ key, operation: 'grant-item', payload: { itemKey: entry.itemKey, quantity: mapping.quantity } })
      return { itemKey: entry.itemKey, quantity: mapping.quantity, effectKey: key }
    }))
    return { dropTableKey: table.key, conditionKeys: [], quantityEffectBindings }
  })
  const enemyBindings = input.context.enemyEncounterCatalog.enemies.map(enemy => ({
    enemyKey: enemy.key,
    dropTableKey: input.context.itemRewardCatalog.dropTables.find(table => table.sourceEnemyKey === enemy.key)?.key
      ?? fail(((sfDetailP072)=>new SfProjectCopyText("/source_083e60c5966b4b2d9f30aa72",`敌人缺少掉落表:${sfDetailP072}`,{p0:sfDetailP072}))(sfCopyParameter(enemy.key))),
  }))

  const encounterBindings: TextOpenWorldQuestDesignDocumentsV1['catalogBindings']['encounters'] = input.context.enemyEncounterCatalog.encounters.map(encounter => {
    const startEffectKey = `effect.start.${encounter.key}`
    const startActionKey = `action.start.${encounter.key}`
    addEffect({ key: startEffectKey, operation: 'initialize-combat', payload: { encounterKey: encounter.key } })
    addAction(action({
      key: startActionKey, category: 'start-combat', label: ((p0) => sfProductionInstructionText(locale, "/source_5db0002d67b905fa576211de", `迎战：${p0}`, { p0: p0 }))(String(encounter.title)), description: encounter.openingText,
      targetScope: 'encounter', locationKeys: [encounter.locationKey], successEffectKeys: [startEffectKey],
    }))
    const reward = input.context.itemRewardCatalog.rewardContracts.find(item => item.sourceKind === 'combat' && item.sourceSemanticKey === encounter.key)
      ?? fail(((sfDetailP073)=>new SfProjectCopyText("/source_7e58b5be63a6fa826d4a247b",`遭遇缺少奖励:${sfDetailP073}`,{p0:sfDetailP073}))(sfCopyParameter(encounter.key)))
    const questKeys = input.context.questSkeletons.objectives.filter(objective => encounter.questObjectiveKeys.includes(objective.key)).map(objective => objective.questKey)
    return {
      encounterKey: encounter.key, questKeys: [...new Set(questKeys)], rewardContractKey: reward.key,
      startActionKey, completionFlagKey: `flag.encounter.${encounter.key}.completed`,
    }
  })
  const settleCombatEffect = 'effect.system.settle-combat'
  addEffect({ key: settleCombatEffect, operation: 'settle-combat-state', payload: {} })
  addAction(action({
    key: 'action.system.settle-combat', category: 'combat-state-action', label: sfProductionInstructionText(locale, "/source_28b4ac1ede3f9b679c6aef8d", '结算战斗阶段'), description: sfProductionInstructionText(locale, "/source_6ffdf1e3433b5c0e8ba4d262", '确定性结算当前战斗阶段。'),
    actorScope: 'system', targetScope: 'encounter', successEffectKeys: [settleCombatEffect],
  }))
  addAction(action({
    key: 'action.system.claim-combat-reward', category: 'combat-reward-action', label: sfProductionInstructionText(locale, "/source_4996c4d90b2f4790899114da", '结算战斗奖励'),
    description: sfProductionInstructionText(locale, "/source_c46aa20d488800c05853c8f4", '由确定性战斗终态结算唯一遭遇奖励与掉落。'), actorScope: 'system', targetScope: 'encounter',
  }))

  const skillBindings: TextOpenWorldQuestDesignDocumentsV1['catalogBindings']['skills'] = input.context.progressionCatalogs.skills.map(skill => {
    let actionKey: string | null = null
    const useConditionKeys: string[] = []
    const skillEffectKeys: string[] = []
    if (skill.activation === 'active') {
      actionKey = `action.combat.${skill.key}`
      if (!governedCombatMechanics && skill.kind !== 'attack') {
        const status = input.context.progressionCatalogs.statuses.find(item => item.polarity === 'beneficial')
          ?? input.context.progressionCatalogs.statuses[0] ?? fail(((sfDetailP074)=>new SfProjectCopyText("/source_c413f67066cd1ddf7fc10086",`主动状态技能缺少Status定义:${sfDetailP074}`,{p0:sfDetailP074}))(sfCopyParameter(skill.key)))
        const conditionKey = `condition.combat.${skill.key}.status-absent`
        addCondition({ key: conditionKey, expression: { op: 'player-status', statusKey: status.key, present: false }, failureMessage: sfProductionInstructionText(locale, "/source_7c04ecaa1876e53d9dbd5382", '该状态已经生效。') })
        useConditionKeys.push(conditionKey)
        const effectKey = `effect.combat.${skill.key}.status`
        addEffect({ key: effectKey, operation: 'apply-status', payload: { statusKey: status.key } })
        skillEffectKeys.push(effectKey)
      }
      const isBasicAttack = skill.key === 'skill.player.basic-attack'
      const marker = `effect.combat.${skill.key}`
      addEffect({ key: marker, operation: 'perform-combat-action', payload: { kind: isBasicAttack ? 'basic-attack' : 'skill', skillKey: skill.key, itemKey: null } })
      const costEffectKeys: string[] = []
      if (skill.resourceCost > 0) {
        const cost = `effect.combat.${skill.key}.cost`
        addEffect({ key: cost, operation: 'change-player-resource', payload: { resource: 'skill-resource', amount: -skill.resourceCost } })
        costEffectKeys.push(cost)
      }
      addAction(action({
        key: actionKey, category: isBasicAttack ? 'combat-basic-attack' : 'combat-skill',
        label: skill.title, description: skill.description, targetScope: skill.target === 'single-enemy' ? 'combatant' : 'none',
        requirementConditionKeys: useConditionKeys, costEffectKeys, successEffectKeys: [...skillEffectKeys, marker],
      }))
    }
    const unlockQuestKey = skill.unlockPlan.kind === 'quest-requirement'
      ? requirementBindings.find(binding => binding.requirementKey === skill.unlockPlan.requirementKey)?.consumerObjectiveKeys
        .map(objectiveKey => input.context.questSkeletons.objectives.find(objective => objective.key === objectiveKey)!.questKey)[0] ?? null
      : null
    return { skillKey: skill.key, useConditionKeys, effectKeys: skillEffectKeys, actionKey, unlockQuestKey }
  })
  const enemySkillKeys = [...new Set(input.context.enemyEncounterCatalog.enemies.flatMap(enemy => enemy.skillKeys))]
  enemySkillKeys.forEach(skillKey => {
    const marker = `effect.combat.enemy.${skillKey}`
    addEffect({ key: marker, operation: 'perform-combat-action', payload: { kind: 'enemy-skill', skillKey, itemKey: null } })
    addAction(action({
      key: `action.combat.enemy.${skillKey}`, category: 'combat-enemy-skill', label: ((p0) => sfProductionInstructionText(locale, "/source_afa10f56a2f50f0ee0490c18", `敌方使用${p0}`, { p0: p0 }))(String(skillKey)),
      description: sfProductionInstructionText(locale, "/source_9ca0d029de874396372b319f", '由确定性敌人策略选择并执行技能。'), actorScope: 'system', targetScope: 'none',
      successEffectKeys: [...(skillBindings.find(binding => binding.skillKey === skillKey)?.effectKeys ?? []), marker],
    }))
  })
  const escapeMarker = 'effect.combat.escape'
  addEffect({ key: escapeMarker, operation: 'perform-combat-action', payload: { kind: 'escape', skillKey: null, itemKey: null } })
  addAction(action({ key: 'action.combat.escape', category: 'escape', label: sfProductionInstructionText(locale, "/source_2f6b0db7ddab870db198d22b", '逃跑'), description: sfProductionInstructionText(locale, "/source_691a09f7d5efb93a79dc14dd", '尝试离开当前战斗。'), successEffectKeys: [escapeMarker] }))

  const itemBindings: TextOpenWorldQuestDesignDocumentsV1['catalogBindings']['items'] = input.context.itemRewardCatalog.items.map(item => {
    const compiled = compileTextOpenWorldQuestFinalizeItemRuntimeContractV1(item, locale)
    compiled.conditions.forEach(addCondition)
    compiled.effects.forEach(addEffect)
    compiled.actions.forEach(addAction)
    return compiled.binding
  })

  const recipeBindings: TextOpenWorldQuestDesignDocumentsV1['catalogBindings']['recipes'] = input.context.craftingEconomyCatalog.recipes.map(recipe => {
    const marker = `effect.craft.${recipe.key}`; const craftActionKey = `action.craft.${recipe.key}`
    addEffect({ key: marker, operation: 'perform-crafting', payload: { recipeKey: recipe.key } })
    addAction(action({ key: craftActionKey, category: 'craft', label: ((p0) => sfProductionInstructionText(locale, "/source_7d18f5b2f98c05d340958e30", `制作${p0}`, { p0: p0 }))(String(recipe.title)), description: recipe.description, targetScope: 'recipe', locationKeys: recipe.stationLocationKeys, successEffectKeys: [marker] }))
    let learnActionKey: string | null = null; let learnQuestKey: string | null = null
    if (!recipe.learnedByDefault) {
      const requirementKey = recipe.fulfilledRequirementKeys[0]
      learnQuestKey = requirementKey
        ? requirementBindings.find(binding => binding.requirementKey === requirementKey)?.consumerObjectiveKeys
          .map(objectiveKey => input.context.questSkeletons.objectives.find(objective => objective.key === objectiveKey)!.questKey)[0] ?? null
        : null
      if (!learnQuestKey) fail(((sfDetailP075)=>new SfProjectCopyText("/source_a72f8c26fec2751026c024d6",`非默认配方缺少任务来源:${sfDetailP075}`,{p0:sfDetailP075}))(sfCopyParameter(recipe.key)))
      learnActionKey = `action.learn.${recipe.key}`
      const learnEffect = `effect.learn.${recipe.key}`
      addEffect({ key: learnEffect, operation: 'learn-recipe', payload: { recipeKey: recipe.key } })
      addAction(action({ key: learnActionKey, category: 'quest-action', label: ((p0) => sfProductionInstructionText(locale, "/source_203afaee1d5181418e0004bb", `学会${p0}`, { p0: p0 }))(String(recipe.title)), description: sfProductionInstructionText(locale, "/source_6a923687392e1f7a6a7978ea", '由任务结果解锁这项配方。'), actorScope: 'system', targetScope: 'quest', successEffectKeys: [learnEffect] }))
      const reward = rewardBindings.find(binding => binding.sourceQuestKey === learnQuestKey) ?? fail(((sfDetailP076)=>new SfProjectCopyText("/source_2eda5c468b4ebad9b17b6fbc",`配方来源任务缺少奖励:${sfDetailP076}`,{p0:sfDetailP076}))(sfCopyParameter(learnQuestKey)))
      reward.effectKeys.push(learnEffect)
    }
    return {
      recipeKey: recipe.key, requirementConditionKeys: [], craftActionKey, learnActionKey, learnQuestKey,
      consumeEffectKeys: [], outputEffectKeys: [],
    }
  })

  const vendorBindings: TextOpenWorldQuestDesignDocumentsV1['catalogBindings']['vendors'] = input.context.craftingEconomyCatalog.vendors.map(vendor => {
    const { actor, replacement } = resolveTextOpenWorldVendorServiceV1(input.context.npcRuntimeCatalog, {
      ...vendor, actorRequirementKey: vendor.runtimeBinding.actorRequirementKey,
    })
    const bindService = (vendorKey: string, actorKey: string, title: string) => {
      const buyEffect = `effect.buy.${vendorKey}`; const sellEffect = `effect.sell.${vendorKey}`
      const buyActionKey = `action.buy.${vendorKey}`; const sellActionKey = `action.sell.${vendorKey}`
      addEffect({ key: buyEffect, operation: 'perform-transaction', payload: { kind: 'buy', vendorKey } })
      addEffect({ key: sellEffect, operation: 'perform-transaction', payload: { kind: 'sell', vendorKey } })
      addAction(action({ key: buyActionKey, category: 'buy', label: ((p0) => sfProductionInstructionText(locale, "/source_4816ba3f6cb38baca74cebcb", `向${p0}购买`, { p0: p0 }))(String(title)), description: vendor.description, targetScope: 'vendor', locationKeys: [vendor.locationKey], successEffectKeys: [buyEffect] }))
      addAction(action({ key: sellActionKey, category: 'sell', label: ((p0) => sfProductionInstructionText(locale, "/source_c5ea23dbe733e3b933ed4e2c", `向${p0}出售`, { p0: p0 }))(String(title)), description: vendor.description, targetScope: 'vendor', locationKeys: [vendor.locationKey], successEffectKeys: [sellEffect] }))
      return { vendorKey, actorKey, buyActionKey, sellActionKey }
    }
    const original = bindService(vendor.key, actor.key, vendor.title)
    return {
      ...original, factionKey: actor.factionKey, availabilityConditionKeys: [],
      ...(replacement ? { replacement: bindService(`vendor.replacement.${vendor.key}`, replacement.key, ((p0) => sfProductionInstructionText(locale, "/source_3e257d1aa52e06c64547998c", `${p0}接替服务`, { p0: p0 }))(String(vendor.title))) } : {}),
    }
  })

  const actorBindings: TextOpenWorldQuestDesignDocumentsV1['catalogBindings']['actors'] = input.context.npcRuntimeCatalog.actors.map(actor => {
    const talkActionKey = `action.talk.${actor.key}`
    addAction(action({ key: talkActionKey, category: 'talk', label: ((p0) => sfProductionInstructionText(locale, "/source_3b2aba60e3e8128cbbcdf6c0", `与${p0}交谈`, { p0: p0 }))(String(actor.name)), description: actor.portrayal, targetScope: 'actor', locationKeys: [actor.homeLocationKey] }))
    const serviceActions = input.context.npcRuntimeCatalog.vendorIdentityContract
      ? vendorBindings.flatMap(binding => [binding, ...(binding.replacement ? [binding.replacement] : [])])
        .filter(binding => binding.actorKey === actor.key).flatMap(binding => [binding.buyActionKey, binding.sellActionKey])
      : []
    return { actorKey: actor.key, questKeys: actor.questConsumerKeys, actionKeys: [talkActionKey, ...serviceActions] }
  })

  const interactionBindings: TextOpenWorldQuestDesignDocumentsV1['catalogBindings']['interactions'] = input.context.mapInteractionCatalog.interactions.map(interaction => {
    const actionKey = `action.interaction.${interaction.key}`
    const timeEffectKey = `effect.interaction.${interaction.key}.time`
    const category: TextOpenWorldActionDefinitionV1['category'] = interaction.kind === 'investigate' ? 'investigate' : 'observe'
    addEffect({ key: timeEffectKey, operation: 'advance-time', payload: { minutes: 10 } })
    addAction(action({
      key: actionKey, category, label: interaction.playerPrompt, description: interaction.description,
      targetScope: 'location', locationKeys: [interaction.locationKey], successEffectKeys: [timeEffectKey], timeCostMinutes: 10,
    }))
    return { interactionKey: interaction.key, actionKey, conditionKeys: [], effectKeys: [timeEffectKey], questKeys: interaction.questConsumerKeys }
  })

  const edgeBindings: TextOpenWorldQuestDesignDocumentsV1['catalogBindings']['edges'] = input.context.mapInteractionCatalog.edges.map(edge => {
    const direction = (suffix: string, origin: string, destination: string) => {
      const actionKey = `action.travel.${edge.key}.${suffix}`
      const start = `effect.travel.${edge.key}.${suffix}.start`; const time = `effect.travel.${edge.key}.${suffix}.time`; const enter = `effect.travel.${edge.key}.${suffix}.enter`
      addEffect({ key: start, operation: 'start-travel', payload: { edgeKey: edge.key, destinationLocationKey: destination } })
      addEffect({ key: time, operation: 'advance-time', payload: { minutes: edge.travelMinutes } })
      addEffect({ key: enter, operation: 'enter-location', payload: { locationKey: destination } })
      addAction(action({ key: actionKey, category: 'travel', label: ((p0) => sfProductionInstructionText(locale, "/source_7581e30d057a72f5e1da1350", `前往${p0}`, { p0: p0 }))(String(destination)), description: edge.description, targetScope: 'location', locationKeys: [origin], successEffectKeys: [start, time, enter], timeCostMinutes: edge.travelMinutes }))
      return { actionKey, effectKeys: [start, time, enter] }
    }
    const forward = direction('forward', edge.fromLocationKey, edge.toLocationKey)
    const reverse = edge.bidirectional ? direction('reverse', edge.toLocationKey, edge.fromLocationKey) : null
    return { edgeKey: edge.key, forwardActionKey: forward.actionKey, reverseActionKey: reverse?.actionKey ?? null, conditionKeys: [], effectKeys: [...forward.effectKeys, ...(reverse?.effectKeys ?? [])] }
  })
  const fastTravelEffect = 'effect.fast-travel'
  addEffect({ key: fastTravelEffect, operation: 'fast-travel', payload: { timeRatioNumerator: 1, timeRatioDenominator: 2, minimumMinutes: 15 } })
  addAction(action({ key: 'action.fast-travel', category: 'fast-travel', label: sfProductionInstructionText(locale, "/source_c52ce43fa6b5e3cb5e5eaf6f", '快速旅行'), description: sfProductionInstructionText(locale, "/source_cb3805bca17d19394d89c985", '前往已经到访并解锁的地区旅行点。'), targetScope: 'location', successEffectKeys: [fastTravelEffect] }))
  const fastTravelBindings = input.context.mapInteractionCatalog.fastTravelPoints.map(point => {
    const respawnEffectKey = `effect.respawn.${point.key}`
    const respawnActionKey = `action.respawn.${point.key}`
    addEffect({ key: respawnEffectKey, operation: 'respawn', payload: { fastTravelPointKey: point.key, healthRatio: 1 } })
    addAction(action({
      key: respawnActionKey, category: 'respawn', label: ((p0) => sfProductionInstructionText(locale, "/source_b6b90d95ce68189a6a5bbc0d", `在${p0}复活`, { p0: p0 }))(String(point.key)),
      description: sfProductionInstructionText(locale, "/source_1e6df9426fc7ae183aa77e08", '战败后无额外代价返回已经解锁的安全复活点。'), successEffectKeys: [respawnEffectKey],
    }))
    if (point.unlockedByDefault) return { fastTravelPointKey: point.key, unlockEffectKey: null, respawnActionKey }
    const unlockEffectKey = `effect.unlock.${point.key}`
    addEffect({ key: unlockEffectKey, operation: 'unlock-fast-travel', payload: { fastTravelPointKey: point.key } })
    return { fastTravelPointKey: point.key, unlockEffectKey, respawnActionKey }
  })
  const restEffectKey = 'effect.rest.standard'
  const restTimeEffectKey = 'effect.rest.standard.time'
  addEffect({ key: restEffectKey, operation: 'rest', payload: { healthRatio: 1, skillResourceRatio: 1, clearHarmfulStatuses: true } })
  addEffect({ key: restTimeEffectKey, operation: 'advance-time', payload: { minutes: 480 } })
  addAction(action({
    key: 'action.rest.standard', category: 'rest', label: sfProductionInstructionText(locale, "/source_fff33732fc978a09a1bbdd36", '休息'), description: sfProductionInstructionText(locale, "/source_238c699b1deb36324cb2cf68", '休息至状态恢复，并让世界时间继续推进。'),
    successEffectKeys: [restEffectKey, restTimeEffectKey], timeCostMinutes: 480,
  }))
  const weatherEffectKey = 'effect.system.settle-weather'
  addEffect({ key: weatherEffectKey, operation: 'settle-weather', payload: {} })
  addAction(action({
    key: 'action.system.settle-weather', category: 'weather-action', label: sfProductionInstructionText(locale, "/source_f69ad2a51ea1e34a7215d0c3", '结算天气'),
    description: sfProductionInstructionText(locale, "/source_8b823ade38add9bc55dfa0a7", '按冻结天气状态机推进当前天气。'), actorScope: 'system', successEffectKeys: [weatherEffectKey],
  }))

  const questRows: TextOpenWorldQuestDesignDocumentsV1['quests'] = []
  const stageRows: TextOpenWorldQuestDesignDocumentsV1['stages'] = []
  const objectiveRows: TextOpenWorldQuestDesignDocumentsV1['objectives'] = []
  const storyOutcomeBindings: NonNullable<TextOpenWorldQuestDesignDocumentsV1['storyOutcomeBindings']> = []
  const consequenceSelections = new Map(input.draft.consequenceSelections
    ? buildStoryConsequenceDemands(input.context).map((demand, index) => {
      const selection = input.draft.consequenceSelections![index]!
      return [demand.consequencePlanKey, {
        direction: selection.direction,
        targets: selection.targetCandidateNumbers.map(number => demand.targetCandidates[number - 1]!),
      }]
    }) : [])
  input.context.questSkeletons.objectives.forEach((objective, index) => {
    const draft = input.draft.objectives[index]!
    const definitions = requirementBindings.filter(binding => objective.requirementKeys.includes(binding.requirementKey)).flatMap(binding => binding.definitionKeys)
    const stageConditionKey = `condition.objective.${objective.key}.stage`
    const objectiveQuest = input.context.questSkeletons.quests.find(quest => quest.key === objective.questKey)!
    addCondition({
      key: stageConditionKey,
      // Template definitions may have several runtime instances, so a
      // definition-level quest-status expression cannot identify the command
      // target. Action v16 delegates that exact instance/stage check to the
      // Action Registry and Quest authorization instead of publishing an
      // ambiguous Condition. Keep the legacy artifact byte shape unchanged.
      expression: governedLifecycle && objectiveQuest.type === 'template'
        ? { op: 'player-number', field: 'level', comparator: 'gte', value: 1 }
        : { op: 'all', conditions: [
            { op: 'quest-status', questKey: objective.questKey, statuses: ['active'] },
            { op: 'quest-stage', questKey: objective.questKey, stageKey: objective.stageKey },
          ] },
      failureMessage: sfProductionInstructionText(locale, "/source_7a4dea8b5f188d8526cd51cf", '当前任务尚未进入这个目标阶段。'),
    })
    const combatEncounter = definitions.map(key => {
      const direct = input.context.enemyEncounterCatalog.encounters.find(item => item.key === key)
      if (direct) return direct
      const enemy = input.context.enemyEncounterCatalog.enemies.find(item => item.key === key)
      return enemy
        ? input.context.enemyEncounterCatalog.encounters.find(item => item.enemyGroups.some(group => group.enemyKey === enemy.key))
        : undefined
    }).find(Boolean)
    const completionConditions = [stageConditionKey]
    if (objective.playerIntent === 'combat' && combatEncounter) {
      const key = `condition.objective.${objective.key}.combat`
      addCondition({ key, expression: { op: 'world-flag', flagKey: `flag.encounter.${combatEncounter.key}.completed`, value: true }, failureMessage: sfProductionInstructionText(locale, "/source_500034756e0972b802a0c783", '需要先赢得对应战斗并结算战利品。') })
      completionConditions.push(key)
    }
    const completionEffectKey = `effect.complete.${objective.key}`
    const completionActionKey = `action.complete.${objective.key}`
    addEffect({ key: completionEffectKey, operation: 'complete-objective', payload: { objectiveKey: objective.key } })
    addAction(action({
      key: completionActionKey, category: 'objective-action', label: objective.title, description: draft.description,
      targetScope: 'quest', locationKeys: input.context.questSkeletons.quests.find(quest => quest.key === objective.questKey)!.locationKeys,
      requirementConditionKeys: completionConditions, successEffectKeys: [completionEffectKey],
    }))
    const supportActionKeys = supportActionsForDefinitions({ definitionKeys: definitions, objective, context: input.context })
    objectiveRows.push({
      key: objective.key, questKey: objective.questKey, stageKey: objective.stageKey, order: objective.order,
      title: objective.title, description: draft.description, successDescription: draft.successDescription,
      optional: objective.optional, requirementKeys: objective.requirementKeys, boundDefinitionKeys: definitions,
      supportActionKeys, interactionTimeCostMinutes: draft.timeCostMinutes,
      completionConditionKeys: completionConditions, completionActionKey,
    })
  })

  input.context.questSkeletons.stages.forEach(stage => {
    const requiredObjectiveKeys = stage.objectiveKeys.filter(key => !input.context.questSkeletons.objectives.find(objective => objective.key === key)!.optional)
    const quest = input.context.questSkeletons.quests.find(item => item.key === stage.questKey)!
    const completionConditionKeys = requiredObjectiveKeys.map(objectiveKey => {
      const key = `condition.stage.${stage.key}.${objectiveKey}`
      addCondition({
        key,
        expression: governedLifecycle && quest.type === 'template'
          ? { op: 'player-number', field: 'level', comparator: 'gte', value: 1 }
          : { op: 'quest-objective', objectiveKey, status: 'completed' },
        failureMessage: sfProductionInstructionText(locale, "/source_f6d520d7692ac01914f77f5d", '仍有必需目标尚未完成。'),
      })
      return key
    })
    const ordered = input.context.questSkeletons.stages.filter(item => item.questKey === quest.key).sort((left, right) => left.order - right.order)
    const stageIndex = ordered.findIndex(item => item.key === stage.key)
    const final = stageIndex === ordered.length - 1
    const effectKey = `effect.advance.${stage.key}`; const actionKey = `action.advance.${stage.key}`
    addEffect({ key: effectKey, operation: 'transition-quest', payload: { questKey: quest.key, status: final ? 'completed' : 'active', stageKey: final ? stage.key : ordered[stageIndex + 1]!.key } })
    const storyOutcomeEffectKeys: string[] = []
    if (governedStoryOutcome && final && quest.type === 'significant' && quest.source.kind === 'significant-stage') {
      const sourceStage = input.context.significantThreads.stages.find(item => item.key === quest.source.sourceKey)
        ?? fail(((sfDetailP077)=>new SfProjectCopyText("/source_2b7df8e0a80b277a1dd72310",`重要故事任务来源阶段不存在:${sfDetailP077}`,{p0:sfDetailP077}))(sfCopyParameter(quest.key)))
      sourceStage.localConsequencePlans.forEach(plan => {
        const outcomeEffectKey = `effect.story-outcome.${plan.key}`
        const unsignedAmount = plan.magnitude === 'minor' ? 5 : plan.magnitude === 'moderate' ? 10 : 20
        const selection = consequenceSelections.get(plan.key)
        const direction = selection?.direction ?? plan.direction
        const amount = direction === 'decrease' ? -unsignedAmount : unsignedAmount
        const outcomeEffects: TextOpenWorldEffectDefinitionV1[] = []
        if (selection) {
          selection.targets.forEach((target, index) => {
            const key = selection.targets.length > 1 ? `${outcomeEffectKey}.${String(index + 1).padStart(3, '0')}` : outcomeEffectKey
            if (target.kind === 'actor') outcomeEffects.push({ key, operation: 'set-story-modifier', payload: { actorKey: target.key, value: amount } })
            else if (target.kind === 'faction') outcomeEffects.push({ key, operation: 'change-faction-affinity', payload: { factionKey: target.key, amount } })
            else if (target.kind === 'region') outcomeEffects.push({ key, operation: 'change-region-state', payload: { regionKey: target.key, state: `story-outcome.${direction}.${plan.magnitude}` } })
            else if (target.kind === 'morality') outcomeEffects.push({ key, operation: 'change-morality', payload: { amount } })
            else if (target.kind === 'item') outcomeEffects.push({ key, operation: 'grant-item', payload: { itemKey: target.key, quantity: 1, ifAbsent: true } })
            else outcomeEffects.push({ key, operation: 'change-currency', payload: { amount } })
          })
        } else if (plan.kind === 'morality') {
          if (plan.targetSemanticKey !== 'player.morality') fail(((sfDetailP078)=>new SfProjectCopyText("/source_4216373de22db12204817de5",`道德后果目标无效:${sfDetailP078}`,{p0:sfDetailP078}))(sfCopyParameter(plan.key)))
          outcomeEffects.push({ key: outcomeEffectKey, operation: 'change-morality', payload: { amount } })
        } else if (plan.kind === 'faction-affinity') {
          const factionRequirementKeys = input.context.regionNarrativePacks.packs
            .flatMap(pack => pack.factionRequirements)
            .filter(requirement => requirement.significantThreadKeys.includes(sourceStage.threadKey))
            .map(requirement => requirement.key)
          const manifestRequirementKeys = input.context.contentRequirementManifest.requirements
            .filter(requirement => requirement.kind === 'faction'
              && requirement.sourceReservationKey !== null
              && factionRequirementKeys.includes(requirement.sourceReservationKey))
            .map(requirement => requirement.key)
          const matches = input.context.npcRuntimeCatalog.factions.filter(faction => (
            faction.key === plan.targetSemanticKey
            || factionRequirementKeys.includes(faction.key)
            || faction.fulfilledRequirementKeys.some(key => manifestRequirementKeys.includes(key))
          ))
          if (!matches.length) fail(((sfDetailP079)=>new SfProjectCopyText("/source_2a54a70cc25d72c8d4c56311",`阵营后果没有解析到运行Faction:${sfDetailP079}`,{p0:sfDetailP079}))(sfCopyParameter(plan.key)))
          matches.forEach((faction, factionIndex) => outcomeEffects.push({
            key: `${outcomeEffectKey}.${String(factionIndex + 1).padStart(3, '0')}`,
            operation: 'change-faction-affinity',
            payload: { factionKey: faction.key, amount },
          }))
        } else if (plan.kind === 'npc-attitude') {
          const matches = input.context.npcRuntimeCatalog.actors.filter(actor => (
            actor.key === plan.targetSemanticKey || actor.fulfilledRequirementKeys.includes(plan.targetSemanticKey)
          ))
          if (matches.length !== 1) fail(((sfDetailP080)=>new SfProjectCopyText("/source_fdc320db57c57e150bf8e5b2",`NPC态度后果必须唯一解析到运行Actor:${sfDetailP080}`,{p0:sfDetailP080}))(sfCopyParameter(plan.key)))
          outcomeEffects.push({
            key: outcomeEffectKey,
            operation: 'set-story-modifier',
            payload: { actorKey: matches[0]!.key, value: amount },
          })
        } else if (plan.kind === 'regional-state') {
          const region = input.context.mapInteractionCatalog.regions.find(item => item.key === plan.targetSemanticKey)
            ?? fail(((sfDetailP081)=>new SfProjectCopyText("/source_9570f0412513bc65bf3b102d",`地区后果目标不存在:${sfDetailP081}`,{p0:sfDetailP081}))(sfCopyParameter(plan.key)))
          outcomeEffects.push({
            key: outcomeEffectKey,
            operation: 'change-region-state',
            payload: { regionKey: region.key, state: `story-outcome.${plan.direction}.${plan.magnitude}` },
          })
        } else {
          if (plan.targetSemanticKey !== 'player.inventory') fail(((sfDetailP082)=>new SfProjectCopyText("/source_084f11a2d3407c83ab60592b",`资源后果目标无效:${sfDetailP082}`,{p0:sfDetailP082}))(sfCopyParameter(plan.key)))
          outcomeEffects.push({ key: outcomeEffectKey, operation: 'change-currency', payload: { amount } })
        }
        outcomeEffects.forEach(addEffect)
        storyOutcomeEffectKeys.push(...outcomeEffects.map(effect => effect.key))
        storyOutcomeBindings.push({
          threadKey: sourceStage.threadKey,
          sourceStageKey: sourceStage.key,
          questKey: quest.key,
          questStageKey: stage.key,
          consequencePlanKey: plan.key,
          effectKeys: outcomeEffects.map(effect => effect.key),
          ...(selection ? { selection: { direction: selection.direction, targetKeys: selection.targets.map(target => target.key) } } : {}),
        })
      })
    }
    addAction(action({
      key: actionKey,
      category: 'quest-action',
      label: final ? ((p0) => sfProductionInstructionText(locale, "/source_d127e97ffc8000bf7a0d498e", `完成${p0}`, { p0: p0 }))(String(quest.title)) : ((p0) => sfProductionInstructionText(locale, "/source_35c5815cd0126bdd64dbccf7", `推进${p0}`, { p0: p0 }))(String(quest.title)),
      description: stage.completionIntent,
      actorScope: 'system',
      targetScope: 'quest',
      requirementConditionKeys: completionConditionKeys,
      successEffectKeys: [effectKey, ...storyOutcomeEffectKeys],
    }))
    stageRows.push({ key: stage.key, questKey: stage.questKey, order: stage.order, title: stage.title, objectiveKeys: stage.objectiveKeys, completionConditionKeys, completionActionKey: actionKey })
  })

  const firstMainlineQuestKey = input.context.questSkeletons.quests
    .find(quest => quest.type === 'mainline'
      && deriveTextOpenWorldQuestUnlockConditionV1({ quest, context: input.context }, locale) === null)?.key
    ?? fail(new SfProjectCopyText("/source_75842a05b524858c1a44db44",'任务骨架缺少主线任务'))
  input.context.questSkeletons.quests.forEach((quest, index) => {
    const draft = input.draft.quests[index]!
    const unlock = deriveTextOpenWorldQuestUnlockConditionV1({ quest, context: input.context }, locale)
    if (unlock) addCondition(unlock)
    const orderedStages = input.context.questSkeletons.stages
      .filter(stage => stage.questKey === quest.key)
      .sort((left, right) => left.order - right.order)
    const firstStage = orderedStages[0]!
    const questOwner = ownerBinding(quest, input.context)
    const lifecyclePolicy = governedLifecycle && quest.type === 'ordinary' && quest.lifecyclePlan.timePolicy === 'timed'
      ? 'abandon-terminal' as const
      : quest.lifecyclePlan.lifecyclePolicy
    const offerLocationKey = questOwner.ownerKind === 'actor'
      ? input.context.npcRuntimeCatalog.actors.find(actor => actor.key === questOwner.ownerKey)?.homeLocationKey
        ?? fail(((sfDetailP083)=>new SfProjectCopyText("/source_3cf9fa9fd5886606b9346a47",`任务发布Actor缺少常驻地:${sfDetailP083}`,{p0:sfDetailP083}))(sfCopyParameter(quest.key)))
      : quest.locationKeys[0] ?? input.context.mapInteractionCatalog.initialLocationKey
    const acceptOne = `effect.accept.${quest.key}`; const activate = `effect.activate.${quest.key}`; const acceptActionKey = `action.accept.${quest.key}`
    addEffect({ key: acceptOne, operation: 'transition-quest', payload: { questKey: quest.key, status: 'accepted', stageKey: null } })
    addEffect({ key: activate, operation: 'transition-quest', payload: { questKey: quest.key, status: 'active', stageKey: firstStage.key } })
    addAction(action({ key: acceptActionKey, category: 'accept-quest', label: ((p0) => sfProductionInstructionText(locale, "/source_26cbccff013e5e0c0e7fa6d1", `接受：${p0}`, { p0: p0 }))(String(quest.title)), description: draft.description, targetScope: 'quest', requirementConditionKeys: unlock ? [unlock.key] : [], successEffectKeys: [acceptOne, activate] }))
    const initialStatus: TextOpenWorldQuestDesignDocumentsV1['quests'][number]['initialStatus'] = quest.type === 'template'
      ? 'locked'
      : quest.type === 'mainline' && quest.key === firstMainlineQuestKey
        ? 'revealed'
        : quest.type === 'ordinary' ? 'available' : 'locked'
    if (governedProtectedStoryReveal && initialStatus === 'locked'
      && (quest.type === 'mainline' || quest.type === 'significant')) {
      if (!unlock) fail(((sfDetailP084)=>new SfProjectCopyText("/source_7eebfee26cfd2b212126b3ae",`受保护任务缺少揭示条件:${sfDetailP084}`,{p0:sfDetailP084}))(sfCopyParameter(quest.key)))
      const unlockEffectKey = `effect.unlock.${quest.key}`
      const revealEffectKey = `effect.reveal.${quest.key}`
      addEffect({ key: unlockEffectKey, operation: 'transition-quest', payload: { questKey: quest.key, status: 'available', stageKey: null } })
      addEffect({ key: revealEffectKey, operation: 'transition-quest', payload: { questKey: quest.key, status: 'revealed', stageKey: null } })
      addAction(action({
        key: `action.reveal.${quest.key}`,
        category: 'quest-action',
        label: ((p0) => sfProductionInstructionText(locale, "/source_30d994f4d6848122e668ac99", `揭示：${p0}`, { p0: p0 }))(String(quest.title)),
        description: sfProductionInstructionText(locale, "/source_31d29b0f2af4422eaa2241d8", '前置故事完成后，由任务系统确定性公开这条受保护故事线。'),
        actorScope: 'system',
        targetScope: 'quest',
        requirementConditionKeys: [unlock.key],
        successEffectKeys: [unlockEffectKey, revealEffectKey],
      }))
    }
    let abandonActionKey: string | null = null
    if (quest.lifecyclePlan.abandonable) {
      abandonActionKey = `action.abandon.${quest.key}`
      if (!governedLifecycle) {
        const effectKey = `effect.abandon.${quest.key}`
        addEffect({ key: effectKey, operation: 'transition-quest', payload: { questKey: quest.key, status: 'abandoned', stageKey: firstStage.key } })
        addAction(action({
          key: abandonActionKey, category: 'abandon-quest', label: ((p0) => sfProductionInstructionText(locale, "/source_19e8b2b271f4cfbd3e6af6c4", `放弃：${p0}`, { p0: p0 }))(String(quest.title)),
          description: sfProductionInstructionText(locale, "/source_ad078018b82f33d5a1d34ada", '放弃当前任务；可重接任务保留重新接取入口。'), targetScope: 'quest',
          successEffectKeys: [effectKey], confirmationPolicy: 'always',
        }))
      } else {
        const abandonmentDescription = lifecyclePolicy === 'abandon-restart'
          ? sfProductionInstructionText(locale, "/source_d962a76839341211f6e387a2", '放弃当前任务；之后可回到原发布场景重新接取。')
          : quest.lifecyclePlan.timePolicy === 'timed'
            ? sfProductionInstructionText(locale, "/source_ce018a3aa08a7e0e7e9a9643", '放弃当前任务；原截止时间仍然有效，且不可重新接取。')
            : sfProductionInstructionText(locale, "/source_cb6dc52d16e9801a0dce11a3", '放弃当前任务；该任务将永久终结。')
        const abandonVariants: Array<{ actionKey: string; effectKey: string; stageKey: string | null; label: string }> = [
          {
            actionKey: abandonActionKey,
            effectKey: `effect.abandon.${quest.key}`,
            stageKey: firstStage.key,
            label: ((p0) => sfProductionInstructionText(locale, "/source_19e8b2b271f4cfbd3e6af6c4", `放弃：${p0}`, { p0: p0 }))(String(quest.title)),
          },
          {
            actionKey: `action.abandon.${quest.key}.unstarted`,
            effectKey: `effect.abandon.${quest.key}.unstarted`,
            stageKey: null,
            label: ((p0) => sfProductionInstructionText(locale, "/source_8daef00bd254ef7218dafd3e", `开始前放弃：${p0}`, { p0: p0 }))(String(quest.title)),
          },
          ...orderedStages.slice(1).map((stage, stageIndex) => ({
            actionKey: `action.abandon.${quest.key}.stage.${String(stageIndex + 2).padStart(3, '0')}`,
            effectKey: `effect.abandon.${quest.key}.stage.${String(stageIndex + 2).padStart(3, '0')}`,
            stageKey: stage.key,
            label: ((p0, p1) => sfProductionInstructionText(locale, "/source_ac66a5b7f3a6c8a0a68dc933", `在“${p0}”阶段放弃：${p1}`, { p0: p0, p1: p1 }))(String(stage.title), String(quest.title)),
          })),
        ]
        abandonVariants.forEach(variant => {
          addEffect({ key: variant.effectKey, operation: 'transition-quest', payload: { questKey: quest.key, status: 'abandoned', stageKey: variant.stageKey } })
          addAction(action({
            key: variant.actionKey, category: 'abandon-quest', label: variant.label,
            description: abandonmentDescription, targetScope: 'quest', successEffectKeys: [variant.effectKey],
            confirmationPolicy: 'always',
          }))
        })
      }
    }
    if (governedLifecycle && quest.type === 'ordinary' && lifecyclePolicy === 'abandon-restart'
      && quest.lifecyclePlan.timePolicy === 'waits' && quest.lifecyclePlan.instantiationPolicy === 'session-start') {
      const restartEffects = [
        { key: `effect.restart.${quest.key}.available`, status: 'available' as const, stageKey: null },
        { key: `effect.restart.${quest.key}.revealed`, status: 'revealed' as const, stageKey: null },
        { key: `effect.restart.${quest.key}.accepted`, status: 'accepted' as const, stageKey: null },
        { key: `effect.restart.${quest.key}.active`, status: 'active' as const, stageKey: firstStage.key },
      ]
      restartEffects.forEach(effect => addEffect({
        key: effect.key, operation: 'transition-quest',
        payload: { questKey: quest.key, status: effect.status, stageKey: effect.stageKey },
      }))
      addAction(action({
        key: `action.restart.${quest.key}`, category: 'restart-quest', label: ((p0) => sfProductionInstructionText(locale, "/source_8c98677d60e66755746186e8", `重新接取：${p0}`, { p0: p0 }))(String(quest.title)),
        description: sfProductionInstructionText(locale, "/source_54faff45b2c6480cb1cc8cd7", '在原任务发布场景重新接取，并从第一阶段开始。'), targetScope: 'quest',
        locationKeys: [offerLocationKey], requirementConditionKeys: unlock ? [unlock.key] : [],
        successEffectKeys: restartEffects.map(effect => effect.key),
      }))
    }
    const expirationActionKeys: string[] = []
    if (quest.lifecyclePlan.timePolicy === 'timed') {
      const stages = input.context.questSkeletons.stages.filter(stage => stage.questKey === quest.key)
      ;[null, ...stages.map(stage => stage.key)].forEach((stageKey, expirationIndex) => {
        const effectKey = `effect.expire.${quest.key}.${expirationIndex}`; const actionKey = `action.expire.${quest.key}.${expirationIndex}`
        addEffect({ key: effectKey, operation: 'transition-quest', payload: { questKey: quest.key, status: 'expired', stageKey } })
        addAction(action({ key: actionKey, category: 'quest-action', label: ((p0) => sfProductionInstructionText(locale, "/source_1594dcbc36e9395fff428473", `使${p0}过期`, { p0: p0 }))(String(quest.title)), description: sfProductionInstructionText(locale, "/source_a12410ae053d207761645370", '到达截止时间后由系统确定性关闭任务。'), actorScope: 'system', targetScope: 'quest', successEffectKeys: [effectKey] }))
        expirationActionKeys.push(actionKey)
      })
    }
    if (governedLifecycle && quest.type === 'ordinary' && quest.lifecyclePlan.mayFailPermanently) {
      orderedStages.forEach((stage, stageIndex) => {
        const suffix = String(stageIndex + 1).padStart(3, '0')
        const effectKey = `effect.fail.${quest.key}.stage.${suffix}`
        const actionKey = `action.fail.${quest.key}.stage.${suffix}`
        addEffect({
          key: effectKey,
          operation: 'transition-quest',
          payload: { questKey: quest.key, status: 'failed', stageKey: stage.key },
        })
        addAction(action({
          key: actionKey,
          category: 'quest-action',
          label: ((p0) => sfProductionInstructionText(locale, "/source_a4d40fcffd25fbb92b505954", `判定永久失败：${p0}`, { p0: p0 }))(String(quest.title)),
          description: sfProductionInstructionText(locale, "/source_8360ccc68629c3187cd478af", '由确定性玩法结果在当前阶段确认普通任务已经永久失败。'),
          actorScope: 'system',
          targetScope: 'quest',
          successEffectKeys: [effectKey],
        }))
      })
    }
    const reward = input.context.itemRewardCatalog.rewardContracts.find(item => item.sourceKind === 'quest' && item.sourceSemanticKey === quest.key)
      ?? fail(((sfDetailP085)=>new SfProjectCopyText("/source_c8d3321505cdc7c778888170",`任务缺少奖励合同:${sfDetailP085}`,{p0:sfDetailP085}))(sfCopyParameter(quest.key)))
    const rewardBinding = rewardBindings.find(item => item.rewardContractKey === reward.key)!
    const claimActionKey = `action.claim.${quest.key}`
    addAction(action({ key: claimActionKey, category: 'claim-reward', label: ((p0) => sfProductionInstructionText(locale, "/source_fdd97e1763bb0c18a9f62622", `领取${p0}奖励`, { p0: p0 }))(String(quest.title)), description: reward.description, targetScope: 'quest' }))
    questRows.push({
      key: quest.key, order: quest.order, type: quest.type, ...questOwner, title: quest.title,
      description: draft.description, storylineKey: quest.storylineKey, regionKeys: quest.regionKeys, stageKeys: quest.stageKeys,
      prerequisiteConditionKeys: unlock ? [unlock.key] : [], rewardEffectKeys: rewardBinding.effectKeys,
      rewardContractKey: reward.key, claimActionKey, acceptActionKey, abandonActionKey, expirationActionKeys,
      lifecyclePolicy, timePolicy: quest.lifecyclePlan.timePolicy,
      expirationMinutes: quest.lifecyclePlan.expirationMinutes, repeatable: quest.lifecyclePlan.repeatable,
      instantiationPolicy: quest.lifecyclePlan.instantiationPolicy,
      initialStatus,
      estimatedMinutes: quest.estimatedMinutes, tags: [...new Set([quest.type, ...draft.tags])],
    })
  })

  const endingRoutes = [...input.context.mainlineThread.endingRoutes].sort((left, right) => (
    input.context.mainlineThread.thread.endingKeys.indexOf(left.endingKey)
      - input.context.mainlineThread.thread.endingKeys.indexOf(right.endingKey)
  ))
  if (!endingRoutes.length
    || !same(endingRoutes.map(route => route.endingKey), input.context.mainlineThread.thread.endingKeys)
    || new Set(endingRoutes.map(route => route.finalStageKey)).size !== 1) {
    fail(new SfProjectCopyText("/source_f94baca31a179d8411219fb5",'主线结局必须完整绑定到同一个最终Stage'))
  }
  const finalMainlineStageKey = endingRoutes[0]!.finalStageKey
  const finalMainlineQuestSkeleton = input.context.questSkeletons.quests.find(quest => (
    quest.type === 'mainline' && quest.source.sourceKey === finalMainlineStageKey
  )) ?? fail(((sfDetailP086)=>new SfProjectCopyText("/source_33296c51a955394b9f2eaf34",`最终主线Stage没有任务骨架:${sfDetailP086}`,{p0:sfDetailP086}))(sfCopyParameter(finalMainlineStageKey)))
  const finalMainlineQuest = questRows.find(quest => quest.key === finalMainlineQuestSkeleton.key)
    ?? fail(((sfDetailP087)=>new SfProjectCopyText("/source_c066403541cdb87bfc0b2f30",`最终主线任务没有完成定稿:${sfDetailP087}`,{p0:sfDetailP087}))(sfCopyParameter(finalMainlineQuestSkeleton.key)))
  const finalLocationKey = finalMainlineQuestSkeleton.locationKeys[0]
    ?? fail(((sfDetailP088)=>new SfProjectCopyText("/source_2136dd87a714fe54e0f021e7",`最终主线任务没有可演绎地点:${sfDetailP088}`,{p0:sfDetailP088}))(sfCopyParameter(finalMainlineQuest.key)))
  const selectionReadyConditionKey = 'condition.system.ending-selection-ready'
  addCondition({
    key: selectionReadyConditionKey,
    expression: { op: 'quest-status', questKey: finalMainlineQuest.key, statuses: ['completed'] },
    failureMessage: sfProductionInstructionText(locale, "/source_ca883d21f8ccf23a20420f81", '完成主线最终任务后，才能作出最终选择。'),
  })
  const endingRouteBindings: TextOpenWorldQuestDesignDocumentsV1['endingBindings']['routes'] = endingRoutes.map((route, routeIndex) => {
    const conditionKey = `condition.ending.${route.endingKey}`
    const eligibilityConditionKey = `condition.ending.eligibility.${route.endingKey}`
    const actionKey = `action.ending.${route.endingKey}`
    const routeEffectKey = `effect.ending.route.${route.endingKey}`
    const unlockEffectKey = `effect.ending.unlock.${route.endingKey}`
    const reachEffectKey = `effect.ending.reach.${route.endingKey}`
    addCondition({
      key: conditionKey,
      expression: {
        op: 'all',
        conditions: [
          { op: 'quest-status', questKey: finalMainlineQuest.key, statuses: ['completed'] },
          { op: 'world-flag', flagKey: 'flag.ending.route', value: route.endingKey },
        ],
      },
      failureMessage: ((p0) => sfProductionInstructionText(locale, "/source_2d990751c8b9ec18964e6f87", `尚未选择“${p0}”对应的最终道路。`, { p0: p0 }))(String(route.decisivePlayerValue)),
    })
    let eligibility: NonNullable<TextOpenWorldQuestDesignDocumentsV1['endingBindings']['routes'][number]['eligibility']> | undefined
    if (governedStoryOutcome) {
      const demand = input.context.endingEligibilityDemands?.[routeIndex]
        ?? fail(((sfDetailP089)=>new SfProjectCopyText("/source_e92c2f02a4da71509a5b1b25",`结局缺少资格候选:${sfDetailP089}`,{p0:sfDetailP089}))(sfCopyParameter(route.endingKey)))
      const selection = input.draft.endingEligibilitySelections?.[routeIndex]
        ?? fail(((sfDetailP090)=>new SfProjectCopyText("/source_3abfa41ba234f293243d5a31",`结局缺少资格选择:${sfDetailP090}`,{p0:sfDetailP090}))(sfCopyParameter(route.endingKey)))
      if (demand.endingKey !== route.endingKey || selection.endingNumber !== demand.endingNumber) {
        fail(((sfDetailP091)=>new SfProjectCopyText("/source_bb5887fcb04f649a13e7fa55",`结局资格选择与路线错位:${sfDetailP091}`,{p0:sfDetailP091}))(sfCopyParameter(route.endingKey)))
      }
      const candidate = (candidateNumber: number, kind: EndingEligibilityCandidateKindV1) => {
        const value = demand.candidates[candidateNumber - 1]
          ?? fail(((sfDetailP092,sfDetailP113)=>new SfProjectCopyText("/source_68b91b1c57c81612d1706fbf",`结局资格候选不存在:${sfDetailP092}:${sfDetailP113}`,{p0:sfDetailP092,p1:sfDetailP113}))(sfCopyParameter(route.endingKey),sfCopyParameter(candidateNumber)))
        if (value.kind !== kind) fail(((sfDetailP093,sfDetailP114)=>new SfProjectCopyText("/source_d6ef4bdca1ade907aad0ad8b",`结局资格候选类型错误:${sfDetailP093}:${sfDetailP114}`,{p0:sfDetailP093,p1:sfDetailP114}))(sfCopyParameter(route.endingKey),sfCopyParameter(candidateNumber)))
        return value
      }
      const requiredQuestKeys = selection.requiredQuestCandidateNumbers
        .map(number => candidate(number, 'quest-complete').sourceKey)
      const anyQuestKeyGroups = selection.anyQuestCandidateGroups.map(group => group
        .map(number => candidate(number, 'quest-complete').sourceKey))
      const requiredFactionAffinities = selection.requiredFactionAffinities.map(item => ({
        factionKey: candidate(item.candidateNumber, 'faction-affinity').sourceKey,
        minimum: item.minimum,
      }))
      const requiredRecipeKeys = selection.requiredRecipeCandidateNumbers
        .map(number => candidate(number, 'recipe-known').sourceKey)
      eligibility = { requiredQuestKeys, anyQuestKeyGroups, requiredFactionAffinities, requiredRecipeKeys }
      addCondition({
        key: eligibilityConditionKey,
        expression: {
          op: 'all',
          conditions: [
            ...requiredQuestKeys.map(questKey => ({ op: 'quest-status' as const, questKey, statuses: ['completed' as const] })),
            ...anyQuestKeyGroups.map(questKeys => ({
              op: 'any' as const,
              conditions: questKeys.map(questKey => ({ op: 'quest-status' as const, questKey, statuses: ['completed' as const] })),
            })),
            ...requiredFactionAffinities.map(item => ({
              op: 'relation-faction-affinity' as const,
              factionKey: item.factionKey,
              comparator: 'gte' as const,
              value: item.minimum,
            })),
            ...requiredRecipeKeys.map(recipeKey => ({ op: 'inventory-recipe-known' as const, recipeKey, known: true })),
          ],
        },
        failureMessage: ((p0) => sfProductionInstructionText(locale, "/source_e679ce625cbdc7645df1dc94", `尚未满足“${p0}”的路线资格。`, { p0: p0 }))(String(route.decisivePlayerValue)),
      })
    }
    addEffect({ key: routeEffectKey, operation: 'set-world-flag', payload: { flagKey: 'flag.ending.route', value: route.endingKey } })
    addEffect({ key: unlockEffectKey, operation: 'unlock-ending', payload: { endingKey: route.endingKey } })
    addEffect({ key: reachEffectKey, operation: 'reach-ending', payload: { endingKey: route.endingKey } })
    addAction(action({
      key: actionKey, category: 'quest-action', label: ((p0) => sfProductionInstructionText(locale, "/source_3909f52930ec72a6653db095", `走向结局：${p0}`, { p0: p0 }))(String(route.decisivePlayerValue)),
      description: route.routeSummary, actorScope: 'player', targetScope: 'none',
      locationKeys: [finalLocationKey], requirementConditionKeys: [
        selectionReadyConditionKey,
        ...(governedStoryOutcome ? [eligibilityConditionKey] : []),
      ],
      successEffectKeys: [routeEffectKey, unlockEffectKey, reachEffectKey],
      confirmationPolicy: 'always', repeatPolicy: 'once',
    }))
    return {
      endingKey: route.endingKey,
      conditionKey,
      ...(governedStoryOutcome ? { eligibilityConditionKey, eligibility } : {}),
      actionKey,
      routeEffectKey,
      unlockEffectKey,
      reachEffectKey,
    }
  })
  const endingBindings: TextOpenWorldQuestDesignDocumentsV1['endingBindings'] = {
    finalMainlineQuestKey: finalMainlineQuest.key,
    finalMainlineStageKey, finalLocationKey, selectionReadyConditionKey,
    routes: endingRouteBindings,
  }

  const trackingDefinitions = [
    ['track', 'primary'], ['track', 'pinned'], ['untrack', 'primary'], ['untrack', 'pinned'],
  ] as const
  trackingDefinitions.forEach(([operation, slot]) => {
    const effectKey = `effect.${operation}.${slot}`; const actionKey = `action.${operation}.${slot}`
    addEffect({ key: effectKey, operation: operation === 'track' ? 'track-quest' : 'untrack-quest', payload: { slot } })
    addAction(action({ key: actionKey, category: operation, label: `${operation === 'track' ? sfProductionInstructionText(locale, "/source_4cabac04105746eb7cebc27f", '追踪') : sfProductionInstructionText(locale, "/source_a772c930dffa91933060c8a6", '取消追踪')}${locale ? " " : ""}${slot === 'primary' ? sfProductionInstructionText(locale, "/source_95cb8b370ebc3b734e274e1f", '主任务') : sfProductionInstructionText(locale, "/source_0fe8c20e28f59a405ad81e04", '钉选任务')}`, description: sfProductionInstructionText(locale, "/source_043dbb927e2a89c89d35ea29", '更新任务HUD追踪槽位。'), targetScope: 'quest', successEffectKeys: [effectKey] }))
  })
  const settleDirectorEffect = 'effect.system.settle-director'
  addEffect({ key: settleDirectorEffect, operation: 'settle-director', payload: {} })
  addAction(action({ key: 'action.system.settle-director', category: 'director-action', label: sfProductionInstructionText(locale, "/source_2e488385970ac2e4e5350d18", '结算地区叙事牌组'), description: sfProductionInstructionText(locale, "/source_c35d50af43321b8ac6407974", '按冻结预算结算一次地区内容发牌。'), actorScope: 'system', successEffectKeys: [settleDirectorEffect] }))
  const settleSchedulesEffect = 'effect.system.settle-actor-schedules'
  addEffect({ key: settleSchedulesEffect, operation: 'settle-actor-schedules', payload: {} })
  addAction(action({ key: 'action.system.settle-actor-schedules', category: 'actor-schedule-action', label: sfProductionInstructionText(locale, "/source_6a07e536184414b42b034419", '结算角色日程'), description: sfProductionInstructionText(locale, "/source_16f1f1e26b65a215a2e5e96e", '按当前世界时段更新规则角色位置。'), actorScope: 'system', successEffectKeys: [settleSchedulesEffect] }))

  const catalogDefinitionKeys = [
    ...input.context.progressionCatalogs.skills.map(item => item.key), ...input.context.progressionCatalogs.statuses.map(item => item.key),
    ...input.context.enemyEncounterCatalog.enemies.map(item => item.key), ...input.context.enemyEncounterCatalog.encounters.map(item => item.key),
    ...input.context.itemRewardCatalog.items.map(item => item.key), ...input.context.itemRewardCatalog.rewardContracts.map(item => item.key),
    ...input.context.itemRewardCatalog.dropTables.map(item => item.key), ...input.context.craftingEconomyCatalog.recipes.map(item => item.key),
    ...input.context.craftingEconomyCatalog.vendors.map(item => item.key), ...input.context.npcRuntimeCatalog.actors.map(item => item.key),
    ...input.context.npcRuntimeCatalog.factions.map(item => item.key), ...input.context.mapInteractionCatalog.interactions.map(item => item.key),
  ]
  const referencedCatalogDefinitionKeys = [...new Set(requirementBindings.flatMap(binding => binding.definitionKeys)
    .filter(key => catalogDefinitionKeys.includes(key)))]
  const randomSeeds = input.context.regionNarrativePacks.packs.flatMap(pack => pack.randomEventSeeds.map(seed => ({ pack, seed })))
  const nonCriticalMaterial = input.context.itemRewardCatalog.items.find(item => item.kind === 'material' && !item.critical)
  const randomEventEffectKeys = randomSeeds.map((_source, index) => {
    if (input.draft.randomEvents[index]!.kind !== 'resource' || !nonCriticalMaterial) return [] as string[]
    const key = `effect.director.event.${String(index + 1).padStart(3, '0')}.resource`
    addEffect({ key, operation: 'grant-item', payload: { itemKey: nonCriticalMaterial.key, quantity: 1 } })
    return [key]
  })
  type KnowledgeBindingV1 = NonNullable<TextOpenWorldQuestDesignDocumentsV1['knowledgeBindings']>[number]
  type AchievementBindingV1 = NonNullable<TextOpenWorldQuestDesignDocumentsV1['achievementBindings']>[number]
  const sourceOwner = (candidate: KnowledgeConfirmationCandidateV1) => {
    if (candidate.sourceKind === 'quest-reward-claim') {
      const quest = questRows.find(item => item.key === candidate.sourceKey)
        ?? fail(((sfDetailP094)=>new SfProjectCopyText("/source_74779b0ec09529573e3b0b9f",`Knowledge候选任务不存在:${sfDetailP094}`,{p0:sfDetailP094}))(sfCopyParameter(candidate.sourceKey)))
      const reward = rewardBindings.find(item => item.rewardContractKey === quest.rewardContractKey
        && item.sourceQuestKey === quest.key) ?? fail(((sfDetailP095)=>new SfProjectCopyText("/source_541d23f0d165d147655f3a33",`Knowledge候选任务缺少RewardContract:${sfDetailP095}`,{p0:sfDetailP095}))(sfCopyParameter(quest.key)))
      return {
        sourceActionKey: quest.claimActionKey,
        effectOwnerKind: 'reward-contract' as const,
        effectOwnerKey: reward.rewardContractKey,
        appendEffectKeys(effectKeys: string[]) {
          effectKeys.forEach(effectKey => {
            if (reward.effectKeys.includes(effectKey)) fail(((sfDetailP096,sfDetailP115)=>new SfProjectCopyText("/source_141f663d2300075292a0f1ac",`RewardContract重复绑定Effect:${sfDetailP096}:${sfDetailP115}`,{p0:sfDetailP096,p1:sfDetailP115}))(sfCopyParameter(reward.rewardContractKey),sfCopyParameter(effectKey)))
            reward.effectKeys.push(effectKey)
          })
          quest.rewardEffectKeys = [...reward.effectKeys]
        },
      }
    }
    const route = endingBindings.routes.find(item => item.endingKey === candidate.sourceKey)
      ?? fail(((sfDetailP097)=>new SfProjectCopyText("/source_3a28451337be76bbbf105822",`Knowledge候选结局不存在:${sfDetailP097}`,{p0:sfDetailP097}))(sfCopyParameter(candidate.sourceKey)))
    const endingAction = actions.find(item => item.key === route.actionKey)
      ?? fail(((sfDetailP098)=>new SfProjectCopyText("/source_57e36b76e79d45c834b9d992",`Knowledge候选结局Action不存在:${sfDetailP098}`,{p0:sfDetailP098}))(sfCopyParameter(route.actionKey)))
    return {
      sourceActionKey: route.actionKey,
      effectOwnerKind: 'action' as const,
      effectOwnerKey: route.actionKey,
      appendEffectKeys(effectKeys: string[]) {
        effectKeys.forEach(effectKey => {
          if (endingAction.successEffectKeys.includes(effectKey)) fail(((sfDetailP099,sfDetailP116)=>new SfProjectCopyText("/source_b5b4f4db590d130fc822da66",`结局Action重复绑定Effect:${sfDetailP099}:${sfDetailP116}`,{p0:sfDetailP099,p1:sfDetailP116}))(sfCopyParameter(route.actionKey),sfCopyParameter(effectKey)))
          endingAction.successEffectKeys.push(effectKey)
        })
      },
    }
  }
  const knowledgeBindings: KnowledgeBindingV1[] = []
  const achievementBindings: AchievementBindingV1[] = []
  if (governedKnowledge) {
    const demands = input.context.knowledgeBindingDemands ?? fail(new SfProjectCopyText("/source_a2a97565ff6cc3e51d17d46f",'Knowledge编译缺少绑定需求'))
    const selections = input.draft.knowledgeSelections ?? fail(new SfProjectCopyText("/source_1c250e210733efdc5d4914cb",'Knowledge编译缺少模型选择'))
    const sourceRumors = input.context.regionNarrativePacks.packs.flatMap(pack => pack.rumors.map(rumor => ({ pack, rumor })))
    demands.forEach((demand, index) => {
      const source = sourceRumors[index] ?? fail(((sfDetailP0100)=>new SfProjectCopyText("/source_4d53b7b24b057cf2657d8769",`Knowledge缺少P7传闻:${sfDetailP0100}`,{p0:sfDetailP0100}))(sfCopyParameter(demand.sourceRumorKey)))
      if (source.rumor.key !== demand.sourceRumorKey || source.pack.regionKey !== demand.regionKey || !governedRumor(source.rumor)) {
        fail(((sfDetailP0101)=>new SfProjectCopyText("/source_deacfe3efa35f0bf2f1a413a",`Knowledge需求与P7传闻不一致:${sfDetailP0101}`,{p0:sfDetailP0101}))(sfCopyParameter(demand.sourceRumorKey)))
      }
      const selection = selections[index] ?? fail(((sfDetailP0102)=>new SfProjectCopyText("/source_d27d08ce462116c9c5ddb979",`Knowledge缺少模型选择:${sfDetailP0102}`,{p0:sfDetailP0102}))(sfCopyParameter(demand.sourceRumorKey)))
      const propagationLocation = demand.propagationLocationCandidates[selection.propagationLocationNumber - 1]
        ?? fail(((sfDetailP0103)=>new SfProjectCopyText("/source_71ba9795e007f74aa1536b49",`Knowledge传播地点选择无效:${sfDetailP0103}`,{p0:sfDetailP0103}))(sfCopyParameter(demand.sourceRumorKey)))
      const suffix = stableRumorSuffix(demand.sourceRumorKey)
      const knowledgeKey = `knowledge.${suffix}`
      const rumorKey = `rumor.${suffix}`
      const unreadConditionKey = `condition.knowledge.${suffix}.unread`
      addCondition({
        key: unreadConditionKey,
        expression: {
          op: 'all',
          conditions: [
            { op: 'knowledge-rumor-read', rumorKey, read: false },
            { op: 'not', condition: { op: 'knowledge-visibility', knowledgeKey, minimum: 'known' } },
          ],
        },
        failureMessage: sfProductionInstructionText(locale, "/source_44c2b31f7ffe60ee9ecd6fc4", '这条传闻已经听过，或其真相已经被确认。'),
      })
      const propagationConditionKeys = [unreadConditionKey]
      if (source.rumor.minimumRevealGate.kind !== 'regional-public') {
        const stageKey = source.rumor.minimumRevealGate.stageKey
          ?? fail(((sfDetailP0104)=>new SfProjectCopyText("/source_ec8101bb5ff7cf6471a565b7",`Knowledge阶段门槛缺少stageKey:${sfDetailP0104}`,{p0:sfDetailP0104}))(sfCopyParameter(demand.sourceRumorKey)))
        const expectedSourceKind = source.rumor.minimumRevealGate.kind === 'mainline-stage-complete'
          ? 'mainline-stage' : 'significant-stage'
        const gateQuests = questRows.filter(quest => {
          const skeleton = input.context.questSkeletons.quests.find(item => item.key === quest.key)
          return skeleton?.source.kind === expectedSourceKind && skeleton.source.sourceKey === stageKey
        })
        if (gateQuests.length !== 1) {
          fail(((sfDetailP0105,sfDetailP117)=>new SfProjectCopyText("/source_8a34ea23416bfdbf9beed18a",`Knowledge阶段门槛必须由唯一任务兑现:${sfDetailP0105}:${sfDetailP117}`,{p0:sfDetailP0105,p1:sfDetailP117}))(sfCopyParameter(demand.sourceRumorKey),sfCopyParameter(stageKey)))
        }
        const gateQuest = gateQuests[0]!
        const gateConditionKey = `condition.knowledge.${suffix}.gate`
        addCondition({
          key: gateConditionKey,
          expression: { op: 'quest-status', questKey: gateQuest.key, statuses: ['completed'] },
          failureMessage: sfProductionInstructionText(locale, "/source_aabe630c9c72041cdd25f587", '这条传闻尚未进入可以公开传播的故事阶段。'),
        })
        propagationConditionKeys.push(gateConditionKey)
      }
      const confirmationBindings = selection.confirmationCandidateNumbers.map((candidateNumber, confirmationIndex) => {
        const candidate = demand.confirmationCandidates[candidateNumber - 1]
          ?? fail(((sfDetailP0106,sfDetailP118)=>new SfProjectCopyText("/source_f7bc24aac6074d4e8fb29d22",`Knowledge确认候选不存在:${sfDetailP0106}:${sfDetailP118}`,{p0:sfDetailP0106,p1:sfDetailP118}))(sfCopyParameter(demand.sourceRumorKey),sfCopyParameter(candidateNumber)))
        const revealEffectKey = `effect.knowledge.${suffix}.confirm.${String(confirmationIndex + 1).padStart(3, '0')}`
        addEffect({ key: revealEffectKey, operation: 'reveal-knowledge', payload: { knowledgeKey, visibility: 'known' } })
        const owner = sourceOwner(candidate)
        owner.appendEffectKeys([revealEffectKey])
        return {
          order: confirmationIndex + 1,
          sourceKind: candidate.sourceKind,
          sourceKey: candidate.sourceKey,
          sourceActionKey: owner.sourceActionKey,
          effectOwnerKind: owner.effectOwnerKind,
          effectOwnerKey: owner.effectOwnerKey,
          revealEffectKey,
        }
      })
      knowledgeBindings.push({
        order: index + 1,
        sourceRumorKey: demand.sourceRumorKey,
        regionKey: demand.regionKey,
        propagationLocationKey: propagationLocation.locationKey,
        knowledgeKey,
        kind: source.rumor.subjectKind,
        subjectSourceKey: source.rumor.subjectSourceKey,
        subjectDefinitionKey: subjectDefinitionKey({ context: input.context, rumor: source.rumor }),
        truthSummary: source.rumor.truthSummary,
        sourceClaimKeys: [...source.rumor.sourceClaimKeys],
        rumorKey,
        rumorText: source.rumor.text,
        reliability: source.rumor.reliability,
        minimumRevealGate: { ...source.rumor.minimumRevealGate },
        propagationEventKey: `event.director.rumor.${suffix}`,
        propagationConditionKeys,
        confirmationBindings,
      })
    })
    const achievementCandidates = input.context.achievementBindingCandidates ?? fail(new SfProjectCopyText("/source_35e273294a6b9bb816aff937",'成就编译缺少候选合同'))
    const achievementSelections = input.draft.achievementCandidateNumbers ?? fail(new SfProjectCopyText("/source_11bdc27832dcfc613b2b9b20",'成就编译缺少模型选择'))
    achievementSelections.forEach((candidateNumber, index) => {
      const candidate = achievementCandidates[candidateNumber - 1] ?? fail(((sfDetailP0107)=>new SfProjectCopyText("/source_89c153ac3950d63baa08704e",`成就候选不存在:${sfDetailP0107}`,{p0:sfDetailP0107}))(sfCopyParameter(candidateNumber)))
      const achievementKey = `achievement.${candidate.sourceKey}`
      const earnEffectKey = `effect.achievement.${candidate.sourceKey}.earn`
      addEffect({ key: earnEffectKey, operation: 'earn-achievement', payload: { achievementKey } })
      const owner = sourceOwner(candidate)
      owner.appendEffectKeys([earnEffectKey])
      achievementBindings.push({
        order: index + 1,
        achievementKey,
        sourceKind: candidate.sourceKind,
        sourceKey: candidate.sourceKey,
        sourceActionKey: owner.sourceActionKey,
        effectOwnerKind: owner.effectOwnerKind,
        effectOwnerKey: owner.effectOwnerKey,
        earnEffectKey,
      })
    })
  }
  if (input.draft.fulfillmentSelections) compileTextOpenWorldObjectiveFulfillmentV1({
    context: input.context, selections: input.draft.fulfillmentSelections,
    conditions, effects, actions, objectives: objectiveRows,
    interactions: interactionBindings, endings: endingRouteBindings, actors: actorBindings,
  }, locale)
  if (input.draft.itemAcquisitionSelections) compileTextOpenWorldItemAcquisitionsV1({
    context: input.context, selections: input.draft.itemAcquisitionSelections,
    fulfillment: input.draft.fulfillmentSelections!, conditions, effects, actions, interactions: interactionBindings,
  }, locale)
  if (input.draft.mainlineRecognitionSelections) compileTextOpenWorldMainlineRecognitionV1({
    context: input.context, selections: input.draft.mainlineRecognitionSelections,
    fulfillment: input.draft.fulfillmentSelections!, conditions, effects, actions, objectives: objectiveRows,
  }, locale)
  assertTextOpenWorldItemSourceClosureV1({ catalog: input.context.itemRewardCatalog, economy: input.context.craftingEconomyCatalog,
    acquisitions: (input.draft.itemAcquisitionSelections ?? []).flatMap(selection => selection.items.map(item => ({
      itemKey: input.context.itemRewardCatalog.items[item.itemNumber - 1]!.key,
      objectiveKey: input.context.questSkeletons.objectives[selection.objectiveNumber - 1]!.key,
    }))),
  })
  const questBody: Omit<TextOpenWorldQuestDesignDocumentsV1, 'questDesignDocumentsHash'> = {
    ...(locale ? { compiledLabelLocale: locale } : {}),
    schema: 'storyforge.text-open-world-quest-design-documents', version: 1, productType: 'text-open-world',
    productInstanceKey: input.context.productInstanceKey, mainlineThreadHash: input.context.mainlineThread.mainlineThreadHash,
    significantThreadsHash: input.context.significantThreads.significantThreadsHash,
    regionNarrativePacksHash: input.context.regionNarrativePacks.regionNarrativePacksHash,
    questSkeletonsHash: input.context.questSkeletons.questSkeletonsHash,
    contentRequirementManifestHash: input.context.contentRequirementManifest.contentRequirementManifestHash,
    progressionCatalogsHash: input.context.progressionCatalogs.progressionCatalogsHash,
    enemyEncounterCatalogHash: input.context.enemyEncounterCatalog.enemyEncounterCatalogHash,
    itemRewardCatalogHash: input.context.itemRewardCatalog.itemRewardCatalogHash,
    craftingEconomyCatalogHash: input.context.craftingEconomyCatalog.craftingEconomyCatalogHash,
    npcRuntimeCatalogHash: input.context.npcRuntimeCatalog.npcRuntimeCatalogHash,
    mapInteractionCatalogHash: input.context.mapInteractionCatalog.mapInteractionCatalogHash,
    requirementBindings, quests: questRows, stages: stageRows, objectives: objectiveRows, conditions, effects, actions,
    ...(governedKnowledge ? { knowledgeBindings, achievementBindings } : {}),
    ...(governedStoryOutcome ? { storyOutcomeBindings } : {}),
    ...(input.draft.fulfillmentSelections ? { fulfillmentSelections: input.draft.fulfillmentSelections } : {}),
    ...(input.context.mainlineRecognitionContract ? { mainlineRecognitionContract: MAINLINE_RECOGNITION_CONTRACT_V1,
      mainlineRecognitionSelections: input.draft.mainlineRecognitionSelections! } : {}),
    ...(input.draft.itemAcquisitionSelections ? { itemAcquisitionSelections: input.draft.itemAcquisitionSelections } : {}),
    ...(input.draft.uniqueRewardGrantPolicy ? { uniqueRewardGrantPolicy: input.draft.uniqueRewardGrantPolicy } : {}),
    endingBindings,
    catalogBindings: {
      skills: skillBindings, enemies: enemyBindings, encounters: encounterBindings, items: itemBindings,
      rewards: rewardBindings, dropTables: dropBindings, recipes: recipeBindings, vendors: vendorBindings,
      actors: actorBindings, interactions: interactionBindings, edges: edgeBindings, fastTravelPoints: fastTravelBindings,
    },
    coverage: {
      requiredQuestKeys: input.context.questSkeletons.quests.map(quest => quest.key), finalizedQuestKeys: questRows.map(quest => quest.key),
      requiredObjectiveKeys: input.context.questSkeletons.objectives.map(objective => objective.key), finalizedObjectiveKeys: objectiveRows.map(objective => objective.key),
      requiredRequirementKeys: input.context.contentRequirementManifest.requirements.map(requirement => requirement.key),
      boundRequirementKeys: requirementBindings.map(binding => binding.requirementKey),
      encounterKeys: input.context.enemyEncounterCatalog.encounters.map(encounter => encounter.key),
      encounterKeysWithRewardAndAction: encounterBindings.map(binding => binding.encounterKey), catalogDefinitionKeys,
      referencedCatalogDefinitionKeys,
      requiredEndingKeys: input.context.mainlineThread.thread.endingKeys,
      boundEndingKeys: endingRouteBindings.map(binding => binding.endingKey),
      ...(governedKnowledge ? {
        requiredKnowledgeKeys: knowledgeBindings.map(binding => binding.knowledgeKey),
        confirmableKnowledgeKeys: knowledgeBindings.filter(binding => binding.confirmationBindings.length > 0).map(binding => binding.knowledgeKey),
        requiredRumorSeedKeys: knowledgeBindings.map(binding => binding.sourceRumorKey),
        boundRumorSeedKeys: knowledgeBindings.map(binding => binding.sourceRumorKey),
        requiredAchievementKeys: achievementBindings.map(binding => binding.achievementKey),
        earnableAchievementKeys: achievementBindings.map(binding => binding.achievementKey),
      } : {}),
      orphanActionKeys: [], orphanEffectKeys: [], uncoveredRequirementKeys: [],
    },
    governance: {
      referenceOwner: 'deterministic-compiler', objectiveSemanticsOwner: 'model-validated', protectedStoriesWait: true,
      ordinaryFailureAllowed: true, criticalArrivalNeverSoleTrigger: true, allObjectivesHaveActions: true,
      allRewardsClaimableOnce: true, allTimedQuestsHaveExpirationCoverage: true,
      ...(governedLifecycle ? {
        allAbandonableQuestStagesCovered: true as const,
        restartActionsRequireOriginalOfferRoute: true as const,
        ordinaryFailureActionsReady: true as const,
      } : {}),
      ...(governedCombatMechanics ? { structuredCombatMechanicsReady: true as const } : {}),
      ...(governedKnowledge ? {
        allRumorsHaveUniquePropagationPath: true as const,
        allKnowledgeHasConfirmationPath: true as const,
        allAchievementsOneTimeReachable: true as const,
        knowledgeProgressReady: true as const,
      } : {}),
      ...(governedStoryOutcome ? { storyOutcomesRuntimeBound: true as const } : {}),
      ...(input.draft.fulfillmentSelections ? { fixedObjectiveFulfillmentReady: true as const } : {}),
      ...(input.draft.fulfillmentSelections?.version === 2 ? { actionPathEvidenceReady: true as const } : {}),
      ...(governedProtectedStoryReveal ? { protectedStoryRevealActionsReady: true as const } : {}),
      allCatalogBindingsResolved: true,
      allEndingsRuntimeBound: true, sceneBindingsDeferred: true, questAndEncounterBindingsReady: true,
    },
    basisHash: await hashProductProductionValueV2({
      contextSelectionHash: input.context.contextSelectionHash,
      inputHashes: artifactsHashes(input.context),
      questKeys: questRows.map(quest => quest.key), actionKeys: actions.map(item => item.key), effectKeys: effects.map(item => item.key),
    }), createdAt: input.createdAt,
  }
  assertQuestArtifact(questBody)
  const questDesignDocuments: TextOpenWorldQuestDesignDocumentsV1 = {
    ...questBody, questDesignDocumentsHash: await hashProductProductionValueV2(questBody),
  }

  const templates = input.context.questSkeletons.quests.filter(quest => quest.type === 'template').map((quest, index) => {
    const draft = input.draft.templates[index]!
    const requirementKeys = [1, 2, 3].map(number => `presentation-requirement.${quest.key}.${number}`) as [string, string, string]
    return {
      key: `template.director.${String(index + 1).padStart(3, '0')}`, questKey: quest.key, regionKeys: quest.regionKeys,
      variantTextRequirementKeys: requirementKeys, fingerprint: `fingerprint.template.${String(index + 1).padStart(3, '0')}`,
      cooldownMinutes: draft.cooldownMinutes, conditionKeys: questRows.find(item => item.key === quest.key)!.prerequisiteConditionKeys,
      levelBand: { minimum: 1, maximum: Math.min(5, Math.max(1, Math.ceil(quest.estimatedMinutes / 10))) },
      category: draft.category, intensity: draft.intensity, weight: draft.weight,
      presentationBinding: { status: 'variant-text-unbound' as const, variantTextKeys: [] as [] },
    }
  })
  const randomEvents: TextOpenWorldDirectorDecksV1['randomEvents'] = randomSeeds.map(({ pack, seed }, index) => {
    const draft = input.draft.randomEvents[index]!
    const regionEncounter = input.context.enemyEncounterCatalog.encounters.find(encounter => encounter.regionKey === pack.regionKey)
    const actionKeys = draft.kind === 'encounter' && regionEncounter ? [`action.start.${regionEncounter.key}`] : []
    const effectKeys = randomEventEffectKeys[index]!
    return {
      key: `event.director.${String(index + 1).padStart(3, '0')}`, sourceSeedKey: seed.key,
      title: seed.title, description: draft.description, kind: draft.kind, regionKeys: [pack.regionKey], locationKeys: seed.locationKeys,
      actionKeys, effectKeys, conditionKeys: [], fingerprint: `fingerprint.event.${String(index + 1).padStart(3, '0')}`,
      rumorRequirementKey: draft.kind === 'clue' ? `rumor-requirement.${seed.key}` : null,
      ...(governedKnowledge ? { rumorKey: null } : {}),
      upgradeTemplateKey: draft.upgradeTemplateNumber === null ? null : templates[draft.upgradeTemplateNumber - 1]!.key,
      intensity: draft.intensity, weight: draft.weight, cooldownMinutes: draft.cooldownMinutes,
    }
  })
  if (governedKnowledge) {
    knowledgeBindings.forEach(binding => {
      randomEvents.push({
        key: binding.propagationEventKey,
        sourceSeedKey: binding.sourceRumorKey,
        title: ((p0) => sfProductionInstructionText(locale, "/source_16549fb94f4d89a94f8732ef", `传闻线索 ${p0}`, { p0: p0 }))(String(String(binding.order).padStart(3, '0'))),
        description: binding.rumorText,
        kind: 'clue',
        regionKeys: [binding.regionKey],
        locationKeys: [binding.propagationLocationKey],
        actionKeys: [],
        effectKeys: [],
        conditionKeys: [...binding.propagationConditionKeys],
        fingerprint: `fingerprint.rumor.${stableRumorSuffix(binding.sourceRumorKey)}`,
        rumorRequirementKey: `rumor-requirement.${binding.sourceRumorKey}`,
        rumorKey: binding.rumorKey,
        upgradeTemplateKey: null,
        intensity: 1,
        weight: 20,
        cooldownMinutes: 1_440,
      })
    })
  }
  const decks = input.context.mapInteractionCatalog.regions.map((region, index) => {
    const draft = input.draft.decks[index]!
    return {
      regionKey: region.key,
      fixedQuestKeys: questRows.filter(quest => quest.type === 'ordinary' && quest.regionKeys.includes(region.key)).map(quest => quest.key),
      templateKeys: templates.filter(template => template.regionKeys.includes(region.key)).map(template => template.key),
      randomEventKeys: randomEvents.filter(event => event.regionKeys.includes(region.key)).map(event => event.key),
      triggerKinds: draft.triggerKinds, maximumRevealed: draft.maximumRevealed, maximumActive: draft.maximumActive,
      cooldownMinutes: draft.cooldownMinutes, blankWeight: draft.blankWeight,
    }
  })
  const directorBody: Omit<TextOpenWorldDirectorDecksV1, 'directorDecksHash'> = {
    schema: 'storyforge.text-open-world-director-decks', version: 1, productType: 'text-open-world',
    productInstanceKey: input.context.productInstanceKey, regionNarrativePacksHash: input.context.regionNarrativePacks.regionNarrativePacksHash,
    questDesignDocumentsHash: questDesignDocuments.questDesignDocumentsHash,
    mapInteractionCatalogHash: input.context.mapInteractionCatalog.mapInteractionCatalogHash,
    rules: {
      globalMaximumRevealed: Math.min(8, decks.reduce((sum, deck) => sum + deck.maximumRevealed, 0)),
      globalMaximumActive: Math.min(4, decks.reduce((sum, deck) => sum + deck.maximumActive, 0)),
      maximumQuestInstances: Math.max(20, questRows.filter(quest => quest.type !== 'template').length + 8),
      highIntensityStreakLimit: 2, historyLimit: 64, maximumSettlementIntervals: 32,
      systemActionKey: 'action.system.settle-director',
    },
    decks, templates, randomEvents,
    regionRules: input.context.mapInteractionCatalog.regions.map(region => ({
      regionKey: region.key, settlementIntervalMinutes: 1_440, initialPressure: 10, minimumPressure: 0, maximumPressure: 100,
      driftPerInterval: 5, stateBands: [{ key: 'stable', minimumPressure: 0 }, { key: 'strained', minimumPressure: 30 }, { key: 'crisis', minimumPressure: 70 }],
    })),
    coverage: {
      requiredRegionKeys: input.context.mapInteractionCatalog.regions.map(region => region.key), coveredRegionKeys: decks.map(deck => deck.regionKey),
      ordinaryQuestKeys: questRows.filter(quest => quest.type === 'ordinary').map(quest => quest.key), fixedQuestKeys: decks.flatMap(deck => deck.fixedQuestKeys),
      templateQuestKeys: questRows.filter(quest => quest.type === 'template').map(quest => quest.key), coveredTemplateQuestKeys: templates.map(template => template.questKey),
      randomEventSeedKeys: randomSeeds.map(row => row.seed.key),
      coveredRandomEventSeedKeys: randomEvents.filter(event => !event.rumorKey).map(event => event.sourceSeedKey),
      ...(governedKnowledge ? {
        requiredRumorSeedKeys: knowledgeBindings.map(binding => binding.sourceRumorKey),
        boundRumorSeedKeys: randomEvents.filter(event => event.rumorKey).map(event => event.sourceSeedKey),
      } : {}),
      emptyPlayableDeckRegionKeys: [] as [],
    },
    governance: {
      regionalBudgetsBounded: true, protectedStoriesExcluded: true, mainlinePressureDisabled: true,
      duplicateFingerprintsRejected: true, highIntensityStreakBounded: true, runtimeHistorySessionOwned: true,
      presentationVariantsDeferred: true, directorRuntimeReadyExceptPresentation: true,
      ...(governedKnowledge ? { allRumorsHaveUniquePropagationPath: true as const, knowledgeProgressReady: true as const } : {}),
    },
    basisHash: await hashProductProductionValueV2({
      questDesignDocumentsHash: questDesignDocuments.questDesignDocumentsHash,
      regionNarrativePacksHash: input.context.regionNarrativePacks.regionNarrativePacksHash,
      mapInteractionCatalogHash: input.context.mapInteractionCatalog.mapInteractionCatalogHash,
      deckRegions: decks.map(deck => deck.regionKey), eventSeedKeys: randomSeeds.map(row => row.seed.key),
      ...(governedKnowledge ? { rumorSeedKeys: knowledgeBindings.map(binding => binding.sourceRumorKey) } : {}),
    }), createdAt: input.createdAt,
  }
  assertDirectorArtifact(directorBody)
  if (governedKnowledge) {
    validateTextOpenWorldKnowledgeProductionClosureV1({
      quests: questDesignDocuments,
      director: {
        ...directorBody,
        directorDecksHash: await hashProductProductionValueV2(directorBody),
      },
      questSkeletons: input.context.questSkeletons,
    })
    assertTextOpenWorldSceneDemandCapacityV1({
      quests: questDesignDocuments.quests,
      objectives: questDesignDocuments.objectives,
      actors: input.context.npcRuntimeCatalog.actors,
      interactions: input.context.mapInteractionCatalog.interactions,
      randomEvents: directorBody.randomEvents,
    })
  }
  return {
    questDesignDocuments,
    directorDecks: { ...directorBody, directorDecksHash: await hashProductProductionValueV2(directorBody) },
  }
}

function artifactsHashes(context: TextOpenWorldQuestFinalizeInputContextV1) {
  return {
    mainlineThreadHash: context.mainlineThread.mainlineThreadHash,
    significantThreadsHash: context.significantThreads.significantThreadsHash,
    regionNarrativePacksHash: context.regionNarrativePacks.regionNarrativePacksHash,
    questSkeletonsHash: context.questSkeletons.questSkeletonsHash,
    contentRequirementManifestHash: context.contentRequirementManifest.contentRequirementManifestHash,
    progressionCatalogsHash: context.progressionCatalogs.progressionCatalogsHash,
    enemyEncounterCatalogHash: context.enemyEncounterCatalog.enemyEncounterCatalogHash,
    itemRewardCatalogHash: context.itemRewardCatalog.itemRewardCatalogHash,
    craftingEconomyCatalogHash: context.craftingEconomyCatalog.craftingEconomyCatalogHash,
    npcRuntimeCatalogHash: context.npcRuntimeCatalog.npcRuntimeCatalogHash,
    mapInteractionCatalogHash: context.mapInteractionCatalog.mapInteractionCatalogHash,
  }
}

function assertQuestArtifact(artifact: Omit<TextOpenWorldQuestDesignDocumentsV1, 'questDesignDocumentsHash'>): void {
  const lifecycleGovernanceDeclared = artifact.governance.allAbandonableQuestStagesCovered !== undefined
    || artifact.governance.restartActionsRequireOriginalOfferRoute !== undefined
    || artifact.governance.ordinaryFailureActionsReady !== undefined
  const governedLifecycle = artifact.governance.allAbandonableQuestStagesCovered === true
    && artifact.governance.restartActionsRequireOriginalOfferRoute === true
  const knowledgeGovernanceDeclared = artifact.knowledgeBindings !== undefined
    || artifact.achievementBindings !== undefined
    || artifact.governance.knowledgeProgressReady !== undefined
    || artifact.coverage.requiredRumorSeedKeys !== undefined
  const governedKnowledge = artifact.knowledgeBindings !== undefined
    && artifact.achievementBindings !== undefined
    && artifact.governance.allRumorsHaveUniquePropagationPath === true
    && artifact.governance.allKnowledgeHasConfirmationPath === true
    && artifact.governance.allAchievementsOneTimeReachable === true
    && artifact.governance.knowledgeProgressReady === true
  const knowledgeBindings = artifact.knowledgeBindings ?? []
  const achievementBindings = artifact.achievementBindings ?? []
  const storyOutcomeDeclared = artifact.storyOutcomeBindings !== undefined
    || artifact.governance.storyOutcomesRuntimeBound !== undefined
    || artifact.endingBindings.routes.some(route => route.eligibilityConditionKey !== undefined || route.eligibility !== undefined)
  const governedStoryOutcome = artifact.storyOutcomeBindings !== undefined
    && artifact.governance.storyOutcomesRuntimeBound === true
    && artifact.endingBindings.routes.every(route => route.eligibilityConditionKey !== undefined && route.eligibility !== undefined)
  const storyOutcomeBindings = artifact.storyOutcomeBindings ?? []
  const ownerEffectKeys = (binding: {
    effectOwnerKind: 'reward-contract' | 'action'
    effectOwnerKey: string
  }): string[] => binding.effectOwnerKind === 'reward-contract'
    ? artifact.catalogBindings.rewards.find(item => item.rewardContractKey === binding.effectOwnerKey)?.effectKeys ?? []
    : artifact.actions.find(item => item.key === binding.effectOwnerKey)?.successEffectKeys ?? []
  const sourceOwnerValid = (binding: {
    sourceKind: KnowledgeConfirmationSourceKindV1
    sourceKey: string
    sourceActionKey: string
    effectOwnerKind: 'reward-contract' | 'action'
    effectOwnerKey: string
  }): boolean => {
    if (binding.sourceKind === 'quest-reward-claim') {
      const quest = artifact.quests.find(item => item.key === binding.sourceKey)
      return quest != null && quest.claimActionKey === binding.sourceActionKey
        && quest.rewardContractKey === binding.effectOwnerKey && binding.effectOwnerKind === 'reward-contract'
    }
    const route = artifact.endingBindings.routes.find(item => item.endingKey === binding.sourceKey)
    return route != null && route.actionKey === binding.sourceActionKey
      && route.actionKey === binding.effectOwnerKey && binding.effectOwnerKind === 'action'
  }
  const knowledgeRowsInvalid = knowledgeBindings.some((binding, index) => {
    const suffix = stableRumorSuffix(binding.sourceRumorKey)
    const unread = artifact.conditions.find(item => item.key === binding.propagationConditionKeys[0])
    const gate = binding.propagationConditionKeys[1]
      ? artifact.conditions.find(item => item.key === binding.propagationConditionKeys[1]) : null
    const gateExpression = gate?.expression
    const gateQuest = gateExpression?.op === 'quest-status'
      ? artifact.quests.find(item => item.key === gateExpression.questKey) : undefined
    const expectedGateQuestType = binding.minimumRevealGate.kind === 'mainline-stage-complete'
      ? 'mainline' : 'significant'
    const expectedUnread = {
      op: 'all', conditions: [
        { op: 'knowledge-rumor-read', rumorKey: binding.rumorKey, read: false },
        { op: 'not', condition: { op: 'knowledge-visibility', knowledgeKey: binding.knowledgeKey, minimum: 'known' } },
      ],
    }
    return binding.order !== index + 1
      || binding.knowledgeKey !== `knowledge.${suffix}` || binding.rumorKey !== `rumor.${suffix}`
      || binding.propagationEventKey !== `event.director.rumor.${suffix}`
      || binding.propagationConditionKeys[0] !== `condition.knowledge.${suffix}.unread`
      || !binding.truthSummary.trim() || !binding.rumorText.trim() || !binding.sourceClaimKeys.length
      || canonicalProductProductionJsonV2(unread?.expression) !== canonicalProductProductionJsonV2(expectedUnread)
      || (binding.minimumRevealGate.kind === 'regional-public'
        ? binding.minimumRevealGate.stageKey !== null || binding.propagationConditionKeys.length !== 1
        : binding.minimumRevealGate.stageKey === null || binding.propagationConditionKeys.length !== 2
          || binding.propagationConditionKeys[1] !== `condition.knowledge.${suffix}.gate`
          || gate?.expression.op !== 'quest-status' || !same(gate.expression.statuses, ['completed'])
          || gateQuest?.type !== expectedGateQuestType)
      || binding.confirmationBindings.length < 1 || binding.confirmationBindings.length > 3
      || binding.confirmationBindings.some((confirmation, confirmationIndex) => {
        const effect = artifact.effects.find(item => item.key === confirmation.revealEffectKey)
        return confirmation.order !== confirmationIndex + 1
          || confirmation.revealEffectKey !== `effect.knowledge.${suffix}.confirm.${String(confirmationIndex + 1).padStart(3, '0')}`
          || !sourceOwnerValid(confirmation)
          || ownerEffectKeys(confirmation).filter(key => key === confirmation.revealEffectKey).length !== 1
          || canonicalProductProductionJsonV2(effect) !== canonicalProductProductionJsonV2({
            key: confirmation.revealEffectKey,
            operation: 'reveal-knowledge',
            payload: { knowledgeKey: binding.knowledgeKey, visibility: 'known' },
          })
      })
  })
  const achievementRowsInvalid = achievementBindings.some((binding, index) => {
    const earn = artifact.effects.find(item => item.key === binding.earnEffectKey)
    const ownerEffects = ownerEffectKeys(binding)
    return binding.order !== index + 1 || !sourceOwnerValid(binding)
      || binding.achievementKey !== `achievement.${binding.sourceKey}`
      || binding.earnEffectKey !== `effect.achievement.${binding.sourceKey}.earn`
      || canonicalProductProductionJsonV2(earn) !== canonicalProductProductionJsonV2({
        key: binding.earnEffectKey,
        operation: 'earn-achievement',
        payload: { achievementKey: binding.achievementKey },
      })
      || ownerEffects.filter(key => key === binding.earnEffectKey).length !== 1
  })
  const knowledgeCoverageInvalid = knowledgeGovernanceDeclared && (!governedKnowledge
    || knowledgeRowsInvalid || achievementRowsInvalid
    || achievementBindings.length < 3 || achievementBindings.length > 6
    || !achievementBindings.some(binding => binding.sourceKind === 'quest-reward-claim')
    || !achievementBindings.some(binding => binding.sourceKind === 'ending-action')
    || new Set(knowledgeBindings.map(binding => binding.knowledgeKey)).size !== knowledgeBindings.length
    || new Set(knowledgeBindings.map(binding => binding.rumorKey)).size !== knowledgeBindings.length
    || new Set(knowledgeBindings.map(binding => binding.sourceRumorKey)).size !== knowledgeBindings.length
    || new Set(achievementBindings.map(binding => binding.achievementKey)).size !== achievementBindings.length
    || !same(artifact.coverage.requiredKnowledgeKeys ?? [], knowledgeBindings.map(binding => binding.knowledgeKey))
    || !same(artifact.coverage.confirmableKnowledgeKeys ?? [], knowledgeBindings.map(binding => binding.knowledgeKey))
    || !same(artifact.coverage.requiredRumorSeedKeys ?? [], knowledgeBindings.map(binding => binding.sourceRumorKey))
    || !same(artifact.coverage.boundRumorSeedKeys ?? [], knowledgeBindings.map(binding => binding.sourceRumorKey))
    || !same(artifact.coverage.requiredAchievementKeys ?? [], achievementBindings.map(binding => binding.achievementKey))
    || !same(artifact.coverage.earnableAchievementKeys ?? [], achievementBindings.map(binding => binding.achievementKey)))
  const questTransitionsFor = (actionKey: string) => {
    const action = artifact.actions.find(item => item.key === actionKey)
    return action?.successEffectKeys.map(effectKey => artifact.effects.find(effect => effect.key === effectKey))
      .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'transition-quest' }> => effect?.operation === 'transition-quest') ?? []
  }
  const abandonCoverageInvalid = artifact.quests.some(quest => {
    if (quest.abandonActionKey === null) return false
    const stageCoverage = artifact.actions.filter(action => action.category === 'abandon-quest')
      .flatMap(action => questTransitionsFor(action.key))
      .filter(effect => effect.payload.questKey === quest.key && effect.payload.status === 'abandoned')
      .map(effect => effect.payload.stageKey ?? '__unstarted__')
    return !same(stageCoverage, ['__unstarted__', ...quest.stageKeys])
  })
  const restartCoverageInvalid = artifact.quests.some(quest => {
    const eligible = quest.type === 'ordinary' && quest.lifecyclePolicy === 'abandon-restart'
      && quest.timePolicy === 'waits' && quest.instantiationPolicy === 'session-start'
    const action = artifact.actions.find(item => item.key === `action.restart.${quest.key}`)
    if (!eligible) return action != null
    const transitions = action ? questTransitionsFor(action.key) : []
    return action?.category !== 'restart-quest' || action.actorScope !== 'player' || action.targetScope !== 'quest'
      || canonicalProductProductionJsonV2(transitions.map(effect => ({
        status: effect.payload.status, stageKey: effect.payload.stageKey,
      }))) !== canonicalProductProductionJsonV2([
        { status: 'available', stageKey: null }, { status: 'revealed', stageKey: null },
        { status: 'accepted', stageKey: null }, { status: 'active', stageKey: quest.stageKeys[0]! },
      ])
  })
  const failureCoverageDeclared = artifact.governance.ordinaryFailureActionsReady !== undefined
  const failureCoverageInvalid = failureCoverageDeclared && (
    artifact.governance.ordinaryFailureActionsReady !== true
    || !governedLifecycle
    || artifact.quests.filter(quest => quest.type === 'ordinary').some(quest => (
      quest.stageKeys.some((stageKey, stageIndex) => {
        const suffix = String(stageIndex + 1).padStart(3, '0')
        const actionKey = `action.fail.${quest.key}.stage.${suffix}`
        const effectKey = `effect.fail.${quest.key}.stage.${suffix}`
        const action = artifact.actions.find(item => item.key === actionKey)
        const effect = artifact.effects.find(item => item.key === effectKey)
        return canonicalProductProductionJsonV2(effect) !== canonicalProductProductionJsonV2({
          key: effectKey,
          operation: 'transition-quest',
          payload: { questKey: quest.key, status: 'failed', stageKey },
        }) || !action || action.category !== 'quest-action' || action.actorScope !== 'system'
          || action.targetScope !== 'quest' || action.locationKeys.length
          || action.requirementConditionKeys.length || action.costEffectKeys.length || action.failureEffectKeys.length
          || !same(action.successEffectKeys, [effectKey]) || action.timeCostMinutes !== 0
          || action.confirmationPolicy !== 'never' || action.repeatPolicy !== 'repeatable'
          || action.cooldownMinutes !== null
      })
    ))
    || artifact.actions.some(action => questTransitionsFor(action.key).some(effect => (
      effect.payload.status === 'failed'
      && !artifact.quests.some(quest => quest.type === 'ordinary'
        && quest.stageKeys.includes(effect.payload.stageKey ?? '')
        && action.key === `action.fail.${quest.key}.stage.${String(quest.stageKeys.indexOf(effect.payload.stageKey ?? '') + 1).padStart(3, '0')}`)
    )))
  )
  const protectedRevealDeclared = artifact.governance.protectedStoryRevealActionsReady !== undefined
  const protectedRevealReady = artifact.governance.protectedStoryRevealActionsReady === true
  const protectedLockedQuests = artifact.quests.filter(quest => (
    (quest.type === 'mainline' || quest.type === 'significant')
    && quest.initialStatus === 'locked'
    && quest.lifecyclePolicy === 'protected-wait'
    && quest.timePolicy === 'waits'
    && quest.instantiationPolicy === 'session-start'
  ))
  const protectedRevealCoverageInvalid = protectedRevealDeclared && (
    !protectedRevealReady
    || artifact.governance.structuredCombatMechanicsReady !== true
    || !governedLifecycle
    || protectedLockedQuests.some(quest => {
      const action = artifact.actions.find(item => item.key === `action.reveal.${quest.key}`)
      const unlock = artifact.effects.find(item => item.key === `effect.unlock.${quest.key}`)
      const reveal = artifact.effects.find(item => item.key === `effect.reveal.${quest.key}`)
      return canonicalProductProductionJsonV2(unlock) !== canonicalProductProductionJsonV2({
        key: `effect.unlock.${quest.key}`,
        operation: 'transition-quest',
        payload: { questKey: quest.key, status: 'available', stageKey: null },
      }) || canonicalProductProductionJsonV2(reveal) !== canonicalProductProductionJsonV2({
        key: `effect.reveal.${quest.key}`,
        operation: 'transition-quest',
        payload: { questKey: quest.key, status: 'revealed', stageKey: null },
      }) || !action || action.category !== 'quest-action' || action.actorScope !== 'system'
        || action.targetScope !== 'quest' || action.locationKeys.length
        || canonicalProductProductionJsonV2(action.requirementConditionKeys)
          !== canonicalProductProductionJsonV2(quest.prerequisiteConditionKeys)
        || action.costEffectKeys.length || action.failureEffectKeys.length
        || canonicalProductProductionJsonV2(action.successEffectKeys)
          !== canonicalProductProductionJsonV2([`effect.unlock.${quest.key}`, `effect.reveal.${quest.key}`])
        || action.timeCostMinutes !== 0 || action.confirmationPolicy !== 'never'
        || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes !== null
    })
    || artifact.actions.some(action => {
      const transitions = questTransitionsFor(action.key)
      if (!transitions.some(effect => effect.payload.status === 'available' || effect.payload.status === 'revealed')) return false
      return !protectedLockedQuests.some(quest => action.key === `action.reveal.${quest.key}`)
        && action.category === 'quest-action' && action.actorScope === 'system'
    })
  )
  const storyOutcomeCoverageInvalid = storyOutcomeDeclared && (
    !governedStoryOutcome
    || !storyOutcomeBindings.length
    || new Set(storyOutcomeBindings.map(binding => binding.consequencePlanKey)).size !== storyOutcomeBindings.length
    || storyOutcomeBindings.some(binding => {
      const stage = artifact.stages.find(item => item.key === binding.questStageKey && item.questKey === binding.questKey)
      const action = stage ? artifact.actions.find(item => item.key === stage.completionActionKey) : null
      return binding.effectKeys.length < 1
        || new Set(binding.effectKeys).size !== binding.effectKeys.length
        || binding.threadKey.length === 0 || binding.sourceStageKey.length === 0
        || !action
        || binding.effectKeys.some(effectKey => (
          !artifact.effects.some(effect => effect.key === effectKey)
          || action.successEffectKeys.filter(key => key === effectKey).length !== 1
        ))
    })
    || new Set(artifact.endingBindings.routes.map(route => canonicalProductProductionJsonV2(route.eligibility))).size
      !== artifact.endingBindings.routes.length
  )
  if (!same(artifact.coverage.requiredQuestKeys, artifact.coverage.finalizedQuestKeys)
    || !same(artifact.coverage.requiredObjectiveKeys, artifact.coverage.finalizedObjectiveKeys)
    || !same(artifact.coverage.requiredRequirementKeys, artifact.coverage.boundRequirementKeys)
    || !same(artifact.coverage.encounterKeys, artifact.coverage.encounterKeysWithRewardAndAction)
    || !same(artifact.coverage.requiredEndingKeys, artifact.coverage.boundEndingKeys)
    || artifact.requirementBindings.some(binding => !binding.definitionKeys.length)
    || artifact.objectives.some(objective => !objective.completionActionKey || !objective.completionConditionKeys.length)
    || artifact.quests.some(quest => (quest.type === 'mainline' || quest.type === 'significant')
      && (quest.lifecyclePolicy !== 'protected-wait' || quest.timePolicy !== 'waits' || quest.abandonActionKey !== null))
    || artifact.quests.some(quest => quest.timePolicy === 'timed' && quest.expirationActionKeys.length !== quest.stageKeys.length + 1)
    || lifecycleGovernanceDeclared && (!governedLifecycle || abandonCoverageInvalid || restartCoverageInvalid)
    || failureCoverageInvalid
    || protectedRevealCoverageInvalid
    || knowledgeCoverageInvalid
    || storyOutcomeCoverageInvalid
    || artifact.catalogBindings.encounters.some(binding => !binding.rewardContractKey || !binding.startActionKey)
    || new Set(artifact.conditions.map(item => item.key)).size !== artifact.conditions.length
    || new Set(artifact.effects.map(item => item.key)).size !== artifact.effects.length
    || new Set(artifact.actions.map(item => item.key)).size !== artifact.actions.length
    || new Set(artifact.endingBindings.routes.map(item => item.endingKey)).size !== artifact.endingBindings.routes.length
    || !artifact.governance.allEndingsRuntimeBound) fail(new SfProjectCopyText("/source_85150212a4bb46b59afffcf1",'QuestDesign覆盖、保护、限时、结局、目录引用或运行定义未闭合'))
  const actionKeys = new Set(artifact.actions.map(item => item.key)); const effectKeys = new Set(artifact.effects.map(item => item.key)); const conditionKeys = new Set(artifact.conditions.map(item => item.key))
  artifact.actions.forEach(item => {
    if ([...item.requirementConditionKeys].some(key => !conditionKeys.has(key))
      || [...item.costEffectKeys, ...item.successEffectKeys, ...item.failureEffectKeys].some(key => !effectKeys.has(key))) fail(((sfDetailP0108)=>new SfProjectCopyText("/source_2fd4933a4cab1e11e6289bfd",`Action引用未定义:${sfDetailP0108}`,{p0:sfDetailP0108}))(sfCopyParameter(item.key)))
  })
  artifact.objectives.forEach(objective => {
    if (!actionKeys.has(objective.completionActionKey) || objective.supportActionKeys.some(key => !actionKeys.has(key))) fail(((sfDetailP0109)=>new SfProjectCopyText("/source_36f571e7327ccd924e77ab59",`Objective Action未定义:${sfDetailP0109}`,{p0:sfDetailP0109}))(sfCopyParameter(objective.key)))
  })
  const finalQuest = artifact.quests.find(quest => quest.key === artifact.endingBindings.finalMainlineQuestKey)
  const selectionReady = artifact.conditions.find(condition => condition.key === artifact.endingBindings.selectionReadyConditionKey)
  if (!finalQuest || finalQuest.type !== 'mainline'
    || canonicalProductProductionJsonV2(selectionReady?.expression) !== canonicalProductProductionJsonV2({
      op: 'quest-status', questKey: finalQuest.key, statuses: ['completed'],
    })) fail(new SfProjectCopyText("/source_bc9fb1450ab7ce22d27aef10",'结局选择入口没有绑定最终主线完成条件'))
  artifact.endingBindings.routes.forEach((binding, routeIndex) => {
    const condition = artifact.conditions.find(item => item.key === binding.conditionKey)
    const eligibilityCondition = binding.eligibilityConditionKey === undefined
      ? undefined
      : artifact.conditions.find(item => item.key === binding.eligibilityConditionKey)
    const routeEffect = artifact.effects.find(item => item.key === binding.routeEffectKey)
    const unlockEffect = artifact.effects.find(item => item.key === binding.unlockEffectKey)
    const reachEffect = artifact.effects.find(item => item.key === binding.reachEffectKey)
    const endingAction = artifact.actions.find(item => item.key === binding.actionKey)
    const governedSuffixEffectKeys = [
      ...knowledgeBindings.flatMap(knowledge => knowledge.confirmationBindings
        .filter(confirmation => confirmation.sourceKind === 'ending-action' && confirmation.sourceKey === binding.endingKey)
        .map(confirmation => confirmation.revealEffectKey)),
      ...achievementBindings.filter(achievement => achievement.sourceKind === 'ending-action'
        && achievement.sourceKey === binding.endingKey)
        .map(achievement => achievement.earnEffectKey),
    ]
    const expectedEligibilityExpression = binding.eligibility === undefined ? undefined : {
      op: 'all' as const,
      conditions: [
        ...binding.eligibility.requiredQuestKeys.map(questKey => ({
          op: 'quest-status' as const, questKey, statuses: ['completed' as const],
        })),
        ...binding.eligibility.anyQuestKeyGroups.map(questKeys => ({
          op: 'any' as const,
          conditions: questKeys.map(questKey => ({
            op: 'quest-status' as const, questKey, statuses: ['completed' as const],
          })),
        })),
        ...binding.eligibility.requiredFactionAffinities.map(item => ({
          op: 'relation-faction-affinity' as const,
          factionKey: item.factionKey,
          comparator: 'gte' as const,
          value: item.minimum,
        })),
        ...binding.eligibility.requiredRecipeKeys.map(recipeKey => ({
          op: 'inventory-recipe-known' as const, recipeKey, known: true,
        })),
        ...(artifact.fulfillmentSelections?.endings[routeIndex]?.requiredInteractionNumbers ?? []).map(number => ({
          op: 'world-flag' as const,
          flagKey: `flag.fulfillment.interaction.${artifact.catalogBindings.interactions[number - 1]?.interactionKey}`,
          value: true,
        })),
      ],
    }
    const expectedRequirementConditionKeys = [
      artifact.endingBindings.selectionReadyConditionKey,
      ...(binding.eligibilityConditionKey === undefined ? [] : [binding.eligibilityConditionKey]),
    ]
    if (canonicalProductProductionJsonV2(condition?.expression) !== canonicalProductProductionJsonV2({
      op: 'all', conditions: [
        { op: 'quest-status', questKey: finalQuest.key, statuses: ['completed'] },
        { op: 'world-flag', flagKey: 'flag.ending.route', value: binding.endingKey },
      ],
    })
      || (binding.eligibilityConditionKey === undefined) !== (binding.eligibility === undefined)
      || (expectedEligibilityExpression === undefined
        ? eligibilityCondition !== undefined
        : !eligibilityCondition || canonicalProductProductionJsonV2(eligibilityCondition.expression)
          !== canonicalProductProductionJsonV2(expectedEligibilityExpression))
      || (binding.eligibility !== undefined && expectedEligibilityExpression?.conditions.length === 0)
      || canonicalProductProductionJsonV2(routeEffect) !== canonicalProductProductionJsonV2({
        key: binding.routeEffectKey, operation: 'set-world-flag', payload: { flagKey: 'flag.ending.route', value: binding.endingKey },
      })
      || canonicalProductProductionJsonV2(unlockEffect) !== canonicalProductProductionJsonV2({
        key: binding.unlockEffectKey, operation: 'unlock-ending', payload: { endingKey: binding.endingKey },
      })
      || canonicalProductProductionJsonV2(reachEffect) !== canonicalProductProductionJsonV2({
        key: binding.reachEffectKey, operation: 'reach-ending', payload: { endingKey: binding.endingKey },
      })
      || !endingAction || endingAction.category !== 'quest-action' || endingAction.actorScope !== 'player'
      || endingAction.targetScope !== 'none'
      || !same(endingAction.locationKeys, [artifact.endingBindings.finalLocationKey])
      || !same(endingAction.requirementConditionKeys, expectedRequirementConditionKeys)
      || canonicalProductProductionJsonV2(endingAction.successEffectKeys)
        !== canonicalProductProductionJsonV2([
          binding.routeEffectKey, binding.unlockEffectKey, binding.reachEffectKey, ...governedSuffixEffectKeys,
        ])
      || endingAction.costEffectKeys.length || endingAction.failureEffectKeys.length
      || endingAction.confirmationPolicy !== 'always' || endingAction.repeatPolicy !== 'once') {
      fail(((sfDetailP0110)=>new SfProjectCopyText("/source_7eaeee8860970fd543433347",`结局运行绑定没有形成唯一Condition/Action/Effect闭环:${sfDetailP0110}`,{p0:sfDetailP0110}))(sfCopyParameter(binding.endingKey)))
    }
  })
}

function assertDirectorArtifact(artifact: Omit<TextOpenWorldDirectorDecksV1, 'directorDecksHash'>): void {
  const knowledgeDeclared = artifact.coverage.requiredRumorSeedKeys !== undefined
    || artifact.coverage.boundRumorSeedKeys !== undefined
    || artifact.governance.knowledgeProgressReady !== undefined
  const governedKnowledge = artifact.coverage.requiredRumorSeedKeys !== undefined
    && artifact.coverage.boundRumorSeedKeys !== undefined
    && artifact.governance.allRumorsHaveUniquePropagationPath === true
    && artifact.governance.knowledgeProgressReady === true
  const rumorEvents = artifact.randomEvents.filter(event => typeof event.rumorKey === 'string')
  const originalEvents = artifact.randomEvents.filter(event => event.rumorKey == null)
  if (!same(artifact.coverage.requiredRegionKeys, artifact.coverage.coveredRegionKeys)
    || !same(artifact.coverage.ordinaryQuestKeys, artifact.coverage.fixedQuestKeys)
    || !same(artifact.coverage.templateQuestKeys, artifact.coverage.coveredTemplateQuestKeys)
    || !same(artifact.coverage.randomEventSeedKeys, artifact.coverage.coveredRandomEventSeedKeys)
    || artifact.decks.some(deck => !deck.triggerKinds.length || deck.maximumActive > deck.maximumRevealed
      || (!deck.fixedQuestKeys.length && !deck.templateKeys.length && !deck.randomEventKeys.length))
    || new Set([...artifact.templates.map(item => item.fingerprint), ...artifact.randomEvents.map(item => item.fingerprint)]).size
      !== artifact.templates.length + artifact.randomEvents.length
    || artifact.randomEvents.some(event => (event.kind === 'quest-upgrade') !== (event.upgradeTemplateKey !== null))
    || knowledgeDeclared && (!governedKnowledge
      || artifact.randomEvents.some(event => !Object.prototype.hasOwnProperty.call(event, 'rumorKey'))
      || originalEvents.some(event => event.kind === 'clue' || event.rumorKey !== null)
      || rumorEvents.some(event => event.kind !== 'clue' || event.actionKeys.length || event.effectKeys.length
        || event.upgradeTemplateKey !== null || event.conditionKeys.length < 1 || event.locationKeys.length !== 1
        || event.regionKeys.length !== 1 || event.rumorRequirementKey === null)
      || new Set(rumorEvents.map(event => event.rumorKey)).size !== rumorEvents.length
      || !same(artifact.coverage.requiredRumorSeedKeys ?? [], artifact.coverage.boundRumorSeedKeys ?? [])
      || !same(artifact.coverage.boundRumorSeedKeys ?? [], rumorEvents.map(event => event.sourceSeedKey)))) {
    fail(new SfProjectCopyText("/source_28ab43a19924aabd4becf3b5",'Director地区覆盖、预算、指纹或事件升级绑定无效'))
  }
}

function assertCrossArtifacts(artifacts: TextOpenWorldQuestFinalizeArtifactsV1): void {
  const quest = artifacts.questDesignDocuments
  const director = artifacts.directorDecks
  const actionKeys = new Set(quest.actions.map(item => item.key))
  const effectKeys = new Set(quest.effects.map(item => item.key))
  const conditionKeys = new Set(quest.conditions.map(item => item.key))
  const questKeys = new Set(quest.quests.map(item => item.key))
  const catalogKeys = new Set(quest.coverage.catalogDefinitionKeys)
  const knowledgeBindings = quest.knowledgeBindings ?? []
  const governedKnowledge = quest.governance.knowledgeProgressReady === true
    || director.governance.knowledgeProgressReady === true
  const rumorEvents = director.randomEvents.filter(event => typeof event.rumorKey === 'string')
  const knowledgeCrossInvalid = governedKnowledge && (
    quest.governance.knowledgeProgressReady !== true || director.governance.knowledgeProgressReady !== true
    || knowledgeBindings.some(binding => {
      const matches = rumorEvents.filter(event => event.key === binding.propagationEventKey)
      if (matches.length !== 1) return true
      const event = matches[0]!
      return event.sourceSeedKey !== binding.sourceRumorKey || event.rumorKey !== binding.rumorKey
        || !same(event.regionKeys, [binding.regionKey]) || !same(event.locationKeys, [binding.propagationLocationKey])
        || !same(event.conditionKeys, binding.propagationConditionKeys)
    })
    || rumorEvents.some(event => knowledgeBindings.filter(binding => binding.propagationEventKey === event.key).length !== 1)
    || !same(director.coverage.requiredRumorSeedKeys ?? [], knowledgeBindings.map(binding => binding.sourceRumorKey))
    || !same(director.coverage.boundRumorSeedKeys ?? [], knowledgeBindings.map(binding => binding.sourceRumorKey))
  )
  if (director.questDesignDocumentsHash !== quest.questDesignDocumentsHash
    || !actionKeys.has(director.rules.systemActionKey)
    || quest.actions.find(action => action.key === director.rules.systemActionKey)?.category !== 'director-action'
    || quest.requirementBindings.some(binding => binding.definitionKeys.some(key => !catalogKeys.has(key) && !actionKeys.has(key)))
    || quest.catalogBindings.skills.some(binding => binding.actionKey !== null && !actionKeys.has(binding.actionKey))
    || quest.catalogBindings.encounters.some(binding => !actionKeys.has(binding.startActionKey))
    || quest.catalogBindings.items.some(binding => [binding.useActionKey, binding.equipActionKey, binding.unequipActionKey]
      .some(key => key !== null && !actionKeys.has(key)))
    || quest.catalogBindings.recipes.some(binding => !actionKeys.has(binding.craftActionKey)
      || (binding.learnActionKey !== null && !actionKeys.has(binding.learnActionKey)))
    || quest.catalogBindings.vendors.some(binding => !actionKeys.has(binding.buyActionKey) || !actionKeys.has(binding.sellActionKey)
      || (binding.replacement && (!actionKeys.has(binding.replacement.buyActionKey) || !actionKeys.has(binding.replacement.sellActionKey))))
    || quest.catalogBindings.interactions.some(binding => !actionKeys.has(binding.actionKey))
    || quest.catalogBindings.edges.some(binding => !actionKeys.has(binding.forwardActionKey)
      || (binding.reverseActionKey !== null && !actionKeys.has(binding.reverseActionKey)))
    || quest.catalogBindings.fastTravelPoints.some(binding => !actionKeys.has(binding.respawnActionKey)
      || (binding.unlockEffectKey !== null && !effectKeys.has(binding.unlockEffectKey)))
    || director.templates.some(template => !questKeys.has(template.questKey)
      || template.conditionKeys.some(key => !conditionKeys.has(key)))
    || director.randomEvents.some(event => event.actionKeys.some(key => !actionKeys.has(key))
      || event.effectKeys.some(key => !effectKeys.has(key))
      || event.conditionKeys.some(key => !conditionKeys.has(key)))
    || knowledgeCrossInvalid) {
    fail(new SfProjectCopyText("/source_12ab3a611e502ed8027b5a95",'QuestDesign与Director跨Artifact引用未闭合'))
  }
  const basicAttacks = quest.actions.filter(action => action.category === 'combat-basic-attack')
  const rewardActions = quest.actions.filter(action => action.category === 'combat-reward-action')
  const basicMarkers = basicAttacks.flatMap(action => action.successEffectKeys)
    .map(key => quest.effects.find(effect => effect.key === key))
    .filter(effect => effect?.operation === 'perform-combat-action' && effect.payload.kind === 'basic-attack')
  if (basicAttacks.length !== 1 || basicMarkers.length !== 1 || rewardActions.length !== 1) {
    fail(new SfProjectCopyText("/source_17bc0b3eca2011e5814b1f96",'EncounterFinalize战斗Action闭包无效'))
  }
}

function draftFromArtifacts(
  artifacts: TextOpenWorldQuestFinalizeArtifactsV1,
  context: TextOpenWorldQuestFinalizeInputContextV1,
): unknown {
  const governedKnowledge = context.knowledgeProgressContract === 'governed-v18'
  const randomSeedKeys = new Set(context.regionNarrativePacks.packs.flatMap(pack => pack.randomEventSeeds.map(seed => seed.key)))
  const sourceRandomEvents = governedKnowledge
    ? artifacts.directorDecks.randomEvents.filter(event => randomSeedKeys.has(event.sourceSeedKey))
    : artifacts.directorDecks.randomEvents
  const body: Record<string, unknown> = {
    schema: 'storyforge.text-open-world-quest-finalize-draft', version: 1,
    quests: artifacts.questDesignDocuments.quests.map((quest, index) => ({
      questNumber: index + 1, description: quest.description,
      tags: quest.tags.filter(tag => tag !== quest.type),
    })),
    objectives: artifacts.questDesignDocuments.objectives.map((objective, index) => ({
      objectiveNumber: index + 1, description: objective.description, successDescription: objective.successDescription,
      timeCostMinutes: objective.interactionTimeCostMinutes,
    })),
    decks: artifacts.directorDecks.decks.map((deck, index) => ({
      regionNumber: index + 1, triggerKinds: deck.triggerKinds, maximumRevealed: deck.maximumRevealed,
      maximumActive: deck.maximumActive, cooldownMinutes: deck.cooldownMinutes, blankWeight: deck.blankWeight,
    })),
    templates: artifacts.directorDecks.templates.map((template, index) => ({
      templateNumber: index + 1, category: template.category, intensity: template.intensity,
      weight: template.weight, cooldownMinutes: template.cooldownMinutes,
    })),
    randomEvents: sourceRandomEvents.map((event, index) => ({
      seedNumber: index + 1, description: event.description, kind: event.kind, intensity: event.intensity,
      weight: event.weight, cooldownMinutes: event.cooldownMinutes,
      upgradeTemplateNumber: event.upgradeTemplateKey === null ? null
        : artifacts.directorDecks.templates.findIndex(template => template.key === event.upgradeTemplateKey) + 1,
    })),
  }
  const outcomeBindings = artifacts.questDesignDocuments.storyOutcomeBindings ?? []
  if (outcomeBindings.some(binding => binding.selection !== undefined)) {
    if (context.storyOutcomeContract !== 'governed-v19' || outcomeBindings.some(binding => binding.selection === undefined)) {
      fail(new SfProjectCopyText("/source_6aeb1ef13d3ce29ca31a90e8",'故事后果显式选择必须整组存在，不能与legacy绑定混用'))
    }
    body.version = 2
    body.consequenceSelections = buildStoryConsequenceDemands(context).map(demand => {
      const binding = outcomeBindings.find(item => item.consequencePlanKey === demand.consequencePlanKey)
      const selection = binding?.selection ?? fail(((sfDetailP0111)=>new SfProjectCopyText("/source_c5f72dc553682cff36880090",`故事后果显式选择缺失:${sfDetailP0111}`,{p0:sfDetailP0111}))(sfCopyParameter(demand.consequencePlanKey)))
      return {
        consequenceNumber: demand.consequenceNumber,
        direction: selection.direction,
        targetCandidateNumbers: selection.targetKeys.map(key => (
          demand.targetCandidates.find(candidate => candidate.key === key)?.candidateNumber ?? 0
        )),
      }
    })
  }
  if (artifacts.questDesignDocuments.fulfillmentSelections) {
    body.version = 3
    body.fulfillmentSelections = artifacts.questDesignDocuments.fulfillmentSelections
  }
  if (artifacts.questDesignDocuments.itemAcquisitionSelections) {
    body.version = 4
    body.itemAcquisitionSelections = artifacts.questDesignDocuments.itemAcquisitionSelections
  }
  if (artifacts.questDesignDocuments.uniqueRewardGrantPolicy) body.version = 5
  if (artifacts.questDesignDocuments.fulfillmentSelections?.version === 2) body.version = 6
  if (artifacts.questDesignDocuments.mainlineRecognitionContract) {
    body.version = 7
    body.mainlineRecognitionSelections = artifacts.questDesignDocuments.mainlineRecognitionSelections
  }
  if (context.storyOutcomeContract === 'governed-v19') {
    const demands = context.endingEligibilityDemands ?? fail(new SfProjectCopyText("/source_7e8a7c99dc8e14c1459bfe75",'结局资格反向验证缺少候选合同'))
    body.endingEligibilitySelections = demands.map((demand, index) => {
      const route = artifacts.questDesignDocuments.endingBindings.routes[index]
      const eligibility = route?.eligibility ?? fail(((sfDetailP0112)=>new SfProjectCopyText("/source_abab61963ef3d349656294f4",`结局资格绑定缺失:${sfDetailP0112}`,{p0:sfDetailP0112}))(sfCopyParameter(demand.endingKey)))
      if (route.endingKey !== demand.endingKey) fail(((sfDetailP0113)=>new SfProjectCopyText("/source_af349b46439f7d47ff72b7d7",`结局资格绑定顺序错位:${sfDetailP0113}`,{p0:sfDetailP0113}))(sfCopyParameter(demand.endingKey)))
      const candidateNumber = (kind: EndingEligibilityCandidateKindV1, sourceKey: string): number => (
        demand.candidates.find(candidate => candidate.kind === kind && candidate.sourceKey === sourceKey)?.candidateNumber
        ?? 0
      )
      return {
        endingNumber: demand.endingNumber,
        requiredQuestCandidateNumbers: eligibility.requiredQuestKeys
          .map(sourceKey => candidateNumber('quest-complete', sourceKey)).sort((left, right) => left - right),
        anyQuestCandidateGroups: eligibility.anyQuestKeyGroups.map(group => group
          .map(sourceKey => candidateNumber('quest-complete', sourceKey)).sort((left, right) => left - right)),
        requiredFactionAffinities: eligibility.requiredFactionAffinities
          .map(item => ({ candidateNumber: candidateNumber('faction-affinity', item.factionKey), minimum: item.minimum }))
          .sort((left, right) => left.candidateNumber - right.candidateNumber),
        requiredRecipeCandidateNumbers: eligibility.requiredRecipeKeys
          .map(sourceKey => candidateNumber('recipe-known', sourceKey)).sort((left, right) => left - right),
      }
    })
  }
  if (!governedKnowledge) return body
  const demands = context.knowledgeBindingDemands ?? fail(new SfProjectCopyText("/source_f3958cda54502be31d40fb19",'Knowledge反向验证缺少候选合同'))
  const knowledgeBindings = artifacts.questDesignDocuments.knowledgeBindings ?? []
  const achievementBindings = artifacts.questDesignDocuments.achievementBindings ?? []
  return {
    ...body,
    knowledgeSelections: demands.map(demand => {
      const binding = knowledgeBindings.find(item => item.sourceRumorKey === demand.sourceRumorKey)
      return {
        rumorNumber: demand.rumorNumber,
        propagationLocationNumber: demand.propagationLocationCandidates
          .find(candidate => candidate.locationKey === binding?.propagationLocationKey)?.candidateNumber ?? 0,
        confirmationCandidateNumbers: binding?.confirmationBindings.map(confirmation => demand.confirmationCandidates
          .find(candidate => candidate.sourceKind === confirmation.sourceKind && candidate.sourceKey === confirmation.sourceKey)
          ?.candidateNumber ?? 0) ?? [],
      }
    }),
    achievementCandidateNumbers: achievementBindings.map(binding => context.achievementBindingCandidates
      ?.find(candidate => candidate.sourceKind === binding.sourceKind && candidate.sourceKey === binding.sourceKey)
      ?.candidateNumber ?? 0),
  }
}

function assertKnowledgeStageGateSources(input: {
  artifacts: TextOpenWorldQuestFinalizeArtifactsV1
  context: TextOpenWorldQuestFinalizeInputContextV1
}): void {
  for (const binding of input.artifacts.questDesignDocuments.knowledgeBindings ?? []) {
    if (binding.minimumRevealGate.kind === 'regional-public') continue
    const stageKey = binding.minimumRevealGate.stageKey
      ?? fail(((sfDetailP0114)=>new SfProjectCopyText("/source_ec8101bb5ff7cf6471a565b7",`Knowledge阶段门槛缺少stageKey:${sfDetailP0114}`,{p0:sfDetailP0114}))(sfCopyParameter(binding.knowledgeKey)))
    const gateConditionKey = binding.propagationConditionKeys[1]
      ?? fail(((sfDetailP0115)=>new SfProjectCopyText("/source_3578d350ad8c0944943f9e0f",`Knowledge阶段门槛缺少Condition:${sfDetailP0115}`,{p0:sfDetailP0115}))(sfCopyParameter(binding.knowledgeKey)))
    const gate = input.artifacts.questDesignDocuments.conditions.find(item => item.key === gateConditionKey)
    if (!gate || gate.expression.op !== 'quest-status') {
      fail(((sfDetailP0116)=>new SfProjectCopyText("/source_29add1121fc03dd77407655f",`Knowledge阶段门槛Condition无效:${sfDetailP0116}`,{p0:sfDetailP0116}))(sfCopyParameter(binding.knowledgeKey)))
    }
    const expectedSourceKind = binding.minimumRevealGate.kind === 'mainline-stage-complete'
      ? 'mainline-stage' : 'significant-stage'
    const matchingSkeletons = input.context.questSkeletons.quests.filter(item => (
      item.source.kind === expectedSourceKind && item.source.sourceKey === stageKey
    ))
    if (matchingSkeletons.length !== 1 || matchingSkeletons[0]!.key !== gate.expression.questKey) {
      fail(((sfDetailP0117)=>new SfProjectCopyText("/source_56e1cccfbcc96a715da4021f",`Knowledge阶段门槛没有绑定唯一来源任务:${sfDetailP0117}`,{p0:sfDetailP0117}))(sfCopyParameter(binding.knowledgeKey)))
    }
  }
}

export async function validateTextOpenWorldQuestFinalizeArtifactsV1(input: {
  artifacts: TextOpenWorldQuestFinalizeArtifactsV1
  context: TextOpenWorldQuestFinalizeInputContextV1
}): Promise<TextOpenWorldQuestFinalizeArtifactsV1> {
  if (input.artifacts.questDesignDocuments.schema !== 'storyforge.text-open-world-quest-design-documents'
    || input.artifacts.directorDecks.schema !== 'storyforge.text-open-world-director-decks'
    || !isSha256Hash(input.artifacts.questDesignDocuments.questDesignDocumentsHash)
    || !isSha256Hash(input.artifacts.directorDecks.directorDecksHash)) fail(new SfProjectCopyText("/source_1c4342c0a61eb0db4c79e048",'P8F Artifact身份或Hash无效'))
  const context = await parseContext(canonicalProductProductionJsonV2(input.context))
  assertKnowledgeStageGateSources({ artifacts: input.artifacts, context })
  const draft = parseDraft(draftFromArtifacts(input.artifacts, context), context)
  const lifecycleContract = context.questLifecycleContract ?? 'legacy'
  const expected = await createArtifacts({
    compiledLabelLocale: input.artifacts.questDesignDocuments.compiledLabelLocale,
    context,
    draft,
    createdAt: input.artifacts.questDesignDocuments.createdAt,
    lifecycleContract,
    combatMechanicsContract: context.combatMechanicsContract ?? 'legacy',
    knowledgeProgressContract: context.knowledgeProgressContract ?? 'legacy',
    storyOutcomeContract: context.storyOutcomeContract ?? 'legacy',
  })
  assertCrossArtifacts(input.artifacts)
  if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(input.artifacts)) fail(new SfProjectCopyText("/source_7a14ca1ec4d3fb2505afda55",'P8F Artifact固定引用、运行定义、预算或Hash被篡改'))
  return input.artifacts
}

/** A current author aid, not evidence of a historical model request. All local
 * numbers come from the same validated Context and projectors used by P8F. */
export const QUEST_FINALIZE_REPAIR_SECTIONS_V1 = [
  'objectives', 'objectiveDescriptions', 'interactions', 'items', 'acquisitions', 'endings',
  'recognition', 'consequences', 'knowledge', 'achievements', 'quests', 'recipes', 'events', 'templates', 'regions',
] as const
export type QuestFinalizeRepairSectionV1 = typeof QUEST_FINALIZE_REPAIR_SECTIONS_V1[number]

export async function projectTextOpenWorldQuestFinalizeRepairCandidatesV1(input: {
  locale?: LangCode
  contextText: string
  section: QuestFinalizeRepairSectionV1
  page: number
  expectedContextSelectionHash?: string
}) {
  if (!QUEST_FINALIZE_REPAIR_SECTIONS_V1.includes(input.section)
    || !Number.isSafeInteger(input.page) || input.page < 0) fail(new SfProjectCopyText("/source_edc358e0ddc9f0ff26a8a614",'修订候选分类或页码无效'))
  const context = await parseContext(input.contextText)
  if (context.objectiveEvidenceContract !== 'action-paths-v2') fail(new SfProjectCopyText("/source_d7589716b37b1e1836730233",'此候选预览只适用于当前操作路径合同'))
  if (input.expectedContextSelectionHash !== undefined
    && input.expectedContextSelectionHash !== context.contextSelectionHash) fail(new SfProjectCopyText("/source_d7ddc9fddfc8d98bbfb42eab",'修订候选上下文已变化，请重新读取'))
  const sections: Record<QuestFinalizeRepairSectionV1, unknown[]> = {
    objectives: buildTextOpenWorldObjectiveFulfillmentDemandsV1(context),
    objectiveDescriptions: context.questSkeletons.objectives.map((row, index) => ({ objectiveNumber: index + 1, ...row })),
    interactions: context.mapInteractionCatalog.interactions.map((row, index) => ({ interactionNumber: index + 1, ...row })),
    items: context.itemRewardCatalog.items.map((row, index) => ({ itemNumber: index + 1, ...row })),
    acquisitions: (context.itemRewardCatalog.itemSourcePlans ?? []).flatMap(row => row.sources
      .filter(source => source.kind === 'acquisition').map(source => ({
        itemKey: row.itemKey, itemNumber: context.itemRewardCatalog.items.findIndex(item => item.key === row.itemKey) + 1,
        ...source,
      }))),
    endings: context.endingEligibilityDemands && input.locale ? buildEndingEligibilityDemands(context, input.locale) : context.endingEligibilityDemands ?? [],
    recognition: context.mainlineRecognitionContract ? buildTextOpenWorldMainlineRecognitionCandidatesV1(context) : [],
    consequences: buildStoryConsequenceDemands(context, input.locale),
    knowledge: context.knowledgeBindingDemands ?? [],
    achievements: context.achievementBindingCandidates ?? [],
    quests: context.questSkeletons.quests.map((row, index) => ({ questNumber: index + 1, ...row })),
    recipes: context.craftingEconomyCatalog.recipes.map((row, index) => ({ recipeNumber: index + 1, ...row })),
    templates: context.questSkeletons.quests.filter(quest => quest.type === 'template')
      .map((row, index) => ({ templateNumber: index + 1, ...row })),
    regions: context.mapInteractionCatalog.regions.map((row, index) => ({ regionNumber: index + 1, ...row })),
    events: context.regionNarrativePacks.packs.flatMap(pack => pack.randomEventSeeds
      .map(row => ({ regionKey: pack.regionKey, ...row })))
      .map((row, index) => ({ seedNumber: index + 1, ...row })),
  }
  const rows = sections[input.section]
  const pageSize = 5
  if (input.page >= Math.max(1, Math.ceil(rows.length / pageSize))) fail(new SfProjectCopyText("/source_9e0edc2185d681d4fc80e740",'修订候选页码超出范围'))
  return { contextSelectionHash: context.contextSelectionHash, section: input.section,
    page: input.page, pageSize, total: rows.length, rows: rows.slice(input.page * pageSize, (input.page + 1) * pageSize) }
}

export async function projectTextOpenWorldQuestFinalizeAuthorEditableDraftV1(input: {
  artifacts: TextOpenWorldQuestFinalizeArtifactsV1
  context: TextOpenWorldQuestFinalizeInputContextV1 | string
}): Promise<unknown> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const artifacts = await validateTextOpenWorldQuestFinalizeArtifactsV1({ artifacts: input.artifacts, context })
  return structuredClone(draftFromArtifacts(artifacts, context))
}

/** Rebuilds QuestDesignDocuments and DirectorDecks as one atomic sibling group. */
export async function rebuildTextOpenWorldQuestFinalizeFromAuthorEditableDraftV1(input: {
  baseArtifacts: TextOpenWorldQuestFinalizeArtifactsV1
  context: TextOpenWorldQuestFinalizeInputContextV1 | string
  draft: unknown
}): Promise<TextOpenWorldQuestFinalizeArtifactsV1> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const baseArtifacts = await validateTextOpenWorldQuestFinalizeArtifactsV1({ artifacts: input.baseArtifacts, context })
  const artifacts = await createArtifacts({
    context,
    draft: parseDraft(input.draft, context),
    compiledLabelLocale: baseArtifacts.questDesignDocuments.compiledLabelLocale,
    createdAt: baseArtifacts.questDesignDocuments.createdAt,
    lifecycleContract: context.questLifecycleContract ?? 'legacy',
    combatMechanicsContract: context.combatMechanicsContract ?? 'legacy',
    knowledgeProgressContract: context.knowledgeProgressContract ?? 'legacy',
    storyOutcomeContract: context.storyOutcomeContract ?? 'legacy',
  })
  return validateTextOpenWorldQuestFinalizeArtifactsV1({ artifacts, context })
}

function prompts(context: TextOpenWorldQuestFinalizeInputContextV1, locale?: LangCode) {
  const explicitConsequences = context.storyOutcomeContract === 'governed-v19'
  const explicitFulfillment = context.objectiveFulfillmentContract === 'fixed-objectives-v1'
  const explicitAcquisitions = context.itemAcquisitionContract === 'fixed-objective-items-v1'
  const preserveUniqueRewards = context.uniqueRewardGrantContract === 'preserve-held-v1'
  const system = context.objectiveEvidenceContract ? [
    sfProductionInstructionText(locale, "/source_fd11b0c5eb700765fdf2e682", 'Return only the required JSON, with narrative text in the accepted world language. Code owns IDs, catalog references, rewards, lifecycle and Action/Condition/Effect. Write quest/objective semantics and bounded dealing parameters only.'),
    sfProductionInstructionText(locale, "/source_0f90e0fa4e3db0d00a78eb8d", 'Mainline and significant stories wait for the player; never abandon or expire them. Arrival alone cannot trigger critical progress. Random events cannot block mainline.'),
    sfProductionInstructionText(locale, "/source_742448d53fe4e1f6a75bc5df", 'Select Knowledge and achievements only from the input candidate numbers. Never rewrite facts, rumors, reliability or provenance, or create stable keys. Every deck carrying Knowledge propagation must include rest in triggerKinds.'),
    sfProductionInstructionText(locale, "/source_cce066bb1e222461de3c9798", 'Ending eligibility uses its own closed candidate set; never add quests, factions, recipes or keys, or require the final mainline quest itself. Use distinguishable eligibility combinations for different endings. Code compiles Conditions and local story consequences; never output Effects.'),
    sfProductionInstructionText(locale, "/source_29ef3fd908bde65cd16a5f56", 'P6 targetSemanticKey is an early semantic placeholder, not a runtime person. Never infer people from thread numbers. consequenceSelections must select actual catalog targets. Resolve numerical change to increase/decrease, while regional change may remain; preserve every already explicit direction.'),
    sfProductionInstructionText(locale, "/source_27956a6042bc4d893d37b8ad", 'Evidence and records are declared story items. Select currency only for explicit monetary gain/loss. Consequences cannot create undeclared items or remove items.'),
  ].join('\n') : [
    ...(preserveUniqueRewards ? [
      sfProductionInstructionText(locale, "/source_86ed1553bae86d6ffe549643", 'Return only the required JSON. Code owns IDs, catalog references, rewards, lifecycle and Action/Condition/Effect; write quest/objective semantics and bounded dealing parameters.'),
    ] : [
      sfProductionInstructionText(locale, "/source_404925e31dfbc689b801d205", '你是StoryForge文字开放世界的任务最终化与地区导演设计师。只能返回JSON。'),
      sfProductionInstructionText(locale, "/source_2ed595d87e1378d8c3ba00b1", '所有稳定键、目录引用、数值奖励、生命周期、Action、Condition和Effect由代码生成；你只写任务/目标可玩语义与有界发牌参数。'),
    ]),
    sfProductionInstructionText(locale, "/source_b50f92422502df03b95325c8", '主线与重要故事必须等待玩家、不可放弃或过期；不得用地点抵达作为唯一关键触发。随机事件不得阻断主线。'),
    ...(context.knowledgeProgressContract === 'governed-v18' ? [
      sfProductionInstructionText(locale, "/source_63fd4ccd35b303693547d277", 'Knowledge与成就只能从输入候选编号中选择；不得改写事实、传闻、可靠度、来源或创建稳定键。'),
      sfProductionInstructionText(locale, "/source_06ac6b578505e43ce37750b6", '凡承载Knowledge传播的地区牌组，triggerKinds必须包含rest；这是编译器保证可在传播地点执行的稳定触发。'),
    ] : []),
    ...(context.storyOutcomeContract === 'governed-v19' ? [
      sfProductionInstructionText(locale, "/source_967c2653b27e9288ba33888a", '每个结局的资格只能从该结局输入的闭集候选编号中选择；不得新增任务、阵营、配方、稳定键或把最终主线自身当作资格。'),
      sfProductionInstructionText(locale, "/source_d0f02a232897a04d928d8dbe", '不同结局必须采用可区分的资格组合。代码会把选择编译为Condition；重要故事局部后果由代码绑定，模型不得输出Effect。'),
      sfProductionInstructionText(locale, "/source_a3ffbd5ff410347b74618596", 'P6后果targetSemanticKey只是早期语义占位，不能按故事编号猜运行人物。用consequenceSelections逐项选择实际目录目标；数值change必须明确增减，地区change可保留。不得改写既有明确方向。'),
      sfProductionInstructionText(locale, "/source_786fef33c65156edb8b7025d", '资源后果如指证物或记录，应选择该故事已声明物品；只有明确的钱款得失才能选择货币。不能凭后果新增物品或移除物品。'),
    ] : []),
  ].join('\n')
  const user = [
    sfProductionInstructionText(locale, "/source_676f3ef184f28cf5bb3b955d", '以下用户消息将提供已登记、已验签且字段精确的QuestFinalize输入合同。'),
    ((sfInstructionP0,sfInstructionP1) => sfProductionInstructionText(locale, "/source_a2315e72f781759dd2a81622", `quests按${sfInstructionP0}项顺序输出questNumber/description/tags；objectives按${sfInstructionP1}项顺序输出objectiveNumber/description/successDescription/timeCostMinutes(0-60)。`, {p0:sfInstructionP0,p1:sfInstructionP1}))(`${(context.questSkeletons.quests.length)}`,`${(context.objectiveBindingDemands.length)}`),
    ((sfInstructionP02,sfInstructionP12) => sfProductionInstructionText(locale, "/source_37e1a67e1eaf654967c9293b", `decks按${sfInstructionP02}个地区顺序输出regionNumber、非空triggerKinds（只选${sfInstructionP12}）、maximumRevealed(1-4)、maximumActive(1-3且不大于revealed)、cooldownMinutes(60-1440)、blankWeight(1-100)。`, {p0:sfInstructionP02,p1:sfInstructionP12}))(`${(context.mapInteractionCatalog.regions.length)}`,`${(TRIGGERS.join('|'))}`),
    ((sfInstructionP03) => sfProductionInstructionText(locale, "/source_2ceffec370a3143e7624922c", `templates按${sfInstructionP03}项顺序输出templateNumber/category/help|resource|exploration|conflict|mystery、intensity(1-6)、weight(1-100)、cooldownMinutes(60-10080)。`, {p0:sfInstructionP03}))(`${(context.questSkeletons.quests.filter(quest => quest.type === 'template').length)}`),
    ((sfInstructionP04,sfInstructionP13) => sfProductionInstructionText(locale, "/source_040f32c5aa038b2f3cd33356", `randomEvents按${sfInstructionP04}项顺序输出seedNumber/description/kind(${sfInstructionP13})/intensity/weight/cooldownMinutes/upgradeTemplateNumber；只有quest-upgrade必须且只能选择本地区模板编号。`, {p0:sfInstructionP04,p1:sfInstructionP13}))(`${(context.regionNarrativePacks.packs.flatMap(pack => pack.randomEventSeeds).length)}`,`${(context.knowledgeProgressContract === 'governed-v18' ? 'atmosphere|resource|encounter|quest-upgrade' : 'atmosphere|resource|encounter|clue|quest-upgrade')}`),
    ...(context.knowledgeProgressContract === 'governed-v18' ? [
      context.objectiveEvidenceContract
        ? ((sfInstructionP05) => sfProductionInstructionText(locale, "/source_6f74f30e95ee2378398021ad", `knowledgeSelections covers all ${sfInstructionP05} rumors in order: rumorNumber/propagationLocationNumber/confirmationCandidateNumbers. Select the location from this rumor's location candidates and 1..3 confirmation candidates in strictly ascending order.`, {p0:sfInstructionP05}))(`${(context.knowledgeBindingDemands?.length ?? 0)}`)
        : ((sfInstructionP06) => sfProductionInstructionText(locale, "/source_b5c80fd72db422808f5c6249", `knowledgeSelections按${sfInstructionP06}条传闻顺序输出rumorNumber/propagationLocationNumber/confirmationCandidateNumbers；传播地点只能选本条location候选编号，确认必须严格升序选择1到3个本条候选编号。`, {p0:sfInstructionP06}))(`${(context.knowledgeBindingDemands?.length ?? 0)}`),
      context.objectiveEvidenceContract
        ? sfProductionInstructionText(locale, "/source_6c7572dc9e54b9135cbb4cda", 'achievementCandidateNumbers selects 3..6 input candidates in strictly ascending order, including both a quest-reward source and an ending source.')
        : sfProductionInstructionText(locale, "/source_ad5f68c0b3cbdb0a7735ee70", `achievementCandidateNumbers严格升序选择3到6个输入候选编号，并同时包含至少一个任务奖励来源和一个结局来源。`),
    ] : []),
    ...(context.storyOutcomeContract === 'governed-v19' ? [
      ((sfInstructionP07) => sfProductionInstructionText(locale, "/source_b51dce8e3b8bdbf6f4cd879c", `endingEligibilitySelections按${sfInstructionP07}个结局顺序输出endingNumber、requiredQuestCandidateNumbers、anyQuestCandidateGroups、requiredFactionAffinities(candidateNumber/minimum)、requiredRecipeCandidateNumbers。阵营minimum必须高于初始亲合度且不超过目录上限；所有编号数组严格升序；替代任务组至少两个候选；每条路线至少一项资格。`, {p0:sfInstructionP07}))(`${(context.endingEligibilityDemands?.length ?? 0)}`),
      context.objectiveEvidenceContract
        ? sfProductionInstructionText(locale, "/source_5e17ab8e3b9157cc604cdd8c", 'consequenceSelections covers these closed demands in order: consequenceNumber, direction from allowedDirections, and strictly ascending demand-local targetCandidateNumbers. Select 1 actor/moral target or 1..3 region/faction/same-kind resource targets. Items permit increase only and cannot mix with currency.')
        : sfProductionInstructionText(locale, "/source_c8297f33855bca1f79114917", 'consequenceSelections按下列闭集需求顺序输出consequenceNumber、direction（只选allowedDirections）和targetCandidateNumbers（本条候选编号，严格升序）。人物/道德选择1个；地区、阵营或同类资源选择1到3个，物品只能increase且不可混合货币。'),
      ...(context.objectiveEvidenceContract ? [sfProductionInstructionText(locale, "/source_e040d1fc0461b1a11906e3a6", 'story-consequence-demands rows follow fields. targetCandidateSet is a zero-based index into candidateSets; each candidate row follows candidateFields. Candidate numbers remain local to each consequence.')] : []),
      `<story-consequence-demands>${canonicalProductProductionJsonV2(context.objectiveEvidenceContract ? projectStoryConsequenceTable(context, locale) : buildStoryConsequenceDemands(context, locale))}</story-consequence-demands>`,
    ] : []),
    ...(explicitFulfillment ? [
      ...(context.objectiveEvidenceContract ? [((sfInstructionP08) => sfProductionInstructionText(locale, "/source_0f25f788353a6be736938188", `${sfInstructionP08}必须包含fulfillmentSelections:{version:2,objectives:[{objectiveNumber,anyActionGroups,groupItems,items:[{itemNumber,quantity,consume}]}],interactions:[{interactionNumber,consumedItems:[{itemNumber,quantity}]}],endings:[{endingNumber,requiredInteractionNumbers}]}。顺序精确覆盖，编号严格升序。`, {p0:sfInstructionP08}))(`${(context.mainlineRecognitionContract ? 'v7' : 'v6')}`)] : [sfProductionInstructionText(locale, "/source_09af7b76816b9376e8878892", 'draft v3/v4必须包含fulfillmentSelections:{version:1,objectives:[{objectiveNumber,anyActionGroups,items:[{itemNumber,quantity,consume}]}],interactions:[{interactionNumber,consumedItems:[{itemNumber,quantity}]}],endings:[{endingNumber,requiredInteractionNumbers}]}。所有数组精确按输入顺序覆盖；编号数组严格升序。')]),
      sfProductionInstructionText(locale, "/source_7244dab6ddd3065472477bd9", 'objectives: cover fixed demands only, no templates. anyActionGroups: at most 4 OR paths of 1..8 demand-local candidateNumbers, all actions within each path required. Each craft path needs recipe proof; interaction goals need action proof. Possession is not crafting. items: only demand.itemNumbers; collect requires held items; consume specifies delivery/removal. Required recipes unlock on accept/restart, proof only on successful crafting.'),
      context.objectiveEvidenceContract
        ? sfProductionInstructionText(locale, "/source_489abf7a35e07eebf6c9cf9e", 'interactions covers mapInteractionCatalog.interactions in order; consumedItems=[] if none. itemNumber indexes itemRewardCatalog.items from 1; quantity is bounded by stack limit (1 for instances). Consume only noncritical stacks or nonunique, noncritical, unequipped equipment. Repairs require their materials, consume atomically and cannot charge twice. Prose alone is not consumption or repair. Shared template interactions cannot use global one-time costs.')
        : sfProductionInstructionText(locale, "/source_0f97a9f6a4e900ff5a913be5", 'interactions逐mapInteractionCatalog.interactions条目声明一次性实体操作消耗，无消耗时填[]；itemNumber是一基itemRewardCatalog.items序号，数量不得超过堆叠上限，禁止消耗critical物品或实例装备。一次性修复有材料才能执行，成功后不得重复扣料。不要仅在文案宣称消耗或修复。模板共用交互不得绑定全局一次性扣料。'),
      context.objectiveEvidenceContract
        ? sfProductionInstructionText(locale, "/source_fdfb77e4148c0e874979df7f", 'endings covers thread.endingKeys in order with all required interaction numbers across locations, or [] if none. Express alternative routes with objective action groups and ending eligibility. Preserve the accepted story.')
        : sfProductionInstructionText(locale, "/source_4fda61213ae1124ecc88db9b", 'endings逐thread.endingKeys声明实体结局所必需的交互序号；需要完成多个地点的操作时逐项绑定，替代路线通过不同目标操作组和结局条件表示。没有实体前置时填[]。不得为补齐结构改变已确认故事。'),
      ...(context.objectiveEvidenceContract ? [sfProductionInstructionText(locale, "/source_378779917962ca8425b4d5b5", 'objective-fulfillment-demands uses a lossless table: each rows entry follows objectiveFields; its candidates rows follow candidateFields. null means an absent optional field. All candidate numbers remain demand-local.')] : []),
      `<objective-fulfillment-demands>${canonicalProductProductionJsonV2(context.objectiveEvidenceContract ? projectTextOpenWorldObjectiveFulfillmentTableV1(context, locale) : buildTextOpenWorldObjectiveFulfillmentDemandsV1(context, locale))}</objective-fulfillment-demands>`,
    ] : []),
    ...(explicitAcquisitions ? [
      ...(context.objectiveEvidenceContract ? [((sfInstructionP09) => sfProductionInstructionText(locale, "/source_13f3408df1aebf23985890cf", `${sfInstructionP09} includes itemAcquisitionSelections:[{objectiveNumber,interactionNumber,items:[{itemNumber,quantity}],replacementPolicy}], [] if none. Unique ascending global interactionNumbers; only exclusive fixed collect/interact/investigate interactions and their declared quest/misc items, quantity 1..min(8,stack limit). No templates/shared/consumptive interactions or new assets.`, {p0:sfInstructionP09}))(`${(context.mainlineRecognitionContract ? 'v7' : 'v6')}`)] : [sfProductionInstructionText(locale, "/source_88355c08b660bee317f334f7", 'v4 requires itemAcquisitionSelections:[{objectiveNumber,interactionNumber,items:[{itemNumber,quantity}]}], [] if none. Sort global interactionNumbers ascending, unique. Only an exclusive fixed collect/interact/investigate interaction and its declared quest/misc items; quantity 1..min(8,stack limit). No templates, shared/consumptive interactions or new assets.')]),
      ...(context.objectiveEvidenceContract ? [sfProductionInstructionText(locale, "/source_a17454c3c714d3ddbb5d6266", 'Pickups grant the item before completion. The same batch checks active quest/stage, preceding required objectives, permits and planned source, then grants and proves pickup. Only declared missing-ordinary replacement may repeat after loss/restart; critical/unique pickups remain one-time.')] : [sfProductionInstructionText(locale, "/source_d386c9f18b824c8a55a0c98c", 'Pickups, borrowed records and comparison copies must grant the required item BEFORE objective completion, not only in that quest/later rewards. Pickup checks active stage, earlier required objectives and other required items, then atomically grants items with one-time proof. Restart cannot farm pickups; lost ordinary items rely on existing shops. Preserve story and critical-item protection.')]),
      ...(context.itemRewardCatalog.itemSourceContract ? [
        context.objectiveEvidenceContract
          ? sfProductionInstructionText(locale, "/source_b165cde1113ab59c31f3bad4", 'Realize every acquisition itemSourcePlan exactly through itemAcquisitionSelections: sourceKey identifies the objective; itemKey maps to its existing item number. No omissions, unplanned pickups, completion rewards replacing pickups, or duplicate delivery grants. Plans do not grant items; only the actual exclusive interaction does.')
          : sfProductionInstructionText(locale, "/source_398782e872e0ee3fd3873eee", 'itemSourcePlans中kind=acquisition的来源必须由itemAcquisitionSelections精确兑现；sourceKey是对应目标的稳定引用，itemKey对应既有物品编号。禁止遗漏、增添未计划领取、以完成奖励替代领取或为普通交付再次发放物品。来源计划本身不产生物品，只有通过实际独占交互才能领取。'),
      ] : []),
    ] : []),
    ...(context.objectiveEvidenceContract ? [
      ((sfInstructionP010) => sfProductionInstructionText(locale, "/source_397038dced6f869d10afe719", `draft v${sfInstructionP010}: fulfillmentSelections.version=2; each objectives row includes groupItems, parallel to anyActionGroups, with {itemNumber,quantity} entries that check possession without consuming. Central component x1 OR branch components x2 belong to separate paths. Installation consumes in the interaction only, never again at objective completion. purchase requires the candidate item at a candidate vendor; teaching performs the lesson; skill checks actual learned state; dialogue performs the declared conversation.`, {p0:sfInstructionP010}))(`${(context.mainlineRecognitionContract ? 7 : 6)}`),
      sfProductionInstructionText(locale, "/source_6242d25ce23be2e59b2651df", 'Each itemAcquisitionSelections row includes replacementPolicy:never|missing-ordinary (default never). Replacement requires one unsellable, noncritical, nonunique parcel/tool for an ordinary quest and exactly one later consuming delivery in that quest. Regrant only while missing and delivery unfinished; no duplicate while held. Equipment delivery requires a nonunique, noncritical, unequipped instance. Keep narrative text in the accepted world language.'),
    ] : []),
    ...(preserveUniqueRewards && !context.objectiveEvidenceContract ? [
      sfProductionInstructionText(locale, "/source_06fe8e8ed312ac070de6e484", 'v5 keeps v4 fields; code retains held unique rewards. Do not promise duplicate items or emit reward policy/Effects.'),
    ] : []),
    ...(context.mainlineRecognitionContract ? [
      sfProductionInstructionText(locale, "/source_53846b329caaae07cea89324", 'v7 adds mainlineRecognitionSelections:[{objectiveNumber,factionNumbers}], ascending unique objective numbers and 1..3 ascending faction numbers from the SAME objective candidate (empty array if none intended). Each selected objective must have actual dialogue/investigation in every fulfillment path. Successful completion grants +10 recognition once; do not put required mainline recognition only in optional story consequences.'),
      `<mainline-recognition-candidates>${canonicalProductProductionJsonV2(buildTextOpenWorldMainlineRecognitionCandidatesV1(context))}</mainline-recognition-candidates>`,
    ] : []),
    ...(context.itemRewardCatalog.itemDispositionContract ? [sfProductionInstructionText(locale, "/source_d021d514e974ee88d96d5d99", 'ordinaryDeliveryPlans require one unit from the declared pickup and exactly one later consuming objective in the same ordinary quest. No alternative sink, rewards, shop resale or omitted delivery.')] : []),
    sfProductionInstructionText(locale, "/source_58bd221dd0776f1d84f15346", '不要输出敌人、物品、角色、地点、奖励、Action、Condition、Effect、Quest键或任何未要求字段。'),
    ((sfInstructionP011,sfInstructionP14,sfInstructionP2,sfInstructionP3,sfInstructionP4,sfInstructionP5) => sfProductionInstructionText(locale, "/source_052e09965ffb6dca2ba17ff5", `返回：{"schema":"storyforge.text-open-world-quest-finalize-draft","version":${sfInstructionP011},"quests":[...],"objectives":[...],"decks":[...],"templates":[...],"randomEvents":[...]${sfInstructionP14}${sfInstructionP2}${sfInstructionP3}${sfInstructionP4}${sfInstructionP5}}`, {p0:sfInstructionP011,p1:sfInstructionP14,p2:sfInstructionP2,p3:sfInstructionP3,p4:sfInstructionP4,p5:sfInstructionP5}))(`${(context.mainlineRecognitionContract ? 7 : context.objectiveEvidenceContract ? 6 : preserveUniqueRewards ? 5 : explicitAcquisitions ? 4 : explicitFulfillment ? 3 : explicitConsequences ? 2 : 1)}`,`${(context.knowledgeProgressContract === 'governed-v18' ? ',"knowledgeSelections":[...],"achievementCandidateNumbers":[...]' : '')}`,`${(explicitConsequences ? ',"endingEligibilitySelections":[...],"consequenceSelections":[...]' : '')}`,`${(explicitFulfillment ? ',"fulfillmentSelections":{...}' : '')}`,`${(explicitAcquisitions ? ',"itemAcquisitionSelections":[...]' : '')}`,`${(context.mainlineRecognitionContract ? ',"mainlineRecognitionSelections":[...]' : '')}`),
  ].join('\n')
  return { system, user }
}

function modelInput(contextText: string, locale?: LangCode): string {
  return ((sfInstructionP012) => sfProductionInstructionText(locale, "/source_dbac3e4954e6ef69c4dc3c55", `以下是QuestFinalize输入合同：\n<quest-finalize-input>\n${sfInstructionP012}\n</quest-finalize-input>`, {p0:sfInstructionP012}))(`${(contextText)}`)
}

function assertModelInputBudget(context: TextOpenWorldQuestFinalizeInputContextV1, text: string, _budget: number | undefined, locale?: LangCode): number {
  const prompt = prompts(context, locale)
  const tokens = estimateTokens(`${prompt.system}\n${prompt.user}` + modelInput(text, locale))
  return tokens
}

async function defaultRunner(input: Parameters<TextOpenWorldQuestFinalizeModelRunnerV1>[0]): Promise<TextOpenWorldQuestFinalizeModelExecutionV1> {
  const result: ChatResult = {}
  const response = await runConfiguredProductionTextV1({
    projectId: input.projectId, requirementKey: input.requirementKey,
    expectedCapabilityHash: input.expectedCapabilityHash, category: input.category,
    messages: [{ role: 'system', content: input.system }, { role: 'user', content: modelInput(input.contextText, input.instructionLocale) }],
    maximumOutputTokens: input.maximumOutputTokens, signal: input.signal, result, responseFormat: 'json_object',
  })
  return { output: response.output, bindingReceipt: response.bindingReceipt, usage: result.usage ?? null }
}

export function createTextOpenWorldQuestFinalizeExecutorV1(options: {
  runModel?: TextOpenWorldQuestFinalizeModelRunnerV1
  now?: () => number
} = {}): ProductProductionTaskExecutorV1 {
  const runModel = options.runModel ?? defaultRunner; const now = options.now ?? Date.now
  return async execution => {
    execution = captureTextOpenWorldTaskExecutionInputV1(execution)
    await assertTextOpenWorldBuildNewWorkV1({ scope: execution.scope, productionId: execution.productionId,
      buildId: execution.buildId, operation: '执行新的文字开放世界制作任务' })
    if (execution.signal.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
    if (execution.task.taskKey !== 'p8f.quest-finalize' || execution.task.skillId !== SKILL_ID || execution.task.executionMode !== 'model') fail(new SfProjectCopyText("/source_afe0d2c72bc5929cb5356241",'执行器收到错误任务'))
    if (canonicalProductProductionJsonV2(execution.task.outputArtifactKeys) !== canonicalProductProductionJsonV2(['text-open-world.quest-design-documents', 'text-open-world.director-decks'])) fail(new SfProjectCopyText("/source_87fe2fe6036597c46dbf8685",'P8F输出Artifact集合不精确'))
    if (execution.task.capabilityRequirementKeys.length !== 1) fail(new SfProjectCopyText("/source_106ffafeec60d3b3cf8717b4",'P8F需要唯一文本capability binding'))
    const requirementKey = execution.task.capabilityRequirementKeys[0]!
    const binding = execution.capabilityBindings.find(item => item.requirementKey === requirementKey)
    if (!binding) fail(new SfProjectCopyText("/source_61c3b2f66d8a8b08f27109cc",'P8F缺少文本capability binding'))
    const context = await parseContext(execution.contextText)
    const prompt = prompts(context, execution.instructionLocale); const started = performance.now()
    // The shared single-call protocol hands off an author draft without provider
    // transport. Its zero-token reservation is not a model input budget; the
    // registered Context and the normal draft/artifact validators still apply.
    const inputTokens = execution.authorDraftJson != null ? 0 : context.objectiveEvidenceContract
      ? assertModelInputBudget(context, execution.contextText, (execution.attemptBudgetReservation ?? execution.task.budgetReservation).inputTokens, execution.instructionLocale)
      : estimateTokens(prompt.system + prompt.user + execution.contextText)
    if (execution.authorDraftJson == null && (execution.attemptBudgetReservation ?? execution.task.budgetReservation).modelCalls < 1) {
      throw new ProductProductionDraftRejectedErrorV1(new SfForwardedCopy("/source_6ff26d78a05ec403e8897d36",'P8F没有剩余模型调用授权，未调用模型'), {modelCalls: 0, inputTokens: 0, outputTokens: 0, mediaCalls: 0, costUsd: 0, durationMs: 0, storageBytes: 0})
    }
    const model = await runModel({
      instructionLocale: execution.instructionLocale,
      projectId: execution.scope.projectId, requirementKey, expectedCapabilityHash: binding.bindingHash,
      category: SKILL_ID,
      system: `${prompt.system}\n${prompt.user}`, contextText: execution.contextText,
      maximumOutputTokens: Math.max(1, Math.min(32_000, execution.task.budgetReservation.outputTokens)), signal: execution.signal,
    })
    if (model.bindingReceipt.capabilityHash !== binding.bindingHash) fail(new SfProjectCopyText("/source_246980318a20a218c0b88ab1",'执行时文本capability与Plan binding不一致'))
    const draft = parseDraft(parseProductionModelJsonObjectV1(model.output, 'text-open-world-quest-finalize'), context)
    const artifacts = await createArtifacts({
      compiledLabelLocale: execution.instructionLocale,
      context, draft, createdAt: integer(now(), 'createdAt', 0, Number.MAX_SAFE_INTEGER),
      lifecycleContract: context.questLifecycleContract ?? 'legacy',
      combatMechanicsContract: context.combatMechanicsContract ?? 'legacy',
      knowledgeProgressContract: context.knowledgeProgressContract ?? 'legacy',
      storyOutcomeContract: context.storyOutcomeContract ?? 'legacy',
    })
    await validateTextOpenWorldQuestFinalizeArtifactsV1({ artifacts, context })
    const durationMs = Math.max(0, Math.round(performance.now() - started))
    const result: ProductProductionTaskExecutionResultV1 = {
      artifacts: [
        {
          artifactKey: 'text-open-world.quest-design-documents', kind: 'text-open-world.quest-design-documents', payload: artifacts.questDesignDocuments,
          quality: { questCount: artifacts.questDesignDocuments.quests.length, objectiveCount: artifacts.questDesignDocuments.objectives.length, requirementsBound: true, gameplayBindingsReady: true },
          rights: { contentRequirementManifestHash: context.contentRequirementManifest.contentRequirementManifestHash },
        },
        {
          artifactKey: 'text-open-world.director-decks', kind: 'text-open-world.director-decks', payload: artifacts.directorDecks,
          quality: { regionCount: artifacts.directorDecks.decks.length, templateCount: artifacts.directorDecks.templates.length, randomEventCount: artifacts.directorDecks.randomEvents.length, budgetsBounded: true },
          rights: { regionNarrativePacksHash: context.regionNarrativePacks.regionNarrativePacksHash },
        },
      ],
      usage: {
        modelCalls: 1, inputTokens: model.usage?.inputTokens ?? inputTokens,
        outputTokens: model.usage?.outputTokens ?? estimateTokens(model.output), mediaCalls: 0,
        costUsd: null, durationMs, storageBytes: 0,
      },
      passedGateIds: [...execution.task.acceptanceGateIds],
    }
    return result
  }
}
