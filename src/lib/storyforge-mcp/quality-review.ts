import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Table, Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import type { AgentRunSnapshotV1 } from '../agent/run/event-store'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { PROSE_GENERATION_STEP_ID_V1 } from '../agent/run/prose-generation-durable'
import { QUALITY_REVIEW_STEP_V1, readLatestWholeChapterQualityReviewV1, readWholeChapterQualityReviewRunV1,
  runWholeChapterQualityReviewV1, wholeChapterQualityReviewCategoryV1 } from '../agent/run/quality-review-durable'
import { abandonQualityRevisionV1, adoptQualityRevisionV1, prepareQualityRevisionPlanV1, qualityRevisionAbandonReasonV1,
  readLatestQualityRevisionV1, readQualityRevisionRunV1, rejectQualityRevisionV1, runQualityRevisionV1 } from '../agent/run/quality-revision-durable'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { workPath } from '../home/catalog'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { QUALITY_RECHECK_STEP_V1 } from '../prose/quality-revision-evidence'
import { createQualityRevisionCallV1, createWholeChapterQualityCallV1 } from '../prose/quality-transport'
import type { AdoptResult } from '../registry/types'
import type { AIConfig } from '../types'
import type { SnapshotAuthorEditReceiptV1 } from '../types/snapshot'
import { htmlToPlainText } from '../utils/html'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpChapterReviewTarget } from './chapter-review-target'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { chapterFor } from './prose'

type Owner = WorkspaceOwnershipResolution
type Source = McpToolArguments['storyforge_work_quality_source']
type Start = McpToolArguments['storyforge_work_quality_start']
type Get = McpToolArguments['storyforge_work_quality_get']
type Read = McpToolArguments['storyforge_work_quality_read']
type Revise = McpToolArguments['storyforge_work_quality_revise']
type Decide = McpToolArguments['storyforge_work_quality_decide']
type Abandon = McpToolArguments['storyforge_work_quality_abandon']
type Model = Awaited<ReturnType<typeof captureMcpModel>>

const responseVersions: Readonly<Record<string, string>> = {
  [QUALITY_REVIEW_STEP_V1]: 'quality-review-received-v1',
  [PROSE_GENERATION_STEP_ID_V1]: 'quality-revision-received-v1',
  [QUALITY_RECHECK_STEP_V1]: 'quality-recheck-received-v1',
}
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_396717322931b828f7ad0131', 'Read the current chapter, native report or revision again before confirming.'))

export interface McpQualityReviewApproval {
  title: string
  chapterId: number
  mode?: Source['mode']
  action: 'review' | 'revise' | 'report' | 'draft' | 'candidate' | 'response' | 'adopt' | 'reject' | 'abandon'
  worldGroup?: string
  runId?: number
  contentHash?: string
  current?: boolean
  authorRequest?: string
  issueQuotes?: { quote: string; reason: string }[]
  allowedText?: string[]
  protectedQuotes?: string[]
  before?: string
  after?: string
  recheckModel?: Pick<Model, 'provider' | 'model' | 'destination'>
}

async function qualitySource(owner: Owner, input: Source) {
  const target = await readMcpChapterReviewTarget(owner, input.chapterId)
  const { chapter, worldGroupId } = target
  const originalText = htmlToPlainText(chapter.content ?? '')
  const [revision, sourceTextHash] = await Promise.all([
    captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId }), hashCanonicalValue(originalText),
  ])
  const expectedRevision = await hashCanonicalValue({ mode: input.mode, chapter, worldGroupId, vectorHash: revision.vectorHash })
  return { ...target, expectedRevision, sourceTextHash, hasManuscript: Boolean(originalText.trim()) }
}

export { qualitySource as readMcpQualitySourceRevision }

