import { ProjectCopyError as SfProjectCopyError2 } from "../../../i18n/project-copy-value"
import { getLang, type LangCode } from '../../../i18n'
import { isLangCode } from '../../../i18n/catalog'
import { referenceDimensionLabel } from '../../../i18n/reference-dimensions'
import { formatProjectCopyText } from '../../../i18n/project-copy-value'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../../i18n/project-copy'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError, ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import { storeReferenceProgressV1, restoreReferenceProgressV1, type StoredReferenceProgressV1 } from '../../reference-analysis/progress-evidence'
import { readAgentRunArtifactExactV1 } from '../../memory/artifact-store'
import { runAdaptiveReferenceRequestsV1, isReferenceContextRejectionV1, referenceSelectionContextV1, reviewReferenceAcrossBatchesV1, type ReferenceGlobalProgressV1, type ReferenceCompletedAnswerV1 } from '../../reference-analysis/adaptive-requests'
import { referenceServiceInputLimit } from '../../reference-analysis/request-capacity'
import { prepareModelCapacityV1 } from '../../ai/model-capacity'
import { recordCreationModelRequestV1, recordCreationModelResponseV1, recordUnavailableCreationResponseV1, recordCreationNativeRequestV1, handoffCreationNativeReceiptV1 } from './creation-response-evidence'
import type { ChatResult } from '../../ai/client'
import { chat, resolveRequestConfig, describeResolvedAIRequestSettingsV1 } from '../../ai/client'
import { getAIConfigRequiredError, isAIConfigReady } from '../../ai/config-readiness'
import {
  formatReferenceDerivedBaselineV1,
  readReferenceDerivedBaselineV1,
  type ReferenceDerivedBaselineV1,
  type ReferenceDerivedModeV1,
} from '../../reference-analysis/derived-agent-baseline'
import {
  buildReferenceDerivedMessagesV1,
  buildReferenceCrossRangeMessagesV1,
  parseReferenceDerivedResultStrictV1,
  readReferenceDerivedPromptTemplateSnapshotV1,
  readReferenceDerivedPromptTemplateV1,
} from '../../reference-analysis/derived-agent-plan'
import { assembleContext } from '../../registry/assemble-context'
import { adoptionSkipReason, adopt, hashAdoptFieldValueV1 } from '../../registry/adopt'
import type { AgentRunRecord, AIConfig, ChatMessage, WorkspaceScope } from '../../types'
import { db } from '../../db/schema'
import { readOwnedRows } from '../../workspace/scope'
import { createAgentSkillExecutionBindingV1 } from '../execution-binding'
import { getAgentSkillV1 } from '../skill-registry'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from './checkpoint'
import { createContextManifestFromAssemblyV1 } from './context-manifest'
import {
  appendAgentRunEventV1,
  createAgentRunV1,
  readAgentRunV1,
  staleAgentRunVerificationV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { canonicalStringify, hashCanonicalValue, hashCanonicalValueInTransactionV1 } from './hash'
import { createVerificationReceiptV1 } from './verification-receipt'

export const REFERENCE_DERIVED_VERIFIER_SET_V1 = 'reference-derived-terminal-v1' as const
export const REFERENCE_DERIVED_CONTEXT_SOURCE_KEYS_V1 = ['referenceDerivedBaseline'] as const

type RunAI = (messages: ChatMessage[]) => Promise<string>

export interface ReferenceDerivedRequestV1 {
  instructionLocale?: LangCode
  mode: ReferenceDerivedModeV1
  runId: number
}

export interface ReferenceDerivedCandidateV1 {
  version: 1
  kind: 'reference-derived-candidate'
  portable: false
  projectId: number
  worldId: number
  workId: number
  request: ReferenceDerivedRequestV1
  baseline: ReferenceDerivedBaselineV1
  baselineHash: string
  sourceBaselineHash: string
  originalRunOutputHash: string
  originalReferenceOutputHash: string
  contextManifestHash: string
  contextInputHash: string
  promptTemplateHash: string
  promptHash: string
  modelOutputHash: string
  /** promptHash is the immutable initial plan; these are the actual transmitted request/response roots. */
  execution?: {
    version: 1
    kind: 'reference-batch-execution'
    requestHashes: string[]
    responseHashes: string[]
    ranges: Array<{ start: number; end: number }>
    resultKind: 'model-response' | 'derived-composition'
  }
  resultJson: string
  resultHash: string
  candidateHash: string
}

interface ReferenceDerivedAdoptionIntentV1 {
  version: 1
  kind: 'reference-derived-adoption-intent'
  portable: false
  candidate: ReferenceDerivedCandidateV1
  operationFingerprint?: string
  intentHash: string
}

type AssertAuthority = (transaction?: Transaction) => Promise<void>
interface ReferenceDerivedDecisionInputV1 {
  scope: WorkspaceScope
  runId: number
  expectedLastSequence?: number
  expectedCandidateHash?: string
  operationFingerprint?: string
  assertCommitAuthority?: AssertAuthority
}

export type ReferenceDerivedBoundaryV1 =
  | 'model.requested'
  | 'model.responded'
  | 'batch.checkpoint'
  | 'candidate.checkpoint'
  | 'candidate.persisted'

export type ReferenceDerivedAdoptionBoundaryV1 =
  | 'intent.checkpoint'
  | 'confirmation.recorded'
  | 'adoption.started'
  | 'formal.run-written'
  | 'formal.projection-written'
  | 'formal.written'
  | 'adoption.committed'
  | 'step.succeeded'
  | 'verification.started'
  | 'verification.accepted'

interface PreparedReferenceDerivedInputV1 {
  baseline: ReferenceDerivedBaselineV1
  baselineHash: string
  sourceBaselineHash: string
  originalRunOutputHash: string
  originalReferenceOutputHash: string
  assembled: Awaited<ReturnType<typeof assembleContext>>
  contextInputHash: string
  promptTemplateHash: string
  promptHash: string
  messages: ChatMessage[]
}

function exactKeys(row: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(row)
  if (actual.length !== keys.length || actual.some(key => !keys.includes(key))) {
    throw ((sfErrorP04) => new SfProjectCopyError("/source_a6e54eb748fde1ce88ff6aa2", `${sfErrorP04}字段不在允许闭集。`, {p0: sfErrorP04}))(sfCopyParameter(label))
  }
}

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

function sameValue(left: unknown, right: unknown): boolean {
  return canonicalStringify(left) === canonicalStringify(right)
}

function stepId(mode: ReferenceDerivedModeV1): `inspiration:reference-${ReferenceDerivedModeV1}` {
  return `inspiration:reference-${mode}`
}

function skillId(mode: ReferenceDerivedModeV1): `inspiration.reference-${ReferenceDerivedModeV1}` {
  return `inspiration.reference-${mode}`
}

function outputField(mode: ReferenceDerivedModeV1): 'analysisSummary' | 'mergedCharacters' {
  return mode === 'summary' ? 'analysisSummary' : 'mergedCharacters'
}

function runOutputValue(baseline: ReferenceDerivedBaselineV1): string | null | undefined {
  return baseline.output.runPresent ? baseline.output.runValue : undefined
}

function referenceOutputValue(baseline: ReferenceDerivedBaselineV1): string | null | undefined {
  return baseline.output.referencePresent ? baseline.output.referenceValue : undefined
}

function parseStoredResult(
  mode: ReferenceDerivedModeV1,
  resultJson: string,
  baseline: ReferenceDerivedBaselineV1,
) {
  if (mode === 'summary') return parseReferenceDerivedResultStrictV1(mode, resultJson, baseline)
  let characters: unknown
  try { characters = JSON.parse(resultJson) } catch { throw new SfProjectCopyError("/source_dec539edf8d849a1c7f23570", '参考角色聚合候选 JSON 无法解析。') }
  return parseReferenceDerivedResultStrictV1(mode, JSON.stringify({ characters }), baseline)
}

function sourceBaseline(baseline: ReferenceDerivedBaselineV1) {
  const { output: _output, ...source } = baseline
  void _output
  return source
}

function contextInput(assembled: Awaited<ReturnType<typeof assembleContext>>) {
  return {
    included: assembled.included,
    omitted: assembled.omitted,
    trimmed: assembled.trimmed,
    segments: assembled.segments.map(segment => ({ label: segment.label, content: segment.content })),
    sourceEvidence: assembled.sourceEvidence,
  }
}

function registeredBaselineSegment(assembled: Awaited<ReturnType<typeof assembleContext>>): string {
  const evidence = assembled.sourceEvidence?.find(item => item.key === 'referenceDerivedBaseline')
  const segment = assembled.segments[assembled.included.indexOf('referenceDerivedBaseline')]
  if (!segment || evidence?.status !== 'included' || evidence.delivery !== 'full') {
    throw new SfProjectCopyError("/source_a2fe1e1242c4496990024340", '参考派生 Agent 正式 baseline 未无损进入 Context Gateway。')
  }
  return segment.content
}

async function prepareInput(
  scope: WorkspaceScope,
  request: ReferenceDerivedRequestV1,
  modelConfig?: AIConfig,
): Promise<PreparedReferenceDerivedInputV1> {
  const locale = request.instructionLocale ?? 'zh-CN'
  const [baseline, assembled] = await Promise.all([
    readReferenceDerivedBaselineV1({ scope, runId: request.runId, mode: request.mode }),
    assembleContext({
      locale,
      projectId: scope.projectId,
      scope,
      referenceDerivedMode: request.mode,
      referenceAnalysisRunId: request.runId,
      sourceKeys: [...REFERENCE_DERIVED_CONTEXT_SOURCE_KEYS_V1],
      modelConfig,
    }),
    prepareProjectCopyLocale(locale),
  ])
  if (registeredBaselineSegment(assembled) !== formatReferenceDerivedBaselineV1(baseline, locale)) {
    throw new SfProjectCopyError("/source_4a17ad1fcab5d0cdc99ac677", '参考派生 Agent 登记 baseline 在读取期间变化；未调用模型，请重试。')
  }
  const template = readReferenceDerivedPromptTemplateV1(request.mode, locale)
  const messages = buildReferenceDerivedMessagesV1({
    locale,
    mode: request.mode,
    registeredContext: assembled.text,
    summaryKeys: baseline.input.kind === 'summary' ? baseline.input.dimensions.map(d => d.dimension) : undefined,
    template,
  })
  const modelInput = messages.map(message => message.content).join('\n')
  const missing = assembled.segments.find(segment => !modelInput.includes(segment.content))
  if (missing) throw ((sfErrorP03) => new SfProjectCopyError("/source_a5f3992a03a72d1b05d7117c", `参考派生 Agent 登记来源“${sfErrorP03}”未实际进入模型 Prompt。`, {p0: sfErrorP03}))(`${(missing.label)}`)
  return {
    baseline,
    baselineHash: await hashCanonicalValue(baseline),
    sourceBaselineHash: await hashCanonicalValue(sourceBaseline(baseline)),
    originalRunOutputHash: await hashAdoptFieldValueV1(runOutputValue(baseline)),
    originalReferenceOutputHash: await hashAdoptFieldValueV1(referenceOutputValue(baseline)),
    assembled,
    contextInputHash: await hashCanonicalValue(contextInput(assembled)),
    promptTemplateHash: await hashCanonicalValue(readReferenceDerivedPromptTemplateSnapshotV1(request.mode, template, locale)),
    promptHash: await hashCanonicalValue(messages),
    messages,
  }
}

function reviewedInputHash(input: PreparedReferenceDerivedInputV1) {
  return hashCanonicalValue({ baselineHash: input.baselineHash, contextInputHash: input.contextInputHash,
    promptTemplateHash: input.promptTemplateHash, promptHash: input.promptHash })
}

export async function previewReferenceDerivedInputV1(scope: WorkspaceScope, request: ReferenceDerivedRequestV1) {
  assertRequest(request)
  const locale = request.instructionLocale ?? getLang()
  // A preview for an unresolved run must use the same frozen inputs as resume.
  const latest = request.instructionLocale === undefined ? await readLatestReferenceDerivedRunIdV1(scope, request) : undefined
  const snapshot = latest && await readAgentRunV1(scope, latest)
  const stored = snapshot && unresolvedRun(snapshot.run) ? boundRequest(snapshot.contract, request) : undefined
  const prepared = await prepareInput(scope, stored ?? { ...request, instructionLocale: locale })
  const { baseline } = prepared
  return { inputHash: await reviewedInputHash(prepared), referenceId: baseline.reference.id, title: baseline.reference.title,
    version: baseline.run.version, field: baseline.output.field, active: baseline.run.status === 'active',
    dimensions: baseline.input.kind === 'summary' ? baseline.input.dimensions.map(dimension => referenceDimensionLabel(locale, dimension.dimension)) : [formatProjectCopyText(locale, '/source_75906787c4a52b5fa52d24ac', '人物塑造')],
    sampleCount: baseline.input.kind === 'summary' ? baseline.input.dimensions.reduce((sum, dimension) => sum + dimension.samples.length, 0)
      : baseline.input.craftTexts.length }
}

async function append(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: any,
  assertCommitAuthority?: AssertAuthority,
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
    assertCommitAuthority,
  } as any)
}

