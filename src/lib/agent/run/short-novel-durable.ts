import Dexie, { type Transaction } from 'dexie'
import { db } from '../../db/schema'
import { parseAgentRunEventV1 } from './event-schema'
import { parseLegacyModelJsonV1 } from '../../ai/legacy-model-json'
import { recordCreationModelRequestV1, recordCreationModelResponseV1, recordUnavailableCreationResponseV1 } from './creation-response-evidence'
import { chat, type ChatResult } from '../../ai/client'
import { ModelDispatchGuardRejectedV1 } from '../../ai/codex-transport'
import { assembleContext } from '../../registry/assemble-context'
import { readOwnedRows } from '../../workspace/scope'
import type {
  AIConfig, AgentRunRecord,
  ChatMessage,
  ShortNovelBriefV1,
  ShortNovelChapterDraftV1,
  ShortNovelChapterPlanV1,
  ShortNovelProductionV1,
  ShortNovelReviewIssueV1,
  ShortNovelReviewV1,
  ShortNovelStoryDesignV1,
  WorkspaceScope,
} from '../../types'
import {
  adoptShortNovelChapterDraftV1,
  adoptShortNovelChapterPlanV1,
  adoptShortNovelReviewV1,
  assertShortNovelBriefTargetsV1,
  assertShortNovelPlanTargetsV1,
  assertShortNovelReviewEvidenceV1,
  buildShortNovelManuscriptSnapshotV1,
  confirmShortNovelBriefV1,
  confirmShortNovelStoryDesignV1,
  ensureShortNovelProductionV1,
  formatShortNovelChapterCardV1,
  readShortNovelProductionV1,
  shortNovelPlanHashV1,
  shortNovelPlanBudgetV1,
  type ShortNovelCandidateCommitV1,
  type ShortNovelManuscriptSnapshotV1,
} from '../../short-novel/service'
import {
  parseShortNovelBriefV1,
  parseShortNovelChapterDraftV1,
  parseShortNovelChapterPlanV1,
  parseShortNovelReviewV1,
  parseShortNovelStoryDesignV1,
} from '../../short-novel/contracts'
import { buildShortNovelPromptV1, type ShortNovelArtifactKindV1 } from '../../short-novel/prompts'
import { createAgentSkillExecutionBindingV1 } from '../execution-binding'
import { getAgentSkillV1 } from '../skill-registry'
import { createAgentRunCheckpointInTransactionV1, createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from './checkpoint'
import { createContextManifestFromAssemblyV1 } from './context-manifest'
import {
  appendAgentRunEventV1, createAgentRunV1, readAgentRunV1, type AgentRunSnapshotV1,
  agentRunScopeTransactionTablesV1, appendPrivilegedAgentRunEventInTransactionV1,
  readVerifiedAgentRunInTransactionV1, withAgentRunMutationLockV1,
} from './event-store'
import { canonicalStringify, hashCanonicalValue } from './hash'
import { createVerificationReceiptV1 } from './verification-receipt'
import { plainTextToHtml } from '../../utils/html'

type ShortNovelCandidatePayloadMapV1 = {
  brief: ShortNovelBriefV1
  'story-design': ShortNovelStoryDesignV1
  'scene-plan': ShortNovelChapterPlanV1[]
  'chapter-draft': ShortNovelChapterDraftV1
  'continuity-review': ShortNovelReviewV1
  'targeted-rewrite': ShortNovelChapterDraftV1
}

export interface ShortNovelStructuredCandidateV1<K extends ShortNovelArtifactKindV1 = ShortNovelArtifactKindV1> {
  version: 1
  kind: 'short-novel-structured-candidate'
  portable: false
  artifactKind: K
  projectId: number
  worldId: number
  workId: number
  productionRevision: number
  manuscriptHash: string
  chapterKey: string | null
  issueKey: string | null
  contextManifestHash: string
  contextInputHash: string
  promptHash: string
  modelOutputHash: string
  payload: ShortNovelCandidatePayloadMapV1[K]
  payloadHash: string
  candidateHash: string
}

interface ShortNovelAdoptionIntentV1<K extends ShortNovelArtifactKindV1 = ShortNovelArtifactKindV1> {
  version: 1
  kind: 'short-novel-adoption-intent'
  portable: false
  candidate: ShortNovelStructuredCandidateV1<K>
  authorPayload: ShortNovelCandidatePayloadMapV1[K]
  authorPayloadHash: string
  planBudgetPolicy?: 'advisory'
  operationFingerprint?: string
  intentHash: string
}

interface ShortNovelTaskAuthorityV1 {
  expectedLastSequence?: number
  operationFingerprint?: string
  assertCommitAuthority?: (transaction?: Transaction) => Promise<void>
}

type RunAI = (messages: ChatMessage[]) => Promise<string>

const ARTIFACT_CONFIG = {
  brief: { skillId: 'short.intent-brief', stepId: 'short:brief', category: 'short-novel.brief', verifier: 'short-novel-brief-terminal-v1' },
  'story-design': { skillId: 'short.story-design', stepId: 'short:story-design', category: 'short-novel.story-design', verifier: 'short-novel-story-design-terminal-v1' },
  'scene-plan': { skillId: 'short.scene-plan', stepId: 'short:scene-plan', category: 'short-novel.scene-plan', verifier: 'short-novel-scene-plan-terminal-v1' },
  'chapter-draft': { skillId: 'short.chapter-draft', stepId: 'short:chapter-draft', category: 'short-novel.chapter-draft', verifier: 'short-novel-chapter-draft-terminal-v1' },
  'continuity-review': { skillId: 'short.continuity-review', stepId: 'short:continuity-review', category: 'short-novel.continuity-review', verifier: 'short-novel-continuity-review-terminal-v1' },
  'targeted-rewrite': { skillId: 'short.targeted-rewrite', stepId: 'short:targeted-rewrite', category: 'short-novel.targeted-rewrite', verifier: 'short-novel-targeted-rewrite-terminal-v1' },
} as const

export function shortNovelModelCategoryV1(artifactKind: ShortNovelArtifactKindV1) {
  return ARTIFACT_CONFIG[artifactKind].category
}

export class ShortNovelRunConflictError extends Error {}

export function parseShortNovelModelJsonV1(raw: string): unknown {
  return parseLegacyModelJsonV1(raw, '[short-novel-run]')
}

function parsePayload<K extends ShortNovelArtifactKindV1>(kind: K, value: unknown): ShortNovelCandidatePayloadMapV1[K] {
  if (kind === 'brief') return parseShortNovelBriefV1(value) as ShortNovelCandidatePayloadMapV1[K]
  if (kind === 'story-design') return parseShortNovelStoryDesignV1(value) as ShortNovelCandidatePayloadMapV1[K]
  if (kind === 'scene-plan') return parseShortNovelChapterPlanV1(value) as ShortNovelCandidatePayloadMapV1[K]
  if (kind === 'continuity-review') return parseShortNovelReviewV1(value) as ShortNovelCandidatePayloadMapV1[K]
  return parseShortNovelChapterDraftV1(value) as ShortNovelCandidatePayloadMapV1[K]
}

export function parseShortNovelCandidateAuthorPayloadV1<K extends ShortNovelArtifactKindV1>(
  candidate: ShortNovelStructuredCandidateV1<K>, value: unknown, manuscript: ShortNovelManuscriptSnapshotV1,
): ShortNovelCandidatePayloadMapV1[K] {
  const payload = parsePayload(candidate.artifactKind, value)
  if (candidate.chapterKey && (payload as ShortNovelChapterDraftV1).chapterKey !== candidate.chapterKey) {
    throw new Error('[short-novel-run] 作者编辑必须保留候选的目标章节')
  }
  if (candidate.artifactKind === 'brief') assertShortNovelBriefTargetsV1(payload as ShortNovelBriefV1, manuscript)
  if (candidate.artifactKind === 'scene-plan') assertShortNovelPlanTargetsV1(payload as ShortNovelChapterPlanV1[], manuscript)
  if (candidate.artifactKind === 'continuity-review') assertShortNovelReviewEvidenceV1(payload as ShortNovelReviewV1, manuscript.chapters)
  return payload
}

async function append(
  scope: WorkspaceScope, snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'], payload: unknown, assertCommitAuthority?: ShortNovelTaskAuthorityV1['assertCommitAuthority'],
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope, runId: snapshot.run.id, type, payload, expectedLastSequence: snapshot.projection.lastSequence, assertCommitAuthority,
  } as never)
}

