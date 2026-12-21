import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { startAiTownInitialSceneV1 } from '../ai-town/launch'
import {
  advanceAiTownTimeV1, moveAiTownPlayerV1, performAiTownActionV1, resolveAiTownEventSeedV1,
  resolveAiTownMajorChangeV1, runAiTownOfflineBatchV1, type AiTownCommitAuthorityV1,
} from '../ai-town/runtime-commands'
import { projectAiTownObservableRelationshipsV1, readAiTownPlayerScreenV1 } from '../ai-town/runtime-view'
import { projectChatPlayerMessages } from '../character-interaction/player-messages'
import { db } from '../db/schema'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { branchProductRuntimeSession, createProductRuntimeCheckpoint, readLatestSessionEventSequenceV1, readProductRuntimeState, verifyProductRuntimeCheckpoint } from '../product/runtime-core'
import type { ProductRuntimeEventType, ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { listMcpRuntimeCheckpoints, recoverMcpRuntimeCheckpoint, summarizeMcpCheckpoint } from './runtime-checkpoints'

type Owner = WorkspaceOwnershipResolution
type Action = McpToolArguments['storyforge_town_player_action']
type History = McpToolArguments['storyforge_town_player_history']
type Checkpoint = McpToolArguments['storyforge_town_player_checkpoint_save']
type Branch = McpToolArguments['storyforge_town_player_fork']
type Head = Pick<Action, 'baseSequence' | 'baseStateHash' | 'sessionId'>
export type TownPlayerConsent = { title: string; day: number; slot: string; baseSequence: number; action: string;
  target?: string; note?: string; detail?: string; days?: number; digestCount?: number; messageCount?: number; branchCount?: number }

const moved = () => new McpActionError('conflict', new ProjectCopyText('/source_a668303e6fcd18c2f17aaa0d', 'This AI town save advanced. Read its current player screen first.'))

export async function readTown(owner: Owner, sessionId: number) {
  if (!evaluateCurrentProductEntryV1('upper.ai-town').enterable) throw mcpUnavailable()
  return readAiTownPlayerScreenV1(owner.scope, sessionId).catch(() => { throw mcpUnavailable() })
}

export async function readMcpTownView(owner: Owner, sessionId: number) {
  return (await readTown(owner, sessionId)).summary
}

export async function checkMcpTownHead(owner: Owner, input: Head) {
  const native = await readTown(owner, input.sessionId)
  if (native.summary.baseSequence !== input.baseSequence || native.summary.baseStateHash !== input.baseStateHash) throw moved()
  return native
}

export function assertSameTownSave(current: ProductRuntimeSession, approved: ProductRuntimeSession) {
  if (current.id !== approved.id || current.kind !== approved.kind || current.projectId !== approved.projectId || current.worldId !== approved.worldId ||
    current.workId !== approved.workId || current.productReleaseId !== approved.productReleaseId || current.productBuildId !== approved.productBuildId ||
    current.runtimeSourceHash !== approved.runtimeSourceHash || current.initialStateJson !== approved.initialStateJson) throw moved()
}

function makeConsent(summary: Awaited<ReturnType<typeof readMcpTownView>>, action: string): TownPlayerConsent {
  return { title: summary.title, day: summary.day, slot: summary.slot, baseSequence: summary.baseSequence, action }
}

export async function readMcpTownHistory(owner: Owner, input: History) {
  const { summary, state } = await checkMcpTownHead(owner, input)
  const throughSequence = input.throughSequence ?? summary.baseSequence
  if (throughSequence > summary.baseSequence) throw moved()
  const original = throughSequence === summary.baseSequence ? state : await readProductRuntimeState(input.sessionId, throughSequence)
  const { town, interaction } = original
  if (!town || !interaction || original.lastSequence !== throughSequence) throw mcpUnavailable()
  const before = input.beforeDay
  if (before !== undefined && !town.dailyDigests.some(digest => digest.day === before)) throw mcpUnavailable()
  const matching = town.dailyDigests.filter(digest => before === undefined || digest.day < before)
  const archive = matching.slice(-20)
  const messages = before === undefined ? projectChatPlayerMessages(interaction).slice(-35) : []
  const relationships = before === undefined ? projectAiTownObservableRelationshipsV1(town) : []
  const entry = { playerMessages: messages, relationships, publicEvents: before === undefined ? town.latestPublicEvents : [],
    publicDigests: archive, throughSequence, day: town.day, nextBeforeDay: matching.length > archive.length ? archive[0].day : null }
  const review: TownPlayerConsent = { ...makeConsent(summary, 'history'), baseSequence: throughSequence, day: town.day, slot: town.slot,
    digestCount: archive.length, messageCount: messages.length }
  return { summary, entry, review }
}

export async function checkMcpTownAction(owner: Owner, input: Action) {
  const native = await checkMcpTownHead(owner, input)
  const { summary } = native
  if (summary.status !== 'active') throw moved()
  const action = input.action
  const review = makeConsent(summary, action.type)
  switch (action.type) {
    case 'enter':
      if (summary.scene || !native.interaction.sceneTemplates.length) throw moved()
      review.target = native.interaction.sceneTemplates[0].title
      break
    case 'move': {
      const location = summary.locations.find(row => row.key === action.locationKey)
      if (!location?.canMove) throw moved()
      review.target = location.title
      break
    }
    case 'act': {
      const resident = summary.residents.find(row => row.residentKey === action.residentKey)
      if (summary.actionsRemaining < 1 || (action.residentKey && !resident)) throw moved()
      review.target = resident?.name
      review.detail = action.kind
      review.note = action.note
      break
    }
    case 'event': {
      const event = summary.events.find(row => row.key === action.seedKey)
      if (!event?.available) throw moved()
      review.target = event.title
      break
    }
    case 'offline':
      if (!summary.offline.enabled || action.days > summary.offline.maximumDays) {
        throw new McpActionError('invalid_input', new ProjectCopyText('/source_2edccb86a488ca4cfd388f2c', 'Choose an offline duration allowed by this town’s frozen rules.'))
      }
      review.days = action.days
      break
    case 'major-change': {
      const candidate = native.town.pendingMajorChanges.find(row => row.candidateKey === action.candidateKey && row.status === 'pending')
      if (!candidate) throw moved()
      review.target = candidate.title
      review.note = candidate.summary
      review.detail = action.decision
      break
    }
    case 'wait': break
  }
  return { ...native, review }
}

function expectedEventType(action: Action['action']): ProductRuntimeEventType {
  switch (action.type) {
    case 'enter': return 'interaction.scene.started'
    case 'move': return 'town.player.moved'
    case 'act': return 'town.action.performed'
    case 'wait': return 'town.time.advanced'
    case 'event': return 'town.event.resolved'
    case 'offline': return 'town.offline-batch.completed'
    case 'major-change': return action.decision === 'accepted' ? 'town.major-change.accepted' : 'town.major-change.rejected'
  }
}

const ACTION_EVENTS = new Set<ProductRuntimeEventType>(['interaction.scene.started', 'town.player.moved', 'town.action.performed',
  'town.time.advanced', 'town.event.resolved', 'town.offline-batch.completed', 'town.major-change.accepted', 'town.major-change.rejected'])

export async function recoverMcpTownAction(owner: Owner, sessionId: number, operationId: string) {
  const { summary, session } = await readTown(owner, sessionId)
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, operationId]).first()
  if (!event || event.projectId !== owner.scope.projectId || (event.worldGroupId ?? null) !== (session.worldGroupId ?? null) ||
    event.sequence > summary.baseSequence || !ACTION_EVENTS.has(event.type)) return undefined
  return { ...summary, eventSequence: event.sequence, eventType: event.type, commandId: operationId }
}

