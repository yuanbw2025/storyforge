import { creativeIssueSummary } from '../../i18n/creative-issues'
import { ProjectCopyDiagnosticError as LocalizedFailure, ProjectCopyText as FailureMessage } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertModelDispatchGuardV1, modelDispatchWasCancelledV1, ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import type { LangCode } from '../../i18n/catalog'
import { captureStoryArcInstructionLanguageV1, restoreStoryArcInstructionsV1, assertCurrentStoryArcInstructionLanguageV1, storyArcInputGuidanceV1, type StoryArcRenderedInstructionsV1 } from '../../i18n/story-arc-generation'
import { parseStoryArcInstructionLanguageV1, storyArcGenerationTranslatorV1, StoryArcInstructionErrorV1, STORY_ARC_NATIVE_KIND_PATTERNS_V1, type StoryArcInstructionLanguageV1 } from '../../i18n/story-arc-generation-source'
import type { Table, Transaction } from 'dexie'
import { buildCreativeCallEvidenceV1, checkCreativeRepairAdmissionV1, creativeRepairRefusalIssueV1 } from './creative-execution'
import { canonRowResourceKeysV1 } from '../context-gateway/canon-provider'
import { nanoid } from 'nanoid'
import { useAIConfigStore } from '../../stores/ai-config'
import { chat, resolveRequestConfig, type AICallMeta, type ChatResult } from '../ai/client'
import { supportsVerifiedJsonObjectResponseV1 } from '../ai/provider-capabilities'
import { db } from '../db/schema'
import type {
  GenerationGateIssue,
  GenerationNode,
  PreparedGenerationNode,
} from '../generation/generation-node'
import { prepareGenerationNode } from '../generation/generation-node'
import { adopt } from '../registry/adopt'
import { assembleContext } from '../registry/assemble-context'
import type { AdoptResult, AssembleContextResult } from '../registry/types'
import type { AIConfig, ChatMessage, StoryArc, StoryArcType, StoryCore, WorkspaceScope } from '../types'
import { inspectStages, parseStages, parseAuthorStoryStagesV1, stringifyStages, type StoryStage } from '../types/story-arc'
import type { StorylineCrossing, StorylineProgress } from '../types/storyline-progress'
import {
  readOwnedRows,
  readWorkContentRevisionRowsInTransactionV1,
  resolveReadScopeLike,
  resolveScope,
  scopeTransactionTables,
} from '../workspace/scope'
import {
  attachAgentContextInputStateV1,
  evidenceFromContextResult,
  resolveAgentContextPolicy,
  type AgentContextEvidence,
  type AgentContextProfile,
} from './context-policy'
import {
  createAgentContextCompressionSessionV1,
  type AgentContextCompressionRuntimeV1,
} from './context-compression'
import {
  buildAgentSkillInputGuidanceV1,
  resolveAgentSkillInputStateV1,
  resolveAgentSkillV1,
  type AgentSkillId,
} from './skill-registry'
import {
  parseCreativeArtifactV1,
  resolveCreativeQualityPolicyV1,
  type CreativeArtifactFragmentV1,
  type CreativeAssumptionV1,
  type CreativeArtifactIssueV1,
  type CreativeArtifactV1,
  type CreativeCallEvidenceV1,
  type CreativeQualityModeV1,
} from './creative-reliability'
import { normalizeCreativeJsonEnvelopeV1 } from './creative-json-normalizer'
import { parseStructuredOutputV1 } from './structured-output-pipeline'
import {
  buildNarrativeBriefV1,
  formatNarrativeBriefForPromptV1,
  mergeProvisionalAssumptionsV1,
  type NarrativeBriefV1,
} from './narrative-brief'
import { hashCanonicalValue } from './run/hash'
import type { AgentTeamBudgetTracker } from './team-budget'
import {
  executeContextGatewayV1,
  type ContextGatewayExecutionV1,
} from '../context-gateway/execution'
import { isContextGatewayRequiredForWriteTargetV1 } from '../context-gateway/skill-policy'
import {
  assembleContextGatewayPacketV1,
  contextGatewayInputStateSourceKeysV1,
  projectContextGatewayInputStateV1,
} from './context-gateway-input'
import {
  STORY_INTENT_FIELDS_V1,
  readStoryCoreIntentSnapshotV1,
  storyArcIntentProjectionMetadataV1,
  type StoryCoreIntentSnapshotV1,
} from '../storyline/intent-projection'
import { updateStoryArcStagesLifecycle } from '../storyline/lifecycle'
import { assertStoryArcStageEventCandidatesV1, formatStoryArcStageEventDraftV1, parseStoryArcStageEventDraftV1, readStoryArcStageEventTargetV1, storedStoryArcStageEventsV1, STORY_ARC_STAGE_EVENT_LIMITS_V1, type StoryArcStageEventRequestV1 } from './story-arc-stage-events'

export type StoryArcRequestKind = 'main' | 'sub' | 'mixed'
export const STORY_ARC_OPERATIONS_V1 = ['create', 'expand', 'rewrite', 'polish', 'replan'] as const
export type StoryArcOperationV1 = typeof STORY_ARC_OPERATIONS_V1[number]

export interface StoryArcMutationRequestV1 {
  operation: StoryArcOperationV1
  targetArcId?: number
  stageEvents?: StoryArcStageEventRequestV1
  instructionLanguage?: StoryArcInstructionLanguageV1
}

export interface StoryArcModelAuthorityV1 {
  config: AIConfig
  assertMayDispatch: () => Promise<void>
}

export interface StoryArcCopilotStageCandidate {
  /** ARC-1: retained/modified stages bind the stable Canon stage identity. New stages omit it. */
  stageId?: string
  title: string
  description: string
  keyEvents: string[]
  turningPoint?: string
  startVolume?: number
  endVolume?: number
}

export interface StoryArcCopilotCandidate {
  name: string
  type: StoryArcType
  description: string
  stages: StoryArcCopilotStageCandidate[]
}

export interface StoryArcCopilotSnapshot {
  serialized: string
  existingNames: string[]
  storyIntent: StoryCoreIntentSnapshotV1
  arcs?: Array<{
    id: number | null
    ragDocumentId?: string
    name: string
    type: StoryArcType
    description: string
    stages: string
    updatedAt: number
  }>
  progress?: Array<StorylineProgress & { ragDocumentId?: string }>
  crossings?: Array<StorylineCrossing & { ragDocumentId?: string }>
}

export interface StoryArcCopilotInput {
  projectId: number
  projectName: string
  scope?: WorkspaceScope
  worldGroupId: number | null
  authorRequest: string
  supplementalContext: string
  inputGuidance: string
  kind: StoryArcRequestKind
  mutation: StoryArcMutationRequestV1
  assembled: AssembleContextResult
  narrativeBrief: NarrativeBriefV1
  snapshot: StoryArcCopilotSnapshot
  config: AIConfig
  routingCategory: string
  generationOverrides?: { temperature?: number; maxTokens?: number }
  signal?: AbortSignal
  instructionResources?: StoryArcRenderedInstructionsV1
}

export interface PreparedStoryArcCopilot {
  node: GenerationNode<
    StoryArcCopilotInput,
    StoryArcCopilotCandidate[],
    { writtenCount: number; ids: number[] }
  >
  prepared: PreparedGenerationNode
  input: StoryArcCopilotInput
  contextSources: string[]
  contextEvidence: AgentContextEvidence
  snapshot: StoryArcCopilotSnapshot
  kind: StoryArcRequestKind
  mutation: StoryArcMutationRequestV1
  label: string
  modelIdentity: { provider: string; model: string }
  contextGatewayExecution?: ContextGatewayExecutionV1
  runRaw: (messages: ChatMessage[], result?: ChatResult, authorize?: (config: AIConfig) => Promise<void>) => Promise<StoryArcRawModelResultV1>
}

export interface StoryArcRawModelResultV1 {
  output: string
  usage?: { inputTokens: number; outputTokens: number; totalTokens: number }
  durationMs: number
  modelIdentity?: { provider: string; model: string }
}

export interface StoryArcCreativeRunResultV1 {
  output: StoryArcCopilotCandidate[]
  draft: string
  artifact: CreativeArtifactV1
}

interface StoryArcCopilotDependencies {
  runAI?: (messages: ChatMessage[]) => Promise<string>
  readCurrent?: () => Promise<StoryArcCopilotSnapshot>
  saveCandidates?: (
    candidates: StoryArcCopilotCandidate[],
  ) => Promise<{ writtenCount: number; ids: number[] }>
}

const MAX_CANDIDATE_CHARS = 120_000
const MAX_ARCS = 8
const MAX_NAME_CHARS = 120
const MAX_DESCRIPTION_CHARS = 2_000
const MAX_STAGE_TITLE_CHARS = 160
const MAX_STAGE_DESCRIPTION_CHARS = 2_000
const MAX_EVENT_CHARS = STORY_ARC_STAGE_EVENT_LIMITS_V1.eventChars
const MAX_KEY_EVENTS = 5

export class StoryArcCopilotStaleError extends LocalizedFailure {
  constructor() {
    super(new FailureMessage('/source_292daa525bc96ad0ca66de25', '故事线已在候选生成后发生变化。为避免覆盖或合并到错误版本，请重新生成候选。'))
    this.name = 'StoryArcCopilotStaleError'
  }
}

function normalizeIdentity(value: string): string {
  return value.normalize('NFKC').trim().toLocaleLowerCase('zh-CN')
}

async function snapshotOf(
  rows: Array<StoryArc & { ragDocumentId?: string }>,
  storyIntent: StoryCoreIntentSnapshotV1,
  progressRows: Array<StorylineProgress & { ragDocumentId?: string }>,
  crossingRows: Array<StorylineCrossing & { ragDocumentId?: string }>,
): Promise<StoryArcCopilotSnapshot> {
  if (rows.some(row => !inspectStages(row.stages).valid)) {
    throw new SfProjectCopyError("/source_75c89c28411a4770d2e17224", '故事线阶段数据格式异常，请先在故事线页面检查并修复，原始数据已保留。')
  }
  const ordered = rows
    .map(row => ({
      id: row.id ?? null,
      ...(row.ragDocumentId ? { ragDocumentId: row.ragDocumentId } : {}),
      name: row.name,
      type: row.type,
      description: row.description ?? '',
      stages: row.stages,
      updatedAt: row.updatedAt,
    }))
    .sort((left, right) => (left.id ?? 0) - (right.id ?? 0))
  const progress = [...progressRows].sort((left, right) => (left.id ?? 0) - (right.id ?? 0))
  const crossings = [...crossingRows].sort((left, right) => (left.id ?? 0) - (right.id ?? 0))
  return {
    serialized: JSON.stringify({ arcs: ordered, storyIntent, progress, crossings }),
    existingNames: ordered.map(row => normalizeIdentity(row.name)),
    storyIntent,
    arcs: ordered,
    progress,
    crossings,
  }
}