export async function describeMcpQualitySource(owner: Owner, input: Source) {
  const { chapter, worldGroupId, worldGroup, expectedRevision, sourceTextHash, hasManuscript } = await qualitySource(owner, input)
  const report = await readLatestWholeChapterQualityReviewV1({ ...input, scope: owner.scope })
  return { ...input, title: chapter.title, worldGroupId, worldGroup, expectedRevision, sourceTextHash, hasManuscript,
    latest: report ? { runId: report.runId, reportHash: report.report.artifactHash, current: report.current } : null,
    path: workPath(owner, 'chapters-list') + '&chapter=' + chapter.outlineNodeId }
}

export async function previewMcpQualityStart(owner: Owner, input: Start) {
  const source = await qualitySource(owner, input)
  if (!source.hasManuscript) throw new McpActionError('invalid_input', new ProjectCopyText('/source_be97dd10ac0844f68a1cf2a9', 'Save chapter text before requesting a whole-chapter review.'))
  if (source.expectedRevision !== input.expectedRevision) throw changed()
  const review: McpQualityReviewApproval = { action: 'review', chapterId: input.chapterId, title: source.chapter.title, mode: input.mode,
    worldGroup: source.worldGroup, contentHash: source.sourceTextHash, authorRequest: input.authorRequest }
  return { ...source, review, modelCategory: wholeChapterQualityReviewCategoryV1(input.mode) }
}

export async function previewMcpQualityRevision(owner: Owner, input: Revise) {
  const source = await qualitySource(owner, input)
  if (source.expectedRevision !== input.expectedRevision) throw changed()
  const selection = { ...input, scope: owner.scope, outlineNodeId: source.chapter.outlineNodeId, worldGroupId: source.worldGroupId }
  const prepared = await prepareQualityRevisionPlanV1(selection).catch(() => {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a91d9724e2b9e53a03cf3954', 'Use the current native report, a new revision round and valid selections from the saved manuscript.'))
  })
  const { plan } = prepared
  const review: McpQualityReviewApproval = { action: 'revise', chapterId: input.chapterId, title: source.chapter.title, mode: input.mode,
    worldGroup: source.worldGroup, runId: input.reportRunId, contentHash: plan.planHash, authorRequest: plan.authorRequest,
    issueQuotes: prepared.review.report.issues.filter(issue => plan.issueIds.includes(issue.id)).map(({ quote, reason }) => ({ quote, reason })),
    allowedText: plan.allowedSpans.map(span => span.text), protectedQuotes: plan.protectedQuotes }
  return { review, selection, planHash: plan.planHash }
}

function providerResponses(snapshot: AgentRunSnapshotV1) {
  const responses = new Map<string, { stepId: string; attempt: number; responseHash: string }>()
  for (const event of snapshot.events) {
    if (event.type !== 'evidence.artifact.recorded' || event.payload.artifactKind !== 'raw-response') continue
    const { stepId, attempt, contentHash } = event.payload
    if (stepId === undefined || attempt === undefined || !Object.prototype.hasOwnProperty.call(responseVersions, stepId)) continue
    const key = `${stepId}:${attempt}`
    if (!responses.has(key)) responses.set(key, { stepId, attempt, responseHash: contentHash })
  }
  return [...responses.values()]
}

