import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { Transaction } from 'dexie'
import { ensureAvgAutomaticCheckpointV1 } from '../avg/automatic-checkpoint'
import { projectAvgInventoryV1 } from '../avg/inventory-runtime'
import { projectAvgLegacyHistoryV1, projectAvgPlaybackV1 } from '../avg/player-projection'
import { avgVoiceReadyV1 } from '../avg/reading-runtime'
import { reachAvgPresentationBeat } from '../avg/runtime-commands'
import { commitAvgInventoryActionV1 } from '../avg/inventory-commands'
import { db } from '../db/schema'
import {
  commitNarrativeChoiceWithStateV1, hashProductRuntimeStateV1, parseEventPayload, readNarrativeChoiceThroughSequenceV1, readProductRuntimeState,
} from '../product/runtime-core'
import { assertInstanceBinding } from '../product/runtime-instances'
import { runtimePackageSpeakerNames } from '../product/releases'
import { verifyProductRuntimeSessionSourceV1 } from '../product-production/preview-source'
import type { ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type AvgAction = McpToolArguments['storyforge_avg_player_action']
type AvgHistory = McpToolArguments['storyforge_avg_player_history']
type Owner = WorkspaceOwnershipResolution

export async function readBoundAvgPlayer(owner: Owner, sessionId: number, throughSequence?: number) {
  const session = await assertInstanceBinding(sessionId, owner.scope).catch(() => { throw mcpUnavailable() })
  if (session.kind !== 'avg') throw mcpUnavailable()
  const [source, state] = await Promise.all([verifyProductRuntimeSessionSourceV1({ scope: owner.scope, session }),
    readProductRuntimeState(sessionId, throughSequence)])
  if (throughSequence !== undefined && state.lastSequence !== throughSequence) throw mcpUnavailable()
  const { currentNode, currentBeat, choices } = projectAvgPlaybackV1(state.narrative, state.presentation)
  const canAdvance = session.status === 'active' && !state.narrative?.completed && avgVoiceReadyV1(state)
  const inventory = projectAvgInventoryV1(state)
  const view = {
    sessionId, title: session.title, runtimeSourceHash: session.runtimeSourceHash,
    baseSequence: state.lastSequence, baseStateHash: await hashProductRuntimeStateV1(state),
    scene: currentNode && { key: currentNode.key, title: currentNode.title },
    sceneVisit: state.narrative?.visitedNodeKeys.filter(key => key === currentNode?.key).length ?? 0,
    completed: Boolean(state.narrative?.completed),
    beat: currentBeat && { key: currentBeat.beatKey, text: currentBeat.text, speakerKey: currentBeat.speakerKey, canAdvance },
    choices: currentBeat || state.narrative?.completed ? [] : choices.map(choice => ({
      key: choice.choiceKey, text: choice.text, available: canAdvance && Boolean(state.narrative?.availableChoiceKeys.includes(choice.choiceKey)),
    })),
    inventory: { enabled: inventory.enabled, entries: inventory.entries.map(entry => ({ ...entry, actions: entry.actions.map(({ target: _target, ...action }) => action) })) },
  }
  return { source, state, session, view, inventory }
}

export async function readMcpAvgPlayback(owner: Owner, sessionId: number) {
  return (await readBoundAvgPlayer(owner, sessionId)).view
}

export async function readMcpAvgHistory(owner: Owner, input: AvgHistory) {
  const current = await readBoundAvgPlayer(owner, input.sessionId)
  const throughSequence = input.throughSequence ?? input.baseSequence
  if (current.view.baseSequence !== input.baseSequence || current.view.baseStateHash !== input.baseStateHash || throughSequence > input.baseSequence) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_ea07cff9c4cedeb1ef50d1fb', 'Read the current AVG save before approving a history disclosure.'))
  }
  const { state, source } = throughSequence === input.baseSequence ? current : await readBoundAvgPlayer(owner, input.sessionId, throughSequence)
  const history = state.avgReading?.history ?? projectAvgLegacyHistoryV1(state, runtimePackageSpeakerNames(source.runtimePackage))
  const end = input.beforeIndex === undefined ? history.length : history.findIndex(entry => entry.index === input.beforeIndex)
  if (end < 0) throw mcpUnavailable()
  const start = Math.max(0, end - 50)
  const entries = history.slice(start, end)
  return { entries, throughSequence, nextBeforeIndex: start > 0 ? entries[0].index : null, view: current.view }
}

