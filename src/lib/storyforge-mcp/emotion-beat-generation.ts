import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import {
  abandonEmotionBeatRunV1, adoptEmotionBeatCandidateV1, generateEmotionBeatCandidateV1, readEmotionBeatRunV1, readEmotionBeatSourceV1,
  rejectEmotionBeatCandidateV1, EMOTION_BEAT_STEP_ID_V1,
} from '../agent/run/emotion-beat-durable'
import { ExtractionEvidenceStaleError, hashExtractionValueV1 } from '../agent/run/extraction-adoption'
import { resolveRequestConfig } from '../ai/client'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { isAIConfigReady } from '../ai/config-readiness'
import { workPath } from '../home/catalog'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { authorRunCancellationFingerprint, hasAuthorRunCancellation } from './author-run-cancellation'
import { readMcpEmotionBeatStatus, type EmotionBeatReview } from './emotion-beats'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'

export const EMOTION_BEAT_MODEL_CATEGORY = 'emotion.beat'
type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_work_emotion_generate']
type Candidate = McpToolArguments['storyforge_work_emotion_candidate_read']
type Response = McpToolArguments['storyforge_work_emotion_response_read']
type Decide = McpToolArguments['storyforge_work_emotion_decide']
type Abandon = McpToolArguments['storyforge_work_emotion_abandon']
type Decision = Pick<Decide, 'candidateHash' | 'decision'>

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_b39bba792531f05fbd21ed1c', 'The chapter source or native emotion beat run changed. Read its current revision.'))

function asMcpError(error: unknown): never {
  const cause = error instanceof ModelDispatchGuardRejectedV1 ? error.cause : error
  if (cause instanceof ExtractionEvidenceStaleError) throw changed()
  throw cause
}

export async function getMcpEmotionGenerationSource(owner: Owner, chapterId: number) {
  const { source } = await readMcpEmotionBeatStatus(owner, chapterId)
  const native = await readEmotionBeatSourceV1({ scope: owner.scope, chapterId, worldGroupId: source.worldGroupId }).catch(asMcpError)
  return { chapterId, title: source.title, worldGroupId: source.worldGroupId, ...native }
}

export async function previewMcpEmotionGeneration(owner: Owner, input: Generate) {
  const source = await getMcpEmotionGenerationSource(owner, input.chapterId)
  if (source.sourceHash !== input.sourceHash || source.unfinishedRunIds.length) throw changed()
  const config = useAIConfigStore.getState().config
  if (!isAIConfigReady(resolveRequestConfig(config, { category: EMOTION_BEAT_MODEL_CATEGORY, projectId: owner.scope.projectId }).config))
    throw new McpActionError('conflict', new ProjectCopyText('/source_ff9358a4a028dcd83c246796', 'Set an available connection for native emotion beats in StoryForge.'))
  return source
}

export async function generateMcpEmotionBeats(owner: Owner, auth: McpAuthorization, input: Generate,
  approved: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onDurableRun: (runId: number) => Promise<void>) {
  await assertMcpModelUnchanged(approved)
  const source = await previewMcpEmotionGeneration(owner, input)
  const result = await generateEmotionBeatCandidateV1({ scope: owner.scope, chapterId: input.chapterId, worldGroupId: source.worldGroupId,
    aiConfig: useAIConfigStore.getState().config, signal: auth.signal, onDurableRun, authority: { sourceHash: source.sourceHash,
      assertDispatch: async config => {
        await readAuthorizedWorkspace(auth)
        await assertMcpModelUnchanged(approved)
        if (approved?.hash !== await hashMcpModelConfig(config)) throw changed()
      },
    } }).catch(asMcpError)
  return recoverMcpEmotionGeneration(await readAuthorizedWorkspace(auth), result.snapshot.run.id, 'generate')
}

export async function getMcpEmotionRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const native = await readEmotionBeatRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const { snapshot, candidate, chapterId } = native
  const { lastSequence, state, terminalReceiptHash } = snapshot.projection
  if (expectedLastSequence !== undefined && lastSequence !== expectedLastSequence) throw changed()
  const step = snapshot.projection.steps[EMOTION_BEAT_STEP_ID_V1]
  const responses = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response' &&
    event.payload.stepId === EMOTION_BEAT_STEP_ID_V1 ? [event.payload.contentHash] : [])
  const current = await readMcpEmotionBeatStatus(owner, chapterId).catch(error => {
    if (!(error instanceof McpActionError)) throw error
    return undefined
  })
  const card = current?.card
  const sameCard = Boolean(candidate && card && card.chapterTitle === candidate.chapterTitle && card.overallArc === candidate.overallArc &&
    card.beats === JSON.stringify(candidate.beats) && card.source === 'ai')
  const summary = { runId, chapterId, title: current?.source.title ?? candidate?.chapterTitle ?? owner.work.title,
    path: current?.summary.path ?? workPath(owner, 'chapters-list'), runState: state, lastSequence, responses, receiptHash: terminalReceiptHash ?? null,
    confirmation: step?.confirmation ?? null, candidateHash: candidate?.candidateHash ?? null,
    candidateReady: Boolean(candidate && candidate.candidateHash === step?.candidateHash && step?.status === 'awaiting_confirmation'),
    cardId: card?.id ?? null, currentCardMatches: sameCard, expectedRevision: current?.summary.expectedRevision ?? null }
  return { ...native, current, step, summary }
}

