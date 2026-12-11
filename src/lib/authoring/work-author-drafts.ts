import type { Transaction } from 'dexie'
import { appendAgentEvent, getOrCreateAgentConversation, readActiveAgentConversationV1, readAgentEvents } from '../agent/conversation-channel'
import type { WorkspaceScope } from '../types'

export interface WorkAuthorDraftChannelV1 {
  purpose: string
  title: string
}

export async function readWorkAuthorDraftEventsV1(scope: WorkspaceScope, purpose: string, transaction?: Transaction) {
  const conversation = await readActiveAgentConversationV1(scope, purpose, null, transaction)
  return conversation?.id == null ? [] : readAgentEvents(conversation.id, scope, transaction)
}

export async function writeWorkAuthorDraftEventV1(scope: WorkspaceScope, channel: WorkAuthorDraftChannelV1, content: string, transaction?: Transaction,
  authorDraftOrigin?: string) {
  const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId: null, ...channel }, transaction)
  return appendAgentEvent({ projectId: scope.projectId, scope, conversationId: conversation.id!, kind: 'message', role: 'user', content,
    ...(authorDraftOrigin && { payload: { authorDraftOrigin } }),
  }, transaction)
}
