import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import {
  abandonStoryTimelineExtractionV1, adoptStoryTimelineExtractionCandidateV1, generateStoryTimelineExtractionCandidateV1,
  readStoryTimelineExtractionRunV1, readStoryTimelineExtractionSourceV1, resumeStoryTimelineExtractionCandidateV1,
  STORY_TIMELINE_EXTRACTION_STEP_ID_V1,
} from '../agent/run/story-timeline-extraction-durable'
import { ExtractionEvidenceStaleError } from '../agent/run/extraction-adoption'
import { canonicalStringify } from '../agent/run/hash'
import { resolveRequestConfig } from '../ai/client'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { isAIConfigReady } from '../ai/config-readiness'
import { workPath } from '../home/catalog'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import type { AIConfig } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { authorRunCancellationFingerprint, hasAuthorRunCancellation } from './author-run-cancellation'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'

export const STORY_TIMELINE_MODEL_CATEGORY = 'story.timeline'
type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_work_story_timeline_generate']
type Resume = McpToolArguments['storyforge_work_story_timeline_resume']
type Candidate = McpToolArguments['storyforge_work_story_timeline_candidate_read']
type Response = McpToolArguments['storyforge_work_story_timeline_response_read']
type Adopt = McpToolArguments['storyforge_work_story_timeline_adopt']
type Abandon = McpToolArguments['storyforge_work_story_timeline_abandon']
type Selection = Pick<Adopt, 'candidateHash' | 'selectedIndexes'>
export type StoryTimelineExtractionReview = {
  title: string
  action: 'generate' | 'resume' | 'adopt' | 'abandon' | 'candidate' | 'response'
  modelCalls?: number
  chapters?: { id: number; title: string; replaced?: string[] }[]
  rows?: object[]
  revision?: string
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_17c93c2375ac08741917ebf1', 'The saved manuscript, timeline, or native extraction revision changed. Read the current state.'))

function extractionError(error: unknown): never {
  const cause = error instanceof ModelDispatchGuardRejectedV1 ? error.cause : error
  if (cause instanceof ExtractionEvidenceStaleError) throw changed()
  throw cause
}

export async function getMcpStoryTimelineExtractionSource(owner: Owner) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const source = await readStoryTimelineExtractionSourceV1(owner.scope).catch(extractionError)
  return { title: owner.work.title, ...source }
}

export async function getMcpStoryTimelineExtractionRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const run = await readStoryTimelineExtractionRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const { snapshot, candidate } = run
  const { lastSequence, state, terminalReceiptHash } = snapshot.projection
  if (expectedLastSequence !== undefined && expectedLastSequence !== lastSequence) throw changed()
  const step = snapshot.projection.steps[STORY_TIMELINE_EXTRACTION_STEP_ID_V1]
  const responses = [...new Set(snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' &&
    event.payload.stepId === STORY_TIMELINE_EXTRACTION_STEP_ID_V1 && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : []))]
  const summary = { runId, title: owner.work.title, runState: state, lastSequence, responses,
    receiptHash: terminalReceiptHash ?? null, confirmation: step?.confirmation ?? null,
    candidateHash: candidate?.candidateHash ?? null, count: candidate?.events.length ?? null,
    candidateReady: Boolean(candidate && candidate.candidateHash === step?.candidateHash && step?.status === 'awaiting_confirmation'),
    nextCallIndex: run.nextCallIndex ?? null, totalCalls: run.totalCalls ?? null, canResume: run.canResume,
    selectedIndexes: run.selectedIndexes ?? null, nextChapterIndex: run.nextChapterIndex ?? null,
    written: terminalReceiptHash ? run.selectedIndexes?.length ?? null : null, path: workPath(owner, 'story-timeline') }
  return { ...run, step, summary }
}

export async function previewMcpStoryTimelineExtraction(owner: Owner, input: Generate | Resume): Promise<StoryTimelineExtractionReview> {
  const source = await getMcpStoryTimelineExtractionSource(owner)
  if (source.sourceHash !== input.sourceHash) throw changed()
  const config = useAIConfigStore.getState().config
  if (!isAIConfigReady(resolveRequestConfig(config, { category: STORY_TIMELINE_MODEL_CATEGORY, projectId: owner.scope.projectId }).config)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_4ce5d1bb5a2db51368536d50', 'Set an available connection for story timeline extraction in StoryForge.'))
  }
  if ('runId' in input) {
    const { summary, sourceHash } = await getMcpStoryTimelineExtractionRun(owner, input.runId, input.expectedLastSequence)
    if (!summary.canResume || sourceHash !== input.sourceHash || summary.nextCallIndex === null || summary.totalCalls === null ||
      source.unfinishedRunIds.some(runId => runId < input.runId)) throw changed()
    return { title: source.title, action: 'resume', chapters: source.chapters, modelCalls: summary.totalCalls - summary.nextCallIndex }
  }
  if (source.unfinishedRunIds.length) throw changed()
  return { title: source.title, action: 'generate', chapters: source.chapters, modelCalls: source.callCount }
}

