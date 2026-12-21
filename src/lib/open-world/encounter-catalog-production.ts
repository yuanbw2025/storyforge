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
  TextOpenWorldPlayerBuildV1,
  TextOpenWorldProgressionCatalogsV1,
  TextOpenWorldQuestSkeletonsV1,
  TextOpenWorldRegionNarrativePacksV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope } from '../workspace/scope'
import { validateTextOpenWorldGameplayRulesetSkeletonV1 } from './gameplay-ruleset'

const SKILL_ID = 'text-open-world.production.encounter-catalog.v1'
const ARCHETYPES = ['balanced', 'brute', 'swift', 'armored'] as const
const INTENSITIES = ['ordinary', 'dangerous', 'boss'] as const
const ENEMY_FAMILY_TAG_PREFIX = 'enemy-family:'

interface EncounterDemandV1 {
  demandNumber: number
  sourceDemandKey: string
  demandKind: 'enemy-requirement' | 'encounter-requirement' | 'region-baseline'
  requirementKey: string | null
  title: string
  description: string
  requestedTraits: string[]
  criticality: 'ordinary' | 'important' | 'protected'
  regionKey: string
  candidateLocationKeys: string[]
  questObjectiveKeys: string[]
}

export interface TextOpenWorldEncounterCatalogInputContextV1 {
  schema: 'storyforge.text-open-world-encounter-catalog-input'
  version: 1 | 2
  productInstanceKey: string
  gameplayRuleset: TextOpenWorldGameplayRulesetSkeletonV1
  playerBuild: TextOpenWorldPlayerBuildV1
  regionNarrativePacks: TextOpenWorldRegionNarrativePacksV1
  questSkeletons: TextOpenWorldQuestSkeletonsV1
  contentRequirementManifest: TextOpenWorldContentRequirementManifestV1
  progressionCatalogs: TextOpenWorldProgressionCatalogsV1
  encounterDemands: EncounterDemandV1[]
  contextSelectionHash: string
}

export interface TextOpenWorldEncounterCatalogModelExecutionV1 {
  output: string
  bindingReceipt: ProviderBindingReceiptV1
  usage: { inputTokens: number; outputTokens: number } | null
}

export type TextOpenWorldEncounterCatalogModelRunnerV1 = (input: {
  instructionLocale?: LangCode
  projectId: number
  requirementKey: string
  expectedCapabilityHash: string
  category: string
  system: string
  contextText: string
  maximumOutputTokens: number
  signal: AbortSignal
}) => Promise<TextOpenWorldEncounterCatalogModelExecutionV1>

