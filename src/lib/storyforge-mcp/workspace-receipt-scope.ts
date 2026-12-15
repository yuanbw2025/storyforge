import type { Work } from '../types'
import { isBuiltinWorkspace } from '../workspace/builtin-identity'
import { isMcpProjectWork } from './authorization'
import type { McpReceipt } from './receipts'

// Only inspect fields that the native action owns. User text, plugin results and
// the title or kind of an authored Work cannot identify a bundled workspace.
const workspaceResults = new Set([
  'storyforge_workspace_create', 'storyforge_workspace_create_motion_drama', 'storyforge_workspace_create_motion_drama_from_file',
  'storyforge_workspace_create_adaptation_from_original', 'storyforge_work_world_derive',
  'storyforge_project_import_original', 'storyforge_project_import_world_package',
  'storyforge_project_import_backup', 'storyforge_project_import_workspace_package', 'storyforge_project_import_folder',
  'storyforge_project_cloud_backup_restore', 'storyforge_device_cloud_backup_restore', 'storyforge_project_snapshot_restore',
  'storyforge_project_import_backup_folder',
])

type RestoreEntry = { workspaceUid?: string; workspace?: { workspaceUid?: string; work?: { kind?: Work['kind'] } } }

function outsideRestoreEntry(entry?: RestoreEntry) {
  if (isBuiltinWorkspace(entry?.workspaceUid) || isBuiltinWorkspace(entry?.workspace?.workspaceUid)) return true
  // The receipt summary predates novelProfile. The importer validates the complete Work.
  const kind = entry?.workspace?.work?.kind
  if (kind == null || kind === 'novel') return false
  try { return !isMcpProjectWork({ kind, novelProfile: null }) }
  catch { return true }
}

export function workspaceReceiptOutsideScope(row: Pick<McpReceipt, 'name' | 'nativeWorkspaceUid' | 'nativeBackupFolder' | 'result'>) {
  if (isBuiltinWorkspace(row.nativeWorkspaceUid)) return true
  if (row.name === 'storyforge_library_open') {
    return isBuiltinWorkspace((row.result as { item?: { workspaceUid?: string } } | undefined)?.item?.workspaceUid)
  }
  if (row.name === 'storyforge_device_usage_clear') {
    const target = (row.result as { target?: { kind?: string; workspaceUid?: string } } | undefined)?.target
    return target?.kind === 'project' && isBuiltinWorkspace(target.workspaceUid)
  }
  if (!workspaceResults.has(row.name)) return false
  const result = row.result as RestoreEntry & { imported?: RestoreEntry[]; remaining?: RestoreEntry[] } | undefined
  if (outsideRestoreEntry(result)) return true
  if (row.name !== 'storyforge_project_import_backup_folder') return false
  // Check both the persisted plan and the cached reply before resuming a folder import.
  const committed = row.nativeBackupFolder?.committedWorkspaceUids
  if (committed != null && (!Array.isArray(committed) || committed.some(isBuiltinWorkspace))) return true
  return [row.nativeBackupFolder?.entries, result?.imported, result?.remaining]
    .some(group => group != null && (!Array.isArray(group) || group.some(outsideRestoreEntry)))
}
