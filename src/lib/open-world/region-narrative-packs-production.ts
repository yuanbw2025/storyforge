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
  TextOpenWorldExperienceContractV1,
  TextOpenWorldGameBriefV1,
  TextOpenWorldMainlineThreadV1,
  TextOpenWorldRegionNarrativePacksV1,
  TextOpenWorldRegionSkeletonV1,
  TextOpenWorldRegionalCharacterTierV1,
  TextOpenWorldRegionalEventKindV1,
  TextOpenWorldSignificantThreadsV1,
  TextOpenWorldSourceLedgerEntryV1,
  TextOpenWorldSourceLedgerV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope } from '../workspace/scope'

const SKILL_ID = 'text-open-world.production.region-narrative-packs.v1'
const MAX_SELECTED_CLAIMS = 300
const CHARACTER_TIERS = ['important', 'recurring', 'functional', 'ambient'] as const
const EVENT_KINDS = ['ambient', 'opportunity', 'danger', 'discovery', 'social'] as const
const CONTENT_RISKS = ['safe', 'ordinary', 'dangerous'] as const
const EVENT_REPEATABILITY = ['one-shot', 'repeatable-variant'] as const
const RUMOR_TARGETS = ['location', 'quest', 'event', 'tension', 'character'] as const

export interface TextOpenWorldRegionNarrativePacksInputContextV1 {
  schema: 'storyforge.text-open-world-region-narrative-packs-input'
  version: 1
  productInstanceKey: string
  gameBrief: TextOpenWorldGameBriefV1
  experienceContract: TextOpenWorldExperienceContractV1
  sourceLedger: {
    ledgerHash: string
    totalClaimCount: number
    selectedClaims: TextOpenWorldSourceLedgerEntryV1[]
    omittedClaimCount: number
    omittedClaimsHash: string
  }
  regionSkeleton: TextOpenWorldRegionSkeletonV1
  mainlineThread: TextOpenWorldMainlineThreadV1
  significantThreads: TextOpenWorldSignificantThreadsV1
  /** Missing from historical durable P7 Contexts, which retain the old rumor seed shape. */
  knowledgeSeedContract?: 'governed-v1'
  contextSelectionHash: string
}

export interface TextOpenWorldRegionNarrativePacksModelExecutionV1 {
  output: string
  bindingReceipt: ProviderBindingReceiptV1
  usage: { inputTokens: number; outputTokens: number } | null
}

export type TextOpenWorldRegionNarrativePacksModelRunnerV1 = (input: {
  instructionLocale?: LangCode
  projectId: number
  requirementKey: string
  expectedCapabilityHash: string
  category: string
  system: string
  contextText: string
  maximumOutputTokens: number
  signal: AbortSignal
}) => Promise<TextOpenWorldRegionNarrativePacksModelExecutionV1>

