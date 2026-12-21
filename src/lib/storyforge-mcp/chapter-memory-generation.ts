import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useChapterStore } from '../../stores/chapter'
import { adoptChapterMemoryCandidateV1, CHAPTER_MEMORY_CATEGORY, generateChapterMemoryCandidateV1, inspectChapterMemorySourceV1,
  readChapterMemoryCandidateRunV1, stopChapterMemoryCandidateV1 } from '../agent/run/chapter-memory-durable'
import { ExtractionEvidenceStaleError } from '../agent/run/extraction-adoption'
import { canonicalStringify } from '../agent/run/hash'
import { resolveRequestConfig } from '../ai/client'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { isAIConfigReady } from '../ai/config-readiness'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpChapterMemory } from './chapter-memory'
import { assertMcpModelUnchanged, captureMcpModel, hashMcpModelConfig } from './model'
import { chapterFor } from './prose'

export { CHAPTER_MEMORY_CATEGORY }
type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_work_memory_generate']
type Status = McpToolArguments['storyforge_work_memory_run_get']
type CandidateRequest = McpToolArguments['storyforge_work_memory_candidate_read']
type Response = McpToolArguments['storyforge_work_memory_response_read']
type Decide = McpToolArguments['storyforge_work_memory_decide']
type Abandon = McpToolArguments['storyforge_work_memory_abandon']
type CandidateRun = Awaited<ReturnType<typeof readChapterMemoryCandidateRunV1>>
export type ChapterMemoryGenerationConsent = { title: string; action: 'generate' | 'candidate' | 'response' | 'adopt' | 'reject' | 'abandon';
  sourceKeys?: string[]; nextOutlineRead?: boolean; draft?: NonNullable<CandidateRun['candidate']>['memory'] }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_96312135eea74dfe19ac760b', 'The saved chapter memory sources or original candidate changed. Read their current revision.'))

function actionError(error: unknown): never {
  const cause = error instanceof ModelDispatchGuardRejectedV1 ? error.cause : error
  if (cause instanceof ExtractionEvidenceStaleError) throw changed()
  throw cause
}

function withChapterMemoryLock<T>(owner: Owner, chapterId: number, run: () => Promise<T>) {
  return navigator.locks.request(`storyforge:mcp:chapter-memory:${owner.scope.projectId}:${owner.scope.workId}:${chapterId}`,
    { ifAvailable: true }, lock => {
      if (!lock) throw new McpActionError('conflict', new ProjectCopyText('/source_b8ddb21ad7da6ba6873bc3cc', 'An original chapter memory request is still executing.'))
      return run()
    })
}

export async function getMcpChapterMemorySource(owner: Owner, chapterId: number) {
  await chapterFor(owner, chapterId)
  const result = await inspectChapterMemorySourceV1(owner.scope, chapterId).catch(() => { throw changed() })
  return { chapterId, title: result.title, sourceHash: result.sourcesHash, worldGroupId: result.worldGroupId,
    sources: result.sourceKeys, nextOutlineRead: result.nextOutlineRead, unfinishedRunIds: result.unfinishedRunIds }
}

export async function previewMcpChapterMemoryGeneration(owner: Owner, args: Generate) {
  const source = await getMcpChapterMemorySource(owner, args.chapterId)
  if (source.sourceHash !== args.sourceHash || source.unfinishedRunIds.length) throw changed()
  const config = useAIConfigStore.getState().config
  if (!isAIConfigReady(resolveRequestConfig(config, { category: CHAPTER_MEMORY_CATEGORY, projectId: owner.scope.projectId }).config))
    throw new McpActionError('conflict', new ProjectCopyText('/source_c6a5a62b68c40ddc507b4e11', 'Set an available model connection for the current chapter memory.'))
  return { title: source.title, sourceKeys: source.sources, nextOutlineRead: source.nextOutlineRead, action: 'generate' } satisfies ChapterMemoryGenerationConsent
}

export async function generateMcpChapterMemory(owner: Owner, auth: McpAuthorization, args: Generate,
  approved: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRunPrepared: (runId: number) => Promise<void>) {
  return withChapterMemoryLock(owner, args.chapterId, async () => {
    await assertMcpModelUnchanged(approved)
    await previewMcpChapterMemoryGeneration(owner, args)
    const snapshot = await generateChapterMemoryCandidateV1({ scope: owner.scope, chapterId: args.chapterId, sourcesHash: args.sourceHash,
      aiConfig: useAIConfigStore.getState().config, signal: auth.signal, onRunPrepared, assertDispatch: async actual => {
        await readAuthorizedWorkspace(auth)
        await assertMcpModelUnchanged(approved)
        if (await hashMcpModelConfig(actual) !== approved?.hash) throw changed()
      } }).catch(actionError)
    return recoverMcpChapterMemoryRun(await readAuthorizedWorkspace(auth), { ...args, runId: snapshot.run.id }, 'generate')
  })
}