/** Run budget ceiling derived from the manuscript material and the work's
 * whole-novel target, never a fixed 64k/8k quota. The declared envelope keeps
 * the finite contract math valid; actual dispatch follows the bound model
 * capacity, so the single response is never the work-total cap. */
function runBudgetFor(manuscript: { sourceJson: string; work: { targetWordCount: number } }, skill: { maxOutputTokens: number | null }) {
  const inputTokens = Math.max(4_000, Math.ceil(manuscript.sourceJson.length * 0.75) + 2_000)
  const outputFloor = Math.max(4_000, skill.maxOutputTokens ?? 0)
  return {
    maxModelCalls: 1,
    maxToolCalls: 0,
    maxInputTokens: inputTokens,
    // Whole-novel target words ≈ CJK output tokens; the step's structured
    // forecast never becomes the work-total ceiling.
    maxOutputTokens: Math.max(outputFloor, manuscript.work.targetWordCount),
    maxAttemptsPerStep: 1,
    maxProtocolErrors: 0,
  }
}

function runContract(scope: WorkspaceScope, artifactKind: ShortNovelArtifactKindV1, manuscript: { sourceJson: string; work: { targetWordCount: number } }) {
  const config = ARTIFACT_CONFIG[artifactKind]
  const skill = getAgentSkillV1(config.skillId)
  return {
    version: 1 as const,
    objective: `生成并由作者确认短篇 ${artifactKind} 候选`,
    workflowKind: 'plan-execute' as const,
    scope: { projectId: scope.projectId, worldGroupId: null },
    permissions: {
      contextSourceKeys: [...skill.contextSourceKeys],
      writeTargets: skill.writeTargets.map(target => ({ table: target.table, fields: [...target.fields], mode: 'author-confirmed' as const })),
    },
    executionBindings: [{ stepId: config.stepId, ...createAgentSkillExecutionBindingV1(skill) }],
    budget: runBudgetFor(manuscript, skill),
    acceptance: [
      { id: `${config.stepId}.candidate`, kind: 'output-present' as const, required: true },
      { id: `${config.stepId}.author`, kind: 'author-confirmed' as const, required: true },
      { id: `${config.stepId}.post-state`, kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{ id: `${config.stepId}.terminal`, kind: 'terminal' as const, verifier: config.verifier, criterionIds: [`${config.stepId}.candidate`, `${config.stepId}.author`, `${config.stepId}.post-state`] }],
    failurePolicy: { onProtocolError: 'fail' as const, onVerificationFailure: 'fail' as const, onStaleInput: 'pause-for-author' as const },
  }
}

function findIssue(review: ShortNovelReviewV1 | null, issueKey?: string): ShortNovelReviewIssueV1 | undefined {
  if (!issueKey) return undefined
  return review?.issues.find(issue => issue.stableKey === issueKey)
}

export async function readShortNovelRunSourceV1(input: {
  scope: WorkspaceScope; artifactKind: ShortNovelArtifactKindV1; chapterKey?: string; issueKey?: string; existingOnly?: boolean
}) {
  const [production, manuscript] = await Promise.all([
    input.existingOnly ? readShortNovelProductionV1(input.scope) : ensureShortNovelProductionV1(input.scope),
    buildShortNovelManuscriptSnapshotV1(input.scope),
  ])
  if (!production) throw Error('[short-novel-run] 缺少短篇生产状态')
  if (input.artifactKind !== 'brief' && !production.briefConfirmedAt) throw new Error('[short-novel-run] 请先确认创作 Brief')
  if (!['brief', 'story-design'].includes(input.artifactKind) && !production.designConfirmedAt) throw new Error('[short-novel-run] 请先确认故事设计')
  if (['chapter-draft', 'targeted-rewrite', 'continuity-review'].includes(input.artifactKind)
    && (!production.planConfirmedHash || production.planConfirmedHash !== await shortNovelPlanHashV1(production, manuscript))) {
    throw Error('[short-novel] 章节卡尚未确认或已经失效，请在章节卡页面重新确认；原有正文仍保留')
  }
  if (['chapter-draft', 'targeted-rewrite'].includes(input.artifactKind)) {
    if (!input.chapterKey || !manuscript.chapters.some(chapter => chapter.stableKey === input.chapterKey)) throw new Error('[short-novel-run] 目标章节不存在')
  }
  const issue = findIssue(production.latestReview, input.issueKey)
  if (input.artifactKind === 'targeted-rewrite') {
    if (!issue || issue.status !== 'open') throw new Error('[short-novel-run] 定向重写必须绑定一个 open 审校问题')
    if (!issue.chapterKeys.includes(input.chapterKey!)) throw new Error('[short-novel-run] 审校问题没有指向目标章节')
  }
  return { production, manuscript, issue }
}

interface ShortNovelRunAuthorityV1 {
  productionRevision: number
  manuscriptHash: string
  assertMayRequestModel: () => Promise<void>
  onRunCreated: (runId: number) => Promise<void>
}

function assertShortNovelRunSource(
  authority: ShortNovelRunAuthorityV1, { production, manuscript }: Awaited<ReturnType<typeof readShortNovelRunSourceV1>>,
) {
  if (production.revision !== authority.productionRevision || production.phase === 'complete' || manuscript.manuscriptHash !== authority.manuscriptHash) {
    throw new ShortNovelRunConflictError('[short-novel-run] 当前创作状态或手稿已经变化，请重新预览和确认')
  }
}

export async function generateShortNovelCandidateV1<K extends ShortNovelArtifactKindV1>(input: {
  scope: WorkspaceScope
  artifactKind: K
  authorInstruction?: string
  chapterKey?: string
  issueKey?: string
  aiConfig?: AIConfig
  runAI?: RunAI
  onInvalidResponse?: (text: string) => void
  signal?: AbortSignal
  authority?: ShortNovelRunAuthorityV1
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ShortNovelStructuredCandidateV1<K> }> {
  const callbackReceiver = input
  const { runAI, authority } = input
  input = { ...input, scope: { ...input.scope }, aiConfig: input.aiConfig ? { ...input.aiConfig } : undefined }
  if (!input.aiConfig && !input.runAI) throw new Error('[short-novel-run] 缺少 AI 配置')
  const initial = await readShortNovelRunSourceV1({ ...input, existingOnly: Boolean(authority) })
  const { production, manuscript, issue } = initial
  if (authority) {
    assertShortNovelRunSource(authority, initial)
    await authority.assertMayRequestModel()
  }
  input.signal?.throwIfAborted()
  const config = ARTIFACT_CONFIG[input.artifactKind]
  const skill = getAgentSkillV1(config.skillId)
  let snapshot = await createAgentRunV1({ scope: input.scope, worldGroupId: null, contract: runContract(input.scope, input.artifactKind, manuscript) })
  if (authority) await authority.onRunCreated(snapshot.run.id)
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: config.stepId })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: config.stepId, attempt: 1 })
  try {
    const assembled = await assembleContext({
      projectId: input.scope.projectId,
      scope: input.scope,
      sourceKeys: [...skill.contextSourceKeys],
      modelConfig: input.aiConfig, provider: input.aiConfig?.provider,
      model: input.aiConfig?.model,
    })
    const manifest = await createContextManifestFromAssemblyV1({ runId: snapshot.run.id, stepId: config.stepId, attempt: 1, projectId: input.scope.projectId, worldGroupId: null, declaredSourceKeys: [...skill.contextSourceKeys], assembled, readerVersion: `${config.skillId}-context-v1` })
    snapshot = await append(input.scope, snapshot, 'context.assembled', { stepId: config.stepId, attempt: 1, manifestHash: manifest.manifestHash })
    const messages = buildShortNovelPromptV1({ kind: input.artifactKind, context: assembled.text, authorInstruction: input.authorInstruction ?? '', chapterKey: input.chapterKey, issue,
      planTarget: { words: manuscript.work.targetWordCount, chapters: manuscript.chapters.length } })
    const prepared = await recordCreationModelRequestV1({ scope: input.scope, snapshot, stepId: config.stepId, attempt: 1,
      contextManifestHash: manifest.manifestHash, messages })
    snapshot = prepared.snapshot
    input.signal?.throwIfAborted()
    snapshot = await append(input.scope, snapshot, 'model.requested', { stepId: config.stepId, attempt: 1, bindingHash: await hashCanonicalValue(snapshot.contract.executionBindings?.[0]) })
    const beforeModelDispatch = async () => {
      input.signal?.throwIfAborted()
      if (authority) {
        await authority.assertMayRequestModel()
        assertShortNovelRunSource(authority, await readShortNovelRunSourceV1({ ...input, existingOnly: true }))
      }
      input.signal?.throwIfAborted()
    }
    if (runAI) await beforeModelDispatch()
    const result: ChatResult = { beforeModelDispatch }
    let raw: string
    try {
      raw = await (runAI ? runAI.call(callbackReceiver, messages) : chat(messages, input.aiConfig!, {
        category: config.category, projectId: input.scope.projectId, contextOverflowPolicy: 'reject', transportRetryPolicy: 'none',
      }, input.signal, result))
    } catch (error) {
      if (error instanceof ModelDispatchGuardRejectedV1) throw error.cause
      if (input.signal?.aborted && result.requestLifecycle?.phase === 'pre-dispatch') throw error
      const failed = await recordUnavailableCreationResponseV1({ snapshot, request: prepared.request, result, error })
      try { snapshot = await append(input.scope, failed.snapshot, 'run.paused', { reason: `short-${input.artifactKind}-model-outcome-unknown`, recoverable: false }) }
      catch (persistenceFailure) {
        throw Object.assign(new Error('[short-novel-run] 请求结果未知，任务暂停证据未能完整保存。'), { cause: failed.report, persistenceFailures: [persistenceFailure] })
      }
      throw failed.report
    }
    snapshot = await recordCreationModelResponseV1({ snapshot, request: prepared.request, raw, result })
    snapshot = await append(input.scope, snapshot, 'model.responded', { stepId: config.stepId, attempt: 1, outputHash: await hashCanonicalValue({ raw }) })
    if (input.signal?.aborted) throw new Error('[short-novel] 生成已取消，未保存候选')
    let payload: ShortNovelCandidatePayloadMapV1[K]
    try {
      if (result.finishReason === 'length') throw new Error('[short-novel] 输出达到上限，已保留原答。请核对并补全内容。')
      payload = parsePayload(input.artifactKind, parseShortNovelModelJsonV1(raw))
    } catch (error) {
      snapshot = await append(input.scope, snapshot, 'step.failed', { stepId: config.stepId, attempt: 1, code: `short-${input.artifactKind}-protocol-failed`, retryable: false, category: 'protocol', action: 'fail' })
      await append(input.scope, snapshot, 'run.failed', { code: `short-${input.artifactKind}-protocol-failed`, retryable: false })
      input.onInvalidResponse?.(raw)
      throw error
    }
    if (input.artifactKind === 'brief') {
      const brief = payload as ShortNovelBriefV1
      if (brief.targetWordCount !== manuscript.work.targetWordCount || brief.chapterCount !== manuscript.chapters.length) throw new Error('[short-novel-run] Brief 的目标字数/章节数必须与当前 Work 骨架一致')
    }
    if (input.artifactKind === 'scene-plan' && (payload as ShortNovelChapterPlanV1[]).length !== manuscript.chapters.length) throw new Error('[short-novel-run] 章节计划数量与当前骨架不一致')
    if (['chapter-draft', 'targeted-rewrite'].includes(input.artifactKind) && (payload as ShortNovelChapterDraftV1).chapterKey !== input.chapterKey) throw new Error('[short-novel-run] 模型返回了非目标章节')
    const body = {
      version: 1 as const,
      kind: 'short-novel-structured-candidate' as const,
      portable: false as const,
      artifactKind: input.artifactKind,
      projectId: input.scope.projectId,
      worldId: input.scope.worldId,
      workId: input.scope.workId,
      productionRevision: production.revision,
      manuscriptHash: manuscript.manuscriptHash,
      chapterKey: input.chapterKey ?? null,
      issueKey: input.issueKey ?? null,
      contextManifestHash: manifest.manifestHash,
      contextInputHash: await hashCanonicalValue({ text: assembled.text, sourceEvidence: assembled.sourceEvidence }),
      promptHash: await hashCanonicalValue(messages),
      modelOutputHash: await hashCanonicalValue({ raw }),
      payload,
      payloadHash: await hashCanonicalValue(payload),
    }
    const candidate = { ...body, candidateHash: await hashCanonicalValue(body) } as ShortNovelStructuredCandidateV1<K>
    input.signal?.throwIfAborted()
    snapshot = (await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: candidate })).snapshot
    input.signal?.throwIfAborted()
    snapshot = await append(input.scope, snapshot, 'candidate.persisted', { stepId: config.stepId, attempt: 1, candidateHash: candidate.candidateHash, requiresConfirmation: true })
    return { snapshot, candidate }
  } catch (error) {
    try {
      const current = await readAgentRunV1(input.scope, snapshot.run.id)
      if (current.projection.state === 'running') {
        if (input.signal?.aborted) await append(input.scope, current, 'run.cancelled', { reason: 'author-cancelled' })
        else await append(input.scope, current, 'run.failed', { code: `short-${input.artifactKind}-execution-failed`, retryable: false })
      }
    } catch (persistenceFailure) {
      throw Object.assign(new Error('[short-novel-run] 原失败与任务状态未能完整保存，请检查原错误及存储。'), { cause: error, persistenceFailures: [persistenceFailure] })
    }
    throw error
  }
}

