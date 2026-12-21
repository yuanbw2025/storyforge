import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readLatestVerifiedAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { parseAvgAuthoringSettingsV1 } from '../avg/authoring-contract'
import { consultAvgV1 } from '../avg/consultation'
import type { AvgConversationTurnV1 } from '../avg/draft-service'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpAvgDraft } from './avg-authoring'
import { assertMcpActualModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'

type Owner = WorkspaceOwnershipResolution
type Inspect = McpToolArguments['storyforge_avg_authoring_consult_get']
type Read = McpToolArguments['storyforge_avg_authoring_consult_read']
type Adopt = McpToolArguments['storyforge_avg_authoring_consult_adopt']
type Generate = McpToolArguments['storyforge_avg_authoring_consult_generate']
export const AVG_CONSULT_CATEGORY = 'authoring.avg-consult'
const step = 'avg:consult'
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_8e02bc3f109392c7e6086bf4', 'Read the current AVG planning draft, conversation and run revision again.'))

export async function avgConversation(owner: Owner, input?: { expectedRevision: string }) {
  const current = await readMcpAvgDraft(owner, input)
  const turns = JSON.parse(current.draft.conversationJson) as AvgConversationTurnV1[]
  if (!Array.isArray(turns) || new Set(turns.map(turn => turn.id)).size !== turns.length) throw mcpUnavailable()
  return { ...current, turns }
}

async function originalRun(owner: Owner, current: Awaited<ReturnType<typeof avgConversation>>, runId: number, sequence?: number) {
  const turn = current.turns.find(entry => entry.runId === runId)
  if (!turn) throw mcpUnavailable()
  const snapshot = await readAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (snapshot.run.productRuntimeSessionId != null || !snapshot.contract.executionBindings?.some(
    binding => binding.stepId === step && binding.skillId === 'avg.consult.v1')) throw mcpUnavailable()
  const { state, lastSequence, terminalReceiptHash } = snapshot.projection
  if (sequence !== undefined && lastSequence !== sequence) throw changed()
  const candidateHash = snapshot.projection.steps[step]?.candidateHash
  const raw = candidateHash ? (await readLatestVerifiedAgentRunCheckpointV1(owner.scope, runId))?.resumePayload as AvgConversationTurnV1 | undefined : undefined
  const candidate = raw?.id === turn.id && raw.runId === runId && raw.settings && await hashCanonicalValue(raw) === candidateHash
    ? { ...raw, settings: parseAvgAuthoringSettingsV1(raw.settings) } : undefined
  const responses = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' &&
    event.payload.stepId === step && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : [])
  return { turn, candidate, summary: { runId, turnId: turn.id, archived: turn.archived === true, runState: state,
    expectedRevision: current.summary.expectedRevision, lastSequence, receiptHash: terminalReceiptHash ?? null,
    candidateHash: candidate ? candidateHash : null, responses } }
}

export async function inspectMcpAvgConsultation(owner: Owner, input: Inspect) {
  const current = await avgConversation(owner)
  if (input.runId !== undefined) return (await originalRun(owner, current, input.runId)).summary
  const offset = input.offset ?? 0
  const turns = current.turns.slice().reverse().slice(offset, offset + 50).map(turn => ({
    turnId: turn.id, runId: turn.runId, createdAt: turn.createdAt, archived: !!turn.archived,
    answered: !!turn.answer, hasSettings: !!turn.settings, failed: !!turn.error,
  }))
  return { ...current.summary, turns, nextOffset: offset + 50 < current.turns.length ? offset + 50 : null }
}

export async function recoverMcpAvgConsultation(owner: Owner, runId: number) {
  const { summary, candidate } = await originalRun(owner, await avgConversation(owner), runId)
  if (candidate && summary.receiptHash) return { state: 'candidate_ready' as const, result: summary }
  if (summary.runState === 'failed') return { state: 'failed' as const, result: summary }
  return { state: 'needs_verification' as const, result: summary }
}

export async function generateMcpAvgConsultation(owner: Owner, auth: McpAuthorization, input: Generate,
  model: McpCapturedModel | undefined, onRunCreated: (id: number) => Promise<void>) {
  const current = await avgConversation(owner, input)
  const config = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_2665ded2d13a3a9d4497ff23', 'Select the AVG planning model in StoryForge first.'))
  const turn = await consultAvgV1({ scope: owner.scope, config, question: input.question, signal: auth.signal, authority: {
    expectedRevision: current.draft.revision, onRunCreated,
    async assertCommit(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
    },
    async assertDispatch(actual, revision, runId) {
      await assertMcpActualModel([model], actual, AVG_CONSULT_CATEGORY)
      const refreshed = await readAuthorizedWorkspace(auth)
      const pending = await avgConversation(refreshed)
      if (pending.draft.revision !== revision || pending.summary.title !== current.summary.title ||
        (await originalRun(refreshed, pending, runId)).summary.runState !== 'running') throw changed()
    },
  } }).catch(error => { throw error instanceof ModelDispatchGuardRejectedV1 ? error.cause : error })
  if (turn.runId == null) throw mcpUnavailable()
  return recoverMcpAvgConsultation(await readAuthorizedWorkspace(auth), turn.runId)
}

export async function reviewMcpAvgChoice(owner: Owner, input: Adopt) {
  const current = await avgConversation(owner, input)
  const { candidate, turn, summary } = await originalRun(owner, current, input.runId, input.expectedLastSequence)
  if (!candidate || turn.archived || !summary.receiptHash || summary.candidateHash !== input.candidateHash) throw changed()
  const latest = current.turns.slice().reverse().find(entry => !entry.archived && entry.settings)
  if (turn.answer && turn.id !== latest?.id) throw changed()
  return { review: { ...current.review, settings: candidate.settings }, settings: candidate.settings }
}

export async function readMcpAvgConsultation(owner: Owner, input: Read) {
  const current = await avgConversation(owner, input)
  const part = input.part
  if (part.kind === 'turn') {
    const turn = current.turns.find(entry => entry.id === part.turnId)
    if (!turn) throw mcpUnavailable()
    // Transport error details can contain a private local endpoint.
    const { error, ...stored } = turn
    return { content: JSON.stringify({ ...stored, failed: !!error }), label: new ProjectCopyText('/source_cc9faeae5a77e655e8ef49a1', '会谈原文'), title: current.summary.title, turnId: turn.id }
  }
  const { candidate, turn, summary } = await originalRun(owner, current, part.runId, part.expectedLastSequence)
  if (part.kind === 'response') {
    if (!summary.responses.includes(part.responseHash)) throw mcpUnavailable()
    const content = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: part.responseHash })
    return { content, label: new ProjectCopyText('/source_8302bccba3978b52e4026c7c', '模型原始回答'), title: current.summary.title, turnId: turn.id }
  }
  if (!candidate || summary.candidateHash !== part.candidateHash) throw changed()
  return { content: JSON.stringify(candidate), label: new ProjectCopyText('/source_0f716bac6d69a4940162d633', '会谈候选方案'), title: current.summary.title, turnId: turn.id }
}
