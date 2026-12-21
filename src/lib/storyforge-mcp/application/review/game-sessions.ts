import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { hashCanonicalValueInTransactionV1 } from '../../../agent/run/hash'
import { readAuthorizedWorkspace } from '../../authorization'
import { captureMcpModel } from '../../model'
import type { RequestedCommand } from '../commands'
import type { PendingRequest } from '../requests'
import type { McpSession } from '../session'

export async function prepareGameSessionsReview(app: McpSession, command: RequestedCommand, pending: PendingRequest): Promise<void> {
  if (command.name === 'storyforge_town_player_action' || command.name === 'storyforge_town_player_history') {
    const { checkMcpTownAction, readMcpTownHistory } = await import('../../town-player')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.townPlayer = command.name === 'storyforge_town_player_action'
      ? (await checkMcpTownAction(owner, command.args)).review : (await readMcpTownHistory(owner, command.args)).review
  }
  if (command.name === 'storyforge_town_player_checkpoint_save' || command.name === 'storyforge_town_player_fork') {
    const { checkMcpTownCheckpoint, checkMcpTownFork } = await import('../../town-player')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.townPlayer = command.name === 'storyforge_town_player_checkpoint_save'
      ? (await checkMcpTownCheckpoint(owner, command.args)).review : (await checkMcpTownFork(owner, command.args)).review
  }
  if (command.name === 'storyforge_adventure_player_action' || command.name === 'storyforge_adventure_player_history') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const { previewMcpAdventureAction, readMcpAdventureHistory } = await import('../../adventure-player')
    pending.adventurePlayer = command.name === 'storyforge_adventure_player_action'
      ? (await previewMcpAdventureAction(owner, command.args)).review : (await readMcpAdventureHistory(owner, command.args)).review
  }
  if (command.name === 'storyforge_adventure_player_checkpoint_save' || command.name === 'storyforge_adventure_player_checkpoint_repair' ||
    command.name === 'storyforge_adventure_player_fork' || command.name === 'storyforge_adventure_player_save_delete' ||
    command.name === 'storyforge_adventure_player_media_read') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../adventure-save-data')
    switch (command.name) {
      case 'storyforge_adventure_player_checkpoint_save': pending.adventurePlayer = (await native.previewMcpAdventureCheckpoint(owner, command.args)).review; break
      case 'storyforge_adventure_player_checkpoint_repair': pending.adventurePlayer = (await native.previewMcpAdventureRepair(owner, command.args)).review; break
      case 'storyforge_adventure_player_fork': pending.adventurePlayer = (await native.previewMcpAdventureFork(owner, command.args)).review; break
      case 'storyforge_adventure_player_save_delete': pending.adventurePlayer = (await native.previewMcpAdventureSaveRemoval(owner, command.args)).review; break
      case 'storyforge_adventure_player_media_read': pending.adventurePlayer = (await native.previewMcpAdventureMedia(owner, command.args)).review; break
    }
  }
  if (command.name === 'storyforge_adventure_player_model_start' || command.name === 'storyforge_adventure_player_model_candidate_read' ||
    command.name === 'storyforge_adventure_player_model_response_read' || command.name === 'storyforge_adventure_player_model_decide' ||
    command.name === 'storyforge_adventure_player_model_cancel') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../adventure-model')
    if (command.name === 'storyforge_adventure_player_model_start') {
      const { review, category } = await native.previewMcpAdventureModelStart(owner, command.args)
      pending.adventurePlayer = review
      pending.model = await captureMcpModel(category, owner.scope.projectId)
    } else if (command.name === 'storyforge_adventure_player_model_response_read') {
      pending.adventurePlayer = (await native.readMcpAdventureModelResponse(owner, command.args)).review
    } else if (command.name === 'storyforge_adventure_player_model_cancel') {
      pending.adventurePlayer = await native.previewMcpAdventureModelCancel(owner, command.args)
    } else {
      pending.adventurePlayer = (await native.readMcpAdventureModelCandidate(owner, command.args)).review
    }
  }
  if (command.name === 'storyforge_chat_authoring_read' || command.name === 'storyforge_chat_authoring_save' ||
    command.name === 'storyforge_chat_authoring_world_select' || command.name === 'storyforge_chat_authoring_source_review_confirm' ||
    command.name === 'storyforge_chat_authoring_world_choices' || command.name === 'storyforge_chat_authoring_source_options' ||
    command.name === 'storyforge_chat_authoring_source_review_read') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../chat-authoring')
    if (command.name === 'storyforge_chat_authoring_read') pending.chatAuthoring = (await native.readMcpChatAuthoring(owner, command.args)).consent
    else if (command.name === 'storyforge_chat_authoring_save') pending.chatAuthoring = (await native.previewMcpChatAuthoringSave(owner, command.args)).consent
    else if (command.name === 'storyforge_chat_authoring_world_select') pending.chatAuthoring = (await native.previewMcpChatWorldSelection(owner, command.args)).consent
    else if (command.name === 'storyforge_chat_authoring_source_review_confirm') pending.chatAuthoring = (await native.previewMcpChatSourceReview(owner, command.args)).consent
    else {
      const kind = command.name === 'storyforge_chat_authoring_world_choices' ? 'world-choices' :
        command.name === 'storyforge_chat_authoring_source_options' ? 'source-options' : 'source-review'
      pending.chatAuthoring = (await native.readMcpChatAuthoringDisclosure(owner, command.args, kind)).consent
    }
  }
  if (command.name === 'storyforge_chat_authoring_card_import') {
    const { previewMcpChatCardImport } = await import('../../chat-authoring')
    pending.chatAuthoring = (await previewMcpChatCardImport(await readAuthorizedWorkspace(app.auth), command.args)).consent
  }
  if (command.name === 'storyforge_chat_authoring_source_run_start' || command.name === 'storyforge_chat_authoring_source_run_read' ||
    command.name === 'storyforge_chat_authoring_source_run_control' || command.name === 'storyforge_chat_authoring_source_edit' ||
    command.name === 'storyforge_chat_authoring_source_state_read') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../chat-source-authoring')
    if (command.name === 'storyforge_chat_authoring_source_run_start') {
      const { title, label, review, contextHash } = await native.previewMcpChatSourceStart(owner, command.args)
      pending.target = title
      pending.chatSourceContextHash = contextHash
      pending.model = await captureMcpModel(native.mcpChatSourceModelCategory(command.args.action.task), owner.scope.projectId)
      pending.authorText = { field: { label, value: JSON.stringify(review, null, 2) } }
    } else if (command.name === 'storyforge_chat_authoring_source_run_read') {
      const read = await native.readMcpChatSourceOutput(owner, command.args)
      pending.target = read.title
      pending.authorText = { field: { label: `${read.label} · #${read.summary.runId}`, value: read.value } }
    } else if (command.name === 'storyforge_chat_authoring_source_state_read') {
      const read = await native.readMcpChatSourceState(owner, command.args)
      pending.target = read.title
      pending.authorText = { field: { label: read.kind === 'role-profiles' ? new ProjectCopyText('/source_8db9eea977559135e57f8c76', '已保存的人物整理') : new ProjectCopyText('/source_5fb39ac51b2e8eaaec939bf9', '已确认的事实与知情范围'), value: read.value } }
    } else {
      const { title, label, review } = command.name === 'storyforge_chat_authoring_source_edit' ? await native.previewMcpChatSourceEdit(owner, command.args)
        : await native.previewMcpChatSourceControl(owner, command.args)
      pending.target = title
      pending.authorText = { field: { label, value: JSON.stringify(review, null, 2),
        ...(command.name === 'storyforge_chat_authoring_source_run_control' && { proposed: command.args.action === 'end' ? new ProjectCopyText('/source_0196c284e64372f60e8176dd', '结束本次资料整理。') : new ProjectCopyText('/source_869395296a16be6ec34586b1', '恢复已经留存的原结果。') }) } }
    }
  }
  if (command.name === 'storyforge_chat_experience_import' || command.name === 'storyforge_chat_experience_export') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const { assertMcpChatExperienceOwner, previewMcpChatExperienceExport } = await import('../../chat-experience')
    assertMcpChatExperienceOwner(owner)
    pending.target = owner.work.title
    if (command.name === 'storyforge_chat_experience_export') pending.chatExperience = await previewMcpChatExperienceExport(owner, command.args)
  }
  if (command.name === 'storyforge_chat_player_upgrade_copy') {
    const { previewMcpChatUpgrade } = await import('../../chat-upgrade')
    pending.chatUpgrade = await previewMcpChatUpgrade(await readAuthorizedWorkspace(app.auth), command.args)
  }
  if (command.name === 'storyforge_chat_player_open') {
    const { prepareMcpChatPlayerPath } = await import('../../chat-player')
    const { view } = await prepareMcpChatPlayerPath(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = view.title
  }
  if (command.name === 'storyforge_chat_author_consultation_evidence_read') {
    const { readMcpChatConsultationEvidence } = await import('../../chat-consultation')
    pending.chatConsultation = (await readMcpChatConsultationEvidence(await readAuthorizedWorkspace(app.auth), command.args)).consent
  }
  if (command.name === 'storyforge_chat_authoring_consult_generate' || command.name === 'storyforge_chat_authoring_consult_candidate_read' ||
    command.name === 'storyforge_chat_authoring_consult_response_read' || command.name === 'storyforge_chat_authoring_consult_adopt' ||
    command.name === 'storyforge_chat_authoring_consult_recover' || command.name === 'storyforge_chat_authoring_consult_end' ||
    command.name === 'storyforge_chat_authoring_consult_legacy_read') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../chat-consultation')
    if (command.name === 'storyforge_chat_authoring_consult_generate') {
      pending.chatConsultation = (await native.previewMcpChatConsultation(owner, command.args)).consent
      pending.model = await captureMcpModel(native.MCP_CHAT_CONSULT_CATEGORY, owner.scope.projectId)
    } else if (command.name === 'storyforge_chat_authoring_consult_response_read') {
      pending.chatConsultation = (await native.readMcpChatConsultationResponse(owner, command.args)).consent
    } else if (command.name === 'storyforge_chat_authoring_consult_legacy_read') {
      pending.chatConsultation = (await native.readMcpChatConsultationLegacy(owner, command.args)).consent
    } else if (command.name === 'storyforge_chat_authoring_consult_recover' || command.name === 'storyforge_chat_authoring_consult_end') {
      pending.chatConsultation = await native.readMcpChatConsultationRecovery(owner, command.args, command.name === 'storyforge_chat_authoring_consult_end')
    } else pending.chatConsultation = (await native.readMcpChatConsultationCandidate(owner, command.args)).consent
  }
  if (command.name === 'storyforge_chat_author_build_read' || command.name === 'storyforge_chat_author_build_asset_read' ||
    command.name === 'storyforge_chat_author_situation_read' || command.name === 'storyforge_chat_author_situation_confirm' ||
    command.name === 'storyforge_chat_author_media_review' || command.name === 'storyforge_chat_author_media_review_asset' ||
    command.name === 'storyforge_chat_author_media_confirm') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../chat-author-build')
    switch (command.name) {
      case 'storyforge_chat_author_build_read': pending.chatBuild = (await native.readMcpChatAuthorBuild(owner, command.args)).consent; break
      case 'storyforge_chat_author_build_asset_read': pending.chatBuild = (await native.previewMcpChatAuthorBuildAsset(owner, command.args)).consent; break
      case 'storyforge_chat_author_situation_read': pending.chatBuild = (await native.readMcpChatOpeningGate(owner, command.args)).consent; break
      case 'storyforge_chat_author_situation_confirm': pending.chatBuild = (await native.previewMcpChatOpeningConfirmation(owner, command.args)).consent; break
      case 'storyforge_chat_author_media_review': pending.chatBuild = (await native.readMcpChatMediaGate(owner, command.args)).consent; break
      case 'storyforge_chat_author_media_review_asset': pending.chatBuild = (await native.readMcpChatMediaGateAsset(owner, command.args)).consent; break
      case 'storyforge_chat_author_media_confirm': pending.chatBuild = (await native.previewMcpChatMediaConfirmation(owner, command.args)).consent; break
    }
  }
  if (command.name === 'storyforge_ttrpg_design_generate' || command.name === 'storyforge_ttrpg_design_read'
    || command.name === 'storyforge_ttrpg_design_resolve') {
    const { prepareMcpTtrpgDesign } = await import('../../ttrpg-design')
    const planned = await prepareMcpTtrpgDesign(await readAuthorizedWorkspace(app.auth), command)
    pending.ttrpgDraftReviewHash = planned.hash
    pending.target = planned.review.title
    pending.model = planned.model
    pending.authorText = { field: { label: new ProjectCopyText('/source_4e999b00776a3822c1e9ce19', '开放跑团设计 / Open campaign design'), value: JSON.stringify(planned.review, null, 2) } }
  }
  if (command.name === 'storyforge_ttrpg_authoring_read' || command.name === 'storyforge_ttrpg_authoring_save'
    || command.name === 'storyforge_ttrpg_authoring_rules' || command.name === 'storyforge_ttrpg_authoring_rule_import'
    || command.name === 'storyforge_ttrpg_authoring_world_choices' || command.name === 'storyforge_ttrpg_authoring_world_select'
    || command.name === 'storyforge_ttrpg_authoring_sources' || command.name === 'storyforge_ttrpg_authoring_source_save'
    || command.name === 'storyforge_ttrpg_authoring_brief_preview' || command.name === 'storyforge_ttrpg_authoring_brief_prepare') {
    const { reviewMcpTtrpgDraft } = await import('../../ttrpg-authoring')
    const review = await reviewMcpTtrpgDraft(await readAuthorizedWorkspace(app.auth), command)
    pending.target = review.title
    pending.ttrpgDraftReviewHash = hashCanonicalValueInTransactionV1(review)
    pending.authorText = { field: { label: new ProjectCopyText('/source_b9c073178530209363781e35', '跑团方案 / Campaign draft'), value: JSON.stringify(review, null, 2) } }
  }
  if (command.name === 'storyforge_town_authoring_read' || command.name === 'storyforge_town_authoring_save') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const { previewMcpTownDraftSave, readMcpTownDraft } = await import('../../town-authoring')
    pending.townAuthoring = command.name === 'storyforge_town_authoring_save'
      ? (await previewMcpTownDraftSave(owner, command.args)).review : (await readMcpTownDraft(owner, command.args)).review
  }
  if (command.name === 'storyforge_town_authoring_world_select' || command.name === 'storyforge_town_authoring_sources' ||
    command.name === 'storyforge_town_authoring_source_save') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../town-authoring')
    if (command.name === 'storyforge_town_authoring_world_select') {
      pending.townAuthoring = (await native.previewMcpTownWorldSelection(owner, command.args)).review
    } else if (command.name === 'storyforge_town_authoring_source_save') {
      pending.townAuthoring = (await native.previewMcpTownSourceSelection(owner, command.args)).review
    } else {
      pending.townAuthoring = (await native.readMcpTownSourceChoices(owner, command.args)).current.review
    }
  }
  if (command.name === 'storyforge_town_authoring_brief_preview' || command.name === 'storyforge_town_authoring_brief_prepare') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const { previewMcpTownBrief } = await import('../../town-authoring')
    const native = await previewMcpTownBrief(owner, command.args)
    pending.target = native.current.summary.title
    pending.productBrief = native.review
  }
  if (command.name === 'storyforge_town_authoring_consult_generate' || command.name === 'storyforge_town_authoring_consult_candidate_read' ||
    command.name === 'storyforge_town_authoring_consult_response_read' || command.name === 'storyforge_town_authoring_consult_adopt' ||
    command.name === 'storyforge_town_authoring_consult_end' || command.name === 'storyforge_town_authoring_consult_history' ||
    command.name === 'storyforge_town_authoring_consult_archive') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../town-consultation')
    if (command.name === 'storyforge_town_authoring_consult_generate') {
      pending.townAuthoring = (await native.previewMcpTownConsult(owner, command.args)).review
      const { AI_TOWN_CONSULT_MODEL_CATEGORY_V1 } = await import('../../../ai-town/consultation')
      pending.model = await captureMcpModel(AI_TOWN_CONSULT_MODEL_CATEGORY_V1, owner.scope.projectId)
    } else if (command.name === 'storyforge_town_authoring_consult_response_read') {
      pending.townAuthoring = (await native.readMcpTownConsultResponse(owner, command.args)).review
    } else if (command.name === 'storyforge_town_authoring_consult_end') {
      pending.townAuthoring = await native.previewMcpTownConsultEnd(owner, command.args)
    } else if (command.name === 'storyforge_town_authoring_consult_history') {
      pending.townAuthoring = (await native.readMcpTownConsultHistory(owner, command.args)).review
    } else if (command.name === 'storyforge_town_authoring_consult_archive') {
      pending.townAuthoring = (await native.previewMcpTownConsultArchive(owner, command.args)).review
    } else pending.townAuthoring = (await native.readMcpTownConsultCandidate(owner, command.args)).review
  }
  if (command.name === 'storyforge_town_author_build_read' || command.name === 'storyforge_town_author_build_asset' ||
    command.name === 'storyforge_town_author_build_revise') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../town-author-build')
    if (command.name === 'storyforge_town_author_build_read') pending.townBuild = (await native.readMcpTownBuildPanel(owner, command.args)).review
    else if (command.name === 'storyforge_town_author_build_asset') pending.townBuild = (await native.previewMcpTownBuildAsset(owner, command.args)).review
    else pending.townBuild = (await native.previewMcpTownBuildRevision(owner, command.args)).review
  }
  if (command.name === 'storyforge_town_player_save_delete' || command.name === 'storyforge_town_player_media_read') {
    const { previewMcpTownSaveRemoval, previewMcpTownMedia } = await import('../../town-save-data')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.townPlayer = command.name === 'storyforge_town_player_save_delete'
      ? (await previewMcpTownSaveRemoval(owner, command.args)).review : (await previewMcpTownMedia(owner, command.args)).review
  }
  if (command.name === 'storyforge_town_player_send' || command.name === 'storyforge_town_player_conversation_integrate' ||
    command.name === 'storyforge_town_player_reply_generate' || command.name === 'storyforge_town_player_reply_read' ||
    command.name === 'storyforge_town_player_reply_decide' || command.name === 'storyforge_town_player_reply_end') {
    const native = await import('../../town-conversation')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_town_player_send') pending.townPlayer = (await native.previewMcpTownSend(owner, command.args)).review
    else if (command.name === 'storyforge_town_player_conversation_integrate') pending.townPlayer = (await native.previewMcpTownIntegrate(owner, command.args)).review
    else if (command.name === 'storyforge_town_player_reply_generate') {
      pending.townPlayer = (await native.previewMcpTownReply(owner, command.args)).review
      pending.model = await captureMcpModel(native.TOWN_REPLY_MODEL_CATEGORY, owner.scope.projectId)
    } else if (command.name === 'storyforge_town_player_reply_end') pending.townPlayer = await native.previewMcpTownReplyEnd(owner, command.args)
    else pending.townPlayer = (await native.readMcpTownReplyCandidate(owner, command.args)).review
  }
  if (command.name === 'storyforge_town_player_director_generate' || command.name === 'storyforge_town_player_director_candidate_read' ||
    command.name === 'storyforge_town_player_director_response_read' || command.name === 'storyforge_town_player_director_decide' ||
    command.name === 'storyforge_town_player_director_end') {
    const native = await import('../../town-director')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_town_player_director_generate') {
      pending.townPlayer = (await native.previewMcpTownDirector(owner, command.args)).review
      pending.model = await captureMcpModel(native.TOWN_DIRECTOR_MODEL_CATEGORY, owner.scope.projectId)
    } else if (command.name === 'storyforge_town_player_director_response_read') pending.townPlayer = (await native.readMcpTownDirectorResponse(owner, command.args)).review
    else if (command.name === 'storyforge_town_player_director_end') pending.townPlayer = await native.previewMcpTownDirectorEnd(owner, command.args)
    else pending.townPlayer = (await native.readMcpTownDirectorCandidate(owner, command.args)).review
  }
  if (command.name === 'storyforge_chat_player_message_plan' || command.name === 'storyforge_chat_player_message_change') {
    const { inspectChatMessage } = await import('../../chat-message')
    const { view, review } = await inspectChatMessage(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = view.title
    pending.chatPlayer = review
  }
  if (command.name === 'storyforge_chat_player_edit_apply') {
    const { previewChatEdit } = await import('../../chat-edit-run')
    const prepared = await previewChatEdit(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = prepared.view.title
    pending.chatPlayer = prepared.review
    pending.model = prepared.model
    pending.chatReviewer = prepared.reviewer
  }
  if (command.name === 'storyforge_chat_player_edit_run_read' || command.name === 'storyforge_chat_player_edit_run_decide') {
    const { previewChatEditRun } = await import('../../chat-edit-run')
    const owner = await readAuthorizedWorkspace(app.auth)
    const prepared = await previewChatEditRun(owner, command.args)
    pending.target = prepared.view.title
    pending.chatPlayer = prepared.review
    if (prepared.dispatch) pending.model = await captureMcpModel('runtime.character.chat-narrative-action-review', owner.scope.projectId)
  }
  if (command.name === 'storyforge_chat_player_history' || command.name === 'storyforge_chat_player_send') {
    const { readMcpChatHistory, checkMcpChatSend } = await import('../../chat-player')
    const { view, review } = command.name === 'storyforge_chat_player_history'
      ? await readMcpChatHistory(await readAuthorizedWorkspace(app.auth), command.args)
      : await checkMcpChatSend(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = view.title
    pending.chatPlayer = review
  }
  if (command.name === 'storyforge_chat_player_draft_read' || command.name === 'storyforge_chat_player_draft_save' || command.name === 'storyforge_chat_player_draft_send') {
    const { prepareMcpChatDraftRead, prepareMcpChatDraftSave, prepareMcpChatDraftSend } = await import('../../chat-draft')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { view, review } = command.name === 'storyforge_chat_player_draft_read' ? await prepareMcpChatDraftRead(owner, command.args)
      : command.name === 'storyforge_chat_player_draft_save' ? await prepareMcpChatDraftSave(owner, command.args) : await prepareMcpChatDraftSend(owner, command.args)
    pending.target = view.title
    pending.chatPlayer = review
  }
  if (command.name === 'storyforge_chat_player_checkpoint_save' || command.name === 'storyforge_chat_player_fork') {
    const { checkMcpChatCheckpoint, checkMcpChatFork } = await import('../../chat-player')
    const { view, review } = command.name === 'storyforge_chat_player_fork'
      ? await checkMcpChatFork(await readAuthorizedWorkspace(app.auth), command.args)
      : await checkMcpChatCheckpoint(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = view.title
    pending.chatPlayer = review
  }
  if (command.name === 'storyforge_chat_player_reply_generate') {
    const { previewMcpChatReply, CHAT_REPLY_MODEL_CATEGORY } = await import('../../chat-reply')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { view, participant, playerMessage, maxOutputTokens } = await previewMcpChatReply(owner, command.args)
    pending.model = await captureMcpModel(CHAT_REPLY_MODEL_CATEGORY, owner.scope.projectId)
    pending.target = view.title
    pending.chatPlayer = { action: 'generate-reply', scene: view.scene?.title, baseSequence: view.baseSequence,
      text: playerMessage.text, audience: [participant.name], maxOutputTokens }
  }
  if (command.name === 'storyforge_chat_player_reply_read' || command.name === 'storyforge_chat_player_reply_decide') {
    const { readMcpChatReplyCandidate } = await import('../../chat-reply')
    const { view, review } = await readMcpChatReplyCandidate(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = view.title
    pending.chatPlayer = review
  }
  if (command.name === 'storyforge_chat_player_narrative_compare') {
    const { prepareMcpChatNarrativeCompare } = await import('../../chat-narrative')
    const { view, review, model, reviewer } = await prepareMcpChatNarrativeCompare(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = view.title
    pending.chatPlayer = review
    pending.model = model
    pending.chatReviewer = reviewer
  }
  if (command.name === 'storyforge_chat_player_narrative_context_read') {
    const { readMcpChatContext } = await import('../../chat-narrative')
    const { title, review } = await readMcpChatContext(await readAuthorizedWorkspace(app.auth), command.args, app.auth.signal)
    pending.target = title
    pending.chatPlayer = review
  }
  if (command.name === 'storyforge_chat_player_narrative_read' || command.name === 'storyforge_chat_player_narrative_select') {
    const { readMcpChatNarrativeOptions } = await import('../../chat-narrative')
    const { view, review } = await readMcpChatNarrativeOptions(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = view.title
    pending.chatPlayer = review
  }
  if (command.name === 'storyforge_chat_player_narrative_resume_review' || command.name === 'storyforge_chat_player_narrative_cancel') {
    const { prepareMcpChatNarrativeResume, prepareMcpChatNarrativeCancel, captureMcpChatNarrativeReviewer } = await import('../../chat-narrative')
    const owner = await readAuthorizedWorkspace(app.auth)
    const prepared = command.name === 'storyforge_chat_player_narrative_resume_review'
      ? await prepareMcpChatNarrativeResume(owner, command.args) : await prepareMcpChatNarrativeCancel(owner, command.args)
    pending.target = prepared.view.title
    pending.chatPlayer = prepared.review
    if ('dispatch' in prepared && prepared.dispatch) pending.model = await captureMcpChatNarrativeReviewer(owner)
  }
}