async function parseCandidate(value: unknown): Promise<ShortNovelStructuredCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('[short-novel-run] 候选检查点无效')
  const candidate = value as ShortNovelStructuredCandidateV1
  if (candidate.version !== 1 || candidate.kind !== 'short-novel-structured-candidate' || candidate.portable !== false || !(candidate.artifactKind in ARTIFACT_CONFIG)) throw new Error('[short-novel-run] 候选类型无效')
  const payload = parsePayload(candidate.artifactKind, candidate.payload)
  if (await hashCanonicalValue(payload) !== candidate.payloadHash) throw new Error('[short-novel-run] 候选 payload hash 不匹配')
  const { candidateHash: _candidateHash, ...body } = candidate
  if (await hashCanonicalValue(body) !== candidate.candidateHash) throw new Error('[short-novel-run] 候选 hash 不匹配')
  return candidate
}

async function latestState(scope: WorkspaceScope, runId: number): Promise<{ candidate: ShortNovelStructuredCandidateV1; intent: ShortNovelAdoptionIntentV1 | null }> {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new Error('[short-novel-run] 运行缺少可验证检查点')
  const value = checkpoint.resumePayload
  if (value && typeof value === 'object' && !Array.isArray(value) && (value as { kind?: string }).kind === 'short-novel-adoption-intent') {
    const intent = value as ShortNovelAdoptionIntentV1
    const candidate = await parseCandidate(intent.candidate)
    const authorPayload = parsePayload(candidate.artifactKind, intent.authorPayload)
    if (await hashCanonicalValue(authorPayload) !== intent.authorPayloadHash) throw new Error('[short-novel-run] 作者 payload hash 不匹配')
    const { intentHash: _intentHash, ...body } = intent
    if (await hashCanonicalValue(body) !== intent.intentHash) throw new Error('[short-novel-run] 采纳意图 hash 不匹配')
    return { candidate, intent }
  }
  return { candidate: await parseCandidate(value), intent: null }
}

