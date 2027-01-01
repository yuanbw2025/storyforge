import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { backupOwnerKey, readBackupOwner, retryAutoBackupV1, useBackupStore } from '../../stores/backup'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import type { Snapshot } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { hashMcpFile } from './attachments'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpBackupProject, readMcpWorkspaceByUid } from './backup'

type Owner = WorkspaceOwnershipResolution
type SnapshotIdentity = { snapshotId: number; sourceSha256: string }

function describeSnapshot(snapshot: Snapshot) {
  return { snapshotId: snapshot.id, label: snapshot.label, type: snapshot.type,
    size: snapshot.size, createdAt: snapshot.createdAt }
}

async function assertBackupOwner(owner: Owner) {
  const current = await readBackupOwner(owner.scope.projectId).catch(() => { throw mcpUnavailable() })
  if (current.workspaceUid !== owner.project.workspaceUid) throw mcpUnavailable()
}

export async function listMcpSnapshots(owner: Owner, beforeSnapshotId?: number) {
  await assertBackupOwner(owner)
  const rows: ReturnType<typeof describeSnapshot>[] = []
  await db.snapshots.where('projectId').equals(owner.scope.projectId).reverse()
    .filter(snapshot => beforeSnapshotId === undefined || (snapshot.id ?? 0) < beforeSnapshotId).limit(26)
    .each(row => { rows.push(describeSnapshot(row)) })
  await assertBackupOwner(owner)
  return { snapshots: rows.slice(0, 25), nextBeforeSnapshotId: rows.length > 25 ? rows[24].snapshotId : null }
}

async function inspectSnapshot(owner: Owner, source: Snapshot, signal: AbortSignal) {
  const blob = new Blob([source.data], { type: 'application/json' })
  const sourceSha256 = await hashMcpFile(blob, signal)
  await assertBackupOwner(owner)
  return { source, blob, detail: { ...describeSnapshot(source), size: blob.size, sourceSha256 } }
}

export async function readMcpSnapshot(owner: Owner, snapshotId: number, signal: AbortSignal) {
  const source = await db.snapshots.get(snapshotId)
  if (!source || source.projectId !== owner.scope.projectId) throw mcpUnavailable()
  return inspectSnapshot(owner, source, signal)
}

export async function requireMcpSnapshot(owner: Owner, input: SnapshotIdentity, signal: AbortSignal) {
  const snapshot = await readMcpSnapshot(owner, input.snapshotId, signal)
  if (snapshot.detail.sourceSha256 !== input.sourceSha256) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_78733b023c4e9cd97c876ca0', 'The saved snapshot does not match the requested digest.'))
  }
  return snapshot
}

export async function requireMcpSnapshotRestore(owner: Owner, input: SnapshotIdentity, signal: AbortSignal) {
  const snapshot = await requireMcpSnapshot(owner, input, signal)
  assertMcpBackupProject(JSON.parse(snapshot.source.data))
  return snapshot
}

export async function readMcpCreatedSnapshot(owner: Owner, operationId: string, signal: AbortSignal, type: Snapshot['type'] = 'manual') {
  const source = await db.snapshots.where('projectId').equals(owner.scope.projectId)
    .filter(row => row.type === type && row.creationOperationId === operationId).first()
  if (!source?.id) return undefined
  return (await inspectSnapshot(owner, source, signal)).detail
}

export async function readMcpAutomaticSnapshotStatus(owner: Owner) {
  await assertBackupOwner(owner)
  const backup = await useBackupStore.getState().readAutoBackupStatus(owner.scope.projectId)
  if (backup.workspaceUid !== owner.project.workspaceUid) throw mcpUnavailable()
  const current = useBackupStore.getState().autoStatus[backupOwnerKey(backup)]
  if (!current) throw mcpUnavailable()
  const status = {
    state: current.state, lastAttemptAt: current.lastAttemptAt, lastSuccessAt: current.lastSuccessAt, snapshotId: current.snapshotId,
    problem: current.problem, maintenance: current.maintenance, maintenanceType: current.maintenanceType,
    retryAvailable: current.state !== 'saving' && Boolean(current.problem || current.maintenance.length),
  }
  await assertBackupOwner(owner)
  return { ...status, expectedRevision: await hashCanonicalValue({ owner: backup, status }) }
}

export async function requireMcpAutomaticRetry(owner: Owner, expectedRevision: string) {
  const state = await readMcpAutomaticSnapshotStatus(owner)
  if (state.expectedRevision !== expectedRevision || !state.retryAvailable) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_96d0ac7be9f2ee6de4010d5a', 'Review the current automatic snapshot status in StoryForge before retrying.'))
  }
  return state
}

export async function retryMcpAutomaticSnapshot(owner: Owner, auth: McpAuthorization, operationId: string, expectedRevision: string) {
  await requireMcpAutomaticRetry(owner, expectedRevision)
  await assertWorkspaceCommitAuthority(auth)
  const id = await retryAutoBackupV1({ projectId: owner.scope.projectId, workspaceUid: owner.project.workspaceUid },
    { operationId, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const snapshot = await readMcpCreatedSnapshot(owner, operationId, auth.signal, 'auto')
  if (snapshot?.snapshotId !== id) throw new McpActionError('conflict', new ProjectCopyText('/source_7bdac72c7d01f9a03c059cd6', 'Another automatic snapshot was already running. Read its native result.'))
  await assertWorkspaceCommitAuthority(auth)
  return snapshot
}

export async function createMcpSnapshot(owner: Owner, auth: McpAuthorization, operationId: string, label: string) {
  assertMcpAuthorization(auth)
  const id = await useBackupStore.getState().createSnapshot(owner.scope.projectId, label, 'manual', owner.project.workspaceUid,
    { operationId, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const actual = await readMcpCreatedSnapshot(owner, operationId, auth.signal)
  if (actual?.snapshotId !== id) throw new ProjectCopyError('/source_bbd08c6656cbce438e7fe8ba', 'The native snapshot could not be verified.')
  return actual
}

export async function restoreMcpSnapshot(owner: Owner, auth: McpAuthorization, input: SnapshotIdentity, destinationWorkspaceUid: string) {
  const { source } = await requireMcpSnapshot(owner, input, auth.signal)
  assertMcpAuthorization(auth)
  const projectId = await useBackupStore.getState().restoreSnapshot(input.snapshotId, {
    source, destinationWorkspaceUid, validateRestoreSource: assertMcpBackupProject,
    assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
  })
  const actual = await readMcpWorkspaceByUid(destinationWorkspaceUid)
  if (actual?.projectId !== projectId) throw new ProjectCopyError('/source_e8b38f5654fc1ba7afb55312', 'The restored workspace could not be verified.')
  return { snapshotId: input.snapshotId, sourceSha256: input.sourceSha256, workspace: actual, path: '/home/data?project=' + projectId }
}

export async function deleteMcpSnapshot(owner: Owner, auth: McpAuthorization, input: SnapshotIdentity) {
  const { source } = await requireMcpSnapshot(owner, input, auth.signal)
  assertMcpAuthorization(auth)
  await useBackupStore.getState().deleteSnapshot(input.snapshotId, { source, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  if (await db.snapshots.get(input.snapshotId)) throw new ProjectCopyError('/source_0ea507e3ced6c069d6dbddab', 'The snapshot deletion could not be verified.')
  return { snapshotId: input.snapshotId, sourceSha256: input.sourceSha256, removed: true }
}
