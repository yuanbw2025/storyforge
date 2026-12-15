import { readAuthorizedWorkspace } from '../../authorization'
import type { McpReceipt, McpResult } from '../../receipts'
import type { McpSession } from '../session'

export async function recoverGamesReceipt(app: McpSession, row: McpReceipt): Promise<McpResult | undefined> {
  if (row.name === 'storyforge_avg_authoring_media_import' && row.nativeSourceSha256 &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpAvgAuthorMedia } = await import('../../avg-authoring-media')
    const actual = await recoverMcpAvgAuthorMedia(await readAuthorizedWorkspace(app.auth), row.id, row.nativeSourceSha256)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_avg_authoring_assembly_prepare' && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpAvgAssemblyPreparation } = await import('../../avg-assembly')
    const native = await recoverMcpAvgAssemblyPreparation(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if ((row.name === 'storyforge_avg_authoring_voice_recovery_prepare' || row.name === 'storyforge_avg_authoring_image_recovery_prepare')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpAvgVoiceRecovery, recoverMcpAvgImageRecovery } = await import('../../avg-media-recovery')
    const recover = row.name === 'storyforge_avg_authoring_image_recovery_prepare' ? recoverMcpAvgImageRecovery : recoverMcpAvgVoiceRecovery
    const native = await recover(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if ((row.name === 'storyforge_avg_authoring_visual_plan_change' || row.name === 'storyforge_avg_authoring_visual_processing_save' || row.name === 'storyforge_avg_authoring_visual_restart_prepare')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpAvgVisualPreparation } = await import('../../avg-visual-preparation')
    const native = await recoverMcpAvgVisualPreparation(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_avg_authoring_visual_retain' && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpAvgVisualRetention } = await import('../../avg-visual-preparation')
    const native = await recoverMcpAvgVisualRetention(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_avg_authoring_assembly_start' && row.nativeProductionId &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpAvgAssemblyStart } = await import('../../avg-assembly')
    const native = await recoverMcpAvgAssemblyStart(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.id)
    if (native) return { ...native, operationId: row.id }
  }
  if ((row.name === 'storyforge_avg_authoring_assembly_input_stage' || row.name === 'storyforge_avg_authoring_media_candidate_stage' ||
    row.name === 'storyforge_avg_authoring_design_proposal_stage' ||
    row.name === 'storyforge_avg_authoring_assembly_candidate_adopt') &&
    row.nativeProductionId && row.nativeBuildId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const native = await import('../../avg-assembly-input')
    const adopt = row.name === 'storyforge_avg_authoring_assembly_candidate_adopt'
    const recover = adopt ? native.recoverMcpAvgAssemblyAdoption : native.recoverMcpAvgAssemblyStage
    const actual = await recover(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.nativeBuildId, row.id)
    if (actual) return { state: adopt ? 'committed' : 'candidate_ready', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_avg_authoring_design_proposal_refuse' && row.nativeProductionId && row.nativeBuildId && !app.executing.has(row.id)) {
    const { recoverMcpAvgDesignRefusal } = await import('../../avg-design-proposals')
    const actual = await recoverMcpAvgDesignRefusal(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.nativeBuildId, row.id)
    if (actual) return { ...actual, operationId: row.id }
  }
  if (row.name === 'storyforge_adventure_author_media_revise' && row.nativeProductionId
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpAdventureMediaRevision } = await import('../../adventure-author-review')
    const actual = await recoverMcpAdventureMediaRevision(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.id, row.nativeSourceSha256)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_adventure_author_content_revise' && row.nativeProductionId
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpAdventureContentRevision } = await import('../../adventure-content-revision')
    const actual = await recoverMcpAdventureContentRevision(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.id)
    if (actual) return { state: 'committed', operationId: row.id,
      result: { ...actual, ...(row.nativeSourceSha256 ? { sourceSha256: row.nativeSourceSha256 } : {}) } }
  }
  if (row.name === 'storyforge_adventure_author_visual_confirm' && row.nativeProductionId && row.nativeBuildId
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpAdventureVisualConfirmation } = await import('../../adventure-visual-review')
    const actual = await recoverMcpAdventureVisualConfirmation(await readAuthorizedWorkspace(app.auth),
      { productionId: row.nativeProductionId, buildId: row.nativeBuildId }, row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_product_production_playtest_confirm' && row.nativeProductionId && row.nativeBuildId
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpProductionPlaytest } = await import('../../production-quality')
    const actual = await recoverMcpProductionPlaytest(await readAuthorizedWorkspace(app.auth),
      { productionId: row.nativeProductionId, buildId: row.nativeBuildId }, row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_product_production_performance_start' && row.nativeProductionId && row.nativeBuildId) {
    const { recoverMcpProductionPerformance } = await import('../../production-quality')
    const actual = await recoverMcpProductionPerformance(await readAuthorizedWorkspace(app.auth),
      { productionId: row.nativeProductionId, buildId: row.nativeBuildId }, row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_product_production_media_verify' && row.nativeProductionId && row.nativeBuildId &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpProductionMedia } = await import('../../production-quality')
    const actual = await recoverMcpProductionMedia(await readAuthorizedWorkspace(app.auth),
      { productionId: row.nativeProductionId, buildId: row.nativeBuildId }, row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if ((row.name === 'storyforge_avg_authoring_assembly_compile' || row.name === 'storyforge_avg_authoring_assembly_preview_play') &&
    row.nativeProductionId && row.nativeBuildId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const native = await import('../../avg-assembly-preview')
    const owner = await readAuthorizedWorkspace(app.auth)
    const build = { productionId: row.nativeProductionId, buildId: row.nativeBuildId }
    const actual = row.name === 'storyforge_avg_authoring_assembly_preview_play' ? await native.recoverMcpAvgAssemblyPreviewPlay(owner, build, row.id)
      : row.nativeAvgAssemblyPlanHash && await native.recoverMcpAvgAssemblyCompile(owner, { ...build, planHash: row.nativeAvgAssemblyPlanHash })
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if ((row.name === 'storyforge_avg_authoring_prototype_route_confirm' || row.name === 'storyforge_avg_authoring_prototype_media_verify') &&
    row.nativeProductionId && row.nativeBuildId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const native = await import('../../avg-prototype')
    const recover = row.name === 'storyforge_avg_authoring_prototype_route_confirm' ? native.recoverMcpAvgPrototypeRoute : native.recoverMcpAvgPrototypeMedia
    const actual = await recover(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.nativeBuildId, row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.nativeRuntimeSessionId && row.nativeRunId && row.name === 'storyforge_open_world_player_model_start' &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpOpenWorldPlayerModel } = await import('../../open-world-player-model')
    return { ...await recoverMcpOpenWorldPlayerModel(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeRunId), operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && (row.name === 'storyforge_open_world_player_action' || row.name === 'storyforge_open_world_player_model_apply') &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpOpenWorldAction } = await import('../../open-world-player')
    const native = await recoverMcpOpenWorldAction(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id,
      row.nativeOpenWorldDirector && { runId: row.nativeRunId })
    if (native) return { state: native.phase === 'terminal' ? 'committed' : 'needs_verification', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.name === 'storyforge_open_world_player_resume' && row.nativeOpenWorldPendingCommand &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpOpenWorldResume } = await import('../../open-world-player')
    const native = await recoverMcpOpenWorldResume(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.nativeOpenWorldPendingCommand)
    if (native) return { state: native.phase === 'terminal' ? 'committed' : 'needs_verification', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.name === 'storyforge_open_world_player_head_repair' &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpOpenWorldRuntimeHeadRepair } = await import('../../open-world-saves')
    const native = await recoverMcpOpenWorldRuntimeHeadRepair(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && (row.name === 'storyforge_open_world_player_checkpoint_save' || row.name === 'storyforge_open_world_player_fork') &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const native = await import('../../open-world-saves')
    const recover = row.name === 'storyforge_open_world_player_fork' ? native.recoverMcpOpenWorldFork : native.recoverMcpOpenWorldCheckpoint
    const actual = await recover(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.nativeRuntimeSessionId && row.name === 'storyforge_open_world_player_migrate' &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpOpenWorldMigration } = await import('../../open-world-migration')
    const actual = await recoverMcpOpenWorldMigration(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if ((row.name === 'storyforge_open_world_creator_open' || row.name === 'storyforge_open_world_creator_draft_save' ||
    row.name === 'storyforge_open_world_creator_brief_confirm') &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpOpenWorldCreatorEdit } = await import('../../open-world-creator')
    const actual = await recoverMcpOpenWorldCreatorEdit(await readAuthorizedWorkspace(app.auth), row.id)
    const expected = { storyforge_open_world_creator_open: 'opened', storyforge_open_world_creator_draft_save: 'draft-saved',
      storyforge_open_world_creator_brief_confirm: 'brief-confirmed' }[row.name]
    if (actual && actual.kind === expected) {
      return { state: 'committed', operationId: row.id, result: actual }
    }
  }
  if (row.nativeCreatorConversationId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id) &&
    (row.name === 'storyforge_open_world_creator_consultation_generate' || row.name === 'storyforge_open_world_creator_consultation_change')) {
    const native = await import('../../open-world-creator-consultation')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = await native.recoverMcpCreatorConsultation(owner, row.nativeCreatorConversationId, row.id)
    if (actual) return { ...actual, operationId: row.id }
    if (row.name === 'storyforge_open_world_creator_consultation_generate' && row.nativeRunId) {
      return { ...await native.readMcpCreatorConsultationOutcome(owner, row.nativeCreatorConversationId, row.nativeRunId), operationId: row.id }
    }
  }
  if (row.name === 'storyforge_open_world_creator_start' && row.nativeProductionId && row.nativeOpenWorldCreatorStartCommandId &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpOpenWorldCreatorStart } = await import('../../open-world-creator-plan')
    const result = await recoverMcpOpenWorldCreatorStart(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.nativeOpenWorldCreatorStartCommandId)
    if (result) return { state: 'committed', operationId: row.id, result }
  }
  if (['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    if (row.nativeRuntimeSessionId && row.name === 'storyforge_open_world_player_checkpoint_repair') {
      const { recoverMcpOpenWorldCheckpointRepair } = await import('../../open-world-saves')
      const actual = await recoverMcpOpenWorldCheckpointRepair(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_open_world_player_checkpoint_delete' || row.name === 'storyforge_open_world_player_save_delete') {
      const { recoverMcpOpenWorldSaveDeletion } = await import('../../open-world-saves')
      const actual = await recoverMcpOpenWorldSaveDeletion(await readAuthorizedWorkspace(app.auth), row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
  }
  if (row.nativeRuntimeSessionId && row.name === 'storyforge_avg_player_action') {
    const { recoverMcpAvgAction } = await import('../../avg-player')
    const native = await recoverMcpAvgAction(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && (row.name === 'storyforge_avg_player_checkpoint_save' || row.name === 'storyforge_avg_player_fork') &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpAvgCheckpoint, recoverMcpAvgFork } = await import('../../avg-save-data')
    const recover = row.name === 'storyforge_avg_player_fork' ? recoverMcpAvgFork : recoverMcpAvgCheckpoint
    const native = await recover(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_avg_player_save_delete' && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpAvgSaveRemoval } = await import('../../avg-save-data')
    const native = await recoverMcpAvgSaveRemoval(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.name === 'storyforge_adventure_player_action') {
    const { recoverMcpAdventureAction } = await import('../../adventure-player')
    const native = await recoverMcpAdventureAction(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && (row.name === 'storyforge_adventure_player_checkpoint_save' ||
    row.name === 'storyforge_adventure_player_checkpoint_repair' || row.name === 'storyforge_adventure_player_fork')) {
    const { recoverMcpAdventureCheckpoint, recoverMcpAdventureFork } = await import('../../adventure-save-data')
    const recover = row.name === 'storyforge_adventure_player_fork' ? recoverMcpAdventureFork : recoverMcpAdventureCheckpoint
    const native = await recover(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_adventure_player_save_delete') {
    const { recoverMcpAdventureSaveRemoval } = await import('../../adventure-save-data')
    const native = await recoverMcpAdventureSaveRemoval(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_adventure_package_import' && row.nativeAdventurePackage && !app.executing.has(row.id)) {
    const { recoverMcpAdventurePackageImport } = await import('../../adventure-package')
    const native = await recoverMcpAdventurePackageImport(await readAuthorizedWorkspace(app.auth), row.nativeAdventurePackage, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_adventure_package_delete' && !app.executing.has(row.id)) {
    const { recoverMcpAdventurePackageRemoval } = await import('../../adventure-package')
    const native = await recoverMcpAdventurePackageRemoval(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id) &&
    (row.name === 'storyforge_adventure_player_model_start' || row.name === 'storyforge_adventure_player_model_decide' ||
      row.name === 'storyforge_adventure_player_model_cancel')) {
    const { getMcpAdventureModel } = await import('../../adventure-model')
    const native = await getMcpAdventureModel(await readAuthorizedWorkspace(app.auth), { sessionId: row.nativeRuntimeSessionId, runId: row.nativeRunId })
    if (row.name === 'storyforge_adventure_player_model_start') return { ...native, operationId: row.id }
    const expected = row.nativeAdventureDecision === 'adopt' ? 'committed' : 'cancelled'
    return { ...native, state: native.state === expected ? expected : 'needs_verification', operationId: row.id }
  }
  if (row.nativeRuntimeSessionId && row.name === 'storyforge_town_player_action') {
    const { recoverMcpTownAction } = await import('../../town-player')
    const native = await recoverMcpTownAction(await readAuthorizedWorkspace(app.auth), row.nativeRuntimeSessionId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRuntimeSessionId && (row.name === 'storyforge_town_player_checkpoint_save' || row.name === 'storyforge_town_player_fork')) {
    const { recoverMcpTownCheckpoint, recoverMcpTownFork } = await import('../../town-player')
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = row.name === 'storyforge_town_player_checkpoint_save'
      ? await recoverMcpTownCheckpoint(owner, row.nativeRuntimeSessionId, row.id) : await recoverMcpTownFork(owner, row.nativeRuntimeSessionId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
}
