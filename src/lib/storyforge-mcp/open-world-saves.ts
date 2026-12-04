import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { canonicalStringify } from '../agent/run/hash'
import { db } from '../db/schema'
import { inspectTextOpenWorldCheckpointV1 } from '../open-world/checkpoints'
import { branchTextOpenWorldPlayerSaveV1, createTextOpenWorldManualSaveV1, projectTextOpenWorldPlayerSavesV1 } from '../open-world/player-saves'
import { projectTextOpenWorldPlayerHudV1 } from '../open-world/player-hud'
import { readProductRuntimeState, verifyProductRuntimeCheckpoint } from '../product/runtime-core'
import { readBoundInstances } from '../product/runtime-instances'
import type { ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readOpenWorldSession } from './open-world-player'
import { listMcpRuntimeCheckpoints, readMcpRuntimeCheckpoint, recoverMcpRuntimeCheckpoint,
  summarizeMcpCheckpointForList } from './runtime-checkpoints'

type Owner = WorkspaceOwnershipResolution
type Save = McpToolArguments['storyforge_open_world_player_checkpoint_save']
type Fork = McpToolArguments['storyforge_open_world_player_fork']
type NativeSave = Awaited<ReturnType<typeof readOpenWorldSession>>

const saveChanged = () => new McpActionError('conflict', 'Refresh the exact native save or checkpoint before requesting this operation.')

function sameBinding(left: ProductRuntimeSession, right: ProductRuntimeSession) {
  return left.projectId === right.projectId && left.worldId === right.worldId && left.workId === right.workId
    && (left.worldGroupId ?? null) === (right.worldGroupId ?? null) && left.kind === right.kind
    && left.productReleaseId === right.productReleaseId && left.productBuildId === right.productBuildId
    && left.runtimeSourceHash === right.runtimeSourceHash
}

async function assertSaveAuthority(auth: McpAuthorization, current: ProductRuntimeSession, expected: ProductRuntimeSession) {
  if (current.id !== expected.id || !sameBinding(current, expected) || current.initialStateJson !== expected.initialStateJson) throw saveChanged()
  await assertWorkspaceCommitAuthority(auth)
}

function saveReview(save: NativeSave, label: string, baseSequence = save.runtime.baseSequence) {
  const location = save.projection ? projectTextOpenWorldPlayerHudV1(save.projection).location.title : save.session.title
  return { location, label, description: '', baseSequence }
}

export async function listMcpOpenWorldSaves(owner: Owner, sessionId: number) {
  const { session } = await readOpenWorldSession(owner, sessionId)
  return projectTextOpenWorldPlayerSavesV1({ owner: { scope: owner.scope, worldGroupId: session.worldGroupId ?? null }, currentSessionId: sessionId })
}

export async function listMcpOpenWorldCheckpoints(owner: Owner, args: McpToolArguments['storyforge_open_world_player_checkpoint_list']) {
  const { session } = await readOpenWorldSession(owner, args.sessionId)
  return listMcpRuntimeCheckpoints(session, args.beforeCheckpointId, summarizeMcpCheckpointForList)
}

export async function inspectMcpOpenWorldCheckpoint(owner: Owner, sessionId: number, checkpointId: number) {
  const save = await readOpenWorldSession(owner, sessionId)
  const checkpoint = await readMcpRuntimeCheckpoint(save.session, checkpointId)
  const inspection = save.projection ? await inspectTextOpenWorldCheckpointV1(checkpointId) : null
  const valid = inspection?.valid ?? await verifyProductRuntimeCheckpoint(checkpointId)
  if (canonicalStringify(checkpoint) !== canonicalStringify(await readMcpRuntimeCheckpoint(save.session, checkpointId))) throw saveChanged()
  return { ...summarizeMcpCheckpointForList(checkpoint), valid, inspection }
}

export async function previewMcpOpenWorldSave(owner: Owner, input: Save) {
  const save = await readOpenWorldSession(owner, input.sessionId)
  if (save.session.productReleaseId == null) throw mcpUnavailable()
  if (save.runtime.baseSequence !== input.baseSequence || save.runtime.baseStateHash !== input.baseStateHash || save.projection?.protocol.pendingCommandId) {
    throw saveChanged()
  }
  return { save, review: saveReview(save, input.name) }
}

