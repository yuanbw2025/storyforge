import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable } from '../../authorization'
import { updateMcpReceipt } from '../../receipts'
import { type QueryRoute, type ActionRoute, query, action } from '../routing'

export const connectionQueries: readonly QueryRoute[] = [
  query('storyforge_operation_get', async ({ app }, command) => {
    return await app.getOperation(command.args.operationId)
  }),
  query('storyforge_operation_cancel', async ({ app }, command) => {
    return await app.cancel(command.args.operationId)
  }),
  query('storyforge_extension_tool_stop_wait', async ({ app }, command) => {
    return await app.stopExtensionToolWait(command.args.operationId)
  }),
  query('storyforge_device_account_status', async ({ app }) => {
    const { readMcpAccountWindow } = await import('../../account')
    return { state: 'available', result: await readMcpAccountWindow(app.auth, app.accountWindow) }
  }),
  query('storyforge_device_account_privacy', async ({ app }) => {
    const { readMcpClientPrivacy } = await import('../../account')
    return { state: 'available', result: readMcpClientPrivacy(app.auth, app.accountWindow) }
  }),
  query('storyforge_device_update_status', async ({ app }) => {
    const { readMcpClientUpdate } = await import('../../client-update')
    return { state: 'available', result: await readMcpClientUpdate(app.auth, app.updateBrowserToken) }
  }),
  query('storyforge_workshop_status', async ({ app }) => {
    const { mcpWorkshopStatus } = await import('../../workshop')
    return { state: 'available', result: mcpWorkshopStatus(app.auth) }
  }),
  query('storyforge_workshop_catalog', async ({ app }, command) => {
    const { listMcpWorkshopCatalog } = await import('../../workshop')
    return { state: 'available', result: await listMcpWorkshopCatalog(app.auth, command.args) }
  }),
  query('storyforge_workshop_installed', async ({ app }, command) => {
    const { listMcpWorkshopPackages } = await import('../../workshop')
    return { state: 'available', result: await listMcpWorkshopPackages(app.auth, command.args) }
  }),
  query('storyforge_extension_scope', async ({ app }, command) => {
    const { listMcpExtensionScope } = await import('../../workshop-scope')
    return { state: 'available', result: await listMcpExtensionScope(app.auth, command.args) }
  }),
  query('storyforge_extension_history', async ({ app }, command) => {
    const { listMcpExtensionHistory } = await import('../../workshop-scope')
    return { state: 'available', result: await listMcpExtensionHistory(app.auth, command.args) }
  }),
  query('storyforge_extension_records', async ({ app }, command) => {
    const { listMcpExtensionRecords } = await import('../../workshop-records')
    return { state: 'available', result: await listMcpExtensionRecords(app.auth, command.args) }
  }),
  query('storyforge_extension_tool_runs', async ({ app }, command) => {
    const { listMcpExtensionToolRuns } = await import('../../workshop-tools')
    return { state: 'available', result: await listMcpExtensionToolRuns(app.auth, command.args) }
  }),
  query('storyforge_extension_tool_get', async ({ app }, command) => {
    const { getMcpExtensionToolRun } = await import('../../workshop-tools')
    return { state: 'available', result: await getMcpExtensionToolRun(app.auth, command.args) }
  }),
  query('storyforge_extension_ai_runs', async ({ app }, command) => {
    const { listMcpExtensionAiRuns } = await import('../../workshop-ai')
    return { state: 'available', result: await listMcpExtensionAiRuns(app.auth, command.args) }
  }),
  query('storyforge_extension_ai_get', async ({ app }, command) => {
    const { getMcpExtensionAiRun } = await import('../../workshop-ai')
    return { state: 'available', result: await getMcpExtensionAiRun(app.auth, command.args) }
  }),
  query('storyforge_extension_publication_preview', async ({ app }, command) => {
    const { previewMcpExtensionPublication } = await import('../../workshop-publication')
    return { state: 'available', result: await previewMcpExtensionPublication(app.auth, command.args) }
  }),
  query('storyforge_device_memory_workspace_get', async () => {
    const { readMcpMemoryPreference } = await import('../../appearance')
    return { state: 'available', result: await readMcpMemoryPreference() }
  }),
  query('storyforge_device_appearance_get', async () => {
    const { describeMcpAppearance } = await import('../../appearance')
    return { state: 'available', result: await describeMcpAppearance() }
  }),
  query('storyforge_device_model_config_get', async ({ app }) => {
    const { describeMcpModelSettings } = await import('../../model-settings')
    return { state: 'available', result: await describeMcpModelSettings(app.auth) }
  }),
  query('storyforge_device_prompt_asset_list', async ({ app }, command) => {
    const { listMcpPromptAssets } = await import('../../prompt-assets')
    return { state: 'available', result: await listMcpPromptAssets(app.auth, command.args) }
  }),
  query('storyforge_device_prompt_genres', async ({ app }) => {
    const { inspectMcpPromptGenres } = await import('../../prompt-library')
    return { state: 'available', result: await inspectMcpPromptGenres(app.auth) }
  }),
  query('storyforge_device_workflow_list', async ({ app }, command) => {
    const { listMcpPromptWorkflows } = await import('../../prompt-workflows')
    return { state: 'available', result: await listMcpPromptWorkflows(app.auth, command.args) }
  }),
  query('storyforge_device_model_usage', async ({ app }, command) => {
    const { readMcpModelUsage } = await import('../../model-settings')
    return { state: 'available', result: await readMcpModelUsage(app.auth, command.args) }
  }),
  query('storyforge_device_usage_clear_preview', async ({ app }, command) => {
    const { inspectMcpUsageClear } = await import('../../usage-clear')
    return { state: 'available', result: await inspectMcpUsageClear(app.auth, command.args.target) }
  }),
  query('storyforge_device_codex_status', async ({ app }) => {
    const { readMcpCodexStatus } = await import('../../model-settings')
    return { state: 'available', result: await readMcpCodexStatus(app.auth) }
  }),
  query('storyforge_device_feedback_list', async ({ app }) => {
    const { listMcpFeedback } = await import('../../feedback')
    return { state: 'available', result: listMcpFeedback(app.auth) }
  }),
  query('storyforge_device_feedback_get', async ({ app }, command) => {
    const { readMcpFeedback } = await import('../../feedback')
    return { state: 'available', result: readMcpFeedback(app.auth, command.args.feedbackId) }
  }),
  query('storyforge_community_creator_status', async ({ app }, command) => {
    const { readMcpCreatorStatus } = await import('../../community-creator')
    return { state: 'available', result: await readMcpCreatorStatus(app.auth, command.args) }
  }),
  query('storyforge_community_creator_preview', async ({ app }, command) => {
    const { previewMcpCreatorRelease } = await import('../../community-creator')
    return { state: 'available', result: await previewMcpCreatorRelease(app.auth, command.args) }
  }),
  query('storyforge_community_lfg_discover', async ({ app }, command) => {
    const { discoverMcpCommunityLfg } = await import('../../community-recruitment')
    return { state: 'available', result: await discoverMcpCommunityLfg(app.auth, command.args) }
  }),
  query('storyforge_community_lfg_my_activity', async ({ app }) => {
    const { readMcpCommunityLfgActivity } = await import('../../community-recruitment')
    return { state: 'available', result: await readMcpCommunityLfgActivity(app.auth) }
  }),
  query('storyforge_community_lfg_host_status', async ({ app }, command) => {
    const { readMcpCommunityLfgHost } = await import('../../community-recruitment')
    return { state: 'available', result: await readMcpCommunityLfgHost(app.auth, command.args.postId) }
  }),
  query([
    'storyforge_community_publications_list',
    'storyforge_community_publication_get',
    'storyforge_community_publication_contents',
    'storyforge_community_publication_read',
  ], async ({ app }, command) => {
    const { readMcpCommunityGallery } = await import('../../community-gallery')
    return await readMcpCommunityGallery(app.auth, app.communityGallery, command)
  }),
  query('storyforge_community_work_preview', async ({ app }, command) => {
    const { previewMcpCommunityWork } = await import('../../community-works')
    return { state: 'available', result: await previewMcpCommunityWork(app.auth, command.args.selection) }
  }),
  query('storyforge_device_community_works_list', async ({ app }) => {
    const { listMcpCommunitySubmissions } = await import('../../community-works')
    return { state: 'available', result: await listMcpCommunitySubmissions(app.auth) }
  }),
  query('storyforge_device_community_works_get', async ({ app }, command) => {
    const { getMcpCommunitySubmission } = await import('../../community-works')
    return { state: 'available', result: await getMcpCommunitySubmission(app.auth, command.args.submissionId) }
  }),
  query('storyforge_attachment_read', async ({ app }, command) => {
    return { state: 'available', result: await app.attachments.read(command.args) }
  }),
  query('storyforge_attachment_release', async ({ app }, command) => {
    return { state: 'completed', result: app.attachments.release(command.args.attachmentId) }
  }),
]

