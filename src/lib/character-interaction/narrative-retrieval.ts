import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {CharacterInteractionRuntimeState, InteractionRuntimeMessage} from '../types'

function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_b25ff702b9ba72023f338a70", `[chat-retrieval] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}

export function isChatMessageRetrievableV1(state: CharacterInteractionRuntimeState, message: InteractionRuntimeMessage): boolean {
  return !state.chatNarrative?.excludedMessageIds?.includes(message.messageId)
}

export function requireChatRetrievalMessageV1(state: CharacterInteractionRuntimeState, messageId: unknown): InteractionRuntimeMessage {
  if (!state.chatNarrative || typeof messageId !== 'string') fail(new SfProjectCopyText("/source_fca334667c3cdf7b6be69c29",'消息排除需要主动叙事角色聊天存档'))
  const message = state.messages.find(m => m.messageId === messageId && m.supersededBySequence == null
    && (m.role === 'player' || m.audienceKeys == null || m.audienceKeys.includes(state.playerKey)))
  if (!message || !['player', 'character'].includes(message.role)) fail(new SfProjectCopyText("/source_bef5eb61e57a49a64481a976",'要设置上下文的可见消息不存在'))
  return message
}

/** Dialogue selection only: consequences, memories, permissions and triggers
 * remain historical truth. Existing runs become stale through the event head. */
export function setChatMessageRetrievalV1(stateValue: CharacterInteractionRuntimeState, input: {sequence: number; messageId: unknown; excluded: unknown}): CharacterInteractionRuntimeState {
  const state = structuredClone(stateValue)
  const message = requireChatRetrievalMessageV1(state, input.messageId)
  if (typeof input.excluded !== 'boolean') fail(new SfProjectCopyText("/source_9bb723c407074e3e856df601",'消息排除设置无效'))
  const story = state.chatNarrative!, excluded = new Set(story.excludedMessageIds ?? [])
  if (excluded.has(message.messageId) === input.excluded) fail(new SfProjectCopyText("/source_bb6147655201a98b9c604862",'消息上下文设置已变化，请刷新'))
  if (input.excluded) excluded.add(message.messageId)
  else excluded.delete(message.messageId)
  if (excluded.size > 5000) fail(new SfProjectCopyText("/source_8ca0d346841bd3ba48167aa4",'排除消息已达上限，请先恢复部分消息'))
  if (excluded.size) story.excludedMessageIds = [...excluded]
  else delete story.excludedMessageIds
  story.revision++; story.lastEventSequence = input.sequence
  return state
}

/** A reply cannot consume an excluded input behind the user's back. Explicit
 * continue/new input can authorize a different action without changing history. */
export function assertChatResponseRetrievableV1(state: CharacterInteractionRuntimeState): void {
  const trigger = state.chatNarrative?.triggers.slice(-1)[0]
  if (trigger?.kind !== 'player-response' || trigger.status !== 'ready') return
  const source = state.messages.find(m => m.eventSequence === trigger.sourceEventSequence)
  if (source && !isChatMessageRetrievableV1(state, source)) fail(new SfProjectCopyText("/source_697426043f1b3e069aeba237",'本轮玩家消息已排除，不能继续回应它。请恢复上下文、发送新消息或推进下一次行动'))
}
