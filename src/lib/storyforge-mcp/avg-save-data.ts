import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { branchProductRuntimeSession, createProductRuntimeCheckpoint, deleteProductRuntimeSession,
  readLatestSessionEventSequenceV1, verifyProductRuntimeCheckpoint } from '../product/runtime-core'
import type { ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertSameAvgSave, readBoundAvgPlayer } from './avg-player'
import { listMcpRuntimeCheckpoints, readMcpRuntimeCheckpoint, recoverMcpRuntimeCheckpoint,
  summarizeMcpCheckpointForList } from './runtime-checkpoints'

type Owner = WorkspaceOwnershipResolution
type Native = Awaited<ReturnType<typeof readBoundAvgPlayer>>
type Save = McpToolArguments['storyforge_avg_player_checkpoint_save']
type Fork = McpToolArguments['storyforge_avg_player_fork']
type Delete = McpToolArguments['storyforge_avg_player_save_delete']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_9fe85425ffcf578f92455f29', 'The native AVG save, checkpoint, or branch links changed.'))

export async function listMcpAvgCheckpoints(owner: Owner, input: McpToolArguments['storyforge_avg_player_checkpoint_list']) {
  const { session } = await readBoundAvgPlayer(owner, input.sessionId)
  return listMcpRuntimeCheckpoints(session, input.beforeCheckpointId, summarizeMcpCheckpointForList)
}

export async function previewMcpAvgCheckpoint(owner: Owner, input: Save) {
  const native = await readBoundAvgPlayer(owner, input.sessionId)
  if (native.view.baseSequence !== input.baseSequence || native.view.baseStateHash !== input.baseStateHash) throw changed()
  return { native, review: { action: 'checkpoint' as const, scene: native.session.title, text: input.name, baseSequence: input.baseSequence } }
}

export async function recoverMcpAvgCheckpoint(owner: Owner, sessionId: number, operationId: string) {
  const { session } = await readBoundAvgPlayer(owner, sessionId)
  return recoverMcpRuntimeCheckpoint(session, operationId)
}

export async function saveMcpAvgCheckpoint(owner: Owner, auth: McpAuthorization, input: Save, operationId: string) {
  const { native } = await previewMcpAvgCheckpoint(owner, input)
  const checkpoint = await createProductRuntimeCheckpoint({ sessionId: input.sessionId, name: input.name, throughSequence: input.baseSequence }, {
    commandId: operationId, expectedStateHash: input.baseStateHash, assertCurrent: async current => {
      assertSameAvgSave(current, native.session)
      await assertWorkspaceCommitAuthority(auth)
    },
  })
  const result = await recoverMcpAvgCheckpoint(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!result || result.checkpointId !== checkpoint.id) throw new ProjectCopyError('/source_8f1d8b49f62bb84f6fdf9d27', 'The original AVG checkpoint could not be verified.')
  return result
}

export async function previewMcpAvgFork(owner: Owner, input: Fork) {
  const native = await readBoundAvgPlayer(owner, input.sessionId)
  const checkpoint = await readMcpRuntimeCheckpoint(native.session, input.checkpointId)
  if (checkpoint.stateHash !== input.checkpointHash || !await verifyProductRuntimeCheckpoint(input.checkpointId) ||
    canonicalStringify(await readMcpRuntimeCheckpoint(native.session, input.checkpointId)) !== canonicalStringify(checkpoint)) throw changed()
  return { native, checkpoint, review: { action: 'fork' as const, scene: native.session.title, text: `${checkpoint.name} → ${input.title}`,
    baseSequence: checkpoint.throughSequence } }
}

function sameAvgSource(left: ProductRuntimeSession, right: ProductRuntimeSession) {
  return left.kind === 'avg' && right.kind === 'avg' && left.projectId === right.projectId && left.worldId === right.worldId &&
    left.workId === right.workId && (left.worldGroupId ?? null) === (right.worldGroupId ?? null) &&
    left.runtimeSourceHash === right.runtimeSourceHash && (left.productBuildId ?? null) === (right.productBuildId ?? null) &&
    (left.productReleaseId ?? null) === (right.productReleaseId ?? null)
}

const branchSeedPrefix = (sessionId: number, operationId: string) => `mcp-avg-branch:${sessionId}:${operationId}:`

