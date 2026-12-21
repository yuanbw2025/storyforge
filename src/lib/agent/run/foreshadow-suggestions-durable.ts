import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment, ProjectCopyDiagnosticError } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { requireFixedBudgetValueV1 } from '../finite-budget'
import { getLang, type LangCode } from '../../../i18n'
import { isLangCode } from '../../../i18n/catalog'
import { prepareBuiltinPromptLocale } from '../../../i18n/builtin-prompts'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../../i18n/project-copy'
import Dexie, { type Transaction } from 'dexie'
import { chat, resolveRequestConfig, type ChatResult } from '../../ai/client'
import { modelDispatchWasCancelledV1, ModelDispatchGuardRejectedV1 } from '../../ai/codex-transport'
import {
  buildForeshadowSuggestionMessagesV1,
  parseForeshadowSuggestionsStrictV1,
  readForeshadowSuggestionPromptTemplateSnapshotV1,
  type RunOptions,
} from '../../ai/adapters/foreshadow-adapter'
import {
  adoptForeshadowSuggestionsAtomicV1,
  buildForeshadowSuggestionFormalItemsV1,
  formatForeshadowSuggestionBaselineV1,
  readForeshadowSuggestionBaselineV1,
  type ForeshadowSuggestionBaselineV1,
  type ForeshadowSuggestionCandidateItemV1,
  type ForeshadowSuggestionFormalItemV1,
} from '../../foreshadow/suggestions'
import { assembleContext } from '../../registry/assemble-context'
import { recordAgentRunArtifactV1 } from '../../memory/artifact-store'
import type { AIConfig, ChatMessage, WorkspaceScope } from '../../types'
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
import { canonicalStringify, hashCanonicalValue } from './hash'
import { createVerificationReceiptV1 } from './verification-receipt'

export const FORESHADOW_SUGGESTION_STEP_ID_V1 = 'outline:foreshadow-suggestions' as const
export const FORESHADOW_SUGGESTION_VERIFIER_SET_V1 = 'foreshadow-suggestions-terminal-v1' as const
export const FORESHADOW_SUGGESTION_CONTEXT_SOURCE_KEYS_V1 = [
  'canonAssertions', 'worldview', 'storyCore', 'powerSystem', 'cultivationProgress',
  'codex', 'characters', 'creativeRules', 'worldRules', 'historical', 'locations',
  'foreshadowSuggestionBaseline',
] as const

type RunAI = (messages: ChatMessage[]) => Promise<string>
type ForeshadowDecisionAuthority = {
  candidateHash: string
  lastSequence: number
  assertCommitAuthority: (transaction?: Transaction) => Promise<void>
}

async function assertForeshadowDecision(snapshot: AgentRunSnapshotV1, candidateHash: string | undefined, authority?: ForeshadowDecisionAuthority) {
  if (!authority) return
  if (snapshot.projection.lastSequence !== authority.lastSequence || candidateHash !== authority.candidateHash) {
    throw new ForeshadowUpstreamStaleError(new SfProjectCopyText('/source_fa2dd04e49c249ee586561b3', '伏笔候选或原运行审批位置已变化。'))
  }
  await authority.assertCommitAuthority()
}

export interface ForeshadowSuggestionRequestV1 {
  /** Existing V1 checkpoints used the original Chinese context. */
  instructionLocale?: LangCode
  worldGroupId: number | null
  parameterValues: Record<string, unknown>
  systemOverride: string | null
  userOverride: string | null
}

export interface ForeshadowSuggestionCandidateV1 {
  version: 1
  kind: 'foreshadow-suggestions-candidate'
  portable: false
  projectId: number
  worldId: number
  workId: number
  request: ForeshadowSuggestionRequestV1
  baseline: ForeshadowSuggestionBaselineV1
  baselineHash: string
  contextManifestHash: string
  contextInputHash: string
  upstreamContextHash: string
  promptTemplateHash: string
  promptHash: string
  modelOutputHash: string
  suggestions: ForeshadowSuggestionCandidateItemV1[]
  suggestionsHash: string
  candidateHash: string
}

interface ForeshadowSuggestionAdoptionIntentV1 {
  version: 1
  kind: 'foreshadow-suggestions-adoption-intent'
  portable: false
  candidate: ForeshadowSuggestionCandidateV1
  selectedIndexes: number[]
  formalItems: ForeshadowSuggestionFormalItemV1[]
  formalItemsHash: string
  intentHash: string
}

export type ForeshadowSuggestionBoundaryV1 =
  | 'model.requested'
  | 'model.responded'
  | 'candidate.checkpoint'
  | 'candidate.persisted'

export type ForeshadowSuggestionAdoptionBoundaryV1 =
  | 'intent.checkpoint'
  | 'confirmation.recorded'
  | 'adoption.started'
  | 'formal.written'
  | 'adoption.committed'
  | 'step.succeeded'
  | 'verification.started'
  | 'verification.accepted'

interface PreparedInputV1 {
  baseline: ForeshadowSuggestionBaselineV1
  baselineHash: string
  assembled: Awaited<ReturnType<typeof assembleContext>>
  contextInputHash: string
  upstreamContextHash: string
  messages: ChatMessage[]
  promptTemplateHash: string
  promptHash: string
}

class ForeshadowUpstreamStaleError extends ProjectCopyDiagnosticError {
  constructor(message: string | SfProjectCopyFragment = '') { super(message) }
}

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

function exactKeys(row: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(row)
  if (actual.length !== keys.length || actual.some(key => !keys.includes(key))) {
    throw ((sfErrorP03) => new SfProjectCopyError("/source_a6e54eb748fde1ce88ff6aa2", `${sfErrorP03}字段不在允许闭集。`, {p0: sfErrorP03}))(sfCopyParameter(label))
  }
}

function sameValue(left: unknown, right: unknown): boolean {
  return canonicalStringify(left) === canonicalStringify(right)
}

