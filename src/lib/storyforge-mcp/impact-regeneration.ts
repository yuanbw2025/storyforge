import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { readAgentRunV1 } from '../agent/run/event-store'
import { readImpactDownstreamScheduleV1 } from '../agent/run/impact-downstream-schedule'
import {
  adoptImpactOutlineRegenerationCandidateV1, generateImpactOutlineRegenerationCandidateV1, IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
  readImpactOutlineRegenerationRunV1, readImpactOutlineRegenerationSourceV1, rejectImpactOutlineRegenerationCandidateV1,
} from '../agent/run/impact-outline-regeneration-durable'
import { readCurrentImpactPostCorrectionReplanV1 } from '../agent/run/impact-post-correction-replan-durable'
import type { ImpactRegenerationAuthorityV1 } from '../agent/run/impact-regeneration-authority'
import {
  adoptImpactStoryTimelineRegenerationCandidateV1, generateImpactStoryTimelineRegenerationCandidateV1, IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
  readImpactStoryTimelineRegenerationRunV1, readImpactStoryTimelineRegenerationSourceV1, rejectImpactStoryTimelineRegenerationCandidateV1,
} from '../agent/run/impact-story-timeline-regeneration-durable'
import { workPath } from '../home/catalog'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import { chapterFor } from './prose'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Source = McpToolArguments['storyforge_work_impact_regeneration_source']
type Start = McpToolArguments['storyforge_work_impact_regeneration_start']
type Status = McpToolArguments['storyforge_work_impact_regeneration_status']
type Read = McpToolArguments['storyforge_work_impact_regeneration_read']
type Decide = McpToolArguments['storyforge_work_impact_regeneration_decide']
type Mode = 'outline' | 'timeline'
type Model = Awaited<ReturnType<typeof captureMcpModel>>
type Run = Awaited<ReturnType<typeof readImpactRun>>
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_cea26a88dbff5a537dcc3792', 'The original impact schedule, source, or candidate revision changed.'))

export interface McpImpactRegenerationReview {
  action: 'start' | Read['part']['kind'] | Decide['decision']
  title: string
  mode: Mode
  itemId?: string
  before?: object
  after?: object
  artifactHash?: string
}

async function readSource(owner: Owner, input: Source) {
  const chapter = await chapterFor(owner, input.chapterId)
  const { scope } = owner
  const replan = await readCurrentImpactPostCorrectionReplanV1({ scope, chapterId: input.chapterId })
  if (!replan) return { available: false as const, title: chapter.title }
  const schedule = await readImpactDownstreamScheduleV1({ scope, expectedReplan: replan })
  const items = schedule.items.filter(item => item.executor === 'outline-regeneration' || item.executor === 'story-timeline-regeneration')
  const summary = { sourceChapterId: input.chapterId, title: chapter.title, parentRunId: replan.snapshot.run.id,
    planHash: schedule.planHash, scheduleHash: schedule.scheduleHash, items, path: workPath(owner, 'chapters-list') + '&chapter=' + chapter.outlineNodeId }
  if (!input.itemId) return { available: true as const, summary, replan }
  const item = items.find(entry => entry.itemId === input.itemId)
  if (!item) throw mcpUnavailable()
  const mode: Mode = item.executor === 'outline-regeneration' ? 'outline' : 'timeline'
  if (item.status !== 'ready') return { available: true as const, summary: { ...summary, target: item, mode }, replan }
  const nativeInput = { scope, expectedReplan: replan, itemId: input.itemId }
  const result = await (mode === 'outline' ? readImpactOutlineRegenerationSourceV1(nativeInput)
    : readImpactStoryTimelineRegenerationSourceV1(nativeInput)).catch(() => { throw changed() })
  return { available: true as const, summary: { ...summary, target: item, mode, targetBaseline: result.prepared.targetBaseline,
    expectedRevision: result.sourceRevision, dependencyHash: result.readiness.proofHash }, replan, mode, native: result }
}

export async function describeMcpImpactRegenerationSource(owner: Owner, input: Source) {
  const source = await readSource(owner, input)
  return source.available ? source.summary : source
}

