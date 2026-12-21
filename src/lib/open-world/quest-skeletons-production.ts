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
import {
  canonicalProductProductionJsonV2,
  hashProductProductionValueV2,
  isSha256Hash,
} from '../product-production/hash'
import { parseProductionModelJsonObjectV1 } from '../product-production/production-executor'
import type {
  ProductProductionTaskExecutionResultV1,
  ProductProductionTaskExecutorV1,
} from '../product-production/scheduler'
import type { AssembleContextInput } from '../registry/types'
import type {
  ProductBuildArtifactRecordV1,
  TextOpenWorldContentRequirementKindV1,
  TextOpenWorldContentRequirementManifestV1,
  TextOpenWorldExperienceContractV1,
  TextOpenWorldGameBriefV1,
  TextOpenWorldGameplayRulesetSkeletonV1,
  TextOpenWorldMainlineThreadV1,
  TextOpenWorldQuestObjectiveIntentV1,
  TextOpenWorldQuestSkeletonsV1,
  TextOpenWorldQuestSkeletonSourceKindV1,
  TextOpenWorldRegionNarrativePacksV1,
  TextOpenWorldSignificantThreadsV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope } from '../workspace/scope'
import { validateTextOpenWorldGameplayRulesetSkeletonV1 } from './gameplay-ruleset'

const SKILL_ID = 'text-open-world.production.quest-skeletons.v1'
const SOURCE_KINDS = ['mainline-stage', 'significant-stage', 'ordinary-seed', 'template-seed'] as const
const OBJECTIVE_INTENTS = [
  'dialogue', 'investigate', 'explore', 'combat', 'collect',
  'craft', 'trade', 'choice', 'travel', 'interact',
] as const
const REQUIREMENT_KINDS = [
  'actor', 'faction', 'enemy', 'encounter', 'item', 'equipment', 'material',
  'skill', 'recipe', 'vendor', 'reward', 'action', 'location-interaction',
] as const
const CRITICALITIES = ['ordinary', 'important', 'protected'] as const

interface QuestSourceV1 {
  kind: TextOpenWorldQuestSkeletonSourceKindV1
  sourceKey: string
  sourceOrder: number
  title: string
  premise: string
  regionKeys: string[]
  locationKeys: string[]
  estimatedMinutes: number
  type: 'mainline' | 'significant' | 'ordinary' | 'template'
  storylineKey: string | null
  ownerKind: 'global' | 'actor' | 'faction' | 'region'
  ownerSemanticKey: string | null
}

export interface TextOpenWorldQuestSkeletonsInputContextV1 {
  schema: 'storyforge.text-open-world-quest-skeletons-input'
  version: 1
  productInstanceKey: string
  gameBrief: TextOpenWorldGameBriefV1
  experienceContract: TextOpenWorldExperienceContractV1
  gameplayRuleset: TextOpenWorldGameplayRulesetSkeletonV1
  mainlineThread: TextOpenWorldMainlineThreadV1
  significantThreads: TextOpenWorldSignificantThreadsV1
  regionNarrativePacks: TextOpenWorldRegionNarrativePacksV1
  questSources: QuestSourceV1[]
  contextSelectionHash: string
}

export interface TextOpenWorldQuestSkeletonArtifactsV1 {
  questSkeletons: TextOpenWorldQuestSkeletonsV1
  contentRequirementManifest: TextOpenWorldContentRequirementManifestV1
}

export interface TextOpenWorldQuestSkeletonsModelExecutionV1 {
  output: string
  bindingReceipt: ProviderBindingReceiptV1
  usage: { inputTokens: number; outputTokens: number } | null
}

export type TextOpenWorldQuestSkeletonsModelRunnerV1 = (input: {
  instructionLocale?: LangCode
  projectId: number
  requirementKey: string
  expectedCapabilityHash: string
  category: string
  system: string
  contextText: string
  maximumOutputTokens: number
  signal: AbortSignal
}) => Promise<TextOpenWorldQuestSkeletonsModelExecutionV1>

interface RequirementDraftV1 {
  kind: TextOpenWorldContentRequirementKindV1
  title: string
  description: string
  requestedTraits: string[]
  minimumCount: number
  criticality: 'ordinary' | 'important' | 'protected'
}

