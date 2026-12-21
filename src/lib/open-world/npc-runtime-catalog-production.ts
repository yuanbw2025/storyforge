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
  TextOpenWorldNpcRuntimeCatalogV1,
  TextOpenWorldQuestSkeletonsV1,
  TextOpenWorldRegionNarrativePacksV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope } from '../workspace/scope'
import { DEFAULT_TEXT_OPEN_WORLD_CALIBRATION_V1 } from './product-config'
import { validateTextOpenWorldGameplayRulesetSkeletonV1 } from './gameplay-ruleset'

const SKILL_ID = 'text-open-world.production.npc-runtime-catalog.v1'
const PERIOD_KEYS = ['period.dawn', 'period.day', 'period.evening', 'period.night'] as const

interface QuestConsumerProjectionV1 {
  productInstanceKey: string
  questSkeletonsHash: string
  quests: Array<{ key: string; type: 'mainline' | 'significant' | 'ordinary' | 'template'; regionKeys: string[]; locationKeys: string[] }>
  objectives: Array<{ key: string; questKey: string }>
}

interface CraftingVendorProjectionV1 {
  productInstanceKey: string
  craftingEconomyCatalogHash: string
  vendors: Array<{
    key: string
    title: string
    description: string
    regionKey: string
    locationKey: string
    actorRequirementKey: string
  }>
}

interface FactionDemandV1 {
  demandNumber: number
  sourceDemandKey: string
  fixedFactionKey: string | null
  requirementKey: string
  title: string
  description: string
  requestedTraits: string[]
  criticality: 'ordinary' | 'important' | 'protected'
}

interface ActorDemandV1 {
  demandNumber: number
  sourceDemandKey: string
  demandKind: 'content-requirement' | 'vendor-service'
  fixedActorKey: string | null
  requirementKey: string | null
  title: string
  description: string
  requestedTraits: string[]
  criticality: 'ordinary' | 'important' | 'protected'
  regionKey: string
  homeLocationKey: string
  tier: 'mainline' | 'significant' | 'resident'
  runtimeMode: 'agent-maintained' | 'rule-driven'
  protected: boolean
  serviceLabels: string[]
  questConsumerKeys: string[]
}

export interface TextOpenWorldNpcRuntimeInputContextV1 {
  schema: 'storyforge.text-open-world-npc-runtime-input'
  version: 1
  vendorIdentityContract?: 'canonical-vendor-owners-v1'
  productInstanceKey: string
  gameplayRuleset: TextOpenWorldGameplayRulesetSkeletonV1
  regionNarrativePacks: TextOpenWorldRegionNarrativePacksV1
  questSkeletons: QuestConsumerProjectionV1
  contentRequirementManifest: TextOpenWorldContentRequirementManifestV1
  craftingEconomyCatalog: CraftingVendorProjectionV1
  factionDemands: FactionDemandV1[]
  actorDemands: ActorDemandV1[]
  contextSelectionHash: string
}

export interface TextOpenWorldNpcRuntimeModelExecutionV1 {
  output: string
  bindingReceipt: ProviderBindingReceiptV1
  usage: { inputTokens: number; outputTokens: number } | null
}

export type TextOpenWorldNpcRuntimeModelRunnerV1 = (input: {
  instructionLocale?: LangCode
  projectId: number
  requirementKey: string
  expectedCapabilityHash: string
  category: string
  system: string
  contextText: string
  maximumOutputTokens: number
  signal: AbortSignal
}) => Promise<TextOpenWorldNpcRuntimeModelExecutionV1>

