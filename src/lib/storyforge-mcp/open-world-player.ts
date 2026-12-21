import { getLang } from '../../i18n'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useWorldGroupStore } from '../../stores/world-group'
import { db } from '../db/schema'
import { executeTextOpenWorldActionV1, recoverTextOpenWorldPendingCommandV1 } from '../open-world/action-executor'
import { createTextOpenWorldActionRegistryV1 } from '../open-world/action-registry'
import { getTextOpenWorldCommandStatusV1 } from '../open-world/commands'
import { readTextOpenWorldFeedbackV1 } from '../open-world/feedback'
import { projectTextOpenWorldPlayerCharacterV1 } from '../open-world/player-character'
import { projectTextOpenWorldPlayerCombatV1 } from '../open-world/player-combat'
import { projectTextOpenWorldPlayerCraftingEconomyV1 } from '../open-world/player-crafting-economy'
import { projectTextOpenWorldPlayerEndingV1 } from '../open-world/player-ending'
import { projectTextOpenWorldPlayerHudV1 } from '../open-world/player-hud'
import { projectTextOpenWorldPlayerInventoryV1 } from '../open-world/player-inventory'
import { projectTextOpenWorldPlayerMapScreenV1 } from '../open-world/player-map'
import { projectTextOpenWorldPlayerFeedbackV1, projectTextOpenWorldPlayerNotificationsV1 } from '../open-world/player-notifications'
import { textOpenWorldPlayerPath } from '../open-world/player-navigation'
import { projectTextOpenWorldPlayerQuestLogV1, selectTextOpenWorldQuestLogActionsV1 } from '../open-world/player-quest-log'
import { projectTextOpenWorldPlayerVersionCompatibilityV1 } from '../open-world/player-version-compatibility'
import { projectTextOpenWorldPlayerWorldRecordV1 } from '../open-world/player-world-record'
import { projectTextOpenWorldScenesV1, selectTextOpenWorldSceneActionsV1 } from '../open-world/scene-projection'
import { assertTextOpenWorldVNextProjectionBindingV1, verifyTextOpenWorldVNextSessionBindingV1 } from '../open-world/session-binding'
import { deriveTextOpenWorldContextsV1 } from '../open-world/session-projection'
import { verifyProductRuntimeSessionSourceV1 } from '../product-production/preview-source'
import { readProductRuntimeState, readVerifiedProductRuntimeHeadV1 } from '../product/runtime-core'
import { assertInstanceBinding } from '../product/runtime-instances'
import type { ProductRuntimeSession, ProductRuntimeState, TextOpenWorldActionAvailabilityV1, TextOpenWorldSessionProjectionV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import type { McpCapturedModel } from './model'

type Owner = WorkspaceOwnershipResolution
type PlayerView = McpToolArguments['storyforge_open_world_player_view']
type OpenPlayer = McpToolArguments['storyforge_open_world_player_open']
type Action = McpToolArguments['storyforge_open_world_player_action']
type Resume = McpToolArguments['storyforge_open_world_player_resume']
export type McpOpenWorldDirectorExecution = { model: McpCapturedModel | undefined; onRunCreated: (runId: number) => Promise<void> }
type PlayerOffer = { label: string; description: string; subject?: string; price?: { amount: number; currency: string } }

const eventsThrough = (sessionId: number, sequence: number) => db.productRuntimeEvents.where('[sessionId+sequence]')
  .between([sessionId, 0], [sessionId, sequence], true, true).toArray()

export async function readOpenWorldSession(owner: Owner, sessionId: number) {
  const session = await assertInstanceBinding(sessionId, owner.scope).catch(() => { throw mcpUnavailable() })
  if (session.kind !== 'text-open-world') throw mcpUnavailable()
  const head = await readVerifiedProductRuntimeHeadV1(session)
  const projection = head.state.textOpenWorld
  const binding = projection ? await verifyTextOpenWorldVNextSessionBindingV1(session) : null
  if (binding) assertTextOpenWorldVNextProjectionBindingV1(projection, binding)
  const runtime = { sessionId, title: session.title, status: session.status, releaseId: session.productReleaseId,
    buildId: session.productBuildId, runtimeSourceHash: session.runtimeSourceHash,
    baseSequence: head.sequence, baseStateHash: head.stateHash }
  return { session, projection, runtime, binding, legacy: head.state.openWorld }
}

export async function readMcpOpenWorldPreferenceProduct(owner: Owner, sessionId: number) {
  const { projection, runtime, session } = await readOpenWorldSession(owner, sessionId)
  if (!projection || projection.runtimePackage.sourceManifest.kind !== 'world-release') throw mcpUnavailable()
  const { runtimePackage } = await verifyProductRuntimeSessionSourceV1({ scope: owner.scope, session })
  return { runtime, productKey: runtimePackage.definition.productKey }
}

function playerOpenConflict() {
  return new McpActionError('conflict', new ProjectCopyText('/source_b5472c964888a84861d0e16e', 'Read the player’s current save head and open that exact save again.'))
}

export async function prepareMcpOpenWorldPlayerOpen(owner: Owner, input: OpenPlayer) {
  const { session, runtime, binding } = await readOpenWorldSession(owner, input.sessionId)
  const groupId = owner.project.enableMultiWorld ? useWorldGroupStore.getState().activeGroupId : null
  if (owner.project.activeWorldId !== owner.scope.worldId || (session.worldGroupId ?? null) !== groupId) throw mcpUnavailable()
  if (runtime.baseSequence !== input.baseSequence || runtime.baseStateHash !== input.baseStateHash
    || runtime.runtimeSourceHash !== input.runtimeSourceHash) throw playerOpenConflict()
  if (!binding) await verifyProductRuntimeSessionSourceV1({ scope: owner.scope, session })
  return { path: textOpenWorldPlayerPath({ ...owner.scope, sessionId: input.sessionId }), runtime, groupId }
}

export async function readMcpOpenedOpenWorldPlayer(owner: Owner, approved: Awaited<ReturnType<typeof prepareMcpOpenWorldPlayerOpen>>,
  isCurrent: () => boolean) {
  const { useTextOpenWorldPlayerStore } = await import('../../stores/text-open-world-player')
  const { runtime: expected, path, groupId } = approved
  const deadline = performance.now() + 12_000
  while (isCurrent()) {
    const state = useTextOpenWorldPlayerStore.getState()
    if (state.scope?.projectId === owner.scope.projectId && state.scope.worldId === owner.scope.worldId
      && state.scope.workId === owner.scope.workId && state.worldGroupId === groupId && !state.loading && !state.error
      && state.selectedSessionId === expected.sessionId && state.selectedSession?.runtimeSourceHash === expected.runtimeSourceHash
      && state.selectedManifest) {
      const { session, runtime } = await readOpenWorldSession(owner, expected.sessionId)
      if (isCurrent() && runtime.releaseId === expected.releaseId && runtime.buildId === expected.buildId
        && runtime.runtimeSourceHash === expected.runtimeSourceHash && (session.worldGroupId ?? null) === groupId
        && runtime.baseSequence === state.runtimeState.lastSequence) {
        return { path, runtime, source: state.selectedSessionSource }
      }
      throw playerOpenConflict()
    }
    if (performance.now() >= deadline) break
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  throw new McpActionError('conflict', new ProjectCopyText('/source_b06743e660c543e2cea572d1', 'The connected StoryForge player did not load the selected save.'))
}

export function projectActionAvailability(projection: TextOpenWorldSessionProjectionV1) {
  return createTextOpenWorldActionRegistryV1(projection.runtimePackage).project(deriveTextOpenWorldContextsV1(projection).action)
}

function sceneOffers(scenes: ReturnType<typeof projectTextOpenWorldScenesV1>, actions: TextOpenWorldActionAvailabilityV1[]) {
  return selectTextOpenWorldSceneActionsV1(scenes, actions.filter(entry => entry.available)).flatMap(entry => {
    const targetKey = entry.targetScope === 'none' ? null : entry.validTargetKeys.length === 1 ? entry.validTargetKeys[0] : undefined
    if (targetKey === undefined) return []
    const action = { actionKey: entry.action.key, targetKey, label: entry.action.label, description: entry.action.description }
    return [{ ...action, choiceKey: null }, ...scenes.scenes.flatMap(scene => scene.fixedChoices
      .filter(choice => choice.actionKey === action.actionKey)
      .map(choice => ({ ...action, label: choice.label, description: choice.description, choiceKey: choice.key })))]
  })
}

function questOffers(entries: ReturnType<typeof projectTextOpenWorldPlayerQuestLogV1>['entries'], actions: TextOpenWorldActionAvailabilityV1[]) {
  return entries.flatMap(quest => selectTextOpenWorldQuestLogActionsV1(quest, actions).filter(entry => entry.available)
    .map(({ action }) => ({ actionKey: action.key, targetKey: quest.instanceKey, label: action.label, description: action.description, subject: quest.title })))
}

async function combatView(sessionId: number, projection: TextOpenWorldSessionProjectionV1, sequence: number) {
  const [events, checkpoints] = await Promise.all([eventsThrough(sessionId, sequence),
    db.productRuntimeCheckpoints.where('sessionId').equals(sessionId).filter(row => row.throughSequence <= sequence).toArray()])
  return projectTextOpenWorldPlayerCombatV1({ sessionId, projection, events, checkpoints, projectedActions: projectActionAvailability(projection) })
}

async function readLegacyView(owner: Owner, session: ProductRuntimeSession, state: ProductRuntimeState['openWorld'], view: PlayerView['view']) {
  if (!state) throw mcpUnavailable()
  const { runtimePackage } = await verifyProductRuntimeSessionSourceV1({ scope: owner.scope, session })
  if (runtimePackage.productType !== 'text-open-world' || !('openWorld' in runtimePackage) || !runtimePackage.openWorld) throw mcpUnavailable()
  const { regions, travelEdges } = runtimePackage.openWorld
  if (view === 'scene') {
    const region = regions.find(region => region.key === state.currentRegionKey)
    return { tick: state.tick, tickLimit: state.tickLimit, ended: state.ended,
      currentRegion: { title: region?.title, description: region?.description } }
  }
  if (view === 'map') return {
    regions: regions.map(region => ({ key: region.key, title: region.title, description: region.description,
      knowledge: state.regionKnowledge[region.key], current: region.key === state.currentRegionKey })),
    routes: travelEdges.filter(edge => edge.fromRegionKey === state.currentRegionKey
      || (edge.bidirectional && edge.toRegionKey === state.currentRegionKey)),
    travel: state.travel && { toRegionKey: state.travel.toRegionKey, remainingTicks: state.travel.remainingTicks },
  }
  if (view === 'quests') return { entries: state.questInstances.filter(quest => quest.status === 'revealed' || quest.status === 'active')
    .map(quest => ({ instanceKey: quest.instanceKey, title: quest.title, description: quest.description,
      category: quest.category, status: quest.status, deadlineTick: quest.deadlineTick })) }
  return null
}

export async function readMcpOpenWorldPlayer(owner: Owner, args: PlayerView, visibleReleaseIds?: ReadonlySet<number>) {
  const { sessionId, view = 'scene' } = args
  const { session, projection, runtime, legacy } = await readOpenWorldSession(owner, sessionId)
  const compatibility = view === 'versions'
    ? await projectTextOpenWorldPlayerVersionCompatibilityV1({ scope: owner.scope, currentSessionId: sessionId, visibleReleaseIds }) : undefined
  if (!projection) return { ...runtime, rules: 'legacy', view, data: compatibility ?? await readLegacyView(owner, session, legacy, view) }
  const rules = projection.runtimePackage.sourceManifest.kind === 'world-release' ? 'current' : 'historical'
  const events = () => eventsThrough(sessionId, runtime.baseSequence)
  const response = { ...runtime, rules, view }
  const locale = getLang()
  switch (view) {
    case 'scene': {
      const scenes = projectTextOpenWorldScenesV1(projection)
      return { ...response, data: { hud: projectTextOpenWorldPlayerHudV1(projection, locale), scenes,
        actions: sceneOffers(scenes, projectActionAvailability(projection)),
        ending: projectTextOpenWorldPlayerEndingV1({ projection, sessionStatus: session.status }) } }
    }
    case 'map': return { ...response, data: projectTextOpenWorldPlayerMapScreenV1(projection) }
    case 'quests': {
      const quests = projectTextOpenWorldPlayerQuestLogV1({ sessionId, projection, events: await events() }, locale)
      return { ...response, data: { ...quests, actions: questOffers(quests.entries, projectActionAvailability(projection)) } }
    }
    case 'character': return { ...response, data: projectTextOpenWorldPlayerCharacterV1(projection) }
    case 'inventory': return { ...response, data: projectTextOpenWorldPlayerInventoryV1(projection) }
    case 'economy': return { ...response, data: projectTextOpenWorldPlayerCraftingEconomyV1({ sessionId, projection, runtimeEventSequence: runtime.baseSequence }) }
    case 'combat': return { ...response, data: await combatView(sessionId, projection, runtime.baseSequence) }
    case 'world-record': return { ...response, data: projectTextOpenWorldPlayerWorldRecordV1({ sessionId, projection, events: await events() }) }
    case 'notifications': return { ...response, data: projectTextOpenWorldPlayerNotificationsV1({ sessionId, projection, events: await events() }) }
    case 'versions': return { ...response, data: compatibility }
  }
}

async function readVisibleOffer(projection: TextOpenWorldSessionProjectionV1, input: Action): Promise<PlayerOffer | undefined> {
  const { sessionId, baseSequence, action } = input
  const selected = (candidate: { actionKey: string; targetKey: string | null }) =>
    candidate.actionKey === action.actionKey && candidate.targetKey === action.targetKey
  switch (action.surface) {
    case 'scene': return sceneOffers(projectTextOpenWorldScenesV1(projection), projectActionAvailability(projection))
      .find(entry => selected(entry) && entry.choiceKey === (action.choiceKey ?? null))
    case 'map': return projectTextOpenWorldPlayerMapScreenV1(projection).locations
      .flatMap(location => [...location.ordinaryTravelOptions, ...(location.fastTravelOption ? [location.fastTravelOption] : [])])
      .map(entry => ({ ...entry, targetKey: entry.destinationLocationKey, subject: entry.destinationTitle }))
      .find(entry => entry.available && selected(entry))
    case 'quests': {
      const log = projectTextOpenWorldPlayerQuestLogV1({ sessionId, projection, events: await eventsThrough(sessionId, baseSequence) })
      return questOffers(log.entries, projectActionAvailability(projection)).find(selected)
    }
    case 'inventory': return projectTextOpenWorldPlayerInventoryV1(projection).items
      .flatMap(item => Object.values(item.actions).flatMap(offer => offer?.available ? [{ ...offer, subject: item.title }] : []))
      .find(selected)
    case 'economy': {
      const economy = projectTextOpenWorldPlayerCraftingEconomyV1({ sessionId, projection, runtimeEventSequence: baseSequence })
      const offers = action.kind === 'craft' ? economy.crafting.learnedRecipes : economy.vendors.filter(vendor => vendor.available)
        .flatMap(vendor => action.kind === 'buy' ? vendor.buy : vendor.sell)
      const selectedOffer = offers.find(entry => entry.available && action.quantity <= entry.maximumQuantity &&
        entry.action?.available && selected(entry.action) &&
        (!('itemKey' in action) || ('itemKey' in entry.action && entry.action.itemKey === action.itemKey)))
      if (!selectedOffer?.action) return undefined
      return { ...selectedOffer.action, subject: selectedOffer.title,
        ...('unitPrice' in selectedOffer && { price: { amount: selectedOffer.unitPrice * action.quantity, currency: economy.currency.label } }) }
    }
    case 'combat': {
      const combat = await combatView(sessionId, projection, baseSequence)
      const command = combat?.actions.find(entry => entry.available && entry.actionKey === action.actionKey &&
        (entry.fixedTargetKey !== null ? action.targetKey === entry.fixedTargetKey
          : action.targetKey === null ? !entry.validEnemyTargetKeys.length : entry.validEnemyTargetKeys.includes(action.targetKey)))
      if (command) return { ...command, subject: combat?.enemies.find(enemy => enemy.combatantKey === action.targetKey)?.label }
      const respawn = combat?.recovery.respawnActions.find(entry => entry.available && entry.actionKey === action.actionKey && action.targetKey === null)
      return respawn && { label: respawn.title, description: '' }
    }
  }
}

export async function checkMcpOpenWorldAction(owner: Owner, input: Action) {
  const { session, projection, runtime } = await readOpenWorldSession(owner, input.sessionId)
  if (!projection || projection.runtimePackage.sourceManifest.kind !== 'world-release' || session.status !== 'active') throw mcpUnavailable()
  if (runtime.baseSequence !== input.baseSequence || runtime.baseStateHash !== input.baseStateHash || runtime.runtimeSourceHash !== input.runtimeSourceHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_8e2c0ea176ac648c4ad1a994', 'Refresh the player screen and choose an action on the exact frozen save head.'))
  }
  if (projection.protocol.pendingCommandId) throw new McpActionError('conflict', new ProjectCopyText('/source_2fca1628e21e4b03ff944b64', 'The save has a native command awaiting settlement.'))
  const offer = await readVisibleOffer(projection, input)
  if (!offer) throw mcpUnavailable()
  return { runtime, review: { label: offer.label, description: offer.description, location: projectTextOpenWorldPlayerHudV1(projection).location.title,
    baseSequence: input.baseSequence, quantity: 'quantity' in input.action ? input.action.quantity : undefined,
    subject: offer.subject, price: offer.price } }
}

const nativePlayerCommandId = (operationId: string) => `mcp.open-world.${operationId}`

export async function recoverMcpOpenWorldAction(owner: Owner, sessionId: number, operationId: string, director?: { runId?: number }) {
  const { runtime, projection } = await readOpenWorldSession(owner, sessionId)
  if (!projection) return undefined
  const commandId = nativePlayerCommandId(operationId)
  const status = await getTextOpenWorldCommandStatusV1({ sessionId, commandId })
  if (status.status !== 'committed' || status.envelope.actorKey !== 'player') return undefined
  const receipt = await readNativeOpenWorldFeedback(runtime, status)
  if (!director || receipt.phase !== 'terminal') return receipt
  const { readMcpOpenWorldDirectorResult } = await import('./open-world-director')
  return { ...receipt, director: await readMcpOpenWorldDirectorResult(owner, sessionId, receipt.commandId, director.runId) }
}

async function readNativeOpenWorldFeedback(
  runtime: Awaited<ReturnType<typeof readOpenWorldSession>>['runtime'],
  status: Extract<Awaited<ReturnType<typeof getTextOpenWorldCommandStatusV1>>, { status: 'committed' }>,
) {
  const { sessionId } = runtime
  const { commandId } = status.envelope
  const receipt = await readTextOpenWorldFeedbackV1({ sessionId, commandId })
  const sequence = receipt.resultingSequence ?? status.envelope.baseSequence
  const historical = await readProductRuntimeState(sessionId, sequence)
  if (!historical.textOpenWorld) throw new ProjectCopyError('/source_bb88288c3a0aad840e531d39', 'Missing native player action projection.')
  const notifications = projectTextOpenWorldPlayerNotificationsV1({ sessionId, projection: historical.textOpenWorld, events: await eventsThrough(sessionId, sequence) })
  return { sessionId, commandId, runtimeSourceHash: runtime.runtimeSourceHash, phase: receipt.phase, status: receipt.status,
    baseSequence: receipt.baseSequence, resultingSequence: receipt.resultingSequence, resultingStateHash: receipt.resultingStateHash,
    // Native follow-up events can advance the save after the action settles.
    // Preserve the command's original evidence separately from the verified
    // head observed when this reply was assembled (including on recovery).
    observedSaveHead: runtime.baseSequence >= sequence
      ? { baseSequence: runtime.baseSequence, baseStateHash: runtime.baseStateHash } : null,
    outcomeCommitted: receipt.outcomeCommitted, evidenceEventSequences: receipt.evidenceEventSequences, receiptHash: receipt.receiptHash,
    presentation: projectTextOpenWorldPlayerFeedbackV1(receipt, notifications), location: projectTextOpenWorldPlayerHudV1(historical.textOpenWorld).location }
}

export async function readMcpOpenWorldPending(owner: Owner, sessionId: number) {
  const { session, projection, runtime } = await readOpenWorldSession(owner, sessionId)
  const commandId = projection?.protocol.pendingCommandId
  if (!commandId || !projection || session.status !== 'active'
    || projection.runtimePackage.sourceManifest.kind !== 'world-release') return { ...runtime, pending: null }
  const status = await getTextOpenWorldCommandStatusV1({ sessionId, commandId })
  if (status.status !== 'committed' || status.receipt.eventSequence !== projection.protocol.pendingCommandSequence) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_7c6fa3eb4a49e95dc6cf6b29', 'The native pending command changed. Inspect the save again.'))
  }
  const action = createTextOpenWorldActionRegistryV1(projection.runtimePackage).get(status.envelope.actionKey)?.action
  if (!action) throw mcpUnavailable()
  return { ...runtime, pending: { commandId, requestFingerprint: status.receipt.requestFingerprint,
    actor: status.envelope.actorKey, label: action.label, description: action.description,
    location: projectTextOpenWorldPlayerHudV1(projection).location.title } }
}

export async function checkMcpOpenWorldResume(owner: Owner, input: Resume) {
  const current = await readMcpOpenWorldPending(owner, input.sessionId)
  const { pending } = current
  if (!pending || current.runtimeSourceHash !== input.runtimeSourceHash ||
    current.baseSequence !== input.baseSequence || current.baseStateHash !== input.baseStateHash ||
    pending.commandId !== input.commandId || pending.requestFingerprint !== input.requestFingerprint) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_9ace4c2625303d836223f1dd', 'Inspect the original pending command and use its exact frozen save head.'))
  }
  return { current, review: { label: pending.label, description: pending.description, location: pending.location,
    baseSequence: current.baseSequence, subject: pending.commandId } }
}