function normalizedRequest(input: {
  worldGroupId: number | null
  options?: RunOptions
}): ForeshadowSuggestionRequestV1 {
  return {
    instructionLocale: input.options?.locale ?? getLang(),
    worldGroupId: input.worldGroupId,
    parameterValues: { ...(input.options?.parameterValues ?? {}) },
    systemOverride: input.options?.overrides?.systemPrompt ?? null,
    userOverride: input.options?.overrides?.userPromptTemplate ?? null,
  }
}

function promptOptions(request: ForeshadowSuggestionRequestV1): RunOptions {
  const parameterValues = Object.keys(request.parameterValues).length ? request.parameterValues : undefined
  const overrides = request.systemOverride != null || request.userOverride != null
    ? {
        systemPrompt: request.systemOverride ?? undefined,
        userPromptTemplate: request.userOverride ?? undefined,
      }
    : undefined
  return { locale: request.instructionLocale ?? 'zh-CN', parameterValues, overrides }
}

async function append(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: any,
  assertCommitAuthority?: ForeshadowDecisionAuthority['assertCommitAuthority'],
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
    ...(assertCommitAuthority && { assertCommitAuthority }),
  } as any)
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

function upstreamContextInput(assembled: Awaited<ReturnType<typeof assembleContext>>) {
  const excluded = new Set(['foreshadowSuggestionBaseline'])
  const evidence = (assembled.sourceEvidence ?? []).filter(item => !excluded.has(item.key))
  return {
    included: assembled.included.filter(key => !excluded.has(key)),
    omitted: assembled.omitted.filter(key => !excluded.has(key)),
    trimmed: assembled.trimmed.filter(key => !excluded.has(key)),
    segments: assembled.segments
      .filter((_, index) => !excluded.has(assembled.included[index]))
      .map(segment => ({ label: segment.label, content: segment.content })),
    sourceEvidence: evidence,
  }
}

function registeredSegment(
  assembled: Awaited<ReturnType<typeof assembleContext>>,
  key: string,
): string {
  const evidence = assembled.sourceEvidence?.find(item => item.key === key)
  const segment = assembled.segments[assembled.included.indexOf(key)]
  if (!segment || evidence?.status !== 'included' || evidence.delivery !== 'full') {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_8ff1b1677fe867f3b54df3e7", `伏笔建议登记来源 ${sfErrorP02} 未无损进入 Context Gateway。`, {p0: sfErrorP02}))(`${(key)}`)
  }
  return segment.content
}

function assembleForeshadowSuggestionContext(scope: WorkspaceScope, request: ForeshadowSuggestionRequestV1) {
  return assembleContext({
    projectId: scope.projectId,
    scope,
    locale: request.instructionLocale ?? 'zh-CN',
    worldGroupId: request.worldGroupId,
    sourceKeys: [...FORESHADOW_SUGGESTION_CONTEXT_SOURCE_KEYS_V1],
    inputBudgetMaxTokens: 130_000,
  })
}

async function prepareInput(
  scope: WorkspaceScope,
  request: ForeshadowSuggestionRequestV1,
): Promise<PreparedInputV1> {
  const locale = request.instructionLocale ?? 'zh-CN'
  const [baseline, assembled] = await Promise.all([
    readForeshadowSuggestionBaselineV1({ scope, worldGroupId: request.worldGroupId }),
    assembleForeshadowSuggestionContext(scope, request),
    prepareBuiltinPromptLocale(locale),
  ])
  const baselineContext = registeredSegment(assembled, 'foreshadowSuggestionBaseline')
  if (baselineContext !== formatForeshadowSuggestionBaselineV1(baseline, locale)) {
    throw new SfProjectCopyError("/source_ab9f7fbcfb99443ddae929b7", '伏笔建议登记 baseline 在读取期间变化；未调用模型，请重试。')
  }
  const characterContext = assembled.segments[assembled.included.indexOf('characters')]?.content ?? ''
  const worldContext = assembled.segments
    .filter((_, i) => assembled.included[i] !== 'characters' && assembled.included[i] !== 'foreshadowSuggestionBaseline')
    .map(segment => segment.content)
    .join('\n\n')
  const messages = buildForeshadowSuggestionMessagesV1({
    projectName: baseline.work.title,
    genre: baseline.work.genres.join(locale === 'zh-CN' ? '、' : ', '),
    worldContext,
    characterContext,
    existingForeshadows: baselineContext,
    options: promptOptions(request),
  })
  const modelInput = messages.map(message => message.content).join('\n')
  const missingSegment = assembled.segments.find(segment => !modelInput.includes(segment.content))
  if (missingSegment) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_2f00f0c6ae64630e5783f2ed", `伏笔建议登记来源“${sfErrorP0}”未实际进入模型 Prompt。`, {p0: sfErrorP0}))(`${(missingSegment.label)}`)
  }
  return {
    baseline,
    baselineHash: await hashCanonicalValue(baseline),
    assembled,
    contextInputHash: await hashCanonicalValue(contextInput(assembled)),
    upstreamContextHash: await hashCanonicalValue(upstreamContextInput(assembled)),
    messages,
    promptTemplateHash: await hashCanonicalValue(readForeshadowSuggestionPromptTemplateSnapshotV1(locale)),
    promptHash: await hashCanonicalValue(messages),
  }
}

