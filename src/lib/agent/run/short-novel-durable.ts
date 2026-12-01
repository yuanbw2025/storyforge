import type { LangCode } from '../../../i18n/catalog'
import { ShortNovelMessageErrorV1 } from '../../../i18n/short-novel'
import { parseLegacyModelJsonV1 } from '../../ai/legacy-model-json'
import { recordCreationModelRequestV1, recordCreationModelResponseV1, recordUnavailableCreationResponseV1 } from './creation-response-evidence'
import { chat, type ChatResult } from '../../ai/client'
import { assembleContext } from '../../registry/assemble-context'
import { readOwnedRows } from '../../workspace/scope'
import type {
  AIConfig,
  ChatMessage,
  ShortNovelBriefV1,
  ShortNovelChapterDraftV1,
  ShortNovelChapterPlanV1,
  ShortNovelReviewIssueV1,
  ShortNovelReviewV1,
  ShortNovelStoryDesignV1,
  WorkspaceScope,
} from '../../types'
import {
  adoptShortNovelChapterDraftV1,
  adoptShortNovelChapterPlanV1,
  adoptShortNovelReviewV1,
  buildShortNovelManuscriptSnapshotV1,
  confirmShortNovelBriefV1,
  confirmShortNovelStoryDesignV1,
  ensureShortNovelProductionV1,
  assertShortNovelPlanV1,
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
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from './checkpoint'
import { createContextManifestFromAssemblyV1 } from './context-manifest'
import { appendAgentRunEventV1, createAgentRunV1, readAgentRunV1, type AgentRunSnapshotV1 } from './event-store'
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
  intentHash: string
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

async function append(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: Parameters<typeof appendAgentRunEventV1>[0]['type'], payload: unknown): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({ scope, runId: snapshot.run.id, type, payload, expectedLastSequence: snapshot.projection.lastSequence } as never)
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

async function assertPrerequisites(input: { scope: WorkspaceScope; locale?: LangCode; artifactKind: ShortNovelArtifactKindV1; chapterKey?: string; issueKey?: string }) {
  const [production, manuscript] = await Promise.all([ensureShortNovelProductionV1(input.scope, input.locale), buildShortNovelManuscriptSnapshotV1(input.scope)])
  if (input.artifactKind !== 'brief' && !production.briefConfirmedAt) throw new ShortNovelMessageErrorV1('run_assertPrerequisites_cbb90a')
  if (!['brief', 'story-design'].includes(input.artifactKind) && !production.designConfirmedAt) throw new ShortNovelMessageErrorV1('run_assertPrerequisites_da5e39')
  if (['chapter-draft', 'targeted-rewrite', 'continuity-review'].includes(input.artifactKind)) await assertShortNovelPlanV1(input.scope)
  if (['chapter-draft', 'targeted-rewrite'].includes(input.artifactKind)) {
    if (!input.chapterKey || !manuscript.chapters.some(chapter => chapter.stableKey === input.chapterKey)) throw new ShortNovelMessageErrorV1('run_assertPrerequisites_3f3012')
  }
  const issue = findIssue(production.latestReview, input.issueKey)
  if (input.artifactKind === 'targeted-rewrite') {
    if (!issue || issue.status !== 'open') throw new ShortNovelMessageErrorV1('run_assertPrerequisites_66a607')
    if (!issue.chapterKeys.includes(input.chapterKey!)) throw new ShortNovelMessageErrorV1('run_assertPrerequisites_bce549')
  }
  return { production, manuscript, issue }
}

export async function generateShortNovelCandidateV1<K extends ShortNovelArtifactKindV1>(input: {
  scope: WorkspaceScope
  artifactKind: K
  locale?: LangCode
  authorInstruction?: string
  chapterKey?: string
  issueKey?: string
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ShortNovelStructuredCandidateV1<K> }> {
  const callbackReceiver = input
  const runAI = input.runAI
  input = { ...input, scope: { ...input.scope }, locale: input.locale ?? 'zh-CN', aiConfig: input.aiConfig ? { ...input.aiConfig } : undefined }
  if (!input.aiConfig && !input.runAI) throw new ShortNovelMessageErrorV1('run_generateShortNovelCandidateV1_d872f6')
  const { production, manuscript, issue } = await assertPrerequisites(input)
  const config = ARTIFACT_CONFIG[input.artifactKind]
  const skill = getAgentSkillV1(config.skillId)
  let snapshot = await createAgentRunV1({ scope: input.scope, worldGroupId: null, contract: runContract(input.scope, input.artifactKind, manuscript) })
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: config.stepId })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: config.stepId, attempt: 1 })
  try {
    const assembled = await assembleContext({
      projectId: input.scope.projectId,
      scope: input.scope, locale: input.locale,
      sourceKeys: [...skill.contextSourceKeys],
      modelConfig: input.aiConfig, provider: input.aiConfig?.provider,
      model: input.aiConfig?.model,
    })
    const manifest = await createContextManifestFromAssemblyV1({ runId: snapshot.run.id, stepId: config.stepId, attempt: 1, projectId: input.scope.projectId, worldGroupId: null, declaredSourceKeys: [...skill.contextSourceKeys], assembled, readerVersion: `${config.skillId}-context-v1` })
    snapshot = await append(input.scope, snapshot, 'context.assembled', { stepId: config.stepId, attempt: 1, manifestHash: manifest.manifestHash })
    const messages = buildShortNovelPromptV1({ locale: input.locale, kind: input.artifactKind, context: assembled.text, authorInstruction: input.authorInstruction ?? '', chapterKey: input.chapterKey, issue })
    const prepared = await recordCreationModelRequestV1({ scope: input.scope, snapshot, stepId: config.stepId, attempt: 1,
      contextManifestHash: manifest.manifestHash, messages })
    snapshot = prepared.snapshot
    snapshot = await append(input.scope, snapshot, 'model.requested', { stepId: config.stepId, attempt: 1, bindingHash: await hashCanonicalValue(snapshot.contract.executionBindings?.[0]) })
    const result: ChatResult = {}
    let raw: string
    try {
      raw = await (runAI ? runAI.call(callbackReceiver, messages) : chat(messages, input.aiConfig!, { category: config.category, projectId: input.scope.projectId, contextOverflowPolicy: 'reject' }, input.signal, result))
    } catch (error) {
      const failed = await recordUnavailableCreationResponseV1({ snapshot, request: prepared.request, result, error })
      try { snapshot = await append(input.scope, failed.snapshot, 'run.paused', { reason: `short-${input.artifactKind}-model-outcome-unknown`, recoverable: false }) }
      catch (persistenceFailure) {
        throw Object.assign(new ShortNovelMessageErrorV1('run_generateShortNovelCandidateV1_94b043'), { cause: failed.report, persistenceFailures: [persistenceFailure] })
      }
      throw failed.report
    }
    snapshot = await recordCreationModelResponseV1({ snapshot, request: prepared.request, raw, result })
    snapshot = await append(input.scope, snapshot, 'model.responded', { stepId: config.stepId, attempt: 1, outputHash: await hashCanonicalValue({ raw }) })
    if (input.signal?.aborted) throw new ShortNovelMessageErrorV1('run_generateShortNovelCandidateV1_e9e514')
    let payload: ShortNovelCandidatePayloadMapV1[K]
    try { payload = parsePayload(input.artifactKind, parseShortNovelModelJsonV1(raw)) } catch (error) {
      snapshot = await append(input.scope, snapshot, 'step.failed', { stepId: config.stepId, attempt: 1, code: `short-${input.artifactKind}-protocol-failed`, retryable: false, category: 'protocol', action: 'fail' })
      await append(input.scope, snapshot, 'run.failed', { code: `short-${input.artifactKind}-protocol-failed`, retryable: false })
      throw error
    }
    if (input.artifactKind === 'brief') {
      const brief = payload as ShortNovelBriefV1
      if (brief.targetWordCount !== manuscript.work.targetWordCount || brief.chapterCount !== manuscript.chapters.length) throw new ShortNovelMessageErrorV1('run_generateShortNovelCandidateV1_9fa0b9')
    }
    if (input.artifactKind === 'scene-plan' && (payload as ShortNovelChapterPlanV1[]).length !== manuscript.chapters.length) throw new ShortNovelMessageErrorV1('run_generateShortNovelCandidateV1_60b50c')
    if (['chapter-draft', 'targeted-rewrite'].includes(input.artifactKind) && (payload as ShortNovelChapterDraftV1).chapterKey !== input.chapterKey) throw new ShortNovelMessageErrorV1('run_generateShortNovelCandidateV1_b9680c')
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
    snapshot = (await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: candidate })).snapshot
    snapshot = await append(input.scope, snapshot, 'candidate.persisted', { stepId: config.stepId, attempt: 1, candidateHash: candidate.candidateHash, requiresConfirmation: true })
    return { snapshot, candidate }
  } catch (error) {
    try {
      const current = await readAgentRunV1(input.scope, snapshot.run.id)
      if (current.projection.state === 'running') {
        await append(input.scope, current, 'run.failed', { code: `short-${input.artifactKind}-execution-failed`, retryable: false })
      }
    } catch (persistenceFailure) {
      throw Object.assign(new ShortNovelMessageErrorV1('run_generateShortNovelCandidateV1_cff2b8'), { cause: error, persistenceFailures: [persistenceFailure] })
    }
    throw error
  }
}