export async function recoverMcpAvgFork(owner: Owner, sessionId: number, operationId: string) {
  const prefix = branchSeedPrefix(sessionId, operationId)
  const rows = await db.productRuntimeSessions.where('projectId').equals(owner.scope.projectId)
    .filter(row => row.kind === 'avg' && row.workId === owner.scope.workId && row.worldId === owner.scope.worldId && row.seed.startsWith(prefix)).toArray()
  const [row] = rows
  if (rows.length !== 1 || row.id == null) return undefined
  const { session } = await readBoundAvgPlayer(owner, row.id)
  const cut = session.seed.slice(prefix.length)
  if (!/^\d+$/.test(cut) || !Number.isSafeInteger(Number(cut))) return undefined
  const parent = await db.productRuntimeSessions.get(sessionId)
  if (parent ? !sameAvgSource(session, parent) || session.parentSessionId !== sessionId || session.parentThroughSequence !== Number(cut)
    : session.parentSessionId != null || session.parentThroughSequence != null) return undefined
  return { sessionId: session.id, title: session.title, runtimeSourceHash: session.runtimeSourceHash,
    parentSessionId: sessionId, parentThroughSequence: Number(cut) }
}

export async function forkMcpAvgSave(owner: Owner, auth: McpAuthorization, input: Fork, operationId: string) {
  const { native, checkpoint } = await previewMcpAvgFork(owner, input)
  const throughSequence = checkpoint.throughSequence
  const child = await branchProductRuntimeSession({ parentSessionId: input.sessionId, throughSequence, title: input.title,
    seed: branchSeedPrefix(input.sessionId, operationId) + throughSequence }, async current => {
    assertSameAvgSave(current, native.session)
    await assertWorkspaceCommitAuthority(auth)
    if (canonicalStringify(await readMcpRuntimeCheckpoint(current, input.checkpointId)) !== canonicalStringify(checkpoint)) throw changed()
  })
  const result = await recoverMcpAvgFork(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!result || result.sessionId !== child.id) throw new ProjectCopyError('/source_1e84c2e75fabcf0415ab14a5', 'The original AVG branch could not be verified.')
  return result
}

function deletionRevision(native: Native, session: ProductRuntimeSession, children: ProductRuntimeSession[]) {
  const links = children.map(child => {
    if (child.id == null || child.parentSessionId !== session.id || !sameAvgSource(child, session)) throw mcpUnavailable()
    return { sessionId: child.id, throughSequence: child.parentThroughSequence }
  }).sort((left, right) => left.sessionId - right.sessionId)
  return hashCanonicalValue({ session, baseSequence: native.view.baseSequence, baseStateHash: native.view.baseStateHash, links })
}

export async function getMcpAvgSaveRemoval(owner: Owner, sessionId: number) {
  const native = await readBoundAvgPlayer(owner, sessionId)
  const children = await db.productRuntimeSessions.where('parentSessionId').equals(sessionId).toArray()
  return { native, summary: { sessionId, title: native.session.title, childCount: children.length, baseSequence: native.view.baseSequence,
    expectedRevision: await deletionRevision(native, native.session, children) } }
}

export async function previewMcpAvgSaveRemoval(owner: Owner, input: Delete) {
  const current = await getMcpAvgSaveRemoval(owner, input.sessionId)
  if (current.summary.expectedRevision !== input.expectedRevision) throw changed()
  return { ...current, review: { action: 'save-delete' as const, scene: current.summary.title, baseSequence: current.summary.baseSequence,
    branchCount: current.summary.childCount } }
}

export async function recoverMcpAvgSaveRemoval(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const removed = proof?.receipt.avgSaveRemoval
  return proof && removed ? { ...removed, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash } : undefined
}

export async function removeMcpAvgSave(owner: Owner, auth: McpAuthorization, input: Delete, operationId: string) {
  const { native } = await previewMcpAvgSaveRemoval(owner, input)
  let snapshotId: number
  try {
    snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_21123ba3390361d702ed4067'), 'manual', owner.project.workspaceUid,
      { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  } catch {
    await readAuthorizedWorkspace(auth)
    throw new McpActionError('conflict', new ProjectCopyText('/source_356194b65423e7a57fc88ab6', 'StoryForge could not create a verified workspace backup. The original AVG save is intact.'))
  }
  await deleteProductRuntimeSession(input.sessionId, {
    verify: async (current, children, tx) => {
      assertSameAvgSave(current, native.session)
      await assertWorkspaceCommitAuthority(auth, tx)
      if (await readLatestSessionEventSequenceV1(input.sessionId, tx) !== native.view.baseSequence ||
        await deletionRevision(native, current, children) !== input.expectedRevision) throw changed()
    },
    record: async (detachedSessionIds, tx) => {
      const actual = { sessionId: input.sessionId, title: native.session.title, detachedSessionIds: [...detachedSessionIds].sort((a, b) => a - b) }
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash: await hashCanonicalValue(actual),
        changedRecords: 1 + detachedSessionIds.length, changeCount: 1, avgSaveRemoval: actual }, tx)
    },
  })
  const result = await recoverMcpAvgSaveRemoval(await readAuthorizedWorkspace(auth), operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_4298f1dc98e1e97acd06be99', 'The original AVG save removal receipt could not be verified.')
  return result
}