async function readSnapshot(
  projectId: number,
  scope?: WorkspaceScope,
): Promise<StoryArcCopilotSnapshot> {
  const resolved = scope ?? await resolveReadScopeLike(projectId)
  const [rows, storyIntent, progress, crossings] = await Promise.all([
    readOwnedRows<StoryArc & { ragDocumentId?: string }>(resolved, 'storyArcs', { owner: 'work' }),
    readStoryCoreIntentSnapshotV1(resolved),
    readOwnedRows<StorylineProgress & { ragDocumentId?: string }>(resolved, 'storylineProgress', { owner: 'work' }),
    readOwnedRows<StorylineCrossing & { ragDocumentId?: string }>(resolved, 'storylineCrossings', { owner: 'work' }),
  ])
  return snapshotOf(rows, storyIntent, progress, crossings)
}

async function readSnapshotForAtomicAdoption(
  scope: WorkspaceScope,
  expectedIntent: StoryCoreIntentSnapshotV1,
  transaction?: Transaction,
): Promise<StoryArcCopilotSnapshot> {
  const read = <T>(name: 'storyArcs' | 'storyCores' | 'storylineProgress' | 'storylineCrossings') => transaction
    ? readWorkContentRevisionRowsInTransactionV1<T>(transaction, scope, name, { owner: 'work' }) : readOwnedRows<T>(scope, name, { owner: 'work' })
  const [rows, storyCores, progress, crossings] = await Promise.all([
    read<StoryArc & { ragDocumentId?: string }>('storyArcs'), read<StoryCore>('storyCores'),
    read<StorylineProgress & { ragDocumentId?: string }>('storylineProgress'), read<StorylineCrossing & { ragDocumentId?: string }>('storylineCrossings'),
  ])
  const storyCore = storyCores.sort((left, right) => (right.updatedAt ?? 0) - (left.updatedAt ?? 0))[0] ?? null
  const currentIntentIdentity = {
    storyCoreId: storyCore?.id ?? null,
    ragDocumentId: storyCore?.ragDocumentId ?? null,
    revision: storyCore?.updatedAt ?? null,
    values: Object.fromEntries(STORY_INTENT_FIELDS_V1.map(field => [field, storyCore?.[field] ?? ''])),
  }
  const expectedIntentIdentity = {
    storyCoreId: expectedIntent.storyCoreId,
    ragDocumentId: expectedIntent.ragDocumentId,
    revision: expectedIntent.revision,
    values: expectedIntent.values,
  }
  if (JSON.stringify(currentIntentIdentity) !== JSON.stringify(expectedIntentIdentity)) {
    throw new StoryArcCopilotStaleError()
  }
  // The current identity and every hashed value are byte-equal to the frozen
  // candidate snapshot, so the already verified hash is safe to reuse here.
  // This avoids WebCrypto inside the IndexedDB write transaction.
  return snapshotOf(rows, expectedIntent, progress, crossings)
}

function assertAuthorRequest(value: string): string {
  const request = value.trim()
  if (request.length < 2) throw new SfProjectCopyError("/source_a840a63e5ea021fcb9baa5fe", '请至少输入 2 个字符的故事线要求。')
  return request
}

export function resolveStoryArcRequestKindV1(request: string, locale?: LangCode): StoryArcRequestKind {
  let hasMain: boolean, hasSub: boolean
  if (locale === undefined) {
    hasMain = /主线/.test(request)
    hasSub = /支线|复线/.test(request)
  } else {
    const text = request.replace(STORY_ARC_NATIVE_KIND_PATTERNS_V1.sourceFields, ' ')
    const denied = Object.entries(STORY_ARC_NATIVE_KIND_PATTERNS_V1).filter(([key]) => key.startsWith('denied')).map(([, pattern]) => pattern)
    let mentioned = false
    const affirmative = (pattern: RegExp) => Array.from(text.matchAll(new RegExp(pattern.source, pattern.flags + 'g'))).some(match => {
      mentioned = true
      return !denied.some(negative => negative.test(text.slice(0, match.index)))
    })
    hasMain = affirmative(STORY_ARC_NATIVE_KIND_PATTERNS_V1.main)
    hasSub = affirmative(STORY_ARC_NATIVE_KIND_PATTERNS_V1.sub)
    if (mentioned && !hasMain && !hasSub) throw new StoryArcInstructionErrorV1('errorRequest')
  }
  if (hasMain && hasSub) return 'mixed'
  if (hasSub) return 'sub'
  return 'main'
}

export function parseStoryArcMutationRequestV1(value: unknown): StoryArcMutationRequestV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new SfProjectCopyError("/source_ba508c9eaf4087f22dde3409", '故事线操作请求必须是对象。')
  }
  const source = value as Record<string, unknown>
  const unknown = Object.keys(source).filter(key => key !== 'operation' && key !== 'targetArcId' && key !== 'stageEvents' && key !== 'instructionLanguage')
  if (unknown.length) throw ((sfErrorP018) => new SfProjectCopyError("/source_1d8caf6318c6b453abb70512", `故事线操作请求包含未知字段：${sfErrorP018}。`, {p0: sfErrorP018}))(`${(unknown.join('、'))}`)
  if (!STORY_ARC_OPERATIONS_V1.includes(source.operation as StoryArcOperationV1)) {
    throw new SfProjectCopyError("/source_1fdf1139dbd62fe1c6e49c61", '故事线 operation 无效。')
  }
  const operation = source.operation as StoryArcOperationV1
  const language = Object.prototype.hasOwnProperty.call(source, 'instructionLanguage')
    ? { instructionLanguage: parseStoryArcInstructionLanguageV1(source.instructionLanguage) } : {}
  if (operation === 'create') {
    if (source.targetArcId !== undefined || source.stageEvents !== undefined) throw new SfProjectCopyError("/source_90fda56270fded778c26643a", '新建故事线不得携带 targetArcId 或阶段事件操作。')
    return { operation, ...language }
  }
  if (typeof source.targetArcId !== 'number' || !Number.isInteger(source.targetArcId) || source.targetArcId < 1) {
    throw ((sfErrorP017) => new SfProjectCopyError("/source_d1ceda21542c17af5f36a362", `${sfErrorP017} 故事线必须固定有效 targetArcId。`, {p0: sfErrorP017}))(`${(operation)}`)
  }
  if (source.stageEvents !== undefined) {
    const request = source.stageEvents as Record<string, unknown>
    if (!request || typeof request !== 'object' || Array.isArray(request)) throw new SfProjectCopyError("/source_f4e4f868dee50c2ec0ec79ec", '阶段事件请求无效。')
    assertExactKeys(request, ['version', 'kind', 'stageId'], [], new SfProjectCopyText("/source_55f7c7ca95129c7f92620727",'阶段事件请求'))
    if (request.version !== 1 || !['append', 'sort'].includes(String(request.kind)) || (request.kind === 'append' ? operation !== 'expand' : operation !== 'replan')) throw new SfProjectCopyError("/source_347a8033d88ea9e9577c607a", '阶段事件操作与故事线操作不匹配。')
    if (typeof request.stageId !== 'string' || !request.stageId.trim() || request.stageId.length > 160) throw new SfProjectCopyError("/source_d52e5847d2603e900624cfbe", '阶段事件 stageId 无效。')
    return { operation, targetArcId: source.targetArcId, stageEvents: { version: 1, kind: request.kind as 'append' | 'sort', stageId: request.stageId }, ...language }
  }
  return { operation, targetArcId: source.targetArcId, ...language }
}

function assertString(
  value: unknown,
  label: string | SfProjectCopyFragment,
  _maxLength: number,
): string {
  if (typeof value !== 'string' || !value.trim()) throw ((sfErrorP016) => new SfProjectCopyError("/source_d309958a4ee1bba89eced05a", `${sfErrorP016} 必须是非空字符串。`, {p0: sfErrorP016}))(sfCopyParameter(label))
  const result = value.trim()
  return result
}

function assertExactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[],
  label: string | SfProjectCopyFragment,
): void {
  const allowed = new Set([...required, ...optional])
  const unknown = Object.keys(value).filter(key => !allowed.has(key))
  if (unknown.length) throw ((sfErrorP015, sfErrorP14) => new SfProjectCopyError("/source_dc5eb3cf34875a2c5cf6a1a9", `${sfErrorP015} 包含不允许的字段：${sfErrorP14}。`, {p0: sfErrorP015, p1: sfErrorP14}))(sfCopyParameter(label), `${(unknown.join('、'))}`)
  const missing = required.filter(key => !Object.prototype.hasOwnProperty.call(value, key))
  if (missing.length) throw ((sfErrorP014, sfErrorP13) => new SfProjectCopyError("/source_ba5cfb04047cd4ace4fc8581", `${sfErrorP014} 缺少字段：${sfErrorP13}。`, {p0: sfErrorP014, p1: sfErrorP13}))(sfCopyParameter(label), `${(missing.join('、'))}`)
}

function parseVolumeNumber(value: unknown, label: string | SfProjectCopyFragment): number | undefined {
  if (value === undefined) return undefined
  if (!Number.isInteger(value) || Number(value) < 1 || Number(value) > 10_000) {
    throw ((sfErrorP013) => new SfProjectCopyError("/source_0e18cb37d235b544fbbd2ceb", `${sfErrorP013} 必须是 1-10000 的整数。`, {p0: sfErrorP013}))(sfCopyParameter(label))
  }
  return Number(value)
}

function parseOptionalString(value: unknown, label: string | SfProjectCopyFragment, maxLength: number): string | undefined {
  if (value === undefined) return undefined
  // JSON object mode commonly materializes an unfilled optional text control as
  // an empty string. Its documented semantic meaning is absence, so normalize
  // only that exact no-information case; non-string and non-empty invalid values
  // still fail closed.
  if (typeof value === 'string' && !value.trim()) return undefined
  return assertString(value, label, maxLength)
}

function parseRetainedOrNewStringV1(value: unknown, label: string | SfProjectCopyFragment, maxLength: number, retained?: string): string {
  return typeof retained === 'string' && value === retained ? retained : assertString(value, label, maxLength)
}

