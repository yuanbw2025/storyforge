import { readAuthorizedWorkspace } from '../../authorization'
import type { McpReceipt, McpResult } from '../../receipts'
import type { McpSession } from '../session'

export async function recoverChatReceipt(app: McpSession, row: McpReceipt): Promise<McpResult | undefined> {
  if (row.nativeTtrpgDesign && row.name.startsWith('storyforge_ttrpg_design_')
    && !app.executing.has(row.id) && ['running', 'needs_verification'].includes(row.state)) {
    const { recoverMcpTtrpgDesign } = await import('../../ttrpg-design')
    return { ...await recoverMcpTtrpgDesign(await readAuthorizedWorkspace(app.auth), row.nativeTtrpgDesign), operationId: row.id }
  }
  if (row.name.startsWith('storyforge_ttrpg_authoring_')) {
    const { recoverMcpTtrpgDraft } = await import('../../ttrpg-authoring')
    const native = await recoverMcpTtrpgDraft(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_town_authoring_brief_prepare') {
    const { recoverMcpTownBrief } = await import('../../town-authoring')
    const native = await recoverMcpTownBrief(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeProductionId && row.name === 'storyforge_town_author_build_revise') {
    const { recoverMcpTownBuildRevision } = await import('../../town-author-build')
    const native = await recoverMcpTownBuildRevision(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_town_authoring_save' || row.name === 'storyforge_town_authoring_world_select' ||
    row.name === 'storyforge_town_authoring_source_save' || row.name === 'storyforge_town_authoring_consult_adopt' ||
    row.name === 'storyforge_town_authoring_consult_archive') {
    const { recoverMcpTownDraftChange } = await import('../../town-authoring')
    const native = await recoverMcpTownDraftChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_chat_authoring_save' || row.name === 'storyforge_chat_authoring_world_select' ||
    row.name === 'storyforge_chat_authoring_source_review_confirm' || row.name === 'storyforge_chat_authoring_card_import' ||
    (row.name === 'storyforge_chat_authoring_source_edit' && row.nativeRunId === undefined)) {
    const { recoverMcpChatAuthoring } = await import('../../chat-authoring')
    const native = await recoverMcpChatAuthoring(await readAuthorizedWorkspace(app.auth), row.id)
    if (native && (row.name !== 'storyforge_chat_authoring_card_import' ||
      (row.nativeSourceSha256 && native.importedCard?.origin.contentHash === row.nativeSourceSha256))) {
      return { state: 'committed', operationId: row.id, result: native }
    }
  }
  if (row.nativeChatSourceTask && row.nativeRunId && (row.name === 'storyforge_chat_authoring_source_run_start' ||
    row.name === 'storyforge_chat_authoring_source_run_control' || row.name === 'storyforge_chat_authoring_source_edit')) {
    const native = await import('../../chat-source-authoring')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (row.name === 'storyforge_chat_authoring_source_edit') {
      const proof = await native.recoverMcpChatSourceAdoption(owner, row.nativeChatSourceTask, row.nativeRunId, row.id)
      if (proof) return { state: 'committed', operationId: row.id, result: proof }
    } else if (row.name === 'storyforge_chat_authoring_source_run_control') {
      const ended = await native.recoverMcpChatSourceEnd(owner, row.nativeChatSourceTask, row.nativeRunId, row.id)
      if (ended) return { ...ended, operationId: row.id }
    } else return { ...await native.getMcpChatSourceRun(owner, row.nativeChatSourceTask, row.nativeRunId), operationId: row.id }
  }
  if (row.nativeRunId && !app.executing.has(row.id) && (row.name === 'storyforge_chat_authoring_consult_adopt' ||
    row.name === 'storyforge_chat_authoring_consult_end' || row.name === 'storyforge_chat_authoring_consult_generate')) {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../chat-consultation')
    if (row.name === 'storyforge_chat_authoring_consult_adopt') {
      const result = await native.recoverMcpChatConsultationAdoption(owner, row.nativeRunId, row.id)
      if (result) return { state: 'committed', operationId: row.id, result }
    } else if (row.name === 'storyforge_chat_authoring_consult_end') {
      const result = await native.recoverMcpChatConsultationEnd(owner, row.nativeRunId, row.id)
      if (result) return { ...result, operationId: row.id }
    } else if (['running', 'needs_verification'].includes(row.state)) {
      const result = await native.getMcpChatConsultation(owner, row.nativeRunId)
      return { ...result, operationId: row.id }
    }
  }
  if (row.nativeProductionId && !app.executing.has(row.id) &&
    (row.name === 'storyforge_chat_author_situation_confirm' || row.name === 'storyforge_chat_author_media_confirm')) {
    const { recoverMcpChatBuildDecision } = await import('../../chat-author-build')
    const native = await recoverMcpChatBuildDecision(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.id,
      row.name === 'storyforge_chat_author_situation_confirm' ? 'confirm-chat-situation' : 'confirm-chat-media')
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_chat_experience_import' && row.nativeSourceSha256 &&
    (row.state === 'running' || row.state === 'needs_verification') && !app.executing.has(row.id)) {
    const { recoverMcpChatExperienceInstall } = await import('../../chat-experience')
    const native = await recoverMcpChatExperienceInstall(await readAuthorizedWorkspace(app.auth), row.id, row.nativeSourceSha256)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_chat_player_upgrade_copy' && row.nativeChatReleaseUpgrade &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpChatUpgrade } = await import('../../chat-upgrade')
    const native = await recoverMcpChatUpgrade(await readAuthorizedWorkspace(app.auth), row.nativeChatReleaseUpgrade, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id) &&
    (row.name === 'storyforge_town_authoring_consult_generate' || row.name === 'storyforge_town_authoring_consult_end')) {
    const { getMcpTownConsult } = await import('../../town-consultation')
    const native = await getMcpTownConsult(await readAuthorizedWorkspace(app.auth), row.nativeRunId)
    const state = row.name === 'storyforge_town_authoring_consult_end' && native.state !== 'cancelled' ? 'needs_verification' : native.state
    return { ...native, state, operationId: row.id }
  }
  if (row.name === 'storyforge_town_player_save_delete') {
    const { recoverMcpTownSaveRemoval } = await import('../../town-save-data')
    const native = await recoverMcpTownSaveRemoval(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && (row.name === 'storyforge_town_player_send' || row.name === 'storyforge_town_player_conversation_integrate')) {
    const { recoverMcpTownSend, recoverMcpTownIntegration } = await import('../../town-conversation')
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = row.name === 'storyforge_town_player_send' ? await recoverMcpTownSend(owner, row.nativeRuntimeSessionId, row.id)
      : await recoverMcpTownIntegration(owner, row.nativeRuntimeSessionId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRunId && row.nativeRuntimeSessionId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id) &&
    (row.name === 'storyforge_town_player_reply_generate' || row.name === 'storyforge_town_player_reply_decide' || row.name === 'storyforge_town_player_reply_end')) {
    const { getMcpTownReply } = await import('../../town-conversation')
    const native = await getMcpTownReply(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeRunId)
    const expected = row.nativeChatReplyDecision === 'adopt' ? 'committed' : 'cancelled'
    return { ...native, ...(row.name !== 'storyforge_town_player_reply_generate' && native.state !== expected ? { state: 'needs_verification' as const } : {}), operationId: row.id }
  }
  if (row.nativeRunId && row.nativeRuntimeSessionId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id) &&
    (row.name === 'storyforge_town_player_director_generate' || row.name === 'storyforge_town_player_director_decide' || row.name === 'storyforge_town_player_director_end')) {
    const { getMcpTownDirector } = await import('../../town-director')
    const native = await getMcpTownDirector(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeRunId)
    const expected = row.nativeChatReplyDecision === 'adopt' ? 'committed' : 'cancelled'
    return { ...native, ...(row.name !== 'storyforge_town_player_director_generate' && native.state !== expected ? { state: 'needs_verification' as const } : {}), operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && ['running', 'needs_verification', 'candidate_ready'].includes(row.state) && !app.executing.has(row.id)) {
    if (row.nativeRunId && (row.name === 'storyforge_chat_player_edit_apply' || row.name === 'storyforge_chat_player_edit_run_decide')) {
      const { getChatEditRun } = await import('../../chat-edit-run')
      const native = await getChatEditRun(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeRunId)
      const expected = row.nativeChatReplyDecision === 'adopt' ? 'committed' : row.nativeChatReplyDecision === 'discard' ? 'cancelled' : 'candidate_ready'
      if (row.name === 'storyforge_chat_player_edit_apply' || native.state === expected) return { ...native, operationId: row.id }
    } else if (row.name === 'storyforge_chat_player_message_change' || row.name === 'storyforge_chat_player_edit_apply') {
      const { recoverChatMessageChange } = await import('../../chat-message')
      const native = await recoverChatMessageChange(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id, row.name === 'storyforge_chat_player_edit_apply')
      if (native) return { state: 'committed', result: native, operationId: row.id }
    }
  }
  if (row.nativeRuntimeSessionId && (row.name === 'storyforge_chat_player_send' ||
    row.name === 'storyforge_chat_player_draft_send' && ['running', 'needs_verification'].includes(row.state))) {
    const { recoverMcpChatSend } = await import('../../chat-player')
    const native = await recoverMcpChatSend(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && ['running', 'needs_verification'].includes(row.state)
    && (row.name === 'storyforge_chat_player_draft_save' || row.name === 'storyforge_chat_player_voice_session_control')) {
    const { recoverMcpChatDraftSave } = await import('../../chat-draft')
    const native = await recoverMcpChatDraftSave(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && (row.name === 'storyforge_chat_player_checkpoint_save' || row.name === 'storyforge_chat_player_fork')) {
    const { recoverMcpChatCheckpoint, recoverMcpChatFork } = await import('../../chat-player')
    const recover = row.name === 'storyforge_chat_player_fork' ? recoverMcpChatFork : recoverMcpChatCheckpoint
    const native = await recover(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeRunId && row.name === 'storyforge_chat_player_reply_generate'
    && ['running', 'needs_verification', 'candidate_ready'].includes(row.state) && !app.executing.has(row.id)) {
    const { getMcpChatReply } = await import('../../chat-reply')
    const native = await getMcpChatReply(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeRunId)
    return { ...native, operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && row.nativeRunId && row.nativeChatReplyDecision && row.name === 'storyforge_chat_player_reply_decide'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { getMcpChatReply } = await import('../../chat-reply')
    const native = await getMcpChatReply(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeRunId)
    if (native.state === (row.nativeChatReplyDecision === 'adopt' ? 'committed' : 'cancelled')) return { ...native, operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && ['running', 'needs_verification', 'candidate_ready'].includes(row.state) && !app.executing.has(row.id) &&
    (row.name === 'storyforge_chat_player_narrative_compare' || row.name === 'storyforge_chat_player_narrative_resume_review' ||
      row.name === 'storyforge_chat_player_narrative_select' || row.name === 'storyforge_chat_player_narrative_cancel')) {
    const { getMcpChatNarrative, recoverMcpChatNarrativeTrigger } = await import('../../chat-narrative')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (row.nativeRunId) {
      const native = await getMcpChatNarrative(owner, row.nativeRuntimeSessionId, row.nativeRunId)
      if (row.name === 'storyforge_chat_player_narrative_compare' || row.name === 'storyforge_chat_player_narrative_resume_review' ||
        (row.name === 'storyforge_chat_player_narrative_cancel' && native.state === 'cancelled') ||
        (row.name === 'storyforge_chat_player_narrative_select' && native.state === 'committed' && native.result &&
          'optionKey' in native.result && native.result.optionKey === row.nativeChatNarrativeOption)) return { ...native, operationId: row.id }
    } else if (row.name === 'storyforge_chat_player_narrative_compare') {
      const native = await recoverMcpChatNarrativeTrigger(owner, row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'needs_verification', result: native, operationId: row.id }
    }
  }
  if (row.nativeRuntimeSessionId && row.name === 'storyforge_chat_player_memory_change' && ['running', 'needs_verification'].includes(row.state)) {
    const { recoverMcpChatMemoryChange } = await import('../../chat-records')
    const native = await recoverMcpChatMemoryChange(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
    if (native) return { state: 'committed', result: native, operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && row.nativeRunId && ['running', 'needs_verification', 'candidate_ready'].includes(row.state) && !app.executing.has(row.id) &&
    (row.name === 'storyforge_chat_player_memory_generate' || row.name === 'storyforge_chat_player_memory_review_resume' ||
      row.name === 'storyforge_chat_player_memory_candidate_record' || row.name === 'storyforge_chat_player_memory_run_cancel')) {
    const { getMcpChatMemoryRun } = await import('../../chat-memory-model')
    const native = await getMcpChatMemoryRun(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeRunId)
    if (row.name === 'storyforge_chat_player_memory_generate' || row.name === 'storyforge_chat_player_memory_review_resume' ||
      row.name === 'storyforge_chat_player_memory_candidate_record' && native.state === 'committed' ||
      row.name === 'storyforge_chat_player_memory_run_cancel' && native.state === 'cancelled') return { ...native, operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && row.name === 'storyforge_chat_player_scene_change' && ['running', 'needs_verification'].includes(row.state)) {
    const { recoverMcpChatSceneChange } = await import('../../chat-scenes')
    const native = await recoverMcpChatSceneChange(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
    if (native) return { state: 'committed', result: native, operationId: row.id }
  }
  if (row.name === 'storyforge_chat_player_save_delete') {
    const { recoverMcpChatSaveRemoval } = await import('../../chat-saves')
    const native = await recoverMcpChatSaveRemoval(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', result: native, operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && row.nativeTtrpgScripted && row.name === 'storyforge_ttrpg_scripted_table_change'
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpScriptedTableChange } = await import('../../ttrpg-scripted')
    const native = await recoverMcpScriptedTableChange(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id, row.nativeTtrpgScripted)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeRunId && row.nativeScriptedKp
    && (row.name === 'storyforge_ttrpg_scripted_kp_generate' || row.name === 'storyforge_ttrpg_scripted_kp_decide')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpScriptedKp } = await import('../../ttrpg-scripted-kp')
    const native = await recoverMcpScriptedKp(await readAuthorizedWorkspace(app.auth), app.auth, row.nativeRuntimeSessionId, row.nativeRunId, row.nativeScriptedKp)
    if (native) return { ...native, operationId: row.id }
  }
}