export async function readMcpQualityRun(owner: Owner, input: Get, expectedLastSequence?: number) {
  const chapter = await chapterFor(owner, input.chapterId)
  const nativeInput = { scope: owner.scope, chapterId: input.chapterId, runId: input.runId }
  const native = await (input.kind === 'review' ? readWholeChapterQualityReviewRunV1(nativeInput)
    : readQualityRevisionRunV1(nativeInput).then(snapshot => ({ snapshot, mode: undefined }))).catch(() => { throw mcpUnavailable() })
  const { snapshot, mode } = native
  const { lastSequence, state: runState, terminalReceiptHash, steps } = snapshot.projection
  if (expectedLastSequence != null && lastSequence !== expectedLastSequence) throw changed()
  const report = mode ? await readLatestWholeChapterQualityReviewV1({ ...nativeInput, mode }) : null
  const revision = input.kind === 'revision' ? await readLatestQualityRevisionV1(nativeInput) : null
  const candidateHash = steps[PROSE_GENERATION_STEP_ID_V1]?.candidateHash
  const candidate = revision?.candidate?.durable.candidateHash === candidateHash ? revision?.candidate : null
  const receipt = [...snapshot.events].reverse().find(event => event.type === 'verification.accepted')
  const summary = { chapterId: input.chapterId, runId: input.runId, kind: input.kind, title: chapter.title, mode,
    worldGroupId: snapshot.contract.scope.worldGroupId ?? null, lastSequence, runState,
    receiptHash: terminalReceiptHash ?? receipt?.payload.receiptHash ?? null, current: report?.current ?? revision?.current ?? false,
    reportHash: report?.report.artifactHash ?? null, issueCount: report?.report.issues.length ?? null,
    draftHash: revision?.checkpointHash ?? null, candidateHash: candidate?.durable.candidateHash ?? null,
    reviewRunId: revision?.draft.plan.reportRunId ?? null, protectionError: revision?.protectionError,
    canDecide: Boolean(candidate) && (steps[PROSE_GENERATION_STEP_ID_V1]?.status === 'awaiting_confirmation'
      || (steps[PROSE_GENERATION_STEP_ID_V1]?.status === 'stale' && runState === 'paused')),
    originalResponses: providerResponses(snapshot), path: workPath(owner, 'chapters-list') + '&chapter=' + chapter.outlineNodeId }
  return { summary, snapshot, report, revision, candidate }
}

export async function recoverMcpQualityRun(owner: Owner, input: Get) {
  const { summary } = await readMcpQualityRun(owner, input)
  if (summary.reportHash && summary.receiptHash) return { state: 'completed' as const, result: summary }
  if (summary.canDecide) return { state: 'candidate_ready' as const, result: summary }
  const state = summary.runState === 'cancelled' ? 'cancelled' : summary.runState === 'failed' ? 'failed' : 'needs_verification'
  return { state, result: summary } as const
}

function beforeDispatch(auth: McpAuthorization, input: Start, model: Model | undefined) {
  return async (config: AIConfig) => {
    const current = await readAuthorizedWorkspace(auth)
    if ((await qualitySource(current, input)).expectedRevision !== input.expectedRevision || model?.hash !== await hashMcpModelConfig(config)) throw changed()
    await assertMcpModelUnchanged(model)
    await readAuthorizedWorkspace(auth)
  }
}

export async function startMcpQualityReview(owner: Owner, auth: McpAuthorization, input: Start, model: Model | undefined,
  onRunPrepared: (runId: number) => Promise<void>) {
  const { chapter, worldGroupId } = await previewMcpQualityStart(owner, input)
  await assertMcpModelUnchanged(model)
  const result = await runWholeChapterQualityReviewV1({ ...input, scope: owner.scope, outlineNodeId: chapter.outlineNodeId, worldGroupId,
    signal: auth.signal, onRunPrepared, assertMayPersist: transaction => assertWorkspaceCommitAuthority(auth, transaction),
    call: createWholeChapterQualityCallV1(owner.scope.projectId, input.mode, auth.signal, beforeDispatch(auth, input, model)),
  }).catch(error => { throw error instanceof ModelDispatchGuardRejectedV1 ? error.cause : error })
  return recoverMcpQualityRun(owner, { chapterId: input.chapterId, runId: result.runId, kind: 'review' })
}

