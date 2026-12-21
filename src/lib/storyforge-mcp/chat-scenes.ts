import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readPendingChatNarrativeRunsV1 } from '../character-interaction/narrative-turn'
import { applyChatFixedRelationshipActionV1, endInteractionScene, joinInteractionParticipant, leaveInteractionParticipant, startInteractionScene } from '../character-interaction/runtime-commands'
import { readChatRuntimeStateAtSequenceV1 } from '../character-interaction/runtime-replay'
import { db } from '../db/schema'
import { commitNarrativeChoiceWithStateV1, readNarrativeChoiceThroughSequenceV1 } from '../product/runtime-core'
import type { ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertSameChatSave, checkMcpChatSaveHead, readMcpChatPlayer, type ChatPlayerReview } from './chat-player'

type Owner = WorkspaceOwnershipResolution
type Head = McpToolArguments['storyforge_chat_player_scene_get']
type Change = McpToolArguments['storyforge_chat_player_scene_change']
type Native = Awaited<ReturnType<typeof checkMcpChatSaveHead>>
type SceneConsent = NonNullable<ChatPlayerReview['sceneChange']>
const conflict = (message: string | ProjectCopyFragment) => new McpActionError('conflict', message)

function projectScene({ interaction, state, view }: Native) {
  const active = interaction.activeScene
  const narrative = !interaction.chatNarrative && state.narrative?.version === 2 ? state.narrative : null
  return { ...view,
    sceneTemplates: active ? [] : interaction.sceneTemplates.map(scene => ({ sceneKey: scene.sceneKey, title: scene.title })),
    cast: active && interaction.chatNarrative ? interaction.profiles.map(profile => ({ participantKey: profile.participantKey,
      name: profile.name, present: active.activeParticipantKeys.includes(profile.participantKey) })) : [],
    choices: narrative && !narrative.completed ? narrative.choices.filter(choice => narrative.visibleChoiceKeys.includes(choice.choiceKey))
      .map(choice => ({ choiceKey: choice.choiceKey, text: choice.text, available: narrative.availableChoiceKeys.includes(choice.choiceKey) })) : [],
    fixedActions: active && !interaction.chatNarrative ? active.relationshipRules.map(rule => ({ ruleKey: rule.ruleKey, label: rule.label, text: rule.playerText })) : [],
  }
}

export async function getMcpChatScene(owner: Owner, input: Head) {
  return projectScene(await checkMcpChatSaveHead(owner, input))
}

export async function prepareMcpChatSceneChange(owner: Owner, input: Change) {
  const native = await checkMcpChatSaveHead(owner, input)
  const { interaction, view } = native, scene = interaction.activeScene
  const current = projectScene(native), { action } = input
  let selected: SceneConsent
  if (view.status !== 'active') throw conflict(new ProjectCopyText('/source_e2bdc7e5ea8ab70f5d7d8be8', 'This chat save is no longer active.'))
  switch (action.kind) {
    case 'start': {
      const template = current.sceneTemplates.find(item => item.sceneKey === action.sceneKey)
      if (!template) throw conflict(new ProjectCopyText('/source_43af72e0c2f4fff3ab5ad365', 'The approved scene cannot open at the current save head.'))
      selected = { kind: action.kind, label: template.title }
      break
    }
    case 'end':
      if (!scene) throw conflict(new ProjectCopyText('/source_f55de36a2568ff387b019af7', 'There is no active scene to end.'))
      selected = { kind: action.kind, label: scene.title }
      break
    case 'presence': {
      const character = current.cast.find(item => item.participantKey === action.participantKey)
      if (!character) throw mcpUnavailable()
      if (character.present === action.present || interaction.chatNarrative?.pendingEdit ||
        (await readPendingChatNarrativeRunsV1(owner.scope, input.sessionId, interaction)).length) throw conflict(new ProjectCopyText('/source_9f5e7e1a70a6486ecdca18ae', 'This character cannot change presence at the current save head.'))
      selected = { kind: action.kind, label: character.name, present: action.present }
      break
    }
    case 'choice': {
      const choice = current.choices.find(item => item.choiceKey === action.choiceKey)
      if (!choice?.available) throw conflict(new ProjectCopyText('/source_6daaeacfeb25952611c63c35', 'The selected link is unavailable in the current scene.'))
      selected = { kind: action.kind, label: choice.text }
      break
    }
    case 'fixed': {
      const rule = current.fixedActions.find(item => item.ruleKey === action.ruleKey)
      if (!rule || !view.canSend) throw conflict(new ProjectCopyText('/source_092af0cc568b04f1343d3910', 'The original classic action is unavailable in the current scene.'))
      selected = { kind: action.kind, label: rule.label }
    }
  }
  const review: ChatPlayerReview = { action: 'change-scene', scene: scene?.title,
    baseSequence: view.baseSequence, sceneChange: selected,
    ...(action.kind === 'end' && { text: action.reason }),
    ...(action.kind === 'fixed' && { text: current.fixedActions.find(item => item.ruleKey === action.ruleKey)?.text }) }
  return { native, review }
}