export const connectionActions: readonly ActionRoute[] = [
  action('storyforge_device_feedback_diagnostics', async ({ app, pending }) => {
    const { previewMcpFeedbackDiagnostics } = await import('../../feedback')
    const confirmed = await previewMcpFeedbackDiagnostics(app.auth)
    if (confirmed !== pending.feedbackDiagnostics) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_7a7bcfdcb26317ff2001fcee', 'StoryForge’s diagnostic summary changed. Request a new author review.'))
    }
    const attachment = await app.attachments.add(new Blob([confirmed], { type: 'application/json' }),
      'storyforge-failure-summary.json', app.auth.signal)
    return { state: 'completed', result: { attachment } }
  }),
  action('storyforge_workshop_open', async ({ app }, command) => {
    const { openMcpWorkshop } = await import('../../workshop')
    const result = openMcpWorkshop(app.auth, command.args)
    await app.navigateToNativeView(result.path)
    return { state: 'completed', result }
  }),
  action('storyforge_workshop_safe_mode', async ({ app, pending, row }) => {
    if (pending.workshop?.kind !== 'safe-mode') throw mcpUnavailable()
    const { changeMcpWorkshopSafeMode } = await import('../../workshop')
    return changeMcpWorkshopSafeMode(app.auth, pending.workshop, row)
  }),
  action('storyforge_workshop_community_catalog', async ({ app, pending }, command) => {
    if (pending.workshop?.kind !== 'read-catalog') throw mcpUnavailable()
    const { listMcpWorkshopCatalog } = await import('../../workshop')
    return { state: 'completed', result: await listMcpWorkshopCatalog(app.auth, command.args, pending.workshop.address) }
  }),
  action('storyforge_workshop_install_file', async ({ app, row, file }) => {
    if (file?.kind !== 'workshop-package' || !row.nativeWorkshopInstall) throw mcpUnavailable()
    const { installMcpWorkshopFile } = await import('../../workshop')
    return { state: 'committed', result: await installMcpWorkshopFile(app.auth, file) }
  }),
  action('storyforge_workshop_install_catalog', async ({ app, row }, command) => {
    const { prepareMcpWorkshopCatalogInstall, installMcpWorkshopCatalog } = await import('../../workshop')
    const plan = await prepareMcpWorkshopCatalogInstall(app.auth, command.args)
    const linked = await updateMcpReceipt({ id: row.id, scopeKey: app.auth.scopeKey, expectedState: 'running',
      patch: { nativeWorkshopInstall: plan.expected } })
    if (!linked) throw mcpUnavailable()
    return { state: 'committed', result: await installMcpWorkshopCatalog(app.auth, plan) }
  }),
  action('storyforge_workshop_uninstall', async ({ app, row }) => {
    if (!row.nativeWorkshopRemoval) throw mcpUnavailable()
    const { uninstallMcpWorkshopPackage } = await import('../../workshop')
    return { state: 'committed', result: await uninstallMcpWorkshopPackage(app.auth, row.nativeWorkshopRemoval) }
  }),
  action('storyforge_extension_open', async ({ app }, command) => {
    const { openMcpExtensionScope } = await import('../../workshop-scope')
    const result = await openMcpExtensionScope(app.auth, command.args)
    await app.navigateToNativeView(result.path)
    return { state: 'completed', result }
  }),
  action('storyforge_extension_change', async ({ app, pending, row }, command) => {
    if (!pending.extensionChange) throw mcpUnavailable()
    const { changeMcpExtensionScope } = await import('../../workshop-scope')
    return { state: 'committed', result: await changeMcpExtensionScope(app.auth, command.args, pending.extensionChange, row) }
  }),
  action('storyforge_extension_record_read', async ({ app, pending }, command) => {
    if (!pending.extensionRecord) throw mcpUnavailable()
    const { readMcpExtensionRecord } = await import('../../workshop-records')
    const { scope, plugin, record, blob, sha256, filename } = await readMcpExtensionRecord(app.auth, command.args, pending.extensionRecord)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, sha256)
    try { await assertWorkspaceCommitAuthority(app.auth) }
    catch (error) { app.attachments.release(attachment.id); throw error }
    return { state: 'completed', result: { scope, plugin, record, attachment } }
  }),
  action('storyforge_extension_tool_start', async ({ app, pending, row, extensionToolToken }, command) => {
    if (pending.extensionTool?.kind !== 'start') throw mcpUnavailable()
    const approved = pending.extensionTool
    const { startMcpExtensionTool } = await import('../../workshop-tools')
    return app.withExtensionToolWait(row.id, signal => startMcpExtensionTool(app.auth, command.args, approved, row, extensionToolToken, signal))
  }),
  action('storyforge_extension_tool_read', async ({ app, pending }, command) => {
    if (pending.extensionTool?.kind !== 'read') throw mcpUnavailable()
    const { readMcpExtensionToolResult } = await import('../../workshop-tools')
    const { run, blob, filename, sha256 } = await readMcpExtensionToolResult(app.auth, command.args, pending.extensionTool)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, sha256)
    try { await assertWorkspaceCommitAuthority(app.auth) }
    catch (error) { app.attachments.release(attachment.id); throw error }
    return { state: 'completed', result: { run, attachment } }
  }),
  action('storyforge_extension_tool_task', async ({ app, pending, row, extensionToolToken }, command) => {
    if (pending.extensionTool?.kind !== 'task') throw mcpUnavailable()
    const approved = pending.extensionTool
    const { changeMcpExtensionToolTask } = await import('../../workshop-tools')
    return app.withExtensionToolWait(row.id, signal => changeMcpExtensionToolTask(app.auth, command.args, approved, extensionToolToken, signal))
  }),
  action('storyforge_extension_ai_start', async ({ app, pending, row }, command) => {
    if (pending.extensionAi?.kind !== 'start') throw mcpUnavailable()
    const { startMcpExtensionAi } = await import('../../workshop-ai')
    return startMcpExtensionAi(app.auth, command.args, pending.extensionAi, row)
  }),
  action('storyforge_extension_ai_read', async ({ app, pending }, command) => {
    if (pending.extensionAi?.kind !== 'run') throw mcpUnavailable()
    const { readMcpExtensionAiContent } = await import('../../workshop-ai')
    const { run, blob, filename, sha256 } = await readMcpExtensionAiContent(app.auth, command.args, pending.extensionAi)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, sha256)
    return { state: 'completed', result: { run, attachment } }
  }),
  action('storyforge_extension_ai_change', async ({ app, pending, row }, command) => {
    if (pending.extensionAi?.kind !== 'run') throw mcpUnavailable()
    const { changeMcpExtensionAi } = await import('../../workshop-ai')
    return changeMcpExtensionAi(app.auth, command.args, pending.extensionAi, row)
  }),
  action('storyforge_extension_publication_apply', async ({ app, pending, row }, command) => {
    if (!pending.extensionPublication) throw mcpUnavailable()
    const { applyMcpExtensionPublication } = await import('../../workshop-publication')
    const result = await applyMcpExtensionPublication(app.auth, command.args, pending.extensionPublication, row)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  action('storyforge_extension_publication_read', async ({ app, pending }, command) => {
    if (!pending.extensionPublicationRead) throw mcpUnavailable()
    const { exportMcpExtensionPublication } = await import('../../workshop-publication')
    const { publication, contentHash, changedSincePublication, blob, filename } = await exportMcpExtensionPublication(app.auth, command.args, pending.extensionPublicationRead)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, pending.extensionPublicationRead.sha256)
    try { await assertWorkspaceCommitAuthority(app.auth) }
    catch (error) { app.attachments.release(attachment.id); throw error }
    return { state: 'completed', result: { publication, contentHash, changedSincePublication, attachment } }
  }),
  action('storyforge_extension_workflow_copy', async ({ app, pending, row }, command) => {
    if (!pending.workshopWorkflow) throw mcpUnavailable()
    const { copyMcpWorkshopWorkflow } = await import('../../workshop-workflows')
    const result = await copyMcpWorkshopWorkflow(app.auth, command.args.toolName, pending.workshopWorkflow, row)
    await app.navigateToNativeView(result.path)
    return { state: 'committed', result }
  }),
  action('storyforge_device_memory_workspace_set', async ({ app }, command) => {
    const { setMcpMemoryPreference } = await import('../../appearance')
    return { state: 'committed', result: await setMcpMemoryPreference(app.auth, command.args) }
  }),
  action('storyforge_device_appearance_set', async ({ app }, command) => {
    const { setMcpAppearance } = await import('../../appearance')
    return { state: 'committed', result: await setMcpAppearance(app.auth, command.args) }
  }),
  action('storyforge_device_account_control', async ({ app, pending }, command) => {
    if (!pending.account) throw mcpUnavailable()
    const { executeMcpAccountAction } = await import('../../account')
    return executeMcpAccountAction(app.auth, app.accountWindow, command.args)
  }),
  action('storyforge_device_update_control', async ({ app, pending, row }, command) => {
    if (!pending.clientUpdate) throw mcpUnavailable()
    const { executeMcpClientUpdate } = await import('../../client-update')
    return executeMcpClientUpdate(app.auth, app.updateBrowserToken, command.args, row.id)
  }),
  action('storyforge_device_model_config_change', async ({ app }, command) => {
    const { changeMcpModelSettings } = await import('../../model-settings')
    return { state: 'committed', result: await changeMcpModelSettings(app.auth, command.args) }
  }),
  action('storyforge_device_usage_clear', async ({ app, pending, row }) => {
    if (!pending.usageClear) throw mcpUnavailable()
    const { commitMcpUsageClear } = await import('../../usage-clear')
    return { state: 'committed', result: await commitMcpUsageClear(app.auth, pending.usageClear, row) }
  }),
  action('storyforge_device_prompt_asset_change', async ({ app, row }, command) => {
    const { changeMcpPromptAsset } = await import('../../prompt-assets')
    return { state: 'committed', result: await changeMcpPromptAsset(app.auth, command.args, row.id) }
  }),
  action('storyforge_device_prompt_asset_read', async ({ app }, command) => {
    const { readMcpPromptAsset } = await import('../../prompt-assets')
    const { template, content, filename } = await readMcpPromptAsset(app.auth, command.args)
    const attachment = await app.attachments.add(new Blob([content], { type: 'application/json' }), filename, app.auth.signal)
    return { state: 'completed', result: { template, attachment } }
  }),
  action('storyforge_device_prompt_library_change', async ({ app, pending, row }, command) => {
    const { changeMcpPromptLibrary } = await import('../../prompt-library')
    if (!pending.libraryChange) throw mcpUnavailable()
    return { state: 'committed', result: await changeMcpPromptLibrary(app.auth, command.args, app.attachments, row.id, pending.libraryChange) }
  }),
  action('storyforge_device_prompt_export_all', async ({ app, pending }, command) => {
    const { prepareMcpLibraryExport } = await import('../../prompt-workflows')
    const { content, filename, review } = await prepareMcpLibraryExport(app.auth, command.args)
    if (review.revision !== pending.libraryExport?.revision) throw new McpActionError('conflict', new ProjectCopyText('/source_2998c26cf65231c068830dc7', 'Review the updated library before export.'))
    const attachment = await app.attachments.add(new Blob([content], { type: 'application/json' }), filename, app.auth.signal)
    return { state: 'completed', result: { library: review.library, count: review.names.length, attachment } }
  }),
  action('storyforge_device_workflow_change', async ({ app, row }, command) => {
    const { changeMcpPromptWorkflow } = await import('../../prompt-workflows')
    return { state: 'committed', result: await changeMcpPromptWorkflow(app.auth, command.args, row.id) }
  }),
  action('storyforge_device_workflow_read', async ({ app }, command) => {
    const { readMcpPromptWorkflow } = await import('../../prompt-workflows')
    const { workflow, content, filename } = await readMcpPromptWorkflow(app.auth, command.args)
    const attachment = await app.attachments.add(new Blob([content], { type: 'application/json' }), filename, app.auth.signal)
    return { state: 'completed', result: { workflow, attachment } }
  }),
  action('storyforge_device_model_connection_test', async ({ app }, command) => {
    const { testMcpModelConnection } = await import('../../model-settings')
    return testMcpModelConnection(app.auth, command.args)
  }),
  action('storyforge_device_model_connection_edit', async ({ app, modelConnectionDraft }, command) => {
    if (!modelConnectionDraft) throw mcpUnavailable()
    const { editMcpModelConnection } = await import('../../model-settings')
    return { state: 'committed', result: await editMcpModelConnection(app.auth, command.args, modelConnectionDraft) }
  }),
  action('storyforge_device_model_metadata_refresh', async ({ app }, command) => {
    const { refreshMcpModelMetadata } = await import('../../model-settings')
    return refreshMcpModelMetadata(app.auth, command.args)
  }),
  action('storyforge_device_codex_control', async ({ app }, command) => {
    const { controlMcpCodexConnection } = await import('../../model-settings')
    return controlMcpCodexConnection(app.auth, command.args)
  }),
]