export async function applyMcpTownAction(owner: Owner, auth: McpAuthorization, input: Action, operationId: string) {
  const { session } = await checkMcpTownAction(owner, input)
  const { action } = input
  const envelope = { sessionId: input.sessionId, commandId: operationId, baseSequence: input.baseSequence, baseStateHash: input.baseStateHash }
  const assertCommit: AiTownCommitAuthorityV1 = async (current, transaction) => {
    assertSameTownSave(current, session)
    await assertWorkspaceCommitAuthority(auth, transaction)
  }
  switch (action.type) {
    case 'enter':
      await startAiTownInitialSceneV1({ ...envelope, authority: { ...envelope, assertCommitAuthority: async current => {
        assertSameTownSave(current, session)
        await assertWorkspaceCommitAuthority(auth)
      } } })
      break
    case 'move': await moveAiTownPlayerV1({ ...envelope, locationKey: action.locationKey }, assertCommit); break
    case 'act': await performAiTownActionV1({ ...envelope, kind: action.kind, targetResidentKey: action.residentKey, note: action.note }, assertCommit); break
    case 'wait': await advanceAiTownTimeV1(envelope, assertCommit); break
    case 'event': await resolveAiTownEventSeedV1({ ...envelope, seedKey: action.seedKey }, assertCommit); break
    case 'offline': await runAiTownOfflineBatchV1({ ...envelope, days: action.days }, assertCommit); break
    case 'major-change': await resolveAiTownMajorChangeV1({ ...envelope, candidateKey: action.candidateKey, resolution: action.decision }, assertCommit); break
  }
  const result = await recoverMcpTownAction(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!result || result.eventType !== expectedEventType(action) || result.eventSequence !== input.baseSequence + 1) {
    throw new ProjectCopyError('/source_1a4a48d076c988f4b822838c', 'The original AI town event could not be verified.')
  }
  return result
}

