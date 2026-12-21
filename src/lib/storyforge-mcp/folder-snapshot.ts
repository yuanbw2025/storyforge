import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { ensureFolderPermission, folderPermissionGranted, isFSASupported, readProjectFolderSnapshot, writeProjectSnapshotToFolder } from '../storage/folder-backup'
import { clearProjectFolderHandle, loadProjectFolderHandle, readProjectFolderBinding } from '../storage/folder-handle-store'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { bindProjectStorageWorkspace } from '../storage/project-storage-workspace'
import { hashMcpFile } from './attachments'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
const stale = () => new McpActionError('conflict', new ProjectCopyText('/source_4d153fb23909645272c6dccc', 'The bound folder or its native snapshot changed. Inspect it again.'))

async function describeSnapshot(file: File | null, auth: McpAuthorization) {
  if (!file) return null
  return { filename: file.name, size: file.size, sha256: await hashMcpFile(file, auth.signal), lastModified: file.lastModified }
}

async function readBoundSnapshot(owner: Owner, handle: FileSystemDirectoryHandle) {
  try { return await readProjectFolderSnapshot(handle, owner.project.workspaceUid) }
  catch { throw new McpActionError('conflict', new ProjectCopyText('/source_eae1bf3181c5adeddc1f06e8', 'The saved snapshot could not be verified as belonging to this workspace.')) }
}

export async function readMcpFolderSnapshot(owner: Owner, auth: McpAuthorization) {
  const { handle } = await readProjectFolderBinding(owner.project)
  const readable = !!handle && await folderPermissionGranted(handle, false)
  const writable = !!handle && await folderPermissionGranted(handle)
  const snapshot = handle && readable ? await describeSnapshot(await readBoundSnapshot(owner, handle), auth) : null
  assertMcpAuthorization(auth)
  return { supported: isFSASupported(), bound: !!handle, readable, writable, snapshot }
}

export async function previewMcpFolderSnapshot(owner: Owner, auth: McpAuthorization, expectedSha256: string | null) {
  const handle = await loadProjectFolderHandle(owner.project)
  if (!handle || !await folderPermissionGranted(handle)) throw mcpUnavailable()
  const before = await describeSnapshot(await readBoundSnapshot(owner, handle), auth)
  if ((before?.sha256 ?? null) !== expectedSha256) throw stale()
  return handle
}

export async function saveMcpFolderSnapshot(owner: Owner, auth: McpAuthorization, expectedSha256: string | null,
  approved: FileSystemDirectoryHandle) {
  const assertCurrent = () => assertMcpBoundFolderAuthority(owner, auth, approved)
  const written: { snapshot?: Awaited<ReturnType<typeof describeSnapshot>> } = {}
  if (!await writeProjectSnapshotToFolder(approved, owner.scope.projectId, {
    assertCommitAuthority: assertCurrent,
    assertOriginal: async file => {
      if (((await describeSnapshot(file, auth))?.sha256 ?? null) !== expectedSha256) throw stale()
    },
    readBack: async file => { written.snapshot = await describeSnapshot(file, auth) },
  })) throw mcpUnavailable()
  await assertCurrent()
  if (!written.snapshot) throw new ProjectCopyError('/source_75202ec26ebd8f093faf4bfa', 'The native snapshot could not be verified after saving.')
  return { workspaceUid: owner.project.workspaceUid, snapshot: written.snapshot }
}

export async function assertMcpBoundFolderAuthority(owner: Owner, auth: McpAuthorization, approved: FileSystemDirectoryHandle) {
  await assertWorkspaceCommitAuthority(auth)
  const current = await loadProjectFolderHandle(owner.project)
  if (!current || !await approved.isSameEntry(current) || !await folderPermissionGranted(current)) throw stale()
  assertMcpAuthorization(auth)
}

export async function previewMcpFolderBinding(owner: Owner, expectedBound: boolean) {
  const current = await loadProjectFolderHandle(owner.project)
  if (Boolean(current) !== expectedBound) throw stale()
  return current
}

async function sameBinding(current: FileSystemDirectoryHandle | null, approved: FileSystemDirectoryHandle | null) {
  if (current === approved) return true
  return Boolean(current && approved && await current.isSameEntry(approved))
}

export interface McpFolderPermissionOrigin {
  revision: string | null
  mode: McpToolArguments['storyforge_project_folder_reauthorize']['mode']
}

export async function previewMcpFolderPermission(owner: Owner, mode: McpFolderPermissionOrigin['mode']) {
  const { handle, revision } = await readProjectFolderBinding(owner.project)
  if (!handle) throw mcpUnavailable()
  return { handle, revision, mode }
}

async function readReviewedFolder(owner: Owner, auth: McpAuthorization, revision: string | null, exact?: FileSystemDirectoryHandle) {
  await assertWorkspaceCommitAuthority(auth)
  const binding = await readProjectFolderBinding(owner.project)
  if (!binding.handle || binding.revision !== revision || exact && !await sameBinding(binding.handle, exact)) throw stale()
  assertMcpAuthorization(auth)
  return binding.handle
}

async function describeFolderPermission(owner: Owner, auth: McpAuthorization, { mode, revision }: McpFolderPermissionOrigin,
  handle: FileSystemDirectoryHandle) {
  const [readable, writable] = await Promise.all([folderPermissionGranted(handle, false), folderPermissionGranted(handle)])
  await readReviewedFolder(owner, auth, revision, handle)
  return { workspaceUid: owner.project.workspaceUid, mode, bound: true, readable, writable, granted: mode === 'read' ? readable : writable }
}

export async function requestMcpFolderPermission(owner: Owner, auth: McpAuthorization, approved: Awaited<ReturnType<typeof previewMcpFolderPermission>>) {
  const handle = await readReviewedFolder(owner, auth, approved.revision, approved.handle)
  await ensureFolderPermission(handle, approved.mode === 'readwrite')
  return describeFolderPermission(owner, auth, approved, handle)
}

export async function readMcpFolderPermissionResult(owner: Owner, auth: McpAuthorization, origin: McpFolderPermissionOrigin) {
  if (origin.revision === null) return undefined
  const handle = await readReviewedFolder(owner, auth, origin.revision)
  return describeFolderPermission(owner, auth, origin, handle)
}

export async function changeMcpFolderBinding(owner: Owner, auth: McpAuthorization, approved: FileSystemDirectoryHandle | null,
  selected: FileSystemDirectoryHandle | null) {
  const current = await loadProjectFolderHandle(owner.project)
  if (!await sameBinding(current, approved)) throw stale()
  if (selected && !await folderPermissionGranted(selected)) throw mcpUnavailable()
  await assertWorkspaceCommitAuthority(auth)
  if (selected) await bindProjectStorageWorkspace(owner.project, selected, auth.signal)
  else await clearProjectFolderHandle(owner.project, auth.signal)
  const actual = await loadProjectFolderHandle(owner.project)
  if (!await sameBinding(actual, selected)) throw new ProjectCopyError('/source_90cc554d84d661b8194cf4ab', 'The native directory binding could not be read back.')
  assertMcpAuthorization(auth)
  return { workspaceUid: owner.project.workspaceUid, bound: !!actual, writable: !!actual && await folderPermissionGranted(actual) }
}