export async function startMcpQualityRevision(owner: Owner, auth: McpAuthorization, input: Revise, model: Model | undefined,
  recheckModel: Model | undefined, confirmedPlanHash: string | undefined, onRunPrepared: (runId: number) => Promise<void>) {
  const { selection, planHash } = await previewMcpQualityRevision(owner, input)
  if (planHash !== confirmedPlanHash) throw changed()
  await Promise.all([assertMcpModelUnchanged(model), assertMcpModelUnchanged(recheckModel)])
  const projectId = owner.scope.projectId
  const result = await runQualityRevisionV1({ ...selection, expectedPlanHash: planHash, signal: auth.signal, onRunPrepared,
    assertMayPersist: () => assertWorkspaceCommitAuthority(auth),
    revise: createQualityRevisionCallV1(projectId, 'revision', auth.signal, beforeDispatch(auth, input, model)),
    recheck: createQualityRevisionCallV1(projectId, 'recheck', auth.signal, beforeDispatch(auth, input, recheckModel)),
  }).catch(error => { throw error instanceof ModelDispatchGuardRejectedV1 ? error.cause : error })
  return recoverMcpQualityRun(owner, { chapterId: input.chapterId, runId: result.runId, kind: 'revision' })
}

export async function readMcpQualityAttachment(owner: Owner, input: Read) {
  const { summary, report, revision, candidate } = await readMcpQualityRun(owner, input, input.expectedLastSequence)
  const { kind, contentHash } = input.part
  let content: string
  switch (kind) {
    case 'report':
      if (!report || summary.reportHash !== contentHash) throw changed()
      content = JSON.stringify(report.report, null, 2)
      break
    case 'draft':
      if (!revision || summary.draftHash !== contentHash) throw changed()
      content = JSON.stringify(revision.draft, null, 2)
      break
    case 'candidate':
      if (!candidate || summary.candidateHash !== contentHash) throw changed()
      content = JSON.stringify(candidate, null, 2)
      break
    case 'response': {
      const artifact = summary.originalResponses.find(response => response.responseHash === contentHash)
      if (!artifact) throw mcpUnavailable()
      const stored = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash })
      const envelope = JSON.parse(stored) as { version?: string; raw?: unknown }
      if (envelope.version !== responseVersions[artifact.stepId] || typeof envelope.raw !== 'string') throw mcpUnavailable()
      content = envelope.raw
      break
    }
  }
  const review: McpQualityReviewApproval = { action: kind, chapterId: input.chapterId, title: summary.title, mode: summary.mode,
    runId: input.runId, contentHash, current: summary.current }
  const raw = kind === 'response'
  return { review, content, type: raw ? 'text/plain;charset=utf-8' : 'application/json',
    filename: `storyforge-chapter-${input.kind}-${kind}-${input.runId}.${raw ? 'txt' : 'json'}` }
}

export async function previewMcpQualityDecision(owner: Owner, input: Decide) {
  const native = await readMcpQualityRun(owner, { ...input, kind: 'revision' }, input.expectedLastSequence)
  const { summary, revision, candidate } = native
  if (!summary.canDecide || !candidate || !revision || summary.candidateHash !== input.candidateHash || (input.decision === 'adopt' && !summary.current)) throw changed()
  const review: McpQualityReviewApproval = { action: input.decision, chapterId: input.chapterId, title: summary.title, runId: input.runId,
    contentHash: input.candidateHash, current: summary.current, before: htmlToPlainText(revision.draft.sourceHtml), after: revision.draft.outputText,
    protectedQuotes: revision.draft.plan.protectedQuotes }
  return { review, candidate }
}

export async function recoverMcpQualityDecision(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const decision = proof?.receipt.proseDecision
  if (!proof || !decision) return undefined
  const { summary } = await readMcpQualityRun(owner, { chapterId: decision.chapterId, runId: decision.runId, kind: 'revision' })
  if (summary.candidateHash !== decision.candidateHash) return undefined
  const result = { ...decision, snapshotId: proof.snapshotId, chapterPath: summary.path }
  if (decision.decision === 'adopt' && decision.receiptHash && summary.receiptHash === decision.receiptHash && summary.runState === 'completed') {
    return { state: 'committed' as const, result }
  }
  if (decision.decision === 'reject' && summary.runState === 'cancelled') return { state: 'cancelled' as const, result }
  return undefined
}

