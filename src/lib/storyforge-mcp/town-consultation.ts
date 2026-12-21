import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { readLatestVerifiedAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import { appendAgentRunEventV1, readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { resolveRequestConfig } from '../ai/client'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { isAIConfigReady } from '../ai/config-readiness'
import { parseAiTownSettings, settingsFromAiTownDraft } from '../ai-town/authoring-contract'
import { archiveAiTownConversationV1, saveAiTownDraft, type AiTownConversationTurnV1 } from '../ai-town/authoring-service'
import { AI_TOWN_CONSULT_MODEL_CATEGORY_V1, AI_TOWN_CONSULT_STEP_V1, consultAiTownV1 } from '../ai-town/consultation'
import { db } from '../db/schema'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { prepareMcpTownDraftCommit, readCommittedMcpTownDraft, readMcpTownDraft } from './town-authoring'

type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_town_authoring_consult_generate']
type Candidate = McpToolArguments['storyforge_town_authoring_consult_candidate_read']
type Response = McpToolArguments['storyforge_town_authoring_consult_response_read']
type Adopt = McpToolArguments['storyforge_town_authoring_consult_adopt']
type End = McpToolArguments['storyforge_town_authoring_consult_end']
type History = McpToolArguments['storyforge_town_authoring_consult_history']
type Archive = McpToolArguments['storyforge_town_authoring_consult_archive']

const skillId = 'ai-town.consult.v1'
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_04ba447226fedfcaa7310925', 'Read the current native authoring draft and original conversation run before proceeding.'))

function parseTurns(conversationJson: string) {
  const turns: unknown = JSON.parse(conversationJson)
  if (!Array.isArray(turns)) throw mcpUnavailable()
  return turns as AiTownConversationTurnV1[]
}

async function assertNoUnresolvedConsult(owner: Owner, turns: AiTownConversationTurnV1[], ownRunId?: number) {
  const runIds = turns.flatMap(turn => turn.runId != null && turn.runId !== ownRunId ? [turn.runId] : [])
  for (const row of await db.agentRuns.bulkGet(runIds)) {
    if (row?.id == null || row.projectId !== owner.scope.projectId || row.workId !== owner.scope.workId ||
      !['planned', 'running', 'paused', 'awaiting_confirmation', 'verifying'].includes(row.status) || !row.contractJson.includes(skillId)) continue
    const snapshot = await readAgentRunV1(owner.scope, row.id).catch(() => { throw mcpUnavailable() })
    if (snapshot.contract.executionBindings?.some(binding => binding.skillId === skillId)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_3ee369ce62f406e1823cf1b9', 'The original AI town authoring conversation is still in progress or unresolved.'))
    }
  }
}

export async function previewMcpTownConsult(owner: Owner, input: Generate) {
  const current = await readMcpTownDraft(owner, input)
  await assertNoUnresolvedConsult(owner, parseTurns(current.draft.conversationJson))
  const config = useAIConfigStore.getState().config
  if (!isAIConfigReady(resolveRequestConfig(config, { category: AI_TOWN_CONSULT_MODEL_CATEGORY_V1, projectId: owner.scope.projectId }).config)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_20ca3531d4a7267388f02a6b', 'Set a usable AI town authoring model in StoryForge.'))
  }
  return { current, config, review: { ...current.review, note: input.question } }
}

async function consultRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  const current = await readMcpTownDraft(owner)
  const snapshot = await readAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (!snapshot.contract.executionBindings?.some(binding => binding.stepId === AI_TOWN_CONSULT_STEP_V1 && binding.skillId === skillId)
    || snapshot.run.productRuntimeSessionId != null) throw mcpUnavailable()
  const { state, lastSequence, terminalReceiptHash } = snapshot.projection
  if (expectedLastSequence !== undefined && expectedLastSequence !== lastSequence) throw changed()
  const turn = parseTurns(current.draft.conversationJson).find(row => row.runId === runId)
  const candidateHash = snapshot.projection.steps[AI_TOWN_CONSULT_STEP_V1]?.candidateHash
  const raw = candidateHash ? (await readLatestVerifiedAgentRunCheckpointV1(owner.scope, runId))?.resumePayload as AiTownConversationTurnV1 | undefined : undefined
  const candidate = turn && raw?.id === turn.id && raw.runId === runId && raw.settings &&
    await hashCanonicalValue(raw) === candidateHash ? { ...raw, settings: parseAiTownSettings(raw.settings) } : undefined
  const responses = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' &&
    event.payload.stepId === AI_TOWN_CONSULT_STEP_V1 && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : [])
  const summary = { runId, runState: state, lastSequence, responses, candidateHash: candidate ? candidateHash : null,
    draftRevision: current.summary.expectedRevision, archived: turn?.archived === true, receiptHash: terminalReceiptHash ?? null }
  return { current, snapshot, candidate, summary }
}

export async function getMcpTownConsult(owner: Owner, runId: number) {
  const { candidate, summary } = await consultRun(owner, runId)
  if (summary.runState === 'cancelled') return { state: 'cancelled' as const, result: summary }
  if (candidate) return { state: 'candidate_ready' as const, result: summary }
  if (summary.runState === 'failed') return { state: 'failed' as const, result: summary }
  return { state: 'needs_verification' as const, result: summary }
}