async function parseCandidate(value: unknown): Promise<ShortNovelStructuredCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ShortNovelMessageErrorV1('run_parseCandidate_42c776')
  const candidate = value as ShortNovelStructuredCandidateV1
  if (candidate.version !== 1 || candidate.kind !== 'short-novel-structured-candidate' || candidate.portable !== false || !(candidate.artifactKind in ARTIFACT_CONFIG)) throw new ShortNovelMessageErrorV1('run_parseCandidate_cb25d2')
  const payload = parsePayload(candidate.artifactKind, candidate.payload)
  if (await hashCanonicalValue(payload) !== candidate.payloadHash) throw new ShortNovelMessageErrorV1('run_parseCandidate_a30c49')
  const { candidateHash: _candidateHash, ...body } = candidate
  if (await hashCanonicalValue(body) !== candidate.candidateHash) throw new ShortNovelMessageErrorV1('run_parseCandidate_8de040')
  return candidate
}

async function latestState(scope: WorkspaceScope, runId: number): Promise<{ candidate: ShortNovelStructuredCandidateV1; intent: ShortNovelAdoptionIntentV1 | null }> {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new ShortNovelMessageErrorV1('run_latestState_819057')
  const value = checkpoint.resumePayload
  if (value && typeof value === 'object' && !Array.isArray(value) && (value as { kind?: string }).kind === 'short-novel-adoption-intent') {
    const intent = value as ShortNovelAdoptionIntentV1
    const candidate = await parseCandidate(intent.candidate)
    const authorPayload = parsePayload(candidate.artifactKind, intent.authorPayload)
    if (await hashCanonicalValue(authorPayload) !== intent.authorPayloadHash) throw new ShortNovelMessageErrorV1('run_latestState_b0a301')
    const { intentHash: _intentHash, ...body } = intent
    if (await hashCanonicalValue(body) !== intent.intentHash) throw new ShortNovelMessageErrorV1('run_latestState_a169e8')
    return { candidate, intent }
  }
  return { candidate: await parseCandidate(value), intent: null }
}

