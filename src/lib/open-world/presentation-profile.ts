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
  TextOpenWorldExperienceContractV1,
  TextOpenWorldGameBriefV1,
  TextOpenWorldPresentationProfileV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope } from '../workspace/scope'

const SKILL_ID = 'text-open-world.production.presentation-profile.v1'
const INPUT_KEYS = ['text-open-world.game-brief', 'text-open-world.experience-contract'] as const

export interface TextOpenWorldPresentationProfileInputContextV1 {
  schema: 'storyforge.text-open-world-presentation-profile-input'
  version: 1
  productInstanceKey: string
  gameBrief: TextOpenWorldGameBriefV1
  experienceContract: TextOpenWorldExperienceContractV1
  contextSelectionHash: string
}

export interface TextOpenWorldPresentationProfileModelExecutionV1 {
  output: string
  bindingReceipt: ProviderBindingReceiptV1
  usage: { inputTokens: number; outputTokens: number } | null
}

export type TextOpenWorldPresentationProfileModelRunnerV1 = (input: {
  instructionLocale?: LangCode
  projectId: number
  requirementKey: string
  expectedCapabilityHash: string
  category: string
  system: string
  contextText: string
  maximumOutputTokens: number
  signal: AbortSignal
}) => Promise<TextOpenWorldPresentationProfileModelExecutionV1>

interface PresentationDraftV1 {
  title: string
  designIntent: string
  colorMood: string
  typographyTone: string
  contentLanguage: string
  fallbackTexts: Array<{ slotNumber: number; text: string }>
}