function objective(request: ReferenceDerivedRequestV1) {
  const copy = projectCopyTranslator(request.instructionLocale ?? 'zh-CN')
  return copy.text('/source_5cc380961749b158adfc2a21', {
    p0: request.runId, p1: request.mode === 'summary' ? copy.text('/source_6dc3f863ceff95f51ea09dab') : copy.text('/source_1e13b8f4021aafcf64cbb50a'),
  })
}

function requestHash(request: ReferenceDerivedRequestV1) {
  return hashCanonicalValueInTransactionV1({ version: 1, kind: 'reference-derived', request })
}

// A caller opening a saved run need not know the original UI language. Only
// accept the exact request committed in the contract, never a guessed locale.
function boundRequest(stored: AgentRunSnapshotV1['contract'], request: ReferenceDerivedRequestV1) {
  if (stored.version !== 1 || stored.executionBindings?.length !== 1) return undefined
  const binding = stored.executionBindings[0]
  if (binding.stepId !== stepId(request.mode) || binding.skillId !== skillId(request.mode)) return undefined
  if (stored.runtimeBindingHash === undefined && binding.instructionLocale === undefined) return request
  if (!isLangCode(binding.instructionLocale)
    || (request.instructionLocale !== undefined && binding.instructionLocale !== request.instructionLocale)) return undefined
  const original = { ...request, instructionLocale: binding.instructionLocale }
  return requestHash(original) === stored.runtimeBindingHash ? original : undefined
}

