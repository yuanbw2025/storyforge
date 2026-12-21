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
  TextOpenWorldCraftingEconomyCatalogV1,
  TextOpenWorldGameplayRulesetSkeletonV1,
  TextOpenWorldItemRewardCatalogV1,
  TextOpenWorldQuestSkeletonsV1,
  TextOpenWorldRegionNarrativePacksV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope } from '../workspace/scope'
import { validateTextOpenWorldGameplayRulesetSkeletonV1 } from './gameplay-ruleset'
import { assertTextOpenWorldItemSourceClosureV1, hasTextOpenWorldExplicitItemSourcesV1, itemHasPlannedSourceV1 } from './item-source-production'

const SKILL_ID = 'text-open-world.production.crafting-economy-catalog.v1'
const RECIPE_CATEGORIES = ['consumable', 'equipment', 'tool', 'material'] as const

interface RecipeDemandV1 {
  demandNumber: number
  sourceDemandKey: string
  demandKind: 'content-requirement' | 'region-baseline'
  requirementKey: string | null
  title: string
  description: string
  requestedTraits: string[]
  regionKey: string
  candidateLocationKeys: string[]
  candidateIngredientItemKeys: string[]
  candidateOutputItemKeys: string[]
  questObjectiveKeys: string[]
}

interface VendorDemandV1 {
  demandNumber: number
  sourceDemandKey: string
  demandKind: 'content-requirement' | 'region-baseline'
  requirementKey: string | null
  title: string
  description: string
  requestedTraits: string[]
  regionKey: string
  candidateLocationKeys: string[]
  actorRequirementKey: string
  questObjectiveKeys: string[]
}

interface QuestConsumerProjectionV1 {
  productInstanceKey: string
  questSkeletonsHash: string
  quests: Array<{ key: string; regionKeys: string[] }>
  objectives: Array<{ key: string; questKey: string }>
}

export interface TextOpenWorldCraftingEconomyInputContextV1 {
  schema: 'storyforge.text-open-world-crafting-economy-input'
  version: 1
  productInstanceKey: string
  gameplayRuleset: TextOpenWorldGameplayRulesetSkeletonV1
  regionNarrativePacks: TextOpenWorldRegionNarrativePacksV1
  questSkeletons: QuestConsumerProjectionV1
  contentRequirementManifest: TextOpenWorldContentRequirementManifestV1
  itemRewardCatalog: TextOpenWorldItemRewardCatalogV1
  recipeDemands: RecipeDemandV1[]
  vendorDemands: VendorDemandV1[]
  contextSelectionHash: string
}

export interface TextOpenWorldCraftingEconomyModelExecutionV1 {
  output: string
  bindingReceipt: ProviderBindingReceiptV1
  usage: { inputTokens: number; outputTokens: number } | null
}

export type TextOpenWorldCraftingEconomyModelRunnerV1 = (input: {
  instructionLocale?: LangCode
  projectId: number
  requirementKey: string
  expectedCapabilityHash: string
  category: string
  system: string
  contextText: string
  maximumOutputTokens: number
  signal: AbortSignal
}) => Promise<TextOpenWorldCraftingEconomyModelExecutionV1>

