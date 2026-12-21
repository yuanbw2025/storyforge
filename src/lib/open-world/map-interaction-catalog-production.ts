import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import type { LangCode } from "../../i18n/catalog"
import { formatProjectCopyText as sfProductionInstructionText } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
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
  TextOpenWorldLocationFunctionV1,
  TextOpenWorldMapInteractionCatalogV1,
  TextOpenWorldQuestSkeletonsV1,
  TextOpenWorldRegionNarrativePacksV1,
  TextOpenWorldRegionSkeletonV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope } from '../workspace/scope'

const SKILL_ID = 'text-open-world.production.map-interaction-catalog.v1'
type InteractionKindV1 = 'observe' | 'investigate' | 'explore' | 'service' | 'crafting'

interface QuestConsumerProjectionV1 {
  productInstanceKey: string
  questSkeletonsHash: string
  quests: Array<{
    key: string
    type: 'mainline' | 'significant' | 'ordinary' | 'template'
    regionKeys: string[]
    locationKeys: string[]
    arrivalAloneNeverStarts: true
  }>
  objectives: Array<{ key: string; questKey: string }>
}

interface InteractionDemandV1 {
  demandNumber: number
  sourceDemandKey: string
  requirementKey: string
  sourceReservationKey: string | null
  title: string
  description: string
  requestedTraits: string[]
  criticality: 'ordinary' | 'important' | 'protected'
  candidateLocationKeys: string[]
  candidateKinds: InteractionKindV1[]
  questConsumerKeys: string[]
}

export interface TextOpenWorldMapInteractionInputContextV1 {
  schema: 'storyforge.text-open-world-map-interaction-input'
  version: 1
  productInstanceKey: string
  regionSkeleton: TextOpenWorldRegionSkeletonV1
  regionNarrativePacks: TextOpenWorldRegionNarrativePacksV1
  questSkeletons: QuestConsumerProjectionV1
  contentRequirementManifest: TextOpenWorldContentRequirementManifestV1
  interactionDemands: InteractionDemandV1[]
  contextSelectionHash: string
}

export interface TextOpenWorldMapInteractionModelExecutionV1 {
  output: string
  bindingReceipt: ProviderBindingReceiptV1
  usage: { inputTokens: number; outputTokens: number } | null
}

export type TextOpenWorldMapInteractionModelRunnerV1 = (input: {
  instructionLocale?: LangCode
  projectId: number
  requirementKey: string
  expectedCapabilityHash: string
  category: string
  system: string
  contextText: string
  maximumOutputTokens: number
  signal: AbortSignal
}) => Promise<TextOpenWorldMapInteractionModelExecutionV1>

