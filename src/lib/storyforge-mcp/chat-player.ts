import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readPendingChatNarrativeRunsV1 } from '../character-interaction/narrative-turn'
import { characterChatPath } from '../character-interaction/navigation'
import { projectChatPlayerMessages } from '../character-interaction/player-messages'
import { commitInteractionPlayerMessage } from '../character-interaction/runtime-commands'
import { db } from '../db/schema'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import {
  branchProductRuntimeSession, createProductRuntimeCheckpoint, hashProductRuntimeStateV1,
  readLatestSessionEventSequenceV1, readProductRuntimeState, verifyProductRuntimeCheckpoint,
} from '../product/runtime-core'
import { assertInstanceBinding } from '../product/runtime-instances'
import type { ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { listMcpRuntimeCheckpoints, recoverMcpRuntimeCheckpoint, summarizeMcpCheckpoint } from './runtime-checkpoints'
import type { ChatRecordReview } from './chat-records'

type Owner = WorkspaceOwnershipResolution
type ChatHistory = McpToolArguments['storyforge_chat_player_history']
type ChatSend = McpToolArguments['storyforge_chat_player_send']
type SaveHead = Pick<ChatSend, 'sessionId' | 'baseSequence' | 'baseStateHash'>
type CheckpointSave = McpToolArguments['storyforge_chat_player_checkpoint_save']
type Fork = McpToolArguments['storyforge_chat_player_fork']

export type ChatPlayerReview = {
  action: 'history' | 'send' | 'checkpoint' | 'fork' | 'generate-reply' | 'review-reply' |
    'narrative-compare' | 'narrative-context' | 'narrative-read' | 'narrative-select' | 'narrative-resume-review' | 'narrative-cancel' | 'record-read' | 'memory-change' |
    'change-scene' | 'remove-save' | 'media-read' | 'voice-change' | 'media-generate' | 'media-auto' |
    'memory-generate' | 'memory-candidate-read' | 'memory-candidate-record' | 'memory-resume-review' | 'memory-run-cancel' |
    'draft-read' | 'draft-save' | 'draft-send' | 'message-plan' | 'message-change' | 'edit-apply' | 'edit-run'
  historyEdit?: { kind: 'retrieval' | 'edit' | 'continue' | 'option' | 'pending' | 'cancel' | 'player' | 'generate' | 'adopt' | 'read' | 'resume-review'
    hash: string; messageId: string; sourceSessionId?: number; previous?: string; excluded?: boolean; removed?: number; optionKey?: string; retained?: number[] }
  scene?: string
  baseSequence: number
  text?: string
  audience?: string[]
  privateConversation?: boolean
  messageCount?: number
  saveName?: string
  maxOutputTokens?: number
  decision?: 'adopt' | 'discard'
  narrativeSource?: 'scene-start' | 'player-response' | 'continue' | 'return' | 'resume'
  narrativeActor?: string
  context?: { hash: string; inputTokens: number; preview: string }
  narrativeRunId?: number
  memoryRunId?: number
  draftRevision?: number
  narrativeOptions?: { key: string; text: string }[]
  narrativeReviewer?: { model: string; provider: string; destination: string; maxOutputTokens: number }
  record?: ChatRecordReview
  sceneChange?: { kind: 'start' | 'end' | 'presence' | 'choice' | 'fixed'; label: string; present?: boolean }
  branchCount?: number
  media?: { name: string; mimeType: string; byteSize: number; assetHash: string }
  voice?: { kind: 'volume' | 'voice'; label: string; role?: string; local?: boolean }
  visuals?: { slots?: { kind: 'background' | 'cg' | 'character-expression'; label: string }[]; recoverable?: number; retryFailed?: boolean; paused?: boolean }
}

export async function readChat(owner: Owner, sessionId: number) {
  if (!evaluateCurrentProductEntryV1('upper.character-interaction').enterable) throw mcpUnavailable()
  const session = await assertInstanceBinding(sessionId, owner.scope).catch(() => { throw mcpUnavailable() })
  if (session.kind !== 'character-interaction') throw mcpUnavailable()
  const state = await readProductRuntimeState(sessionId)
  const interaction = state.interaction
  if (!interaction) throw mcpUnavailable()
  const messages = projectChatPlayerMessages(interaction)
  const scene = interaction.activeScene
  const participants = (scene?.activeParticipantKeys ?? []).map(key => ({
    key, name: interaction.profiles.find(profile => profile.participantKey === key)?.name ?? key,
  }))
  const trigger = interaction.chatNarrative?.triggers.slice(-1)[0]
  const view = {
    sessionId, title: session.title, runtimeSourceHash: session.runtimeSourceHash, status: session.status,
    baseSequence: state.lastSequence, baseStateHash: await hashProductRuntimeStateV1(state),
    scene: scene && { key: scene.sceneKey, title: scene.title, playerTurns: scene.playerTurns, maxTurns: scene.maxTurns },
    participants, messageCount: messages.length,
    ...(interaction.chatNarrative && { narrative: { trigger: trigger && {
      sequence: trigger.requestedSequence, kind: trigger.kind, status: trigger.status,
    } } }),
    canSend: session.status === 'active' && scene?.status === 'active' && scene.playerTurns < scene.maxTurns && participants.length > 0,
  }
  return { session, view, state, interaction, messages }
}

export async function readMcpChatPlayer(owner: Owner, sessionId: number) {
  return (await readChat(owner, sessionId)).view
}

const moved = () => new McpActionError('conflict', new ProjectCopyText('/source_983bd472d5c9cdedff2c3459', 'This character chat save advanced. Read its current player screen first.'))

export async function checkMcpChatSaveHead(owner: Owner, input: SaveHead) {
  const current = await readChat(owner, input.sessionId)
  if (current.view.baseSequence !== input.baseSequence || current.view.baseStateHash !== input.baseStateHash) throw moved()
  return current
}

export async function prepareMcpChatPlayerPath(owner: Owner, input: SaveHead) {
  const { view } = await checkMcpChatSaveHead(owner, input)
  return { view, path: characterChatPath('play', owner.scope, { sessionId: view.sessionId }) }
}

export function assertSameChatSave(current: ProductRuntimeSession, approved: ProductRuntimeSession) {
  if (current.id !== approved.id || current.kind !== approved.kind || current.projectId !== approved.projectId || current.workId !== approved.workId ||
    current.worldId !== approved.worldId || current.productReleaseId !== approved.productReleaseId ||
    current.productBuildId !== approved.productBuildId || current.runtimeSourceHash !== approved.runtimeSourceHash ||
    current.initialStateJson !== approved.initialStateJson) throw moved()
}

export async function readMcpChatHistory(owner: Owner, input: ChatHistory) {
  const { view, messages } = await checkMcpChatSaveHead(owner, input)
  if (input.beforeSequence !== undefined &&
    !messages.some(message => message.eventSequence === input.beforeSequence)) throw mcpUnavailable()
  const matching = messages.filter(item => input.beforeSequence === undefined || item.eventSequence < input.beforeSequence)
  const page = matching.slice(-50)
  const review: ChatPlayerReview = { action: 'history', scene: view.scene?.title, baseSequence: view.baseSequence, messageCount: page.length }
  return { view, review, messages: page, nextBeforeSequence: matching.length > page.length ? page[0].eventSequence : null }
}

export async function checkMcpChatSend(owner: Owner, input: ChatSend) {
  const { session, view, interaction } = await checkMcpChatSaveHead(owner, input)
  if (!view.canSend) throw new McpActionError('conflict', new ProjectCopyText('/source_67a4dc0d93e8d734474062bf', 'This player cannot send a new message in the current scene.'))
  if (input.audienceKeys?.some(key => !view.participants.some(participant => participant.key === key))) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_18183a6aa89ab4482c432687', 'Select recipients present in the current scene.'))
  }
  if ((await readPendingChatNarrativeRunsV1(owner.scope, input.sessionId, interaction)).length) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_e70d3e05110b71ce8de60f78', 'Resolve the current character chat run before sending a new message from MCP.'))
  }
  const review: ChatPlayerReview = { action: 'send', scene: view.scene?.title, baseSequence: view.baseSequence, text: input.text,
    privateConversation: input.audienceKeys !== null,
    audience: view.participants.filter(participant => input.audienceKeys === null || input.audienceKeys.includes(participant.key))
      .map(participant => participant.name) }
  return { session, view, review }
}

