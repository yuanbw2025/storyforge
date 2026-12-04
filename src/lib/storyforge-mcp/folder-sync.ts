import { buildWorkspaceImpactPlanV1 } from '../memory/workspace-impact'
import { adoptWorkspaceFileChangesV1, buildWorkspaceFileAdoptionCandidatesV1, buildWorkspaceSelfCheckReportV1,
  resolveWorkspaceConflictsUsingDatabaseV1, synchronizeProjectChangesToFolderV1 } from '../memory/workspace-projection'
import { folderPermissionGranted } from '../storage/folder-backup'
import { loadProjectFolderHandle } from '../storage/folder-handle-store'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpBoundFolderAuthority } from './folder-snapshot'

type Owner = WorkspaceOwnershipResolution
const changed = () => new McpActionError('conflict', 'The workspace or bound directory changed. Read the current native difference plan.')

export async function readMcpWorkspaceFolderCheck(owner: Owner, auth: McpAuthorization, expectedPlanHash?: string, write = false) {
  const handle = await loadProjectFolderHandle(owner.project)
  if (!handle || !await folderPermissionGranted(handle, write)) throw mcpUnavailable()
  const report = await buildWorkspaceSelfCheckReportV1(owner.scope.projectId, handle)
  if (report.plan.workspaceUid !== owner.project.workspaceUid || (expectedPlanHash !== undefined && report.plan.planHash !== expectedPlanHash)) {
    throw changed()
  }
  assertMcpAuthorization(auth)
  return { handle, report, status: { planHash: report.plan.planHash, summary: report.summary } }
}

export async function readMcpWorkspaceFolderCandidates(owner: Owner, auth: McpAuthorization, expectedPlanHash: string,
  handle: FileSystemDirectoryHandle, includeConflicts: boolean) {
  const candidateSet = await buildWorkspaceFileAdoptionCandidatesV1({ projectId: owner.scope.projectId, root: handle, expectedPlanHash, includeConflicts })
  const impact = candidateSet.candidates.length
    ? await buildWorkspaceImpactPlanV1({ projectId: owner.scope.projectId, candidateSet }) : null
  assertMcpAuthorization(auth)
  return { candidateSet, impact }
}

export async function syncMcpWorkspaceFolder(owner: Owner, auth: McpAuthorization, expectedPlanHash: string,
  approved: FileSystemDirectoryHandle, mode: 'sync' | 'project-wins' | 'file-changes' | 'files-win-conflicts' = 'sync') {
  const assertCommitAuthority = () => assertMcpBoundFolderAuthority(owner, auth, approved)
  await assertCommitAuthority()
  try {
    const action = { projectId: owner.scope.projectId, root: approved, expectedPlanHash, assertCommitAuthority }
    const receipt = mode === 'sync' ? await synchronizeProjectChangesToFolderV1(action)
      : mode === 'project-wins' ? await resolveWorkspaceConflictsUsingDatabaseV1(action)
        : await adoptWorkspaceFileChangesV1({ ...action, conflictResolution: mode === 'files-win-conflicts' ? 'file-wins' : 'reject',
          assertRecordAuthority: () => assertWorkspaceCommitAuthority(auth) })
    const verified = await readMcpWorkspaceFolderCheck(owner, auth)
    return { receipt, ...verified.status }
  } catch (error) {
    if (error instanceof Error && error.message.includes('自检后项目或硬盘已变化')) throw changed()
    throw error
  }
}
