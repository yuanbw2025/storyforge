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
  TextOpenWorldContentRequirementManifestV1,
  TextOpenWorldGameplayRulesetSkeletonV1,
  TextOpenWorldPlayerBuildV1,
  TextOpenWorldProgressionCatalogsV1,
  TextOpenWorldProgressionSkillDemandKindV1,
  TextOpenWorldQuestSkeletonsV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope } from '../workspace/scope'
import { validateTextOpenWorldGameplayRulesetSkeletonV1 } from './gameplay-ruleset'

const SKILL_ID = 'text-open-world.production.progression-catalogs.v1'
const LEVEL_UNLOCKS = [2, 4, 7, 10, 14, 18] as const
const ACTIVATIONS = ['active', 'passive'] as const
const SKILL_KINDS = ['attack', 'status', 'resource', 'recovery'] as const
const TARGETS = ['self', 'single-enemy', 'all-enemies'] as const
const ATTRIBUTES = ['power', 'vitality', 'agility'] as const
const POLARITIES = ['beneficial', 'harmful', 'neutral'] as const

interface SkillDemandV1 {
  demandNumber: number
  sourceDemandKey: string
  demandKind: TextOpenWorldProgressionSkillDemandKindV1
  fixedSkillKey: string | null
  fixedTitle: string | null
  fixedDescription: string | null
  fixedMechanics: {
    activation: 'active' | 'passive'
    kind: 'attack' | 'status' | 'resource' | 'recovery'
    target: 'self' | 'single-enemy' | 'all-enemies'
    scalingAttribute: 'power' | 'vitality' | 'agility' | null
    resourceCost: number
    cooldownTurns: number
  } | null
  unlockPlan:
    | { kind: 'initial'; level: null; requirementKey: null }
    | { kind: 'level'; level: number; requirementKey: null }
    | { kind: 'quest-requirement'; level: null; requirementKey: string }
  semanticBrief: string
  requestedTraits: string[]
}

export interface TextOpenWorldProgressionCatalogsInputContextV1 {
  schema: 'storyforge.text-open-world-progression-catalogs-input'
  /** v2 projects legacy PlayerBuild status skills without numeric scaling. */
  version: 1 | 2
  productInstanceKey: string
  gameplayRuleset: TextOpenWorldGameplayRulesetSkeletonV1
  playerBuild: TextOpenWorldPlayerBuildV1
  questSkeletons: TextOpenWorldQuestSkeletonsV1
  contentRequirementManifest: TextOpenWorldContentRequirementManifestV1
  skillDemands: SkillDemandV1[]
  /** Missing from pre-G4-09 durable contexts; omission preserves v1 semantics. */
  combatMechanicsContract?: 'governed-v17'
  contextSelectionHash: string
}

export interface TextOpenWorldProgressionCatalogsModelExecutionV1 {
  output: string
  bindingReceipt: ProviderBindingReceiptV1
  usage: { inputTokens: number; outputTokens: number } | null
}

export type TextOpenWorldProgressionCatalogsModelRunnerV1 = (input: {
  instructionLocale?: LangCode
  projectId: number
  requirementKey: string
  expectedCapabilityHash: string
  category: string
  system: string
  contextText: string
  maximumOutputTokens: number
  signal: AbortSignal
}) => Promise<TextOpenWorldProgressionCatalogsModelExecutionV1>

interface SkillDraftV1 {
  demandNumber: number
  title: string
  description: string
  tags: string[]
  activation: 'active' | 'passive'
  kind: 'attack' | 'status' | 'resource' | 'recovery'
  target: 'self' | 'single-enemy' | 'all-enemies'
  scalingAttribute: 'power' | 'vitality' | 'agility' | null
  priority: number
  resourceCost: number
  cooldownTurns: number
  combatPowerNumerator: number | null
  combatPowerDenominator: number | null
  flatDamage: number | null
}

interface ProgressionDraftV1 {
  skills: SkillDraftV1[]
  statuses: Array<{
    title: string
    description: string
    polarity: 'beneficial' | 'harmful' | 'neutral'
  }>
}

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_f035216f5c68538ca5779d3c", `[text-open-world-progression-catalogs] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }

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