function contract(scope: WorkspaceScope, request: ForeshadowSuggestionRequestV1) {
  const skill = getAgentSkillV1('outline.foreshadow-suggestions', 'outline')
  return {
    version: 1 as const,
    objective: projectCopyTranslator(request.instructionLocale ?? 'zh-CN').text('/source_c63df8dda40674e53c97fdef'),
    workflowKind: 'plan-execute' as const,
    scope: { projectId: scope.projectId, worldGroupId: request.worldGroupId },
    permissions: {
      contextSourceKeys: [...FORESHADOW_SUGGESTION_CONTEXT_SOURCE_KEYS_V1],
      writeTargets: skill.writeTargets.map(target => ({
        table: target.table,
        fields: [...target.fields],
        mode: 'author-confirmed' as const,
      })),
    },
    executionBindings: [{
      stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
      ...createAgentSkillExecutionBindingV1(skill),
    }],
    budget: {
      maxModelCalls: 1,
      maxToolCalls: 0,
      maxInputTokens: 130_000,
      maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
      maxAttemptsPerStep: 1,
      maxProtocolErrors: 0,
    },
    acceptance: [
      { id: 'foreshadow-suggestions.candidate', kind: 'output-present' as const, required: true },
      { id: 'foreshadow-suggestions.author', kind: 'author-confirmed' as const, required: true },
      { id: 'foreshadow-suggestions.post-state', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'foreshadow-suggestions.terminal',
      kind: 'terminal' as const,
      verifier: FORESHADOW_SUGGESTION_VERIFIER_SET_V1,
      criterionIds: [
        'foreshadow-suggestions.candidate',
        'foreshadow-suggestions.author',
        'foreshadow-suggestions.post-state',
      ],
    }],
    failurePolicy: {
      onProtocolError: 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

function isForeshadowSuggestionRun(contractJson: unknown): boolean {
  return typeof contractJson === 'string' && contractJson.includes('outline.foreshadow-suggestions')
}

function assertRequest(value: unknown): asserts value is ForeshadowSuggestionRequestV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_c265f1c95c547e1ce98e44bd", '伏笔建议请求无效。')
  const row = value as Record<string, unknown>
  const keys = ['worldGroupId', 'parameterValues', 'systemOverride', 'userOverride']
  if (isLangCode(row.instructionLocale)) keys.push('instructionLocale')
  exactKeys(row, keys, new SfProjectCopyText("/source_826ba8ed094a014ab74fd05d",'伏笔建议请求 '))
  if ((row.worldGroupId !== null && (!Number.isInteger(row.worldGroupId) || (row.worldGroupId as number) <= 0))
    || !row.parameterValues || typeof row.parameterValues !== 'object' || Array.isArray(row.parameterValues)
    || (row.systemOverride !== null && typeof row.systemOverride !== 'string')
    || (row.userOverride !== null && typeof row.userOverride !== 'string')) {
    throw new SfProjectCopyError("/source_8b0364a1c80002b738c875e3", '伏笔建议请求不完整。')
  }
}

function assertBaseline(value: unknown): asserts value is ForeshadowSuggestionBaselineV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_0c59cfdb408ed16fcd827b97", '伏笔建议 baseline 无效。')
  const row = value as Record<string, any>
  exactKeys(row, ['version', 'work', 'worldGroupId', 'foreshadows'], new SfProjectCopyText("/source_726f8ed700108361745df61b",'伏笔建议 baseline '))
  if (row.version !== 1 || !row.work || typeof row.work !== 'object' || Array.isArray(row.work)
    || !Array.isArray(row.foreshadows)) throw new SfProjectCopyError("/source_8e632fe71bc07e2f64f0e642", '伏笔建议 baseline 不完整。')
  exactKeys(row.work, ['id', 'title', 'genres', 'description'], new SfProjectCopyText("/source_3b7cec332829d05c6a278ce4",'伏笔建议作品 baseline '))
  if (!Number.isInteger(row.work.id) || typeof row.work.title !== 'string'
    || !Array.isArray(row.work.genres)
    || row.work.genres.some((genre: unknown) => typeof genre !== 'string')
    || typeof row.work.description !== 'string') throw new SfProjectCopyError("/source_df602e35e66038e444c39a0c", '伏笔建议作品 baseline 无效。')
  for (const item of row.foreshadows) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new SfProjectCopyError("/source_caf4184974cdbe00ba5242b4", '伏笔正式记录 baseline 无效。')
    exactKeys(item, [
      'id', 'name', 'type', 'status', 'description', 'plantChapterId', 'echoChapterIds',
      'resolveChapterId', 'notes', 'timelinePosition', 'expectedResolveChapterId', 'importance',
      'urgency', 'worldId', 'workId', 'createdAt', 'updatedAt',
    ], new SfProjectCopyText("/source_a407a5a1ad1cd51cf04ac1d5",'伏笔正式记录 baseline '))
    if (!Number.isInteger(item.id) || typeof item.name !== 'string' || typeof item.type !== 'string'
      || typeof item.status !== 'string' || typeof item.description !== 'string'
      || typeof item.echoChapterIds !== 'string' || typeof item.notes !== 'string'
      || !Number.isFinite(item.createdAt) || !Number.isFinite(item.updatedAt)) {
      throw new SfProjectCopyError("/source_c53828661e9a2d2dcdb22274", '伏笔正式记录 baseline 不完整。')
    }
  }
}

async function parseCandidate(value: unknown): Promise<ForeshadowSuggestionCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_c1391f409551c839d78b65bf", '伏笔建议候选检查点无效。')
  const row = value as Record<string, any>
  exactKeys(row, [
    'version', 'kind', 'portable', 'projectId', 'worldId', 'workId', 'request', 'baseline',
    'baselineHash', 'contextManifestHash', 'contextInputHash', 'upstreamContextHash', 'promptTemplateHash', 'promptHash',
    'modelOutputHash', 'suggestions', 'suggestionsHash', 'candidateHash',
  ], new SfProjectCopyText("/source_88110d638e763b8fc35469eb",'伏笔建议候选 '))
  if (row.version !== 1 || row.kind !== 'foreshadow-suggestions-candidate' || row.portable !== false
    || ![row.projectId, row.worldId, row.workId].every((id: unknown) => Number.isInteger(id) && (id as number) > 0)
    || ![row.baselineHash, row.contextManifestHash, row.contextInputHash, row.upstreamContextHash, row.promptTemplateHash,
      row.promptHash, row.modelOutputHash, row.suggestionsHash, row.candidateHash].every(isHash)) {
    throw new SfProjectCopyError("/source_73bd5ca96a1ae55af43a0d91", '伏笔建议候选检查点不完整。')
  }
  assertRequest(row.request)
  assertBaseline(row.baseline)
  if (row.baseline.work.id !== row.workId || row.baseline.worldGroupId !== row.request.worldGroupId
    || await hashCanonicalValue(row.baseline) !== row.baselineHash) {
    throw new SfProjectCopyError("/source_8d5c4dec53ba5ec5f2aa428b", '伏笔建议候选 baseline 不匹配。')
  }
  const suggestions = parseForeshadowSuggestionsStrictV1(
    JSON.stringify({ foreshadows: row.suggestions }),
    row.baseline.foreshadows.map((item: { name: string }) => item.name),
  )
  if (!sameValue(suggestions, row.suggestions) || await hashCanonicalValue(suggestions) !== row.suggestionsHash) {
    throw new SfProjectCopyError("/source_7f19268b97f7f29526eda5cd", '伏笔建议候选或 hash 不匹配。')
  }
  const { candidateHash, ...body } = row
  if (await hashCanonicalValue(body) !== candidateHash) throw new SfProjectCopyError("/source_955c1190483f0de731cf298b", '伏笔建议候选 hash 不匹配。')
  return { ...row, suggestions } as ForeshadowSuggestionCandidateV1
}