function contract(scope: WorkspaceScope, request: ReferenceDerivedRequestV1) {
  const skill = getAgentSkillV1(skillId(request.mode), 'inspiration')
  const field = outputField(request.mode)
  return {
    version: 1 as const,
    objective: objective(request),
    runtimeBindingHash: requestHash(request),
    workflowKind: 'generate-verify-revise' as const,
    scope: { projectId: scope.projectId, worldGroupId: null },
    permissions: {
      contextSourceKeys: [...REFERENCE_DERIVED_CONTEXT_SOURCE_KEYS_V1],
      writeTargets: [
        { table: 'referenceAnalysisRuns', fields: [field], mode: 'author-confirmed' as const },
        { table: 'references', fields: [field], mode: 'author-confirmed' as const },
      ],
    },
    executionBindings: [{ stepId: stepId(request.mode), ...createAgentSkillExecutionBindingV1(skill), instructionLocale: request.instructionLocale }],
    budget: {
      capacityPolicy: 'service' as const,
      maxModelCalls: null,
      maxToolCalls: 0,
      maxInputTokens: null,
      maxOutputTokens: null,
      maxAttemptsPerStep: 1,
      maxProtocolErrors: 0,
    },
    acceptance: [
      { id: 'reference-derived.candidate', kind: 'output-present' as const, required: true },
      { id: 'reference-derived.author', kind: 'author-confirmed' as const, required: true },
      { id: 'reference-derived.post-state', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'reference-derived.terminal',
      kind: 'terminal' as const,
      verifier: REFERENCE_DERIVED_VERIFIER_SET_V1,
      criterionIds: ['reference-derived.candidate', 'reference-derived.author', 'reference-derived.post-state'],
    }],
    failurePolicy: {
      onProtocolError: 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

function isReferenceDerivedRun(contractJson: unknown, mode?: ReferenceDerivedModeV1): boolean {
  if (typeof contractJson !== 'string') return false
  return mode
    ? contractJson.includes(skillId(mode))
    : contractJson.includes('inspiration.reference-summary') || contractJson.includes('inspiration.reference-characters')
}

function runMatchesRequest(row: AgentRunRecord, request: ReferenceDerivedRequestV1) {
  if (!isReferenceDerivedRun(row.contractJson, request.mode)) return false
  const stored: AgentRunSnapshotV1['contract'] = JSON.parse(row.contractJson)
  const original = boundRequest(stored, request)
  if (!original) return false
  // Older contracts only used the canonical Chinese objective as identity.
  return stored.runtimeBindingHash !== undefined || stored.objective === objective({ mode: request.mode, runId: request.runId })
}

function unresolvedRun(row: AgentRunRecord) {
  return ['planned', 'running', 'paused', 'awaiting_confirmation', 'verifying', 'recovering', 'recovery_required'].includes(row.status)
}

function assertRequest(value: unknown): asserts value is ReferenceDerivedRequestV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_e9f52c135a33d8ee280be0ae", '参考派生 Agent 请求无效。')
  const row = value as Record<string, unknown>
  exactKeys(row, ['mode', 'runId', ...(isLangCode(row.instructionLocale) ? ['instructionLocale'] : [])], new SfProjectCopyText("/source_f78389052c90c6e5dd1ed8bc",'参考派生 Agent 请求 '))
  if ((row.mode !== 'summary' && row.mode !== 'characters')
    || !Number.isInteger(row.runId) || (row.runId as number) <= 0) {
    throw new SfProjectCopyError("/source_b1a3d0a18e85f39ae12697df", '参考派生 Agent 请求不完整。')
  }
}

function assertBaseline(value: unknown): asserts value is ReferenceDerivedBaselineV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_35892da23ad8242281e95f5c", '参考派生 Agent baseline 无效。')
  const row = value as Record<string, any>
  exactKeys(row, ['version', 'mode', 'reference', 'run', 'input', 'output'], new SfProjectCopyText("/source_17863f5e95d8e911fdc89b58",'参考派生 Agent baseline '))
  if (row.version !== 1 || (row.mode !== 'summary' && row.mode !== 'characters')
    || !row.reference || !Number.isInteger(row.reference.id)
    || !row.run || !Number.isInteger(row.run.id)
    || row.run.referenceId !== row.reference.id
    || !row.input || row.input.kind !== row.mode
    || !row.output || row.output.field !== outputField(row.mode)) {
    throw new SfProjectCopyError("/source_1c88db9f4c12730f24569ba9", '参考派生 Agent baseline 不完整。')
  }
}

async function parseCandidate(value: unknown): Promise<ReferenceDerivedCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_746f0ee7cfafc1b922d5fa99", '参考派生 Agent 候选检查点无效。')
  const row = value as Record<string, any>
  exactKeys(row, [
    'version', 'kind', 'portable', 'projectId', 'worldId', 'workId', 'request', 'baseline',
    'baselineHash', 'sourceBaselineHash', 'originalRunOutputHash', 'originalReferenceOutputHash',
    'contextManifestHash', 'contextInputHash', 'promptTemplateHash', 'promptHash', 'modelOutputHash',
    'resultJson', 'resultHash', 'candidateHash', ...(row.execution === undefined ? [] : ['execution']),
  ], new SfProjectCopyText("/source_27c07a0ed3a5fd1e3424c860",'参考派生 Agent 候选 '))
  if (row.version !== 1 || row.kind !== 'reference-derived-candidate' || row.portable !== false
    || ![row.projectId, row.worldId, row.workId].every((id: unknown) => Number.isInteger(id) && (id as number) > 0)
    || ![
      row.baselineHash, row.sourceBaselineHash, row.originalRunOutputHash, row.originalReferenceOutputHash,
      row.contextManifestHash, row.contextInputHash, row.promptTemplateHash, row.promptHash,
      row.modelOutputHash, row.resultHash, row.candidateHash,
    ].every(isHash)
    || typeof row.resultJson !== 'string') {
    throw new SfProjectCopyError("/source_b7d460917c585c8333587dff", '参考派生 Agent 候选检查点不完整。')
  }
  assertRequest(row.request)
  assertBaseline(row.baseline)
  const parsed = parseStoredResult(row.request.mode, row.resultJson, row.baseline)
  if (row.request.mode !== row.baseline.mode || row.request.runId !== row.baseline.run.id
    || row.projectId !== row.baseline.run.projectId || row.projectId !== row.baseline.reference.projectId
    || parsed.resultJson !== row.resultJson
    || await hashCanonicalValue(row.baseline) !== row.baselineHash
    || await hashCanonicalValue(sourceBaseline(row.baseline)) !== row.sourceBaselineHash
    || await hashAdoptFieldValueV1(runOutputValue(row.baseline)) !== row.originalRunOutputHash
    || await hashAdoptFieldValueV1(referenceOutputValue(row.baseline)) !== row.originalReferenceOutputHash
    || await hashCanonicalValue({ resultJson: row.resultJson }) !== row.resultHash) {
    throw new SfProjectCopyError("/source_ceb9e4bc26c4ee0df2a971bd", '参考派生 Agent 候选 baseline 或结果不匹配。')
  }
  if (row.execution !== undefined) {
    const execution = row.execution
    if (!execution || typeof execution !== 'object' || Array.isArray(execution)) throw new SfProjectCopyError("/source_06f45422c3ec54f84449d6ae", '拆书执行证据无效。')
    exactKeys(execution, ['version', 'kind', 'requestHashes', 'responseHashes', 'ranges', 'resultKind'], new SfProjectCopyText("/source_fc3f5b95bc03a280a12dcb78",'拆书执行证据'))
    if (execution.version !== 1 || execution.kind !== 'reference-batch-execution'
      || !['model-response', 'derived-composition'].includes(execution.resultKind)
      || ![execution.requestHashes, execution.responseHashes].every(hashes => Array.isArray(hashes) && hashes.length && hashes.every(isHash))
      || !Array.isArray(execution.ranges) || !execution.ranges.length) throw new SfProjectCopyError("/source_2fbb18f500e2c69fba14c812", '拆书执行证据不完整。')
    let offset = 0
    for (const range of execution.ranges) {
      exactKeys(range, ['start', 'end'], new SfProjectCopyText("/source_94f987d4cff8848e43553158",'拆书范围'))
      if (range.start !== offset || !Number.isSafeInteger(range.end) || range.end <= offset) throw new SfProjectCopyError("/source_e5c2525fa73343c3c8882c43", '拆书执行范围不连续。')
      offset = range.end
    }
    const locale = row.request.instructionLocale ?? 'zh-CN'
    await prepareProjectCopyLocale(locale)
    if (offset !== formatReferenceDerivedBaselineV1(row.baseline, locale).length) throw new SfProjectCopyError("/source_dd2bebbaea274d275aa6ee40", '拆书执行未覆盖完整登记范围。')
  }
  const { candidateHash, ...body } = row
  if (await hashCanonicalValue(body) !== candidateHash) throw new SfProjectCopyError("/source_1ab3b48b9d69b34e39627093", '参考派生 Agent 候选 hash 不匹配。')
  return row as ReferenceDerivedCandidateV1
}

async function parseState(value: unknown): Promise<{
  candidate: ReferenceDerivedCandidateV1
  intent: ReferenceDerivedAdoptionIntentV1 | null
}> {
  if (value && typeof value === 'object' && !Array.isArray(value)
    && (value as Record<string, unknown>).kind === 'reference-derived-adoption-intent') {
    const row = value as Record<string, any>
    exactKeys(row, ['version', 'kind', 'portable', 'candidate', 'intentHash',
      ...(row.operationFingerprint === undefined ? [] : ['operationFingerprint'])], new SfProjectCopyText("/source_a03af31c4e2f37b88b0dfb91",'参考派生 Agent 采纳意图 '))
    if (row.version !== 1 || row.portable !== false || !isHash(row.intentHash)
      || (row.operationFingerprint !== undefined && !isHash(row.operationFingerprint))) {
      throw new SfProjectCopyError("/source_ea341e6265f1be5b365f2bf5", '参考派生 Agent 采纳意图不完整。')
    }
    const candidate = await parseCandidate(row.candidate)
    const body = { version: 1 as const, kind: 'reference-derived-adoption-intent' as const, portable: false as const, candidate,
      ...(row.operationFingerprint && { operationFingerprint: row.operationFingerprint }) }
    if (await hashCanonicalValue(body) !== row.intentHash) throw new SfProjectCopyError("/source_141eb84c2751ab217f744e7b", '参考派生 Agent 采纳意图 hash 不匹配。')
    return { candidate, intent: row as ReferenceDerivedAdoptionIntentV1 }
  }
  return { candidate: await parseCandidate(value), intent: null }
}

async function latestState(scope: WorkspaceScope, runId: number) {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new SfProjectCopyError("/source_b4ae83ec89ff7aea7e7781b8", '参考派生 Agent 运行缺少可验证检查点。')
  return parseState(checkpoint.resumePayload)
}

function assertCandidateScope(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: ReferenceDerivedCandidateV1,
): void {
  if (candidate.projectId !== scope.projectId || candidate.worldId !== scope.worldId
    || candidate.workId !== scope.workId || snapshot.run.projectId !== scope.projectId
    || snapshot.contract.executionBindings?.[0]?.stepId !== stepId(candidate.request.mode)
    || !boundRequest(snapshot.contract, candidate.request)
    || snapshot.contract.permissions.writeTargets.length !== 2) {
    throw new SfProjectCopyError("/source_0099a8751535a5522150cd28", '参考派生 Agent 候选与当前 World/Work 或运行权限不匹配。')
  }
  if (candidate.execution) {
    for (const [kind, hashes] of [['rendered-request', candidate.execution.requestHashes], ['raw-response', candidate.execution.responseHashes]] as const) {
      for (const hash of hashes) if (!snapshot.events.some(event => event.type === 'evidence.artifact.recorded'
        && event.payload.artifactKind === kind && event.payload.contentHash === hash)) throw new SfProjectCopyError("/source_ec80007838dd926bc7f045af", '拆书执行原始证据缺失或不属于此运行。')
    }
  }
  const field = outputField(candidate.request.mode)
  const actual = snapshot.contract.permissions.writeTargets
  if (actual[0]?.table !== 'referenceAnalysisRuns' || !sameValue(actual[0]?.fields, [field])
    || actual[1]?.table !== 'references' || !sameValue(actual[1]?.fields, [field])) {
    throw new SfProjectCopyError("/source_4ebf7af1c7734e9aad0bd60a", '参考派生 Agent 候选与运行写权限不匹配。')
  }
}

