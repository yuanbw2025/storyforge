import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { inspectTextOpenWorldCheckpointV1 } from '../open-world/checkpoints'
import { branchTextOpenWorldPlayerSaveV1, createTextOpenWorldManualSaveV1, deleteTextOpenWorldPlayerBranchV1,
  deleteTextOpenWorldPlayerCheckpointV1, inspectTextOpenWorldPlayerRuntimeHeadV1, projectTextOpenWorldPlayerSavesV1,
  repairTextOpenWorldPlayerCheckpointV1, repairTextOpenWorldPlayerRuntimeHeadV1 } from '../open-world/player-saves'
import { projectTextOpenWorldPlayerHudV1 } from '../open-world/player-hud'
import { hashProductRuntimeStateV1, hashStateJson, normalizeProductRuntimeCheckpointPurposeV1,
  readLatestSessionEventSequenceV1, readProductRuntimeState, verifyProductRuntimeCheckpoint } from '../product/runtime-core'
import { assertInstanceBinding, readBoundInstances } from '../product/runtime-instances'
import type { ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { readOpenWorldSession } from './open-world-player'
import { listMcpRuntimeCheckpoints, readMcpRuntimeCheckpoint, recoverMcpRuntimeCheckpoint,
  summarizeMcpCheckpointForList } from './runtime-checkpoints'

type Owner = WorkspaceOwnershipResolution
type Save = McpToolArguments['storyforge_open_world_player_checkpoint_save']
type Fork = McpToolArguments['storyforge_open_world_player_fork']
type ChangeCheckpoint = McpToolArguments['storyforge_open_world_player_checkpoint_repair']
type RepairRuntimeHead = McpToolArguments['storyforge_open_world_player_head_repair']
type DeleteSave = McpToolArguments['storyforge_open_world_player_save_delete']
type NativeSave = Awaited<ReturnType<typeof readOpenWorldSession>>

const saveChanged = () => new McpActionError('conflict', new ProjectCopyText('/source_b01f31c67686e6fc45b19853', 'Refresh the exact native save or checkpoint before requesting this operation.'))

function samePlayerScope(left: ProductRuntimeSession, right: ProductRuntimeSession) {
  return left.projectId === right.projectId && left.worldId === right.worldId && left.workId === right.workId
    && (left.worldGroupId ?? null) === (right.worldGroupId ?? null) && left.kind === right.kind
}

function sameBinding(left: ProductRuntimeSession, right: ProductRuntimeSession) {
  return samePlayerScope(left, right) && left.productReleaseId === right.productReleaseId && left.productBuildId === right.productBuildId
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

export async function readMcpOpenWorldNovelArchive(owner: Owner, sessionId: number, signal: AbortSignal) {
  const { readTextOpenWorldNovelArchiveV1 } = await import('../../stores/text-open-world-player')
  const { hashMcpFile } = await import('./attachments')
  const archive = await readTextOpenWorldNovelArchiveV1(owner.scope, sessionId).catch(() => { throw mcpUnavailable() })
  const blob = new Blob([JSON.stringify(archive)], { type: 'application/json' })
  const hash = await hashMcpFile(blob, signal)
  const summary = { sessionId, runtimeSourceHash: archive.runtimeSourceHash, baseSequence: archive.baseSequence,
    eventCount: archive.events.length, checkpointCount: archive.checkpoints.length, hash }
  return { title: archive.title, blob, summary }
}

export async function listMcpOpenWorldSaves(owner: Owner, sessionId: number) {
  const { session } = await readOpenWorldSession(owner, sessionId)
  return projectTextOpenWorldPlayerSavesV1({ owner: { scope: owner.scope, worldGroupId: session.worldGroupId ?? null }, currentSessionId: sessionId })
}

const runtimeHeadCacheBytes = (session: ProductRuntimeSession) => JSON.stringify([
  session.runtimeHeadSequence, session.runtimeHeadStateHash, session.runtimeHeadStateJson,
  session.initialStateJson, session.runtimeSourceHash, session.productReleaseId, session.productBuildId, session.status,
])

async function readRuntimeHeadSession(owner: Owner, sessionId: number) {
  const session = await assertInstanceBinding(sessionId, owner.scope).catch(() => { throw mcpUnavailable() })
  if (session.kind !== 'text-open-world') throw mcpUnavailable()
  return session
}

async function readRuntimeHeadAssessment(owner: Owner, sessionId: number) {
  const session = await readRuntimeHeadSession(owner, sessionId)
  const cacheBytes = runtimeHeadCacheBytes(session)
  const native = await inspectTextOpenWorldPlayerRuntimeHeadV1({
    owner: { scope: owner.scope, worldGroupId: session.worldGroupId ?? null }, sessionId,
  })
  if (cacheBytes !== runtimeHeadCacheBytes(await readRuntimeHeadSession(owner, sessionId))) throw saveChanged()
  const expectedRevision = await hashStateJson(JSON.stringify([cacheBytes, native.inspection.latestSequence, native.inspection.canonicalStateHash]))
  return { session, cacheBytes, summary: { ...native, expectedRevision, title: session.title } }
}

export async function inspectMcpOpenWorldRuntimeHead(owner: Owner, sessionId: number) {
  return (await readRuntimeHeadAssessment(owner, sessionId)).summary
}

export async function previewMcpOpenWorldRuntimeHeadRepair(owner: Owner, input: RepairRuntimeHead) {
  const assessment = await readRuntimeHeadAssessment(owner, input.sessionId)
  const { expectedRevision, inspection } = assessment.summary
  if (!inspection.repairable || !inspection.canonicalStateHash || expectedRevision !== input.expectedRevision) throw saveChanged()
  return { ...assessment, canonicalStateHash: inspection.canonicalStateHash, review: {
    label: getProjectCopy().text('/source_427db66c612882ec93431430'), description: inspection.detail,
    location: assessment.session.title, baseSequence: inspection.latestSequence,
  } }
}

export async function recoverMcpOpenWorldRuntimeHeadRepair(owner: Owner, sessionId: number, operationId: string) {
  const session = await readRuntimeHeadSession(owner, sessionId)
  const receipt = session.lastRuntimeHeadRepair
  if (receipt?.operationId !== operationId) return undefined
  const state = await readProductRuntimeState(sessionId, receipt.sequence)
  if (state.lastSequence !== receipt.sequence || await hashProductRuntimeStateV1(state) !== receipt.stateHash) {
    throw new ProjectCopyError('/source_7021507ef818e86fbfc4b012', 'The native cache repair acknowledgement could not be verified.')
  }
  return { sessionId, ...receipt, health: 'available' as const }
}

export async function repairMcpOpenWorldRuntimeHead(owner: Owner, auth: McpAuthorization, input: RepairRuntimeHead, operationId: string) {
  const assessment = await previewMcpOpenWorldRuntimeHeadRepair(owner, input)
  await repairTextOpenWorldPlayerRuntimeHeadV1({
    owner: { scope: owner.scope, worldGroupId: assessment.session.worldGroupId ?? null }, sessionId: input.sessionId,
  }, {
    operationId, signal: auth.signal, expectedSequence: assessment.summary.inspection.latestSequence,
    expectedStateHash: assessment.canonicalStateHash,
    assertCurrent: async (session, transaction) => {
      if (session.id !== assessment.session.id || !sameBinding(session, assessment.session)
        || runtimeHeadCacheBytes(session) !== assessment.cacheBytes) throw saveChanged()
      await assertWorkspaceCommitAuthority(auth, transaction)
    },
  }).catch(error => {
    if (auth.signal.aborted) throw mcpUnavailable()
    throw error
  })
  const actual = await recoverMcpOpenWorldRuntimeHeadRepair(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!actual) throw saveChanged()
  return actual
}

export async function listMcpOpenWorldCheckpoints(owner: Owner, args: McpToolArguments['storyforge_open_world_player_checkpoint_list']) {
  const { session } = await readOpenWorldSession(owner, args.sessionId)
  return listMcpRuntimeCheckpoints(session, args.beforeCheckpointId, summarizeMcpCheckpointForList)
}

async function readCheckpointInspection(owner: Owner, sessionId: number, checkpointId: number) {
  const save = await readOpenWorldSession(owner, sessionId)
  const checkpoint = await readMcpRuntimeCheckpoint(save.session, checkpointId)
  const inspection = save.projection ? await inspectTextOpenWorldCheckpointV1(checkpointId) : null
  const valid = inspection?.valid ?? await verifyProductRuntimeCheckpoint(checkpointId)
  if (canonicalStringify(checkpoint) !== canonicalStringify(await readMcpRuntimeCheckpoint(save.session, checkpointId))) throw saveChanged()
  return { save, checkpoint, summary: { ...summarizeMcpCheckpointForList(checkpoint), valid, inspection,
    expectedRevision: await hashCanonicalValue(checkpoint) } }
}

export async function inspectMcpOpenWorldCheckpoint(owner: Owner, sessionId: number, checkpointId: number) {
  return (await readCheckpointInspection(owner, sessionId, checkpointId)).summary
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
  if (!actual || actual.checkpointId !== checkpoint.id) throw new ProjectCopyError('/source_6c8a940d7420b0205f32acf7', 'The exact native open world checkpoint could not be verified.')
  return actual
}

export async function previewMcpOpenWorldFork(owner: Owner, input: Fork) {
  const save = await readOpenWorldSession(owner, input.sessionId)
  if (save.session.productReleaseId == null) throw mcpUnavailable()
  const row = await readMcpRuntimeCheckpoint(save.session, input.checkpointId)
  const proof = await inspectMcpOpenWorldCheckpoint(owner, input.sessionId, input.checkpointId)
  if (!proof.valid || row.stateHash !== input.checkpointHash || proof.checkpointHash !== input.checkpointHash) throw saveChanged()
  const state = await readProductRuntimeState(input.sessionId, row.throughSequence)
  if (state.textOpenWorld?.state.endings.reachedKey != null) throw new McpActionError('conflict', new ProjectCopyText('/source_e345664474b1bde8c2d39e80', 'Choose a native checkpoint before the ending.'))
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
  if (!actual || actual.sessionId !== child.id) throw new ProjectCopyError('/source_56209f167fe0ac40674a5be3', 'The exact native open world branch could not be verified.')
  return actual
}

export async function previewMcpOpenWorldCheckpointChange(owner: Owner, input: ChangeCheckpoint, operation: 'repair' | 'remove') {
  const current = await readCheckpointInspection(owner, input.sessionId, input.checkpointId)
  if (current.summary.expectedRevision !== input.expectedRevision) throw saveChanged()
  if (operation === 'repair' && current.summary.valid) throw new McpActionError('conflict', new ProjectCopyText('/source_80cc227fb18955a5b3bd823a', 'The original checkpoint already verifies against the native event history.'))
  if (operation === 'remove' && normalizeProductRuntimeCheckpointPurposeV1(current.checkpoint).purpose !== 'manual') throw mcpUnavailable()
  return { ...current, review: saveReview(current.save, current.checkpoint.name, current.checkpoint.throughSequence) }
}

export async function recoverMcpOpenWorldCheckpointRepair(owner: Owner, sessionId: number, operationId: string) {
  const { session } = await readOpenWorldSession(owner, sessionId)
  const rows = await db.productRuntimeCheckpoints.where('sessionId').equals(session.id!)
    .filter(row => row.lastRepairOperationId === operationId).toArray()
  if (rows.length !== 1 || !rows[0].id) return undefined
  const { checkpoint, summary } = await readCheckpointInspection(owner, sessionId, rows[0].id)
  return summary.valid && checkpoint.lastRepairOperationId === operationId ? summary : undefined
}

export async function repairMcpOpenWorldCheckpoint(owner: Owner, auth: McpAuthorization, input: ChangeCheckpoint, operationId: string) {
  const { save, checkpoint } = await previewMcpOpenWorldCheckpointChange(owner, input, 'repair')
  await repairTextOpenWorldPlayerCheckpointV1({ owner: { scope: owner.scope, worldGroupId: save.session.worldGroupId ?? null }, checkpointId: input.checkpointId },
    { operationId, assertCurrent: async (session, current) => {
      if (canonicalStringify(current) !== canonicalStringify(checkpoint)) throw saveChanged()
      await assertSaveAuthority(auth, session, save.session)
    } })
  const actual = await recoverMcpOpenWorldCheckpointRepair(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!actual || actual.checkpointId !== input.checkpointId) throw new ProjectCopyError('/source_fe2ce71d96baabe63bd970ef', 'The exact native checkpoint repair could not be verified.')
  return actual
}

function deletionRevision(session: ProductRuntimeSession, children: ProductRuntimeSession[]) {
  const links = children.map(child => {
    if (!child.id || child.parentSessionId !== session.id || !samePlayerScope(child, session)) throw mcpUnavailable()
    return { sessionId: child.id, throughSequence: child.parentThroughSequence, releaseId: child.productReleaseId,
      buildId: child.productBuildId, runtimeSourceHash: child.runtimeSourceHash }
  }).sort((left, right) => left.sessionId - right.sessionId)
  return hashCanonicalValue({ session, links })
}

export async function getMcpOpenWorldSaveDeletion(owner: Owner, sessionId: number) {
  const save = await readOpenWorldSession(owner, sessionId)
  const children = await db.productRuntimeSessions.where('parentSessionId').equals(sessionId).toArray()
  return { save, summary: { sessionId, title: save.session.title, childCount: children.length, baseSequence: save.runtime.baseSequence,
    expectedRevision: await deletionRevision(save.session, children) } }
}

export async function previewMcpOpenWorldSaveDeletion(owner: Owner, input: DeleteSave) {
  const current = await getMcpOpenWorldSaveDeletion(owner, input.sessionId)
  if (current.summary.expectedRevision !== input.expectedRevision) throw saveChanged()
  return { ...current, review: { ...saveReview(current.save, current.save.session.title), branchCount: current.summary.childCount } }
}

async function backupBeforeSaveDeletion(owner: Owner, auth: McpAuthorization) {
  try {
    return await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_465af0294cbb63794275b8ea'), 'manual', owner.project.workspaceUid,
      { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  } catch {
    await readAuthorizedWorkspace(auth)
    throw new McpActionError('conflict', new ProjectCopyText('/source_e540e816c8be53adce7a6c41', 'StoryForge could not create a verified workspace backup. The original save remains available.'))
  }
}

export async function recoverMcpOpenWorldSaveDeletion(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const removed = proof?.receipt.textOpenWorldSaveRemoval
  if (!proof || !removed || await hashCanonicalValue(removed) !== proof.receipt.postStateHash) return undefined
  return { ...removed, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function deleteMcpOpenWorldCheckpoint(owner: Owner, auth: McpAuthorization, input: ChangeCheckpoint, operationId: string) {
  const { save, checkpoint } = await previewMcpOpenWorldCheckpointChange(owner, input, 'remove')
  const snapshotId = await backupBeforeSaveDeletion(owner, auth)
  await deleteTextOpenWorldPlayerCheckpointV1({ owner: { scope: owner.scope, worldGroupId: save.session.worldGroupId ?? null }, checkpointId: input.checkpointId }, {
    verify: async (session, current) => {
      if (canonicalStringify(current) !== canonicalStringify(checkpoint)) throw saveChanged()
      await assertSaveAuthority(auth, session, save.session)
    },
    record: async (current, tx) => {
      const removed = { sessionId: input.sessionId, checkpointId: input.checkpointId, name: current.name }
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash: await hashCanonicalValue(removed),
        changedRecords: 1, changeCount: 1, textOpenWorldSaveRemoval: removed }, tx)
    },
  })
  const actual = await recoverMcpOpenWorldSaveDeletion(await readAuthorizedWorkspace(auth), operationId)
  if (!actual || actual.snapshotId !== snapshotId || !('checkpointId' in actual)) throw new ProjectCopyError('/source_8134ff96ae1a79afe8e145b1', 'The native checkpoint deletion receipt could not be verified.')
  return actual
}

export async function deleteMcpOpenWorldSave(owner: Owner, auth: McpAuthorization, input: DeleteSave, operationId: string) {
  const { save } = await previewMcpOpenWorldSaveDeletion(owner, input)
  const snapshotId = await backupBeforeSaveDeletion(owner, auth)
  await deleteTextOpenWorldPlayerBranchV1({ owner: { scope: owner.scope, worldGroupId: save.session.worldGroupId ?? null }, sessionId: input.sessionId }, {
    verify: async (session, children, tx) => {
      await assertSaveAuthority(auth, session, save.session)
      if (await readLatestSessionEventSequenceV1(input.sessionId, tx) !== save.runtime.baseSequence ||
        await deletionRevision(session, children) !== input.expectedRevision) throw saveChanged()
    },
    record: async (detachedSessionIds, tx) => {
      const removed = { sessionId: input.sessionId, title: save.session.title, detachedSessionIds: [...detachedSessionIds].sort((a, b) => a - b) }
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash: await hashCanonicalValue(removed),
        changedRecords: 1 + detachedSessionIds.length, changeCount: 1, textOpenWorldSaveRemoval: removed }, tx)
    },
  })
  const actual = await recoverMcpOpenWorldSaveDeletion(await readAuthorizedWorkspace(auth), operationId)
  if (!actual || actual.snapshotId !== snapshotId || !('detachedSessionIds' in actual)) throw new ProjectCopyError('/source_9d27b7ad4036cde7ced5dec9', 'The native save deletion receipt could not be verified.')
  return actual
}