function parseStage(value: unknown, arcIndex: number, stageIndex: number, retained?: StoryStage): StoryArcCopilotStageCandidate {
  const label = new SfProjectCopyText('/source_dfa5a3887cbd1dcc8c38e376', `故事线候选第 ${arcIndex + 1} 项的第 ${stageIndex + 1} 个阶段`, { p0: String(arcIndex + 1), p1: String(stageIndex + 1) })
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw ((sfErrorP012) => new SfProjectCopyError("/source_4a747097b1adff315666fc8a", `${sfErrorP012} 必须是对象。`, {p0: sfErrorP012}))(label)
  }
  const source = value as Record<string, unknown>
  assertExactKeys(
    source,
    ['title', 'description', 'keyEvents'],
    ['stageId', 'turningPoint', 'startVolume', 'endVolume'],
    label,
  )
  const stageId = source.stageId === undefined
    ? undefined
    : parseRetainedOrNewStringV1(source.stageId, sfCopyPath(["",".stageId"],[sfCopyParameter(label)]), 160, retained?.id)
  if (
    !Array.isArray(source.keyEvents)
    || source.keyEvents.length < (retained ? 0 : 1)
    || source.keyEvents.length > MAX_KEY_EVENTS + (retained?.keyEvents.length ?? 0)
  ) {
    throw ((sfErrorP011, sfErrorP12, sfErrorP2) => new SfProjectCopyError("/source_6cf9b433d798bea57b7c48ba", `${sfErrorP011}.keyEvents 超出范围；新阶段须有1-${sfErrorP12}项，既有阶段可保留原事件并最多新增${sfErrorP2}项。`, {p0: sfErrorP011, p1: sfErrorP12, p2: sfErrorP2}))(label, `${(MAX_KEY_EVENTS)}`, `${(MAX_KEY_EVENTS)}`)
  }
  const keyEvents = source.keyEvents.map((event, eventIndex) => parseRetainedOrNewStringV1(
    event,
    sfCopyPath(["",".keyEvents[","]"],[sfCopyParameter(label),sfCopyParameter(eventIndex)]),
    MAX_EVENT_CHARS,
    typeof event === 'string' && retained?.keyEvents.includes(event) ? event : undefined,
  ))
  const counts = new Map<string, number>()
  for (const event of keyEvents) counts.set(normalizeIdentity(event), (counts.get(normalizeIdentity(event)) ?? 0) + 1)
  const remaining = [...(retained?.keyEvents ?? [])]
  for (const event of keyEvents) {
    if ((counts.get(normalizeIdentity(event)) ?? 0) < 2) continue
    const index = remaining.indexOf(event)
    if (index < 0) throw ((sfErrorP010) => new SfProjectCopyError("/source_4026a432b09061caf5b08754", `${sfErrorP010}.keyEvents 不得新增重复事件。`, {p0: sfErrorP010}))(label)
    remaining.splice(index, 1)
  }
  const startVolume = parseVolumeNumber(source.startVolume, sfCopyPath(["",".startVolume"],[sfCopyParameter(label)]))
  const endVolume = parseVolumeNumber(source.endVolume, sfCopyPath(["",".endVolume"],[sfCopyParameter(label)]))
  const retainedRange = !!retained && startVolume === retained.startVolume && endVolume === retained.endVolume
  if (!retainedRange && (startVolume === undefined) !== (endVolume === undefined)) {
    throw ((sfErrorP09) => new SfProjectCopyError("/source_a77a7df42d172d282c1a4871", `${sfErrorP09} 的卷范围必须同时提供 startVolume 和 endVolume。`, {p0: sfErrorP09}))(label)
  }
  if (startVolume !== undefined && endVolume !== undefined && startVolume > endVolume) {
    throw ((sfErrorP08) => new SfProjectCopyError("/source_45359cf9e005bb938ca64866", `${sfErrorP08} 的卷范围起点不能晚于终点。`, {p0: sfErrorP08}))(label)
  }
  const turningPoint = retained && source.turningPoint === retained.turningPoint
    ? retained.turningPoint : parseOptionalString(source.turningPoint, sfCopyPath(["",".turningPoint"],[sfCopyParameter(label)]), MAX_EVENT_CHARS)
  return {
    ...(stageId === undefined ? {} : { stageId }),
    title: parseRetainedOrNewStringV1(source.title, sfCopyPath(["",".title"],[sfCopyParameter(label)]), MAX_STAGE_TITLE_CHARS, retained?.title),
    description: parseRetainedOrNewStringV1(source.description, sfCopyPath(["",".description"],[sfCopyParameter(label)]), MAX_STAGE_DESCRIPTION_CHARS, retained?.description),
    keyEvents,
    ...(turningPoint === undefined ? {} : { turningPoint }),
    ...(startVolume === undefined ? {} : { startVolume }),
    ...(endVolume === undefined ? {} : { endVolume }),
  }
}

type StoryArcSourceRowV1 = NonNullable<StoryArcCopilotSnapshot['arcs']>[number]
function parseStoryArcCandidateRowsV1(
  rows: unknown[], target?: StoryArcSourceRowV1, format: 'editor' | 'whole-book' = 'editor',
): StoryArcCopilotCandidate[] {
  const retainedStages = target ? parseAuthorStoryStagesV1(target.stages) : []
  if (rows.length < 1 || rows.length > MAX_ARCS) {
    throw ((sfErrorP07) => new SfProjectCopyError("/source_f8bd58b684ce4a212a37045d", `故事线候选数量必须在 1-${sfErrorP07} 之间。`, {p0: sfErrorP07}))(`${(MAX_ARCS)}`)
  }
  const candidates = rows.map((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw ((sfErrorP06) => new SfProjectCopyError("/source_cc1607a1bd32994834d00ae1", `故事线候选第 ${sfErrorP06} 项必须是对象。`, {p0: sfErrorP06}))(`${(index + 1)}`)
    }
    const source = value as Record<string, unknown>
    assertExactKeys(source, ['name', 'type', 'description', 'stages'], [], ((sfDetailP0)=>new SfProjectCopyText("/source_2e049c26b0b79bf2395d33ad",`故事线候选第 ${sfDetailP0} 项`,{p0:sfDetailP0}))(sfCopyParameter(index + 1)))
    if (source.type !== 'main' && source.type !== 'sub') {
      throw ((sfErrorP05) => new SfProjectCopyError("/source_6b29f5eb73662f7eef2f7243", `故事线候选第 ${sfErrorP05} 项.type 必须是 main 或 sub。`, {p0: sfErrorP05}))(`${(index + 1)}`)
    }
    const minStages = target ? 0 : format === 'whole-book' ? 1 : 3
    const maxStages = format === 'whole-book' ? Infinity : retainedStages.length + 7
    if (!Array.isArray(source.stages) || source.stages.length < minStages || source.stages.length > maxStages) {
      if (format === 'whole-book') throw ((sfErrorP019) => new SfProjectCopyError2("/source_f1799e03b6e63137601d1917", `故事线候选第 ${sfErrorP019} 项需要至少一个实际阶段。`, {p0: sfErrorP019}))(`${(index + 1)}`)
      throw ((sfErrorP04) => new SfProjectCopyError("/source_22d13caf6360b2107226818c", `故事线候选第 ${sfErrorP04} 项.stages 超出范围：新故事线须有3-7个阶段，变换可保留既有阶段并最多新增7个。`, {p0: sfErrorP04}))(`${(index + 1)}`)
    }
    const stages = source.stages.map((stage, stageIndex) => parseStage(stage, index, stageIndex, retainedStages.find(row => row.id === stage?.stageId)))
    if (target && stages.filter(stage => stage.stageId === undefined).length > 7) throw new SfProjectCopyError("/source_8f0e86985e8c0f5762f01258", '故事线变换每次最多新增7个阶段。')
    const stageNames = stages.map(stage => normalizeIdentity(stage.title))
    if (new Set(stageNames).size !== stageNames.length) {
      const duplicated = stages.filter((_, i) => stageNames.filter(name => name === stageNames[i]).length > 1)
      if (duplicated.some(stage => !retainedStages.some(row => row.id === stage.stageId && row.title === stage.title))) throw ((sfErrorP03) => new SfProjectCopyError("/source_98c730ef816b43116680b4f4", `故事线候选第 ${sfErrorP03} 项包含新增重复阶段标题。`, {p0: sfErrorP03}))(`${(index + 1)}`)
    }
    const type: StoryArcType = source.type
    return {
      name: parseRetainedOrNewStringV1(source.name, ((sfDetailP02)=>new SfProjectCopyText("/source_bc27bdb32c09bb9b70d8a049",`故事线候选第 ${sfDetailP02} 项.name`,{p0:sfDetailP02}))(sfCopyParameter(index + 1)), MAX_NAME_CHARS, target?.name),
      type,
      description: parseRetainedOrNewStringV1(
        source.description,
        ((sfDetailP03)=>new SfProjectCopyText("/source_8a0b851262980df10b12c3cd",`故事线候选第 ${sfDetailP03} 项.description`,{p0:sfDetailP03}))(sfCopyParameter(index + 1)),
        MAX_DESCRIPTION_CHARS,
        target ? target.description ?? '' : undefined,
      ),
      stages,
    }
  })
  const names = candidates.map(candidate => normalizeIdentity(candidate.name))
  if (new Set(names).size !== names.length) throw new SfProjectCopyError("/source_9799a5151d36e54df7250a4b", '故事线候选包含重复名称。')
  return candidates
}

export function parseStoryArcCandidateDraft(
  draft: string, format: 'editor' | 'whole-book' = 'editor',
): StoryArcCopilotCandidate[] {
  return parseStructuredOutputV1({
    raw: draft,
    contract: {
      version: 1,
      schemaId: 'story-arc-candidate.v1',
      target: 'storyArcs.batch',
      root: 'array',
      maxChars: MAX_CANDIDATE_CHARS,
    },
    parse: value => parseStoryArcCandidateRowsV1(value as unknown[], undefined, format),
  })
}

/**
 * Production model transport v2. Editable/persisted candidates intentionally
 * remain a bare JSON array, while model output uses an exact object envelope so
 * providers with JSON-object mode can enforce a compatible top-level value.
 */
export function parseStoryArcModelResponseV2(raw: string, snapshot?: StoryArcCopilotSnapshot, mutation?: StoryArcMutationRequestV1): StoryArcCopilotCandidate[] {
  return parseStructuredOutputV1({
    raw,
    contract: {
      version: 1,
      schemaId: 'story-arc-model-response.v2',
      target: 'storyArcs.batch',
      root: 'object',
      maxChars: MAX_CANDIDATE_CHARS,
      allowedRootFields: ['storyArcs', 'assumptions'],
      requiredRootFields: ['storyArcs'],
      unknownRootFieldMessage: '故事线模型响应包含不允许的字段。',
    },
    parse: value => {
      const source = value as Record<string, unknown>
      assertExactKeys(source, ['storyArcs'], ['assumptions'], new SfProjectCopyText("/source_2a112cfd4e0dcb3a701d5776",'故事线模型响应'))
      if (!Array.isArray(source.storyArcs)) {
        throw new SfProjectCopyError("/source_d8a264a660d8f9d39c8fdcec", '故事线模型响应.storyArcs 必须是 JSON 数组。')
      }
      if (source.assumptions !== undefined) parseStoryArcAssumptionTextsV1(source.assumptions, true)
      return parseStoryArcCandidateRowsV1(source.storyArcs, snapshot && mutation ? readTransformTargetV1(snapshot, mutation) : undefined)
    },
  })
}

export function parseStoryArcCandidateDraftForMutationV1(draft: string, snapshot: StoryArcCopilotSnapshot, mutation: StoryArcMutationRequestV1): StoryArcCopilotCandidate[] {
  if (mutation.stageEvents) return parseStoryArcStageEventDraftV1(draft, snapshot, mutation, MAX_CANDIDATE_CHARS)
  if (mutation.operation === 'create') return parseStoryArcCandidateDraft(draft)
  const target = readTransformTargetV1(snapshot, mutation)
  return parseStructuredOutputV1({ raw: draft, contract: { version: 1, schemaId: 'story-arc-transform-candidate.v1', target: 'storyArcs.batch', root: 'array', maxChars: MAX_CANDIDATE_CHARS }, parse: value => parseStoryArcCandidateRowsV1(value as unknown[], target) })
}

function readTransformTargetV1(snapshot: StoryArcCopilotSnapshot, mutation: StoryArcMutationRequestV1): StoryArcSourceRowV1 | undefined {
  if (mutation.operation === 'create') return undefined
  const target = snapshot.arcs?.find(row => row.id === mutation.targetArcId)
  if (!target) throw new SfProjectCopyError("/source_c0b6c31a47571314f7572e0b", '目标故事线不存在或不属于当前作品。')
  parseAuthorStoryStagesV1(target.stages)
  return target
}

