import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { resolveRequestConfig } from '../ai/client'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { isAIConfigReady } from '../ai/config-readiness'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import {
  abandonForeshadowSuggestionRunV1, adoptForeshadowSuggestionCandidateV1, FORESHADOW_SUGGESTION_STEP_ID_V1,
  generateForeshadowSuggestionCandidateV1, readForeshadowSuggestionRunV1, readForeshadowSuggestionSourceV1,
  rejectForeshadowSuggestionCandidateV1,
} from '../agent/run/foreshadow-suggestions-durable'
import { workPath } from '../home/catalog'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { authorRunCancellationFingerprint, hasAuthorRunCancellation } from './author-run-cancellation'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'

export const FORESHADOW_MODEL_CATEGORY = 'foreshadow.suggest'
type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_work_foreshadow_generate']
type Candidate = McpToolArguments['storyforge_work_foreshadow_candidate_read']
type Response = McpToolArguments['storyforge_work_foreshadow_response_read']
type Decide = McpToolArguments['storyforge_work_foreshadow_candidate_decide']
type Abandon = McpToolArguments['storyforge_work_foreshadow_abandon']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_8cd25e65014e4649136a88d6', 'The native foreshadowing source, run or candidate changed. Read its current revision.'))

export async function getMcpForeshadowSuggestionSource(owner: Owner) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const source = await readForeshadowSuggestionSourceV1({ scope: owner.scope, worldGroupId: null })
  return { title: owner.work.title, ...source }
}

export async function previewMcpForeshadowGeneration(owner: Owner, input: Generate) {
  const source = await getMcpForeshadowSuggestionSource(owner)
  if (input.sourceHash !== source.sourceHash || source.unfinishedRunIds.length > 0) throw changed()
  const config = useAIConfigStore.getState().config
  if (!isAIConfigReady(resolveRequestConfig(config, { category: FORESHADOW_MODEL_CATEGORY, projectId: owner.scope.projectId }).config)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_89a032d66bf0a1375b9f5121', 'Set an available connection for foreshadowing suggestions in StoryForge.'))
  }
  return source
}

export async function generateMcpForeshadowSuggestions(owner: Owner, auth: McpAuthorization, input: Generate,
  approved: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRun: (runId: number) => Promise<void>) {
  await previewMcpForeshadowGeneration(owner, input)
  await assertMcpModelUnchanged(approved)
  const result = await generateForeshadowSuggestionCandidateV1({ scope: owner.scope, worldGroupId: null,
    aiConfig: useAIConfigStore.getState().config, signal: auth.signal, authority: { sourceHash: input.sourceHash,
      assertDispatch: async config => {
        await readAuthorizedWorkspace(auth)
        await assertMcpModelUnchanged(approved)
        if (approved?.hash !== await hashMcpModelConfig(config)) throw changed()
      } },
    onDurableBoundary: async (boundary, snapshot) => { if (boundary === 'model.requested') await onRun(snapshot.run.id) },
  }).catch(error => {
    if (error instanceof ModelDispatchGuardRejectedV1) throw error.cause instanceof McpActionError ? error.cause : changed()
    throw error
  })
  const native = await getMcpForeshadowSuggestionRun(await readAuthorizedWorkspace(auth), result.snapshot.run.id)
  if (!native.candidate || native.candidate.candidateHash !== result.candidate.candidateHash || !native.summary.candidateReady) {
    throw new ProjectCopyError('/source_ed7b97f280a71086d7dbf4c6', 'The original foreshadowing candidate could not be verified.')
  }
  return { state: 'candidate_ready' as const, result: native.summary }
}

export async function getMcpForeshadowSuggestionRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const run = await readForeshadowSuggestionRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const { snapshot, candidate } = run
  if (expectedLastSequence !== undefined && snapshot.projection.lastSequence !== expectedLastSequence) throw changed()
  const step = snapshot.projection.steps[FORESHADOW_SUGGESTION_STEP_ID_V1]
  const responses = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' &&
    event.payload.stepId === FORESHADOW_SUGGESTION_STEP_ID_V1 && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : [])
  const summary = { runId, title: owner.work.title, lastSequence: snapshot.projection.lastSequence, runState: snapshot.projection.state,
    candidateReady: Boolean(candidate && candidate.candidateHash === step?.candidateHash && step?.status === 'awaiting_confirmation'),
    candidateHash: candidate?.candidateHash ?? null, count: candidate?.suggestions.length ?? null, responses,
    receiptHash: snapshot.projection.terminalReceiptHash ?? null, confirmation: step?.confirmation ?? null,
    selectedIndexes: run.selectedIndexes ?? null, written: snapshot.projection.terminalReceiptHash ? run.written ?? null : null,
    path: workPath(owner, 'foreshadow') }
  return { ...run, step, summary }
}