export async function recoverMcpChatSceneChange(owner: Owner, sessionId: number, operationId: string) {
  await readMcpChatPlayer(owner, sessionId)
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, operationId]).first()
  if (!event || event.projectId !== owner.scope.projectId) return undefined
  if (event.type !== 'interaction.scene.started' && event.type !== 'interaction.scene.ended' && event.type !== 'interaction.participant.joined' &&
    event.type !== 'interaction.participant.left' && event.type !== 'narrative.choice.committed' && event.type !== 'interaction.relationship.changed') return undefined
  const throughSequence = event.type === 'narrative.choice.committed' ? await readNarrativeChoiceThroughSequenceV1(event) : event.sequence
  const state = await readChatRuntimeStateAtSequenceV1(sessionId, throughSequence)
  if (state.lastSequence !== throughSequence || !state.interaction) return undefined
  const scene = state.interaction.activeScene
  const relationship = event.type === 'interaction.relationship.changed' ? state.interaction.relationshipHistory.find(item => item.eventSequence === event.sequence) : undefined
  const source = relationship && state.interaction.messages.find(message => message.eventSequence === relationship.sourceEventSequence &&
    message.messageId === `message:fixed:${operationId}` && message.role === 'player')
  if (event.type === 'interaction.relationship.changed' && (!source || !relationship)) return undefined
  return { sessionId, type: event.type, targetKey: event.targetKey, eventSequence: event.sequence, throughSequence,
    scene: scene && { sceneId: scene.sceneId, sceneKey: scene.sceneKey, title: scene.title, participants: scene.activeParticipantKeys },
    ...(source && { message: { messageId: source.messageId, sequence: source.eventSequence, text: source.text } }),
    ...(relationship?.toParticipantKey === state.interaction.playerKey && { relationship: { participantKey: relationship.fromParticipantKey,
      before: relationship.before, after: relationship.after, dimensionKey: relationship.dimensionKey, ruleKey: relationship.ruleKey } }),
    ...(event.type === 'narrative.choice.committed' && { narrative: { nodeKey: state.narrative?.currentNodeKey, endingKey: state.narrative?.endingKey } }) }
}

export async function changeMcpChatScene(owner: Owner, auth: McpAuthorization, input: Change, operationId: string) {
  const { native } = await prepareMcpChatSceneChange(owner, input)
  const { sessionId, baseSequence, baseStateHash, action } = input
  const envelope = { sessionId, commandId: operationId, baseSequence, baseStateHash }
  const assertCommit = async (session: ProductRuntimeSession) => {
    await assertWorkspaceCommitAuthority(auth)
    assertSameChatSave(session, native.session)
  }
  const commit = async () => {
    switch (action.kind) {
      case 'start': return startInteractionScene({ ...envelope, sceneId: `scene:chat:${operationId}`, sceneKey: action.sceneKey }, assertCommit)
      case 'end': return endInteractionScene({ ...envelope, sceneId: native.interaction.activeScene!.sceneId,
        reason: action.reason ?? getProjectCopy().text('/source_249bc2853b9591a5c2772aab') }, assertCommit)
      case 'presence': return (action.present ? joinInteractionParticipant : leaveInteractionParticipant)({ ...envelope, participantKey: action.participantKey }, assertCommit)
      case 'fixed': return applyChatFixedRelationshipActionV1({ ...envelope, ruleKey: action.ruleKey }, assertCommit)
      case 'choice': return (await commitNarrativeChoiceWithStateV1({ ...envelope, choiceKey: action.choiceKey }, async transaction => {
        await assertWorkspaceCommitAuthority(auth, transaction)
        const session = await transaction.table<ProductRuntimeSession, number>(db.productRuntimeSessions.name).get(sessionId)
        if (!session) throw mcpUnavailable()
        assertSameChatSave(session, native.session)
      })).event
    }
  }
  const event = await commit()
  const result = await recoverMcpChatSceneChange(await readAuthorizedWorkspace(auth), sessionId, operationId)
  if (!result || result.eventSequence !== event.sequence) throw new ProjectCopyError('/source_2ba0355adf633d423bf17dc0', 'The original chat scene event could not be verified.')
  return result
}
