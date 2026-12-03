import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { ensureAvgAutomaticCheckpointV1 } from '../avg/automatic-checkpoint'
import { projectAvgPlaybackV1 } from '../avg/player-projection'
import { avgVoiceReadyV1 } from '../avg/reading-runtime'
import { reachAvgPresentationBeat } from '../avg/runtime-commands'
import { db } from '../db/schema'
import {
  commitNarrativeChoiceWithStateV1, hashProductRuntimeStateV1, readProductRuntimeState,
} from '../product/runtime-core'
import { assertInstanceBinding } from '../product/runtime-instances'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type AvgAction = McpToolArguments['storyforge_avg_player_action']
type Owner = WorkspaceOwnershipResolution

export async function readMcpAvgPlayback(owner: Owner, sessionId: number) {
  const session = await assertInstanceBinding(sessionId, owner.scope).catch(() => { throw mcpUnavailable() })
  if (session.kind !== 'avg') throw mcpUnavailable()
  const state = await readProductRuntimeState(sessionId)
  const { currentNode, currentBeat, choices } = projectAvgPlaybackV1(state.narrative, state.presentation)
  const canAdvance = session.status === 'active' && !state.narrative?.completed && avgVoiceReadyV1(state)
  return {
    sessionId, title: session.title, runtimeSourceHash: session.runtimeSourceHash,
    baseSequence: state.lastSequence, baseStateHash: await hashProductRuntimeStateV1(state),
    scene: currentNode && { key: currentNode.key, title: currentNode.title },
    sceneVisit: state.narrative?.visitedNodeKeys.filter(key => key === currentNode?.key).length ?? 0,
    completed: Boolean(state.narrative?.completed),
    beat: currentBeat && { key: currentBeat.beatKey, text: currentBeat.text, speakerKey: currentBeat.speakerKey, canAdvance },
    choices: currentBeat || state.narrative?.completed ? [] : choices.map(choice => ({
      key: choice.choiceKey, text: choice.text, available: canAdvance && Boolean(state.narrative?.availableChoiceKeys.includes(choice.choiceKey)),
    })),
  }
}

export async function checkMcpAvgAction(owner: Owner, input: AvgAction) {
  const view = await readMcpAvgPlayback(owner, input.sessionId)
  if (view.baseSequence !== input.baseSequence || view.baseStateHash !== input.baseStateHash) {
    throw new McpActionError('conflict', 'The AVG save advanced. Read the current player screen.')
  }
  const { action } = input
  if (action.type === 'reach-beat') {
    if (!view.scene || view.beat?.key !== action.beatKey || !view.beat.canAdvance) {
      throw new McpActionError('conflict', 'Advance only the current playable AVG beat.')
    }
    return { view, text: view.beat.text, snapshotKey: `node:${view.scene.key}:visit:${view.sceneVisit}` }
  }
  const choice = view.choices.find(item => item.key === action.choiceKey && item.available)
  if (!choice) throw new McpActionError('conflict', 'Choose an available branch on the current AVG screen.')
  return { view, text: choice.text }
}

export async function recoverMcpAvgAction(owner: Owner, sessionId: number, operationId: string) {
  const view = await readMcpAvgPlayback(owner, sessionId)
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, operationId]).first()
  if (!event || event.projectId !== owner.scope.projectId
    || !['presentation.beat.reached', 'narrative.choice.committed'].includes(event.type)
    || event.sequence > view.baseSequence) return undefined
  return { ...view, commandId: operationId, eventType: event.type, eventSequence: event.sequence }
}

export async function applyMcpAvgAction(owner: Owner, auth: McpAuthorization, input: AvgAction, operationId: string) {
  const checked = await checkMcpAvgAction(owner, input)
  const common = { sessionId: input.sessionId, commandId: operationId, baseSequence: input.baseSequence, baseStateHash: input.baseStateHash }
  const assertMayCommit = () => assertWorkspaceCommitAuthority(auth)
  if (input.action.type === 'reach-beat') {
    await reachAvgPresentationBeat({ ...common, beatKey: input.action.beatKey, snapshotKey: checked.snapshotKey }, assertMayCommit)
  } else {
    await commitNarrativeChoiceWithStateV1({ ...common, choiceKey: input.action.choiceKey }, assertMayCommit)
    await ensureAvgAutomaticCheckpointV1(input.sessionId)
  }
  await readAuthorizedWorkspace(auth)
  const result = await recoverMcpAvgAction(owner, input.sessionId, operationId)
  if (!result) throw new Error('The original AVG player command could not be verified.')
  return result
}
