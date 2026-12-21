import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { readAuthorizedWorkspace } from '../../authorization'
import type { RequestedCommand } from '../commands'
import type { PendingRequest } from '../requests'
import type { McpSession } from '../session'

export async function prepareRuntimeReview(app: McpSession, command: RequestedCommand, pending: PendingRequest): Promise<void> {
  if (command.name === 'storyforge_chat_player_records_read' || command.name === 'storyforge_chat_player_memory_change') {
    const { readMcpChatRecord, prepareMcpChatMemoryChange } = await import('../../chat-records')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { view, review } = command.name === 'storyforge_chat_player_records_read'
      ? await readMcpChatRecord(owner, command.args) : await prepareMcpChatMemoryChange(owner, command.args)
    pending.target = view.title
    pending.chatPlayer = review
  }
  if (command.name === 'storyforge_chat_player_memory_generate') {
    const { prepareMcpChatMemoryGeneration } = await import('../../chat-memory-model')
    const { view, review, model, reviewer } = await prepareMcpChatMemoryGeneration(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = view.title
    pending.chatPlayer = review
    pending.model = model
    pending.chatReviewer = reviewer
  }
  if (command.name === 'storyforge_chat_player_memory_candidate_read' || command.name === 'storyforge_chat_player_memory_candidate_record') {
    const { prepareMcpChatMemoryCandidate } = await import('../../chat-memory-model')
    const { native, review } = await prepareMcpChatMemoryCandidate(await readAuthorizedWorkspace(app.auth), command.args,
      command.name === 'storyforge_chat_player_memory_candidate_record')
    pending.target = native.view.title
    pending.chatPlayer = review
  }
  if (command.name === 'storyforge_chat_player_memory_review_resume' || command.name === 'storyforge_chat_player_memory_run_cancel') {
    const { prepareMcpChatMemoryReviewResume, prepareMcpChatMemoryRunCancel, captureMcpChatMemoryReviewer } = await import('../../chat-memory-model')
    const owner = await readAuthorizedWorkspace(app.auth)
    const prepared = command.name === 'storyforge_chat_player_memory_review_resume'
      ? await prepareMcpChatMemoryReviewResume(owner, command.args) : await prepareMcpChatMemoryRunCancel(owner, command.args)
    pending.target = prepared.view.title
    pending.chatPlayer = prepared.review
    if ('dispatch' in prepared && prepared.dispatch) pending.model = await captureMcpChatMemoryReviewer(owner)
  }
  if (command.name === 'storyforge_chat_player_scene_change') {
    const { prepareMcpChatSceneChange } = await import('../../chat-scenes')
    const { native, review } = await prepareMcpChatSceneChange(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = native.view.title
    pending.chatPlayer = review
  }
  if (command.name === 'storyforge_chat_player_save_delete') {
    const { prepareMcpChatSaveRemoval } = await import('../../chat-saves')
    const { native, review } = await prepareMcpChatSaveRemoval(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = native.view.title
    pending.chatPlayer = review
  }
  if (command.name === 'storyforge_chat_player_media_read' || command.name === 'storyforge_chat_player_voice_change') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const { view, review } = command.name === 'storyforge_chat_player_media_read'
      ? await (await import('../../chat-media')).prepareMcpChatMediaRead(owner, command.args)
      : await (await import('../../chat-voice')).prepareMcpChatVoiceChange(owner, command.args)
    pending.target = view.title
    pending.chatPlayer = review
  }
  if (command.name === 'storyforge_chat_player_media_generate') {
    const { prepareMcpChatVisualGeneration } = await import('../../chat-visuals')
    const { view, review, model } = await prepareMcpChatVisualGeneration(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = view.title
    pending.chatPlayer = review
    pending.chatVisualModel = model
  }
  if (command.name === 'storyforge_chat_player_media_auto') {
    const { prepareMcpChatVisualAuto } = await import('../../chat-visuals')
    const { view, review } = await prepareMcpChatVisualAuto(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = view.title
    pending.chatPlayer = review
  }
  if (command.name === 'storyforge_ttrpg_open_seat_claim') {
    const { previewMcpTtrpgSeatClaim } = await import('../../ttrpg-open')
    const { review } = await previewMcpTtrpgSeatClaim(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_start') {
    const { previewMcpTtrpgTableStart } = await import('../../ttrpg-open')
    const { review } = await previewMcpTtrpgTableStart(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_continuation_options' || command.name === 'storyforge_ttrpg_open_continuation_start') {
    const { readMcpTtrpgContinuationOptions, previewMcpTtrpgContinuation } = await import('../../ttrpg-open')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review } = command.name === 'storyforge_ttrpg_open_continuation_options'
      ? await readMcpTtrpgContinuationOptions(owner, command.args)
      : await previewMcpTtrpgContinuation(owner, command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_stage_options' || command.name === 'storyforge_ttrpg_open_stage_change') {
    const { readMcpTtrpgStageOptions, previewMcpTtrpgStageChange } = await import('../../ttrpg-open')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review } = command.name === 'storyforge_ttrpg_open_stage_options'
      ? await readMcpTtrpgStageOptions(owner, command.args)
      : await previewMcpTtrpgStageChange(owner, command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_intent_generate') {
    const { previewMcpTtrpgIntentGenerate } = await import('../../ttrpg-open')
    const { review, model } = await previewMcpTtrpgIntentGenerate(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
    pending.model = model
  }
  if (command.name === 'storyforge_ttrpg_open_intent_review' || command.name === 'storyforge_ttrpg_open_intent_adopt') {
    const { readMcpTtrpgIntentReview, previewMcpTtrpgIntentAdoption } = await import('../../ttrpg-open')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review } = command.name === 'storyforge_ttrpg_open_intent_review'
      ? await readMcpTtrpgIntentReview(owner, command.args) : await previewMcpTtrpgIntentAdoption(owner, command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_intent_clarify') {
    const { previewMcpTtrpgIntentClarification } = await import('../../ttrpg-open')
    const { review } = await previewMcpTtrpgIntentClarification(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_intent_reject') {
    const { previewMcpTtrpgIntentRejection } = await import('../../ttrpg-open')
    const { review } = await previewMcpTtrpgIntentRejection(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_model_cancel') {
    const { previewMcpTtrpgModelCancellation } = await import('../../ttrpg-open')
    const { review } = await previewMcpTtrpgModelCancellation(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_checkpoint_save' || command.name === 'storyforge_ttrpg_open_fork') {
    const { previewMcpTtrpgCheckpoint, previewMcpTtrpgFork } = await import('../../ttrpg-saves')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review } = command.name === 'storyforge_ttrpg_open_checkpoint_save'
      ? await previewMcpTtrpgCheckpoint(owner, command.args) : await previewMcpTtrpgFork(owner, command.args)
    pending.target = review.title
    pending.ttrpgSave = review
  }
  if (command.name === 'storyforge_ttrpg_open_table_recover') {
    const { prepareMcpTableRepair } = await import('../../ttrpg-table-recovery')
    const { review } = await prepareMcpTableRepair(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_audio') {
    const { prepareMcpAudio } = await import('../../ttrpg-audio')
    const { review } = await prepareMcpAudio(await readAuthorizedWorkspace(app.auth), app.auth, command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_model_desk') {
    const { prepareMcpModelDesk } = await import('../../ttrpg-model-desks')
    const { review, model } = await prepareMcpModelDesk(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
    pending.model = model
  }
  if (command.name === 'storyforge_ttrpg_open_desk_read' || command.name === 'storyforge_ttrpg_open_desk_change'
    || command.name === 'storyforge_ttrpg_open_patch_export') {
    const { prepareMcpDesk } = await import('../../ttrpg-desks')
    const plan = await prepareMcpDesk(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = plan.review.title
    pending.ttrpgOpen = plan.review
  }
  if (command.name === 'storyforge_ttrpg_open_table_read' || command.name === 'storyforge_ttrpg_open_discussion_read') {
    const { readMcpTtrpgOpenTable, readMcpTtrpgOpenDiscussion } = await import('../../ttrpg-open')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review } = command.name === 'storyforge_ttrpg_open_table_read'
      ? await readMcpTtrpgOpenTable(owner, command.args)
      : await readMcpTtrpgOpenDiscussion(owner, command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_discussion_send') {
    const { previewMcpTtrpgOpenMessage } = await import('../../ttrpg-open')
    const { review } = await previewMcpTtrpgOpenMessage(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_manual_catalog' || command.name === 'storyforge_ttrpg_open_manual_propose') {
    const { readMcpTtrpgManualCatalog, previewMcpTtrpgManualAction } = await import('../../ttrpg-open')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review } = command.name === 'storyforge_ttrpg_open_manual_catalog'
      ? await readMcpTtrpgManualCatalog(owner, command.args)
      : await previewMcpTtrpgManualAction(owner, command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_manual_resume') {
    const { previewMcpTtrpgManualResume } = await import('../../ttrpg-open')
    const { review } = await previewMcpTtrpgManualResume(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_risk_decide') {
    const { previewMcpTtrpgRiskDecision } = await import('../../ttrpg-open')
    const review = await previewMcpTtrpgRiskDecision(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_private_choice_preview' || command.name === 'storyforge_ttrpg_open_private_choice_disclose'
    || command.name === 'storyforge_ttrpg_open_consequence_choose') {
    const { previewMcpTtrpgPrivateChoice, previewMcpTtrpgConsequenceChoice } = await import('../../ttrpg-open')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review } = command.name === 'storyforge_ttrpg_open_consequence_choose'
      ? await previewMcpTtrpgConsequenceChoice(owner, command.args) : await previewMcpTtrpgPrivateChoice(owner, command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_effect_review' || command.name === 'storyforge_ttrpg_open_effect_propose'
    || command.name === 'storyforge_ttrpg_open_effect_decide') {
    const { previewMcpTtrpgEffect, previewMcpTtrpgEffectDecision } = await import('../../ttrpg-open')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review } = command.name === 'storyforge_ttrpg_open_effect_decide'
      ? await previewMcpTtrpgEffectDecision(owner, command.args) : await previewMcpTtrpgEffect(owner, command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_settle') {
    const { previewMcpTtrpgOpenSettlement } = await import('../../ttrpg-open')
    const { review } = await previewMcpTtrpgOpenSettlement(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_host_narrate') {
    const { previewMcpTtrpgHostNarration } = await import('../../ttrpg-open')
    const { review } = await previewMcpTtrpgHostNarration(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_kp_generate') {
    const { previewMcpTtrpgKpGenerate } = await import('../../ttrpg-open')
    const { review, model } = await previewMcpTtrpgKpGenerate(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
    pending.model = model
  }
  if (command.name === 'storyforge_ttrpg_open_kp_adopt') {
    const { previewMcpTtrpgKpAdopt } = await import('../../ttrpg-open')
    const { review } = await previewMcpTtrpgKpAdopt(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_kp_response_read') {
    const { readMcpTtrpgKpOriginal } = await import('../../ttrpg-open')
    const { review } = await readMcpTtrpgKpOriginal(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_hosting_change') {
    const { previewMcpTtrpgHosting } = await import('../../ttrpg-open')
    const { review, models } = await previewMcpTtrpgHosting(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
    pending.ttrpgHostingModels = models
  }
  if (command.name === 'storyforge_ttrpg_open_finish_turn') {
    const { previewMcpTtrpgFinishTurn } = await import('../../ttrpg-open')
    const { review } = await previewMcpTtrpgFinishTurn(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_ttrpg_open_safety_change') {
    const { previewMcpTtrpgSafety } = await import('../../ttrpg-open')
    const { review } = await previewMcpTtrpgSafety(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.title
    pending.ttrpgOpen = review
  }
  if (command.name === 'storyforge_product_production_control') {
    const { checkMcpProductionRevision } = await import('../../production')
    const production = await checkMcpProductionRevision(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = [pending.target, production.title].filter(Boolean).join(' / ')
  }
  if (command.name === 'storyforge_product_production_resolve_blocker') {
    const { previewMcpProductionBlocker } = await import('../../production-blocker')
    const { review } = await previewMcpProductionBlocker(await readAuthorizedWorkspace(app.auth), command.args)
    pending.productBlocker = review
    pending.target = review.title
  }
  if (command.name === 'storyforge_product_production_resume') {
    const { checkMcpProductionResume } = await import('../../production-pause')
    const { review } = await checkMcpProductionResume(await readAuthorizedWorkspace(app.auth), command.args)
    pending.productResume = review
    pending.target = review.title
  }
  if (command.name === 'storyforge_ttrpg_production_diagnostics_read') {
    const { reviewMcpTtrpgDiagnostics } = await import('../../ttrpg-diagnostics')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { summary } = await reviewMcpTtrpgDiagnostics(owner, command.args)
    pending.target = owner.work.title
    pending.authorText = { field: { label: ((p0, p1) => new ProjectCopyText('/source_33382131375e9e9770f0a443', `开放跑团试玩 #${p0} · 制作版本 ${p1}`, { p0, p1 }))(summary.sessionId, summary.buildNumber),
      value: ((p0, p1, p2, p3) => new ProjectCopyText('/source_155554072d7b60b4f0701e32', `记录 ${p0} · 检查 ${p1} · 恢复 ${p2} · 待处理 ${p3}`, { p0, p1, p2, p3 }))(summary.sequence, summary.evaluations, summary.recoveries, summary.pending),
      proposed: command.args.part === 'report' ? new ProjectCopyText('/source_503bca113f339baebd7fffa8', '分享原生诊断 JSON，包含完整检查依据和恢复记录') : new ProjectCopyText('/source_b18b95ba5d82c8a9804f8497', '分享修订要求草稿，保留存档和已有版本') } }
  }
  if (command.name === 'storyforge_ttrpg_production_original_retain' || command.name === 'storyforge_ttrpg_production_original_book'
    || command.name === 'storyforge_ttrpg_production_original_read') {
    const original = await import('../../ttrpg-production-original')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review } = command.name === 'storyforge_ttrpg_production_original_retain' ? await original.prepareMcpTtrpgOriginalRetain(owner, command.args)
      : command.name === 'storyforge_ttrpg_production_original_book' ? await original.prepareMcpTtrpgOriginalBook(owner, command.args)
        : await original.readMcpTtrpgOriginal(owner, command.args)
    pending.ttrpgProductionOriginal = review
    pending.target = review.title
  }
  if (command.name === 'storyforge_ttrpg_campaign_proposals_generate' || command.name === 'storyforge_ttrpg_campaign_proposals_read'
    || command.name === 'storyforge_ttrpg_campaign_proposals_change') {
    const native = await import('../../ttrpg-campaign-proposals')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_ttrpg_campaign_proposals_generate') {
      const planned = await native.previewMcpTtrpgCampaignProposalStart(owner, command.args)
      pending.model = planned.model
      pending.ttrpgCampaignProposal = planned.review
    } else {
      pending.ttrpgCampaignProposal = (command.name === 'storyforge_ttrpg_campaign_proposals_read'
        ? await native.prepareMcpTtrpgCampaignProposalRead(owner, app.auth, command.args)
        : await native.prepareMcpTtrpgCampaignProposalChange(owner, app.auth, command.args)).review
    }
  }
  if (command.name === 'storyforge_ttrpg_production_original_query') {
    const { prepareMcpTtrpgOriginalQuery } = await import('../../ttrpg-production-original')
    const { review } = await prepareMcpTtrpgOriginalQuery(await readAuthorizedWorkspace(app.auth), command.args)
    pending.ttrpgProductionOriginal = review
    pending.target = review.title
  }
  if (command.name === 'storyforge_ttrpg_production_revision_source' || command.name === 'storyforge_ttrpg_production_revision_apply') {
    const revision = await import('../../ttrpg-production-revision')
    const owner = await readAuthorizedWorkspace(app.auth)
    const review = command.name === 'storyforge_ttrpg_production_revision_source'
      ? { kind: 'source' as const, ...(await revision.readMcpTtrpgRevisionSource(owner, command.args)).summary }
      : await revision.reviewMcpTtrpgRevision(owner, command.args)
    pending.ttrpgProductionRevision = review
    pending.target = review.title
  }
}