function targets(scope: WorkspaceScope, candidate: ShortNovelStructuredCandidateV1): boolean {
  return candidate.projectId === scope.projectId && candidate.worldId === scope.worldId && candidate.workId === scope.workId
}

export async function readShortNovelCandidateByRunV1(scope: WorkspaceScope, runId: number) {
  const snapshot = await readAgentRunV1(scope, runId)
  if (snapshot.projection.state !== 'awaiting_confirmation') return null
  const state = await latestState(scope, runId)
  return targets(scope, state.candidate) && !state.intent ? { snapshot, candidate: state.candidate } : null
}

export async function readShortNovelDecisionEvidenceV1(scope: WorkspaceScope, runId: number) {
  const snapshot = await readAgentRunV1(scope, runId)
  const { candidate, intent } = await latestState(scope, runId)
  if (!targets(scope, candidate)) return null
  const step = snapshot.projection.steps[ARTIFACT_CONFIG[candidate.artifactKind].stepId]
  return { snapshot, candidate, confirmation: step?.confirmation, authorPayloadHash: intent?.authorPayloadHash, intent,
    adoptedState: intent && shortNovelAdoptedState(intent),
  }
}

export async function readPendingShortNovelCandidateV1(input: {
  scope: WorkspaceScope
  artifactKind?: ShortNovelArtifactKindV1
  repairCheckpoint?: boolean
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ShortNovelStructuredCandidateV1 } | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => ['awaiting_confirmation', 'running'].includes(row.status) && row.contractJson?.includes('short:'))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    try {
      let snapshot = await readAgentRunV1(input.scope, row.id)
      const state = await latestState(input.scope, row.id)
      if (!targets(input.scope, state.candidate) || state.intent || (input.artifactKind && state.candidate.artifactKind !== input.artifactKind)) continue
      const stepId = ARTIFACT_CONFIG[state.candidate.artifactKind].stepId
      if (input.repairCheckpoint !== false && !snapshot.projection.steps[stepId]?.candidateHash && snapshot.projection.steps[stepId]?.status === 'running') {
        snapshot = await append(input.scope, snapshot, 'candidate.persisted', { stepId, attempt: 1, candidateHash: state.candidate.candidateHash, requiresConfirmation: true })
      }
      if (snapshot.projection.state === 'awaiting_confirmation') return { snapshot, candidate: state.candidate }
    } catch { /* damaged/stale runs are not usable candidates */ }
  }
  return null
}

