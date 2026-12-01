import { shortNovelTranslatorV1 } from '../../i18n/short-novel'
import type { LangCode } from '../../i18n/catalog'
import { appendAgentEvent, getOrCreateAgentConversation, readAgentEvents } from '../agent/conversations'
import type { WorkspaceScope } from '../types'

/** Author working text, never confirmed Canon; reuses registered Work-owned event lifecycle. */
export async function readShortAuthorDraft(scope: WorkspaceScope, key: string, locale: LangCode = 'zh-CN'): Promise<string | null> {
  const conversation = await getOrCreateAgentConversation({ projectId:scope.projectId, scope, worldGroupId:null, purpose:`short-author-draft:${key}`, title:shortNovelTranslatorV1(locale)('draft_readShortAuthorDraft_d5a4f9') })
  const rows = await readAgentEvents(conversation.id!, scope)
  return rows.length ? rows[rows.length-1].content : null
}
export async function saveShortAuthorDraft(scope: WorkspaceScope, key: string, content: string, locale: LangCode = 'zh-CN') {
  const conversation = await getOrCreateAgentConversation({ projectId:scope.projectId, scope, worldGroupId:null, purpose:`short-author-draft:${key}`, title:shortNovelTranslatorV1(locale)('draft_readShortAuthorDraft_d5a4f9') })
  await appendAgentEvent({projectId:scope.projectId,scope,conversationId:conversation.id!,kind:'message',role:'user',content})
}
