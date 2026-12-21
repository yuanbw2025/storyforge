import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyText, projectCopyParts, joinProjectCopyMessages } from '../../../i18n/project-copy-value'
import type { McpClientUpdateReview } from '../client-update'
import type { PreparedMcpLiveChapterEditor } from '../live-chapter-editor'
import { hashCanonicalValue } from '../../agent/run/hash'
import type { McpUsageClearReview } from '../usage-clear'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, readAuthorizedWorkspace } from '../authorization'
import { workspaceReceiptOutsideScope } from '../workspace-receipt-scope'
import { captureMcpModel } from '../model'
import {
  getOrStartMcpReceipt, mcpPendingSchemaIssue, mcpReceiptResult, readMcpReceiptByRequest,
  supportsMcpReceipt, type McpReceipt, type McpResult,
} from '../receipts'
import type { McpWorkspaceDeletionReview } from '../workspace-deletion'
import type { McpWorldWorkSelectionReview } from '../world-works'
import type { McpWorkshopWorkflowPreparation } from '../workshop-workflows'
import type { McpFolderChapterDeletionOrigin } from '../folder-chapter-deletion'
import { type RequestedCommand, isLiveEditorCommand, isLongformDraftCommand, isLongformBookCommand, isLongformConversationCommand, APPROVAL_TIME_MS, MAX_PENDING_APPROVALS } from './commands'
import type { PendingRequest } from './requests'
import type { McpSession } from './session'
import { prepareManuscriptReview } from './review/manuscript'
import { prepareOutlineReview } from './review/outline'
import { prepareCharactersReview } from './review/characters'
import { prepareNodesReview } from './review/nodes'
import { prepareWorldReview } from './review/world'
import { prepareContinuityReview } from './review/continuity'
import { prepareAdaptationReview } from './review/adaptation'
import { prepareMapAndReleaseReview } from './review/map-and-release'
import { prepareProductionReview } from './review/production'
import { prepareGameMediaReview } from './review/game-media'
import { prepareGamesReview } from './review/games'
import { prepareGameSessionsReview } from './review/game-sessions'
import { prepareRuntimeReview } from './review/runtime'
import { prepareWorldReleaseReview } from './review/world-release'