function candidateIssues(
  output: StoryArcCopilotCandidate[],
  snapshot: StoryArcCopilotSnapshot,
  kind: StoryArcRequestKind,
  mutation: StoryArcMutationRequestV1 = { operation: 'create' },
): GenerationGateIssue[] {
  if (mutation.stageEvents) {
    try { assertStoryArcStageEventCandidatesV1(output, snapshot, mutation); return [] }
    catch (error) { return [{ code: 'story-arc-stage-event-contract', message: error instanceof Error ? error.message : '阶段事件候选不符合范围合同。' }] }
  }
  let parsed: StoryArcCopilotCandidate[]
  try {
    parsed = parseStoryArcCandidateDraftForMutationV1(JSON.stringify(output), snapshot, mutation)
  } catch (error) {
    return [{
      code: 'story-arc-invalid-structure',
      message: error instanceof Error ? error.message : '故事线候选结构无效。',
    }]
  }
  const issues: GenerationGateIssue[] = []
  const existing = new Set(snapshot.existingNames)
  if (mutation.operation === 'create') {
    const duplicate = parsed.find(candidate => existing.has(normalizeIdentity(candidate.name)))
    if (duplicate) {
      issues.push({
        code: 'story-arc-duplicate-name',
        message: `当前作品已存在故事线“${duplicate.name}”。`,
      })
    }
    if (parsed.some(candidate => candidate.stages.some(stage => stage.stageId !== undefined))) {
      issues.push({ code: 'story-arc-create-stage-id', message: '新建故事线的阶段不得伪造既有 stageId。' })
    }
  } else {
    const target = snapshot.arcs?.find(arc => arc.id === mutation.targetArcId)
    if (!target) {
      issues.push({ code: 'story-arc-target-missing', message: '目标故事线不存在或不属于当前作品。' })
    } else {
      if (parsed.length !== 1) {
        issues.push({ code: 'story-arc-transform-count', message: '现有故事线变换必须且只能返回目标故事线一项。' })
      }
      const candidate = parsed[0]
      if (candidate && (
        normalizeIdentity(candidate.name) !== normalizeIdentity(target.name)
        || candidate.type !== target.type
      )) {
        issues.push({ code: 'story-arc-target-identity', message: '现有故事线变换不得改变目标名称或主/支线身份。' })
      }
      const existingStages = parseStages(target.stages)
      const validStageIds = new Set(existingStages.map(stage => stage.id))
      const referenced = parsed.flatMap(candidate => candidate.stages.flatMap(stage => stage.stageId ? [stage.stageId] : []))
      if (new Set(referenced).size !== referenced.length) {
        issues.push({ code: 'story-arc-stage-id-duplicate', message: '故事线变换不得重复引用同一 stageId。' })
      }
      const unknown = referenced.find(stageId => !validStageIds.has(stageId))
      if (unknown) {
        issues.push({ code: 'story-arc-stage-id-unknown', message: `故事线变换引用了未知 stageId：${unknown}。` })
      }
    }
  }
  if (kind === 'main' && parsed.some(candidate => candidate.type !== 'main')) {
    issues.push({ code: 'story-arc-kind-mismatch', message: '主线任务只能生成 main 类型故事线。' })
  }
  if (kind === 'sub' && parsed.some(candidate => candidate.type !== 'sub')) {
    issues.push({ code: 'story-arc-kind-mismatch', message: '支线任务只能生成 sub 类型故事线。' })
  }
  if (kind === 'mixed' && (
    !parsed.some(candidate => candidate.type === 'main')
    || !parsed.some(candidate => candidate.type === 'sub')
  )) {
    issues.push({ code: 'story-arc-kind-mismatch', message: '主线与支线混编任务必须同时包含 main 和 sub。' })
  }
  return issues
}

interface StoryArcCreativeParseOutcomeV1 {
  status: CreativeArtifactV1['status']
  candidates: StoryArcCopilotCandidate[]
  editableText: string
  validFragments: CreativeArtifactFragmentV1[]
  rejectedFragments: CreativeArtifactFragmentV1[]
  issues: CreativeArtifactIssueV1[]
  assumptions: CreativeAssumptionV1[]
}

function normalizeStoryArcCreativeItemV1(
  value: unknown,
  arcIndex: number,
): { value: unknown; issues: CreativeArtifactIssueV1[] } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { value, issues: [] }
  }
  const source = value as Record<string, unknown>
  if (!Array.isArray(source.stages)) return { value, issues: [] }

  const issues: CreativeArtifactIssueV1[] = []
  const stages = source.stages.map((stage, stageIndex) => {
    if (!stage || typeof stage !== 'object' || Array.isArray(stage)) return stage
    const normalized = { ...(stage as Record<string, unknown>) }
    if (typeof normalized.turningPoint === 'boolean') {
      const booleanValue = normalized.turningPoint
      delete normalized.turningPoint
      issues.push(creativeIssue({
        code: 'story-arc-turning-point-normalized',
        path: `$.storyArcs[${arcIndex}].stages[${stageIndex}].turningPoint`,
        message: booleanValue
          ? '模型把 turningPoint 写成布尔值；为避免猜测创作语义，已忽略该可选标记并保留阶段正文与关键事件。'
          : '模型把 turningPoint 写成 false；已按未提供可选转折描述处理。',
        severity: 'warning',
        disposition: 'advisory',
        action: 'none',
      }))
    }

    const hasStartVolume = Object.prototype.hasOwnProperty.call(normalized, 'startVolume')
    const hasEndVolume = Object.prototype.hasOwnProperty.call(normalized, 'endVolume')
    const startVolume = normalized.startVolume
    const endVolume = normalized.endVolume
    const validRange = hasStartVolume
      && hasEndVolume
      && Number.isInteger(startVolume)
      && Number.isInteger(endVolume)
      && Number(startVolume) >= 1
      && Number(startVolume) <= 10_000
      && Number(endVolume) >= 1
      && Number(endVolume) <= 10_000
      && Number(startVolume) <= Number(endVolume)
    if ((hasStartVolume || hasEndVolume) && !validRange) {
      delete normalized.startVolume
      delete normalized.endVolume
      issues.push(creativeIssue({
        code: 'story-arc-volume-range-normalized',
        path: `$.storyArcs[${arcIndex}].stages[${stageIndex}]`,
        message: '模型提供了不完整或无效的可选卷范围；已同时忽略 startVolume/endVolume，并保留阶段正文与关键事件。',
        severity: 'warning',
        disposition: 'advisory',
        action: 'remove',
      }))
    }
    return normalized
  })
  return { value: { ...source, stages }, issues }
}

function parseStoryArcAssumptionTextsV1(
  value: unknown,
  strict: boolean,
): { assumptions: CreativeAssumptionV1[]; issues: CreativeArtifactIssueV1[] } {
  if (value === undefined) return { assumptions: [], issues: [] }
  if (!Array.isArray(value) || value.length > 7) {
    if (strict) throw new SfProjectCopyError("/source_e2896bfe494563fd76b19b96", '故事线模型响应.assumptions 必须是最多 7 项的字符串数组。')
    return {
      assumptions: [],
      issues: [creativeIssue({
        code: 'story-arc-assumptions-invalid',
        path: '$.assumptions',
        message: 'assumptions 必须是最多 7 项的字符串数组；已忽略损坏的假设元数据。',
        severity: 'warning',
        disposition: 'advisory',
        action: 'remove',
      })],
    }
  }
  const assumptions: CreativeAssumptionV1[] = []
  const issues: CreativeArtifactIssueV1[] = []
  const seen = new Set<string>()
  value.forEach((item, index) => {
    const text = typeof item === 'string' ? item.trim() : ''
    if (!text || text.length > 500 || seen.has(text)) {
      if (strict) throw ((sfErrorP02) => new SfProjectCopyError("/source_bf94a5dad2e44caf050c5dba", `故事线模型响应.assumptions[${sfErrorP02}] 必须是唯一的非空短字符串。`, {p0: sfErrorP02}))(`${(index)}`)
      issues.push(creativeIssue({
        code: 'story-arc-assumption-item-invalid',
        path: `$.assumptions[${index}]`,
        message: `第 ${index + 1} 项临时假设无效，已忽略；合法故事线仍保留。`,
        severity: 'warning',
        disposition: 'advisory',
        action: 'remove',
      }))
      return
    }
    seen.add(text)
    assumptions.push({
      version: 1,
      id: `story-arc-assumption:${index + 1}`,
      text,
      derivedFrom: ['narrativeBrief:creativeFreedom'],
      confidence: 'low',
      conflictsWith: [],
      status: 'provisional',
    })
  })
  return { assumptions, issues }
}

function creativeIssue(input: {
  code: string
  path: string
  message: string
  severity?: CreativeArtifactIssueV1['severity']
  disposition?: CreativeArtifactIssueV1['disposition']
  action?: CreativeArtifactIssueV1['suggestedAction']
  deterministic?: boolean
}): CreativeArtifactIssueV1 {
  return {
    version: 1,
    code: input.code,
    severity: input.severity ?? 'error',
    disposition: input.disposition ?? 'repairable',
    path: input.path,
    message: input.message,
    suggestedAction: input.action ?? 'repair-once',
    evidenceRefs: [],
    deterministic: input.deterministic ?? true,
  }
}