async function assertFresh(scope: WorkspaceScope, candidate: ShortNovelStructuredCandidateV1) {
  const [production, manuscript] = await Promise.all([ensureShortNovelProductionV1(scope), buildShortNovelManuscriptSnapshotV1(scope)])
  if (production.revision !== candidate.productionRevision) throw new Error('[short-novel-run] 生产状态已变化，候选已 stale')
  if (manuscript.manuscriptHash !== candidate.manuscriptHash) throw new Error('[short-novel-run] 手稿已变化，候选已 stale')
  return manuscript
}

function shortNovelAdoptedState(intent: ShortNovelAdoptionIntentV1) {
  const kind = intent.candidate.artifactKind
  const phases = { brief: 'design', 'story-design': 'planning', 'scene-plan': 'drafting', 'chapter-draft': 'drafting', 'targeted-rewrite': 'review' } as const
  const phase: ShortNovelProductionV1['phase'] = kind !== 'continuity-review' ? phases[kind]
    : (intent.authorPayload as ShortNovelReviewV1).issues.some(issue => issue.severity === 'critical' && issue.status === 'open') ? 'review' : 'release-ready'
  return { currentProductionRevision: intent.candidate.productionRevision + 1, phase }
}

function matchesFormalState(production: ShortNovelProductionV1, manuscript: ShortNovelManuscriptSnapshotV1, intent: ShortNovelAdoptionIntentV1) {
  const expected = shortNovelAdoptedState(intent)
  if (production.revision !== expected.currentProductionRevision || production.phase !== expected.phase) return false
  const payload = intent.authorPayload
  if (intent.candidate.artifactKind === 'brief') return canonicalStringify(production.brief) === canonicalStringify(payload)
  if (intent.candidate.artifactKind === 'story-design') return canonicalStringify(production.storyDesign) === canonicalStringify(payload)
  if (intent.candidate.artifactKind === 'continuity-review') {
    return canonicalStringify(production.latestReview) === canonicalStringify(payload)
      && production.reviewedManuscriptHash === intent.candidate.manuscriptHash
  }
  if (intent.candidate.artifactKind === 'scene-plan') {
    const plan = payload as ShortNovelChapterPlanV1[]
    return manuscript.chapters.length === plan.length
      && manuscript.chapters.every((chapter, index) => chapter.title === plan[index].title
        && chapter.order === plan[index].order && chapter.summary === formatShortNovelChapterCardV1(plan[index]))
  }
  const draft = payload as ShortNovelChapterDraftV1
  const chapter = manuscript.chapters.find(item => item.stableKey === draft.chapterKey)
  return !!chapter && chapter.title === draft.title && chapter.contentHtml === plainTextToHtml(draft.content)
}

async function writeFormal(scope: WorkspaceScope, intent: ShortNovelAdoptionIntentV1, candidateCommit?: ShortNovelCandidateCommitV1): Promise<void> {
  const { candidate, authorPayload } = intent
  const [production, manuscript] = await Promise.all([ensureShortNovelProductionV1(scope), buildShortNovelManuscriptSnapshotV1(scope)])
  if (matchesFormalState(production, manuscript, intent)) return
  await assertFresh(scope, candidate)
  const options = { scope, expectedRevision: candidate.productionRevision, candidateCommit }
  if (candidate.artifactKind === 'brief') await confirmShortNovelBriefV1({ ...options, brief: authorPayload as ShortNovelBriefV1 })
  else if (candidate.artifactKind === 'story-design') await confirmShortNovelStoryDesignV1({ ...options, storyDesign: authorPayload as ShortNovelStoryDesignV1 })
  else if (candidate.artifactKind === 'scene-plan') await adoptShortNovelChapterPlanV1({ ...options, plan: authorPayload as ShortNovelChapterPlanV1[] })
  else if (candidate.artifactKind === 'continuity-review') await adoptShortNovelReviewV1({ ...options, expectedManuscriptHash: candidate.manuscriptHash, review: authorPayload as ShortNovelReviewV1 })
  else await adoptShortNovelChapterDraftV1({ ...options, draft: authorPayload as ShortNovelChapterDraftV1, rewrite: candidate.artifactKind === 'targeted-rewrite' })
}

