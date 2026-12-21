import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { hashCanonicalValue } from '../agent/run/hash'
import { buildWorkspaceSelfCheckReportV1, inspectWorkspaceFolderRestoreV1, restoreWorkspaceFromFolderV1 } from '../memory/workspace-projection'
import { folderPermissionGranted } from '../storage/folder-backup'
import {
  FolderBindingChangedError, loadProjectFolderHandle, readProjectFolderBindingRevision, readProjectRestoredFolderBinding,
} from '../storage/folder-handle-store'
import { bindCreatedProjectStorageWorkspace } from '../storage/project-storage-workspace'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpBackupProject } from './backup'
import type { McpReceipt } from './receipts'
import { assertMcpMemoryWorkspaceEnabled } from './folder-sync'
import { readMcpPendingWorkspacePackage, readMcpWorkspacePackageImport } from './workspace-package'

interface FolderRestoreSource {
  workspaceUid: string
  packageHash: string
  sourceSha256: string
}

export interface McpFolderRestoreOrigin extends FolderRestoreSource {
  operationId: string
  handle?: FileSystemDirectoryHandle
}

export function mcpFolderRestoreOrigin(row: McpReceipt): McpFolderRestoreOrigin | undefined {
  if (row.name !== 'storyforge_project_import_folder' || !row.nativeWorkspaceUid
    || !row.nativeWorkspacePackageHash || !row.nativeSourceSha256) return undefined
  return {
    operationId: row.nativeFolderRestore?.originalOperationId ?? row.id,
    workspaceUid: row.nativeWorkspaceUid, packageHash: row.nativeWorkspacePackageHash,
    sourceSha256: row.nativeSourceSha256, handle: row.nativeFolderRestore?.handle,
  }
}

const differentSource = () => new McpActionError('conflict', new ProjectCopyText('/source_173bebdb26a443eee3f6cbfe', 'The selected directory does not match the original workspace restore.'))

async function inspectFolder(handle: FileSystemDirectoryHandle) {
  const { pkg, preview } = await inspectWorkspaceFolderRestoreV1(handle, assertMcpBackupProject)
  const sourceSha256 = await hashCanonicalValue(pkg.files.map(({ relativePath, textHash }) => [relativePath, textHash]))
  return { preview, sourceSha256 }
}

function readRestoredDatabase(origin: McpFolderRestoreOrigin) {
  return readMcpWorkspacePackageImport(origin.workspaceUid, origin.packageHash, origin.sourceSha256, origin.operationId)
}

export async function readMcpFolderRestoreCheckpoint(
  auth: McpAuthorization, origin: McpFolderRestoreOrigin, statusOperationId = origin.operationId,
) {
  assertMcpAuthorization(auth)
  const { workspaceUid, packageHash, sourceSha256, operationId } = origin
  const database = await readRestoredDatabase(origin)
  const directory = database ? await readProjectRestoredFolderBinding(workspaceUid) : null
  const staged = database ? undefined : await readMcpPendingWorkspacePackage(workspaceUid, packageHash, sourceSha256, operationId)
  assertMcpAuthorization(auth)
  if (database && directory?.originalOperationId === operationId) {
    return statusOperationId === operationId || statusOperationId === directory.completionOperationId
      ? { state: 'committed' as const, result: { ...database, boundDuringRestore: true as const } }
      : { state: 'conflict' as const, message: 'Another recovery completed the original folder binding.',
        result: { completionOperationId: directory.completionOperationId } }
  }
  if (database || staged) {
    return { state: 'needs_verification' as const, result: {
      workspaceUid, packageHash, sourceSha256, recoverOperationId: operationId,
      phase: database ? 'directory-binding' as const : 'restoring-database' as const,
    } }
  }
}