function storyArcCreativeParseOutcomeV1(
  raw: string,
  snapshot: StoryArcCopilotSnapshot,
  kind: StoryArcRequestKind,
  mutation: StoryArcMutationRequestV1,
): StoryArcCreativeParseOutcomeV1 {
  if (!raw.trim()) {
    const empty = creativeIssue({
      code: 'story-arc-empty-response',
      path: '$',
      message: '模型没有返回故事线内容。',
    })
    return {
      status: 'manual-repair',
      candidates: [],
      editableText: '[]',
      validFragments: [],
      rejectedFragments: [],
      issues: [empty],
      assumptions: [],
    }
  }

  if (mutation.stageEvents) {
    try {
      const candidates = parseStoryArcCandidateDraftForMutationV1(raw, snapshot, mutation)
      const editableText = formatStoryArcStageEventDraftV1(candidates, mutation)
      return { status: 'ready', candidates, editableText,
        validFragments: [{ version: 1, id: 'story-arc-stage-events', path: '$.keyEvents', text: editableText.slice(0, 40_000), status: 'valid', issueCodes: [] }],
        rejectedFragments: [], issues: [], assumptions: [] }
    } catch (error) {
      const issue = creativeIssue({ code: 'story-arc-stage-event-contract', path: '$.keyEvents', message: error instanceof Error ? error.message : '阶段事件响应无效。' })
      return { status: 'manual-repair', candidates: [], editableText: raw, validFragments: [],
        rejectedFragments: [{ version: 1, id: 'story-arc-stage-events', path: issue.path, text: raw.slice(0, 40_000), status: 'rejected', issueCodes: [issue.code] }], issues: [issue], assumptions: [] }
    }
  }
  const envelope = normalizeCreativeJsonEnvelopeV1(raw)
  if (!envelope.value) {
    return {
      status: 'manual-repair',
      candidates: [],
      editableText: envelope.normalizedText,
      validFragments: [],
      rejectedFragments: [{
        version: 1,
        id: 'story-arc-response',
        path: '$',
        text: envelope.normalizedText.slice(0, 40_000),
        status: 'rejected',
        issueCodes: envelope.issues.map(issue => issue.code),
      }],
      issues: envelope.issues,
      assumptions: [],
    }
  }

  const rootKeys = Object.keys(envelope.value)
  if (!rootKeys.includes('storyArcs') || rootKeys.some(key => key !== 'storyArcs' && key !== 'assumptions')) {
    const rootIssue = creativeIssue({
      code: 'story-arc-root-fields-invalid',
      path: '$',
      message: '故事线响应顶层必须包含 storyArcs，且只能额外包含 assumptions。',
    })
    return {
      status: 'manual-repair',
      candidates: [],
      editableText: envelope.normalizedText,
      validFragments: [],
      rejectedFragments: [{
        version: 1,
        id: 'story-arc-response',
        path: '$',
        text: envelope.normalizedText.slice(0, 40_000),
        status: 'rejected',
        issueCodes: [rootIssue.code],
      }],
      issues: [rootIssue],
      assumptions: [],
    }
  }
  if (!Array.isArray(envelope.value.storyArcs)) {
    const arrayIssue = creativeIssue({
      code: 'story-arc-list-invalid',
      path: '$.storyArcs',
      message: 'storyArcs 必须是数组。',
    })
    return {
      status: 'manual-repair',
      candidates: [],
      editableText: envelope.normalizedText,
      validFragments: [],
      rejectedFragments: [{
        version: 1,
        id: 'story-arc-list',
        path: '$.storyArcs',
        text: JSON.stringify(envelope.value.storyArcs).slice(0, 40_000),
        status: 'rejected',
        issueCodes: [arrayIssue.code],
      }],
      issues: [arrayIssue],
      assumptions: [],
    }
  }

  const candidates: StoryArcCopilotCandidate[] = []
  const validFragments: CreativeArtifactFragmentV1[] = []
  const rejectedFragments: CreativeArtifactFragmentV1[] = []
  const issues: CreativeArtifactIssueV1[] = []
  const assumptionResult = parseStoryArcAssumptionTextsV1(envelope.value.assumptions, false)
  issues.push(...assumptionResult.issues)
  envelope.value.storyArcs.forEach((value, index) => {
    const normalized = normalizeStoryArcCreativeItemV1(value, index)
    issues.push(...normalized.issues)
    try {
      const candidate = parseStoryArcCandidateDraftForMutationV1(JSON.stringify([normalized.value]), snapshot, mutation)[0]
      candidates.push(candidate)
      validFragments.push({
        version: 1,
        id: `story-arc:${index}`,
        path: `$.storyArcs[${index}]`,
        text: JSON.stringify(candidate, null, 2),
        status: 'valid',
        issueCodes: [],
      })
    } catch (error) {
      const itemIssue = creativeIssue({
        code: 'story-arc-item-invalid',
        path: `$.storyArcs[${index}]`,
        message: error instanceof Error ? error.message : '故事线项目结构无效。',
      })
      issues.push(itemIssue)
      rejectedFragments.push({
        version: 1,
        id: `story-arc:${index}`,
        path: itemIssue.path,
        text: JSON.stringify(normalized.value, null, 2).slice(0, 40_000),
        status: 'rejected',
        issueCodes: [itemIssue.code],
      })
    }
  })

  const gateIssues = candidateIssues(candidates, snapshot, kind, mutation)
  issues.push(...gateIssues.map(item => creativeIssue({
    code: item.code,
    path: '$.storyArcs',
    message: item.message,
  })))
  const gatePassed = gateIssues.length === 0
  const status: CreativeArtifactV1['status'] = issues.length === 0
    ? 'ready'
    : candidates.length > 0 && gatePassed
      ? 'usable-with-warnings'
      : 'manual-repair'
  return {
    status,
    candidates,
    editableText: candidates.length ? JSON.stringify(candidates, null, 2) : envelope.normalizedText,
    validFragments,
    rejectedFragments,
    issues,
    assumptions: assumptionResult.assumptions,
  }
}

/**
 * Re-gates an author-edited bare-array draft without making another model call.
 * The original call/repair evidence stays immutable; only the editable view and
 * its current deterministic validation result are refreshed.
 */
export function revalidateStoryArcCreativeDraftV1(input: {
  draft: string
  snapshot: StoryArcCopilotSnapshot
  kind: StoryArcRequestKind
  mutation?: StoryArcMutationRequestV1
  previousArtifact: CreativeArtifactV1
}): CreativeArtifactV1 {
  let status: CreativeArtifactV1['status'] = 'ready'
  let validFragments: CreativeArtifactFragmentV1[] = []
  let rejectedFragments: CreativeArtifactFragmentV1[] = []
  let issues: CreativeArtifactIssueV1[] = []

  {
    try {
      const candidates = parseStoryArcCandidateDraftForMutationV1(input.draft, input.snapshot, input.mutation ?? { operation: 'create' })
      const gateIssues = candidateIssues(
        candidates,
        input.snapshot,
        input.kind,
        input.mutation ?? { operation: 'create' },
      )
      validFragments = input.mutation?.stageEvents ? [{ version: 1, id: 'story-arc-stage-events', path: '$.keyEvents', text: input.draft.slice(0, 40_000), status: 'valid', issueCodes: [] }] : candidates.map((candidate, index) => ({
        version: 1,
        id: `story-arc:${index}`,
        path: `$[${index}]`,
        text: JSON.stringify(candidate, null, 2),
        status: 'valid',
        issueCodes: [],
      }))
      if (gateIssues.length) {
        status = 'blocked'
        issues = gateIssues.map(item => creativeIssue({
          code: item.code,
          path: '$',
          message: item.message,
          disposition: 'blocking',
          action: 'edit',
        }))
      }
    } catch (error) {
      status = 'manual-repair'
      issues = [creativeIssue({
        code: 'story-arc-author-draft-invalid',
        path: '$',
        message: error instanceof Error ? error.message : '作者修订稿结构无效。',
        action: 'edit',
      })]
      rejectedFragments = [{
        version: 1,
        id: 'story-arc-author-draft',
        path: '$',
        text: input.draft.slice(0, 40_000),
        status: 'rejected',
        issueCodes: issues.map(issue => issue.code),
      }]
    }
  }

  return parseCreativeArtifactV1({
    ...input.previousArtifact,
    status,
    editableText: input.draft,
    validFragments,
    rejectedFragments,
    issues,
  })
}

function buildStoryArcRepairMessagesV1(input: {
  raw: string
  issues: readonly CreativeArtifactIssueV1[]
  kind: StoryArcRequestKind
  mutation: StoryArcMutationRequestV1
  validStageIds: readonly string[]
  snapshot: StoryArcCopilotSnapshot
  instructions?: StoryArcRenderedInstructionsV1
}): ChatMessage[] {
  const locale = input.mutation.instructionLanguage?.locale ?? 'zh-CN'
  const t = storyArcGenerationTranslatorV1(locale, input.instructions?.messages)
  const issues = input.issues.map(issue => ({ code: issue.code, path: issue.path }))
  if (input.mutation.stageEvents) {
    const { stage, request } = readStoryArcStageEventTargetV1(input.snapshot, input.mutation)
    return [{ role: 'system', content: t('eventRepairSystem', { rules: request.kind === 'append'
      ? t('eventRepairAppend', { additionalEvents: STORY_ARC_STAGE_EVENT_LIMITS_V1.additionalEvents })
        + (input.mutation.instructionLanguage ? '\n' + t('eventRepairAppendLimits', { eventChars: MAX_EVENT_CHARS }) : '') : t('eventRepairSort') }) },
    { role: 'user', content: t('eventRepairUser', { events: JSON.stringify(stage.keyEvents),
      issues: locale === 'zh-CN' ? input.issues.map(issue => issue.message).join('；') : JSON.stringify(issues), raw: input.raw }) }]
  }
  const kindKeys = { main: 'repairKindMain', sub: 'repairKindSub', mixed: 'repairKindMixed' } as const
  return [{ role: 'system', content: t('repairSystem', { kindRule: t(kindKeys[input.kind]), phaseRule: input.mutation.operation === 'create'
    ? t('repairCreate') : t('repairTransform', { operation: input.mutation.operation, stageIds: input.validStageIds.join(t('listSeparator')) }) }) },
  { role: 'user', content: t('repairUser', { issues: JSON.stringify(issues), raw: input.raw }) }]
}

