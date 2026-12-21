import { ProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyError } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import { readInstanceAgentRunV1 } from '../agent/run/event-store'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { readChatActionTerminalReceiptV1 } from '../character-interaction/action-terminal-receipt'
import {
  adoptInteractionRuntimeCandidateV1, cancelInteractionRuntimeRunV1, readInteractionRuntimeCandidateV1, resumeChatNarrativeReviewV1,
} from '../character-interaction/harness'
import { applyChatMessageEditV1 } from '../character-interaction/narrative-edit'
import { updateChatMessageEditDraft } from '../character-interaction/runtime-commands'
import { readChatRuntimeStateAtSequenceV1 } from '../character-interaction/runtime-replay'
import { db } from '../db/schema'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { editChanged, inspectChatMessage, recoverChatMessageChange } from './chat-message'
import { assertDispatchAuthority, assertSaveAuthority, reviewProgress } from './chat-narrative'
import { checkMcpChatSaveHead, readMcpChatPlayer, type ChatPlayerReview } from './chat-player'
import { captureMcpModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Apply = McpToolArguments['storyforge_chat_player_edit_apply']
type Read = McpToolArguments['storyforge_chat_player_edit_run_read']
type Decide = McpToolArguments['storyforge_chat_player_edit_run_decide']
type Model = McpCapturedModel | undefined
const skill = 'character.chat-narrative-action'
const reviewerSkill = 'character.chat-narrative-action-review'
const configure = new ProjectCopyText('/source_5e580b57d26714c2f3e7d811', 'Configure the character edit and review connections in StoryForge.')

async function readRun(owner: Owner, sessionId: number, runId: number) {
  const view = await readMcpChatPlayer(owner, sessionId)
  const snapshot = await readInstanceAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const head = snapshot.contract.scope.runtime
  if (!view.narrative || snapshot.run.productRuntimeSessionId !== sessionId || head?.productRuntimeSessionId !== sessionId ||
    !snapshot.contract.executionBindings?.some(binding => binding.skillId === skill)) throw mcpUnavailable()
  const state = (await readChatRuntimeStateAtSequenceV1(sessionId, head.baseSequence)).interaction
  const draft = state?.chatNarrative?.pendingEdit
  if (!state || !draft || draft.role !== 'character' || draft.requestedSequence !== head.baseSequence ||
    (draft.audienceKeys && !draft.audienceKeys.includes(state.playerKey))) throw mcpUnavailable()
  return { view, snapshot, draft, head, playerKey: state.playerKey }
}

async function readCandidate(owner: Owner, sessionId: number, runId: number, current: Awaited<ReturnType<typeof readRun>>) {
  const { snapshot, candidate } = await readInteractionRuntimeCandidateV1(owner.scope, runId)
  if (candidate.kind !== 'chat-narrative-action-candidate' || candidate.productRuntimeSessionId !== sessionId ||
    snapshot.projection.lastSequence !== current.snapshot.projection.lastSequence || candidate.baseSequence !== current.head.baseSequence ||
    candidate.stateHash !== current.head.stateHash || candidate.participantKey !== current.draft.actorKey ||
    !candidate.action.audienceKeys.includes(current.playerKey)) throw mcpUnavailable()
  return candidate
}

export async function getChatEditRun(owner: Owner, sessionId: number, runId: number): Promise<McpResult> {
  const current = await readRun(owner, sessionId, runId)
  const { snapshot } = current
  const { state: status, lastSequence, terminalReceiptHash } = snapshot.projection
  const summary = { sessionId, runId, status, lastSequence }
  if (status === 'failed' || status === 'cancelled') return { state: status, result: summary }
  const uncertain = { state: 'needs_verification' as const, result: summary }
  if (status === 'completed') {
    await readChatActionTerminalReceiptV1(owner.scope, snapshot)
    const adopted = snapshot.events.find(event => event.type === 'runtime.candidate.adopted')
    const accepted = snapshot.events.find(event => event.type === 'verification.accepted')
    if (!terminalReceiptHash || accepted?.type !== 'verification.accepted' || accepted.payload.receiptHash !== terminalReceiptHash ||
      adopted?.type !== 'runtime.candidate.adopted' || adopted.payload.commandIds.length !== 1) return uncertain
    const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, adopted.payload.commandIds[0]]).first()
    if (event?.projectId !== owner.scope.projectId || event.type !== 'interaction.narrative.action-reviewed.committed' ||
      event.sequence !== adopted.payload.resultingSequence || JSON.parse(event.payloadJson).messageId !== 'message:harness:' + runId) return uncertain
    return { state: 'committed', result: { ...summary, eventSequence: event.sequence, receiptHash: terminalReceiptHash } }
  }
  const candidate = await readCandidate(owner, sessionId, runId, current).catch(() => undefined)
  if (!candidate || status !== 'running') return uncertain
  if (!candidate.review) return { state: 'needs_verification', result: { ...summary, pendingReview: reviewProgress(snapshot) } }
  return { state: 'candidate_ready', result: { ...summary, candidateHash: candidate.candidateHash } }
}

export async function previewChatEdit(owner: Owner, input: Apply) {
  const { view, review } = await inspectChatMessage(owner, input)
  if (input.action.kind !== 'generate') return { view, review }
  const [model, reviewer] = await Promise.all([captureMcpModel('runtime.' + skill, owner.scope.projectId),
    captureMcpModel('runtime.' + reviewerSkill, owner.scope.projectId)])
  review.maxOutputTokens = requireFixedBudgetValueV1(getAgentSkillV1(skill).maxOutputTokens)
  review.narrativeReviewer = { model: reviewer.model, provider: reviewer.provider, destination: reviewer.destination,
    maxOutputTokens: requireFixedBudgetValueV1(getAgentSkillV1(reviewerSkill).maxOutputTokens) }
  return { view, review, model, reviewer }
}