export async function prepareMcpFolderRestore(auth: McpAuthorization, handle: FileSystemDirectoryHandle, origin?: McpFolderRestoreOrigin) {
  assertMcpAuthorization(auth)
  assertMcpMemoryWorkspaceEnabled()
  if (!await folderPermissionGranted(handle, false)) throw mcpUnavailable()
  if (origin?.handle && !await origin.handle.isSameEntry(handle)) throw differentSource()
  assertMcpMemoryWorkspaceEnabled()
  const { preview, sourceSha256 } = await inspectFolder(handle)
  const selected = { workspaceUid: preview.workspaceUid, packageHash: preview.packageHash, sourceSha256 }
  let resumePhase: 'directory-binding' | 'restoring-database' | undefined
  if (origin) {
    if (origin.workspaceUid !== selected.workspaceUid) throw differentSource()
    const checkpoint = await readMcpFolderRestoreCheckpoint(auth, origin)
    if (checkpoint?.state !== 'needs_verification') {
      throw new McpActionError('conflict', new ProjectCopyText('/source_f5fa9ac520a737dab30adace', 'There is no unfinished native restore for this operation.'))
    }
    resumePhase = checkpoint.result.phase
    if (origin.packageHash !== selected.packageHash || origin.sourceSha256 !== sourceSha256) {
      // Finishing a native Harness rebind may have updated the original directory.
      const actual = origin.handle && resumePhase === 'directory-binding' && await readRestoredDatabase(origin)
      if (!actual || (await buildWorkspaceSelfCheckReportV1(actual.workspace.projectId, handle)).plan.planHash !== actual.planHash) {
        throw differentSource()
      }
    }
  }
  const [expectedBindingRevision, previousBinding] = await Promise.all([
    readProjectFolderBindingRevision(preview.workspaceUid), loadProjectFolderHandle({ workspaceUid: preview.workspaceUid }),
  ])
  assertMcpAuthorization(auth)
  assertMcpMemoryWorkspaceEnabled()
  return { handle, preview: { ...preview, resumePhase }, selected, origin, expectedBindingRevision, previousBinding }
}

export type PreparedMcpFolderRestore = Awaited<ReturnType<typeof prepareMcpFolderRestore>>

export async function importMcpFolder(auth: McpAuthorization, prepared: PreparedMcpFolderRestore, operationId: string) {
  const { handle, preview, selected, expectedBindingRevision } = prepared
  const origin = prepared.origin ?? { ...selected, operationId, handle }
  assertMcpAuthorization(auth)
  assertMcpMemoryWorkspaceEnabled()
  if (!await folderPermissionGranted(handle, false)) throw mcpUnavailable()
  if (preview.alreadyExists && !preview.resumePhase) throw new McpActionError('conflict', new ProjectCopyText('/source_ffe12f966530da5ca66eeb7e', 'The original workspace already exists.'))
  if (await readProjectFolderBindingRevision(origin.workspaceUid) !== expectedBindingRevision) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_853f3a8c8389ce6696b7623e', 'The native directory binding changed after review.'))
  }
  assertMcpMemoryWorkspaceEnabled()
  if (preview.resumePhase === 'directory-binding') {
    const reviewed = await inspectFolder(handle)
    if (reviewed.preview.packageHash !== selected.packageHash || reviewed.sourceSha256 !== selected.sourceSha256) throw differentSource()
    const checkpoint = await readMcpFolderRestoreCheckpoint(auth, origin)
    if (checkpoint?.state !== 'needs_verification' || checkpoint.result.phase !== 'directory-binding') throw differentSource()
  } else {
    await restoreWorkspaceFromFolderV1(handle, { expectedPackageHash: selected.packageHash, authority: {
      operationId,
      sourceSha256: origin.sourceSha256,
      recoverOperationId: prepared.origin?.operationId,
      validateRestoreSource: assertMcpBackupProject,
      assertCommitAuthority: () => {
        assertMcpAuthorization(auth)
        assertMcpMemoryWorkspaceEnabled()
      },
    } }).catch(error => {
      if (error instanceof Error && (error.message.includes('恢复目录在确认后变化')
        || error.message.includes('LocalWorkspace 已存在') || error.message.includes('待核对恢复'))) throw differentSource()
      throw error
    })
  }
  const database = await readRestoredDatabase(origin)
  if (!database) throw new ProjectCopyError('/source_45687eeaa044ae763d736b94', 'The native restored workspace could not be verified.')
  if (!await folderPermissionGranted(handle, false)) throw mcpUnavailable()
  assertMcpAuthorization(auth)
  assertMcpMemoryWorkspaceEnabled()
  try {
    await bindCreatedProjectStorageWorkspace(database.workspace.projectId, handle, auth.signal, {
      originalOperationId: origin.operationId, completionOperationId: operationId, expectedRevision: expectedBindingRevision,
    })
  } catch (error) {
    if (error instanceof FolderBindingChangedError) throw new McpActionError('conflict', error.message)
    throw error
  }
  const actual = await readMcpFolderRestoreCheckpoint(auth, origin, operationId)
  if (actual?.state !== 'committed') throw new ProjectCopyError('/source_50b475579fcd296c809d83f3', 'The native restored folder binding could not be verified.')
  return actual.result
}
