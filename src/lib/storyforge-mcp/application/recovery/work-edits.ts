import { assertMcpAuthorization, assertWorkspaceCommitAuthority, readAuthorizedWorkspace } from '../../authorization'
import { mcpReceiptResult, readMcpReceipt, updateMcpReceipt, type McpReceipt, type McpResult } from '../../receipts'
import { readMcpWorkshopSafeModeReceipt } from '../../workshop-safe-mode'
import { APPROVAL_TIME_MS } from '../commands'
import type { McpSession } from '../session'

export async function recoverWorkEditsReceipt(app: McpSession, row: McpReceipt, result: McpResult): Promise<McpResult | undefined> {
  const editsNotes = row.name === 'storyforge_work_note_change'
  const savesOrganizationSelection = row.name === 'storyforge_work_chapter_organization_selection_save'
  const changesChapterStatus = row.name === 'storyforge_work_chapter_status_change'
  const changesChapterPerspective = row.name === 'storyforge_work_chapter_perspective_change'
  const changesChapterAfterSettings = row.name === 'storyforge_work_chapter_after_settings_change'
  const acknowledgesSceneSummary = row.name === 'storyforge_work_scene_outline_acknowledge_summary'
  const alignsChapterCoordination = row.name === 'storyforge_work_scene_outline_coordination_apply'
  const completesLongform = row.name === 'storyforge_longform_completion_commit'
  const updatesWorkInfo = row.name === 'storyforge_work_info_update'
  const updatesWorkspaceMetadata = row.name === 'storyforge_workspace_update_metadata'
  const reusesDocumentInProject = row.name === 'storyforge_document_import_apply_to_project'
  const adoptsDocumentCodex = row.name === 'storyforge_document_import_codex_adopt'
  const restoresDocumentOriginal = row.name === 'storyforge_document_import_original_restore'
  const clearsDocument = row.name === 'storyforge_document_import_clear'
  if ((editsNotes || savesOrganizationSelection || changesChapterStatus || changesChapterPerspective || changesChapterAfterSettings || acknowledgesSceneSummary || alignsChapterCoordination
    || completesLongform || updatesWorkInfo || updatesWorkspaceMetadata || reusesDocumentInProject || adoptsDocumentCodex
    || restoresDocumentOriginal || clearsDocument)
    && ['running', 'needs_verification', 'failed'].includes(row.state)) {
    if (app.executing.has(row.id)) return result
    await readAuthorizedWorkspace(app.auth)
    const { recoverMcpWorkEdit } = await import('../../work-edit-receipts')
    const edit = await recoverMcpWorkEdit(app.auth, row.id)
    if (edit && ((editsNotes && 'note' in edit)
      || (savesOrganizationSelection && edit.change === 'save-organization-selection')
      || (changesChapterStatus && edit.change === 'set-chapter-status')
      || (changesChapterPerspective && edit.change === 'set-chapter-perspective')
      || (changesChapterAfterSettings && edit.change === 'set-chapter-after-settings')
      || (acknowledgesSceneSummary && edit.change === 'acknowledge-scene-summary')
      || (alignsChapterCoordination && edit.change === 'align-outline-and-beats')
      || (completesLongform && edit.change === 'complete-longform')
      || (updatesWorkInfo && edit.change === 'set-work-info')
      || (updatesWorkspaceMetadata && edit.change === 'set-workspace-metadata')
      || (reusesDocumentInProject && edit.change === 'reuse-document-in-project')
      || (adoptsDocumentCodex && edit.change === 'adopt-document-codex')
      || (restoresDocumentOriginal && edit.change === 'restore-document-original')
      || (clearsDocument && edit.change === 'clear-document-import'))) {
      const committed = { state: 'committed' as const, result: edit, message: undefined }
      await updateMcpReceipt({ scopeKey: row.scopeKey, id: row.id, expectedState: row.state, patch: committed })
      return { ...committed, operationId: row.id }
    }
  }
  if (row.name === 'storyforge_document_import_apply_to_reference' && !app.executing.has(row.id) &&
    ['running', 'needs_verification', 'failed'].includes(row.state)) {
    const { recoverMcpDocumentReferenceReuse } = await import('../../document-reuse')
    const actual = await recoverMcpDocumentReferenceReuse(await readAuthorizedWorkspace(app.auth), app.auth, row.id)
    if (actual) return { ...actual, operationId: row.id }
  }
  if ((row.name === 'storyforge_work_editor_history' || row.name === 'storyforge_work_editor_replace_selection'
    || row.name === 'storyforge_work_editor_format' || row.name === 'storyforge_work_editor_insert_text')
    && ['running', 'needs_verification'].includes(row.state)) {
    if (app.executing.has(row.id)) return result
    if (row.nativeEditorHistory) {
      const { recoverMcpLiveChapterEdit } = await import('../../live-chapter-editor')
      const actual = await recoverMcpLiveChapterEdit(app.auth, await readAuthorizedWorkspace(app.auth), row.nativeEditorHistory)
      if (actual) {
        const state = row.nativeEditorHistory.savedEditorResult ? 'completed' : 'committed'
        await updateMcpReceipt({ scopeKey: row.scopeKey, id: row.id, expectedState: row.state,
          patch: { state, result: actual, message: undefined } })
        return { state, operationId: row.id, result: actual }
      }
    }
    return { ...result, state: 'needs_verification', message: 'The native chapter save has not been verified for this operation.' }
  }
  if (row.name === 'storyforge_work_editor_position_change' && row.state === 'running' && !app.executing.has(row.id)) {
    return { ...result, state: 'needs_verification', message: 'Read the current native chapter selection before retrying.' }
  }
  if (row.name === 'storyforge_world_map_view_change' && row.state === 'running' && !app.executing.has(row.id)) {
    return { ...result, state: 'needs_verification', message: 'Read the current map view before retrying the original action.' }
  }
  if (row.name === 'storyforge_device_update_control' && ['running', 'needs_verification'].includes(row.state)) {
    if (app.executing.has(row.id)) return result
    const { readMcpClientUpdateReceipt } = await import('../../client-update')
    const native = await readMcpClientUpdateReceipt(app.auth, app.updateBrowserToken, row.id).catch(() => undefined)
    assertMcpAuthorization(app.auth)
    if (native && native.state !== 'needs_verification') {
      await updateMcpReceipt({ scopeKey: app.auth.scopeKey, id: row.id, expectedState: row.state,
        patch: { state: native.state, result: native.result, message: native.message } })
    }
    return native ?? { state: 'needs_verification', operationId: row.id, message: 'No native receipt could confirm the original update operation.' }
  }
  if (row.name === 'storyforge_device_usage_clear' && row.state !== 'awaiting_author' && row.state !== 'cancelled') {
    if (app.executing.has(row.id)) return result
    const { findMcpUsageClear } = await import('../../usage-clear')
    const native = await findMcpUsageClear(app.auth, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
    if (row.state === 'committed' || row.state === 'running') {
      return { state: 'needs_verification', operationId: row.id, message: 'No native usage clear receipt is available.' }
    }
    return result
  }
  if (row.nativeCreatorChange && (row.state === 'running' || row.state === 'needs_verification')) {
    if (app.executing.has(row.id)) return result
    const { recoverMcpCreatorChange } = await import('../../community-creator')
    const actual = await recoverMcpCreatorChange(app.auth, row.nativeCreatorChange).catch(() => undefined)
    assertMcpAuthorization(app.auth)
    if (!actual) return { ...result, state: 'needs_verification' }
    const confirmed = await updateMcpReceipt({ scopeKey: row.scopeKey, id: row.id, expectedState: row.state,
      patch: { state: 'committed', result: actual, message: undefined } })
    return confirmed ? mcpReceiptResult(confirmed) : result
  }
  if (row.nativeOnlineRoom && (row.state === 'running' || row.state === 'needs_verification')) {
    if (app.executing.has(row.id)) return result
    const { recoverMcpOnlineOperation } = await import('../../online-room')
    const actual = await recoverMcpOnlineOperation(app.auth, row.nativeOnlineRoom).catch(() => undefined)
    assertMcpAuthorization(app.auth)
    if (!actual) return { ...result, state: 'needs_verification' }
    const confirmed = await updateMcpReceipt({ scopeKey: row.scopeKey, id: row.id, expectedState: row.state,
      patch: { state: 'committed', result: actual, message: undefined } })
    return confirmed ? mcpReceiptResult(confirmed) : result
  }
  if (row.nativeLfgRoom && row.state === 'completed' && row.result) {
    const { readMcpLfgPreparedRoomResult } = await import('../../community-recruitment')
    return { ...result, result: readMcpLfgPreparedRoomResult(app.auth, row.result) }
  }
  if (row.nativeFeedback) {
    if (app.executing.has(row.id)) return result
    const { inspectMcpFeedbackReceipt } = await import('../../feedback')
    return inspectMcpFeedbackReceipt(app.auth, row.id)
  }
  if (row.nativeCommunityReceipt) {
    const { assertMcpCommunityReceiptAccount, recoverMcpCommunityReceipt } = await import('../../community-works')
    await assertMcpCommunityReceiptAccount(app.auth, row.nativeCommunityReceipt)
    if (app.executing.has(row.id) || !['running', 'needs_verification'].includes(row.state)) return result
    const actual = await recoverMcpCommunityReceipt(app.auth, row.nativeCommunityReceipt).catch(() => undefined)
    await assertMcpCommunityReceiptAccount(app.auth, row.nativeCommunityReceipt)
    if (!actual) return { state: 'needs_verification', operationId: row.id, message: 'Check the original community result in StoryForge.' }
    const recovered = await updateMcpReceipt({ scopeKey: app.auth.scopeKey, id: row.id, expectedState: row.state,
      patch: { state: 'committed', result: actual, message: undefined } })
    return recovered ? mcpReceiptResult(recovered) : result
  }
  if ((row.name === 'storyforge_work_outline_chunked_start' || row.name === 'storyforge_work_outline_chunked_change')
    && ['running', 'needs_verification'].includes(row.state)) {
    if (app.executing.has(row.id)) return result
    if (row.state === 'running') {
      const persisted = await readMcpReceipt(app.auth.scopeKey, row.id)
      if (persisted && persisted.state !== 'running') return app.inspect(persisted)
    }
    const { recoverMcpChunkedOutline } = await import('../../outline-chunked')
    const actual = await recoverMcpChunkedOutline(await readAuthorizedWorkspace(app.auth), row.id)
    await assertWorkspaceCommitAuthority(app.auth)
    if (actual) return { ...actual, operationId: row.id }
    if (row.state === 'needs_verification') return result
  }
  if (row.name === 'storyforge_work_chapter_open' && row.nativeChapterOpening && ['running', 'needs_verification'].includes(row.state)) {
    if (app.executing.has(row.id)) return result
    if (row.state === 'running') {
      const persisted = await readMcpReceipt(app.auth.scopeKey, row.id)
      if (persisted && persisted.state !== 'running') return app.inspect(persisted)
    }
    const { isMcpChapterEditorMounted, readMcpChapterOpening } = await import('../../chapter-opening')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = await readMcpChapterOpening(owner, row.nativeChapterOpening)
    await assertWorkspaceCommitAuthority(app.auth)
    if (!actual) return { state: 'needs_verification', operationId: row.id, message: 'Verify the original chapter before repeating the opening.' }
    const editorOpened = row.nativeChapterOpening.openEditor && app.isNativeViewOpen(actual.path)
      && isMcpChapterEditorMounted(owner, actual.chapter.chapterId)
    const state = row.nativeChapterOpening.openEditor && !editorOpened ? 'needs_verification' : actual.created ? 'committed' : 'completed'
    const readback = { ...actual, editorOpened }
    if (state !== 'needs_verification') await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state,
      patch: { state, message: undefined, result: readback } })
    return { state, operationId: row.id, result: readback }
  }
  const sceneBatchStart = row.name === 'storyforge_work_scene_outline_batch_start'
  if ((sceneBatchStart || row.name === 'storyforge_work_scene_outline_batch_change') && ['running', 'needs_verification'].includes(row.state)) {
    if (app.executing.has(row.id)) return result
    if (row.state === 'running') {
      const persisted = await readMcpReceipt(app.auth.scopeKey, row.id)
      if (persisted && persisted.state !== 'running') return app.inspect(persisted)
    }
    const { recoverMcpSceneOutlineBatch } = await import('../../scene-outline-batch')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = sceneBatchStart || row.nativeRunId
      ? await recoverMcpSceneOutlineBatch(owner, row.id, sceneBatchStart ? undefined : row.nativeRunId) : undefined
    await assertWorkspaceCommitAuthority(app.auth)
    if (actual) return { ...actual, operationId: row.id, message: actual.message ?? row.message }
    if (row.state === 'needs_verification') return result
  }
  const outlineStart = row.name === 'storyforge_work_outline_generation_start'
  if ((outlineStart || row.name === 'storyforge_work_outline_generation_change') && ['running', 'needs_verification'].includes(row.state)) {
    if (app.executing.has(row.id)) return result
    if (row.state === 'running') {
      const persisted = await readMcpReceipt(app.auth.scopeKey, row.id)
      if (persisted && persisted.state !== 'running') return app.inspect(persisted)
    }
    const { recoverMcpOutlineGeneration } = await import('../../outline-generation')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = outlineStart || row.nativeRunId
      ? await recoverMcpOutlineGeneration(owner, row.id, outlineStart ? undefined : row.nativeRunId) : undefined
    await assertWorkspaceCommitAuthority(app.auth)
    if (actual) return { ...actual, operationId: row.id, message: actual.message ?? row.message }
    if (row.state === 'needs_verification') return result
  }
  if (row.nativeOutlineBatch && ['running', 'needs_verification'].includes(row.state)) {
    const executing = app.executing.has(row.id)
    if (!executing && row.state === 'running') {
      const current = await readMcpReceipt(app.auth.scopeKey, row.id)
      if (current && current.state !== 'running') return app.inspect(current)
    }
    const { recoverMcpOutlineBatch } = await import('../../outline-batch')
    const actual = await recoverMcpOutlineBatch(await readAuthorizedWorkspace(app.auth), row.id, row.nativeOutlineBatch, executing)
    if (actual) return { ...actual, message: actual.message ?? row.message, operationId: row.id }
    if (row.state === 'running' && executing) return { ...result, result: { batchGroupId: row.nativeOutlineBatch.batchGroupId } }
    if (row.state === 'needs_verification') return result
  }
  if (row.nativeLongformCandidate && row.nativeRunId && ['running', 'needs_verification'].includes(row.state)) {
    if (app.executing.has(row.id)) return result
    const { recoverMcpLongformCandidateOperation } = await import('../../longform-candidates')
    const ref = row.nativeLongformCandidate
    const actual = await recoverMcpLongformCandidateOperation(await readAuthorizedWorkspace(app.auth), { runId: row.nativeRunId,
      candidateEventId: ref.eventId, worldGroupId: ref.worldGroupId }, row.id, ref.change)
    await assertWorkspaceCommitAuthority(app.auth)
    if (actual) return { ...actual, operationId: row.id }
  }
  if (row.nativeConversationGroupId !== undefined && ['running', 'needs_verification'].includes(row.state)) {
    if (app.executing.has(row.id)) return result
    const { recoverMcpLongformConversationOperation } = await import('../../longform-conversation')
    const actual = await recoverMcpLongformConversationOperation(await readAuthorizedWorkspace(app.auth), row.nativeConversationGroupId, row.id, row.nativeRunId)
    await assertWorkspaceCommitAuthority(app.auth)
    if (actual) return { ...actual, state: actual.state === 'running' ? 'needs_verification' : actual.state, operationId: row.id }
  }
  if (row.name === 'storyforge_extension_tool_start' && row.nativeExtensionOwner && row.state !== 'awaiting_author') {
    if (app.executing.has(row.id)) return result
    const { recoverMcpExtensionToolOperation } = await import('../../workshop-tools')
    const actual = await recoverMcpExtensionToolOperation(app.auth, row.nativeExtensionOwner, row.id)
    if (actual) return { ...actual, operationId: row.id }
    if (row.state === 'running') return { state: 'needs_verification', operationId: row.id, message: 'No verified Workshop tool run was found.' }
    return result
  }
  if (row.name === 'storyforge_extension_publication_apply' && row.nativeExtensionOwner && row.state !== 'awaiting_author') {
    const { readMcpExtensionPublicationReceipt } = await import('../../workshop-publication')
    const actual = await readMcpExtensionPublicationReceipt(app.auth, row.nativeExtensionOwner, row.id)
    if (actual) return { state: actual.changed ? 'committed' : 'completed', operationId: row.id, result: actual }
    if (row.state === 'running' && !app.executing.has(row.id)) {
      return { state: 'needs_verification', operationId: row.id, message: 'No committed Workshop contribution was found.' }
    }
    return result
  }
  if (row.nativeExtensionOwner && (row.name === 'storyforge_extension_ai_start' || row.name === 'storyforge_extension_ai_change')
    && row.state !== 'awaiting_author') {
    const { recoverMcpExtensionAiOperation } = await import('../../workshop-ai')
    const actual = await recoverMcpExtensionAiOperation(app.auth, row.nativeExtensionOwner, row.id)
    if (actual) return { ...actual, operationId: row.id }
    if (row.state === 'running' && !app.executing.has(row.id)) {
      return { state: 'needs_verification', operationId: row.id, message: 'No committed Workshop task operation was found.' }
    }
    return result
  }
  if (row.name === 'storyforge_workshop_safe_mode' && ['running', 'completed', 'needs_verification'].includes(row.state)) {
    const actual = readMcpWorkshopSafeModeReceipt(row.id)
    if (actual) return { ...actual, operationId: row.id }
    if (app.executing.has(row.id)) return result
    return { state: 'not_available', operationId: row.id, message: 'Check this safe mode operation in the original StoryForge tab.' }
  }
  if (row.nativeExtensionWorkflow && ['running', 'needs_verification', 'failed', 'not_available', 'conflict'].includes(row.state)
    && !app.executing.has(row.id)) {
    const { readMcpWorkshopWorkflowReceipt } = await import('../../workshop-workflows')
    const actual = await readMcpWorkshopWorkflowReceipt(app.auth, row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
    if (row.state === 'running') {
      return { state: 'needs_verification', operationId: row.id, message: 'No committed native Workshop workflow was found.' }
    }
  }
  if (row.nativeExtensionOwner && ['running', 'needs_verification', 'failed', 'not_available'].includes(row.state)
    && !app.executing.has(row.id)) {
    const { readMcpExtensionChangeReceipt } = await import('../../workshop-scope')
    const actual = await readMcpExtensionChangeReceipt(app.auth, row.nativeExtensionOwner, row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
    if (row.state === 'running') {
      return { state: 'needs_verification', operationId: row.id, message: 'No committed native plugin operation was found.' }
    }
  }
  if (row.nativeWorkshopInstall && ['running', 'needs_verification', 'conflict'].includes(row.state) && !app.executing.has(row.id)) {
    const { readMcpWorkshopInstallation } = await import('../../workshop')
    const actual = await readMcpWorkshopInstallation(app.auth, row.nativeWorkshopInstall)
    if (row.state === 'conflict') return { ...result, result: actual }
    return actual.missing.length
      ? { state: 'needs_verification', operationId: row.id, result: actual, message: 'Check the installed and missing Workshop packages before retrying.' }
      : { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.nativeWorkshopRemoval && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { readMcpWorkshopRemoval } = await import('../../workshop')
    const actual = await readMcpWorkshopRemoval(app.auth, row.nativeWorkshopRemoval)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
    return { state: 'needs_verification', operationId: row.id, message: 'The original Workshop package is still installed.' }
  }
  if (['running', 'needs_verification'].includes(row.state)
    && (row.name === 'storyforge_longform_book_start' && row.nativeLongformDraftIntent
      || row.nativeRunId && (row.name === 'storyforge_longform_book_continue'
        || row.name === 'storyforge_longform_book_adopt' || row.name === 'storyforge_longform_book_control'))) {
    const inFlight = app.executing.has(row.id)
    if (inFlight && (row.name === 'storyforge_longform_book_control' || row.name === 'storyforge_longform_book_adopt')) return result
    const native = await import('../../longform-book')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = row.name === 'storyforge_longform_book_start' && row.nativeLongformDraftIntent
      ? await native.recoverMcpLongformBookStart(owner, row.nativeLongformDraftIntent, row.id, row.nativeRunId)
      : await native.recoverMcpLongformBookOperation(owner, row.nativeRunId!, row.id)
    await assertWorkspaceCommitAuthority(app.auth)
    if (actual) return { ...actual, operationId: row.id,
      state: row.state === 'running' && actual.state === 'completed' && inFlight ? 'running' : actual.state }
    if (inFlight) return result
    const persisted = await readMcpReceipt(app.auth.scopeKey, row.id)
    if (persisted && persisted.state !== row.state) return mcpReceiptResult(persisted)
  }
  if ((row.name === 'storyforge_longform_draft_start' || row.name === 'storyforge_longform_draft_continue')
    && ['running', 'needs_verification'].includes(row.state) && (row.nativeRunId || row.nativeLongformDraftIntent)) {
    const native = await import('../../longform-draft')
    const owner = await readAuthorizedWorkspace(app.auth)
    let actual: McpResult | undefined
    if (row.nativeRunId && row.name === 'storyforge_longform_draft_continue') {
      actual = await native.recoverMcpLongformDraftContinuation(owner, row.nativeRunId, row.id)
    } else if (row.nativeLongformDraftIntent) {
      actual = await native.recoverMcpLongformDraftStart(owner, row.nativeLongformDraftIntent, row.id, row.nativeRunId)
    }
    if (actual) return { ...actual, operationId: row.id,
      state: row.state === 'running' && actual.state === 'completed' && app.executing.has(row.id) ? 'running' : actual.state }
  }
  if (row.nativeRunId && (row.name === 'storyforge_longform_draft_adopt' || row.name === 'storyforge_longform_draft_control')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpLongformDraftDecision } = await import('../../longform-draft')
    const actual = await recoverMcpLongformDraftDecision(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.id)
    if (actual) return { ...actual, operationId: row.id }
  }
  if (row.name === 'storyforge_workspace_delete' && row.state !== 'awaiting_author') {
    if (row.state === 'running' && app.executing.has(row.id)) return result
    const { findMcpWorkspaceDeletion } = await import('../../workspace-deletion')
    const actual = await findMcpWorkspaceDeletion(app.auth, row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
    if (row.state === 'committed' || row.state === 'running') {
      return { state: 'needs_verification', operationId: row.id, message: 'No native deletion receipt is available.' }
    }
    return result
  }
  if (row.name === 'storyforge_project_folder_missing_chapters_delete' && row.nativeFolderChapterDeletion) {
    if (app.executing.has(row.id)) return result
    await readAuthorizedWorkspace(app.auth)
    const { readMcpFolderChapterDeletion } = await import('../../folder-chapter-deletion')
    const originalId = row.nativeFolderChapterDeletion.originalOperationId
    if (row.state === 'conflict' && originalId !== row.id) return result
    const actual = await readMcpFolderChapterDeletion(app.auth, originalId, row.id)
    if (actual) return { ...actual, operationId: row.id }
  }
  if (row.name === 'storyforge_library_open' && row.nativeLibraryOpen && row.state !== 'awaiting_author') {
    if (row.state === 'running' && app.executing.has(row.id)) return result
    const { recoverMcpLibraryOpen } = await import('../../library')
    const actual = await recoverMcpLibraryOpen(app.auth, row.id)
    if (actual) return { ...actual, operationId: row.id, ...(!actual.result.viewOpened && {
      message: 'StoryForge saved the selection. The requested view still needs confirmation.',
    }) }
    if (['running', 'committed', 'completed'].includes(row.state)) {
      return { state: 'needs_verification', operationId: row.id, message: 'No native library selection receipt is available.' }
    }
    return result
  }
  if (row.name === 'storyforge_world_work_select' && row.state !== 'awaiting_author') {
    const { readMcpWorldWorkSelection } = await import('../../world-works')
    const actual = await readMcpWorldWorkSelection(app.auth, row.id, true)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
    if (row.state === 'committed' || row.state === 'running' && !app.executing.has(row.id)) {
      return { state: 'needs_verification', operationId: row.id, message: 'No native world work selection receipt is available.' }
    }
    return result
  }
  if (row.name === 'storyforge_world_map_paint_generate' && row.state === 'needs_verification' && row.result) return result
  if (row.state === 'candidate_ready' && (row.name === 'storyforge_world_map_paint_generate' || row.name === 'storyforge_world_map_paint_import')
    && !app.atlasPaintCandidates?.has(row.id)) {
    return { state: 'not_available', operationId: row.id, message: 'The authoring session’s map art candidate is unavailable.' }
  }
  if (row.name === 'storyforge_work_style_calibration_start' && row.state === 'candidate_ready' && !app.styleCalibrationDrafts?.has(row.id)) {
    return { state: 'not_available', operationId: row.id, message: 'The calibration draft is available only in its original authoring session.' }
  }
  if (row.state === 'awaiting_author') {
    const pending = app.pending.get(row.id)
    const file = pending?.file
    if (file) result.result = file.kind === 'adaptation-original'
      ? { characters: file.preview.characters, sha256: file.digest, size: file.byteSize }
      : { ...file.preview, sha256: file.digest, size: file.byteSize }
    if (pending?.folderRestore) result.result = { ...pending.folderRestore.preview, sourceSha256: pending.folderRestore.selected.sourceSha256 }
    if (row.createdAt + APPROVAL_TIME_MS <= Date.now()) {
      return { ...result, state: 'cancelled', message: 'The author confirmation has expired.' }
    }
    return result
  }
  if (row.name === 'storyforge_project_import_backup_folder' && row.nativeBackupFolder
    && row.state !== 'cancelled' && !app.executing.has(row.id)) {
    const { readMcpBackupFolderProgress } = await import('../../backup-folder')
    const progress = await readMcpBackupFolderProgress(app.auth, row.nativeBackupFolder.originalOperationId)
    const remaining = new Set(progress.remaining.map(entry => entry.workspaceUid))
    if (row.nativeBackupFolder.entries.every(entry => !remaining.has(entry.workspaceUid))) {
      return { state: 'committed', operationId: row.id, result: progress }
    }
    return { ...result, state: row.state === 'running' ? 'needs_verification' : result.state, result: progress }
  }
  if (row.name === 'storyforge_workspace_create_adaptation_from_original'
    && ['running', 'needs_verification', 'failed', 'conflict'].includes(row.state)) {
    if (app.executing.has(row.id)) return result
    const { recoverMcpImportedAdaptation } = await import('../../imported-adaptation')
    return await recoverMcpImportedAdaptation(app.auth, row) ?? result
  }
}