export async function readMcpForeshadowCandidate(owner: Owner, input: Candidate) {
  const run = await getMcpForeshadowSuggestionRun(owner, input.runId, input.expectedLastSequence)
  if (!run.candidate || run.candidate.candidateHash !== input.candidateHash) throw changed()
  return { ...run, candidate: run.candidate }
}

export async function readMcpForeshadowResponse(owner: Owner, input: Response) {
  const run = await getMcpForeshadowSuggestionRun(owner, input.runId, input.expectedLastSequence)
  if (!run.summary.responses.includes(input.responseHash)) throw mcpUnavailable()
  const original = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: input.responseHash })
  if (run.candidate && run.candidate.modelOutputHash !== await hashCanonicalValue({ raw: original })) throw changed()
  return { original, summary: run.summary }
}

export async function previewMcpForeshadowDecision(owner: Owner, input: Decide) {
  const run = await readMcpForeshadowCandidate(owner, input)
  const decision = input.decision
  if (decision.action === 'reject') {
    if (!run.summary.candidateReady || run.selectedIndexes) throw changed()
    return { ...run, selected: [] }
  }
  const indexes = [...decision.selectedIndexes].sort((left, right) => left - right)
  if ((!run.summary.candidateReady && !run.selectedIndexes) || run.step?.status === 'stale' || run.summary.receiptHash) throw changed()
  if (new Set(indexes).size !== indexes.length || indexes.some(index => index >= run.candidate.suggestions.length) ||
    (indexes.length === 0 && run.candidate.suggestions.length > 0) || (run.selectedIndexes && canonicalStringify(indexes) !== canonicalStringify(run.selectedIndexes))) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_57dd05bcd7d3f9242d7cf4fe', 'Select valid candidate rows, or reuse the exact frozen selection when recovering adoption.'))
  }
  return { ...run, selected: indexes.map(index => run.candidate.suggestions[index]) }
}

export async function decideMcpForeshadowSuggestion(owner: Owner, auth: McpAuthorization, input: Decide, operationId: string) {
  await previewMcpForeshadowDecision(owner, input)
  const authority = { candidateHash: input.candidateHash, lastSequence: input.expectedLastSequence,
    assertCommitAuthority: (transaction?: Transaction) => assertWorkspaceCommitAuthority(auth, transaction) }
  if (input.decision.action === 'reject') await rejectForeshadowSuggestionCandidateV1({ scope: owner.scope, runId: input.runId, authority, operationFingerprint: authorRunCancellationFingerprint(operationId) })
  else await adoptForeshadowSuggestionCandidateV1({ scope: owner.scope, runId: input.runId, selectedIndexes: input.decision.selectedIndexes, authority })
  return recoverMcpForeshadowSuggestion(await readAuthorizedWorkspace(auth), input.runId, input.decision.action, operationId)
}

export async function previewMcpForeshadowAbandon(owner: Owner, input: Abandon) {
  const run = await getMcpForeshadowSuggestionRun(owner, input.runId, input.expectedLastSequence)
  if (run.summary.runState !== 'paused' || run.selectedIndexes || run.summary.confirmation === 'adopt') throw changed()
  return run.summary
}

export async function abandonMcpForeshadowSuggestion(owner: Owner, auth: McpAuthorization, input: Abandon, operationId: string) {
  await previewMcpForeshadowAbandon(owner, input)
  await abandonForeshadowSuggestionRunV1({ scope: owner.scope, runId: input.runId, operationFingerprint: authorRunCancellationFingerprint(operationId),
    authority: { lastSequence: input.expectedLastSequence, assertCommitAuthority: transaction => assertWorkspaceCommitAuthority(auth, transaction) } })
  return recoverMcpForeshadowSuggestion(await readAuthorizedWorkspace(auth), input.runId, 'abandon', operationId)
}

export async function recoverMcpForeshadowSuggestion(owner: Owner, runId: number, action: 'generate' | 'adopt' | 'reject' | 'abandon', operationId: string) {
  const { snapshot, summary } = await getMcpForeshadowSuggestionRun(owner, runId)
  if (action === 'adopt' && summary.runState === 'completed' && summary.receiptHash && summary.confirmation === 'adopt')
    return { state: 'committed' as const, result: summary }
  if (summary.runState === 'cancelled' && (action === 'abandon' || (action === 'reject' && summary.confirmation === 'reject'))
    && hasAuthorRunCancellation(snapshot.events, operationId)) return { state: 'cancelled' as const, result: summary }
  if (action === 'generate' && summary.candidateReady) return { state: 'candidate_ready' as const, result: summary }
  return { state: 'needs_verification' as const, result: summary }
}