async function repairCandidateEventIfNeeded(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: ReferenceDerivedCandidateV1,
  assertCommitAuthority?: AssertAuthority,
): Promise<AgentRunSnapshotV1> {
  const step = snapshot.projection.steps[stepId(candidate.request.mode)]
  if (step?.candidateHash) return snapshot
  if (step?.status !== 'running') throw new SfProjectCopyError("/source_3a0730ab9905e9baed659b5b", '参考派生 Agent 候选事件无法安全重建。')
  return append(scope, snapshot, 'candidate.persisted', {
    stepId: stepId(candidate.request.mode),
    attempt: 1,
    candidateHash: candidate.candidateHash,
    requiresConfirmation: true,
  }, assertCommitAuthority)
}

async function pauseUnsafeRun(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, reason: string, assertCommit?: AssertAuthority) {
  if (snapshot.projection.state === 'running' || snapshot.projection.state === 'awaiting_confirmation'
    || snapshot.projection.state === 'verifying') {
    return append(scope, snapshot, 'run.paused', { reason, recoverable: false }, assertCommit)
  }
  return snapshot
}

async function currentEvidence(scope: WorkspaceScope, candidate: ReferenceDerivedCandidateV1) {
  let prepared: PreparedReferenceDerivedInputV1 | null = null
  try { prepared = await prepareInput(scope, candidate.request) } catch { /* stale */ }
  if (candidate.execution) {
    for (const [artifactKind, hashes] of [['rendered-request', candidate.execution.requestHashes], ['raw-response', candidate.execution.responseHashes]] as const) {
      for (const contentHash of hashes) await readAgentRunArtifactExactV1({ projectId: scope.projectId, artifactKind, contentHash })
    }
  }
  const baseline = prepared?.baseline
  const runValue = baseline ? runOutputValue(baseline) : undefined
  const referenceValue = baseline ? referenceOutputValue(baseline) : undefined
  const runMatches = runValue === candidate.resultJson
  const projectionRequired = candidate.baseline.run.status === 'active'
  const projectionMatches = !projectionRequired || referenceValue === candidate.resultJson
  return {
    prepared,
    sourceFresh: prepared?.sourceBaselineHash === candidate.sourceBaselineHash,
    contextFresh: prepared?.contextInputHash === candidate.contextInputHash,
    promptFresh: prepared?.promptTemplateHash === candidate.promptTemplateHash
      && prepared?.promptHash === candidate.promptHash,
    originalRunFresh: prepared?.originalRunOutputHash === candidate.originalRunOutputHash,
    originalReferenceFresh: prepared?.originalReferenceOutputHash === candidate.originalReferenceOutputHash,
    runMatches,
    projectionMatches,
    postMatches: runMatches && projectionMatches,
  }
}

async function staleBeforeWrite(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: ReferenceDerivedCandidateV1,
  assertCommit?: AssertAuthority,
): Promise<AgentRunSnapshotV1> {
  const evidence = await currentEvidence(scope, candidate)
  const projectionFresh = candidate.baseline.run.status !== 'active' || evidence.originalReferenceFresh
  if (evidence.sourceFresh && evidence.contextFresh && evidence.promptFresh
    && evidence.originalRunFresh && projectionFresh) return snapshot
  const next = await append(scope, snapshot, 'candidate.staled', {
    stepId: stepId(candidate.request.mode),
    candidateHash: candidate.candidateHash,
    reason: 'reference-derived-source-output-or-prompt-changed',
  }, assertCommit)
  throw Object.assign(new SfProjectCopyError("/source_f9525e88ede89052908eef3f", '参考分析版本、派生字段、登记上下文或 Prompt 已变化，请重新生成。'), { snapshot: next })
}