interface QuestSkeletonsDraftV1 {
  quests: Array<{
    sourceKind: TextOpenWorldQuestSkeletonSourceKindV1
    sourceNumber: number
    title: string
    premise: string
    storyMotivation: string
    intendedPlayerExperience: string
    timePolicy: 'waits' | 'timed'
    expirationMinutes: number | null
    stages: Array<{
      title: string
      purpose: string
      completionIntent: string
      objectives: Array<{
        title: string
        playerIntent: TextOpenWorldQuestObjectiveIntentV1
        successDescription: string
        optional: boolean
        requirements: RequirementDraftV1[]
      }>
    }>
  }>
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_18a4663ed40bf89b73556617", `[text-open-world-quest-skeletons] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || expected.some((key, index) => key !== actual[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_6fd80426339873303a06df72",`${sfDetailP02}字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 2_000): string {
  if (typeof value !== 'string') fail(((sfDetailP03)=>new SfProjectCopyText("/source_b4ca52f044d53279bba2a7f2",`${sfDetailP03}必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const normalized = value.trim().normalize('NFC')
  if (!normalized || normalized.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_403a0f05f6331beee3ce5a19",`${sfDetailP04}为空或过长`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return normalized
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isSafeInteger(value) || Number(value) < minimum || Number(value) > maximum) {
    fail(((sfDetailP05,sfDetailP12,sfDetailP2)=>new SfProjectCopyText("/source_517e7535b4cf8b9f18b8d611",`${sfDetailP05}必须是${sfDetailP12}到${sfDetailP2}之间的整数`,{p0:sfDetailP05,p1:sfDetailP12,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(minimum),sfCopyParameter(maximum)))
  }
  return Number(value)
}

function timestamp(value: unknown, label: string | SfProjectCopyFragment): number {
  return integer(value, label, 0, Number.MAX_SAFE_INTEGER)
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_dccb469b768192b0eb854f95",`${sfDetailP06}不在允许闭集`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value as T
}

function boolean(value: unknown, label: string | SfProjectCopyFragment): boolean {
  if (typeof value !== 'boolean') fail(((sfDetailP07)=>new SfProjectCopyText("/source_3c61a001dba9cabe38ac3c05",`${sfDetailP07}必须是布尔值`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return value
}

function nullableInteger(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number | null {
  return value === null ? null : integer(value, label, minimum, maximum)
}

function stringArray(value: unknown, label: string | SfProjectCopyFragment, maximum: number, allowEmpty = false): string[] {
  if (!Array.isArray(value) || value.length > maximum || (!allowEmpty && value.length === 0)) {
    fail(((sfDetailP08)=>new SfProjectCopyText("/source_a7b64c3ef768d5465e87b3da",`${sfDetailP08}必须是有界数组`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  }
  const result = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 500))
  if (new Set(result).size !== result.length) fail(((sfDetailP09)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP09}不得重复`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return result
}

function parseArtifact<T>(row: ProductBuildArtifactRecordV1, key: string): T {
  if (row.artifactKey !== key || row.kind !== key) fail(((sfDetailP010)=>new SfProjectCopyText("/source_5e8ef2e4a10523dc4e014d32",`Artifact身份错误:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(key)))
  try { return JSON.parse(row.payloadJson) as T }
  catch { return fail(((sfDetailP011)=>new SfProjectCopyText("/source_e00cbb72251a1e215b2ff871",`Artifact JSON损坏:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(key))) }
}

function uniqueAcceptedArtifact(rows: ProductBuildArtifactRecordV1[], key: string): ProductBuildArtifactRecordV1 {
  const matched = rows.filter(row => row.artifactKey === key
    && (row.status === 'accepted' || row.status === 'carried-forward'))
  if (matched.length !== 1) fail(((sfDetailP012)=>new SfProjectCopyText("/source_be48d5009907a9769ab3c7c9",`需要唯一已验收Artifact:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(key)))
  return matched[0]!
}

async function assertOwnHash(value: Record<string, unknown>, hashKey: string, label: string | SfProjectCopyFragment): Promise<void> {
  const hash = value[hashKey]
  if (!isSha256Hash(hash)) fail(((sfDetailP013)=>new SfProjectCopyText("/source_c933927cb7ea114e38c0c600",`${sfDetailP013} Hash字段无效`,{p0:sfDetailP013}))(sfCopyParameter(label)))
  const body = { ...value }
  delete body[hashKey]
  if (await hashProductProductionValueV2(body) !== hash) fail(((sfDetailP014)=>new SfProjectCopyText("/source_c50946ff4b2b5f961eb74149",`${sfDetailP014} Hash不匹配`,{p0:sfDetailP014}))(sfCopyParameter(label)))
}

function buildQuestSources(input: {
  mainlineThread: TextOpenWorldMainlineThreadV1
  significantThreads: TextOpenWorldSignificantThreadsV1
  regionNarrativePacks: TextOpenWorldRegionNarrativePacksV1
}): QuestSourceV1[] {
  const sources: QuestSourceV1[] = []
  input.mainlineThread.stages.forEach(stage => sources.push({
    kind: 'mainline-stage', sourceKey: stage.key, sourceOrder: stage.order,
    title: stage.title, premise: stage.summary, regionKeys: stage.regionKeys,
    locationKeys: stage.locationKeys, estimatedMinutes: stage.estimatedMinutes,
    type: 'mainline', storylineKey: input.mainlineThread.thread.key,
    ownerKind: 'global', ownerSemanticKey: null,
  }))
  input.significantThreads.stages.forEach((stage, index) => {
    const thread = input.significantThreads.threads.find(candidate => candidate.key === stage.threadKey)
      ?? fail(((sfDetailP015)=>new SfProjectCopyText("/source_bf1863510b66dc901234b617",`重要故事Stage缺少Thread:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(stage.key)))
    sources.push({
      kind: 'significant-stage', sourceKey: stage.key, sourceOrder: index + 1,
      title: stage.title, premise: stage.summary, regionKeys: stage.regionKeys,
      locationKeys: stage.locationKeys, estimatedMinutes: stage.estimatedMinutes,
      type: 'significant', storylineKey: thread.key,
      ownerKind: thread.ownerKind === 'character' ? 'actor' : thread.ownerKind,
      ownerSemanticKey: thread.ownerKey,
    })
  })
  let ordinaryOrder = 0
  let templateOrder = 0
  input.regionNarrativePacks.packs.forEach(pack => {
    pack.ordinaryQuestSeeds.forEach(seed => {
      ordinaryOrder += 1
      sources.push({
        kind: 'ordinary-seed', sourceKey: seed.key, sourceOrder: ordinaryOrder,
        title: seed.title, premise: seed.premise, regionKeys: [pack.regionKey],
        locationKeys: seed.locationKeys, estimatedMinutes: seed.estimatedMinutes,
        type: 'ordinary', storylineKey: null, ownerKind: 'region', ownerSemanticKey: pack.regionKey,
      })
    })
    pack.taskTemplateSeeds.forEach(seed => {
      templateOrder += 1
      sources.push({
        kind: 'template-seed', sourceKey: seed.key, sourceOrder: templateOrder,
        title: seed.title, premise: seed.storyFrame, regionKeys: [pack.regionKey],
        locationKeys: seed.locationKeys, estimatedMinutes: 15,
        type: 'template', storylineKey: null, ownerKind: 'region', ownerSemanticKey: pack.regionKey,
      })
    })
  })
  return sources
}

async function validateUpstream(
  context: Omit<TextOpenWorldQuestSkeletonsInputContextV1, 'contextSelectionHash'>,
): Promise<void> {
  const { gameBrief, experienceContract, gameplayRuleset, mainlineThread, significantThreads, regionNarrativePacks } = context
  if (gameBrief.schema !== 'storyforge.text-open-world-game-brief' || gameBrief.version !== 1
    || gameBrief.productInstanceKey !== context.productInstanceKey) fail(new SfProjectCopyText("/source_4de8ecfe9d05996750dd553f",'GameBrief身份无效'))
  await assertOwnHash(gameBrief as unknown as Record<string, unknown>, 'gameBriefHash', 'GameBrief')
  if (experienceContract.schema !== 'storyforge.text-open-world-experience-contract' || experienceContract.version !== 1
    || experienceContract.productInstanceKey !== context.productInstanceKey
    || experienceContract.gameBriefHash !== gameBrief.gameBriefHash
    || experienceContract.narrative.mainline !== 'strict-sequential-protected'
    || experienceContract.narrative.importantStorylines !== 'persistent-safe-wait') fail(new SfProjectCopyText("/source_b8c05144415261d517d21040",'ExperienceContract身份或任务保护边界无效'))
  await assertOwnHash(experienceContract as unknown as Record<string, unknown>, 'experienceContractHash', 'ExperienceContract')
  await validateTextOpenWorldGameplayRulesetSkeletonV1({ artifact: gameplayRuleset })
  if (gameplayRuleset.productInstanceKey !== context.productInstanceKey
    || gameplayRuleset.gameBriefHash !== gameBrief.gameBriefHash) fail(new SfProjectCopyText("/source_75752fbe9bdad713e6d649ca",'GameplayRuleset上游无效'))
  if (mainlineThread.schema !== 'storyforge.text-open-world-mainline-thread' || mainlineThread.version !== 1
    || mainlineThread.productInstanceKey !== context.productInstanceKey
    || mainlineThread.gameBriefHash !== gameBrief.gameBriefHash
    || mainlineThread.governance.allStagesReachable !== true) fail(new SfProjectCopyText("/source_a67484a949b3b8a8baaab70e",'MainlineThread身份或可达性无效'))
  await assertOwnHash(mainlineThread as unknown as Record<string, unknown>, 'mainlineThreadHash', 'MainlineThread')
  if (significantThreads.schema !== 'storyforge.text-open-world-significant-threads' || significantThreads.version !== 1
    || significantThreads.productInstanceKey !== context.productInstanceKey
    || significantThreads.mainlineThreadHash !== mainlineThread.mainlineThreadHash
    || significantThreads.governance.mainlineCompatibility !== 'cannot-block-or-rewrite') fail(new SfProjectCopyText("/source_187fb8424caa3cebac0666d6",'SignificantThreads身份或主线兼容无效'))
  await assertOwnHash(significantThreads as unknown as Record<string, unknown>, 'significantThreadsHash', 'SignificantThreads')
  if (regionNarrativePacks.schema !== 'storyforge.text-open-world-region-narrative-packs' || regionNarrativePacks.version !== 1
    || regionNarrativePacks.productInstanceKey !== context.productInstanceKey
    || regionNarrativePacks.mainlineThreadHash !== mainlineThread.mainlineThreadHash
    || regionNarrativePacks.significantThreadsHash !== significantThreads.significantThreadsHash
    || regionNarrativePacks.coverage.ordinaryQuestSeedCount !== gameBrief.scale.ordinaryQuestRange.minimum
    || regionNarrativePacks.coverage.taskTemplateSeedCount !== gameBrief.scale.taskTemplateRange.minimum) {
    fail(new SfProjectCopyText("/source_35371b27610b35a3a0b9dc7a",'RegionNarrativePacks身份、上游或任务保底供给无效'))
  }
  await assertOwnHash(regionNarrativePacks as unknown as Record<string, unknown>, 'regionNarrativePacksHash', 'RegionNarrativePacks')
  const expectedSources = buildQuestSources({ mainlineThread, significantThreads, regionNarrativePacks })
  if (canonicalProductProductionJsonV2(context.questSources) !== canonicalProductProductionJsonV2(expectedSources)) {
    fail(new SfProjectCopyText("/source_9ec091cf4edd31ac5a188b14",'questSources不是上游故事与地区种子的确定性投影'))
  }
}

async function loadQuestSkeletonsInput(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
}): Promise<TextOpenWorldQuestSkeletonsInputContextV1> {
  const [production, build, rows] = await Promise.all([
    db.productProductions.get(input.productionId),
    db.productBuilds.get(input.buildId),
    readAcceptedBuildArtifacts({ scope: input.scope, buildId: input.buildId }),
  ])
  if (!production || production.productType !== 'text-open-world'
    || !await assertRecordInScope(input.scope, 'productProductions', production, { owner: 'work' })) {
    fail(new SfProjectCopyText("/source_ea955ea0db95736e66540224",'Production不存在、跨Work或不是文字开放世界'))
  }
  if (!build || build.productionId !== production.id
    || !await assertRecordInScope(input.scope, 'productBuilds', build, { owner: 'work' })) {
    fail(new SfProjectCopyText("/source_403d7d07be76a6a31efc5de6",'Build不属于当前Production/Work'))
  }
  const keys = [
    'text-open-world.game-brief', 'text-open-world.experience-contract',
    'text-open-world.gameplay-ruleset-skeleton', 'text-open-world.mainline-thread',
    'text-open-world.significant-threads', 'text-open-world.region-narrative-packs',
  ] as const
  const rowsByKey = Object.fromEntries(keys.map(key => [key, uniqueAcceptedArtifact(rows, key)])) as Record<typeof keys[number], ProductBuildArtifactRecordV1>
  const gameBrief = parseArtifact<TextOpenWorldGameBriefV1>(rowsByKey['text-open-world.game-brief'], 'text-open-world.game-brief')
  const experienceContract = parseArtifact<TextOpenWorldExperienceContractV1>(rowsByKey['text-open-world.experience-contract'], 'text-open-world.experience-contract')
  const gameplayRuleset = parseArtifact<TextOpenWorldGameplayRulesetSkeletonV1>(rowsByKey['text-open-world.gameplay-ruleset-skeleton'], 'text-open-world.gameplay-ruleset-skeleton')
  const mainlineThread = parseArtifact<TextOpenWorldMainlineThreadV1>(rowsByKey['text-open-world.mainline-thread'], 'text-open-world.mainline-thread')
  const significantThreads = parseArtifact<TextOpenWorldSignificantThreadsV1>(rowsByKey['text-open-world.significant-threads'], 'text-open-world.significant-threads')
  const regionNarrativePacks = parseArtifact<TextOpenWorldRegionNarrativePacksV1>(rowsByKey['text-open-world.region-narrative-packs'], 'text-open-world.region-narrative-packs')
  const payloads = { gameBrief, experienceContract, gameplayRuleset, mainlineThread, significantThreads, regionNarrativePacks }
  const nameByKey = {
    'text-open-world.game-brief': 'gameBrief',
    'text-open-world.experience-contract': 'experienceContract',
    'text-open-world.gameplay-ruleset-skeleton': 'gameplayRuleset',
    'text-open-world.mainline-thread': 'mainlineThread',
    'text-open-world.significant-threads': 'significantThreads',
    'text-open-world.region-narrative-packs': 'regionNarrativePacks',
  } as const
  for (const key of keys) {
    if (await hashProductProductionValueV2(payloads[nameByKey[key]]) !== rowsByKey[key].contentHash) {
      fail(((sfDetailP016)=>new SfProjectCopyText("/source_2da134555ac21328f443f95d",`QuestSkeleton上游Artifact行Hash不匹配:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(key)))
    }
  }
  const body: Omit<TextOpenWorldQuestSkeletonsInputContextV1, 'contextSelectionHash'> = {
    schema: 'storyforge.text-open-world-quest-skeletons-input',
    version: 1,
    productInstanceKey: production.productionKey,
    gameBrief,
    experienceContract,
    gameplayRuleset,
    mainlineThread,
    significantThreads,
    regionNarrativePacks,
    questSources: buildQuestSources({ mainlineThread, significantThreads, regionNarrativePacks }),
  }
  await validateUpstream(body)
  const context = { ...body, contextSelectionHash: await hashProductProductionValueV2(body) }

  return context
}

export async function readTextOpenWorldQuestSkeletonsInputContextV1(
  input: AssembleContextInput,
): Promise<string> {
  if (!input.scope || !Number.isSafeInteger(input.productProductionId)
    || !Number.isSafeInteger(input.productBuildId)) fail(new SfProjectCopyText("/source_c0b49ecc6b1fbd8757c9ccf2",'Context读取缺少scope/production/build selector'))
  return canonicalProductProductionJsonV2(await loadQuestSkeletonsInput({
    scope: input.scope,
    productionId: input.productProductionId!,
    buildId: input.productBuildId!,
  }))
}

async function parseContext(value: string): Promise<TextOpenWorldQuestSkeletonsInputContextV1> {
  let context: TextOpenWorldQuestSkeletonsInputContextV1
  try { context = JSON.parse(value) as TextOpenWorldQuestSkeletonsInputContextV1 }
  catch { return fail(new SfProjectCopyText("/source_a4a7993371d492fa2bcb3cbe",'Context JSON损坏')) }
  if (context.schema !== 'storyforge.text-open-world-quest-skeletons-input' || context.version !== 1
    || context.productInstanceKey !== context.gameBrief.productInstanceKey) fail(new SfProjectCopyText("/source_7ae0abd42dc46a8c697bbe5d",'Context身份无效'))
  const { contextSelectionHash, ...body } = context
  await validateUpstream(body)
  if (!isSha256Hash(contextSelectionHash)
    || await hashProductProductionValueV2(body) !== contextSelectionHash) fail(new SfProjectCopyText("/source_efc339741d1d8f6fbff06ee7",'Context选择Hash不匹配'))

  return context
}

function requirementSignature(requirement: RequirementDraftV1): string {
  return canonicalProductProductionJsonV2({
    ...requirement,
    normalizedTitle: requirement.title.toLocaleLowerCase('zh-CN'),
    requestedTraits: [...requirement.requestedTraits].sort(),
  })
}

function parseRequirement(value: unknown, label: string | SfProjectCopyFragment): RequirementDraftV1 {
  const requirement = record(value, label)
  exactKeys(requirement, [
    'kind', 'title', 'description', 'requestedTraits', 'minimumCount', 'criticality',
  ], label)
  return {
    kind: enumValue(requirement.kind, REQUIREMENT_KINDS, sfCopyPath(["",".kind"],[sfCopyParameter(label)])),
    title: text(requirement.title, sfCopyPath(["",".title"],[sfCopyParameter(label)]), 200),
    description: text(requirement.description, sfCopyPath(["",".description"],[sfCopyParameter(label)])),
    requestedTraits: stringArray(requirement.requestedTraits, sfCopyPath(["",".requestedTraits"],[sfCopyParameter(label)]), 12, true),
    minimumCount: integer(requirement.minimumCount, sfCopyPath(["",".minimumCount"],[sfCopyParameter(label)]), 1, 20),
    criticality: enumValue(requirement.criticality, CRITICALITIES, sfCopyPath(["",".criticality"],[sfCopyParameter(label)])),
  }
}

function parseDraft(value: unknown, context: TextOpenWorldQuestSkeletonsInputContextV1): QuestSkeletonsDraftV1 {
  const root = record(value, 'draft')
  exactKeys(root, ['schema', 'version', 'quests'], 'draft')
  if (root.schema !== 'storyforge.text-open-world-quest-skeletons-draft' || root.version !== 1) {
    fail(new SfProjectCopyText("/source_2e1053776524519cfa76c83f",'draft schema/version无效'))
  }
  if (!Array.isArray(root.quests) || root.quests.length !== context.questSources.length) {
    fail(((sfDetailP017)=>new SfProjectCopyText("/source_022413dcaedf16c9dcd5ded6",`quests必须与${sfDetailP017}个上游来源一一对应`,{p0:sfDetailP017}))(sfCopyParameter(context.questSources.length)))
  }
  const semanticRequirements = new Map<string, string>()
  const quests = root.quests.map((item, questIndex) => {
    const quest = record(item, `quests[${questIndex}]`)
    exactKeys(quest, [
      'sourceKind', 'sourceNumber', 'title', 'premise', 'storyMotivation',
      'intendedPlayerExperience', 'timePolicy', 'expirationMinutes', 'stages',
    ], `quests[${questIndex}]`)
    const sourceKind = enumValue(quest.sourceKind, SOURCE_KINDS, `quests[${questIndex}].sourceKind`)
    const kindSources = context.questSources.filter(source => source.kind === sourceKind)
    const sourceNumber = integer(quest.sourceNumber, `quests[${questIndex}].sourceNumber`, 1, kindSources.length)
    const source = kindSources[sourceNumber - 1]!
    const timePolicy = enumValue(quest.timePolicy, ['waits', 'timed'] as const, `quests[${questIndex}].timePolicy`)
    const expirationMinutes = nullableInteger(quest.expirationMinutes, `quests[${questIndex}].expirationMinutes`, 60, 10_080)
    if ((source.type === 'mainline' || source.type === 'significant') && (timePolicy !== 'waits' || expirationMinutes !== null)) {
      fail(((sfDetailP018)=>new SfProjectCopyText("/source_2af2ccb8ab06e60de9468cc2",`受保护任务必须无限等待:${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(source.sourceKey)))
    }
    if ((timePolicy === 'timed') !== (expirationMinutes !== null)) fail(((sfDetailP019)=>new SfProjectCopyText("/source_de983a074bad00a6c11f3983",`任务timePolicy与expirationMinutes不一致:${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(source.sourceKey)))
    if (!Array.isArray(quest.stages) || quest.stages.length < 1 || quest.stages.length > 4) {
      fail(((sfDetailP020)=>new SfProjectCopyText("/source_329893a3f34f18f6df13ebc3",`quests[${sfDetailP020}].stages必须有1到4项`,{p0:sfDetailP020}))(sfCopyParameter(questIndex)))
    }
    let hasProtectedRequirement = false
    let hasImportantRequirement = false
    const stages = quest.stages.map((stageItem, stageIndex) => {
      const stage = record(stageItem, `quests[${questIndex}].stages[${stageIndex}]`)
      exactKeys(stage, ['title', 'purpose', 'completionIntent', 'objectives'], `quests[${questIndex}].stages[${stageIndex}]`)
      if (!Array.isArray(stage.objectives) || stage.objectives.length < 1 || stage.objectives.length > 5) {
        fail(((sfDetailP021,sfDetailP13)=>new SfProjectCopyText("/source_8a685f56e3fb4b0c65307308",`quests[${sfDetailP021}].stages[${sfDetailP13}].objectives必须有1到5项`,{p0:sfDetailP021,p1:sfDetailP13}))(sfCopyParameter(questIndex),sfCopyParameter(stageIndex)))
      }
      const objectives = stage.objectives.map((objectiveItem, objectiveIndex) => {
        const objective = record(objectiveItem, `objectives[${objectiveIndex}]`)
        exactKeys(objective, [
          'title', 'playerIntent', 'successDescription', 'optional', 'requirements',
        ], `objectives[${objectiveIndex}]`)
        if (!Array.isArray(objective.requirements) || objective.requirements.length < 1 || objective.requirements.length > 8) {
          fail(((sfDetailP022)=>new SfProjectCopyText("/source_e246ff28caffaf5000886e21",`objectives[${sfDetailP022}].requirements必须有1到8项`,{p0:sfDetailP022}))(sfCopyParameter(objectiveIndex)))
        }
        const requirements = objective.requirements.map((entry, requirementIndex) => (
          parseRequirement(entry, `objectives[${objectiveIndex}].requirements[${requirementIndex}]`)
        ))
        const requirementSignatures = requirements.map(requirementSignature)
        if (new Set(requirementSignatures).size !== requirementSignatures.length) {
          fail(((sfDetailP023)=>new SfProjectCopyText("/source_5c1a645a324accfc3ce5aeb7",`同一Objective不得重复声明完全相同的内容需求:${sfDetailP023}`,{p0:sfDetailP023}))(sfCopyParameter(source.sourceKey)))
        }
        for (const requirement of requirements) {
          if (requirement.criticality === 'protected') hasProtectedRequirement = true
          if (requirement.criticality === 'protected' || requirement.criticality === 'important') hasImportantRequirement = true
          const semanticKey = `${requirement.kind}\u0000${requirement.title.toLocaleLowerCase('zh-CN')}`
          const signature = requirementSignature(requirement)
          const prior = semanticRequirements.get(semanticKey)
          if (prior && prior !== signature) fail(((sfDetailP024,sfDetailP14)=>new SfProjectCopyText("/source_47d56b5054789d95a4e65389",`同名内容需求定义冲突:${sfDetailP024}/${sfDetailP14}`,{p0:sfDetailP024,p1:sfDetailP14}))(sfCopyParameter(requirement.kind),sfCopyParameter(requirement.title)))
          semanticRequirements.set(semanticKey, signature)
        }
        const playerIntent = enumValue(objective.playerIntent, OBJECTIVE_INTENTS, `objectives[${objectiveIndex}].playerIntent`)
        const kinds = new Set(requirements.map(requirement => requirement.kind))
        if (playerIntent === 'combat' && !kinds.has('enemy') && !kinds.has('encounter')) {
          fail(((sfDetailP025)=>new SfProjectCopyText("/source_a85ea00d44330f78ae68a615",`战斗Objective必须提出enemy或encounter需求:${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(source.sourceKey)))
        }
        return {
          title: text(objective.title, `objectives[${objectiveIndex}].title`, 200),
          playerIntent,
          successDescription: text(objective.successDescription, `objectives[${objectiveIndex}].successDescription`),
          optional: boolean(objective.optional, `objectives[${objectiveIndex}].optional`),
          requirements,
        }
      })
      if (objectives.every(objective => objective.optional)) fail(((sfDetailP026)=>new SfProjectCopyText("/source_5d7ddfef4e5a96c5dede7051",`每个Quest Stage至少有一个必做Objective:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(source.sourceKey)))
      return {
        title: text(stage.title, `stages[${stageIndex}].title`, 200),
        purpose: text(stage.purpose, `stages[${stageIndex}].purpose`),
        completionIntent: text(stage.completionIntent, `stages[${stageIndex}].completionIntent`),
        objectives,
      }
    })
    if (source.type === 'mainline' && !hasProtectedRequirement) fail(((sfDetailP027)=>new SfProjectCopyText("/source_111d04914c935bc5cfb9b79f",`主线任务必须提出至少一项protected内容需求:${sfDetailP027}`,{p0:sfDetailP027}))(sfCopyParameter(source.sourceKey)))
    if (source.type === 'significant' && !hasImportantRequirement) fail(((sfDetailP028)=>new SfProjectCopyText("/source_77b88bc6583d545218a40e64",`重要故事任务必须提出至少一项important内容需求:${sfDetailP028}`,{p0:sfDetailP028}))(sfCopyParameter(source.sourceKey)))
    return {
      sourceKind,
      sourceNumber,
      title: text(quest.title, `quests[${questIndex}].title`, 200),
      premise: text(quest.premise, `quests[${questIndex}].premise`),
      storyMotivation: text(quest.storyMotivation, `quests[${questIndex}].storyMotivation`),
      intendedPlayerExperience: text(quest.intendedPlayerExperience, `quests[${questIndex}].intendedPlayerExperience`),
      timePolicy,
      expirationMinutes,
      stages,
    }
  })
  const sourceSignatures = quests.map(quest => `${quest.sourceKind}:${quest.sourceNumber}`)
  if (new Set(sourceSignatures).size !== context.questSources.length) fail(new SfProjectCopyText("/source_48514bc17e7e1251020650dc",'每个Quest Source必须且只能生成一个骨架'))
  for (const source of context.questSources) {
    const kindOrder = context.questSources.filter(candidate => candidate.kind === source.kind).findIndex(candidate => candidate.sourceKey === source.sourceKey) + 1
    if (!sourceSignatures.includes(`${source.kind}:${kindOrder}`)) fail(((sfDetailP029)=>new SfProjectCopyText("/source_70ed16ebdb9bf66f0a07f228",`Quest Source未覆盖:${sfDetailP029}`,{p0:sfDetailP029}))(sfCopyParameter(source.sourceKey)))
  }
  return { quests }
}

function sourceForDraft(
  quest: QuestSkeletonsDraftV1['quests'][number],
  context: TextOpenWorldQuestSkeletonsInputContextV1,
): QuestSourceV1 {
  return context.questSources.filter(source => source.kind === quest.sourceKind)[quest.sourceNumber - 1]!
}

function questKey(source: QuestSourceV1): string {
  const prefix = source.type === 'mainline' ? 'quest.mainline'
    : source.type === 'significant' ? 'quest.significant'
      : source.type === 'ordinary' ? 'quest.ordinary' : 'quest.template'
  return `${prefix}.${String(source.sourceOrder).padStart(3, '0')}`
}

function requirementOwnerTask(kind: TextOpenWorldContentRequirementKindV1): TextOpenWorldContentRequirementManifestV1['requirements'][number]['ownerTaskKey'] {
  if (kind === 'skill') return 'p8.catalog.progression'
  if (kind === 'enemy' || kind === 'encounter') return 'p8.catalog.encounters'
  if (kind === 'item' || kind === 'equipment' || kind === 'material' || kind === 'reward') return 'p8.catalog.items-rewards'
  if (kind === 'recipe' || kind === 'vendor') return 'p8.catalog.crafting-economy'
  if (kind === 'actor' || kind === 'faction') return 'p8.catalog.npc-runtime'
  if (kind === 'location-interaction') return 'p8.catalog.map-interactions'
  return 'p8f.quest-finalize'
}

async function createArtifacts(input: {
  context: TextOpenWorldQuestSkeletonsInputContextV1
  draft: QuestSkeletonsDraftV1
  createdAt: number
}): Promise<TextOpenWorldQuestSkeletonArtifactsV1> {
  const questRows: TextOpenWorldQuestSkeletonsV1['quests'] = []
  const stageRows: TextOpenWorldQuestSkeletonsV1['stages'] = []
  const objectiveRows: TextOpenWorldQuestSkeletonsV1['objectives'] = []
  type ManifestRequirement = TextOpenWorldContentRequirementManifestV1['requirements'][number]
  const manifestRequirements: ManifestRequirement[] = []
  const requirementBySignature = new Map<string, ManifestRequirement>()
  const requirementKindCount = new Map<TextOpenWorldContentRequirementKindV1, number>()
  const addRequirement = (inputRequirement: Omit<ManifestRequirement, 'order'>): ManifestRequirement => {
    const row = { ...inputRequirement, order: manifestRequirements.length + 1 }
    manifestRequirements.push(row)
    return row
  }
  const addRegionalRequirement = (inputRequirement: {
    kind: 'actor' | 'faction' | 'location-interaction'
    title: string
    description: string
    traits: string[]
    criticality: 'ordinary' | 'important' | 'protected'
    reservationKey: string
    consumerKind: 'region-character' | 'region-faction' | 'location-plan'
    consumerKey: string
  }) => addRequirement({
    key: `content-requirement.region.${inputRequirement.kind}.${String(manifestRequirements.length + 1).padStart(3, '0')}`,
    kind: inputRequirement.kind,
    title: inputRequirement.title,
    description: inputRequirement.description,
    requestedTraits: inputRequirement.traits,
    minimumCount: 1,
    criticality: inputRequirement.criticality,
    sourceReservationKey: inputRequirement.reservationKey,
    consumerRefs: [{ kind: inputRequirement.consumerKind, consumerKey: inputRequirement.consumerKey }],
    ownerTaskKey: requirementOwnerTask(inputRequirement.kind),
    binding: { status: 'catalog-unbound', definitionKeys: [] },
  })
  input.context.regionNarrativePacks.packs.forEach(pack => {
    pack.characterRequirements.forEach(character => addRegionalRequirement({
      kind: 'actor',
      title: character.roleTitle,
      description: character.narrativeFunction,
      traits: [character.tier, character.runtimeMode, character.protectionRequirement, ...character.serviceNeeds],
      criticality: character.tier === 'important' ? 'protected' : character.tier === 'recurring' ? 'important' : 'ordinary',
      reservationKey: character.key,
      consumerKind: 'region-character',
      consumerKey: character.key,
    }))
    pack.factionRequirements.forEach(faction => addRegionalRequirement({
      kind: 'faction',
      title: faction.title,
      description: `${faction.publicGoal}；地区可见性：${faction.visiblePresence}`,
      traits: [faction.localResource],
      criticality: faction.significantThreadKeys.length ? 'important' : 'ordinary',
      reservationKey: faction.key,
      consumerKind: 'region-faction',
      consumerKey: faction.key,
    }))
    pack.locationPlans.forEach(plan => addRegionalRequirement({
      kind: 'location-interaction',
      title: `${plan.locationKey}的地区交互`,
      description: `${plan.dailyLife}；活动：${plan.activityPatterns.join('、')}`,
      traits: [...plan.requiredFunctions, ...plan.npcRoleNeeds],
      criticality: 'ordinary',
      reservationKey: plan.key,
      consumerKind: 'location-plan',
      consumerKey: plan.key,
    }))
  })
  input.draft.quests.forEach((quest, questIndex) => {
    const source = sourceForDraft(quest, input.context)
    const key = questKey(source)
    const lifecyclePlan = source.type === 'mainline' || source.type === 'significant'
      ? {
          lifecyclePolicy: 'protected-wait' as const,
          timePolicy: 'waits' as const,
          expirationMinutes: null,
          abandonable: false,
          mayFailPermanently: false,
          repeatable: false,
          instantiationPolicy: 'session-start' as const,
          pressureWhileAbsent: 'none' as const,
        }
      : source.type === 'ordinary'
        ? {
            lifecyclePolicy: 'abandon-restart' as const,
            timePolicy: quest.timePolicy,
            expirationMinutes: quest.expirationMinutes,
            abandonable: true,
            mayFailPermanently: true,
            repeatable: false,
            instantiationPolicy: 'session-start' as const,
            pressureWhileAbsent: quest.timePolicy === 'timed' ? 'deadline-only' as const : 'none' as const,
          }
        : {
            lifecyclePolicy: 'abandon-terminal' as const,
            timePolicy: quest.timePolicy,
            expirationMinutes: quest.expirationMinutes,
            abandonable: true,
            mayFailPermanently: true,
            repeatable: true,
            instantiationPolicy: 'director' as const,
            pressureWhileAbsent: quest.timePolicy === 'timed' ? 'deadline-only' as const : 'none' as const,
          }
    const sourceStageRows: TextOpenWorldQuestSkeletonsV1['stages'] = []
    quest.stages.forEach((stage, stageIndex) => {
      const stageKey = `${key}.stage.${String(stageIndex + 1).padStart(3, '0')}`
      const sourceObjectiveRows: TextOpenWorldQuestSkeletonsV1['objectives'] = []
      stage.objectives.forEach((objective, objectiveIndex) => {
        const objectiveKey = `${stageKey}.objective.${String(objectiveIndex + 1).padStart(3, '0')}`
        const requirementKeys = objective.requirements.map(requirement => {
          const signature = requirementSignature(requirement)
          let manifest = requirementBySignature.get(signature)
          if (!manifest) {
            const next = (requirementKindCount.get(requirement.kind) ?? 0) + 1
            requirementKindCount.set(requirement.kind, next)
            manifest = addRequirement({
              key: `content-requirement.${requirement.kind}.${String(next).padStart(3, '0')}`,
              kind: requirement.kind,
              title: requirement.title,
              description: requirement.description,
              requestedTraits: [...requirement.requestedTraits].sort(),
              minimumCount: requirement.minimumCount,
              criticality: requirement.criticality,
              sourceReservationKey: null,
              consumerRefs: [],
              ownerTaskKey: requirementOwnerTask(requirement.kind),
              binding: { status: 'catalog-unbound', definitionKeys: [] },
            })
            requirementBySignature.set(signature, manifest)
          }
          manifest.consumerRefs.push({ kind: 'quest-objective', consumerKey: objectiveKey })
          return manifest.key
        })
        const row = {
          key: objectiveKey,
          questKey: key,
          stageKey,
          order: objectiveIndex + 1,
          title: objective.title,
          playerIntent: objective.playerIntent,
          successDescription: objective.successDescription,
          optional: objective.optional,
          requirementKeys,
          runtimeBinding: { status: 'runtime-unbound' as const, actionKeys: [] as [] },
        }
        sourceObjectiveRows.push(row)
        objectiveRows.push(row)
      })
      const row = {
        key: stageKey,
        questKey: key,
        order: stageIndex + 1,
        previousStageKey: stageIndex === 0 ? null : `${key}.stage.${String(stageIndex).padStart(3, '0')}`,
        nextStageKey: stageIndex === quest.stages.length - 1 ? null : `${key}.stage.${String(stageIndex + 2).padStart(3, '0')}`,
        title: stage.title,
        purpose: stage.purpose,
        completionIntent: stage.completionIntent,
        objectiveKeys: sourceObjectiveRows.map(objective => objective.key),
        safeWaitBefore: lifecyclePlan.timePolicy === 'waits',
        safeWaitAfter: lifecyclePlan.timePolicy === 'waits',
        runtimeBinding: {
          status: 'runtime-unbound' as const,
          completionConditionKeys: [] as [],
          completionActionKey: null,
        },
      }
      sourceStageRows.push(row)
      stageRows.push(row)
    })
    questRows.push({
      key,
      order: questIndex + 1,
      type: source.type,
      source: { kind: source.kind, sourceKey: source.sourceKey, sourceOrder: source.sourceOrder },
      owner: { kind: source.ownerKind, semanticKey: source.ownerSemanticKey },
      storylineKey: source.storylineKey,
      title: quest.title,
      premise: quest.premise,
      storyMotivation: quest.storyMotivation,
      intendedPlayerExperience: quest.intendedPlayerExperience,
      regionKeys: source.regionKeys,
      locationKeys: source.locationKeys,
      stageKeys: sourceStageRows.map(stage => stage.key),
      estimatedMinutes: source.estimatedMinutes,
      lifecyclePlan,
      entryPlan: { mode: 'explicit-action', arrivalAloneNeverStarts: true, prerequisiteRequirementKeys: [] },
      runtimeBinding: {
        status: 'runtime-unbound', questKey: null, prerequisiteConditionKeys: [], rewardContractKey: null, claimActionKey: null,
      },
    })
  })
  manifestRequirements.forEach(requirement => {
    requirement.consumerRefs.sort((left, right) => left.kind.localeCompare(right.kind) || left.consumerKey.localeCompare(right.consumerKey))
  })
  const questBasis = {
    gameBriefHash: input.context.gameBrief.gameBriefHash,
    experienceContractHash: input.context.experienceContract.experienceContractHash,
    gameplayRulesetHash: input.context.gameplayRuleset.gameplayRulesetHash,
    mainlineThreadHash: input.context.mainlineThread.mainlineThreadHash,
    significantThreadsHash: input.context.significantThreads.significantThreadsHash,
    regionNarrativePacksHash: input.context.regionNarrativePacks.regionNarrativePacksHash,
    contextSelectionHash: input.context.contextSelectionHash,
  }
  const questBody: Omit<TextOpenWorldQuestSkeletonsV1, 'questSkeletonsHash'> = {
    schema: 'storyforge.text-open-world-quest-skeletons',
    version: 1,
    productType: 'text-open-world',
    productInstanceKey: input.context.productInstanceKey,
    gameBriefHash: input.context.gameBrief.gameBriefHash,
    experienceContractHash: input.context.experienceContract.experienceContractHash,
    gameplayRulesetHash: input.context.gameplayRuleset.gameplayRulesetHash,
    mainlineThreadHash: input.context.mainlineThread.mainlineThreadHash,
    significantThreadsHash: input.context.significantThreads.significantThreadsHash,
    regionNarrativePacksHash: input.context.regionNarrativePacks.regionNarrativePacksHash,
    quests: questRows,
    stages: stageRows,
    objectives: objectiveRows,
    coverage: {
      mainlineStageKeys: input.context.mainlineThread.stages.map(stage => stage.key),
      significantStageKeys: input.context.significantThreads.stages.map(stage => stage.key),
      ordinarySeedKeys: input.context.regionNarrativePacks.packs.flatMap(pack => pack.ordinaryQuestSeeds.map(seed => seed.key)),
      templateSeedKeys: input.context.regionNarrativePacks.packs.flatMap(pack => pack.taskTemplateSeeds.map(seed => seed.key)),
      uncoveredSourceKeys: [],
      totalQuestCount: questRows.length,
      protectedQuestCount: questRows.filter(quest => quest.lifecyclePlan.lifecyclePolicy === 'protected-wait').length,
      ordinaryQuestCount: questRows.filter(quest => quest.type === 'ordinary').length,
      templateQuestCount: questRows.filter(quest => quest.type === 'template').length,
      totalEstimatedMinutes: questRows.reduce((sum, quest) => sum + quest.estimatedMinutes, 0),
    },
    governance: {
      sourceCoverage: 'one-skeleton-per-source',
      noPrematureCatalogReferences: true,
      mainlineAndSignificantProtected: true,
      arrivalNeverSoleTrigger: true,
      allRuntimeBindingsUnbound: true,
    },
    basisHash: await hashProductProductionValueV2(questBasis),
    createdAt: input.createdAt,
  }
  const questSkeletons = { ...questBody, questSkeletonsHash: await hashProductProductionValueV2(questBody) }
  const questObjectiveKeys = objectiveRows.map(objective => objective.key)
  const regionCharacterKeys = input.context.regionNarrativePacks.packs.flatMap(pack => pack.characterRequirements.map(item => item.key))
  const regionFactionKeys = input.context.regionNarrativePacks.packs.flatMap(pack => pack.factionRequirements.map(item => item.key))
  const locationPlanKeys = input.context.regionNarrativePacks.packs.flatMap(pack => pack.locationPlans.map(item => item.key))
  const kindCounts = Object.fromEntries(REQUIREMENT_KINDS.map(kind => [
    kind,
    manifestRequirements.filter(requirement => requirement.kind === kind).length,
  ]).filter(([, count]) => Number(count) > 0)) as Partial<Record<TextOpenWorldContentRequirementKindV1, number>>
  const manifestBody: Omit<TextOpenWorldContentRequirementManifestV1, 'contentRequirementManifestHash'> = {
    schema: 'storyforge.text-open-world-content-requirement-manifest',
    version: 1,
    productType: 'text-open-world',
    productInstanceKey: input.context.productInstanceKey,
    questSkeletonsHash: questSkeletons.questSkeletonsHash,
    regionNarrativePacksHash: input.context.regionNarrativePacks.regionNarrativePacksHash,
    requirements: manifestRequirements,
    coverage: {
      questObjectiveKeys,
      coveredQuestObjectiveKeys: [...new Set(manifestRequirements.flatMap(requirement => requirement.consumerRefs
        .filter(ref => ref.kind === 'quest-objective').map(ref => ref.consumerKey)))].sort(),
      regionCharacterRequirementKeys: regionCharacterKeys,
      coveredRegionCharacterRequirementKeys: [...regionCharacterKeys],
      regionFactionRequirementKeys: regionFactionKeys,
      coveredRegionFactionRequirementKeys: [...regionFactionKeys],
      locationPlanKeys,
      coveredLocationPlanKeys: [...locationPlanKeys],
      requirementKindCounts: kindCounts,
      unresolvedRequirementKeys: manifestRequirements.map(requirement => requirement.key),
    },
    governance: {
      everyObjectiveHasRequirement: true,
      everyRegionalCatalogNeedCovered: true,
      duplicateSemanticsRejected: true,
      catalogsOwnDefinitions: true,
      questFinalizeOwnsBindings: true,
    },
    basisHash: await hashProductProductionValueV2({
      questSkeletonsHash: questSkeletons.questSkeletonsHash,
      regionNarrativePacksHash: input.context.regionNarrativePacks.regionNarrativePacksHash,
      requirementKeys: manifestRequirements.map(requirement => requirement.key),
    }),
    createdAt: input.createdAt,
  }
  return {
    questSkeletons,
    contentRequirementManifest: {
      ...manifestBody,
      contentRequirementManifestHash: await hashProductProductionValueV2(manifestBody),
    },
  }
}

function draftFromArtifacts(
  artifacts: TextOpenWorldQuestSkeletonArtifactsV1,
  context: TextOpenWorldQuestSkeletonsInputContextV1,
): unknown {
  const manifestByKey = new Map(artifacts.contentRequirementManifest.requirements.map(requirement => [requirement.key, requirement]))
  const stagesByQuest = new Map<string, TextOpenWorldQuestSkeletonsV1['stages']>()
  const objectivesByStage = new Map<string, TextOpenWorldQuestSkeletonsV1['objectives']>()
  artifacts.questSkeletons.stages.forEach(stage => {
    const rows = stagesByQuest.get(stage.questKey) ?? []
    rows.push(stage)
    stagesByQuest.set(stage.questKey, rows)
  })
  artifacts.questSkeletons.objectives.forEach(objective => {
    const rows = objectivesByStage.get(objective.stageKey) ?? []
    rows.push(objective)
    objectivesByStage.set(objective.stageKey, rows)
  })
  return {
    schema: 'storyforge.text-open-world-quest-skeletons-draft',
    version: 1,
    quests: artifacts.questSkeletons.quests.map(quest => {
      const sourceNumber = context.questSources.filter(source => source.kind === quest.source.kind)
        .findIndex(source => source.sourceKey === quest.source.sourceKey) + 1
      return {
        sourceKind: quest.source.kind,
        sourceNumber,
        title: quest.title,
        premise: quest.premise,
        storyMotivation: quest.storyMotivation,
        intendedPlayerExperience: quest.intendedPlayerExperience,
        timePolicy: quest.lifecyclePlan.timePolicy,
        expirationMinutes: quest.lifecyclePlan.expirationMinutes,
        stages: (stagesByQuest.get(quest.key) ?? []).sort((a, b) => a.order - b.order).map(stage => ({
          title: stage.title,
          purpose: stage.purpose,
          completionIntent: stage.completionIntent,
          objectives: (objectivesByStage.get(stage.key) ?? []).sort((a, b) => a.order - b.order).map(objective => ({
            title: objective.title,
            playerIntent: objective.playerIntent,
            successDescription: objective.successDescription,
            optional: objective.optional,
            requirements: objective.requirementKeys.map(key => {
              const requirement = manifestByKey.get(key) ?? fail(((sfDetailP030)=>new SfProjectCopyText("/source_dc72e62ffbf7fa85be1a0890",`Objective引用未知Requirement:${sfDetailP030}`,{p0:sfDetailP030}))(sfCopyParameter(key)))
              if (requirement.sourceReservationKey !== null) fail(((sfDetailP031)=>new SfProjectCopyText("/source_9114db8dfcfc349aad73e178",`Objective不得直接引用地区预留需求:${sfDetailP031}`,{p0:sfDetailP031}))(sfCopyParameter(key)))
              return {
                kind: requirement.kind,
                title: requirement.title,
                description: requirement.description,
                requestedTraits: requirement.requestedTraits,
                minimumCount: requirement.minimumCount,
                criticality: requirement.criticality,
              }
            }),
          })),
        })),
      }
    }),
  }
}

export async function validateTextOpenWorldQuestSkeletonArtifactsV1(input: {
  artifacts: TextOpenWorldQuestSkeletonArtifactsV1
  context: TextOpenWorldQuestSkeletonsInputContextV1
}): Promise<TextOpenWorldQuestSkeletonArtifactsV1> {
  if (input.artifacts.questSkeletons.schema !== 'storyforge.text-open-world-quest-skeletons'
    || input.artifacts.questSkeletons.version !== 1
    || !isSha256Hash(input.artifacts.questSkeletons.questSkeletonsHash)
    || input.artifacts.contentRequirementManifest.schema !== 'storyforge.text-open-world-content-requirement-manifest'
    || input.artifacts.contentRequirementManifest.version !== 1
    || !isSha256Hash(input.artifacts.contentRequirementManifest.contentRequirementManifestHash)) {
    fail(new SfProjectCopyText("/source_e0cf2b2f5b18050a40eb8390",'QuestSkeleton/ContentRequirement Artifact身份或Hash字段无效'))
  }
  if (input.artifacts.questSkeletons.createdAt !== input.artifacts.contentRequirementManifest.createdAt) {
    fail(new SfProjectCopyText("/source_3a240b779e7a1423bb697a96",'QuestSkeleton与ContentRequirement必须来自同一次执行'))
  }
  timestamp(input.artifacts.questSkeletons.createdAt, 'createdAt')
  const context = await parseContext(canonicalProductProductionJsonV2(input.context))
  const draft = parseDraft(draftFromArtifacts(input.artifacts, context), context)
  const rebuilt = await createArtifacts({ context, draft, createdAt: input.artifacts.questSkeletons.createdAt })
  if (canonicalProductProductionJsonV2(rebuilt) !== canonicalProductProductionJsonV2(input.artifacts)) {
    fail(new SfProjectCopyText("/source_09f7f6d7c7aed210c0b1e58b",'任务来源覆盖、生命周期、需求清单、稳定键或未绑定运行槽被篡改'))
  }
  return structuredClone(input.artifacts)
}

export async function projectTextOpenWorldQuestSkeletonsAuthorEditableDraftV1(input: {
  artifacts: TextOpenWorldQuestSkeletonArtifactsV1
  context: TextOpenWorldQuestSkeletonsInputContextV1 | string
}): Promise<unknown> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const artifacts = await validateTextOpenWorldQuestSkeletonArtifactsV1({ artifacts: input.artifacts, context })
  return structuredClone(draftFromArtifacts(artifacts, context))
}

/** Rebuilds the QuestSkeleton and RequirementManifest as one atomic sibling group. */
export async function rebuildTextOpenWorldQuestSkeletonsFromAuthorEditableDraftV1(input: {
  baseArtifacts: TextOpenWorldQuestSkeletonArtifactsV1
  context: TextOpenWorldQuestSkeletonsInputContextV1 | string
  draft: unknown
}): Promise<TextOpenWorldQuestSkeletonArtifactsV1> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const baseArtifacts = await validateTextOpenWorldQuestSkeletonArtifactsV1({ artifacts: input.baseArtifacts, context })
  const artifacts = await createArtifacts({
    context,
    draft: parseDraft(input.draft, context),
    createdAt: baseArtifacts.questSkeletons.createdAt,
  })
  return validateTextOpenWorldQuestSkeletonArtifactsV1({ artifacts, context })
}

function systemPrompt(context: TextOpenWorldQuestSkeletonsInputContextV1, locale?: LangCode): string {
  return [
    sfProductionInstructionText(locale, "/source_d6fe5fda3bbb7f7220136a19", '你是StoryForge文字开放世界Quest Architect。你把每个主线Stage、重要故事Stage、普通任务种子和地区任务模板各编译成一个任务骨架，只描述故事动机、玩家体验、阶段目的、Objective意图与所需内容，不生成正式Quest/Action/Condition/Effect/NPC/敌人/物品/奖励键。'),
    ((sfInstructionP0) => sfProductionInstructionText(locale, "/source_567695a1591e0df1a877da94", `questSources共有${sfInstructionP0}项。必须按sourceKind分别使用一基sourceNumber并且每项精确覆盖一次；不能合并、遗漏或新增任务来源。mainline-stage/significant-stage固定无限等待、不可放弃或永久失败；ordinary-seed可放弃并重接，template-seed由地区导演实例化；后两类可选择waits或timed，timed必须给60到10080分钟。`, {p0:sfInstructionP0}))(`${(context.questSources.length)}`),
    sfProductionInstructionText(locale, "/source_ec1b3ddcb0ee57f70d020506", '每个任务写1到4个Stage，每Stage写1到5个Objective且至少一个必做。Objective的playerIntent只能是dialogue/investigate/explore/combat/collect/craft/trade/choice/travel/interact；combat必须提出enemy或encounter需求。'),
    sfProductionInstructionText(locale, "/source_3e24313cdca779c9a0038181", '每个Objective必须提出1到8项内容需求。kind只能是actor/faction/enemy/encounter/item/equipment/material/skill/recipe/vendor/reward/action/location-interaction；用title、description、requestedTraits、minimumCount描述能力，不得写目录键或数值Effect。同kind同title若重复，定义必须完全一致，代码会合并消费者。若kind=item且物品必须在运行时作为可消耗道具使用，requestedTraits必须包含保留标记runtime-consumable；普通杂物不得使用该标记。'),
    sfProductionInstructionText(locale, "/source_56f70c448b5c6e7589fa1e75", '每个mainline-stage任务至少有一项protected需求，每个significant-stage至少有一项important或protected需求，确保关键角色、线索、战斗或访问路径能由后序目录明确保护。ordinary/template通常使用ordinary需求。'),
    sfProductionInstructionText(locale, "/source_bdf80f7af30a747fd73fb41b", '任务的标题、前提、故事动机和玩家体验必须与对应source一致，并将自然语言“目标”拆成玩家能完成的Objective，不要写成剧情摘要。抵达地点绝不是唯一启动条件；正式生命周期、奖励、条件、Action和目录绑定由代码与后序QuestFinalize完成。'),
    sfProductionInstructionText(locale, "/source_25cf72b879fcb484b2b03bc0", '只输出一个JSON对象，字段必须精确为：'),
    sfProductionInstructionText(locale, "/source_032fce7f9f6f36f767f0435a", '{"schema":"storyforge.text-open-world-quest-skeletons-draft","version":1,"quests":[{"sourceKind":"mainline-stage","sourceNumber":1,"title":"...","premise":"...","storyMotivation":"...","intendedPlayerExperience":"...","timePolicy":"waits","expirationMinutes":null,"stages":[{"title":"...","purpose":"...","completionIntent":"...","objectives":[{"title":"...","playerIntent":"investigate","successDescription":"...","optional":false,"requirements":[{"kind":"actor","title":"...","description":"...","requestedTraits":["关键线索可重新获取"],"minimumCount":1,"criticality":"protected"}]}]}]}]}'),
  ].join('\n')
}

async function defaultModelRunner(
  input: Parameters<TextOpenWorldQuestSkeletonsModelRunnerV1>[0],
): Promise<TextOpenWorldQuestSkeletonsModelExecutionV1> {
  const result: ChatResult = {}
  const response = await runConfiguredProductionTextV1({
    projectId: input.projectId,
    requirementKey: input.requirementKey,
    expectedCapabilityHash: input.expectedCapabilityHash,
    category: input.category,
    messages: [
      { role: 'system', content: input.system },
      { role: 'user', content: ((sfInstructionP02) => sfProductionInstructionText(input.instructionLocale, "/source_03fb51448a4afa78d377d905", `以下是已登记并验签的任务骨架生产输入：\n<quest-skeletons-input>\n${sfInstructionP02}\n</quest-skeletons-input>`, {p0:sfInstructionP02}))(`${(input.contextText)}`) },
    ],
    maximumOutputTokens: input.maximumOutputTokens,
    signal: input.signal,
    result,
    responseFormat: 'json_object',
  })
  return { output: response.output, bindingReceipt: response.bindingReceipt, usage: result.usage ?? null }
}

export function createTextOpenWorldQuestSkeletonsExecutorV1(options: {
  runModel?: TextOpenWorldQuestSkeletonsModelRunnerV1
  now?: () => number
} = {}): ProductProductionTaskExecutorV1 {
  const runModel = options.runModel ?? defaultModelRunner
  const now = options.now ?? Date.now
  return async execution => {
    execution = captureTextOpenWorldTaskExecutionInputV1(execution)
    await assertTextOpenWorldBuildNewWorkV1({ scope: execution.scope, productionId: execution.productionId,
      buildId: execution.buildId, operation: '执行新的文字开放世界制作任务' })
    if (execution.signal.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
    if (execution.task.taskKey !== 'p8.quest-skeletons' || execution.task.skillId !== SKILL_ID
      || execution.task.executionMode !== 'model') fail(new SfProjectCopyText("/source_35afe0ea8fe6b1552cf4bfdf",'executor只接受P8 QuestSkeleton任务'))
    if (canonicalProductProductionJsonV2(execution.task.outputArtifactKeys) !== canonicalProductProductionJsonV2([
      'text-open-world.quest-skeletons', 'text-open-world.content-requirement-manifest',
    ])) fail(new SfProjectCopyText("/source_28c108f5a56d1379e2364841",'P8 QuestSkeleton输出Artifact集合不精确'))
    if (execution.task.capabilityRequirementKeys.length !== 1) fail(new SfProjectCopyText("/source_f10cef7fce1485e87f07554c",'QuestSkeleton需要唯一文本capability binding'))
    const requirementKey = execution.task.capabilityRequirementKeys[0]!
    const binding = execution.capabilityBindings.find(item => item.requirementKey === requirementKey)
    if (!binding) fail(new SfProjectCopyText("/source_6b03f1c148db65e2f8d91381",'QuestSkeleton缺少文本capability binding'))
    const context = await parseContext(execution.contextText)
    const prompt = systemPrompt(context, execution.instructionLocale)
    const startedAt = performance.now()
    const response = await runModel({
      instructionLocale: execution.instructionLocale,
      projectId: execution.scope.projectId,
      requirementKey,
      expectedCapabilityHash: binding.bindingHash,
      category: SKILL_ID,
      system: prompt,
      contextText: execution.contextText,
      maximumOutputTokens: Math.max(1, Math.min(32_000, execution.task.budgetReservation.outputTokens)),
      signal: execution.signal,
    })
    if (response.bindingReceipt.capabilityHash !== binding.bindingHash) fail(new SfProjectCopyText("/source_246980318a20a218c0b88ab1",'执行时文本capability与Plan binding不一致'))
    const draft = parseDraft(parseProductionModelJsonObjectV1(response.output, 'text-open-world-quest-skeletons'), context)
    const artifacts = await validateTextOpenWorldQuestSkeletonArtifactsV1({
      artifacts: await createArtifacts({ context, draft, createdAt: timestamp(now(), 'createdAt') }),
      context,
    })
    return {
      artifacts: [
        {
          artifactKey: 'text-open-world.quest-skeletons',
          kind: 'text-open-world.quest-skeletons',
          payload: artifacts.questSkeletons,
          quality: {
            allSourcesCovered: true,
            storyMotivationPresent: true,
            protectedLifecycleValidated: true,
            noPrematureReferences: true,
          },
          rights: { regionNarrativePacksHash: context.regionNarrativePacks.regionNarrativePacksHash },
        },
        {
          artifactKey: 'text-open-world.content-requirement-manifest',
          kind: 'text-open-world.content-requirement-manifest',
          payload: artifacts.contentRequirementManifest,
          quality: {
            everyObjectiveCovered: true,
            everyRegionalNeedCovered: true,
            catalogOwnershipDeclared: true,
            allRequirementsUnbound: true,
          },
          rights: { questSkeletonsHash: artifacts.questSkeletons.questSkeletonsHash },
        },
      ],
      passedGateIds: [...execution.task.acceptanceGateIds],
      usage: {
        modelCalls: 1,
        inputTokens: response.usage?.inputTokens ?? estimateTokens(execution.contextText + prompt),
        outputTokens: response.usage?.outputTokens ?? estimateTokens(response.output),
        mediaCalls: 0,
        costUsd: null,
        durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
        storageBytes: 0,
      },
    } satisfies ProductProductionTaskExecutionResultV1
  }
}