function targets(scope: WorkspaceScope, candidate: ShortNovelStructuredCandidateV1): boolean {
  return candidate.projectId === scope.projectId && candidate.worldId === scope.worldId && candidate.workId === scope.workId
}

export async function readPendingShortNovelCandidateV1(input: { scope: WorkspaceScope; artifactKind?: ShortNovelArtifactKindV1 }): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ShortNovelStructuredCandidateV1 } | null> {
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
      if (!snapshot.projection.steps[stepId]?.candidateHash && snapshot.projection.steps[stepId]?.status === 'running') snapshot = await append(input.scope, snapshot, 'candidate.persisted', { stepId, attempt: 1, candidateHash: state.candidate.candidateHash, requiresConfirmation: true })
      if (snapshot.projection.state === 'awaiting_confirmation') return { snapshot, candidate: state.candidate }
    } catch { /* damaged/stale runs are not usable candidates */ }
  }
  return null
}

async function assertFresh(scope: WorkspaceScope, candidate: ShortNovelStructuredCandidateV1): Promise<void> {
  const [production, manuscript] = await Promise.all([ensureShortNovelProductionV1(scope), buildShortNovelManuscriptSnapshotV1(scope)])
  if (production.revision !== candidate.productionRevision) throw new ShortNovelMessageErrorV1('run_assertFresh_a1d1ac')
  if (manuscript.manuscriptHash !== candidate.manuscriptHash) throw new ShortNovelMessageErrorV1('run_assertFresh_339d4f')
}

