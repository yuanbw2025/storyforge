import { appendAgentEvent, getOrCreateAgentConversation, readAgentEvents } from '../agent/conversations'
import { readActiveAgentConversationV1 } from '../agent/conversation-channel'
import type { WorkspaceScope } from '../types'

/** Author working text, never confirmed Canon; reuses registered Work-owned event lifecycle. */
export async function readShortAuthorDraft(scope: WorkspaceScope, key: string, existingOnly = false): Promise<string | null> {
  const purpose = 'short-author-draft:' + key
  const conversation = existingOnly
    ? await readActiveAgentConversationV1(scope, purpose, null)
    : await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId: null, purpose, title: '短篇编辑草稿' })
  if (!conversation?.id) return null
  const rows = await readAgentEvents(conversation.id, scope)
  return rows.length ? rows[rows.length-1].content : null
}
export async function saveShortAuthorDraft(scope: WorkspaceScope, key: string, content: string) {
  const conversation = await getOrCreateAgentConversation({ projectId:scope.projectId, scope, worldGroupId:null, purpose:`short-author-draft:${key}`, title:'短篇编辑草稿' })
  await appendAgentEvent({projectId:scope.projectId,scope,conversationId:conversation.id!,kind:'message',role:'user',content})
}