export async function recoverMcpChatSend(owner: Owner, sessionId: number, operationId: string) {
  const { view, interaction } = await readChat(owner, sessionId)
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, operationId]).first()
  if (!event || event.projectId !== owner.scope.projectId || event.type !== 'interaction.player.message.committed') return undefined
  const message = interaction.messages.find(item => item.role === 'player' && item.eventSequence === event.sequence && item.messageId === 'mcp:' + operationId)
  if (!message) return undefined
  return { ...view, eventSequence: event.sequence, message }
}

export async function applyMcpChatSend(owner: Owner, auth: McpAuthorization, input: ChatSend, operationId: string) {
  const { session: approved } = await checkMcpChatSend(owner, input)
  await commitInteractionPlayerMessage({
    sessionId: input.sessionId, commandId: operationId, baseSequence: input.baseSequence,
    baseStateHash: input.baseStateHash, messageId: 'mcp:' + operationId, text: input.text, audienceKeys: input.audienceKeys,
  }, async current => {
    await assertWorkspaceCommitAuthority(auth)
    assertSameChatSave(current, approved)
  })
  await readAuthorizedWorkspace(auth)
  const result = await recoverMcpChatSend(owner, input.sessionId, operationId)
  if (!result || result.message.text !== input.text) throw new ProjectCopyError('/source_2d526d21d8a7300952d7ff24', 'The original player message could not be verified.')
  return result
}

export async function listMcpChatCheckpoints(owner: Owner, input: McpToolArguments['storyforge_chat_player_checkpoint_list']) {
  const { session } = await readChat(owner, input.sessionId)
  return listMcpRuntimeCheckpoints(session, input.beforeCheckpointId)
}