interface CatalogDraftV1 {
  interactions: Array<{
    demandNumber: number
    title: string
    description: string
    playerPrompt: string
    kind: InteractionKindV1
    locationNumber: number
  }>
}

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_794b528a2eb855bafc60ef63", `[text-open-world-map-interaction] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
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
function unique(rows: ProductBuildArtifactRecordV1[], key: string): ProductBuildArtifactRecordV1 {
  const matched = rows.filter(row => row.artifactKey === key && (row.status === 'accepted' || row.status === 'carried-forward'))
  if (matched.length !== 1) fail(((sfDetailP07)=>new SfProjectCopyText("/source_be48d5009907a9769ab3c7c9",`需要唯一已验收Artifact:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(key)))
  return matched[0]!
}
function artifact<T>(row: ProductBuildArtifactRecordV1, key: string): T {
  if (row.artifactKey !== key || row.kind !== key) fail(((sfDetailP08)=>new SfProjectCopyText("/source_5e8ef2e4a10523dc4e014d32",`Artifact身份错误:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(key)))
  try { return JSON.parse(row.payloadJson) as T } catch { return fail(((sfDetailP09)=>new SfProjectCopyText("/source_e00cbb72251a1e215b2ff871",`Artifact JSON损坏:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(key))) }
}
async function assertOwnHash(value: Record<string, unknown>, hashKey: string, label: string | SfProjectCopyFragment): Promise<void> {
  const ownHash = value[hashKey]
  if (!isSha256Hash(ownHash)) fail(((sfDetailP010)=>new SfProjectCopyText("/source_c933927cb7ea114e38c0c600",`${sfDetailP010} Hash字段无效`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  const body = { ...value }; delete body[hashKey]
  if (await hashProductProductionValueV2(body) !== ownHash) fail(((sfDetailP011)=>new SfProjectCopyText("/source_c50946ff4b2b5f961eb74149",`${sfDetailP011} Hash不匹配`,{p0:sfDetailP011}))(sfCopyParameter(label)))
}
function same(left: string[], right: string[]): boolean {
  return canonicalProductProductionJsonV2([...left].sort()) === canonicalProductProductionJsonV2([...right].sort())
}

function questForObjective(quests: QuestConsumerProjectionV1, objectiveKey: string) {
  const objective = quests.objectives.find(item => item.key === objectiveKey) ?? fail(((sfDetailP012)=>new SfProjectCopyText("/source_6cce73f63bfeb425d62e7967",`未知Objective:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(objectiveKey)))
  return quests.quests.find(item => item.key === objective.questKey) ?? fail(((sfDetailP013)=>new SfProjectCopyText("/source_16122142ab4ab087a45d95c3",`Objective缺少Quest:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(objectiveKey)))
}

function candidateKinds(functions: TextOpenWorldLocationFunctionV1[]): InteractionKindV1[] {
  const result: InteractionKindV1[] = ['observe', 'explore']
  if (functions.includes('narrative') || functions.includes('exploration')) result.push('investigate')
  if (functions.includes('service')) result.push('service')
  if (functions.includes('crafting')) result.push('crafting')
  return [...new Set(result)]
}

function buildDemands(input: {
  regionSkeleton: TextOpenWorldRegionSkeletonV1
  packs: TextOpenWorldRegionNarrativePacksV1
  quests: QuestConsumerProjectionV1
  manifest: TextOpenWorldContentRequirementManifestV1
}): InteractionDemandV1[] {
  const demands: InteractionDemandV1[] = []
  input.manifest.requirements.filter(requirement => requirement.ownerTaskKey === 'p8.catalog.map-interactions').forEach(requirement => {
    if (requirement.kind !== 'location-interaction' || requirement.binding.status !== 'catalog-unbound'
      || requirement.binding.definitionKeys.length) fail(((sfDetailP014)=>new SfProjectCopyText("/source_d534ce7651d3632ba806585e",`地图交互目录收到非法需求:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(requirement.key)))
    const plan = input.packs.packs.flatMap(pack => pack.locationPlans).find(item => item.key === requirement.sourceReservationKey)
    const objectiveKeys = requirement.consumerRefs.filter(ref => ref.kind === 'quest-objective').map(ref => ref.consumerKey)
    const quests = objectiveKeys.map(key => questForObjective(input.quests, key))
    const candidateLocationKeys = plan ? [plan.locationKey]
      : [...new Set(quests.flatMap(quest => quest.locationKeys))]
    const fallbackLocations = candidateLocationKeys.length ? candidateLocationKeys : input.regionSkeleton.locations.map(location => location.key)
    for (let index = 0; index < requirement.minimumCount; index += 1) {
      const allFunctions = [...new Set(fallbackLocations.flatMap(key => input.regionSkeleton.locations.find(location => location.key === key)!.functions))]
      demands.push({
        demandNumber: demands.length + 1,
        sourceDemandKey: `${requirement.key}.${String(index + 1).padStart(3, '0')}`,
        requirementKey: requirement.key, sourceReservationKey: requirement.sourceReservationKey,
        title: requirement.minimumCount === 1 ? requirement.title : `${requirement.title} ${index + 1}`,
        description: requirement.description, requestedTraits: requirement.requestedTraits,
        criticality: requirement.criticality, candidateLocationKeys: fallbackLocations,
        candidateKinds: candidateKinds(allFunctions), questConsumerKeys: quests.map(quest => quest.key),
      })
    }
  })
  if (demands.length > 120) fail(new SfProjectCopyText("/source_0ba83d9dec495263d948b044",'地图交互需求超过单Build首版上限120'))
  return demands
}

function unreachableLocations(regionSkeleton: TextOpenWorldRegionSkeletonV1): string[] {
  const adjacency = new Map(regionSkeleton.locations.map(location => [location.key, new Set<string>()]))
  regionSkeleton.edges.forEach(edge => {
    adjacency.get(edge.fromLocationKey)?.add(edge.toLocationKey)
    if (edge.bidirectional) adjacency.get(edge.toLocationKey)?.add(edge.fromLocationKey)
  })
  const visited = new Set<string>(); const pending = [regionSkeleton.initialLocationKey]
  while (pending.length) {
    const key = pending.shift()!
    if (visited.has(key)) continue
    visited.add(key); adjacency.get(key)?.forEach(next => { if (!visited.has(next)) pending.push(next) })
  }
  return regionSkeleton.locations.map(location => location.key).filter(key => !visited.has(key))
}

async function validateUpstream(context: Omit<TextOpenWorldMapInteractionInputContextV1, 'contextSelectionHash'>): Promise<void> {
  const { regionSkeleton, regionNarrativePacks, questSkeletons, contentRequirementManifest } = context
  for (const [value, hashKey, label] of [
    [regionSkeleton, 'regionSkeletonHash', 'RegionSkeleton'],
    [regionNarrativePacks, 'regionNarrativePacksHash', 'RegionNarrativePacks'],
    [contentRequirementManifest, 'contentRequirementManifestHash', 'Manifest'],
  ] as const) await assertOwnHash(value as unknown as Record<string, unknown>, hashKey, label)
  if ([regionSkeleton, regionNarrativePacks, questSkeletons, contentRequirementManifest]
    .some(value => value.productInstanceKey !== context.productInstanceKey)
    || regionNarrativePacks.regionSkeletonHash !== regionSkeleton.regionSkeletonHash
    || contentRequirementManifest.regionNarrativePacksHash !== regionNarrativePacks.regionNarrativePacksHash
    || contentRequirementManifest.questSkeletonsHash !== questSkeletons.questSkeletonsHash
    || regionSkeleton.governance.arrivalStoryTrigger !== 'never-critical-location-only'
    || questSkeletons.quests.some(quest => !quest.arrivalAloneNeverStarts)
    || unreachableLocations(regionSkeleton).length) fail(new SfProjectCopyText("/source_e98432969d7533f73711855e",'Map Interaction上游身份、引用、连通或提前到达边界无效'))
  const demands = buildDemands({ regionSkeleton, packs: regionNarrativePacks, quests: questSkeletons, manifest: contentRequirementManifest })
  if (canonicalProductProductionJsonV2(demands) !== canonicalProductProductionJsonV2(context.interactionDemands)) fail(new SfProjectCopyText("/source_54002bfcc8db67f79e78aacc",'interactionDemands不是上游确定性投影'))
}

async function loadContext(input: { scope: WorkspaceScope; productionId: number; buildId: number }): Promise<TextOpenWorldMapInteractionInputContextV1> {
  const [production, build, rows] = await Promise.all([
    db.productProductions.get(input.productionId), db.productBuilds.get(input.buildId), readAcceptedBuildArtifacts({ scope: input.scope, buildId: input.buildId }),
  ])
  if (!production || production.productType !== 'text-open-world'
    || !await assertRecordInScope(input.scope, 'productProductions', production, { owner: 'work' })) fail(new SfProjectCopyText("/source_20b37e88b30e27589ed461bf",'Production不存在、跨Work或类型错误'))
  if (!build || build.productionId !== production.id
    || !await assertRecordInScope(input.scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_403d7d07be76a6a31efc5de6",'Build不属于当前Production/Work'))
  const keys = [
    'text-open-world.region-skeleton', 'text-open-world.region-narrative-packs',
    'text-open-world.quest-skeletons', 'text-open-world.content-requirement-manifest',
  ] as const
  const rowsByKey = Object.fromEntries(keys.map(key => [key, unique(rows, key)])) as Record<typeof keys[number], ProductBuildArtifactRecordV1>
  const regionSkeleton = artifact<TextOpenWorldRegionSkeletonV1>(rowsByKey[keys[0]], keys[0])
  const regionNarrativePacks = artifact<TextOpenWorldRegionNarrativePacksV1>(rowsByKey[keys[1]], keys[1])
  const fullQuestSkeletons = artifact<TextOpenWorldQuestSkeletonsV1>(rowsByKey[keys[2]], keys[2])
  const contentRequirementManifest = artifact<TextOpenWorldContentRequirementManifestV1>(rowsByKey[keys[3]], keys[3])
  const payloads = [regionSkeleton, regionNarrativePacks, fullQuestSkeletons, contentRequirementManifest]
  for (let index = 0; index < keys.length; index += 1) if (await hashProductProductionValueV2(payloads[index]) !== rowsByKey[keys[index]].contentHash) fail(((sfDetailP015)=>new SfProjectCopyText("/source_b9da61e79ac71dadf8662531",`Artifact行Hash不匹配:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(keys[index])))
  await assertOwnHash(fullQuestSkeletons as unknown as Record<string, unknown>, 'questSkeletonsHash', 'QuestSkeletons')
  const questSkeletons: QuestConsumerProjectionV1 = {
    productInstanceKey: fullQuestSkeletons.productInstanceKey, questSkeletonsHash: fullQuestSkeletons.questSkeletonsHash,
    quests: fullQuestSkeletons.quests.map(quest => ({
      key: quest.key, type: quest.type, regionKeys: quest.regionKeys, locationKeys: quest.locationKeys,
      arrivalAloneNeverStarts: quest.entryPlan.arrivalAloneNeverStarts,
    })),
    objectives: fullQuestSkeletons.objectives.map(objective => ({ key: objective.key, questKey: objective.questKey })),
  }
  const interactionDemands = buildDemands({ regionSkeleton, packs: regionNarrativePacks, quests: questSkeletons, manifest: contentRequirementManifest })
  const body: Omit<TextOpenWorldMapInteractionInputContextV1, 'contextSelectionHash'> = {
    schema: 'storyforge.text-open-world-map-interaction-input', version: 1, productInstanceKey: production.productionKey,
    regionSkeleton, regionNarrativePacks, questSkeletons, contentRequirementManifest, interactionDemands,
  }
  await validateUpstream(body)
  const context = { ...body, contextSelectionHash: await hashProductProductionValueV2(body) }

  return context
}

export async function readTextOpenWorldMapInteractionInputContextV1(input: AssembleContextInput): Promise<string> {
  if (!input.scope || !Number.isSafeInteger(input.productProductionId) || !Number.isSafeInteger(input.productBuildId)) fail(new SfProjectCopyText("/source_c0b49ecc6b1fbd8757c9ccf2",'Context读取缺少scope/production/build selector'))
  return canonicalProductProductionJsonV2(await loadContext({ scope: input.scope, productionId: input.productProductionId!, buildId: input.productBuildId! }))
}

async function parseContext(value: string): Promise<TextOpenWorldMapInteractionInputContextV1> {
  let context: TextOpenWorldMapInteractionInputContextV1
  try { context = JSON.parse(value) as TextOpenWorldMapInteractionInputContextV1 } catch { return fail(new SfProjectCopyText("/source_a4a7993371d492fa2bcb3cbe",'Context JSON损坏')) }
  if (context.schema !== 'storyforge.text-open-world-map-interaction-input' || context.version !== 1) fail(new SfProjectCopyText("/source_7ae0abd42dc46a8c697bbe5d",'Context身份无效'))
  const { contextSelectionHash, ...body } = context; await validateUpstream(body)
  if (!isSha256Hash(contextSelectionHash) || await hashProductProductionValueV2(body) !== contextSelectionHash) fail(new SfProjectCopyText("/source_efc339741d1d8f6fbff06ee7",'Context选择Hash不匹配'))

  return context
}

function parseDraft(value: unknown, context: TextOpenWorldMapInteractionInputContextV1): CatalogDraftV1 {
  const root = record(value, 'draft'); exactKeys(root, ['schema', 'version', 'interactions'], 'draft')
  if (root.schema !== 'storyforge.text-open-world-map-interaction-draft' || root.version !== 1) fail(new SfProjectCopyText("/source_2e1053776524519cfa76c83f",'draft schema/version无效'))
  if (!Array.isArray(root.interactions) || root.interactions.length !== context.interactionDemands.length) fail(((sfDetailP016)=>new SfProjectCopyText("/source_fa74080917a26d903eb52416",`interactions必须与${sfDetailP016}项需求一一对应`,{p0:sfDetailP016}))(sfCopyParameter(context.interactionDemands.length)))
  const interactions = root.interactions.map((value, index) => {
    const row = record(value, `interactions[${index}]`); exactKeys(row, ['demandNumber', 'title', 'description', 'playerPrompt', 'kind', 'locationNumber'], `interactions[${index}]`)
    const demandNumber = integer(row.demandNumber, `interactions[${index}].demandNumber`, 1, context.interactionDemands.length)
    const demand = context.interactionDemands[demandNumber - 1]!
    return {
      demandNumber, title: text(row.title, `interactions[${index}].title`, 200), description: text(row.description, `interactions[${index}].description`),
      playerPrompt: text(row.playerPrompt, `interactions[${index}].playerPrompt`, 300),
      kind: enumValue(row.kind, demand.candidateKinds, `interactions[${index}].kind`),
      locationNumber: integer(row.locationNumber, `interactions[${index}].locationNumber`, 1, demand.candidateLocationKeys.length),
    }
  })
  if (interactions.some((interaction, index) => interaction.demandNumber !== index + 1)
    || new Set(interactions.map(interaction => interaction.title.toLocaleLowerCase('zh-CN'))).size !== interactions.length) fail(new SfProjectCopyText("/source_06d286f9caba0cdc43f728cb",'interactions必须按序覆盖且标题不得重复'))
  return { interactions }
}

function mapLayout(regionSkeleton: TextOpenWorldRegionSkeletonV1): TextOpenWorldMapInteractionCatalogV1['mapLayout'] {
  const regionCount = regionSkeleton.regions.length
  const locationNodes = regionSkeleton.regions.flatMap((region, regionIndex) => {
    const locations = region.locationKeys.map(key => regionSkeleton.locations.find(location => location.key === key)!)
    const centerX = regionCount === 1 ? 500 : 100 + Math.round(regionIndex * 800 / (regionCount - 1))
    return locations.map((location, locationIndex) => ({
      locationKey: location.key,
      x: Math.max(40, Math.min(960, centerX + ((locationIndex % 3) - 1) * 55)),
      y: locations.length === 1 ? 350 : 90 + Math.round(locationIndex * 520 / (locations.length - 1)),
    }))
  })
  if (new Set(locationNodes.map(node => `${node.x}:${node.y}`)).size !== locationNodes.length) fail(new SfProjectCopyText("/source_c98af5377a12b8d83d338d12",'程序地图节点坐标发生重叠'))
  return { version: 1, coordinateSystem: 'normalized-1000', width: 1000, height: 700, source: 'deterministic-fallback', locationNodes }
}

async function createArtifact(input: { context: TextOpenWorldMapInteractionInputContextV1; draft: CatalogDraftV1; createdAt: number }): Promise<TextOpenWorldMapInteractionCatalogV1> {
  const interactions = input.draft.interactions.map((draft, index) => {
    const demand = input.context.interactionDemands[draft.demandNumber - 1]!
    const locationKey = demand.candidateLocationKeys[draft.locationNumber - 1]!
    const location = input.context.regionSkeleton.locations.find(item => item.key === locationKey)!
    return {
      key: `interaction.catalog.${String(index + 1).padStart(3, '0')}`, order: index + 1,
      sourceDemandKey: demand.sourceDemandKey, title: draft.title, description: draft.description, playerPrompt: draft.playerPrompt,
      kind: draft.kind, regionKey: location.regionKey, locationKey, requiredFunctions: location.functions,
      questConsumerKeys: demand.questConsumerKeys, fulfilledRequirementKeys: [demand.requirementKey],
      earlyArrivalSafe: true as const, startsQuestOnArrival: false as const,
      runtimeBinding: { status: 'runtime-unbound' as const, actionKey: null, sceneKey: null, conditionKeys: [] as [], effectKeys: [] as [], questKeys: [] as [] },
    }
  })
  const regions = input.context.regionSkeleton.regions.map(region => ({
    key: region.key, order: region.order, title: region.title, description: region.description, theme: region.theme,
    locationKeys: region.locationKeys, fastTravelPointKey: region.fastTravelPointKey,
    initialKnowledge: region.initialKnowledge, sourceRefs: region.sourceClaimKeys, presentationRefs: [] as [],
  }))
  const locations = input.context.regionSkeleton.locations.map(location => ({
    key: location.key, regionKey: location.regionKey, order: location.order, title: location.title,
    description: location.description, kind: location.kind, purpose: location.purpose, functions: location.functions,
    earlyArrivalDescription: location.earlyArrivalDescription, initialKnowledge: location.initialKnowledge,
    interactionKeys: interactions.filter(interaction => interaction.locationKey === location.key).map(interaction => interaction.key),
    sourceRefs: location.sourceClaimKeys, presentationRefs: [] as [],
  }))
  const edges = input.context.regionSkeleton.edges.map(edge => ({
    key: edge.key, fromLocationKey: edge.fromLocationKey, toLocationKey: edge.toLocationKey,
    bidirectional: true as const, travelMinutes: edge.travelMinutes, description: edge.description,
    riskProfile: edge.riskProfile, sourceRefs: edge.sourceClaimKeys,
    runtimeBinding: { status: 'runtime-unbound' as const, forwardActionKey: null, reverseActionKey: null, conditionKeys: [] as [], effectKeys: [] as [] },
  }))
  const fastTravelPoints = input.context.regionSkeleton.fastTravelPoints.map(point => ({
    key: point.key, regionKey: point.regionKey, locationKey: point.locationKey,
    unlockedByDefault: point.unlockedByDefault, unlockPolicy: point.unlockedByDefault ? 'initial' as const : 'first-visit' as const,
    canRespawn: true as const, runtimeBinding: { status: 'runtime-unbound' as const, unlockEffectKey: null },
  }))
  const interactionRequirements = input.context.contentRequirementManifest.requirements.filter(requirement => requirement.ownerTaskKey === 'p8.catalog.map-interactions' && requirement.kind === 'location-interaction').map(requirement => requirement.key)
  const protectedQuestKeys = input.context.questSkeletons.quests.filter(quest => quest.type === 'mainline' || quest.type === 'significant').map(quest => quest.key)
  const body: Omit<TextOpenWorldMapInteractionCatalogV1, 'mapInteractionCatalogHash'> = {
    schema: 'storyforge.text-open-world-map-interaction-catalog', version: 1, productType: 'text-open-world',
    productInstanceKey: input.context.productInstanceKey,
    regionSkeletonHash: input.context.regionSkeleton.regionSkeletonHash,
    regionNarrativePacksHash: input.context.regionNarrativePacks.regionNarrativePacksHash,
    questSkeletonsHash: input.context.questSkeletons.questSkeletonsHash,
    contentRequirementManifestHash: input.context.contentRequirementManifest.contentRequirementManifestHash,
    initialRegionKey: input.context.regionSkeleton.initialRegionKey, initialLocationKey: input.context.regionSkeleton.initialLocationKey,
    regions, locations, edges, fastTravelPoints, interactions, mapLayout: mapLayout(input.context.regionSkeleton),
    travelPolicy: {
      ordinaryTravelAdvancesWorldTime: true, ordinaryTravelMayBeInterrupted: false,
      fastTravelRequiresVisitedDestination: true, fastTravelAdvancesWorldTime: true, travelResourceConsumption: 'none',
    },
    coverage: {
      requiredRegionKeys: input.context.regionSkeleton.regions.map(region => region.key), coveredRegionKeys: regions.map(region => region.key),
      requiredLocationKeys: input.context.regionSkeleton.locations.map(location => location.key), coveredLocationKeys: locations.map(location => location.key),
      requiredEdgeKeys: input.context.regionSkeleton.edges.map(edge => edge.key), coveredEdgeKeys: edges.map(edge => edge.key),
      requiredFastTravelPointKeys: input.context.regionSkeleton.fastTravelPoints.map(point => point.key), coveredFastTravelPointKeys: fastTravelPoints.map(point => point.key),
      requiredLocationInteractionRequirementKeys: interactionRequirements,
      coveredLocationInteractionRequirementKeys: [...new Set(interactions.flatMap(interaction => interaction.fulfilledRequirementKeys))],
      protectedQuestKeys,
      protectedQuestKeysWithArrivalSafeInteractions: protectedQuestKeys.filter(questKey => interactions
        .filter(interaction => interaction.questConsumerKeys.includes(questKey))
        .every(interaction => interaction.earlyArrivalSafe && !interaction.startsQuestOnArrival)),
      unreachableLocationKeys: unreachableLocations(input.context.regionSkeleton) as [], uncoveredDemandKeys: [],
    },
    governance: {
      completeMapAtBuild: true, progressiveKnowledge: true, allLocationsConnected: true,
      everyRegionHasFastTravelPoint: true, arrivalNeverSoleCriticalTrigger: true, earlyArrivalAlwaysSafe: true,
      topologyOwner: 'deterministic-compiler', interactionSemanticsOwner: 'model-validated',
      allRuntimeBindingsUnbound: true, worldAndActionModulesReady: false,
    },
    basisHash: await hashProductProductionValueV2({
      regionSkeletonHash: input.context.regionSkeleton.regionSkeletonHash,
      manifestHash: input.context.contentRequirementManifest.contentRequirementManifestHash,
      contextSelectionHash: input.context.contextSelectionHash,
      demandKeys: input.context.interactionDemands.map(demand => demand.sourceDemandKey),
    }),
    createdAt: input.createdAt,
  }
  if (!same(body.coverage.requiredRegionKeys, body.coverage.coveredRegionKeys)
    || !same(body.coverage.requiredLocationKeys, body.coverage.coveredLocationKeys)
    || !same(body.coverage.requiredEdgeKeys, body.coverage.coveredEdgeKeys)
    || !same(body.coverage.requiredFastTravelPointKeys, body.coverage.coveredFastTravelPointKeys)
    || !same(body.coverage.requiredLocationInteractionRequirementKeys, body.coverage.coveredLocationInteractionRequirementKeys)
    || !same(body.coverage.protectedQuestKeys, body.coverage.protectedQuestKeysWithArrivalSafeInteractions)
    || body.coverage.unreachableLocationKeys.length
    || locations.some(location => !location.interactionKeys.length)) fail(new SfProjectCopyText("/source_8da1b0d562760c8c1de50804",'地图、地点交互、连通、快旅或提前到达保护没有闭合'))
  return { ...body, mapInteractionCatalogHash: await hashProductProductionValueV2(body) }
}

function draftFromArtifact(artifact: TextOpenWorldMapInteractionCatalogV1, context: TextOpenWorldMapInteractionInputContextV1): unknown {
  return {
    schema: 'storyforge.text-open-world-map-interaction-draft', version: 1,
    interactions: artifact.interactions.map(interaction => {
      const demand = context.interactionDemands[interaction.order - 1]!
      return {
        demandNumber: interaction.order, title: interaction.title, description: interaction.description,
        playerPrompt: interaction.playerPrompt, kind: interaction.kind,
        locationNumber: demand.candidateLocationKeys.indexOf(interaction.locationKey) + 1,
      }
    }),
  }
}

export async function validateTextOpenWorldMapInteractionCatalogV1(input: {
  artifact: TextOpenWorldMapInteractionCatalogV1
  context: TextOpenWorldMapInteractionInputContextV1
}): Promise<TextOpenWorldMapInteractionCatalogV1> {
  if (input.artifact.schema !== 'storyforge.text-open-world-map-interaction-catalog' || input.artifact.version !== 1
    || !isSha256Hash(input.artifact.mapInteractionCatalogHash)) fail(new SfProjectCopyText("/source_bd9a69fa2a5d9f06c3069763",'MapInteractionCatalog身份或Hash字段无效'))
  integer(input.artifact.createdAt, 'createdAt', 0, Number.MAX_SAFE_INTEGER)
  const context = await parseContext(canonicalProductProductionJsonV2(input.context))
  const draft = parseDraft(draftFromArtifact(input.artifact, context), context)
  const rebuilt = await createArtifact({ context, draft, createdAt: input.artifact.createdAt })
  if (canonicalProductProductionJsonV2(rebuilt) !== canonicalProductProductionJsonV2(input.artifact)) fail(new SfProjectCopyText("/source_2da4cf19c0978a27e23ad3b7",'拓扑、坐标、交互、旅行、快旅或提前到达保护被篡改'))
  return structuredClone(input.artifact)
}

export async function projectTextOpenWorldMapInteractionCatalogAuthorEditableDraftV1(input: {
  artifact: TextOpenWorldMapInteractionCatalogV1
  context: TextOpenWorldMapInteractionInputContextV1 | string
}): Promise<unknown> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const artifact = await validateTextOpenWorldMapInteractionCatalogV1({ artifact: input.artifact, context })
  return structuredClone(draftFromArtifact(artifact, context))
}

export async function rebuildTextOpenWorldMapInteractionCatalogFromAuthorEditableDraftV1(input: {
  baseArtifact: TextOpenWorldMapInteractionCatalogV1
  context: TextOpenWorldMapInteractionInputContextV1 | string
  draft: unknown
}): Promise<TextOpenWorldMapInteractionCatalogV1> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const baseArtifact = await validateTextOpenWorldMapInteractionCatalogV1({ artifact: input.baseArtifact, context })
  const artifact = await createArtifact({
    context,
    draft: parseDraft(input.draft, context),
    createdAt: baseArtifact.createdAt,
  })
  return validateTextOpenWorldMapInteractionCatalogV1({ artifact, context })
}

function systemPrompt(context: TextOpenWorldMapInteractionInputContextV1, locale?: LangCode): string {
  return [
    sfProductionInstructionText(locale, "/source_4f939f34208f181eb0ee1b3e", '你是StoryForge文字开放世界Map Interaction Catalog Designer。地图拓扑、地点、道路、旅行、快旅、SVG坐标、提前到达和任务触发安全全部由代码冻结；你只把每项需求写成与地点生活和任务语境一致的可点击交互。'),
    ((sfInstructionP0) => sfProductionInstructionText(locale, "/source_299451a220ff0daaed4bc0a4", `interactions共${sfInstructionP0}项，必须按demandNumber顺序精确覆盖。kind和locationNumber只能从每项candidateKinds/candidateLocationKeys编号中选择。`, {p0:sfInstructionP0}))(`${(context.interactionDemands.length)}`),
    sfProductionInstructionText(locale, "/source_4e98d33ccd8df347b9f146e1", 'playerPrompt写成玩家界面可直接点击或理解的短动作。不得新增地区/地点/道路，不得声明到达自动接取/推进任务，不得输出Action、Effect、Condition、Scene、QuestKey、坐标或媒资引用。'),
    sfProductionInstructionText(locale, "/source_0012c3f653d9164410da96cd", '只输出字段精确的JSON：'),
    '{"schema":"storyforge.text-open-world-map-interaction-draft","version":1,"interactions":[{"demandNumber":1,"title":"...","description":"...","playerPrompt":"...","kind":"explore","locationNumber":1}]}',
  ].join('\n')
}

async function defaultModelRunner(input: Parameters<TextOpenWorldMapInteractionModelRunnerV1>[0]): Promise<TextOpenWorldMapInteractionModelExecutionV1> {
  const result: ChatResult = {}
  const response = await runConfiguredProductionTextV1({
    projectId: input.projectId, requirementKey: input.requirementKey,
    expectedCapabilityHash: input.expectedCapabilityHash, category: input.category,
    messages: [{ role: 'system', content: input.system }, { role: 'user', content: ((sfInstructionP02) => sfProductionInstructionText(input.instructionLocale, "/source_8469552b963db0c0d080c388", `以下是已登记并验签的地图交互目录输入：\n<map-interaction-input>\n${sfInstructionP02}\n</map-interaction-input>`, {p0:sfInstructionP02}))(`${(input.contextText)}`) }],
    maximumOutputTokens: input.maximumOutputTokens, signal: input.signal, result, responseFormat: 'json_object',
  })
  return { output: response.output, bindingReceipt: response.bindingReceipt, usage: result.usage ?? null }
}

export function createTextOpenWorldMapInteractionCatalogExecutorV1(options: {
  runModel?: TextOpenWorldMapInteractionModelRunnerV1
  now?: () => number
} = {}): ProductProductionTaskExecutorV1 {
  const runModel = options.runModel ?? defaultModelRunner; const now = options.now ?? Date.now
  return async execution => {
    execution = captureTextOpenWorldTaskExecutionInputV1(execution)
    await assertTextOpenWorldBuildNewWorkV1({ scope: execution.scope, productionId: execution.productionId,
      buildId: execution.buildId, operation: '执行新的文字开放世界制作任务' })
    if (execution.signal.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
    if (execution.task.taskKey !== 'p8.catalog.map-interactions' || execution.task.skillId !== SKILL_ID || execution.task.executionMode !== 'model') fail(new SfProjectCopyText("/source_463bdaf1a796b61a441185c9",'executor只接受P8 Map Interaction任务'))
    if (canonicalProductProductionJsonV2(execution.task.outputArtifactKeys) !== canonicalProductProductionJsonV2(['text-open-world.map-interaction-catalog'])) fail(new SfProjectCopyText("/source_0e4a22ccd1aee2e90591b83a",'Map Interaction输出Artifact集合不精确'))
    if (execution.task.capabilityRequirementKeys.length !== 1) fail(new SfProjectCopyText("/source_951a9e4b6a33ead22becd5a9",'Map Interaction需要唯一文本capability binding'))
    const requirementKey = execution.task.capabilityRequirementKeys[0]!; const binding = execution.capabilityBindings.find(item => item.requirementKey === requirementKey)
    if (!binding) fail(new SfProjectCopyText("/source_b3ce51b1e153fbf79b792219",'Map Interaction缺少文本capability binding'))
    const context = await parseContext(execution.contextText); const prompt = systemPrompt(context, execution.instructionLocale); const startedAt = performance.now()
    const response = await runModel({
      instructionLocale: execution.instructionLocale,
      projectId: execution.scope.projectId, requirementKey, expectedCapabilityHash: binding.bindingHash,
      category: SKILL_ID,
      system: prompt, contextText: execution.contextText,
      maximumOutputTokens: Math.max(1, Math.min(28_000, execution.task.budgetReservation.outputTokens)), signal: execution.signal,
    })
    if (response.bindingReceipt.capabilityHash !== binding.bindingHash) fail(new SfProjectCopyText("/source_246980318a20a218c0b88ab1",'执行时文本capability与Plan binding不一致'))
    const draft = parseDraft(parseProductionModelJsonObjectV1(response.output, 'text-open-world-map-interaction'), context)
    const artifact = await validateTextOpenWorldMapInteractionCatalogV1({
      artifact: await createArtifact({ context, draft, createdAt: integer(now(), 'createdAt', 0, Number.MAX_SAFE_INTEGER) }), context,
    })
    return {
      artifacts: [{
        artifactKey: 'text-open-world.map-interaction-catalog', kind: 'text-open-world.map-interaction-catalog', payload: artifact,
        quality: { topologyPreserved: true, everyLocationInteractive: true, fastTravelCovered: true, protectedArrivalSafe: true, runtimeBindingsUnbound: true },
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