export async function recoverMcpOpenWorldResume(owner: Owner, sessionId: number, original: Pick<Resume, 'commandId' | 'requestFingerprint'>) {
  const { runtime, projection } = await readOpenWorldSession(owner, sessionId)
  if (!projection || projection.runtimePackage.sourceManifest.kind !== 'world-release') return undefined
  const status = await getTextOpenWorldCommandStatusV1({ sessionId, commandId: original.commandId })
  if (status.status !== 'committed' || status.receipt.requestFingerprint !== original.requestFingerprint) return undefined
  return { ...await readNativeOpenWorldFeedback(runtime, status), requestFingerprint: status.receipt.requestFingerprint }
}

export async function resumeMcpOpenWorldCommand(owner: Owner, auth: McpAuthorization, input: Resume) {
  await checkMcpOpenWorldResume(owner, input)
  const receipt = await recoverTextOpenWorldPendingCommandV1(input.sessionId, {
    commandId: input.commandId, requestFingerprint: input.requestFingerprint,
    expectedHeadSequence: input.baseSequence, expectedHeadHash: input.baseStateHash,
    signal: auth.signal,
    assertMaySettle: async (session, transaction) => {
      await assertWorkspaceCommitAuthority(auth, transaction)
      if (session.id !== input.sessionId || session.projectId !== owner.scope.projectId || session.worldId !== owner.scope.worldId ||
        session.workId !== owner.scope.workId || session.runtimeSourceHash !== input.runtimeSourceHash) throw mcpUnavailable()
    },
  }).catch(error => {
    if (auth.signal.aborted) throw mcpUnavailable()
    throw error
  })
  const actual = await recoverMcpOpenWorldResume(await readAuthorizedWorkspace(auth), input.sessionId, input)
  if (!receipt || actual?.phase !== 'terminal' || actual.receiptHash !== receipt.receiptHash) {
    throw new ProjectCopyError('/source_1fa4d0c7fb9be83207857253', 'The original native command settlement could not be verified.')
  }
  return actual
}