function nullableInteger(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number | null {
  return value === null ? null : integer(value, label, minimum, maximum)
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_dccb469b768192b0eb854f95",`${sfDetailP06}不在允许闭集`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value as T
}

function nullableEnum<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T | null {
  return value === null ? null : enumValue(value, allowed, label)
}

function stringArray(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > maximum) fail(((sfDetailP07,sfDetailP13)=>new SfProjectCopyText("/source_a15c635574e6aff2e60ba5de",`${sfDetailP07}必须是1到${sfDetailP13}项数组`,{p0:sfDetailP07,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  const result = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 300))
  if (new Set(result).size !== result.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP08}不得重复`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return result
}

function artifact<T>(row: ProductBuildArtifactRecordV1, key: string): T {
  if (row.artifactKey !== key || row.kind !== key) fail(((sfDetailP09)=>new SfProjectCopyText("/source_5e8ef2e4a10523dc4e014d32",`Artifact身份错误:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(key)))
  try { return JSON.parse(row.payloadJson) as T } catch { return fail(((sfDetailP010)=>new SfProjectCopyText("/source_e00cbb72251a1e215b2ff871",`Artifact JSON损坏:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(key))) }
}

function unique(rows: ProductBuildArtifactRecordV1[], key: string): ProductBuildArtifactRecordV1 {
  const matched = rows.filter(row => row.artifactKey === key && (row.status === 'accepted' || row.status === 'carried-forward'))
  if (matched.length !== 1) fail(((sfDetailP011)=>new SfProjectCopyText("/source_be48d5009907a9769ab3c7c9",`需要唯一已验收Artifact:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(key)))
  return matched[0]!
}

async function assertOwnHash(value: Record<string, unknown>, hashKey: string, label: string | SfProjectCopyFragment): Promise<void> {
  const ownHash = value[hashKey]
  if (!isSha256Hash(ownHash)) fail(((sfDetailP012)=>new SfProjectCopyText("/source_c933927cb7ea114e38c0c600",`${sfDetailP012} Hash字段无效`,{p0:sfDetailP012}))(sfCopyParameter(label)))
  const body = { ...value }; delete body[hashKey]
  if (await hashProductProductionValueV2(body) !== ownHash) fail(((sfDetailP013)=>new SfProjectCopyText("/source_c50946ff4b2b5f961eb74149",`${sfDetailP013} Hash不匹配`,{p0:sfDetailP013}))(sfCopyParameter(label)))
}

function buildSkillDemands(input: {
  playerBuild: TextOpenWorldPlayerBuildV1
  manifest: TextOpenWorldContentRequirementManifestV1
  version: 1 | 2
}): SkillDemandV1[] {
  const demands: SkillDemandV1[] = []
  input.playerBuild.catalogRequirements.skills.forEach(skill => demands.push({
    demandNumber: demands.length + 1,
    sourceDemandKey: `player-build.${skill.key}`,
    demandKind: 'player-initial',
    fixedSkillKey: skill.key,
    fixedTitle: skill.title,
    fixedDescription: skill.description,
    fixedMechanics: {
      activation: skill.activation,
      kind: skill.kind,
      target: skill.target,
      // PlayerBuild v1 retained a primary-attribute preference even for guard/tempo.
      // Keep that immutable source intact; only new context projections remove it
      // from non-numeric status mechanics. Frozen v1 contexts remain reproducible.
      scalingAttribute: input.version === 2 && skill.kind === 'status' ? null : skill.scalingAttribute,
      resourceCost: skill.resourceCost,
      cooldownTurns: skill.cooldownTurns,
    },
    unlockPlan: { kind: 'initial', level: null, requirementKey: null },
    semanticBrief: skill.role === 'basic-attack' ? '稳定、零消耗的基础战斗行动。' : `主角标志能力，战斗用途：${skill.combatPurpose}`,
    requestedTraits: [skill.role],
  }))
  LEVEL_UNLOCKS.forEach(level => demands.push({
    demandNumber: demands.length + 1,
    sourceDemandKey: `progression-level.${String(level).padStart(3, '0')}`,
    demandKind: 'level-progression',
    fixedSkillKey: null,
    fixedTitle: null,
    fixedDescription: null,
    fixedMechanics: null,
    unlockPlan: { kind: 'level', level, requirementKey: null },
    semanticBrief: `作为${level}级自动解锁能力，扩展当前构筑而不建立职业系统。`,
    requestedTraits: level <= 4 ? ['验收世界可见成长'] : ['长期成长'],
  }))
  const skillRequirements = input.manifest.requirements.filter(requirement => requirement.ownerTaskKey === 'p8.catalog.progression')
  skillRequirements.forEach(requirement => {
    if (requirement.kind !== 'skill' || requirement.sourceReservationKey !== null
      || requirement.binding.status !== 'catalog-unbound' || requirement.binding.definitionKeys.length) {
      fail(((sfDetailP014)=>new SfProjectCopyText("/source_7285a01a5cc3d35bc333f5d8",`成长目录收到非法内容需求:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(requirement.key)))
    }
    for (let index = 0; index < requirement.minimumCount; index += 1) {
      demands.push({
        demandNumber: demands.length + 1,
        sourceDemandKey: `${requirement.key}.${String(index + 1).padStart(3, '0')}`,
        demandKind: 'quest-requirement',
        fixedSkillKey: null,
        fixedTitle: requirement.minimumCount === 1 ? requirement.title : `${requirement.title} ${index + 1}`,
        fixedDescription: requirement.description,
        fixedMechanics: null,
        unlockPlan: { kind: 'quest-requirement', level: null, requirementKey: requirement.key },
        semanticBrief: requirement.description,
        requestedTraits: requirement.requestedTraits,
      })
    }
  })
  if (demands.length > 80) fail(new SfProjectCopyText("/source_9bf07ff1fbc6d575a5eaa44f",'技能需求超过单Build首版上限80'))
  return demands
}

async function validateUpstream(context: Omit<TextOpenWorldProgressionCatalogsInputContextV1, 'contextSelectionHash'>): Promise<void> {
  const { gameplayRuleset, playerBuild, questSkeletons, contentRequirementManifest } = context
  if (context.combatMechanicsContract !== undefined && context.combatMechanicsContract !== 'governed-v17') {
    fail(new SfProjectCopyText("/source_90de17d98f2fc5e628f4995d",'结构化战斗语义生产合同无效'))
  }
  if (context.version === 2 && context.combatMechanicsContract !== 'governed-v17') {
    fail(new SfProjectCopyText("/source_a93a368153c59f41c88ca6cf",'v2成长目录必须使用结构化战斗语义合同'))
  }
  await validateTextOpenWorldGameplayRulesetSkeletonV1({ artifact: gameplayRuleset })
  if (playerBuild.schema !== 'storyforge.text-open-world-player-build' || playerBuild.version !== 1
    || playerBuild.catalogBinding.status !== 'reserved-unbound'
    || playerBuild.catalogBinding.playerDefinitionReady !== false) fail(new SfProjectCopyText("/source_be6102dd4811b2d2b72b5529",'PlayerBuild身份或目录等待状态无效'))
  await assertOwnHash(playerBuild as unknown as Record<string, unknown>, 'playerBuildHash', 'PlayerBuild')
  if (gameplayRuleset.productInstanceKey !== context.productInstanceKey
    || playerBuild.productInstanceKey !== context.productInstanceKey
    || playerBuild.gameplayRulesetHash !== gameplayRuleset.gameplayRulesetHash
    || questSkeletons.schema !== 'storyforge.text-open-world-quest-skeletons'
    || questSkeletons.version !== 1
    || questSkeletons.productInstanceKey !== context.productInstanceKey
    || contentRequirementManifest.schema !== 'storyforge.text-open-world-content-requirement-manifest'
    || contentRequirementManifest.version !== 1
    || contentRequirementManifest.productInstanceKey !== context.productInstanceKey
    || contentRequirementManifest.questSkeletonsHash !== questSkeletons.questSkeletonsHash) fail(new SfProjectCopyText("/source_a29ebdbdc4fb7b5cc9cc77ca",'成长目录上游身份或引用无效'))
  await assertOwnHash(questSkeletons as unknown as Record<string, unknown>, 'questSkeletonsHash', 'QuestSkeletons')
  await assertOwnHash(contentRequirementManifest as unknown as Record<string, unknown>, 'contentRequirementManifestHash', 'ContentRequirementManifest')
  const expected = buildSkillDemands({ playerBuild, manifest: contentRequirementManifest, version: context.version })
  if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(context.skillDemands)) {
    fail(new SfProjectCopyText("/source_cc667bac0532f43fb9b7861a",'skillDemands不是PlayerBuild和Manifest的确定性投影'))
  }
}

async function loadContext(input: { scope: WorkspaceScope; productionId: number; buildId: number }): Promise<TextOpenWorldProgressionCatalogsInputContextV1> {
  const [production, build, rows] = await Promise.all([
    db.productProductions.get(input.productionId), db.productBuilds.get(input.buildId),
    readAcceptedBuildArtifacts({ scope: input.scope, buildId: input.buildId }),
  ])
  if (!production || production.productType !== 'text-open-world'
    || !await assertRecordInScope(input.scope, 'productProductions', production, { owner: 'work' })) fail(new SfProjectCopyText("/source_20b37e88b30e27589ed461bf",'Production不存在、跨Work或类型错误'))
  if (!build || build.productionId !== production.id
    || !await assertRecordInScope(input.scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_403d7d07be76a6a31efc5de6",'Build不属于当前Production/Work'))
  const gameplayRow = unique(rows, 'text-open-world.gameplay-ruleset-skeleton')
  const playerRow = unique(rows, 'text-open-world.player-build')
  const questRow = unique(rows, 'text-open-world.quest-skeletons')
  const manifestRow = unique(rows, 'text-open-world.content-requirement-manifest')
  const gameplayRuleset = artifact<TextOpenWorldGameplayRulesetSkeletonV1>(gameplayRow, gameplayRow.artifactKey)
  const playerBuild = artifact<TextOpenWorldPlayerBuildV1>(playerRow, playerRow.artifactKey)
  const questSkeletons = artifact<TextOpenWorldQuestSkeletonsV1>(questRow, questRow.artifactKey)
  const contentRequirementManifest = artifact<TextOpenWorldContentRequirementManifestV1>(manifestRow, manifestRow.artifactKey)
  for (const [row, payload] of [[gameplayRow, gameplayRuleset], [playerRow, playerBuild], [questRow, questSkeletons], [manifestRow, contentRequirementManifest]] as const) {
    if (await hashProductProductionValueV2(payload) !== row.contentHash) fail(((sfDetailP015)=>new SfProjectCopyText("/source_b9da61e79ac71dadf8662531",`Artifact行Hash不匹配:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(row.artifactKey)))
  }
  const body: Omit<TextOpenWorldProgressionCatalogsInputContextV1, 'contextSelectionHash'> = {
    schema: 'storyforge.text-open-world-progression-catalogs-input', version: 2,
    productInstanceKey: production.productionKey, gameplayRuleset, playerBuild, questSkeletons, contentRequirementManifest,
    skillDemands: buildSkillDemands({ playerBuild, manifest: contentRequirementManifest, version: 2 }),
    combatMechanicsContract: 'governed-v17',
  }
  await validateUpstream(body)
  const context = { ...body, contextSelectionHash: await hashProductProductionValueV2(body) }

  return context
}

export async function readTextOpenWorldProgressionCatalogsInputContextV1(input: AssembleContextInput): Promise<string> {
  if (!input.scope || !Number.isSafeInteger(input.productProductionId) || !Number.isSafeInteger(input.productBuildId)) {
    fail(new SfProjectCopyText("/source_c0b49ecc6b1fbd8757c9ccf2",'Context读取缺少scope/production/build selector'))
  }
  return canonicalProductProductionJsonV2(await loadContext({
    scope: input.scope, productionId: input.productProductionId!, buildId: input.productBuildId!,
  }))
}

async function parseContext(value: string): Promise<TextOpenWorldProgressionCatalogsInputContextV1> {
  let context: TextOpenWorldProgressionCatalogsInputContextV1
  try { context = JSON.parse(value) as TextOpenWorldProgressionCatalogsInputContextV1 } catch { return fail(new SfProjectCopyText("/source_a4a7993371d492fa2bcb3cbe",'Context JSON损坏')) }
  if (context.schema !== 'storyforge.text-open-world-progression-catalogs-input'
    || (context.version !== 1 && context.version !== 2)) fail(new SfProjectCopyText("/source_7ae0abd42dc46a8c697bbe5d",'Context身份无效'))
  const { contextSelectionHash, ...body } = context
  await validateUpstream(body)
  if (!isSha256Hash(contextSelectionHash) || await hashProductProductionValueV2(body) !== contextSelectionHash) fail(new SfProjectCopyText("/source_efc339741d1d8f6fbff06ee7",'Context选择Hash不匹配'))

  return context
}

function parseDraft(value: unknown, context: TextOpenWorldProgressionCatalogsInputContextV1): ProgressionDraftV1 {
  const root = record(value, 'draft')
  exactKeys(root, ['schema', 'version', 'skills', 'statuses'], 'draft')
  if (root.schema !== 'storyforge.text-open-world-progression-catalogs-draft' || root.version !== 1) fail(new SfProjectCopyText("/source_2e1053776524519cfa76c83f",'draft schema/version无效'))
  if (!Array.isArray(root.skills) || root.skills.length !== context.skillDemands.length) {
    fail(((sfDetailP016)=>new SfProjectCopyText("/source_3ae0c1b6a8affeb880e163b2",`skills必须与${sfDetailP016}项skillDemands一一对应`,{p0:sfDetailP016}))(sfCopyParameter(context.skillDemands.length)))
  }
  const skills = root.skills.map((item, index) => {
    const row = record(item, `skills[${index}]`)
    exactKeys(row, [
      'demandNumber', 'title', 'description', 'tags', 'activation', 'kind', 'target', 'scalingAttribute',
      'priority', 'resourceCost', 'cooldownTurns', 'combatPowerNumerator', 'combatPowerDenominator', 'flatDamage',
    ], `skills[${index}]`)
    const demandNumber = integer(row.demandNumber, `skills[${index}].demandNumber`, 1, context.skillDemands.length)
    const demand = context.skillDemands[demandNumber - 1]!
    const activation = enumValue(row.activation, ACTIVATIONS, `skills[${index}].activation`)
    const kind = enumValue(row.kind, SKILL_KINDS, `skills[${index}].kind`)
    const target = enumValue(row.target, TARGETS, `skills[${index}].target`)
    const scalingAttribute = nullableEnum(row.scalingAttribute, ATTRIBUTES, `skills[${index}].scalingAttribute`)
    const resourceCost = integer(row.resourceCost, `skills[${index}].resourceCost`, 0, 20)
    const cooldownTurns = integer(row.cooldownTurns, `skills[${index}].cooldownTurns`, 0, 10)
    const combatPowerNumerator = nullableInteger(row.combatPowerNumerator, `skills[${index}].combatPowerNumerator`, 0, 20)
    const combatPowerDenominator = nullableInteger(row.combatPowerDenominator, `skills[${index}].combatPowerDenominator`, 1, 20)
    const flatDamage = nullableInteger(row.flatDamage, `skills[${index}].flatDamage`, 0, 1_000)
    const combatRequired = activation === 'active' && kind === 'attack'
    if (combatRequired !== (combatPowerNumerator !== null && combatPowerDenominator !== null && flatDamage !== null)) {
      fail(((sfDetailP017)=>new SfProjectCopyText("/source_b56a7fdc7884be0173856176",`主动攻击技能必须且只能声明完整战斗公式:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(demand.sourceDemandKey)))
    }
    if (activation === 'passive' && (target !== 'self' || resourceCost !== 0 || cooldownTurns !== 0)) {
      fail(((sfDetailP018)=>new SfProjectCopyText("/source_07071bfe5355dbf473bff53b",`被动技能必须以自身为目标且无主动消耗:${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(demand.sourceDemandKey)))
    }
    if (activation === 'active' && kind === 'attack' && target === 'self') fail(((sfDetailP019)=>new SfProjectCopyText("/source_52d45d26ec3664348a38d6b5",`主动攻击技能不能以自身为目标:${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(demand.sourceDemandKey)))
    if (context.combatMechanicsContract === 'governed-v17') {
      if (activation === 'active' && (kind === 'recovery' || kind === 'resource') && target !== 'self') {
        fail(((sfDetailP020)=>new SfProjectCopyText("/source_d81aa3b3808b2fa0640cfa20",`主动恢复或资源技能必须以自身为目标:${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(demand.sourceDemandKey)))
      }
      const numericMechanic = activation === 'active'
        && (kind === 'attack' || kind === 'recovery' || kind === 'resource')
      if (numericMechanic !== (scalingAttribute !== null)) {
        fail(((sfDetailP021)=>new SfProjectCopyText("/source_a74e39c94ed854e0c41a9190",`数值技能必须且只能声明scalingAttribute:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(demand.sourceDemandKey)))
      }
    }
    const parsed = {
      demandNumber,
      title: text(row.title, `skills[${index}].title`, 200),
      description: text(row.description, `skills[${index}].description`),
      tags: stringArray(row.tags, `skills[${index}].tags`, 8),
      activation, kind, target, scalingAttribute,
      priority: integer(row.priority, `skills[${index}].priority`, 0, 1_000),
      resourceCost, cooldownTurns, combatPowerNumerator, combatPowerDenominator, flatDamage,
    }
    if (demand.fixedTitle !== null && parsed.title !== demand.fixedTitle) fail(((sfDetailP022)=>new SfProjectCopyText("/source_226caa19ce319df48294fa2b",`PlayerBuild技能标题不可改写:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(demand.fixedSkillKey)))
    if (demand.fixedDescription !== null && parsed.description !== demand.fixedDescription) fail(((sfDetailP023)=>new SfProjectCopyText("/source_7740acb6beef43873f2ea1f9",`PlayerBuild技能说明不可改写:${sfDetailP023}`,{p0:sfDetailP023}))(sfCopyParameter(demand.fixedSkillKey)))
    if (demand.fixedMechanics !== null && canonicalProductProductionJsonV2({ activation, kind, target, scalingAttribute, resourceCost, cooldownTurns })
      !== canonicalProductProductionJsonV2(demand.fixedMechanics)) fail(((sfDetailP024)=>new SfProjectCopyText("/source_a16d8ddb6c12790405c29d15",`PlayerBuild技能机制不可改写:${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(demand.fixedSkillKey)))
    return parsed
  })
  const demandNumbers = skills.map(skill => skill.demandNumber)
  if (new Set(demandNumbers).size !== context.skillDemands.length) fail(new SfProjectCopyText("/source_0ab7687b137c19ac88cce340",'每项skillDemand必须且只能生成一个技能'))
  if (demandNumbers.some((demandNumber, index) => demandNumber !== index + 1)) {
    fail(new SfProjectCopyText("/source_0aef16402353c2b2afa0fee3",'skills必须按skillDemands顺序返回'))
  }
  for (let index = 1; index <= context.skillDemands.length; index += 1) {
    if (!demandNumbers.includes(index)) fail(((sfDetailP025)=>new SfProjectCopyText("/source_f54513da8ad0b7dce92f3b81",`skillDemand未覆盖:${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(index)))
  }
  const titles = skills.map(skill => skill.title.toLocaleLowerCase('zh-CN'))
  if (new Set(titles).size !== titles.length) fail(new SfProjectCopyText("/source_6fe3161cf2fe586fe582e0b4",'技能标题不得重复'))
  if (!Array.isArray(root.statuses) || root.statuses.length < 1 || root.statuses.length > 6) fail(new SfProjectCopyText("/source_b85751740342a08ccd504a99",'statuses必须有1到6项'))
  const statuses = root.statuses.map((item, index) => {
    const row = record(item, `statuses[${index}]`)
    exactKeys(row, ['title', 'description', 'polarity'], `statuses[${index}]`)
    return {
      title: text(row.title, `statuses[${index}].title`, 200),
      description: text(row.description, `statuses[${index}].description`),
      polarity: enumValue(row.polarity, POLARITIES, `statuses[${index}].polarity`),
    }
  })
  const statusTitles = statuses.map(status => status.title.toLocaleLowerCase('zh-CN'))
  if (new Set(statusTitles).size !== statuses.length) fail(new SfProjectCopyText("/source_02ca57022961ad3518074b91",'状态标题不得重复'))
  return { skills, statuses }
}

function skillKey(demand: SkillDemandV1, requirementIndex: number): string {
  if (demand.fixedSkillKey) return demand.fixedSkillKey
  if (demand.demandKind === 'level-progression') return `skill.level.${String(demand.unlockPlan.level).padStart(3, '0')}`
  return `skill.requirement.${String(requirementIndex).padStart(3, '0')}`
}

function growthForLevel(level: number, playerBuild: TextOpenWorldPlayerBuildV1) {
  if (level === 1) return { power: 0, vitality: 0, agility: 0 }
  const result = { power: 0, vitality: 0, agility: 0 }
  result[playerBuild.playstyle.primaryAttribute] += 1
  if (level % 2 === 0) result[playerBuild.playstyle.secondaryAttribute] += 1
  const tertiary = ATTRIBUTES.find(attribute => attribute !== playerBuild.playstyle.primaryAttribute
    && attribute !== playerBuild.playstyle.secondaryAttribute)!
  if (level % 3 === 0) result[tertiary] += 1
  return result
}

async function createArtifact(input: {
  context: TextOpenWorldProgressionCatalogsInputContextV1
  draft: ProgressionDraftV1
  createdAt: number
}): Promise<TextOpenWorldProgressionCatalogsV1> {
  let requirementIndex = 0
  const skills = input.draft.skills.map((draftSkill, index) => {
    const demand = input.context.skillDemands[draftSkill.demandNumber - 1]!
    if (demand.demandKind === 'quest-requirement') requirementIndex += 1
    const combatRequired = draftSkill.activation === 'active' && draftSkill.kind === 'attack'
    return {
      key: skillKey(demand, requirementIndex),
      order: index + 1,
      sourceDemandKey: demand.sourceDemandKey,
      demandKind: demand.demandKind,
      title: draftSkill.title,
      description: draftSkill.description,
      tags: draftSkill.tags,
      activation: draftSkill.activation,
      kind: draftSkill.kind,
      target: draftSkill.target,
      scalingAttribute: draftSkill.scalingAttribute,
      unlockPlan: demand.unlockPlan,
      priority: draftSkill.priority,
      resourceCost: draftSkill.resourceCost,
      cooldownTurns: draftSkill.cooldownTurns,
      combatResolutionPlan: {
        required: combatRequired,
        powerNumerator: draftSkill.combatPowerNumerator,
        powerDenominator: draftSkill.combatPowerDenominator,
        flatDamage: draftSkill.flatDamage,
      },
      fulfilledRequirementKeys: demand.unlockPlan.kind === 'quest-requirement' ? [demand.unlockPlan.requirementKey] : [],
      runtimeBinding: {
        status: 'runtime-unbound' as const, useConditionKeys: [] as [], effectKeys: [] as [], actionKey: null, unlockQuestKey: null,
      },
    }
  })
  if (new Set(skills.map(skill => skill.key)).size !== skills.length) fail(new SfProjectCopyText("/source_154ea8f9ce3a2e21cba5d241",'技能稳定键冲突'))
  const skillsByDemand = new Map(skills.map(skill => [skill.sourceDemandKey, skill]))
  const levels = Array.from({ length: 20 }, (_, index) => {
    const level = index + 1
    return {
      level,
      cumulativeExperience: index * index * 100,
      attributeGrowth: growthForLevel(level, input.context.playerBuild),
      unlockedSkillKeys: skills.filter(skill => {
        const demand = input.context.skillDemands.find(candidate => candidate.sourceDemandKey === skill.sourceDemandKey)!
        return demand.unlockPlan.kind === 'initial' && level === 1
          || demand.unlockPlan.kind === 'level' && demand.unlockPlan.level === level
      }).map(skill => skill.key),
    }
  })
  const requiredSkillRequirementKeys = input.context.contentRequirementManifest.requirements
    .filter(requirement => requirement.ownerTaskKey === 'p8.catalog.progression').map(requirement => requirement.key)
  const coveredSkillRequirementKeys = [...new Set(skills.flatMap(skill => skill.fulfilledRequirementKeys))]
  const requiredPlayerSkillKeys = input.context.playerBuild.catalogRequirements.skills.map(skill => skill.key)
  const body: Omit<TextOpenWorldProgressionCatalogsV1, 'progressionCatalogsHash'> = {
    schema: 'storyforge.text-open-world-progression-catalogs', version: 1, productType: 'text-open-world',
    productInstanceKey: input.context.productInstanceKey,
    gameplayRulesetHash: input.context.gameplayRuleset.gameplayRulesetHash,
    playerBuildHash: input.context.playerBuild.playerBuildHash,
    questSkeletonsHash: input.context.questSkeletons.questSkeletonsHash,
    contentRequirementManifestHash: input.context.contentRequirementManifest.contentRequirementManifestHash,
    rules: {
      maximumLevel: 20,
      automaticAttributeGrowth: true,
      levelUp: { resourcePolicy: 'increase-by-cap-delta', maximumLevelExperiencePolicy: 'cap-at-threshold' },
      attributes: {
        power: { label: input.context.gameplayRuleset.characterModel.attributes[0].label },
        vitality: { label: input.context.gameplayRuleset.characterModel.attributes[1].label },
        agility: { label: input.context.gameplayRuleset.characterModel.attributes[2].label },
      },
      formulas: input.context.gameplayRuleset.progression.formulas,
    },
    levels,
    skills,
    statuses: input.draft.statuses.map((status, index) => ({
      key: `status.catalog.${String(index + 1).padStart(3, '0')}`, order: index + 1, ...status,
    })),
    coverage: {
      requiredPlayerSkillKeys,
      coveredPlayerSkillKeys: requiredPlayerSkillKeys.filter(key => skills.some(skill => skill.key === key)),
      requiredSkillRequirementKeys,
      coveredSkillRequirementKeys,
      acceptanceLevelRange: { minimum: 1, maximum: 5 },
      acceptanceRangeUnlockSkillKeys: levels.slice(0, 5).flatMap(level => level.unlockedSkillKeys),
      fullLevelCount: levels.length as 20,
      uncoveredDemandKeys: [] as [],
    },
    governance: {
      professionSystem: 'none', attributeGrowthOwner: 'deterministic-compiler', experienceCurveOwner: 'deterministic-compiler',
      skillSemanticsOwner: 'model-validated', actionEffectBindingOwner: 'p8f.quest-finalize',
      ...(input.context.combatMechanicsContract === 'governed-v17'
        ? { structuredCombatSemanticsReady: true as const }
        : {}),
      allRuntimeBindingsUnbound: true, progressionModuleReady: false,
    },
    basisHash: await hashProductProductionValueV2({
      gameplayRulesetHash: input.context.gameplayRuleset.gameplayRulesetHash,
      playerBuildHash: input.context.playerBuild.playerBuildHash,
      questSkeletonsHash: input.context.questSkeletons.questSkeletonsHash,
      contentRequirementManifestHash: input.context.contentRequirementManifest.contentRequirementManifestHash,
      contextSelectionHash: input.context.contextSelectionHash,
      demandKeys: input.context.skillDemands.map(demand => demand.sourceDemandKey),
    }),
    createdAt: input.createdAt,
  }
  if (body.coverage.coveredPlayerSkillKeys.length !== requiredPlayerSkillKeys.length
    || canonicalProductProductionJsonV2([...body.coverage.coveredSkillRequirementKeys].sort())
      !== canonicalProductProductionJsonV2([...requiredSkillRequirementKeys].sort())
    || body.coverage.acceptanceRangeUnlockSkillKeys.length < 4
    || skillsByDemand.size !== input.context.skillDemands.length) fail(new SfProjectCopyText("/source_2f958514544e423a44faf43f",'成长目录需求覆盖不完整'))
  return { ...body, progressionCatalogsHash: await hashProductProductionValueV2(body) }
}

function draftFromArtifact(artifact: TextOpenWorldProgressionCatalogsV1): unknown {
  return {
    schema: 'storyforge.text-open-world-progression-catalogs-draft', version: 1,
    skills: artifact.skills.map(skill => ({
      demandNumber: skill.order,
      title: skill.title,
      description: skill.description,
      tags: skill.tags,
      activation: skill.activation,
      kind: skill.kind,
      target: skill.target,
      scalingAttribute: skill.scalingAttribute,
      priority: skill.priority,
      resourceCost: skill.resourceCost,
      cooldownTurns: skill.cooldownTurns,
      combatPowerNumerator: skill.combatResolutionPlan.powerNumerator,
      combatPowerDenominator: skill.combatResolutionPlan.powerDenominator,
      flatDamage: skill.combatResolutionPlan.flatDamage,
    })),
    statuses: artifact.statuses.map(status => ({ title: status.title, description: status.description, polarity: status.polarity })),
  }
}

export async function validateTextOpenWorldProgressionCatalogsV1(input: {
  artifact: TextOpenWorldProgressionCatalogsV1
  context: TextOpenWorldProgressionCatalogsInputContextV1
}): Promise<TextOpenWorldProgressionCatalogsV1> {
  if (input.artifact.schema !== 'storyforge.text-open-world-progression-catalogs' || input.artifact.version !== 1
    || !isSha256Hash(input.artifact.progressionCatalogsHash)) fail(new SfProjectCopyText("/source_d0c21e18b130b78bb8a40243",'ProgressionCatalog Artifact身份或Hash字段无效'))
  integer(input.artifact.createdAt, 'createdAt', 0, Number.MAX_SAFE_INTEGER)
  const context = await parseContext(canonicalProductProductionJsonV2(input.context))
  const draft = parseDraft(draftFromArtifact(input.artifact), context)
  const rebuilt = await createArtifact({ context, draft, createdAt: input.artifact.createdAt })
  if (canonicalProductProductionJsonV2(rebuilt) !== canonicalProductProductionJsonV2(input.artifact)) {
    fail(new SfProjectCopyText("/source_63c5be8f19e8a7f850c06166",'成长曲线、需求覆盖、技能稳定键或未绑定运行槽被篡改'))
  }
  return structuredClone(input.artifact)
}

export async function projectTextOpenWorldProgressionCatalogsAuthorEditableDraftV1(input: {
  artifact: TextOpenWorldProgressionCatalogsV1
  context: TextOpenWorldProgressionCatalogsInputContextV1 | string
}): Promise<unknown> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const artifact = await validateTextOpenWorldProgressionCatalogsV1({ artifact: input.artifact, context })
  return structuredClone(draftFromArtifact(artifact))
}

export async function rebuildTextOpenWorldProgressionCatalogsFromAuthorEditableDraftV1(input: {
  baseArtifact: TextOpenWorldProgressionCatalogsV1
  context: TextOpenWorldProgressionCatalogsInputContextV1 | string
  draft: unknown
}): Promise<TextOpenWorldProgressionCatalogsV1> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const baseArtifact = await validateTextOpenWorldProgressionCatalogsV1({ artifact: input.baseArtifact, context })
  const artifact = await createArtifact({
    context,
    draft: parseDraft(input.draft, context),
    createdAt: baseArtifact.createdAt,
  })
  return validateTextOpenWorldProgressionCatalogsV1({ artifact, context })
}

function systemPrompt(context: TextOpenWorldProgressionCatalogsInputContextV1, locale?: LangCode): string {
  return [
    sfProductionInstructionText(locale, "/source_66523a9d1dfc7da0ef374706", '你是StoryForge文字开放世界Progression与Skill Catalog Designer。你只设计技能与状态语义和有界战斗参数；20级经验曲线、自动属性成长、稳定键、需求归属以及Action/Effect/Condition/Quest绑定由代码生成。'),
    ((sfInstructionP0) => sfProductionInstructionText(locale, "/source_0864500fb3adb0c395da802e", `skillDemands共有${sfInstructionP0}项，必须按demandNumber精确覆盖一次。player-initial的title/description和全部机制必须与fixed字段一致；level-progression要形成无职业系统的长期成长；quest-requirement要兑现semanticBrief/requestedTraits。`, {p0:sfInstructionP0}))(`${(context.skillDemands.length)}`),
    sfProductionInstructionText(locale, "/source_2620139a2d08d62fd79e9972", 'activation只能active/passive，kind只能attack/status/resource/recovery，target只能self/single-enemy/all-enemies，scalingAttribute只能power/vitality/agility/null。passive必须self、0消耗、0冷却；主动attack不能self；主动recovery/resource必须self；主动attack/recovery/resource应声明符合语义的scalingAttribute，status与passive使用null。主动attack必须填写完整combatPowerNumerator/Denominator/flatDamage，其他技能三个战斗公式字段必须全为null。'),
    sfProductionInstructionText(locale, "/source_3a7217d0f6b7bd0244e69f68", 'resourceCost为0到20整数，cooldownTurns为0到10整数，priority为0到1000整数；攻击倍率分子0到20、分母1到20、flatDamage 0到1000。不要输出Action、Effect、Condition、Quest、状态施加规则或任何目录键。'),
    sfProductionInstructionText(locale, "/source_6482b10c07236a26b652968e", '另设计1到6个状态词典项，只给title、description、polarity(beneficial/harmful/neutral)，用于后序技能/战斗选择，不代表已绑定Effect。技能和状态标题均不得重复。'),
    sfProductionInstructionText(locale, "/source_0012c3f653d9164410da96cd", '只输出字段精确的JSON：'),
    '{"schema":"storyforge.text-open-world-progression-catalogs-draft","version":1,"skills":[{"demandNumber":1,"title":"...","description":"...","tags":["..."],"activation":"active","kind":"attack","target":"single-enemy","scalingAttribute":"power","priority":100,"resourceCost":0,"cooldownTurns":0,"combatPowerNumerator":1,"combatPowerDenominator":1,"flatDamage":0}],"statuses":[{"title":"...","description":"...","polarity":"beneficial"}]}',
  ].join('\n')
}

async function defaultModelRunner(input: Parameters<TextOpenWorldProgressionCatalogsModelRunnerV1>[0]): Promise<TextOpenWorldProgressionCatalogsModelExecutionV1> {
  const result: ChatResult = {}
  const response = await runConfiguredProductionTextV1({
    projectId: input.projectId, requirementKey: input.requirementKey,
    expectedCapabilityHash: input.expectedCapabilityHash, category: input.category,
    messages: [
      { role: 'system', content: input.system },
      { role: 'user', content: ((sfInstructionP02) => sfProductionInstructionText(input.instructionLocale, "/source_6cfe8963548bbda6bc135af4", `以下是已登记并验签的成长目录输入：\n<progression-catalog-input>\n${sfInstructionP02}\n</progression-catalog-input>`, {p0:sfInstructionP02}))(`${(input.contextText)}`) },
    ],
    maximumOutputTokens: input.maximumOutputTokens, signal: input.signal, result, responseFormat: 'json_object',
  })
  return { output: response.output, bindingReceipt: response.bindingReceipt, usage: result.usage ?? null }
}

export function createTextOpenWorldProgressionCatalogsExecutorV1(options: {
  runModel?: TextOpenWorldProgressionCatalogsModelRunnerV1
  now?: () => number
} = {}): ProductProductionTaskExecutorV1 {
  const runModel = options.runModel ?? defaultModelRunner
  const now = options.now ?? Date.now
  return async execution => {
    execution = captureTextOpenWorldTaskExecutionInputV1(execution)
    await assertTextOpenWorldBuildNewWorkV1({ scope: execution.scope, productionId: execution.productionId,
      buildId: execution.buildId, operation: '执行新的文字开放世界制作任务' })
    if (execution.signal.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
    if (execution.task.taskKey !== 'p8.catalog.progression' || execution.task.skillId !== SKILL_ID
      || execution.task.executionMode !== 'model') fail(new SfProjectCopyText("/source_c50e1a3046207431a64c5a7c",'executor只接受P8 Progression Catalog任务'))
    if (canonicalProductProductionJsonV2(execution.task.outputArtifactKeys)
      !== canonicalProductProductionJsonV2(['text-open-world.progression-catalogs'])) fail(new SfProjectCopyText("/source_0514c2c243bc45a91cfd535f",'Progression Catalog输出Artifact集合不精确'))
    if (execution.task.capabilityRequirementKeys.length !== 1) fail(new SfProjectCopyText("/source_b290199fe191def1fa83ffa6",'Progression Catalog需要唯一文本capability binding'))
    const requirementKey = execution.task.capabilityRequirementKeys[0]!
    const binding = execution.capabilityBindings.find(item => item.requirementKey === requirementKey)
    if (!binding) fail(new SfProjectCopyText("/source_6c16f6e87a384605b251449c",'Progression Catalog缺少文本capability binding'))
    const context = await parseContext(execution.contextText)
    const prompt = systemPrompt(context, execution.instructionLocale)
    const startedAt = performance.now()
    const response = await runModel({
      instructionLocale: execution.instructionLocale,
      projectId: execution.scope.projectId, requirementKey, expectedCapabilityHash: binding.bindingHash,
      category: SKILL_ID,
      system: prompt, contextText: execution.contextText,
      maximumOutputTokens: Math.max(1, Math.min(24_000, execution.task.budgetReservation.outputTokens)),
      signal: execution.signal,
    })
    if (response.bindingReceipt.capabilityHash !== binding.bindingHash) fail(new SfProjectCopyText("/source_246980318a20a218c0b88ab1",'执行时文本capability与Plan binding不一致'))
    const draft = parseDraft(parseProductionModelJsonObjectV1(response.output, 'text-open-world-progression-catalogs'), context)
    const artifact = await validateTextOpenWorldProgressionCatalogsV1({
      artifact: await createArtifact({ context, draft, createdAt: integer(now(), 'createdAt', 0, Number.MAX_SAFE_INTEGER) }), context,
    })
    return {
      artifacts: [{
        artifactKey: 'text-open-world.progression-catalogs', kind: 'text-open-world.progression-catalogs', payload: artifact,
        quality: { fullLevelCurve: true, playerBuildSatisfied: true, skillRequirementsSatisfied: true, runtimeBindingsUnbound: true },
        rights: { contentRequirementManifestHash: context.contentRequirementManifest.contentRequirementManifestHash },
      }],
      passedGateIds: [...execution.task.acceptanceGateIds],
      usage: {
        modelCalls: 1,
        inputTokens: response.usage?.inputTokens ?? estimateTokens(execution.contextText + prompt),
        outputTokens: response.usage?.outputTokens ?? estimateTokens(response.output),
        mediaCalls: 0, costUsd: null,
        durationMs: Math.max(0, Math.round(performance.now() - startedAt)), storageBytes: 0,
      },
    } satisfies ProductProductionTaskExecutionResultV1
  }
}
