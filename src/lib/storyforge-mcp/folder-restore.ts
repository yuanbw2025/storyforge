import { hashCanonicalValue } from '../agent/run/hash'
import { inspectWorkspaceFolderRestoreV1, restoreWorkspaceFromFolderV1 } from '../memory/workspace-projection'
import { folderPermissionGranted } from '../storage/folder-backup'
import { bindCreatedProjectStorageWorkspace } from '../storage/project-storage-workspace'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { readMcpWorkspacePackageImport } from './workspace-package'

export async function prepareMcpFolderRestore(auth: McpAuthorization, handle: FileSystemDirectoryHandle) {
  assertMcpAuthorization(auth)
  if (!await folderPermissionGranted(handle, false)) throw mcpUnavailable()
  const { pkg, preview } = await inspectWorkspaceFolderRestoreV1(handle)
  const sourceSha256 = await hashCanonicalValue(pkg.files.map(({ relativePath, textHash }) => [relativePath, textHash]))
  assertMcpAuthorization(auth)
  return { handle, preview, sourceSha256 }
}

export type PreparedMcpFolderRestore = Awaited<ReturnType<typeof prepareMcpFolderRestore>>

export async function importMcpFolder(auth: McpAuthorization, prepared: PreparedMcpFolderRestore, operationId: string) {
  const { handle, preview, sourceSha256 } = prepared
  assertMcpAuthorization(auth)
  if (!await folderPermissionGranted(handle, false)) throw mcpUnavailable()
  if (preview.alreadyExists) throw new McpActionError('conflict', 'The original workspace already exists.')
  const restored = await restoreWorkspaceFromFolderV1(handle, { expectedPackageHash: preview.packageHash,
    authority: { operationId, sourceSha256, assertCommitAuthority: () => assertMcpAuthorization(auth) } }).catch(error => {
    if (error instanceof Error && (error.message.includes('恢复目录在确认后变化') || error.message.includes('LocalWorkspace 已存在'))) {
      throw new McpActionError('conflict', 'The selected folder changed or its original workspace already exists.')
    }
    throw error
  })
  const proof = await readMcpWorkspacePackageImport(preview.workspaceUid, preview.packageHash, sourceSha256, operationId)
  if (!proof || proof.workspace.projectId !== restored.projectId) throw new Error('The original folder recovery could not be verified.')
  assertMcpAuthorization(auth)
  await bindCreatedProjectStorageWorkspace(restored.projectId, handle, auth.signal)
  return proof
}