export async function checkMcpChatCheckpoint(owner: Owner, input: CheckpointSave) {
  const { view, session } = await checkMcpChatSaveHead(owner, input)
  const review: ChatPlayerReview = { action: 'checkpoint', scene: view.scene?.title, baseSequence: view.baseSequence, saveName: input.name }
  return { view, session, review }
}

export async function recoverMcpChatCheckpoint(owner: Owner, sessionId: number, operationId: string) {
  const { session } = await readChat(owner, sessionId)
  return recoverMcpRuntimeCheckpoint(session, operationId)
}

export async function saveMcpChatCheckpoint(owner: Owner, auth: McpAuthorization, input: CheckpointSave, operationId: string) {
  const { session: approved } = await checkMcpChatCheckpoint(owner, input)
  const row = await createProductRuntimeCheckpoint({ sessionId: input.sessionId, name: input.name, throughSequence: input.baseSequence }, {
    commandId: operationId, expectedStateHash: input.baseStateHash, assertCurrent: async current => {
      await assertWorkspaceCommitAuthority(auth)
      assertSameChatSave(current, approved)
      if (await readLatestSessionEventSequenceV1(input.sessionId) !== input.baseSequence) throw moved()
    },
  })
  await readAuthorizedWorkspace(auth)
  const result = await recoverMcpChatCheckpoint(owner, input.sessionId, operationId)
  if (!result || result.checkpointId !== row.id) throw new ProjectCopyError('/source_0c615ba7330cc709bab5cb36', 'The original chat checkpoint could not be verified.')
  return result
}

export async function checkMcpChatFork(owner: Owner, input: Fork) {
  const { source } = input
  if (source.kind === 'head') {
    const { view, session } = await checkMcpChatSaveHead(owner, { sessionId: input.sessionId, ...source })
    const review: ChatPlayerReview = { action: 'fork', scene: view.scene?.title, baseSequence: view.baseSequence, saveName: input.title }
    return { session, view, review, throughSequence: view.baseSequence, checkpoint: undefined }
  }
  const { view, session } = await readChat(owner, input.sessionId)
  const native = await db.productRuntimeCheckpoints.get(source.checkpointId)
  if (!native || native.sessionId !== view.sessionId || native.projectId !== owner.scope.projectId) throw mcpUnavailable()
  const checkpoint = summarizeMcpCheckpoint(native)
  if (checkpoint.checkpointHash !== source.checkpointHash || !await verifyProductRuntimeCheckpoint(source.checkpointId)) throw moved()
  const review: ChatPlayerReview = { action: 'fork', scene: checkpoint.name, baseSequence: checkpoint.throughSequence, saveName: input.title }
  return { session, view, review, throughSequence: checkpoint.throughSequence, checkpoint: native }
}

export const branchSeed = (operationId: string) => 'mcp-chat-branch:' + operationId

export async function recoverMcpChatFork(owner: Owner, parentSessionId: number, operationId: string) {
  const { session: parent } = await readChat(owner, parentSessionId)
  const rows = await db.productRuntimeSessions.where('projectId').equals(owner.scope.projectId)
    .filter(row => row.seed === branchSeed(operationId) && row.parentSessionId === parentSessionId).toArray()
  const [saved] = rows
  if (rows.length !== 1 || saved.id === undefined) return undefined
  const { session } = await readChat(owner, saved.id)
  if (session.runtimeSourceHash !== parent.runtimeSourceHash) return undefined
  return { sessionId: session.id, title: session.title, runtimeSourceHash: session.runtimeSourceHash,
    parentSessionId, parentThroughSequence: session.parentThroughSequence }
}

export async function forkMcpChatSave(owner: Owner, auth: McpAuthorization, input: Fork, operationId: string) {
  const { session: parent, throughSequence, checkpoint } = await checkMcpChatFork(owner, input)
  const prior = await recoverMcpChatFork(owner, input.sessionId, operationId)
  if (prior) return prior
  const child = await branchProductRuntimeSession({ parentSessionId: input.sessionId, throughSequence,
    title: input.title, seed: branchSeed(operationId) }, async current => {
    await assertWorkspaceCommitAuthority(auth)
    assertSameChatSave(current, parent)
    if (checkpoint) {
      const latest = await db.productRuntimeCheckpoints.get(checkpoint.id!)
      if (!latest || latest.sessionId !== checkpoint.sessionId || latest.projectId !== checkpoint.projectId ||
        latest.stateJson !== checkpoint.stateJson || latest.stateHash !== checkpoint.stateHash ||
        latest.throughSequence !== checkpoint.throughSequence || latest.name !== checkpoint.name) throw moved()
    } else if (await readLatestSessionEventSequenceV1(input.sessionId) !== throughSequence) throw moved()
  })
  await readAuthorizedWorkspace(auth)
  const result = await recoverMcpChatFork(owner, input.sessionId, operationId)
  if (!result || result.sessionId !== child.id || result.parentThroughSequence !== throughSequence) {
    throw new ProjectCopyError('/source_ca7ae39837439ca0ecd6c6ac', 'The original character chat branch could not be verified.')
  }
  return result
}
