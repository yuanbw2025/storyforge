import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { forkChatMessageEditV1, readChatMessageContinuationPlanV1, readChatMessageEditPlanV1 } from '../character-interaction/narrative-edit'
import { forkChatHistoricalOptionV1, readChatHistoricalOptionsPlanV1 } from '../character-interaction/narrative-options-history'
import { applyChatMessageRetrievalPlanV1, readChatMessageRetrievalPlanV1 } from '../character-interaction/narrative-retrieval-service'
import { readPendingChatNarrativeRunsV1 } from '../character-interaction/narrative-turn'
import { db } from '../db/schema'
import { readLatestSessionEventSequenceV1, readProductRuntimeState } from '../product/runtime-core'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertSameChatSave, branchSeed, checkMcpChatSaveHead, readChat, recoverMcpChatFork, recoverMcpChatSend, type ChatPlayerReview } from './chat-player'
import { assertSaveAuthority } from './chat-narrative'

type Owner = WorkspaceOwnershipResolution
type Plan = McpToolArguments['storyforge_chat_player_message_plan']
type Change = McpToolArguments['storyforge_chat_player_message_change']
type Apply = McpToolArguments['storyforge_chat_player_edit_apply']
export const editChanged = () => new McpActionError('conflict', new ProjectCopyText('/source_9b51c99c0c2f860887df29fe', 'The original chat message, save or edit evidence changed. Review the current plan.'))

async function loadPlan(owner: Owner, input: Plan | Change | Apply, target: Plan['target']) {
  const { view, session, interaction } = await checkMcpChatSaveHead(owner, input)
  if (!interaction.chatNarrative) throw mcpUnavailable()
  const { scope } = owner
  const { sessionId } = input
  if (target.kind === 'pending') {
    const draft = interaction.chatNarrative.pendingEdit
    if (!draft || (draft.role === 'character' && draft.audienceKeys && !draft.audienceKeys.includes(interaction.playerKey))) throw mcpUnavailable()
    const pendingRunIds = await readPendingChatNarrativeRunsV1(scope, sessionId, interaction)
    return { view, session, plan: { kind: target.kind, draft, pendingRunIds } as const }
  }
  const { messageId } = target
  if (target.kind === 'retrieval') {
    const retrieval = await readChatMessageRetrievalPlanV1(scope, sessionId, messageId)
    return { view, session, plan: { kind: target.kind, retrieval } as const }
  }
  if (target.kind === 'option') {
    const choice = await readChatHistoricalOptionsPlanV1(scope, sessionId, messageId)
    return { view, session, plan: { kind: target.kind, choice } as const }
  }
  const read = target.kind === 'continue' ? readChatMessageContinuationPlanV1 : readChatMessageEditPlanV1
  return { view, session, plan: { kind: target.kind, edit: await read(scope, sessionId, messageId) } as const }
}

export async function inspectChatMessage(owner: Owner, input: Plan | Change | Apply) {
  const target = 'target' in input ? input.target : 'messageId' in input.action ? input.action : { kind: 'pending' } as const
  const { view, session, plan } = await loadPlan(owner, input, target).catch(error => {
    if (error instanceof McpActionError) throw error
    throw mcpUnavailable()
  })
  const source = plan.kind === 'pending' ? undefined : plan.kind === 'retrieval' ? plan.retrieval : plan.kind === 'option' ? plan.choice.edit : plan.edit
  if (source && (source.stateHash !== view.baseStateHash || source.baseSequence !== view.baseSequence)) throw editChanged()
  const hash = await hashCanonicalValue({ sessionId: view.sessionId, revision: view.baseStateHash, source: view.runtimeSourceHash, plan })
  if ('planHash' in input && hash !== input.planHash) throw editChanged()
  const action = 'action' in input ? input.action : undefined
  const review: ChatPlayerReview = { action: !action ? 'message-plan' : plan.kind === 'pending' ? 'edit-apply' : 'message-change',
    scene: view.scene?.title, baseSequence: view.baseSequence }
  if (plan.kind === 'pending') {
    const { draft, pendingRunIds } = plan
    const text = action && 'text' in action && action.text !== undefined ? action.text : draft.text
    if (action && (pendingRunIds.length || (action.kind !== 'cancel' && action.kind !== (draft.role === 'player' ? 'player' : 'generate')) ||
      (draft.mode && text !== draft.text))) throw editChanged()
    review.historyEdit = { kind: action?.kind ?? 'pending', messageId: draft.sourceMessageId, hash, previous: draft.text, optionKey: draft.sourceOption?.optionKey }
    review.narrativeActor = draft.actorKey
    review.audience = draft.audienceKeys ?? undefined
    if (action && action.kind !== 'cancel') review.text = text
  } else if (plan.kind === 'retrieval') {
    const { messageId, excluded, retained, text } = plan.retrieval
    if (action && (action.kind !== 'retrieval' || action.excluded === excluded)) throw editChanged()
    review.historyEdit = { kind: plan.kind, messageId, hash, previous: text, excluded: action ? !excluded : excluded,
      retained: [retained.facts, retained.threads, retained.memories, retained.relationships] }
  } else {
    const edit = plan.kind === 'option' ? plan.choice.edit : plan.edit
    review.historyEdit = { kind: plan.kind, messageId: edit.messageId, sourceSessionId: edit.sourceSessionId, hash, previous: edit.text, removed: edit.removedMessageCount }
    review.narrativeActor = edit.actorKey
    if (plan.kind === 'option') {
      if (action && (action.kind !== 'option' || action.optionKey === plan.choice.selectedOptionKey)) throw editChanged()
      const next = action?.kind === 'option' ? action.optionKey : undefined
      review.historyEdit.optionKey = next ?? plan.choice.selectedOptionKey
      review.narrativeOptions = plan.choice.options.filter(option => !next || option.key === next).map(({ key, text }) => ({ key, text }))
      review.audience = plan.choice.options.find(option => option.key === next)?.audienceKeys
    } else if (action?.kind === 'edit') review.text = action.text
  }
  return { view, session, plan, hash, review }
}