interface RegionNarrativePacksDraftV1 {
  packs: Array<{
    regionNumber: number
    title: string
    fantasy: string
    localConflict: string
    regionalQuestion: string
    dailyLifeBaseline: string
    distinctivenessStatement: string
    sourceClaimKeys: string[]
    tensions: Array<{ title: string; sideA: string; sideB: string; stakes: string; pressureAxis: string }>
    stateAxes: Array<{ title: string; lowExpression: string; middleExpression: string; highExpression: string }>
    locations: Array<{
      locationNumber: number
      dailyLife: string
      activityPatterns: string[]
      npcRoleNeeds: string[]
      rumorHooks: string[]
      timeExpressions: string[]
      contentRisk: 'safe' | 'ordinary' | 'dangerous'
    }>
    characters: Array<{
      tier: TextOpenWorldRegionalCharacterTierV1
      roleTitle: string
      narrativeFunction: string
      homeLocationNumber: number
      routine: string
      serviceNeeds: string[]
      significantThreadNumbers: number[]
      sourceClaimKeys: string[]
    }>
    factions: Array<{
      title: string
      publicGoal: string
      localResource: string
      visiblePresence: string
      significantThreadNumbers: number[]
      sourceClaimKeys: string[]
    }>
    ordinaryQuestSeeds: Array<{
      title: string
      premise: string
      playerActivity: string
      locationNumbers: number[]
      tensionNumber: number
      rewardNeeds: string[]
      estimatedMinutes: number
      sourceClaimKeys: string[]
    }>
    taskTemplateSeeds: Array<{
      title: string
      storyFrame: string
      locationNumbers: number[]
      variationAxes: string[]
      eligibilitySummary: string
      cooldownIntent: string
      sourceClaimKeys: string[]
    }>
    randomEventSeeds: Array<{
      kind: TextOpenWorldRegionalEventKindV1
      title: string
      setup: string
      playerOpportunity: string
      locationNumbers: number[]
      repeatability: 'one-shot' | 'repeatable-variant'
      sourceClaimKeys: string[]
    }>
    rumors: Array<{
      text: string
      pointsTo: 'location' | 'quest' | 'event' | 'tension' | 'character'
      spoilerBoundary: string
      sourceClaimKeys: string[]
      truthSummary?: string
      reliability?: 'uncertain' | 'likely' | 'confirmed'
      subjectNumber?: number
      minimumRevealGateKind?: 'regional-public' | 'mainline-stage-complete' | 'significant-stage-complete'
      minimumRevealStageNumber?: number | null
    }>
  }>
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_1ceb221444c6ac241dd3d0c3", `[text-open-world-region-narrative-packs] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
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

function stringArray(value: unknown, label: string | SfProjectCopyFragment, maximum: number, allowEmpty = false): string[] {
  if (!Array.isArray(value) || value.length > maximum || (!allowEmpty && value.length === 0)) {
    fail(((sfDetailP07)=>new SfProjectCopyText("/source_a7b64c3ef768d5465e87b3da",`${sfDetailP07}必须是有界数组`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  }
  const result = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 500))
  if (new Set(result).size !== result.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP08}不得重复`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return result
}

function numberArray(
  value: unknown,
  label: string | SfProjectCopyFragment,
  maximumValue: number,
  maximumItems: number,
  allowEmpty = false,
): number[] {
  if (!Array.isArray(value) || value.length > maximumItems || (!allowEmpty && value.length === 0)) {
    fail(((sfDetailP09)=>new SfProjectCopyText("/source_a7b64c3ef768d5465e87b3da",`${sfDetailP09}必须是有界数组`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  }
  const result = value.map((item, index) => integer(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 1, maximumValue))
  if (new Set(result).size !== result.length) fail(((sfDetailP010)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP010}不得重复`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  return result
}

function parseArtifact<T>(row: ProductBuildArtifactRecordV1, key: string): T {
  if (row.artifactKey !== key || row.kind !== key) fail(((sfDetailP011)=>new SfProjectCopyText("/source_5e8ef2e4a10523dc4e014d32",`Artifact身份错误:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(key)))
  try { return JSON.parse(row.payloadJson) as T }
  catch { return fail(((sfDetailP012)=>new SfProjectCopyText("/source_e00cbb72251a1e215b2ff871",`Artifact JSON损坏:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(key))) }
}

function uniqueAcceptedArtifact(rows: ProductBuildArtifactRecordV1[], key: string): ProductBuildArtifactRecordV1 {
  const matched = rows.filter(row => row.artifactKey === key
    && (row.status === 'accepted' || row.status === 'carried-forward'))
  if (matched.length !== 1) fail(((sfDetailP013)=>new SfProjectCopyText("/source_be48d5009907a9769ab3c7c9",`需要唯一已验收Artifact:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(key)))
  return matched[0]!
}

async function assertOwnHash(value: Record<string, unknown>, hashKey: string, label: string | SfProjectCopyFragment): Promise<void> {
  const hash = value[hashKey]
  if (!isSha256Hash(hash)) fail(((sfDetailP014)=>new SfProjectCopyText("/source_c933927cb7ea114e38c0c600",`${sfDetailP014} Hash字段无效`,{p0:sfDetailP014}))(sfCopyParameter(label)))
  const body = { ...value }
  delete body[hashKey]
  if (await hashProductProductionValueV2(body) !== hash) fail(((sfDetailP015)=>new SfProjectCopyText("/source_c50946ff4b2b5f961eb74149",`${sfDetailP015} Hash不匹配`,{p0:sfDetailP015}))(sfCopyParameter(label)))
}

async function validateLedger(ledger: TextOpenWorldSourceLedgerV1): Promise<void> {
  if (ledger.schema !== 'storyforge.text-open-world-source-ledger' || ledger.version !== 1
    || ledger.productType !== 'text-open-world' || ledger.entries.length !== ledger.claimCount
    || !ledger.entries.length || ledger.entries.length > 5_000) fail(new SfProjectCopyText("/source_3ce07ec3e27900ec7d34060a",'SourceLedger身份或数量无效'))
  await assertOwnHash(ledger as unknown as Record<string, unknown>, 'ledgerHash', 'SourceLedger')
  const keys = new Set<string>()
  for (const entry of ledger.entries) {
    if (keys.has(entry.claimKey)) fail(((sfDetailP016)=>new SfProjectCopyText("/source_3aa85ea020949ce96e9fec13",`SourceLedger重复claim:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(entry.claimKey)))
    keys.add(entry.claimKey)
    await assertOwnHash(entry as unknown as Record<string, unknown>, 'entryHash', ((sfDetailP017)=>new SfProjectCopyText("/source_f0f4fd271a32e76466e55e37",`SourceLedger claim:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(entry.claimKey)))
  }
}

async function validateUpstream(
  context: Omit<TextOpenWorldRegionNarrativePacksInputContextV1, 'contextSelectionHash'>,
): Promise<void> {
  if (context.knowledgeSeedContract !== undefined && context.knowledgeSeedContract !== 'governed-v1') {
    fail(new SfProjectCopyText("/source_6d32c7480d952c3aa10e2f3a",'Knowledge种子生产合同无效'))
  }
  const { gameBrief, experienceContract, sourceLedger, regionSkeleton, mainlineThread, significantThreads } = context
  if (gameBrief.schema !== 'storyforge.text-open-world-game-brief' || gameBrief.version !== 1
    || gameBrief.productInstanceKey !== context.productInstanceKey
    || gameBrief.fixedProductBoundary.ordinaryWorldEvolution !== 'continues-with-time') fail(new SfProjectCopyText("/source_7c148ba6e8b11102737e9cb6",'GameBrief身份或普通世界演化边界无效'))
  await assertOwnHash(gameBrief as unknown as Record<string, unknown>, 'gameBriefHash', 'GameBrief')
  if (experienceContract.schema !== 'storyforge.text-open-world-experience-contract' || experienceContract.version !== 1
    || experienceContract.productInstanceKey !== context.productInstanceKey
    || experienceContract.gameBriefHash !== gameBrief.gameBriefHash
    || experienceContract.worldEvolution.timeWeatherAndRegionsContinue !== true
    || experienceContract.worldEvolution.importantStorylinesWaitAtSafePoints !== true) fail(new SfProjectCopyText("/source_fa0629b6621063d37cf1082f",'ExperienceContract身份或演化边界无效'))
  await assertOwnHash(experienceContract as unknown as Record<string, unknown>, 'experienceContractHash', 'ExperienceContract')
  if (!isSha256Hash(sourceLedger.ledgerHash) || !isSha256Hash(sourceLedger.omittedClaimsHash)
    || sourceLedger.totalClaimCount !== sourceLedger.selectedClaims.length + sourceLedger.omittedClaimCount
    || new Set(sourceLedger.selectedClaims.map(claim => claim.claimKey)).size !== sourceLedger.selectedClaims.length) {
    fail(new SfProjectCopyText("/source_0e572d2756c1f5c9437ccf85",'Context SourceLedger摘要无效'))
  }
  for (const claim of sourceLedger.selectedClaims) {
    await assertOwnHash(claim as unknown as Record<string, unknown>, 'entryHash', ((sfDetailP018)=>new SfProjectCopyText("/source_5cbe4cc30565e2809a73fadb",`Context claim:${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(claim.claimKey)))
  }
  if (regionSkeleton.schema !== 'storyforge.text-open-world-region-skeleton' || regionSkeleton.version !== 1
    || regionSkeleton.productInstanceKey !== context.productInstanceKey
    || regionSkeleton.gameBriefHash !== gameBrief.gameBriefHash
    || regionSkeleton.sourceLedgerHash !== sourceLedger.ledgerHash
    || regionSkeleton.worldScale.regionCount !== gameBrief.scale.regionCount) fail(new SfProjectCopyText("/source_93074cece06e9f5e360d8c15",'RegionSkeleton身份、来源或规模无效'))
  await assertOwnHash(regionSkeleton as unknown as Record<string, unknown>, 'regionSkeletonHash', 'RegionSkeleton')
  if (mainlineThread.schema !== 'storyforge.text-open-world-mainline-thread' || mainlineThread.version !== 1
    || mainlineThread.productInstanceKey !== context.productInstanceKey
    || mainlineThread.regionSkeletonHash !== regionSkeleton.regionSkeletonHash
    || mainlineThread.governance.ordinaryStateCannotBlock !== true) fail(new SfProjectCopyText("/source_e99beedd9b233915cd5abda4",'MainlineThread身份或主线保护无效'))
  await assertOwnHash(mainlineThread as unknown as Record<string, unknown>, 'mainlineThreadHash', 'MainlineThread')
  if (significantThreads.schema !== 'storyforge.text-open-world-significant-threads' || significantThreads.version !== 1
    || significantThreads.productInstanceKey !== context.productInstanceKey
    || significantThreads.mainlineThreadHash !== mainlineThread.mainlineThreadHash
    || significantThreads.regionSkeletonHash !== regionSkeleton.regionSkeletonHash
    || significantThreads.governance.lifecycle !== 'persistent-safe-wait'
    || significantThreads.governance.mainlineCompatibility !== 'cannot-block-or-rewrite') {
    fail(new SfProjectCopyText("/source_857d26ee00d0067ef04392f5",'SignificantThreads身份、上游或等待治理无效'))
  }
  await assertOwnHash(significantThreads as unknown as Record<string, unknown>, 'significantThreadsHash', 'SignificantThreads')
  const selectedClaims = new Set(sourceLedger.selectedClaims.map(claim => claim.claimKey))
  const requiredClaims = new Set([
    ...experienceContract.sourceClaimKeys,
    ...regionSkeleton.coverage.usedSourceClaimKeys,
    ...significantThreads.coverage.sourceClaimKeys,
  ])
  if ([...requiredClaims].some(key => !selectedClaims.has(key))) fail(new SfProjectCopyText("/source_c438b311985a1f2097b89f2e",'地区生态Context缺少上游必需claim'))
}

function claimPriority(entry: TextOpenWorldSourceLedgerEntryV1, required: ReadonlySet<string>): number {
  let score = entry.confidence
  if (required.has(entry.claimKey)) score += 20_000
  if (entry.claimKind === 'region' || entry.claimKind === 'location') score += 10_000
  if (entry.claimKind === 'character' || entry.claimKind === 'faction') score += 8_000
  if (entry.claimKind === 'event' || entry.claimKind === 'plot' || entry.claimKind === 'resource') score += 5_000
  return score
}

function selectClaims(items: TextOpenWorldSourceLedgerEntryV1[]): TextOpenWorldSourceLedgerEntryV1[] {
  const selected: TextOpenWorldSourceLedgerEntryV1[] = []
  let usedChars = 2
  for (const item of items) {
    if (selected.length >= MAX_SELECTED_CLAIMS) break
    const chars = canonicalProductProductionJsonV2(item).length + 1
    if (usedChars + chars > 115_000) continue
    selected.push(item)
    usedChars += chars
  }
  return selected
}

async function loadRegionNarrativePacksInput(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
}): Promise<TextOpenWorldRegionNarrativePacksInputContextV1> {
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
    'text-open-world.game-brief', 'text-open-world.experience-contract', 'text-open-world.source-ledger',
    'text-open-world.region-skeleton', 'text-open-world.mainline-thread', 'text-open-world.significant-threads',
  ] as const
  const rowsByKey = Object.fromEntries(keys.map(key => [key, uniqueAcceptedArtifact(rows, key)])) as Record<typeof keys[number], ProductBuildArtifactRecordV1>
  const gameBrief = parseArtifact<TextOpenWorldGameBriefV1>(rowsByKey['text-open-world.game-brief'], 'text-open-world.game-brief')
  const experienceContract = parseArtifact<TextOpenWorldExperienceContractV1>(rowsByKey['text-open-world.experience-contract'], 'text-open-world.experience-contract')
  const ledger = parseArtifact<TextOpenWorldSourceLedgerV1>(rowsByKey['text-open-world.source-ledger'], 'text-open-world.source-ledger')
  const regionSkeleton = parseArtifact<TextOpenWorldRegionSkeletonV1>(rowsByKey['text-open-world.region-skeleton'], 'text-open-world.region-skeleton')
  const mainlineThread = parseArtifact<TextOpenWorldMainlineThreadV1>(rowsByKey['text-open-world.mainline-thread'], 'text-open-world.mainline-thread')
  const significantThreads = parseArtifact<TextOpenWorldSignificantThreadsV1>(rowsByKey['text-open-world.significant-threads'], 'text-open-world.significant-threads')
  const payloads = { gameBrief, experienceContract, ledger, regionSkeleton, mainlineThread, significantThreads }
  const nameByKey = {
    'text-open-world.game-brief': 'gameBrief',
    'text-open-world.experience-contract': 'experienceContract',
    'text-open-world.source-ledger': 'ledger',
    'text-open-world.region-skeleton': 'regionSkeleton',
    'text-open-world.mainline-thread': 'mainlineThread',
    'text-open-world.significant-threads': 'significantThreads',
  } as const
  for (const key of keys) {
    if (await hashProductProductionValueV2(payloads[nameByKey[key]]) !== rowsByKey[key].contentHash) {
      fail(((sfDetailP019)=>new SfProjectCopyText("/source_beb204fc83e3bea82cb164eb",`地区生态上游Artifact行Hash不匹配:${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(key)))
    }
  }
  await validateLedger(ledger)
  if (ledger.productInstanceKey !== production.productionKey
    || gameBrief.productInstanceKey !== production.productionKey
    || gameBrief.source.sourceLedgerHash !== ledger.ledgerHash) fail(new SfProjectCopyText("/source_810b3f24667a1e145410c2c3",'地区生态上游不属于同一Production或冻结来源链'))
  const requiredClaims = new Set([
    ...experienceContract.sourceClaimKeys,
    ...regionSkeleton.coverage.usedSourceClaimKeys,
    ...significantThreads.coverage.sourceClaimKeys,
  ])
  const sortedClaims = [...ledger.entries].sort((left, right) => (
    claimPriority(right, requiredClaims) - claimPriority(left, requiredClaims)
    || left.claimKey.localeCompare(right.claimKey)
  ))
  const selectedClaims = selectClaims(sortedClaims)
  const selectedKeys = new Set(selectedClaims.map(claim => claim.claimKey))
  if ([...requiredClaims].some(key => !selectedKeys.has(key))) fail(new SfProjectCopyText("/source_05e8ec8aea591926274bad84",'Context预算无法容纳地区生态必需claim'))
  const omittedKeys = sortedClaims.filter(claim => !selectedKeys.has(claim.claimKey)).map(claim => claim.claimKey).sort()
  const body: Omit<TextOpenWorldRegionNarrativePacksInputContextV1, 'contextSelectionHash'> = {
    schema: 'storyforge.text-open-world-region-narrative-packs-input',
    version: 1,
    productInstanceKey: production.productionKey,
    gameBrief,
    experienceContract,
    sourceLedger: {
      ledgerHash: ledger.ledgerHash,
      totalClaimCount: ledger.claimCount,
      selectedClaims,
      omittedClaimCount: omittedKeys.length,
      omittedClaimsHash: await hashProductProductionValueV2(omittedKeys),
    },
    regionSkeleton,
    mainlineThread,
    significantThreads,
    knowledgeSeedContract: 'governed-v1',
  }
  await validateUpstream(body)
  const context = { ...body, contextSelectionHash: await hashProductProductionValueV2(body) }

  return context
}

export async function readTextOpenWorldRegionNarrativePacksInputContextV1(
  input: AssembleContextInput,
): Promise<string> {
  if (!input.scope || !Number.isSafeInteger(input.productProductionId)
    || !Number.isSafeInteger(input.productBuildId)) fail(new SfProjectCopyText("/source_c0b49ecc6b1fbd8757c9ccf2",'Context读取缺少scope/production/build selector'))
  return canonicalProductProductionJsonV2(await loadRegionNarrativePacksInput({
    scope: input.scope,
    productionId: input.productProductionId!,
    buildId: input.productBuildId!,
  }))
}

async function parseContext(value: string): Promise<TextOpenWorldRegionNarrativePacksInputContextV1> {
  let context: TextOpenWorldRegionNarrativePacksInputContextV1
  try { context = JSON.parse(value) as TextOpenWorldRegionNarrativePacksInputContextV1 }
  catch { return fail(new SfProjectCopyText("/source_a4a7993371d492fa2bcb3cbe",'Context JSON损坏')) }
  if (context.schema !== 'storyforge.text-open-world-region-narrative-packs-input' || context.version !== 1
    || context.productInstanceKey !== context.gameBrief.productInstanceKey
    || context.sourceLedger.ledgerHash !== context.gameBrief.source.sourceLedgerHash
    || context.significantThreads.mainlineThreadHash !== context.mainlineThread.mainlineThreadHash) {
    fail(new SfProjectCopyText("/source_12cd6d15d73e58a408b8754c",'Context身份或上游链无效'))
  }
  const { contextSelectionHash, ...body } = context
  await validateUpstream(body)
  if (!isSha256Hash(contextSelectionHash)
    || await hashProductProductionValueV2(body) !== contextSelectionHash) fail(new SfProjectCopyText("/source_efc339741d1d8f6fbff06ee7",'Context选择Hash不匹配'))

  return context
}

function parseSourceClaims(
  value: unknown,
  label: string | SfProjectCopyFragment,
  allowed: ReadonlySet<string>,
  allowEmpty = true,
): string[] {
  const keys = stringArray(value, label, 100, allowEmpty)
  if (keys.some(key => !allowed.has(key))) fail(((sfDetailP020)=>new SfProjectCopyText("/source_af319e0b50a8dea1c296f60b",`${sfDetailP020}引用未交付claim`,{p0:sfDetailP020}))(sfCopyParameter(label)))
  return keys
}

function parseDraft(
  value: unknown,
  context: TextOpenWorldRegionNarrativePacksInputContextV1,
): RegionNarrativePacksDraftV1 {
  const root = record(value, 'draft')
  exactKeys(root, ['schema', 'version', 'packs'], 'draft')
  if (root.schema !== 'storyforge.text-open-world-region-narrative-packs-draft' || root.version !== 1) {
    fail(new SfProjectCopyText("/source_2e1053776524519cfa76c83f",'draft schema/version无效'))
  }
  if (!Array.isArray(root.packs) || root.packs.length !== context.regionSkeleton.regions.length) {
    fail(((sfDetailP021)=>new SfProjectCopyText("/source_af8e0d2dc0520fb1a74521d3",`packs数量必须精确为${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(context.regionSkeleton.regions.length)))
  }
  const governedKnowledge = context.knowledgeSeedContract === 'governed-v1'
  const allowedClaims = new Set(context.sourceLedger.selectedClaims.map(claim => claim.claimKey))
  const packs = root.packs.map((item, packIndex) => {
    const pack = record(item, `packs[${packIndex}]`)
    exactKeys(pack, [
      'regionNumber', 'title', 'fantasy', 'localConflict', 'regionalQuestion', 'dailyLifeBaseline',
      'distinctivenessStatement', 'sourceClaimKeys', 'tensions', 'stateAxes', 'locations',
      'characters', 'factions', 'ordinaryQuestSeeds', 'taskTemplateSeeds', 'randomEventSeeds', 'rumors',
    ], `packs[${packIndex}]`)
    const regionNumber = integer(pack.regionNumber, `packs[${packIndex}].regionNumber`, 1, context.regionSkeleton.regions.length)
    const region = context.regionSkeleton.regions[regionNumber - 1]!
    const ownedLocations = context.regionSkeleton.locations.filter(location => location.regionKey === region.key)
    const ownedLocationNumbers = new Set(ownedLocations.map(location => location.order))
    const parseLocationNumbers = (input: unknown, label: string) => {
      const numbers = numberArray(input, label, context.regionSkeleton.locations.length, ownedLocations.length)
      if (numbers.some(number => !ownedLocationNumbers.has(number))) fail(((sfDetailP022)=>new SfProjectCopyText("/source_d66ac19222b8708d50b04241",`${sfDetailP022}引用非本地区地点`,{p0:sfDetailP022}))(sfCopyParameter(label)))
      return numbers
    }
    const sourceClaimKeys = parseSourceClaims(pack.sourceClaimKeys, `packs[${packIndex}].sourceClaimKeys`, allowedClaims, false)
    if (!Array.isArray(pack.tensions) || pack.tensions.length < 2 || pack.tensions.length > 5) {
      fail(((sfDetailP023)=>new SfProjectCopyText("/source_806e91f3ab748304fcc38692",`packs[${sfDetailP023}].tensions必须有2到5项`,{p0:sfDetailP023}))(sfCopyParameter(packIndex)))
    }
    const tensions = pack.tensions.map((tensionItem, tensionIndex) => {
      const tension = record(tensionItem, `tensions[${tensionIndex}]`)
      exactKeys(tension, ['title', 'sideA', 'sideB', 'stakes', 'pressureAxis'], `tensions[${tensionIndex}]`)
      return {
        title: text(tension.title, `tensions[${tensionIndex}].title`, 200),
        sideA: text(tension.sideA, `tensions[${tensionIndex}].sideA`, 500),
        sideB: text(tension.sideB, `tensions[${tensionIndex}].sideB`, 500),
        stakes: text(tension.stakes, `tensions[${tensionIndex}].stakes`),
        pressureAxis: text(tension.pressureAxis, `tensions[${tensionIndex}].pressureAxis`, 500),
      }
    })
    if (!Array.isArray(pack.stateAxes) || pack.stateAxes.length < 2 || pack.stateAxes.length > 5) {
      fail(((sfDetailP024)=>new SfProjectCopyText("/source_28e3ca939a65db26233f1519",`packs[${sfDetailP024}].stateAxes必须有2到5项`,{p0:sfDetailP024}))(sfCopyParameter(packIndex)))
    }
    const stateAxes = pack.stateAxes.map((axisItem, axisIndex) => {
      const axis = record(axisItem, `stateAxes[${axisIndex}]`)
      exactKeys(axis, ['title', 'lowExpression', 'middleExpression', 'highExpression'], `stateAxes[${axisIndex}]`)
      return {
        title: text(axis.title, `stateAxes[${axisIndex}].title`, 200),
        lowExpression: text(axis.lowExpression, `stateAxes[${axisIndex}].lowExpression`),
        middleExpression: text(axis.middleExpression, `stateAxes[${axisIndex}].middleExpression`),
        highExpression: text(axis.highExpression, `stateAxes[${axisIndex}].highExpression`),
      }
    })
    if (!Array.isArray(pack.locations) || pack.locations.length !== ownedLocations.length) {
      fail(((sfDetailP025)=>new SfProjectCopyText("/source_b7a0a4024ee0f9d51b1972aa",`packs[${sfDetailP025}].locations必须覆盖本地区全部地点`,{p0:sfDetailP025}))(sfCopyParameter(packIndex)))
    }
    const locations = pack.locations.map((locationItem, locationIndex) => {
      const location = record(locationItem, `locations[${locationIndex}]`)
      exactKeys(location, [
        'locationNumber', 'dailyLife', 'activityPatterns', 'npcRoleNeeds',
        'rumorHooks', 'timeExpressions', 'contentRisk',
      ], `locations[${locationIndex}]`)
      const locationNumber = integer(
        location.locationNumber, `locations[${locationIndex}].locationNumber`, 1, context.regionSkeleton.locations.length,
      )
      if (!ownedLocationNumbers.has(locationNumber)) fail(((sfDetailP026)=>new SfProjectCopyText("/source_6dab4585814112c7030cf38f",`locations[${sfDetailP026}]不属于本地区`,{p0:sfDetailP026}))(sfCopyParameter(locationIndex)))
      return {
        locationNumber,
        dailyLife: text(location.dailyLife, `locations[${locationIndex}].dailyLife`),
        activityPatterns: stringArray(location.activityPatterns, `locations[${locationIndex}].activityPatterns`, 8),
        npcRoleNeeds: stringArray(location.npcRoleNeeds, `locations[${locationIndex}].npcRoleNeeds`, 8),
        rumorHooks: stringArray(location.rumorHooks, `locations[${locationIndex}].rumorHooks`, 8),
        timeExpressions: stringArray(location.timeExpressions, `locations[${locationIndex}].timeExpressions`, 8),
        contentRisk: enumValue(location.contentRisk, CONTENT_RISKS, `locations[${locationIndex}].contentRisk`),
      }
    })
    if (new Set(locations.map(location => location.locationNumber)).size !== ownedLocations.length) {
      fail(((sfDetailP027)=>new SfProjectCopyText("/source_c03e55c794584b1bd810bb3a",`packs[${sfDetailP027}].locations存在重复或漏项`,{p0:sfDetailP027}))(sfCopyParameter(packIndex)))
    }
    const regionalThreadNumbers = new Set(context.significantThreads.threads
      .filter(thread => thread.regionKeys.includes(region.key)).map(thread => thread.order))
    if (!Array.isArray(pack.characters) || pack.characters.length < 2 || pack.characters.length > 20) {
      fail(((sfDetailP028)=>new SfProjectCopyText("/source_42ec50f18b20e3865f4d0203",`packs[${sfDetailP028}].characters必须有2到20项`,{p0:sfDetailP028}))(sfCopyParameter(packIndex)))
    }
    const characters = pack.characters.map((characterItem, characterIndex) => {
      const character = record(characterItem, `characters[${characterIndex}]`)
      exactKeys(character, [
        'tier', 'roleTitle', 'narrativeFunction', 'homeLocationNumber', 'routine',
        'serviceNeeds', 'significantThreadNumbers', 'sourceClaimKeys',
      ], `characters[${characterIndex}]`)
      const significantThreadNumbers = numberArray(
        character.significantThreadNumbers,
        `characters[${characterIndex}].significantThreadNumbers`,
        context.significantThreads.threads.length,
        context.significantThreads.threads.length,
        true,
      )
      if (significantThreadNumbers.some(number => !regionalThreadNumbers.has(number))) {
        fail(((sfDetailP029)=>new SfProjectCopyText("/source_338580b506d2f5651352e480",`characters[${sfDetailP029}]绑定非本地区重要故事`,{p0:sfDetailP029}))(sfCopyParameter(characterIndex)))
      }
      return {
        tier: enumValue(character.tier, CHARACTER_TIERS, `characters[${characterIndex}].tier`),
        roleTitle: text(character.roleTitle, `characters[${characterIndex}].roleTitle`, 200),
        narrativeFunction: text(character.narrativeFunction, `characters[${characterIndex}].narrativeFunction`),
        homeLocationNumber: parseLocationNumbers([character.homeLocationNumber], `characters[${characterIndex}].homeLocationNumber`)[0]!,
        routine: text(character.routine, `characters[${characterIndex}].routine`),
        serviceNeeds: stringArray(character.serviceNeeds, `characters[${characterIndex}].serviceNeeds`, 8, true),
        significantThreadNumbers,
        sourceClaimKeys: parseSourceClaims(character.sourceClaimKeys, `characters[${characterIndex}].sourceClaimKeys`, allowedClaims),
      }
    })
    if (!characters.some(character => character.tier === 'important')
      || !characters.some(character => character.tier === 'functional' || character.tier === 'ambient')) {
      fail(((sfDetailP030)=>new SfProjectCopyText("/source_91ad3fa9420c702905c893ed",`packs[${sfDetailP030}]必须同时定义重要角色和规则驱动普通角色`,{p0:sfDetailP030}))(sfCopyParameter(packIndex)))
    }
    if (!Array.isArray(pack.factions) || pack.factions.length < 1 || pack.factions.length > 10) {
      fail(((sfDetailP031)=>new SfProjectCopyText("/source_1f9d6db030040007a77a9e32",`packs[${sfDetailP031}].factions必须有1到10项`,{p0:sfDetailP031}))(sfCopyParameter(packIndex)))
    }
    const factions = pack.factions.map((factionItem, factionIndex) => {
      const faction = record(factionItem, `factions[${factionIndex}]`)
      exactKeys(faction, [
        'title', 'publicGoal', 'localResource', 'visiblePresence', 'significantThreadNumbers', 'sourceClaimKeys',
      ], `factions[${factionIndex}]`)
      const significantThreadNumbers = numberArray(
        faction.significantThreadNumbers,
        `factions[${factionIndex}].significantThreadNumbers`,
        context.significantThreads.threads.length,
        context.significantThreads.threads.length,
        true,
      )
      if (significantThreadNumbers.some(number => !regionalThreadNumbers.has(number))) {
        fail(((sfDetailP032)=>new SfProjectCopyText("/source_d035fb37b6c0ee12ff1f7bd0",`factions[${sfDetailP032}]绑定非本地区重要故事`,{p0:sfDetailP032}))(sfCopyParameter(factionIndex)))
      }
      return {
        title: text(faction.title, `factions[${factionIndex}].title`, 200),
        publicGoal: text(faction.publicGoal, `factions[${factionIndex}].publicGoal`),
        localResource: text(faction.localResource, `factions[${factionIndex}].localResource`),
        visiblePresence: text(faction.visiblePresence, `factions[${factionIndex}].visiblePresence`),
        significantThreadNumbers,
        sourceClaimKeys: parseSourceClaims(faction.sourceClaimKeys, `factions[${factionIndex}].sourceClaimKeys`, allowedClaims),
      }
    })
    const parseSeedClaims = (input: unknown, label: string) => parseSourceClaims(input, label, allowedClaims)
    if (!Array.isArray(pack.ordinaryQuestSeeds) || pack.ordinaryQuestSeeds.length > 100) {
      fail(((sfDetailP033)=>new SfProjectCopyText("/source_77af009cc3e336d47e3c2e33",`packs[${sfDetailP033}].ordinaryQuestSeeds必须是有界数组`,{p0:sfDetailP033}))(sfCopyParameter(packIndex)))
    }
    const ordinaryQuestSeeds = pack.ordinaryQuestSeeds.map((seedItem, seedIndex) => {
      const seed = record(seedItem, `ordinaryQuestSeeds[${seedIndex}]`)
      exactKeys(seed, [
        'title', 'premise', 'playerActivity', 'locationNumbers', 'tensionNumber',
        'rewardNeeds', 'estimatedMinutes', 'sourceClaimKeys',
      ], `ordinaryQuestSeeds[${seedIndex}]`)
      return {
        title: text(seed.title, `ordinaryQuestSeeds[${seedIndex}].title`, 200),
        premise: text(seed.premise, `ordinaryQuestSeeds[${seedIndex}].premise`),
        playerActivity: text(seed.playerActivity, `ordinaryQuestSeeds[${seedIndex}].playerActivity`),
        locationNumbers: parseLocationNumbers(seed.locationNumbers, `ordinaryQuestSeeds[${seedIndex}].locationNumbers`),
        tensionNumber: integer(seed.tensionNumber, `ordinaryQuestSeeds[${seedIndex}].tensionNumber`, 1, tensions.length),
        rewardNeeds: stringArray(seed.rewardNeeds, `ordinaryQuestSeeds[${seedIndex}].rewardNeeds`, 8),
        estimatedMinutes: integer(seed.estimatedMinutes, `ordinaryQuestSeeds[${seedIndex}].estimatedMinutes`, 5, 45),
        sourceClaimKeys: parseSeedClaims(seed.sourceClaimKeys, `ordinaryQuestSeeds[${seedIndex}].sourceClaimKeys`),
      }
    })
    if (!Array.isArray(pack.taskTemplateSeeds) || pack.taskTemplateSeeds.length > 100) {
      fail(((sfDetailP034)=>new SfProjectCopyText("/source_8063bba4148239ea3f381628",`packs[${sfDetailP034}].taskTemplateSeeds必须是有界数组`,{p0:sfDetailP034}))(sfCopyParameter(packIndex)))
    }
    const taskTemplateSeeds = pack.taskTemplateSeeds.map((seedItem, seedIndex) => {
      const seed = record(seedItem, `taskTemplateSeeds[${seedIndex}]`)
      exactKeys(seed, [
        'title', 'storyFrame', 'locationNumbers', 'variationAxes', 'eligibilitySummary',
        'cooldownIntent', 'sourceClaimKeys',
      ], `taskTemplateSeeds[${seedIndex}]`)
      return {
        title: text(seed.title, `taskTemplateSeeds[${seedIndex}].title`, 200),
        storyFrame: text(seed.storyFrame, `taskTemplateSeeds[${seedIndex}].storyFrame`),
        locationNumbers: parseLocationNumbers(seed.locationNumbers, `taskTemplateSeeds[${seedIndex}].locationNumbers`),
        variationAxes: stringArray(seed.variationAxes, `taskTemplateSeeds[${seedIndex}].variationAxes`, 8),
        eligibilitySummary: text(seed.eligibilitySummary, `taskTemplateSeeds[${seedIndex}].eligibilitySummary`),
        cooldownIntent: text(seed.cooldownIntent, `taskTemplateSeeds[${seedIndex}].cooldownIntent`, 500),
        sourceClaimKeys: parseSeedClaims(seed.sourceClaimKeys, `taskTemplateSeeds[${seedIndex}].sourceClaimKeys`),
      }
    })
    if (!Array.isArray(pack.randomEventSeeds) || pack.randomEventSeeds.length > 200) {
      fail(((sfDetailP035)=>new SfProjectCopyText("/source_559b49ee7295329c418ecb30",`packs[${sfDetailP035}].randomEventSeeds必须是有界数组`,{p0:sfDetailP035}))(sfCopyParameter(packIndex)))
    }
    const randomEventSeeds = pack.randomEventSeeds.map((seedItem, seedIndex) => {
      const seed = record(seedItem, `randomEventSeeds[${seedIndex}]`)
      exactKeys(seed, [
        'kind', 'title', 'setup', 'playerOpportunity', 'locationNumbers', 'repeatability', 'sourceClaimKeys',
      ], `randomEventSeeds[${seedIndex}]`)
      return {
        kind: enumValue(seed.kind, EVENT_KINDS, `randomEventSeeds[${seedIndex}].kind`),
        title: text(seed.title, `randomEventSeeds[${seedIndex}].title`, 200),
        setup: text(seed.setup, `randomEventSeeds[${seedIndex}].setup`),
        playerOpportunity: text(seed.playerOpportunity, `randomEventSeeds[${seedIndex}].playerOpportunity`),
        locationNumbers: parseLocationNumbers(seed.locationNumbers, `randomEventSeeds[${seedIndex}].locationNumbers`),
        repeatability: enumValue(seed.repeatability, EVENT_REPEATABILITY, `randomEventSeeds[${seedIndex}].repeatability`),
        sourceClaimKeys: parseSeedClaims(seed.sourceClaimKeys, `randomEventSeeds[${seedIndex}].sourceClaimKeys`),
      }
    })
    if (!Array.isArray(pack.rumors) || pack.rumors.length < 3 || pack.rumors.length > 12) {
      fail(((sfDetailP036)=>new SfProjectCopyText("/source_d92a022279174fe32694d1c0",`packs[${sfDetailP036}].rumors必须有3到12项`,{p0:sfDetailP036}))(sfCopyParameter(packIndex)))
    }
    const rumors = pack.rumors.map((rumorItem, rumorIndex) => {
      const rumor = record(rumorItem, `rumors[${rumorIndex}]`)
      exactKeys(rumor, governedKnowledge
        ? ['text', 'pointsTo', 'spoilerBoundary', 'sourceClaimKeys', 'truthSummary', 'reliability', 'subjectNumber', 'minimumRevealGateKind', 'minimumRevealStageNumber']
        : ['text', 'pointsTo', 'spoilerBoundary', 'sourceClaimKeys'], `rumors[${rumorIndex}]`)
      const pointsTo = enumValue(rumor.pointsTo, RUMOR_TARGETS, `rumors[${rumorIndex}].pointsTo`)
      const sourceClaimKeys = parseSeedClaims(rumor.sourceClaimKeys, `rumors[${rumorIndex}].sourceClaimKeys`)
      if (governedKnowledge && sourceClaimKeys.length === 0) fail(((sfDetailP037)=>new SfProjectCopyText("/source_62f67455283cccccc0b54da3",`rumors[${sfDetailP037}]治理字段必须引用至少一个来源claim`,{p0:sfDetailP037}))(sfCopyParameter(rumorIndex)))
      const subjectMaximum = pointsTo === 'location' ? ownedLocations.length
        : pointsTo === 'character' ? characters.length
          : pointsTo === 'tension' ? tensions.length
            : pointsTo === 'quest' ? ordinaryQuestSeeds.length + taskTemplateSeeds.length
              : randomEventSeeds.length
      if (governedKnowledge && subjectMaximum < 1) fail(((sfDetailP038)=>new SfProjectCopyText("/source_2708812b42a6ef4f587d8239",`rumors[${sfDetailP038}]目标类型在本地区没有可引用对象`,{p0:sfDetailP038}))(sfCopyParameter(rumorIndex)))
      const gateKind = governedKnowledge
        ? enumValue(rumor.minimumRevealGateKind, ['regional-public', 'mainline-stage-complete', 'significant-stage-complete'] as const, `rumors[${rumorIndex}].minimumRevealGateKind`)
        : undefined
      const stageMaximum = gateKind === 'mainline-stage-complete'
        ? context.mainlineThread.stages.length
        : gateKind === 'significant-stage-complete' ? context.significantThreads.stages.length : 0
      const minimumRevealStageNumber = governedKnowledge && gateKind !== 'regional-public'
        ? integer(rumor.minimumRevealStageNumber, `rumors[${rumorIndex}].minimumRevealStageNumber`, 1, stageMaximum)
        : null
      if (governedKnowledge && gateKind === 'regional-public' && rumor.minimumRevealStageNumber !== null) {
        fail(((sfDetailP039)=>new SfProjectCopyText("/source_023a16a2ade649a1fd2742e7",`rumors[${sfDetailP039}]公开地区门槛不能携带阶段编号`,{p0:sfDetailP039}))(sfCopyParameter(rumorIndex)))
      }
      const selectedRevealStage = gateKind === 'mainline-stage-complete'
        ? context.mainlineThread.stages[(minimumRevealStageNumber ?? 1) - 1]
        : gateKind === 'significant-stage-complete'
          ? context.significantThreads.stages[(minimumRevealStageNumber ?? 1) - 1]
          : null
      if (governedKnowledge && selectedRevealStage && !selectedRevealStage.regionKeys.includes(region.key)) {
        fail(((sfDetailP040)=>new SfProjectCopyText("/source_ca26b515acef26b3e5f58ac1",`rumors[${sfDetailP040}]揭示阶段不属于本地区`,{p0:sfDetailP040}))(sfCopyParameter(rumorIndex)))
      }
      return {
        text: text(rumor.text, `rumors[${rumorIndex}].text`),
        pointsTo,
        spoilerBoundary: text(rumor.spoilerBoundary, `rumors[${rumorIndex}].spoilerBoundary`),
        sourceClaimKeys,
        ...(governedKnowledge ? {
          truthSummary: text(rumor.truthSummary, `rumors[${rumorIndex}].truthSummary`),
          reliability: enumValue(rumor.reliability, ['uncertain', 'likely', 'confirmed'] as const, `rumors[${rumorIndex}].reliability`),
          subjectNumber: integer(rumor.subjectNumber, `rumors[${rumorIndex}].subjectNumber`, 1, subjectMaximum),
          minimumRevealGateKind: gateKind,
          minimumRevealStageNumber,
        } : {}),
      }
    })
    if (governedKnowledge && !rumors.some(rumor => rumor.reliability === 'uncertain')) {
      fail(((sfDetailP041)=>new SfProjectCopyText("/source_3c8470507cd91d1e28133aaf",`packs[${sfDetailP041}]至少需要一条不确定传闻`,{p0:sfDetailP041}))(sfCopyParameter(packIndex)))
    }
    return {
      regionNumber,
      title: text(pack.title, `packs[${packIndex}].title`, 200),
      fantasy: text(pack.fantasy, `packs[${packIndex}].fantasy`),
      localConflict: text(pack.localConflict, `packs[${packIndex}].localConflict`),
      regionalQuestion: text(pack.regionalQuestion, `packs[${packIndex}].regionalQuestion`),
      dailyLifeBaseline: text(pack.dailyLifeBaseline, `packs[${packIndex}].dailyLifeBaseline`),
      distinctivenessStatement: text(pack.distinctivenessStatement, `packs[${packIndex}].distinctivenessStatement`),
      sourceClaimKeys,
      tensions,
      stateAxes,
      locations,
      characters,
      factions,
      ordinaryQuestSeeds,
      taskTemplateSeeds,
      randomEventSeeds,
      rumors,
    }
  })
  if (new Set(packs.map(pack => pack.regionNumber)).size !== context.regionSkeleton.regions.length) {
    fail(new SfProjectCopyText("/source_d60ff633bc652d92fe53a498",'packs必须精确覆盖每个地区一次'))
  }
  if (new Set(packs.map(pack => pack.distinctivenessStatement)).size !== packs.length) {
    fail(new SfProjectCopyText("/source_f28d538739772cb19465faeb",'每个地区必须有不同的体验辨识度'))
  }
  const ordinaryCount = packs.reduce((sum, pack) => sum + pack.ordinaryQuestSeeds.length, 0)
  const templateCount = packs.reduce((sum, pack) => sum + pack.taskTemplateSeeds.length, 0)
  const eventCount = packs.reduce((sum, pack) => sum + pack.randomEventSeeds.length, 0)
  if (ordinaryCount !== context.gameBrief.scale.ordinaryQuestRange.minimum) {
    fail(((sfDetailP042)=>new SfProjectCopyText("/source_5b7ae46e77b6781bccecea5f",`普通任务种子总数必须精确为首版保底${sfDetailP042}`,{p0:sfDetailP042}))(sfCopyParameter(context.gameBrief.scale.ordinaryQuestRange.minimum)))
  }
  if (templateCount !== context.gameBrief.scale.taskTemplateRange.minimum) {
    fail(((sfDetailP043)=>new SfProjectCopyText("/source_5417e97078e938a4e19dcf9d",`任务模板种子总数必须精确为首版保底${sfDetailP043}`,{p0:sfDetailP043}))(sfCopyParameter(context.gameBrief.scale.taskTemplateRange.minimum)))
  }
  if (eventCount !== context.gameBrief.scale.randomEventRange.minimum) {
    fail(((sfDetailP044)=>new SfProjectCopyText("/source_4b8c3f51b737cc2e46aa6cd6",`随机事件种子总数必须精确为首版保底${sfDetailP044}`,{p0:sfDetailP044}))(sfCopyParameter(context.gameBrief.scale.randomEventRange.minimum)))
  }
  const ownerCoverage = new Map<number, number>()
  for (const pack of packs) {
    for (const character of pack.characters) {
      for (const number of character.significantThreadNumbers) {
        if (context.significantThreads.threads[number - 1]!.ownerKind === 'character') {
          ownerCoverage.set(number, (ownerCoverage.get(number) ?? 0) + 1)
        }
      }
    }
    for (const faction of pack.factions) {
      for (const number of faction.significantThreadNumbers) {
        if (context.significantThreads.threads[number - 1]!.ownerKind === 'faction') {
          ownerCoverage.set(number, (ownerCoverage.get(number) ?? 0) + 1)
        }
      }
    }
  }
  for (const thread of context.significantThreads.threads) {
    if ((thread.ownerKind === 'character' || thread.ownerKind === 'faction')
      && ownerCoverage.get(thread.order) !== 1) fail(((sfDetailP045)=>new SfProjectCopyText("/source_a2b82402ecfa44ffaf23dad2",`重要故事owner必须由唯一地区目录需求兑现:${sfDetailP045}`,{p0:sfDetailP045}))(sfCopyParameter(thread.key)))
  }
  return { packs }
}

function keyFor(prefix: string, number: number): string {
  return `${prefix}.${String(number).padStart(3, '0')}`
}

function claimsUnion(...groups: string[][]): string[] {
  return [...new Set(groups.flat())].sort()
}

async function createRegionNarrativePacks(input: {
  context: TextOpenWorldRegionNarrativePacksInputContextV1
  draft: RegionNarrativePacksDraftV1
  createdAt: number
}): Promise<TextOpenWorldRegionNarrativePacksV1> {
  const governedKnowledge = input.context.knowledgeSeedContract === 'governed-v1'
  const draftByRegionNumber = new Map(input.draft.packs.map(pack => [pack.regionNumber, pack]))
  let characterRequirementNumber = 0
  let factionRequirementNumber = 0
  let ordinaryQuestNumber = 0
  let taskTemplateNumber = 0
  let randomEventNumber = 0
  let rumorNumber = 0
  const claimedCharacterOwnerThreads = new Set<number>()
  const claimedFactionOwnerThreads = new Set<number>()
  const packs: TextOpenWorldRegionNarrativePacksV1['packs'] = input.context.regionSkeleton.regions.map((region, regionIndex) => {
    const pack = draftByRegionNumber.get(regionIndex + 1)!
    const packKey = keyFor('region-pack', regionIndex + 1)
    const relevantMainline = input.context.mainlineThread.stages.filter(stage => stage.regionKeys.includes(region.key))
    const relevantSignificant = input.context.significantThreads.threads.filter(thread => thread.regionKeys.includes(region.key))
    const tensions = pack.tensions.map((tension, index) => ({
      key: `${packKey}.tension.${String(index + 1).padStart(3, '0')}`,
      order: index + 1,
      ...tension,
      mainlineMayBlock: false as const,
    }))
    const stateAxes = pack.stateAxes.map((axis, index) => ({
      key: `${packKey}.state-axis.${String(index + 1).padStart(3, '0')}`,
      order: index + 1,
      ...axis,
      mainlineMayBlock: false as const,
      runtimeBinding: { status: 'effect-unbound' as const, conditionKeys: [] as [], effectKeys: [] as [] },
    }))
    const locationPlans = [...pack.locations].sort((left, right) => left.locationNumber - right.locationNumber).map(location => {
      const definition = input.context.regionSkeleton.locations[location.locationNumber - 1]!
      return {
        key: `${packKey}.location-plan.${String(definition.order).padStart(3, '0')}`,
        locationKey: definition.key,
        requiredFunctions: [...definition.functions],
        dailyLife: location.dailyLife,
        activityPatterns: location.activityPatterns,
        npcRoleNeeds: location.npcRoleNeeds,
        rumorHooks: location.rumorHooks,
        timeExpressions: location.timeExpressions,
        contentRisk: location.contentRisk,
        catalogBindingStatus: 'unbound' as const,
      }
    })
    const characterRequirements = pack.characters.map((character, index) => {
      characterRequirementNumber += 1
      const ownerThread = character.significantThreadNumbers
        .map(number => input.context.significantThreads.threads[number - 1]!)
        .find(thread => thread.ownerKind === 'character')
      const key = ownerThread && !claimedCharacterOwnerThreads.has(ownerThread.order)
        ? (claimedCharacterOwnerThreads.add(ownerThread.order), ownerThread.ownerKey)
        : keyFor('actor.requirement', characterRequirementNumber)
      return {
        key,
        order: index + 1,
        tier: character.tier,
        roleTitle: character.roleTitle,
        narrativeFunction: character.narrativeFunction,
        homeLocationKey: input.context.regionSkeleton.locations[character.homeLocationNumber - 1]!.key,
        routine: character.routine,
        serviceNeeds: character.serviceNeeds,
        significantThreadKeys: character.significantThreadNumbers.map(number => input.context.significantThreads.threads[number - 1]!.key),
        sourceClaimKeys: [...character.sourceClaimKeys].sort(),
        runtimeMode: character.tier === 'important' ? 'agent-maintained' as const : 'rule-driven' as const,
        protectionRequirement: character.tier === 'important' ? 'protected-nonlethal' as const : 'ordinary-lifecycle' as const,
        catalogBinding: { status: 'actor-unbound' as const, actorKey: null },
      }
    })
    const factionRequirements = pack.factions.map((faction, index) => {
      factionRequirementNumber += 1
      const ownerThread = faction.significantThreadNumbers
        .map(number => input.context.significantThreads.threads[number - 1]!)
        .find(thread => thread.ownerKind === 'faction')
      const key = ownerThread && !claimedFactionOwnerThreads.has(ownerThread.order)
        ? (claimedFactionOwnerThreads.add(ownerThread.order), ownerThread.ownerKey)
        : keyFor('faction.requirement', factionRequirementNumber)
      return {
        key,
        order: index + 1,
        title: faction.title,
        publicGoal: faction.publicGoal,
        localResource: faction.localResource,
        visiblePresence: faction.visiblePresence,
        significantThreadKeys: faction.significantThreadNumbers.map(number => input.context.significantThreads.threads[number - 1]!.key),
        sourceClaimKeys: [...faction.sourceClaimKeys].sort(),
        catalogBinding: { status: 'faction-unbound' as const, factionKey: null },
      }
    })
    const ordinaryQuestSeeds = pack.ordinaryQuestSeeds.map((seed, index) => {
      ordinaryQuestNumber += 1
      return {
        key: keyFor('quest-seed.ordinary', ordinaryQuestNumber),
        order: index + 1,
        title: seed.title,
        premise: seed.premise,
        playerActivity: seed.playerActivity,
        locationKeys: seed.locationNumbers.map(number => input.context.regionSkeleton.locations[number - 1]!.key),
        tensionKey: tensions[seed.tensionNumber - 1]!.key,
        rewardNeeds: seed.rewardNeeds,
        estimatedMinutes: seed.estimatedMinutes,
        sourceClaimKeys: [...seed.sourceClaimKeys].sort(),
        binding: { status: 'quest-unbound' as const, questKey: null },
      }
    })
    const taskTemplateSeeds = pack.taskTemplateSeeds.map((seed, index) => {
      taskTemplateNumber += 1
      return {
        key: keyFor('quest-seed.template', taskTemplateNumber),
        order: index + 1,
        title: seed.title,
        storyFrame: seed.storyFrame,
        locationKeys: seed.locationNumbers.map(number => input.context.regionSkeleton.locations[number - 1]!.key),
        variationAxes: seed.variationAxes,
        eligibilitySummary: seed.eligibilitySummary,
        cooldownIntent: seed.cooldownIntent,
        sourceClaimKeys: [...seed.sourceClaimKeys].sort(),
        binding: { status: 'template-unbound' as const, questTemplateKey: null },
      }
    })
    const randomEventSeeds = pack.randomEventSeeds.map((seed, index) => {
      randomEventNumber += 1
      return {
        key: keyFor('event-seed.random', randomEventNumber),
        order: index + 1,
        kind: seed.kind,
        title: seed.title,
        setup: seed.setup,
        playerOpportunity: seed.playerOpportunity,
        locationKeys: seed.locationNumbers.map(number => input.context.regionSkeleton.locations[number - 1]!.key),
        repeatability: seed.repeatability,
        sourceClaimKeys: [...seed.sourceClaimKeys].sort(),
        binding: { status: 'event-unbound' as const, eventKey: null, effectKeys: [] as [] },
      }
    })
    const rumors = pack.rumors.map((rumor, index) => {
      rumorNumber += 1
      const questSubjects = [...ordinaryQuestSeeds, ...taskTemplateSeeds]
      const subjectNumber = governedKnowledge
        ? rumor.subjectNumber ?? fail(((sfDetailP046)=>new SfProjectCopyText("/source_69c4233fd9bdd2e04efd22f6",`受治理传闻缺少subjectNumber:${sfDetailP046}`,{p0:sfDetailP046}))(sfCopyParameter(rumorNumber)))
        : 1
      const subjectSourceKey = rumor.pointsTo === 'location'
        ? locationPlans[subjectNumber - 1]?.locationKey ?? null
        : rumor.pointsTo === 'character'
          ? characterRequirements[subjectNumber - 1]?.key ?? null
          : rumor.pointsTo === 'tension'
            ? tensions[subjectNumber - 1]?.key ?? null
            : rumor.pointsTo === 'quest'
              ? questSubjects[subjectNumber - 1]?.key ?? null
              : randomEventSeeds[subjectNumber - 1]?.key ?? null
      const subjectKind = rumor.pointsTo === 'location' ? 'location' as const
        : rumor.pointsTo === 'character' ? 'actor' as const
          : rumor.pointsTo === 'tension' ? 'lore' as const : 'quest-clue' as const
      const gateKind = governedKnowledge
        ? rumor.minimumRevealGateKind ?? fail(((sfDetailP047)=>new SfProjectCopyText("/source_75226d0ce882c4e3b647992b",`受治理传闻缺少minimumRevealGateKind:${sfDetailP047}`,{p0:sfDetailP047}))(sfCopyParameter(rumorNumber)))
        : 'regional-public'
      const stageKey = gateKind === 'mainline-stage-complete'
        ? input.context.mainlineThread.stages[(rumor.minimumRevealStageNumber ?? 0) - 1]?.key
          ?? fail(((sfDetailP048)=>new SfProjectCopyText("/source_08567f7d025434e032e545d3",`受治理传闻主线揭示阶段无效:${sfDetailP048}`,{p0:sfDetailP048}))(sfCopyParameter(rumorNumber)))
        : gateKind === 'significant-stage-complete'
          ? input.context.significantThreads.stages[(rumor.minimumRevealStageNumber ?? 0) - 1]?.key
            ?? fail(((sfDetailP049)=>new SfProjectCopyText("/source_27918b3ee43ba3d95f9e5a68",`受治理传闻重要支线揭示阶段无效:${sfDetailP049}`,{p0:sfDetailP049}))(sfCopyParameter(rumorNumber)))
          : null
      if (governedKnowledge && subjectSourceKey === null) fail(((sfDetailP050)=>new SfProjectCopyText("/source_f218fd6d58a1cc21d3593e03",`受治理传闻主题引用无效:${sfDetailP050}`,{p0:sfDetailP050}))(sfCopyParameter(rumorNumber)))
      return {
        key: keyFor('rumor-seed', rumorNumber),
        order: index + 1,
        text: rumor.text,
        pointsTo: rumor.pointsTo,
        spoilerBoundary: rumor.spoilerBoundary,
        sourceClaimKeys: [...rumor.sourceClaimKeys].sort(),
        ...(governedKnowledge ? {
          truthSummary: rumor.truthSummary ?? fail(((sfDetailP051)=>new SfProjectCopyText("/source_6948be8793cf6ff3c9cb62a6",`受治理传闻缺少truthSummary:${sfDetailP051}`,{p0:sfDetailP051}))(sfCopyParameter(rumorNumber))),
          reliability: rumor.reliability ?? fail(((sfDetailP052)=>new SfProjectCopyText("/source_8290b098b49577fc27ebb558",`受治理传闻缺少reliability:${sfDetailP052}`,{p0:sfDetailP052}))(sfCopyParameter(rumorNumber))),
          subjectKind,
          subjectSourceKey,
          minimumRevealGate: { kind: gateKind, stageKey },
        } : {}),
        bindingStatus: 'unbound' as const,
      }
    })
    return {
      key: packKey,
      order: regionIndex + 1,
      regionKey: region.key,
      identity: {
        title: pack.title,
        fantasy: pack.fantasy,
        localConflict: pack.localConflict,
        regionalQuestion: pack.regionalQuestion,
        dailyLifeBaseline: pack.dailyLifeBaseline,
        distinctivenessStatement: pack.distinctivenessStatement,
      },
      sourceClaimKeys: [...pack.sourceClaimKeys].sort(),
      mainlineStageKeys: relevantMainline.map(stage => stage.key),
      significantThreadKeys: relevantSignificant.map(thread => thread.key),
      tensions,
      stateAxes,
      locationPlans,
      characterRequirements,
      factionRequirements,
      ordinaryQuestSeeds,
      taskTemplateSeeds,
      randomEventSeeds,
      rumors,
    }
  })
  const usedClaims = claimsUnion(...packs.flatMap(pack => [
    pack.sourceClaimKeys,
    ...pack.characterRequirements.map(item => item.sourceClaimKeys),
    ...pack.factionRequirements.map(item => item.sourceClaimKeys),
    ...pack.ordinaryQuestSeeds.map(item => item.sourceClaimKeys),
    ...pack.taskTemplateSeeds.map(item => item.sourceClaimKeys),
    ...pack.randomEventSeeds.map(item => item.sourceClaimKeys),
    ...pack.rumors.map(item => item.sourceClaimKeys),
  ]))
  const coveredLocationKeys = packs.flatMap(pack => pack.locationPlans.map(plan => plan.locationKey))
  const basisHash = await hashProductProductionValueV2({
    gameBriefHash: input.context.gameBrief.gameBriefHash,
    experienceContractHash: input.context.experienceContract.experienceContractHash,
    sourceLedgerHash: input.context.sourceLedger.ledgerHash,
    regionSkeletonHash: input.context.regionSkeleton.regionSkeletonHash,
    mainlineThreadHash: input.context.mainlineThread.mainlineThreadHash,
    significantThreadsHash: input.context.significantThreads.significantThreadsHash,
    contextSelectionHash: input.context.contextSelectionHash,
    claimHashes: usedClaims.map(key => input.context.sourceLedger.selectedClaims.find(claim => claim.claimKey === key)!.entryHash),
  })
  const body: Omit<TextOpenWorldRegionNarrativePacksV1, 'regionNarrativePacksHash'> = {
    schema: 'storyforge.text-open-world-region-narrative-packs',
    version: 1,
    productType: 'text-open-world',
    productInstanceKey: input.context.productInstanceKey,
    gameBriefHash: input.context.gameBrief.gameBriefHash,
    experienceContractHash: input.context.experienceContract.experienceContractHash,
    sourceLedgerHash: input.context.sourceLedger.ledgerHash,
    regionSkeletonHash: input.context.regionSkeleton.regionSkeletonHash,
    mainlineThreadHash: input.context.mainlineThread.mainlineThreadHash,
    significantThreadsHash: input.context.significantThreads.significantThreadsHash,
    packs,
    coverage: {
      requiredRegionCount: input.context.regionSkeleton.regions.length,
      actualRegionCount: packs.length,
      requiredLocationKeys: input.context.regionSkeleton.locations.map(location => location.key),
      coveredLocationKeys,
      ordinaryQuestSeedCount: packs.reduce((sum, pack) => sum + pack.ordinaryQuestSeeds.length, 0),
      requiredOrdinaryQuestSeedCount: input.context.gameBrief.scale.ordinaryQuestRange.minimum,
      taskTemplateSeedCount: packs.reduce((sum, pack) => sum + pack.taskTemplateSeeds.length, 0),
      requiredTaskTemplateSeedCount: input.context.gameBrief.scale.taskTemplateRange.minimum,
      randomEventSeedCount: packs.reduce((sum, pack) => sum + pack.randomEventSeeds.length, 0),
      requiredRandomEventSeedCount: input.context.gameBrief.scale.randomEventRange.minimum,
      importantCharacterRequirementCount: packs.flatMap(pack => pack.characterRequirements)
        .filter(character => character.tier === 'important').length,
      sourceClaimKeys: usedClaims,
    },
    governance: {
      everyLocationHasPlan: true,
      everyRegionDistinct: true,
      ordinaryWorldContinues: true,
      mainlineWaits: true,
      importantStoriesWaitAtSafePoints: true,
      regionalConsequencesCannotBlockMainline: true,
      npcRuntimeSplit: 'important-agent-ordinary-rules',
      contentSupply: 'build-seeds-before-runtime-deck',
    },
    downstreamBinding: {
      status: 'requirements-unbound',
      requiredArtifactKeys: [
        'text-open-world.quest-skeletons',
        'text-open-world.content-requirement-manifest',
        'text-open-world.npc-runtime-catalog',
        'text-open-world.map-interaction-catalog',
        'text-open-world.quest-design-documents',
        'text-open-world.director-decks',
      ],
      runtimeReady: false,
    },
    basisHash,
    createdAt: input.createdAt,
  }
  return { ...body, regionNarrativePacksHash: await hashProductProductionValueV2(body) }
}

function draftFromArtifact(
  artifact: TextOpenWorldRegionNarrativePacksV1,
  context: TextOpenWorldRegionNarrativePacksInputContextV1,
): unknown {
  const regionNumberByKey = new Map(context.regionSkeleton.regions.map(region => [region.key, region.order]))
  const locationNumberByKey = new Map(context.regionSkeleton.locations.map(location => [location.key, location.order]))
  const threadNumberByKey = new Map(context.significantThreads.threads.map(thread => [thread.key, thread.order]))
  return {
    schema: 'storyforge.text-open-world-region-narrative-packs-draft',
    version: 1,
    packs: artifact.packs.map(pack => ({
      regionNumber: regionNumberByKey.get(pack.regionKey),
      ...pack.identity,
      sourceClaimKeys: pack.sourceClaimKeys,
      tensions: pack.tensions.map(({ title, sideA, sideB, stakes, pressureAxis }) => ({ title, sideA, sideB, stakes, pressureAxis })),
      stateAxes: pack.stateAxes.map(({ title, lowExpression, middleExpression, highExpression }) => ({
        title, lowExpression, middleExpression, highExpression,
      })),
      locations: pack.locationPlans.map(plan => ({
        locationNumber: locationNumberByKey.get(plan.locationKey),
        dailyLife: plan.dailyLife,
        activityPatterns: plan.activityPatterns,
        npcRoleNeeds: plan.npcRoleNeeds,
        rumorHooks: plan.rumorHooks,
        timeExpressions: plan.timeExpressions,
        contentRisk: plan.contentRisk,
      })),
      characters: pack.characterRequirements.map(character => ({
        tier: character.tier,
        roleTitle: character.roleTitle,
        narrativeFunction: character.narrativeFunction,
        homeLocationNumber: locationNumberByKey.get(character.homeLocationKey),
        routine: character.routine,
        serviceNeeds: character.serviceNeeds,
        significantThreadNumbers: character.significantThreadKeys.map(key => threadNumberByKey.get(key)),
        sourceClaimKeys: character.sourceClaimKeys,
      })),
      factions: pack.factionRequirements.map(faction => ({
        title: faction.title,
        publicGoal: faction.publicGoal,
        localResource: faction.localResource,
        visiblePresence: faction.visiblePresence,
        significantThreadNumbers: faction.significantThreadKeys.map(key => threadNumberByKey.get(key)),
        sourceClaimKeys: faction.sourceClaimKeys,
      })),
      ordinaryQuestSeeds: pack.ordinaryQuestSeeds.map(seed => ({
        title: seed.title,
        premise: seed.premise,
        playerActivity: seed.playerActivity,
        locationNumbers: seed.locationKeys.map(key => locationNumberByKey.get(key)),
        tensionNumber: pack.tensions.findIndex(tension => tension.key === seed.tensionKey) + 1,
        rewardNeeds: seed.rewardNeeds,
        estimatedMinutes: seed.estimatedMinutes,
        sourceClaimKeys: seed.sourceClaimKeys,
      })),
      taskTemplateSeeds: pack.taskTemplateSeeds.map(seed => ({
        title: seed.title,
        storyFrame: seed.storyFrame,
        locationNumbers: seed.locationKeys.map(key => locationNumberByKey.get(key)),
        variationAxes: seed.variationAxes,
        eligibilitySummary: seed.eligibilitySummary,
        cooldownIntent: seed.cooldownIntent,
        sourceClaimKeys: seed.sourceClaimKeys,
      })),
      randomEventSeeds: pack.randomEventSeeds.map(seed => ({
        kind: seed.kind,
        title: seed.title,
        setup: seed.setup,
        playerOpportunity: seed.playerOpportunity,
        locationNumbers: seed.locationKeys.map(key => locationNumberByKey.get(key)),
        repeatability: seed.repeatability,
        sourceClaimKeys: seed.sourceClaimKeys,
      })),
      rumors: pack.rumors.map(rumor => ({
        text: rumor.text,
        pointsTo: rumor.pointsTo,
        spoilerBoundary: rumor.spoilerBoundary,
        sourceClaimKeys: rumor.sourceClaimKeys,
        ...(context.knowledgeSeedContract === 'governed-v1' ? {
          truthSummary: rumor.truthSummary,
          reliability: rumor.reliability,
          subjectNumber: rumor.subjectKind === 'location'
            ? pack.locationPlans.findIndex(item => item.locationKey === rumor.subjectSourceKey) + 1
            : rumor.subjectKind === 'actor'
              ? pack.characterRequirements.findIndex(item => item.key === rumor.subjectSourceKey) + 1
              : rumor.subjectKind === 'lore'
                ? pack.tensions.findIndex(item => item.key === rumor.subjectSourceKey) + 1
                : [...pack.ordinaryQuestSeeds, ...pack.taskTemplateSeeds, ...pack.randomEventSeeds]
                  .filter(item => rumor.pointsTo === 'event'
                    ? item.key.startsWith('event-seed.')
                    : !item.key.startsWith('event-seed.'))
                  .findIndex(item => item.key === rumor.subjectSourceKey) + 1,
          minimumRevealGateKind: rumor.minimumRevealGate?.kind,
          minimumRevealStageNumber: rumor.minimumRevealGate?.stageKey == null
            ? null
            : rumor.minimumRevealGate.kind === 'mainline-stage-complete'
              ? context.mainlineThread.stages.findIndex(stage => stage.key === rumor.minimumRevealGate?.stageKey) + 1
              : context.significantThreads.stages.findIndex(stage => stage.key === rumor.minimumRevealGate?.stageKey) + 1,
        } : {}),
      })),
    })),
  }
}

export async function validateTextOpenWorldRegionNarrativePacksV1(input: {
  artifact: TextOpenWorldRegionNarrativePacksV1
  context: TextOpenWorldRegionNarrativePacksInputContextV1
}): Promise<TextOpenWorldRegionNarrativePacksV1> {
  if (input.artifact.schema !== 'storyforge.text-open-world-region-narrative-packs' || input.artifact.version !== 1
    || input.artifact.productType !== 'text-open-world' || !isSha256Hash(input.artifact.regionNarrativePacksHash)) {
    fail(new SfProjectCopyText("/source_7a2bda25232cfe5d10078c74",'RegionNarrativePacks Artifact身份或Hash字段无效'))
  }
  timestamp(input.artifact.createdAt, 'createdAt')
  const context = await parseContext(canonicalProductProductionJsonV2(input.context))
  const draft = parseDraft(draftFromArtifact(input.artifact, context), context)
  const rebuilt = await createRegionNarrativePacks({ context, draft, createdAt: input.artifact.createdAt })
  if (canonicalProductProductionJsonV2(rebuilt) !== canonicalProductProductionJsonV2(input.artifact)) {
    fail(new SfProjectCopyText("/source_9cf18a1fd600779b99a96f99",'地区生态覆盖、NPC分层、内容供给、主线保护、稳定键或未绑定槽被篡改'))
  }
  return structuredClone(input.artifact)
}

export async function projectTextOpenWorldRegionNarrativePacksAuthorEditableDraftV1(input: {
  artifact: TextOpenWorldRegionNarrativePacksV1
  context: TextOpenWorldRegionNarrativePacksInputContextV1 | string
}): Promise<unknown> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const artifact = await validateTextOpenWorldRegionNarrativePacksV1({ artifact: input.artifact, context })
  return structuredClone(draftFromArtifact(artifact, context))
}

export async function rebuildTextOpenWorldRegionNarrativePacksFromAuthorEditableDraftV1(input: {
  baseArtifact: TextOpenWorldRegionNarrativePacksV1
  context: TextOpenWorldRegionNarrativePacksInputContextV1 | string
  draft: unknown
}): Promise<TextOpenWorldRegionNarrativePacksV1> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const baseArtifact = await validateTextOpenWorldRegionNarrativePacksV1({ artifact: input.baseArtifact, context })
  const artifact = await createRegionNarrativePacks({
    context,
    draft: parseDraft(input.draft, context),
    createdAt: baseArtifact.createdAt,
  })
  return validateTextOpenWorldRegionNarrativePacksV1({ artifact, context })
}

function systemPrompt(context: TextOpenWorldRegionNarrativePacksInputContextV1, locale?: LangCode): string {
  return [
    sfProductionInstructionText(locale, "/source_50c7b2d4a8a298c7dda31d7d", '你是StoryForge文字开放世界Region Narrative Designer。你为已经冻结的每个地区建立可持续的生活、冲突和内容供给，不生成正式NPC/Faction/Quest/Event/Condition/Effect/Reward/Action目录键。'),
    ((sfInstructionP0,sfInstructionP1,sfInstructionP2,sfInstructionP3) => sfProductionInstructionText(locale, "/source_063ae29f85790844db738ea1", `必须精确输出${sfInstructionP0}个pack并以regionNumber各覆盖一次。全世界普通任务种子精确${sfInstructionP1}个、任务模板种子精确${sfInstructionP2}个、随机事件种子精确${sfInstructionP3}个；这是首版保底供给，后序可在上限内扩展。`, {p0:sfInstructionP0,p1:sfInstructionP1,p2:sfInstructionP2,p3:sfInstructionP3}))(`${(context.regionSkeleton.regions.length)}`,`${(context.gameBrief.scale.ordinaryQuestRange.minimum)}`,`${(context.gameBrief.scale.taskTemplateRange.minimum)}`,`${(context.gameBrief.scale.randomEventRange.minimum)}`),
    sfProductionInstructionText(locale, "/source_e142dcced612f7af68fdec9a", '每区必须有独特fantasy、localConflict、regionalQuestion、dailyLifeBaseline和distinctivenessStatement；至少2个tension、2个可演化stateAxis、1个势力需求、2个角色需求和3条不剧透的rumor。pack与角色/势力/内容可以引用selectedClaims，不能引用未交付来源。'),
    ((sfInstructionP02,sfInstructionP12,sfInstructionP22,sfInstructionP32,sfInstructionP4) => sfProductionInstructionText(locale, "/source_139f38f79dbbced607ea4064", `闭集枚举：characters[].tier=${sfInstructionP02}；locations[].contentRisk=${sfInstructionP12}；randomEventSeeds[].kind=${sfInstructionP22}，repeatability=${sfInstructionP32}；rumors[].pointsTo=${sfInstructionP4}。不得自造同义标签。`, {p0:sfInstructionP02,p1:sfInstructionP12,p2:sfInstructionP22,p3:sfInstructionP32,p4:sfInstructionP4}))(`${(JSON.stringify(CHARACTER_TIERS))}`,`${(JSON.stringify(CONTENT_RISKS))}`,`${(JSON.stringify(EVENT_KINDS))}`,`${(JSON.stringify(EVENT_REPEATABILITY))}`,`${(JSON.stringify(RUMOR_TARGETS))}`),
    sfProductionInstructionText(locale, "/source_38f4bcfc4ea15f90b6433c42", 'locations必须用全局一基locationNumber精确覆盖该区全部地点一次。每个地点写日常、活动模式、NPC角色需求、传闻钩子、昼夜/天气表现和风险，让玩家即使不推进主线也有可见生活与可玩内容；不能自动触发或泄露关键主线。'),
    sfProductionInstructionText(locale, "/source_c905c7b68bdd602cd612407b", 'characters中每区至少一名important和一名functional或ambient。important由后续Agent持续保持且必须保护；其他NPC采用routine和serviceNeeds规则驱动。若character/faction承担某条重要故事，用significantThreadNumbers绑定；角色或势力owner的重要故事必须在其所在地区恰有一个需求承接。'),
    sfProductionInstructionText(locale, "/source_87afedc1f91b69b969b04b23", '普通任务种子必须包装成不同的小故事并说明实际playerActivity、地点、地区矛盾编号、奖励需求和5到45分钟时长；模板要有至少一个变化轴；随机事件要提供玩家机会并区分one-shot或repeatable-variant。所有后果都只能局部变化，不能阻断主线或让重要故事永久失败。'),
    ...(context.knowledgeSeedContract === 'governed-v1' ? [
      sfProductionInstructionText(locale, "/source_2657f2d7676e01788be65f54", '每条rumor还必须写truthSummary、reliability(uncertain|likely|confirmed)、subjectNumber、minimumRevealGateKind和minimumRevealStageNumber。truthSummary只写该传闻最终可确认的事实；text必须是玩家实际听到的说法，不能提前泄露truthSummary。'),
      sfProductionInstructionText(locale, "/source_45348a93e79c6bbd72a498a2", 'subjectNumber是一基编号：location对应本地区locations，character对应characters，tension对应tensions，quest对应ordinaryQuestSeeds后接taskTemplateSeeds，event对应randomEventSeeds。所选类型必须在本区存在。'),
      sfProductionInstructionText(locale, "/source_b1425c477518ff985aa94023", 'minimumRevealGateKind可为regional-public、mainline-stage-complete或significant-stage-complete；公开地区传闻的阶段编号必须为null，另外两类必须引用Context全局阶段数组的一基编号且该阶段属于本区。每区至少一条reliability=uncertain。'),
      sfProductionInstructionText(locale, "/source_11c831b612845e3d37395085", 'significant-stage-complete的minimumRevealStageNumber是significantThreads.stages整个数组的索引+1，不能用单条重要故事线内的order。两类阶段门槛所选Stage.regionKeys必须包含当前pack地区；不得为通过校验把尚未揭示的真相改成公开传闻。location类型的subjectNumber则按regionSkeleton.locations筛选本区后的顺序从1计数，与全局locationNumber不同。'),
    ] : []),
    sfProductionInstructionText(locale, "/source_a95803c7763871ace41818f6", '所有编号都是对应Context数组的一基编号。不要输出任何稳定key、数值Effect、运行Condition、正式目录引用或媒资绑定，这些由代码与后序阶段生成。'),
    sfProductionInstructionText(locale, "/source_25cf72b879fcb484b2b03bc0", '只输出一个JSON对象，字段必须精确为：'),
    context.knowledgeSeedContract === 'governed-v1'
      ? sfProductionInstructionText(locale, "/source_3d608cd0dcd817f638094a1d", '{"schema":"storyforge.text-open-world-region-narrative-packs-draft","version":1,"packs":[{"regionNumber":1,"title":"...","fantasy":"...","localConflict":"...","regionalQuestion":"...","dailyLifeBaseline":"...","distinctivenessStatement":"...","sourceClaimKeys":["source.claim.00001"],"tensions":[{"title":"...","sideA":"...","sideB":"...","stakes":"...","pressureAxis":"..."}],"stateAxes":[{"title":"...","lowExpression":"...","middleExpression":"...","highExpression":"..."}],"locations":[{"locationNumber":1,"dailyLife":"...","activityPatterns":["..."],"npcRoleNeeds":["..."],"rumorHooks":["..."],"timeExpressions":["..."],"contentRisk":"safe"}],"characters":[{"tier":"important","roleTitle":"...","narrativeFunction":"...","homeLocationNumber":1,"routine":"...","serviceNeeds":[],"significantThreadNumbers":[1],"sourceClaimKeys":[]}],"factions":[{"title":"...","publicGoal":"...","localResource":"...","visiblePresence":"...","significantThreadNumbers":[],"sourceClaimKeys":[]}],"ordinaryQuestSeeds":[{"title":"...","premise":"...","playerActivity":"...","locationNumbers":[1],"tensionNumber":1,"rewardNeeds":["经验"],"estimatedMinutes":15,"sourceClaimKeys":[]}],"taskTemplateSeeds":[{"title":"...","storyFrame":"...","locationNumbers":[1],"variationAxes":["委托人"],"eligibilitySummary":"...","cooldownIntent":"...","sourceClaimKeys":[]}],"randomEventSeeds":[{"kind":"ambient","title":"...","setup":"...","playerOpportunity":"...","locationNumbers":[1],"repeatability":"repeatable-variant","sourceClaimKeys":[]}],"rumors":[{"text":"...","pointsTo":"tension","spoilerBoundary":"...","sourceClaimKeys":["source.claim.00001"],"truthSummary":"...","reliability":"uncertain","subjectNumber":1,"minimumRevealGateKind":"regional-public","minimumRevealStageNumber":null}]}]}')
      : sfProductionInstructionText(locale, "/source_27c99a081935db901533f92b", '{"schema":"storyforge.text-open-world-region-narrative-packs-draft","version":1,"packs":[{"regionNumber":1,"title":"...","fantasy":"...","localConflict":"...","regionalQuestion":"...","dailyLifeBaseline":"...","distinctivenessStatement":"...","sourceClaimKeys":["source.claim.00001"],"tensions":[{"title":"...","sideA":"...","sideB":"...","stakes":"...","pressureAxis":"..."}],"stateAxes":[{"title":"...","lowExpression":"...","middleExpression":"...","highExpression":"..."}],"locations":[{"locationNumber":1,"dailyLife":"...","activityPatterns":["..."],"npcRoleNeeds":["..."],"rumorHooks":["..."],"timeExpressions":["..."],"contentRisk":"safe"}],"characters":[{"tier":"important","roleTitle":"...","narrativeFunction":"...","homeLocationNumber":1,"routine":"...","serviceNeeds":[],"significantThreadNumbers":[1],"sourceClaimKeys":[]}],"factions":[{"title":"...","publicGoal":"...","localResource":"...","visiblePresence":"...","significantThreadNumbers":[],"sourceClaimKeys":[]}],"ordinaryQuestSeeds":[{"title":"...","premise":"...","playerActivity":"...","locationNumbers":[1],"tensionNumber":1,"rewardNeeds":["经验"],"estimatedMinutes":15,"sourceClaimKeys":[]}],"taskTemplateSeeds":[{"title":"...","storyFrame":"...","locationNumbers":[1],"variationAxes":["委托人"],"eligibilitySummary":"...","cooldownIntent":"...","sourceClaimKeys":[]}],"randomEventSeeds":[{"kind":"ambient","title":"...","setup":"...","playerOpportunity":"...","locationNumbers":[1],"repeatability":"repeatable-variant","sourceClaimKeys":[]}],"rumors":[{"text":"...","pointsTo":"tension","spoilerBoundary":"...","sourceClaimKeys":[]}]}]}'),
  ].join('\n')
}

async function defaultModelRunner(
  input: Parameters<TextOpenWorldRegionNarrativePacksModelRunnerV1>[0],
): Promise<TextOpenWorldRegionNarrativePacksModelExecutionV1> {
  const result: ChatResult = {}
  const response = await runConfiguredProductionTextV1({
    projectId: input.projectId,
    requirementKey: input.requirementKey,
    expectedCapabilityHash: input.expectedCapabilityHash,
    category: input.category,
    messages: [
      { role: 'system', content: input.system },
      { role: 'user', content: ((sfInstructionP03) => sfProductionInstructionText(input.instructionLocale, "/source_2411db734b41ad28ab360012", `以下是已登记并验签的地区生态生产输入：\n<region-narrative-packs-input>\n${sfInstructionP03}\n</region-narrative-packs-input>`, {p0:sfInstructionP03}))(`${(input.contextText)}`) },
    ],
    maximumOutputTokens: input.maximumOutputTokens,
    signal: input.signal,
    result,
    responseFormat: 'json_object',
  })
  return { output: response.output, bindingReceipt: response.bindingReceipt, usage: result.usage ?? null }
}

export function createTextOpenWorldRegionNarrativePacksExecutorV1(options: {
  runModel?: TextOpenWorldRegionNarrativePacksModelRunnerV1
  now?: () => number
} = {}): ProductProductionTaskExecutorV1 {
  const runModel = options.runModel ?? defaultModelRunner
  const now = options.now ?? Date.now
  return async execution => {
    execution = captureTextOpenWorldTaskExecutionInputV1(execution)
    await assertTextOpenWorldBuildNewWorkV1({ scope: execution.scope, productionId: execution.productionId,
      buildId: execution.buildId, operation: '执行新的文字开放世界制作任务' })
    if (execution.signal.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
    if (execution.task.taskKey !== 'p7.region-narrative-packs' || execution.task.skillId !== SKILL_ID
      || execution.task.executionMode !== 'model') fail(new SfProjectCopyText("/source_7464ea4840887799c726b6e1",'executor只接受P7 RegionNarrativePacks任务'))
    if (canonicalProductProductionJsonV2(execution.task.outputArtifactKeys)
      !== canonicalProductProductionJsonV2(['text-open-world.region-narrative-packs'])) {
      fail(new SfProjectCopyText("/source_2dceb0194aaff7aaa5906011",'P7 RegionNarrativePacks输出Artifact集合不精确'))
    }
    if (execution.task.capabilityRequirementKeys.length !== 1) fail(new SfProjectCopyText("/source_f86274d378e9040e967adc94",'RegionNarrativePacks需要唯一文本capability binding'))
    const requirementKey = execution.task.capabilityRequirementKeys[0]!
    const binding = execution.capabilityBindings.find(item => item.requirementKey === requirementKey)
    if (!binding) fail(new SfProjectCopyText("/source_5b93c620e74cffca351d45c8",'RegionNarrativePacks缺少文本capability binding'))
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
    const draft = parseDraft(parseProductionModelJsonObjectV1(response.output, 'text-open-world-region-narrative-packs'), context)
    const artifact = await validateTextOpenWorldRegionNarrativePacksV1({
      artifact: await createRegionNarrativePacks({ context, draft, createdAt: timestamp(now(), 'createdAt') }),
      context,
    })
    return {
      artifacts: [{
        artifactKey: 'text-open-world.region-narrative-packs',
        kind: 'text-open-world.region-narrative-packs',
        payload: artifact,
        quality: {
          everyRegionCovered: true,
          everyLocationCovered: true,
          regionalDistinctivenessValidated: true,
          npcRuntimeSplitValidated: true,
          minimumContentSupplyValidated: true,
          mainlineProtectionValidated: true,
          downstreamBindingsUnbound: true,
        },
        rights: {
          sourceLedgerHash: context.sourceLedger.ledgerHash,
          regionSkeletonHash: context.regionSkeleton.regionSkeletonHash,
          mainlineThreadHash: context.mainlineThread.mainlineThreadHash,
          significantThreadsHash: context.significantThreads.significantThreadsHash,
        },
      }],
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