interface CatalogDraftV1 {
  factions: Array<{
    demandNumber: number
    reuseFactionDemandNumber?: number
    description: string
    publicGoal: string
    moralityMultiplier: -1 | 0 | 1
  }>
  actors: Array<{
    demandNumber: number
    reuseActorDemandNumber?: number
    name: string
    biography: string
    portrayal: string
    factionNumber: number
    scheduleActivities: string[]
  }>
  attitudeBands: Array<{
    attitude: 'bad' | 'neutral' | 'good'
    label: string
    greetingTone: string
  }>
}

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_e0b706325d2fd0d11722d2b3", `[text-open-world-npc-runtime] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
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
function stringArray(value: unknown, label: string | SfProjectCopyFragment, exactLength: number): string[] {
  if (!Array.isArray(value) || value.length !== exactLength) fail(((sfDetailP07,sfDetailP13)=>new SfProjectCopyText("/source_07bdf9112fd5783fd02bec1f",`${sfDetailP07}必须精确包含${sfDetailP13}项`,{p0:sfDetailP07,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(exactLength)))
  return value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 300))
}
function unique(rows: ProductBuildArtifactRecordV1[], key: string): ProductBuildArtifactRecordV1 {
  const matched = rows.filter(row => row.artifactKey === key && (row.status === 'accepted' || row.status === 'carried-forward'))
  if (matched.length !== 1) fail(((sfDetailP08)=>new SfProjectCopyText("/source_be48d5009907a9769ab3c7c9",`需要唯一已验收Artifact:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(key)))
  return matched[0]!
}
function artifact<T>(row: ProductBuildArtifactRecordV1, key: string): T {
  if (row.artifactKey !== key || row.kind !== key) fail(((sfDetailP09)=>new SfProjectCopyText("/source_5e8ef2e4a10523dc4e014d32",`Artifact身份错误:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(key)))
  try { return JSON.parse(row.payloadJson) as T } catch { return fail(((sfDetailP010)=>new SfProjectCopyText("/source_e00cbb72251a1e215b2ff871",`Artifact JSON损坏:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(key))) }
}
async function assertOwnHash(value: Record<string, unknown>, hashKey: string, label: string | SfProjectCopyFragment): Promise<void> {
  const ownHash = value[hashKey]
  if (!isSha256Hash(ownHash)) fail(((sfDetailP011)=>new SfProjectCopyText("/source_c933927cb7ea114e38c0c600",`${sfDetailP011} Hash字段无效`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  const body = { ...value }; delete body[hashKey]
  if (await hashProductProductionValueV2(body) !== ownHash) fail(((sfDetailP012)=>new SfProjectCopyText("/source_c50946ff4b2b5f961eb74149",`${sfDetailP012} Hash不匹配`,{p0:sfDetailP012}))(sfCopyParameter(label)))
}
function same(left: string[], right: string[]): boolean {
  return canonicalProductProductionJsonV2([...left].sort()) === canonicalProductProductionJsonV2([...right].sort())
}

function questForObjective(quests: QuestConsumerProjectionV1, objectiveKey: string) {
  const objective = quests.objectives.find(item => item.key === objectiveKey) ?? fail(((sfDetailP013)=>new SfProjectCopyText("/source_6cce73f63bfeb425d62e7967",`未知Objective:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(objectiveKey)))
  return quests.quests.find(item => item.key === objective.questKey) ?? fail(((sfDetailP014)=>new SfProjectCopyText("/source_16122142ab4ab087a45d95c3",`Objective缺少Quest:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(objectiveKey)))
}

function buildDemands(input: {
  packs: TextOpenWorldRegionNarrativePacksV1
  quests: QuestConsumerProjectionV1
  manifest: TextOpenWorldContentRequirementManifestV1
  crafting: CraftingVendorProjectionV1
}): { factionDemands: FactionDemandV1[]; actorDemands: ActorDemandV1[] } {
  const factionDemands: FactionDemandV1[] = []
  const actorDemands: ActorDemandV1[] = []
  const firstPack = input.packs.packs[0] ?? fail(new SfProjectCopyText("/source_ba699d151ee15eef519f0f85",'RegionNarrativePacks为空'))
  input.manifest.requirements.filter(requirement => requirement.ownerTaskKey === 'p8.catalog.npc-runtime').forEach(requirement => {
    if ((requirement.kind !== 'actor' && requirement.kind !== 'faction')
      || requirement.binding.status !== 'catalog-unbound' || requirement.binding.definitionKeys.length) fail(((sfDetailP015)=>new SfProjectCopyText("/source_a38fd7b631b5916367f6f045",`NPC目录收到非法需求:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(requirement.key)))
    if (requirement.kind === 'faction') {
      for (let index = 0; index < requirement.minimumCount; index += 1) factionDemands.push({
        demandNumber: factionDemands.length + 1,
        sourceDemandKey: `${requirement.key}.${String(index + 1).padStart(3, '0')}`,
        fixedFactionKey: index === 0 ? requirement.sourceReservationKey : null,
        requirementKey: requirement.key, title: requirement.minimumCount === 1 ? requirement.title : `${requirement.title} ${index + 1}`,
        description: requirement.description, requestedTraits: requirement.requestedTraits, criticality: requirement.criticality,
      })
      return
    }
    const regionalCharacter = input.packs.packs.flatMap(pack => pack.characterRequirements.map(character => ({ pack, character })))
      .find(item => item.character.key === requirement.sourceReservationKey)
    const objectiveKeys = requirement.consumerRefs.filter(ref => ref.kind === 'quest-objective').map(ref => ref.consumerKey)
    const relatedQuests = objectiveKeys.map(key => questForObjective(input.quests, key))
    const primaryQuest = relatedQuests[0]
    const pack = regionalCharacter?.pack
      ?? input.packs.packs.find(item => item.regionKey === primaryQuest?.regionKeys[0])
      ?? firstPack
    const homeLocationKey = regionalCharacter?.character.homeLocationKey
      ?? primaryQuest?.locationKeys[0]
      ?? pack.locationPlans[0]?.locationKey
      ?? fail(((sfDetailP016)=>new SfProjectCopyText("/source_395620638d7576129392c4c0",`角色需求没有合法地点:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(requirement.key)))
    const mainlineConsumer = relatedQuests.some(quest => quest.type === 'mainline')
    const significantConsumer = relatedQuests.some(quest => quest.type === 'significant')
    const importantRegional = regionalCharacter?.character.runtimeMode === 'agent-maintained'
    const tier = mainlineConsumer ? 'mainline' as const
      : significantConsumer || importantRegional || requirement.criticality !== 'ordinary' ? 'significant' as const : 'resident' as const
    const runtimeMode = tier === 'mainline' || tier === 'significant' ? 'agent-maintained' as const : 'rule-driven' as const
    const serviceLabels = regionalCharacter?.character.serviceNeeds ?? []
    for (let index = 0; index < requirement.minimumCount; index += 1) actorDemands.push({
      demandNumber: actorDemands.length + 1,
      sourceDemandKey: `${requirement.key}.${String(index + 1).padStart(3, '0')}`,
      demandKind: 'content-requirement', fixedActorKey: index === 0 ? requirement.sourceReservationKey : null,
      requirementKey: requirement.key, title: requirement.minimumCount === 1 ? requirement.title : `${requirement.title} ${index + 1}`,
      description: requirement.description, requestedTraits: requirement.requestedTraits,
      criticality: requirement.criticality, regionKey: pack.regionKey, homeLocationKey,
      tier, runtimeMode, protected: runtimeMode === 'agent-maintained', serviceLabels,
      questConsumerKeys: relatedQuests.map(quest => quest.key),
    })
  })
  input.crafting.vendors.forEach(vendor => actorDemands.push({
    demandNumber: actorDemands.length + 1, sourceDemandKey: `vendor-service.${vendor.key}`,
    demandKind: 'vendor-service', fixedActorKey: vendor.actorRequirementKey, requirementKey: null,
    title: `${vendor.title}经营者`, description: vendor.description, requestedTraits: ['商人', '功能NPC', '服务连续性'],
    criticality: 'ordinary', regionKey: vendor.regionKey, homeLocationKey: vendor.locationKey,
    tier: 'resident', runtimeMode: 'rule-driven', protected: false, serviceLabels: [vendor.key], questConsumerKeys: [],
  }))
  const actorKeys = actorDemands.map((demand, index) => demand.fixedActorKey ?? `actor.catalog.${String(index + 1).padStart(3, '0')}`)
  if (new Set(actorKeys).size !== actorKeys.length) fail(new SfProjectCopyText("/source_4d555d2bd5bcce2f11349169",'Actor预留键发生冲突'))
  const factionKeys = factionDemands.map((demand, index) => demand.fixedFactionKey ?? `faction.catalog.${String(index + 1).padStart(3, '0')}`)
  if (new Set(factionKeys).size !== factionKeys.length) fail(new SfProjectCopyText("/source_9c65f65c4bba76ec2a1afbe0",'Faction预留键发生冲突'))
  if (actorDemands.length > 120 || factionDemands.length > 60) fail(new SfProjectCopyText("/source_d0afdc88c0ca1b63ef7d1d58",'NPC或势力需求超过单Build首版上限'))
  return { factionDemands, actorDemands }
}

async function validateUpstream(context: Omit<TextOpenWorldNpcRuntimeInputContextV1, 'contextSelectionHash'>): Promise<void> {
  if (context.vendorIdentityContract !== undefined && context.vendorIdentityContract !== 'canonical-vendor-owners-v1') fail(new SfProjectCopyText("/source_7385863b96493512283a732c",'商店身份合同无效'))
  const { gameplayRuleset, regionNarrativePacks, questSkeletons, contentRequirementManifest, craftingEconomyCatalog } = context
  await validateTextOpenWorldGameplayRulesetSkeletonV1({ artifact: gameplayRuleset })
  for (const [value, hashKey, label] of [
    [regionNarrativePacks, 'regionNarrativePacksHash', 'RegionNarrativePacks'],
    [contentRequirementManifest, 'contentRequirementManifestHash', 'Manifest'],
  ] as const) await assertOwnHash(value as unknown as Record<string, unknown>, hashKey, label)
  if ([gameplayRuleset, regionNarrativePacks, questSkeletons, contentRequirementManifest, craftingEconomyCatalog]
    .some(value => value.productInstanceKey !== context.productInstanceKey)
    || contentRequirementManifest.questSkeletonsHash !== questSkeletons.questSkeletonsHash
    || craftingEconomyCatalog.vendors.some(vendor => !vendor.actorRequirementKey)) fail(new SfProjectCopyText("/source_69a5603de488a42294a2e380",'NPC Runtime上游身份、引用或交互边界无效'))
  const demands = buildDemands({ packs: regionNarrativePacks, quests: questSkeletons, manifest: contentRequirementManifest, crafting: craftingEconomyCatalog })
  if (canonicalProductProductionJsonV2(demands.factionDemands) !== canonicalProductProductionJsonV2(context.factionDemands)
    || canonicalProductProductionJsonV2(demands.actorDemands) !== canonicalProductProductionJsonV2(context.actorDemands)) fail(new SfProjectCopyText("/source_85d3a2309a7ae2224087c66c",'actor/faction demands不是上游确定性投影'))
}

async function loadContext(input: { scope: WorkspaceScope; productionId: number; buildId: number }): Promise<TextOpenWorldNpcRuntimeInputContextV1> {
  const [production, build, rows] = await Promise.all([
    db.productProductions.get(input.productionId), db.productBuilds.get(input.buildId), readAcceptedBuildArtifacts({ scope: input.scope, buildId: input.buildId }),
  ])
  if (!production || production.productType !== 'text-open-world'
    || !await assertRecordInScope(input.scope, 'productProductions', production, { owner: 'work' })) fail(new SfProjectCopyText("/source_20b37e88b30e27589ed461bf",'Production不存在、跨Work或类型错误'))
  if (!build || build.productionId !== production.id
    || !await assertRecordInScope(input.scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_403d7d07be76a6a31efc5de6",'Build不属于当前Production/Work'))
  const keys = [
    'text-open-world.gameplay-ruleset-skeleton', 'text-open-world.region-narrative-packs',
    'text-open-world.quest-skeletons', 'text-open-world.content-requirement-manifest', 'text-open-world.crafting-economy-catalog',
  ] as const
  const rowsByKey = Object.fromEntries(keys.map(key => [key, unique(rows, key)])) as Record<typeof keys[number], ProductBuildArtifactRecordV1>
  const gameplayRuleset = artifact<TextOpenWorldGameplayRulesetSkeletonV1>(rowsByKey[keys[0]], keys[0])
  const regionNarrativePacks = artifact<TextOpenWorldRegionNarrativePacksV1>(rowsByKey[keys[1]], keys[1])
  const fullQuestSkeletons = artifact<TextOpenWorldQuestSkeletonsV1>(rowsByKey[keys[2]], keys[2])
  const contentRequirementManifest = artifact<TextOpenWorldContentRequirementManifestV1>(rowsByKey[keys[3]], keys[3])
  const fullCrafting = artifact<TextOpenWorldCraftingEconomyCatalogV1>(rowsByKey[keys[4]], keys[4])
  const payloads = [gameplayRuleset, regionNarrativePacks, fullQuestSkeletons, contentRequirementManifest, fullCrafting]
  for (let index = 0; index < keys.length; index += 1) if (await hashProductProductionValueV2(payloads[index]) !== rowsByKey[keys[index]].contentHash) fail(((sfDetailP017)=>new SfProjectCopyText("/source_b9da61e79ac71dadf8662531",`Artifact行Hash不匹配:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(keys[index])))
  await assertOwnHash(fullQuestSkeletons as unknown as Record<string, unknown>, 'questSkeletonsHash', 'QuestSkeletons')
  await assertOwnHash(fullCrafting as unknown as Record<string, unknown>, 'craftingEconomyCatalogHash', 'CraftingEconomyCatalog')
  const questSkeletons: QuestConsumerProjectionV1 = {
    productInstanceKey: fullQuestSkeletons.productInstanceKey, questSkeletonsHash: fullQuestSkeletons.questSkeletonsHash,
    quests: fullQuestSkeletons.quests.map(quest => ({ key: quest.key, type: quest.type, regionKeys: quest.regionKeys, locationKeys: quest.locationKeys })),
    objectives: fullQuestSkeletons.objectives.map(objective => ({ key: objective.key, questKey: objective.questKey })),
  }
  const craftingEconomyCatalog: CraftingVendorProjectionV1 = {
    productInstanceKey: fullCrafting.productInstanceKey, craftingEconomyCatalogHash: fullCrafting.craftingEconomyCatalogHash,
    vendors: fullCrafting.vendors.map(vendor => ({
      key: vendor.key, title: vendor.title, description: vendor.description, regionKey: vendor.regionKey,
      locationKey: vendor.locationKey, actorRequirementKey: vendor.runtimeBinding.actorRequirementKey,
    })),
  }
  const demands = buildDemands({ packs: regionNarrativePacks, quests: questSkeletons, manifest: contentRequirementManifest, crafting: craftingEconomyCatalog })
  const body: Omit<TextOpenWorldNpcRuntimeInputContextV1, 'contextSelectionHash'> = {
    schema: 'storyforge.text-open-world-npc-runtime-input', version: 1, productInstanceKey: production.productionKey,
    vendorIdentityContract: 'canonical-vendor-owners-v1',
    gameplayRuleset, regionNarrativePacks, questSkeletons, contentRequirementManifest, craftingEconomyCatalog, ...demands,
  }
  await validateUpstream(body)
  const context = { ...body, contextSelectionHash: await hashProductProductionValueV2(body) }

  return context
}

export async function readTextOpenWorldNpcRuntimeInputContextV1(input: AssembleContextInput): Promise<string> {
  if (!input.scope || !Number.isSafeInteger(input.productProductionId) || !Number.isSafeInteger(input.productBuildId)) fail(new SfProjectCopyText("/source_c0b49ecc6b1fbd8757c9ccf2",'Context读取缺少scope/production/build selector'))
  return canonicalProductProductionJsonV2(await loadContext({ scope: input.scope, productionId: input.productProductionId!, buildId: input.productBuildId! }))
}

async function parseContext(value: string): Promise<TextOpenWorldNpcRuntimeInputContextV1> {
  let context: TextOpenWorldNpcRuntimeInputContextV1
  try { context = JSON.parse(value) as TextOpenWorldNpcRuntimeInputContextV1 } catch { return fail(new SfProjectCopyText("/source_a4a7993371d492fa2bcb3cbe",'Context JSON损坏')) }
  if (context.schema !== 'storyforge.text-open-world-npc-runtime-input' || context.version !== 1) fail(new SfProjectCopyText("/source_7ae0abd42dc46a8c697bbe5d",'Context身份无效'))
  const { contextSelectionHash, ...body } = context; await validateUpstream(body)
  if (!isSha256Hash(contextSelectionHash) || await hashProductProductionValueV2(body) !== contextSelectionHash) fail(new SfProjectCopyText("/source_efc339741d1d8f6fbff06ee7",'Context选择Hash不匹配'))

  return context
}

/** Current author candidates preserve fixed identities, full provenance,
 * home/region and all service roles; the compiler remains the identity gate. */
export const NPC_RUNTIME_REPAIR_SECTIONS_V1 = ['contract', 'factions', 'actors', 'vendors', 'locations', 'requirements'] as const
export type NpcRuntimeRepairSectionV1 = typeof NPC_RUNTIME_REPAIR_SECTIONS_V1[number]
export async function projectTextOpenWorldNpcRuntimeRepairCandidatesV1(input: {
  contextText: string
  section: NpcRuntimeRepairSectionV1
  locale?: LangCode
  page: number
  expectedContextSelectionHash?: string
}) {
  if (!NPC_RUNTIME_REPAIR_SECTIONS_V1.includes(input.section)
    || !Number.isSafeInteger(input.page) || input.page < 0) fail(new SfProjectCopyText("/source_edc358e0ddc9f0ff26a8a614",'修订候选分类或页码无效'))
  const context = await parseContext(input.contextText)
  if (input.expectedContextSelectionHash !== undefined
    && input.expectedContextSelectionHash !== context.contextSelectionHash) fail(new SfProjectCopyText("/source_d7ddc9fddfc8d98bbfb42eab",'修订候选上下文已变化，请重新读取'))
  const sections: Record<NpcRuntimeRepairSectionV1, unknown[]> = {
    contract: [{ productInstanceKey: context.productInstanceKey,
      draftVersion: context.vendorIdentityContract ? 3 : 2, vendorIdentityContract: context.vendorIdentityContract ?? null,
      gameplayRulesetHash: context.gameplayRuleset.gameplayRulesetHash, periodKeys: PERIOD_KEYS,
      actorCount: context.actorDemands.length, factionCount: context.factionDemands.length,
      vendorCount: context.craftingEconomyCatalog.vendors.length,
      numbering: sfProductionInstructionText(input.locale, '/source_9c44cf0660d4d68fe8951138', '角色与势力按需求编号覆盖；factionNumber引用势力需求。固定内容身份不可合并；新合同商店岗位仅能绑定此前同地区同家园固定内容人物，不能减少同一需求最小人数。') }],
    factions: context.factionDemands,
    actors: context.actorDemands,
    vendors: context.craftingEconomyCatalog.vendors,
    locations: context.regionNarrativePacks.packs.flatMap(pack => pack.locationPlans.map(location => ({ regionKey: pack.regionKey, ...location }))),
    requirements: context.contentRequirementManifest.requirements,
  }
  const rows = sections[input.section], pageSize = 5
  if (input.page >= Math.max(1, Math.ceil(rows.length / pageSize))) fail(new SfProjectCopyText("/source_9e0edc2185d681d4fc80e740",'修订候选页码超出范围'))
  return { contextSelectionHash: context.contextSelectionHash, section: input.section,
    page: input.page, pageSize, total: rows.length, rows: rows.slice(input.page * pageSize, (input.page + 1) * pageSize) }
}

function identityReuses(
  rows: unknown[],
  demands: Array<{ demandNumber: number; requirementKey: string | null }>,
  fixedKeys: Array<string | null>,
  field: 'reuseActorDemandNumber' | 'reuseFactionDemandNumber',
  version: number,
  vendorActors?: ActorDemandV1[],
): Map<number, number> {
  const reuses = new Map<number, number>()
  const label = field === 'reuseActorDemandNumber' ? new SfProjectCopyText('/source_acae74bd42b4e88a0af84292', '角色') : new SfProjectCopyText('/source_3816683fc0d09f354ff93372', '势力')
  rows.forEach((value, index) => {
    const row = record(value, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
    if (row.demandNumber !== index + 1) fail(((sfDetailP018)=>new SfProjectCopyText("/source_0640718c713385ebbc73426c",`${sfDetailP018}必须按需求顺序精确覆盖`,{p0:sfDetailP018}))(sfCopyParameter(label)))
    if (!Object.prototype.hasOwnProperty.call(row, field)) return
    if (version !== 2 && version !== 3) fail(new SfProjectCopyText("/source_201084e0bbf0be3162a48d0a",'身份复用需要draft version 2或3'))
    exactKeys(row, ['demandNumber', field], ((sfDetailP019)=>new SfProjectCopyText("/source_eae88956133eaa3c88ebf462",`${sfDetailP019}复用`,{p0:sfDetailP019}))(sfCopyParameter(label)))
    const vendorRole = version === 3 && vendorActors?.[index]?.demandKind === 'vendor-service'
    if (fixedKeys[index] && !vendorRole) fail(((sfDetailP020)=>new SfProjectCopyText("/source_291b1b28a0bb21343a1397e7",`已预留${sfDetailP020}身份不得合并`,{p0:sfDetailP020}))(sfCopyParameter(label)))
    const target = integer(row[field], field, 1, index)
    if (!fixedKeys[target - 1] || !demands[target - 1]!.requirementKey) fail(((sfDetailP021)=>new SfProjectCopyText("/source_8efd6f418ba4004165bbd4ff",`${sfDetailP021}只能复用此前已预留的同类身份`,{p0:sfDetailP021}))(sfCopyParameter(label)))
    if (vendorRole) {
      const source = vendorActors![index]!
      const owner = vendorActors![target - 1]!
      if (owner.demandKind !== 'content-requirement' || owner.regionKey !== source.regionKey
        || owner.homeLocationKey !== source.homeLocationKey) fail(new SfProjectCopyText("/source_2aeee236b3021590cfc44687",'商店岗位只能绑定同地区同家园的固定内容角色'))
    }
    reuses.set(index + 1, target)
  })
  for (const target of new Set(reuses.values())) {
    const members = demands.filter(demand => demand.demandNumber === target || reuses.get(demand.demandNumber) === target)
    const countedMembers = version === 3 && vendorActors ? members.filter(demand => demand.requirementKey !== null) : members
    if (new Set(countedMembers.map(demand => demand.requirementKey)).size !== countedMembers.length) fail(((sfDetailP022)=>new SfProjectCopyText("/source_b732b867e9e8417c94d99dbb",`${sfDetailP022}复用不得降低同一需求的最小数量`,{p0:sfDetailP022}))(sfCopyParameter(label)))
  }
  return reuses
}

function parseDraft(value: unknown, context: TextOpenWorldNpcRuntimeInputContextV1): CatalogDraftV1 {
  const root = record(value, 'draft')
  const authorBound = Object.prototype.hasOwnProperty.call(root, 'authorContextSelectionHash')
  if (authorBound && root.authorContextSelectionHash !== context.contextSelectionHash) fail(new SfProjectCopyText("/source_bc0434e1ed29425dd73f943b",'作者修订上下文已变化，请重新读取候选'))
  exactKeys(root, ['schema', 'version', 'factions', 'actors', 'attitudeBands', ...(authorBound ? ['authorContextSelectionHash'] : [])], 'draft')
  if (root.schema !== 'storyforge.text-open-world-npc-runtime-draft'
    || ![1, 2, 3].includes(Number(root.version)) || typeof root.version !== 'number') fail(new SfProjectCopyText("/source_2e1053776524519cfa76c83f",'draft schema/version无效'))
  if (root.version === 3 && context.vendorIdentityContract !== 'canonical-vendor-owners-v1') fail(new SfProjectCopyText("/source_ac7220e0652499b9ac56d4a0",'draft version 3需要新商店身份合同'))
  if (!Array.isArray(root.factions) || root.factions.length !== context.factionDemands.length) fail(((sfDetailP023)=>new SfProjectCopyText("/source_1db896f8a053c12015a7321e",`factions必须与${sfDetailP023}项需求一一对应`,{p0:sfDetailP023}))(sfCopyParameter(context.factionDemands.length)))
  const factionRows = root.factions
  const factionReuses = identityReuses(factionRows, context.factionDemands, context.factionDemands.map(demand => demand.fixedFactionKey), 'reuseFactionDemandNumber', root.version)
  const factions = root.factions.map((value, index) => {
    const reuse = factionReuses.get(index + 1)
    const row = record(reuse ? factionRows[reuse - 1] : value, `factions[${index}]`); exactKeys(row, ['demandNumber', 'description', 'publicGoal', 'moralityMultiplier'], `factions[${index}]`)
    return {
      demandNumber: index + 1,
      ...(reuse ? { reuseFactionDemandNumber: reuse } : {}),
      description: text(row.description, `factions[${index}].description`), publicGoal: text(row.publicGoal, `factions[${index}].publicGoal`),
      moralityMultiplier: integer(row.moralityMultiplier, `factions[${index}].moralityMultiplier`, -1, 1) as -1 | 0 | 1,
    }
  })
  if (factions.some((faction, index) => faction.demandNumber !== index + 1)) fail(new SfProjectCopyText("/source_a3dba902874761680fc9065b",'factions必须按需求顺序精确覆盖'))
  if (!Array.isArray(root.actors) || root.actors.length !== context.actorDemands.length) fail(((sfDetailP024)=>new SfProjectCopyText("/source_9fd883240135f40fc5c5632a",`actors必须与${sfDetailP024}项需求一一对应`,{p0:sfDetailP024}))(sfCopyParameter(context.actorDemands.length)))
  const actorRows = root.actors
  const actorReuses = identityReuses(actorRows, context.actorDemands, context.actorDemands.map(demand => demand.fixedActorKey), 'reuseActorDemandNumber', root.version,
    context.vendorIdentityContract ? context.actorDemands : undefined)
  const actors = root.actors.map((value, index) => {
    const reuse = actorReuses.get(index + 1)
    const primaryNumber = reuse ?? index + 1
    const row = record(reuse ? actorRows[reuse - 1] : value, `actors[${index}]`); exactKeys(row, ['demandNumber', 'name', 'biography', 'portrayal', 'factionNumber', 'scheduleActivities'], `actors[${index}]`)
    const maintained = context.actorDemands.some(demand => (demand.demandNumber === primaryNumber || actorReuses.get(demand.demandNumber) === primaryNumber) && demand.runtimeMode === 'agent-maintained')
    return {
      demandNumber: index + 1, ...(reuse ? { reuseActorDemandNumber: reuse } : {}),
      name: text(row.name, `actors[${index}].name`, 120), biography: text(row.biography, `actors[${index}].biography`),
      portrayal: text(row.portrayal, `actors[${index}].portrayal`), factionNumber: integer(row.factionNumber, `actors[${index}].factionNumber`, 0, context.factionDemands.length),
      scheduleActivities: stringArray(row.scheduleActivities, `actors[${index}].scheduleActivities`, maintained ? 0 : 4),
    }
  })
  const distinctActors = actors.filter(actor => !actor.reuseActorDemandNumber)
  if (new Set(distinctActors.map(actor => actor.name.toLocaleLowerCase('zh-CN'))).size !== distinctActors.length) fail(new SfProjectCopyText("/source_a153f6c53a9ef526883f9172",'actors必须按序覆盖且姓名不得重复'))
  if (!Array.isArray(root.attitudeBands) || root.attitudeBands.length !== 3) fail(new SfProjectCopyText("/source_4911c811ed5c49fa74c250e5",'attitudeBands必须精确包含三档'))
  const attitudeBands = root.attitudeBands.map((value, index) => {
    const row = record(value, `attitudeBands[${index}]`); exactKeys(row, ['attitude', 'label', 'greetingTone'], `attitudeBands[${index}]`)
    return { attitude: enumValue(row.attitude, ['bad', 'neutral', 'good'] as const, `attitudeBands[${index}].attitude`), label: text(row.label, `attitudeBands[${index}].label`, 100), greetingTone: text(row.greetingTone, `attitudeBands[${index}].greetingTone`, 500) }
  })
  if (!same(attitudeBands.map(item => item.attitude), ['bad', 'neutral', 'good'])) fail(new SfProjectCopyText("/source_6faa644ee71b94dc4103a12f",'attitudeBands必须覆盖bad/neutral/good且不重复'))
  return { factions, actors, attitudeBands }
}

function actorKey(demand: ActorDemandV1, index: number): string {
  return demand.fixedActorKey ?? `actor.catalog.${String(index).padStart(3, '0')}`
}
function factionKey(demand: FactionDemandV1, index: number): string {
  return demand.fixedFactionKey ?? `faction.catalog.${String(index).padStart(3, '0')}`
}
function serviceKey(actorKeyValue: string, label: string, index: number): string {
  return label.startsWith('vendor.catalog.') ? `service.${label}` : `service.${actorKeyValue}.${String(index).padStart(3, '0')}`
}

/** Vendor reservations describe service roles; only a fresh, explicit identity
 * contract may resolve them through canonical actor provenance. */
export function resolveTextOpenWorldVendorActorV1(
  catalog: Pick<TextOpenWorldNpcRuntimeCatalogV1, 'actors' | 'vendorIdentityContract'>,
  vendor: { key: string; actorRequirementKey: string; regionKey: string; locationKey: string },
) {
  if (!catalog.vendorIdentityContract) return catalog.actors.find(actor => (
    actor.sourceDemandKey === vendor.actorRequirementKey || actor.key === vendor.actorRequirementKey
  )) ?? fail(((sfDetailP025)=>new SfProjectCopyText("/source_2f5d7374bbe263b2203c4864",`商店Actor预留未兑现:${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(vendor.key)))
  if (catalog.vendorIdentityContract !== 'canonical-vendor-owners-v1') fail(new SfProjectCopyText("/source_7385863b96493512283a732c",'商店身份合同无效'))
  const matches = catalog.actors.filter(actor => actor.demandKind !== 'service-replacement'
    && actor.sourceRefs.includes(`vendor-service.${vendor.key}`))
  if (matches.length !== 1) fail(((sfDetailP026)=>new SfProjectCopyText("/source_1b27fb7aa7ed73a0f9b1d4c7",`商店岗位缺少唯一角色来源映射:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(vendor.key)))
  const actor = matches[0]!
  if (!actor.serviceKeys.includes(`service.${vendor.key}`)
    || actor.regionKey !== vendor.regionKey || actor.homeLocationKey !== vendor.locationKey) fail(((sfDetailP027)=>new SfProjectCopyText("/source_f06725d96773d6250127c99b",`商店岗位的服务或地点不匹配:${sfDetailP027}`,{p0:sfDetailP027}))(sfCopyParameter(vendor.key)))
  return actor
}

export function resolveTextOpenWorldVendorServiceV1(
  catalog: Pick<TextOpenWorldNpcRuntimeCatalogV1, 'actors' | 'vendorIdentityContract' | 'serviceContinuity'>,
  vendor: { key: string; actorRequirementKey: string; regionKey: string; locationKey: string },
) {
  const actor = resolveTextOpenWorldVendorActorV1(catalog, vendor)
  if (!catalog.vendorIdentityContract) return { actor, replacement: null }
  const rules = catalog.serviceContinuity.filter(rule => rule.ownerActorKey === actor.key && rule.serviceKey === `service.${vendor.key}`)
  if (rules.length !== 1) fail(((sfDetailP028)=>new SfProjectCopyText("/source_6572a0f1205bb44fa82d4399",`商店缺少唯一服务连续性:${sfDetailP028}`,{p0:sfDetailP028}))(sfCopyParameter(vendor.key)))
  const rule = rules[0]!
  if (actor.protected) {
    if (rule.policy !== 'disappear-on-owner-death' || rule.replacementActorKey !== null || rule.replacementServiceKey !== null) fail(((sfDetailP029)=>new SfProjectCopyText("/source_365120880cd9dd7f6f07075e",`受保护商店不得绑定替身:${sfDetailP029}`,{p0:sfDetailP029}))(sfCopyParameter(vendor.key)))
    return { actor, replacement: null }
  }
  const replacement = catalog.actors.find(row => row.key === rule.replacementActorKey)
  if (rule.policy !== 'replace-on-owner-death' || rule.replacementServiceKey !== rule.serviceKey
    || !replacement || replacement.demandKind !== 'service-replacement'
    || replacement.sourceRefs.length !== 1 || replacement.sourceRefs[0] !== `replacement.${actor.key}`
    || replacement.protected || replacement.mortalityPolicy !== 'mortal'
    || replacement.homeLocationKey !== actor.homeLocationKey || replacement.regionKey !== actor.regionKey
    || replacement.factionKey !== actor.factionKey || !replacement.serviceKeys.includes(rule.serviceKey)
    || replacement.fulfilledRequirementKeys.length || replacement.questConsumerKeys.length) fail(((sfDetailP030)=>new SfProjectCopyText("/source_25069330e1f0ab784faaa852",`商店死亡接替来源或身份不闭合:${sfDetailP030}`,{p0:sfDetailP030}))(sfCopyParameter(vendor.key)))
  return { actor, replacement }
}

async function createArtifact(input: { context: TextOpenWorldNpcRuntimeInputContextV1; draft: CatalogDraftV1; createdAt: number }): Promise<TextOpenWorldNpcRuntimeCatalogV1> {
  const factions = input.draft.factions.filter(draft => !draft.reuseFactionDemandNumber).map((draft, index) => {
    const demand = input.context.factionDemands[draft.demandNumber - 1]!
    const members = input.draft.factions.filter(row => row.demandNumber === draft.demandNumber || row.reuseFactionDemandNumber === draft.demandNumber)
      .map(row => input.context.factionDemands[row.demandNumber - 1]!)
    return {
      key: factionKey(demand, draft.demandNumber), order: index + 1, sourceDemandKey: demand.sourceDemandKey,
      title: demand.title, description: draft.description, publicGoal: draft.publicGoal,
      moralityMultiplier: draft.moralityMultiplier, fulfilledRequirementKeys: members.map(member => member.requirementKey), sourceRefs: members.map(member => member.sourceDemandKey),
    }
  })
  const primaryActors = input.draft.actors.filter(draft => !draft.reuseActorDemandNumber)
  const baseActors: TextOpenWorldNpcRuntimeCatalogV1['actors'] = primaryActors.map((draft, index) => {
    const demand = input.context.actorDemands[draft.demandNumber - 1]!
    const members = input.draft.actors.filter(row => row.demandNumber === draft.demandNumber || row.reuseActorDemandNumber === draft.demandNumber)
      .map(row => input.context.actorDemands[row.demandNumber - 1]!)
    const tier = members.some(member => member.tier === 'mainline') ? 'mainline' : members.some(member => member.tier === 'significant') ? 'significant' : 'resident'
    const maintained = tier !== 'resident'
    const key = actorKey(demand, draft.demandNumber)
    const serviceLabels = members.length === 1 ? demand.serviceLabels : [...new Set(members.flatMap(member => member.serviceLabels))]
    const services = serviceLabels.map((label, serviceIndex) => serviceKey(key, label, serviceIndex + 1))
    return {
      key, order: index + 1, sourceDemandKey: demand.sourceDemandKey, demandKind: demand.demandKind,
      tier, runtimeMode: maintained ? 'agent-maintained' : 'rule-driven', name: draft.name, biography: draft.biography, portrayal: draft.portrayal,
      factionKey: draft.factionNumber === 0 ? null : factions.find(faction => faction.sourceRefs.includes(input.context.factionDemands[draft.factionNumber - 1]!.sourceDemandKey))!.key,
      homeLocationKey: demand.homeLocationKey, regionKey: demand.regionKey, protected: maintained,
      mortalityPolicy: maintained ? 'protected' as const : 'mortal' as const,
      serviceKeys: services, scheduleKey: maintained ? null : `schedule.${key}`,
      fulfilledRequirementKeys: members.flatMap(member => member.requirementKey ? [member.requirementKey] : []),
      questConsumerKeys: members.length === 1 ? demand.questConsumerKeys : [...new Set(members.flatMap(member => member.questConsumerKeys))],
      sourceRefs: members.map(member => member.sourceDemandKey),
      runtimeBinding: { status: 'runtime-partial' as const, dialogueSceneKeys: [] as [], actionKeys: [] as [], presentationRefs: [] as [] },
    }
  })
  const replacementActors: TextOpenWorldNpcRuntimeCatalogV1['actors'] = []
  baseActors.filter(actor => !actor.protected && actor.serviceKeys.length).forEach(owner => {
    replacementActors.push({
      key: `actor.replacement.${String(replacementActors.length + 1).padStart(3, '0')}`,
      order: baseActors.length + replacementActors.length + 1, sourceDemandKey: `replacement.${owner.key}`,
      demandKind: 'service-replacement', tier: 'transient', runtimeMode: 'rule-driven',
      name: `${owner.name}的接替者`, biography: `在${owner.homeLocationKey}接管必要公共服务的普通居民。`,
      portrayal: '只承担服务连续性与简短日常回应，不继承原角色的独特故事内容。', factionKey: owner.factionKey,
      homeLocationKey: owner.homeLocationKey, regionKey: owner.regionKey, protected: false, mortalityPolicy: 'mortal',
      serviceKeys: [...owner.serviceKeys], scheduleKey: `schedule.actor.replacement.${String(replacementActors.length + 1).padStart(3, '0')}`,
      fulfilledRequirementKeys: [], questConsumerKeys: [], sourceRefs: [`replacement.${owner.key}`],
      runtimeBinding: { status: 'runtime-partial', dialogueSceneKeys: [], actionKeys: [], presentationRefs: [] },
    })
  })
  const actors = [...baseActors, ...replacementActors]
  const activityByActor = new Map(baseActors.map((actor, index) => [actor.key, primaryActors[index]!.scheduleActivities]))
  const schedules = actors.filter(actor => actor.scheduleKey !== null).map(actor => ({
    key: actor.scheduleKey!, actorKey: actor.key,
    entries: PERIOD_KEYS.map((timePeriodKey, index) => ({
      timePeriodKey, locationKey: actor.homeLocationKey,
      activity: activityByActor.get(actor.key)?.[index] ?? (index === 3 ? '休息并暂停对外服务。' : '维持所在地的日常公共服务。'),
      availableServiceKeys: index === 3 ? [] : [...actor.serviceKeys],
    })),
  }))
  const replacementByOwner = new Map(replacementActors.map(actor => [actor.sourceRefs[0]!.replace('replacement.', ''), actor]))
  const serviceContinuity = baseActors.flatMap(owner => owner.serviceKeys.map((service, index) => {
    const replacement = replacementByOwner.get(owner.key) ?? null
    return {
      key: `service-continuity.${owner.key}.${String(index + 1).padStart(3, '0')}`, ownerActorKey: owner.key, serviceKey: service,
      policy: replacement ? 'replace-on-owner-death' as const : 'disappear-on-owner-death' as const,
      replacementActorKey: replacement?.key ?? null, replacementServiceKey: replacement ? service : null,
    }
  }))
  const attitudeDraft = new Map(input.draft.attitudeBands.map(item => [item.attitude, item]))
  const calibration = DEFAULT_TEXT_OPEN_WORLD_CALIBRATION_V1.relationships
  const attitudeBands: TextOpenWorldNpcRuntimeCatalogV1['relationshipPolicy']['attitudeBands'] = [
    { attitude: 'bad', label: attitudeDraft.get('bad')!.label, greetingTone: attitudeDraft.get('bad')!.greetingTone, buyPriceMultiplier: 1.2, sellPriceMultiplier: 0.8, optionalInteractionPolicy: 'may-refuse' },
    { attitude: 'neutral', label: attitudeDraft.get('neutral')!.label, greetingTone: attitudeDraft.get('neutral')!.greetingTone, buyPriceMultiplier: 1, sellPriceMultiplier: 1, optionalInteractionPolicy: 'available' },
    { attitude: 'good', label: attitudeDraft.get('good')!.label, greetingTone: attitudeDraft.get('good')!.greetingTone, buyPriceMultiplier: 0.9, sellPriceMultiplier: 1.1, optionalInteractionPolicy: 'available' },
  ]
  const actorRequirements = input.context.contentRequirementManifest.requirements.filter(requirement => requirement.ownerTaskKey === 'p8.catalog.npc-runtime' && requirement.kind === 'actor').map(requirement => requirement.key)
  const factionRequirements = input.context.contentRequirementManifest.requirements.filter(requirement => requirement.ownerTaskKey === 'p8.catalog.npc-runtime' && requirement.kind === 'faction').map(requirement => requirement.key)
  const vendorReservations = input.context.craftingEconomyCatalog.vendors.map(vendor => vendor.actorRequirementKey)
  const protectedActors = baseActors.filter(actor => actor.questConsumerKeys.some(questKey => {
    const quest = input.context.questSkeletons.quests.find(item => item.key === questKey)
    return quest?.type === 'mainline' || quest?.type === 'significant'
  })).map(actor => actor.key)
  const functionalMortalActors = baseActors.filter(actor => !actor.protected && actor.serviceKeys.length).map(actor => actor.key)
  const body: Omit<TextOpenWorldNpcRuntimeCatalogV1, 'npcRuntimeCatalogHash'> = {
    schema: 'storyforge.text-open-world-npc-runtime-catalog', version: 1, productType: 'text-open-world',
    ...(input.context.vendorIdentityContract ? { vendorIdentityContract: input.context.vendorIdentityContract } : {}),
    productInstanceKey: input.context.productInstanceKey,
    gameplayRulesetHash: input.context.gameplayRuleset.gameplayRulesetHash,
    regionNarrativePacksHash: input.context.regionNarrativePacks.regionNarrativePacksHash,
    questSkeletonsHash: input.context.questSkeletons.questSkeletonsHash,
    contentRequirementManifestHash: input.context.contentRequirementManifest.contentRequirementManifestHash,
    craftingEconomyCatalogHash: input.context.craftingEconomyCatalog.craftingEconomyCatalogHash,
    factions, actors, schedules, serviceContinuity,
    relationshipPolicy: {
      morality: calibration.morality, factionAffinity: calibration.factionAffinity, attitude: calibration.attitude,
      unaffiliatedMoralityMultiplier: 0, attitudeBands,
      crimeScope: 'morality-affinity-prices-local-quests-only', storyModifiers: 'p8f-unbound',
    },
    coverage: {
      requiredActorRequirementKeys: actorRequirements,
      coveredActorRequirementKeys: [...new Set(baseActors.flatMap(actor => actor.fulfilledRequirementKeys))],
      requiredFactionRequirementKeys: factionRequirements,
      coveredFactionRequirementKeys: [...new Set(factions.flatMap(faction => faction.fulfilledRequirementKeys))],
      requiredVendorActorReservationKeys: vendorReservations,
      coveredVendorActorReservationKeys: input.context.vendorIdentityContract
        ? input.context.craftingEconomyCatalog.vendors.map(vendor => {
          resolveTextOpenWorldVendorActorV1({ actors: baseActors, vendorIdentityContract: input.context.vendorIdentityContract }, vendor)
          return vendor.actorRequirementKey
        })
        : baseActors.filter(actor => actor.demandKind === 'vendor-service').map(actor => actor.key),
      requiredRegionKeys: input.context.regionNarrativePacks.packs.map(pack => pack.regionKey),
      regionsWithResidentActors: [...new Set(baseActors.filter(actor => actor.tier === 'resident').map(actor => actor.regionKey))],
      protectedQuestActorKeys: protectedActors,
      protectedQuestActorKeysWithProtection: protectedActors.filter(key => baseActors.find(actor => actor.key === key)?.mortalityPolicy === 'protected'),
      functionalMortalActorKeys: functionalMortalActors,
      functionalMortalActorKeysWithReplacement: functionalMortalActors.filter(key => serviceContinuity.some(row => row.ownerActorKey === key && row.policy === 'replace-on-owner-death' && row.replacementActorKey)),
      uncoveredDemandKeys: [],
    },
    governance: {
      importantActors: 'agent-maintained', ordinaryActors: 'rule-driven', attitudes: 'bad-neutral-good',
      independentNpcAffinity: false, importantActorsProtected: true, ordinaryActorsMayDie: true,
      functionalServicesReplaceable: true, uniqueContentMayDisappear: true, mainlineCannotBeBlockedByRelationship: true,
      dialogueAndActionsDeferred: true, npcRuntimeModuleReady: false,
    },
    basisHash: await hashProductProductionValueV2({
      rulesetHash: input.context.gameplayRuleset.gameplayRulesetHash,
      manifestHash: input.context.contentRequirementManifest.contentRequirementManifestHash,
      craftingEconomyCatalogHash: input.context.craftingEconomyCatalog.craftingEconomyCatalogHash,
      contextSelectionHash: input.context.contextSelectionHash,
      factionDemandKeys: input.context.factionDemands.map(demand => demand.sourceDemandKey),
      actorDemandKeys: input.context.actorDemands.map(demand => demand.sourceDemandKey),
    }),
    createdAt: input.createdAt,
  }
  if (!same(body.coverage.requiredActorRequirementKeys, body.coverage.coveredActorRequirementKeys)
    || !same(body.coverage.requiredFactionRequirementKeys, body.coverage.coveredFactionRequirementKeys)
    || !same(body.coverage.requiredVendorActorReservationKeys, body.coverage.coveredVendorActorReservationKeys)
    || !same(body.coverage.requiredRegionKeys, body.coverage.regionsWithResidentActors)
    || !same(body.coverage.protectedQuestActorKeys, body.coverage.protectedQuestActorKeysWithProtection)
    || !same(body.coverage.functionalMortalActorKeys, body.coverage.functionalMortalActorKeysWithReplacement)) fail(new SfProjectCopyText("/source_0231cd06399c98e2f7da10ac",'角色/势力需求、地区居民、关键保护或服务连续性没有闭合'))
  return { ...body, npcRuntimeCatalogHash: await hashProductProductionValueV2(body) }
}

function draftFromArtifact(artifact: TextOpenWorldNpcRuntimeCatalogV1, context: TextOpenWorldNpcRuntimeInputContextV1): unknown {
  const baseActors = artifact.actors.filter(actor => actor.demandKind !== 'service-replacement')
  const hasReuses = baseActors.some(actor => actor.sourceRefs.length > 1) || artifact.factions.some(faction => faction.sourceRefs.length > 1)
  const hasVendorReuse = context.actorDemands.some(demand => demand.demandKind === 'vendor-service'
    && baseActors.some(actor => actor.sourceDemandKey !== demand.sourceDemandKey && actor.sourceRefs.includes(demand.sourceDemandKey)))
  return {
    schema: 'storyforge.text-open-world-npc-runtime-draft', version: hasVendorReuse ? 3 : hasReuses ? 2 : 1,
    factions: context.factionDemands.map(demand => {
      const matches = artifact.factions.filter(faction => faction.sourceRefs.includes(demand.sourceDemandKey))
      if (matches.length !== 1) fail(new SfProjectCopyText("/source_5719614d4d22c6301e6c1c85",'势力需求缺少唯一身份映射'))
      const faction = matches[0]!
      const primary = context.factionDemands.find(row => row.sourceDemandKey === faction.sourceDemandKey) ?? fail(new SfProjectCopyText("/source_8805d44675ccd8b30fa1507b",'势力主身份需求不存在'))
      return primary.demandNumber !== demand.demandNumber
        ? { demandNumber: demand.demandNumber, reuseFactionDemandNumber: primary.demandNumber }
        : { demandNumber: demand.demandNumber, description: faction.description, publicGoal: faction.publicGoal, moralityMultiplier: faction.moralityMultiplier }
    }),
    actors: context.actorDemands.map(demand => {
      const matches = baseActors.filter(actor => actor.sourceRefs.includes(demand.sourceDemandKey))
      if (matches.length !== 1) fail(new SfProjectCopyText("/source_7f628f711c8352371add9cd7",'角色需求缺少唯一身份映射'))
      const actor = matches[0]!
      const primary = context.actorDemands.find(row => row.sourceDemandKey === actor.sourceDemandKey) ?? fail(new SfProjectCopyText("/source_0266b144c7628274206162aa",'角色主身份需求不存在'))
      if (primary.demandNumber !== demand.demandNumber) return { demandNumber: demand.demandNumber, reuseActorDemandNumber: primary.demandNumber }
      const faction = artifact.factions.find(row => row.key === actor.factionKey)
      return {
        demandNumber: demand.demandNumber, name: actor.name, biography: actor.biography, portrayal: actor.portrayal,
        factionNumber: actor.factionKey === null ? 0 : (context.factionDemands.find(row => row.sourceDemandKey === faction?.sourceDemandKey)?.demandNumber ?? fail(new SfProjectCopyText("/source_666cad68eabd22733983c829",'角色势力身份不存在'))),
        scheduleActivities: actor.runtimeMode === 'rule-driven'
          ? artifact.schedules.find(schedule => schedule.actorKey === actor.key)!.entries.map(entry => entry.activity) : [],
      }
    }),
    attitudeBands: artifact.relationshipPolicy.attitudeBands.map(band => ({ attitude: band.attitude, label: band.label, greetingTone: band.greetingTone })),
  }
}

export async function validateTextOpenWorldNpcRuntimeCatalogV1(input: {
  artifact: TextOpenWorldNpcRuntimeCatalogV1
  context: TextOpenWorldNpcRuntimeInputContextV1
}): Promise<TextOpenWorldNpcRuntimeCatalogV1> {
  if (input.artifact.schema !== 'storyforge.text-open-world-npc-runtime-catalog' || input.artifact.version !== 1
    || !isSha256Hash(input.artifact.npcRuntimeCatalogHash)) fail(new SfProjectCopyText("/source_ebba8f77949104c6fedaa269",'NpcRuntimeCatalog身份或Hash字段无效'))
  integer(input.artifact.createdAt, 'createdAt', 0, Number.MAX_SAFE_INTEGER)
  const context = await parseContext(canonicalProductProductionJsonV2(input.context))
  const draft = parseDraft(draftFromArtifact(input.artifact, context), context)
  const rebuilt = await createArtifact({ context, draft, createdAt: input.artifact.createdAt })
  if (canonicalProductProductionJsonV2(rebuilt) !== canonicalProductProductionJsonV2(input.artifact)) fail(new SfProjectCopyText("/source_1f70581a7180273639c4cf05",'角色层级、保护、日程、关系或服务连续性被篡改'))
  return structuredClone(input.artifact)
}

export async function projectTextOpenWorldNpcRuntimeCatalogAuthorEditableDraftV1(input: {
  artifact: TextOpenWorldNpcRuntimeCatalogV1
  context: TextOpenWorldNpcRuntimeInputContextV1 | string
}): Promise<unknown> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const artifact = await validateTextOpenWorldNpcRuntimeCatalogV1({ artifact: input.artifact, context })
  return structuredClone(draftFromArtifact(artifact, context))
}

export async function rebuildTextOpenWorldNpcRuntimeCatalogFromAuthorEditableDraftV1(input: {
  baseArtifact: TextOpenWorldNpcRuntimeCatalogV1
  context: TextOpenWorldNpcRuntimeInputContextV1 | string
  draft: unknown
}): Promise<TextOpenWorldNpcRuntimeCatalogV1> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const baseArtifact = await validateTextOpenWorldNpcRuntimeCatalogV1({ artifact: input.baseArtifact, context })
  const artifact = await createArtifact({
    context,
    draft: parseDraft(input.draft, context),
    createdAt: baseArtifact.createdAt,
  })
  return validateTextOpenWorldNpcRuntimeCatalogV1({ artifact, context })
}

function systemPrompt(context: TextOpenWorldNpcRuntimeInputContextV1, locale?: LangCode): string {
  return [
    sfProductionInstructionText(locale, "/source_2df4e255e3850f841c87ee6a", '你是StoryForge文字开放世界NPC Runtime Catalog Designer。人物小传与演绎说明保持完整文本资产；代码负责角色层级、Agent/规则模式、保护、死亡、日程结构、服务替代、稳定键、关系阈值和运行绑定。'),
    ((sfInstructionP0,sfInstructionP1) => sfProductionInstructionText(locale, "/source_bcb5537321d33f4fde6eabf6", `factions共${sfInstructionP0}项、actors共${sfInstructionP1}项，必须按demandNumber顺序精确覆盖。factionNumber为0表示无阵营，否则从1开始引用factions。`, {p0:sfInstructionP0,p1:sfInstructionP1}))(`${(context.factionDemands.length)}`,`${(context.actorDemands.length)}`),
    sfProductionInstructionText(locale, "/source_9ff915caa3845b050bc967a1", 'agent-maintained角色的scheduleActivities必须为空；rule-driven角色必须依次填写清晨、白天、傍晚、夜晚四条简单活动。moralityMultiplier只能是-1、0、1，表示该势力如何看待玩家道德方向。'),
    sfProductionInstructionText(locale, "/source_e5778b22d24d4c461dc4b91d", '只写姓名、小传、演绎、日常活动、势力目标和三档招呼语气。不得输出Actor/Faction/Service/Schedule Key、保护/死亡策略、Action、Scene、Condition、Effect、Quest绑定或数值阈值。'),
    context.vendorIdentityContract
      ? sfProductionInstructionText(locale, "/source_88094ce087149eababec050a", '同一人物或势力必须显式复用：使用version:3，复用行仅含demandNumber及reuseActorDemandNumber（势力用reuseFactionDemandNumber），引用前面已有固定身份的内容需求。未预留的任务角色可复用；vendor-service商店岗位也可绑定同地区、同homeLocationKey的固定content-requirement角色，多家店可由一人经营。两个固定内容人物不能合并，不按姓名猜测，不得引用另一岗位、别名或不同地点人物。目标保留完整小传、演绎、阵营与家园，所有服务和任务来源汇总，采用最强保护；任一角色需求为agent-maintained时目标scheduleActivities必须[]。旧version:1/2仍有效但不允许商店岗位复用。')
      : sfProductionInstructionText(locale, "/source_712c126317379df61b6d8708", '若任务需求明确指向前面已经预留的同一人物或势力，使用version:2并将该需求行仅写为{"demandNumber":本项编号,"reuseActorDemandNumber":前面的角色需求编号}，或势力行的reuseFactionDemandNumber；目标必须已有fixedActorKey/fixedFactionKey，当前需求必须没有预留身份。不同人物不得因名字相近而合并，两个预留身份及商店岗位不能合并。同一人物只保留目标行的小传/演绎；若任一复用需求是agent-maintained，目标行scheduleActivities填[]，代码保留全部任务与最强保护。没有复用的旧version:1仍有效。'),
    sfProductionInstructionText(locale, "/source_0012c3f653d9164410da96cd", '只输出字段精确的JSON：'),
    '{"schema":"storyforge.text-open-world-npc-runtime-draft","version":1,"factions":[{"demandNumber":1,"description":"...","publicGoal":"...","moralityMultiplier":0}],"actors":[{"demandNumber":1,"name":"...","biography":"...","portrayal":"...","factionNumber":0,"scheduleActivities":[]}],"attitudeBands":[{"attitude":"bad","label":"...","greetingTone":"..."},{"attitude":"neutral","label":"...","greetingTone":"..."},{"attitude":"good","label":"...","greetingTone":"..."}]}',
  ].join('\n')
}

async function defaultModelRunner(input: Parameters<TextOpenWorldNpcRuntimeModelRunnerV1>[0]): Promise<TextOpenWorldNpcRuntimeModelExecutionV1> {
  const result: ChatResult = {}
  const response = await runConfiguredProductionTextV1({
    projectId: input.projectId, requirementKey: input.requirementKey,
    expectedCapabilityHash: input.expectedCapabilityHash, category: input.category,
    messages: [{ role: 'system', content: input.system }, { role: 'user', content: ((sfInstructionP02) => sfProductionInstructionText(input.instructionLocale, "/source_66c831ef06fcf8cefc2d89a3", `以下是已登记并验签的NPC运行目录输入：\n<npc-runtime-input>\n${sfInstructionP02}\n</npc-runtime-input>`, {p0:sfInstructionP02}))(`${(input.contextText)}`) }],
    maximumOutputTokens: input.maximumOutputTokens, signal: input.signal, result, responseFormat: 'json_object',
  })
  return { output: response.output, bindingReceipt: response.bindingReceipt, usage: result.usage ?? null }
}

export function createTextOpenWorldNpcRuntimeCatalogExecutorV1(options: {
  runModel?: TextOpenWorldNpcRuntimeModelRunnerV1
  now?: () => number
} = {}): ProductProductionTaskExecutorV1 {
  const runModel = options.runModel ?? defaultModelRunner; const now = options.now ?? Date.now
  return async execution => {
    execution = captureTextOpenWorldTaskExecutionInputV1(execution)
    await assertTextOpenWorldBuildNewWorkV1({ scope: execution.scope, productionId: execution.productionId,
      buildId: execution.buildId, operation: '执行新的文字开放世界制作任务' })
    if (execution.signal.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
    if (execution.task.taskKey !== 'p8.catalog.npc-runtime' || execution.task.skillId !== SKILL_ID || execution.task.executionMode !== 'model') fail(new SfProjectCopyText("/source_a657ab8c95459b7878592c0a",'executor只接受P8 NPC Runtime任务'))
    if (canonicalProductProductionJsonV2(execution.task.outputArtifactKeys) !== canonicalProductProductionJsonV2(['text-open-world.npc-runtime-catalog'])) fail(new SfProjectCopyText("/source_d0785b974c5e911c827ee0d9",'NPC Runtime输出Artifact集合不精确'))
    if (execution.task.capabilityRequirementKeys.length !== 1) fail(new SfProjectCopyText("/source_8e3ffb9704ac18c15268003e",'NPC Runtime需要唯一文本capability binding'))
    const requirementKey = execution.task.capabilityRequirementKeys[0]!; const binding = execution.capabilityBindings.find(item => item.requirementKey === requirementKey)
    if (!binding) fail(new SfProjectCopyText("/source_b8f6c371c11e1dbf2e418c98",'NPC Runtime缺少文本capability binding'))
    const context = await parseContext(execution.contextText); const prompt = systemPrompt(context, execution.instructionLocale); const startedAt = performance.now()
    const response = await runModel({
      instructionLocale: execution.instructionLocale,
      projectId: execution.scope.projectId, requirementKey, expectedCapabilityHash: binding.bindingHash,
      category: SKILL_ID,
      system: prompt, contextText: execution.contextText,
      maximumOutputTokens: Math.max(1, Math.min(32_000, execution.task.budgetReservation.outputTokens)), signal: execution.signal,
    })
    if (response.bindingReceipt.capabilityHash !== binding.bindingHash) fail(new SfProjectCopyText("/source_246980318a20a218c0b88ab1",'执行时文本capability与Plan binding不一致'))
    const draft = parseDraft(parseProductionModelJsonObjectV1(response.output, 'text-open-world-npc-runtime'), context)
    const artifact = await validateTextOpenWorldNpcRuntimeCatalogV1({
      artifact: await createArtifact({ context, draft, createdAt: integer(now(), 'createdAt', 0, Number.MAX_SAFE_INTEGER) }), context,
    })
    return {
      artifacts: [{
        artifactKey: 'text-open-world.npc-runtime-catalog', kind: 'text-open-world.npc-runtime-catalog', payload: artifact,
        quality: { actorRequirementsCovered: true, factionRequirementsCovered: true, importantActorsProtected: true, ordinarySchedulesComplete: true, functionalServicesReplaceable: true },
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