export async function generateReferenceDerivedCandidateV1(input: {
  scope: WorkspaceScope
  mode: ReferenceDerivedModeV1
  runId: number
  aiConfig?: AIConfig
  runAI?: RunAI
  resumeRunId?: number
  expectedResumeSequence?: number
  expectedInputHash?: string
  signal?: AbortSignal
  assertBeforeModel?: (config?: AIConfig) => Promise<void>
  assertRunCreationAuthority?: AssertAuthority
  onRunCreated?: (runId: number) => Promise<void>
  onDurableBoundary?: (
    boundary: ReferenceDerivedBoundaryV1,
    snapshot: AgentRunSnapshotV1,
  ) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ReferenceDerivedCandidateV1 }> {
  const selectedLocale = getLang()
  if (!input.runAI && !input.aiConfig) throw new SfProjectCopyError("/source_de0a95b3da3730398fde69cb", '参考派生 Agent 缺少 AI 配置。')
  const category = input.mode === 'summary' ? 'reference.summary' : 'reference.characters'
  const requestMeta = {
    category,
    projectId: input.scope.projectId,
    configOverrides: { maxTokens: 0 },
    contextOverflowPolicy: 'reject' as const,
  }
  const resolution = input.aiConfig ? resolveRequestConfig(input.aiConfig, requestMeta) : undefined
  const effective = resolution ? await prepareModelCapacityV1(resolution.config) : undefined
  if (!input.runAI && !isAIConfigReady(effective!)) throw getAIConfigRequiredError(effective!)
  const checkpoint = input.resumeRunId == null ? null : await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.resumeRunId)
  const state = checkpoint?.resumePayload as { kind?: string; baselineHash?: string; promptHash?: string; promptTemplateHash?: string; request?: ReferenceDerivedRequestV1; state?: StoredReferenceProgressV1 } | null
  const instructionLocale = input.resumeRunId == null ? selectedLocale : state?.request?.instructionLocale
  const request: ReferenceDerivedRequestV1 = { mode: input.mode, runId: input.runId,
    ...(instructionLocale === undefined ? {} : { instructionLocale }) }
  assertRequest(request)
  const locale = instructionLocale ?? 'zh-CN'
  const prepared = await prepareInput(input.scope, request, effective)
  const copy = projectCopyTranslator(locale)
  if (input.expectedInputHash !== undefined && input.expectedInputHash !== await reviewedInputHash(prepared)) {
    throw new SfProjectCopyError('/source_0a313ff209f2c593e6794afc', '参考派生输入已在确认期间变化。')
  }
  input.signal?.throwIfAborted()
  await input.assertBeforeModel?.(effective)
  let completed: ReferenceCompletedAnswerV1[] = []
  let globalProgress: ReferenceGlobalProgressV1 | undefined
  let snapshot: AgentRunSnapshotV1
  if (input.resumeRunId != null) {
    if (!checkpoint || (input.expectedResumeSequence !== undefined && input.expectedResumeSequence !== checkpoint.snapshot.projection.lastSequence)
      || state?.kind !== 'reference-adaptive-progress-v2' || state.baselineHash !== prepared.baselineHash || state.promptHash !== prepared.promptHash || state.promptTemplateHash !== prepared.promptTemplateHash
      || !sameValue(state.request, request) || state.state?.version !== 1
      || !boundRequest(checkpoint.snapshot.contract, request)
      || checkpoint.snapshot.contract.objective !== objective(request)
      || checkpoint.snapshot.events.some(event => event.sequence > checkpoint.checkpoint.throughSequence + 1 && event.type === 'model.requested')
      || checkpoint.snapshot.projection.state !== 'running') throw new SfProjectCopyError("/source_e747e8227a8c7c9593603324", '此分批检查点存在未知请求、来源变化或模式不匹配，未自动重发。')
    snapshot = checkpoint.snapshot
    const restored = await restoreReferenceProgressV1({ scope: input.scope, snapshot, state: state.state!, source: prepared.assembled.text, rootSourceHash: prepared.sourceBaselineHash })
    completed = restored.completed
    globalProgress = restored.globalProgress
  } else {
    const assertCreation = input.assertRunCreationAuthority
    // A language change may not authorize a duplicate run for this lane.
    const lane = { mode: request.mode, runId: request.runId }
    if (assertCreation) await prepareProjectCopyLocale('zh-CN')
    snapshot = await createAgentRunV1({ scope: input.scope, contract: contract(input.scope, request), initialize: assertCreation && {
      tables: [], async record(created, transaction) {
        await Dexie.waitFor(assertCreation(transaction))
        const existing = await transaction.table<AgentRunRecord, number>(db.agentRuns.name).where('projectId').equals(input.scope.projectId)
          .filter(row => row.id !== created.run.id && row.workId === input.scope.workId && unresolvedRun(row) && runMatchesRequest(row, lane)).first()
        if (existing) throw new SfProjectCopyError('/source_8b460275f3390050b23fd28c', '此参考版本的同类原生运行仍待处理。')
        return created
      },
    } })
  }
  await input.onRunCreated?.(snapshot.run.id)
  const currentStepId = stepId(input.mode)
  if (input.resumeRunId == null) {
    snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: currentStepId })
    snapshot = await append(input.scope, snapshot, 'step.started', { stepId: currentStepId, attempt: 1 })
  }
  const manifest = input.resumeRunId == null ? await createContextManifestFromAssemblyV1({
    runId: snapshot.run.id,
    stepId: currentStepId,
    attempt: 1,
    projectId: input.scope.projectId,
    worldGroupId: null,
    declaredSourceKeys: [...REFERENCE_DERIVED_CONTEXT_SOURCE_KEYS_V1],
    assembled: prepared.assembled,
    readerVersion: 'reference-derived-context-v1',
  }) : { manifestHash: snapshot.events.flatMap(event => event.type === 'context.assembled' ? [event.payload.manifestHash] : [])[0] }
  if (!manifest.manifestHash) throw new SfProjectCopyError("/source_d952f33e4c1c5aa78f56eee4", '原分批上下文回执缺失。')
  if (input.resumeRunId == null) snapshot = await append(input.scope, snapshot, 'context.assembled', {
    stepId: currentStepId,
    attempt: 1,
    manifestHash: manifest.manifestHash,
  })
  if (input.resumeRunId == null) {
    const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id,
      resumePayload: { kind: 'reference-adaptive-progress-v2', baselineHash: prepared.baselineHash, promptHash: prepared.promptHash, promptTemplateHash: prepared.promptTemplateHash, request, state: { version: 1, completed: [] } } })
    snapshot = saved.snapshot
  }
  let raw: string
  let reviewing = false
  const invoke = async (messages: ChatMessage[], selection: import('../../reference-analysis/adaptive-requests').ReferenceRequestSelectionV1) => {
      const recorded = await recordCreationModelRequestV1({ scope: input.scope, snapshot, stepId: currentStepId,
        attempt: 1, contextManifestHash: manifest.manifestHash, messages,
        referenceSelection: { rootSourceHash: prepared.sourceBaselineHash, start: selection.start, end: selection.end,
          sourceLength: selection.sourceLength, phase: reviewing ? 'review' : 'source' },
        requestSettings: resolution && !input.runAI ? describeResolvedAIRequestSettingsV1({ ...resolution, config: effective! }, false,
          { capacityPolicy: 'reference-service', responseFormat: 'json_object' }, messages) : undefined,
      })
      snapshot = recorded.snapshot
      snapshot = await append(input.scope, snapshot, 'model.requested', {
        stepId: currentStepId, attempt: 1, bindingHash: await hashCanonicalValue(snapshot.contract.executionBindings?.[0]),
      })
      const result: ChatResult = { onCodexRequestPrepared: async binding => {
        snapshot = await recordCreationNativeRequestV1({ snapshot, request: recorded.request, binding })
      }, beforeModelDispatch: async () => {
        const live = await readReferenceDerivedBaselineV1({ scope: input.scope, runId: input.runId, mode: input.mode })
        if (await hashCanonicalValue(live) !== prepared.baselineHash) throw new SfProjectCopyError("/source_02947c5474ea6d232763b5f8", '拆书来源或目标版本已变化，未发送后续批次。')
        if (input.assertBeforeModel) {
          const current = await readAgentRunV1(input.scope, snapshot.run.id)
          if (current.projection.state !== 'running' || current.projection.lastSequence !== snapshot.projection.lastSequence) {
            throw new SfProjectCopyError('/source_4fd601534377fec7a6e5212c', '参考派生运行已在请求发出前变化。')
          }
          if (await hashCanonicalValue(readReferenceDerivedPromptTemplateSnapshotV1(input.mode, readReferenceDerivedPromptTemplateV1(input.mode, locale), locale))
            !== prepared.promptTemplateHash) throw new SfProjectCopyError('/source_e52a3b2ecd89fc3a6058a13a', '参考派生 Prompt 已在确认后变化。')
          await input.assertBeforeModel(effective)
        }
      } }
      try {
        await input.onDurableBoundary?.('model.requested', snapshot)
        const answer = input.runAI ? await input.runAI(messages) : await chat(messages, effective!,
          { ...requestMeta, category: input.mode === 'summary' ? 'reference.summary' : 'reference.characters', transportRetryPolicy: 'none' }, input.signal, result,
          { capacityPolicy: 'reference-service', responseFormat: 'json_object' }, resolution ? { ...resolution, config: effective! } : undefined)
        const saved = await recordCreationModelResponseV1({ snapshot, request: recorded.request, raw: answer, result })
        snapshot = await handoffCreationNativeReceiptV1({ snapshot: saved, request: recorded.request, raw: answer, result })
        snapshot = await append(input.scope, snapshot, 'model.responded', {
          stepId: currentStepId, attempt: 1, outputHash: await hashCanonicalValue({ raw: answer }),
        })
        await input.onDurableBoundary?.('model.responded', snapshot)
        const responses = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded'
          && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : [])
        return { raw: answer, finishReason: result.finishReason, artifactHash: responses[responses.length - 1] }
      } catch (error) {
        const saved = await recordUnavailableCreationResponseV1({ snapshot, request: recorded.request, result, error })
        snapshot = saved.snapshot
        if (result.terminalFailure?.providerTurn.status === 'failed' && /context_length_exceeded|maximum context length|context window.*exceed/i.test(error instanceof Error ? error.message : '')) {
          Object.assign(error as object, { referenceConfirmedContextRejection: true })
        }
        const rejected = result.requestLifecycle?.phase === 'pre-dispatch' ||
          (result.requestLifecycle?.phase === 'response-observed' && result.requestLifecycle.responseStatus === 400)
        if (!rejected && !isReferenceContextRejectionV1(error)) await pauseUnsafeRun(input.scope, snapshot, 'reference-derived-model-outcome-unknown')
        throw error
      }
    }
  const answers = await runAdaptiveReferenceRequestsV1({
    source: prepared.assembled.text,
    completed,
    validateAnswer: answer => { parseReferenceDerivedResultStrictV1(input.mode, answer.raw, prepared.baseline) },
    onCheckpoint: async answers => {
      const stored = await storeReferenceProgressV1({ scope: input.scope, snapshot, stepId: currentStepId, completed: answers })
      snapshot = stored.snapshot
      const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id,
        resumePayload: { kind: 'reference-adaptive-progress-v2', baselineHash: prepared.baselineHash, promptHash: prepared.promptHash, promptTemplateHash: prepared.promptTemplateHash, request, state: stored.state } })
      snapshot = saved.snapshot
      completed = answers
      await input.onDurableBoundary?.('batch.checkpoint', snapshot)
    },
    inputLimit: effective ? referenceServiceInputLimit(effective) : null,
    messages: selection => selection.start === 0 && selection.end === selection.sourceLength
      ? prepared.messages
      : buildReferenceDerivedMessagesV1({ mode: input.mode, locale,
          summaryKeys: prepared.baseline.input.kind === 'summary' ? prepared.baseline.input.dimensions.map(d => d.dimension) : undefined,
          registeredContext: copy.text('/source_ee09026e64f2c52a91d79517', {
            p0: referenceSelectionContextV1(selection, locale),
            p1: prepared.baseline.input.kind === 'summary' ? prepared.baseline.input.dimensions.map(d => d.dimension).join(locale === 'zh-CN' ? '、' : ', ') : 'characters',
          }),
        }),
    invoke,
  })
  let globalReview: Record<string, string> | null = null
  if (answers.length > 1) {
    reviewing = true
    const keys = prepared.baseline.input.kind === 'summary'
      ? prepared.baseline.input.dimensions.map(d => d.dimension) : ['characterCraft']
    const reviewed = await reviewReferenceAcrossBatchesV1({ answers, resume: globalProgress, locale,
      inputLimit: effective ? referenceServiceInputLimit(effective) : null, invoke,
      messages: selection => buildReferenceCrossRangeMessagesV1(selection, keys, locale),
      checkpoint: async progress => {
        const stored = await storeReferenceProgressV1({ scope: input.scope, snapshot, stepId: currentStepId, completed: answers, globalProgress: progress })
        snapshot = stored.snapshot
        const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id,
          resumePayload: { kind: 'reference-adaptive-progress-v2', baselineHash: prepared.baselineHash, promptHash: prepared.promptHash, promptTemplateHash: prepared.promptTemplateHash,
            request, state: stored.state } })
        snapshot = saved.snapshot
        await input.onDurableBoundary?.('batch.checkpoint', snapshot)
      },
    })
    const value: unknown = JSON.parse(reviewed)
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_702f8c324e0fd39bf1a5895a", '跨范围综合协议错误。')
    exactKeys(value as Record<string, unknown>, keys, new SfProjectCopyText("/source_cdbf4d5dfa3039f71b741181",'跨范围综合'))
    if (!Object.values(value).every(text => typeof text === 'string' && text.trim())) throw new SfProjectCopyError("/source_ddf7b826bac25c7c6d8371bf", '跨范围综合缺失内容。')
    globalReview = value as Record<string, string>
  }
  if (answers.length === 1) raw = answers[0].raw
  else if (input.mode === 'summary' && prepared.baseline.input.kind === 'summary') {
    const complete: Record<string, string> = {}
    for (const dimension of prepared.baseline.input.dimensions) complete[dimension.dimension] = copy.text('/source_b511a79671be0cfc69d77238', { p0: globalReview?.[dimension.dimension] ?? '' })
    for (const answer of answers) {
      const parsed = parseReferenceDerivedResultStrictV1('summary', answer.raw, prepared.baseline)
      if (parsed.mode !== 'summary') throw new SfProjectCopyError("/source_7d248f0d79ab9220704c5b3f", '综合模式错误')
      for (const [key, value] of Object.entries(parsed.value)) {
        complete[key] += copy.text('/source_daa1e156f1a1a88ad1637e22', { p0: answer.selection.start, p1: answer.selection.end, p2: value })
      }
    }
    raw = JSON.stringify(complete)
  } else {
    const cards: Array<{ name: string; role: string; summary: string; analysis: string }> = []
    for (const answer of answers) {
      const parsed = parseReferenceDerivedResultStrictV1('characters', answer.raw, prepared.baseline)
      if (parsed.mode !== 'characters') throw new SfProjectCopyError("/source_99d016b778debd1496a876ac", '人物模式错误')
      for (const card of parsed.value) cards.push({ ...card,
        name: card.name,
        analysis: copy.text('/source_8b4a70f9b7c61a98b85c910a', { p0: answer.selection.start, p1: answer.selection.end, p2: card.name, p3: card.analysis, p4: globalReview?.characterCraft ?? '' }),
      })
    }
    const identities = new Map<string, number>()
    const identityKey = (name: string) => name.replace(/[\s·・\-—_]+/g, '').toLocaleLowerCase()
    for (const card of cards) identities.set(identityKey(card.name), (identities.get(identityKey(card.name)) ?? 0) + 1)
    cards.forEach((card, index) => { if ((identities.get(identityKey(card.name)) ?? 0) > 1) card.name += copy.text('/source_a4b68eecafe56ba4698b6f0c', { p0: index + 1 }) })
    raw = JSON.stringify({ characters: cards })
  }
  let resultJson: string
  try {
    resultJson = parseReferenceDerivedResultStrictV1(input.mode, raw, prepared.baseline).resultJson
  } catch (error) {
    snapshot = await append(input.scope, snapshot, 'step.failed', {
      stepId: currentStepId,
      attempt: 1,
      code: 'reference-derived-protocol-failed',
      retryable: false,
      category: 'protocol',
      action: 'fail',
    })
    await append(input.scope, snapshot, 'run.failed', { code: 'reference-derived-protocol-failed', retryable: false })
    throw error
  }
  const body = {
    version: 1 as const,
    kind: 'reference-derived-candidate' as const,
    portable: false as const,
    projectId: input.scope.projectId,
    worldId: input.scope.worldId,
    workId: input.scope.workId,
    request,
    baseline: prepared.baseline,
    baselineHash: prepared.baselineHash,
    sourceBaselineHash: prepared.sourceBaselineHash,
    originalRunOutputHash: prepared.originalRunOutputHash,
    originalReferenceOutputHash: prepared.originalReferenceOutputHash,
    contextManifestHash: manifest.manifestHash,
    contextInputHash: prepared.contextInputHash,
    promptTemplateHash: prepared.promptTemplateHash,
    promptHash: prepared.promptHash,
    modelOutputHash: await hashCanonicalValue({ raw }),
    execution: {
      version: 1 as const, kind: 'reference-batch-execution' as const,
      requestHashes: snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'rendered-request' ? [event.payload.contentHash] : []),
      responseHashes: snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : []),
      ranges: answers.map(answer => ({ start: answer.selection.start, end: answer.selection.end })),
      resultKind: answers.length === 1 ? 'model-response' as const : 'derived-composition' as const,
    },
    resultJson,
    resultHash: await hashCanonicalValue({ resultJson }),
  }
  const candidate: ReferenceDerivedCandidateV1 = { ...body, candidateHash: await hashCanonicalValue(body) }
  const saved = await createAgentRunCheckpointV1({
    scope: input.scope,
    runId: snapshot.run.id,
    resumePayload: candidate,
  })
  snapshot = saved.snapshot
  await input.onDurableBoundary?.('candidate.checkpoint', snapshot)
  snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
    stepId: currentStepId,
    attempt: 1,
    candidateHash: candidate.candidateHash,
    requiresConfirmation: true,
  })
  await input.onDurableBoundary?.('candidate.persisted', snapshot)
  return { snapshot, candidate }
}