export async function readMcpEmotionCandidate(owner: Owner, input: Candidate) {
  const run = await getMcpEmotionRun(owner, input.runId, input.expectedLastSequence)
  if (!run.candidate || run.candidate.candidateHash !== input.candidateHash || run.step?.candidateHash !== input.candidateHash) throw changed()
  return { ...run, candidate: run.candidate }
}

export async function readMcpEmotionResponse(owner: Owner, input: Response) {
  const { snapshot, summary } = await getMcpEmotionRun(owner, input.runId, input.expectedLastSequence)
  if (!summary.responses.includes(input.responseHash)) throw mcpUnavailable()
  const original = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: input.responseHash })
  const responded = snapshot.events.find(event => event.type === 'model.responded' && event.payload.stepId === EMOTION_BEAT_STEP_ID_V1)
  if (responded?.type === 'model.responded' && responded.payload.outputHash !== await hashExtractionValueV1({ raw: original })) throw changed()
  return { original, summary }
}

export async function previewMcpEmotionDecision(owner: Owner, input: Decide): Promise<EmotionBeatReview> {
  const run = await readMcpEmotionCandidate(owner, input)
  const { candidate, summary } = run
  if (summary.receiptHash || ['cancelled', 'failed'].includes(summary.runState) || run.step?.status === 'stale' ||
    (!summary.candidateReady && (summary.confirmation !== input.decision || (input.decision === 'adopt' && !run.intent)))) throw changed()
  return { title: summary.title, action: input.decision, revision: candidate.candidateHash,
    before: run.current?.card ?? undefined,
    after: input.decision === 'adopt' ? { overallArc: candidate.overallArc, beats: candidate.beats } : undefined }
}

export async function decideMcpEmotionCandidate(owner: Owner, auth: McpAuthorization, input: Decide, operationId: string) {
  await previewMcpEmotionDecision(owner, input)
  const target = { scope: owner.scope, runId: input.runId,
    authority: { candidateHash: input.candidateHash, lastSequence: input.expectedLastSequence,
      assertCommitAuthority: (transaction?: Transaction) => assertWorkspaceCommitAuthority(auth, transaction) } }
  const result = input.decision === 'adopt'
    ? adoptEmotionBeatCandidateV1(target)
    : rejectEmotionBeatCandidateV1({ ...target, operationFingerprint: authorRunCancellationFingerprint(operationId) })
  await result.catch(asMcpError)
  return recoverMcpEmotionGeneration(await readAuthorizedWorkspace(auth), input.runId, 'decide', input, operationId)
}

export async function previewMcpEmotionAbandon(owner: Owner, input: Abandon) {
  const { candidate, summary } = await getMcpEmotionRun(owner, input.runId, input.expectedLastSequence)
  if (candidate || !['paused', 'running'].includes(summary.runState) || summary.confirmation === 'adopt') throw changed()
  return summary
}

export async function abandonMcpEmotionRun(owner: Owner, auth: McpAuthorization, input: Abandon, operationId: string) {
  await previewMcpEmotionAbandon(owner, input)
  await abandonEmotionBeatRunV1({ scope: owner.scope, runId: input.runId, lastSequence: input.expectedLastSequence,
    operationFingerprint: authorRunCancellationFingerprint(operationId),
    assertCommitAuthority: transaction => assertWorkspaceCommitAuthority(auth, transaction) }).catch(asMcpError)
  return recoverMcpEmotionGeneration(await readAuthorizedWorkspace(auth), input.runId, 'abandon', undefined, operationId)
}

export async function recoverMcpEmotionGeneration(owner: Owner, runId: number, action: 'generate' | 'decide' | 'abandon', decision?: Decision, operationId?: string) {
  const { snapshot, summary } = await getMcpEmotionRun(owner, runId)
  if (action === 'generate' && summary.candidateReady) return { state: 'candidate_ready' as const, result: summary }
  if (action === 'decide' && decision?.candidateHash === summary.candidateHash && decision.decision === summary.confirmation) {
    if (decision.decision === 'adopt' && summary.receiptHash && summary.runState === 'completed') return { state: 'committed' as const, result: summary }
    if (decision.decision === 'reject' && summary.runState === 'cancelled' && hasAuthorRunCancellation(snapshot.events, operationId))
      return { state: 'cancelled' as const, result: summary }
  }
  if (action === 'abandon' && summary.runState === 'cancelled' && !summary.confirmation && hasAuthorRunCancellation(snapshot.events, operationId))
    return { state: 'cancelled' as const, result: summary }
  return { state: 'needs_verification' as const, result: summary }
}