export async function checkMcpAvgAction(owner: Owner, input: AvgAction) {
  const { view, session, inventory } = await readBoundAvgPlayer(owner, input.sessionId)
  if (view.baseSequence !== input.baseSequence || view.baseStateHash !== input.baseStateHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_1b2f16171d8c86559394a6ef', 'The AVG save advanced. Read the current player screen.'))
  }
  const { action } = input
  if (action.type === 'reach-beat') {
    if (!view.scene || view.beat?.key !== action.beatKey || !view.beat.canAdvance) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_d6312910f6b525ac66135a41', 'Advance only the current playable AVG beat.'))
    }
    return { view, session, text: view.beat.text, snapshotKey: `node:${view.scene.key}:visit:${view.sceneVisit}` }
  }
  if (action.type === 'item') {
    const entry = inventory.entries.find(item => item.actions.some(candidate => candidate.key === action.actionKey && candidate.enabled))
    const selected = entry?.actions.find(candidate => candidate.key === action.actionKey)
    if (!entry || !selected || session.status !== 'active') throw new McpActionError('conflict', new ProjectCopyText('/source_b2c36694cd6ba8e9324eb51b', 'Choose an available player-visible action on this AVG item.'))
    return { view, session, text: `${entry.name} · ${selected.label}`, item: selected }
  }
  const choice = view.choices.find(item => item.key === action.choiceKey && item.available)
  if (!choice) throw new McpActionError('conflict', new ProjectCopyText('/source_8a6b9ea784d8cfc67619bbf2', 'Choose an available branch on the current AVG screen.'))
  return { view, session, text: choice.text }
}

export async function recoverMcpAvgAction(owner: Owner, sessionId: number, operationId: string) {
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, operationId]).first()
  if (!event || event.projectId !== owner.scope.projectId
    || !['presentation.beat.reached', 'narrative.choice.committed', 'avg.inventory.action.committed'].includes(event.type)) return undefined
  const through = event.type === 'narrative.choice.committed' ? await readNarrativeChoiceThroughSequenceV1(event) : event.sequence
  const { view, state } = await readBoundAvgPlayer(owner, sessionId, through)
  const plan = state.avgRules?.systemPlan
  const feedback = event.type === 'avg.inventory.action.committed' && plan?.version === 2
    ? plan.inventory.actions.find(action => action.key === parseEventPayload(event).actionKey)?.feedback || getProjectCopy().text('/source_99ddd128a7cdd644f482cd6a') : undefined
  return { ...view, commandId: operationId, eventType: event.type, eventSequence: event.sequence, ...(feedback && { feedback }) }
}

export function assertSameAvgSave(current: ProductRuntimeSession | undefined, approved: ProductRuntimeSession) {
  if (!current || current.kind !== 'avg' || current.id !== approved.id || current.projectId !== approved.projectId ||
    current.worldId !== approved.worldId || current.workId !== approved.workId || current.worldGroupId !== approved.worldGroupId ||
    current.productBuildId !== approved.productBuildId || current.productReleaseId !== approved.productReleaseId ||
    current.runtimeSourceHash !== approved.runtimeSourceHash || current.initialStateJson !== approved.initialStateJson) throw mcpUnavailable()
}

export async function applyMcpAvgAction(owner: Owner, auth: McpAuthorization, input: AvgAction, operationId: string) {
  const checked = await checkMcpAvgAction(owner, input)
  const common = { sessionId: input.sessionId, commandId: operationId, baseSequence: input.baseSequence, baseStateHash: input.baseStateHash }
  const assertMayCommit = async (tx: Transaction) => {
    await assertWorkspaceCommitAuthority(auth, tx)
    assertSameAvgSave(await tx.table<ProductRuntimeSession, number>(db.productRuntimeSessions.name).get(input.sessionId), checked.session)
  }
  if (input.action.type === 'reach-beat') {
    await reachAvgPresentationBeat({ ...common, beatKey: input.action.beatKey, snapshotKey: checked.snapshotKey }, assertMayCommit)
  } else if (input.action.type === 'item') {
    if (!checked.item) throw mcpUnavailable()
    await commitAvgInventoryActionV1({ ...common, actionKey: checked.item.key, target: checked.item.target }, assertMayCommit)
  } else {
    const choice = await commitNarrativeChoiceWithStateV1({ ...common, choiceKey: input.action.choiceKey }, assertMayCommit)
    const throughSequence = await readNarrativeChoiceThroughSequenceV1(choice.event)
    await ensureAvgAutomaticCheckpointV1(input.sessionId, { throughSequence, commandId: operationId + '.checkpoint', assertCurrent: async current => {
      assertSameAvgSave(current, checked.session)
      await assertWorkspaceCommitAuthority(auth)
    } })
  }
  await readAuthorizedWorkspace(auth)
  const result = await recoverMcpAvgAction(owner, input.sessionId, operationId)
  if (!result) throw new ProjectCopyError('/source_1ee7ce16e423c1bc804ce0c0', 'The original AVG player command could not be verified.')
  return result
}
