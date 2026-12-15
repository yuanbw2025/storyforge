import type { LangCode } from '../../i18n/catalog'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertTextOpenWorldSessionNewWorkV1 } from './source-admission'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import {
  createAgentRunCheckpointV1,
  readLatestVerifiedAgentRunCheckpointV1,
} from '../agent/run/checkpoint'
import {
  appendAgentRunEventV1,
  appendRuntimeCandidateAdoptedV1,
  createAgentRunV1,
  readInstanceAgentRunV1,
  type AgentRunSnapshotV1,
} from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { createVerificationReceiptV1 } from '../agent/run/verification-receipt'
import {
  assertOpenWorldRuntimeHarnessFreshV1,
  captureOpenWorldRuntimeHarnessBoundaryV1,
} from '../agent/run/runtime-scope'
import {
  finalizeContextGatewayAttemptEvidenceV1,
  recordContextGatewayPreflightEvidenceV1,
} from '../context-gateway/attempt-evidence'
import { db } from '../db/schema'
import type {
  AIConfig,
  ChatMessage,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldRuntimePackageV1,
  TextOpenWorldSessionProjectionV1,
  WorkspaceScope,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'
import {
  createTextOpenWorldRuntimeAIRunContractV1,
  TEXT_OPEN_WORLD_RUNTIME_AI_VERIFIER_SET_V1,
} from './runtime-ai-contract'
import {
  createTextOpenWorldRuntimeAIContextBaseManifestV2,
  prepareTextOpenWorldRuntimeAIContextV1,
} from './runtime-ai-context'
import { executeTextOpenWorldRuntimeAISkillV1 } from './runtime-ai-execution'
import { readProductRuntimeState } from './runtime-api'
import { verifyTextOpenWorldVNextSessionBindingV1 } from './session-binding'
import { parseTextOpenWorldSessionProjectionV1 } from './session-projection'

export const TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1 = 'text-open-world-runtime-ai:quest-packaging' as const

type RunAI = (messages: ChatMessage[], signal?: AbortSignal) => Promise<string>

export interface TextOpenWorldRuntimeQuestPackagingSlotV1 {
  version: 1
  questInstanceKey: string
  questDefinitionKey: string
  templateKey: string
  regionKey: string
  regionTitle: string
  currentLocationKey: string
  currentLocationTitle: string
  sourceContentHash: string
  selectedVariantTextKey: string | null
  templateFingerprint: string
  requiredReferencedKeys: string[]
  fallback: {
    source: 'frozen-release-variant' | 'frozen-quest-definition'
    title: string
    description: string
  }
  generation: {
    available: boolean
    reason: 'current-issuance-region' | 'left-issuance-region'
  }
}

export interface TextOpenWorldRuntimeQuestPackagingPresentationV1 {
  version: 1
  source: 'ai-candidate'
  status: 'generated'
  questInstanceKey: string
  questDefinitionKey: string
  templateKey: string
  regionKey: string
  title: string
  summary: string
  introText: string
  objectiveText: string
  resolutionText: string
  variantFingerprint: string
  referencedKeys: string[]
  baseSequence: number
  candidateHash: string
  contextManifestHash: string
  runId: number
}

interface RuntimeQuestPackagingDraftV1 {
  kind: 'region-quest-packaging'
  templateKey: string
  regionKey: string
  title: string
  summary: string
  introText: string
  objectiveText: string
  resolutionText: string
  variantFingerprint: string
  referencedKeys: string[]
}

interface RuntimeQuestPackagingCandidateV1 extends RuntimeQuestPackagingDraftV1 {
  schema: 'storyforge.text-open-world.runtime-quest-packaging-candidate'
  version: 1
  portable: false
  runId: number
  productRuntimeSessionId: number
  baseSequence: number
  stateHash: string
  visibilityHash: string
  releaseHash: string
  questInstanceKey: string
  questDefinitionKey: string
  sourceContentHash: string
  selectedVariantTextKey: string | null
  contextManifestHash: string
  candidateHash: string
}

interface RuntimeQuestPackagingSurfaceV1 {
  projection: TextOpenWorldSessionProjectionV1
  modules: TextOpenWorldParsedModulesV1
  slot: TextOpenWorldRuntimeQuestPackagingSlotV1
  forbiddenPhrases: string[]
  prebuiltVariantCopies: Set<string>
}

const STABLE_KEY = /^[A-Za-z][A-Za-z0-9._:-]{0,199}$/
const DISCLOSED_STATUSES = new Set([
  'revealed', 'accepted', 'active', 'suspended', 'completed', 'failed',
  'expired', 'abandoned', 'withdrawn',
])

function fail(code: string | SfProjectCopyFragment, message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_68ffd68ed5e2daa9e80117b3", `[text-open-world-runtime-quest-packaging:${sfErrorP0}] ${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(sfCopyParameter(code), sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('schema', ((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exact(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail('schema', ((sfDetailP02)=>new SfProjectCopyText("/source_796063870bb67365548d1676",`${sfDetailP02}字段不在允许闭集`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string {
  if (typeof value !== 'string') fail('schema', ((sfDetailP03)=>new SfProjectCopyText("/source_b4ca52f044d53279bba2a7f2",`${sfDetailP03}必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const normalized = value.normalize('NFC').trim()
  if (!normalized || normalized.length > maximum) fail('schema', ((sfDetailP04,sfDetailP1)=>new SfProjectCopyText("/source_3a438de98f17e35a12e27336",`${sfDetailP04}必须为1到${sfDetailP1}字符`,{p0:sfDetailP04,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  return normalized
}

function stableKey(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string' || !STABLE_KEY.test(value)) fail('schema', ((sfDetailP05)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP05}无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value
}

function stableKeys(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail('schema', ((sfDetailP06,sfDetailP12)=>new SfProjectCopyText("/source_0304db48f782d874b2187b53",`${sfDetailP06}必须是最多${sfDetailP12}项数组`,{p0:sfDetailP06,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  const keys = value.map((item, index) => stableKey(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
  if (new Set(keys).size !== keys.length) fail('schema', ((sfDetailP07)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP07}不得重复`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return keys
}

function parseJson(output: string): Record<string, unknown> {
  let source = output.trim()
  const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  if (fenced) source = fenced[1]!
  try {
    return record(JSON.parse(source), new SfProjectCopyText("/source_0c72229b7db0e1a90413556b",'模型输出'))
  } catch (error) {
    if (error instanceof SyntaxError) fail('protocol', new SfProjectCopyText("/source_42fb0f3666edf47ae7d61ec2",'模型输出不是有效JSON'))
    throw error
  }
}

function parseDraft(output: string): RuntimeQuestPackagingDraftV1 {
  const source = parseJson(output)
  exact(source, [
    'kind', 'templateKey', 'regionKey', 'title', 'summary', 'introText',
    'objectiveText', 'resolutionText', 'variantFingerprint', 'referencedKeys',
  ], new SfProjectCopyText("/source_6d8b37e5d71e4e397b81a387",'地区任务包装候选'))
  if (source.kind !== 'region-quest-packaging') fail('schema', new SfProjectCopyText("/source_af78914b373d290f18a1b2b1",'kind无效'))
  return {
    kind: 'region-quest-packaging',
    templateKey: stableKey(source.templateKey, 'templateKey'),
    regionKey: stableKey(source.regionKey, 'regionKey'),
    title: text(source.title, 'title', 160),
    summary: text(source.summary, 'summary', 1_200),
    introText: text(source.introText, 'introText', 3_000),
    objectiveText: text(source.objectiveText, 'objectiveText', 1_000),
    resolutionText: text(source.resolutionText, 'resolutionText', 3_000),
    variantFingerprint: stableKey(source.variantFingerprint, 'variantFingerprint'),
    referencedKeys: stableKeys(source.referencedKeys, 'referencedKeys', 48),
  }
}

function parsePersistedCandidate(value: unknown): RuntimeQuestPackagingCandidateV1 {
  const source = record(value, new SfProjectCopyText("/source_7b00da27ca44d5268dccfe08",'已保存任务包装候选'))
  exact(source, [
    'schema', 'version', 'portable', 'runId', 'productRuntimeSessionId', 'baseSequence',
    'stateHash', 'visibilityHash', 'releaseHash', 'questInstanceKey', 'questDefinitionKey',
    'sourceContentHash', 'selectedVariantTextKey', 'kind', 'templateKey', 'regionKey',
    'title', 'summary', 'introText', 'objectiveText', 'resolutionText', 'variantFingerprint',
    'referencedKeys', 'contextManifestHash', 'candidateHash',
  ], new SfProjectCopyText("/source_7b00da27ca44d5268dccfe08",'已保存任务包装候选'))
  if (source.schema !== 'storyforge.text-open-world.runtime-quest-packaging-candidate'
    || source.version !== 1 || source.portable !== false) fail('restore', new SfProjectCopyText("/source_3af962f61565c6375b0411db",'已保存候选身份无效'))
  for (const key of ['runId', 'productRuntimeSessionId'] as const) {
    if (!Number.isSafeInteger(source[key]) || Number(source[key]) < 1) fail('restore', ((sfDetailP08)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP08}无效`,{p0:sfDetailP08}))(sfCopyParameter(key)))
  }
  if (!Number.isSafeInteger(source.baseSequence) || Number(source.baseSequence) < 0) fail('restore', new SfProjectCopyText("/source_4543fdabb7641cef624bdab7",'baseSequence无效'))
  for (const key of ['stateHash', 'visibilityHash', 'releaseHash', 'sourceContentHash', 'contextManifestHash', 'candidateHash'] as const) {
    if (typeof source[key] !== 'string' || !/^[a-f0-9]{64}$/.test(source[key])) fail('restore', ((sfDetailP09)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP09}无效`,{p0:sfDetailP09}))(sfCopyParameter(key)))
  }
  if (source.selectedVariantTextKey !== null
    && (typeof source.selectedVariantTextKey !== 'string' || !STABLE_KEY.test(source.selectedVariantTextKey))) {
    fail('restore', new SfProjectCopyText("/source_632957d54f50b877fa582b0c",'selectedVariantTextKey无效'))
  }
  const draft = parseDraft(JSON.stringify({
    kind: source.kind,
    templateKey: source.templateKey,
    regionKey: source.regionKey,
    title: source.title,
    summary: source.summary,
    introText: source.introText,
    objectiveText: source.objectiveText,
    resolutionText: source.resolutionText,
    variantFingerprint: source.variantFingerprint,
    referencedKeys: source.referencedKeys,
  }))
  return {
    schema: 'storyforge.text-open-world.runtime-quest-packaging-candidate',
    version: 1,
    portable: false,
    runId: Number(source.runId),
    productRuntimeSessionId: Number(source.productRuntimeSessionId),
    baseSequence: Number(source.baseSequence),
    stateHash: source.stateHash as string,
    visibilityHash: source.visibilityHash as string,
    releaseHash: source.releaseHash as string,
    questInstanceKey: stableKey(source.questInstanceKey, 'questInstanceKey'),
    questDefinitionKey: stableKey(source.questDefinitionKey, 'questDefinitionKey'),
    sourceContentHash: source.sourceContentHash as string,
    selectedVariantTextKey: source.selectedVariantTextKey as string | null,
    ...draft,
    contextManifestHash: source.contextManifestHash as string,
    candidateHash: source.candidateHash as string,
  }
}

function presentationFromCandidate(
  candidate: RuntimeQuestPackagingCandidateV1,
): TextOpenWorldRuntimeQuestPackagingPresentationV1 {
  return {
    version: 1,
    source: 'ai-candidate',
    status: 'generated',
    questInstanceKey: candidate.questInstanceKey,
    questDefinitionKey: candidate.questDefinitionKey,
    templateKey: candidate.templateKey,
    regionKey: candidate.regionKey,
    title: candidate.title,
    summary: candidate.summary,
    introText: candidate.introText,
    objectiveText: candidate.objectiveText,
    resolutionText: candidate.resolutionText,
    variantFingerprint: candidate.variantFingerprint,
    referencedKeys: [...candidate.referencedKeys],
    baseSequence: candidate.baseSequence,
    candidateHash: candidate.candidateHash,
    contextManifestHash: candidate.contextManifestHash,
    runId: candidate.runId,
  }
}

function normalizedComparisonText(value: string): string {
  return value.normalize('NFC').toLocaleLowerCase('zh-CN').replace(/\s+/g, '')
}

function phraseLength(value: string): number {
  return Array.from(value.normalize('NFC').replace(/\s+/g, '')).length
}

function currentRegion(input: {
  modules: TextOpenWorldParsedModulesV1
  projection: TextOpenWorldSessionProjectionV1
}) {
  const location = input.modules.world.locations.find(item => item.key === input.projection.state.map.currentLocationKey)
    ?? fail('state', new SfProjectCopyText("/source_887b8efedceafd75a3f9e364",'当前地点不在冻结运行包中'))
  const region = input.modules.world.regions.find(item => item.key === location.regionKey)
    ?? fail('state', new SfProjectCopyText("/source_340e0e5db47d1cf781f00365",'当前地区不在冻结运行包中'))
  return { location, region }
}

/**
 * Resolves the exact Director-selected template slot for one already disclosed
 * quest instance. The model never chooses this relation and cannot widen it.
 */
export function projectTextOpenWorldRuntimeQuestPackagingSlotV1(input: {
  runtimePackage: TextOpenWorldRuntimePackageV1 | string | unknown
  projection: TextOpenWorldSessionProjectionV1
  questInstanceKey: string
}): TextOpenWorldRuntimeQuestPackagingSlotV1 | null {
  if (!STABLE_KEY.test(input.questInstanceKey)) fail('quest', new SfProjectCopyText("/source_f46c645d4d258003c13a8f71",'questInstanceKey无效'))
  const modules = parseTextOpenWorldModulesV1(input.runtimePackage)
  const instance = input.projection.state.quests.instancesByKey[input.questInstanceKey]
  if (!instance || instance.sourceKind !== 'director' || instance.offeredAtWorldMinute == null
    || !DISCLOSED_STATUSES.has(instance.status)) return null
  const definition = modules.quests.quests.find(item => item.key === instance.definitionKey)
  if (!definition || definition.type !== 'template' || definition.instantiationPolicy !== 'director') return null
  const historyRows = input.projection.state.director.history.filter(item => item.questInstanceKey === instance.instanceKey)
  if (historyRows.length !== 1) return null
  const history = historyRows[0]
  const templateKey = history.outcomeKind === 'template-quest'
    ? history.sourceKey
    : history.outcomeKind === 'random-event' && history.sourceKey
      ? modules.director.randomEvents.find(item => item.key === history.sourceKey)?.upgradeTemplateKey ?? null
      : null
  if (!templateKey) return null
  const template = modules.director.templates.find(item => item.key === templateKey)
  if (!template || template.questKey !== definition.key || !template.regionKeys.includes(history.regionKey)
    || history.fingerprint !== template.fingerprint
    || instance.createdAtWorldMinute !== history.worldMinute) {
    return null
  }
  const region = modules.world.regions.find(item => item.key === history.regionKey)
    ?? fail('quest', new SfProjectCopyText("/source_11b43e0058b3d8f9574607af",'发牌地区不在冻结运行包中'))
  const selectedVariant = history.variantTextKey == null
    ? null
    : modules.presentation.taskTextVariants.find(item => item.key === history.variantTextKey) ?? null
  if (history.variantTextKey != null
    && (!selectedVariant || selectedVariant.templateKey !== template.key || !template.variantTextKeys.includes(selectedVariant.key))) {
    return null
  }
  const current = currentRegion({ modules, projection: input.projection })
  const requiredReferencedKeys = [
    instance.instanceKey,
    definition.key,
    template.key,
    region.key,
    ...(selectedVariant ? [selectedVariant.key] : []),
  ].sort()
  return {
    version: 1,
    questInstanceKey: instance.instanceKey,
    questDefinitionKey: definition.key,
    templateKey: template.key,
    regionKey: region.key,
    regionTitle: region.title,
    currentLocationKey: current.location.key,
    currentLocationTitle: current.location.title,
    sourceContentHash: instance.sourceContentHash,
    selectedVariantTextKey: selectedVariant?.key ?? null,
    templateFingerprint: template.fingerprint,
    requiredReferencedKeys,
    fallback: selectedVariant ? {
      source: 'frozen-release-variant',
      title: selectedVariant.title,
      description: selectedVariant.description,
    } : {
      source: 'frozen-quest-definition',
      title: definition.title,
      description: definition.description,
    },
    generation: current.region.key === region.key
      ? { available: true, reason: 'current-issuance-region' }
      : { available: false, reason: 'left-issuance-region' },
  }
}

function forbiddenPhrases(input: {
  modules: TextOpenWorldParsedModulesV1
  projection: TextOpenWorldSessionProjectionV1
  slot: TextOpenWorldRuntimeQuestPackagingSlotV1
}): string[] {
  const visibleKnowledge = new Set(Object.entries(input.projection.state.knowledge.visibilityByKey)
    .filter(([, visibility]) => visibility === 'known' || visibility === 'rumor')
    .map(([key]) => key))
  const selectedQuest = input.modules.quests.quests.find(item => item.key === input.slot.questDefinitionKey)!
  const selectedStageKeys = new Set(selectedQuest.stageKeys)
  const selectedObjectiveKeys = new Set(input.modules.quests.stages
    .filter(stage => selectedStageKeys.has(stage.key))
    .flatMap(stage => stage.objectiveKeys))
  return [
    ...input.modules.world.regions.filter(item => item.key !== input.slot.regionKey)
      .flatMap(item => [item.key, item.title, item.description]),
    ...input.modules.world.locations.filter(item => item.key !== input.slot.currentLocationKey)
      .flatMap(item => [item.key, item.title]),
    ...input.modules.quests.quests.filter(item => item.key !== input.slot.questDefinitionKey)
      .flatMap(item => [item.key, item.title, item.description]),
    ...input.modules.quests.stages.filter(item => selectedStageKeys.has(item.key))
      .flatMap(item => [item.key, item.title]),
    ...input.modules.quests.objectives.filter(item => selectedObjectiveKeys.has(item.key))
      .flatMap(item => [item.key, item.title]),
    ...input.modules.knowledge.entries.filter(item => !visibleKnowledge.has(item.key))
      .flatMap(item => [item.key, item.title, item.content]),
    ...input.modules.actors.actors.flatMap(item => [item.key, item.name]),
    ...input.modules.items.items.flatMap(item => [item.key, item.title]),
    ...input.modules.progression.skills.flatMap(item => [item.key, item.title]),
  ].filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
}

function prebuiltCopies(modules: TextOpenWorldParsedModulesV1, templateKey: string): Set<string> {
  return new Set(modules.presentation.taskTextVariants
    .filter(item => item.templateKey === templateKey)
    .map(item => normalizedComparisonText(`${item.title}\n${item.description}`)))
}

async function loadSurface(input: {
  scope: WorkspaceScope
  productRuntimeSessionId: number
  questInstanceKey: string
}): Promise<RuntimeQuestPackagingSurfaceV1> {
  const session = await db.productRuntimeSessions.get(input.productRuntimeSessionId)
  if (!session || session.projectId !== input.scope.projectId || session.worldId !== input.scope.worldId
    || session.workId !== input.scope.workId || session.kind !== 'text-open-world') {
    fail('scope', new SfProjectCopyText("/source_bcbec581cfc37d16e2f2abb2",'地区任务包装请求不属于当前文字开放世界实例'))
  }
  const [binding, state] = await Promise.all([
    verifyTextOpenWorldVNextSessionBindingV1(session),
    readProductRuntimeState(input.productRuntimeSessionId),
  ])
  const projection = parseTextOpenWorldSessionProjectionV1(state.textOpenWorld)
  const modules = parseTextOpenWorldModulesV1(binding.runtimePackage)
  const slot = projectTextOpenWorldRuntimeQuestPackagingSlotV1({
    runtimePackage: binding.runtimePackage,
    projection,
    questInstanceKey: input.questInstanceKey,
  }) ?? fail('quest', new SfProjectCopyText("/source_b5b50caeddbc056794d4bfb5",'所选任务不是当前已揭示的Director模板任务'))
  if (!slot.generation.available) fail('region', new SfProjectCopyText("/source_bfa5e59e77003300c7f0d6b3",'只能在任务正式发放的地区生成本次地区包装'))
  return {
    projection,
    modules,
    slot,
    forbiddenPhrases: forbiddenPhrases({ modules, projection, slot }),
    prebuiltVariantCopies: prebuiltCopies(modules, slot.templateKey),
  }
}

function validateAgainstSurface(
  draft: RuntimeQuestPackagingDraftV1,
  surface: RuntimeQuestPackagingSurfaceV1,
): void {
  const { slot } = surface
  if (draft.templateKey !== slot.templateKey || draft.regionKey !== slot.regionKey) {
    fail('slot', new SfProjectCopyText("/source_fdcd0a8c9fabb9a2fa14f282",'候选模板或地区不是代码选中的任务槽'))
  }
  if (draft.variantFingerprint !== slot.templateFingerprint) {
    fail('fingerprint', new SfProjectCopyText("/source_fe4b7dc3a780a0444882968b",'候选指纹必须逐字回显确定性模板指纹'))
  }
  if (draft.referencedKeys.length !== slot.requiredReferencedKeys.length
    || draft.referencedKeys.some((key, index) => key !== slot.requiredReferencedKeys[index])) {
    fail('reference', new SfProjectCopyText("/source_2204a464b21292c04449d68b",'候选必须逐项回显且只能回显代码冻结的任务包装引用'))
  }
  const prose = [draft.title, draft.summary, draft.introText, draft.objectiveText, draft.resolutionText].join('\n')
  if (/\d/.test(prose)) fail('numeric-claim', new SfProjectCopyText("/source_5c5ba29242f6976f73cb039e",'地区任务包装不得新增阿拉伯数字或数值规则'))
  if (surface.prebuiltVariantCopies.has(normalizedComparisonText(`${draft.title}\n${draft.summary}`))) {
    fail('duplicate', new SfProjectCopyText("/source_2fedd77657568f3f9bf4c073",'AI候选与发布时预制变体完全重复'))
  }
  const normalized = normalizedComparisonText(prose)
  for (const phrase of surface.forbiddenPhrases) {
    const minimum = STABLE_KEY.test(phrase) || phrase.includes('.') ? 8 : 4
    if (phraseLength(phrase) >= minimum && normalized.includes(normalizedComparisonText(phrase))) {
      fail('undisclosed-content', new SfProjectCopyText("/source_3e613fc29ce4afd6c3033899",'候选包含当前任务包装上下文未授权的冻结内容'))
    }
  }
}

function buildMessages(copy: ReturnType<typeof readPreparedProjectCopy>, surface: RuntimeQuestPackagingSurfaceV1, context: string): ChatMessage[] {
  const { slot } = surface
  return [{
    role: 'system',
    content: [
      copy.text('/source_50bf4de56011cbefaf4e8a58'),
      copy.text('/source_f3e3ecccbc504f62390114f1'),
      copy.text('/source_ca12fb54f021470a8787bea3'),
      copy.text('/source_0492c4b067865995d9a5dca5'),
      copy.text('/source_58a57fe2bf5dd538f7e70e3f'),
      copy.text('/source_a8bb4ad878837b6951f3ca60'),
      '{"kind":"region-quest-packaging","templateKey":"","regionKey":"","title":"","summary":"","introText":"","objectiveText":"","resolutionText":"","variantFingerprint":"","referencedKeys":[]}',
    ].join('\n'),
  }, {
    role: 'user',
    content: [
      copy.text('/source_fa227df89a154ab451377914', { p0: slot.questInstanceKey }),
      copy.text('/source_4e2ad21957abe7bf6a458322', { p0: slot.templateKey }),
      copy.text('/source_27c8f8389c5dbc5243c4ff51', { p0: slot.regionKey, p1: slot.regionTitle }),
      copy.text('/source_576d3999e7c54a6c32f9f721', { p0: slot.currentLocationKey, p1: slot.currentLocationTitle }),
      copy.text('/source_6bdd12cfa854ebd01822211c', { p0: JSON.stringify(slot.fallback) }),
      copy.text('/source_361079b664c4c0d5094a6f63', { p0: JSON.stringify(slot.requiredReferencedKeys) }),
      copy.text('/source_fda1b7a168c5e43acc41792c', { p0: slot.templateFingerprint }),
      copy.text('/source_e3207d4347841e5d3e4616cb'),
      context,
    ].join('\n'),
  }]
}

async function append(
  scope: WorkspaceScope,
  productRuntimeSessionId: number,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: unknown,
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    productRuntimeSessionId,
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
  } as Parameters<typeof appendAgentRunEventV1>[0])
}