export async function recoverMcpOpenWorldCheckpoint(owner: Owner, sessionId: number, operationId: string) {
  const { session, projection } = await readOpenWorldSession(owner, sessionId)
  const checkpoint = await recoverMcpRuntimeCheckpoint(session, operationId)
  if (!checkpoint?.checkpointId || (projection && !(await inspectTextOpenWorldCheckpointV1(checkpoint.checkpointId)).valid)) return undefined
  return checkpoint
}

export async function saveMcpOpenWorldCheckpoint(owner: Owner, auth: McpAuthorization, input: Save, operationId: string) {
  const { save } = await previewMcpOpenWorldSave(owner, input)
  const checkpoint = await createTextOpenWorldManualSaveV1({ owner: { scope: owner.scope, worldGroupId: save.session.worldGroupId ?? null },
    sessionId: input.sessionId, name: input.name, expectedThroughSequence: input.baseSequence }, {
    commandId: operationId, expectedStateHash: input.baseStateHash, assertCurrent: session => assertSaveAuthority(auth, session, save.session),
  })
  const actual = await recoverMcpOpenWorldCheckpoint(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!actual || actual.checkpointId !== checkpoint.id) throw new Error('The exact native open world checkpoint could not be verified.')
  return actual
}

export async function previewMcpOpenWorldFork(owner: Owner, input: Fork) {
  const save = await readOpenWorldSession(owner, input.sessionId)
  if (save.session.productReleaseId == null) throw mcpUnavailable()
  const row = await readMcpRuntimeCheckpoint(save.session, input.checkpointId)
  const proof = await inspectMcpOpenWorldCheckpoint(owner, input.sessionId, input.checkpointId)
  if (!proof.valid || row.stateHash !== input.checkpointHash || proof.checkpointHash !== input.checkpointHash) throw saveChanged()
  const state = await readProductRuntimeState(input.sessionId, row.throughSequence)
  if (state.textOpenWorld?.state.endings.reachedKey != null) throw new McpActionError('conflict', 'Choose a native checkpoint before the ending.')
  return { save, checkpoint: row, review: { ...saveReview(save, input.title, row.throughSequence), description: row.name } }
}

const forkSeed = (sessionId: number, operationId: string) => `mcp-open-world-branch:${sessionId}:${operationId}`

export async function recoverMcpOpenWorldFork(owner: Owner, sessionId: number, operationId: string) {
  const rows = (await readBoundInstances(owner.scope)).filter(row => row.kind === 'text-open-world' && row.seed === forkSeed(sessionId, operationId))
  if (rows.length !== 1 || rows[0].id == null || rows[0].parentSessionId !== sessionId) return undefined
  const { session: parent } = await readOpenWorldSession(owner, sessionId)
  const { session: child, runtime } = await readOpenWorldSession(owner, rows[0].id)
  if (!sameBinding(child, parent)) return undefined
  return { sessionId: runtime.sessionId, title: child.title, releaseId: child.productReleaseId,
    runtimeSourceHash: child.runtimeSourceHash, parentSessionId: child.parentSessionId, parentThroughSequence: child.parentThroughSequence }
}

export async function forkMcpOpenWorldSave(owner: Owner, auth: McpAuthorization, input: Fork, operationId: string) {
  const { save, checkpoint } = await previewMcpOpenWorldFork(owner, input)
  const child = await branchTextOpenWorldPlayerSaveV1({ owner: { scope: owner.scope, worldGroupId: save.session.worldGroupId ?? null },
    checkpointId: input.checkpointId, title: input.title, seed: forkSeed(input.sessionId, operationId) }, async parent => {
    const current = await db.productRuntimeCheckpoints.get(input.checkpointId)
    if (!current || canonicalStringify(current) !== canonicalStringify(checkpoint)) throw saveChanged()
    await assertSaveAuthority(auth, parent, save.session)
  })
  const actual = await recoverMcpOpenWorldFork(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!actual || actual.sessionId !== child.id) throw new Error('The exact native open world branch could not be verified.')
  return actual
}