async function verifyPostState(scope: WorkspaceScope, intent: ShortNovelAdoptionIntentV1): Promise<string> {
  const [production, manuscript] = await Promise.all([ensureShortNovelProductionV1(scope), buildShortNovelManuscriptSnapshotV1(scope)])
  if (!matchesFormalState(production, manuscript, intent)) throw new Error('[short-novel-run] 正式创作状态与作者确认不匹配')
  return hashCanonicalValue({ productionRevision: production.revision, phase: production.phase, manuscriptHash: manuscript.manuscriptHash, artifactKind: intent.candidate.artifactKind, payloadHash: intent.authorPayloadHash })
}

function assertShortNovelRunSequence(snapshot: AgentRunSnapshotV1, expected?: number) {
  if (expected !== undefined && snapshot.projection.lastSequence !== expected) {
    throw new ShortNovelRunConflictError('[short-novel-run] 原任务已经推进，请重新查看')
  }
}

export async function adoptShortNovelCandidateV1<K extends ShortNovelArtifactKindV1>(input: ShortNovelTaskAuthorityV1 & {
  scope: WorkspaceScope
  runId: number
  authorPayload?: ShortNovelCandidatePayloadMapV1[K]
  expectedCandidateHash?: string
  assertAuthorDraftUnchanged?: () => Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ShortNovelStructuredCandidateV1<K>; receiptHash: string }> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  assertShortNovelRunSequence(snapshot, input.expectedLastSequence)
  const state = await latestState(input.scope, input.runId)
  const candidate = state.candidate as ShortNovelStructuredCandidateV1<K>
  if (!targets(input.scope, candidate)) throw new Error('[short-novel-run] 候选越过当前 Work')
  if (input.expectedCandidateHash && candidate.candidateHash !== input.expectedCandidateHash) {
    throw new ShortNovelRunConflictError('[short-novel-run] 选定候选已变化')
  }
  const config = ARTIFACT_CONFIG[candidate.artifactKind]
  let intent = state.intent
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash) return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash }
  if (!canResumeShortNovelAdoption(snapshot.projection.state)) throw new ShortNovelRunConflictError('任务不在可采纳状态')
  // Never replay a previously refused budget just because the validation policy changed.
  if (intent?.candidate.artifactKind === 'scene-plan' && intent.planBudgetPolicy !== 'advisory'
    && !snapshot.projection.steps[config.stepId]?.adoptionHash) {
    const { work } = await buildShortNovelManuscriptSnapshotV1(input.scope)
    if (!shortNovelPlanBudgetV1(parseShortNovelChapterPlanV1(intent.authorPayload), work.targetWordCount).withinRecommendation) {
      throw new ShortNovelRunConflictError('旧版未采纳这份预算，请先退回查看，再确认是否采用原计划。')
    }
  }
  if (snapshot.projection.state === 'awaiting_confirmation') {
    const manuscript = await assertFresh(input.scope, candidate)
    if (input.assertCommitAuthority) await input.assertCommitAuthority()
    if (!intent) {
      const authorPayload = parseShortNovelCandidateAuthorPayloadV1(candidate, input.authorPayload ?? candidate.payload, manuscript)
      const authorPayloadHash = await hashCanonicalValue(authorPayload)
      const body = { version: 1 as const, kind: 'short-novel-adoption-intent' as const, portable: false as const,
        ...(candidate.artifactKind === 'scene-plan' && { planBudgetPolicy: 'advisory' as const }),
        candidate, authorPayload, authorPayloadHash, ...(input.operationFingerprint && { operationFingerprint: input.operationFingerprint }) }
      intent = { ...body, intentHash: await hashCanonicalValue(body) }
      snapshot = (await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: intent,
        expectedLastSequence: snapshot.projection.lastSequence, assertCommitAuthority: input.assertCommitAuthority })).snapshot
    }
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', { stepId: config.stepId, candidateHash: candidate.candidateHash, decision: 'adopt' }, input.assertCommitAuthority)
  }
  if (!intent || snapshot.projection.steps[config.stepId]?.confirmation !== 'adopt') throw new Error('[short-novel-run] 候选不在可恢复采纳状态')
  const intentHash = intent.intentHash
  if (snapshot.projection.state === 'running' && !snapshot.events.some(event => event.type === 'adoption.started'
    && event.generation === snapshot.projection.generation && event.payload.intentHash === intentHash)) {
    snapshot = await append(input.scope, snapshot, 'adoption.started', { stepId: config.stepId, candidateHash: candidate.candidateHash, intentHash }, input.assertCommitAuthority)
  }
  let adoptionHash = snapshot.projection.steps[config.stepId]?.adoptionHash
  if (!adoptionHash) {
    const { assertCommitAuthority, assertAuthorDraftUnchanged } = input
    const guard = assertCommitAuthority && {
      manuscriptHash: candidate.manuscriptHash,
      assertCommitAuthority: async () => {
        // Start both reads in the write transaction before awaiting either.
        const transaction = Dexie.currentTransaction ?? undefined
        if (assertAuthorDraftUnchanged) await Promise.all([assertCommitAuthority(transaction), assertAuthorDraftUnchanged()])
        else await assertCommitAuthority(transaction)
      },
    }
    await writeFormal(input.scope, intent, guard)
    const postStateHash = await verifyPostState(input.scope, intent)
    adoptionHash = await hashCanonicalValue({ intentHash: intent.intentHash, postStateHash })
    snapshot = await append(input.scope, snapshot, 'adoption.committed', { stepId: config.stepId, candidateHash: candidate.candidateHash, adoptionHash }, input.assertCommitAuthority)
  }
  const postStateHash = await verifyPostState(input.scope, intent)
  if (snapshot.projection.steps[config.stepId]?.status === 'running') snapshot = await append(input.scope, snapshot, 'step.succeeded', { stepId: config.stepId, attempt: 1, outputHash: adoptionHash }, input.assertCommitAuthority)
  if (snapshot.projection.state === 'running') snapshot = await append(input.scope, snapshot, 'verification.started', { verifierSetVersion: config.verifier }, input.assertCommitAuthority)
  const receipt = await createVerificationReceiptV1({
    version: 1,
    runId: snapshot.run.id,
    generation: snapshot.projection.generation,
    contractHash: snapshot.projection.contractHash,
    contextManifestHashes: [candidate.contextManifestHash],
    candidateHashes: [candidate.candidateHash],
    adoptionEventIds: [],
    postStateHash,
    verifierSetVersion: config.verifier,
    criteria: [
      { id: `${config.stepId}.candidate`, status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: `${config.stepId}.author`, status: 'passed', evidenceRefs: [`intent:${intent.intentHash}`] },
      { id: `${config.stepId}.post-state`, status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
    ],
    acceptedAt: Date.now(),
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', {
    receiptHash: receipt.receiptHash, operationFingerprint: input.operationFingerprint ?? intent.operationFingerprint,
  }, input.assertCommitAuthority)
  return { snapshot, candidate, receiptHash: receipt.receiptHash }
}

