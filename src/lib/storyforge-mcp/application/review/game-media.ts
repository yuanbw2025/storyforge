import { ProjectCopyText, projectCopyParts } from '../../../../i18n/project-copy-value'
import { readAuthorizedWorkspace } from '../../authorization'
import { captureMcpModel } from '../../model'
import type { RequestedCommand } from '../commands'
import type { PendingRequest } from '../requests'
import type { McpSession } from '../session'

export async function prepareGameMediaReview(app: McpSession, command: RequestedCommand, pending: PendingRequest): Promise<void> {
  if (command.name === 'storyforge_avg_authoring_media_import' || command.name === 'storyforge_avg_authoring_media_read') {
    const native = await import('../../avg-authoring-media')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.avgAuthoring = command.name === 'storyforge_avg_authoring_media_import'
      ? (await native.previewMcpAvgAuthorMediaImport(owner, command.args)).review : (await native.previewMcpAvgAuthorMediaRead(owner, command.args)).review
  }
  if (command.name === 'storyforge_avg_authoring_media_candidate_read') {
    const { previewMcpAvgMediaCandidate } = await import('../../avg-media-candidates')
    pending.avgAuthoring = (await previewMcpAvgMediaCandidate(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_avg_authoring_media_candidate_stage') {
    const { previewMcpAvgMediaStage } = await import('../../avg-media-stage')
    pending.avgAuthoring = (await previewMcpAvgMediaStage(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_avg_authoring_design_proposal_read' || command.name === 'storyforge_avg_authoring_design_proposal_stage') {
    const native = await import('../../avg-design-proposals')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.avgAuthoring = command.name === 'storyforge_avg_authoring_design_proposal_read'
      ? (await native.previewMcpAvgDesignProposal(owner, command.args)).review : (await native.previewMcpAvgDesignStage(owner, command.args)).review
  }
  if (command.name === 'storyforge_avg_authoring_design_proposal_refuse') {
    const { previewMcpAvgDesignRefusal } = await import('../../avg-design-proposals')
    pending.avgAuthoring = (await previewMcpAvgDesignRefusal(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_avg_authoring_prototype_route_confirm' || command.name === 'storyforge_avg_authoring_prototype_media_verify') {
    const native = await import('../../avg-prototype')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.avgAuthoring = command.name === 'storyforge_avg_authoring_prototype_route_confirm'
      ? (await native.previewMcpAvgPrototypeRoute(owner, command.args)).review : (await native.previewMcpAvgPrototypeMedia(owner, command.args)).review
  }
  if (command.name === 'storyforge_avg_authoring_assembly_brief_read' || command.name === 'storyforge_avg_authoring_assembly_start') {
    const native = await import('../../avg-assembly')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.avgAuthoring = command.name === 'storyforge_avg_authoring_assembly_brief_read'
      ? (await native.readMcpAvgAssemblyBrief(owner, command.args)).review : (await native.previewMcpAvgAssemblyStart(owner, command.args)).review
  }
  if (command.name === 'storyforge_avg_authoring_assembly_input_stage' || command.name === 'storyforge_avg_authoring_assembly_candidate_read' ||
    command.name === 'storyforge_avg_authoring_assembly_candidate_adopt') {
    const native = await import('../../avg-assembly-input')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.avgAuthoring = command.name === 'storyforge_avg_authoring_assembly_input_stage'
      ? (await native.previewMcpAvgAssemblyInput(owner, command.args)).review : (await native.readMcpAvgAssemblyCandidate(owner, command.args)).review
  }
  if (command.name === 'storyforge_avg_authoring_assembly_compile' || command.name === 'storyforge_avg_authoring_assembly_preview_read' ||
    command.name === 'storyforge_avg_authoring_assembly_preview_play') {
    const native = await import('../../avg-assembly-preview')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.avgAuthoring = command.name === 'storyforge_avg_authoring_assembly_compile'
      ? (await native.previewMcpAvgAssemblyCompile(owner, command.args)).review : (await native.readMcpAvgAssemblyPreview(owner, command.args)).review
  }
  if (command.name === 'storyforge_adventure_player_open' || command.name === 'storyforge_avg_player_open' || command.name === 'storyforge_town_player_open') {
    const { prepareMcpProductPlayerOpen } = await import('../../product-player-open')
    const { runtime } = await prepareMcpProductPlayerOpen(await readAuthorizedWorkspace(app.auth), command.name, command.args)
    pending.target = runtime.title
  }
  if (command.name === 'storyforge_ttrpg_player_open') {
    const { prepareMcpTtrpgPlayerOpen } = await import('../../ttrpg-player-open')
    const { runtime } = await prepareMcpTtrpgPlayerOpen(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = runtime.title
  }
  if (command.name === 'storyforge_ttrpg_scripted_table_read' || command.name === 'storyforge_ttrpg_scripted_table_change') {
    const native = await import('../../ttrpg-scripted')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_ttrpg_scripted_table_read') {
      pending.ttrpgScripted = (await native.prepareMcpScriptedTableRead(owner, command.args)).review
    } else {
      const { review, witness } = await native.prepareMcpScriptedTableChange(owner, command.args)
      pending.ttrpgScripted = review
      pending.ttrpgScriptedWitness = witness
    }
  }
  if (command.name === 'storyforge_ttrpg_scripted_character_options') {
    const { prepareMcpScriptedCharacterOptions } = await import('../../ttrpg-scripted')
    pending.ttrpgScripted = (await prepareMcpScriptedCharacterOptions(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_ttrpg_scripted_media_list' || command.name === 'storyforge_ttrpg_scripted_media_read') {
    const native = await import('../../ttrpg-scripted-media')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.ttrpgScripted = (command.name === 'storyforge_ttrpg_scripted_media_list'
      ? await native.prepareMcpScriptedMediaList(owner, command.args) : await native.prepareMcpScriptedMediaRead(owner, command.args)).review
  }
  if (command.name === 'storyforge_ttrpg_scripted_media_change') {
    const { prepareMcpScriptedMediaChange } = await import('../../ttrpg-scripted-media')
    pending.ttrpgScripted = (await prepareMcpScriptedMediaChange(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_ttrpg_scripted_kp_generate' || command.name === 'storyforge_ttrpg_scripted_kp_read'
    || command.name === 'storyforge_ttrpg_scripted_kp_decide') {
    const native = await import('../../ttrpg-scripted-kp')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_ttrpg_scripted_kp_generate') {
      const { review, model } = await native.previewMcpScriptedKpStart(owner, command.args)
      pending.ttrpgScripted = review
      pending.model = model
    } else {
      pending.ttrpgScripted = (command.name === 'storyforge_ttrpg_scripted_kp_read'
        ? await native.prepareMcpScriptedKpRead(owner, command.args) : await native.prepareMcpScriptedKpDecision(owner, command.args)).review
    }
  }
  if (command.name === 'storyforge_ttrpg_scripted_decision_generate' || command.name === 'storyforge_ttrpg_scripted_decision_read'
    || command.name === 'storyforge_ttrpg_scripted_decision_decide') {
    const native = await import('../../ttrpg-scripted-decision')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_ttrpg_scripted_decision_generate') {
      const { review, model } = await native.previewMcpScriptedDecisionStart(owner, command.args)
      pending.ttrpgScripted = review
      pending.model = model
    } else {
      pending.ttrpgScripted = (command.name === 'storyforge_ttrpg_scripted_decision_read'
        ? await native.prepareMcpScriptedDecisionRead(owner, app.auth, command.args)
        : await native.prepareMcpScriptedDecisionChoice(owner, app.auth, command.args)).review
    }
  }
  if (command.name === 'storyforge_ttrpg_scripted_continuation_preview' || command.name === 'storyforge_ttrpg_scripted_continuation_create') {
    const { prepareMcpScriptedContinuation } = await import('../../ttrpg-scripted-continuation')
    pending.ttrpgScripted = (await prepareMcpScriptedContinuation(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_open_world_player_archive_read') {
    const { readMcpOpenWorldNovelArchive } = await import('../../open-world-saves')
    const { title, summary } = await readMcpOpenWorldNovelArchive(await readAuthorizedWorkspace(app.auth), command.args.sessionId, app.auth.signal)
    pending.target = title
    pending.openWorldArchiveHash = summary.hash
    pending.openWorldPlayer = { label: '', location: title, baseSequence: summary.baseSequence, description: summary.hash,
      archiveCounts: { events: summary.eventCount, checkpoints: summary.checkpointCount } }
  }
  if (command.name === 'storyforge_open_world_player_open') {
    const { prepareMcpOpenWorldPlayerOpen } = await import('../../open-world-player')
    const { runtime } = await prepareMcpOpenWorldPlayerOpen(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = runtime.title
  }
  if (command.name === 'storyforge_open_world_player_action') {
    const { checkMcpOpenWorldAction } = await import('../../open-world-player')
    const { runtime, review } = await checkMcpOpenWorldAction(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = runtime.title
    pending.openWorldPlayer = review
  }
  if (command.name === 'storyforge_open_world_player_media_read') {
    const { previewMcpOpenWorldPlayerMedia } = await import('../../open-world-player-media')
    const { runtime, review } = await previewMcpOpenWorldPlayerMedia(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = runtime.title
    pending.openWorldPlayer = review
  }
  if (command.name === 'storyforge_open_world_player_resume') {
    const { checkMcpOpenWorldResume } = await import('../../open-world-player')
    const { current, review } = await checkMcpOpenWorldResume(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = current.title
    pending.openWorldPlayer = review
  }
  if (command.name === 'storyforge_open_world_player_model_start') {
    const native = await import('../../open-world-player-model')
    const owner = await readAuthorizedWorkspace(app.auth)
    const review = await native.previewMcpOpenWorldPlayerModel(owner, command.args)
    pending.target = review.runtime.title
    pending.model = await captureMcpModel(native.openWorldPlayerModelCategory(command.args.target.kind), owner.scope.projectId)
    pending.authorText = { field: { label: review.kind === 'memory' ? ((p0) => new ProjectCopyText('/source_fa928e7949789f9064116638', `保存长期记忆 · ${p0}`, { p0 }))(review.label) : review.label,
      value: review.kind === 'dialogue' && review.recentDialogue.length ? JSON.stringify(review.recentDialogue, null, 2) : review.digest,
      proposed: review.kind === 'memory' ? JSON.stringify({ dialogue: review.dialogue, terminalCommandIds: review.terminalCommandIds }, null, 2)
        : 'utterance' in review ? review.utterance : undefined } }
  }
  if (command.name === 'storyforge_open_world_player_model_read') {
    const { previewMcpOpenWorldPlayerModelRead } = await import('../../open-world-player-model')
    const { runtime, run, digest, presentation } = await previewMcpOpenWorldPlayerModelRead(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = runtime.title
    const label = command.args.artifact.kind === 'presentation' ? new ProjectCopyText('/source_a21803760dd970d9ecb9d5b7', '读取原生表现') : new ProjectCopyText('/source_027c27b67751870891f21812', '读取模型原答')
    pending.authorText = { field: { label: projectCopyParts([label, ' · #', String(run.runId)]), value: digest, proposed: presentation && JSON.stringify(presentation, null, 2) } }
  }
  if (command.name === 'storyforge_open_world_player_experience_feedback_export') {
    const { previewMcpOpenWorldExperienceFeedback } = await import('../../open-world-experience-feedback')
    const owner = await readAuthorizedWorkspace(app.auth)
    const review = await previewMcpOpenWorldExperienceFeedback(owner, command.args)
    pending.openWorldExperienceFeedback = review
    pending.target = review.title
  }
  if (command.name === 'storyforge_open_world_player_tutorial_change') {
    const { previewMcpOpenWorldTutorial } = await import('../../open-world-tutorial')
    const review = await previewMcpOpenWorldTutorial(app.auth, command.args)
    const actions = { pause: new ProjectCopyText('/source_d294f32b0d275be0e6be1a7f', '暂停全部自动提示'), resume: new ProjectCopyText('/source_ce7710c407c1879bb66897fb', '恢复自动提示'), reset: new ProjectCopyText('/source_69a696ccf73cc12de05a7b69', '清除已完成与跳过记录并恢复自动提示') }
    const { action } = command.args
    const channel = review.runtimeChannel === 'release' ? new ProjectCopyText('/source_479d1496d4ae0e01dc09c1c4', '已发布产品的本机教程') : new ProjectCopyText('/source_2c4b902caa2670837d883494', 'Build 预览的本机教程')
    pending.target = review.title
    if (typeof action !== 'string' && review.step) {
      pending.authorText = { field: { label: projectCopyParts([channel, ' · ', review.step.title]), value: review.step.body,
        proposed: action.kind === 'complete' ? new ProjectCopyText('/source_f1dbf36c866822d8731ea86f', '确认已了解这项教程') : new ProjectCopyText('/source_00556a57758897f470c89f2a', '跳过这项教程') } }
    } else if (typeof action === 'string') {
      pending.authorText = { field: { label: channel,
        value: ((p0, p1, p2) => new ProjectCopyText('/source_58363de07565514fcb8f3f52', `已完成 ${p0} 项，已跳过 ${p1} 项，自动提示${p2}。`, { p0, p1, p2 }))(review.completedCount, review.skippedCount, review.suppressAutomatic ? new ProjectCopyText('/source_ea63eb7d7cbf9d08878b7da7', '已暂停') : new ProjectCopyText('/source_8a4ef3e48e4e8a5a35b62a67', '已开启')),
        proposed: actions[action] } }
    }
  }
  if (command.name === 'storyforge_open_world_player_model_apply') {
    const { previewMcpOpenWorldPlayerIntentAction } = await import('../../open-world-player-model')
    const { runtime, review } = await previewMcpOpenWorldPlayerIntentAction(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = runtime.title
    pending.openWorldPlayer = review
  }
  if ((command.name === 'storyforge_open_world_player_action' || command.name === 'storyforge_open_world_player_model_apply') && command.args.consultDirector) {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../open-world-director')
    await native.requireMcpOpenWorldDirectorPreference(owner, command.args.sessionId, command.args.runtimeSourceHash)
    pending.model = await captureMcpModel(native.openWorldDirectorModelCategory, owner.scope.projectId)
    pending.authorText = { field: { label: new ProjectCopyText('/source_bd3763ec834898009f963d33', '叙事导演'), value: new ProjectCopyText('/source_e01bc1e14a598322b1e09188', '游戏规则判定至少有两个合法的非主线候选时，导演可能调用一次所列模型。') } }
  }
  if (command.name === 'storyforge_open_world_player_preferences_change') {
    const { previewMcpOpenWorldPreferences } = await import('../../open-world-preferences')
    const review = await previewMcpOpenWorldPreferences(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = review.before.title
    pending.authorText = { field: review.field }
  }
  if (command.name === 'storyforge_open_world_player_director_change') {
    const { previewMcpOpenWorldDirectorPreference } = await import('../../open-world-director')
    const preference = await previewMcpOpenWorldDirectorPreference(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = preference.title
    pending.authorText = { field: { label: new ProjectCopyText('/source_489a513653939c96814749ff', '此作品在本机的叙事导演'), value: preference.enabled ? new ProjectCopyText('/source_8da97ddda990e7c4a3388944', '开启') : new ProjectCopyText('/source_49d87c0ac9f440b68c6d14f1', '关闭'), proposed: command.args.enabled ? new ProjectCopyText('/source_8da97ddda990e7c4a3388944', '开启') : new ProjectCopyText('/source_49d87c0ac9f440b68c6d14f1', '关闭') } }
  }
  if (command.name === 'storyforge_open_world_player_head_repair') {
    const { previewMcpOpenWorldRuntimeHeadRepair } = await import('../../open-world-saves')
    const { summary, review } = await previewMcpOpenWorldRuntimeHeadRepair(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = summary.title
    pending.openWorldPlayer = review
  }
  if (command.name === 'storyforge_open_world_player_checkpoint_save' || command.name === 'storyforge_open_world_player_fork') {
    const native = await import('../../open-world-saves')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { save, review } = command.name === 'storyforge_open_world_player_checkpoint_save'
      ? await native.previewMcpOpenWorldSave(owner, command.args) : await native.previewMcpOpenWorldFork(owner, command.args)
    pending.target = save.session.title
    pending.openWorldPlayer = review
  }
  if (command.name === 'storyforge_open_world_player_migrate') {
    const { previewMcpOpenWorldMigration } = await import('../../open-world-migration')
    const { title, review } = await previewMcpOpenWorldMigration(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = title
    pending.openWorldPlayer = review
  }
}
