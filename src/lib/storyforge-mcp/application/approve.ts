import { ProjectCopyText, projectCopyErrorMessage } from '../../../i18n/project-copy-value'
import { isTextOpenWorldExperienceFeedbackConfirmedV1, type TextOpenWorldExperienceFeedbackDraftV1 } from '../../open-world/experience-feedback-form'
import { creatorQualityChecksComplete } from '../open-world-creator-quality-checks'
import { isMcpProductPlaytestConfirmed, type McpProductPlaytestAttestation } from '../production-playtest-attestation'
import { trackDesktopMcpApproval } from '../author-window'
import type { McpModelConnectionDraft } from '../model-settings'
import type { McpGitHubConnectionDraft } from '../device-cloud-backup'
import { beginNativeClipboardTextWrite } from '../../clipboard'
import { assertMcpAuthorization, McpActionError } from '../authorization'
import { readMcpReceipt, updateMcpReceipt, type McpBackupFolderReceipt } from '../receipts'
import { isWorldOriginRunCommand, APPROVAL_TIME_MS, requiresAuthorFile, issue } from './commands'
import type { OpenWorldCreatorAcknowledgements } from './requests'
import type { McpSession } from './session'
import { approvalIdentity } from './approval-identity'
import { executeApproved, liveRoute } from './registry'
import { clipboardNames } from './routes/live'

export type ApprovalOptions = {
  avgFamilyConsent?: import('../avg-authoring').AvgFamilyConsent
  ttrpgAudioConsent?: import('../ttrpg-audio').AudioConsent
  creatorAcknowledgements?: OpenWorldCreatorAcknowledgements
  productPlaytestAttestation?: McpProductPlaytestAttestation
  openWorldExperienceFeedbackDraft?: TextOpenWorldExperienceFeedbackDraftV1
  visualInspectionConfirmed?: boolean
  experimentEnabled?: boolean
  characterReferencesConfirmed?: boolean
  backupFolderSelection?: { reviewId: string; files: string[] }
  modelConnectionDraft?: McpModelConnectionDraft
  referenceRightsConfirmed?: boolean
  extensionToolToken?: string
  githubConnectionDraft?: McpGitHubConnectionDraft
  communityRightsConfirmed?: boolean
  feedbackFollowupConfirmed?: boolean
}