export async function executeMcpOpenWorldAction(owner: Owner, auth: McpAuthorization, input: Action, operationId: string, director?: McpOpenWorldDirectorExecution) {
  await checkMcpOpenWorldAction(owner, input)
  const { action } = input
  return commitMcpOpenWorldPlayerCommand(owner, auth, input, { actionKey: action.actionKey, targetKey: action.targetKey,
    ...(action.surface === 'economy' && { quantity: action.quantity, ...('itemKey' in action && { itemKey: action.itemKey }) }),
    source: action.surface === 'scene' && action.choiceKey ? 'fixed-choice' : 'system-action',
  }, operationId, director)
}

export async function commitMcpOpenWorldPlayerCommand(owner: Owner, auth: McpAuthorization,
  input: Pick<Action, 'sessionId' | 'runtimeSourceHash' | 'baseSequence' | 'baseStateHash'>,
  command: Pick<Parameters<typeof executeTextOpenWorldActionV1>[0], 'actionKey' | 'targetKey' | 'quantity' | 'itemKey' | 'source' | 'runtimeIntentAuthorization'>,
  operationId: string, director?: McpOpenWorldDirectorExecution) {
  const { sessionId } = input
  let directorRunId: number | undefined
  const direction = director && await (await import('./open-world-director')).prepareMcpOpenWorldDirectorAction(owner, auth, input, director.model, async runId => {
    await director.onRunCreated(runId)
    directorRunId = runId
  })
  const receipt = await executeTextOpenWorldActionV1({ ...command, ...direction, sessionId,
    commandId: nativePlayerCommandId(operationId), expectedBaseSequence: input.baseSequence, expectedBaseStateHash: input.baseStateHash, confirmed: true,
    assertCommitAuthority: async session => {
      await assertWorkspaceCommitAuthority(auth)
      if (session.id !== sessionId || session.projectId !== owner.scope.projectId || session.worldId !== owner.scope.worldId ||
        session.workId !== owner.scope.workId || session.runtimeSourceHash !== input.runtimeSourceHash) throw mcpUnavailable()
    } })
  if (receipt.phase === 'preflight') throw new McpActionError('conflict', new ProjectCopyText('/source_b51132f90a498bd46312992a', 'The action is no longer available on the approved save head.'))
  const recovered = await recoverMcpOpenWorldAction(await readAuthorizedWorkspace(auth), sessionId, operationId, director && { runId: directorRunId })
  if (!recovered || recovered.receiptHash !== receipt.receiptHash) throw new ProjectCopyError('/source_e816ac211c6869b01a2c990a', 'The exact native player feedback could not be verified.')
  return { state: recovered.phase === 'terminal' ? 'committed' as const : 'needs_verification' as const, result: recovered }
}