export async function queueCommand(app: McpSession, command: RequestedCommand): Promise<McpResult> {
  const definition = app.receiptActionDefinition(command.name)
  if (!definition) throw mcpUnavailable()
  const [inputHash, actionSchemaHash] = await Promise.all([
    hashCanonicalValue(command.args), hashCanonicalValue(definition.inputSchema),
  ])
  let scopeKey = app.auth.scopeKey
  if (command.name === 'storyforge_ttrpg_online_room_command' || command.name === 'storyforge_ttrpg_online_room_manage') {
    const { readMcpOnlineRoomJournalScope } = await import('../online-room')
    scopeKey = await readMcpOnlineRoomJournalScope(app.auth, command.args) ?? scopeKey
  }
  const prior = await readMcpReceiptByRequest(scopeKey, command.name, command.args.requestKey)
  const requestIssue = (row: McpReceipt): McpResult | undefined => {
    if (!supportsMcpReceipt(row)) return mcpReceiptResult(row)
    if (workspaceReceiptOutsideScope(row)) throw mcpUnavailable()
    if (row.inputHash !== inputHash) return { state: 'conflict', message: 'This request key is already bound to different input.' }
    return mcpPendingSchemaIssue(row, actionSchemaHash)
  }
  const priorIssue = prior && requestIssue(prior)
  if (priorIssue) return priorIssue
  let workspaceDeletion: McpWorkspaceDeletionReview | undefined
  let worldWorkSelection: McpWorldWorkSelectionReview | undefined
  let usageClear: McpUsageClearReview | undefined
  let clientUpdate: McpClientUpdateReview | undefined
  let liveEditor: PreparedMcpLiveChapterEditor | undefined
  let workshopWorkflow: McpWorkshopWorkflowPreparation | undefined
  if (command.name === 'storyforge_extension_workflow_copy') {
    const { prepareMcpWorkshopWorkflow } = await import('../workshop-workflows')
    workshopWorkflow = await prepareMcpWorkshopWorkflow(app.auth, command.args.toolName)
  }
  if (!prior && command.name === 'storyforge_workspace_delete') {
    const { inspectMcpWorkspaceDeletion } = await import('../workspace-deletion')
    workspaceDeletion = await inspectMcpWorkspaceDeletion(app.auth, command.args.target, command.args.expectedRevision)
  }
  if (!prior && command.name === 'storyforge_world_work_select') {
    const { prepareMcpWorldWorkSelection } = await import('../world-works')
    worldWorkSelection = await prepareMcpWorldWorkSelection(app.auth, command.args.selection, command.args.expectedRevision)
  }
  if (!prior && command.name === 'storyforge_device_usage_clear') {
    const { inspectMcpUsageClear } = await import('../usage-clear')
    usageClear = await inspectMcpUsageClear(app.auth, command.args.target, command.args.expectedRevision)
  }
  if ((!prior || prior.state === 'awaiting_author') && command.name === 'storyforge_device_update_control') {
    const { reviewMcpClientUpdate } = await import('../client-update')
    clientUpdate = await reviewMcpClientUpdate(app.auth, app.updateBrowserToken, command.args)
  }
  if (isLiveEditorCommand(command) && (!prior || prior.state === 'awaiting_author' && prior.inputHash === inputHash && !app.pending.has(prior.id))) {
    const { prepareMcpLiveChapterEditor } = await import('../live-chapter-editor')
    liveEditor = await prepareMcpLiveChapterEditor(app.auth, await readAuthorizedWorkspace(app.auth), command.args)
  }
  const row = prior ?? await getOrStartMcpReceipt({
    scopeKey, name: command.name, requestKey: command.args.requestKey, inputHash, actionSchemaHash,
  })
  const issue = requestIssue(row)
  if (issue) return issue
  if (row.state !== 'awaiting_author' || app.pending.has(row.id) || row.createdAt + APPROVAL_TIME_MS <= Date.now()) {
    return app.inspect(row)
  }
  for (const [id, pending] of app.pending) {
    if (pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) app.pending.delete(id)
  }
  if (app.pending.size >= MAX_PENDING_APPROVALS) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_1fe101fbf2dbf61670c50365', 'Review the pending requests in StoryForge before adding another.'))
  }
  const pending: PendingRequest = { command, receipt: row, title: definition.title, workshopWorkflow, clientUpdate, liveEditor,
    target: workshopWorkflow?.review.workTitle ?? app.auth.workspace?.title }
  if (command.name === 'storyforge_extension_open') {
    const { openMcpExtensionScope } = await import('../workshop-scope')
    pending.target = (await openMcpExtensionScope(app.auth, command.args)).title
  }
  if (command.name === 'storyforge_extension_change') {
    const { prepareMcpExtensionChange } = await import('../workshop-scope')
    pending.extensionChange = await prepareMcpExtensionChange(app.auth, command.args)
    pending.target = pending.extensionChange.review.scopeTitle
  }
  if (command.name === 'storyforge_extension_record_read') {
    const { prepareMcpExtensionRecord } = await import('../workshop-records')
    pending.extensionRecord = await prepareMcpExtensionRecord(app.auth, command.args)
    pending.target = pending.extensionRecord.review.title
  }
  if (command.name === 'storyforge_extension_tool_start') {
    const { prepareMcpExtensionToolStart } = await import('../workshop-tools')
    pending.extensionTool = await prepareMcpExtensionToolStart(app.auth, command.args)
  }
  if (command.name === 'storyforge_extension_tool_read' || command.name === 'storyforge_extension_tool_task') {
    const { prepareMcpExtensionToolRunAction } = await import('../workshop-tools')
    pending.extensionTool = await prepareMcpExtensionToolRunAction(app.auth, command.args)
  }
  if (command.name === 'storyforge_extension_ai_start') {
    const { prepareMcpExtensionAiStart } = await import('../workshop-ai')
    const review = await prepareMcpExtensionAiStart(app.auth, command.args)
    pending.extensionAi = review
    pending.model = review.model
  }
  if (command.name === 'storyforge_extension_ai_read' || command.name === 'storyforge_extension_ai_change') {
    const { prepareMcpExtensionAiRunAction } = await import('../workshop-ai')
    pending.extensionAi = await prepareMcpExtensionAiRunAction(app.auth, command.args)
  }
  if (command.name === 'storyforge_extension_publication_apply') {
    const { prepareMcpExtensionPublication } = await import('../workshop-publication')
    pending.extensionPublication = await prepareMcpExtensionPublication(app.auth, command.args)
    pending.target = pending.extensionPublication.scopeTitle
  }
  if (command.name === 'storyforge_extension_publication_read') {
    const { prepareMcpExtensionPublicationRead } = await import('../workshop-publication')
    pending.extensionPublicationRead = await prepareMcpExtensionPublicationRead(app.auth, command.args)
  }
  if (command.name === 'storyforge_workshop_open' || command.name === 'storyforge_workshop_community_catalog'
    || command.name === 'storyforge_workshop_install_file' || command.name === 'storyforge_workshop_install_catalog'
    || command.name === 'storyforge_workshop_uninstall' || command.name === 'storyforge_workshop_safe_mode') {
    const { reviewMcpWorkshopRequest } = await import('../workshop')
    pending.workshop = await reviewMcpWorkshopRequest(app.auth, command)
  }
  if (isLongformDraftCommand(command)) {
    const { prepareMcpLongformDraft } = await import('../longform-draft')
    pending.longformDraft = await prepareMcpLongformDraft(app.auth, await readAuthorizedWorkspace(app.auth), command)
    pending.target = pending.longformDraft.review.title
  }
  if (isLongformBookCommand(command)) {
    const { prepareMcpLongformBook } = await import('../longform-book')
    pending.longformBook = await prepareMcpLongformBook(app.auth, await readAuthorizedWorkspace(app.auth), command)
    pending.target = pending.longformBook.review.title
  }
  if (isLongformConversationCommand(command)) {
    const { prepareMcpLongformConversation } = await import('../longform-conversation')
    const prepared = await prepareMcpLongformConversation(app.auth, await readAuthorizedWorkspace(app.auth), command)
    pending.longformConversation = prepared
    pending.target = prepared.review.title
    if (prepared.action === 'send') pending.model = prepared.model
  }
  if (command.name === 'storyforge_longform_voice_change') {
    const { prepareMcpLongformVoice } = await import('../longform-voice')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { status, speech } = await prepareMcpLongformVoice(app.auth, owner, command.args)
    const input = status.inputMode === 'browser' ? new ProjectCopyText('/source_15c605f3f967550395e50c74', '浏览器语音识别') : new ProjectCopyText('/source_6efdf180758a54427a42cb4f', '助手设置中已配置的识别服务')
    const output = status.outputMode === 'browser' ? new ProjectCopyText('/source_f42f1e778068b133fc45ae4c', '浏览器朗读') : new ProjectCopyText('/source_a738d1058304be4b3087951f', '助手设置中已配置的合成服务')
    const { kind } = command.args.action
    const actions = { listen: ((p0) => new ProjectCopyText('/source_c36f1b54593800b145a62a43', `使用当前设备麦克风，录音由${p0}处理。识别文字进入当前输入框供编辑。`, { p0 }))(input),
      finish: ((p0) => new ProjectCopyText('/source_f1187b5f4b642928b6632e6b', `结束录音，由${p0}识别并填写当前输入框。`, { p0 }))(input),
      speak: ((p0, p1) => new ProjectCopyText('/source_b45c8c27336332349a807b9f', `使用${p0}播放所选内容（${p1} 字符）。`, { p0, p1 }))(output, speech?.ref.characters ?? 0),
      stop: new ProjectCopyText('/source_9afacce2503d31089cc7313c', '停止当前朗读或放弃当前录音。'),
      'open-settings': new ProjectCopyText('/source_e9d54511d0b9bfba977379fa', '打开本机助手与语音设置。打开时停止当前语音。'), 'close-settings': new ProjectCopyText('/source_0aec9068d9889e2b89a64b75', '关闭助手与语音设置。') }
    pending.target = owner.work.title
    pending.authorText = { field: { label: new ProjectCopyText('/source_48ca111e106d5a4b9202a6b9', '炉娘语音'), value: speech?.text, proposed: actions[kind] } }
  }
  if (command.name === 'storyforge_longform_voice_transcript_read') {
    const { readMcpVoiceTranscript } = await import('../longform-voice')
    const owner = await readAuthorizedWorkspace(app.auth)
    const transcript = await readMcpVoiceTranscript(app.auth, owner, command.args, app.longformVoiceCapture?.transcript)
    pending.target = owner.work.title
    pending.authorText = { field: { label: new ProjectCopyText('/source_0e1f8d9a477229e2acab0079', '本次麦克风识别文字'), value: await transcript.blob.text(),
      proposed: new ProjectCopyText('/source_57d99d93ea0b345f3fb907a8', '将这份识别文字交给当前 MCP 连接。') } }
  }
  if (command.name === 'storyforge_chat_player_voice_session_control') {
    const { prepareMcpChatVoiceSession } = await import('../chat-live-voice')
    const { native, speech, voice } = await prepareMcpChatVoiceSession(app.auth, await readAuthorizedWorkspace(app.auth), command.args)
    const { kind } = command.args.action
    const actions = { listen: new ProjectCopyText('/source_4287259cef98762a5f6d31f8', '使用当前设备的麦克风和浏览器识别。识别文字须单独确认才会进入输入框。'),
      finish: new ProjectCopyText('/source_63a20d5466f0634087baccfc', '结束当前录音并在应用内核对识别文字。'), speak: new ProjectCopyText('/source_298824777733ee9e83d56bd6', '在此设备上朗读这条当前玩家可见的角色对白。'),
      stop: new ProjectCopyText('/source_9afacce2503d31089cc7313c', '停止当前朗读或放弃当前录音。'), pause: new ProjectCopyText('/source_027be53fb150e0400e68e03d', '暂停当前角色朗读。'), resume: new ProjectCopyText('/source_56ab85d0c79bd8636fdb9f28', '继续当前角色朗读。'),
      'discard-transcript': new ProjectCopyText('/source_c9ca118268d77b0a2be38485', '放弃以下尚未填写的识别文字。'),
      'confirm-transcript': new ProjectCopyText('/source_ff61053925ed6c74860adc25', '将以下文字追加到此存档、此听众的未发送草稿。') }
    pending.target = native.view.title
    pending.authorText = { field: { label: new ProjectCopyText('/source_c61e4d1fed448c7a57c92826', '角色聊天语音'), proposed: actions[kind],
      value: speech?.spoken ?? (kind === 'confirm-transcript' || kind === 'discard-transcript' ? voice.transcript : undefined) } }
  }
  if (command.name === 'storyforge_chat_player_voice_transcript_read') {
    const { readMcpChatVoiceTranscript } = await import('../chat-live-voice')
    const transcript = await readMcpChatVoiceTranscript(app.auth, await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = transcript.title
    pending.authorText = { field: { label: new ProjectCopyText('/source_0e1f8d9a477229e2acab0079', '本次麦克风识别文字'), value: transcript.text,
      proposed: new ProjectCopyText('/source_57d99d93ea0b345f3fb907a8', '将这份识别文字交给当前 MCP 连接。') } }
  }
  if (command.name === 'storyforge_longform_candidate_change') {
    const { prepareMcpLongformCandidate } = await import('../longform-candidates')
    pending.longformCandidate = await prepareMcpLongformCandidate(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = pending.longformCandidate.review.title
  }
  if (command.name === 'storyforge_workspace_delete') {
    const { inspectMcpWorkspaceDeletion } = await import('../workspace-deletion')
    pending.workspaceDeletion = workspaceDeletion ?? await inspectMcpWorkspaceDeletion(app.auth, command.args.target, command.args.expectedRevision)
    pending.target = pending.workspaceDeletion.title
  }
  if (command.name === 'storyforge_project_folder_missing_chapters_delete') {
    const { recoverOperationId, expectedPlanHash } = command.args
    const owner = await readAuthorizedWorkspace(app.auth)
    const { reviewMcpFolderChapterDeletion } = await import('../folder-chapter-deletion')
    let origin: McpFolderChapterDeletionOrigin | undefined
    if (recoverOperationId) {
      const original = await app.findOperation(recoverOperationId)
      if (!original || original.name !== command.name || !supportsMcpReceipt(original)
        || app.executing.has(recoverOperationId) || original.nativeFolderChapterDeletion?.originalOperationId !== recoverOperationId) {
        throw mcpUnavailable()
      }
      origin = original.nativeFolderChapterDeletion
    }
    pending.folderChapterDeletion = await reviewMcpFolderChapterDeletion(owner, app.auth, expectedPlanHash, origin)
    pending.target = owner.project.name + ' · ' + pending.folderChapterDeletion.handle.name
  }
  if (command.name === 'storyforge_world_work_select') {
    const { prepareMcpWorldWorkSelection } = await import('../world-works')
    pending.worldWorkSelection = worldWorkSelection
      ?? await prepareMcpWorldWorkSelection(app.auth, command.args.selection, command.args.expectedRevision)
    pending.target = pending.worldWorkSelection.targetTitle
  }
  if (command.name === 'storyforge_library_open') {
    const { checkMcpLibraryItem } = await import('../library')
    pending.libraryOpen = await checkMcpLibraryItem(command.args)
    pending.target = pending.libraryOpen.item.title
  }
  if (command.name === 'storyforge_short_novel_expand') {
    const { inspectMcpShortNovelExpansion } = await import('../short-novel-expansion')
    pending.shortNovelExpansion = await inspectMcpShortNovelExpansion(await readAuthorizedWorkspace(app.auth), command.args.expectedRevision)
    pending.target = pending.shortNovelExpansion.title
  }
  if (command.name === 'storyforge_work_cover_export' || command.name === 'storyforge_work_cover_upload' ||
    command.name === 'storyforge_work_cover_remove') {
    const native = await import('../work-cover')
    const owner = await readAuthorizedWorkspace(app.auth)
    const checked = native.checkMcpWorkCover(owner, command.args.expectedUpdatedAt)
    if (command.name === 'storyforge_work_cover_export') await native.readMcpWorkCover(owner, app.auth, command.args)
    pending.target = checked.title
    pending.workCoverImage = owner.work.coverImage
  }
  switch (command.name) {
    case 'storyforge_work_cover_image_generate': {
      const native = await import('../work-cover-image')
      const { routeHash, review } = await native.previewMcpCoverImageGeneration(await readAuthorizedWorkspace(app.auth), command.args)
      pending.reviewedCoverRouteHash = routeHash
      pending.coverImageReview = review
      break
    }
    case 'storyforge_work_cover_image_read': {
      const native = await import('../work-cover-image')
      pending.coverImageReview = await native.previewMcpCoverImageRead(await readAuthorizedWorkspace(app.auth), command.args.artifact)
      break
    }
    case 'storyforge_work_cover_image_adopt':
    case 'storyforge_work_cover_image_select': {
      const native = await import('../work-cover-image')
      pending.coverImageReview = await native.previewMcpCoverImageChoice(await readAuthorizedWorkspace(app.auth), command.args,
        command.name === 'storyforge_work_cover_image_adopt' ? 'adopt' : 'select')
      break
    }
    case 'storyforge_work_cover_image_recover': {
      const native = await import('../work-cover-image')
      pending.coverImageReview = await native.previewMcpCoverImageRecovery(await readAuthorizedWorkspace(app.auth), command.args)
      break
    }
    case 'storyforge_work_cover_image_stop': {
      const native = await import('../work-cover-image')
      pending.coverImageReview = await native.previewMcpCoverImageStop(await readAuthorizedWorkspace(app.auth), command.args,
        app.coverImageRequests.has(command.args.runId))
      break
    }
  }
  if (command.name === 'storyforge_work_task_center_open') {
    const { previewMcpOpenWorkTask } = await import('../task-center')
    pending.target = (await previewMcpOpenWorkTask(await readAuthorizedWorkspace(app.auth), command.args)).title
  }
  if (command.name === 'storyforge_project_folder_snapshot_save') {
    const { previewMcpFolderSnapshot } = await import('../folder-snapshot')
    const current = await readAuthorizedWorkspace(app.auth)
    pending.folderSnapshotHandle = await previewMcpFolderSnapshot(current, app.auth, command.args.expectedSha256)
    pending.target = current.work.title + ' · ' + pending.folderSnapshotHandle.name
  }
  if (command.name === 'storyforge_project_folder_reauthorize') {
    const { previewMcpFolderPermission } = await import('../folder-snapshot')
    const { handle, ...permission } = await previewMcpFolderPermission(await readAuthorizedWorkspace(app.auth), command.args.mode)
    pending.folderBinding = { current: handle, permission }
  }
  if (command.name === 'storyforge_project_folder_bind' || command.name === 'storyforge_project_folder_clear') {
    const { previewMcpFolderBinding } = await import('../folder-snapshot')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.folderBinding = { current: await previewMcpFolderBinding(owner,
      command.name === 'storyforge_project_folder_bind' ? command.args.expectedBound : true) }
  }
  if (command.name === 'storyforge_project_import_backup_folder') {
    const { isFSASupported } = await import('../../storage/folder-backup')
    if (!isFSASupported()) throw mcpUnavailable()
    const { recoverOperationId } = command.args
    if (recoverOperationId) {
      if (app.executing.has(recoverOperationId)) throw new McpActionError('conflict', new ProjectCopyText('/source_24630996326b53befb77d39e', 'The original folder import is still running.'))
      const { readMcpBackupFolderProgress } = await import('../backup-folder')
      if (!(await readMcpBackupFolderProgress(app.auth, recoverOperationId)).remaining.length) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_32ea4ef0c9807c109e06ed5e', 'All backups in the original approval were already imported.'))
      }
    }
  }
  if (command.name === 'storyforge_project_import_folder') {
    const { assertMcpMemoryWorkspaceEnabled } = await import('../folder-sync')
    assertMcpMemoryWorkspaceEnabled()
    const originalId = command.args.recoverOperationId
    if (originalId) {
      const row = await app.findOperation(originalId)
      if (!row || !supportsMcpReceipt(row) || app.executing.has(row.id)
        || row.state === 'awaiting_author' || row.state === 'cancelled') throw mcpUnavailable()
      const { mcpFolderRestoreOrigin, readMcpFolderRestoreCheckpoint } = await import('../folder-restore')
      const origin = mcpFolderRestoreOrigin(row)
      if (origin?.operationId !== originalId) throw mcpUnavailable()
      const actual = await readMcpFolderRestoreCheckpoint(app.auth, origin)
      if (actual?.state !== 'needs_verification') throw mcpUnavailable()
      pending.folderRestoreOrigin = origin
    }
    pending.folderBinding = { current: null }
  }
  if (command.name === 'storyforge_project_folder_check_read' || command.name === 'storyforge_project_folder_sync' ||
    command.name === 'storyforge_project_folder_resolve_project' || command.name === 'storyforge_project_folder_file_candidates' ||
    command.name === 'storyforge_project_folder_file_adopt') {
    const native = await import('../folder-sync')
    const owner = await readAuthorizedWorkspace(app.auth)
    const writes = command.name !== 'storyforge_project_folder_check_read' && command.name !== 'storyforge_project_folder_file_candidates'
    const { expectedPlanHash } = command.args
    const { handle, report } = await native.readMcpWorkspaceFolderCheck(owner, app.auth, expectedPlanHash, writes)
    pending.folderSnapshotHandle = handle
    pending.target = owner.work.title + ' · ' + handle.name
    if (command.name === 'storyforge_project_folder_file_candidates' || command.name === 'storyforge_project_folder_file_adopt') {
      const includeConflicts = command.name === 'storyforge_project_folder_file_candidates' ? !!command.args.includeConflicts
        : command.args.strategy === 'files-win-conflicts'
      const { candidateSet } = await native.readMcpWorkspaceFolderCandidates(owner, app.auth, expectedPlanHash, handle, includeConflicts)
      if (writes && (candidateSet.blockedDocumentIds.length || !candidateSet.candidates.length))
        throw new McpActionError('conflict', new ProjectCopyText('/source_9ae1de4c996b9ef1a398ffba', 'Resolve the blocked documents or select a native plan with adoptable file changes.'))
      pending.folderReviewPaths = candidateSet.candidates.map(candidate => candidate.relativePath)
      pending.folderProposedText = JSON.stringify(candidateSet.candidates.map(({ relativePath, patch }) => ({ relativePath, patch })), null, 2)
    } else {
      const selected = command.name === 'storyforge_project_folder_resolve_project' ? ['project-changed', 'file-missing', 'conflict']
        : ['project-changed', 'file-missing']
      pending.folderReviewPaths = report.plan.items.filter(item => writes ? selected.includes(item.changeKind) : item.changeKind !== 'clean')
        .map(item => item.relativePath)
    }
  }
  if (command.name === 'storyforge_device_memory_workspace_set') {
    const { previewMcpMemoryPreference } = await import('../appearance')
    pending.appearance = await previewMcpMemoryPreference(command.args)
  }
  if (command.name === 'storyforge_device_appearance_set') {
    const { previewMcpAppearance } = await import('../appearance')
    pending.appearance = await previewMcpAppearance(command.args)
  }
  if (command.name === 'storyforge_device_account_control') {
    const { reviewMcpAccountAction } = await import('../account')
    pending.account = await reviewMcpAccountAction(app.auth, app.accountWindow, command.args)
  }
  if (command.name === 'storyforge_device_model_config_change') {
    const { previewMcpModelSettings } = await import('../model-settings')
    pending.modelSettings = await previewMcpModelSettings(app.auth, command.args)
  }
  if (command.name === 'storyforge_device_usage_clear') {
    const { inspectMcpUsageClear } = await import('../usage-clear')
    pending.usageClear = usageClear ?? await inspectMcpUsageClear(app.auth, command.args.target, command.args.expectedRevision)
  }
  if (command.name === 'storyforge_device_prompt_asset_change') {
    const { previewMcpPromptAssetChange } = await import('../prompt-assets')
    pending.promptAsset = await previewMcpPromptAssetChange(app.auth, command.args)
  }
  if (command.name === 'storyforge_device_prompt_asset_read') {
    const { previewMcpPromptAssetRead } = await import('../prompt-assets')
    pending.promptAsset = await previewMcpPromptAssetRead(app.auth, command.args)
  }
  if (command.name === 'storyforge_device_prompt_library_change') {
    const { prepareMcpPromptLibraryChange } = await import('../prompt-library')
    pending.libraryChange = (await prepareMcpPromptLibraryChange(app.auth, command.args, app.attachments)).review
  }
  if (command.name === 'storyforge_device_prompt_export_all') {
    const { prepareMcpLibraryExport } = await import('../prompt-workflows')
    pending.libraryExport = (await prepareMcpLibraryExport(app.auth, command.args)).review
  }
  if (command.name === 'storyforge_node_workflow_experiment') {
    const { planMcpExperiment } = await import('../workflow-experiment')
    const plan = await planMcpExperiment(app.auth, command.args, app.attachments)
    pending.experiment = plan.review
    pending.experimentRevision = plan.revision
    pending.model = plan.model
  }
  if (command.name === 'storyforge_device_workflow_change') {
    const { previewMcpPromptWorkflowChange } = await import('../prompt-workflows')
    pending.promptWorkflow = await previewMcpPromptWorkflowChange(app.auth, command.args)
  }
  if (command.name === 'storyforge_device_workflow_read') {
    const { previewMcpPromptWorkflowRead } = await import('../prompt-workflows')
    pending.promptWorkflow = await previewMcpPromptWorkflowRead(app.auth, command.args)
  }
  if (command.name === 'storyforge_work_style_start' || command.name === 'storyforge_work_style_read' ||
    command.name === 'storyforge_work_style_control') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../style-learning')
    if (command.name === 'storyforge_work_style_start') {
      pending.styleLearning = await native.reviewMcpStyleStart(owner, command.args)
      pending.model = await captureMcpModel('style.learn', owner.scope.projectId)
    } else if (command.name === 'storyforge_work_style_read') pending.styleLearning = await native.reviewMcpStyleRead(owner, command.args)
    else pending.styleLearning = await native.reviewMcpStyleDecision(owner, command.args)
  }
  if (command.name === 'storyforge_work_style_profile_read' || command.name === 'storyforge_work_style_profile_change') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../style-profile')
    pending.styleProfile = command.name === 'storyforge_work_style_profile_read'
      ? await native.previewMcpStyleProfileRead(owner, command.args) : await native.previewMcpStyleProfileChange(owner, command.args)
  }
  if (command.name === 'storyforge_document_reference_analysis_prepare') {
    const { previewMcpReferenceSource } = await import('../reference-analysis')
    pending.referenceSource = await previewMcpReferenceSource(await readAuthorizedWorkspace(app.auth), command.args)
  }
  if (command.name === 'storyforge_document_reference_derived_start' || command.name === 'storyforge_document_reference_derived_read'
    || command.name === 'storyforge_document_reference_derived_decide') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../reference-derived')
    const label = command.args.mode === 'summary' ? new ProjectCopyText('/source_a2ed9c9eac34319e283f000e', '参考综合分析') : new ProjectCopyText('/source_7801fe35a6f06dda800d9b4f', '参考角色聚合')
    if (command.name === 'storyforge_document_reference_derived_start') {
      const review = await native.previewMcpReferenceDerivedStart(owner, command.args)
      pending.target = review.title
      pending.model = await captureMcpModel(native.referenceDerivedModelCategory(command.args.mode), owner.scope.projectId)
      pending.authorText = { field: { label, value: JSON.stringify({ ...review, resume: command.args.resume }, null, 2) } }
    } else {
      const review = command.name === 'storyforge_document_reference_derived_read'
        ? await native.previewMcpReferenceDerivedRead(owner, command.args)
        : await native.previewMcpReferenceDerivedDecision(owner, app.auth, command.args)
      pending.target = review.title
      const action = command.name === 'storyforge_document_reference_derived_read'
        ? { candidate: new ProjectCopyText('/source_2d6327ea51b638ea312b3979', '披露候选'), original: new ProjectCopyText('/source_3f1a3701ce4371356a8f1d69', '披露原答') }[command.args.artifact.kind]
        : { adopt: new ProjectCopyText('/source_c9622bd67c1c53529c1fc5bd', '采纳候选'), reject: new ProjectCopyText('/source_aeb833fe59fa369b9c968a0a', '拒绝候选'), abandon: new ProjectCopyText('/source_e69ec4124fb9a03edda80648', '放弃运行') }[command.args.decision.kind]
      pending.authorText = { field: { label: projectCopyParts([label, ' · ', action, ' · #', String(command.args.runId)]), value: review.digest, proposed: review.candidate } }
    }
  }
  if (command.name === 'storyforge_document_reference_read') {
    const { readMcpReferenceRecord } = await import('../reference-records')
    const record = await readMcpReferenceRecord(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = record.value.title
    pending.authorText = { field: { label: new ProjectCopyText('/source_8814b0af93fd02b3a31e9083', '项目参考'), value: JSON.stringify(record.value, null, 2) } }
    pending.referenceRecordReviewHash = record.valueHash
  }
  if (command.name === 'storyforge_document_reference_imported_read') {
    const { readMcpImportedReferenceRecord } = await import('../reference-records')
    const owner = await readAuthorizedWorkspace(app.auth)
    const record = await readMcpImportedReferenceRecord(owner, command.args)
    const labels = { worldview: new ProjectCopyText('/source_6c4144d9addce6c7447b9682', '世界观'), characters: new ProjectCopyText('/source_acae74bd42b4e88a0af84292', '角色'), outline: new ProjectCopyText('/source_dbd2d7ec9164bc7885374631', '大纲') }
    pending.target = record.value.title
    pending.authorText = { field: { label: joinProjectCopyMessages(record.sections.map(section => labels[section]), '、'),
      value: JSON.stringify(record.value, null, 2) } }
    pending.referenceRecordReviewHash = record.valueHash
  }
  if (command.name === 'storyforge_document_reference_edit') {
    const { prepareMcpReferenceRecordEdit } = await import('../reference-records')
    const record = await prepareMcpReferenceRecordEdit(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = record.value.title
    pending.authorText = { field: { label: new ProjectCopyText('/source_8814b0af93fd02b3a31e9083', '项目参考'), value: JSON.stringify(record.value, null, 2),
      proposed: JSON.stringify(command.args.changes, null, 2) } }
    pending.referenceRecordReviewHash = record.reviewHash
  }
  if (command.name === 'storyforge_document_reference_remove' || command.name === 'storyforge_document_reference_analysis_discard') {
    const { prepareMcpReferenceRemoval } = await import('../reference-records')
    const reviewed = await prepareMcpReferenceRemoval(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = reviewed.value.title
    pending.authorText = { field: { label: new ProjectCopyText('/source_8814b0af93fd02b3a31e9083', '项目参考'), value: JSON.stringify(reviewed.value, null, 2) } }
    pending.referenceRecordReviewHash = reviewed.reviewHash
  }
  if (command.name === 'storyforge_document_reference_analysis_read' || command.name === 'storyforge_document_reference_analysis_activate' ||
    command.name === 'storyforge_document_reference_analysis_resume') {
    const { previewMcpReferenceAnalysis } = await import('../reference-analysis')
    const owner = await readAuthorizedWorkspace(app.auth)
    const action = command.name === 'storyforge_document_reference_analysis_read' ? 'read'
      : command.name === 'storyforge_document_reference_analysis_resume' ? 'resume' : 'activate'
    pending.referenceAnalysis = await previewMcpReferenceAnalysis(owner, command.args, action)
    if (action === 'resume') pending.model = await captureMcpModel('reference.analysis', owner.scope.projectId)
  }
  if (command.name === 'storyforge_work_style_calibration_start' || command.name === 'storyforge_work_style_calibration_read' ||
    command.name === 'storyforge_work_style_calibration_save') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const session = await app.calibrationSession()
    if (command.name === 'storyforge_work_style_calibration_start') {
      const { reviewMcpStyleCalibrationStart } = await import('../style-calibration')
      pending.styleCalibration = await reviewMcpStyleCalibrationStart(owner, command.args)
      pending.model = await captureMcpModel('style.calibrate', owner.scope.projectId)
    } else if (command.name === 'storyforge_work_style_calibration_read') pending.styleCalibration = session.reviewRead(owner, command.args)
    else pending.styleCalibration = await session.reviewSave(owner, command.args)
  }
  if (command.name === 'storyforge_device_model_connection_test') {
    const { previewMcpModelConnection } = await import('../model-settings')
    pending.modelSettings = await previewMcpModelConnection(app.auth, command.args)
  }
  if (command.name === 'storyforge_device_model_connection_edit') {
    const { previewMcpModelConnectionEdit } = await import('../model-settings')
    pending.modelSettings = await previewMcpModelConnectionEdit(app.auth, command.args)
  }
  if (command.name === 'storyforge_device_model_metadata_refresh') {
    const { previewMcpModelMetadata } = await import('../model-settings')
    pending.modelSettings = await previewMcpModelMetadata(app.auth, command.args)
  }
  if (command.name === 'storyforge_device_codex_control') {
    const { previewMcpCodexControl } = await import('../model-settings')
    pending.modelSettings = await previewMcpCodexControl(app.auth, command.args)
  }
  if (command.name === 'storyforge_workspace_open') {
    const { mcpWorkspaceView } = await import('../workspace')
    mcpWorkspaceView(await readAuthorizedWorkspace(app.auth), command.args.page)
  }
  if (command.name === 'storyforge_workspace_section_open') {
    const { resolveMcpProjectSection } = await import('../project-sections')
    pending.target = resolveMcpProjectSection(await readAuthorizedWorkspace(app.auth), command.args.sectionId).label
  }
  if (command.name === 'storyforge_workspace_update_metadata') {
    const { checkMcpWorkspaceMetadataChange } = await import('../workspace')
    const owner = await readAuthorizedWorkspace(app.auth)
    checkMcpWorkspaceMetadataChange(owner, command.args)
    pending.target = owner.project.workspacePurpose === 'world-engine' ? owner.world.name : owner.work.title
  }
  if (command.name === 'storyforge_work_info_update' || command.name === 'storyforge_work_info_description_read') {
    const { prepareMcpWorkInfoUpdate, readMcpWorkInfoDescription } = await import('../work-info')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.target = owner.work.title
    pending.authorText = command.name === 'storyforge_work_info_update'
      ? { fields: prepareMcpWorkInfoUpdate(owner, command.args) }
      : { field: { label: new ProjectCopyText('/source_cd3a52bfeb48b19c69148017', '作品简介'), value: readMcpWorkInfoDescription(owner, command.args.expectedUpdatedAt) } }
  }
  if (command.name === 'storyforge_workspace_create') {
    if (command.args.tabletopFormat !== undefined && command.args.product !== 'ttrpg') {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_b54072c34a2e7f10b704258b', 'Only tabletop projects have a campaign format.'))
    }
    if (command.args.chatMode !== undefined && command.args.product !== 'character-interaction') {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_f35424e6b3e5ed20504a2eab', 'Character chat mode applies only to a character chat workspace.'))
    }
    if (command.args.product === 'character-interaction') (await import('../chat-authoring')).checkMcpChatCreation(command.args)
    if (command.args.product === 'ai-town') (await import('../town-authoring')).checkMcpTownCreation(command.args)
    if (command.args.product === 'avg') (await import('../avg-authoring')).checkMcpAvgCreation(command.args)
    if (command.args.product === 'ttrpg') (await import('../ttrpg-authoring')).checkMcpTtrpgCreation(command.args)
    pending.target = command.args.title
  }
  if (command.name === 'storyforge_workspace_create_adaptation_from_original') {
    const { prepareMcpImportedAdaptation } = await import('../imported-adaptation')
    pending.importedAdaptation = await prepareMcpImportedAdaptation(app.auth, command.args.creation)
    pending.target = pending.importedAdaptation.title
  }
  if (command.name === 'storyforge_workspace_create_motion_drama' || command.name === 'storyforge_workspace_create_motion_drama_from_file') {
    const { checkMotionCreationTarget, checkMotionCreationSource } = await import('../motion-create')
    const targetSpec = checkMotionCreationTarget(command.args)
    const source = command.name === 'storyforge_workspace_create_motion_drama' ? checkMotionCreationSource(command.args.source) : undefined
    pending.target = command.args.title
    pending.motion = { stage: 'create', targets: [getProjectCopy().text('/source_242b9e2970c70ed0cc87538b', { p0: command.args.title }), command.args.title],
      draft: JSON.stringify({ targetSpec, source }, null, 2) }
  }
  if (command.name === 'storyforge_work_append_original') {
    const { assertMcpOriginalAppendOwner } = await import('../original-import')
    const owner = await readAuthorizedWorkspace(app.auth)
    assertMcpOriginalAppendOwner(owner)
    pending.target = owner.work.title
  }
  if (command.name === 'storyforge_story_core_field_read' || command.name === 'storyforge_story_core_field_save') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const { previewMcpStoryCoreSave, readMcpStoryCoreField } = await import('../story-core')
    const read = command.name === 'storyforge_story_core_field_save' ? await previewMcpStoryCoreSave(owner, command.args)
      : await readMcpStoryCoreField(owner, command.args)
    pending.authorText = { field: { label: read.label, value: read.witness.value,
      proposed: command.name === 'storyforge_story_core_field_save' ? command.args.value : undefined } }
  }
  if (command.name === 'storyforge_story_core_generate') {
    const { previewMcpStoryCoreGeneration, STORY_CORE_MCP_MODEL } = await import('../story-core-generation')
    const target = await previewMcpStoryCoreGeneration(await readAuthorizedWorkspace(app.auth), command.args)
    pending.authorText = { field: { label: [target.label, target.source.group?.name].filter(Boolean).join(' · '), value: target.witness.value },
      generation: { mode: command.args.mode, instruction: command.args.authorInstruction } }
    pending.model = await captureMcpModel(STORY_CORE_MCP_MODEL)
  }
  if (command.name === 'storyforge_story_core_candidate_read' || command.name === 'storyforge_story_core_candidate_revise'
    || command.name === 'storyforge_story_core_candidate_decide') {
    const { previewMcpStoryCoreCandidateChange, readMcpStoryCoreCandidate } = await import('../story-core-generation')
    const owner = await readAuthorizedWorkspace(app.auth)
    const current = command.name === 'storyforge_story_core_candidate_read' ? await readMcpStoryCoreCandidate(owner, command.args)
      : await previewMcpStoryCoreCandidateChange(owner, command.args)
    pending.authorText = { field: { label: current.candidate.payload.label, value: current.draft.value,
      proposed: command.name === 'storyforge_story_core_candidate_revise' ? command.args.value : undefined },
      candidateDecision: command.name === 'storyforge_story_core_candidate_decide' ? command.args.decision : undefined }
  }
  if (command.name === 'storyforge_story_core_response_read') {
    const { readMcpStoryCoreResponse } = await import('../story-core-generation')
    const { field } = await readMcpStoryCoreResponse(await readAuthorizedWorkspace(app.auth), command.args)
    pending.authorText = { field: { label: field } }
  }
  if (command.name === 'storyforge_work_chapter_open') {
    const { bindMcpChapterOpening, prepareMcpChapterOpen } = await import('../chapter-opening')
    const plan = await prepareMcpChapterOpen(await readAuthorizedWorkspace(app.auth), command.args)
    pending.chapterOpening = plan.review
    pending.chapterOpeningIntent = bindMcpChapterOpening(plan.review)
    pending.chapterOpeningHash = plan.hash
  }
  if (command.name === 'storyforge_work_chapter_organization_focus_change') {
    const { previewMcpChapterOrganizationFocus } = await import('../chapter-organization')
    const { title, field } = await previewMcpChapterOrganizationFocus(app.auth, await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = title
    pending.authorText = { field }
  }
  if (command.name === 'storyforge_work_layout_change') {
    const { previewMcpWorkPanelLayout } = await import('../work-panel-layout')
    const { panel, collapsed, width, stacked } = previewMcpWorkPanelLayout(app.auth, await readAuthorizedWorkspace(app.auth), command.args)
    const { change } = command.args
    const current = stacked ? new ProjectCopyText('/source_5e478ef00586c5f3d92cdee9', '已展开 · 窄屏排列') : ((p0) => new ProjectCopyText('/source_72380b1e73cedaecccaf8706', `已展开 · ${p0} px`, { p0 }))(width)
    pending.authorText = { field: { label: panel === 'chapters' ? new ProjectCopyText('/source_1f724d7f5508c1a570705902', '章节侧栏') : new ProjectCopyText('/source_10a942d15883a068482488d1', '大纲侧栏'),
      value: collapsed ? new ProjectCopyText('/source_e64447db76a9d57a90532c5d', '已收起') : current,
      proposed: change.kind === 'resize' ? ((p0) => new ProjectCopyText('/source_28334c338aeb7a9b69c1330f', `调整为 ${p0} px`, { p0 }))(change.width) : change.kind === 'expand' ? new ProjectCopyText('/source_658ff1eade42c4b40bcd23bb', '展开侧栏') : new ProjectCopyText('/source_bb0b6e36b3ae63825f914a92', '收起侧栏') } }
  }
  if (command.name === 'storyforge_world_map_view_change' || command.name === 'storyforge_world_map_view_export_png') {
    const { reviewMcpMapViewChange, reviewMcpMapViewExport } = await import('../world-map-view')
    const owner = await readAuthorizedWorkspace(app.auth)
    const field = command.name === 'storyforge_world_map_view_change'
      ? await reviewMcpMapViewChange(app.auth, owner, command.args)
      : await reviewMcpMapViewExport(app.auth, owner, command.args)
    pending.authorText = { field: { ...field, currentView: true } }
  }
  if (command.name === 'storyforge_world_map_view_offshore_read') {
    const { reviewMcpMapOffshoreLocations } = await import('../world-map-view')
    const field = await reviewMcpMapOffshoreLocations(app.auth, await readAuthorizedWorkspace(app.auth), command.args)
    pending.authorText = { field: { ...field, currentView: true } }
  }
  if (command.name === 'storyforge_work_chapter_save') {
    const { describeMcpTextChanges, previewMcpChapterSave } = await import('../author-text')
    const { detail, change, unchanged, comparison, comparisonHash } = await previewMcpChapterSave(await readAuthorizedWorkspace(app.auth), app.auth, command.args)
    pending.target = [pending.target, detail.title].filter(Boolean).join(' / ')
    pending.chapterComparisonHash = comparisonHash
    pending.authorText = unchanged ? { unchanged } : { changes: describeMcpTextChanges([change]), comparePolish: comparison && { warnings: comparison.warnings } }
  }
  if (command.name === 'storyforge_device_feedback_submit') {
    const { prepareMcpFeedbackReport } = await import('../feedback')
    pending.feedbackReport = await prepareMcpFeedbackReport(app.auth, command.args)
  }
  if (command.name === 'storyforge_device_feedback_diagnostics') {
    const { previewMcpFeedbackDiagnostics } = await import('../feedback')
    pending.feedbackDiagnostics = await previewMcpFeedbackDiagnostics(app.auth)
  }
  if (command.name === 'storyforge_device_feedback_action') {
    const { prepareMcpFeedbackAction } = await import('../feedback')
    pending.feedbackAction = prepareMcpFeedbackAction(app.auth, command.args.action)
  }
  if (command.name === 'storyforge_ttrpg_online_room_connect') {
    const { prepareMcpOnlineSetup } = await import('../online-room')
    pending.onlineSetup = await prepareMcpOnlineSetup(app.auth, command.args)
  }
  if (command.name === 'storyforge_ttrpg_online_room_command') {
    const { prepareMcpOnlineCommand } = await import('../online-room')
    pending.onlineCommand = await prepareMcpOnlineCommand(app.auth, command.args)
  }
  if (command.name === 'storyforge_ttrpg_online_room_connection') {
    const { prepareMcpOnlineConnection } = await import('../online-room')
    pending.onlineConnection = await prepareMcpOnlineConnection(app.auth, command.args)
  }
  if (command.name === 'storyforge_ttrpg_online_room_manage') {
    const { prepareMcpOnlineManagement } = await import('../online-room')
    pending.onlineManagement = await prepareMcpOnlineManagement(app.auth, command.args)
  }
  if (command.name === 'storyforge_community_creator_submit' || command.name === 'storyforge_community_creator_withdraw') {
    const { prepareMcpCreatorChange } = await import('../community-creator')
    pending.communityCreator = await prepareMcpCreatorChange(app.auth, command.args)
    pending.target = pending.communityCreator.workTitle
  }
  if (command.name === 'storyforge_community_lfg_change') {
    const { prepareMcpLfgChange } = await import('../community-recruitment')
    pending.communityLfgChange = await prepareMcpLfgChange(app.auth, command.args)
  }
  if (command.name === 'storyforge_community_lfg_prepare_room') {
    const { prepareMcpLfgRoom } = await import('../community-recruitment')
    pending.communityLfgRoom = await prepareMcpLfgRoom(app.auth, command.args)
  }
  if (command.name === 'storyforge_community_work_submit') {
    const { prepareMcpCommunitySubmission } = await import('../community-works')
    pending.communitySubmission = await prepareMcpCommunitySubmission(app.auth, command.args)
  }
  if (command.name === 'storyforge_device_community_works_action') {
    const { prepareMcpCommunityAction } = await import('../community-works')
    pending.communityAction = await prepareMcpCommunityAction(app.auth, command.args)
  }
  if (command.name === 'storyforge_project_cloud_backup_upload') {
    const { prepareMcpCloudBackupUpload } = await import('../cloud-backup-upload')
    pending.cloudBackupUpload = await prepareMcpCloudBackupUpload(await readAuthorizedWorkspace(app.auth), app.auth)
  }
  if (command.name === 'storyforge_project_cloud_backup_end_waiting') {
    const { reviewMcpCloudBackupEndWaiting } = await import('../cloud-backup-upload')
    pending.cloudBackupEndWaiting = reviewMcpCloudBackupEndWaiting(await readAuthorizedWorkspace(app.auth), command.args.reference)
  }
  if (command.name === 'storyforge_device_cloud_backup_control') {
    const { reviewMcpDeviceCloudBackupControl } = await import('../device-cloud-backup')
    pending.cloudBackupControl = await reviewMcpDeviceCloudBackupControl(app.auth, command.args)
  }
  if (command.name === 'storyforge_device_cloud_backup_restore') {
    const { prepareMcpAccountCloudBackupRestore } = await import('../device-cloud-backup')
    pending.cloudBackupRestore = await prepareMcpAccountCloudBackupRestore(app.auth, command.args.backupRef, command.args.revision)
  }
  if (command.name === 'storyforge_project_cloud_backup_restore') {
    const { prepareMcpCloudBackupRestore } = await import('../cloud-backup')
    pending.cloudBackupRestore = await prepareMcpCloudBackupRestore(await readAuthorizedWorkspace(app.auth), app.auth, command.args.revision)
  }
  if (command.name === 'storyforge_project_auto_snapshot_retry') {
    const { requireMcpAutomaticRetry } = await import('../snapshots')
    const { AUTHOR_AUTO_BACKUP_LABEL } = await import('../../../stores/backup')
    const status = await requireMcpAutomaticRetry(await readAuthorizedWorkspace(app.auth), command.args.expectedRevision)
    pending.snapshot = { label: AUTHOR_AUTO_BACKUP_LABEL, type: 'auto', problem: status.problem, maintenance: status.maintenance }
  }
  if (command.name === 'storyforge_project_snapshot_create') pending.snapshot = { label: command.args.label }
  if (command.name === 'storyforge_project_snapshot_export' || command.name === 'storyforge_project_snapshot_restore'
    || command.name === 'storyforge_project_snapshot_delete') {
    const { requireMcpSnapshot, requireMcpSnapshotRestore } = await import('../snapshots')
    const owner = await readAuthorizedWorkspace(app.auth)
    const requireSnapshot = command.name === 'storyforge_project_snapshot_restore' ? requireMcpSnapshotRestore : requireMcpSnapshot
    pending.snapshot = (await requireSnapshot(owner, command.args, app.auth.signal)).detail
  }
  await prepareManuscriptReview(app, command, pending)
  await prepareOutlineReview(app, command, pending)
  await prepareCharactersReview(app, command, pending)
  await prepareNodesReview(app, command, pending)
  await prepareWorldReview(app, command, pending)
  await prepareContinuityReview(app, command, pending)
  await prepareAdaptationReview(app, command, pending)
  await prepareMapAndReleaseReview(app, command, pending)
  await prepareProductionReview(app, command, pending)
  await prepareGameMediaReview(app, command, pending)
  await prepareGamesReview(app, command, pending)
  await prepareGameSessionsReview(app, command, pending)
  await prepareRuntimeReview(app, command, pending)
  await prepareWorldReleaseReview(app, command, pending)
  assertMcpAuthorization(app.auth)
  app.pending.set(row.id, pending)
  app.publishApprovals()
  return { state: 'awaiting_author', operationId: row.id }
}