async function parseState(value: unknown): Promise<{
  candidate: ForeshadowSuggestionCandidateV1
  intent: ForeshadowSuggestionAdoptionIntentV1 | null
}> {
  if (value && typeof value === 'object' && !Array.isArray(value)
    && (value as Record<string, unknown>).kind === 'foreshadow-suggestions-adoption-intent') {
    const row = value as Record<string, any>
    exactKeys(row, [
      'version', 'kind', 'portable', 'candidate', 'selectedIndexes', 'formalItems',
      'formalItemsHash', 'intentHash',
    ], new SfProjectCopyText("/source_e9a3c94dcb7209499e705b80",'伏笔建议采纳意图 '))
    if (row.version !== 1 || row.portable !== false || !Array.isArray(row.selectedIndexes)
      || !Array.isArray(row.formalItems) || !isHash(row.formalItemsHash) || !isHash(row.intentHash)) {
      throw new SfProjectCopyError("/source_4478bab1e03fc0d1b6287716", '伏笔建议采纳意图不完整。')
    }
    const candidate = await parseCandidate(row.candidate)
    const emptySelectionIsValid = candidate.suggestions.length === 0 && row.selectedIndexes.length === 0
    if ((!emptySelectionIsValid && row.selectedIndexes.length < 1)
      || new Set(row.selectedIndexes).size !== row.selectedIndexes.length
      || row.selectedIndexes.some((index: unknown, position: number) => (
        !Number.isInteger(index) || (index as number) < 0 || (index as number) >= candidate.suggestions.length
        || (position > 0 && row.selectedIndexes[position - 1] >= (index as number))
      ))) throw new SfProjectCopyError("/source_01665c1ff0c46cb9059584e3", '伏笔建议采纳选择无效。')
    const formalItems = buildForeshadowSuggestionFormalItemsV1(
      row.selectedIndexes.map((index: number) => candidate.suggestions[index]),
    )
    if (!sameValue(formalItems, row.formalItems)
      || await hashCanonicalValue(formalItems) !== row.formalItemsHash) {
      throw new SfProjectCopyError("/source_379f6b5147a8f1171cda1b7b", '伏笔建议正式选择不匹配。')
    }
    const body = {
      version: 1 as const,
      kind: 'foreshadow-suggestions-adoption-intent' as const,
      portable: false as const,
      candidate,
      selectedIndexes: row.selectedIndexes,
      formalItems,
      formalItemsHash: row.formalItemsHash,
    }
    if (await hashCanonicalValue(body) !== row.intentHash) throw new SfProjectCopyError("/source_991b2f10108146ba3110cca3", '伏笔建议采纳意图 hash 不匹配。')
    return { candidate, intent: { ...row, candidate, formalItems } as ForeshadowSuggestionAdoptionIntentV1 }
  }
  return { candidate: await parseCandidate(value), intent: null }
}

async function latestState(scope: WorkspaceScope, runId: number) {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new SfProjectCopyError("/source_d4ed60f4c4c68ee09b33d15b", '伏笔建议运行缺少可验证检查点。')
  return parseState(checkpoint.resumePayload)
}

function assertCandidateScope(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: ForeshadowSuggestionCandidateV1,
): void {
  if (candidate.projectId !== scope.projectId || candidate.worldId !== scope.worldId
    || candidate.workId !== scope.workId || snapshot.run.projectId !== scope.projectId
    || (snapshot.run.worldGroupId ?? null) !== candidate.request.worldGroupId) {
    throw new SfProjectCopyError("/source_a0539f4b29baaf32bf886641", '伏笔建议候选与当前 World/Work/世界组不匹配。')
  }
}

function formalMatches(item: ForeshadowSuggestionFormalItemV1, row: Record<string, any> | undefined): boolean {
  return !!row?.id
    && row.name === item.name
    && row.type === item.type
    && row.description === item.description
    && row.status === 'planned'
    && (row.plantChapterId ?? null) === null
    && String(row.echoChapterIds ?? '') === '[]'
    && (row.resolveChapterId ?? null) === null
    && String(row.notes ?? '') === ''
}

function expectedPostMatches(
  current: ForeshadowSuggestionBaselineV1,
  candidate: ForeshadowSuggestionCandidateV1,
  intent: ForeshadowSuggestionAdoptionIntentV1,
): boolean {
  if (!sameValue(current.work, candidate.baseline.work)
    || current.worldGroupId !== candidate.baseline.worldGroupId) return false
  const originals = new Map(candidate.baseline.foreshadows.map(row => [row.id, row]))
  for (const original of candidate.baseline.foreshadows) {
    if (!sameValue(current.foreshadows.find(row => row.id === original.id), original)) return false
  }
  const extras = current.foreshadows.filter(row => !originals.has(row.id))
  if (extras.length !== intent.formalItems.length) return false
  return intent.formalItems.every(item => extras.filter(row => formalMatches(item, row)).length === 1)
}