export async function runStoryArcCreativeReliabilityV1(input: {
  prepared: PreparedStoryArcCopilot
  budget: AgentTeamBudgetTracker
  qualityMode: CreativeQualityModeV1
  assertBeforeModelCall?: () => Promise<void>
  authorizeModelDispatch?: (config: AIConfig, callIndex: 0 | 1) => Promise<void>
  validate?: (candidates: StoryArcCopilotCandidate[]) => Promise<GenerationGateIssue[]> | GenerationGateIssue[]
}): Promise<StoryArcCreativeRunResultV1> {
  const language = input.prepared.input.mutation.instructionLanguage
  if (language) {
    const previous = input.assertBeforeModelCall
    input = { ...input, assertBeforeModelCall: async () => {
      await previous?.()
      input.prepared.input.signal?.throwIfAborted()
      await assertCurrentStoryArcInstructionLanguageV1(language)
      input.prepared.input.signal?.throwIfAborted()
    } }
  }
  const t = storyArcGenerationTranslatorV1(language?.locale ?? 'zh-CN', input.prepared.input.instructionResources?.messages)
  const policy = resolveCreativeQualityPolicyV1(input.qualityMode)
  const maxOutputTokens = input.prepared.input.generationOverrides?.maxTokens ?? 10_000
  const firstMessages = input.prepared.prepared.messages
  const dispatchResult = (): ChatResult | undefined => input.assertBeforeModelCall
    ? { beforeModelDispatch: input.assertBeforeModelCall } : undefined
  const runRaw = (messages: ChatMessage[], callIndex: 0 | 1, result?: ChatResult) => {
    const authorize = input.authorizeModelDispatch
    if (authorize) return input.prepared.runRaw(messages, result, config => authorize(config, callIndex))
    return result ? input.prepared.runRaw(messages, result) : input.prepared.runRaw(messages)
  }
  if (input.assertBeforeModelCall) await input.assertBeforeModelCall()
  const firstReservation = input.budget.reserveCall({
    label: t('callGenerate'),
    messages: firstMessages,
    maxOutputTokens,
  })
  let first: StoryArcRawModelResultV1
  const firstDispatch = dispatchResult()
  try {
    first = await runRaw(firstMessages, 0, firstDispatch)
    input.budget.settleCall(firstReservation, first.output)
  } catch (error) {
    if (error instanceof ModelDispatchGuardRejectedV1 || modelDispatchWasCancelledV1(firstDispatch)) input.budget.releaseUnsentCall(firstReservation)
    else input.budget.settleFailedCall(firstReservation)
    throw error
  }
  const calls: CreativeCallEvidenceV1[] = [await buildCreativeCallEvidenceV1({
    callIndex: 1,
    purpose: 'generate',
    messages: firstMessages,
    modelIdentity: first.modelIdentity ?? input.prepared.modelIdentity,
    result: first,
  })]
  let outcome = storyArcCreativeParseOutcomeV1(
    first.output,
    input.prepared.snapshot,
    input.prepared.kind,
    input.prepared.mutation,
  )
  if (outcome.candidates.length > 0 && input.validate) {
    const hardIssues = await input.validate(outcome.candidates)
    if (hardIssues.length) {
      outcome = {
        ...outcome,
        status: 'blocked',
        issues: [...outcome.issues, ...hardIssues.map(item => creativeIssue({
          code: item.code,
          path: '$.storyArcs',
          message: item.message,
          disposition: 'blocking',
          action: 'repair-once',
        }))],
      }
    }
  }

  const repairable = outcome.issues.some(issue => issue.suggestedAction === 'repair-once')
  let repair: CreativeArtifactV1['repair'] = null
  const shouldRepair = policy.allowAutomaticRepair && repairable
  const notSent = shouldRepair && input.assertBeforeModelCall
    ? await checkCreativeRepairAdmissionV1(input.assertBeforeModelCall, outcome.status) : null
  if (notSent) {
    outcome = { ...outcome, status: outcome.status === 'blocked' ? 'blocked' : 'manual-repair',
      issues: [...outcome.issues, notSent] }
  } else if (shouldRepair) {
    const repairIssues = outcome.issues.filter(issue => issue.suggestedAction === 'repair-once')
    const repairTargetIssueCodes = [...new Set(repairIssues.map(issue => issue.code))]
    const repairTarget = input.prepared.snapshot.arcs
      ?.find(arc => arc.id === input.prepared.mutation.targetArcId)
    const repairMessages = buildStoryArcRepairMessagesV1({
      raw: first.output,
      issues: repairIssues,
      kind: input.prepared.kind,
      mutation: input.prepared.mutation,
      validStageIds: repairTarget ? parseStages(repairTarget.stages).map(stage => stage.id) : [],
      snapshot: input.prepared.snapshot,
      instructions: input.prepared.input.instructionResources,
    })
    const reservation = input.budget.reserveCall({
      label: t('callRepair'),
      messages: repairMessages,
      maxOutputTokens,
    })
    let repaired: StoryArcRawModelResultV1 | null = null
    let repairRefused = false
    const repairDispatch = dispatchResult()
    try {
      repaired = await runRaw(repairMessages, 1, repairDispatch)
      input.budget.settleCall(reservation, repaired.output)
      calls.push(await buildCreativeCallEvidenceV1({
        callIndex: 2,
        purpose: 'repair',
        messages: repairMessages,
        modelIdentity: repaired.modelIdentity ?? input.prepared.modelIdentity,
        result: repaired,
      }))
      const next = storyArcCreativeParseOutcomeV1(
        repaired.output,
        input.prepared.snapshot,
        input.prepared.kind,
        input.prepared.mutation,
      )
      if (next.candidates.length > 0 && input.validate) {
        const hardIssues = await input.validate(next.candidates)
        if (hardIssues.length) {
          next.status = 'blocked'
          next.issues.push(...hardIssues.map(item => creativeIssue({
            code: item.code,
            path: '$.storyArcs',
            message: item.message,
            disposition: 'blocking',
            action: 'replan',
          })))
        }
      }
      outcome = next
    } catch (error) {
      const cancelled = modelDispatchWasCancelledV1(repairDispatch)
      if (error instanceof ModelDispatchGuardRejectedV1 || cancelled) {
        input.budget.releaseUnsentCall(reservation)
        repairRefused = true
        outcome = { ...outcome, status: outcome.status === 'blocked' ? 'blocked' : 'manual-repair',
          issues: [...outcome.issues, creativeRepairRefusalIssueV1(error, outcome.status, cancelled)] }
      } else {
        input.budget.settleFailedCall(reservation)
        calls.push(await buildCreativeCallEvidenceV1({
          callIndex: 2,
          purpose: 'repair',
          messages: repairMessages,
          modelIdentity: input.prepared.modelIdentity,
          failed: true,
        }))
        const wasBlocked = outcome.status === 'blocked'
        if (!wasBlocked) outcome.status = 'manual-repair'
        outcome.issues.push(creativeIssue({
          code: 'story-arc-repair-provider-failed',
          path: '$',
          message: '唯一一次定向修复调用失败；已停止自动调用并保留首次产物。',
          disposition: wasBlocked ? 'blocking' : 'repairable',
          action: 'edit',
          deterministic: false,
        }))
      }
    }
    if (!repairRefused) repair = {
      version: 1,
      sourceTextHash: await hashCanonicalValue(first.output),
      targetIssueCodes: repairTargetIssueCodes,
      callIndex: 2,
      result: repaired == null
        ? 'failed'
        : outcome.status === 'ready'
          ? 'repaired'
          : outcome.candidates.length > 0
            ? 'partial'
            : 'failed',
    }
  }

  const artifact = parseCreativeArtifactV1({
    version: 1,
    policyVersion: 'creative-reliability-v1',
    status: outcome.status,
    qualityMode: input.qualityMode,
    originalText: first.output,
    editableText: outcome.editableText,
    validFragments: outcome.validFragments,
    rejectedFragments: outcome.rejectedFragments,
    issues: outcome.issues,
    assumptions: mergeProvisionalAssumptionsV1(
      input.prepared.input.narrativeBrief.assumptions,
      outcome.assumptions,
    ),
    canonEvidenceRefs: [],
    callEvidence: calls,
    repair,
  })
  return {
    output: outcome.candidates,
    draft: outcome.editableText,
    artifact,
  }
}

function buildStoryArcMessages(input: StoryArcCopilotInput): ChatMessage[] {
  const locale = input.mutation.instructionLanguage?.locale ?? 'zh-CN'
  const t = storyArcGenerationTranslatorV1(locale, input.instructionResources?.messages)
  const brief = () => formatNarrativeBriefForPromptV1(input.narrativeBrief, locale, input.instructionResources?.brief)
  if (input.mutation.stageEvents) {
    const { arc, stage, request } = readStoryArcStageEventTargetV1(input.snapshot, input.mutation)
    return [{ role: 'system', content: t('eventSystem', { eventRules: request.kind === 'append'
      ? t('eventAppendRules', { additionalEvents: STORY_ARC_STAGE_EVENT_LIMITS_V1.additionalEvents, eventChars: MAX_EVENT_CHARS }) : t('eventSortRules') }) },
    { role: 'user', content: [input.inputGuidance, t('eventTargetSection', { target: JSON.stringify({
      arcId: arc.id, arcName: arc.name, stageId: stage.id, title: stage.title, description: stage.description,
      keyEvents: stage.keyEvents, turningPoint: stage.turningPoint,
    }) }), t('authorSection', { request: input.authorRequest }), brief(),
    t('eventContextSection', { context: input.assembled.text || t('noEventContext') })].join('\n\n') }]
  }
  const target = input.mutation.operation === 'create' ? undefined : input.snapshot.arcs?.find(arc => arc.id === input.mutation.targetArcId)
  const operationKeys = { create: 'operationCreate', expand: 'operationExpand', polish: 'operationPolish', rewrite: 'operationRewrite', replan: 'operationReplan' } as const
  const kindKeys = { main: 'kindMain', sub: 'kindSub', mixed: 'kindMixed' } as const
  const supplemental = input.supplementalContext.trim() ? t('upstreamSection', { context: input.supplementalContext.trim() }) : ''
  return [{
    role: 'system',
    content: t('fullSystem', { kindInstruction: t(kindKeys[input.kind]), stageRules: t(target ? 'stageRulesTransform' : 'stageRulesCreate'),
      projectName: input.projectName, operationInstruction: t(operationKeys[input.mutation.operation]), example: t('example') }),
  }, {
    role: 'user', content: [input.inputGuidance, t('titleSection', { title: input.projectName }),
      ...(target ? [t('targetSection', { target: JSON.stringify({
        id: target.id, name: target.name, type: target.type, description: target.description,
        stages: parseAuthorStoryStagesV1(target.stages).map(stage => ({ stageId: stage.id, title: stage.title, description: stage.description,
          keyEvents: stage.keyEvents, ...(stage.turningPoint === undefined ? {} : { turningPoint: stage.turningPoint }),
          ...(stage.startVolume === undefined ? {} : { startVolume: stage.startVolume }), ...(stage.endVolume === undefined ? {} : { endVolume: stage.endVolume }),
        })),
      }, null, 2) })] : []), t('authorSection', { request: input.authorRequest + supplemental }), brief(),
      t('contextSection', { context: input.assembled.text || t('noContext') }),
    ].join('\n\n'),
  }]
}

function toStoredStages(
  candidate: StoryArcCopilotCandidate,
  target?: NonNullable<StoryArcCopilotSnapshot['arcs']>[number],
): StoryStage[] {
  const retained = new Map((target ? parseAuthorStoryStagesV1(target.stages) : []).map(stage => [stage.id, stage]))
  return candidate.stages.map(stage => {
    const original = stage.stageId === undefined ? undefined : retained.get(stage.stageId)
    // Unknown author fields are not model-editable. Known optional fields are
    // replaced by the explicit whole-stage candidate, including absence.
    const { turningPoint: _turningPoint, startVolume: _startVolume, endVolume: _endVolume, ...authorFields } = original ?? {}
    return {
      ...authorFields,
      id: original?.id ?? nanoid(8),
      title: stage.title,
      description: stage.description,
      keyEvents: [...stage.keyEvents],
      ...(stage.turningPoint === undefined ? {} : { turningPoint: stage.turningPoint }),
      ...(stage.startVolume === undefined ? {} : { startVolume: stage.startVolume }),
      ...(stage.endVolume === undefined ? {} : { endVolume: stage.endVolume }),
    }
  })
}

interface StoryArcAuthoringAdoptionAuthorityV1 {
  tables: readonly Table[]
  assertCurrent(transaction: Transaction): Promise<void>
  record(rows: StoryArc[], adopted: AdoptResult, transaction: Transaction): Promise<void>
}