async function formalStateAlreadyMatches(scope: WorkspaceScope, intent: ShortNovelAdoptionIntentV1): Promise<boolean> {
  const [production, manuscript] = await Promise.all([ensureShortNovelProductionV1(scope), buildShortNovelManuscriptSnapshotV1(scope)])
  if (production.revision !== intent.candidate.productionRevision + 1) return false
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
        && chapter.summary.includes(plan[index].purpose)
        && chapter.summary.includes(plan[index].turn))
  }
  const draft = payload as ShortNovelChapterDraftV1
  const chapter = manuscript.chapters.find(item => item.stableKey === draft.chapterKey)
  return !!chapter && chapter.title === draft.title && chapter.contentHtml === plainTextToHtml(draft.content)
}

async function writeFormal(scope: WorkspaceScope, intent: ShortNovelAdoptionIntentV1): Promise<void> {
  const { candidate, authorPayload } = intent
  if (await formalStateAlreadyMatches(scope, intent)) return
  await assertFresh(scope, candidate)
  if (candidate.artifactKind === 'brief') await confirmShortNovelBriefV1({ scope, expectedRevision: candidate.productionRevision, brief: authorPayload as ShortNovelBriefV1 })
  else if (candidate.artifactKind === 'story-design') await confirmShortNovelStoryDesignV1({ scope, expectedRevision: candidate.productionRevision, storyDesign: authorPayload as ShortNovelStoryDesignV1 })
  else if (candidate.artifactKind === 'scene-plan') await adoptShortNovelChapterPlanV1({ scope, expectedRevision: candidate.productionRevision, plan: authorPayload as ShortNovelChapterPlanV1[] })
  else if (candidate.artifactKind === 'continuity-review') await adoptShortNovelReviewV1({ scope, expectedRevision: candidate.productionRevision, expectedManuscriptHash: candidate.manuscriptHash, review: authorPayload as ShortNovelReviewV1 })
  else await adoptShortNovelChapterDraftV1({ scope, expectedRevision: candidate.productionRevision, draft: authorPayload as ShortNovelChapterDraftV1, rewrite: candidate.artifactKind === 'targeted-rewrite' })
}