type QualityDecisionReceipt = NonNullable<SnapshotAuthorEditReceiptV1['proseDecision']>

interface McpQualityDecisionProjection {
  tables: readonly Table[]
  record(decision: QualityDecisionReceipt, transaction: Transaction, adopted?: AdoptResult): Promise<{
    postStateHash: string
    nodeCandidateChange: NonNullable<SnapshotAuthorEditReceiptV1['nodeCandidateChange']>
  }>
}

export async function decideMcpQualityRevision(owner: Owner, auth: McpAuthorization, input: Decide, operationId: string, projection?: McpQualityDecisionProjection) {
  const { candidate } = await previewMcpQualityDecision(owner, input)
  const assertCommitAuthority = (transaction?: Transaction) => assertWorkspaceCommitAuthority(auth, transaction)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_e62a6e257fe5fc1ed9127266'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const recordDecision = async (receiptHash: string | null, transaction: Transaction, adopted?: AdoptResult) => {
    const decision = { chapterId: input.chapterId, runId: input.runId, candidateHash: input.candidateHash, decision: input.decision, receiptHash }
    const nodeProjection = await projection?.record(decision, transaction, adopted)
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
      operationId, changedRecords: Number(Boolean(receiptHash)) + Number(Boolean(nodeProjection)), changeCount: 1,
      postStateHash: hashCanonicalValueInTransactionV1(decision), proseDecision: decision, ...nodeProjection,
    }, transaction)
  }
  if (input.decision === 'adopt') await adoptQualityRevisionV1({ scope: owner.scope, candidate, authority: { operationId, assertCommitAuthority, tables: projection?.tables,
    recordDecision: (result, transaction) => recordDecision(result.receiptHash, transaction, result.adopted) } })
  else await rejectQualityRevisionV1({ scope: owner.scope, candidate, authority: { assertCommitAuthority, tables: projection?.tables,
    recordDecision: (_, transaction) => recordDecision(null, transaction) } })
  const outcome = await recoverMcpQualityDecision(owner, operationId)
  if (!outcome) throw new ProjectCopyError('/source_1a1ca963e3a1d3d7f8f3939a', 'The original revision decision could not be verified.')
  return outcome
}

export async function previewMcpQualityAbandon(owner: Owner, input: Abandon) {
  const { summary } = await readMcpQualityRun(owner, { ...input, kind: 'revision' }, input.expectedLastSequence)
  if (summary.canDecide || ['completed', 'cancelled', 'failed'].includes(summary.runState)) throw changed()
  const review: McpQualityReviewApproval = { action: 'abandon', chapterId: input.chapterId, title: summary.title, runId: input.runId,
    contentHash: summary.draftHash ?? undefined }
  return { review }
}

export async function recoverMcpQualityAbandon(owner: Owner, input: Pick<Abandon, 'chapterId' | 'runId'>, operationId: string) {
  const { snapshot, summary } = await readMcpQualityRun(owner, { ...input, kind: 'revision' })
  return snapshot.events.some(event => event.type === 'run.cancelled' && event.payload.reason === qualityRevisionAbandonReasonV1(operationId))
    ? { state: 'cancelled' as const, result: summary } : undefined
}

export async function abandonMcpQualityRevision(owner: Owner, auth: McpAuthorization, input: Abandon, operationId: string) {
  await previewMcpQualityAbandon(owner, input)
  await abandonQualityRevisionV1({ ...input, scope: owner.scope, operationId,
    assertCommitAuthority: transaction => assertWorkspaceCommitAuthority(auth, transaction) })
  const result = await recoverMcpQualityAbandon(owner, input, operationId)
  if (!result) throw new ProjectCopyError('/source_0d76250c0a14be2700e39dde', 'The original interrupted revision did not terminate.')
  return result
}
