import { isBuiltinWorkspace } from '../workspace/builtin-identity'
import type { McpReceipt } from './receipts'
import Dexie from 'dexie'
import { db } from '../db/schema'
import { inspectProjectBackup } from '../export/backup-trust'
import type { ProjectExportData } from '../export/json-export'
import { readProjectJSONFile } from '../export/json-file'
import { createNarrativeSha256V1 } from '../narrative-domain/sha256'
import type { Work } from '../types'
import { resolveWorkspaceOwnership } from '../workspace/ownership'
import {
  assertMcpAuthorization, describeMcpWorkspace, guardMcpTransaction, isMcpProjectWork, McpActionError, type McpAuthorization,
} from './authorization'

function outsideProjectRestoreScope() {
  return new McpActionError('not_available', 'MCP can only restore archives whose active Work belongs to a StoryForge creation project.')
}

export function assertMcpBackupProject(input: unknown) {
  const backup = input as Partial<Pick<ProjectExportData, 'project' | 'works'>> | null
  // This is the portable pointer the registry importer actually restores.
  const activeWorkId = backup?.project?._activeWorkExportId
  const work = Number.isSafeInteger(activeWorkId) && Array.isArray(backup?.works)
    ? backup.works.find(row => row?._exportId === activeWorkId) : undefined
  if (isBuiltinWorkspace(backup?.project?.workspaceUid) || !work || !isMcpProjectWork(work)) throw outsideProjectRestoreScope()
}

const backupRestoreTools = new Set([
  'storyforge_project_import_backup', 'storyforge_project_import_workspace_package', 'storyforge_project_import_folder',
  'storyforge_project_cloud_backup_restore', 'storyforge_device_cloud_backup_restore', 'storyforge_project_snapshot_restore',
  'storyforge_project_import_backup_folder',
])

type RestoreEntry = { workspaceUid?: string; workspace?: { workspaceUid?: string; work?: { kind?: Work['kind'] } } }

function outsideRestoreEntry(entry?: RestoreEntry) {
  if (isBuiltinWorkspace(entry?.workspaceUid) || isBuiltinWorkspace(entry?.workspace?.workspaceUid)) return true
  // The receipt summary predates novelProfile. The importer validates the complete Work.
  const kind = entry?.workspace?.work?.kind
  return kind != null && kind !== 'novel' && !isMcpProjectWork({ kind, novelProfile: null })
}

export function backupReceiptOutsideScope(row: Pick<McpReceipt, 'name' | 'nativeWorkspaceUid' | 'nativeBackupFolder' | 'result'>) {
  if (!backupRestoreTools.has(row.name)) return false
  if (isBuiltinWorkspace(row.nativeWorkspaceUid)) return true
  const result = row.result as RestoreEntry & { imported?: RestoreEntry[]; remaining?: RestoreEntry[] } | undefined
  if (outsideRestoreEntry(result)) return true
  if (row.name !== 'storyforge_project_import_backup_folder') return false
  // Check both the persisted plan and the cached reply before resuming a folder import.
  return [row.nativeBackupFolder?.entries, result?.imported, result?.remaining]
    .some(group => group != null && (!Array.isArray(group) || group.some(outsideRestoreEntry)))
}

export async function prepareMcpBackup(file: File) {
  const hash = createNarrativeSha256V1()
  try {
    const data = await readProjectJSONFile(file, hash.update)
    const { valid, projectName, version, recordCount, warnings, errors } = inspectProjectBackup(data)
    if (!valid) throw Error(errors.join('；'))
    assertMcpBackupProject(data)
    return {
      kind: 'backup' as const, data, fileName: file.name, byteSize: file.size, digest: hash.digestHex(),
      preview: { projectName, version, recordCount, warnings },
    }
  } finally {
    hash.destroy()
  }
}

export type PreparedMcpBackup = Awaited<ReturnType<typeof prepareMcpBackup>>

export async function readMcpWorkspaceByUid(workspaceUid: string) {
  if (isBuiltinWorkspace(workspaceUid)) throw outsideProjectRestoreScope()
  const stored = await db.projects.where('workspaceUid').equals(workspaceUid).first()
  if (!stored?.id) return undefined
  const owner = await resolveWorkspaceOwnership(stored.id)
  if (isBuiltinWorkspace(owner.project.workspaceUid) || !isMcpProjectWork(owner.work)) throw outsideProjectRestoreScope()
  return describeMcpWorkspace(owner)
}

export async function importMcpBackup(auth: McpAuthorization, backup: PreparedMcpBackup, destinationWorkspaceUid: string,
  assertAuthorApprovedSource?: () => Promise<void>) {
  assertMcpAuthorization(auth)
  assertMcpBackupProject(backup.data)
  const { importProjectJSON } = await import('../export/json-export')
  const projectId = await importProjectJSON(backup.data, {
    destinationWorkspaceUid,
    finalizeInTransaction: async id => {
      const transaction = Dexie.currentTransaction
      if (!transaction) throw Error('The native backup import transaction is unavailable.')
      guardMcpTransaction(auth, transaction)
      await assertAuthorApprovedSource?.()
      const owner = await resolveWorkspaceOwnership(id, transaction)
      if (isBuiltinWorkspace(owner.project.workspaceUid) || !isMcpProjectWork(owner.work)) throw outsideProjectRestoreScope()
      assertMcpAuthorization(auth)
    },
  })
  const workspace = await readMcpWorkspaceByUid(destinationWorkspaceUid)
  if (workspace?.projectId !== projectId) throw Error('Imported workspace readback could not be verified.')
  return workspace
}
