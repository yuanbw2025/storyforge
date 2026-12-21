import { ProjectCopyText } from '../../i18n/project-copy-value'
import { parseMcpTool } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { allowsMcpWorkshopTools, isMcpWorkshopToolName, parseMcpWorkshopToolArgs } from '../../../scripts/storyforge-mcp/workshop-tools.mjs'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, readAuthorizedWorkspace } from './authorization'
import { prepareMcpBackup } from './backup'
import type { McpResult } from './receipts'
import type { McpAvgAudioObservation } from './avg-media-stage'
import { APPROVAL_TIME_MS, requiresAuthorFile, usesAuthorPastedText, issue } from './application/commands'
import type { PreparedImport, PendingRequest } from './application/requests'
import { McpSession } from './application/session'
import { queueCommand } from './application/queue'
import { type ApprovalOptions, approveCommand } from './application/approve'
import { isImmediateCommand, runQuery } from './application/registry'

export type { McpApproval, McpPerformanceLabActivity } from './application/requests'

// Only the window controls below are public. A caller cannot bypass approval to run an action.
export class McpApplication {
  private readonly session: McpSession

  constructor(...args: ConstructorParameters<typeof McpSession>) {
    this.session = new McpSession(...args)
  }

  get auth() { return this.session.auth }

  dispose() { this.session.dispose() }

  async dispatch(name: string, args: unknown): Promise<McpResult> {
    try {
      assertMcpAuthorization(this.auth)
      if (isMcpWorkshopToolName(name)) {
        if (!allowsMcpWorkshopTools(this.auth.capability, this.auth.product)) throw mcpUnavailable()
        const workflowArgs = parseMcpWorkshopToolArgs(args)
        if (!workflowArgs) return { state: 'invalid_input', message: 'Arguments do not match the published tool schema.' }
        const owner = this.auth.workspace && await readAuthorizedWorkspace(this.auth)
        const result = await queueCommand(this.session, { ok: true, name: 'storyforge_extension_workflow_copy', args: { ...workflowArgs, toolName: name } })
        if (owner) await readAuthorizedWorkspace(this.auth)
        else assertMcpAuthorization(this.auth)
        return result
      }
      const command = parseMcpTool(this.auth.capability, name, args, this.auth.product, this.auth.narrativePreview)
      if (!command.ok) return { state: command.state, message: command.message }
      if (command.name === 'storyforge_operation_find') {
        const operationId = await this.session.findOperationIdByRequest(command.args)
        return this.dispatch('storyforge_operation_get', { operationId })
      }
      const managesOperation = command.name === 'storyforge_operation_get' || command.name === 'storyforge_operation_cancel'
      if (this.auth.capability === 'community-creator' && managesOperation) {
        const { assertMcpCreatorAccess } = await import('./community-creator')
        await assertMcpCreatorAccess(this.auth)
      }
      if (this.auth.communityRecruitment && managesOperation) {
        const { assertMcpCommunityRecruitmentAccess } = await import('./community-recruitment')
        assertMcpCommunityRecruitmentAccess(this.auth)
      }
      if (this.auth.capability === 'device-community-works' && managesOperation) {
        const { assertMcpCommunityDeviceAccount } = await import('./community-works')
        await assertMcpCommunityDeviceAccount(this.auth)
      }
      if (this.auth.product === 'independent.shortform' && (command.name === 'storyforge_operation_get' || command.name === 'storyforge_short_novel_expand')) {
        const receipt = await this.session.readTransitionReceipt(command)
        if (receipt) return receipt
      }
      if (this.auth.product === 'world-engine' && (command.name === 'storyforge_operation_get' || command.name === 'storyforge_world_work_select')) {
        const receipt = await this.session.readWorldWorkTransitionReceipt(command)
        if (receipt) return receipt
      }
      const owner = this.auth.workspace && this.auth.capability !== 'workspace-lifecycle' ? await readAuthorizedWorkspace(this.auth) : undefined
      const result = isImmediateCommand(command)
        ? await runQuery({ app: this.session, owner }, command)
        : await queueCommand(this.session, command)
      if (owner) await readAuthorizedWorkspace(this.auth)
      else assertMcpAuthorization(this.auth)
      return result
    } catch (error) {
      return issue(error)
    }
  }

  cancel(id: string) { return this.session.cancel(id) }