export async function generateMcpTownConsult(owner: Owner, auth: McpAuthorization, input: Generate,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRun: (id: number) => Promise<void>) {
  const { current, config } = await previewMcpTownConsult(owner, input)
  await assertMcpModelUnchanged(model)
  const turn = await consultAiTownV1({ scope: owner.scope, config, question: input.question, signal: auth.signal, authority: {
    expectedRevision: current.draft.revision, onRunCreated: onRun, assertCommit: transaction => assertWorkspaceCommitAuthority(auth, transaction),
    assertDispatch: async (actual, revision, runId) => {
      await assertMcpModelUnchanged(model)
      if (model?.hash !== await hashMcpModelConfig(actual)) throw changed()
      const refreshed = await readAuthorizedWorkspace(auth)
      const { draft, summary } = await readMcpTownDraft(refreshed)
      const turns = parseTurns(draft.conversationJson)
      if (draft.revision !== revision || summary.title !== current.summary.title || !turns.some(turn => turn.runId === runId)) throw changed()
      await assertNoUnresolvedConsult(refreshed, turns, runId)
      if ((await readAgentRunV1(refreshed.scope, runId)).projection.state !== 'running') throw changed()
    },
  } }).catch(error => { throw error instanceof ModelDispatchGuardRejectedV1 ? error.cause : error })
  if (turn.runId == null) throw new ProjectCopyError('/source_3ea8cdd3989603eba869e48a', 'The original AI town conversation has no native run identity.')
  return getMcpTownConsult(await readAuthorizedWorkspace(auth), turn.runId)
}

export async function readMcpTownConsultCandidate(owner: Owner, input: Candidate | Adopt) {
  const { current, candidate, summary } = await consultRun(owner, input.runId, input.expectedLastSequence)
  if (!candidate || summary.candidateHash !== input.candidateHash) throw changed()
  if ('expectedRevision' in input && (summary.archived || input.expectedRevision !== summary.draftRevision ||
    await hashCanonicalValue(candidate.settings) === await hashCanonicalValue(settingsFromAiTownDraft(current.draft)))) throw changed()
  return { current, candidate, review: { ...current.review, note: candidate.answer, settings: candidate.settings } }
}

export async function readMcpTownConsultResponse(owner: Owner, input: Response) {
  const { current, summary } = await consultRun(owner, input.runId, input.expectedLastSequence)
  if (!summary.responses.includes(input.responseHash)) throw mcpUnavailable()
  const original = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: input.responseHash })
  return { original, review: { ...current.review, note: input.responseHash } }
}

export async function adoptMcpTownConsult(owner: Owner, auth: McpAuthorization, input: Adopt, operationId: string) {
  const { current, candidate } = await readMcpTownConsultCandidate(owner, input)
  const { snapshotId, authority } = await prepareMcpTownDraftCommit(owner, auth, current.summary, operationId, 2,
    { candidate: { runId: input.runId, candidateHash: input.candidateHash } })
  await saveAiTownDraft(owner.scope, current.draft.revision, candidate.settings, current.summary.title,
    { expectedWorkTitle: current.summary.title, authority })
  return readCommittedMcpTownDraft(auth, operationId, snapshotId)
}

export async function previewMcpTownConsultEnd(owner: Owner, input: End) {
  const { current, summary } = await consultRun(owner, input.runId, input.expectedLastSequence)
  if (!['planned', 'running', 'paused'].includes(summary.runState) || summary.candidateHash) throw changed()
  return current.review
}

export async function endMcpTownConsult(owner: Owner, auth: McpAuthorization, input: End) {
  await previewMcpTownConsultEnd(owner, input)
  await appendAgentRunEventV1({ scope: owner.scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence,
    type: 'run.cancelled', payload: { reason: 'author-ended-unresolved-town-consultation' },
    assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  return getMcpTownConsult(await readAuthorizedWorkspace(auth), input.runId)
}

export async function readMcpTownConsultHistory(owner: Owner, input: History) {
  const current = await readMcpTownDraft(owner, input)
  const ordered = parseTurns(current.draft.conversationJson).filter(turn => Boolean(turn.archived) === input.archived)
  const end = input.beforeTurnId ? ordered.findIndex(turn => turn.id === input.beforeTurnId) : ordered.length
  if (end < 0) throw mcpUnavailable()
  const turns = ordered.slice(Math.max(0, end - 20), end)
  return { turns, nextBeforeTurnId: end > turns.length ? turns[0].id : null,
    review: { ...current.review, turnCount: turns.length } }
}

export async function previewMcpTownConsultArchive(owner: Owner, input: Archive) {
  const current = await readMcpTownDraft(owner, input)
  const turns = parseTurns(current.draft.conversationJson).filter(turn => !turn.archived)
  if (!turns.length) throw changed()
  await assertNoUnresolvedConsult(owner, turns)
  return { current, review: { ...current.review, turnCount: turns.length } }
}

export async function archiveMcpTownConsult(owner: Owner, auth: McpAuthorization, input: Archive, operationId: string) {
  const { current } = await previewMcpTownConsultArchive(owner, input)
  const { snapshotId, authority } = await prepareMcpTownDraftCommit(owner, auth, current.summary, operationId, 1)
  await archiveAiTownConversationV1(owner.scope, current.draft.revision, authority)
  return readCommittedMcpTownDraft(auth, operationId, snapshotId)
}