async function currentEvidence(
  scope: WorkspaceScope,
  candidate: ForeshadowSuggestionCandidateV1,
  intent?: ForeshadowSuggestionAdoptionIntentV1 | null,
) {
  let current: ForeshadowSuggestionBaselineV1 | null = null
  try {
    current = await readForeshadowSuggestionBaselineV1({
      scope,
      worldGroupId: candidate.request.worldGroupId,
    })
  } catch { /* stale */ }
  const locale = candidate.request.instructionLocale ?? 'zh-CN'
  await Promise.all([prepareBuiltinPromptLocale(locale), prepareProjectCopyLocale(locale)])
  const templateFresh = await hashCanonicalValue(readForeshadowSuggestionPromptTemplateSnapshotV1(locale))
    === candidate.promptTemplateHash
  let upstreamFresh = false
  try {
    upstreamFresh = (await prepareInput(scope, candidate.request)).upstreamContextHash === candidate.upstreamContextHash
  } catch { /* stale */ }
  return {
    current,
    templateFresh,
    upstreamFresh,
    baselineFresh: current != null && sameValue(current, candidate.baseline),
    postMatches: !!current && !!intent && expectedPostMatches(current, candidate, intent),
  }
}

async function pauseUnsafeRun(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, reason: string) {
  if (snapshot.projection.state === 'running' || snapshot.projection.state === 'awaiting_confirmation') {
    return append(scope, snapshot, 'run.paused', { reason, recoverable: false })
  }
  return snapshot
}

async function staleBeforeWrite(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: ForeshadowSuggestionCandidateV1,
): Promise<AgentRunSnapshotV1> {
  let prepared: PreparedInputV1 | null = null
  try { prepared = await prepareInput(scope, candidate.request) } catch { /* stale */ }
  if (prepared && prepared.baselineHash === candidate.baselineHash
    && prepared.contextInputHash === candidate.contextInputHash
    && prepared.upstreamContextHash === candidate.upstreamContextHash
    && prepared.promptTemplateHash === candidate.promptTemplateHash
    && prepared.promptHash === candidate.promptHash) return snapshot
  const next = await append(scope, snapshot, 'candidate.staled', {
    stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
    candidateHash: candidate.candidateHash,
    reason: 'foreshadow-suggestions-source-or-prompt-changed',
  })
  throw Object.assign(new SfProjectCopyError("/source_0ef551c7aaf219e86da7b428", '伏笔建议登记上下文、正式 baseline 或 Prompt 已变化，请重新生成。'), { snapshot: next })
}

export async function generateForeshadowSuggestionCandidateV1(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  options?: RunOptions
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  authority?: { sourceHash: string; assertDispatch: (actual: AIConfig) => Promise<void> }
  onDurableBoundary?: (
    boundary: ForeshadowSuggestionBoundaryV1,
    snapshot: AgentRunSnapshotV1,
  ) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ForeshadowSuggestionCandidateV1 }> {
  if (!input.runAI && !input.aiConfig) throw new SfProjectCopyError("/source_80fccc92e72fac5a68993c21", '伏笔建议缺少 AI 配置。')
  const request = normalizedRequest(input)
  const prepared = await prepareInput(input.scope, request)
  if (input.authority && await foreshadowSourceHash(prepared) !== input.authority.sourceHash) {
    throw new ForeshadowUpstreamStaleError(new SfProjectCopyText('/source_31ea234c7adad1f3a6f9f398', '待确认的伏笔建议来源已变化。'))
  }
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    contract: contract(input.scope, request),
  })
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: FORESHADOW_SUGGESTION_STEP_ID_V1 })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: FORESHADOW_SUGGESTION_STEP_ID_V1, attempt: 1 })
  const manifest = await createContextManifestFromAssemblyV1({
    runId: snapshot.run.id,
    stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
    attempt: 1,
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    declaredSourceKeys: [...FORESHADOW_SUGGESTION_CONTEXT_SOURCE_KEYS_V1],
    assembled: prepared.assembled,
    readerVersion: 'foreshadow-suggestions-context-v1',
  })
  snapshot = await append(input.scope, snapshot, 'context.assembled', {
    stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
    attempt: 1,
    manifestHash: manifest.manifestHash,
  })
  snapshot = await append(input.scope, snapshot, 'model.requested', {
    stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
    attempt: 1,
    bindingHash: await hashCanonicalValue(snapshot.contract.executionBindings?.[0]),
  })
  let raw: string
  const meta = { category: 'foreshadow.suggest' as const, projectId: input.scope.projectId,
    configOverrides: { maxTokens: 0 }, contextOverflowPolicy: 'reject' as const }
  const approvedRoute = input.authority && input.aiConfig ? resolveRequestConfig(input.aiConfig, meta) : undefined
  const dispatch: ChatResult | undefined = input.authority && approvedRoute ? { beforeModelDispatch: async () => {
    await input.authority!.assertDispatch(approvedRoute.config)
    if ((await unfinishedForeshadowRunIds(input.scope)).some(id => id < snapshot.run.id)) {
      throw new ForeshadowUpstreamStaleError(new SfProjectCopyText('/source_1da5816140c2280712e52714', '本作品另有更早的未完成伏笔建议。'))
    }
    if (await foreshadowSourceHash(await prepareInput(input.scope, request)) !== input.authority!.sourceHash) {
      throw new ForeshadowUpstreamStaleError(new SfProjectCopyText('/source_95e2d93801e5667186d94d21', '原伏笔建议来源在派发前已变化。'))
    }
    await input.authority!.assertDispatch(approvedRoute.config)
  } } : undefined
  try {
    await input.onDurableBoundary?.('model.requested', snapshot)
    if (input.authority && input.runAI) throw new ModelDispatchGuardRejectedV1(new SfProjectCopyError('/source_55b9f82bdfdeb214e0c8086b', '受控伏笔建议须通过应用原生模型入口。'))
    raw = await (input.runAI
      ? input.runAI(prepared.messages)
      : chat(prepared.messages, input.aiConfig!, meta, input.signal, dispatch, undefined, approvedRoute))
  } catch (error) {
    const prevented = error instanceof ModelDispatchGuardRejectedV1 || modelDispatchWasCancelledV1(dispatch)
    await pauseUnsafeRun(input.scope, snapshot, prevented ? 'foreshadow-suggestions-dispatch-prevented' : 'foreshadow-suggestions-model-outcome-unknown')
    throw error
  }
  snapshot = (await recordAgentRunArtifactV1({ scope: input.scope, runId: snapshot.run.id, expectedLastSequence: snapshot.projection.lastSequence,
    stepId: FORESHADOW_SUGGESTION_STEP_ID_V1, attempt: 1, artifactKind: 'raw-response', content: raw })).snapshot
  snapshot = await append(input.scope, snapshot, 'model.responded', {
    stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
    attempt: 1,
    outputHash: await hashCanonicalValue({ raw }),
  })
  try {
    await input.onDurableBoundary?.('model.responded', snapshot)
  } catch (error) {
    await pauseUnsafeRun(input.scope, snapshot, 'foreshadow-suggestions-model-result-uncheckpointed')
    throw error
  }
  let suggestions: ForeshadowSuggestionCandidateItemV1[]
  try {
    suggestions = parseForeshadowSuggestionsStrictV1(
      raw,
      prepared.baseline.foreshadows.map(item => item.name),
    )
  } catch (error) {
    snapshot = await append(input.scope, snapshot, 'step.failed', {
      stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
      attempt: 1,
      code: 'foreshadow-suggestions-protocol-failed',
      retryable: false,
      category: 'protocol',
      action: 'fail',
    })
    await append(input.scope, snapshot, 'run.failed', { code: 'foreshadow-suggestions-protocol-failed', retryable: false })
    throw error
  }
  const body = {
    version: 1 as const,
    kind: 'foreshadow-suggestions-candidate' as const,
    portable: false as const,
    projectId: input.scope.projectId,
    worldId: input.scope.worldId,
    workId: input.scope.workId,
    request,
    baseline: prepared.baseline,
    baselineHash: prepared.baselineHash,
    contextManifestHash: manifest.manifestHash,
    contextInputHash: prepared.contextInputHash,
    upstreamContextHash: prepared.upstreamContextHash,
    promptTemplateHash: prepared.promptTemplateHash,
    promptHash: prepared.promptHash,
    modelOutputHash: await hashCanonicalValue({ raw }),
    suggestions,
    suggestionsHash: await hashCanonicalValue(suggestions),
  }
  const candidate = { ...body, candidateHash: await hashCanonicalValue(body) }
  const saved = await createAgentRunCheckpointV1({
    scope: input.scope,
    runId: snapshot.run.id,
    resumePayload: candidate,
  })
  snapshot = saved.snapshot
  await input.onDurableBoundary?.('candidate.checkpoint', snapshot)
  snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
    stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
    attempt: 1,
    candidateHash: candidate.candidateHash,
    requiresConfirmation: true,
  })
  await input.onDurableBoundary?.('candidate.persisted', snapshot)
  return { snapshot, candidate }
}