export async function extractMcpStoryTimeline(owner: Owner, auth: McpAuthorization, input: Generate | Resume,
  approved: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRun: (runId: number) => Promise<void>) {
  await previewMcpStoryTimelineExtraction(owner, input)
  await assertMcpModelUnchanged(approved)
  const authority = { sourceHash: input.sourceHash, assertDispatch: async (config: AIConfig) => {
    await readAuthorizedWorkspace(auth)
    await assertMcpModelUnchanged(approved)
    if (approved?.hash !== await hashMcpModelConfig(config)) throw changed()
  } }
  const common = { scope: owner.scope, aiConfig: useAIConfigStore.getState().config, signal: auth.signal }
  const run = 'runId' in input
    ? await resumeStoryTimelineExtractionCandidateV1({ ...common, runId: input.runId,
      authority: { ...authority, lastSequence: input.expectedLastSequence } }).catch(extractionError)
    : await generateStoryTimelineExtractionCandidateV1({ ...common, authority,
      onDurableBoundary: async (boundary, snapshot) => { if (boundary === 'plan.checkpoint') await onRun(snapshot.run.id) },
    }).catch(extractionError)
  return recoverMcpStoryTimelineExtraction(await readAuthorizedWorkspace(auth), run.snapshot.run.id, 'extract')
}

export async function readMcpStoryTimelineCandidate(owner: Owner, input: Candidate) {
  const run = await getMcpStoryTimelineExtractionRun(owner, input.runId, input.expectedLastSequence)
  if (!run.candidate || run.candidate.candidateHash !== input.candidateHash || run.step?.candidateHash !== input.candidateHash) throw changed()
  return { ...run, candidate: run.candidate }
}

export async function readMcpStoryTimelineResponse(owner: Owner, input: Response) {
  const { summary } = await getMcpStoryTimelineExtractionRun(owner, input.runId, input.expectedLastSequence)
  if (!summary.responses.includes(input.responseHash)) throw mcpUnavailable()
  const original = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: input.responseHash })
  return { original, summary }
}

export async function previewMcpStoryTimelineAdoption(owner: Owner, input: Adopt): Promise<StoryTimelineExtractionReview> {
  const { candidate, step, summary } = await readMcpStoryTimelineCandidate(owner, input)
  if ((!summary.candidateReady && (!summary.selectedIndexes || summary.confirmation !== 'adopt')) ||
    step?.status === 'stale' || summary.receiptHash) throw changed()
  const indexes = [...input.selectedIndexes].sort((left, right) => left - right)
  if (new Set(indexes).size !== indexes.length || indexes.some(index => index >= candidate.events.length) ||
    (summary.selectedIndexes && canonicalStringify(indexes) !== canonicalStringify(summary.selectedIndexes))) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_64e0d369b6c00327c4eda46e', 'Select valid story timeline rows or reuse the exact frozen selection during recovery.'))
  }
  const chapterTitles = new Map(candidate.plan.chunks.map(chunk => [chunk.chapterId, chunk.chapterTitle]))
  const chapters = candidate.plan.targetChapterIds.map(id => {
    const title = chapterTitles.get(id)
    if (title === undefined) throw changed()
    return { id, title, replaced: candidate.plan.originalTimeline.filter(row => row.chapterId === id).map(row => row.title) }
  })
  return { title: summary.title, action: 'adopt', chapters, rows: indexes.map(index => candidate.events[index]) }
}

export async function adoptMcpStoryTimelineExtraction(owner: Owner, auth: McpAuthorization, input: Adopt) {
  await previewMcpStoryTimelineAdoption(owner, input)
  await adoptStoryTimelineExtractionCandidateV1({ scope: owner.scope, runId: input.runId, selectedIndexes: input.selectedIndexes,
    authority: { candidateHash: input.candidateHash, lastSequence: input.expectedLastSequence,
      assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) } }).catch(extractionError)
  return recoverMcpStoryTimelineExtraction(await readAuthorizedWorkspace(auth), input.runId, 'adopt', input)
}

export async function previewMcpStoryTimelineAbandon(owner: Owner, input: Abandon) {
  const { summary } = await getMcpStoryTimelineExtractionRun(owner, input.runId, input.expectedLastSequence)
  if (!['running', 'paused', 'awaiting_confirmation'].includes(summary.runState) || summary.confirmation === 'adopt') throw changed()
  return summary
}

export async function abandonMcpStoryTimelineExtraction(owner: Owner, auth: McpAuthorization, input: Abandon, operationId: string) {
  const summary = await previewMcpStoryTimelineAbandon(owner, input)
  await abandonStoryTimelineExtractionV1({ scope: owner.scope, runId: input.runId,
    operationFingerprint: authorRunCancellationFingerprint(operationId),
    authority: { candidateHash: summary.candidateHash ?? undefined, lastSequence: input.expectedLastSequence,
      assertCommitAuthority: transaction => assertWorkspaceCommitAuthority(auth, transaction) } }).catch(extractionError)
  return recoverMcpStoryTimelineExtraction(await readAuthorizedWorkspace(auth), input.runId, 'abandon', undefined, operationId)
}

export async function recoverMcpStoryTimelineExtraction(owner: Owner, runId: number, action: 'extract' | 'adopt' | 'abandon', selection?: Selection, operationId?: string) {
  const { snapshot, summary } = await getMcpStoryTimelineExtractionRun(owner, runId)
  if (action === 'extract' && summary.candidateReady) return { state: 'candidate_ready' as const, result: summary }
  if (action === 'adopt' && selection && summary.candidateHash === selection.candidateHash &&
    canonicalStringify([...selection.selectedIndexes].sort((left, right) => left - right)) === canonicalStringify(summary.selectedIndexes) &&
    summary.runState === 'completed' && summary.receiptHash && summary.confirmation === 'adopt')
    return { state: 'committed' as const, result: summary }
  if (action === 'abandon' && summary.runState === 'cancelled' && hasAuthorRunCancellation(snapshot.events, operationId))
    return { state: 'cancelled' as const, result: summary }
  return { state: 'needs_verification' as const, result: summary }
}
