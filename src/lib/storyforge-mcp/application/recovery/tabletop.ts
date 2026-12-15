import { readAuthorizedWorkspace } from '../../authorization'
import type { McpReceipt, McpResult } from '../../receipts'
import type { McpSession } from '../session'

export async function recoverTabletopReceipt(app: McpSession, row: McpReceipt): Promise<McpResult | undefined> {
  if (row.nativeRuntimeSessionId && row.nativeRunId && row.nativeScriptedDecision
    && (row.name === 'storyforge_ttrpg_scripted_decision_generate' || row.name === 'storyforge_ttrpg_scripted_decision_decide')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpScriptedDecision } = await import('../../ttrpg-scripted-decision')
    const native = await recoverMcpScriptedDecision(await readAuthorizedWorkspace(app.auth), app.auth, row.nativeRunId, row.nativeScriptedDecision)
    if (native) return { ...native, operationId: row.id }
  }
  if (row.nativeScriptedMedia && row.name === 'storyforge_ttrpg_scripted_media_change'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpScriptedMediaChange } = await import('../../ttrpg-scripted-media')
    const result = await recoverMcpScriptedMediaChange(await readAuthorizedWorkspace(app.auth), row.id, row.nativeScriptedMedia)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.nativeProductionId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    if (row.name === 'storyforge_ttrpg_campaign_proposals_generate' && row.nativeRunId && row.nativeTtrpgCampaignProposal) {
      const { getMcpTtrpgCampaignProposalRun } = await import('../../ttrpg-campaign-proposals')
      const native = await getMcpTtrpgCampaignProposalRun(await readAuthorizedWorkspace(app.auth), app.auth,
        { productionId: row.nativeProductionId, startOperationId: row.id })
      return { ...native, operationId: row.id }
    }
    if (row.name === 'storyforge_ttrpg_campaign_proposals_change' && row.nativeTtrpgCampaignDesignHash) {
      const { recoverMcpTtrpgCampaignProposalChange } = await import('../../ttrpg-campaign-proposals')
      const native = await recoverMcpTtrpgCampaignProposalChange(await readAuthorizedWorkspace(app.auth), row.nativeProductionId,
        row.id, row.nativeTtrpgCampaignDesignHash)
      if (native) return { ...native, operationId: row.id }
    }
  }
  if (row.nativeRuntimeSessionId && row.nativeScriptedContinuation && row.name === 'storyforge_ttrpg_scripted_continuation_create'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpScriptedContinuation } = await import('../../ttrpg-scripted-continuation')
    const native = await recoverMcpScriptedContinuation(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeScriptedContinuation)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.name === 'storyforge_ttrpg_open_discussion_send'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgOpenMessage } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgOpenMessage(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeTtrpgViewer, row.id)
    if (native) return { state: 'committed', result: native, operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.name === 'storyforge_ttrpg_open_manual_propose'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgManualAction } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgManualAction(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeTtrpgViewer.viewerKey, row.id)
    if (native) return { state: native.operationKey ? 'committed' : 'needs_verification', result: native, operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgManualResume && row.name === 'storyforge_ttrpg_open_manual_resume'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgManualResume } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgManualResume(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgManualResume.epochKey)
    if (native && native.proposalSequence > row.nativeTtrpgManualResume.baseSequence) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgRisk && row.name === 'storyforge_ttrpg_open_risk_decide'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgRiskDecision } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgRiskDecision(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer, row.nativeTtrpgRisk)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgChoice
    && (row.name === 'storyforge_ttrpg_open_private_choice_disclose' || row.name === 'storyforge_ttrpg_open_consequence_choose')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgChoice } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgChoice(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer, row.nativeTtrpgChoice)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgEffect
    && (row.name === 'storyforge_ttrpg_open_effect_propose' || row.name === 'storyforge_ttrpg_open_effect_decide')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgEffect } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgEffect(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer, row.nativeTtrpgEffect)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_chat_player_media_generate' && row.nativeRuntimeSessionId && row.nativeChatVisualOperation &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpChatVisualOperation } = await import('../../chat-visuals')
    const native = await recoverMcpChatVisualOperation(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeChatVisualOperation)
    return { ...native, operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgSettlement && row.name === 'storyforge_ttrpg_open_settle'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgOpenSettlement } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgOpenSettlement(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      { ...row.nativeTtrpgViewer, ...row.nativeTtrpgSettlement })
    const settled = native.status === 'completed' || native.nextStepKind === 'narration'
    if (native.advanced) return { state: settled ? 'committed' : 'needs_verification', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgSettlement && row.name === 'storyforge_ttrpg_open_host_narrate'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgHostNarration } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgHostNarration(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgSettlement.operationKey, row.nativeTtrpgSettlement.frozenPlanHash)
    if (native && native.eventSequence > row.nativeTtrpgSettlement.baseSequence) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgKp
    && (row.name === 'storyforge_ttrpg_open_kp_generate' || row.name === 'storyforge_ttrpg_open_kp_adopt')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgKp } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgKp(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgKp)
    if (native) return { ...native, operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgHosting && row.name === 'storyforge_ttrpg_open_hosting_change'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgHosting } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgHosting(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer.viewerKey, row.id, row.nativeTtrpgHosting)
    if (native) return { ...native, operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgContinuation && row.name === 'storyforge_ttrpg_open_continuation_start'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgContinuation } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgContinuation(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer, row.nativeTtrpgContinuation)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgStage && row.name === 'storyforge_ttrpg_open_stage_change'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgStageChange } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgStageChange(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer, row.nativeTtrpgStage)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgIntentOrigin && row.name === 'storyforge_ttrpg_open_intent_generate'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgIntentGeneration } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgIntentGeneration(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgIntentOrigin)
    if (native) return { ...native, operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgIntentAdoption && row.name === 'storyforge_ttrpg_open_intent_adopt'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgIntentAdoption } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgIntentAdoption(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgIntentAdoption)
    if (native) return { ...native, operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgIntentRejection && row.name === 'storyforge_ttrpg_open_intent_reject'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgIntentRejection } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgIntentRejection(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgIntentRejection)
    if (native) return { state: native.reconciled ? 'committed' : 'needs_verification', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgModelCancellation && row.name === 'storyforge_ttrpg_open_model_cancel'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgModelCancellation } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgModelCancellation(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgModelCancellation)
    if (native) return { state: native.reconciled ? 'committed' : 'needs_verification', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgIntentClarification && row.name === 'storyforge_ttrpg_open_intent_clarify'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgIntentClarification } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgIntentClarification(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgIntentClarification)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgEpochKey && row.name === 'storyforge_ttrpg_open_finish_turn'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgFinishTurn } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgFinishTurn(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId,
      row.nativeTtrpgViewer, row.nativeTtrpgEpochKey, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.name === 'storyforge_ttrpg_open_safety_change'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgSafety } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgSafety(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeTtrpgViewer, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.name === 'storyforge_ttrpg_open_seat_claim'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgSeatClaim } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgSeatClaim(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeTtrpgViewer, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgStartBaseSequence !== undefined && row.name === 'storyforge_ttrpg_open_start'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgTableStart } = await import('../../ttrpg-open')
    const native = await recoverMcpTtrpgTableStart(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeTtrpgViewer,
      { submissionKey: row.id, baseSequence: row.nativeTtrpgStartBaseSequence })
    if (native) return { ...native, operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && (row.name === 'storyforge_ttrpg_open_checkpoint_save' || row.name === 'storyforge_ttrpg_open_fork')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpTtrpgCheckpoint, recoverMcpTtrpgFork } = await import('../../ttrpg-saves')
    const recover = row.name === 'storyforge_ttrpg_open_checkpoint_save' ? recoverMcpTtrpgCheckpoint : recoverMcpTtrpgFork
    const native = await recover(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
}