function foreshadowSourceHash(input: PreparedInputV1) {
  const { baselineHash, contextInputHash, promptTemplateHash, promptHash } = input
  return hashCanonicalValue({ baselineHash, contextInputHash, promptTemplateHash, promptHash })
}

async function unfinishedForeshadowRunIds(scope: WorkspaceScope) {
  const runs = (await readOwnedRows<{ id?: number; status: string; contractJson: string }>(scope, 'agentRuns', { owner: 'work' }))
    .filter(run => ['running', 'awaiting_confirmation', 'paused', 'verifying'].includes(run.status) && isForeshadowSuggestionRun(run.contractJson))
  return runs.flatMap(run => run.id === undefined ? [] : [run.id])
}

export async function readForeshadowSuggestionSourceV1(input: { scope: WorkspaceScope; worldGroupId: number | null; options?: RunOptions }) {
  const prepared = await prepareInput(input.scope, normalizedRequest(input))
  return { sourceHash: await foreshadowSourceHash(prepared), baselineHash: prepared.baselineHash,
    sources: prepared.assembled.included, count: prepared.baseline.foreshadows.length,
    unfinishedRunIds: await unfinishedForeshadowRunIds(input.scope) }
}

export async function readForeshadowSuggestionRunV1(scope: WorkspaceScope, runId: number) {
  const snapshot = await readAgentRunV1(scope, runId)
  if (!isForeshadowSuggestionRun(snapshot.run.contractJson)) throw new SfProjectCopyError('/source_0fb351e20636e7483fe184a4', '运行不属于原生伏笔建议。')
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  const state = checkpoint ? await parseState(checkpoint.resumePayload) : undefined
  if (state) assertCandidateScope(scope, snapshot, state.candidate)
  return { snapshot, candidate: state?.candidate, selectedIndexes: state?.intent?.selectedIndexes,
    written: state?.intent?.formalItems.length }
}

async function repairCandidateEventIfNeeded(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: ForeshadowSuggestionCandidateV1,
): Promise<AgentRunSnapshotV1> {
  const step = snapshot.projection.steps[FORESHADOW_SUGGESTION_STEP_ID_V1]
  if (step?.candidateHash) return snapshot
  if (step?.status !== 'running') throw new SfProjectCopyError("/source_8af672f55d1f3c1de05c2e0d", '伏笔建议候选事件无法安全重建。')
  return append(scope, snapshot, 'candidate.persisted', {
    stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
    attempt: 1,
    candidateHash: candidate.candidateHash,
    requiresConfirmation: true,
  })
}

export async function readPendingForeshadowSuggestionCandidateV1(input: {
  scope: WorkspaceScope
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ForeshadowSuggestionCandidateV1 } | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => ['awaiting_confirmation', 'running'].includes(row.status)
      && isForeshadowSuggestionRun(row.contractJson))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    try {
      let snapshot = await readAgentRunV1(input.scope, row.id)
      const { candidate, intent } = await latestState(input.scope, row.id)
      assertCandidateScope(input.scope, snapshot, candidate)
      snapshot = await repairCandidateEventIfNeeded(input.scope, snapshot, candidate)
      if (snapshot.projection.state === 'awaiting_confirmation' && !intent) return { snapshot, candidate }
    } catch {
      // Damaged or unrelated local runs remain auditable but are not offered.
    }
  }
  return null
}

