import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { isBuiltinWorkspace } from '../workspace/builtin-identity'
import Dexie from 'dexie'
import { db } from '../db/schema'
import { inspectProjectBackup } from '../export/backup-trust'
import type { ProjectExportData } from '../export/json-export'
import { readProjectJSONFile } from '../export/json-file'
import { createNarrativeSha256V1 } from '../narrative-domain/sha256'
import { resolveWorkspaceOwnership } from '../workspace/ownership'
import {
  assertMcpAuthorization, describeMcpWorkspace, guardMcpTransaction, isMcpProjectWork, McpActionError, type McpAuthorization,
} from './authorization'

function outsideProjectRestoreScope() {
  return new McpActionError('not_available', new ProjectCopyText('/source_cea19db580a3ce8742a13107', 'MCP can only restore archives whose active Work belongs to a StoryForge creation project.'))
}

export function assertMcpBackupProject(input: unknown) {
  const backup = input as Partial<Pick<ProjectExportData, 'project' | 'works'>> | null
  // This is the portable pointer the registry importer actually restores.
  const activeWorkId = backup?.project?._activeWorkExportId
  const work = Number.isSafeInteger(activeWorkId) && Array.isArray(backup?.works)
    ? backup.works.find(row => row?._exportId === activeWorkId) : undefined
  if (isBuiltinWorkspace(backup?.project?.workspaceUid) || !work || !isMcpProjectWork(work)) throw outsideProjectRestoreScope()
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
      if (!transaction) throw new ProjectCopyError('/source_64f58a82ee0ee794f283a4c4', 'The native backup import transaction is unavailable.')
      guardMcpTransaction(auth, transaction)
      await assertAuthorApprovedSource?.()
      const owner = await resolveWorkspaceOwnership(id, transaction)
      if (isBuiltinWorkspace(owner.project.workspaceUid) || !isMcpProjectWork(owner.work)) throw outsideProjectRestoreScope()
      assertMcpAuthorization(auth)
    },
  })
  const workspace = await readMcpWorkspaceByUid(destinationWorkspaceUid)
  if (workspace?.projectId !== projectId) throw new ProjectCopyError('/source_ca2e35ee4117622aa0b5a22f', 'Imported workspace readback could not be verified.')
  return workspace
}
