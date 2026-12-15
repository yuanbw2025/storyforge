import { createPortableResourceUidV1 } from '../../context-gateway/resource-uid'
import { generateWorkCode, generateWorkspaceUid } from '../../memory/identity'
import type { McpBackupFolderReceipt } from '../receipts'
import { isWorldOriginRunCommand, isLongformConversationCommand } from './commands'
import type { PendingRequest } from './requests'

export function approvalIdentity(id: string, pending: PendingRequest, backupFolder?: McpBackupFolderReceipt) {
  const { command, file } = pending
  const folderRestore = pending.folderRestore
  const folderIdentity = folderRestore?.origin ?? folderRestore?.selected
  const importedAdaptation = pending.importedAdaptation
  return {
    ...(backupFolder ? { nativeBackupFolder: backupFolder } : {}),
    ...(pending.folderBinding?.permission ? { nativeFolderPermission: pending.folderBinding.permission } : {}),
    ...(pending.libraryOpen ? { nativeLibraryOpen: true as const } : {}),
    ...(pending.candidateDraftSave ? { nativeCandidateDraft: pending.candidateDraftSave.native } : {}),
    ...(pending.outlineBatchRecovery ? { nativeOutlineBatch: pending.outlineBatchRecovery } : {}),
    ...(pending.chapterOpeningIntent ? { nativeChapterOpening: pending.chapterOpeningIntent } : {}),
    ...(command.name === 'storyforge_extension_change' || command.name === 'storyforge_extension_ai_start'
      || command.name === 'storyforge_extension_ai_change' || command.name === 'storyforge_extension_tool_start'
      ? { nativeExtensionOwner: command.args.owner } : {}),
    ...(command.name === 'storyforge_extension_publication_apply' ? {
      nativeExtensionOwner: command.args.selection.kind === 'world-semantics' ? 'world' as const : 'work' as const,
    } : {}),
    ...(pending.workshopWorkflow ? { nativeExtensionWorkflow: true as const } : {}),
    ...(file?.kind === 'workshop-package' ? { nativeWorkshopInstall: [{
      pluginId: file.preview.pluginId, version: file.preview.version, digest: file.digest,
    }] } : {}),
    ...(pending.workshop?.kind === 'uninstall' ? { nativeWorkshopRemoval: pending.workshop.package } : {}),
    ...(command.name === 'storyforge_adventure_package_import' && file?.kind === 'adventure-package' ? {
      nativeAdventurePackage: { releaseHash: file.preview.releaseHash, candidateHash: file.preview.candidateHash },
    } : {}),
    ...(command.name === 'storyforge_project_import_backup' || command.name === 'storyforge_project_import_original' || command.name === 'storyforge_project_import_world_package'
      || command.name === 'storyforge_workspace_create' || command.name === 'storyforge_work_world_derive'
      || command.name === 'storyforge_workspace_create_motion_drama' || command.name === 'storyforge_workspace_create_motion_drama_from_file'
      || command.name === 'storyforge_project_snapshot_restore' || command.name === 'storyforge_project_cloud_backup_restore'
      || command.name === 'storyforge_device_cloud_backup_restore'
      ? { nativeWorkspaceUid: generateWorkspaceUid() } : {}),
    ...(file ? { nativeSourceSha256: file.digest } : {}),
    ...(importedAdaptation ? {
      nativeWorkspaceUid: importedAdaptation.staged?.workspaceUid ?? generateWorkspaceUid(),
      nativeAdaptationWorkCode: importedAdaptation.staged?.workCode ?? generateWorkCode(),
      ...(importedAdaptation.original ? { nativeSourceSha256: importedAdaptation.original.digest } : {}),
    } : {}),
    ...(command.name === 'storyforge_document_reference_analysis_prepare' ? { nativeReferenceId: command.args.referenceId } : {}),
    ...(command.name === 'storyforge_document_reference_analysis_resume'
      ? { nativeReferenceId: command.args.referenceId, nativeRunId: command.args.runId } : {}),
    ...(command.name === 'storyforge_work_cover_image_adopt'
      ? { nativeCoverAdoption: { draftId: command.args.draftId, operationKey: crypto.randomUUID() } } : {}),
    ...(command.name === 'storyforge_work_cover_image_recover' ? { nativeRunId: command.args.runId } : {}),
    ...(file?.kind === 'creator-media' ? { nativeCreatorMediaStage: { artifactKey: file.preview.artifactKey, slotKey: file.preview.slotKey,
      mediaRequirementsHash: file.preview.mediaRequirementsHash, fileName: file.fileName } } : {}),
    ...(file?.kind === 'workspace-package' ? {
      nativeWorkspaceUid: file.preview.workspaceUid, nativeWorkspacePackageHash: file.preview.packageHash,
    } : {}),
    ...(folderRestore && folderIdentity ? { nativeWorkspaceUid: folderIdentity.workspaceUid,
      nativeWorkspacePackageHash: folderIdentity.packageHash, nativeSourceSha256: folderIdentity.sourceSha256,
      nativeFolderRestore: { originalOperationId: folderRestore.origin?.operationId ?? id, handle: folderRestore.handle },
    } : {}),
    ...(pending.folderChapterDeletion ? { nativeFolderChapterDeletion: {
      originalOperationId: pending.folderChapterDeletion.origin?.originalOperationId ?? id,
      handle: pending.folderChapterDeletion.handle,
    } } : {}),
    ...(pending.cloudBackupRestore ? { nativeCloudBackupRevision: pending.cloudBackupRestore.review.revision,
      nativeSourceSha256: pending.cloudBackupRestore.review.sourceSha256 } : {}),
    ...(pending.cloudBackupUpload ? { nativeSourceSha256: pending.cloudBackupUpload.review.sourceSha256 } : {}),
    ...((pending.communitySubmission || pending.communityAction) ? {
      nativeCommunityReceipt: pending.communitySubmission?.receipt ?? pending.communityAction?.receipt,
    } : {}),
    ...(command.name === 'storyforge_geography_concept_generate' ? { nativeGeographyConcept: {
      worldGroupId: command.args.worldGroupId ?? null, sourceRevision: command.args.expectedRevision,
    } } : {}),
    ...(command.name === 'storyforge_project_snapshot_restore' ? {
      nativeSnapshotId: command.args.snapshotId, nativeSourceSha256: command.args.sourceSha256,
    } : {}),
    ...(command.name === 'storyforge_work_text_replace_undo' || command.name === 'storyforge_work_entity_rename_undo'
      ? { nativeSnapshotId: command.args.snapshotId } : {}),
    ...((command.name === 'storyforge_world_map_paint_adopt' || command.name === 'storyforge_world_map_paint_cache_clear') && pending.atlasPaint ? {
      ...(pending.atlasPaint.temporary ? { nativeAtlasPaintTemporary: true as const } : {}),
      nativeAtlasPaintTarget: {
        worldNodeId: pending.atlasPaint.worldNodeId, expectedRevision: pending.atlasPaint.expectedRevision,
        style: pending.atlasPaint.style, symbols: pending.atlasPaint.symbols, geometry: pending.atlasPaint.geometry,
      },
    } : {}),
    ...(file?.kind === 'world-package' ? { nativeSourceDeclarationHash: file.preview.declaration.declarationHash } : {}),
    ...(file?.kind === 'atlas-reference' ? { nativeLayoutHash: file.preview.referenceHash } : {}),
    ...(file?.kind === 'original' ? { nativeOriginalChapterCount: file.preview.chapterCount } : {}),
    ...(command.name === 'storyforge_work_append_original' ? { nativeVolumeUid: createPortableResourceUidV1('outline-node') } : {}),
    ...(command.name === 'storyforge_work_world_derive' ? { nativeDerivedRelease: command.args.publish === true } : {}),
    ...(command.name === 'storyforge_adaptation_create' || command.name === 'storyforge_workspace_create_motion_drama'
      || command.name === 'storyforge_workspace_create_motion_drama_from_file' ? { nativeAdaptationWorkCode: generateWorkCode() } : {}),
    ...(command.name === 'storyforge_adaptation_create' ? { nativeAdaptationReceiptRequired: true as const } : {}),
    ...(command.name === 'storyforge_document_import_parse_next' || command.name === 'storyforge_document_import_candidate_adopt'
      ? { nativeDocumentSessionId: command.args.sessionId, nativeDocumentChunkIndex: command.args.chunkIndex } : {}),
    ...(command.name === 'storyforge_document_import_cancel' || command.name === 'storyforge_document_import_reference_analysis_start'
      || command.name === 'storyforge_document_import_apply_to_reference'
      ? { nativeDocumentSessionId: command.args.sessionId } : {}),
    ...(command.name === 'storyforge_document_import_parse_next'
      ? { nativeDocumentSourceTextHash: command.args.sourceTextHash, nativeDocumentParseBound: true as const } : {}),
    ...(command.name === 'storyforge_document_import_candidate_adopt' ? { nativeDocumentCandidateHash: command.args.candidateHash,
      nativeDocumentReviewedResultHash: pending.documentReviewedResultHash } : {}),
    ...(pending.libraryChange && pending.libraryChange.kind !== 'genre'
      ? { nativePromptImport: { library: pending.libraryChange.kind, count: pending.libraryChange.count } } : {}),
    ...('productionId' in command.args ? { nativeProductionId: command.args.productionId } : {}),
    ...(pending.openWorldCreatorStart ? { nativeProductionId: pending.openWorldCreatorStart.productionId,
      nativeOpenWorldCreatorStartCommandId: pending.openWorldCreatorStart.commandId } : {}),
    ...(command.name === 'storyforge_open_world_creator_consultation_generate' || command.name === 'storyforge_open_world_creator_consultation_change'
      ? { nativeCreatorConversationId: command.args.conversationId } : {}),
    ...(command.name === 'storyforge_ttrpg_production_original_retain' && pending.ttrpgProductionOriginal ? {
      nativeBuildId: command.args.buildId, nativeTtrpgOriginalCapture: { taskKey: pending.ttrpgProductionOriginal.taskKey,
        runId: pending.ttrpgProductionOriginal.runId, attempt: pending.ttrpgProductionOriginal.attempt },
    } : {}),
    ...(command.name === 'storyforge_ttrpg_production_revision_apply' ? { nativeBuildId: command.args.buildId,
      nativeTtrpgProductionRevisionKind: command.args.change.kind } : {}),
    ...(command.name === 'storyforge_open_world_creator_edit_control' &&
      (command.args.decision.kind === 'cancel-intake' || command.args.decision.kind === 'abandon-unknown') ? {
        nativeCreatorEditIntakeClosure: { kind: command.args.decision.kind, intakeHash: command.args.decision.intakeHash,
          expectedSequence: command.args.expectedSequence },
      } : {}),
    ...(command.name === 'storyforge_product_production_run' || command.name === 'storyforge_product_production_resolve_blocker' ||
      command.name === 'storyforge_product_production_resume' || command.name === 'storyforge_product_production_playtest_confirm' ||
      command.name === 'storyforge_product_production_performance_start' || command.name === 'storyforge_product_production_preview_open' ||
      command.name === 'storyforge_product_production_media_verify' ||
      command.name === 'storyforge_open_world_creator_run' ||
      command.name === 'storyforge_open_world_creator_publish' || command.name === 'storyforge_open_world_creator_quality_change' ||
      command.name === 'storyforge_open_world_creator_play' ||
      command.name === 'storyforge_open_world_creator_visual_confirm' ||
      command.name === 'storyforge_adventure_author_visual_confirm' ||
      command.name === 'storyforge_open_world_creator_media_stage' || command.name === 'storyforge_open_world_creator_media_start' ||
      command.name === 'storyforge_open_world_creator_rebuild' || command.name === 'storyforge_open_world_creator_resume' ||
      command.name === 'storyforge_open_world_creator_edit_generate' || command.name === 'storyforge_open_world_creator_edit_control' ||
      command.name === 'storyforge_avg_authoring_assembly_input_stage' || command.name === 'storyforge_avg_authoring_media_candidate_stage' ||
      command.name === 'storyforge_avg_authoring_design_proposal_stage' || command.name === 'storyforge_avg_authoring_design_proposal_refuse' ||
      command.name === 'storyforge_avg_authoring_assembly_candidate_adopt' || command.name === 'storyforge_avg_authoring_assembly_compile' ||
      command.name === 'storyforge_avg_authoring_assembly_preview_play' || command.name === 'storyforge_avg_authoring_prototype_route_confirm' ||
      command.name === 'storyforge_avg_authoring_prototype_media_verify' ? { nativeBuildId: command.args.buildId } : {}),
    ...(command.name === 'storyforge_avg_authoring_assembly_compile' ? { nativeAvgAssemblyPlanHash: command.args.planHash } : {}),
    ...(command.name === 'storyforge_open_world_player_action' || command.name === 'storyforge_open_world_player_resume'
      || command.name === 'storyforge_open_world_player_model_start' || command.name === 'storyforge_open_world_player_model_apply'
      || command.name === 'storyforge_avg_player_action' || command.name === 'storyforge_adventure_player_action' || command.name === 'storyforge_town_player_action' || command.name === 'storyforge_chat_player_send'
      || command.name === 'storyforge_open_world_player_checkpoint_save' || command.name === 'storyforge_open_world_player_fork'
      || command.name === 'storyforge_open_world_player_migrate'
      || command.name === 'storyforge_open_world_player_checkpoint_repair' || command.name === 'storyforge_open_world_player_checkpoint_delete'
      || command.name === 'storyforge_open_world_player_save_delete' || command.name === 'storyforge_open_world_player_head_repair'
      || command.name === 'storyforge_avg_player_checkpoint_save' || command.name === 'storyforge_avg_player_fork'
      || command.name === 'storyforge_adventure_player_checkpoint_save' || command.name === 'storyforge_adventure_player_checkpoint_repair'
      || command.name === 'storyforge_adventure_player_fork'
      || command.name === 'storyforge_adventure_player_model_start' || command.name === 'storyforge_adventure_player_model_decide'
      || command.name === 'storyforge_adventure_player_model_cancel'
      || command.name === 'storyforge_town_player_checkpoint_save' || command.name === 'storyforge_town_player_fork'
      || command.name === 'storyforge_town_player_send' || command.name === 'storyforge_town_player_conversation_integrate'
      || command.name === 'storyforge_town_player_reply_generate' || command.name === 'storyforge_town_player_reply_decide' || command.name === 'storyforge_town_player_reply_end'
      || command.name === 'storyforge_town_player_director_generate' || command.name === 'storyforge_town_player_director_decide' || command.name === 'storyforge_town_player_director_end'
      || command.name === 'storyforge_chat_player_checkpoint_save' || command.name === 'storyforge_chat_player_fork' || command.name === 'storyforge_chat_player_reply_generate'
      || command.name === 'storyforge_chat_player_reply_decide' || command.name === 'storyforge_ttrpg_open_discussion_send'
      || command.name === 'storyforge_ttrpg_open_manual_propose' || command.name === 'storyforge_ttrpg_open_manual_resume' || command.name === 'storyforge_ttrpg_open_risk_decide'
      || command.name === 'storyforge_ttrpg_open_private_choice_disclose' || command.name === 'storyforge_ttrpg_open_consequence_choose'
      || command.name === 'storyforge_ttrpg_open_effect_propose' || command.name === 'storyforge_ttrpg_open_effect_decide'
      || command.name === 'storyforge_ttrpg_open_settle' || command.name === 'storyforge_ttrpg_open_host_narrate' || command.name === 'storyforge_ttrpg_open_finish_turn'
      || command.name === 'storyforge_ttrpg_open_kp_generate' || command.name === 'storyforge_ttrpg_open_kp_adopt' || command.name === 'storyforge_ttrpg_open_hosting_change'
      || command.name === 'storyforge_ttrpg_open_safety_change' || command.name === 'storyforge_ttrpg_open_seat_claim' || command.name === 'storyforge_ttrpg_open_start'
      || command.name === 'storyforge_ttrpg_open_continuation_start' || command.name === 'storyforge_ttrpg_open_stage_change'
      || command.name === 'storyforge_ttrpg_open_intent_generate' || command.name === 'storyforge_ttrpg_open_intent_adopt'
      || command.name === 'storyforge_ttrpg_open_intent_clarify' || command.name === 'storyforge_ttrpg_open_intent_reject'
      || command.name === 'storyforge_ttrpg_open_table_recover'
      || command.name === 'storyforge_ttrpg_open_audio'
      || command.name === 'storyforge_ttrpg_open_model_desk'
      || command.name === 'storyforge_ttrpg_open_model_cancel'
      || command.name === 'storyforge_ttrpg_open_checkpoint_save' || command.name === 'storyforge_ttrpg_open_fork'
      ? { nativeRuntimeSessionId: command.args.sessionId } : {}),
    ...(command.name === 'storyforge_open_world_player_resume' ? { nativeOpenWorldPendingCommand: {
      commandId: command.args.commandId, requestFingerprint: command.args.requestFingerprint } } : {}),
    ...(command.name === 'storyforge_chat_player_message_change' || command.name === 'storyforge_chat_player_edit_apply'
      ? { nativeRuntimeSessionId: pending.chatPlayer?.historyEdit?.sourceSessionId ?? command.args.sessionId } : {}),
    ...(command.name === 'storyforge_chat_player_edit_run_decide' ? { nativeRuntimeSessionId: command.args.sessionId, nativeRunId: command.args.runId,
      ...(command.args.action.kind !== 'resume-review' && { nativeChatReplyDecision: command.args.action.kind === 'adopt' ? 'adopt' as const : 'discard' as const }) } : {}),
    ...(command.name === 'storyforge_chat_player_narrative_compare' || command.name === 'storyforge_chat_player_memory_change' || command.name === 'storyforge_chat_player_scene_change' ||
      command.name === 'storyforge_chat_player_media_generate' || command.name === 'storyforge_chat_player_memory_generate' ||
      command.name === 'storyforge_chat_player_draft_save' || command.name === 'storyforge_chat_player_draft_send' ||
      (command.name === 'storyforge_chat_player_voice_session_control' && command.args.action.kind === 'confirm-transcript')
      ? { nativeRuntimeSessionId: command.args.sessionId } : {}),
    ...(command.name === 'storyforge_chat_player_memory_review_resume' || command.name === 'storyforge_chat_player_memory_candidate_record' ||
      command.name === 'storyforge_chat_player_memory_run_cancel' ? { nativeRuntimeSessionId: command.args.sessionId, nativeRunId: command.args.runId } : {}),
    ...(command.name === 'storyforge_chat_player_narrative_resume_review' || command.name === 'storyforge_chat_player_narrative_select' ||
      command.name === 'storyforge_chat_player_narrative_cancel' ? {
        nativeRuntimeSessionId: command.args.sessionId, nativeRunId: command.args.runId,
        ...(command.name === 'storyforge_chat_player_narrative_select' && { nativeChatNarrativeOption: command.args.optionKey }),
      } : {}),
    ...(command.name === 'storyforge_chat_authoring_source_run_start' ? { nativeChatSourceTask: command.args.action.task } : {}),
    ...(command.name === 'storyforge_chat_authoring_source_run_control' ? { nativeChatSourceTask: command.args.task } : {}),
    ...(command.name === 'storyforge_chat_authoring_source_edit' && 'runId' in command.args.action ? {
      nativeRunId: command.args.action.runId, nativeChatSourceTask: command.args.action.kind === 'adopt-role-profile' ? 'role-profile' as const : 'source-unit-confirmation' as const,
    } : {}),
    ...(command.name === 'storyforge_adventure_player_model_decide' ? { nativeAdventureDecision: command.args.decision } : {}),
    ...(command.name === 'storyforge_town_player_reply_decide' || command.name === 'storyforge_town_player_reply_end'
      ? { nativeRunId: command.args.runId, nativeChatReplyDecision: command.name === 'storyforge_town_player_reply_end' ? 'discard' as const : command.args.decision } : {}),
    ...(command.name === 'storyforge_town_player_director_decide' || command.name === 'storyforge_town_player_director_end'
      ? { nativeRunId: command.args.runId, nativeChatReplyDecision: command.name === 'storyforge_town_player_director_end' ? 'discard' as const : command.args.decision } : {}),
    ...(command.name === 'storyforge_town_authoring_consult_end' ? { nativeRunId: command.args.runId } : {}),
    ...(command.name === 'storyforge_screenplay_candidate_decide' ? { nativeScreenplayRecoveryOperationId: command.args.recoverOperationId } : {}),
    ...(pending.comicImageReview ? { nativeComicImageRequest: { hash: pending.comicImageReview.requestHash, count: pending.comicImageReview.count } } : {}),
    ...(command.name === 'storyforge_comic_candidate_decide' ? { nativeComicRecoveryOperationId: command.args.recoverOperationId } : {}),
    ...(command.name === 'storyforge_motion_candidate_decide' ? { nativeMotionRecoveryOperationId: command.args.recoverOperationId } : {}),
    ...(command.name === 'storyforge_product_production_brief_save' && command.args.existing
      ? { nativeProductionId: command.args.existing.productionId } : {}),
    ...((command.name === 'storyforge_work_prose_generate' || command.name === 'storyforge_work_prose_task_resume'
      || command.name === 'storyforge_work_prose_task_end') ? { nativeProseChapterId: command.args.chapterId } : {}),
    ...(command.name === 'storyforge_work_prose_selection_start' || command.name === 'storyforge_work_prose_selection_change'
      ? { nativeProseChapterId: command.args.chapterId, ...(command.name === 'storyforge_work_prose_selection_change' && { nativeRunId: command.args.runId }) } : {}),
    ...(command.name === 'storyforge_work_chapter_after_candidate_adopt' || command.name === 'storyforge_work_chapter_after_skip' ? {
      nativeProseChapterId: command.args.chapterId, nativeParentRunId: command.args.parentRunId, nativeRunId: command.args.childRunId,
    } : {}),
    ...(command.name === 'storyforge_work_foreshadow_candidate_decide' || command.name === 'storyforge_work_foreshadow_abandon'
      ? { nativeRunId: command.args.runId, nativeForeshadowDecision: command.name === 'storyforge_work_foreshadow_abandon' ? 'abandon' as const : command.args.decision.action } : {}),
    ...(command.name === 'storyforge_work_cultivation_progress_decide' || command.name === 'storyforge_work_cultivation_progress_abandon'
      ? { nativeRunId: command.args.runId, nativeCultivationProgressDecision: command.name === 'storyforge_work_cultivation_progress_abandon' ? 'abandon' as const : command.args.decision.action } : {}),
    ...(command.name === 'storyforge_work_story_timeline_adopt' ? { nativeTimelineSelection: {
      candidateHash: command.args.candidateHash, selectedIndexes: command.args.selectedIndexes,
    } } : {}),
    ...((command.name === 'storyforge_open_world_player_action' || command.name === 'storyforge_open_world_player_model_apply') && command.args.consultDirector
      ? { nativeOpenWorldDirector: true as const } : {}),
    ...(command.name === 'storyforge_work_inventory_adopt' ? { nativeInventorySelection: {
      candidateHash: command.args.candidateHash, selectedIndexes: command.args.selectedIndexes,
    } } : {}),
    ...(command.name === 'storyforge_work_emotion_decide' ? { nativeEmotionDecision: { candidateHash: command.args.candidateHash,
      decision: command.args.decision } } : {}),
    ...(command.name === 'storyforge_scene_verify_generate' || command.name === 'storyforge_scene_verify_stop' ? {
      nativeSceneVerificationGroupId: command.args.worldGroupId ?? null,
      nativeSceneVerificationReportId: command.name === 'storyforge_scene_verify_generate' ? id : command.args.reportId,
    } : {}),
    ...(command.name === 'storyforge_work_impact_review' ? { nativeImpactAuthorReview: pending.nativeImpactAuthorReview } : {}),
    ...(command.name === 'storyforge_work_impact_handoff_start' || command.name === 'storyforge_work_impact_handoff_complete'
      ? { nativeImpactHandoff: { chapterId: command.args.chapterId, targetHash: pending.impactHandoff!.revision },
        ...(command.name === 'storyforge_work_impact_handoff_complete' ? { nativeRunId: command.args.runId } : {}) } : {}),
    ...(command.name === 'storyforge_work_impact_patch_create' || command.name === 'storyforge_work_impact_patch_decide'
      || command.name === 'storyforge_work_impact_rebuild_start' || command.name === 'storyforge_work_impact_rebuild_resume'
      || command.name === 'storyforge_work_impact_regeneration_start' || command.name === 'storyforge_work_impact_regeneration_decide'
      || command.name === 'storyforge_work_memory_generate' || command.name === 'storyforge_work_memory_decide' || command.name === 'storyforge_work_memory_abandon'
      ? { nativeProseChapterId: command.args.chapterId } : {}),
    ...(command.name === 'storyforge_work_impact_patch_decide' ? { nativeImpactPatchDecision: {
      candidateHash: command.args.candidateHash, decision: command.args.decision,
    } } : {}),
    ...(command.name === 'storyforge_work_impact_regeneration_decide' ? {
      nativeRunId: command.args.runId, nativeImpactRegenerationDecision: command.args.decision,
    } : {}),
    ...(command.name === 'storyforge_work_memory_decide' || command.name === 'storyforge_work_memory_abandon' ? {
      nativeChapterMemoryDecision: command.name === 'storyforge_work_memory_decide' ? command.args.decision : 'abandon' as const,
    } : {}),
    ...(command.name === 'storyforge_work_style_control' ? { nativeStyleDecision: command.args.decision } : {}),
    ...(command.name === 'storyforge_document_reference_derived_start' || command.name === 'storyforge_document_reference_derived_decide'
      ? { nativeReferenceDerivedOperation: { referenceId: command.args.referenceId, analysisRunId: command.args.analysisRunId, mode: command.args.mode,
        ...(command.name === 'storyforge_document_reference_derived_decide' && { decision: command.args.decision }) } } : {}),
    ...(command.name === 'storyforge_work_chapter_organization_start'
      || command.name === 'storyforge_work_consistency_start' || command.name === 'storyforge_work_consistency_resume'
      ? { nativeProseChapterId: command.args.chapterId } : {}),
    ...(command.name === 'storyforge_work_chapter_organization_adopt'
      ? { nativeProseChapterId: command.args.chapterId, nativeRunId: command.args.runId } : {}),
    ...(command.name === 'storyforge_work_quality_start' || command.name === 'storyforge_work_quality_revise'
      ? { nativeProseChapterId: command.args.chapterId } : {}),
    ...(command.name === 'storyforge_work_quality_abandon'
      ? { nativeProseChapterId: command.args.chapterId, nativeRunId: command.args.runId } : {}),
    ...(command.name === 'storyforge_work_inspiration_run_change' || command.name === 'storyforge_work_creative_rules_run_change'
      ? { nativeRunId: command.args.runId } : {}),
    ...(command.name === 'storyforge_character_lifecycle_decide' ? { nativeCharacterLifecycleDecision: command.args.decision } : {}),
    ...(command.name === 'storyforge_character_relation_extract_change' && command.args.decision.kind === 'resume'
      ? { nativeCharacterRelationResumeOperationId: command.args.decision.originalOperationId } : {}),
    ...(command.name === 'storyforge_work_chapter_after_run' ? {
      nativeProseChapterId: command.args.chapterId, nativeParentRunId: command.args.parentRunId,
    } : {}),
    ...('worldNodeId' in command.args ? { nativeNodeId: command.args.worldNodeId } : {}),
    ...(pending.mapAdoptionOrigin ? { nativeMapAdoptionOrigin: pending.mapAdoptionOrigin } : {}),
    ...(command.name === 'storyforge_world_map_recover' && pending.worldMapRecovery ? {
      nativeMapRecovery: { worldGroupId: pending.worldMapRecovery.worldGroupId, expectedLastSequence: command.args.expectedLastSequence,
        change: command.args.change },
    } : {}),
    ...('runId' in command.args && command.name !== 'storyforge_short_novel_candidate_read' ? { nativeRunId: command.args.runId } : {}),
    ...(isLongformConversationCommand(command) ? { nativeConversationGroupId: command.args.worldGroupId ?? null } : {}),
    ...(command.name === 'storyforge_history_drafts_change' ? { nativeHistoryDraftGroupId: command.args.worldGroupId ?? null } : {}),
    ...(isWorldOriginRunCommand(command, 'change') ? { nativeRunId: command.args.runId,
      nativeWorldOriginRunChange: { action: command.args.change.kind, sequence: command.args.expectedLastSequence } } : {}),
    ...(command.name === 'storyforge_longform_candidate_change' ? { nativeLongformCandidate: { eventId: command.args.candidateEventId,
      worldGroupId: command.args.worldGroupId, change: command.args.change.kind } } : {}),
  }
}
