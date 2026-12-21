import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { generateWorkspaceUid } from '../memory/identity'
import { folderPermissionGranted, listStoryforgeBackupFiles } from '../storage/folder-backup'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { importMcpBackup, prepareMcpBackup, readMcpWorkspaceByUid, type PreparedMcpBackup } from './backup'
import { workspaceReceiptOutsideScope } from './workspace-receipt-scope'
import { readMcpReceipt, recordMcpBackupFolderCommit, type McpBackupFolderEntry, type McpBackupFolderReceipt } from './receipts'

type Source = Omit<McpBackupFolderEntry, 'workspaceUid'>
type ReviewEntry = Source & PreparedMcpBackup['preview'] & { workspaceUid?: string }

async function readOriginal(auth: McpAuthorization, id: string) {
  assertMcpAuthorization(auth)
  const row = await readMcpReceipt(auth.scopeKey, id)
  const plan = row?.nativeBackupFolder
  assertMcpAuthorization(auth)
  if (!row || row.name !== 'storyforge_project_import_backup_folder' || plan?.originalOperationId !== id || workspaceReceiptOutsideScope(row)
    || row.state === 'awaiting_author' || row.state === 'cancelled') throw mcpUnavailable()
  return plan
}

async function readBackupFolderDestination(workspaceUid: string) {
  try { return { workspace: await readMcpWorkspaceByUid(workspaceUid), unavailable: false } }
  catch (error) {
    if (error instanceof McpActionError && error.state === 'not_available') return { workspace: undefined, unavailable: true }
    throw error
  }
}

export async function readMcpBackupFolderProgress(auth: McpAuthorization, originalOperationId: string) {
  const plan = await readOriginal(auth, originalOperationId)
  const committed = new Set(plan.committedWorkspaceUids)
  const imported = []
  const remaining: McpBackupFolderEntry[] = []
  for (const { workspaceUid, ...source } of plan.entries) {
    assertMcpAuthorization(auth)
    const { workspace, unavailable } = await readBackupFolderDestination(workspaceUid)
    if (workspace || unavailable) {
      if (!committed.has(workspaceUid)) {
        assertMcpAuthorization(auth)
        if (!await recordMcpBackupFolderCommit(auth.scopeKey, originalOperationId, workspaceUid)) throw mcpUnavailable()
      }
      imported.push(workspace ? { ...source, workspaceUid, workspace, path: '/home/data?project=' + workspace.projectId }
        : { ...source, workspaceUid, workspaceUnavailable: true as const })
    } else if (committed.has(workspaceUid)) {
      imported.push({ ...source, workspaceUid, workspaceRemoved: true as const })
    } else {
      remaining.push({ ...source, workspaceUid })
    }
  }
  assertMcpAuthorization(auth)
  return { imported, remaining, recoverOperationId: originalOperationId }
}

function sameSource(reviewed: Source, backup: PreparedMcpBackup) {
  return reviewed.byteSize === backup.byteSize && reviewed.sourceSha256 === backup.digest
}

export async function prepareMcpBackupFolder(auth: McpAuthorization, handle: FileSystemDirectoryHandle, recoverOperationId?: string) {
  assertMcpAuthorization(auth)
  if (!await folderPermissionGranted(handle, false)) throw mcpUnavailable()
  const recovery = recoverOperationId && await readMcpBackupFolderProgress(auth, recoverOperationId)
  const expected = recovery ? new Map(recovery.remaining.map(entry => [entry.fileName, entry])) : undefined
  const entries: ReviewEntry[] = []
  let skipped = 0
  for await (const { name, entry } of listStoryforgeBackupFiles(handle)) {
    assertMcpAuthorization(auth)
    const previous = expected?.get(name)
    if (expected && !previous) continue
    const backup = await entry.getFile().then(prepareMcpBackup).catch(() => undefined)
    if (!backup || previous && !sameSource(previous, backup)) {
      skipped++
      continue
    }
    entries.push({ fileName: name, byteSize: backup.byteSize, sourceSha256: backup.digest,
      ...backup.preview, ...(previous ? { workspaceUid: previous.workspaceUid } : {}) })
  }
  assertMcpAuthorization(auth)
  entries.sort((left, right) => left.fileName.localeCompare(right.fileName))
  return { handle, review: { id: crypto.randomUUID(), directory: handle.name, entries,
    skipped: expected ? expected.size - entries.length : skipped, resuming: Boolean(recovery) } }
}

export type PreparedMcpBackupFolder = Awaited<ReturnType<typeof prepareMcpBackupFolder>>

export function planMcpBackupFolder(
  prepared: PreparedMcpBackupFolder,
  selection: { reviewId: string; files: string[] },
  originalOperationId: string,
): McpBackupFolderReceipt {
  const selected = new Set(selection.files)
  const entries = prepared.review.entries.filter(entry => selected.has(entry.fileName))
  if (prepared.review.id !== selection.reviewId || !entries.length || entries.length !== selected.size) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_e1f4c0ce08f4c26af3792720', 'Review the currently selected backups before authorizing imports.'))
  }
  return { originalOperationId, entries: entries.map(({ fileName, byteSize, sourceSha256, workspaceUid }) => ({
    fileName, byteSize, sourceSha256, workspaceUid: workspaceUid ?? generateWorkspaceUid(),
  })) }
}

export async function importMcpBackupFolder(auth: McpAuthorization, prepared: PreparedMcpBackupFolder, approval: McpBackupFolderReceipt) {
  const { originalOperationId } = approval
  const original = await readOriginal(auth, originalOperationId)
  const approvedEntries = new Map(original.entries.map(entry => [entry.workspaceUid, entry]))
  for (const entry of approval.entries) {
    const approved = approvedEntries.get(entry.workspaceUid)
    if (approved?.fileName !== entry.fileName || approved.byteSize !== entry.byteSize
      || approved.sourceSha256 !== entry.sourceSha256) throw mcpUnavailable()
    const latest = await readOriginal(auth, originalOperationId)
    if (latest.committedWorkspaceUids?.includes(entry.workspaceUid)) continue
    const destination = await readBackupFolderDestination(entry.workspaceUid)
    if (!destination.workspace && !destination.unavailable) {
      if (!await folderPermissionGranted(prepared.handle, false)) throw mcpUnavailable()
      const backup = await prepared.handle.getFileHandle(entry.fileName).then(file => file.getFile())
        .then(prepareMcpBackup).catch(() => undefined)
      assertMcpAuthorization(auth)
      if (!backup || !sameSource(entry, backup)) throw new McpActionError('conflict', new ProjectCopyText('/source_a092d2a0c91323cba77be011', 'An approved backup file changed or is no longer available.'))
      try {
        await importMcpBackup(auth, backup, entry.workspaceUid)
      } catch (error) {
        const observed = await readBackupFolderDestination(entry.workspaceUid)
        if (!observed.workspace && !observed.unavailable) throw error
      }
    }
    if (!await recordMcpBackupFolderCommit(auth.scopeKey, originalOperationId, entry.workspaceUid)) {
      throw new ProjectCopyError('/source_0563af2da892d044b1902512', 'The imported workspace was saved but its folder receipt could not be updated.')
    }
  }
  return readMcpBackupFolderProgress(auth, originalOperationId)
}