async function adoptCandidates(input: {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  snapshot: StoryArcCopilotSnapshot
  candidates: StoryArcCopilotCandidate[]
  mutation?: StoryArcMutationRequestV1
  producerRunId?: number
  producerCandidateHash?: string
  assertCommitAuthority?: () => Promise<void>
  authority?: StoryArcAuthoringAdoptionAuthorityV1
}): Promise<{ writtenCount: number; ids: number[] }> {
  const scope = await resolveScope({ projectId: input.projectId, scope: input.scope })
  const mutation = input.mutation ?? { operation: 'create' }
  const { authority } = input
  if (authority && mutation.operation !== 'create') throw new SfProjectCopyError('/source_893e9ab9fa0708cbd7af4b99', '画布故事线采纳只接受新增候选。')
  return db.transaction('rw', scopeTransactionTables(
    db.storyArcs,
    db.storyCores,
    db.storylineProgress,
    db.storylineCrossings,
    db.agentRuns,
    ...(authority?.tables ?? []),
  ), async transaction => {
    await authority?.assertCurrent(transaction)
    await input.assertCommitAuthority?.()
    // Do not run WebCrypto in the IndexedDB write transaction. The transactional
    // reader compares the exact intent identity/values and then reuses the
    // already verified frozen hash, keeping stale validation and adoption atomic.
    const current = await readSnapshotForAtomicAdoption(scope, input.snapshot.storyIntent, authority && transaction)
    if (current.serialized !== input.snapshot.serialized) throw new StoryArcCopilotStaleError()
    const issues = candidateIssues(input.candidates, current, 'mixed', mutation)
      .filter(issue => issue.code !== 'story-arc-kind-mismatch')
    if (issues.length) throw new LocalizedFailure(creativeIssueSummary(issues))
    const projectionMetadata = storyArcIntentProjectionMetadataV1({
      intent: input.snapshot.storyIntent,
      producerRunId: input.producerRunId,
      producerCandidateHash: input.producerCandidateHash,
    })
    if (mutation.operation !== 'create') {
      const target = current.arcs?.find(arc => arc.id === mutation.targetArcId)
      const candidate = input.candidates[0]
      if (!target?.id || !candidate) throw new StoryArcCopilotStaleError()
      const storedStages = mutation.stageEvents ? storedStoryArcStageEventsV1(input.candidates, current, mutation) : toStoredStages(candidate, target)
      const result = await adopt({
        projectId: input.projectId,
        scope,
        worldGroupId: input.worldGroupId,
        target: 'storyArcs',
        recordId: target.id,
        mode: 'replace',
        data: {
          ...(mutation.stageEvents ? {} : { name: candidate.name, type: candidate.type, description: candidate.description }),
          stages: stringifyStages(storedStages),
          ...(mutation.stageEvents ? {} : projectionMetadata),
        },
      })
      if (
        result.written.length !== 1
        || result.unknown.length
        || result.typeErrors.length
        || result.fkErrors.length
        || result.skipped.length
      ) throw new SfProjectCopyError("/source_7fd0f188c0e35c41b55498c8", '故事线变换候选未能原子更新目标记录，已回滚。')
      if (!mutation.stageEvents) await updateStoryArcStagesLifecycle({
        arcId: target.id,
        stages: stringifyStages(storedStages),
        validStageIds: storedStages.map(stage => stage.id),
      })
      await input.assertCommitAuthority?.()
      return { writtenCount: 1, ids: [target.id] }
    }
    const result = await adopt({
      projectId: input.projectId,
      scope,
      worldGroupId: input.worldGroupId,
      target: 'storyArcs',
      mode: 'add-many',
      data: input.candidates.map(candidate => ({
        name: candidate.name,
        type: candidate.type,
        description: candidate.description,
        stages: stringifyStages(toStoredStages(candidate)),
        ...projectionMetadata,
      })),
    }, authority && { transaction, bindStoryArcCreationTransaction: true })
    if (
      result.written.length !== input.candidates.length
      || result.unknown.length
      || result.typeErrors.length
      || result.fkErrors.length
      || result.skipped.length
    ) throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_01cc15126dc1fbc8761c94e6", `故事线候选只写入 ${sfErrorP0}/${sfErrorP1} 项，已回滚。`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(result.written.length)}`, `${(input.candidates.length)}`)
    if (authority) {
      const table = transaction.table<StoryArc, number>(db.storyArcs.name)
      const rows = await table.bulkGet(result.written.map(row => row.id))
      if (rows.some(row => !row || row.projectId !== scope.projectId || row.workId !== scope.workId
        || (row.worldGroupId ?? null) !== input.worldGroupId)
        || input.candidates.some(candidate => !rows.some(row => row && storyArcCandidateMatchesRowV1(candidate, row)))) {
        throw new SfProjectCopyError('/source_753d666d1925a1005d655eab', '未能回读原作品中新增的故事线及各阶段。')
      }
      await authority.record(rows as StoryArc[], result, transaction)
    }
    await input.assertCommitAuthority?.()
    return { writtenCount: result.written.length, ids: result.written.map(row => row.id) }
  })
}

export async function adoptRestoredStoryArcCandidate(input: {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  snapshot: StoryArcCopilotSnapshot
  draft: string
  producerRunId?: number
  producerCandidateHash?: string
  mutation?: StoryArcMutationRequestV1
  assertCommitAuthority?: () => Promise<void>
  authority?: StoryArcAuthoringAdoptionAuthorityV1
}): Promise<{ writtenCount: number; ids: number[] }> {
  return adoptCandidates({
    ...input,
    candidates: parseStoryArcCandidateDraftForMutationV1(input.draft, input.snapshot, input.mutation ?? { operation: 'create' }),
  })
}

export function storyArcCandidateMatchesRowV1(
  candidate: StoryArcCopilotCandidate,
  row: StoryArc,
): boolean {
  if (
    normalizeIdentity(candidate.name) !== normalizeIdentity(row.name)
    || candidate.type !== row.type
    || candidate.description !== (row.description ?? '')
  ) return false
  const stages = parseStages(row.stages)
  if (stages.length !== candidate.stages.length) return false
  return candidate.stages.every((expected, index) => {
    const actual = stages[index]
    return actual != null
      && (expected.stageId === undefined || expected.stageId === actual.id)
      && expected.title === actual.title
      && expected.description === actual.description
      && JSON.stringify(expected.keyEvents) === JSON.stringify(actual.keyEvents)
      && (expected.turningPoint ?? '') === (actual.turningPoint ?? '')
      && (expected.startVolume ?? null) === (actual.startVolume ?? null)
      && (expected.endVolume ?? null) === (actual.endVolume ?? null)
  })
}

export function storyArcModelRouteV1(input: { projectId: number; routingCategory?: string;
  generationOverrides?: { temperature?: number; maxTokens?: number } }): AICallMeta {
  return { category: input.routingCategory ?? 'agent.outline.story-arcs', projectId: input.projectId, contextOverflowPolicy: 'reject', configOverrides: {
    ...(input.generationOverrides?.maxTokens != null ? { maxTokens: input.generationOverrides.maxTokens } : {}),
    temperature: input.generationOverrides?.temperature ?? 0.55,
  } }
}