export async function readPendingReferenceDerivedCandidateV1(input: {
  scope: WorkspaceScope
  mode?: ReferenceDerivedModeV1
  analysisRunId?: number
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ReferenceDerivedCandidateV1 } | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => ['awaiting_confirmation', 'running'].includes(row.status)
      && isReferenceDerivedRun(row.contractJson, input.mode))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    try {
      let snapshot = await readAgentRunV1(input.scope, row.id)
      const { candidate, intent } = await latestState(input.scope, row.id)
      assertCandidateScope(input.scope, snapshot, candidate)
      if (input.analysisRunId != null && candidate.request.runId !== input.analysisRunId) continue
      snapshot = await repairCandidateEventIfNeeded(input.scope, snapshot, candidate)
      if (snapshot.projection.state === 'awaiting_confirmation' && !intent) return { snapshot, candidate }
    } catch {
      // Damaged or unrelated local runs remain auditable but are not offered.
    }
  }
  return null
}

export async function readRecoverableReferenceDerivedRunV1(input: {
  scope: WorkspaceScope
  mode?: ReferenceDerivedModeV1
  analysisRunId?: number
}): Promise<{
  snapshot: AgentRunSnapshotV1
  safeToResume: boolean
  candidate?: ReferenceDerivedCandidateV1
  adoptionPending?: boolean
  progress?: boolean
} | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => ['running', 'paused', 'awaiting_confirmation', 'verifying'].includes(row.status)
      && isReferenceDerivedRun(row.contractJson, input.mode))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    const snapshot = await readAgentRunV1(input.scope, row.id)
    try {
      const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, row.id)
      const progress = checkpoint?.resumePayload as { kind?: string; request?: ReferenceDerivedRequestV1; baselineHash?: string; promptHash?: string } | null
      if (progress?.kind === 'reference-adaptive-progress-v2') {
        if (input.analysisRunId != null && progress.request?.runId !== input.analysisRunId) continue
        let fresh = false
        try { const current = await prepareInput(input.scope, progress.request!); fresh = current.baselineHash === progress.baselineHash && current.promptHash === progress.promptHash } catch { /* stale */ }
        const known = fresh && snapshot.projection.state === 'running' && !snapshot.events.some(event =>
          event.sequence > checkpoint!.checkpoint.throughSequence + 1 && event.type === 'model.requested')
        return { snapshot, safeToResume: known, progress: true }
      }
      const state = await latestState(input.scope, row.id)
      assertCandidateScope(input.scope, snapshot, state.candidate)
      if (input.analysisRunId != null && state.candidate.request.runId !== input.analysisRunId) continue
      return {
        snapshot,
        safeToResume: true,
        candidate: state.candidate,
        adoptionPending: state.intent != null,
      }
    } catch {
      return { snapshot, safeToResume: false }
    }
  }
  return null
}