export async function readRecoverableForeshadowSuggestionRunV1(input: {
  scope: WorkspaceScope
}): Promise<{
  snapshot: AgentRunSnapshotV1
  safeToResume: boolean
  candidate?: ForeshadowSuggestionCandidateV1
  selectedIndexes?: number[]
  adoptionPending?: boolean
} | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => ['running', 'paused', 'awaiting_confirmation', 'verifying'].includes(row.status)
      && isForeshadowSuggestionRun(row.contractJson))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    const snapshot = await readAgentRunV1(input.scope, row.id)
    try {
      const state = await latestState(input.scope, row.id)
      assertCandidateScope(input.scope, snapshot, state.candidate)
      return {
        snapshot,
        safeToResume: true,
        candidate: state.candidate,
        selectedIndexes: state.intent ? [...state.intent.selectedIndexes] : undefined,
        adoptionPending: state.intent != null,
      }
    } catch {
      return { snapshot, safeToResume: false }
    }
  }
  return null
}

export async function adoptForeshadowSuggestionCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  selectedIndexes?: readonly number[]
  authority?: ForeshadowDecisionAuthority
  onDurableBoundary?: (
    boundary: ForeshadowSuggestionAdoptionBoundaryV1,
    snapshot: AgentRunSnapshotV1,
  ) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ForeshadowSuggestionCandidateV1; receiptHash: string; written: number }> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const state = await latestState(input.scope, input.runId)
  const candidate = state.candidate
  let intent = state.intent
  assertCandidateScope(input.scope, snapshot, candidate)
  await assertForeshadowDecision(snapshot, candidate.candidateHash, input.authority)
  const indexes = intent?.selectedIndexes
    ?? [...new Set(input.selectedIndexes ?? [])].sort((left, right) => left - right)
  const emptySelectionIsValid = candidate.suggestions.length === 0 && indexes.length === 0
  if ((!emptySelectionIsValid && indexes.length < 1)
    || indexes.some(index => !Number.isInteger(index) || index < 0 || index >= candidate.suggestions.length)) {
    throw new SfProjectCopyError("/source_2db4fa7375ae1c8516c760cc", '请选择有效的伏笔候选。')
  }
  if (intent && input.selectedIndexes
    && !sameValue(intent.selectedIndexes, [...input.selectedIndexes].sort((left, right) => left - right))) {
    throw new SfProjectCopyError("/source_8256238171321432723fd5aa", '伏笔建议采纳选择与冻结意图不一致。')
  }
  const rejectStaleBeforeWrite = async () => {
    if (snapshot.projection.state === 'running' || snapshot.projection.state === 'paused') {
      await append(input.scope, snapshot, 'candidate.staled', {
        stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
        candidateHash: candidate.candidateHash,
        reason: 'foreshadow-suggestions-upstream-stale-before-write',
      })
    }
    throw new SfProjectCopyError("/source_319be14e6d10ba6342a18e78", '伏笔候选来源已过期，请重新审查。')
  }
  let evidence = await currentEvidence(input.scope, candidate, intent)
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash && intent) {
    if (!evidence.postMatches || !evidence.templateFresh || !evidence.upstreamFresh) {
      snapshot = await staleAgentRunVerificationV1({
        scope: input.scope,
        runId: snapshot.run.id,
        reason: 'foreshadow-suggestions-terminal-evidence-stale',
      })
      await append(input.scope, snapshot, 'candidate.staled', {
        stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
        candidateHash: candidate.candidateHash,
        reason: 'foreshadow-suggestions-terminal-evidence-stale',
      })
      throw new SfProjectCopyError("/source_4728c952f2ea2f838469f742", '伏笔建议完成回执已过期。')
    }
    return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash, written: intent.formalItems.length }
  }
  if (snapshot.projection.state === 'awaiting_confirmation') {
    snapshot = await staleBeforeWrite(input.scope, snapshot, candidate)
    if (!intent) {
      const formalItems = buildForeshadowSuggestionFormalItemsV1(indexes.map(index => candidate.suggestions[index]))
      const body = {
        version: 1 as const,
        kind: 'foreshadow-suggestions-adoption-intent' as const,
        portable: false as const,
        candidate,
        selectedIndexes: indexes,
        formalItems,
        formalItemsHash: await hashCanonicalValue(formalItems),
      }
      intent = { ...body, intentHash: await hashCanonicalValue(body) }
      const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: intent })
      snapshot = saved.snapshot
      await input.onDurableBoundary?.('intent.checkpoint', snapshot)
    }
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      decision: 'adopt',
    }, input.authority?.assertCommitAuthority)
    await input.onDurableBoundary?.('confirmation.recorded', snapshot)
    snapshot = await append(input.scope, snapshot, 'adoption.started', {
      stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      intentHash: intent.intentHash,
    })
    await input.onDurableBoundary?.('adoption.started', snapshot)
  } else if (snapshot.projection.steps[FORESHADOW_SUGGESTION_STEP_ID_V1]?.status === 'stale'
    || snapshot.projection.steps[FORESHADOW_SUGGESTION_STEP_ID_V1]?.confirmation !== 'adopt' || !intent) {
    throw new SfProjectCopyError("/source_37678d7c450bdfb3ee6bb630", '伏笔建议候选不在可恢复采纳状态。')
  }
  let adoptionHash = snapshot.projection.steps[FORESHADOW_SUGGESTION_STEP_ID_V1]?.adoptionHash
  if (!adoptionHash) {
    evidence = await currentEvidence(input.scope, candidate, intent)
    if (!evidence.postMatches) {
      if (!evidence.baselineFresh || !evidence.templateFresh) {
        await pauseUnsafeRun(input.scope, snapshot, 'foreshadow-suggestions-formal-state-diverged')
        throw new SfProjectCopyError("/source_3fdc657e7680fb403ee48660", '伏笔正式状态与冻结 baseline 或意图不一致。')
      }
      if (!evidence.upstreamFresh) await rejectStaleBeforeWrite()
      try {
        await adoptForeshadowSuggestionsAtomicV1({
          scope: input.scope,
          worldGroupId: candidate.request.worldGroupId,
          baseline: candidate.baseline,
          formalItems: intent.formalItems,
          ...(input.authority && { assertCommitAuthority: input.authority.assertCommitAuthority }),
          assertFrozenUpstream: async () => {
            const assembled = await assembleForeshadowSuggestionContext(input.scope, candidate.request)
            const [template, upstream] = await Dexie.waitFor(Promise.all([
              hashCanonicalValue(readForeshadowSuggestionPromptTemplateSnapshotV1(candidate.request.instructionLocale ?? 'zh-CN')),
              hashCanonicalValue(upstreamContextInput(assembled)),
            ]))
            if (template !== candidate.promptTemplateHash || upstream !== candidate.upstreamContextHash) {
              throw new ForeshadowUpstreamStaleError()
            }
          },
        })
      } catch (error) {
        if (error instanceof ForeshadowUpstreamStaleError) await rejectStaleBeforeWrite()
        throw error
      }
      evidence = await currentEvidence(input.scope, candidate, intent)
    }
    if (!evidence.postMatches) {
      await pauseUnsafeRun(input.scope, snapshot, 'foreshadow-suggestions-post-state-diverged')
      throw new SfProjectCopyError("/source_f64bfa8936773f0ab4d1cb4a", '伏笔写入后正式状态与冻结意图不一致。')
    }
    await input.onDurableBoundary?.('formal.written', snapshot)
    adoptionHash = await hashCanonicalValue({
      intentHash: intent.intentHash,
      formalItemsHash: intent.formalItemsHash,
      written: intent.formalItems.length,
    })
    snapshot = await append(input.scope, snapshot, 'adoption.committed', {
      stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      adoptionHash,
    })
    await input.onDurableBoundary?.('adoption.committed', snapshot)
  }
  evidence = await currentEvidence(input.scope, candidate, intent)
  if (!evidence.postMatches || !evidence.templateFresh || !evidence.upstreamFresh) {
    await pauseUnsafeRun(input.scope, snapshot, 'foreshadow-suggestions-terminal-evidence-stale')
    throw new SfProjectCopyError("/source_b8f3f817fa4872a6a8dd41e2", '伏笔在采纳后、终验前发生漂移，本次回执不会通过。')
  }
  if (snapshot.projection.steps[FORESHADOW_SUGGESTION_STEP_ID_V1]?.status === 'running') {
    snapshot = await append(input.scope, snapshot, 'step.succeeded', {
      stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
      attempt: 1,
      outputHash: adoptionHash,
    })
    await input.onDurableBoundary?.('step.succeeded', snapshot)
  }
  if (snapshot.projection.state === 'running') {
    snapshot = await append(input.scope, snapshot, 'verification.started', {
      verifierSetVersion: FORESHADOW_SUGGESTION_VERIFIER_SET_V1,
    })
    await input.onDurableBoundary?.('verification.started', snapshot)
  }
  const postStateHash = await hashCanonicalValue({
    baselineHash: candidate.baselineHash,
    formalItemsHash: intent.formalItemsHash,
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
    verifierSetVersion: FORESHADOW_SUGGESTION_VERIFIER_SET_V1,
    criteria: [
      { id: 'foreshadow-suggestions.candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: 'foreshadow-suggestions.author', status: 'passed', evidenceRefs: [`intent:${intent.intentHash}`] },
      { id: 'foreshadow-suggestions.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
    ],
    acceptedAt: Date.now(),
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash }, input.authority?.assertCommitAuthority)
  await input.onDurableBoundary?.('verification.accepted', snapshot)
  return { snapshot, candidate, receiptHash: receipt.receiptHash, written: intent.formalItems.length }
}

export async function rejectForeshadowSuggestionCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  operationFingerprint?: string
  authority?: ForeshadowDecisionAuthority
}): Promise<AgentRunSnapshotV1> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const { candidate, intent } = await latestState(input.scope, input.runId)
  assertCandidateScope(input.scope, snapshot, candidate)
  await assertForeshadowDecision(snapshot, candidate.candidateHash, input.authority)
  if (snapshot.projection.state !== 'awaiting_confirmation' || intent) {
    throw new SfProjectCopyError("/source_7a7a07fea3febeb28b64c3b7", '伏笔建议候选不在可拒绝状态。')
  }
  snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
    stepId: FORESHADOW_SUGGESTION_STEP_ID_V1,
    candidateHash: candidate.candidateHash,
    decision: 'reject',
  }, input.authority?.assertCommitAuthority)
  return append(input.scope, snapshot, 'run.cancelled', { reason: 'author-rejected-foreshadow-suggestions', operationFingerprint: input.operationFingerprint }, input.authority?.assertCommitAuthority)
}