export async function prepareStoryArcCopilot(
  input: {
    locale?: LangCode
    projectId: number
    scope?: WorkspaceScope
    worldGroupId: number | null
    authorRequest: string
    skillId?: AgentSkillId
    supplementalContext?: string
    routingCategory?: string
    contextProfile?: AgentContextProfile
    configOverride?: AIConfig
    modelAuthority?: StoryArcModelAuthorityV1
    generationOverrides?: { temperature?: number; maxTokens?: number }
    contextCompressionRuntime?: AgentContextCompressionRuntimeV1
    inheritedAssumptions?: readonly CreativeAssumptionV1[]
    mutationRequest?: StoryArcMutationRequestV1
    signal?: AbortSignal
  },
  dependencies: StoryArcCopilotDependencies = {},
): Promise<PreparedStoryArcCopilot> {
  const originalMutation = parseStoryArcMutationRequestV1(input.mutationRequest ?? { operation: 'create' })
  if (originalMutation.instructionLanguage && input.locale !== undefined && input.locale !== originalMutation.instructionLanguage.locale) throw new StoryArcInstructionErrorV1('errorInvalid')
  input = { ...input, ...(input.scope ? { scope: { ...input.scope } } : {}), mutationRequest: originalMutation,
    ...(input.configOverride ? { configOverride: structuredClone(input.configOverride) } : {}),
    ...(input.generationOverrides ? { generationOverrides: { ...input.generationOverrides } } : {}),
    ...(input.inheritedAssumptions ? { inheritedAssumptions: structuredClone(input.inheritedAssumptions) } : {}) }
  const request = assertAuthorRequest(input.authorRequest)
  const locale = originalMutation.instructionLanguage?.locale ?? input.locale ?? 'zh-CN'
  const requestedLanguage = originalMutation.instructionLanguage ?? (input.locale === undefined ? undefined : await captureStoryArcInstructionLanguageV1(locale))
  const language = requestedLanguage ? Object.freeze({ ...requestedLanguage }) : undefined
  const instructionResources = language ? await restoreStoryArcInstructionsV1(language) : undefined
  const mutation = { ...originalMutation, ...(language ? { instructionLanguage: language } : {}) }
  const t = storyArcGenerationTranslatorV1(locale, instructionResources?.messages)
  const skill = resolveAgentSkillV1('outline', input.skillId ?? 'outline.story-arcs')
  if (skill.executionMode !== 'story-arcs') throw new SfProjectCopyError("/source_86785983d1066577cecaf472", '故事线 Copilot 只接受 outline.story-arcs Skill。')
  const project = await db.projects.get(input.projectId)
  if (!project) throw new SfProjectCopyError("/source_0f5ac0f0ed2a30154840433e", '项目不存在。')
  if (project.enableMultiWorld && input.worldGroupId == null) {
    throw new SfProjectCopyError("/source_0e5a1866f09d5ddc59009e8d", '多世界项目必须先选择一个世界，才能生成故事线。')
  }
  const worldGroupId = project.enableMultiWorld ? input.worldGroupId : null
  const readScope = input.scope ?? await resolveReadScopeLike(input.projectId)
  const scope = readScope
  const work = await db.works.get(scope.workId)
  if (!work || work.projectId !== input.projectId || work.worldId !== scope.worldId) {
    throw new SfProjectCopyError("/source_90f351385f24ab7aa8fff964", '当前 Work 不存在或不属于请求作用域。')
  }
  const before = await readSnapshot(input.projectId, scope)
  const targetArc = mutation.operation === 'create'
    ? undefined
    : before.arcs?.find(arc => arc.id === mutation.targetArcId)
  if (mutation.operation !== 'create' && !targetArc) {
    throw new SfProjectCopyError("/source_c0b6c31a47571314f7572e0b", '目标故事线不存在或不属于当前作品。')
  }
  if (mutation.stageEvents) readStoryArcStageEventTargetV1(before, mutation)
  const routingCategory = input.routingCategory ?? 'agent.outline.story-arcs'
  const config = input.modelAuthority?.config ?? input.configOverride ?? resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: routingCategory },
  ).config
  const contextProfile = input.contextProfile ?? 'balanced'
  const contextPolicy = resolveAgentContextPolicy(skill.contextTaskKind, contextProfile)
  const compression = input.contextCompressionRuntime
    ? createAgentContextCompressionSessionV1({
        locale,
        policy: skill.contextCompression,
        config,
        projectId: input.projectId,
        authorRequest: request,
        routingCategory,
        signal: input.signal,
        runtime: input.contextCompressionRuntime,
      })
    : undefined
  const gatewayRequired = isContextGatewayRequiredForWriteTargetV1(skill, 'storyArcs.name')
  if (gatewayRequired && !scope) {
    throw new SfProjectCopyError("/source_fccee0d2cb78a3ad648a8acb", '故事线 Gateway required 写入需要完整的当前 WorkspaceScope。')
  }
  const mandatoryIntentResourceKeys = before.storyIntent.ragDocumentId
    ? STORY_INTENT_FIELDS_V1
        .filter(field => before.storyIntent.values[field].trim())
        .map(field => `story-core-field:${before.storyIntent.ragDocumentId}:field:${field}`)
    : []
  const mandatoryTargetResourceKeys = targetArc?.ragDocumentId
    ? [`story-arc:${targetArc.ragDocumentId}`]
    : []
  const targetResources = await canonRowResourceKeysV1('storyArcs', targetArc
    ? { ...targetArc, id: targetArc.id ?? undefined, projectId: input.projectId } : undefined)
  const mandatoryTargetFieldResourceKeys = ['name', 'type', 'description', 'stages']
    .flatMap(field => targetResources.fields[field] ? [targetResources.fields[field]] : [])
  const mandatoryTargetProgressResourceKeys = targetArc
    ? (await Promise.all((before.progress ?? [])
        .filter(row => row.arcId === targetArc.id && row.ragDocumentId)
        .map(row => canonRowResourceKeysV1('storylineProgress', { ...row, projectId: input.projectId }))))
        .flatMap(keys => keys.record ? [keys.record] : [])
    : []
  const mandatoryTargetCrossingResourceKeys = targetArc
    ? (await Promise.all((before.crossings ?? [])
        .filter(row => (row.arcIdA === targetArc.id || row.arcIdB === targetArc.id) && row.ragDocumentId)
        .map(row => canonRowResourceKeysV1('storylineCrossings', { ...row, projectId: input.projectId }))))
        .flatMap(keys => keys.record ? [keys.record] : [])
    : []
  if (gatewayRequired && targetArc && mandatoryTargetResourceKeys.length === 0) {
    throw new SfProjectCopyError("/source_f667c68f9bca841150aa1ced", '目标故事线缺少稳定资源身份，不能启动变换候选。')
  }
  const mandatoryResourceKeys = [
    ...mandatoryIntentResourceKeys,
    ...mandatoryTargetResourceKeys,
    ...mandatoryTargetFieldResourceKeys,
    ...mandatoryTargetProgressResourceKeys,
    ...mandatoryTargetCrossingResourceKeys,
  ]
  const contextGatewayExecution = gatewayRequired
    ? await executeContextGatewayV1({
    modelConfig: config,
        skill,
        scope: scope!,
        ...(language ? { locale } : {}),
        worldGroupId,
        budgetTokens: Math.min(contextPolicy.maxInputTokens, skill.contextGateway!.maxRetrievedTokens),
        query: t('query', { request }),
        ...(mandatoryResourceKeys.length ? {
          mandatoryResourceKeys,
          mandatoryFullResourceKeys: [
            ...mandatoryTargetResourceKeys,
            ...mandatoryTargetProgressResourceKeys,
            ...mandatoryTargetCrossingResourceKeys,
          ],
          mandatoryOriginalResourceKeys: [
            ...mandatoryIntentResourceKeys,
            ...mandatoryTargetFieldResourceKeys,
          ],
          targetResourceKeys: mandatoryTargetResourceKeys.length
            ? mandatoryTargetResourceKeys
            : mandatoryIntentResourceKeys,
        } : {}),
        additionalReadsEnabled: false,
        signal: input.signal,
      })
    : undefined
  const assembled = contextGatewayExecution
    ? assembleContextGatewayPacketV1(contextGatewayExecution, contextPolicy.maxInputTokens)
    : await assembleContext({
        ...(language ? { locale } : {}),
        projectId: input.projectId,
        scope,
        worldGroupId,
        modelConfig: config, provider: config.provider,
        model: config.model,
        sourceKeys: [...skill.contextSourceKeys],
        inputBudgetMaxTokens: contextPolicy.maxInputTokens,
        sourceBudgetScale: contextPolicy.sourceBudgetScale,
        sourceTransformer: compression?.sourceTransformer,
      })
  const snapshot = await readSnapshot(input.projectId, scope)
  if (before.serialized !== snapshot.serialized) throw new StoryArcCopilotStaleError()
  const inputState = contextGatewayExecution
    ? projectContextGatewayInputStateV1(skill, contextGatewayExecution, assembled)
    : resolveAgentSkillInputStateV1(skill, [assembled])
  const contextEvidence = attachAgentContextInputStateV1(
    evidenceFromContextResult(contextProfile, assembled),
    inputState,
  )
  if (contextGatewayExecution) {
    contextEvidence.inputStateSourceKeys = contextGatewayInputStateSourceKeysV1(skill, contextGatewayExecution)
  }
  const kind = targetArc?.type ?? resolveStoryArcRequestKindV1(request, language?.locale)
  const narrativeBrief = buildNarrativeBriefV1({
    authorRequest: request,
    assembled,
    inheritedAssumptions: input.inheritedAssumptions,
    ...(instructionResources ? { locale, messages: instructionResources.brief, gateway: contextGatewayExecution } : {}),
  })
  const nodeInput: StoryArcCopilotInput = {
    projectId: input.projectId,
    projectName: work.title,
    scope,
    worldGroupId,
    authorRequest: request,
    supplementalContext: input.supplementalContext ?? '',
    inputGuidance: instructionResources ? storyArcInputGuidanceV1(locale, skill, inputState, () => buildAgentSkillInputGuidanceV1(skill, inputState), instructionResources) : buildAgentSkillInputGuidanceV1(skill, inputState),
    kind,
    mutation,
    assembled,
    narrativeBrief,
    snapshot,
    config,
    routingCategory,
    generationOverrides: input.generationOverrides,
    signal: input.signal,
    ...(instructionResources ? { instructionResources } : {}),
  }
  const route = storyArcModelRouteV1({ projectId: input.projectId, routingCategory, generationOverrides: input.generationOverrides })
  const runRaw: PreparedStoryArcCopilot['runRaw'] = async (messages, result = {}, authorize) => {
    if (language) {
      const previous = result.beforeModelDispatch
      result.beforeModelDispatch = async () => { await previous?.(); await assertCurrentStoryArcInstructionLanguageV1(language) }
      if (dependencies.runAI) {
        // The injected evaluator has no transport lifecycle. Record only its
        // local guard boundary so cancellation cannot spend a model reservation.
        const previousLifecycle = result.requestLifecycle
        result.requestLifecycle = { phase: 'pre-dispatch', responseStatus: null }
        delete result.modelDispatchGuardCancelled
        await assertModelDispatchGuardV1(result, input.signal)
        if (previousLifecycle) result.requestLifecycle = previousLifecycle
        else delete result.requestLifecycle
      }
    }
    const startedAt = Date.now()
    if (input.modelAuthority) result.beforeModelDispatch = input.modelAuthority.assertMayDispatch
    const resolution = authorize ? resolveRequestConfig(config, route) : undefined
    if (authorize && resolution) {
      const upstream = result.beforeModelDispatch
      result.beforeModelDispatch = async () => { await upstream?.(); await authorize(resolution.config) }
      if (dependencies.runAI) throw new SfProjectCopyError('/source_6119d9d818ea2f3a3ca12c0a', '授权的故事线节点需要可核验的模型连接。')
    }
    const output = dependencies.runAI
      ? await dependencies.runAI(messages)
      : await chat(messages, config, route, input.signal, result,
        supportsVerifiedJsonObjectResponseV1(resolution?.config.provider ?? config.provider) ? { responseFormat: 'json_object' } : undefined, resolution)
    return {
      output,
      ...(result.usage ? { usage: result.usage } : {}),
      ...(resolution && { modelIdentity: { provider: resolution.config.provider, model: resolution.config.model } }),
      durationMs: Math.max(0, Date.now() - startedAt),
    }
  }
  const node = createStoryArcCopilotNode(nodeInput, {
    ...dependencies,
    runAI: async messages => (await runRaw(messages)).output,
  })
  return {
    node,
    prepared: prepareGenerationNode(node, nodeInput),
    input: nodeInput,
    contextSources: assembled.included,
    contextEvidence,
    snapshot,
    kind,
    mutation,
    label: t(mutation.stageEvents ? mutation.stageEvents.kind === 'append' ? 'labelAppend' : 'labelSort' : mutation.operation === 'create'
      ? kind === 'main' ? 'labelMain' : kind === 'sub' ? 'labelSub' : 'labelMixed'
      : ({ expand: 'labelExpand', rewrite: 'labelRewrite', polish: 'labelPolish', replan: 'labelReplan' } as const)[mutation.operation]),
    modelIdentity: { provider: config.provider, model: config.model },
    contextGatewayExecution,
    runRaw,
  }
}

export function createStoryArcCopilotNode(
  input: StoryArcCopilotInput,
  dependencies: StoryArcCopilotDependencies = {},
): PreparedStoryArcCopilot['node'] {
  const language = input.mutation.instructionLanguage ? parseStoryArcInstructionLanguageV1(input.mutation.instructionLanguage) : undefined
  const readCurrent = dependencies.readCurrent ?? (() => readSnapshot(input.projectId, input.scope))
  const saveCandidates = dependencies.saveCandidates ?? (candidates => adoptCandidates({
    projectId: input.projectId,
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    snapshot: input.snapshot,
    candidates,
    mutation: input.mutation,
  }))
  const runAI = dependencies.runAI ?? (messages => chat(messages, input.config, {
    category: input.routingCategory,
    projectId: input.projectId,
    // B20a: same rule as the prepared runRaw path — explicit author limits
    // only; no fixed 10k wire quota on direct node construction.
    configOverrides: {
      ...(input.generationOverrides?.maxTokens != null
        ? { maxTokens: input.generationOverrides.maxTokens }
        : {}),
      temperature: input.generationOverrides?.temperature ?? 0.55,
    },
    contextOverflowPolicy: 'reject',
  }, input.signal, language ? { beforeModelDispatch: () => assertCurrentStoryArcInstructionLanguageV1(language) } : undefined, supportsVerifiedJsonObjectResponseV1(input.config.provider)
    ? { responseFormat: 'json_object' }
    : undefined))
  const parseCandidateForMutationModel = (raw: string) => input.mutation.stageEvents
    ? parseStoryArcCandidateDraftForMutationV1(raw, input.snapshot, input.mutation)
    : parseStoryArcModelResponseV2(raw, input.snapshot, input.mutation)
  return {
    id: `agent.outline.story-arcs:${input.projectId}:${input.worldGroupId ?? 'global'}:${input.kind}:${input.mutation.operation}:${input.mutation.targetArcId ?? 'new'}:${input.snapshot.serialized.length}${input.mutation.stageEvents ? `:${input.mutation.stageEvents.kind}:${encodeURIComponent(input.mutation.stageEvents.stageId)}` : ''}`,
    kind: 'outline.story-arcs',
    editableInput: true,
    assembleInput: buildStoryArcMessages,
    run: async messages => {
      if (language) await assertCurrentStoryArcInstructionLanguageV1(language)
      return parseCandidateForMutationModel(await runAI(messages))
    },
    gate: output => {
      const issues = candidateIssues(output, input.snapshot, input.kind, input.mutation)
      return { status: issues.length ? 'blocked' : 'pass', issues }
    },
    adopt: async output => {
      const current = await readCurrent()
      if (current.serialized !== input.snapshot.serialized) throw new StoryArcCopilotStaleError()
      const candidates = input.mutation.stageEvents ? assertStoryArcStageEventCandidatesV1(output, current, input.mutation) : parseStoryArcCandidateDraftForMutationV1(JSON.stringify(output), current, input.mutation)
      const issues = candidateIssues(candidates, current, input.kind, input.mutation)
      if (issues.length) throw new LocalizedFailure(creativeIssueSummary(issues))
      return saveCandidates(candidates)
    },
  }
}