interface EncounterDraftV1 {
  encounters: Array<{
    demandNumber: number
    enemyTitle: string
    enemyDescription: string
    enemyTags: string[]
    enemyArchetype: typeof ARCHETYPES[number]
    encounterTitle: string
    encounterDescription: string
    locationNumber: number
    recommendedLevel: number
    intensity: typeof INTENSITIES[number]
    enemyCount: number
    openingText: string
    victoryText: string
    defeatText: string
  }>
}

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_2790d9e5fef8aa7bd584b309", `[text-open-world-encounter-catalog] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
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
function strings(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > maximum) fail(((sfDetailP07,sfDetailP13)=>new SfProjectCopyText("/source_a15c635574e6aff2e60ba5de",`${sfDetailP07}必须是1到${sfDetailP13}项数组`,{p0:sfDetailP07,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  const result = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 300))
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

function questForObjective(context: Pick<TextOpenWorldEncounterCatalogInputContextV1, 'questSkeletons'>, objectiveKey: string) {
  const objective = context.questSkeletons.objectives.find(item => item.key === objectiveKey) ?? fail(((sfDetailP014)=>new SfProjectCopyText("/source_5018c9d852d6c674dbab9003",`Requirement引用未知Objective:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(objectiveKey)))
  return context.questSkeletons.quests.find(item => item.key === objective.questKey) ?? fail(((sfDetailP015)=>new SfProjectCopyText("/source_16122142ab4ab087a45d95c3",`Objective缺少Quest:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(objectiveKey)))
}

function buildEncounterDemands(input: {
  regionPacks: TextOpenWorldRegionNarrativePacksV1
  quests: TextOpenWorldQuestSkeletonsV1
  manifest: TextOpenWorldContentRequirementManifestV1
  version: 1 | 2
}): EncounterDemandV1[] {
  const demands: EncounterDemandV1[] = []
  const initialPack = input.regionPacks.packs[0] ?? fail(new SfProjectCopyText("/source_ba699d151ee15eef519f0f85",'RegionNarrativePacks为空'))
  const requirements = input.manifest.requirements.filter(requirement => requirement.ownerTaskKey === 'p8.catalog.encounters')
  requirements.forEach(requirement => {
    if ((requirement.kind !== 'enemy' && requirement.kind !== 'encounter') || requirement.sourceReservationKey !== null
      || requirement.binding.status !== 'catalog-unbound' || requirement.binding.definitionKeys.length) fail(((sfDetailP016)=>new SfProjectCopyText("/source_c4d4aee3b4c306e6d809f43b",`遭遇目录收到非法需求:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(requirement.key)))
    const objectiveKeys = requirement.consumerRefs.filter(ref => ref.kind === 'quest-objective').map(ref => ref.consumerKey)
    if (!objectiveKeys.length) fail(((sfDetailP017)=>new SfProjectCopyText("/source_1987d2eec00ee6c6f325ccee",`敌人/遭遇需求必须至少服务一个Quest Objective:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(requirement.key)))
    const relatedQuests = objectiveKeys.map(objectiveKey => questForObjective({ questSkeletons: input.quests }, objectiveKey))
    const regionKey = relatedQuests[0]!.regionKeys[0] ?? initialPack.regionKey
    const regionPack = input.regionPacks.packs.find(pack => pack.regionKey === regionKey) ?? initialPack
    // A quest may cross regions. Keep the historical v1 projection for frozen
    // requests, but let new requests select any location owned by its regions.
    const candidatePacks = input.version === 1 ? [regionPack] : input.regionPacks.packs
      .filter(pack => relatedQuests.some(quest => quest.regionKeys.includes(pack.regionKey)))
    const questLocations = [...new Set(relatedQuests.flatMap(quest => quest.locationKeys))]
    if (input.version === 2 && questLocations.some(locationKey => candidatePacks
      .filter(pack => pack.locationPlans.some(plan => plan.locationKey === locationKey)).length !== 1)) {
      fail(((sfDetailP018)=>new SfProjectCopyText("/source_ac30814be105003801f7a441",`遭遇任务地点必须属于唯一的关联地区:${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(requirement.key)))
    }
    const selectedLocations = questLocations.filter(locationKey => candidatePacks
      .some(pack => pack.locationPlans.some(plan => plan.locationKey === locationKey)))
    const candidateLocationKeys = selectedLocations.length ? selectedLocations
      : candidatePacks.flatMap(pack => pack.locationPlans.map(plan => plan.locationKey))
    if (!candidateLocationKeys.length) fail(((sfDetailP019)=>new SfProjectCopyText("/source_0e39eee299538e56aa3a90a9",`遭遇需求没有候选地点:${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(requirement.key)))
    for (let index = 0; index < requirement.minimumCount; index += 1) demands.push({
      demandNumber: demands.length + 1,
      sourceDemandKey: `${requirement.key}.${String(index + 1).padStart(3, '0')}`,
      demandKind: requirement.kind === 'enemy' ? 'enemy-requirement' : 'encounter-requirement',
      requirementKey: requirement.key,
      title: requirement.minimumCount === 1 ? requirement.title : `${requirement.title} ${index + 1}`,
      description: requirement.description,
      requestedTraits: requirement.requestedTraits,
      criticality: requirement.criticality,
      regionKey: regionPack.regionKey,
      candidateLocationKeys,
      questObjectiveKeys: objectiveKeys,
    })
  })
  input.regionPacks.packs.forEach(pack => demands.push({
    demandNumber: demands.length + 1,
    sourceDemandKey: `region-baseline.${pack.regionKey}`,
    demandKind: 'region-baseline',
    requirementKey: null,
    title: `${pack.identity.title}基础遭遇`,
    description: `${pack.identity.localConflict}；遭遇用于地区探索和成长资源循环，不触发关键故事。`,
    requestedTraits: [pack.identity.fantasy, ...pack.tensions.slice(0, 2).map(tension => tension.pressureAxis)],
    criticality: 'ordinary',
    regionKey: pack.regionKey,
    candidateLocationKeys: pack.locationPlans
      .filter(plan => plan.requiredFunctions.includes('combat') || plan.contentRisk !== 'safe')
      .map(plan => plan.locationKey).concat(pack.locationPlans.map(plan => plan.locationKey)).filter((key, index, all) => all.indexOf(key) === index),
    questObjectiveKeys: [],
  }))
  if (demands.length > 80) fail(new SfProjectCopyText("/source_32eba76efa4c910ecbafb225",'遭遇需求超过单Build首版上限80'))
  return demands
}

async function validateUpstream(context: Omit<TextOpenWorldEncounterCatalogInputContextV1, 'contextSelectionHash'>): Promise<void> {
  const { gameplayRuleset, playerBuild, regionNarrativePacks, questSkeletons, contentRequirementManifest, progressionCatalogs } = context
  await validateTextOpenWorldGameplayRulesetSkeletonV1({ artifact: gameplayRuleset })
  for (const [value, hashKey, label] of [
    [playerBuild, 'playerBuildHash', 'PlayerBuild'],
    [regionNarrativePacks, 'regionNarrativePacksHash', 'RegionNarrativePacks'],
    [questSkeletons, 'questSkeletonsHash', 'QuestSkeletons'],
    [contentRequirementManifest, 'contentRequirementManifestHash', 'ContentRequirementManifest'],
    [progressionCatalogs, 'progressionCatalogsHash', 'ProgressionCatalogs'],
  ] as const) await assertOwnHash(value as unknown as Record<string, unknown>, hashKey, label)
  if (gameplayRuleset.productInstanceKey !== context.productInstanceKey || playerBuild.productInstanceKey !== context.productInstanceKey
    || regionNarrativePacks.productInstanceKey !== context.productInstanceKey || questSkeletons.productInstanceKey !== context.productInstanceKey
    || contentRequirementManifest.productInstanceKey !== context.productInstanceKey || progressionCatalogs.productInstanceKey !== context.productInstanceKey
    || contentRequirementManifest.questSkeletonsHash !== questSkeletons.questSkeletonsHash
    || progressionCatalogs.questSkeletonsHash !== questSkeletons.questSkeletonsHash
    || progressionCatalogs.contentRequirementManifestHash !== contentRequirementManifest.contentRequirementManifestHash
    || progressionCatalogs.governance.allRuntimeBindingsUnbound !== true) fail(new SfProjectCopyText("/source_5eba7c7e8c235b0869ed1f87",'Encounter Catalog上游身份、引用或未绑定边界无效'))
  const expected = buildEncounterDemands({ regionPacks: regionNarrativePacks, quests: questSkeletons, manifest: contentRequirementManifest, version: context.version })
  if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(context.encounterDemands)) fail(new SfProjectCopyText("/source_69f5f1ef6cecc0f621064bd2",'encounterDemands不是上游确定性投影'))
  const combatObjectives = questSkeletons.objectives.filter(objective => objective.playerIntent === 'combat')
  combatObjectives.forEach(objective => {
    if (!contentRequirementManifest.requirements.some(requirement =>
      (requirement.kind === 'enemy' || requirement.kind === 'encounter')
      && requirement.consumerRefs.some(ref => ref.kind === 'quest-objective' && ref.consumerKey === objective.key))) {
      fail(((sfDetailP020)=>new SfProjectCopyText("/source_a52dc524bdedb4567e72d765",`战斗Objective缺少敌人/遭遇需求:${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(objective.key)))
    }
  })
}

async function loadContext(input: { scope: WorkspaceScope; productionId: number; buildId: number }): Promise<TextOpenWorldEncounterCatalogInputContextV1> {
  const [production, build, rows] = await Promise.all([
    db.productProductions.get(input.productionId), db.productBuilds.get(input.buildId),
    readAcceptedBuildArtifacts({ scope: input.scope, buildId: input.buildId }),
  ])
  if (!production || production.productType !== 'text-open-world'
    || !await assertRecordInScope(input.scope, 'productProductions', production, { owner: 'work' })) fail(new SfProjectCopyText("/source_20b37e88b30e27589ed461bf",'Production不存在、跨Work或类型错误'))
  if (!build || build.productionId !== production.id
    || !await assertRecordInScope(input.scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_403d7d07be76a6a31efc5de6",'Build不属于当前Production/Work'))
  const keys = [
    'text-open-world.gameplay-ruleset-skeleton', 'text-open-world.player-build', 'text-open-world.region-narrative-packs',
    'text-open-world.quest-skeletons', 'text-open-world.content-requirement-manifest', 'text-open-world.progression-catalogs',
  ] as const
  const rowsByKey = Object.fromEntries(keys.map(key => [key, unique(rows, key)])) as Record<typeof keys[number], ProductBuildArtifactRecordV1>
  const gameplayRuleset = artifact<TextOpenWorldGameplayRulesetSkeletonV1>(rowsByKey[keys[0]], keys[0])
  const playerBuild = artifact<TextOpenWorldPlayerBuildV1>(rowsByKey[keys[1]], keys[1])
  const regionNarrativePacks = artifact<TextOpenWorldRegionNarrativePacksV1>(rowsByKey[keys[2]], keys[2])
  const questSkeletons = artifact<TextOpenWorldQuestSkeletonsV1>(rowsByKey[keys[3]], keys[3])
  const contentRequirementManifest = artifact<TextOpenWorldContentRequirementManifestV1>(rowsByKey[keys[4]], keys[4])
  const progressionCatalogs = artifact<TextOpenWorldProgressionCatalogsV1>(rowsByKey[keys[5]], keys[5])
  const payloads = [gameplayRuleset, playerBuild, regionNarrativePacks, questSkeletons, contentRequirementManifest, progressionCatalogs]
  for (let index = 0; index < keys.length; index += 1) {
    if (await hashProductProductionValueV2(payloads[index]) !== rowsByKey[keys[index]].contentHash) fail(((sfDetailP021)=>new SfProjectCopyText("/source_b9da61e79ac71dadf8662531",`Artifact行Hash不匹配:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(keys[index])))
  }
  const body: Omit<TextOpenWorldEncounterCatalogInputContextV1, 'contextSelectionHash'> = {
    schema: 'storyforge.text-open-world-encounter-catalog-input', version: 2, productInstanceKey: production.productionKey,
    gameplayRuleset, playerBuild, regionNarrativePacks, questSkeletons, contentRequirementManifest, progressionCatalogs,
    encounterDemands: buildEncounterDemands({ regionPacks: regionNarrativePacks, quests: questSkeletons, manifest: contentRequirementManifest, version: 2 }),
  }
  await validateUpstream(body)
  const context = { ...body, contextSelectionHash: await hashProductProductionValueV2(body) }

  return context
}

export async function readTextOpenWorldEncounterCatalogInputContextV1(input: AssembleContextInput): Promise<string> {
  if (!input.scope || !Number.isSafeInteger(input.productProductionId) || !Number.isSafeInteger(input.productBuildId)) fail(new SfProjectCopyText("/source_c0b49ecc6b1fbd8757c9ccf2",'Context读取缺少scope/production/build selector'))
  return canonicalProductProductionJsonV2(await loadContext({ scope: input.scope, productionId: input.productProductionId!, buildId: input.productBuildId! }))
}

async function parseContext(value: string): Promise<TextOpenWorldEncounterCatalogInputContextV1> {
  let context: TextOpenWorldEncounterCatalogInputContextV1
  try { context = JSON.parse(value) as TextOpenWorldEncounterCatalogInputContextV1 } catch { return fail(new SfProjectCopyText("/source_a4a7993371d492fa2bcb3cbe",'Context JSON损坏')) }
  if (context.schema !== 'storyforge.text-open-world-encounter-catalog-input' || (context.version !== 1 && context.version !== 2)) fail(new SfProjectCopyText("/source_7ae0abd42dc46a8c697bbe5d",'Context身份无效'))
  const { contextSelectionHash, ...body } = context
  await validateUpstream(body)
  if (!isSha256Hash(contextSelectionHash) || await hashProductProductionValueV2(body) !== contextSelectionHash) fail(new SfProjectCopyText("/source_efc339741d1d8f6fbff06ee7",'Context选择Hash不匹配'))

  return context
}

function parseDraft(value: unknown, context: TextOpenWorldEncounterCatalogInputContextV1): EncounterDraftV1 {
  const root = record(value, 'draft'); exactKeys(root, ['schema', 'version', 'encounters'], 'draft')
  if (root.schema !== 'storyforge.text-open-world-encounter-catalog-draft' || root.version !== 1) fail(new SfProjectCopyText("/source_2e1053776524519cfa76c83f",'draft schema/version无效'))
  if (!Array.isArray(root.encounters) || root.encounters.length !== context.encounterDemands.length) {
    fail(((sfDetailP022)=>new SfProjectCopyText("/source_aa654cd7844cf7b18cfac7e9",`encounters必须与${sfDetailP022}项需求一一对应`,{p0:sfDetailP022}))(sfCopyParameter(context.encounterDemands.length)))
  }
  const encounters = root.encounters.map((item, index) => {
    const row = record(item, `encounters[${index}]`)
    exactKeys(row, [
      'demandNumber', 'enemyTitle', 'enemyDescription', 'enemyTags', 'enemyArchetype', 'encounterTitle',
      'encounterDescription', 'locationNumber', 'recommendedLevel', 'intensity', 'enemyCount', 'openingText', 'victoryText', 'defeatText',
    ], `encounters[${index}]`)
    const demandNumber = integer(row.demandNumber, `encounters[${index}].demandNumber`, 1, context.encounterDemands.length)
    const demand = context.encounterDemands[demandNumber - 1]!
    return {
      demandNumber,
      enemyTitle: text(row.enemyTitle, `encounters[${index}].enemyTitle`, 200),
      enemyDescription: text(row.enemyDescription, `encounters[${index}].enemyDescription`),
      enemyTags: strings(row.enemyTags, `encounters[${index}].enemyTags`, 8),
      enemyArchetype: enumValue(row.enemyArchetype, ARCHETYPES, `encounters[${index}].enemyArchetype`),
      encounterTitle: text(row.encounterTitle, `encounters[${index}].encounterTitle`, 200),
      encounterDescription: text(row.encounterDescription, `encounters[${index}].encounterDescription`),
      locationNumber: integer(row.locationNumber, `encounters[${index}].locationNumber`, 1, demand.candidateLocationKeys.length),
      recommendedLevel: integer(
        row.recommendedLevel,
        `encounters[${index}].recommendedLevel`,
        context.gameplayRuleset.progression.acceptanceLevelRange.minimum,
        context.gameplayRuleset.progression.acceptanceLevelRange.maximum,
      ),
      intensity: enumValue(row.intensity, INTENSITIES, `encounters[${index}].intensity`),
      enemyCount: integer(row.enemyCount, `encounters[${index}].enemyCount`, 1, 5),
      openingText: text(row.openingText, `encounters[${index}].openingText`),
      victoryText: text(row.victoryText, `encounters[${index}].victoryText`),
      defeatText: text(row.defeatText, `encounters[${index}].defeatText`),
    }
  })
  const numbers = encounters.map(encounter => encounter.demandNumber)
  if (numbers.some((number, index) => number !== index + 1) || new Set(numbers).size !== context.encounterDemands.length) fail(new SfProjectCopyText("/source_5aa1c45911b1568cd38afb46",'encounters必须按需求顺序精确覆盖'))
  if (new Set(encounters.map(encounter => encounter.enemyTitle.toLocaleLowerCase('zh-CN'))).size !== encounters.length) fail(new SfProjectCopyText("/source_9a239fc0b0b1c7a2b92e5403",'敌人标题不得重复'))
  if (new Set(encounters.map(encounter => encounter.encounterTitle.toLocaleLowerCase('zh-CN'))).size !== encounters.length) fail(new SfProjectCopyText("/source_ac41affff3463ec3b242a310",'遭遇标题不得重复'))
  return { encounters }
}

function enemyStats(level: number, archetype: typeof ARCHETYPES[number]) {
  const base = { maximumHealth: 14 + level * 6, attack: 2 + level * 2, defense: level, criticalChance: 0.04 + Math.min(0.16, level * 0.005), initiative: 2 + level }
  if (archetype === 'brute') return { ...base, maximumHealth: base.maximumHealth + level * 4, attack: base.attack + level, initiative: Math.max(1, base.initiative - 2) }
  if (archetype === 'swift') return { ...base, maximumHealth: Math.max(1, base.maximumHealth - level * 2), criticalChance: Math.min(0.35, base.criticalChance + 0.05), initiative: base.initiative + level }
  if (archetype === 'armored') return { ...base, maximumHealth: base.maximumHealth + level * 2, defense: base.defense + level * 2, attack: Math.max(1, base.attack - 1) }
  return base
}

async function createArtifact(input: { context: TextOpenWorldEncounterCatalogInputContextV1; draft: EncounterDraftV1; createdAt: number }): Promise<TextOpenWorldEnemyEncounterCatalogV1> {
  const basicSkill = input.context.progressionCatalogs.skills.find(skill => skill.key === 'skill.player.basic-attack') ?? fail(new SfProjectCopyText("/source_c57731fc63a2c8f9a3c138ac",'ProgressionCatalog缺少基础攻击'))
  if (!basicSkill.combatResolutionPlan.required || basicSkill.combatResolutionPlan.powerNumerator === null
    || basicSkill.combatResolutionPlan.powerDenominator === null || basicSkill.combatResolutionPlan.flatDamage === null) fail(new SfProjectCopyText("/source_84c5db3317c0ba0c8d00a045",'基础攻击缺少战斗公式'))
  const enemies: TextOpenWorldEnemyEncounterCatalogV1['enemies'] = []
  const encounters: TextOpenWorldEnemyEncounterCatalogV1['encounters'] = []
  const strategies: TextOpenWorldEnemyEncounterCatalogV1['strategyProfiles'] = []
  const governedFamilyKeys = new Map<string, string>()
  input.draft.encounters.forEach((draft, index) => {
    const demand = input.context.encounterDemands[draft.demandNumber - 1]!
    const locationKey = demand.candidateLocationKeys[draft.locationNumber - 1]!
    const owners = input.context.regionNarrativePacks.packs
      .filter(pack => pack.locationPlans.some(plan => plan.locationKey === locationKey))
    if (input.context.version === 2 && owners.length !== 1) fail(((sfDetailP023)=>new SfProjectCopyText("/source_389b4dcfdc83ff4d2a93a434",`遭遇地点没有唯一地区:${sfDetailP023}`,{p0:sfDetailP023}))(sfCopyParameter(locationKey)))
    const regionKey = input.context.version === 2 ? owners[0]!.regionKey : demand.regionKey
    const number = String(index + 1).padStart(3, '0')
    const enemyKey = `enemy.catalog.${number}`
    const encounterKey = `encounter.catalog.${number}`
    const strategyKey = `strategy.enemy.${number}`
    const stats = enemyStats(draft.recommendedLevel, draft.enemyArchetype)
    const fulfilled = demand.requirementKey === null ? [] : [demand.requirementKey]
    const familyMarkers = draft.enemyTags.filter(tag => tag.startsWith(ENEMY_FAMILY_TAG_PREFIX))
    if (familyMarkers.length > 1) fail(((sfDetailP024)=>new SfProjectCopyText("/source_cdfd7f1048ace1f7f6e13209",`敌人只能声明一个家族标记:${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(demand.sourceDemandKey)))
    const familyMarker = familyMarkers[0] ?? null
    const familyLabel = familyMarker?.slice(ENEMY_FAMILY_TAG_PREFIX.length).trim() ?? ''
    if (familyMarker && !familyLabel) fail(((sfDetailP025)=>new SfProjectCopyText("/source_ac59453830ca9a11217519d8",`敌人家族标记为空:${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(demand.sourceDemandKey)))
    let familyKey = `enemy-family.catalog.${number}`
    if (familyLabel) {
      const existing = governedFamilyKeys.get(familyLabel)
      if (existing) familyKey = existing
      else {
        // Reuse the first member's encounter ordinal. This cannot collide
        // with an ungrouped enemy at another ordinal, while later members of
        // the same named family deliberately reuse the exact key.
        familyKey = `enemy-family.catalog.${number}`
        governedFamilyKeys.set(familyLabel, familyKey)
      }
    }
    strategies.push({ key: strategyKey, title: `${draft.enemyTitle}行动策略`, selection: 'ordered-skill-priority', prioritySkillKeys: [basicSkill.key], fallbackSkillKey: basicSkill.key })
    enemies.push({
      key: enemyKey, order: index + 1, familyKey, sourceDemandKey: demand.sourceDemandKey,
      title: draft.enemyTitle, description: draft.enemyDescription, tags: draft.enemyTags,
      regionKey, homeLocationKey: locationKey, level: draft.recommendedLevel,
      ...stats, skillKeys: [basicSkill.key], strategyProfileKey: strategyKey,
      fulfilledRequirementKeys: demand.demandKind === 'enemy-requirement' ? fulfilled : [],
      sourceRefs: [demand.sourceDemandKey],
      runtimeBinding: { status: 'runtime-partial', dropTableKey: null, dropRequirementKey: `drop-requirement.${enemyKey}`, presentationRefs: [] },
    })
    encounters.push({
      key: encounterKey, order: index + 1, sourceDemandKey: demand.sourceDemandKey,
      title: draft.encounterTitle, description: draft.encounterDescription, regionKey,
      locationKey, questObjectiveKeys: demand.questObjectiveKeys,
      enemyGroups: [{ key: `group.${encounterKey}.001`, enemyKey, count: draft.enemyCount, order: 1 }],
      recommendedLevel: draft.recommendedLevel,
      levelBand: { minimum: Math.max(1, draft.recommendedLevel - 1), maximum: Math.min(20, draft.recommendedLevel + 1) },
      difficultyProfileKey: 'standard', intensity: draft.intensity,
      escapePolicy: { allowed: true, failureConsumesTurn: true },
      defeatPolicy: { kind: 'retry-or-respawn', preservesWorldProgress: true },
      openingText: draft.openingText, victoryText: draft.victoryText, defeatText: draft.defeatText,
      fulfilledRequirementKeys: demand.demandKind === 'encounter-requirement' ? fulfilled : [], sourceRefs: [demand.sourceDemandKey],
      runtimeBinding: { status: 'runtime-unbound', questKeys: [], rewardContractKey: null, rewardRequirementKey: `reward-requirement.${encounterKey}`, presentationRefs: [] },
    })
  })
  const enemyRequirements = input.context.contentRequirementManifest.requirements.filter(requirement => requirement.kind === 'enemy' && requirement.ownerTaskKey === 'p8.catalog.encounters').map(requirement => requirement.key)
  const encounterRequirements = input.context.contentRequirementManifest.requirements.filter(requirement => requirement.kind === 'encounter' && requirement.ownerTaskKey === 'p8.catalog.encounters').map(requirement => requirement.key)
  const combatObjectiveKeys = input.context.questSkeletons.objectives.filter(objective => objective.playerIntent === 'combat').map(objective => objective.key)
  const combatObjectiveKeySet = new Set(combatObjectiveKeys)
  // Exploration and interaction objectives may also reference encounters.
  // Keep those consumer links without counting them as required combat.
  const coveredCombatObjectiveKeys = [...new Set(input.context.encounterDemands
    .flatMap(demand => demand.questObjectiveKeys)
    .filter(key => combatObjectiveKeySet.has(key)))].sort()
  const body: Omit<TextOpenWorldEnemyEncounterCatalogV1, 'enemyEncounterCatalogHash'> = {
    schema: 'storyforge.text-open-world-enemy-encounter-catalog', version: 1, productType: 'text-open-world', productInstanceKey: input.context.productInstanceKey,
    gameplayRulesetHash: input.context.gameplayRuleset.gameplayRulesetHash, playerBuildHash: input.context.playerBuild.playerBuildHash,
    regionNarrativePacksHash: input.context.regionNarrativePacks.regionNarrativePacksHash, questSkeletonsHash: input.context.questSkeletons.questSkeletonsHash,
    contentRequirementManifestHash: input.context.contentRequirementManifest.contentRequirementManifestHash,
    progressionCatalogsHash: input.context.progressionCatalogs.progressionCatalogsHash,
    rules: input.context.gameplayRuleset.combat,
    playerSkillResolutions: input.context.progressionCatalogs.skills.filter(skill => skill.combatResolutionPlan.required).map(skill => ({
      skillKey: skill.key, powerNumerator: skill.combatResolutionPlan.powerNumerator!,
      powerDenominator: skill.combatResolutionPlan.powerDenominator!, flatDamage: skill.combatResolutionPlan.flatDamage!,
    })),
    strategyProfiles: strategies, enemies, encounters,
    coverage: {
      requiredEnemyRequirementKeys: enemyRequirements,
      coveredEnemyRequirementKeys: [...new Set(enemies.flatMap(enemy => enemy.fulfilledRequirementKeys))],
      requiredEncounterRequirementKeys: encounterRequirements,
      coveredEncounterRequirementKeys: [...new Set(encounters.flatMap(encounter => encounter.fulfilledRequirementKeys))],
      combatObjectiveKeys, coveredCombatObjectiveKeys,
      requiredRegionKeys: input.context.regionNarrativePacks.packs.map(pack => pack.regionKey),
      coveredRegionKeys: [...new Set(encounters.map(encounter => encounter.regionKey))],
      uncoveredDemandKeys: [],
    },
    governance: {
      statOwner: 'deterministic-compiler', semanticOwner: 'model-validated', standardDifficultyOnly: true,
      friendlyNpcCombatants: false, elementsDisabled: true, everyCombatObjectiveCovered: true,
      rewardsAndDropsDeferred: true, encounterModuleReady: false,
    },
    basisHash: await hashProductProductionValueV2({
      gameplayRulesetHash: input.context.gameplayRuleset.gameplayRulesetHash,
      progressionCatalogsHash: input.context.progressionCatalogs.progressionCatalogsHash,
      questSkeletonsHash: input.context.questSkeletons.questSkeletonsHash,
      manifestHash: input.context.contentRequirementManifest.contentRequirementManifestHash,
      contextSelectionHash: input.context.contextSelectionHash,
      demandKeys: input.context.encounterDemands.map(demand => demand.sourceDemandKey),
    }),
    createdAt: input.createdAt,
  }
  const same = (left: string[], right: string[]) => canonicalProductProductionJsonV2([...left].sort()) === canonicalProductProductionJsonV2([...right].sort())
  if (!same(body.coverage.requiredEnemyRequirementKeys, body.coverage.coveredEnemyRequirementKeys)
    || !same(body.coverage.requiredEncounterRequirementKeys, body.coverage.coveredEncounterRequirementKeys)
    || !same(body.coverage.combatObjectiveKeys, body.coverage.coveredCombatObjectiveKeys)
    || !same(body.coverage.requiredRegionKeys, body.coverage.coveredRegionKeys)) fail(new SfProjectCopyText("/source_4b9d7b5f1fc8f2d45922281d",'敌人/遭遇/战斗Objective/地区覆盖不完整'))
  return { ...body, enemyEncounterCatalogHash: await hashProductProductionValueV2(body) }
}

function draftFromArtifact(artifact: TextOpenWorldEnemyEncounterCatalogV1, context: TextOpenWorldEncounterCatalogInputContextV1): unknown {
  return { schema: 'storyforge.text-open-world-encounter-catalog-draft', version: 1, encounters: artifact.encounters.map((encounter, index) => {
    const enemy = artifact.enemies[index] ?? fail(((sfDetailP026)=>new SfProjectCopyText("/source_9abe040f5b00ba930f3f2b48",`Encounter缺少同序Enemy:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(encounter.key)))
    const demand = context.encounterDemands[index]!
    const base = enemyStats(enemy.level, 'balanced')
    const archetype = (['balanced', 'brute', 'swift', 'armored'] as const).find(candidate =>
      canonicalProductProductionJsonV2(enemyStats(enemy.level, candidate)) === canonicalProductProductionJsonV2({
        maximumHealth: enemy.maximumHealth, attack: enemy.attack, defense: enemy.defense,
        criticalChance: enemy.criticalChance, initiative: enemy.initiative,
      })) ?? fail(((sfDetailP027,sfDetailP14)=>new SfProjectCopyText("/source_c811cc87f07a7b237caff0b2",`Enemy数值不属于确定性archetype:${sfDetailP027}:${sfDetailP14}`,{p0:sfDetailP027,p1:sfDetailP14}))(sfCopyParameter(enemy.key),sfCopyParameter(canonicalProductProductionJsonV2(base))))
    return {
      demandNumber: index + 1, enemyTitle: enemy.title, enemyDescription: enemy.description, enemyTags: enemy.tags,
      enemyArchetype: archetype, encounterTitle: encounter.title, encounterDescription: encounter.description,
      locationNumber: demand.candidateLocationKeys.indexOf(encounter.locationKey) + 1,
      recommendedLevel: encounter.recommendedLevel, intensity: encounter.intensity,
      enemyCount: encounter.enemyGroups[0]?.count ?? 0,
      openingText: encounter.openingText, victoryText: encounter.victoryText, defeatText: encounter.defeatText,
    }
  }) }
}

export async function validateTextOpenWorldEnemyEncounterCatalogV1(input: {
  artifact: TextOpenWorldEnemyEncounterCatalogV1
  context: TextOpenWorldEncounterCatalogInputContextV1
}): Promise<TextOpenWorldEnemyEncounterCatalogV1> {
  if (input.artifact.schema !== 'storyforge.text-open-world-enemy-encounter-catalog' || input.artifact.version !== 1
    || !isSha256Hash(input.artifact.enemyEncounterCatalogHash)) fail(new SfProjectCopyText("/source_24646085d132e7cfaacdea2b",'EnemyEncounterCatalog身份或Hash字段无效'))
  integer(input.artifact.createdAt, 'createdAt', 0, Number.MAX_SAFE_INTEGER)
  const context = await parseContext(canonicalProductProductionJsonV2(input.context))
  const draft = parseDraft(draftFromArtifact(input.artifact, context), context)
  const rebuilt = await createArtifact({ context, draft, createdAt: input.artifact.createdAt })
  if (canonicalProductProductionJsonV2(rebuilt) !== canonicalProductProductionJsonV2(input.artifact)) {
    fail(new SfProjectCopyText("/source_7467502e8e88149904aa0b3d",'遭遇需求覆盖、敌人数值、稳定键、奖励预留或运行绑定被篡改'))
  }
  return structuredClone(input.artifact)
}

export async function projectTextOpenWorldEncounterCatalogAuthorEditableDraftV1(input: {
  artifact: TextOpenWorldEnemyEncounterCatalogV1
  context: TextOpenWorldEncounterCatalogInputContextV1 | string
}): Promise<unknown> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const artifact = await validateTextOpenWorldEnemyEncounterCatalogV1({ artifact: input.artifact, context })
  return structuredClone(draftFromArtifact(artifact, context))
}

export async function rebuildTextOpenWorldEncounterCatalogFromAuthorEditableDraftV1(input: {
  baseArtifact: TextOpenWorldEnemyEncounterCatalogV1
  context: TextOpenWorldEncounterCatalogInputContextV1 | string
  draft: unknown
}): Promise<TextOpenWorldEnemyEncounterCatalogV1> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const baseArtifact = await validateTextOpenWorldEnemyEncounterCatalogV1({ artifact: input.baseArtifact, context })
  const artifact = await createArtifact({
    context,
    draft: parseDraft(input.draft, context),
    createdAt: baseArtifact.createdAt,
  })
  return validateTextOpenWorldEnemyEncounterCatalogV1({ artifact, context })
}

function systemPrompt(context: TextOpenWorldEncounterCatalogInputContextV1, locale?: LangCode): string {
  return [
    sfProductionInstructionText(locale, "/source_9542195641fa83091d306c9c", '你是StoryForge文字开放世界Enemy与Encounter Catalog Designer。你为每项encounterDemand设计一个敌人和一个可玩的单组遭遇；代码负责稳定键、数值公式、技能策略、任务消费者、奖励/掉落预留和运行绑定。'),
    ((sfInstructionP0) => sfProductionInstructionText(locale, "/source_9a23c9733d36f0ea25cbb0b2", `encounterDemands共有${sfInstructionP0}项，必须按demandNumber顺序精确覆盖。语义必须服从需求的title/description/requestedTraits、regionKey和候选地点；locationNumber是一基candidateLocationKeys序号。`, {p0:sfInstructionP0}))(`${(context.encounterDemands.length)}`),
    ...(context.version === 2 ? [
      sfProductionInstructionText(locale, "/source_df124913ece777d7e40cc27d", '跨地区需求的regionKey只是关联起始地区；敌人和遭遇的最终地区由所选地点的真实归属确定。locationNumber只能从本条需求的下列编号选取，不是全地图地点编号；不得把风沙、心理压力或友善居民编成可攻击敌人。'),
      JSON.stringify(context.encounterDemands.map(demand => ({ demandNumber: demand.demandNumber,
        locationOptions: demand.candidateLocationKeys.map((locationKey, index) => ({ locationNumber: index + 1, locationKey,
          regionKey: context.regionNarrativePacks.packs.find(pack => pack.locationPlans.some(plan => plan.locationKey === locationKey))!.regionKey,
        })),
      }))),
    ] : []),
    ((sfInstructionP02,sfInstructionP1) => sfProductionInstructionText(locale, "/source_13f0182386c83e6a1ffe036b", `enemyArchetype只能balanced/brute/swift/armored；recommendedLevel为${sfInstructionP02}到${sfInstructionP1}；intensity只能ordinary/dangerous/boss；enemyCount为1到5。若多个敌人属于同一家族，在enemyTags中使用完全一致的enemy-family:家族名标记；代码只把该标记编译成共享familyKey，不允许模型直接写运行键。保护需求通常不能靠极端等级制造主线锁死，首版战斗失败始终可重试或无代价复活。`, {p0:sfInstructionP02,p1:sfInstructionP1}))(`${(context.gameplayRuleset.progression.acceptanceLevelRange.minimum)}`,`${(context.gameplayRuleset.progression.acceptanceLevelRange.maximum)}`),
    sfProductionInstructionText(locale, "/source_17b98b3787c9710cad6e3d8f", '只写敌人、遭遇的可见语义和开战/胜利/失败文本。不要输出属性数值、技能键、任务键、奖励、掉落、Action、Effect、Condition或媒资引用。敌人与遭遇标题分别不得重复。'),
    sfProductionInstructionText(locale, "/source_0012c3f653d9164410da96cd", '只输出字段精确的JSON：'),
    '{"schema":"storyforge.text-open-world-encounter-catalog-draft","version":1,"encounters":[{"demandNumber":1,"enemyTitle":"...","enemyDescription":"...","enemyTags":["..."],"enemyArchetype":"balanced","encounterTitle":"...","encounterDescription":"...","locationNumber":1,"recommendedLevel":1,"intensity":"ordinary","enemyCount":1,"openingText":"...","victoryText":"...","defeatText":"..."}]}',
  ].join('\n')
}

async function defaultModelRunner(input: Parameters<TextOpenWorldEncounterCatalogModelRunnerV1>[0]): Promise<TextOpenWorldEncounterCatalogModelExecutionV1> {
  const result: ChatResult = {}
  const response = await runConfiguredProductionTextV1({
    projectId: input.projectId, requirementKey: input.requirementKey,
    expectedCapabilityHash: input.expectedCapabilityHash, category: input.category,
    messages: [{ role: 'system', content: input.system }, { role: 'user', content: ((sfInstructionP03) => sfProductionInstructionText(input.instructionLocale, "/source_fa66d7e0f5b6163c3f08a597", `以下是已登记并验签的敌人与遭遇目录输入：\n<encounter-catalog-input>\n${sfInstructionP03}\n</encounter-catalog-input>`, {p0:sfInstructionP03}))(`${(input.contextText)}`) }],
    maximumOutputTokens: input.maximumOutputTokens, signal: input.signal, result, responseFormat: 'json_object',
  })
  return { output: response.output, bindingReceipt: response.bindingReceipt, usage: result.usage ?? null }
}

export function createTextOpenWorldEncounterCatalogExecutorV1(options: {
  runModel?: TextOpenWorldEncounterCatalogModelRunnerV1
  now?: () => number
} = {}): ProductProductionTaskExecutorV1 {
  const runModel = options.runModel ?? defaultModelRunner; const now = options.now ?? Date.now
  return async execution => {
    execution = captureTextOpenWorldTaskExecutionInputV1(execution)
    await assertTextOpenWorldBuildNewWorkV1({ scope: execution.scope, productionId: execution.productionId,
      buildId: execution.buildId, operation: '执行新的文字开放世界制作任务' })
    if (execution.signal.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
    if (execution.task.taskKey !== 'p8.catalog.encounters' || execution.task.skillId !== SKILL_ID || execution.task.executionMode !== 'model') fail(new SfProjectCopyText("/source_e9f462d6ba9a56fb6805abdd",'executor只接受P8 Encounter Catalog任务'))
    if (canonicalProductProductionJsonV2(execution.task.outputArtifactKeys) !== canonicalProductProductionJsonV2(['text-open-world.enemy-encounter-catalog'])) fail(new SfProjectCopyText("/source_af674b56fc4f3d9b0e09983a",'Encounter Catalog输出Artifact集合不精确'))
    if (execution.task.capabilityRequirementKeys.length !== 1) fail(new SfProjectCopyText("/source_ba35c867dd7c29821ff4e239",'Encounter Catalog需要唯一文本capability binding'))
    const requirementKey = execution.task.capabilityRequirementKeys[0]!
    const binding = execution.capabilityBindings.find(item => item.requirementKey === requirementKey)
    if (!binding) fail(new SfProjectCopyText("/source_81e0784f4039b09089bda1fe",'Encounter Catalog缺少文本capability binding'))
    const context = await parseContext(execution.contextText); const prompt = systemPrompt(context, execution.instructionLocale); const startedAt = performance.now()
    const response = await runModel({
      instructionLocale: execution.instructionLocale,
      projectId: execution.scope.projectId, requirementKey, expectedCapabilityHash: binding.bindingHash,
      category: SKILL_ID,
      system: prompt, contextText: execution.contextText,
      maximumOutputTokens: Math.max(1, Math.min(28_000, execution.task.budgetReservation.outputTokens)), signal: execution.signal,
    })
    if (response.bindingReceipt.capabilityHash !== binding.bindingHash) fail(new SfProjectCopyText("/source_246980318a20a218c0b88ab1",'执行时文本capability与Plan binding不一致'))
    const draft = parseDraft(parseProductionModelJsonObjectV1(response.output, 'text-open-world-encounter-catalog'), context)
    const artifact = await validateTextOpenWorldEnemyEncounterCatalogV1({
      artifact: await createArtifact({ context, draft, createdAt: integer(now(), 'createdAt', 0, Number.MAX_SAFE_INTEGER) }), context,
    })
    return {
      artifacts: [{
        artifactKey: 'text-open-world.enemy-encounter-catalog', kind: 'text-open-world.enemy-encounter-catalog', payload: artifact,
        quality: { requirementCoverage: true, combatObjectiveCoverage: true, regionCoverage: true, deterministicStats: true, rewardsDeferred: true },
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