  approve(id: string, options: ApprovalOptions = {}) {
    return approveCommand(this.session, id, options)
  }

  async readVisualApprovalImage(id: string, key: string) {
    const pending = this.session.pending.get(id)
    if (!pending || pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) throw mcpUnavailable()
    const creatorAsset = pending.openWorldCreatorImages?.find(item => item.artifactKey === key)
    const adventureAsset = pending.adventureVisual?.originals.find(item => item.assetKey === key)
    if (!creatorAsset && !adventureAsset) throw mcpUnavailable()
    const owner = await readAuthorizedWorkspace(this.auth)
    const blob = adventureAsset
      ? await (await import('./adventure-visual-review')).readMcpAdventureVisualImageBytes(owner, adventureAsset)
      : await (await import('./open-world-creator-visual')).readMcpCreatorVisualImageBytes(owner, creatorAsset!)
    assertMcpAuthorization(this.auth)
    if (this.session.pending.get(id) !== pending) throw mcpUnavailable()
    pending.visualImages?.opened.add(key)
    return blob
  }

  // Reading an attachment through a client never satisfies a local image
  // review. Only the pending dialog reports a successful image load.
  observeVisualApprovalImage(id: string, key: string) {
    const pending = this.session.pending.get(id)
    if (!pending?.visualImages?.opened.has(key) || this.auth.signal.aborted || this.session.executing.has(id)
      || pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) return false
    pending.visualImages.viewed.add(key)
    return true
  }

  async readAvgApprovalAudio(id: string) {
    const pending = this.session.pending.get(id)
    if (pending?.command.name !== 'storyforge_avg_authoring_media_candidate_stage'
      || pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now() || this.session.executing.has(id)) throw mcpUnavailable()
    const { previewMcpAvgMediaStage } = await import('./avg-media-stage')
    const { action, review } = await previewMcpAvgMediaStage(await readAuthorizedWorkspace(this.auth), pending.command.args)
    if (!action.prepareAudition || review.artifact.hash !== pending.avgAuthoring?.artifact?.hash) throw mcpUnavailable()
    const { source, validate } = await action.prepareAudition()
    assertMcpAuthorization(this.auth)
    if (this.session.pending.get(id) !== pending || pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) throw mcpUnavailable()
    pending.avgAudition = { validate }
    return source
  }

  observeAvgApprovalAudio(id: string, proof: McpAvgAudioObservation | null) {
    const audition = this.session.pending.get(id)?.avgAudition
    if (!audition || this.session.executing.has(id) || this.auth.signal.aborted) return false
    audition.observation = undefined
    if (!proof) return false
    try { audition.validate(proof) } catch { return false }
    audition.observation = proof
    return true
  }

  async readAvgMediaRecoveryApprovalOriginal(id: string, kind: 'voice' | 'image', requirementKey: string) {
    const pending = this.session.pending.get(id)
    if (!pending || (pending.command.name !== 'storyforge_avg_authoring_voice_recovery_prepare' && pending.command.name !== 'storyforge_avg_authoring_image_recovery_prepare')
      || !pending.avgMediaRecovery
      || pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now() || this.session.executing.has(id)) throw mcpUnavailable()
    const { readMcpAvgMediaRecoveryOriginal } = await import('./avg-media-recovery')
    const media = await readMcpAvgMediaRecoveryOriginal(await readAuthorizedWorkspace(this.auth), pending.command.args, kind, requirementKey)
    await readAuthorizedWorkspace(this.auth)
    if (this.session.pending.get(id) !== pending || pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now() || this.session.executing.has(id)) throw mcpUnavailable()
    if (kind === 'image') pending.avgMediaRecovery.openedImages.add(requirementKey)
    else pending.avgMediaRecovery.viewed.add(`voice:${requirementKey}`)
    return media
  }

  observeAvgReference(id: string, hash: string) {
    const pending = this.session.pending.get(id)
    if (pending?.command.name !== 'storyforge_avg_authoring_reference_read' || pending.avgAuthoring?.referenceImage?.hash !== hash ||
      pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now() || this.session.executing.has(id) || this.auth.signal.aborted) return false
    pending.avgReferenceObserved = hash
    return true
  }

  observeAvgMediaRecoveryApprovalImage(id: string, requirementKey: string) {
    const pending = this.session.pending.get(id)
    if (!pending?.avgMediaRecovery?.openedImages.has(requirementKey) || pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()
      || this.session.executing.has(id) || this.auth.signal.aborted) return false
    pending.avgMediaRecovery.viewed.add(`image:${requirementKey}`)
    return true
  }