export async function prepareMcpImpactRegenerationStart(owner: Owner, input: Start) {
  const source = await readSource(owner, input)
  if (!source.available || !source.native || source.native.sourceRevision !== input.expectedRevision) throw changed()
  const review: McpImpactRegenerationReview = { action: 'start', mode: source.mode, title: source.summary.title, itemId: input.itemId,
    before: source.native.prepared.targetBaseline }
  return { replan: source.replan, mode: source.mode, review,
    modelCategory: source.mode === 'outline' ? 'outline.impact-regenerate' : 'story.timeline' }
}

async function readImpactRun(owner: Owner, input: Status) {
  const chapter = await chapterFor(owner, input.chapterId)
  const { scope } = owner
  const seed = await readAgentRunV1(scope, input.runId).catch(() => { throw mcpUnavailable() })
  const base = { scope, sourceChapterId: input.chapterId, runId: input.runId }
  if (seed.contract.executionBindings?.some(binding => binding.stepId === IMPACT_OUTLINE_REGENERATION_STEP_ID_V1)) {
    const native = await readImpactOutlineRegenerationRunV1(base).catch(() => { throw mcpUnavailable() })
    return { ...native, title: chapter.title, mode: 'outline' as const }
  }
  if (seed.contract.executionBindings?.some(binding => binding.stepId === IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1)) {
    const native = await readImpactStoryTimelineRegenerationRunV1(base).catch(() => { throw mcpUnavailable() })
    return { ...native, title: chapter.title, mode: 'timeline' as const }
  }
  throw mcpUnavailable()
}

function responses({ snapshot }: Run) {
  return snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response'
    ? [{ hash: event.payload.contentHash, attempt: event.payload.attempt }] : [])
}

function summaryFor(run: Run) {
  const { snapshot, candidate } = run
  return { runId: snapshot.run.id, mode: run.mode, title: run.title, state: snapshot.projection.state,
    lastSequence: snapshot.projection.lastSequence, receiptHash: snapshot.projection.terminalReceiptHash ?? null,
    recovering: run.recovering, liveStateMatches: run.liveStateMatches, responses: responses(run),
    candidate: candidate ? { hash: candidate.candidateHash, itemId: candidate.item.id, target: candidate.targetBaseline.id } : null }
}

export async function describeMcpImpactRegenerationRun(owner: Owner, input: Status) {
  return summaryFor(await readImpactRun(owner, input))
}

function reviewFor(run: Run, action: McpImpactRegenerationReview['action']): McpImpactRegenerationReview {
  return { action, title: run.title, mode: run.mode, itemId: run.candidate?.item.id, before: run.candidate?.targetBaseline,
    after: run.candidate?.result }
}

export async function prepareMcpImpactRegenerationRead(owner: Owner, input: Read) {
  const run = await readImpactRun(owner, input)
  if (run.snapshot.projection.lastSequence !== input.expectedLastSequence) throw changed()
  const { part } = input
  if (part.kind === 'candidate') {
    if (!run.candidate || run.candidate.candidateHash !== part.candidateHash) throw changed()
    return { review: reviewFor(run, part.kind), content: JSON.stringify(run.candidate), mimeType: 'application/json' }
  }
  if (!responses(run).some(response => response.hash === part.artifactHash)) throw mcpUnavailable()
  const original = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: part.artifactHash })
  const { raw, version } = JSON.parse(original) as { raw?: unknown; version?: unknown }
  if (version !== 'creation-model-response-v1' || typeof raw !== 'string') throw mcpUnavailable()
  return { review: { ...reviewFor(run, part.kind), artifactHash: part.artifactHash }, content: raw, mimeType: 'text/plain;charset=utf-8' }
}

