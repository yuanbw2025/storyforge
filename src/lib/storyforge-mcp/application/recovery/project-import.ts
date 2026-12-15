import { assertMcpAuthorization, readAuthorizedWorkspace } from '../../authorization'
import { readMcpWorkspaceByUid } from '../../backup'
import { mcpReceiptResult, updateMcpReceipt, type McpReceipt, type McpResult } from '../../receipts'
import type { McpSession } from '../session'

export async function recoverProjectImportReceipt(app: McpSession, row: McpReceipt, result: McpResult): Promise<McpResult | undefined> {
  if (row.name === 'storyforge_project_import_folder') {
    if (app.executing.has(row.id) || row.state === 'committed' && !row.nativeFolderRestore) return result
    const { mcpFolderRestoreOrigin, readMcpFolderRestoreCheckpoint } = await import('../../folder-restore')
    const origin = mcpFolderRestoreOrigin(row)
    if (row.state === 'conflict' && origin?.operationId !== row.id) return result
    const actual = origin && await readMcpFolderRestoreCheckpoint(app.auth, origin, row.id)
    if (actual) return { ...actual, operationId: row.id }
  } else if (row.name === 'storyforge_project_import_workspace_package') {
    if (row.nativeWorkspaceUid && row.nativeWorkspacePackageHash && row.nativeSourceSha256) {
      const { readMcpPendingWorkspacePackage, readMcpWorkspacePackageImport } = await import('../../workspace-package')
      const actual = await readMcpWorkspacePackageImport(row.nativeWorkspaceUid, row.nativeWorkspacePackageHash,
        row.nativeSourceSha256, row.id).catch(() => undefined)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
      const staged = await readMcpPendingWorkspacePackage(row.nativeWorkspaceUid, row.nativeWorkspacePackageHash,
        row.nativeSourceSha256, row.id).catch(() => undefined)
      if (staged) return { state: 'needs_verification', operationId: row.id, result: staged }
    }
  } else if (row.nativeWorkspaceUid && row.name === 'storyforge_workspace_create') {
    const generic = await readMcpWorkspaceByUid(row.nativeWorkspaceUid).catch(() => undefined)
    if (generic) {
      const actual = generic.work.kind === 'ttrpg'
        ? await (await import('../../ttrpg-authoring')).recoverMcpTtrpgCreation(row.nativeWorkspaceUid).catch(() => undefined)
        : generic.work.kind === 'avg' ? await (await import('../../avg-authoring')).recoverMcpAvgCreation(row.nativeWorkspaceUid).catch(() => undefined)
        : generic.work.kind === 'ai-town' ? await (await import('../../town-authoring')).recoverMcpTownCreation(row.nativeWorkspaceUid).catch(() => undefined)
          : generic.work.kind === 'character-interaction' ? await (await import('../../chat-authoring')).recoverMcpChatCreation(row.nativeWorkspaceUid).catch(() => undefined)
            : await (await import('../../workspace')).recoverMcpWorkspaceCreation(row.nativeWorkspaceUid)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
  } else if (row.nativeWorkspaceUid && row.name === 'storyforge_work_world_derive') {
    const { readMcpDerivedWorld } = await import('../../derivation')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = await readMcpDerivedWorld(owner, row.nativeWorkspaceUid, row.nativeDerivedRelease === true).catch(() => undefined)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  } else if (row.name === 'storyforge_project_import_world_package' && row.nativeWorkspaceUid && row.nativeSourceDeclarationHash && row.nativeSourceSha256) {
    const { readMcpWorldPackageImport } = await import('../../world-sharing')
    const actual = await readMcpWorldPackageImport(row.nativeWorkspaceUid, row.nativeSourceDeclarationHash, row.nativeSourceSha256).catch(() => undefined)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  } else if (row.nativeWorkspaceUid && row.name === 'storyforge_project_import_original' && row.nativeOriginalChapterCount && row.nativeSourceSha256) {
    const { readMcpOriginalImport } = await import('../../original-import')
    const actual = await readMcpOriginalImport(row.nativeWorkspaceUid, row.nativeOriginalChapterCount, row.nativeSourceSha256).catch(() => undefined)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  } else if (row.name === 'storyforge_project_cloud_backup_upload' && row.nativeSourceSha256 && ['running', 'needs_verification'].includes(row.state)) {
    if (app.executing.has(row.id)) return result
    const { recoverMcpCloudBackupUpload } = await import('../../cloud-backup-upload')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = await recoverMcpCloudBackupUpload(owner, app.auth, row.id, row.nativeSourceSha256).catch(() => undefined)
    if (actual) {
      assertMcpAuthorization(app.auth)
      await updateMcpReceipt({ scopeKey: app.auth.scopeKey, id: row.id, expectedState: row.state,
        patch: { state: 'committed', result: actual, message: undefined } })
      return { state: 'committed', operationId: row.id, result: actual }
    }
  } else if ((row.name === 'storyforge_project_cloud_backup_restore' || row.name === 'storyforge_device_cloud_backup_restore')
    && row.nativeWorkspaceUid && row.nativeCloudBackupRevision && row.nativeSourceSha256) {
    const workspace = await readMcpWorkspaceByUid(row.nativeWorkspaceUid).catch(() => undefined)
    if (workspace) return { state: 'committed', operationId: row.id, result: {
      workspace, revision: row.nativeCloudBackupRevision, sourceSha256: row.nativeSourceSha256, path: '/home/data?project=' + workspace.projectId,
    } }
  } else if (row.name === 'storyforge_project_snapshot_restore' && row.nativeWorkspaceUid && row.nativeSnapshotId && row.nativeSourceSha256) {
    const workspace = await readMcpWorkspaceByUid(row.nativeWorkspaceUid).catch(() => undefined)
    if (workspace) return { state: 'committed', operationId: row.id, result: {
      workspace, snapshotId: row.nativeSnapshotId, sourceSha256: row.nativeSourceSha256, path: '/home/data?project=' + workspace.projectId,
    } }
  } else if (row.name === 'storyforge_workspace_create_motion_drama' || row.name === 'storyforge_workspace_create_motion_drama_from_file') {
    if (row.nativeWorkspaceUid && row.nativeAdaptationWorkCode) {
      const { recoverMcpMotionCreation } = await import('../../motion-create')
      const actual = await recoverMcpMotionCreation(row.nativeWorkspaceUid, row.nativeAdaptationWorkCode).catch(() => undefined)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
  } else if (row.nativeWorkspaceUid) {
    const workspace = await readMcpWorkspaceByUid(row.nativeWorkspaceUid).catch(() => undefined)
    if (workspace) return { state: 'committed', operationId: row.id, result: {
      workspace, ...(row.nativeSourceSha256 ? { sourceSha256: row.nativeSourceSha256 } : {}), path: '/home/data?project=' + workspace.projectId,
    } }
  }
  if (row.name === 'storyforge_world_source_attach' && row.nativeSourceDeclarationHash && row.nativeSourceSha256) {
    const { readMcpWorldSource } = await import('../../world-sharing')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = await readMcpWorldSource(owner, row.nativeSourceDeclarationHash).catch(() => undefined)
    if (actual) {
      const { wire: _wire, ...source } = actual
      return { state: 'committed', operationId: row.id, result: { ...source, sourceSha256: row.nativeSourceSha256 } }
    }
  }
  if (row.name === 'storyforge_world_map_reference_import' && row.nativeNodeId && row.nativeLayoutHash && row.nativeSourceSha256) {
    const { readMcpAtlasReference } = await import('../../atlas-reference')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = await readMcpAtlasReference(owner, row.nativeNodeId, row.nativeLayoutHash).catch(() => undefined)
    if (actual) return { state: 'committed', operationId: row.id, result: { ...actual, sourceSha256: row.nativeSourceSha256 } }
  }
  if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_product_production_resolve_blocker') {
    const { recoverMcpProductionBlocker } = await import('../../production-blocker')
    const actual = await recoverMcpProductionBlocker(await readAuthorizedWorkspace(app.auth), {
      productionId: row.nativeProductionId, buildId: row.nativeBuildId,
    }, row.id)
    if (actual) return actual
  }
  if (row.nativeProductionId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    if (row.name === 'storyforge_product_production_resume' && row.nativeBuildId) {
      const { recoverMcpProductionResume } = await import('../../production-pause')
      const actual = await recoverMcpProductionResume(await readAuthorizedWorkspace(app.auth), {
        productionId: row.nativeProductionId, buildId: row.nativeBuildId,
      }, row.id)
      if (actual) return actual
    }
    if (row.name === 'storyforge_ttrpg_production_original_retain' && row.nativeBuildId && row.nativeTtrpgOriginalCapture) {
      const { recoverMcpTtrpgOriginalCapture } = await import('../../ttrpg-production-original')
      const actual = await recoverMcpTtrpgOriginalCapture(await readAuthorizedWorkspace(app.auth), {
        productionId: row.nativeProductionId, buildId: row.nativeBuildId,
      }, row.nativeTtrpgOriginalCapture, row.id).catch(() => undefined)
      if (actual) return actual
    }
    if (row.name === 'storyforge_ttrpg_production_original_book') {
      const { recoverMcpTtrpgOriginalBook } = await import('../../ttrpg-production-original')
      const actual = await recoverMcpTtrpgOriginalBook(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.id)
      if (actual) return actual
    }
    if (row.name === 'storyforge_ttrpg_production_revision_apply' && row.nativeBuildId && row.nativeTtrpgProductionRevisionKind) {
      const { recoverMcpTtrpgRevision } = await import('../../ttrpg-production-revision')
      const actual = await recoverMcpTtrpgRevision(await readAuthorizedWorkspace(app.auth), {
        productionId: row.nativeProductionId, buildId: row.nativeBuildId,
      }, row.nativeTtrpgProductionRevisionKind, row.id)
      if (actual) return actual
    }
  }
  if (row.nativeProductionId && !['storyforge_open_world_creator_resume', 'storyforge_product_production_resolve_blocker',
    'storyforge_ttrpg_production_original_book', 'storyforge_ttrpg_production_revision_apply', 'storyforge_product_production_resume'].includes(row.name)) {
    const { readMcpProductionControl } = await import('../../production')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = await readMcpProductionControl(owner, row.nativeProductionId, row.id)
    if (actual) return actual
  }
  if (row.nativeVolumeUid && row.nativeOriginalChapterCount && row.nativeSourceSha256) {
    const { readMcpOriginalAppend } = await import('../../original-import')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = await readMcpOriginalAppend(owner, row.nativeVolumeUid, row.nativeOriginalChapterCount, row.nativeSourceSha256)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.nativeRunId && row.nativeNodeId && row.nativeMapRecovery && row.name === 'storyforge_world_map_recover') {
    if (app.executing.has(row.id)) return mcpReceiptResult(row)
    const { recoverMcpWorldMapRecovery } = await import('../../world-map-recovery')
    const recovered = await recoverMcpWorldMapRecovery(await readAuthorizedWorkspace(app.auth),
      { requestKey: row.id, worldNodeId: row.nativeNodeId, runId: row.nativeRunId,
        expectedLastSequence: row.nativeMapRecovery.expectedLastSequence, change: row.nativeMapRecovery.change },
      row.nativeMapRecovery.worldGroupId, row.id).catch(() => undefined)
    return recovered ? { ...recovered, operationId: row.id }
      : { state: 'needs_verification', operationId: row.id, message: 'The native map recovery event has not been found.' }
  }
}