async function verifyPostState(scope: WorkspaceScope, intent: ShortNovelAdoptionIntentV1): Promise<string> {
  const [production, manuscript] = await Promise.all([ensureShortNovelProductionV1(scope), buildShortNovelManuscriptSnapshotV1(scope)])
  const payload = intent.authorPayload
  if (intent.candidate.artifactKind === 'brief' && canonicalStringify(production.brief) !== canonicalStringify(payload)) throw new ShortNovelMessageErrorV1('run_verifyPostState_1821c6')
  if (intent.candidate.artifactKind === 'story-design' && canonicalStringify(production.storyDesign) !== canonicalStringify(payload)) throw new ShortNovelMessageErrorV1('run_verifyPostState_b547c4')
  if (intent.candidate.artifactKind === 'scene-plan') {
    const plan = payload as ShortNovelChapterPlanV1[]
    if (manuscript.chapters.length !== plan.length || manuscript.chapters.some((chapter, index) => chapter.title !== plan[index].title || !chapter.summary.includes(plan[index].turn))) throw new ShortNovelMessageErrorV1('run_verifyPostState_de9029')
  }
  if (intent.candidate.artifactKind === 'continuity-review' && canonicalStringify(production.latestReview) !== canonicalStringify(payload)) throw new ShortNovelMessageErrorV1('run_verifyPostState_9119e4')
  if (['chapter-draft', 'targeted-rewrite'].includes(intent.candidate.artifactKind)) {
    const draft = payload as ShortNovelChapterDraftV1
    const chapter = manuscript.chapters.find(item => item.stableKey === draft.chapterKey)
    if (!chapter || chapter.title !== draft.title || chapter.contentHtml !== plainTextToHtml(draft.content)) throw new ShortNovelMessageErrorV1('run_verifyPostState_3a8fbf')
  }
  return hashCanonicalValue({ productionRevision: production.revision, phase: production.phase, manuscriptHash: manuscript.manuscriptHash, artifactKind: intent.candidate.artifactKind, payloadHash: intent.authorPayloadHash })
}

export async function adoptShortNovelCandidateV1<K extends ShortNovelArtifactKindV1>(input: { scope: WorkspaceScope; runId: number; authorPayload?: ShortNovelCandidatePayloadMapV1[K] }): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ShortNovelStructuredCandidateV1<K>; receiptHash: string }> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const state = await latestState(input.scope, input.runId)
  const candidate = state.candidate as ShortNovelStructuredCandidateV1<K>
  if (!targets(input.scope, candidate)) throw new ShortNovelMessageErrorV1('run_adoptShortNovelCandidateV1_4a4fd3')
  const config = ARTIFACT_CONFIG[candidate.artifactKind]
  let intent = state.intent
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash) return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash }
  if (snapshot.projection.state === 'awaiting_confirmation') {
    await assertFresh(input.scope, candidate)
    if (!intent) {
      const authorPayload = parsePayload(candidate.artifactKind, input.authorPayload ?? candidate.payload)
      const authorPayloadHash = await hashCanonicalValue(authorPayload)
      const body = { version: 1 as const, kind: 'short-novel-adoption-intent' as const, portable: false as const, candidate, authorPayload, authorPayloadHash }
      intent = { ...body, intentHash: await hashCanonicalValue(body) }
      snapshot = (await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: intent })).snapshot
    }
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', { stepId: config.stepId, candidateHash: candidate.candidateHash, decision: 'adopt' })
    snapshot = await append(input.scope, snapshot, 'adoption.started', { stepId: config.stepId, candidateHash: candidate.candidateHash, intentHash: intent.intentHash })
  }
  if (!intent || snapshot.projection.steps[config.stepId]?.confirmation !== 'adopt') throw new ShortNovelMessageErrorV1('run_adoptShortNovelCandidateV1_27afce')
  let adoptionHash = snapshot.projection.steps[config.stepId]?.adoptionHash
  if (!adoptionHash) {
    await writeFormal(input.scope, intent)
    const postStateHash = await verifyPostState(input.scope, intent)
    adoptionHash = await hashCanonicalValue({ intentHash: intent.intentHash, postStateHash })
    snapshot = await append(input.scope, snapshot, 'adoption.committed', { stepId: config.stepId, candidateHash: candidate.candidateHash, adoptionHash })
  }
  const postStateHash = await verifyPostState(input.scope, intent)
  if (snapshot.projection.steps[config.stepId]?.status === 'running') snapshot = await append(input.scope, snapshot, 'step.succeeded', { stepId: config.stepId, attempt: 1, outputHash: adoptionHash })
  if (snapshot.projection.state === 'running') snapshot = await append(input.scope, snapshot, 'verification.started', { verifierSetVersion: config.verifier })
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
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
  return { snapshot, candidate, receiptHash: receipt.receiptHash }
}