export async function rejectShortNovelCandidateV1(input: ShortNovelTaskAuthorityV1 & {
  scope: WorkspaceScope
  runId: number
  expectedCandidateHash?: string
}): Promise<AgentRunSnapshotV1> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  assertShortNovelRunSequence(snapshot, input.expectedLastSequence)
  const { candidate, intent } = await latestState(input.scope, input.runId)
  if (!targets(input.scope, candidate) || snapshot.projection.state !== 'awaiting_confirmation' || intent) throw new Error('[short-novel-run] 候选不在等待确认状态')
  if (input.expectedCandidateHash && candidate.candidateHash !== input.expectedCandidateHash) {
    throw new ShortNovelRunConflictError('[short-novel-run] 选定候选已变化')
  }
  const stepId = ARTIFACT_CONFIG[candidate.artifactKind].stepId
  snapshot = await append(input.scope, snapshot, 'confirmation.recorded', { stepId, candidateHash: candidate.candidateHash, decision: 'reject' }, input.assertCommitAuthority)
  return append(input.scope, snapshot, 'run.cancelled', { reason: `author-rejected-${candidate.artifactKind}`, operationFingerprint: input.operationFingerprint }, input.assertCommitAuthority)
}

// v4.0.12 could freeze a structurally valid plan that could never pass the
// pre-transaction total check. Only the frozen author edit proves this case.
async function invalidFrozenPlanBudget(scope: WorkspaceScope, candidate: ShortNovelStructuredCandidateV1, plan: ShortNovelChapterPlanV1[]) {
  const [production, manuscript] = await Promise.all([readShortNovelProductionV1(scope), buildShortNovelManuscriptSnapshotV1(scope)])
  if (!production?.designConfirmedAt || production.revision !== candidate.productionRevision
    || manuscript.manuscriptHash !== candidate.manuscriptHash || manuscript.anomalies.length
    || plan.length !== manuscript.chapters.length) return null
  const budget = shortNovelPlanBudgetV1(plan, manuscript.work.targetWordCount)
  return budget.withinRecommendation ? null : budget
}

async function recoverablePlanBudget(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, intent: ShortNovelAdoptionIntentV1) {
  const { candidate } = intent
  const { stepId, skillId } = ARTIFACT_CONFIG['scene-plan']
  const step = snapshot.projection.steps[stepId]
  if (candidate.artifactKind !== 'scene-plan' || intent.planBudgetPolicy !== undefined || intent.version !== 1 || intent.portable !== false || intent.operationFingerprint
    || snapshot.contract.executionBindings?.length !== 1 || snapshot.contract.executionBindings[0].skillId !== skillId
    || step?.candidateHash !== candidate.candidateHash || step.adoptionHash || step.attempt !== 1
    || !((snapshot.projection.state === 'running' && step.status === 'running' && step.confirmation === 'adopt')
      || (snapshot.projection.state === 'awaiting_confirmation' && step.status === 'awaiting_confirmation' && !step.confirmation))) return null
  const events = snapshot.events.filter(event => event.generation === snapshot.projection.generation)
  if (!events.some(event => event.type === 'model.responded' && event.payload.stepId === stepId
    && event.payload.attempt === step.attempt && event.payload.outputHash === candidate.modelOutputHash)
    || events.some(event => event.type === 'adoption.committed'
      || (event.type === 'adoption.started' && event.payload.intentHash !== intent.intentHash))) return null
  return invalidFrozenPlanBudget(scope, candidate, parseShortNovelChapterPlanV1(intent.authorPayload))
}

/** Explicit author cleanup, never repeats the provider request. */
export async function listShortNovelTasksV1(scope: WorkspaceScope) {
  const rows = (await readOwnedRows<AgentRunRecord>(scope, 'agentRuns', { owner: 'work' }))
    .filter((row): row is AgentRunRecord & { id: number } => row.id != null
      && ['awaiting_confirmation', 'running', 'paused', 'verifying'].includes(row.status) && row.contractJson.includes('short:'))
  return Promise.all(rows.sort((a, b) => b.id - a.id).map(async row => {
    try {
      const task = await readShortNovelTaskV1(scope, row.id)
      const editablePlan = task.stage === 'scene-plan' && task.snapshot.projection.state === 'awaiting_confirmation'
        && !!task.candidate && !task.intent
      return { ...task.snapshot.run, canResumeAdoption: task.canResumeAdoption, invalidPlanBudget: task.invalidPlanBudget, editablePlan }
    } catch { return { ...row, canResumeAdoption: false, invalidPlanBudget: null, editablePlan: false } }
  }))
}
function canResumeShortNovelAdoption(state: string) {
  return ['awaiting_confirmation', 'running', 'verifying'].includes(state)
}