export async function listMcpTownCheckpoints(owner: Owner, input: McpToolArguments['storyforge_town_player_checkpoint_list']) {
  const { session } = await readTown(owner, input.sessionId)
  return listMcpRuntimeCheckpoints(session, input.beforeCheckpointId)
}

export async function checkMcpTownCheckpoint(owner: Owner, input: Checkpoint) {
  const { session, summary } = await checkMcpTownHead(owner, input)
  return { session, review: { ...makeConsent(summary, 'checkpoint'), target: input.name } }
}

export async function recoverMcpTownCheckpoint(owner: Owner, sessionId: number, operationId: string) {
  const { session } = await readTown(owner, sessionId)
  return recoverMcpRuntimeCheckpoint(session, operationId)
}

export async function saveMcpTownCheckpoint(owner: Owner, auth: McpAuthorization, input: Checkpoint, operationId: string) {
  const { session } = await checkMcpTownCheckpoint(owner, input)
  const checkpoint = await createProductRuntimeCheckpoint({ sessionId: input.sessionId, name: input.name, throughSequence: input.baseSequence }, {
    commandId: operationId, expectedStateHash: input.baseStateHash, assertCurrent: async current => {
      assertSameTownSave(current, session)
      await assertWorkspaceCommitAuthority(auth)
      if (await readLatestSessionEventSequenceV1(input.sessionId) !== input.baseSequence) throw moved()
    },
  })
  const result = await recoverMcpTownCheckpoint(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!result || result.checkpointId !== checkpoint.id) throw new ProjectCopyError('/source_be07cbd8d726a70f99c9b543', 'The original AI town checkpoint could not be verified.')
  return result
}

export async function checkMcpTownFork(owner: Owner, input: Branch) {
  const source = input.source
  if (source.kind === 'head') {
    const { session, summary } = await checkMcpTownHead(owner, { ...source, sessionId: input.sessionId })
    return { session, throughSequence: summary.baseSequence, checkpoint: undefined, review: { ...makeConsent(summary, 'fork'), target: input.title } }
  }
  const { session, summary } = await readTown(owner, input.sessionId)
  const checkpoint = await db.productRuntimeCheckpoints.get(source.checkpointId)
  if (!checkpoint || checkpoint.sessionId !== session.id || checkpoint.projectId !== session.projectId ||
    (checkpoint.worldGroupId ?? null) !== (session.worldGroupId ?? null)) throw mcpUnavailable()
  if (summarizeMcpCheckpoint(checkpoint).checkpointHash !== source.checkpointHash || !await verifyProductRuntimeCheckpoint(source.checkpointId)) throw moved()
  return { session, throughSequence: checkpoint.throughSequence, checkpoint,
    review: { ...makeConsent(summary, 'fork'), baseSequence: checkpoint.throughSequence, target: input.title, detail: checkpoint.name } }
}

const branchSeed = (operationId: string) => 'mcp-town-branch:' + operationId

export async function recoverMcpTownFork(owner: Owner, parentSessionId: number, operationId: string) {
  const { session: parent } = await readTown(owner, parentSessionId)
  const rows = await db.productRuntimeSessions.where('projectId').equals(owner.scope.projectId)
    .filter(row => row.seed === branchSeed(operationId) && row.parentSessionId === parentSessionId).toArray()
  if (rows.length !== 1 || rows[0].id == null) return undefined
  const { session } = await readTown(owner, rows[0].id)
  if (session.runtimeSourceHash !== parent.runtimeSourceHash) return undefined
  return { sessionId: session.id, title: session.title, runtimeSourceHash: session.runtimeSourceHash,
    parentSessionId, parentThroughSequence: session.parentThroughSequence }
}

export async function forkMcpTownSave(owner: Owner, auth: McpAuthorization, input: Branch, operationId: string) {
  const { session, throughSequence, checkpoint } = await checkMcpTownFork(owner, input)
  const child = await branchProductRuntimeSession({ parentSessionId: input.sessionId, throughSequence,
    title: input.title, seed: branchSeed(operationId) }, async current => {
    assertSameTownSave(current, session)
    await assertWorkspaceCommitAuthority(auth)
    if (checkpoint) {
      const latest = await db.productRuntimeCheckpoints.get(checkpoint.id!)
      if (!latest || latest.sessionId !== checkpoint.sessionId || latest.projectId !== checkpoint.projectId ||
        latest.stateJson !== checkpoint.stateJson || latest.stateHash !== checkpoint.stateHash ||
        latest.throughSequence !== checkpoint.throughSequence || latest.name !== checkpoint.name) throw moved()
    } else if (await readLatestSessionEventSequenceV1(input.sessionId) !== throughSequence) throw moved()
  })
  const result = await recoverMcpTownFork(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!result || result.sessionId !== child.id || result.parentThroughSequence !== throughSequence) throw new ProjectCopyError('/source_a731bd774dc31263988c1376', 'The original AI town branch could not be verified.')
  return result
}