interface CatalogDraftV1 {
  recipes: Array<{
    demandNumber: number
    title: string
    description: string
    category: typeof RECIPE_CATEGORIES[number]
    stationLocationNumber: number
    ingredientItemNumber: number
    outputItemNumber: number
  }>
  vendors: Array<{
    demandNumber: number
    title: string
    description: string
    locationNumber: number
    inventoryItemNumbers: number[]
  }>
}

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_d440c5ab6ac10e09cdca7ce5", `[text-open-world-crafting-economy] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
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
function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_dccb469b768192b0eb854f95",`${sfDetailP06}不在允许闭集`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value as T
}
function integerArray(value: unknown, label: string | SfProjectCopyFragment, maximum: number, itemMaximum: number): number[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > maximum) fail(((sfDetailP07,sfDetailP13)=>new SfProjectCopyText("/source_a15c635574e6aff2e60ba5de",`${sfDetailP07}必须是1到${sfDetailP13}项数组`,{p0:sfDetailP07,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  const result = value.map((item, index) => integer(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 1, itemMaximum))
  if (new Set(result).size !== result.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP08}不得重复`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return result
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

function questForObjective(quests: QuestConsumerProjectionV1, objectiveKey: string) {
  const objective = quests.objectives.find(item => item.key === objectiveKey) ?? fail(((sfDetailP014)=>new SfProjectCopyText("/source_6cce73f63bfeb425d62e7967",`未知Objective:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(objectiveKey)))
  return quests.quests.find(item => item.key === objective.questKey) ?? fail(((sfDetailP015)=>new SfProjectCopyText("/source_16122142ab4ab087a45d95c3",`Objective缺少Quest:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(objectiveKey)))
}

function regionForRequirement(input: {
  requirement: TextOpenWorldContentRequirementManifestV1['requirements'][number]
  quests: QuestConsumerProjectionV1
  packs: TextOpenWorldRegionNarrativePacksV1
}) {
  const objectiveKeys = input.requirement.consumerRefs.filter(ref => ref.kind === 'quest-objective').map(ref => ref.consumerKey)
  const quest = objectiveKeys.length ? questForObjective(input.quests, objectiveKeys[0]!) : null
  const regionKey = quest?.regionKeys[0] ?? input.packs.packs[0]?.regionKey ?? fail(new SfProjectCopyText("/source_76452f69812f356d2bfba0e9",'没有可用地区'))
  const pack = input.packs.packs.find(item => item.regionKey === regionKey) ?? fail(((sfDetailP016)=>new SfProjectCopyText("/source_7d506358a62e13f975aace53",`需求引用未知地区:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(regionKey)))
  return { objectiveKeys, pack }
}

function sourceKindsForItem(catalog: TextOpenWorldItemRewardCatalogV1, itemKey: string): Array<'initial' | 'reward' | 'drop'> {
  const kinds: Array<'initial' | 'reward' | 'drop'> = []
  if (catalog.coverage.coveredPlayerItemKeys.includes(itemKey)) kinds.push('initial')
  if (catalog.rewardContracts.some(reward => reward.grants.items.some(item => item.itemKey === itemKey))) kinds.push('reward')
  if (catalog.dropTables.some(table => table.entries.some(item => item.itemKey === itemKey))) kinds.push('drop')
  return kinds
}

function buildDemands(input: {
  packs: TextOpenWorldRegionNarrativePacksV1
  quests: QuestConsumerProjectionV1
  manifest: TextOpenWorldContentRequirementManifestV1
  itemCatalog: TextOpenWorldItemRewardCatalogV1
}): { recipeDemands: RecipeDemandV1[]; vendorDemands: VendorDemandV1[] } {
  const explicitSources = hasTextOpenWorldExplicitItemSourcesV1(input.itemCatalog)
  const sourceableItems = input.itemCatalog.items.filter(item => !item.critical && (sourceKindsForItem(input.itemCatalog, item.key).length > 0
    || (explicitSources && itemHasPlannedSourceV1(input.itemCatalog, item.key, 'vendor'))))
  const ingredients = sourceableItems.filter(item => item.kind === 'material').concat(sourceableItems.filter(item => item.kind !== 'material'))
  const outputs = (explicitSources ? input.itemCatalog.items.filter(item => !item.critical) : sourceableItems)
    .filter(item => item.kind !== 'quest' && item.key !== 'item.player.starter-weapon')
  if (!ingredients.length || !outputs.length) fail(new SfProjectCopyText("/source_bb96b0f80cd39da944237340",'配方目录没有可验证来源的原料或合法产物'))
  const recipeDemands: RecipeDemandV1[] = []
  const vendorDemands: VendorDemandV1[] = []
  input.manifest.requirements.filter(requirement => requirement.ownerTaskKey === 'p8.catalog.crafting-economy').forEach(requirement => {
    if ((requirement.kind !== 'recipe' && requirement.kind !== 'vendor') || requirement.sourceReservationKey !== null
      || requirement.binding.status !== 'catalog-unbound' || requirement.binding.definitionKeys.length) fail(((sfDetailP017)=>new SfProjectCopyText("/source_a07c4a13e00494e462109f5e",`经济目录收到非法需求:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(requirement.key)))
    const { objectiveKeys, pack } = regionForRequirement({ requirement, quests: input.quests, packs: input.packs })
    for (let index = 0; index < requirement.minimumCount; index += 1) {
      if (requirement.kind === 'recipe') recipeDemands.push({
        demandNumber: recipeDemands.length + 1,
        sourceDemandKey: `${requirement.key}.${String(index + 1).padStart(3, '0')}`,
        demandKind: 'content-requirement', requirementKey: requirement.key,
        title: requirement.minimumCount === 1 ? requirement.title : `${requirement.title} ${index + 1}`,
        description: requirement.description, requestedTraits: requirement.requestedTraits,
        regionKey: pack.regionKey,
        candidateLocationKeys: pack.locationPlans.filter(plan => plan.requiredFunctions.includes('crafting')).map(plan => plan.locationKey)
          .concat(pack.locationPlans.map(plan => plan.locationKey)).filter((key, position, all) => all.indexOf(key) === position),
        candidateIngredientItemKeys: ingredients.map(item => item.key), candidateOutputItemKeys: outputs.map(item => item.key),
        questObjectiveKeys: objectiveKeys,
      })
      else vendorDemands.push({
        demandNumber: vendorDemands.length + 1,
        sourceDemandKey: `${requirement.key}.${String(index + 1).padStart(3, '0')}`,
        demandKind: 'content-requirement', requirementKey: requirement.key,
        title: requirement.minimumCount === 1 ? requirement.title : `${requirement.title} ${index + 1}`,
        description: requirement.description, requestedTraits: requirement.requestedTraits,
        regionKey: pack.regionKey,
        candidateLocationKeys: pack.locationPlans.filter(plan => plan.requiredFunctions.includes('service')).map(plan => plan.locationKey)
          .concat(pack.locationPlans.map(plan => plan.locationKey)).filter((key, position, all) => all.indexOf(key) === position),
        actorRequirementKey: `actor.vendor.${pack.regionKey}.${String(vendorDemands.length + 1).padStart(3, '0')}`,
        questObjectiveKeys: objectiveKeys,
      })
    }
  })
  input.packs.packs.forEach(pack => {
    const candidateLocationKeys = pack.locationPlans.filter(plan => plan.requiredFunctions.includes('crafting')).map(plan => plan.locationKey)
      .concat(pack.locationPlans.map(plan => plan.locationKey)).filter((key, position, all) => all.indexOf(key) === position)
    recipeDemands.push({
      demandNumber: recipeDemands.length + 1, sourceDemandKey: `region-recipe.${pack.regionKey}`,
      demandKind: 'region-baseline', requirementKey: null, title: `${pack.identity.title}基础配方`,
      description: `以${pack.identity.dailyLifeBaseline}为背景，提供可重复获得、可消费的地区基础制作循环。`,
      requestedTraits: [pack.identity.fantasy, '地区材料', '基础制作'], regionKey: pack.regionKey,
      candidateLocationKeys, candidateIngredientItemKeys: ingredients.map(item => item.key),
      candidateOutputItemKeys: outputs.map(item => item.key), questObjectiveKeys: [],
    })
    vendorDemands.push({
      demandNumber: vendorDemands.length + 1, sourceDemandKey: `region-vendor.${pack.regionKey}`,
      demandKind: 'region-baseline', requirementKey: null, title: `${pack.identity.title}基础商店`,
      description: `为${pack.identity.title}提供不依赖关键剧情的基础买卖服务。`,
      requestedTraits: [pack.identity.dailyLifeBaseline, '普通商品无限', '特殊商品限量'], regionKey: pack.regionKey,
      candidateLocationKeys: pack.locationPlans.filter(plan => plan.requiredFunctions.includes('service')).map(plan => plan.locationKey)
        .concat(pack.locationPlans.map(plan => plan.locationKey)).filter((key, position, all) => all.indexOf(key) === position),
      actorRequirementKey: `actor.vendor.${pack.regionKey}.baseline`, questObjectiveKeys: [],
    })
  })
  if (recipeDemands.length > 80 || vendorDemands.length > 80) fail(new SfProjectCopyText("/source_e5a437a0fbcf1f5d1f065ebe",'配方或商店需求超过单Build首版上限80'))
  if (explicitSources) for (const demand of recipeDemands) {
    demand.candidateOutputItemKeys = demand.candidateOutputItemKeys.filter(key => itemHasPlannedSourceV1(input.itemCatalog, key, 'craft', demand.sourceDemandKey))
    if (demand.candidateOutputItemKeys.length !== 1) fail(((sfDetailP018)=>new SfProjectCopyText("/source_a3dbb810a47b72af854d55ae",`配方必须履行唯一的已冻结物品来源:${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(demand.sourceDemandKey)))
  }
  return { recipeDemands, vendorDemands }
}

async function validateUpstream(context: Omit<TextOpenWorldCraftingEconomyInputContextV1, 'contextSelectionHash'>): Promise<void> {
  assertTextOpenWorldItemSourceClosureV1({ catalog: context.itemRewardCatalog })
  const { gameplayRuleset, regionNarrativePacks, questSkeletons, contentRequirementManifest, itemRewardCatalog } = context
  await validateTextOpenWorldGameplayRulesetSkeletonV1({ artifact: gameplayRuleset })
  for (const [value, hashKey, label] of [
    [regionNarrativePacks, 'regionNarrativePacksHash', 'RegionNarrativePacks'],
    [contentRequirementManifest, 'contentRequirementManifestHash', 'Manifest'],
    [itemRewardCatalog, 'itemRewardCatalogHash', 'ItemRewardCatalog'],
  ] as const) await assertOwnHash(value as unknown as Record<string, unknown>, hashKey, label)
  if ([gameplayRuleset, regionNarrativePacks, questSkeletons, contentRequirementManifest, itemRewardCatalog]
    .some(value => value.productInstanceKey !== context.productInstanceKey)
    || contentRequirementManifest.questSkeletonsHash !== questSkeletons.questSkeletonsHash
    || itemRewardCatalog.questSkeletonsHash !== questSkeletons.questSkeletonsHash
    || itemRewardCatalog.contentRequirementManifestHash !== contentRequirementManifest.contentRequirementManifestHash
    || itemRewardCatalog.governance.everyItemHasSourcePlan !== true
    || gameplayRuleset.crafting.successPolicy !== 'guaranteed'
    || gameplayRuleset.economy.currencyModel !== 'single') fail(new SfProjectCopyText("/source_0f9f11af33a622218e35bd99",'Crafting/Economy上游身份、引用或规则边界无效'))
  const demands = buildDemands({ packs: regionNarrativePacks, quests: questSkeletons, manifest: contentRequirementManifest, itemCatalog: itemRewardCatalog })
  if (canonicalProductProductionJsonV2(demands.recipeDemands) !== canonicalProductProductionJsonV2(context.recipeDemands)
    || canonicalProductProductionJsonV2(demands.vendorDemands) !== canonicalProductProductionJsonV2(context.vendorDemands)) fail(new SfProjectCopyText("/source_ed35497738f6283db20b689c",'recipe/vendor demands不是上游确定性投影'))
}

async function loadContext(input: { scope: WorkspaceScope; productionId: number; buildId: number }): Promise<TextOpenWorldCraftingEconomyInputContextV1> {
  const [production, build, rows] = await Promise.all([
    db.productProductions.get(input.productionId), db.productBuilds.get(input.buildId), readAcceptedBuildArtifacts({ scope: input.scope, buildId: input.buildId }),
  ])
  if (!production || production.productType !== 'text-open-world'
    || !await assertRecordInScope(input.scope, 'productProductions', production, { owner: 'work' })) fail(new SfProjectCopyText("/source_20b37e88b30e27589ed461bf",'Production不存在、跨Work或类型错误'))
  if (!build || build.productionId !== production.id
    || !await assertRecordInScope(input.scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_403d7d07be76a6a31efc5de6",'Build不属于当前Production/Work'))
  const keys = [
    'text-open-world.gameplay-ruleset-skeleton', 'text-open-world.region-narrative-packs',
    'text-open-world.quest-skeletons', 'text-open-world.content-requirement-manifest', 'text-open-world.item-reward-catalog',
  ] as const
  const rowsByKey = Object.fromEntries(keys.map(key => [key, unique(rows, key)])) as Record<typeof keys[number], ProductBuildArtifactRecordV1>
  const gameplayRuleset = artifact<TextOpenWorldGameplayRulesetSkeletonV1>(rowsByKey[keys[0]], keys[0])
  const regionNarrativePacks = artifact<TextOpenWorldRegionNarrativePacksV1>(rowsByKey[keys[1]], keys[1])
  const fullQuestSkeletons = artifact<TextOpenWorldQuestSkeletonsV1>(rowsByKey[keys[2]], keys[2])
  const contentRequirementManifest = artifact<TextOpenWorldContentRequirementManifestV1>(rowsByKey[keys[3]], keys[3])
  const itemRewardCatalog = artifact<TextOpenWorldItemRewardCatalogV1>(rowsByKey[keys[4]], keys[4])
  const payloads = [gameplayRuleset, regionNarrativePacks, fullQuestSkeletons, contentRequirementManifest, itemRewardCatalog]
  for (let index = 0; index < keys.length; index += 1) if (await hashProductProductionValueV2(payloads[index]) !== rowsByKey[keys[index]].contentHash) fail(((sfDetailP019)=>new SfProjectCopyText("/source_b9da61e79ac71dadf8662531",`Artifact行Hash不匹配:${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(keys[index])))
  await assertOwnHash(fullQuestSkeletons as unknown as Record<string, unknown>, 'questSkeletonsHash', 'QuestSkeletons')
  const questSkeletons: QuestConsumerProjectionV1 = {
    productInstanceKey: fullQuestSkeletons.productInstanceKey,
    questSkeletonsHash: fullQuestSkeletons.questSkeletonsHash,
    quests: fullQuestSkeletons.quests.map(quest => ({ key: quest.key, regionKeys: quest.regionKeys })),
    objectives: fullQuestSkeletons.objectives.map(objective => ({ key: objective.key, questKey: objective.questKey })),
  }
  const demands = buildDemands({ packs: regionNarrativePacks, quests: questSkeletons, manifest: contentRequirementManifest, itemCatalog: itemRewardCatalog })
  const body: Omit<TextOpenWorldCraftingEconomyInputContextV1, 'contextSelectionHash'> = {
    schema: 'storyforge.text-open-world-crafting-economy-input', version: 1, productInstanceKey: production.productionKey,
    gameplayRuleset, regionNarrativePacks, questSkeletons, contentRequirementManifest, itemRewardCatalog, ...demands,
  }
  await validateUpstream(body)
  const context = { ...body, contextSelectionHash: await hashProductProductionValueV2(body) }

  return context
}

export async function readTextOpenWorldCraftingEconomyInputContextV1(input: AssembleContextInput): Promise<string> {
  if (!input.scope || !Number.isSafeInteger(input.productProductionId) || !Number.isSafeInteger(input.productBuildId)) fail(new SfProjectCopyText("/source_c0b49ecc6b1fbd8757c9ccf2",'Context读取缺少scope/production/build selector'))
  return canonicalProductProductionJsonV2(await loadContext({ scope: input.scope, productionId: input.productProductionId!, buildId: input.productBuildId! }))
}

async function parseContext(value: string): Promise<TextOpenWorldCraftingEconomyInputContextV1> {
  let context: TextOpenWorldCraftingEconomyInputContextV1
  try { context = JSON.parse(value) as TextOpenWorldCraftingEconomyInputContextV1 } catch { return fail(new SfProjectCopyText("/source_a4a7993371d492fa2bcb3cbe",'Context JSON损坏')) }
  if (context.schema !== 'storyforge.text-open-world-crafting-economy-input' || context.version !== 1) fail(new SfProjectCopyText("/source_7ae0abd42dc46a8c697bbe5d",'Context身份无效'))
  const { contextSelectionHash, ...body } = context; await validateUpstream(body)
  if (!isSha256Hash(contextSelectionHash) || await hashProductProductionValueV2(body) !== contextSelectionHash) fail(new SfProjectCopyText("/source_efc339741d1d8f6fbff06ee7",'Context选择Hash不匹配'))

  return context
}

/** Current, read-only author projection of the registered Context. Local recipe
 * choices and global shop item numbers retain their distinct numbering. */
export const CRAFTING_ECONOMY_REPAIR_SECTIONS_V1 = ['contract', 'recipes', 'vendors', 'items', 'locations', 'requirements'] as const
export type CraftingEconomyRepairSectionV1 = typeof CRAFTING_ECONOMY_REPAIR_SECTIONS_V1[number]
export async function projectTextOpenWorldCraftingEconomyRepairCandidatesV1(input: {
  contextText: string
  section: CraftingEconomyRepairSectionV1
  locale?: LangCode
  page: number
  expectedContextSelectionHash?: string
}) {
  if (!CRAFTING_ECONOMY_REPAIR_SECTIONS_V1.includes(input.section)
    || !Number.isSafeInteger(input.page) || input.page < 0) fail(new SfProjectCopyText("/source_edc358e0ddc9f0ff26a8a614",'修订候选分类或页码无效'))
  const context = await parseContext(input.contextText)
  if (input.expectedContextSelectionHash !== undefined
    && input.expectedContextSelectionHash !== context.contextSelectionHash) fail(new SfProjectCopyText("/source_d7ddc9fddfc8d98bbfb42eab",'修订候选上下文已变化，请重新读取'))
  const sections: Record<CraftingEconomyRepairSectionV1, unknown[]> = {
    contract: [{ productInstanceKey: context.productInstanceKey, draftVersion: 1,
      gameplayRulesetHash: context.gameplayRuleset.gameplayRulesetHash, recipeCategories: RECIPE_CATEGORIES,
      recipeCount: context.recipeDemands.length, vendorCount: context.vendorDemands.length,
      itemCount: context.itemRewardCatalog.items.length,
      numbering: sfProductionInstructionText(input.locale, '/source_46f5ca08aaa51d983a8f7885', '配方地点、原料和产物编号属于各需求候选；商店库存编号属于全局物品目录。misc产物的配方类别为tool。') }],
    recipes: context.recipeDemands.map(({ candidateLocationKeys, candidateIngredientItemKeys, candidateOutputItemKeys, ...demand }) => ({
      ...demand,
      locations: candidateLocationKeys.map((locationKey, index) => ({ stationLocationNumber: index + 1, locationKey })),
      ingredients: candidateIngredientItemKeys.map((itemKey, index) => ({ ingredientItemNumber: index + 1, itemKey })),
      outputs: candidateOutputItemKeys.map((itemKey, index) => ({ outputItemNumber: index + 1, itemKey })),
    })),
    vendors: context.vendorDemands.map(({ candidateLocationKeys, ...demand }) => ({ ...demand,
      locations: candidateLocationKeys.map((locationKey, index) => ({ locationNumber: index + 1, locationKey })) })),
    items: context.itemRewardCatalog.items.map((item, index) => ({ inventoryItemNumber: index + 1, ...item,
      sourcePlan: context.itemRewardCatalog.itemSourcePlans?.find(plan => plan.itemKey === item.key) ?? null })),
    locations: context.regionNarrativePacks.packs.flatMap(pack => pack.locationPlans.map(location => ({ regionKey: pack.regionKey, ...location }))),
    requirements: context.contentRequirementManifest.requirements,
  }
  const rows = sections[input.section], pageSize = 5
  if (input.page >= Math.max(1, Math.ceil(rows.length / pageSize))) fail(new SfProjectCopyText("/source_9e0edc2185d681d4fc80e740",'修订候选页码超出范围'))
  return { contextSelectionHash: context.contextSelectionHash, section: input.section,
    page: input.page, pageSize, total: rows.length, rows: rows.slice(input.page * pageSize, (input.page + 1) * pageSize) }
}

function parseDraft(value: unknown, context: TextOpenWorldCraftingEconomyInputContextV1): CatalogDraftV1 {
  const root = record(value, 'draft')
  const authorBound = Object.prototype.hasOwnProperty.call(root, 'authorContextSelectionHash')
  if (authorBound && root.authorContextSelectionHash !== context.contextSelectionHash) fail(new SfProjectCopyText("/source_bc0434e1ed29425dd73f943b",'作者修订上下文已变化，请重新读取候选'))
  exactKeys(root, ['schema', 'version', 'recipes', 'vendors', ...(authorBound ? ['authorContextSelectionHash'] : [])], 'draft')
  if (root.schema !== 'storyforge.text-open-world-crafting-economy-draft' || root.version !== 1) fail(new SfProjectCopyText("/source_2e1053776524519cfa76c83f",'draft schema/version无效'))
  if (!Array.isArray(root.recipes) || root.recipes.length !== context.recipeDemands.length) fail(((sfDetailP020)=>new SfProjectCopyText("/source_8ef9fc1209efb47a38ffc6a0",`recipes必须与${sfDetailP020}项需求一一对应`,{p0:sfDetailP020}))(sfCopyParameter(context.recipeDemands.length)))
  const recipes = root.recipes.map((value, index) => {
    const row = record(value, `recipes[${index}]`)
    exactKeys(row, ['demandNumber', 'title', 'description', 'category', 'stationLocationNumber', 'ingredientItemNumber', 'outputItemNumber'], `recipes[${index}]`)
    const demandNumber = integer(row.demandNumber, `recipes[${index}].demandNumber`, 1, context.recipeDemands.length)
    const demand = context.recipeDemands[demandNumber - 1]!
    const ingredientItemNumber = integer(row.ingredientItemNumber, `recipes[${index}].ingredientItemNumber`, 1, demand.candidateIngredientItemKeys.length)
    const outputItemNumber = integer(row.outputItemNumber, `recipes[${index}].outputItemNumber`, 1, demand.candidateOutputItemKeys.length)
    const ingredientKey = demand.candidateIngredientItemKeys[ingredientItemNumber - 1]!
    const output = context.itemRewardCatalog.items.find(item => item.key === demand.candidateOutputItemKeys[outputItemNumber - 1])!
    const category = enumValue(row.category, RECIPE_CATEGORIES, `recipes[${index}].category`)
    const expectedCategory = output.kind === 'equipment' || output.kind === 'consumable' || output.kind === 'material'
      ? output.kind : 'tool'
    if (category !== expectedCategory) fail(((sfDetailP021)=>new SfProjectCopyText("/source_3954be3bb8d1d140d4a5f2ed",`配方category必须匹配产物种类:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(demand.sourceDemandKey)))
    if (ingredientKey === output.key) fail(((sfDetailP022)=>new SfProjectCopyText("/source_39eb10804dfe1ae37ce3d077",`配方不得把同一物品原样转换为自身:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(demand.sourceDemandKey)))
    return {
      demandNumber, title: text(row.title, `recipes[${index}].title`, 200), description: text(row.description, `recipes[${index}].description`),
      category,
      stationLocationNumber: integer(row.stationLocationNumber, `recipes[${index}].stationLocationNumber`, 1, demand.candidateLocationKeys.length),
      ingredientItemNumber,
      outputItemNumber,
    }
  })
  if (recipes.some((recipe, index) => recipe.demandNumber !== index + 1) || new Set(recipes.map(recipe => recipe.title.toLocaleLowerCase('zh-CN'))).size !== recipes.length) fail(new SfProjectCopyText("/source_942348d2c8acad13fc20ed7b",'recipes必须按序覆盖且标题不得重复'))
  if (!Array.isArray(root.vendors) || root.vendors.length !== context.vendorDemands.length) fail(((sfDetailP023)=>new SfProjectCopyText("/source_d7404c7c80a4a27933f2035e",`vendors必须与${sfDetailP023}项需求一一对应`,{p0:sfDetailP023}))(sfCopyParameter(context.vendorDemands.length)))
  const vendors = root.vendors.map((value, index) => {
    const row = record(value, `vendors[${index}]`)
    exactKeys(row, ['demandNumber', 'title', 'description', 'locationNumber', 'inventoryItemNumbers'], `vendors[${index}]`)
    const demandNumber = integer(row.demandNumber, `vendors[${index}].demandNumber`, 1, context.vendorDemands.length)
    const demand = context.vendorDemands[demandNumber - 1]!
    return {
      demandNumber, title: text(row.title, `vendors[${index}].title`, 200), description: text(row.description, `vendors[${index}].description`),
      locationNumber: integer(row.locationNumber, `vendors[${index}].locationNumber`, 1, demand.candidateLocationKeys.length),
      inventoryItemNumbers: integerArray(row.inventoryItemNumbers, `vendors[${index}].inventoryItemNumbers`, 12, context.itemRewardCatalog.items.length),
    }
  })
  if (vendors.some((vendor, index) => vendor.demandNumber !== index + 1) || new Set(vendors.map(vendor => vendor.title.toLocaleLowerCase('zh-CN'))).size !== vendors.length) fail(new SfProjectCopyText("/source_1d20f7f8af2f03e5fec63993",'vendors必须按序覆盖且标题不得重复'))
  vendors.forEach((vendor, index) => vendor.inventoryItemNumbers.forEach(number => {
    const item = context.itemRewardCatalog.items[number - 1]!
    if (item.critical || !item.sellable) fail(((sfDetailP024)=>new SfProjectCopyText("/source_64fee6c6de05d3cab8b26f0a",`商店不得出售关键或不可交易物品:${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(context.vendorDemands[index]!.sourceDemandKey)))
    if (hasTextOpenWorldExplicitItemSourcesV1(context.itemRewardCatalog)
      && !itemHasPlannedSourceV1(context.itemRewardCatalog, item.key, 'vendor', context.vendorDemands[index]!.sourceDemandKey)) {
      fail(((sfDetailP025)=>new SfProjectCopyText("/source_68867c144ee88962b85d7cd4",`商店不得增添未选择的物品来源:${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(item.key)))
    }
  }))
  return { recipes, vendors }
}

async function createArtifact(input: { context: TextOpenWorldCraftingEconomyInputContextV1; draft: CatalogDraftV1; createdAt: number }): Promise<TextOpenWorldCraftingEconomyCatalogV1> {
  const itemByKey = new Map(input.context.itemRewardCatalog.items.map(item => [item.key, item]))
  const recipes = input.draft.recipes.map((draft, index) => {
    const demand = input.context.recipeDemands[draft.demandNumber - 1]!
    const ingredient = itemByKey.get(demand.candidateIngredientItemKeys[draft.ingredientItemNumber - 1]!)!
    const output = itemByKey.get(demand.candidateOutputItemKeys[draft.outputItemNumber - 1]!)!
    const ingredientQuantity = Math.max(1, Math.ceil((output.baseValue * 5_000) / Math.max(1, ingredient.baseValue * 10_000)))
    return {
      key: `recipe.catalog.${String(index + 1).padStart(3, '0')}`, order: index + 1,
      sourceDemandKey: demand.sourceDemandKey, demandKind: demand.demandKind,
      title: draft.title, description: draft.description, category: draft.category,
      learnedByDefault: demand.demandKind === 'region-baseline', regionKey: demand.regionKey,
      stationLocationKeys: [demand.candidateLocationKeys[draft.stationLocationNumber - 1]!],
      ingredients: [{ itemKey: ingredient.key, quantity: ingredientQuantity }], outputs: [{ itemKey: output.key, quantity: 1 }],
      timeCostMinutes: draft.category === 'equipment' ? 60 : 30,
      fulfilledRequirementKeys: demand.requirementKey ? [demand.requirementKey] : [],
      runtimeBinding: {
        status: 'runtime-unbound' as const, requirementConditionKeys: [] as [], craftActionKey: null, learnActionKey: null,
        learnQuestKey: null, consumeEffectKeys: [] as [], outputEffectKeys: [] as [], presentationRefs: [] as [],
      },
    }
  })
  const ordinaryItems = input.context.itemRewardCatalog.items.filter(item => !item.critical && item.sellable)
  const vendors = input.draft.vendors.map((draft, index) => {
    const demand = input.context.vendorDemands[draft.demandNumber - 1]!
    const selected = draft.inventoryItemNumbers.map(number => input.context.itemRewardCatalog.items[number - 1]!)
    const inventory = hasTextOpenWorldExplicitItemSourcesV1(input.context.itemRewardCatalog) ? selected
      : [...selected, ...ordinaryItems].filter((item, position, all) => all.findIndex(candidate => candidate.key === item.key) === position)
    return {
      key: `vendor.catalog.${String(index + 1).padStart(3, '0')}`, order: index + 1,
      sourceDemandKey: demand.sourceDemandKey, demandKind: demand.demandKind,
      title: draft.title, description: draft.description, regionKey: demand.regionKey,
      locationKey: demand.candidateLocationKeys[draft.locationNumber - 1]!,
      buyPriceMultiplierBasisPoints: 10_000, sellPriceMultiplierBasisPoints: 5_000,
      buyCategories: ['equipment', 'consumable', 'material', 'misc'] as Array<'equipment' | 'consumable' | 'material' | 'misc'>,
      sellCategories: ['equipment', 'consumable', 'material', 'misc'] as Array<'equipment' | 'consumable' | 'material' | 'misc'>,
      inventoryEntries: inventory.map(item => ({
        itemKey: item.key, stockPolicy: item.kind === 'equipment' ? 'limited' as const : 'unlimited' as const,
        initialQuantity: item.kind === 'equipment' ? 1 : null,
      })),
      fulfilledRequirementKeys: demand.requirementKey ? [demand.requirementKey] : [],
      runtimeBinding: {
        status: 'runtime-unbound' as const, actorKey: null, actorRequirementKey: demand.actorRequirementKey,
        factionKey: null, availabilityConditionKeys: [] as [], buyActionKey: null, sellActionKey: null,
      },
    }
  })
  const itemFlows = input.context.itemRewardCatalog.items.map(item => {
    const sourceKinds: Array<'initial' | 'reward' | 'drop' | 'craft' | 'vendor'> = [...sourceKindsForItem(input.context.itemRewardCatalog, item.key)]
    if (recipes.some(recipe => recipe.outputs.some(output => output.itemKey === item.key))) sourceKinds.push('craft')
    if (vendors.some(vendor => vendor.inventoryEntries.some(entry => entry.itemKey === item.key))) sourceKinds.push('vendor')
    const sinkKinds: Array<'consume' | 'equip' | 'quest' | 'craft' | 'vendor-sale'> = []
    if (item.consumable) sinkKinds.push('consume')
    if (item.kind === 'equipment') sinkKinds.push('equip')
    if (item.critical || item.kind === 'quest') sinkKinds.push('quest')
    if (recipes.some(recipe => recipe.ingredients.some(ingredient => ingredient.itemKey === item.key))) sinkKinds.push('craft')
    if (item.sellable) sinkKinds.push('vendor-sale')
    return { itemKey: item.key, sourceKinds: [...new Set(sourceKinds)], sinkKinds: [...new Set(sinkKinds)] }
  })
  const recipeRequirements = input.context.contentRequirementManifest.requirements.filter(requirement => requirement.ownerTaskKey === 'p8.catalog.crafting-economy' && requirement.kind === 'recipe').map(requirement => requirement.key)
  const vendorRequirements = input.context.contentRequirementManifest.requirements.filter(requirement => requirement.ownerTaskKey === 'p8.catalog.crafting-economy' && requirement.kind === 'vendor').map(requirement => requirement.key)
  const ingredientItemKeys = [...new Set(recipes.flatMap(recipe => recipe.ingredients.map(ingredient => ingredient.itemKey)))]
  const outputItemKeys = [...new Set(recipes.flatMap(recipe => recipe.outputs.map(output => output.itemKey)))]
  const riskFreeArbitrageRecipeKeys = recipes.filter(recipe => {
    const inputCost = recipe.ingredients.reduce((sum, ingredient) => sum + itemByKey.get(ingredient.itemKey)!.baseValue * ingredient.quantity * 10_000, 0)
    const outputProceeds = recipe.outputs.reduce((sum, output) => sum + itemByKey.get(output.itemKey)!.baseValue * output.quantity * 5_000, 0)
    return outputProceeds > inputCost
  }).map(recipe => recipe.key)
  const body: Omit<TextOpenWorldCraftingEconomyCatalogV1, 'craftingEconomyCatalogHash'> = {
    schema: 'storyforge.text-open-world-crafting-economy-catalog', version: 1, productType: 'text-open-world',
    productInstanceKey: input.context.productInstanceKey,
    gameplayRulesetHash: input.context.gameplayRuleset.gameplayRulesetHash,
    regionNarrativePacksHash: input.context.regionNarrativePacks.regionNarrativePacksHash,
    questSkeletonsHash: input.context.questSkeletons.questSkeletonsHash,
    contentRequirementManifestHash: input.context.contentRequirementManifest.contentRequirementManifestHash,
    itemRewardCatalogHash: input.context.itemRewardCatalog.itemRewardCatalogHash,
    currency: input.context.gameplayRuleset.economy.currency,
    craftingRules: input.context.gameplayRuleset.crafting, economyRules: input.context.gameplayRuleset.economy,
    recipes, vendors, itemFlows,
    coverage: {
      requiredRecipeRequirementKeys: recipeRequirements,
      coveredRecipeRequirementKeys: [...new Set(recipes.flatMap(recipe => recipe.fulfilledRequirementKeys))],
      requiredVendorRequirementKeys: vendorRequirements,
      coveredVendorRequirementKeys: [...new Set(vendors.flatMap(vendor => vendor.fulfilledRequirementKeys))],
      requiredRegionKeys: input.context.regionNarrativePacks.packs.map(pack => pack.regionKey),
      regionsWithRecipe: [...new Set(recipes.map(recipe => recipe.regionKey))],
      regionsWithVendor: [...new Set(vendors.map(vendor => vendor.regionKey))],
      ingredientItemKeys,
      sourcedIngredientItemKeys: ingredientItemKeys.filter(key => itemFlows.find(flow => flow.itemKey === key)!.sourceKinds.some(kind => kind !== 'craft')),
      outputItemKeys,
      sinkedOutputItemKeys: outputItemKeys.filter(key => itemFlows.find(flow => flow.itemKey === key)!.sinkKinds.length > 0),
      riskFreeArbitrageRecipeKeys: riskFreeArbitrageRecipeKeys as [], uncoveredDemandKeys: [],
    },
    governance: {
      singleCurrency: true, guaranteedCrafting: true, recipeKnowledgeRequired: true,
      ordinaryStockUnlimited: true, specialStockLimited: true,
      quantityAndPriceOwner: 'deterministic-compiler', semanticSelectionOwner: 'model-validated',
      everyIngredientSourced: true, everyOutputHasSink: true, noRiskFreeArbitrage: true,
      allRuntimeBindingsUnbound: true, craftingEconomyModulesReady: false,
    },
    basisHash: await hashProductProductionValueV2({
      rulesetHash: input.context.gameplayRuleset.gameplayRulesetHash,
      manifestHash: input.context.contentRequirementManifest.contentRequirementManifestHash,
      itemCatalogHash: input.context.itemRewardCatalog.itemRewardCatalogHash,
      contextSelectionHash: input.context.contextSelectionHash,
      recipeDemandKeys: input.context.recipeDemands.map(demand => demand.sourceDemandKey),
      vendorDemandKeys: input.context.vendorDemands.map(demand => demand.sourceDemandKey),
    }),
    createdAt: input.createdAt,
  }
  if (!same(body.coverage.requiredRecipeRequirementKeys, body.coverage.coveredRecipeRequirementKeys)
    || !same(body.coverage.requiredVendorRequirementKeys, body.coverage.coveredVendorRequirementKeys)
    || !same(body.coverage.requiredRegionKeys, body.coverage.regionsWithRecipe)
    || !same(body.coverage.requiredRegionKeys, body.coverage.regionsWithVendor)
    || !same(body.coverage.ingredientItemKeys, body.coverage.sourcedIngredientItemKeys)
    || !same(body.coverage.outputItemKeys, body.coverage.sinkedOutputItemKeys)
    || riskFreeArbitrageRecipeKeys.length) fail(new SfProjectCopyText("/source_067068acf1b812d563250fa2",'配方/商店需求、地区覆盖、来源/消耗或无风险套利没有闭合'))
  const result = { ...body, craftingEconomyCatalogHash: await hashProductProductionValueV2(body) }
  assertTextOpenWorldItemSourceClosureV1({ catalog: input.context.itemRewardCatalog, economy: result })
  return result
}

function draftFromArtifact(artifact: TextOpenWorldCraftingEconomyCatalogV1, context: TextOpenWorldCraftingEconomyInputContextV1): unknown {
  return {
    schema: 'storyforge.text-open-world-crafting-economy-draft', version: 1,
    recipes: artifact.recipes.map(recipe => {
      const demand = context.recipeDemands[recipe.order - 1]!
      return {
        demandNumber: recipe.order, title: recipe.title, description: recipe.description, category: recipe.category,
        stationLocationNumber: demand.candidateLocationKeys.indexOf(recipe.stationLocationKeys[0]!) + 1,
        ingredientItemNumber: demand.candidateIngredientItemKeys.indexOf(recipe.ingredients[0]!.itemKey) + 1,
        outputItemNumber: demand.candidateOutputItemKeys.indexOf(recipe.outputs[0]!.itemKey) + 1,
      }
    }),
    vendors: artifact.vendors.map(vendor => {
      const demand = context.vendorDemands[vendor.order - 1]!
      return {
        demandNumber: vendor.order, title: vendor.title, description: vendor.description,
        locationNumber: demand.candidateLocationKeys.indexOf(vendor.locationKey) + 1,
        // Preserve every possible model-selected prefix (at most 12 items).
        // The compiler appends the remaining ordinary stock in catalog order.
        inventoryItemNumbers: vendor.inventoryEntries.slice(0, 12)
          .map(entry => context.itemRewardCatalog.items.findIndex(item => item.key === entry.itemKey) + 1)
          .filter(number => number > 0),
      }
    }),
  }
}

export async function validateTextOpenWorldCraftingEconomyCatalogV1(input: {
  artifact: TextOpenWorldCraftingEconomyCatalogV1
  context: TextOpenWorldCraftingEconomyInputContextV1
}): Promise<TextOpenWorldCraftingEconomyCatalogV1> {
  if (input.artifact.schema !== 'storyforge.text-open-world-crafting-economy-catalog' || input.artifact.version !== 1
    || !isSha256Hash(input.artifact.craftingEconomyCatalogHash)) fail(new SfProjectCopyText("/source_ac1f4669a2bbbdd81397b24d",'CraftingEconomyCatalog身份或Hash字段无效'))
  integer(input.artifact.createdAt, 'createdAt', 0, Number.MAX_SAFE_INTEGER)
  const context = await parseContext(canonicalProductProductionJsonV2(input.context))
  const draft = parseDraft(draftFromArtifact(input.artifact, context), context)
  const rebuilt = await createArtifact({ context, draft, createdAt: input.artifact.createdAt })
  if (canonicalProductProductionJsonV2(rebuilt) !== canonicalProductProductionJsonV2(input.artifact)) fail(new SfProjectCopyText("/source_e3ee79171b6cc1d2edd99ef4",'配方、商店、价格、来源/消耗或运行绑定被篡改'))
  return structuredClone(input.artifact)
}

export async function projectTextOpenWorldCraftingEconomyCatalogAuthorEditableDraftV1(input: {
  artifact: TextOpenWorldCraftingEconomyCatalogV1
  context: TextOpenWorldCraftingEconomyInputContextV1 | string
}): Promise<unknown> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const artifact = await validateTextOpenWorldCraftingEconomyCatalogV1({ artifact: input.artifact, context })
  return structuredClone(draftFromArtifact(artifact, context))
}

export async function rebuildTextOpenWorldCraftingEconomyCatalogFromAuthorEditableDraftV1(input: {
  baseArtifact: TextOpenWorldCraftingEconomyCatalogV1
  context: TextOpenWorldCraftingEconomyInputContextV1 | string
  draft: unknown
}): Promise<TextOpenWorldCraftingEconomyCatalogV1> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const baseArtifact = await validateTextOpenWorldCraftingEconomyCatalogV1({ artifact: input.baseArtifact, context })
  const artifact = await createArtifact({
    context,
    draft: parseDraft(input.draft, context),
    createdAt: baseArtifact.createdAt,
  })
  return validateTextOpenWorldCraftingEconomyCatalogV1({ artifact, context })
}

function systemPrompt(context: TextOpenWorldCraftingEconomyInputContextV1, locale?: LangCode): string {
  return [
    sfProductionInstructionText(locale, "/source_fd62619269feef5784ff3da9", '你是StoryForge文字开放世界Crafting与Economy Catalog Designer。你只设计符合地区与任务语境的配方/商店语义，并从代码提供的候选地点和物品中选择；代码负责稳定键、数量、价格、库存、来源/消耗闭环、反套利与运行绑定。'),
    ((sfInstructionP0,sfInstructionP1) => sfProductionInstructionText(locale, "/source_9a90cd6bae0e5527df43e4c6", `recipes共${sfInstructionP0}项、vendors共${sfInstructionP1}项，必须按demandNumber顺序精确覆盖。候选编号均从1开始，不得越界。`, {p0:sfInstructionP0,p1:sfInstructionP1}))(`${(context.recipeDemands.length)}`,`${(context.vendorDemands.length)}`),
    hasTextOpenWorldExplicitItemSourcesV1(context.itemRewardCatalog)
      ? sfProductionInstructionText(locale, "/source_8ff8fbf7fda348c6145b1d66", 'recipe的category必须匹配所选产物种类（misc对应tool），原料和产物不得是同一物品。配方必须使用已冻结的唯一产物候选；原料须有独立来源。商店inventoryItemNumbers必须精确覆盖itemSourcePlans中kind=vendor且sourceKey等于本店sourceDemandKey的1到12项商品，不得增减或补发制作专属产物。不得输出价格、数量、角色Key、Action、Effect、Condition、QuestKey、运行绑定或媒资。')
      : sfProductionInstructionText(locale, "/source_6b7e268c6c201d0b6a0fc80f", 'recipe的category必须匹配所选产物种类（misc对应tool），原料和产物不得是同一物品。商店inventoryItemNumbers选择1到12项非关键物品；代码会补齐普通货物。不得输出价格、数量、角色Key、Action、Effect、Condition、QuestKey、运行绑定或媒资。'),
    sfProductionInstructionText(locale, "/source_0012c3f653d9164410da96cd", '只输出字段精确的JSON：'),
    '{"schema":"storyforge.text-open-world-crafting-economy-draft","version":1,"recipes":[{"demandNumber":1,"title":"...","description":"...","category":"consumable","stationLocationNumber":1,"ingredientItemNumber":1,"outputItemNumber":1}],"vendors":[{"demandNumber":1,"title":"...","description":"...","locationNumber":1,"inventoryItemNumbers":[1]}]}',
  ].join('\n')
}

async function defaultModelRunner(input: Parameters<TextOpenWorldCraftingEconomyModelRunnerV1>[0]): Promise<TextOpenWorldCraftingEconomyModelExecutionV1> {
  const result: ChatResult = {}
  const response = await runConfiguredProductionTextV1({
    projectId: input.projectId, requirementKey: input.requirementKey,
    expectedCapabilityHash: input.expectedCapabilityHash, category: input.category,
    messages: [{ role: 'system', content: input.system }, { role: 'user', content: ((sfInstructionP02) => sfProductionInstructionText(input.instructionLocale, "/source_61dfedf147cda5722ae176d4", `以下是已登记并验签的配方经济目录输入：\n<crafting-economy-input>\n${sfInstructionP02}\n</crafting-economy-input>`, {p0:sfInstructionP02}))(`${(input.contextText)}`) }],
    maximumOutputTokens: input.maximumOutputTokens, signal: input.signal, result, responseFormat: 'json_object',
  })
  return { output: response.output, bindingReceipt: response.bindingReceipt, usage: result.usage ?? null }
}

export function createTextOpenWorldCraftingEconomyCatalogExecutorV1(options: {
  runModel?: TextOpenWorldCraftingEconomyModelRunnerV1
  now?: () => number
} = {}): ProductProductionTaskExecutorV1 {
  const runModel = options.runModel ?? defaultModelRunner; const now = options.now ?? Date.now
  return async execution => {
    execution = captureTextOpenWorldTaskExecutionInputV1(execution)
    await assertTextOpenWorldBuildNewWorkV1({ scope: execution.scope, productionId: execution.productionId,
      buildId: execution.buildId, operation: '执行新的文字开放世界制作任务' })
    if (execution.signal.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
    if (execution.task.taskKey !== 'p8.catalog.crafting-economy' || execution.task.skillId !== SKILL_ID || execution.task.executionMode !== 'model') fail(new SfProjectCopyText("/source_f183cb31dabe2b744667214c",'executor只接受P8 Crafting/Economy任务'))
    if (canonicalProductProductionJsonV2(execution.task.outputArtifactKeys) !== canonicalProductProductionJsonV2(['text-open-world.crafting-economy-catalog'])) fail(new SfProjectCopyText("/source_54d189a25b5e938718d38914",'Crafting/Economy输出Artifact集合不精确'))
    if (execution.task.capabilityRequirementKeys.length !== 1) fail(new SfProjectCopyText("/source_b4c7fb0fd5ba39ae5f106395",'Crafting/Economy需要唯一文本capability binding'))
    const requirementKey = execution.task.capabilityRequirementKeys[0]!; const binding = execution.capabilityBindings.find(item => item.requirementKey === requirementKey)
    if (!binding) fail(new SfProjectCopyText("/source_d040da3f0043cd14dbec3b15",'Crafting/Economy缺少文本capability binding'))
    const context = await parseContext(execution.contextText); const prompt = systemPrompt(context, execution.instructionLocale); const startedAt = performance.now()
    const response = await runModel({
      instructionLocale: execution.instructionLocale,
      projectId: execution.scope.projectId, requirementKey, expectedCapabilityHash: binding.bindingHash,
      category: SKILL_ID,
      system: prompt, contextText: execution.contextText,
      maximumOutputTokens: Math.max(1, Math.min(32_000, execution.task.budgetReservation.outputTokens)), signal: execution.signal,
    })
    if (response.bindingReceipt.capabilityHash !== binding.bindingHash) fail(new SfProjectCopyText("/source_246980318a20a218c0b88ab1",'执行时文本capability与Plan binding不一致'))
    const draft = parseDraft(parseProductionModelJsonObjectV1(response.output, 'text-open-world-crafting-economy'), context)
    const artifact = await validateTextOpenWorldCraftingEconomyCatalogV1({
      artifact: await createArtifact({ context, draft, createdAt: integer(now(), 'createdAt', 0, Number.MAX_SAFE_INTEGER) }), context,
    })
    return {
      artifacts: [{
        artifactKey: 'text-open-world.crafting-economy-catalog', kind: 'text-open-world.crafting-economy-catalog', payload: artifact,
        quality: { recipeRequirementsCovered: true, vendorRequirementsCovered: true, everyIngredientSourced: true, everyOutputSinked: true, noRiskFreeArbitrage: true, runtimeBindingsUnbound: true },
        rights: { contentRequirementManifestHash: context.contentRequirementManifest.contentRequirementManifestHash },
      }],
      passedGateIds: [...execution.task.acceptanceGateIds],
      usage: {
        modelCalls: 1, inputTokens: response.usage?.inputTokens ?? estimateTokens(execution.contextText + prompt),
        outputTokens: response.usage?.outputTokens ?? estimateTokens(response.output), mediaCalls: 0, costUsd: null,
        durationMs: Math.max(0, Math.round(performance.now() - startedAt)), storageBytes: 0,
      },
    } satisfies ProductProductionTaskExecutionResultV1
  }
}