export async function readShortNovelTaskV1(scope: WorkspaceScope, runId: number) {
  const snapshot = await readAgentRunV1(scope, runId)
  const stage = (Object.keys(ARTIFACT_CONFIG) as ShortNovelArtifactKindV1[]).find(kind =>
    snapshot.contract.executionBindings?.some(binding => binding.stepId === ARTIFACT_CONFIG[kind].stepId))
  if (!stage) throw new Error('不是短篇创作任务')
  let state: Awaited<ReturnType<typeof latestState>> | null = null
  try { state = await latestState(scope, runId) } catch { /* A failed pre-candidate run has no checkpoint. */ }
  if (state && (!targets(scope, state.candidate) || state.candidate.artifactKind !== stage)) throw new Error('短篇任务候选越界')
  const checkpointUnverified = !state && snapshot.events.some(event => event.type === 'checkpoint.created')
  const inFlight = snapshot.projection.state === 'running' && snapshot.events.some(event => (
    event.type === 'model.requested' && event.generation === snapshot.projection.generation
    && snapshot.projection.steps[event.payload.stepId]?.attempt === event.payload.attempt
    && !snapshot.events.some(response => response.type === 'model.responded' && response.generation === event.generation
      && response.payload.stepId === event.payload.stepId && response.payload.attempt === event.payload.attempt)
  ))
  const invalidPlanBudget = !inFlight && state?.intent ? await recoverablePlanBudget(scope, snapshot, state.intent) : null
  let closeBlocker: string | null = null
  if (!['running', 'paused', 'awaiting_confirmation'].includes(snapshot.projection.state)) closeBlocker = '任务已结束'
  else if (checkpointUnverified) closeBlocker = '已有短篇检查点无法核实，请核对原任务'
  else if (state?.intent && !invalidPlanBudget) closeBlocker = '此任务已记录采纳意图，请先继续完成采纳'
  else if (inFlight) closeBlocker = '模型请求仍在途，不能提前结束本运行；取消或停止等待不代表供应商已取消，请保留原运行等待结果。'
  const canResumeAdoption = !invalidPlanBudget && !!state?.intent && canResumeShortNovelAdoption(snapshot.projection.state)
  return { snapshot, stage, candidate: state?.candidate, intent: state?.intent, closeBlocker, canResumeAdoption, invalidPlanBudget }
}

const planSourceTables = () => [db.shortNovelProductions, db.outlineNodes, db.chapters]

/** Author-only. Carry the original candidate into a new confirmation round
 * under the identical contract. Preserve the old intent and all model evidence. */
export async function returnShortNovelPlanToEditingV1(scope: WorkspaceScope, runId: number, expectedLastSequence: number) {
  const task = await readShortNovelTaskV1(scope, runId)
  assertShortNovelRunSequence(task.snapshot, expectedLastSequence)
  const { intent } = task
  if (!intent || !task.invalidPlanBudget) throw new ShortNovelRunConflictError('当前任务不能退回修改预算')
  const { candidate, authorPayload } = intent
  const { stepId } = ARTIFACT_CONFIG['scene-plan']
  return withAgentRunMutationLockV1(runId, () => db.transaction('rw',
    agentRunScopeTransactionTablesV1(runId, db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints, ...planSourceTables()),
    async () => {
      let snapshot = await readVerifiedAgentRunInTransactionV1(scope, runId)
      assertShortNovelRunSequence(snapshot, expectedLastSequence)
      if (snapshot.projection.lastCheckpointHash !== task.snapshot.projection.lastCheckpointHash
        || !await recoverablePlanBudget(scope, snapshot, intent)) throw new ShortNovelRunConflictError('章卡来源已变化，请重新查看')
      const { generation: sourceGeneration, contractHash } = snapshot.projection
      const base = { version: 1, runId, projectId: scope.projectId, worldGroupId: null, contractHash,
        generation: sourceGeneration + 1, createdAt: Date.now() }
      for (const event of [
        { type: 'contract.revised', payload: { previousContractHash: contractHash, contractJson: snapshot.run.contractJson } },
        { type: 'step.scheduled', payload: { stepId } },
        { type: 'candidate.carried-forward', payload: { stepId, sourceGeneration, sourceAttempt: 1, candidateHash: candidate.candidateHash } },
      ]) {
        snapshot = await appendPrivilegedAgentRunEventInTransactionV1(snapshot, parseAgentRunEventV1({
          ...base, ...event, sequence: snapshot.projection.lastSequence + 1,
        }))
      }
      await createAgentRunCheckpointInTransactionV1({ snapshot, resumePayload: candidate })
      return { candidate, authorPayload }
    }))
}

export async function closeShortNovelTaskV1(scope: WorkspaceScope, runId: number, authority?: ShortNovelTaskAuthorityV1) {
  const task = await readShortNovelTaskV1(scope, runId)
  assertShortNovelRunSequence(task.snapshot, authority?.expectedLastSequence)
  if (task.closeBlocker) throw new ShortNovelRunConflictError(task.closeBlocker)
  const intent = task.intent
  return appendAgentRunEventV1({
    scope, runId, type: 'run.cancelled', expectedLastSequence: task.snapshot.projection.lastSequence,
    payload: { reason: intent ? 'author-closed-invalid-short-plan-budget' : 'author-closed-short-task', operationFingerprint: authority?.operationFingerprint },
    assertCommitAuthority: authority?.assertCommitAuthority,
    commitRecord: intent ? {
      tables: planSourceTables(),
      async write() {
        if (!await invalidFrozenPlanBudget(scope, intent.candidate, parseShortNovelChapterPlanV1(intent.authorPayload))) {
          throw new ShortNovelRunConflictError('章卡来源已变化，请重新查看')
        }
      },
    } : undefined,
  })
}

export async function resumeShortNovelAdoptionV1(scope: WorkspaceScope, runId: number, authority?: ShortNovelTaskAuthorityV1) {
  const task = await readShortNovelTaskV1(scope, runId)
  assertShortNovelRunSequence(task.snapshot, authority?.expectedLastSequence)
  if (!task.intent) throw new ShortNovelRunConflictError('尚未记录作者采纳意图，请先检查候选并确认')
  if (task.invalidPlanBudget) throw new ShortNovelRunConflictError('旧版未采纳这份预算，请先退回查看，再确认是否采用原计划。')
  if (!task.canResumeAdoption && task.snapshot.projection.state !== 'completed') throw new ShortNovelRunConflictError('原任务当前无法继续采纳')
  return adoptShortNovelCandidateV1({ scope, runId, ...authority, expectedLastSequence: task.snapshot.projection.lastSequence })
}
