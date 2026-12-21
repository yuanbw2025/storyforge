import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import type { LangCode } from "../../i18n/catalog"
import { formatProjectCopyText as sfProductionInstructionText } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { captureTextOpenWorldTaskExecutionInputV1, assertTextOpenWorldBuildNewWorkV1 } from './source-admission'
import type { ChatResult } from '../ai/client'
import { estimateTokens } from '../ai/context-budget'
import { db } from '../db/schema'
import { readAcceptedBuildArtifacts } from '../product-production/artifact-store'
import { runConfiguredProductionTextV1, type ProviderBindingReceiptV1 } from '../product-production/capabilities'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash } from '../product-production/hash'
import { parseProductionModelJsonObjectV1 } from '../product-production/production-executor'
import type { ProductProductionTaskExecutionResultV1, ProductProductionTaskExecutorV1 } from '../product-production/scheduler'
import type { AssembleContextInput } from '../registry/types'
import type {
  ProductBuildArtifactRecordV1,
  TextOpenWorldContentRequirementManifestV1,
  TextOpenWorldEnemyEncounterCatalogV1,
  TextOpenWorldGameplayRulesetSkeletonV1,
  TextOpenWorldItemRewardCatalogV1,
  TextOpenWorldPlayerBuildV1,
  TextOpenWorldProgressionCatalogsV1,
  TextOpenWorldQuestSkeletonsV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope } from '../workspace/scope'
import { validateTextOpenWorldGameplayRulesetSkeletonV1 } from './gameplay-ruleset'
import {
  ITEM_SOURCE_CONTRACT_V1,
  assertTextOpenWorldItemSourceClosureV1,
  buildTextOpenWorldItemSourceChoicesV1,
  compileTextOpenWorldItemSourcePlansV1,
  packTextOpenWorldItemSourceChoicesV1,
  unpackTextOpenWorldItemSourceChoicesV1,
  packTextOpenWorldRewardDemandsV1,
  unpackTextOpenWorldRewardDemandsV1,
  type TextOpenWorldItemSourceChoiceV1,
  type TextOpenWorldItemSourceChoiceTableV1,
  type TextOpenWorldRewardDemandTableV1,
} from './item-source-production'

import { ITEM_DISPOSITION_CONTRACT_V1, buildTextOpenWorldOrdinaryDeliveryCandidatesV1,
  type TextOpenWorldOrdinaryDeliveryCandidateV1 } from './ordinary-delivery-production'

const SKILL_ID = 'text-open-world.production.item-reward-catalog.v1'
type ItemKindV1 = 'equipment' | 'consumable' | 'material' | 'quest' | 'misc'
const EQUIPMENT_SLOTS = ['weapon', 'armor', 'accessory'] as const
/**
 * Quest planning uses the broad `item` requirement kind. This reserved trait
 * is the narrow, governed bridge that lets the deterministic catalog compiler
 * distinguish a usable consumable from flavour-only miscellaneous loot.
 */
export const TEXT_OPEN_WORLD_RUNTIME_CONSUMABLE_TRAIT_V1 = 'runtime-consumable' as const

interface ItemDemandV1 {
  demandNumber: number
  sourceDemandKey: string
  demandKind: 'player-initial' | 'content-requirement' | 'region-drop-material'
  fixedItemKey: string | null
  fixedTitle: string | null
  fixedDescription: string | null
  plannedKind: ItemKindV1
  fixedEquipmentSlotKey: typeof EQUIPMENT_SLOTS[number] | null
  requirementKey: string | null
  criticality: 'ordinary' | 'important' | 'protected'
  semanticBrief: string
  requestedTraits: string[]
  regionKey: string | null
}

export interface RewardDemandV1 {
  demandNumber: number
  sourceDemandKey: string
  sourceKind: 'quest' | 'combat'
  sourceSemanticKey: string
  title: string
  semanticBrief: string
  expectedMinutes: number
  requirementKeys: string[]
  mandatoryItemDemandNumbers: number[]
  mandatorySkillKeys: string[]
}

export interface TextOpenWorldItemRewardCatalogInputContextV1 {
  schema: 'storyforge.text-open-world-item-reward-catalog-input'
  version: 1
  productInstanceKey: string
  gameplayRuleset: TextOpenWorldGameplayRulesetSkeletonV1
  playerBuild: TextOpenWorldPlayerBuildV1
  questSkeletons: TextOpenWorldQuestSkeletonsV1
  contentRequirementManifest: TextOpenWorldContentRequirementManifestV1
  progressionCatalogs: TextOpenWorldProgressionCatalogsV1
  enemyEncounterCatalog: TextOpenWorldEnemyEncounterCatalogV1
  itemDemands: ItemDemandV1[]
  rewardDemands: RewardDemandV1[] | TextOpenWorldRewardDemandTableV1
  itemSourceContract?: typeof ITEM_SOURCE_CONTRACT_V1
  itemSourceChoices?: TextOpenWorldItemSourceChoiceV1[] | TextOpenWorldItemSourceChoiceTableV1
  itemDispositionContract?: typeof ITEM_DISPOSITION_CONTRACT_V1
  ordinaryDeliveryCandidates?: TextOpenWorldOrdinaryDeliveryCandidateV1[]
  contextSelectionHash: string
}

export interface TextOpenWorldItemRewardCatalogModelExecutionV1 {
  output: string
  bindingReceipt: ProviderBindingReceiptV1
  usage: { inputTokens: number; outputTokens: number } | null
}

export type TextOpenWorldItemRewardCatalogModelRunnerV1 = (input: {
  instructionLocale?: LangCode
  projectId: number
  requirementKey: string
  expectedCapabilityHash: string
  category: string
  system: string
  contextText: string
  maximumOutputTokens: number
  signal: AbortSignal
}) => Promise<TextOpenWorldItemRewardCatalogModelExecutionV1>