/** Read exactly one native lane. Discovery does not repair events or change the run. */
export async function readReferenceDerivedRunV1(scope: WorkspaceScope, runId: number, request: ReferenceDerivedRequestV1) {
  assertRequest(request)
  const snapshot = await readAgentRunV1(scope, runId)
  const original = boundRequest(snapshot.contract, request)
  if (original) await prepareProjectCopyLocale(original.instructionLocale ?? 'zh-CN')
  if (!original || snapshot.contract.objective !== objective(original) || snapshot.contract.executionBindings?.[0]?.stepId !== stepId(original.mode)) {
    throw new SfProjectCopyError('/source_6522de56b5a44397ab99b677', '参考派生运行不属于该分析版本或模式。')
  }
  request = original
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  const progress = checkpoint?.resumePayload as { kind?: string; request?: ReferenceDerivedRequestV1; baselineHash?: string;
    promptHash?: string; promptTemplateHash?: string } | null
  const originals = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response'
    && event.payload.stepId === stepId(request.mode) ? [{ contentHash: event.payload.contentHash, byteLength: event.payload.byteLength }] : [])
  const step = snapshot.projection.steps[stepId(request.mode)]
  if (!checkpoint || progress?.kind === 'reference-adaptive-progress-v2') {
    let resumable = false
    if (checkpoint && sameValue(progress?.request, request) && snapshot.projection.state === 'running' && !snapshot.events.some(event =>
      event.sequence > checkpoint.checkpoint.throughSequence + 1 && event.type === 'model.requested')) {
      const current = await prepareInput(scope, request).catch(() => undefined)
      resumable = !!current && current.baselineHash === progress?.baselineHash && current.promptHash === progress?.promptHash
        && current.promptTemplateHash === progress?.promptTemplateHash
    }
    return { snapshot, step, originals, resumable, candidate: undefined, intent: undefined }
  }
  const { candidate, intent } = await parseState(checkpoint.resumePayload)
  assertCandidateScope(scope, snapshot, candidate)
  if (!sameValue(candidate.request, request) || (step?.candidateHash && step.candidateHash !== candidate.candidateHash)) {
    throw new SfProjectCopyError('/source_f5867a19ba3f878f74f8cbf2', '参考派生候选与指定运行不对应。')
  }
  return { snapshot, step, originals, resumable: false, candidate, intent: intent ?? undefined }
}

export async function readLatestReferenceDerivedRunIdV1(scope: WorkspaceScope, request: ReferenceDerivedRequestV1) {
  assertRequest(request)
  await prepareProjectCopyLocale('zh-CN')
  const rows = (await readOwnedRows<AgentRunRecord>(scope, 'agentRuns', { owner: 'work' }))
    .filter(row => runMatchesRequest(row, request)).sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  return (rows.find(unresolvedRun) ?? rows[0])?.id
}

function hasEvent(snapshot: AgentRunSnapshotV1, type: string): boolean {
  return snapshot.events.some(event => event.type === type)
}

async function writeFieldWithCas(input: {
  scope: WorkspaceScope
  target: 'referenceAnalysisRuns' | 'references'
  recordId: number
  field: 'analysisSummary' | 'mergedCharacters'
  expectedHash: string
  resultJson: string
  assertCommitAuthority?: AssertAuthority
}): Promise<void> {
  const result = await adopt({
    projectId: input.scope.projectId,
    scope: input.scope,
    target: input.target,
    recordId: input.recordId,
    mode: 'replace',
    data: { [input.field]: input.resultJson },
    compareAndSet: {
      kind: 'record-field-value-hash',
      field: input.field,
      expectedHash: input.expectedHash,
      assertCommitAuthority: input.assertCommitAuthority,
    },
  })
  if (result.written.length !== 1 || result.unknown.length || result.typeErrors.length
    || result.fkErrors.length || result.skipped.length) {
    throw new ProjectCopyDiagnosticError(adoptionSkipReason(result.skipped[0]) ?? new SfProjectCopyText('/source_e56d8065c8109463f550292d', '字段校验未通过'))
  }
}

function assertReviewedDecision(input: ReferenceDerivedDecisionInputV1, snapshot: AgentRunSnapshotV1, candidate?: ReferenceDerivedCandidateV1) {
  if ((input.expectedLastSequence !== undefined && input.expectedLastSequence !== snapshot.projection.lastSequence)
    || (input.expectedCandidateHash !== undefined && input.expectedCandidateHash !== candidate?.candidateHash)
    || (input.operationFingerprint !== undefined && !isHash(input.operationFingerprint))) throw new SfProjectCopyError('/source_0d2baf825ddf77ef37a53654', '原生参考派生版本已变化。')
}