export async function prepareMcpImpactRegenerationDecision(owner: Owner, input: Decide) {
  const run = await readImpactRun(owner, input)
  const { projection } = run.snapshot
  if (projection.lastSequence !== input.expectedLastSequence || input.candidateHash !== run.candidate?.candidateHash) throw changed()
  const rejected = run.snapshot.events.some(event => event.type === 'confirmation.recorded' && event.payload.decision === 'reject'
    && event.payload.candidateHash === input.candidateHash)
  if (input.decision === 'resume-adoption') {
    if (!run.recovering || !['awaiting_confirmation', 'running', 'verifying'].includes(projection.state)) throw changed()
  } else if (run.recovering || (rejected && input.decision !== 'reject') || !['awaiting_confirmation', 'running'].includes(projection.state)) throw changed()
  return { run, review: reviewFor(run, input.decision) }
}

function decisionAuthority(auth: McpAuthorization): ImpactRegenerationAuthorityV1 {
  return { signal: auth.signal, async assertCommitAuthority(transaction) {
    if (transaction) guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
  } }
}

export async function recoverMcpImpactRegeneration(owner: Owner, input: Status, decision?: Decide['decision']): Promise<McpResult> {
  const run = await readImpactRun(owner, input)
  const result = summaryFor(run)
  if (!decision && run.candidate && result.state === 'awaiting_confirmation') return { state: 'candidate_ready', result }
  if (decision && decision !== 'reject' && result.receiptHash && result.state === 'completed') return { state: 'committed', result }
  if (result.state === 'cancelled') {
    const rejected = run.snapshot.events.some(event => event.type === 'confirmation.recorded' && event.payload.decision === 'reject'
      && event.payload.candidateHash === run.candidate?.candidateHash)
    return { state: decision === 'reject' ? (rejected ? 'completed' : 'needs_verification') : 'cancelled', result }
  }
  if (result.state === 'failed') return { state: 'failed', result }
  return { state: 'needs_verification', result }
}

export async function startMcpImpactRegeneration(owner: Owner, auth: McpAuthorization, input: Start, model: Model | undefined,
  onRunPrepared: (runId: number) => Promise<void>): Promise<McpResult> {
  const { scope } = owner
  return navigator.locks.request(`storyforge:impact-regeneration:${scope.projectId}:${scope.workId}:${input.chapterId}`, { ifAvailable: true }, async lock => {
    if (!lock) throw changed()
    const { replan, mode } = await prepareMcpImpactRegenerationStart(owner, input)
    await assertMcpModelUnchanged(model)
    const authority: ImpactRegenerationAuthorityV1 = { ...decisionAuthority(auth), sourceRevision: input.expectedRevision,
      onRunPrepared: snapshot => onRunPrepared(snapshot.run.id), async assertMayDispatch() {
        await assertWorkspaceCommitAuthority(auth)
        await assertMcpModelUnchanged(model)
      } }
    const request = { scope, expectedReplan: replan, itemId: input.itemId, aiConfig: useAIConfigStore.getState().config, authority }
    const result = mode === 'outline' ? await generateImpactOutlineRegenerationCandidateV1(request)
      : await generateImpactStoryTimelineRegenerationCandidateV1(request)
    await assertWorkspaceCommitAuthority(auth)
    return recoverMcpImpactRegeneration(owner, { chapterId: input.chapterId, runId: result.snapshot.run.id })
  })
}

export async function decideMcpImpactRegeneration(owner: Owner, auth: McpAuthorization, input: Decide): Promise<McpResult> {
  const { run } = await prepareMcpImpactRegenerationDecision(owner, input)
  const authority: ImpactRegenerationAuthorityV1 = { ...decisionAuthority(auth), reviewed: {
    candidateHash: input.candidateHash, expectedLastSequence: input.expectedLastSequence,
  } }
  const request = { scope: owner.scope, runId: input.runId, authority }
  if (run.mode === 'outline') {
    if (input.decision === 'reject') await rejectImpactOutlineRegenerationCandidateV1(request)
    else await adoptImpactOutlineRegenerationCandidateV1(request)
  } else {
    if (input.decision === 'reject') await rejectImpactStoryTimelineRegenerationCandidateV1(request)
    else await adoptImpactStoryTimelineRegenerationCandidateV1(request)
  }
  await assertWorkspaceCommitAuthority(auth)
  return recoverMcpImpactRegeneration(owner, input, input.decision)
}