interface CatalogDraftV1 {
  deliveryOnlyItemDemandNumbers?: number[]
  items: Array<{
    demandNumber: number
    title: string
    description: string
    tags: string[]
    equipmentSlotKey: typeof EQUIPMENT_SLOTS[number] | null
    sourceChoiceNumbers?: number[]
  }>
  rewards: Array<{
    demandNumber: number
    title: string
    description: string
    optionalItemDemandNumbers: number[]
  }>
}

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_47bc7676c407c762a6333194", `[text-open-world-item-reward-catalog] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort(); const expected = [...keys].sort()
  if (actual.length !== expected.length || expected.some((key, index) => key !== actual[index])) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_6fd80426339873303a06df72",`${sfDetailP02}字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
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
function nullableEnum<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T | null {
  if (value === null) return null
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_dccb469b768192b0eb854f95",`${sfDetailP06}不在允许闭集`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value as T
}
function stringArray(value: unknown, label: string | SfProjectCopyFragment, maximum: number, allowEmpty = false): string[] {
  if (!Array.isArray(value) || value.length > maximum || (!allowEmpty && value.length < 1)) fail(((sfDetailP07)=>new SfProjectCopyText("/source_a7b64c3ef768d5465e87b3da",`${sfDetailP07}必须是有界数组`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  const result = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 300))
  if (new Set(result).size !== result.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP08}不得重复`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return result
}
function integerArray(value: unknown, label: string | SfProjectCopyFragment, maximum: number, itemMaximum: number): number[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP09,sfDetailP13)=>new SfProjectCopyText("/source_0304db48f782d874b2187b53",`${sfDetailP09}必须是最多${sfDetailP13}项数组`,{p0:sfDetailP09,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  const result = value.map((item, index) => integer(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 1, itemMaximum))
  if (new Set(result).size !== result.length) fail(((sfDetailP010)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP010}不得重复`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  return result
}
function unique(rows: ProductBuildArtifactRecordV1[], key: string): ProductBuildArtifactRecordV1 {
  const matched = rows.filter(row => row.artifactKey === key && (row.status === 'accepted' || row.status === 'carried-forward'))
  if (matched.length !== 1) fail(((sfDetailP011)=>new SfProjectCopyText("/source_be48d5009907a9769ab3c7c9",`需要唯一已验收Artifact:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(key)))
  return matched[0]!
}
function artifact<T>(row: ProductBuildArtifactRecordV1, key: string): T {
  if (row.artifactKey !== key || row.kind !== key) fail(((sfDetailP012)=>new SfProjectCopyText("/source_5e8ef2e4a10523dc4e014d32",`Artifact身份错误:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(key)))
  try { return JSON.parse(row.payloadJson) as T } catch { return fail(((sfDetailP013)=>new SfProjectCopyText("/source_e00cbb72251a1e215b2ff871",`Artifact JSON损坏:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(key))) }
}
async function assertOwnHash(value: Record<string, unknown>, hashKey: string, label: string | SfProjectCopyFragment): Promise<void> {
  const ownHash = value[hashKey]
  if (!isSha256Hash(ownHash)) fail(((sfDetailP014)=>new SfProjectCopyText("/source_c933927cb7ea114e38c0c600",`${sfDetailP014} Hash字段无效`,{p0:sfDetailP014}))(sfCopyParameter(label)))
  const body = { ...value }; delete body[hashKey]
  if (await hashProductProductionValueV2(body) !== ownHash) fail(((sfDetailP015)=>new SfProjectCopyText("/source_c50946ff4b2b5f961eb74149",`${sfDetailP015} Hash不匹配`,{p0:sfDetailP015}))(sfCopyParameter(label)))
}

function questKeyForObjective(quests: TextOpenWorldQuestSkeletonsV1, objectiveKey: string): string {
  const objective = quests.objectives.find(item => item.key === objectiveKey) ?? fail(((sfDetailP016)=>new SfProjectCopyText("/source_6cce73f63bfeb425d62e7967",`未知Objective:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(objectiveKey)))
  return objective.questKey
}

function buildItemDemands(input: {
  playerBuild: TextOpenWorldPlayerBuildV1
  manifest: TextOpenWorldContentRequirementManifestV1
  encounterCatalog: TextOpenWorldEnemyEncounterCatalogV1
}): ItemDemandV1[] {
  const demands: ItemDemandV1[] = []
  input.playerBuild.catalogRequirements.items.forEach(item => demands.push({
    demandNumber: demands.length + 1, sourceDemandKey: `player-build.${item.key}`, demandKind: 'player-initial',
    fixedItemKey: item.key, fixedTitle: item.title, fixedDescription: item.description, plannedKind: item.kind,
    fixedEquipmentSlotKey: item.equipmentSlotKey, requirementKey: null, criticality: 'important',
    semanticBrief: item.role === 'starter-weapon' ? '主角开局可装备武器。' : '主角开局拥有三份的恢复消耗品。',
    requestedTraits: [item.role], regionKey: null,
  }))
  const requirements = input.manifest.requirements.filter(requirement => requirement.ownerTaskKey === 'p8.catalog.items-rewards'
    && requirement.kind !== 'reward')
  requirements.forEach(requirement => {
    if (!['item', 'equipment', 'material'].includes(requirement.kind) || requirement.sourceReservationKey !== null
      || requirement.binding.status !== 'catalog-unbound' || requirement.binding.definitionKeys.length) fail(((sfDetailP017)=>new SfProjectCopyText("/source_22c41ee649478c4803922e97",`物品目录收到非法需求:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(requirement.key)))
    const plannedKind = requirement.kind === 'equipment' ? 'equipment'
      : requirement.kind === 'material' ? 'material'
        : requirement.criticality === 'protected' ? 'quest'
          : requirement.requestedTraits.includes(TEXT_OPEN_WORLD_RUNTIME_CONSUMABLE_TRAIT_V1)
            ? 'consumable'
            : 'misc'
    for (let index = 0; index < requirement.minimumCount; index += 1) demands.push({
      demandNumber: demands.length + 1,
      sourceDemandKey: `${requirement.key}.${String(index + 1).padStart(3, '0')}`,
      demandKind: 'content-requirement', fixedItemKey: null,
      fixedTitle: requirement.minimumCount === 1 ? requirement.title : `${requirement.title} ${index + 1}`,
      fixedDescription: requirement.description, plannedKind,
      fixedEquipmentSlotKey: null, requirementKey: requirement.key, criticality: requirement.criticality,
      semanticBrief: requirement.description, requestedTraits: requirement.requestedTraits, regionKey: null,
    })
  })
  const regionKeys = [...new Set(input.encounterCatalog.encounters.map(encounter => encounter.regionKey))]
  regionKeys.forEach(regionKey => demands.push({
    demandNumber: demands.length + 1, sourceDemandKey: `region-drop-material.${regionKey}`, demandKind: 'region-drop-material',
    fixedItemKey: null, fixedTitle: null, fixedDescription: null, plannedKind: 'material', fixedEquipmentSlotKey: null,
    requirementKey: null, criticality: 'ordinary', semanticBrief: `来自${regionKey}普通敌人的基础制作与交易材料。`,
    requestedTraits: ['地区掉落', '制作材料', '可出售'], regionKey,
  }))
  if (demands.length > 100) fail(new SfProjectCopyText("/source_468343c37b56788fd28dc704",'物品需求超过单Build首版上限100'))
  return demands
}

function buildRewardDemands(input: {
  quests: TextOpenWorldQuestSkeletonsV1
  manifest: TextOpenWorldContentRequirementManifestV1
  progression: TextOpenWorldProgressionCatalogsV1
  encounters: TextOpenWorldEnemyEncounterCatalogV1
  items: ItemDemandV1[]
  explicitSources?: boolean
}): RewardDemandV1[] {
  const demands: RewardDemandV1[] = []
  const rewardRequirements = input.manifest.requirements.filter(requirement => requirement.ownerTaskKey === 'p8.catalog.items-rewards' && requirement.kind === 'reward')
  const itemRequirementDemandNumbers = new Map<string, number[]>()
  input.items.filter(item => item.requirementKey !== null).forEach(item => {
    const rows = itemRequirementDemandNumbers.get(item.requirementKey!) ?? []; rows.push(item.demandNumber); itemRequirementDemandNumbers.set(item.requirementKey!, rows)
  })
  input.quests.quests.forEach(quest => {
    const objectiveKeys = input.quests.objectives.filter(objective => objective.questKey === quest.key).map(objective => objective.key)
    const consumedRequirements = input.manifest.requirements.filter(requirement => requirement.consumerRefs.some(ref =>
      ref.kind === 'quest-objective' && objectiveKeys.includes(ref.consumerKey)))
    const rewardRequirementKeys = consumedRequirements.filter(requirement => requirement.kind === 'reward').map(requirement => requirement.key)
    const mandatoryItemDemandNumbers = input.explicitSources ? []
      : consumedRequirements.flatMap(requirement => itemRequirementDemandNumbers.get(requirement.key) ?? [])
    const mandatorySkillKeys = input.progression.skills.filter(skill => skill.fulfilledRequirementKeys.some(key =>
      consumedRequirements.some(requirement => requirement.key === key))).map(skill => skill.key)
    demands.push({
      demandNumber: demands.length + 1, sourceDemandKey: `quest-reward.${quest.key}`, sourceKind: 'quest', sourceSemanticKey: quest.key,
      title: `${quest.title}奖励`, semanticBrief: `${quest.storyMotivation}；奖励必须支持${quest.intendedPlayerExperience}`,
      expectedMinutes: quest.estimatedMinutes, requirementKeys: rewardRequirementKeys,
      mandatoryItemDemandNumbers: [...new Set(mandatoryItemDemandNumbers)], mandatorySkillKeys,
    })
  })
  rewardRequirements.forEach(requirement => {
    const existing = demands.filter(demand => demand.requirementKeys.includes(requirement.key)).length
    for (let index = existing; index < requirement.minimumCount; index += 1) {
      const objectiveKey = requirement.consumerRefs.find(ref => ref.kind === 'quest-objective')?.consumerKey
      const questKey = objectiveKey ? questKeyForObjective(input.quests, objectiveKey) : input.quests.quests[0]!.key
      demands.push({
        demandNumber: demands.length + 1, sourceDemandKey: `supplemental-reward.${requirement.key}.${String(index + 1).padStart(3, '0')}`,
        sourceKind: 'quest', sourceSemanticKey: questKey, title: `${requirement.title}补充奖励${index + 1}`,
        semanticBrief: requirement.description, expectedMinutes: 0, requirementKeys: [requirement.key],
        mandatoryItemDemandNumbers: [], mandatorySkillKeys: [],
      })
    }
  })
  input.encounters.encounters.forEach(encounter => demands.push({
    demandNumber: demands.length + 1, sourceDemandKey: encounter.runtimeBinding.rewardRequirementKey,
    sourceKind: 'combat', sourceSemanticKey: encounter.key, title: `${encounter.title}战斗奖励`,
    semanticBrief: `按${encounter.intensity}强度与${encounter.recommendedLevel}级推荐值提供成长回报。`,
    expectedMinutes: 8 + encounter.recommendedLevel * 2, requirementKeys: [], mandatoryItemDemandNumbers: [], mandatorySkillKeys: [],
  }))
  if (demands.length > 160) fail(new SfProjectCopyText("/source_254eeedb1bbefab5a751c100",'奖励需求超过单Build首版上限160'))
  return demands
}

async function validateUpstream(context: Omit<TextOpenWorldItemRewardCatalogInputContextV1, 'contextSelectionHash'>): Promise<void> {
  const explicitSources = context.itemSourceContract === ITEM_SOURCE_CONTRACT_V1
  if ((!explicitSources && (context.itemSourceContract !== undefined || context.itemSourceChoices !== undefined))
    || (explicitSources && context.itemSourceChoices === undefined)) fail(new SfProjectCopyText("/source_dac69b6db88298c3fe1bd714",'物品来源合同版本或候选缺失'))
  const disposition = context.itemDispositionContract === ITEM_DISPOSITION_CONTRACT_V1
  if (disposition ? !explicitSources || context.ordinaryDeliveryCandidates === undefined
    : context.itemDispositionContract !== undefined || context.ordinaryDeliveryCandidates !== undefined) fail(new SfProjectCopyText("/source_1f3b5f3af486cd4fb1faa8b5",'普通交付物合同或候选缺失'))
  const { gameplayRuleset, playerBuild, questSkeletons, contentRequirementManifest, progressionCatalogs, enemyEncounterCatalog } = context
  await validateTextOpenWorldGameplayRulesetSkeletonV1({ artifact: gameplayRuleset })
  for (const [value, hashKey, label] of [
    [playerBuild, 'playerBuildHash', 'PlayerBuild'], [questSkeletons, 'questSkeletonsHash', 'QuestSkeletons'],
    [contentRequirementManifest, 'contentRequirementManifestHash', 'Manifest'], [progressionCatalogs, 'progressionCatalogsHash', 'ProgressionCatalogs'],
    [enemyEncounterCatalog, 'enemyEncounterCatalogHash', 'EnemyEncounterCatalog'],
  ] as const) await assertOwnHash(value as unknown as Record<string, unknown>, hashKey, label)
  if ([playerBuild, questSkeletons, contentRequirementManifest, progressionCatalogs, enemyEncounterCatalog]
    .some(value => value.productInstanceKey !== context.productInstanceKey)
    || contentRequirementManifest.questSkeletonsHash !== questSkeletons.questSkeletonsHash
    || progressionCatalogs.questSkeletonsHash !== questSkeletons.questSkeletonsHash
    || enemyEncounterCatalog.questSkeletonsHash !== questSkeletons.questSkeletonsHash
    || enemyEncounterCatalog.progressionCatalogsHash !== progressionCatalogs.progressionCatalogsHash
    || enemyEncounterCatalog.governance.rewardsAndDropsDeferred !== true) fail(new SfProjectCopyText("/source_c4b2fe35c119e60fbb7b6b3b",'ItemReward Catalog上游身份、引用或延迟绑定边界无效'))
  const items = buildItemDemands({ playerBuild, manifest: contentRequirementManifest, encounterCatalog: enemyEncounterCatalog })
  const rewards = buildRewardDemands({ quests: questSkeletons, manifest: contentRequirementManifest, progression: progressionCatalogs, encounters: enemyEncounterCatalog, items, explicitSources })
  const expectedRewards = explicitSources && !Array.isArray(context.rewardDemands) ? packTextOpenWorldRewardDemandsV1(rewards) : rewards
  if (canonicalProductProductionJsonV2(items) !== canonicalProductProductionJsonV2(context.itemDemands)
    || canonicalProductProductionJsonV2(expectedRewards) !== canonicalProductProductionJsonV2(context.rewardDemands)) fail(new SfProjectCopyText("/source_b7e8373db7cf1197596ae4f7",'item/reward demands不是上游确定性投影'))
  if (explicitSources) {
    const choices = buildTextOpenWorldItemSourceChoicesV1({ ...context, rewardDemands: rewards })
    const expected = Array.isArray(context.itemSourceChoices) ? choices : packTextOpenWorldItemSourceChoicesV1(choices)
    if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(context.itemSourceChoices)) fail(new SfProjectCopyText("/source_b35753adb85a5c1d2c480f1b",'物品来源候选不是上游确定性投影'))
    if (disposition && canonicalProductProductionJsonV2(buildTextOpenWorldOrdinaryDeliveryCandidatesV1(context, choices))
      !== canonicalProductProductionJsonV2(context.ordinaryDeliveryCandidates)) fail(new SfProjectCopyText("/source_cb5018d59afcb34e3381e2db",'普通交付物候选不是上游确定性投影'))
  }
}

async function loadContext(input: { scope: WorkspaceScope; productionId: number; buildId: number }): Promise<TextOpenWorldItemRewardCatalogInputContextV1> {
  const [production, build, rows] = await Promise.all([
    db.productProductions.get(input.productionId), db.productBuilds.get(input.buildId), readAcceptedBuildArtifacts({ scope: input.scope, buildId: input.buildId }),
  ])
  if (!production || production.productType !== 'text-open-world'
    || !await assertRecordInScope(input.scope, 'productProductions', production, { owner: 'work' })) fail(new SfProjectCopyText("/source_20b37e88b30e27589ed461bf",'Production不存在、跨Work或类型错误'))
  if (!build || build.productionId !== production.id
    || !await assertRecordInScope(input.scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_403d7d07be76a6a31efc5de6",'Build不属于当前Production/Work'))
  const keys = [
    'text-open-world.gameplay-ruleset-skeleton', 'text-open-world.player-build', 'text-open-world.quest-skeletons',
    'text-open-world.content-requirement-manifest', 'text-open-world.progression-catalogs', 'text-open-world.enemy-encounter-catalog',
  ] as const
  const rowsByKey = Object.fromEntries(keys.map(key => [key, unique(rows, key)])) as Record<typeof keys[number], ProductBuildArtifactRecordV1>
  const gameplayRuleset = artifact<TextOpenWorldGameplayRulesetSkeletonV1>(rowsByKey[keys[0]], keys[0])
  const playerBuild = artifact<TextOpenWorldPlayerBuildV1>(rowsByKey[keys[1]], keys[1])
  const questSkeletons = artifact<TextOpenWorldQuestSkeletonsV1>(rowsByKey[keys[2]], keys[2])
  const contentRequirementManifest = artifact<TextOpenWorldContentRequirementManifestV1>(rowsByKey[keys[3]], keys[3])
  const progressionCatalogs = artifact<TextOpenWorldProgressionCatalogsV1>(rowsByKey[keys[4]], keys[4])
  const enemyEncounterCatalog = artifact<TextOpenWorldEnemyEncounterCatalogV1>(rowsByKey[keys[5]], keys[5])
  const payloads = [gameplayRuleset, playerBuild, questSkeletons, contentRequirementManifest, progressionCatalogs, enemyEncounterCatalog]
  for (let index = 0; index < keys.length; index += 1) if (await hashProductProductionValueV2(payloads[index]) !== rowsByKey[keys[index]].contentHash) fail(((sfDetailP018)=>new SfProjectCopyText("/source_b9da61e79ac71dadf8662531",`Artifact行Hash不匹配:${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(keys[index])))
  const itemDemands = buildItemDemands({ playerBuild, manifest: contentRequirementManifest, encounterCatalog: enemyEncounterCatalog })
  const rewardDemands = buildRewardDemands({ quests: questSkeletons, manifest: contentRequirementManifest, progression: progressionCatalogs, encounters: enemyEncounterCatalog, items: itemDemands, explicitSources: true })
  const body: Omit<TextOpenWorldItemRewardCatalogInputContextV1, 'contextSelectionHash'> = {
    schema: 'storyforge.text-open-world-item-reward-catalog-input', version: 1, productInstanceKey: production.productionKey,
    gameplayRuleset, playerBuild, questSkeletons, contentRequirementManifest, progressionCatalogs, enemyEncounterCatalog,
    itemDemands, rewardDemands: packTextOpenWorldRewardDemandsV1(rewardDemands),
    itemSourceContract: ITEM_SOURCE_CONTRACT_V1,
  }
  body.itemSourceChoices = packTextOpenWorldItemSourceChoicesV1(buildTextOpenWorldItemSourceChoicesV1({ ...body, rewardDemands }))
  body.itemDispositionContract = ITEM_DISPOSITION_CONTRACT_V1
  body.ordinaryDeliveryCandidates = buildTextOpenWorldOrdinaryDeliveryCandidatesV1(body, unpackTextOpenWorldItemSourceChoicesV1(body.itemSourceChoices))
  await validateUpstream(body)
  const context = { ...body, contextSelectionHash: await hashProductProductionValueV2(body) }
  return context
}

export async function readTextOpenWorldItemRewardCatalogInputContextV1(input: AssembleContextInput): Promise<string> {
  if (!input.scope || !Number.isSafeInteger(input.productProductionId) || !Number.isSafeInteger(input.productBuildId)) fail(new SfProjectCopyText("/source_c0b49ecc6b1fbd8757c9ccf2",'Context读取缺少scope/production/build selector'))
  const context = await loadContext({ scope: input.scope, productionId: input.productProductionId!, buildId: input.productBuildId! })
  const text = canonicalProductProductionJsonV2(context)
  return text
}

async function parseContext(value: string): Promise<TextOpenWorldItemRewardCatalogInputContextV1> {
  let context: TextOpenWorldItemRewardCatalogInputContextV1
  try { context = JSON.parse(value) as TextOpenWorldItemRewardCatalogInputContextV1 } catch { return fail(new SfProjectCopyText("/source_a4a7993371d492fa2bcb3cbe",'Context JSON损坏')) }
  if (context.schema !== 'storyforge.text-open-world-item-reward-catalog-input' || context.version !== 1) fail(new SfProjectCopyText("/source_7ae0abd42dc46a8c697bbe5d",'Context身份无效'))
  const { contextSelectionHash, ...body } = context; await validateUpstream(body)
  if (!isSha256Hash(contextSelectionHash) || await hashProductProductionValueV2(body) !== contextSelectionHash) fail(new SfProjectCopyText("/source_efc339741d1d8f6fbff06ee7",'Context选择Hash不匹配'))
  return context
}

/** Current author aid; it is not a historical model-input receipt. Candidate
 * ordinals and expanded tables come from the same validated production Context. */
export const ITEM_REWARD_REPAIR_SECTIONS_V1 = ['contract', 'items', 'sources', 'rewards', 'ordinaryDeliveries', 'requirements'] as const
export type ItemRewardRepairSectionV1 = typeof ITEM_REWARD_REPAIR_SECTIONS_V1[number]
export async function projectTextOpenWorldItemRewardRepairCandidatesV1(input: {
  contextText: string
  section: ItemRewardRepairSectionV1
  page: number
  expectedContextSelectionHash?: string
}) {
  if (!ITEM_REWARD_REPAIR_SECTIONS_V1.includes(input.section)
    || !Number.isSafeInteger(input.page) || input.page < 0) fail(new SfProjectCopyText("/source_edc358e0ddc9f0ff26a8a614",'修订候选分类或页码无效'))
  const context = await parseContext(input.contextText)
  if (input.expectedContextSelectionHash !== undefined
    && input.expectedContextSelectionHash !== context.contextSelectionHash) fail(new SfProjectCopyText("/source_d7ddc9fddfc8d98bbfb42eab",'修订候选上下文已变化，请重新读取'))
  const choices = context.itemSourceContract ? unpackTextOpenWorldItemSourceChoicesV1(context.itemSourceChoices) : []
  const rewards = unpackTextOpenWorldRewardDemandsV1(context.rewardDemands)
  const sections: Record<ItemRewardRepairSectionV1, unknown[]> = {
    contract: [{ productInstanceKey: context.productInstanceKey,
      draftVersion: context.itemDispositionContract ? 3 : context.itemSourceContract ? 2 : 1,
      itemSourceContract: context.itemSourceContract ?? null, itemDispositionContract: context.itemDispositionContract ?? null,
      gameplayRulesetHash: context.gameplayRuleset.gameplayRulesetHash,
      itemCount: context.itemDemands.length, sourceCount: choices.length, rewardCount: rewards.length,
      ordinaryDeliveryCount: context.ordinaryDeliveryCandidates?.length ?? 0 }],
    items: context.itemDemands,
    sources: choices,
    rewards,
    ordinaryDeliveries: (context.ordinaryDeliveryCandidates ?? []).map(([itemDemandNumber, sourceChoiceNumber, deliveryObjectiveNumber]) => {
      const source = choices[sourceChoiceNumber - 1]!
      const delivery = context.questSkeletons.objectives[deliveryObjectiveNumber - 1]!
      return { itemDemandNumber, sourceChoiceNumber, deliveryObjectiveNumber,
        item: context.itemDemands[itemDemandNumber - 1], source,
        pickupObjective: context.questSkeletons.objectives.find(row => row.key === source.sourceKey),
        deliveryObjective: delivery, quest: context.questSkeletons.quests.find(row => row.key === delivery.questKey) }
    }),
    requirements: context.contentRequirementManifest.requirements,
  }
  const rows = sections[input.section], pageSize = 5
  if (input.page >= Math.max(1, Math.ceil(rows.length / pageSize))) fail(new SfProjectCopyText("/source_9e0edc2185d681d4fc80e740",'修订候选页码超出范围'))
  return { contextSelectionHash: context.contextSelectionHash, section: input.section,
    page: input.page, pageSize, total: rows.length, rows: rows.slice(input.page * pageSize, (input.page + 1) * pageSize) }
}

function parseDraft(value: unknown, context: TextOpenWorldItemRewardCatalogInputContextV1): CatalogDraftV1 {
  const explicitSources = context.itemSourceContract === ITEM_SOURCE_CONTRACT_V1
  const sourceChoices = explicitSources ? unpackTextOpenWorldItemSourceChoicesV1(context.itemSourceChoices) : []
  const rewardDemands = unpackTextOpenWorldRewardDemandsV1(context.rewardDemands)
  const disposition = context.itemDispositionContract === ITEM_DISPOSITION_CONTRACT_V1
  const root = record(value, 'draft')
  if (root.schema !== 'storyforge.text-open-world-item-reward-catalog-draft' || root.version !== (disposition ? 3 : explicitSources ? 2 : 1)) fail(new SfProjectCopyText("/source_2e1053776524519cfa76c83f",'draft schema/version无效'))
  const authorBound = Object.prototype.hasOwnProperty.call(root, 'authorContextSelectionHash')
  if (authorBound && root.authorContextSelectionHash !== context.contextSelectionHash) fail(new SfProjectCopyText("/source_bc0434e1ed29425dd73f943b",'作者修订上下文已变化，请重新读取候选'))
  exactKeys(root, ['schema', 'version', 'items', 'rewards', ...(disposition ? ['deliveryOnlyItemDemandNumbers'] : []),
    ...(authorBound ? ['authorContextSelectionHash'] : [])], 'draft')
  const deliveryOnlyItemDemandNumbers = disposition
    ? integerArray(root.deliveryOnlyItemDemandNumbers, 'deliveryOnlyItemDemandNumbers', context.itemDemands.length, context.itemDemands.length) : undefined
  if (deliveryOnlyItemDemandNumbers?.some((number, index) => (index > 0 && number <= deliveryOnlyItemDemandNumbers[index - 1]!)
    || !context.ordinaryDeliveryCandidates!.some(candidate => candidate[0] === number))) fail(new SfProjectCopyText("/source_031441b15b70db3f41ec4354",'普通交付物选择必须按序且属于冻结候选'))
  if (!Array.isArray(root.items) || root.items.length !== context.itemDemands.length) fail(((sfDetailP019)=>new SfProjectCopyText("/source_724175de6cd26b497ebdba14",`items必须与${sfDetailP019}项需求一一对应`,{p0:sfDetailP019}))(sfCopyParameter(context.itemDemands.length)))
  const items = root.items.map((item, index) => {
    const row = record(item, `items[${index}]`); exactKeys(row, ['demandNumber', 'title', 'description', 'tags', 'equipmentSlotKey',
      ...(explicitSources ? ['sourceChoiceNumbers'] : [])], `items[${index}]`)
    const demandNumber = integer(row.demandNumber, `items[${index}].demandNumber`, 1, context.itemDemands.length)
    const demand = context.itemDemands[demandNumber - 1]!
    const equipmentSlotKey = nullableEnum(row.equipmentSlotKey, EQUIPMENT_SLOTS, `items[${index}].equipmentSlotKey`)
    if ((demand.plannedKind === 'equipment') !== (equipmentSlotKey !== null)) fail(((sfDetailP020)=>new SfProjectCopyText("/source_33e5bff17959c7e7dff8a926",`装备需求与equipmentSlotKey不一致:${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(demand.sourceDemandKey)))
    if (demand.fixedEquipmentSlotKey !== null && equipmentSlotKey !== demand.fixedEquipmentSlotKey) fail(((sfDetailP021)=>new SfProjectCopyText("/source_99e478dd27e5cc10822f67a6",`初始装备位不可改写:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(demand.sourceDemandKey)))
    const parsed = {
      demandNumber, title: text(row.title, `items[${index}].title`, 200), description: text(row.description, `items[${index}].description`),
      tags: stringArray(row.tags, `items[${index}].tags`, 8), equipmentSlotKey,
      ...(explicitSources ? { sourceChoiceNumbers: integerArray(row.sourceChoiceNumbers, `items[${index}].sourceChoiceNumbers`, 16, sourceChoices.length) } : {}),
    }
    if (demand.fixedTitle !== null && parsed.title !== demand.fixedTitle) fail(((sfDetailP022)=>new SfProjectCopyText("/source_131d9165a10fc1de6bc7cd76",`固定物品标题不可改写:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(demand.sourceDemandKey)))
    if (demand.fixedDescription !== null && parsed.description !== demand.fixedDescription) fail(((sfDetailP023)=>new SfProjectCopyText("/source_5630323d20c5612583756b44",`固定物品说明不可改写:${sfDetailP023}`,{p0:sfDetailP023}))(sfCopyParameter(demand.sourceDemandKey)))
    return parsed
  })
  if (items.some((item, index) => item.demandNumber !== index + 1) || new Set(items.map(item => item.demandNumber)).size !== items.length) fail(new SfProjectCopyText("/source_a75a4269f5a36fc21472ea37",'items必须按需求顺序精确覆盖'))
  if (new Set(items.map(item => item.title.toLocaleLowerCase('zh-CN'))).size !== items.length) fail(new SfProjectCopyText("/source_6b9ce9937050aa59791e23af",'物品标题不得重复'))
  if (!Array.isArray(root.rewards) || root.rewards.length !== rewardDemands.length) fail(((sfDetailP024)=>new SfProjectCopyText("/source_d19516613fe91d1cc07e8ede",`rewards必须与${sfDetailP024}项需求一一对应`,{p0:sfDetailP024}))(sfCopyParameter(rewardDemands.length)))
  const rewards = root.rewards.map((item, index) => {
    const row = record(item, `rewards[${index}]`); exactKeys(row, ['demandNumber', 'title', 'description',
      ...(explicitSources ? [] : ['optionalItemDemandNumbers'])], `rewards[${index}]`)
    const demandNumber = integer(row.demandNumber, `rewards[${index}].demandNumber`, 1, rewardDemands.length)
    const demand = rewardDemands[demandNumber - 1]!
    const optionalItemDemandNumbers = explicitSources ? [] : integerArray(
      row.optionalItemDemandNumbers,
      `rewards[${index}].optionalItemDemandNumbers`,
      3,
      context.itemDemands.length,
    )
    if (optionalItemDemandNumbers.some(number => context.itemDemands[number - 1]!.demandKind === 'player-initial')) {
      fail(((sfDetailP025)=>new SfProjectCopyText("/source_8b15f6808be576eafed55cb2",`奖励不得把主角初始物品再次作为可选掉落:${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(demand.sourceDemandKey)))
    }
    if (optionalItemDemandNumbers.some(number => demand.mandatoryItemDemandNumbers.includes(number))) {
      fail(((sfDetailP026)=>new SfProjectCopyText("/source_283d9fd501e589a4e0ec2440",`奖励可选物品不得重复强制物品:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(demand.sourceDemandKey)))
    }
    return {
      demandNumber, title: text(row.title, `rewards[${index}].title`, 200), description: text(row.description, `rewards[${index}].description`),
      optionalItemDemandNumbers,
    }
  })
  if (rewards.some((reward, index) => reward.demandNumber !== index + 1) || new Set(rewards.map(reward => reward.demandNumber)).size !== rewards.length) fail(new SfProjectCopyText("/source_72ab52b09bf5892efa064288",'rewards必须按需求顺序精确覆盖'))
  if (new Set(rewards.map(reward => reward.title.toLocaleLowerCase('zh-CN'))).size !== rewards.length) fail(new SfProjectCopyText("/source_62909cb050544480258cbb8c",'奖励标题不得重复'))
  for (const number of deliveryOnlyItemDemandNumbers ?? []) {
    const choice = context.ordinaryDeliveryCandidates!.find(candidate => candidate[0] === number)![1]
    if (canonicalProductProductionJsonV2(items[number - 1]!.sourceChoiceNumbers) !== canonicalProductProductionJsonV2([choice])) {
      fail(new SfProjectCopyText("/source_9fa578ed667b8cabd1e3030c",'普通交付物只能选择其唯一领取来源，不能进入奖励、掉落、商店或配方'))
    }
  }
  return { items, rewards, ...(disposition ? { deliveryOnlyItemDemandNumbers } : {}) }
}

function itemKey(demand: ItemDemandV1, index: number): string {
  if (demand.fixedItemKey) return demand.fixedItemKey
  if (demand.demandKind === 'region-drop-material') return `item.material.region.${String(index).padStart(3, '0')}`
  return `item.catalog.${String(index).padStart(3, '0')}`
}
function itemStats(kind: ItemKindV1, slot: typeof EQUIPMENT_SLOTS[number] | null, order: number) {
  if (kind !== 'equipment' || slot === null) return {}
  if (slot === 'weapon') return { attack: 1 + Math.ceil(order / 3) }
  if (slot === 'armor') return { defense: 1 + Math.ceil(order / 4), maximumHealth: 2 + order }
  return { criticalChance: Math.min(0.1, 0.01 * Math.ceil(order / 2)), skillResource: 1 }
}
function allocateExact(total: number, weights: number[]): number[] {
  if (!weights.length) return []
  const sum = weights.reduce((value, weight) => value + Math.max(1, weight), 0)
  const raw = weights.map(weight => total * Math.max(1, weight) / sum)
  const result = raw.map(Math.floor)
  let remaining = total - result.reduce((value, amount) => value + amount, 0)
  raw.map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
    .forEach(entry => { if (remaining > 0) { result[entry.index] += 1; remaining -= 1 } })
  return result
}

async function createArtifact(input: { context: TextOpenWorldItemRewardCatalogInputContextV1; draft: CatalogDraftV1; createdAt: number }): Promise<TextOpenWorldItemRewardCatalogV1> {
  const rewardDemands = unpackTextOpenWorldRewardDemandsV1(input.context.rewardDemands)
  const items = input.draft.items.map((draft, index) => {
    const demand = input.context.itemDemands[draft.demandNumber - 1]!
    const kind = demand.plannedKind; const critical = kind === 'quest' || demand.criticality === 'protected'
    const deliveryOnly = input.draft.deliveryOnlyItemDemandNumbers?.includes(draft.demandNumber) ?? false
    return {
      key: itemKey(demand, index + 1), order: index + 1, sourceDemandKey: demand.sourceDemandKey,
      title: draft.title, description: draft.description, tags: draft.tags, kind,
      stackPolicy: kind === 'equipment' || kind === 'quest' ? 'instanced' as const : 'stacked' as const,
      maximumStack: kind === 'equipment' || kind === 'quest' ? null : 99,
      unique: kind === 'quest', consumable: kind === 'consumable', critical,
      droppable: !critical, sellable: !critical && !deliveryOnly,
      baseValue: critical || deliveryOnly ? 0 : kind === 'equipment' ? 50 + index * 10 : kind === 'consumable' ? 25 : kind === 'material' ? 10 : 15,
      equipmentSlotKey: draft.equipmentSlotKey,
      statModifiers: itemStats(kind, draft.equipmentSlotKey, index + 1),
      fulfilledRequirementKeys: demand.requirementKey ? [demand.requirementKey] : [], sourceRefs: [demand.sourceDemandKey],
      runtimeBinding: { status: 'runtime-unbound' as const, useActionKey: null, equipActionKey: null, unequipActionKey: null,
        equipConditionKeys: [] as [], effectKeys: [] as [], presentationRefs: [] as [] },
    }
  })
  const itemSourcePlans = input.context.itemSourceContract === ITEM_SOURCE_CONTRACT_V1
    ? compileTextOpenWorldItemSourcePlansV1({ items, choices: unpackTextOpenWorldItemSourceChoicesV1(input.context.itemSourceChoices),
        selections: input.draft.items.map(item => item.sourceChoiceNumbers!) }) : undefined
  const itemByDemandNumber = new Map(items.map(item => [item.order, item]))
  const mainlineDemands = rewardDemands.filter(demand => demand.sourceKind === 'quest'
    && input.context.questSkeletons.quests.find(quest => quest.key === demand.sourceSemanticKey)?.type === 'mainline')
  const targetExperience = input.context.progressionCatalogs.levels[4]!.cumulativeExperience
  const mainlineXp = allocateExact(targetExperience, mainlineDemands.map(demand => demand.expectedMinutes))
  let mainlineIndex = 0
  const rewardContracts = input.draft.rewards.map((draft, index) => {
    const demand = rewardDemands[draft.demandNumber - 1]!
    const quest = demand.sourceKind === 'quest' ? input.context.questSkeletons.quests.find(item => item.key === demand.sourceSemanticKey) : null
    const encounter = demand.sourceKind === 'combat' ? input.context.enemyEncounterCatalog.encounters.find(item => item.key === demand.sourceSemanticKey) : null
    let experience: number
    if (quest?.type === 'mainline') { experience = mainlineXp[mainlineIndex]!; mainlineIndex += 1 }
    else if (demand.sourceKind === 'combat') experience = Math.max(20, (encounter?.recommendedLevel ?? 1) * 30)
    else experience = Math.max(10, demand.expectedMinutes * (quest?.type === 'significant' ? 6 : 4))
    const mandatory = demand.mandatoryItemDemandNumbers
    const optional = draft.optionalItemDemandNumbers
    const itemNumbers = itemSourcePlans
      ? items.filter(item => itemSourcePlans.find(plan => plan.itemKey === item.key)!.sources
        .some(source => source.kind === 'reward' && source.sourceKey === demand.sourceDemandKey)).map(item => item.order)
      : [...mandatory, ...optional].slice(0, 4)
    const budgetClass = quest?.type === 'mainline' || quest?.type === 'significant' || encounter?.intensity === 'boss'
      ? 'major' as const : encounter?.intensity === 'dangerous' ? 'standard' as const : 'minor' as const
    return {
      key: `reward.catalog.${String(index + 1).padStart(3, '0')}`, order: index + 1, sourceDemandKey: demand.sourceDemandKey,
      title: draft.title, description: draft.description, sourceKind: demand.sourceKind, sourceSemanticKey: demand.sourceSemanticKey,
      expectedMinutes: demand.expectedMinutes, budgetClass,
      grants: {
        experience, currency: Math.max(5, demand.expectedMinutes * 2),
        items: itemNumbers.map(number => ({ itemKey: itemByDemandNumber.get(number)!.key, quantity: 1 })),
        skillKeys: demand.mandatorySkillKeys,
      },
      fulfilledRequirementKeys: demand.requirementKeys,
      runtimeBinding: {
        status: 'runtime-unbound' as const, conditionKeys: [] as [], effectKeys: [] as [], dropTableKeys: [] as string[],
        sourceQuestKey: null, sourceEncounterKey: encounter?.key ?? null,
      },
    }
  })
  const regionMaterial = (regionKey: string) => items.find(item => {
    const demand = input.context.itemDemands[item.order - 1]!
    return demand.demandKind === 'region-drop-material' && demand.regionKey === regionKey
  }) ?? fail(((sfDetailP027)=>new SfProjectCopyText("/source_0a8c7e8a728875a38279ab60",`地区缺少掉落材料:${sfDetailP027}`,{p0:sfDetailP027}))(sfCopyParameter(regionKey)))
  const dropTables = input.context.enemyEncounterCatalog.enemies.map((enemy, index) => {
    const selectedItems = itemSourcePlans ? items.filter(item => itemSourcePlans.find(plan => plan.itemKey === item.key)!.sources
      .some(source => source.kind === 'drop' && source.sourceKey === enemy.key)) : [regionMaterial(enemy.regionKey)]
    return {
      key: `drop.catalog.${String(index + 1).padStart(3, '0')}`, order: index + 1, sourceEnemyKey: enemy.key,
      algorithm: 'weighted-item-then-quantity-v1' as const, rolls: 1 as const,
      entries: selectedItems.map(item => ({ itemKey: item.key, minimum: 1, maximum: 2, weight: 100, uniquePolicy: 'reject' as const,
        quantityEffectBindings: [{ quantity: 1, effectKey: null }, { quantity: 2, effectKey: null }] })),
      runtimeBinding: { status: 'effect-unbound' as const, conditionKeys: [] as [] },
    }
  })
  rewardContracts.forEach(reward => {
    if (reward.sourceKind === 'combat') {
      const encounter = input.context.enemyEncounterCatalog.encounters.find(item => item.key === reward.sourceSemanticKey)!
      const enemyKeys = encounter.enemyGroups.map(group => group.enemyKey)
      reward.runtimeBinding.dropTableKeys = dropTables.filter(table => enemyKeys.includes(table.sourceEnemyKey)).map(table => table.key)
    }
  })
  const itemRequirements = input.context.contentRequirementManifest.requirements.filter(requirement =>
    ['item', 'equipment', 'material'].includes(requirement.kind) && requirement.ownerTaskKey === 'p8.catalog.items-rewards').map(requirement => requirement.key)
  const rewardRequirements = input.context.contentRequirementManifest.requirements.filter(requirement =>
    requirement.kind === 'reward' && requirement.ownerTaskKey === 'p8.catalog.items-rewards').map(requirement => requirement.key)
  const questKeys = input.context.questSkeletons.quests.map(quest => quest.key)
  const encounterKeys = input.context.enemyEncounterCatalog.encounters.map(encounter => encounter.key)
  const enemyKeys = input.context.enemyEncounterCatalog.enemies.map(enemy => enemy.key)
  const body: Omit<TextOpenWorldItemRewardCatalogV1, 'itemRewardCatalogHash'> = {
    schema: 'storyforge.text-open-world-item-reward-catalog', version: 1, productType: 'text-open-world', productInstanceKey: input.context.productInstanceKey,
    gameplayRulesetHash: input.context.gameplayRuleset.gameplayRulesetHash, playerBuildHash: input.context.playerBuild.playerBuildHash,
    questSkeletonsHash: input.context.questSkeletons.questSkeletonsHash,
    contentRequirementManifestHash: input.context.contentRequirementManifest.contentRequirementManifestHash,
    progressionCatalogsHash: input.context.progressionCatalogs.progressionCatalogsHash,
    enemyEncounterCatalogHash: input.context.enemyEncounterCatalog.enemyEncounterCatalogHash,
    equipmentSlots: input.context.gameplayRuleset.inventory.equipmentSlots,
    items, rewardContracts, dropTables,
    ...(itemSourcePlans ? { itemSourceContract: ITEM_SOURCE_CONTRACT_V1, itemSourcePlans } : {}),
    ...(input.context.itemDispositionContract ? { itemDispositionContract: ITEM_DISPOSITION_CONTRACT_V1,
      ordinaryDeliveryPlans: input.draft.deliveryOnlyItemDemandNumbers!.map(number => {
        const candidate = input.context.ordinaryDeliveryCandidates!.find(candidate => candidate[0] === number)!
        return { itemKey: items[number - 1]!.key, pickupObjectiveKey: itemSourcePlans!.find(plan => plan.itemKey === items[number - 1]!.key)!.sources[0]!.sourceKey,
          deliveryObjectiveKey: input.context.questSkeletons.objectives[candidate[2] - 1]!.key }
      }) } : {}),
    coverage: {
      requiredPlayerItemKeys: input.context.playerBuild.catalogRequirements.items.map(item => item.key),
      coveredPlayerItemKeys: input.context.playerBuild.catalogRequirements.items.map(item => item.key).filter(key => items.some(item => item.key === key)),
      requiredItemRequirementKeys: itemRequirements,
      coveredItemRequirementKeys: [...new Set(items.flatMap(item => item.fulfilledRequirementKeys))],
      requiredRewardRequirementKeys: rewardRequirements,
      coveredRewardRequirementKeys: [...new Set(rewardContracts.flatMap(reward => reward.fulfilledRequirementKeys))],
      questKeys, rewardedQuestKeys: [...new Set(rewardContracts.filter(reward => reward.sourceKind === 'quest').map(reward => reward.sourceSemanticKey))],
      encounterKeys, rewardedEncounterKeys: [...new Set(rewardContracts.filter(reward => reward.sourceKind === 'combat').map(reward => reward.sourceSemanticKey))],
      enemyKeys, enemyKeysWithDropSource: dropTables.map(table => table.sourceEnemyKey),
      mainlineExperienceTotal: rewardContracts.filter(reward => reward.sourceKind === 'quest'
        && input.context.questSkeletons.quests.find(quest => quest.key === reward.sourceSemanticKey)?.type === 'mainline')
        .reduce((sum, reward) => sum + reward.grants.experience, 0),
      mainlineTargetExperience: targetExperience, uncoveredDemandKeys: [],
    },
    governance: {
      rewardBudgetOwner: 'deterministic-compiler', itemSemanticsOwner: 'model-validated', singleCurrency: true,
      noAffixesEnhancementDurability: true, everyItemHasSourcePlan: true, everyQuestAndEncounterRewarded: true,
      allRuntimeBindingsUnbound: true, itemModuleReady: false,
    },
    basisHash: await hashProductProductionValueV2({
      questSkeletonsHash: input.context.questSkeletons.questSkeletonsHash,
      progressionCatalogsHash: input.context.progressionCatalogs.progressionCatalogsHash,
      enemyEncounterCatalogHash: input.context.enemyEncounterCatalog.enemyEncounterCatalogHash,
      manifestHash: input.context.contentRequirementManifest.contentRequirementManifestHash,
      contextSelectionHash: input.context.contextSelectionHash,
      itemDemandKeys: input.context.itemDemands.map(demand => demand.sourceDemandKey),
      rewardDemandKeys: rewardDemands.map(demand => demand.sourceDemandKey),
    }),
    createdAt: input.createdAt,
  }
  const same = (left: string[], right: string[]) => canonicalProductProductionJsonV2([...left].sort()) === canonicalProductProductionJsonV2([...right].sort())
  const sourcedItemKeys = new Set([
    ...body.coverage.coveredPlayerItemKeys,
    ...rewardContracts.flatMap(reward => reward.grants.items.map(item => item.itemKey)),
    ...dropTables.flatMap(table => table.entries.map(entry => entry.itemKey)),
    ...(itemSourcePlans?.filter(plan => plan.sources.some(source => ['craft', 'vendor', 'acquisition'].includes(source.kind)))
      .map(plan => plan.itemKey) ?? []),
  ])
  if (!same(body.coverage.requiredPlayerItemKeys, body.coverage.coveredPlayerItemKeys)
    || !same(body.coverage.requiredItemRequirementKeys, body.coverage.coveredItemRequirementKeys)
    || !same(body.coverage.requiredRewardRequirementKeys, body.coverage.coveredRewardRequirementKeys)
    || !same(body.coverage.questKeys, body.coverage.rewardedQuestKeys)
    || !same(body.coverage.encounterKeys, body.coverage.rewardedEncounterKeys)
    || !same(body.coverage.enemyKeys, body.coverage.enemyKeysWithDropSource)
    || body.coverage.mainlineExperienceTotal !== targetExperience
    || items.some(item => !sourcedItemKeys.has(item.key))) fail(new SfProjectCopyText("/source_7ec8d5ce9d5bb24badcd409e",'物品来源、需求、任务/遭遇奖励、掉落或主线经验预算未闭合'))
  const result = { ...body, itemRewardCatalogHash: await hashProductProductionValueV2(body) }
  assertTextOpenWorldItemSourceClosureV1({ catalog: result })
  return result
}

function draftFromArtifact(artifact: TextOpenWorldItemRewardCatalogV1, context: TextOpenWorldItemRewardCatalogInputContextV1): unknown {
  const explicitSources = context.itemSourceContract === ITEM_SOURCE_CONTRACT_V1
  const sourceChoices = explicitSources ? unpackTextOpenWorldItemSourceChoicesV1(context.itemSourceChoices) : []
  return {
    schema: 'storyforge.text-open-world-item-reward-catalog-draft', version: context.itemDispositionContract ? 3 : explicitSources ? 2 : 1,
    ...(context.itemDispositionContract ? { deliveryOnlyItemDemandNumbers: (artifact.ordinaryDeliveryPlans ?? []).map(plan =>
      artifact.items.find(item => item.key === plan.itemKey)?.order ?? fail(new SfProjectCopyText("/source_113a2223b6347dc9877b5456",'普通交付物计划引用未知物品'))) } : {}),
    items: artifact.items.map(item => ({
      demandNumber: item.order, title: item.title, description: item.description, tags: item.tags, equipmentSlotKey: item.equipmentSlotKey,
      ...(explicitSources ? { sourceChoiceNumbers: (artifact.itemSourcePlans?.find(plan => plan.itemKey === item.key)?.sources ?? [])
        .map(source => sourceChoices.find(choice => choice.kind === source.kind && choice.sourceKey === source.sourceKey)
          ?? fail(((sfDetailP028)=>new SfProjectCopyText("/source_e9619506bdf84d3ce96ce2de",`未知物品来源:${sfDetailP028}`,{p0:sfDetailP028}))(sfCopyParameter(source.sourceKey))))
        .filter(choice => !choice.requiredItemDemandNumbers.includes(item.order)).map(choice => choice.choiceNumber) } : {}),
    })),
    rewards: artifact.rewardContracts.map(reward => ({
      demandNumber: reward.order, title: reward.title, description: reward.description,
      ...(!explicitSources ? { optionalItemDemandNumbers: reward.grants.items.map(grant => artifact.items.find(item => item.key === grant.itemKey)!.order) } : {}),
    })),
  }
}

function authorEditableDraftFromArtifact(
  artifact: TextOpenWorldItemRewardCatalogV1,
  context: TextOpenWorldItemRewardCatalogInputContextV1,
): unknown {
  const draft = draftFromArtifact(artifact, context) as { rewards: Array<{ optionalItemDemandNumbers: number[] }> }
  if (context.itemSourceContract) return draft
  const rewardDemands = unpackTextOpenWorldRewardDemandsV1(context.rewardDemands)
  draft.rewards.forEach((reward, index) => {
    const mandatory = new Set(rewardDemands[index]!.mandatoryItemDemandNumbers)
    reward.optionalItemDemandNumbers = reward.optionalItemDemandNumbers.filter(number => !mandatory.has(number))
  })
  return draft
}

export async function validateTextOpenWorldItemRewardCatalogV1(input: {
  artifact: TextOpenWorldItemRewardCatalogV1
  context: TextOpenWorldItemRewardCatalogInputContextV1
}): Promise<TextOpenWorldItemRewardCatalogV1> {
  if (input.artifact.schema !== 'storyforge.text-open-world-item-reward-catalog' || input.artifact.version !== 1
    || !isSha256Hash(input.artifact.itemRewardCatalogHash)) fail(new SfProjectCopyText("/source_e6249b3fb0d940a476e78641",'ItemRewardCatalog身份或Hash字段无效'))
  integer(input.artifact.createdAt, 'createdAt', 0, Number.MAX_SAFE_INTEGER)
  const context = await parseContext(canonicalProductProductionJsonV2(input.context))
  const draft = parseDraft(authorEditableDraftFromArtifact(input.artifact, context), context)
  const rebuilt = await createArtifact({ context, draft, createdAt: input.artifact.createdAt })
  if (canonicalProductProductionJsonV2(rebuilt) !== canonicalProductProductionJsonV2(input.artifact)) {
    fail(new SfProjectCopyText("/source_38e237a0b300242e920266ae",'物品来源、奖励预算、稳定键、掉落映射或未绑定运行槽被篡改'))
  }
  return structuredClone(input.artifact)
}

export async function projectTextOpenWorldItemRewardCatalogAuthorEditableDraftV1(input: {
  artifact: TextOpenWorldItemRewardCatalogV1
  context: TextOpenWorldItemRewardCatalogInputContextV1 | string
}): Promise<unknown> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const artifact = await validateTextOpenWorldItemRewardCatalogV1({ artifact: input.artifact, context })
  return structuredClone(authorEditableDraftFromArtifact(artifact, context))
}

export async function rebuildTextOpenWorldItemRewardCatalogFromAuthorEditableDraftV1(input: {
  baseArtifact: TextOpenWorldItemRewardCatalogV1
  context: TextOpenWorldItemRewardCatalogInputContextV1 | string
  draft: unknown
}): Promise<TextOpenWorldItemRewardCatalogV1> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const baseArtifact = await validateTextOpenWorldItemRewardCatalogV1({ artifact: input.baseArtifact, context })
  const artifact = await createArtifact({
    context,
    draft: parseDraft(input.draft, context),
    createdAt: baseArtifact.createdAt,
  })
  return validateTextOpenWorldItemRewardCatalogV1({ artifact, context })
}

function systemPrompt(context: TextOpenWorldItemRewardCatalogInputContextV1, locale?: LangCode): string {
  const rewardDemands = unpackTextOpenWorldRewardDemandsV1(context.rewardDemands)
  if (context.itemSourceContract === ITEM_SOURCE_CONTRACT_V1) return [
    sfProductionInstructionText(locale, "/source_5c602644ba7b667c0c397b51", '你是StoryForge文字开放世界物品与奖励设计者。消费需求不是奖励；物品必须按真实玩法显式安排来源。代码负责数值、保护、稳定键与运行绑定。'),
    ((sfInstructionP0,sfInstructionP1) => sfProductionInstructionText(locale, "/source_e89ac33f5e6133bc5796053c", `按序精确覆盖${sfInstructionP0}个items和${sfInstructionP1}个rewards。保留全部fixedTitle/fixedDescription/fixedEquipmentSlotKey；equipment才填写equipmentSlotKey，其他为null。`, {p0:sfInstructionP0,p1:sfInstructionP1}))(`${(context.itemDemands.length)}`,`${(rewardDemands.length)}`),
    ...(Array.isArray(context.rewardDemands) ? [] : [sfProductionInstructionText(locale, "/source_5b6389025c639ddfdc7b47f2", 'rewardDemands.rows按columns逐列给出完整奖励需求；每行对应原demandNumber，语义、来源与强制技能不变。')]),
    ...(Array.isArray(context.itemSourceChoices) ? [] : [sfProductionInstructionText(locale, "/source_436826ecb3a725c50cec970a", 'itemSourceChoices是无损表格：rows各列由columns命名；eligibleSetNumber/requiredSetNumber从1开始引用demandNumberSets，分别就是该来源的eligibleItemDemandNumbers/requiredItemDemandNumbers。来源choiceNumber不变；不得忽略任何行或集合。')]),
    sfProductionInstructionText(locale, "/source_0232eae84c2062a506ac3c97", 'items.sourceChoiceNumbers只能选itemSourceChoices中eligibleItemDemandNumbers包含本物品的choiceNumber，最多16项。requiredItemDemandNumbers包含本物品的固定来源由代码自动加入，不要重复选择。除固定来源外每件物品至少一个来源。'),
    sfProductionInstructionText(locale, "/source_f4ef1e75ee5e1692c43ba5d7", '依据上游description和requestedTraits安排：需制作安装的组件选craft；商店商品选vendor；普通送件和物证选对应acquisition；明确的前置任务奖励才选reward。不要为了过门给制作产物、送件或唯一物证添不相干的奖励/库存。每个craft候选恰好分配一个产物；每个vendor候选分配1到12个商品；一个reward最多4种物品，acquisition最多8种。配方原料须有非craft且非acquisition的实际来源，不能循环自供。'),
    sfProductionInstructionText(locale, "/source_39e746177113f6ce9234b3f6", 'rewards只写标题与描述，物品由上述显式来源选择编译，不再输出optionalItemDemandNumbers。来源计划暂不等于来源已实现；后续配方、库存与领取必须精确履约。'),
    ...(context.itemDispositionContract ? [sfProductionInstructionText(locale, "/source_daec05ddb81f873385af72b1", 'ordinaryDeliveryCandidates每行是[物品demandNumber,唯一领取sourceChoiceNumber,后续交付objectiveNumber]。普通包件/借用夹具可在deliveryOnlyItemDemandNumbers按升序选择；所选物品必须仅选择该领取来源，由代码设为可丢弃、不可售、零价格，P8F必须单件领取和后续原子交付。未选择的物品保留原规则；无此用途输出空数组。')] : []),
    sfProductionInstructionText(locale, "/source_0e3971d127d80bec755650a0", '不要输出价格、经验、数量、Action、Effect、Condition或媒资引用。items与rewards标题各自不得重复。只输出字段精确JSON：'),
    `{"schema":"storyforge.text-open-world-item-reward-catalog-draft","version":${context.itemDispositionContract ? '3,"deliveryOnlyItemDemandNumbers":[]' : '2'},"items":[{"demandNumber":1,"title":"...","description":"...","tags":["..."],"equipmentSlotKey":"weapon","sourceChoiceNumbers":[]}],"rewards":[{"demandNumber":1,"title":"...","description":"..."}]}`,
  ].join('\n')
  return [
    sfProductionInstructionText(locale, "/source_e97d5c0ec7f393b6b67e435d", '你是StoryForge文字开放世界Item与Reward Catalog Designer。你设计物品和奖励的世界化语义；代码负责物品种类/保护、稳定键、装备数值、经验货币预算、强制任务物品/技能奖励、掉落来源和全部运行绑定。'),
    ((sfInstructionP02) => sfProductionInstructionText(locale, "/source_f14dd1da789d387d3fd9c69b", `itemDemands共${sfInstructionP02}项，必须按demandNumber顺序精确覆盖。plannedKind由代码冻结；只有equipment填写equipmentSlotKey，其他必须null。fixedTitle/fixedDescription/fixedEquipmentSlotKey存在时不得改写。`, {p0:sfInstructionP02}))(`${(context.itemDemands.length)}`),
    ((sfInstructionP03) => sfProductionInstructionText(locale, "/source_d4fb8a12ece3a0f2d24c7223", `rewardDemands共${sfInstructionP03}项，必须按demandNumber顺序精确覆盖。optionalItemDemandNumbers最多3项，只能选择非player-initial物品需求；mandatoryItemDemandNumbers和mandatorySkillKeys由代码自动加入，不要重复考虑。`, {p0:sfInstructionP03}))(`${(rewardDemands.length)}`),
    sfProductionInstructionText(locale, "/source_c103ba42262f512bd172eb86", '不要输出价格、属性加成、经验、货币、数量、Action、Effect、Condition、QuestKey、DropTable或媒资引用。物品标题和奖励标题各自不得重复。'),
    sfProductionInstructionText(locale, "/source_0012c3f653d9164410da96cd", '只输出字段精确的JSON：'),
    '{"schema":"storyforge.text-open-world-item-reward-catalog-draft","version":1,"items":[{"demandNumber":1,"title":"...","description":"...","tags":["..."],"equipmentSlotKey":"weapon"}],"rewards":[{"demandNumber":1,"title":"...","description":"...","optionalItemDemandNumbers":[]}]}',
  ].join('\n')
}

function modelInput(contextText: string, locale?: LangCode): string {
  return ((sfInstructionP04) => sfProductionInstructionText(locale, "/source_7e8b3758def921f29af43dbd", `以下是已登记并验签的物品奖励目录输入：\n<item-reward-catalog-input>\n${sfInstructionP04}\n</item-reward-catalog-input>`, {p0:sfInstructionP04}))(`${(contextText)}`)
}

async function defaultModelRunner(input: Parameters<TextOpenWorldItemRewardCatalogModelRunnerV1>[0]): Promise<TextOpenWorldItemRewardCatalogModelExecutionV1> {
  const result: ChatResult = {}
  const response = await runConfiguredProductionTextV1({
    projectId: input.projectId, requirementKey: input.requirementKey,
    expectedCapabilityHash: input.expectedCapabilityHash, category: input.category,
    messages: [{ role: 'system', content: input.system }, { role: 'user', content: modelInput(input.contextText, input.instructionLocale) }],
    maximumOutputTokens: input.maximumOutputTokens, signal: input.signal, result, responseFormat: 'json_object',
  })
  return { output: response.output, bindingReceipt: response.bindingReceipt, usage: result.usage ?? null }
}

export function createTextOpenWorldItemRewardCatalogExecutorV1(options: {
  runModel?: TextOpenWorldItemRewardCatalogModelRunnerV1
  now?: () => number
} = {}): ProductProductionTaskExecutorV1 {
  const runModel = options.runModel ?? defaultModelRunner; const now = options.now ?? Date.now
  return async execution => {
    execution = captureTextOpenWorldTaskExecutionInputV1(execution)
    await assertTextOpenWorldBuildNewWorkV1({ scope: execution.scope, productionId: execution.productionId,
      buildId: execution.buildId, operation: '执行新的文字开放世界制作任务' })
    if (execution.signal.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
    if (execution.task.taskKey !== 'p8.catalog.items-rewards' || execution.task.skillId !== SKILL_ID || execution.task.executionMode !== 'model') fail(new SfProjectCopyText("/source_5ea9ddf055ce0ea1ea37cf02",'executor只接受P8 ItemReward Catalog任务'))
    if (canonicalProductProductionJsonV2(execution.task.outputArtifactKeys) !== canonicalProductProductionJsonV2(['text-open-world.item-reward-catalog'])) fail(new SfProjectCopyText("/source_50a935453d1cbef18bc1454f",'ItemReward Catalog输出Artifact集合不精确'))
    if (execution.task.capabilityRequirementKeys.length !== 1) fail(new SfProjectCopyText("/source_9ec45c542c53f3d1559c2ccc",'ItemReward Catalog需要唯一文本capability binding'))
    const requirementKey = execution.task.capabilityRequirementKeys[0]!; const binding = execution.capabilityBindings.find(item => item.requirementKey === requirementKey)
    if (!binding) fail(new SfProjectCopyText("/source_7ed80825d35967492ff47aa0",'ItemReward Catalog缺少文本capability binding'))
    const context = await parseContext(execution.contextText); const prompt = systemPrompt(context, execution.instructionLocale); const startedAt = performance.now()
    const response = await runModel({
      instructionLocale: execution.instructionLocale,
      projectId: execution.scope.projectId, requirementKey, expectedCapabilityHash: binding.bindingHash,
      category: SKILL_ID,
      system: prompt, contextText: execution.contextText,
      maximumOutputTokens: Math.max(1, Math.min(32_000, execution.task.budgetReservation.outputTokens)), signal: execution.signal,
    })
    if (response.bindingReceipt.capabilityHash !== binding.bindingHash) fail(new SfProjectCopyText("/source_246980318a20a218c0b88ab1",'执行时文本capability与Plan binding不一致'))
    const draft = parseDraft(parseProductionModelJsonObjectV1(response.output, 'text-open-world-item-reward-catalog'), context)
    const artifact = await validateTextOpenWorldItemRewardCatalogV1({
      artifact: await createArtifact({ context, draft, createdAt: integer(now(), 'createdAt', 0, Number.MAX_SAFE_INTEGER) }), context,
    })
    return {
      artifacts: [{
        artifactKey: 'text-open-world.item-reward-catalog', kind: 'text-open-world.item-reward-catalog', payload: artifact,
        quality: { itemRequirementsCovered: true,
          ...(context.itemSourceContract ? { allItemSourcePlansValidated: true, downstreamProducersPending: true } : { allItemsSourced: true }),
          allQuestsAndEncountersRewarded: true, mainlineExperienceClosed: true, runtimeBindingsUnbound: true },
        rights: { contentRequirementManifestHash: context.contentRequirementManifest.contentRequirementManifestHash },
      }],
      passedGateIds: [...execution.task.acceptanceGateIds],
      usage: {
        modelCalls: 1, inputTokens: response.usage?.inputTokens ?? estimateTokens(modelInput(execution.contextText, execution.instructionLocale) + prompt),
        outputTokens: response.usage?.outputTokens ?? estimateTokens(response.output), mediaCalls: 0, costUsd: null,
        durationMs: Math.max(0, Math.round(performance.now() - startedAt)), storageBytes: 0,
      },
    } satisfies ProductProductionTaskExecutionResultV1
  }
}