/**
 * Restores the newest verified read-only package for each still-existing
 * Director quest. A moved or advanced Session may continue to display an
 * already accepted package, but a mismatched Release, instance binding,
 * checkpoint or candidate hash is ignored in favour of the frozen fallback.
 */
export async function readTextOpenWorldRuntimeQuestPackagingPresentationsV1(input: {
  scope: WorkspaceScope
  productRuntimeSessionId: number
  runId?: number
}): Promise<Record<string, TextOpenWorldRuntimeQuestPackagingPresentationV1>> {
  const session = await db.productRuntimeSessions.get(input.productRuntimeSessionId)
  if (!session || session.projectId !== input.scope.projectId || session.worldId !== input.scope.worldId
    || session.workId !== input.scope.workId || session.kind !== 'text-open-world') {
    fail('scope', new SfProjectCopyText("/source_ab268a6b383d67615c8db9ef",'任务包装恢复不属于当前文字开放世界实例'))
  }
  const [binding, state, rows] = await Promise.all([
    verifyTextOpenWorldVNextSessionBindingV1(session),
    readProductRuntimeState(input.productRuntimeSessionId),
    input.runId == null ? db.agentRuns.where('productRuntimeSessionId').equals(input.productRuntimeSessionId).toArray()
      : db.agentRuns.get(input.runId).then(row => row?.productRuntimeSessionId === input.productRuntimeSessionId ? [row] : []),
  ])
  const projection = parseTextOpenWorldSessionProjectionV1(state.textOpenWorld)
  const result: Record<string, TextOpenWorldRuntimeQuestPackagingPresentationV1> = {}
  const ordered = rows
    .filter(row => row.projectId === input.scope.projectId
      && row.status === 'completed'
      && row.id != null
      && row.contractJson.includes('prose.text-open-world-runtime-quest-packaging'))
    .sort((left, right) => right.updatedAt - left.updatedAt || right.id! - left.id!)
  for (const row of ordered) {
    try {
      const snapshot = await readInstanceAgentRunV1(input.scope, row.id!)
      if (snapshot.projection.state !== 'completed' || !snapshot.projection.terminalReceiptHash
        || snapshot.contract.version < 2
        || !snapshot.contract.executionBindings?.some(item => (
          item.stepId === TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1
          && item.skillId === 'prose.text-open-world-runtime-quest-packaging'
        ))) continue
      const verified = await readLatestVerifiedAgentRunCheckpointV1(input.scope, row.id!, { owner: 'instance' })
      if (!verified?.resumePayload) continue
      const candidate = parsePersistedCandidate(verified.resumePayload)
      if (result[candidate.questInstanceKey]
        || candidate.runId !== row.id
        || candidate.productRuntimeSessionId !== input.productRuntimeSessionId
        || candidate.releaseHash !== binding.formal.packageHash
        || candidate.baseSequence > projection.lastEventSequence) continue
      const slot = projectTextOpenWorldRuntimeQuestPackagingSlotV1({
        runtimePackage: binding.runtimePackage,
        projection,
        questInstanceKey: candidate.questInstanceKey,
      })
      if (!slot
        || candidate.questDefinitionKey !== slot.questDefinitionKey
        || candidate.templateKey !== slot.templateKey
        || candidate.regionKey !== slot.regionKey
        || candidate.sourceContentHash !== slot.sourceContentHash
        || candidate.selectedVariantTextKey !== slot.selectedVariantTextKey
        || candidate.variantFingerprint !== slot.templateFingerprint
        || candidate.referencedKeys.length !== slot.requiredReferencedKeys.length
        || candidate.referencedKeys.some((key, index) => key !== slot.requiredReferencedKeys[index])) continue
      const { candidateHash, contextManifestHash: _contextManifestHash, ...candidateBody } = candidate
      if (await hashCanonicalValue(candidateBody) !== candidateHash) continue
      result[candidate.questInstanceKey] = presentationFromCandidate(candidate)
    } catch {
      // A damaged or historical non-portable runtime candidate never blocks
      // the canonical quest log; the frozen Release presentation remains safe.
    }
  }
  return result
}