export async function rejectShortNovelCandidateV1(input: { scope: WorkspaceScope; runId: number }): Promise<AgentRunSnapshotV1> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const { candidate, intent } = await latestState(input.scope, input.runId)
  if (!targets(input.scope, candidate) || snapshot.projection.state !== 'awaiting_confirmation' || intent) throw new ShortNovelMessageErrorV1('run_rejectShortNovelCandidateV1_2d7617')
  const stepId = ARTIFACT_CONFIG[candidate.artifactKind].stepId
  snapshot = await append(input.scope, snapshot, 'confirmation.recorded', { stepId, candidateHash: candidate.candidateHash, decision: 'reject' })
  return append(input.scope, snapshot, 'run.cancelled', { reason: `author-rejected-${candidate.artifactKind}` })
}

/** Explicit author cleanup, never repeats the provider request. */
export async function listShortNovelTasksV1(scope: WorkspaceScope) {
  const rows = (await readOwnedRows<any>(scope, 'agentRuns', { owner: 'work' }))
    .filter(row => ['awaiting_confirmation', 'running', 'paused'].includes(row.status) && row.contractJson?.includes('short:'))
  return Promise.all(rows.sort((a, b) => b.id - a.id).map(async row => {
    let canResumeAdoption = false
    try { canResumeAdoption = !!(await latestState(scope, row.id)).intent } catch { /* Pre-candidate tasks can only be closed. */ }
    return {...row, canResumeAdoption}
  }))
}
export async function closeShortNovelTaskV1(scope: WorkspaceScope, runId: number) {
  const snapshot = await readAgentRunV1(scope, runId)
  if (!snapshot.contract.executionBindings?.some(binding => binding.stepId.startsWith('short:'))) throw new ShortNovelMessageErrorV1('run_closeShortNovelTaskV1_80832a')
  if (!['running', 'paused', 'awaiting_confirmation'].includes(snapshot.projection.state)) throw new ShortNovelMessageErrorV1('run_closeShortNovelTaskV1_b20c55')
  let state: Awaited<ReturnType<typeof latestState>> | null = null
  try { state = await latestState(scope, runId) } catch { /* A failed pre-candidate run has no checkpoint. */ }
  if (state?.intent) throw new ShortNovelMessageErrorV1('run_closeShortNovelTaskV1_ff87e7')
  const inFlight = snapshot.projection.state === 'running' && snapshot.events.some(event => (
    event.type === 'model.requested' && event.generation === snapshot.projection.generation
    && snapshot.projection.steps[event.payload.stepId]?.attempt === event.payload.attempt
    && !snapshot.events.some(response => response.type === 'model.responded' && response.generation === event.generation
      && response.payload.stepId === event.payload.stepId && response.payload.attempt === event.payload.attempt)
  ))
  if (inFlight) throw new ShortNovelMessageErrorV1('run_closeShortNovelTaskV1_17e592')
  return append(scope, snapshot, 'run.cancelled', { reason: 'author-closed-short-task' })
}
export async function resumeShortNovelAdoptionV1(scope: WorkspaceScope, runId: number) {
  const state = await latestState(scope, runId)
  if (!state.intent) throw new ShortNovelMessageErrorV1('run_resumeShortNovelAdoptionV1_f3c65b')
  return adoptShortNovelCandidateV1({ scope, runId })
}
