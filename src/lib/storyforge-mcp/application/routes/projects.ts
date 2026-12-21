import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { describeMcpWorkspace, McpActionError, mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { importMcpBackup } from '../../backup'
import { type QueryRoute, type ActionRoute, query, action, workspaceAction } from '../routing'

export const projectsQueries: readonly QueryRoute[] = [
  query('storyforge_library_list', async (_context, command) => {
    const { listMcpLibrary } = await import('../../library')
    return { state: 'available', result: await listMcpLibrary(command.args) }
  }),
  query('storyforge_workspace_deletion_preview', async ({ app }, command) => {
    const { describeMcpWorkspaceDeletion, inspectMcpWorkspaceDeletion } = await import('../../workspace-deletion')
    return { state: 'available', result: describeMcpWorkspaceDeletion(await inspectMcpWorkspaceDeletion(app.auth, command.args.target)) }
  }),
  query('storyforge_workspace_deletion_receipt', async ({ app }, command) => {
    const { findMcpWorkspaceDeletion } = await import('../../workspace-deletion')
    const actual = await findMcpWorkspaceDeletion(app.auth, command.args.operationId)
    if (!actual) throw mcpUnavailable()
    return { state: 'committed', operationId: command.args.operationId, result: actual }
  }),
  query('storyforge_project_folder_snapshot_get', async ({ app, owner }) => {
    const { readMcpFolderSnapshot } = await import('../../folder-snapshot')
    return { state: 'available', result: await readMcpFolderSnapshot(owner!, app.auth) }
  }),
  query('storyforge_project_folder_check', async ({ app, owner }) => {
    const { readMcpWorkspaceFolderCheck } = await import('../../folder-sync')
    const folderOwner = owner ?? await readAuthorizedWorkspace(app.auth)
    return { state: 'available', result: (await readMcpWorkspaceFolderCheck(folderOwner, app.auth)).status }
  }),
  query('storyforge_workspace_get', async ({ owner }) => {
    return { state: 'available', result: describeMcpWorkspace(owner!) }
  }),
  query('storyforge_workspace_section_list', async ({ owner }) => {
    const { listMcpProjectSections } = await import('../../project-sections')
    return { state: 'available', result: listMcpProjectSections(owner!) }
  }),
  query('storyforge_device_cloud_backup_status', async ({ app }) => {
    const { readMcpDeviceCloudBackupSettings } = await import('../../device-cloud-backup')
    return { state: 'available', result: await readMcpDeviceCloudBackupSettings(app.auth) }
  }),
  query('storyforge_device_cloud_backup_list', async ({ app }, command) => {
    const { listMcpAccountCloudBackups } = await import('../../device-cloud-backup')
    return { state: 'available', result: await listMcpAccountCloudBackups(app.auth, command.args.page) }
  }),
  query('storyforge_device_cloud_backup_revisions', async ({ app }, command) => {
    const { listMcpAccountCloudBackupRevisions } = await import('../../device-cloud-backup')
    return { state: 'available', result: await listMcpAccountCloudBackupRevisions(app.auth, command.args.backupRef) }
  }),
  query('storyforge_project_cloud_backup_status', async ({ owner }) => {
    const { readMcpCloudBackupStatus } = await import('../../cloud-backup')
    return { state: 'available', result: readMcpCloudBackupStatus(owner!) }
  }),
  query('storyforge_project_cloud_backup_revisions', async ({ app, owner }) => {
    const { listMcpCloudBackupRevisions } = await import('../../cloud-backup')
    return { state: 'available', result: await listMcpCloudBackupRevisions(owner!, app.auth) }
  }),
  query('storyforge_project_auto_snapshot_status', async ({ owner }) => {
    const { readMcpAutomaticSnapshotStatus } = await import('../../snapshots')
    return { state: 'available', result: await readMcpAutomaticSnapshotStatus(owner!) }
  }),
  query('storyforge_project_snapshot_list', async ({ owner }, command) => {
    const { listMcpSnapshots } = await import('../../snapshots')
    return { state: 'available', result: await listMcpSnapshots(owner!, command.args.beforeSnapshotId) }
  }),
  query('storyforge_project_snapshot_get', async ({ app, owner }, command) => {
    const { readMcpSnapshot } = await import('../../snapshots')
    return { state: 'available', result: (await readMcpSnapshot(owner!, command.args.snapshotId, app.auth.signal)).detail }
  }),
]

export const projectsActions: readonly ActionRoute[] = [
  action('storyforge_device_cloud_backup_control', async ({ app, pending, githubConnectionDraft }) => {
    if (!pending.cloudBackupControl) throw mcpUnavailable()
    const { controlMcpDeviceCloudBackup } = await import('../../device-cloud-backup')
    return { state: 'committed', result: await controlMcpDeviceCloudBackup(app.auth, pending.cloudBackupControl, githubConnectionDraft) }
  }),
  action('storyforge_device_cloud_backup_restore', async ({ app, pending, row }) => {
    if (!row.nativeWorkspaceUid || !pending.cloudBackupRestore) throw mcpUnavailable()
    const { restoreMcpAccountCloudBackup } = await import('../../device-cloud-backup')
    return { state: 'committed', result: await restoreMcpAccountCloudBackup(app.auth, pending.cloudBackupRestore, row.nativeWorkspaceUid) }
  }),
  action('storyforge_project_import_backup', async ({ app, row, file }) => {
    if (file?.kind !== 'backup' || !row.nativeWorkspaceUid) throw mcpUnavailable()
    const workspace = await importMcpBackup(app.auth, file, row.nativeWorkspaceUid)
    return { state: 'committed', result: {
      workspace, sourceSha256: file.digest, path: '/home/data?project=' + workspace.projectId,
    } }
  }),
  action('storyforge_project_import_backup_folder', async ({ app, pending, row }) => {
    if (!pending.backupFolder || !row.nativeBackupFolder) throw mcpUnavailable()
    const { importMcpBackupFolder } = await import('../../backup-folder')
    const result = await importMcpBackupFolder(app.auth, pending.backupFolder, row.nativeBackupFolder)
    return { state: 'committed', result }
  }),
  action('storyforge_project_import_workspace_package', async ({ app, row, file }) => {
    if (file?.kind !== 'workspace-package') throw mcpUnavailable()
    const { importMcpWorkspacePackage } = await import('../../workspace-package')
    return { state: 'committed', result: await importMcpWorkspacePackage(app.auth, file, row.id) }
  }),
  action('storyforge_project_import_original', async ({ app, row, file }) => {
    if (file?.kind !== 'original' || !row.nativeWorkspaceUid) throw mcpUnavailable()
    const { importMcpOriginal } = await import('../../original-import')
    return { state: 'committed', result: await importMcpOriginal(app.auth, file, row.nativeWorkspaceUid) }
  }),
  action('storyforge_project_import_folder', async ({ app, pending, row }) => {
    if (!pending.folderRestore) throw mcpUnavailable()
    const { importMcpFolder } = await import('../../folder-restore')
    return { state: 'committed', result: await importMcpFolder(app.auth, pending.folderRestore, row.id) }
  }),
  action('storyforge_project_import_world_package', async ({ app, row, file }) => {
    if (file?.kind !== 'world-package' || !row.nativeWorkspaceUid) throw mcpUnavailable()
    const { importMcpWorldPackage } = await import('../../world-sharing')
    return { state: 'committed', result: await importMcpWorldPackage(app.auth, file, row.nativeWorkspaceUid) }
  }),
  action(['storyforge_workspace_create_motion_drama', 'storyforge_workspace_create_motion_drama_from_file'],
    async ({ app, row, file }, command) => {
    const { createMcpMotionWorkspace } = await import('../../motion-create')
    const source = command.name === 'storyforge_workspace_create_motion_drama' ? command.args.source : file?.kind === 'motion-novel' ? file.source : undefined
    if (!row.nativeWorkspaceUid || !row.nativeAdaptationWorkCode || !source) throw mcpUnavailable()
    return { state: 'committed', result: await createMcpMotionWorkspace(app.auth, command.args, source, row.nativeWorkspaceUid, row.nativeAdaptationWorkCode) }
  }),
  action('storyforge_workspace_create', async ({ app, row }, command) => {
    if (command.args.product === 'character-interaction') {
      const { createMcpChatWorkspace } = await import('../../chat-authoring')
      return { state: 'committed', result: await createMcpChatWorkspace(command.args, app.auth, row.nativeWorkspaceUid!) }
    }
    if (command.args.product === 'ai-town') {
      const { createMcpTownWorkspace } = await import('../../town-authoring')
      return { state: 'committed', result: await createMcpTownWorkspace(command.args, app.auth, row.nativeWorkspaceUid!) }
    }
    if (command.args.product === 'avg') {
      const { createMcpAvgWorkspace } = await import('../../avg-authoring')
      return { state: 'committed', result: await createMcpAvgWorkspace(command.args, app.auth, row.nativeWorkspaceUid!) }
    }
    if (command.args.product === 'ttrpg') {
      const { createMcpTtrpgWorkspace } = await import('../../ttrpg-authoring')
      return { state: 'committed', result: await createMcpTtrpgWorkspace(command.args, app.auth, row.nativeWorkspaceUid!) }
    }
    const { createMcpWorkspace } = await import('../../workspace')
    return { state: 'committed', result: await createMcpWorkspace(app.auth, row.nativeWorkspaceUid!, command.args) }
  }),
  action('storyforge_workspace_create_adaptation_from_original', async ({ app, pending, row, file }) => {
    if (!pending.importedAdaptation) throw mcpUnavailable()
    const { createMcpImportedAdaptation } = await import('../../imported-adaptation')
    return createMcpImportedAdaptation(app.auth, row, pending.importedAdaptation, file?.kind === 'adaptation-original' ? file.source : undefined)
  }),
  action('storyforge_library_open', async ({ app, pending, row }) => {
    if (!pending.libraryOpen || !row.nativeLibraryOpen) throw mcpUnavailable()
    const { selectMcpLibraryItem, confirmMcpLibraryViewOpened } = await import('../../library')
    const selected = await selectMcpLibraryItem(app.auth, pending.libraryOpen, row)
    await app.navigateToNativeView(selected.result.item.path)
    return confirmMcpLibraryViewOpened(app.auth, row.id)
  }),
  action('storyforge_project_folder_missing_chapters_delete', async ({ app, pending, row }, command) => {
    if (!pending.folderChapterDeletion) throw mcpUnavailable()
    const { commitMcpFolderChapterDeletion } = await import('../../folder-chapter-deletion')
    const owner = await readAuthorizedWorkspace(app.auth)
    return { state: 'committed', result: await commitMcpFolderChapterDeletion(owner, app.auth,
      command.args.expectedPlanHash, pending.folderChapterDeletion, row) }
  }),
  action('storyforge_workspace_delete', async ({ app, pending, row }) => {
    if (!pending.workspaceDeletion) throw mcpUnavailable()
    const { runMcpWorkspaceDeletion } = await import('../../workspace-deletion')
    const result = await runMcpWorkspaceDeletion(app.auth, pending.workspaceDeletion, row)
    if (!result) return { state: 'cancelled', message: 'The author cancelled the native deletion.' }
    const { useProjectStore } = await import('../../../../stores/project')
    const projects = useProjectStore.getState()
    if (projects.currentProjectId === result.projectId && result.activeWorkId === null) projects.setCurrentProject(null)
    await projects.loadProjects()
    if (result.deleted === 'workspace') await app.navigateToNativeView('/home/data')
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_project_folder_snapshot_save', async ({ app, owner, pending }, command) => {
    const { saveMcpFolderSnapshot } = await import('../../folder-snapshot')
    if (!pending.folderSnapshotHandle) throw mcpUnavailable()
    return { state: 'committed', result: await saveMcpFolderSnapshot(owner, app.auth,
      command.args.expectedSha256, pending.folderSnapshotHandle) }
  }),
  workspaceAction(['storyforge_project_folder_bind', 'storyforge_project_folder_clear'], async ({ app, owner, pending }) => {
    const { changeMcpFolderBinding } = await import('../../folder-snapshot')
    if (!pending.folderBinding) throw mcpUnavailable()
    return { state: 'committed', result: await changeMcpFolderBinding(owner, app.auth,
      pending.folderBinding.current, pending.folderBinding.selected ?? null) }
  }),
  workspaceAction([
    'storyforge_project_folder_check_read',
    'storyforge_project_folder_sync',
    'storyforge_project_folder_resolve_project',
    'storyforge_project_folder_file_candidates',
    'storyforge_project_folder_file_adopt',
  ], async ({ app, owner, pending }, command) => {
    if (!pending.folderSnapshotHandle) throw mcpUnavailable()
    const native = await import('../../folder-sync')
    const { expectedPlanHash } = command.args
    if (command.name === 'storyforge_project_folder_sync' || command.name === 'storyforge_project_folder_resolve_project' ||
      command.name === 'storyforge_project_folder_file_adopt') {
      const mode = command.name === 'storyforge_project_folder_file_adopt' ? command.args.strategy
        : command.name === 'storyforge_project_folder_resolve_project' ? 'project-wins' : 'sync'
      return { state: 'committed', result: await native.syncMcpWorkspaceFolder(owner, app.auth,
        expectedPlanHash, pending.folderSnapshotHandle, mode) }
    }
    const { handle, report, status } = await native.readMcpWorkspaceFolderCheck(owner, app.auth, expectedPlanHash)
    if (!await handle.isSameEntry(pending.folderSnapshotHandle)) throw mcpUnavailable()
    const candidates = command.name === 'storyforge_project_folder_file_candidates'
      ? await native.readMcpWorkspaceFolderCandidates(owner, app.auth, expectedPlanHash, handle, !!command.args.includeConflicts) : undefined
    const attachment = await app.attachments.add(new Blob([JSON.stringify(candidates ?? report)], { type: 'application/json' }),
      candidates ? 'storyforge-workspace-folder-candidates.json' : 'storyforge-workspace-folder-check.json', app.auth.signal)
    try { native.assertMcpMemoryWorkspaceEnabled() }
    catch (error) { app.attachments.release(attachment.id); throw error }
    return { state: 'completed', result: { ...status, attachment } }
  }),
  workspaceAction('storyforge_project_auto_snapshot_retry', async ({ app, owner, row }, command) => {
    const { retryMcpAutomaticSnapshot } = await import('../../snapshots')
    return { state: 'committed', result: await retryMcpAutomaticSnapshot(owner, app.auth, row.id, command.args.expectedRevision) }
  }),
  workspaceAction('storyforge_project_snapshot_create', async ({ app, owner, row }, command) => {
    const { createMcpSnapshot } = await import('../../snapshots')
    return { state: 'committed', result: await createMcpSnapshot(owner, app.auth, row.id, command.args.label) }
  }),
  workspaceAction('storyforge_project_cloud_backup_upload', async ({ app, owner, pending, row }) => {
    if (!pending.cloudBackupUpload) throw mcpUnavailable()
    const { uploadMcpCloudBackup } = await import('../../cloud-backup-upload')
    return { state: 'committed', result: await uploadMcpCloudBackup(owner, app.auth, row.id, pending.cloudBackupUpload) }
  }),
  workspaceAction('storyforge_project_cloud_backup_end_waiting', async ({ app, owner }, command) => {
    const { endMcpCloudBackupWaiting } = await import('../../cloud-backup-upload')
    return { state: 'committed', result: await endMcpCloudBackupWaiting(owner, app.auth, command.args.reference) }
  }),
  workspaceAction('storyforge_project_cloud_backup_restore', async ({ app, owner, pending, row }) => {
    if (!row.nativeWorkspaceUid || !pending.cloudBackupRestore) throw mcpUnavailable()
    const { restoreMcpCloudBackup } = await import('../../cloud-backup')
    return { state: 'committed', result: await restoreMcpCloudBackup(owner, app.auth, pending.cloudBackupRestore, row.nativeWorkspaceUid) }
  }),
  workspaceAction('storyforge_project_snapshot_restore', async ({ app, owner, row }, command) => {
    if (!row.nativeWorkspaceUid) throw mcpUnavailable()
    const { restoreMcpSnapshot } = await import('../../snapshots')
    return { state: 'committed', result: await restoreMcpSnapshot(owner, app.auth, command.args, row.nativeWorkspaceUid) }
  }),
  workspaceAction('storyforge_project_snapshot_export', async ({ app, owner }, command) => {
    const { requireMcpSnapshot } = await import('../../snapshots')
    const { blob, detail } = await requireMcpSnapshot(owner, command.args, app.auth.signal)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...detail,
      attachment: await app.attachments.add(blob, 'storyforge-snapshot-' + detail.snapshotId + '.json', app.auth.signal, detail.sourceSha256),
    } }
  }),
  workspaceAction('storyforge_project_snapshot_delete', async ({ app, owner }, command) => {
    const { deleteMcpSnapshot } = await import('../../snapshots')
    return { state: 'committed', result: await deleteMcpSnapshot(owner, app.auth, command.args) }
  }),
  workspaceAction('storyforge_workspace_open', async ({ app, owner }, command) => {
    const { mcpWorkspaceView } = await import('../../workspace')
    const path = mcpWorkspaceView(owner, command.args.page)
    await app.navigateToNativeView(path)
    return { state: 'completed', result: { path, projectId: owner.scope.projectId } }
  }),
  workspaceAction('storyforge_workspace_section_open', async ({ app, owner, pending }, command) => {
    const { resolveMcpProjectSection, verifyMcpProjectSection } = await import('../../project-sections')
    const section = resolveMcpProjectSection(owner, command.args.sectionId)
    if (section.label !== pending.target) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_a84d004847a9be8ccad863b2', 'The requested project section changed. Request a new author review.'))
    }
    await readAuthorizedWorkspace(app.auth)
    await app.navigateToNativeView(section.path)
    return verifyMcpProjectSection(app.auth, owner, section, () => app.isNativeViewOpen(section.path))
  }),
  workspaceAction('storyforge_workspace_update_metadata', async ({ app, owner, row }, command) => {
    const { updateMcpWorkspaceMetadata } = await import('../../workspace')
    return { state: 'committed', result: await updateMcpWorkspaceMetadata(app.auth, owner, command.args, row) }
  }),
  workspaceAction('storyforge_workspace_search', async ({ app, owner }, command) => {
    const { searchHomeWorkspace } = await import('../../../home/search')
    const { items, truncated } = await searchHomeWorkspace(owner, command.args.query, command.args.kind ?? 'all')
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(items)], { type: 'application/json' })
    return { state: 'completed', result: {
      count: items.length, truncated, attachment: await app.attachments.add(blob, 'storyforge-search.json', app.auth.signal),
    } }
  }),
]