export async function generateTextOpenWorldRuntimeQuestPackagingV1(input: {
  locale?: LangCode
  scope: WorkspaceScope
  productRuntimeSessionId: number
  questInstanceKey: string
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  onRunCreated?: (runId: number) => void | Promise<void>
  assertBeforeModel?: (actual: AIConfig) => Promise<void>
}): Promise<TextOpenWorldRuntimeQuestPackagingPresentationV1> {
  input = { ...input, scope: structuredClone(input.scope), ...(input.aiConfig === undefined ? {} : { aiConfig: structuredClone(input.aiConfig) }) }
  const locale = input.locale ?? 'zh-CN'
  const copy = readPreparedProjectCopy(locale)
  await assertTextOpenWorldSessionNewWorkV1({ scope: input.scope, sessionId: input.productRuntimeSessionId, operation: copy.text('/source_696f953eeee2bf351003431c') })
  if (!input.runAI && !input.aiConfig) fail('provider', new SfProjectCopyText("/source_c34360aa3b13e5cabdcab889",'缺少AI配置'))
  const initialSurface = await loadSurface(input)
  const boundary = await captureOpenWorldRuntimeHarnessBoundaryV1({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
  })
  const runtime = boundary.scope.runtime ?? fail('scope', new SfProjectCopyText("/source_9d12cf7e7db99c29c5f5c321",'运行边界缺少runtime'))
  const objective = copy.text('/source_70500a9e2c08cab935c488b1', { p0: initialSurface.slot.templateKey, p1: initialSurface.slot.questInstanceKey })
  const contract = await createTextOpenWorldRuntimeAIRunContractV1({
    skillId: 'prose.text-open-world-runtime-quest-packaging',
    objective,
    scope: boundary.scope,
    runtimeBindingHash: boundary.boundaryHash,
  })
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    worldGroupId: boundary.scope.worldGroupId,
    productRuntimeSessionId: input.productRuntimeSessionId,
    contract,
  })
  await input.onRunCreated?.(snapshot.run.id)
  snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.scheduled', {
    stepId: TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1,
  })
  snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.started', {
    stepId: TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1,
    attempt: 1,
  })
  let providerResponseObserved = false
  try {
    const preparation = await prepareTextOpenWorldRuntimeAIContextV1({
      locale,
      scope: input.scope,
      contractScope: contract.scope,
      skillId: 'prose.text-open-world-runtime-quest-packaging',
      objective,
      targetQuestInstanceKey: initialSurface.slot.questInstanceKey,
      selectedTemplateKey: initialSurface.slot.templateKey,
      signal: input.signal,
    })
    const baseManifest = await createTextOpenWorldRuntimeAIContextBaseManifestV2({
      preparation,
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1,
      attempt: 1,
    })
    const messages = buildMessages(copy, initialSurface, preparation.execution.contextPacket.content)
    const preflight = await recordContextGatewayPreflightEvidenceV1({
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1,
      attempt: 1,
      contextPacket: preparation.execution.contextPacket,
      selector: preparation.execution.selector,
      renderedRequest: { messages },
      sourceSnapshots: preparation.execution.sourceSnapshots,
      toolTranscript: preparation.execution.toolTranscript,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = preflight.snapshot
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'model.requested', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1,
      attempt: 1,
      bindingHash: preflight.evidence.promptHash,
    })
    const executionBinding = contract.executionBindings.find(item => (
      item.stepId === TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1
    )) ?? fail('contract', new SfProjectCopyText("/source_541520f93cb0e602091c5e0a",'RunContract缺少quest-packaging执行绑定'))
    const output = input.runAI
      ? await input.runAI(messages, input.signal)
      : await executeTextOpenWorldRuntimeAISkillV1({
          scope: input.scope, productRuntimeSessionId: input.productRuntimeSessionId,
          skillId: 'prose.text-open-world-runtime-quest-packaging',
          executionBinding,
          messages,
          aiConfig: input.aiConfig!,
          projectId: input.scope.projectId,
          signal: input.signal,
          assertBeforeModel: input.assertBeforeModel && (async actual => {
            await assertOpenWorldRuntimeHarnessFreshV1({ scope: input.scope, contractScope: contract.scope })
            await input.assertBeforeModel!(actual)
          }),
        })
    providerResponseObserved = true
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'model.responded', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1,
      attempt: 1,
      outputHash: await sha256Text(output),
    })
    const draft = parseDraft(output)
    await assertOpenWorldRuntimeHarnessFreshV1({ scope: input.scope, contractScope: contract.scope })
    const surface = await loadSurface(input)
    validateAgainstSurface(draft, surface)
    const candidateWithoutManifest = {
      schema: 'storyforge.text-open-world.runtime-quest-packaging-candidate' as const,
      version: 1 as const,
      portable: false as const,
      runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId,
      baseSequence: runtime.baseSequence,
      stateHash: runtime.stateHash,
      visibilityHash: runtime.visibilityHash,
      releaseHash: runtime.releaseHash,
      questInstanceKey: surface.slot.questInstanceKey,
      questDefinitionKey: surface.slot.questDefinitionKey,
      sourceContentHash: surface.slot.sourceContentHash,
      selectedVariantTextKey: surface.slot.selectedVariantTextKey,
      ...draft,
    }
    const candidateHash = await hashCanonicalValue(candidateWithoutManifest)
    const finalized = await finalizeContextGatewayAttemptEvidenceV1({
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1,
      attempt: 1,
      baseManifest,
      preflight: preflight.evidence,
      selector: preparation.execution.selector,
      sufficiency: preparation.execution.sufficiency,
      retrievalTrace: preparation.execution.retrievalTrace,
      gatewayVersionHash: preparation.execution.contextPacket.gatewayVersionHash,
      policyHash: preparation.execution.session.policyHash,
      rawResponse: output,
      candidateHash,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = finalized.snapshot
    const candidate: RuntimeQuestPackagingCandidateV1 = {
      ...candidateWithoutManifest,
      contextManifestHash: finalized.manifest.manifestHash,
      candidateHash,
    }
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'candidate.persisted', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1,
      attempt: 1,
      candidateHash,
      requiresConfirmation: false,
    })
    const checkpoint = await createAgentRunCheckpointV1({
      scope: input.scope,
      runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId,
      resumePayload: candidate,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = checkpoint.snapshot
    const adoptionHash = await hashCanonicalValue({
      candidateHash,
      contextManifestHash: candidate.contextManifestHash,
      questInstanceKey: candidate.questInstanceKey,
      templateKey: candidate.templateKey,
      regionKey: candidate.regionKey,
      sourceContentHash: candidate.sourceContentHash,
      writeTargets: [],
    })
    snapshot = await appendRuntimeCandidateAdoptedV1({
      scope: input.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      payload: {
        stepId: TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1,
        candidateHash,
        adoptionHash,
        commandIds: [],
        baseSequence: candidate.baseSequence,
        resultingSequence: candidate.baseSequence,
      },
    })
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.succeeded', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1,
      attempt: 1,
      outputHash: adoptionHash,
    })
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'verification.started', {
      verifierSetVersion: TEXT_OPEN_WORLD_RUNTIME_AI_VERIFIER_SET_V1,
    })
    const receipt = await createVerificationReceiptV1({
      version: 1,
      runId: snapshot.run.id,
      generation: snapshot.projection.generation,
      contractHash: snapshot.run.contractHash,
      contextManifestHashes: [candidate.contextManifestHash],
      candidateHashes: [candidateHash],
      adoptionEventIds: [],
      postStateHash: candidate.stateHash,
      verifierSetVersion: TEXT_OPEN_WORLD_RUNTIME_AI_VERIFIER_SET_V1,
      criteria: [
        { id: 'runtime.schema', status: 'passed', evidenceRefs: [`candidate:${candidateHash}`] },
        { id: 'runtime.scope-fresh', status: 'passed', evidenceRefs: [`state:${candidate.stateHash}`] },
        {
          id: 'runtime.template-slot-exact', status: 'passed',
          evidenceRefs: [`quest-instance:${candidate.questInstanceKey}`, `template:${candidate.templateKey}`, `region:${candidate.regionKey}`],
        },
        {
          id: 'runtime.references-closed', status: 'passed',
          evidenceRefs: candidate.referencedKeys.map(key => `reference:${key}`),
        },
        { id: 'runtime.read-only', status: 'passed', evidenceRefs: ['write-targets:none'] },
        {
          id: 'runtime.fallback-declared', status: 'passed',
          evidenceRefs: [`fallback:${surface.slot.fallback.source}:${surface.slot.selectedVariantTextKey ?? candidate.questDefinitionKey}`],
        },
      ],
      acceptedAt: Date.now(),
    })
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'verification.accepted', {
      receiptHash: receipt.receiptHash,
    })
    return presentationFromCandidate(candidate)
  } catch (error) {
    const { failTextOpenWorldRuntimeAIRunV1 } = await import('./runtime-ai-resilience')
    throw await failTextOpenWorldRuntimeAIRunV1({
      scope: input.scope,
      productRuntimeSessionId: input.productRuntimeSessionId,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1,
      error,
      signal: input.signal,
      providerResponseObserved,
    })
  }
}