  async addFeedbackImages(id: string, files: readonly File[]) {
    assertMcpAuthorization(this.auth)
    const request = this.session.pending.get(id)
    if (!request?.feedbackReport || this.session.executing.has(id) || request.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) throw mcpUnavailable()
    const previous = request.feedbackImages ?? []
    if (previous.length + files.length > request.feedbackReport.screenshotCount) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_d5905091ccd06cb3e3a0b82b', 'Select the number of screenshots shown in the feedback request.'))
    }
    const { readFeedbackImages } = await import('../feedback/attachments')
    const added = await readFeedbackImages(files, previous)
    assertMcpAuthorization(this.auth)
    if (this.session.pending.get(id) !== request || (request.feedbackImages && request.feedbackImages !== previous) ||
      this.session.executing.has(id) || request.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) throw mcpUnavailable()
    request.feedbackImages = [...previous, ...added]
    this.session.publishApprovals()
  }

  removeFeedbackImage(id: string, index: number) {
    assertMcpAuthorization(this.auth)
    const request = this.session.pending.get(id)
    if (!request?.feedbackImages?.[index] || this.session.executing.has(id) || request.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) throw mcpUnavailable()
    request.feedbackImages = request.feedbackImages.filter((_, position) => position !== index)
    this.session.publishApprovals()
  }

  private beginImportSelection(pending: PendingRequest) {
    const selection = Symbol()
    pending.fileSelection = selection
    pending.file = undefined
    this.session.publishApprovals()
    return selection
  }

  private finishImportSelection(pending: PendingRequest, selection: symbol, prepared: PreparedImport) {
    assertMcpAuthorization(this.auth)
    if (this.session.pending.get(pending.receipt.id) !== pending || pending.fileSelection !== selection || this.session.executing.has(pending.receipt.id)) return
    pending.file = prepared
    if (prepared.kind === 'document' && pending.document?.target === 'project') {
      pending.document.worldGroupName = prepared.review.worldGroupName
    }
    this.session.publishApprovals()
  }

  clearPastedImport(id: string) {
    const pending = this.session.pending.get(id)
    if (!pending?.fileSelection || !usesAuthorPastedText(pending.command) || this.session.executing.has(id)) return
    pending.fileSelection = undefined
    pending.file = undefined
    this.session.publishApprovals()
  }

  async selectPastedImport(id: string, text: string) {
    assertMcpAuthorization(this.auth)
    const pending = this.session.pending.get(id)
    if (!pending || !usesAuthorPastedText(pending.command) || this.session.executing.has(id)) throw mcpUnavailable()
    const selection = this.beginImportSelection(pending)
    const { command } = pending
    const prepared = command.name === 'storyforge_document_import_original_restore'
      ? await (await import('./document-import')).prepareMcpDocumentOriginalRestore(await readAuthorizedWorkspace(this.auth), command.args, text, this.auth.signal)
      : command.name === 'storyforge_document_import_prepare'
        ? await (await import('./document-import')).prepareMcpDocument(await readAuthorizedWorkspace(this.auth), command.args.target, text, this.auth.signal)
      : await (await import('./original-import')).prepareMcpOriginal(text, this.auth.signal)
    this.finishImportSelection(pending, selection, prepared)
  }

  async selectImportFile(id: string, file: File) {
    assertMcpAuthorization(this.auth)
    const pending = this.session.pending.get(id)
    if (!pending || !requiresAuthorFile(pending.command) || usesAuthorPastedText(pending.command) || this.session.executing.has(id)) throw mcpUnavailable()
    const selection = this.beginImportSelection(pending)
    const name = pending.command.name
    let prepared: PreparedImport
    switch (name) {
      case 'storyforge_workshop_install_file':
        prepared = await (await import('./workshop')).prepareMcpWorkshopPackage(this.auth, file)
        break
      case 'storyforge_work_cover_upload': {
        if (pending.command.name !== 'storyforge_work_cover_upload') throw mcpUnavailable()
        const { prepareMcpWorkCover } = await import('./work-cover')
        prepared = await prepareMcpWorkCover(await readAuthorizedWorkspace(this.auth), this.auth, pending.command.args.expectedUpdatedAt, file)
        break
      }
      case 'storyforge_adventure_package_import': {
        if (pending.command.name !== 'storyforge_adventure_package_import') throw mcpUnavailable()
        const { prepareMcpAdventurePackageFile } = await import('./adventure-package')
        prepared = await prepareMcpAdventurePackageFile(await readAuthorizedWorkspace(this.auth), this.auth, pending.command.args, file)
        break
      }
      case 'storyforge_adventure_author_content_revise': {
        if (pending.command.name !== 'storyforge_adventure_author_content_revise') throw mcpUnavailable()
        const { prepareMcpAdventureContentRevisionFile } = await import('./adventure-content-revision')
        prepared = await prepareMcpAdventureContentRevisionFile(await readAuthorizedWorkspace(this.auth), pending.command.args, file, this.auth.signal)
        break
      }
      case 'storyforge_adventure_author_media_revise': {
        if (pending.command.name !== 'storyforge_adventure_author_media_revise') throw mcpUnavailable()
        const { prepareMcpAdventureMediaReplacement } = await import('./adventure-author-review')
        prepared = await prepareMcpAdventureMediaReplacement(await readAuthorizedWorkspace(this.auth), pending.command.args, file)
        break
      }
      case 'storyforge_comic_media_upload': {
        if (pending.command.name !== 'storyforge_comic_media_upload') throw mcpUnavailable()
        const { prepareMcpComicMediaFile } = await import('./comic-media')
        prepared = await prepareMcpComicMediaFile(await readAuthorizedWorkspace(this.auth), pending.command.args, file)
        break
      }
      case 'storyforge_motion_media_upload': {
        if (pending.command.name !== 'storyforge_motion_media_upload') throw mcpUnavailable()
        const { prepareMcpMotionMediaFile } = await import('./motion-media')
        prepared = await prepareMcpMotionMediaFile(await readAuthorizedWorkspace(this.auth), pending.command.args, file)
        break
      }
      case 'storyforge_workspace_create_motion_drama_from_file': {
        if (pending.command.name !== 'storyforge_workspace_create_motion_drama_from_file') throw mcpUnavailable()
        const { prepareMcpMotionCreationFile } = await import('./motion-create')
        prepared = await prepareMcpMotionCreationFile(this.auth, file)
        break
      }
      case 'storyforge_avg_authoring_media_import': {
        if (pending.command.name !== 'storyforge_avg_authoring_media_import') throw mcpUnavailable()
        const { prepareMcpAvgAuthorMedia } = await import('./avg-authoring-media')
        prepared = await prepareMcpAvgAuthorMedia(await readAuthorizedWorkspace(this.auth), pending.command.args, file, this.auth.signal)
        break
      }
      case 'storyforge_chat_authoring_card_import': {
        if (pending.command.name !== 'storyforge_chat_authoring_card_import') throw mcpUnavailable()
        const { prepareMcpChatCardImport } = await import('./chat-authoring')
        prepared = await prepareMcpChatCardImport(await readAuthorizedWorkspace(this.auth), pending.command.args, file)
        break
      }
      case 'storyforge_chat_experience_import': {
        if (pending.command.name !== 'storyforge_chat_experience_import') throw mcpUnavailable()
        const { prepareMcpChatExperience } = await import('./chat-experience')
        prepared = await prepareMcpChatExperience(await readAuthorizedWorkspace(this.auth), this.auth, pending.command.args, file)
        break
      }
      case 'storyforge_open_world_creator_media_stage': {
        if (pending.command.name !== 'storyforge_open_world_creator_media_stage') throw mcpUnavailable()
        const { prepareMcpCreatorMedia } = await import('./open-world-creator-media')
        prepared = await prepareMcpCreatorMedia(await readAuthorizedWorkspace(this.auth), pending.command.args, file, this.auth.signal)
        break
      }
      case 'storyforge_workspace_create_adaptation_from_original': {
        const { prepareMcpImportedAdaptationFile } = await import('./imported-adaptation')
        prepared = await prepareMcpImportedAdaptationFile(this.auth, file)
        break
      }
      case 'storyforge_world_map_paint_import': {
        if (pending.command.name !== 'storyforge_world_map_paint_import') throw mcpUnavailable()
        const { prepareMcpAtlasPaintFile } = await import('./atlas-paint')
        prepared = await prepareMcpAtlasPaintFile(await readAuthorizedWorkspace(this.auth), pending.command.args, file, this.auth.signal)
        break
      }
      case 'storyforge_project_import_backup':
        prepared = await prepareMcpBackup(file)
        break
      case 'storyforge_project_import_workspace_package':
        if (pending.command.name !== 'storyforge_project_import_workspace_package') throw mcpUnavailable()
        prepared = await (await import('./workspace-package')).prepareMcpWorkspacePackage(file, this.auth.signal, pending.command.args.recoverOperationId)
        break
      case 'storyforge_project_import_world_package':
      case 'storyforge_world_source_attach':
        prepared = await (await import('./world-sharing')).prepareMcpWorldPackage(file, name === 'storyforge_project_import_world_package')
        break
      case 'storyforge_world_map_reference_import':
        prepared = await (await import('./atlas-reference')).prepareMcpAtlasReference(file)
        break
      case 'storyforge_document_import_prepare': {
        if (pending.command.name !== 'storyforge_document_import_prepare') throw mcpUnavailable()
        const { prepareMcpDocument } = await import('./document-import')
        prepared = await prepareMcpDocument(await readAuthorizedWorkspace(this.auth), pending.command.args.target, file, this.auth.signal)
        break
      }
      case 'storyforge_document_import_original_restore': {
        if (pending.command.name !== 'storyforge_document_import_original_restore') throw mcpUnavailable()
        const { prepareMcpDocumentOriginalRestore } = await import('./document-import')
        prepared = await prepareMcpDocumentOriginalRestore(await readAuthorizedWorkspace(this.auth), pending.command.args, file, this.auth.signal)
        break
      }
      case 'storyforge_document_reference_analysis_prepare':
        prepared = await (await import('./reference-analysis')).prepareMcpReferenceSource(file, this.auth.signal)
        break
      default: prepared = await (await import('./original-import')).prepareMcpOriginal(file, this.auth.signal)
    }
    this.finishImportSelection(pending, selection, prepared)
  }

  async selectFolderBinding(id: string, selected: FileSystemDirectoryHandle) {
    assertMcpAuthorization(this.auth)
    const pending = this.session.pending.get(id)
    if (!pending?.folderBinding || !['storyforge_project_folder_bind', 'storyforge_project_import_folder'].includes(pending.command.name) || this.session.executing.has(id)) {
      throw mcpUnavailable()
    }
    if (pending.command.name === 'storyforge_project_import_folder') {
      const selection = Symbol()
      pending.folderBinding.selected = undefined
      pending.folderBinding.current = null
      pending.folderRestore = undefined
      pending.fileSelection = selection
      this.session.publishApprovals()
      const { prepareMcpFolderRestore } = await import('./folder-restore')
      const restore = await prepareMcpFolderRestore(this.auth, selected, pending.folderRestoreOrigin)
      if (this.session.pending.get(id) !== pending || pending.fileSelection !== selection) return
      pending.folderRestore = restore
      pending.folderBinding.current = restore.previousBinding
    }
    pending.folderBinding.selected = selected
    this.session.publishApprovals()
  }

  async selectBackupFolder(id: string, selected: FileSystemDirectoryHandle) {
    assertMcpAuthorization(this.auth)
    const pending = this.session.pending.get(id)
    if (pending?.command.name !== 'storyforge_project_import_backup_folder' || this.session.executing.has(id)) throw mcpUnavailable()
    pending.backupFolder = undefined
    const selection = this.beginImportSelection(pending)
    const { prepareMcpBackupFolder } = await import('./backup-folder')
    const prepared = await prepareMcpBackupFolder(this.auth, selected, pending.command.args.recoverOperationId)
    if (this.session.pending.get(id) !== pending || pending.fileSelection !== selection) return
    assertMcpAuthorization(this.auth)
    pending.backupFolder = prepared
    this.session.publishApprovals()
  }

  async auditionTableAudio(id: string, invalidate: () => void) {
    const pending = this.session.pending.get(id)
    if (!pending || pending.command.name !== 'storyforge_ttrpg_open_audio' || this.session.executing.has(id)) throw mcpUnavailable()
    const { localMcpAudition } = await import('./ttrpg-audio')
    const preview = await localMcpAudition(this.auth, pending.command.args, invalidate)
    if (this.session.pending.get(id) !== pending || this.session.executing.has(id)) { preview.dispose(); throw mcpUnavailable() }
    return preview
  }
}
