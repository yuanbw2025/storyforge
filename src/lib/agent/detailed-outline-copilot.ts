import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { detailGenerationTranslatorV1 } from '../../i18n/detail-generation-source'
import type { DetailSceneInstructionsV1 } from '../../i18n/detail-generation'
import type { DetailedOutline, DetailedScene, EmotionArc, ScenePace } from '../types'
import { DETAILED_SCENE_TASK_FIELDS, parseDetailedSceneTaskFieldsV1, type DetailedSceneTaskV1 } from '../types/detailed-outline'
import { normalizeParsedScenes } from '../ai/adapters/detail-scene-adapter'
import { estimateTokens } from '../ai/context-budget'
import { computeKnownCostUsd } from '../ai/usage-log'
import {
  parseCreativeArtifactV1,
  type CreativeArtifactV1,
  type CreativeQualityModeV1,
} from './creative-reliability'
import { createCreativeIssueV1 } from './creative-execution'
import type { NarrativeBriefV1 } from './narrative-brief'
import { hashCanonicalValue } from './run/hash'
import { parseStructuredOutputV1 } from './structured-output-pipeline'

const VALID_PACES: readonly ScenePace[] = ['slow', 'medium', 'fast', 'climax']
const VALID_EMOTION_ARCS: readonly EmotionArc[] = ['rising', 'falling', 'flat', 'wave', 'climax']
const ENHANCED_KEYS = [
  'openingHook',
  'endingCliffhanger',
  'sceneLocation',
  'emotionArc',
  'appearingCharacterIds',
  'foreshadowIds',
  'prohibitions',
  'scenes',
] as const
const SCENE_KEYS = [
  'action',
  'sceneId',
  'title',
  'summary',
  'location',
  'conflict',
  'pace',
  'estimatedWords',
  'characterIds',
  'notes',
  ...DETAILED_SCENE_TASK_FIELDS.map(({ key }) => key),
] as const

const SCENE_ACTIONS = ['retain', 'modify', 'add', 'delete'] as const
type DetailedSceneActionV1 = typeof SCENE_ACTIONS[number]
export type DetailedScenePlanModeV1 = 'replace' | 'merge-proposal'

export type DetailedOutlineCopilotOperationV1 = 'scenes' | 'enhanced'