export async function approveCommand(app: McpSession, id: string, {
  visualInspectionConfirmed = false, modelConnectionDraft, referenceRightsConfirmed = false,
  extensionToolToken, githubConnectionDraft, communityRightsConfirmed = false, feedbackFollowupConfirmed = false,
  avgFamilyConsent,
  experimentEnabled = false, characterReferencesConfirmed = false, backupFolderSelection,
  creatorAcknowledgements, productPlaytestAttestation, openWorldExperienceFeedbackDraft, ttrpgAudioConsent,
}: ApprovalOptions): Promise<void> {
  assertMcpAuthorization(app.auth)
  const pending = app.pending.get(id)
  if (!pending || app.executing.has(id)) return
  const { command, file } = pending
  const { scopeKey } = pending.receipt
  if (command.name === 'storyforge_avg_authoring_image_draft' && command.args.change.kind === 'family') {
    if (!avgFamilyConsent?.providerInputAllowed || !avgFamilyConsent.derivativeUseAllowed ||
      !avgFamilyConsent.declaration.trim() || avgFamilyConsent.declaration.length > 2000) return
    pending.avgFamilyConsent = { ...avgFamilyConsent }
  }
  if (command.name === 'storyforge_ttrpg_open_audio' && pending.ttrpgOpen?.audio) {
    if (!ttrpgAudioConsent?.confirmed || (pending.ttrpgOpen.audio === 'upload' && !ttrpgAudioConsent.file)) return
    pending.ttrpgAudioConsent = ttrpgAudioConsent
  }
  if (pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) { await app.cancel(id); return }
  if (requiresAuthorFile(command) && !file) return
  if (file?.kind === 'chat-experience' && file.preview.blocked) return
  if (command.name === 'storyforge_document_reference_analysis_prepare' && !referenceRightsConfirmed) return
  if ((command.name === 'storyforge_community_work_submit' || command.name === 'storyforge_community_creator_submit') && !communityRightsConfirmed) return
  if (pending.feedbackReport && ((pending.feedbackImages?.length ?? 0) !== pending.feedbackReport.screenshotCount
    || pending.feedbackReport.followup && !feedbackFollowupConfirmed)) return
  if (command.name === 'storyforge_project_folder_bind' && !pending.folderBinding?.selected) return
  if (command.name === 'storyforge_project_import_folder' &&
    (!pending.folderRestore || pending.folderRestore.preview.alreadyExists && !pending.folderRestore.preview.resumePhase)) return
  if (command.name === 'storyforge_device_model_connection_edit' && !modelConnectionDraft) return
  if (command.name === 'storyforge_device_cloud_backup_control' && command.args.change.kind === 'connect' && !githubConnectionDraft?.token.trim()) return
  if ((pending.comic?.visualInspection || pending.openWorldCreator?.visual || pending.chatBuild?.pictures || pending.adventureVisual)
    && !visualInspectionConfirmed) return
  if (pending.openWorldCreator?.visual?.assets.some(asset => !pending.visualImages?.viewed.has(asset.artifactKey))
    || pending.adventureVisual?.originals.some(asset => !pending.visualImages?.viewed.has(asset.assetKey))) return
  if (pending.productPlaytest && !isMcpProductPlaytestConfirmed(pending.productPlaytest.review, productPlaytestAttestation)) return
  if (pending.openWorldExperienceFeedback && !isTextOpenWorldExperienceFeedbackConfirmedV1(openWorldExperienceFeedbackDraft)) return
  if (command.name === 'storyforge_avg_authoring_reference_read' &&
    (!pending.avgReferenceObserved || pending.avgAuthoring?.referenceImage?.hash !== pending.avgReferenceObserved)) return
  if (pending.avgAuthoring?.artifact?.requiresAudition && !pending.avgAudition?.observation) return
  if (pending.avgAuthoring?.mediaRecovery?.items.some(item => item.retained
    && !pending.avgMediaRecovery?.viewed.has(`${item.kind}:${item.requirementKey}`))) return
  const briefReview = creatorAcknowledgements?.brief
  const budgetReview = creatorAcknowledgements?.preflight
  const publicationReview = creatorAcknowledgements?.publication
  if (pending.openWorldCreator?.confirmBrief && !(briefReview?.sourceIdentityReviewed &&
    briefReview.productBoundaryReviewed && briefReview.unresolvedItemsClosed && briefReview.directPublishWorkflowReviewed)) return
  if (pending.openWorldCreator?.confirmPreflight && !(budgetReview?.credentialPolicyReviewed && budgetReview.providerAndModelReviewed &&
    budgetReview.priceAndBudgetReviewed && budgetReview.mediaCostBoundaryReviewed)) return
  if (pending.openWorldCreator?.publication && !(publicationReview?.sourceAndRightsReviewed && publicationReview.buildAndQualityReviewed &&
    publicationReview.immutableReleaseReviewed && publicationReview.publishNow)) return
  if (pending.openWorldCreator?.quality && !creatorQualityChecksComplete(pending.openWorldCreator.quality.kind, creatorAcknowledgements?.quality ?? {})) return
  const mediaReview = creatorAcknowledgements?.media
  if (pending.openWorldCreator?.media && !(mediaReview?.completeBundle && mediaReview.rightsAndProvenance && mediaReview.costAndProvider && mediaReview.oldBuildImmutable)) return
  if (pending.openWorldCreator?.rebuild?.kind === 'artifact-repair' && creatorAcknowledgements?.repair !== true) return
  const editReview = pending.openWorldCreator?.editControl
  if (editReview && (editReview.warnings.some(warning => !creatorAcknowledgements?.edit?.warningCodes?.includes(warning.code))
    || (editReview.decision.kind === 'abandon-unknown' && creatorAcknowledgements?.edit?.possibleCharge !== true))) return
  if (pending.productPlaytest) pending.productPlaytestAttestation = productPlaytestAttestation
  if (pending.openWorldExperienceFeedback) pending.openWorldExperienceFeedbackDraft = openWorldExperienceFeedbackDraft
  if (command.name === 'storyforge_node_workflow_experiment' && (!pending.experiment || !experimentEnabled)) return
  if (pending.character?.otherWorkReferences?.length && !characterReferencesConfirmed) return
  let backupFolder: McpBackupFolderReceipt | undefined
  if (command.name === 'storyforge_project_import_backup_folder') {
    const selected = pending.backupFolder
    if (!selected || !backupFolderSelection) return
    const { planMcpBackupFolder } = await import('../backup-folder')
    if (app.pending.get(id) !== pending || pending.backupFolder !== selected || app.executing.has(id)) return
    backupFolder = planMcpBackupFolder(selected, backupFolderSelection, command.args.recoverOperationId ?? id)
  }
  const identify = approvalIdentity(id, pending, backupFolder)
  const finishDesktopApproval = trackDesktopMcpApproval(id, command.name === 'storyforge_device_update_control' && command.args.action === 'install')
  if (!finishDesktopApproval) {
    const notice = new ProjectCopyText('/source_a66cb72677a00dac61516975', 'StoryForge is preparing to restart. Review the operation when the window is ready.')
    app.onFailure(notice.original, notice)
    return
  }
  app.executing.add(id)
  const update = (patch: Parameters<typeof updateMcpReceipt>[0]['patch']) =>
    updateMcpReceipt({ id, scopeKey, expectedState: 'running', patch })
  const wantsClipboard = clipboardNames.some(name => command.name === name)
  let nativeClipboard: ReturnType<typeof beginNativeClipboardTextWrite> | undefined
  const effects = { clipboardWritten: false, localViewChanged: false, voiceStarted: false }
  // A running voice receipt can be cancelled while the native session is still being prepared.
  const startingVoice = (command.name === 'storyforge_longform_voice_change' || command.name === 'storyforge_chat_player_voice_session_control')
    && (command.args.action.kind === 'listen' || command.args.action.kind === 'speak')
  const controller = startingVoice || command.name === 'storyforge_node_workflow_experiment'
    || command.name === 'storyforge_world_map_paint_generate' || command.name === 'storyforge_work_chapter_organization_start'
    || command.name === 'storyforge_work_constitution_generate' || command.name === 'storyforge_work_annotation_generate'
    || command.name === 'storyforge_ttrpg_design_generate'
    || command.name === 'storyforge_world_structure_generation_start'
    || command.name === 'storyforge_work_scene_outline_workshop_generate'
    || command.name === 'storyforge_screenplay_generate'
    || command.name === 'storyforge_short_novel_candidate_generate'
    || command.name === 'storyforge_document_reference_analysis_resume'
    || command.name === 'storyforge_document_import_parse_next'
    || command.name === 'storyforge_document_import_reference_analysis_start'
    || command.name === 'storyforge_document_import_apply_to_reference'
    || command.name === 'storyforge_world_narrative_compile_start'
    || command.name === 'storyforge_world_narrative_compile_control' && command.args.action === 'resume'
    ? new AbortController() : undefined
  let settleRequest = () => {}
  if (controller) {
    const settled = new Promise<void>(resolve => { settleRequest = resolve })
    app.cancellableRequests.set(id, { controller, settled })
  }
  try {
    // Start the browser permission check on the author's click. Supply the exact bytes after validating the saved revision.
    if (wantsClipboard) nativeClipboard = beginNativeClipboardTextWrite()
    const started = await updateMcpReceipt({
      id, scopeKey, expectedState: 'awaiting_author',
      expectedActionSchemaHash: pending.receipt.actionSchemaHash ?? null,
      patch: { state: 'running', ...identify },
    })
    app.pending.delete(id)
    app.publishApprovals()
    if (!started) return
    const live = liveRoute(command.name)
    if (live) {
      return await live.run({
        app, id, started, pending, update, nativeClipboard, effects, communityRightsConfirmed, feedbackFollowupConfirmed,
        voiceSignal: startingVoice ? controller?.signal : undefined,
      }, command)
    }
    if (command.name === 'storyforge_device_cloud_backup_control') {
      const { state, result, message } = await executeApproved({ app, pending, row: started, visualInspectionConfirmed: false, githubConnectionDraft })
      await update({ state, result, message })
      return
    }
    if (command.name === 'storyforge_world_rules_draft_retry' || command.name === 'storyforge_world_rules_draft_discard'
      || command.name === 'storyforge_world_rules_read' && command.args.part === 'draft') {
      // These author actions target the exact draft that the normal save barrier is holding.
      const { state, result, message } = await app.window.withLiveAuthorState(() => executeApproved({ app, pending, row: started, visualInspectionConfirmed: false }))
      await update({ state, result, message })
      return
    }
    const { state, result, message } = command.name === 'storyforge_product_production_run' || command.name === 'storyforge_open_world_creator_run' || command.name === 'storyforge_motion_generate' || command.name === 'storyforge_comic_generate' || command.name === 'storyforge_comic_media_generate' || command.name === 'storyforge_work_prose_generate'
      || command.name === 'storyforge_product_production_performance_start' || command.name === 'storyforge_product_production_media_verify'
      || command.name === 'storyforge_work_prose_task_resume' || command.name === 'storyforge_work_chapter_after_run'
      || (command.name === 'storyforge_work_prose_candidate_decide' && pending.prose?.downstream?.policy === 'auto-with-budget'
        && !pending.prose.downstream.reason)
      || command.name === 'storyforge_work_foreshadow_generate'
      || command.name === 'storyforge_work_cultivation_progress_generate'
      || command.name === 'storyforge_town_player_reply_generate'
      || command.name === 'storyforge_town_player_director_generate'
      || command.name === 'storyforge_adventure_player_model_start'
      || command.name === 'storyforge_work_story_timeline_generate' || command.name === 'storyforge_work_story_timeline_resume'
      || command.name === 'storyforge_work_inventory_generate' || command.name === 'storyforge_work_inventory_resume'
      || command.name === 'storyforge_work_emotion_generate'
      || command.name === 'storyforge_scene_verify_generate'
      || command.name === 'storyforge_device_model_connection_test' || command.name === 'storyforge_device_model_metadata_refresh'
      || command.name === 'storyforge_device_codex_control'
      || (command.name === 'storyforge_open_world_creator_edit_generate' && command.args.edit.mode === 'agent')
      || (command.name === 'storyforge_open_world_creator_edit_control' && pending.openWorldCreator?.editControl?.sendsModel === true)
      || (command.name === 'storyforge_open_world_creator_quality_change' && command.args.change.kind === 'calibrate' && !command.args.change.reuseReceiptHash)
      || command.name === 'storyforge_work_memory_generate' || command.name === 'storyforge_work_style_start'
      || command.name === 'storyforge_node_workflow_experiment' && command.args.change.kind === 'run'
      || command.name === 'storyforge_work_style_calibration_start'
      || command.name === 'storyforge_document_reference_analysis_resume'
      || command.name === 'storyforge_document_import_parse_next'
      || command.name === 'storyforge_document_import_reference_analysis_start' && pending.document?.depth === 'deep'
      || command.name === 'storyforge_document_import_apply_to_reference' && pending.document?.depth === 'deep'
      || command.name === 'storyforge_document_reference_derived_start'
      || command.name === 'storyforge_open_world_player_model_start'
      || command.name === 'storyforge_work_cover_image_generate' || command.name === 'storyforge_world_map_paint_generate'
      || command.name === 'storyforge_longform_draft_start' || command.name === 'storyforge_longform_draft_continue'
      || command.name === 'storyforge_longform_book_start' || command.name === 'storyforge_longform_book_continue'
      || command.name === 'storyforge_longform_conversation_send' || command.name === 'storyforge_longform_conversation_start'
      || command.name === 'storyforge_longform_conversation_resume'
      || (command.name === 'storyforge_longform_candidate_change' && command.args.change.kind === 'adopt')
      || command.name === 'storyforge_story_arc_generate'
      || command.name === 'storyforge_work_character_driven_run_start'
      || command.name === 'storyforge_work_character_revision_start'
      || command.name === 'storyforge_character_relation_extract_start'
      || command.name === 'storyforge_character_lifecycle_generate'
      || command.name === 'storyforge_character_supplement_start'
      || command.name === 'storyforge_work_storyline_progress_start'
      || command.name === 'storyforge_character_generation_start'
      || command.name === 'storyforge_node_run_start' || command.name === 'storyforge_node_run_model_start' || command.name === 'storyforge_node_run_resume'
      || command.name === 'storyforge_node_run_control'
      || command.name === 'storyforge_extension_ai_start' || command.name === 'storyforge_extension_tool_start'
      || command.name === 'storyforge_extension_tool_task'
      || command.name === 'storyforge_history_analysis_start'
      || command.name === 'storyforge_work_outline_batch_start' || command.name === 'storyforge_work_outline_generation_start'
      || command.name === 'storyforge_work_scene_outline_batch_start'
      || command.name === 'storyforge_work_outline_chunked_start' || command.name === 'storyforge_work_outline_chunked_change' && Boolean(pending.model)
      || command.name === 'storyforge_work_prose_selection_start' || command.name === 'storyforge_geography_concept_generate'
      || command.name === 'storyforge_work_impact_regeneration_start'
      || command.name === 'storyforge_work_chapter_organization_start' || command.name === 'storyforge_work_consistency_start'
      || command.name === 'storyforge_world_structure_generation_start'
      || command.name === 'storyforge_work_scene_outline_workshop_generate'
      || command.name === 'storyforge_world_narrative_compile_start'
      || command.name === 'storyforge_world_narrative_compile_control' && command.args.action === 'resume'
      || command.name === 'storyforge_work_quality_start' || command.name === 'storyforge_work_quality_revise'
      || command.name === 'storyforge_work_inspiration_start'
      || command.name === 'storyforge_work_creative_rules_run_start'
      || (command.name === 'storyforge_ttrpg_scripted_media_change' && command.args.change.kind !== 'cancel')
      || command.name === 'storyforge_work_constitution_generate' || command.name === 'storyforge_work_annotation_generate'
      || command.name === 'storyforge_ttrpg_design_generate'
      || command.name === 'storyforge_ttrpg_campaign_proposals_generate'
      || isWorldOriginRunCommand(command, 'start')
      || (isWorldOriginRunCommand(command, 'change') && command.args.change.kind === 'resume')
      || ((command.name === 'storyforge_codex_production_start' || command.name === 'storyforge_codex_production_control')
        && Boolean(pending.codexProduction?.modelCategory || pending.codexProduction?.recoverySource === 'provider-receipt'))
      || (command.name === 'storyforge_ttrpg_open_audio' && command.args.action.kind === 'generate')
      || (command.name === 'storyforge_ttrpg_open_model_desk' && ['request', 'resume'].includes(command.args.action.kind))
      || (command.name === 'storyforge_device_update_control' && command.args.action !== 'install')
      // Flush author edits before execution and release the window lock so
      // authors can still use the native pause or stop-waiting controls.
      ? await app.window.withSavedAuthorState(async () => { assertMcpAuthorization(app.auth) }).then(() =>
        executeApproved({ app, pending, row: started, visualInspectionConfirmed, creatorAcknowledgements, extensionToolToken }))
      : await app.window.withSavedAuthorState(() => executeApproved({ app, pending, row: started, visualInspectionConfirmed, creatorAcknowledgements, modelConnectionDraft }))
    await update({ state, result, message })
  } catch (error) {
    const row = await readMcpReceipt(scopeKey, id)
    const direct = issue(error)
    const interruptedOnlineRequest = Boolean((row?.nativeFeedback || row?.nativeCreatorChange || row?.nativeLfgChange || row?.nativeLfgRoom || row?.nativeOnlineRoom)
      && (app.auth.signal.aborted || (app.auth.expiresAt !== null && app.auth.expiresAt <= Date.now())))
    const needVerification = Boolean(row?.nativeProductionId || row?.nativeRuntimeSessionId || row?.nativeRunId || row?.nativeWorkspaceUid || row?.nativeBackupFolder || row?.nativeVolumeUid || row?.nativeLongformDraftIntent || row?.nativeOutlineBatch || row?.nativeChapterOpening
      || row?.nativeLibraryOpen
      || row?.nativeSourceDeclarationHash || row?.nativeLayoutHash || row?.nativeAdaptationWorkCode || row?.nativeDocumentSessionId || row?.nativeComicImageRequest
      || command.name === 'storyforge_work_outline_generation_start' || command.name === 'storyforge_work_scene_outline_batch_start'
      || command.name === 'storyforge_work_outline_chunked_start' || command.name === 'storyforge_work_outline_chunked_change'
      || row?.nativeAdventurePackage || row?.nativeWorkshopInstall || row?.nativeWorkshopRemoval
      || command.name === 'storyforge_device_prompt_library_change'
      || command.name === 'storyforge_device_prompt_asset_change' || command.name === 'storyforge_device_workflow_change'
      || command.name === 'storyforge_work_style_start' || command.name === 'storyforge_work_style_control'
      || command.name === 'storyforge_work_style_profile_change'
      || command.name === 'storyforge_document_reference_analysis_activate'
      || command.name === 'storyforge_document_reference_edit' || command.name === 'storyforge_document_reference_remove'
      || command.name === 'storyforge_document_reference_analysis_discard'
      || command.name === 'storyforge_document_reference_derived_start' || command.name === 'storyforge_document_reference_derived_decide'
      || command.name === 'storyforge_open_world_player_model_start' || command.name === 'storyforge_open_world_player_model_apply'
      || command.name === 'storyforge_document_reference_analysis_prepare' || command.name === 'storyforge_document_reference_analysis_resume'
      || command.name === 'storyforge_work_style_calibration_start' || command.name === 'storyforge_work_style_calibration_save'
      || command.name === 'storyforge_open_world_creator_open' || command.name === 'storyforge_open_world_creator_draft_save'
      || command.name === 'storyforge_open_world_creator_brief_confirm'
      || command.name === 'storyforge_open_world_creator_consultation_generate' || command.name === 'storyforge_open_world_creator_consultation_change'
      || command.name === 'storyforge_document_import_prepare' || command.name === 'storyforge_document_import_apply_to_project'
      || command.name === 'storyforge_document_import_apply_to_reference' || command.name === 'storyforge_document_import_clear'
      || command.name === 'storyforge_document_import_original_restore'
      || command.name === 'storyforge_document_import_codex_adopt'
      || command.name === 'storyforge_work_chapter_save'
      || command.name === 'storyforge_work_editor_history' || command.name === 'storyforge_work_editor_replace_selection'
      || command.name === 'storyforge_work_editor_format' || command.name === 'storyforge_work_editor_mode_change'
      || command.name === 'storyforge_work_editor_insert_text' || command.name === 'storyforge_work_editor_position_change'
      || command.name === 'storyforge_world_map_view_change'
      || command.name === 'storyforge_story_core_field_save'
      || command.name === 'storyforge_worldview_field_save'
      || command.name === 'storyforge_story_core_candidate_revise'
      || command.name === 'storyforge_work_outline_write' || command.name === 'storyforge_work_outline_review'
      || command.name === 'storyforge_work_scene_outline_write'
      || command.name === 'storyforge_work_constitution_generate' || command.name === 'storyforge_work_annotation_generate'
      || command.name === 'storyforge_work_constitution_change' || command.name === 'storyforge_work_annotation_change'
      || command.name === 'storyforge_work_retrieval_policy' || command.name === 'storyforge_work_retrieval_index'
      || command.name === 'storyforge_fact_candidate_import'
      || command.name === 'storyforge_fact_decide'
      || command.name === 'storyforge_work_knowledge_create' || command.name === 'storyforge_work_knowledge_decide'
      || command.name === 'storyforge_work_inventory_write'
      || command.name === 'storyforge_work_state_write'
      || command.name === 'storyforge_work_impact_stale_apply'
      || command.name === 'storyforge_work_impact_handoff_start' || command.name === 'storyforge_work_impact_handoff_complete'
      || command.name === 'storyforge_work_memory_review'
      || command.name === 'storyforge_work_memory_foreshadow'
      || command.name === 'storyforge_work_emotion_write'
      || command.name === 'storyforge_work_emotion_generate' || command.name === 'storyforge_work_emotion_decide' || command.name === 'storyforge_work_emotion_abandon'
      || command.name === 'storyforge_scene_verify_generate' || command.name === 'storyforge_scene_verify_stop'
      || command.name === 'storyforge_work_inventory_generate' || command.name === 'storyforge_work_inventory_resume'
      || command.name === 'storyforge_work_inventory_adopt' || command.name === 'storyforge_work_inventory_abandon'
      || command.name === 'storyforge_location_write'
      || command.name === 'storyforge_geography_change'
      || command.name === 'storyforge_codex_entry_change'
      || command.name === 'storyforge_codex_category_change'
      || command.name === 'storyforge_character_create' || command.name === 'storyforge_character_update' || command.name === 'storyforge_character_remove'
      || command.name === 'storyforge_character_lifecycle_revise'
      || command.name === 'storyforge_work_character_driven_change' || command.name === 'storyforge_work_character_driven_remove'
      || command.name === 'storyforge_work_character_driven_adopt_volumes'
      || command.name === 'storyforge_character_relation_create' || command.name === 'storyforge_character_relation_update' || command.name === 'storyforge_character_relation_remove'
      || command.name === 'storyforge_story_arc_create' || command.name === 'storyforge_story_arc_update' || command.name === 'storyforge_story_arc_stage_edit' || command.name === 'storyforge_story_arc_remove'
      || command.name === 'storyforge_node_flow_create' || command.name === 'storyforge_node_flow_edit' || command.name === 'storyforge_node_flow_remove'
      || command.name === 'storyforge_node_legacy_workflow_copy' || command.name === 'storyforge_node_run_start' || command.name === 'storyforge_node_run_model_start'
      || command.name === 'storyforge_node_run_recover' || command.name === 'storyforge_node_run_resume' || command.name === 'storyforge_node_run_control'
      || command.name === 'storyforge_node_candidate_revise' || command.name === 'storyforge_node_candidate_decide'
      || command.name === 'storyforge_history_drafts_change' || command.name === 'storyforge_history_text_save'
      || isWorldOriginRunCommand(command, 'start') || isWorldOriginRunCommand(command, 'change')
      || command.name === 'storyforge_history_create' || command.name === 'storyforge_history_edit' || command.name === 'storyforge_history_remove'
      || command.name === 'storyforge_work_foreshadow_write'
      || command.name === 'storyforge_work_cultivation_progress_remove' || command.name === 'storyforge_work_cultivation_progress_generate'
      || command.name === 'storyforge_work_cultivation_progress_decide' || command.name === 'storyforge_work_cultivation_progress_abandon'
      || command.name === 'storyforge_work_cultivation_progress_context'
      || command.name === 'storyforge_work_story_timeline_write'
      || command.name === 'storyforge_work_story_timeline_generate' || command.name === 'storyforge_work_story_timeline_resume'
      || command.name === 'storyforge_work_story_timeline_adopt' || command.name === 'storyforge_work_story_timeline_abandon'
      || command.name === 'storyforge_world_structure_change'
      || command.name === 'storyforge_world_map_manual_change'
      || command.name === 'storyforge_world_power_change' || command.name === 'storyforge_world_power_remove'
      || command.name === 'storyforge_world_rules_change' || command.name === 'storyforge_world_rules_remove'
      || command.name === 'storyforge_world_rules_draft_retry' || command.name === 'storyforge_world_rules_draft_discard'
      || command.name === 'storyforge_story_arc_generate' || command.name === 'storyforge_story_arc_candidate_decide' || command.name === 'storyforge_story_arc_candidate_revise'
      || command.name === 'storyforge_comic_media_upload' || command.name === 'storyforge_comic_media_select' || command.name === 'storyforge_comic_media_remove'
      || command.name === 'storyforge_comic_start' || command.name === 'storyforge_comic_release_publish'
      || command.name === 'storyforge_screenplay_start'
      || command.name === 'storyforge_adaptation_reopen' || command.name === 'storyforge_adaptation_source_sync'
      || command.name === 'storyforge_adaptation_planning_save'
      || command.name === 'storyforge_adaptation_issue_dismiss'
      || command.name === 'storyforge_comic_editor_apply'
      || command.name === 'storyforge_comic_visual_subject_change'
      || command.name === 'storyforge_adaptation_author_review'
      || command.name === 'storyforge_screenplay_scene_edit'
      || command.name === 'storyforge_screenplay_scene_status' || command.name === 'storyforge_screenplay_release_publish'
      || command.name === 'storyforge_motion_episode_set' || command.name === 'storyforge_motion_prompt_pack_compile'
      || command.name === 'storyforge_motion_manual_save' || command.name === 'storyforge_motion_media_upload'
      || command.name === 'storyforge_motion_media_select' || command.name === 'storyforge_motion_material_remove' || command.name === 'storyforge_motion_review_decide'
      || command.name === 'storyforge_motion_prompt_edit'
      || command.name === 'storyforge_motion_release_publish'
      || command.name === 'storyforge_work_text_replace_apply' || command.name === 'storyforge_work_text_replace_undo'
      || command.name === 'storyforge_work_manuscript_replace_apply'
      || command.name === 'storyforge_work_entity_rename_apply' || command.name === 'storyforge_work_entity_rename_undo'
      || command.name === 'storyforge_project_snapshot_create'
      || command.name === 'storyforge_project_auto_snapshot_retry' || command.name === 'storyforge_project_cloud_backup_upload'
      || row?.nativeCommunityReceipt || row?.nativeFeedback || row?.nativeCreatorChange || row?.nativeLfgChange || row?.nativeLfgRoom || row?.nativeOnlineRoom
      || command.name === 'storyforge_work_cover_upload' || command.name === 'storyforge_work_cover_remove'
      || command.name === 'storyforge_work_cover_image_adopt' || command.name === 'storyforge_work_cover_image_recover'
      || command.name === 'storyforge_project_folder_snapshot_save' || command.name === 'storyforge_project_folder_reauthorize'
      || command.name === 'storyforge_project_folder_sync'
      || command.name === 'storyforge_project_folder_resolve_project' || command.name === 'storyforge_project_folder_file_adopt'
      || command.name === 'storyforge_project_folder_missing_chapters_delete'
      || command.name === 'storyforge_project_snapshot_delete' || command.name === 'storyforge_world_map_paint_generate'
      || command.name === 'storyforge_world_map_paint_adopt' || command.name === 'storyforge_world_map_paint_remove'
      || command.name === 'storyforge_world_map_paint_mode_change' || command.name === 'storyforge_world_map_paint_cache_clear'
      || command.name === 'storyforge_short_novel_release_publish'
      || command.name === 'storyforge_longform_completion_commit'
      || command.name === 'storyforge_work_info_update' || command.name === 'storyforge_workspace_update_metadata'
      || command.name === 'storyforge_short_novel_authoring_write'
      || command.name === 'storyforge_avg_revision_save' || command.name === 'storyforge_avg_revision_prepare'
      || command.name === 'storyforge_product_production_brief_save'
      || command.name === 'storyforge_short_novel_expand'
      || command.name === 'storyforge_workspace_delete' || command.name === 'storyforge_world_work_select' || command.name === 'storyforge_device_usage_clear'
      || command.name === 'storyforge_device_account_control'
      || command.name === 'storyforge_device_update_control'
      || command.name === 'storyforge_product_runtime_create' || command.name === 'storyforge_product_production_preview_open'
      || command.name === 'storyforge_town_player_action'
      || command.name === 'storyforge_avg_authoring_image_draft'
      || command.name === 'storyforge_avg_authoring_consult_archive' || command.name === 'storyforge_avg_authoring_consult_adopt'
      || command.name === 'storyforge_avg_authoring_consult_generate' || command.name === 'storyforge_work_chapter_organization_selection_save'
      || command.name === 'storyforge_avg_authoring_save' || command.name === 'storyforge_avg_authoring_world_select'
      || command.name === 'storyforge_avg_authoring_editor_save' || command.name === 'storyforge_avg_authoring_sound_change'
      || command.name === 'storyforge_avg_authoring_voice_change' || command.name === 'storyforge_avg_authoring_voice_recovery_prepare'
      || command.name === 'storyforge_avg_authoring_image_recovery_prepare'
      || command.name === 'storyforge_avg_authoring_visual_plan_change'
      || command.name === 'storyforge_avg_authoring_visual_processing_save' || command.name === 'storyforge_avg_authoring_visual_restart_prepare'
      || command.name === 'storyforge_avg_authoring_image_retain' || command.name === 'storyforge_avg_authoring_visual_retain'
      || command.name === 'storyforge_avg_authoring_assembly_prepare'
      || command.name === 'storyforge_avg_authoring_assembly_start'
      || command.name === 'storyforge_avg_authoring_assembly_input_stage' || command.name === 'storyforge_avg_authoring_media_candidate_stage'
      || command.name === 'storyforge_avg_authoring_design_proposal_stage' || command.name === 'storyforge_avg_authoring_design_proposal_refuse'
      || command.name === 'storyforge_avg_authoring_assembly_candidate_adopt'
      || command.name === 'storyforge_avg_authoring_assembly_compile' || command.name === 'storyforge_avg_authoring_assembly_preview_play'
      || command.name === 'storyforge_avg_authoring_prototype_route_confirm' || command.name === 'storyforge_avg_authoring_prototype_media_verify'
      || command.name === 'storyforge_avg_player_checkpoint_save' || command.name === 'storyforge_avg_player_fork' || command.name === 'storyforge_avg_player_save_delete'
      || command.name === 'storyforge_adventure_player_checkpoint_save' || command.name === 'storyforge_adventure_player_checkpoint_repair'
      || command.name === 'storyforge_adventure_player_fork' || command.name === 'storyforge_adventure_player_save_delete'
      || command.name === 'storyforge_adventure_package_delete'
      || command.name === 'storyforge_town_player_send' || command.name === 'storyforge_town_player_conversation_integrate'
      || command.name === 'storyforge_town_player_reply_generate' || command.name === 'storyforge_town_player_reply_decide' || command.name === 'storyforge_town_player_reply_end'
      || command.name === 'storyforge_town_player_director_generate' || command.name === 'storyforge_town_player_director_decide' || command.name === 'storyforge_town_player_director_end'
      || command.name === 'storyforge_town_player_checkpoint_save' || command.name === 'storyforge_town_player_fork'
      || command.name === 'storyforge_ttrpg_design_generate' || command.name === 'storyforge_ttrpg_design_resolve'
      || command.name === 'storyforge_product_permissions_set'
      || command.name === 'storyforge_ttrpg_authoring_rule_import'
      || command.name === 'storyforge_ttrpg_authoring_save' || command.name === 'storyforge_ttrpg_authoring_world_select'
      || command.name === 'storyforge_ttrpg_authoring_source_save' || command.name === 'storyforge_ttrpg_authoring_brief_prepare'
      || command.name === 'storyforge_town_player_save_delete' || command.name === 'storyforge_town_authoring_save'
      || command.name === 'storyforge_chat_player_save_delete' || command.name === 'storyforge_chat_player_scene_change'
      || command.name === 'storyforge_chat_player_draft_save' || command.name === 'storyforge_chat_player_draft_send'
      || command.name === 'storyforge_chat_authoring_save' || command.name === 'storyforge_chat_authoring_world_select'
      || command.name === 'storyforge_chat_authoring_source_review_confirm'
      || command.name === 'storyforge_chat_authoring_source_run_start' || command.name === 'storyforge_chat_authoring_source_run_control'
      || command.name === 'storyforge_chat_authoring_source_edit'
      || command.name === 'storyforge_chat_authoring_card_import'
      || command.name === 'storyforge_chat_experience_import'
      || command.name === 'storyforge_chat_player_upgrade_copy'
      || command.name === 'storyforge_chat_authoring_consult_generate' || command.name === 'storyforge_chat_authoring_consult_adopt'
      || command.name === 'storyforge_chat_authoring_consult_recover' || command.name === 'storyforge_chat_authoring_consult_end'
      || command.name === 'storyforge_chat_author_situation_confirm' || command.name === 'storyforge_chat_author_media_confirm'
      || command.name === 'storyforge_chat_player_voice_change' || command.name === 'storyforge_chat_player_media_generate'
      || command.name === 'storyforge_chat_player_message_change' || command.name === 'storyforge_chat_player_edit_apply' || command.name === 'storyforge_chat_player_edit_run_decide'
      || command.name === 'storyforge_chat_player_memory_change' || command.name === 'storyforge_chat_player_narrative_compare'
      || command.name === 'storyforge_chat_player_memory_generate' || command.name === 'storyforge_chat_player_memory_review_resume'
      || command.name === 'storyforge_chat_player_memory_candidate_record' || command.name === 'storyforge_chat_player_memory_run_cancel'
      || command.name === 'storyforge_chat_player_narrative_select' || command.name === 'storyforge_chat_player_narrative_resume_review'
      || command.name === 'storyforge_town_authoring_world_select' || command.name === 'storyforge_town_authoring_source_save'
      || command.name === 'storyforge_town_authoring_brief_prepare' || command.name === 'storyforge_town_authoring_consult_adopt'
      || command.name === 'storyforge_town_authoring_consult_archive' || command.name === 'storyforge_town_authoring_consult_generate')
      && !(error instanceof McpActionError)
    await update(effects.clipboardWritten || effects.localViewChanged || effects.voiceStarted || needVerification || interruptedOnlineRequest ? { state: 'needs_verification', message: 'Check the native result before retrying.' } : {
      state: direct.state, message: direct.message,
    })
    if (!app.auth.signal.aborted) {
      const message = error instanceof Error ? error.message : String(error)
      const localized = projectCopyErrorMessage(error)
      if (localized) app.onFailure(message, localized)
      else app.onFailure(message)
    }
  } finally {
    nativeClipboard?.cancel()
    app.executing.delete(id)
    finishDesktopApproval()
    if (controller) {
      app.cancellableRequests.delete(id)
      settleRequest()
    }
  }
}