export async function adoptReferenceDerivedCandidateV1(input: ReferenceDerivedDecisionInputV1 & {
  onDurableBoundary?: (
    boundary: ReferenceDerivedAdoptionBoundaryV1,
    snapshot: AgentRunSnapshotV1,
  ) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ReferenceDerivedCandidateV1; receiptHash: string }> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const state = await latestState(input.scope, input.runId)
  const candidate = state.candidate
  let intent = state.intent
  assertCandidateScope(input.scope, snapshot, candidate)
  assertReviewedDecision(input, snapshot, candidate)
  const assertCommit = input.assertCommitAuthority
  await assertCommit?.()
  if (input.operationFingerprint && intent?.operationFingerprint && intent.operationFingerprint !== input.operationFingerprint) {
    throw new SfProjectCopyError('/source_02a911176469bf1e8139459a', '此候选已有冻结的原采纳操作。')
  }
  snapshot = await repairCandidateEventIfNeeded(input.scope, snapshot, candidate, assertCommit)
  let evidence = await currentEvidence(input.scope, candidate)
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash && intent) {
    if (!evidence.sourceFresh || !evidence.contextFresh || !evidence.promptFresh || !evidence.postMatches) {
      if (assertCommit) throw new SfProjectCopyError2("/source_c016b818c98f0dfbb1d484cb", '参考派生 Agent 完成回执已过期。')
      snapshot = await staleAgentRunVerificationV1({
        scope: input.scope,
        runId: snapshot.run.id,
        reason: 'reference-derived-terminal-evidence-stale',
      })
      await append(input.scope, snapshot, 'candidate.staled', {
        stepId: stepId(candidate.request.mode),
        candidateHash: candidate.candidateHash,
        reason: 'reference-derived-terminal-evidence-stale',
      })
      throw new SfProjectCopyError("/source_c016b818c98f0dfbb1d484cb", '参考派生 Agent 完成回执已过期。')
    }
    return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash }
  }
  if (snapshot.projection.state === 'awaiting_confirmation' && !intent) {
    snapshot = await staleBeforeWrite(input.scope, snapshot, candidate, assertCommit)
    const body = {
      version: 1 as const,
      kind: 'reference-derived-adoption-intent' as const,
      portable: false as const,
      candidate,
      ...(input.operationFingerprint && { operationFingerprint: input.operationFingerprint }),
    }
    intent = { ...body, intentHash: await hashCanonicalValue(body) }
    const saved = await createAgentRunCheckpointV1({
      scope: input.scope,
      runId: snapshot.run.id,
      resumePayload: intent,
      expectedLastSequence: snapshot.projection.lastSequence,
      assertCommitAuthority: assertCommit && (transaction => Dexie.waitFor(assertCommit(transaction))),
    })
    snapshot = saved.snapshot
    await input.onDurableBoundary?.('intent.checkpoint', snapshot)
  }
  if (!intent) throw new SfProjectCopyError("/source_fd8c7d51de46cb4e28cf1e47", '参考派生 Agent 采纳缺少冻结意图。')
  const assertFieldCommit: AssertAuthority | undefined = assertCommit && (async transaction => {
    if (!transaction) throw new SfProjectCopyError('/source_fb66ea4f10d93f478cf0adca', '参考派生安全写入需要原生事务。')
    await assertCommit(transaction)
    const { mode, runId, instructionLocale: locale = 'zh-CN' } = candidate.request
    const baseline = await readReferenceDerivedBaselineV1({ scope: input.scope, mode, runId, transaction })
    const prompt = readReferenceDerivedPromptTemplateSnapshotV1(mode, readReferenceDerivedPromptTemplateV1(mode, locale), locale)
    if (hashCanonicalValueInTransactionV1(sourceBaseline(baseline)) !== candidate.sourceBaselineHash
      || hashCanonicalValueInTransactionV1(prompt) !== candidate.promptTemplateHash) throw new SfProjectCopyError('/source_ca375bedc5bfc4da38bc44e3', '参考派生的登记来源或 Prompt 已变化。')
  })
  if (snapshot.projection.steps[stepId(candidate.request.mode)]?.confirmation !== 'adopt') {
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: stepId(candidate.request.mode),
      candidateHash: candidate.candidateHash,
      decision: 'adopt',
    }, assertCommit)
    await input.onDurableBoundary?.('confirmation.recorded', snapshot)
  }
  if (!hasEvent(snapshot, 'adoption.started')) {
    snapshot = await append(input.scope, snapshot, 'adoption.started', {
      stepId: stepId(candidate.request.mode),
      candidateHash: candidate.candidateHash,
      intentHash: intent.intentHash,
    }, assertCommit)
    await input.onDurableBoundary?.('adoption.started', snapshot)
  }
  evidence = await currentEvidence(input.scope, candidate)
  if (!evidence.sourceFresh || !evidence.contextFresh || !evidence.promptFresh) {
    await pauseUnsafeRun(input.scope, snapshot, 'reference-derived-source-changed-after-confirmation', assertCommit)
    throw new SfProjectCopyError("/source_15a1b2d04dee671a11f8c03e", '参考派生 Agent 冻结后上游输入已变化，正式写入已停止。')
  }
  const field = outputField(candidate.request.mode)
  if (!evidence.runMatches) {
    if (!evidence.originalRunFresh) {
      await pauseUnsafeRun(input.scope, snapshot, 'reference-derived-run-field-diverged', assertCommit)
      throw new SfProjectCopyError("/source_04c2f5c56c7390335d79b36e", '参考分析版本派生字段已变化，正式写入已停止。')
    }
    try {
      await writeFieldWithCas({
        scope: input.scope,
        target: 'referenceAnalysisRuns',
        recordId: candidate.request.runId,
        field,
        expectedHash: candidate.originalRunOutputHash,
        resultJson: candidate.resultJson,
        assertCommitAuthority: assertFieldCommit,
      })
    } catch (error) {
      evidence = await currentEvidence(input.scope, candidate)
      if (!evidence.runMatches) {
        if (!assertCommit) await pauseUnsafeRun(input.scope, snapshot, 'reference-derived-run-write-rejected')
        throw ((sfErrorP02) => new SfProjectCopyError("/source_462a0e6b9e5a73e77e156096", `参考分析版本写入失败：${sfErrorP02}。`, {p0: sfErrorP02}))(`${(error instanceof Error ? error.message : String(error))}`)
      }
    }
    await input.onDurableBoundary?.('formal.run-written', snapshot)
  }
  evidence = await currentEvidence(input.scope, candidate)
  if (!evidence.sourceFresh || !evidence.contextFresh || !evidence.promptFresh) {
    await pauseUnsafeRun(input.scope, snapshot, 'reference-derived-source-changed-before-projection', assertCommit)
    throw new SfProjectCopyError("/source_29322bf0cee29f8da2746966", '参考派生 Agent 写入版本后来源状态变化，当前投影已停止。')
  }
  if (candidate.baseline.run.status === 'active' && !evidence.projectionMatches) {
    if (!evidence.originalReferenceFresh) {
      await pauseUnsafeRun(input.scope, snapshot, 'reference-derived-projection-field-diverged', assertCommit)
      throw new SfProjectCopyError("/source_678d58a6ef4ef790bcb90d92", '当前参考资料激活投影已变化，正式写入已停止。')
    }
    try {
      await writeFieldWithCas({
        scope: input.scope,
        target: 'references',
        recordId: candidate.baseline.reference.id,
        field,
        expectedHash: candidate.originalReferenceOutputHash,
        resultJson: candidate.resultJson,
        assertCommitAuthority: assertFieldCommit,
      })
    } catch (error) {
      evidence = await currentEvidence(input.scope, candidate)
      if (!evidence.projectionMatches) {
        if (!assertCommit) await pauseUnsafeRun(input.scope, snapshot, 'reference-derived-projection-write-rejected')
        throw ((sfErrorP0) => new SfProjectCopyError("/source_4e45f4b61db72e48acb83ae9", `参考资料激活投影写入失败：${sfErrorP0}。`, {p0: sfErrorP0}))(`${(error instanceof Error ? error.message : String(error))}`)
      }
    }
    await input.onDurableBoundary?.('formal.projection-written', snapshot)
  }
  evidence = await currentEvidence(input.scope, candidate)
  if (!evidence.postMatches) {
    await pauseUnsafeRun(input.scope, snapshot, 'reference-derived-formal-write-incomplete', assertCommit)
    throw new SfProjectCopyError("/source_02330c0cbb21a483719454c3", '参考派生 Agent 正式写入未完整收敛。')
  }
  await input.onDurableBoundary?.('formal.written', snapshot)
  if (!hasEvent(snapshot, 'adoption.committed')) {
    const adoptionHash = await hashCanonicalValue({
      intentHash: intent.intentHash,
      runId: candidate.request.runId,
      referenceId: candidate.baseline.reference.id,
      field,
      projectionRequired: candidate.baseline.run.status === 'active',
    })
    snapshot = await append(input.scope, snapshot, 'adoption.committed', {
      stepId: stepId(candidate.request.mode),
      candidateHash: candidate.candidateHash,
      adoptionHash,
    }, assertCommit)
    await input.onDurableBoundary?.('adoption.committed', snapshot)
  }
  const step = snapshot.projection.steps[stepId(candidate.request.mode)]
  if (step?.status !== 'succeeded') {
    snapshot = await append(input.scope, snapshot, 'step.succeeded', {
      stepId: stepId(candidate.request.mode),
      attempt: 1,
      outputHash: candidate.resultHash,
    }, assertCommit)
    await input.onDurableBoundary?.('step.succeeded', snapshot)
  }
  if (snapshot.projection.state !== 'verifying' && !snapshot.projection.terminalReceiptHash) {
    snapshot = await append(input.scope, snapshot, 'verification.started', {
      verifierSetVersion: REFERENCE_DERIVED_VERIFIER_SET_V1,
    }, assertCommit)
    await input.onDurableBoundary?.('verification.started', snapshot)
  }
  evidence = await currentEvidence(input.scope, candidate)
  if (!evidence.sourceFresh || !evidence.contextFresh || !evidence.promptFresh || !evidence.postMatches) {
    await pauseUnsafeRun(input.scope, snapshot, 'reference-derived-terminal-evidence-stale', assertCommit)
    throw new SfProjectCopyError("/source_6d28aba5e793f03935d4734e", '参考派生 Agent 终验时正式状态或输入证据已变化。')
  }
  const postStateHash = await hashCanonicalValue({
    runId: candidate.request.runId,
    referenceId: candidate.baseline.reference.id,
    field,
    value: candidate.resultJson,
    projectionRequired: candidate.baseline.run.status === 'active',
    sourceBaselineHash: candidate.sourceBaselineHash,
  })
  const receipt = await createVerificationReceiptV1({
    version: 1,
    runId: snapshot.run.id,
    generation: snapshot.projection.generation,
    contractHash: snapshot.projection.contractHash,
    contextManifestHashes: [candidate.contextManifestHash],
    candidateHashes: [candidate.candidateHash],
    adoptionEventIds: [],
    postStateHash,
    verifierSetVersion: REFERENCE_DERIVED_VERIFIER_SET_V1,
    criteria: [
      { id: 'reference-derived.candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: 'reference-derived.author', status: 'passed', evidenceRefs: [`intent:${intent.intentHash}`] },
      { id: 'reference-derived.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
    ],
    acceptedAt: Date.now(),
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash }, assertCommit)
  await input.onDurableBoundary?.('verification.accepted', snapshot)
  return { snapshot, candidate, receiptHash: receipt.receiptHash }
}

export async function rejectReferenceDerivedCandidateV1(input: ReferenceDerivedDecisionInputV1): Promise<AgentRunSnapshotV1> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const { candidate, intent } = await latestState(input.scope, input.runId)
  assertCandidateScope(input.scope, snapshot, candidate)
  assertReviewedDecision(input, snapshot, candidate)
  snapshot = await repairCandidateEventIfNeeded(input.scope, snapshot, candidate, input.assertCommitAuthority)
  const rejected = snapshot.projection.steps[stepId(candidate.request.mode)]?.confirmation === 'reject'
  if ((!rejected && snapshot.projection.state !== 'awaiting_confirmation') || intent) {
    throw new SfProjectCopyError("/source_2cd9e204441c4996906cc843", '参考派生 Agent 候选不在可拒绝状态。')
  }
  if (!rejected) snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
    stepId: stepId(candidate.request.mode),
    candidateHash: candidate.candidateHash,
    decision: 'reject',
  }, input.assertCommitAuthority)
  return append(input.scope, snapshot, 'run.cancelled', {
    reason: 'author-rejected-reference-derived-result', operationFingerprint: input.operationFingerprint,
  }, input.assertCommitAuthority)
}

export async function abandonReferenceDerivedRunV1(input: ReferenceDerivedDecisionInputV1): Promise<AgentRunSnapshotV1> {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  assertReviewedDecision(input, snapshot)
  if (!['planned', 'running', 'paused', 'awaiting_confirmation', 'verifying'].includes(snapshot.projection.state)) {
    throw new SfProjectCopyError("/source_92601e7ef5024dd29c1834bb", '参考派生 Agent 运行不在可放弃状态。')
  }
  const state = await latestState(input.scope, input.runId).catch(() => null)
  if (state?.intent || Object.values(snapshot.projection.steps).some(step => step.confirmation === 'adopt')) {
    throw new SfProjectCopyError("/source_9d5b3ba2f442d3ecce157faa", '参考派生 Agent 采纳意图已冻结，不能取消；请继续写入与终验。')
  }
  return append(input.scope, snapshot, 'run.cancelled', {
    reason: 'author-abandoned-reference-derived-run', operationFingerprint: input.operationFingerprint,
  }, input.assertCommitAuthority)
}