export async function abandonForeshadowSuggestionRunV1(input: {
  scope: WorkspaceScope
  runId: number
  operationFingerprint?: string
  authority?: Pick<ForeshadowDecisionAuthority, 'lastSequence' | 'assertCommitAuthority'>
}): Promise<AgentRunSnapshotV1> {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  if (!isForeshadowSuggestionRun(snapshot.run.contractJson)) throw new SfProjectCopyError('/source_2af52eba2e86a1028fbbf77b', '只能放弃原生伏笔建议运行。')
  if (input.authority && snapshot.projection.lastSequence !== input.authority.lastSequence) throw new ForeshadowUpstreamStaleError(new SfProjectCopyText('/source_fc3f52149ac2f187183f786a', '伏笔建议运行已变化。'))
  if (!['running', 'paused', 'awaiting_confirmation', 'verifying'].includes(snapshot.projection.state)) {
    throw new SfProjectCopyError("/source_a70f2980dfac1f558b36a9d1", '伏笔建议运行不在可放弃状态。')
  }
  const state = await latestState(input.scope, input.runId).catch(() => null)
  if (state?.intent || snapshot.projection.steps[FORESHADOW_SUGGESTION_STEP_ID_V1]?.confirmation === 'adopt') {
    throw new SfProjectCopyError("/source_ccb9c1c435bae814a6915002", '伏笔建议采纳选择已冻结，不能取消；请继续写入与终验。')
  }
  return append(input.scope, snapshot, 'run.cancelled', { reason: 'author-abandoned-foreshadow-suggestions', operationFingerprint: input.operationFingerprint }, input.authority?.assertCommitAuthority)
}