export async function recoverChatMessageChange(owner: Owner, sessionId: number, id: string, pending: boolean) {
  const { view } = await readChat(owner, sessionId)
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, id]).first()
  if (!event) return pending ? undefined : recoverMcpChatFork(owner, sessionId, id)
  if (event.projectId !== owner.scope.projectId) return
  if (pending && event.type === 'interaction.player.message.committed') return recoverMcpChatSend(owner, sessionId, id)
  const state = (await readProductRuntimeState(sessionId, event.sequence)).interaction?.chatNarrative
  if (!state) return
  const result = { sessionId: view.sessionId, eventSequence: event.sequence }
  if (pending && event.type === 'interaction.narrative.edit.cancelled' && !state.pendingEdit) return { ...result, draftCancelled: true }
  if (!pending && event.type === 'interaction.narrative.message-retrieval.changed') {
    const { messageId, excluded } = JSON.parse(event.payloadJson)
    if ((state.excludedMessageIds?.includes(messageId) ?? false) === excluded) return { ...result, messageId, excluded }
  }
}

export async function changeChatMessage(owner: Owner, auth: McpAuthorization, input: Change, id: string, approvedHash?: string) {
  const { plan, session, hash } = await inspectChatMessage(owner, input)
  if (hash !== approvedHash || plan.kind === 'pending') throw editChanged()
  const { action } = input
  if (plan.kind === 'retrieval') {
    const saved = await applyChatMessageRetrievalPlanV1(owner.scope, plan.retrieval, { commandId: id, assertMayCommit: assertSaveAuthority(auth, session) })
    const result = await recoverChatMessageChange(await readAuthorizedWorkspace(auth), input.sessionId, id, false)
    if (!result || !('excluded' in result) || action.kind !== 'retrieval' || result.excluded !== action.excluded ||
      result.messageId !== action.messageId || result.eventSequence !== saved.sequence) throw new ProjectCopyError('/source_1786e1386ced58e6e8985154', 'The retrieval event could not be verified.')
    return result
  }
  const edit = plan.kind === 'option' ? plan.choice.edit : plan.edit
  const { session: parent } = await readChat(owner, edit.sourceSessionId)
  const authority = { seed: branchSeed(id), assertMayCommit: async (current: typeof parent) => {
    await assertWorkspaceCommitAuthority(auth)
    assertSameChatSave(current, parent)
    const selected = input.sessionId === current.id ? current : await db.productRuntimeSessions.get(input.sessionId)
    if (!selected || selected.parentSessionId !== session.parentSessionId || selected.parentThroughSequence !== session.parentThroughSequence ||
      await readLatestSessionEventSequenceV1(input.sessionId) !== input.baseSequence) throw editChanged()
    assertSameChatSave(selected, session)
  } }
  const child = plan.kind === 'option' && action.kind === 'option'
    ? await forkChatHistoricalOptionV1({ scope: owner.scope, plan: plan.choice, optionKey: action.optionKey }, authority)
    : await forkChatMessageEditV1({ scope: owner.scope, plan: edit, text: action.kind === 'edit' ? action.text : edit.text }, authority)
  const result = await recoverMcpChatFork(await readAuthorizedWorkspace(auth), edit.sourceSessionId, id)
  const saved = (await readProductRuntimeState(child.id!, 0)).interaction?.chatNarrative?.pendingEdit
  if (!result || result.sessionId !== child.id || result.parentThroughSequence !== edit.sourceSequence - 1 || !saved ||
    saved.sourceMessageId !== edit.messageId || saved.role !== edit.role || (action.kind === 'option' ? saved.sourceOption?.optionKey !== action.optionKey :
      saved.text !== (action.kind === 'edit' ? action.text : edit.text) || saved.mode !== edit.mode)) throw new ProjectCopyError('/source_1bd2d252fc872c9e959d6829', 'The native edit branch could not be verified.')
  return result
}