const consumerDefinitions = (locale?: LangCode) => [
  ['creation.overview', 'creation', sfProductionInstructionText(locale, '/source_be6fd903b6b9bc679ea7cbda', '显示来源、设定、预算与生产状态')],
  ['play.scene', 'play', sfProductionInstructionText(locale, '/source_baa84f79287d7a8660f65b46', '显示当前场景叙述、事件反馈与对话')],
  ['play.system-actions', 'play', sfProductionInstructionText(locale, '/source_28f84505b41cc2eb6e8bf423', '显示当前可执行系统行动')],
  ['play.fixed-choices', 'play', sfProductionInstructionText(locale, '/source_4d4a2317cb202a8592fa8d1f', '显示场景固定选项')],
  ['play.natural-language', 'play', sfProductionInstructionText(locale, '/source_a8fda395bf06150aa3d78887', '接收自然语言并展示映射或引导')],
  ['overlay.map', 'overlay', sfProductionInstructionText(locale, '/source_c10675e97f30a3e0cac6ace8', '显示SVG地图、地点、路径与快速旅行点')],
  ['overlay.quest-log', 'overlay', sfProductionInstructionText(locale, '/source_d5544daa6bfcf29831761c82', '显示主线、重要故事线、普通任务和追踪')],
  ['overlay.character', 'overlay', sfProductionInstructionText(locale, '/source_efb47c9036b553c9ed91b7d2', '显示等级、三属性、状态和成长')],
  ['overlay.skills', 'overlay', sfProductionInstructionText(locale, '/source_47440547a91a52d1690317cb', '显示技能、资源和解锁来源')],
  ['overlay.inventory', 'overlay', sfProductionInstructionText(locale, '/source_0da8142f00f1af755ab7486a', '显示背包、物品、材料与货币')],
  ['overlay.equipment', 'overlay', sfProductionInstructionText(locale, '/source_000b6a88d48754f0fb58a9be', '显示武器、防具、饰品三装备位')],
  ['overlay.crafting', 'overlay', sfProductionInstructionText(locale, '/source_bbeed9f29b39f7b3a5ebc350', '显示已学配方、材料和制作结果')],
  ['overlay.shop', 'overlay', sfProductionInstructionText(locale, '/source_a24231dd91aa2ae3d69ad98c', '显示商店库存、价格和关系影响')],
  ['overlay.combat', 'overlay', sfProductionInstructionText(locale, '/source_f3d4248ce8ae85ca6c908633', '显示回合战斗、技能、道具与逃跑')],
  ['overlay.relationships', 'overlay', sfProductionInstructionText(locale, '/source_830cff63fd820ff049db061f', '显示道德、阵营亲合度和三档态度')],
  ['overlay.world-status', 'overlay', sfProductionInstructionText(locale, '/source_9ab001c443de04b77bbda9e0', '显示日期、时段、天气、传闻与近期事件')],
  ['system.save-branches', 'system', sfProductionInstructionText(locale, '/source_ceaa48f24d4815f46a4314eb', '显示有限手动存档、读档与分支')],
  ['system.settings-help', 'system', sfProductionInstructionText(locale, '/source_8bdc7c21bdc5ed88e100303c', '显示设置、逐步提示和降级说明')],
] as const
const CONSUMER_DEFINITIONS = consumerDefinitions()

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_f500d2751fdbe6d68a467a82", `[text-open-world-presentation-profile] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort(); const expected = [...keys].sort()
  if (actual.length !== expected.length || expected.some((key, index) => actual[index] !== key)) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_6fd80426339873303a06df72",`${sfDetailP02}字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
}
function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 1_000): string {
  if (typeof value !== 'string') fail(((sfDetailP03)=>new SfProjectCopyText("/source_b4ca52f044d53279bba2a7f2",`${sfDetailP03}必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const normalized = value.trim().normalize('NFC')
  if (!normalized || normalized.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_403a0f05f6331beee3ce5a19",`${sfDetailP04}为空或过长`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return normalized
}
function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum || value > maximum) fail(((sfDetailP05)=>new SfProjectCopyText("/source_89ab202cea8ea15628272e0b",`${sfDetailP05}整数无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value
}
async function assertOwnHash(value: Record<string, unknown>, hashKey: string, label: string | SfProjectCopyFragment): Promise<void> {
  const actual = value[hashKey]
  if (!isSha256Hash(actual)) fail(((sfDetailP06,sfDetailP12)=>new SfProjectCopyText("/source_9f36e7d6513fd3816d92804e",`${sfDetailP06}.${sfDetailP12}无效`,{p0:sfDetailP06,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(hashKey)))
  const body = { ...value }; delete body[hashKey]
  if (await hashProductProductionValueV2(body) !== actual) fail(((sfDetailP07)=>new SfProjectCopyText("/source_6cbe8749aa848d84a16b0941",`${sfDetailP07}内容Hash不匹配`,{p0:sfDetailP07}))(sfCopyParameter(label)))
}

function parseAccepted<T>(rows: ProductBuildArtifactRecordV1[], key: typeof INPUT_KEYS[number], schema: string, hashKey: string): T {
  const row = rows.find(item => item.artifactKey === key) ?? fail(((sfDetailP08)=>new SfProjectCopyText("/source_b5d3459f9057091891a70cff",`缺少${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(key)))
  const payload = record(JSON.parse(row.payloadJson), key)
  if (payload.schema !== schema || payload.version !== 1) fail(((sfDetailP09)=>new SfProjectCopyText("/source_9adedbaec1d565a1706acb3d",`${sfDetailP09}身份无效`,{p0:sfDetailP09}))(sfCopyParameter(key)))
  if (!isSha256Hash(payload[hashKey])) fail(((sfDetailP010,sfDetailP13)=>new SfProjectCopyText("/source_9f36e7d6513fd3816d92804e",`${sfDetailP010}.${sfDetailP13}无效`,{p0:sfDetailP010,p1:sfDetailP13}))(sfCopyParameter(key),sfCopyParameter(hashKey)))
  return payload as T
}

async function readInput(scope: WorkspaceScope, buildId: number): Promise<TextOpenWorldPresentationProfileInputContextV1> {
  const rows = await readAcceptedBuildArtifacts({ scope, buildId })
  if (rows.filter(row => INPUT_KEYS.includes(row.artifactKey as typeof INPUT_KEYS[number])).length !== INPUT_KEYS.length) fail(new SfProjectCopyText("/source_9e26cc9a44ac5be49abdb2c7",'P2表现输入Artifact不完整'))
  for (const key of INPUT_KEYS) {
    const row = rows.find(item => item.artifactKey === key)!
    const payload = record(JSON.parse(row.payloadJson), key)
    if (row.contentHash !== await hashProductProductionValueV2(payload)) fail(((sfDetailP011)=>new SfProjectCopyText("/source_17574b9dc173a8a7868d770c",`${sfDetailP011}记录Hash不匹配`,{p0:sfDetailP011}))(sfCopyParameter(key)))
  }
  const gameBrief = parseAccepted<TextOpenWorldGameBriefV1>(rows, 'text-open-world.game-brief', 'storyforge.text-open-world-game-brief', 'gameBriefHash')
  const experienceContract = parseAccepted<TextOpenWorldExperienceContractV1>(rows, 'text-open-world.experience-contract', 'storyforge.text-open-world-experience-contract', 'experienceContractHash')
  await assertOwnHash(gameBrief as unknown as Record<string, unknown>, 'gameBriefHash', 'GameBrief')
  await assertOwnHash(experienceContract as unknown as Record<string, unknown>, 'experienceContractHash', 'ExperienceContract')
  if (experienceContract.productInstanceKey !== gameBrief.productInstanceKey
    || experienceContract.gameBriefHash !== gameBrief.gameBriefHash) fail(new SfProjectCopyText("/source_9b980abc2903acaa7c99ba02",'P2表现输入作用域或Hash链不一致'))
  const base = {
    schema: 'storyforge.text-open-world-presentation-profile-input' as const,
    version: 1 as const,
    productInstanceKey: gameBrief.productInstanceKey,
    gameBrief,
    experienceContract,
  }
  return { ...base, contextSelectionHash: await hashProductProductionValueV2(base) }
}

export async function readTextOpenWorldPresentationProfileInputContextV1(input: AssembleContextInput): Promise<string> {
  if (!input.scope || !input.productBuildId) fail(new SfProjectCopyText("/source_60707e883fa7512eff4cc540",'缺少scope或productBuildId'))
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(input.scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_d98a0be7985fd5f25a75dcd3",'Build不存在或跨Work'))
  return canonicalProductProductionJsonV2(await readInput(input.scope, build.id!))
}

async function parseContext(value: string): Promise<TextOpenWorldPresentationProfileInputContextV1> {
  const row = record(parseProductionModelJsonObjectV1(value, 'text-open-world-presentation-profile-input'), 'context')
  exactKeys(row, ['schema', 'version', 'productInstanceKey', 'gameBrief', 'experienceContract', 'contextSelectionHash'], 'context')
  if (row.schema !== 'storyforge.text-open-world-presentation-profile-input' || row.version !== 1 || !isSha256Hash(row.contextSelectionHash)) fail(new SfProjectCopyText("/source_7ae0abd42dc46a8c697bbe5d",'Context身份无效'))
  const body = { ...row }; delete body.contextSelectionHash
  if (await hashProductProductionValueV2(body) !== row.contextSelectionHash) fail(new SfProjectCopyText("/source_efc339741d1d8f6fbff06ee7",'Context选择Hash不匹配'))
  const context = row as unknown as TextOpenWorldPresentationProfileInputContextV1
  await assertOwnHash(context.gameBrief as unknown as Record<string, unknown>, 'gameBriefHash', 'GameBrief')
  await assertOwnHash(context.experienceContract as unknown as Record<string, unknown>, 'experienceContractHash', 'ExperienceContract')
  if (context.productInstanceKey !== context.gameBrief.productInstanceKey
    || context.experienceContract.productInstanceKey !== context.productInstanceKey
    || context.experienceContract.gameBriefHash !== context.gameBrief.gameBriefHash) fail(new SfProjectCopyText("/source_abe563deeb54ae9f162e79f7",'Context跨产品或Hash链无效'))
  return context
}

function parseDraft(value: unknown): PresentationDraftV1 {
  const row = record(value, 'draft')
  exactKeys(row, ['schema', 'version', 'title', 'designIntent', 'colorMood', 'typographyTone', 'contentLanguage', 'fallbackTexts'], 'draft')
  if (row.schema !== 'storyforge.text-open-world-presentation-profile-draft' || row.version !== 1 || !Array.isArray(row.fallbackTexts)) fail(new SfProjectCopyText("/source_9ac762919437ffbbd8ad0e9f",'draft身份无效'))
  const fallbackTexts = row.fallbackTexts.map((item, index) => {
    const entry = record(item, `fallbackTexts[${index}]`)
    exactKeys(entry, ['slotNumber', 'text'], `fallbackTexts[${index}]`)
    return { slotNumber: integer(entry.slotNumber, `fallbackTexts[${index}].slotNumber`, 1, CONSUMER_DEFINITIONS.length), text: text(entry.text, `fallbackTexts[${index}].text`, 240) }
  })
  if (fallbackTexts.length !== CONSUMER_DEFINITIONS.length
    || new Set(fallbackTexts.map(item => item.slotNumber)).size !== fallbackTexts.length) fail(new SfProjectCopyText("/source_d42c69ad8880e6496d26a779",'必须逐项提供全部消费槽文字降级'))
  const language = text(row.contentLanguage, 'contentLanguage', 32)
  if (!/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(language)) fail(new SfProjectCopyText("/source_d91669693f5b0889e7257063",'contentLanguage必须是BCP47形式'))
  return {
    title: text(row.title, 'title', 120), designIntent: text(row.designIntent, 'designIntent'),
    colorMood: text(row.colorMood, 'colorMood', 240), typographyTone: text(row.typographyTone, 'typographyTone', 240),
    contentLanguage: language,
    fallbackTexts: fallbackTexts.sort((a, b) => a.slotNumber - b.slotNumber),
  }
}

async function createArtifact(input: {
  context: TextOpenWorldPresentationProfileInputContextV1
  draft: PresentationDraftV1
  createdAt: number
}): Promise<TextOpenWorldPresentationProfileV1> {
  const { context, draft, createdAt } = input
  const body: Omit<TextOpenWorldPresentationProfileV1, 'presentationProfileHash'> = {
    schema: 'storyforge.text-open-world-presentation-profile', version: 1, productType: 'text-open-world',
    productInstanceKey: context.productInstanceKey, gameBriefHash: context.gameBrief.gameBriefHash,
    experienceContractHash: context.experienceContract.experienceContractHash,
    theme: {
      title: draft.title, designIntent: draft.designIntent, colorMood: draft.colorMood,
      typographyTone: draft.typographyTone, informationDensity: 'comfortable',
      mapStyle: 'svg-terrain-with-interactive-nodes',
    },
    consumerSlots: CONSUMER_DEFINITIONS.map(([key, surface, purpose], index) => ({
      key, surface, purpose, required: true as const, textFallback: draft.fallbackTexts[index]!.text,
    })),
    interactionPresentation: {
      acceptedInputs: ['system-action', 'fixed-choice', 'natural-language'],
      combatControls: ['fight', 'escape', 'skill', 'item'],
      impossibleActionPolicy: 'explicit-decline-with-in-world-alternative',
      offTrackPolicy: 'natural-response-then-mainline-redirect',
      modelFailurePolicy: 'show-formal-actions-and-safe-template',
    },
    mediaPolicy: {
      visualLevel: context.gameBrief.media.visualLevel, audioLevel: context.gameBrief.media.audioLevel,
      requiredVisualKinds: ['procedural-map', 'character-portrait', 'scene-background'],
      textFallbackRequired: true, missingMediaPolicy: 'placeholder-with-text-playable',
      authorizedMaximumMediaCalls: context.gameBrief.effectiveProductionBudget.maximumMediaCalls,
    },
    contentLanguage: draft.contentLanguage,
    governance: {
      allRequiredConsumersDeclared: true, gameplayResultNeverOwnedByPresentation: true,
      stableIdsNeverUseDisplayText: true, textOnlyReleasePlayable: true,
    },
    basisHash: context.contextSelectionHash, createdAt,
  }
  return { ...body, presentationProfileHash: await hashProductProductionValueV2(body) }
}

function draftFromArtifact(artifact: TextOpenWorldPresentationProfileV1): unknown {
  return {
    schema: 'storyforge.text-open-world-presentation-profile-draft',
    version: 1,
    title: artifact.theme.title,
    designIntent: artifact.theme.designIntent,
    colorMood: artifact.theme.colorMood,
    typographyTone: artifact.theme.typographyTone,
    contentLanguage: artifact.contentLanguage,
    fallbackTexts: artifact.consumerSlots.map((slot, index) => ({
      slotNumber: index + 1,
      text: slot.textFallback,
    })),
  }
}

export async function validateTextOpenWorldPresentationProfileV1(input: {
  artifact: TextOpenWorldPresentationProfileV1
  context: TextOpenWorldPresentationProfileInputContextV1 | string
}): Promise<TextOpenWorldPresentationProfileV1> {
  const artifact = input.artifact
  if (artifact.schema !== 'storyforge.text-open-world-presentation-profile' || artifact.version !== 1 || !isSha256Hash(artifact.presentationProfileHash)) fail(new SfProjectCopyText("/source_81d8ecb0dab0b5630e019443",'PresentationProfile身份无效'))
  await assertOwnHash(artifact as unknown as Record<string, unknown>, 'presentationProfileHash', 'PresentationProfile')
  const context = await parseContext(typeof input.context === 'string' ? input.context : canonicalProductProductionJsonV2(input.context))
  const draft = parseDraft(draftFromArtifact(artifact))
  const expected = await createArtifact({ context, draft, createdAt: artifact.createdAt })
  if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(artifact)) fail(new SfProjectCopyText("/source_b329dd3432ebe1073bac2340",'PresentationProfile内容或固定边界被篡改'))
  return artifact
}

export async function projectTextOpenWorldPresentationProfileAuthorEditableDraftV1(input: {
  artifact: TextOpenWorldPresentationProfileV1
  context: TextOpenWorldPresentationProfileInputContextV1 | string
}): Promise<unknown> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const artifact = await validateTextOpenWorldPresentationProfileV1({ artifact: input.artifact, context })
  const draft = draftFromArtifact(artifact)
  parseDraft(draft)
  return structuredClone(draft)
}

export async function rebuildTextOpenWorldPresentationProfileFromAuthorEditableDraftV1(input: {
  baseArtifact: TextOpenWorldPresentationProfileV1
  context: TextOpenWorldPresentationProfileInputContextV1 | string
  draft: unknown
}): Promise<TextOpenWorldPresentationProfileV1> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const baseArtifact = await validateTextOpenWorldPresentationProfileV1({ artifact: input.baseArtifact, context })
  const artifact = await createArtifact({
    context,
    draft: parseDraft(input.draft),
    createdAt: baseArtifact.createdAt,
  })
  return validateTextOpenWorldPresentationProfileV1({ artifact, context })
}

function prompts(context: TextOpenWorldPresentationProfileInputContextV1, locale?: LangCode) {
  return {
    system: [
      sfProductionInstructionText(locale, "/source_d676b2ad955f8b1c7bc077b2", '你是StoryForge文字开放世界的界面表现设计师。只能返回JSON。'),
      sfProductionInstructionText(locale, "/source_27d01908c967b370ab903f64", '你只负责主题语义和文字降级文案；消费槽、交互模式、媒资级别和运行规则由代码冻结。'),
      sfProductionInstructionText(locale, "/source_02fcdb5425831e1e262d0ba6", '所有界面在没有图片、音频或运行期模型时也必须可理解、可操作。'),
    ].join('\n'),
    user: [
      ((sfInstructionP0) => sfProductionInstructionText(locale, "/source_d4a77e6481aab54dbbc59a02", `为${sfInstructionP0}个消费槽按slotNumber顺序各写一条简短text，说明媒资/模型失败时如何以文字继续。`, {p0:sfInstructionP0}))(`${(CONSUMER_DEFINITIONS.length)}`),
      ((sfInstructionP02) => sfProductionInstructionText(locale, "/source_13dd33f6f873b321b8796dcb", `消费槽编号与用途：${sfInstructionP02}`, {p0:sfInstructionP02}))(`${(JSON.stringify(consumerDefinitions(locale).map(([key, surface, purpose], index) => ({ slotNumber: index + 1, key, surface, purpose }))))}`),
      sfProductionInstructionText(locale, "/source_3bb4c4bc7812aeede6067292", '每条text只描述对应槽位的通用文字降级方式；不得虚构当前人物、地点、数值、奖励、任务进度或已发生的剧情，实际状态和选项由运行包提供。'),
      sfProductionInstructionText(locale, "/source_eb4baef02655182b878a6667", '给出title/designIntent/colorMood/typographyTone和一个BCP47 contentLanguage。'),
      sfProductionInstructionText(locale, "/source_94e2bc9c2aaca919067181b7", '返回：{"schema":"storyforge.text-open-world-presentation-profile-draft","version":1,"title":"...","designIntent":"...","colorMood":"...","typographyTone":"...","contentLanguage":"zh-CN","fallbackTexts":[{"slotNumber":1,"text":"..."}]}'),
      ((sfInstructionP03,sfInstructionP1) => sfProductionInstructionText(locale, "/source_3fef0be1786588061dc62a60", `体验标题：${sfInstructionP03}；调性：${sfInstructionP1}。`, {p0:sfInstructionP03,p1:sfInstructionP1}))(`${(context.experienceContract.title)}`,`${(context.experienceContract.toneGuide.join('、'))}`),
    ].join('\n'),
  }
}

async function defaultRunner(input: Parameters<TextOpenWorldPresentationProfileModelRunnerV1>[0]): Promise<TextOpenWorldPresentationProfileModelExecutionV1> {
  const result: ChatResult = {}
  const response = await runConfiguredProductionTextV1({
    projectId: input.projectId, requirementKey: input.requirementKey,
    expectedCapabilityHash: input.expectedCapabilityHash, category: input.category,
    messages: [{ role: 'system', content: input.system }, { role: 'user', content: ((sfInstructionP04) => sfProductionInstructionText(input.instructionLocale, "/source_fb45efeb6f89da4bb604c39b", `<presentation-input>\n${sfInstructionP04}\n</presentation-input>`, {p0:sfInstructionP04}))(`${(input.contextText)}`) }],
    maximumOutputTokens: input.maximumOutputTokens, signal: input.signal, result, responseFormat: 'json_object',
  })
  return { output: response.output, bindingReceipt: response.bindingReceipt, usage: result.usage ?? null }
}

export function createTextOpenWorldPresentationProfileExecutorV1(options: {
  runModel?: TextOpenWorldPresentationProfileModelRunnerV1
  now?: () => number
} = {}): ProductProductionTaskExecutorV1 {
  const runModel = options.runModel ?? defaultRunner; const now = options.now ?? Date.now
  return async execution => {
    execution = captureTextOpenWorldTaskExecutionInputV1(execution)
    await assertTextOpenWorldBuildNewWorkV1({ scope: execution.scope, productionId: execution.productionId,
      buildId: execution.buildId, operation: '执行新的文字开放世界制作任务' })
    if (execution.signal.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
    if (execution.task.taskKey !== 'p2.presentation-profile' || execution.task.skillId !== SKILL_ID || execution.task.executionMode !== 'model') fail(new SfProjectCopyText("/source_afe0d2c72bc5929cb5356241",'执行器收到错误任务'))
    if (canonicalProductProductionJsonV2(execution.task.outputArtifactKeys) !== canonicalProductProductionJsonV2(['text-open-world.presentation-profile'])) fail(new SfProjectCopyText("/source_77dc8f4e30b44481d84bf011",'P2表现输出不精确'))
    if (execution.task.capabilityRequirementKeys.length !== 1) fail(new SfProjectCopyText("/source_6c3fd2243b7091307620b65f",'P2表现需要唯一文本capability binding'))
    const requirementKey = execution.task.capabilityRequirementKeys[0]!
    const binding = execution.capabilityBindings.find(item => item.requirementKey === requirementKey) ?? fail(new SfProjectCopyText("/source_b3660e41648f52c7142ac9bd",'P2表现缺少文本capability binding'))
    const context = await parseContext(execution.contextText); const prompt = prompts(context, execution.instructionLocale); const started = performance.now()
    const model = await runModel({
      instructionLocale: execution.instructionLocale,
      projectId: execution.scope.projectId, requirementKey, expectedCapabilityHash: binding.bindingHash,
      category: SKILL_ID,
      system: `${prompt.system}\n${prompt.user}`, contextText: execution.contextText,
      maximumOutputTokens: Math.max(1, Math.min(8_000, execution.task.budgetReservation.outputTokens)), signal: execution.signal,
    })
    if (model.bindingReceipt.capabilityHash !== binding.bindingHash) fail(new SfProjectCopyText("/source_246980318a20a218c0b88ab1",'执行时文本capability与Plan binding不一致'))
    const draft = parseDraft(parseProductionModelJsonObjectV1(model.output, 'text-open-world-presentation-profile'))
    const artifact = await createArtifact({ context, draft, createdAt: integer(now(), 'createdAt', 0, Number.MAX_SAFE_INTEGER) })
    await validateTextOpenWorldPresentationProfileV1({ artifact, context })
    const result: ProductProductionTaskExecutionResultV1 = {
      artifacts: [{
        artifactKey: 'text-open-world.presentation-profile', kind: 'text-open-world.presentation-profile', payload: artifact,
        quality: { consumerSlotCount: artifact.consumerSlots.length, textFallbackReady: true, interactionModesFrozen: true },
        rights: { sourceLedgerHash: context.gameBrief.source.sourceLedgerHash },
      }],
      usage: {
        modelCalls: 1, inputTokens: model.usage?.inputTokens ?? estimateTokens(prompt.system + prompt.user + execution.contextText),
        outputTokens: model.usage?.outputTokens ?? estimateTokens(model.output), mediaCalls: 0, costUsd: null,
        durationMs: Math.max(0, Math.round(performance.now() - started)), storageBytes: 0,
      },
      passedGateIds: [...execution.task.acceptanceGateIds],
    }
    return result
  }
}