export interface DetailedOutlineCopilotDraftV1 {
  openingHook?: string
  endingCliffhanger?: string
  sceneLocation?: string
  emotionArc?: EmotionArc
  appearingCharacterIds?: number[]
  foreshadowIds?: number[]
  prohibitions?: string[]
  scenePlanMode: DetailedScenePlanModeV1
  scenes: Array<DetailedSceneTaskV1 & {
    action: DetailedSceneActionV1
    sceneId?: string
    title?: string
    summary?: string
    location?: string
    conflict?: string
    pace?: ScenePace
    estimatedWords?: number
    characterIds?: number[]
    notes?: string
  }>
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_b44b6948933528cebec6ee56", `细纲候选协议错误：${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function exactKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  required: readonly string[],
  label: string | SfProjectCopyFragment,
): void {
  const actual = Object.keys(value)
  const unknown = actual.find(key => !allowed.includes(key))
  if (unknown) fail(((sfDetailP0,sfDetailP1)=>new SfProjectCopyText("/source_ca6760f3e2c1af08ad4868eb",`${sfDetailP0}包含未声明字段 ${sfDetailP1}`,{p0:sfDetailP0,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(unknown)))
  const missing = required.find(key => !Object.prototype.hasOwnProperty.call(value, key))
  if (missing) fail(((sfDetailP02,sfDetailP12)=>new SfProjectCopyText("/source_1e80055c8c383d36e45f47ee",`${sfDetailP02}缺少字段 ${sfDetailP12}`,{p0:sfDetailP02,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(missing)))
}

function text(value: unknown, label: string | SfProjectCopyFragment, _max = 20_000): string {
  if (typeof value !== 'string') fail(((sfDetailP03)=>new SfProjectCopyText("/source_47edcf96ab73df997871897d",`${sfDetailP03}必须是文本`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const result = value.trim()
  return result
}

function integerIds(value: unknown, label: string | SfProjectCopyFragment): number[] {
  if (!Array.isArray(value)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_30d1754656b48c824c24af13",`${sfDetailP04}必须是整数数组`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  const ids = value.map((item, index) => {
    if (!Number.isInteger(item) || (item as number) < 1) fail(((sfDetailP05,sfDetailP13)=>new SfProjectCopyText("/source_c34ed3ad595007af944d90bf",`${sfDetailP05}[${sfDetailP13}] 必须是正整数`,{p0:sfDetailP05,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(index)))
    return item as number
  })
  if (ids.length > 100) fail(((sfDetailP06)=>new SfProjectCopyText("/source_8a8aa1a522f0a82a8f402142",`${sfDetailP06}不能超过 100 项`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  if (new Set(ids).size !== ids.length) fail(((sfDetailP07)=>new SfProjectCopyText("/source_0d4a79a61e5a71db99464fac",`${sfDetailP07}不能包含重复 ID`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return ids
}

function stringList(value: unknown, label: string | SfProjectCopyFragment): string[] {
  if (!Array.isArray(value)) fail(((sfDetailP08)=>new SfProjectCopyText("/source_6f52a66e8886f5d3b0abe695",`${sfDetailP08}必须是文本数组`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  if (value.length > 40) fail(((sfDetailP09)=>new SfProjectCopyText("/source_55222224797367434052adc3",`${sfDetailP09}不能超过 40 项`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  const items = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 1_000))
  if (items.some(item => !item)) fail(((sfDetailP010)=>new SfProjectCopyText("/source_b7c09e257ddcb2514a020340",`${sfDetailP010}不能包含空文本`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  if (new Set(items).size !== items.length) fail(((sfDetailP011)=>new SfProjectCopyText("/source_12dad282e7cebe399c036fc2",`${sfDetailP011}不能包含重复项`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  return items
}

function parseScenePlanMode(value: unknown): DetailedScenePlanModeV1 {
  if (value === undefined) return 'replace'
  if (value !== 'replace' && value !== 'merge-proposal') fail(new SfProjectCopyText("/source_fee9a8d8eb59d50a794547e2",'scenePlanMode 必须是 replace 或 merge-proposal'))
  return value
}

function parseScenes(value: unknown): DetailedOutlineCopilotDraftV1['scenes'] {
  if (!Array.isArray(value)) fail(new SfProjectCopyText("/source_dd888ed43fd4716c4d837155",'scenes 必须是数组'))
  if (value.length < 1 || value.length > 12) fail(new SfProjectCopyText("/source_10120edc5dd90c76fd22fae0",'scenes 数量必须在 1 到 12 之间'))
  return value.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) fail(((sfDetailP012)=>new SfProjectCopyText("/source_ce351fb1782e81b3c4c236ee",`scenes[${sfDetailP012}] 必须是对象`,{p0:sfDetailP012}))(sfCopyParameter(index)))
    const scene = item as Record<string, unknown>
    exactKeys(scene, SCENE_KEYS, [], `scenes[${index}]`)
    const actionValue = scene.action === undefined ? 'add' : scene.action
    if (!SCENE_ACTIONS.includes(actionValue as DetailedSceneActionV1)) fail(((sfDetailP013)=>new SfProjectCopyText("/source_b4ac6b33bc8f41fadfcb5307",`scenes[${sfDetailP013}].action 不在允许范围`,{p0:sfDetailP013}))(sfCopyParameter(index)))
    const action = actionValue as DetailedSceneActionV1
    const sceneId = scene.sceneId === undefined ? undefined : text(scene.sceneId, `scenes[${index}].sceneId`, 200)
    if ((action === 'retain' || action === 'modify' || action === 'delete') && !sceneId) {
      fail(((sfDetailP014,sfDetailP14)=>new SfProjectCopyText("/source_edceac75513c5ba663f32e00",`scenes[${sfDetailP014}] 的 ${sfDetailP14} 动作必须声明 sceneId`,{p0:sfDetailP014,p1:sfDetailP14}))(sfCopyParameter(index),sfCopyParameter(action)))
    }
    if (action === 'add' && sceneId) fail(((sfDetailP015)=>new SfProjectCopyText("/source_2e02224013488a8ea5d7bbb8",`scenes[${sfDetailP015}] 的 add 动作不得伪造 sceneId`,{p0:sfDetailP015}))(sfCopyParameter(index)))
    if (action === 'retain' || action === 'delete') return { action, sceneId }
    exactKeys(
      scene,
      SCENE_KEYS,
      ['title', 'summary', 'location', 'conflict', 'pace', 'estimatedWords'],
      `scenes[${index}]`,
    )
    const title = text(scene.title, `scenes[${index}].title`, 500)
    const summary = text(scene.summary, `scenes[${index}].summary`, 4_000)
    const location = text(scene.location, `scenes[${index}].location`, 1_000)
    const conflict = text(scene.conflict, `scenes[${index}].conflict`, 2_000)
    if (!title || !summary) fail(((sfDetailP016)=>new SfProjectCopyText("/source_8041f29e9808be7cf43f638f",`scenes[${sfDetailP016}] 的 title、summary 不能为空；冲突允许留白`,{p0:sfDetailP016}))(sfCopyParameter(index)))
    if (!VALID_PACES.includes(scene.pace as ScenePace)) fail(((sfDetailP017)=>new SfProjectCopyText("/source_6664fdd58ead1a25d874d166",`scenes[${sfDetailP017}].pace 不在允许范围`,{p0:sfDetailP017}))(sfCopyParameter(index)))
    if (!Number.isInteger(scene.estimatedWords) || (scene.estimatedWords as number) < 0 || (scene.estimatedWords as number) > 100_000) {
      fail(((sfDetailP018)=>new SfProjectCopyText("/source_d2d7648161ab3a1b5f7aa14f",`scenes[${sfDetailP018}].estimatedWords 必须是 0 到 100000 的整数`,{p0:sfDetailP018}))(sfCopyParameter(index)))
    }
    return {
      action,
      ...(sceneId ? { sceneId } : {}),
      title,
      summary,
      location,
      conflict,
      pace: scene.pace as ScenePace,
      estimatedWords: scene.estimatedWords as number,
      ...(scene.characterIds === undefined ? {} : { characterIds: integerIds(scene.characterIds, `scenes[${index}].characterIds`) }),
      ...(scene.notes === undefined ? {} : { notes: text(scene.notes, `scenes[${index}].notes`, 8000) }),
      ...parseDetailedSceneTaskFieldsV1(scene),
    }
  })
}

export function parseDetailedOutlineCopilotDraftV1(
  raw: string,
  operation: DetailedOutlineCopilotOperationV1,
): DetailedOutlineCopilotDraftV1 {
  const required = operation === 'scenes'
    ? ['scenes']
    : [
        'openingHook',
        'endingCliffhanger',
        'sceneLocation',
        'emotionArc',
        'appearingCharacterIds',
        'foreshadowIds',
        'scenes',
      ]
  return parseStructuredOutputV1({
    raw,
    contract: {
      version: 1,
      schemaId: `detailed-outline-${operation}-candidate.v1`,
      target: operation === 'scenes' ? 'detailedOutlines.scenes' : 'detailedOutlines.enhanced',
      root: 'object',
      maxChars: 100_000,
      allowedRootFields: operation === 'scenes' ? ['scenePlanMode', 'scenes'] : ['scenePlanMode', ...ENHANCED_KEYS],
      requiredRootFields: required,
    },
    parse: parsed => {
      const value = parsed as Record<string, unknown>
      const scenePlanMode = parseScenePlanMode(value.scenePlanMode)
      if (operation === 'scenes') {
        exactKeys(value, ['scenePlanMode', 'scenes'], ['scenes'], new SfProjectCopyText("/source_33d50af6d609a488ff136833",'场景拆分候选'))
        return { scenePlanMode, scenes: parseScenes(value.scenes) }
      }
      exactKeys(value, ['scenePlanMode', ...ENHANCED_KEYS], required, new SfProjectCopyText("/source_6ab160b1525f37e25e67bfca",'增强细纲候选'))
      if (!VALID_EMOTION_ARCS.includes(value.emotionArc as EmotionArc)) fail(new SfProjectCopyText("/source_d9aedfefabe3302910442f4a",'emotionArc 不在允许范围'))
      return {
        scenePlanMode,
        openingHook: text(value.openingHook, 'openingHook'),
        endingCliffhanger: text(value.endingCliffhanger, 'endingCliffhanger'),
        sceneLocation: text(value.sceneLocation, 'sceneLocation'),
        emotionArc: value.emotionArc as EmotionArc,
        appearingCharacterIds: integerIds(value.appearingCharacterIds, 'appearingCharacterIds'),
        foreshadowIds: integerIds(value.foreshadowIds, 'foreshadowIds'),
        prohibitions: value.prohibitions === undefined ? [] : stringList(value.prohibitions, 'prohibitions'),
        scenes: parseScenes(value.scenes),
      }
    },
  })
}

function detailedOutlineArtifactBodyV1(input: {
  raw: string
  operation: DetailedOutlineCopilotOperationV1
  narrativeBrief: NarrativeBriefV1
}) {
  try {
    const output = parseDetailedOutlineCopilotDraftV1(input.raw, input.operation)
    return {
      status: 'ready' as const,
      validFragments: output.scenes.map((scene, index) => ({
        version: 1 as const,
        id: `detailed-outline:scene:${index}`,
        path: `$.scenes[${index}]`,
        text: JSON.stringify(scene, null, 2),
        status: 'valid' as const,
        issueCodes: [],
      })),
      rejectedFragments: [],
      issues: [],
      assumptions: input.narrativeBrief.assumptions,
    }
  } catch (error) {
    const issue = createCreativeIssueV1({
      code: 'detailed-outline-response-invalid',
      path: '$',
      message: error instanceof Error ? error.message : getProjectCopy().text('/source_620250e2942e6e8b58b549de'),
      action: 'edit',
    })
    return {
      status: 'manual-repair' as const,
      validFragments: [],
      rejectedFragments: [{
        version: 1 as const,
        id: 'detailed-outline:response',
        path: '$',
        text: input.raw.slice(0, 40_000),
        status: 'rejected' as const,
        issueCodes: [issue.code],
      }],
      issues: [issue],
      assumptions: input.narrativeBrief.assumptions,
    }
  }
}

export async function createDetailedOutlineCreativeArtifactV1(input: {
  raw: string
  operation: DetailedOutlineCopilotOperationV1
  narrativeBrief: NarrativeBriefV1
  qualityMode: CreativeQualityModeV1
  modelIdentity: { provider: string; model: string }
  inputText: string
  durationMs: number
  usage?: { inputTokens: number; outputTokens: number; totalTokens: number }
}): Promise<CreativeArtifactV1> {
  const body = detailedOutlineArtifactBodyV1(input)
  const inputTokens = input.usage?.inputTokens ?? estimateTokens(input.inputText)
  const outputTokens = input.usage?.outputTokens ?? estimateTokens(input.raw)
  return parseCreativeArtifactV1({
    version: 1,
    policyVersion: 'creative-reliability-v1',
    ...body,
    qualityMode: input.qualityMode,
    originalText: input.raw,
    editableText: input.raw,
    canonEvidenceRefs: [],
    callEvidence: [{
      version: 1,
      callIndex: 1,
      purpose: 'generate',
      status: 'succeeded',
      provider: input.modelIdentity.provider,
      model: input.modelIdentity.model,
      usageSource: input.usage ? 'provider' : 'estimated',
      inputTokens,
      outputTokens,
      totalTokens: input.usage?.totalTokens ?? inputTokens + outputTokens,
      latencyMs: input.durationMs,
      estimatedCostUsd: computeKnownCostUsd(input.modelIdentity.model, inputTokens, outputTokens),
      outputHash: await hashCanonicalValue(input.raw),
    }],
    repair: null,
  })
}

export function revalidateDetailedOutlineCreativeDraftV1(input: {
  raw: string
  operation: DetailedOutlineCopilotOperationV1
  narrativeBrief: NarrativeBriefV1
  previousArtifact: CreativeArtifactV1
}): CreativeArtifactV1 {
  return parseCreativeArtifactV1({
    ...input.previousArtifact,
    ...detailedOutlineArtifactBodyV1(input),
    editableText: input.raw,
  })
}

function filterIds(ids: number[], validIds: ReadonlySet<number>): number[] {
  return ids.filter(id => validIds.has(id))
}

function sceneContent(
  operation: DetailedOutlineCopilotDraftV1['scenes'][number],
  validCharacterIds: ReadonlySet<number>,
): Omit<DetailedScene, 'sceneId'> {
  if (operation.action !== 'add' && operation.action !== 'modify') {
    fail(((sfDetailP019)=>new SfProjectCopyText("/source_7c29002efa56711503596f85",`${sfDetailP019} 场景没有可写正文`,{p0:sfDetailP019}))(sfCopyParameter(operation.action)))
  }
  const normalized = normalizeParsedScenes([{
    title: operation.title ?? '',
    summary: operation.summary ?? '',
    location: operation.location ?? '',
    conflict: operation.conflict ?? '',
    pace: operation.pace ?? 'medium',
    estimatedWords: operation.estimatedWords ?? 0,
    characterIds: operation.characterIds ?? [],
    notes: operation.notes,
    ...parseDetailedSceneTaskFieldsV1(operation as unknown as Record<string, unknown>),
  }], ids => filterIds(ids, validCharacterIds))[0]
  if (!normalized) fail(new SfProjectCopyText("/source_285a4f7e8c4c0b31fa2a8228",'场景正文无法归一化'))
  const { sceneId: _sceneId, ...content } = normalized
  return content
}

function mergeDetailedScenesV1(input: {
  planMode: DetailedScenePlanModeV1
  operations: DetailedOutlineCopilotDraftV1['scenes']
  currentScenes: readonly DetailedScene[]
  validCharacterIds: ReadonlySet<number>
}): DetailedScene[] {
  if (!input.currentScenes.length) {
    if (input.planMode !== 'replace') fail(new SfProjectCopyText("/source_f09a5efe2e2c688c3c38ee5e",'空细纲首次生成必须声明 scenePlanMode=replace'))
    if (input.operations.some(operation => operation.action !== 'add')) fail(new SfProjectCopyText("/source_956d3a3721a05be940715f12",'首次生成只能声明 add 场景'))
    return normalizeParsedScenes(input.operations.map(operation => ({
      title: operation.title ?? '',
      summary: operation.summary ?? '',
      location: operation.location ?? '',
      conflict: operation.conflict ?? '',
      pace: operation.pace ?? 'medium',
      estimatedWords: operation.estimatedWords ?? 0,
      characterIds: operation.characterIds ?? [],
      notes: operation.notes,
      ...parseDetailedSceneTaskFieldsV1(operation as unknown as Record<string, unknown>),
    })), ids => filterIds(ids, input.validCharacterIds))
  }
  if (input.planMode !== 'merge-proposal') {
    fail(new SfProjectCopyText("/source_f4a670846ea9e821ddb84d55",'已有场景时必须声明 scenePlanMode=merge-proposal，禁止无条件追加或覆盖'))
  }
  const byId = new Map(input.currentScenes.map(scene => [scene.sceneId, scene]))
  if (byId.size !== input.currentScenes.length || byId.has('')) fail(new SfProjectCopyText("/source_bd9cd48b5509864bf3ba69a0",'已有场景缺少唯一稳定 sceneId'))
  const decisions = new Map<string, DetailedOutlineCopilotDraftV1['scenes'][number]>()
  const additions: DetailedScene[] = []
  for (const operation of input.operations) {
    if (operation.action === 'add') {
      const normalized = normalizeParsedScenes([{
        title: operation.title ?? '', summary: operation.summary ?? '', location: operation.location ?? '',
        conflict: operation.conflict ?? '', pace: operation.pace ?? 'medium',
        estimatedWords: operation.estimatedWords ?? 0, characterIds: operation.characterIds ?? [],
        notes: operation.notes,
        ...parseDetailedSceneTaskFieldsV1(operation as unknown as Record<string, unknown>),
      }], ids => filterIds(ids, input.validCharacterIds))[0]
      if (!normalized) fail(new SfProjectCopyText("/source_49e517bf72361e7333803afd",'新增场景无法归一化'))
      additions.push(normalized)
      continue
    }
    const sceneId = operation.sceneId!
    if (!byId.has(sceneId)) fail(((sfDetailP020)=>new SfProjectCopyText("/source_78ca864058c3ef4527d58849",`模型返回未知 sceneId ${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(sceneId)))
    if (decisions.has(sceneId)) fail(((sfDetailP021)=>new SfProjectCopyText("/source_122d1d2caf462c4a2df996b2",`sceneId ${sfDetailP021} 被重复声明`,{p0:sfDetailP021}))(sfCopyParameter(sceneId)))
    decisions.set(sceneId, operation)
  }
  const missing = input.currentScenes.find(scene => !decisions.has(scene.sceneId))
  if (missing) fail(((sfDetailP022)=>new SfProjectCopyText("/source_79f312322de554314ef61f7b",`已有场景 ${sfDetailP022} 未声明保留、修改或删除`,{p0:sfDetailP022}))(sfCopyParameter(missing.sceneId)))
  const merged = input.currentScenes.flatMap(scene => {
    const decision = decisions.get(scene.sceneId)!
    if (decision.action === 'delete') return []
    if (decision.action === 'retain') return [{ ...scene }]
    return [{ ...scene, ...sceneContent(decision, input.validCharacterIds), sceneId: scene.sceneId,
      ...(decision.notes === undefined ? { notes: scene.notes } : {}),
      ...(decision.characterIds === undefined ? { characterIds: scene.characterIds } : {}),
    }]
  }).concat(additions)
  const signatures = merged.map(scene => [scene.title, scene.summary, scene.location, scene.conflict]
    .map(value => value.trim().toLocaleLowerCase()).join('\u0000'))
  if (new Set(signatures).size !== signatures.length) fail(new SfProjectCopyText("/source_99bd5d8bade369d64ef6a984",'合并结果包含重复场景'))
  return merged
}

export function buildDetailedOutlineSceneMergeGuidanceV1(
  currentScenes: readonly DetailedScene[],
  instructions?: Pick<DetailSceneInstructionsV1, 'locale' | 'messages'>,
): string {
  const t = detailGenerationTranslatorV1(instructions?.locale ?? 'zh-CN', instructions?.messages)
  if (!currentScenes.length) return t('mergeEmpty')
  return [t('mergeExisting'), t('mergeActions'), t('mergeFields'), t('mergeOptional'),
    t('mergeOriginal', { scenes: JSON.stringify(currentScenes) }),
  ].join('\n')
}

export function buildDetailedOutlineCopilotPatchV1(input: {
  raw: string
  operation: DetailedOutlineCopilotOperationV1
  currentScenes: readonly DetailedScene[]
  chapterSummary: string
  validCharacterIds: ReadonlySet<number>
  validForeshadowIds: ReadonlySet<number>
}): Partial<DetailedOutline> {
  const draft = parseDetailedOutlineCopilotDraftV1(input.raw, input.operation)
  const scenes = mergeDetailedScenesV1({
    planMode: draft.scenePlanMode,
    operations: draft.scenes,
    currentScenes: input.currentScenes,
    validCharacterIds: input.validCharacterIds,
  })
  if (input.operation === 'scenes') {
    return {
      scenes,
      lastUsedSummary: input.chapterSummary,
    }
  }
  return {
    openingHook: draft.openingHook ?? '',
    endingCliffhanger: draft.endingCliffhanger ?? '',
    sceneLocation: draft.sceneLocation ?? '',
    emotionArc: draft.emotionArc,
    appearingCharacterIds: filterIds(draft.appearingCharacterIds ?? [], input.validCharacterIds),
    foreshadowIds: filterIds(draft.foreshadowIds ?? [], input.validForeshadowIds),
    prohibitions: draft.prohibitions ?? [],
    scenes,
    lastUsedSummary: input.chapterSummary,
  }
}

export function detailedOutlinePostStateMatchesPatchV1(
  value: unknown,
  outlineNodeId: number,
  patch: Partial<DetailedOutline>,
): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  if (record.outlineNodeId !== outlineNodeId) return false
  return Object.entries(patch).every(([key, expected]) => (
    JSON.stringify(record[key]) === JSON.stringify(expected)
  ))
}