export async function getMcpChapterMemoryRun(owner: Owner, args: Status) {
  const chapter = await chapterFor(owner, args.chapterId)
  const run = await readChapterMemoryCandidateRunV1(owner.scope, args.chapterId, args.runId).catch(() => { throw mcpUnavailable() })
  const { candidate, snapshot, step, responses } = run
  const projected = await readMcpChapterMemory(owner, args.chapterId)
  const current = projected.artifact
  const memory = candidate?.memory
  const summary = { chapterId: args.chapterId, runId: args.runId, title: candidate?.title ?? chapter.title, lastSequence: snapshot.projection.lastSequence,
    runState: snapshot.projection.state, candidateHash: candidate?.candidateHash ?? null, responses, candidateReady: step?.status === 'awaiting_confirmation' && Boolean(candidate),
    confirmation: step?.confirmation ?? null, receiptHash: snapshot.projection.terminalReceiptHash ?? null,
    summaryState: projected.summary.summaryState, handoffState: projected.summary.handoffState,
    currentMemoryMatches: Boolean(memory && current.summary === memory.summary &&
      canonicalStringify(current.continuityHandoff) === canonicalStringify(memory.handoff) &&
      (!memory.planReconciliation || canonicalStringify(current.planReconciliation) === canonicalStringify(memory.planReconciliation))) }
  return { ...run, summary }
}

export async function previewMcpChapterMemoryCandidate(owner: Owner, args: CandidateRequest, action: 'candidate' | Decide['decision']) {
  const run = await getMcpChapterMemoryRun(owner, { chapterId: args.chapterId, runId: args.runId })
  if (args.expectedLastSequence !== run.summary.lastSequence || run.candidate?.candidateHash !== args.candidateHash ||
    (action !== 'candidate' && !run.summary.candidateReady)) throw changed()
  if (action === 'adopt' && (await getMcpChapterMemorySource(owner, args.chapterId)).sourceHash !== run.candidate.sourcesHash) throw changed()
  const review: ChapterMemoryGenerationConsent = { title: run.summary.title, action, draft: run.candidate.memory }
  return { ...run, candidate: run.candidate, review }
}

export async function readMcpChapterMemoryResponse(owner: Owner, args: Response) {
  const run = await getMcpChapterMemoryRun(owner, { chapterId: args.chapterId, runId: args.runId })
  if (args.expectedLastSequence !== run.summary.lastSequence || !run.responses.includes(args.responseHash)) throw changed()
  const original = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: args.responseHash })
  const review: ChapterMemoryGenerationConsent = { title: run.summary.title, action: 'response' }
  return { original, review, summary: run.summary }
}

export async function previewMcpChapterMemoryAbandon(owner: Owner, args: Abandon) {
  const run = await getMcpChapterMemoryRun(owner, { chapterId: args.chapterId, runId: args.runId })
  if (args.expectedLastSequence !== run.summary.lastSequence || run.candidate || !['running', 'paused'].includes(run.summary.runState)) throw changed()
  return { title: run.summary.title, action: 'abandon' } satisfies ChapterMemoryGenerationConsent
}

export async function decideMcpChapterMemory(owner: Owner, auth: McpAuthorization, args: Decide | Abandon) {
  const { chapterId, runId } = args
  const authority = { lastSequence: args.expectedLastSequence, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }
  return withChapterMemoryLock(owner, chapterId, async () => {
    const action = 'decision' in args ? args.decision : 'abandon'
    if ('decision' in args) await previewMcpChapterMemoryCandidate(owner, args, args.decision)
    else await previewMcpChapterMemoryAbandon(owner, args)
    if (action === 'adopt' && 'candidateHash' in args) {
      await adoptChapterMemoryCandidateV1(owner.scope, chapterId, runId, { ...authority, candidateHash: args.candidateHash }).catch(actionError)
      if (useChapterStore.getState().loadedScope?.workId === owner.scope.workId) await useChapterStore.getState().refreshChapter(chapterId)
    } else await stopChapterMemoryCandidateV1(owner.scope, chapterId, runId, { ...authority,
      ...('candidateHash' in args && { candidateHash: args.candidateHash }) }).catch(actionError)
    return recoverMcpChapterMemoryRun(await readAuthorizedWorkspace(auth), { chapterId, runId }, action)
  })
}

export async function recoverMcpChapterMemoryRun(owner: Owner, args: Status, intent: 'generate' | 'adopt' | 'reject' | 'abandon') {
  const { summary } = await getMcpChapterMemoryRun(owner, args)
  if (intent === 'generate' && summary.candidateReady) return { state: 'candidate_ready' as const, result: summary }
  if (intent === 'adopt' && summary.confirmation === 'adopt' && summary.receiptHash) return { state: 'committed' as const, result: summary }
  if (summary.runState === 'cancelled' && (intent === 'abandon' || (intent === 'reject' && summary.confirmation === 'reject')))
    return { state: 'cancelled' as const, result: summary }
  return { state: 'needs_verification' as const, result: summary }
}
