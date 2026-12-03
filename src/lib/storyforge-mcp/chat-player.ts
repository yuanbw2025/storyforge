import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readPendingChatNarrativeRunsV1 } from '../character-interaction/narrative-turn'
import { projectChatPlayerMessages } from '../character-interaction/player-messages'
import { commitInteractionPlayerMessage } from '../character-interaction/runtime-commands'
import { db } from '../db/schema'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { hashProductRuntimeStateV1, readProductRuntimeState } from '../product/runtime-core'
import { assertInstanceBinding } from '../product/runtime-instances'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type ChatHistory = McpToolArguments['storyforge_chat_player_history']
type ChatSend = McpToolArguments['storyforge_chat_player_send']
type SaveHead = Pick<ChatSend, 'sessionId' | 'baseSequence' | 'baseStateHash'>

export type ChatPlayerReview = {
  action: 'history' | 'send'
  scene?: string
  baseSequence: number
  text?: string
  audience?: string[]
  privateConversation?: boolean
  messageCount?: number
}

async function readChat(owner: Owner, sessionId: number) {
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
  const view = {
    sessionId, title: session.title, runtimeSourceHash: session.runtimeSourceHash, status: session.status,
    baseSequence: state.lastSequence, baseStateHash: await hashProductRuntimeStateV1(state),
    scene: scene && { key: scene.sceneKey, title: scene.title, playerTurns: scene.playerTurns, maxTurns: scene.maxTurns },
    participants, messageCount: messages.length,
    canSend: session.status === 'active' && scene?.status === 'active' && scene.playerTurns < scene.maxTurns && participants.length > 0,
  }
  return { session, view, interaction, messages }
}

export async function readMcpChatPlayer(owner: Owner, sessionId: number) {
  return (await readChat(owner, sessionId)).view
}

const moved = () => new McpActionError('conflict', 'This character chat save advanced. Read its current player screen first.')

async function checkSaveHead(owner: Owner, input: SaveHead) {
  const current = await readChat(owner, input.sessionId)
  if (current.view.baseSequence !== input.baseSequence || current.view.baseStateHash !== input.baseStateHash) throw moved()
  return current
}

export async function readMcpChatHistory(owner: Owner, input: ChatHistory) {
  const { view, messages } = await checkSaveHead(owner, input)
  if (input.beforeSequence !== undefined &&
    !messages.some(message => message.eventSequence === input.beforeSequence)) throw mcpUnavailable()
  const matching = messages.filter(item => input.beforeSequence === undefined || item.eventSequence < input.beforeSequence)
  const page = matching.slice(-50)
  const review: ChatPlayerReview = { action: 'history', scene: view.scene?.title, baseSequence: view.baseSequence, messageCount: page.length }
  return { view, review, messages: page, nextBeforeSequence: matching.length > page.length ? page[0].eventSequence : null }
}

export async function checkMcpChatSend(owner: Owner, input: ChatSend) {
  const { session, view, interaction } = await checkSaveHead(owner, input)
  if (!view.canSend) throw new McpActionError('conflict', 'This player cannot send a new message in the current scene.')
  if (input.audienceKeys?.some(key => !view.participants.some(participant => participant.key === key))) {
    throw new McpActionError('invalid_input', 'Select recipients present in the current scene.')
  }
  if ((await readPendingChatNarrativeRunsV1(owner.scope, input.sessionId, interaction)).length) {
    throw new McpActionError('conflict', 'Resolve the current character chat run before sending a new message from MCP.')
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
    if (current.kind !== approved.kind || current.projectId !== approved.projectId || current.workId !== approved.workId ||
      current.worldId !== approved.worldId || current.productReleaseId !== approved.productReleaseId ||
      current.productBuildId !== approved.productBuildId || current.runtimeSourceHash !== approved.runtimeSourceHash ||
      current.initialStateJson !== approved.initialStateJson) throw moved()
  })
  await readAuthorizedWorkspace(auth)
  const result = await recoverMcpChatSend(owner, input.sessionId, operationId)
  if (!result || result.message.text !== input.text) throw Error('The original player message could not be verified.')
  return result
}