export async function applyChatEdit(owner: Owner, auth: McpAuthorization, input: Apply, commandId: string, approvedHash: string | undefined,
  model: Model, reviewer: Model, bind: (id: number) => Promise<void>): Promise<McpResult> {
  const { session, hash, review } = await inspectChatMessage(owner, input)
  if (hash !== approvedHash) throw editChanged()
  const { sessionId, baseSequence, baseStateHash } = input
  const assertMayCommit = assertSaveAuthority(auth, session)
  await assertMayCommit(session)
  if (input.action.kind === 'cancel') {
    await updateChatMessageEditDraft({ sessionId, commandId, baseSequence, baseStateHash, text: '', cancel: true }, assertMayCommit)
  } else {
    let runId: number | undefined
    const models = [model, reviewer]
    const generate = input.action.kind === 'generate'
    await applyChatMessageEditV1({ scope: owner.scope, sessionId, expectedSequence: baseSequence, text: review.text!,
      aiConfig: generate ? await readMcpConfirmedModelConfig(models, configure) : undefined, signal: auth.signal,
      onRunCreated: async id => { await bind(id); runId = id } },
    { stateHash: baseStateHash, commandId, assertMayCommit, assertModelDispatchAuthority: generate
      ? assertDispatchAuthority(auth, models, sessionId, () => runId, readRun) : undefined })
    if (generate) {
      if (!runId) throw new ProjectCopyError('/source_77786e9149726d5a6cfb09e2', 'No original character edit run is available.')
      return getChatEditRun(await readAuthorizedWorkspace(auth), sessionId, runId)
    }
  }
  const result = await recoverChatMessageChange(await readAuthorizedWorkspace(auth), sessionId, commandId, true)
  if (!result || (input.action.kind === 'cancel' ? !('draftCancelled' in result) :
    !('message' in result) || result.message.text !== review.text)) throw new ProjectCopyError('/source_ca3c6fcb85c64c415025f774', 'The edit result could not be verified.')
  return { state: 'committed', result }
}

export async function previewChatEditRun(owner: Owner, input: Read | Decide) {
  const { sessionId, runId } = input
  const current = await readRun(owner, sessionId, runId)
  const { view, snapshot, draft, head } = current
  const kind = 'action' in input ? input.action.kind : 'read'
  if (snapshot.projection.lastSequence !== input.expectedLastSequence || ['cancelled', 'failed', 'completed'].includes(snapshot.projection.state)) throw editChanged()
  const review: ChatPlayerReview = { action: 'edit-run', scene: view.scene?.title, baseSequence: head.baseSequence, narrativeActor: draft.actorKey,
    narrativeRunId: runId, historyEdit: { kind, hash: head.stateHash, messageId: draft.sourceMessageId } }
  if (kind === 'cancel') {
    if (snapshot.events.some(event => event.type === 'runtime.candidate.adopted')) throw editChanged()
    return { view, review }
  }
  const candidate = await readCandidate(owner, sessionId, runId, current)
  const { session } = await checkMcpChatSaveHead(owner, { sessionId, baseSequence: head.baseSequence, baseStateHash: head.stateHash })
  if (snapshot.projection.state !== 'running') throw editChanged()
  if (kind === 'resume-review') {
    const progress = reviewProgress(snapshot)
    if (candidate.review || progress === 'unknown') throw editChanged()
    const dispatch = progress === 'not_sent'
    if (dispatch) review.maxOutputTokens = requireFixedBudgetValueV1(getAgentSkillV1(reviewerSkill).maxOutputTokens)
    return { view, review, dispatch }
  }
  const hash = 'candidateHash' in input ? input.candidateHash : input.action.kind === 'adopt' ? input.action.candidateHash : undefined
  if (!candidate.review || candidate.candidateHash !== hash) throw editChanged()
  review.historyEdit = { kind, hash, messageId: draft.sourceMessageId, previous: draft.text }
  review.text = candidate.action.text
  review.audience = candidate.action.audienceKeys
  return { view, session, review }
}

export async function decideChatEditRun(owner: Owner, auth: McpAuthorization, input: Decide, model: Model): Promise<McpResult> {
  const prepared = await previewChatEditRun(owner, input)
  const { sessionId, runId, expectedLastSequence } = input
  const scope = owner.scope
  await assertWorkspaceCommitAuthority(auth)
  if (input.action.kind === 'cancel') {
    await cancelInteractionRuntimeRunV1({ scope, runId, expectedLastSequence, reason: 'author-cancelled-edit',
      assertCommitAuthority: transaction => assertWorkspaceCommitAuthority(auth, transaction) })
  } else if (input.action.kind === 'resume-review') {
    if (!!prepared.dispatch !== !!model) throw editChanged()
    await resumeChatNarrativeReviewV1({ scope, runId, signal: auth.signal,
      aiConfig: prepared.dispatch ? await readMcpConfirmedModelConfig([model], configure) : undefined,
      assertModelDispatchAuthority: assertDispatchAuthority(auth, [model], sessionId, () => runId, readRun) })
  } else {
    if (!prepared.session) throw editChanged()
    await adoptInteractionRuntimeCandidateV1({ scope, runId, expectedLastSequence, assertEditCommitAuthority: assertSaveAuthority(auth, prepared.session) })
  }
  const result = await getChatEditRun(await readAuthorizedWorkspace(auth), sessionId, runId)
  const expected = input.action.kind === 'adopt' ? 'committed' : input.action.kind === 'cancel' ? 'cancelled' : 'candidate_ready'
  return result.state === expected ? result : { ...result, state: 'needs_verification' }
}
