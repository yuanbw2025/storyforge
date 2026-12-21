import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { ChatComposerConflictError, chatComposerAudienceEqualV1, parseChatComposerDraftV1 } from '../character-interaction/composer-draft-contract'
import { readChatComposerDraftV1 } from '../character-interaction/composer-draft-read'
import { commitInteractionPlayerMessage, saveChatComposerDraftV1 } from '../character-interaction/runtime-commands'
import type { ChatComposerDraftV1, ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertSameChatSave, checkMcpChatSend, readChat, recoverMcpChatSend, type ChatPlayerReview } from './chat-player'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_chat_player_draft_read']
type Save = McpToolArguments['storyforge_chat_player_draft_save']
type Send = McpToolArguments['storyforge_chat_player_draft_send']
type Native = Awaited<ReturnType<typeof readChat>>
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_3a9efb9be9b2ba137fbdb024', 'The original unsent chat draft changed. Read the current revision first.'))

function reportDraftConflict(error: unknown): never {
  if (error instanceof ChatComposerConflictError) throw changed()
  throw error
}

function metadata(native: Native, draft: ChatComposerDraftV1 | null) {
  return { sessionId: native.view.sessionId, revision: draft?.revision ?? 0, updatedAt: draft?.updatedAt ?? null,
    hasText: !!draft?.text.length, textLength: draft?.text.length ?? 0, audienceKeys: draft?.audienceKeys ?? null }
}

async function readDraft(owner: Owner, sessionId: number, expectedRevision?: number) {
  const native = await readChat(owner, sessionId)
  const draft = await readChatComposerDraftV1(owner.scope, sessionId)
  if (expectedRevision !== undefined && (draft?.revision ?? 0) !== expectedRevision) throw changed()
  return { native, draft }
}

export async function getMcpChatDraft(owner: Owner, sessionId: number) {
  const { native, draft } = await readDraft(owner, sessionId)
  return metadata(native, draft)
}

function reviewDraft(native: Native, draft: ChatComposerDraftV1 | null, action: ChatPlayerReview['action'], expectedRevision: number): ChatPlayerReview {
  const audienceKeys = draft?.audienceKeys ?? null
  const audience = audienceKeys ? native.interaction.profiles.filter(profile => audienceKeys.includes(profile.participantKey)).map(profile => profile.name) : undefined
  return { action, scene: native.view.scene?.title, baseSequence: native.view.baseSequence, text: draft?.text ?? '', audience,
    privateConversation: audienceKeys !== null, draftRevision: expectedRevision }
}

export async function prepareMcpChatDraftRead(owner: Owner, input: Read) {
  const { native, draft } = await readDraft(owner, input.sessionId, input.expectedRevision)
  const projection = { ...metadata(native, draft), text: draft?.text ?? '' }
  return { view: native.view, review: reviewDraft(native, draft, 'draft-read', input.expectedRevision), projection }
}

export async function prepareMcpChatDraftSave(owner: Owner, input: Save) {
  const { native, draft } = await readDraft(owner, input.sessionId, input.expectedRevision)
  if (!['active', 'paused'].includes(native.view.status)) throw mcpUnavailable()
  const audienceKeys = input.audienceKeys === undefined ? draft?.audienceKeys : input.audienceKeys
  if (audienceKeys?.some(key => !native.interaction.profiles.some(profile => profile.participantKey === key))) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_57bb8a0a02420d1a2a1f87b4', 'The draft audience must belong to the selected chat save.'))
  }
  const next = parseChatComposerDraftV1({ version: 1, revision: input.expectedRevision + 1, text: input.text, updatedAt: 0,
    ...(audienceKeys !== undefined && { audienceKeys }) })
  return { native, next, view: native.view, review: reviewDraft(native, next, 'draft-save', input.expectedRevision) }
}

function assertSaveAuthority(auth: McpAuthorization, approved: ProductRuntimeSession) {
  return async (current: ProductRuntimeSession) => {
    await assertWorkspaceCommitAuthority(auth)
    assertSameChatSave(current, approved)
  }
}

export async function recoverMcpChatDraftSave(owner: Owner, sessionId: number, operationId: string) {
  const { native, draft } = await readDraft(owner, sessionId)
  return draft?.mcpOperationId === operationId ? metadata(native, draft) : undefined
}

export async function saveMcpChatDraft(owner: Owner, auth: McpAuthorization, input: Save, operationId: string) {
  const { native, next } = await prepareMcpChatDraftSave(owner, input)
  const saved = await saveChatComposerDraftV1({ scope: owner.scope, sessionId: input.sessionId, expectedRevision: input.expectedRevision,
    text: next.text, audienceKeys: next.audienceKeys }, { operationId, assertCommitAuthority: assertSaveAuthority(auth, native.session) }).catch(reportDraftConflict)
  await readAuthorizedWorkspace(auth)
  if (saved.mcpOperationId !== operationId || saved.revision !== next.revision || saved.text !== next.text ||
    !chatComposerAudienceEqualV1(saved.audienceKeys, next.audienceKeys)) throw new ProjectCopyError('/source_ca2e5d7b15329f308d684fbc', 'The original chat draft save could not be verified.')
  return metadata(native, saved)
}

export async function prepareMcpChatDraftSend(owner: Owner, input: Send) {
  const { draft } = await readDraft(owner, input.sessionId, input.expectedRevision)
  if (!draft?.text.trim()) throw new McpActionError('conflict', new ProjectCopyText('/source_35f8de16e4f1659090317a0f', 'This chat draft has no text to send.'))
  const ready = await checkMcpChatSend(owner, { ...input, text: draft.text.trim(), audienceKeys: draft.audienceKeys ?? null })
  const review: ChatPlayerReview = { ...ready.review, action: 'draft-send', draftRevision: draft.revision }
  return { ...ready, review, draft }
}

export async function sendMcpChatDraft(owner: Owner, auth: McpAuthorization, input: Send, operationId: string) {
  const { session, draft } = await prepareMcpChatDraftSend(owner, input)
  const event = await commitInteractionPlayerMessage({ sessionId: input.sessionId, commandId: operationId, baseSequence: input.baseSequence,
    baseStateHash: input.baseStateHash, messageId: `mcp:${operationId}`, text: draft.text.trim(), audienceKeys: draft.audienceKeys ?? null,
    composerDraft: { scope: owner.scope, sessionId: input.sessionId, text: draft.text, revision: draft.revision, audienceKeys: draft.audienceKeys },
  }, assertSaveAuthority(auth, session)).catch(reportDraftConflict)
  const result = await recoverMcpChatSend(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!result || result.eventSequence !== event.sequence || result.message.text !== draft.text.trim()) throw new ProjectCopyError('/source_da45cea05edee816dd9eab39', 'The original sent draft could not be verified.')
  return result
}
