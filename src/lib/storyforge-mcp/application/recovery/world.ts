import { assertWorkspaceCommitAuthority, readAuthorizedWorkspace } from '../../authorization'
import { updateMcpReceipt, type McpReceipt, type McpResult } from '../../receipts'
import { worldOriginRunKind, isWorldOriginRunName } from '../commands'
import type { McpSession } from '../session'

export async function recoverWorldReceipt(app: McpSession, row: McpReceipt, result: McpResult): Promise<McpResult | undefined> {
  if (row.name === 'storyforge_work_character_driven_change' || row.name === 'storyforge_work_character_driven_remove'
    || row.name === 'storyforge_work_character_driven_adopt_volumes') {
    const { recoverMcpCharacterDrivenChange } = await import('../../character-driven')
    const result = await recoverMcpCharacterDrivenChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.nativeRunId && (row.name === 'storyforge_work_character_driven_run_start' || row.name === 'storyforge_work_character_driven_run_change')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const native = await import('../../character-driven-run')
    const owner = await readAuthorizedWorkspace(app.auth)
    const result = await (row.name === 'storyforge_work_character_driven_run_start'
      ? native.recoverMcpCharacterDrivenStart(owner, row.nativeRunId)
      : native.recoverMcpCharacterDrivenDecision(owner, row.nativeRunId, row.id)).catch(() => undefined)
    if (result) return { ...result, operationId: row.id }
  }
  if (row.nativeRunId && (row.name === 'storyforge_work_character_revision_start' || row.name === 'storyforge_work_character_revision_change')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const native = await import('../../character-revision-run')
    const owner = await readAuthorizedWorkspace(app.auth)
    const result = await (row.name === 'storyforge_work_character_revision_start'
      ? native.recoverMcpCharacterRevisionStart(owner, row.nativeRunId)
      : native.recoverMcpCharacterRevisionDecision(owner, row.nativeRunId, row.id)).catch(() => undefined)
    if (result) return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_character_lifecycle_revise' && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpCharacterLifecycleRevision } = await import('../../character-lifecycle')
    const actual = await recoverMcpCharacterLifecycleRevision(await readAuthorizedWorkspace(app.auth), row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_character_relation_create' || row.name === 'storyforge_character_relation_update' || row.name === 'storyforge_character_relation_remove') {
    const { recoverMcpRelationChange } = await import('../../character-relations')
    const result = await recoverMcpRelationChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.nativeRunId && (row.name === 'storyforge_character_relation_extract_start' || row.name === 'storyforge_character_relation_extract_change')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpRelationExtraction } = await import('../../character-relation-extract')
    const operation = row.name === 'storyforge_character_relation_extract_change' ? row.nativeCharacterRelationResumeOperationId ?? row.id : undefined
    const result = await recoverMcpRelationExtraction(await readAuthorizedWorkspace(app.auth), row.nativeRunId, operation).catch(() => undefined)
    if (result) return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_story_arc_create' || row.name === 'storyforge_story_arc_update' || row.name === 'storyforge_story_arc_stage_edit' || row.name === 'storyforge_story_arc_remove') {
    const { recoverMcpStoryArcChange } = await import('../../story-arcs')
    const result = await recoverMcpStoryArcChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_node_flow_create' || row.name === 'storyforge_node_flow_edit' || row.name === 'storyforge_node_flow_remove'
    || row.name === 'storyforge_node_legacy_workflow_copy') {
    const { recoverMcpNodeFlowChange } = await import('../../node-flows')
    const result = await recoverMcpNodeFlowChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if ((row.name === 'storyforge_node_run_start' || row.name === 'storyforge_node_run_model_start' || row.name === 'storyforge_node_run_resume')
    && !app.executing.has(row.id)) {
    const { recoverMcpLocalNodeRun } = await import('../../node-runs')
    const result = await recoverMcpLocalNodeRun(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_node_run_recover') {
    const { recoverMcpNodeRecoveryReceipt } = await import('../../node-runs')
    const result = await recoverMcpNodeRecoveryReceipt(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_node_run_control' && row.nativeNodeRunControl && ['running', 'needs_verification'].includes(row.state)
    && !app.executing.has(row.id)) {
    const { readMcpNodeRunStopReceipt } = await import('../../node-run-control')
    const actual = await readMcpNodeRunStopReceipt(await readAuthorizedWorkspace(app.auth), row.nativeNodeRunControl, row.id)
    if (actual) {
      await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state, patch: { state: 'committed', result: actual, message: undefined } })
      return { state: 'committed', result: actual, operationId: row.id }
    }
    return { ...result, state: 'needs_verification', operationId: row.id, message: 'The original stop receipt has not been verified.' }
  }
  if (row.name === 'storyforge_node_candidate_revise' || row.name === 'storyforge_node_candidate_decide') {
    const { recoverMcpNodeCandidateChange } = await import('../../node-candidates')
    const deciding = row.name === 'storyforge_node_candidate_decide'
    const executing = app.executing.has(row.id)
    const proof = await recoverMcpNodeCandidateChange(await readAuthorizedWorkspace(app.auth), row.id, deciding && !executing)
    if (proof) return { ...proof, operationId: row.id }
    // We skipped partial organization evidence for an active decision. If it
    // ends during the snapshot read, leave this poll running so the next one
    // checks the settled receipt instead of reporting an empty interruption.
    if (deciding && executing && row.state === 'running') return result
  }
  if (row.name === 'storyforge_history_text_save' && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpHistoryTextSave } = await import('../../history-text')
    const actual = await recoverMcpHistoryTextSave(await readAuthorizedWorkspace(app.auth), row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if ((isWorldOriginRunName(row.name, 'start') || isWorldOriginRunName(row.name, 'change')) && row.nativeRunId
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpWorldOriginRun } = await import('../../world-origin-runs')
    const change = row.nativeWorldOriginRunChange ?? row.nativeHistoryRunChange ?? row.nativeHistoryTextRunChange
    const actual = await recoverMcpWorldOriginRun(await readAuthorizedWorkspace(app.auth), worldOriginRunKind(row.name), row.nativeRunId, row.id, change)
    if (actual) {
      if (change?.action === 'stop') {
        await assertWorkspaceCommitAuthority(app.auth)
        await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state,
          patch: { state: actual.state, result: actual.result, message: actual.message } })
      }
      return { ...actual, operationId: row.id }
    }
  }
  if ((row.name === 'storyforge_history_analysis_start' || row.name === 'storyforge_history_analysis_control') && row.nativeRunId
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpHistoryAnalysis } = await import('../../history-analysis')
    const actual = await recoverMcpHistoryAnalysis(await readAuthorizedWorkspace(app.auth), row.nativeRunId,
      row.name === 'storyforge_history_analysis_control' ? row.id : undefined)
    return { ...actual, operationId: row.id }
  }
  if (row.name === 'storyforge_history_drafts_change' && row.nativeHistoryDraftGroupId !== undefined
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpHistoryDraftChange } = await import('../../history-drafts')
    const actual = await recoverMcpHistoryDraftChange(await readAuthorizedWorkspace(app.auth), row.id, row.nativeHistoryDraftGroupId)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_history_create' || row.name === 'storyforge_history_edit' || row.name === 'storyforge_history_remove') {
    const { recoverMcpHistoryChange } = await import('../../history')
    const result = await recoverMcpHistoryChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_foreshadow_write') {
    const { recoverMcpForeshadowWrite } = await import('../../foreshadow')
    const result = await recoverMcpForeshadowWrite(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_story_timeline_write') {
    const { recoverMcpStoryTimelineChange } = await import('../../story-timeline')
    const result = await recoverMcpStoryTimelineChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_cultivation_progress_remove') {
    const { recoverMcpCultivationProgressRemove } = await import('../../cultivation-progress')
    const result = await recoverMcpCultivationProgressRemove(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_cultivation_progress_context') {
    const { recoverMcpCultivationProgressContext } = await import('../../cultivation-progress')
    const result = await recoverMcpCultivationProgressContext(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id) &&
    (row.name === 'storyforge_work_cultivation_progress_generate' || row.name === 'storyforge_work_cultivation_progress_decide' || row.name === 'storyforge_work_cultivation_progress_abandon')) {
    const { recoverMcpCultivationProgress } = await import('../../cultivation-progress')
    const action = row.name === 'storyforge_work_cultivation_progress_generate' ? 'generate' : row.nativeCultivationProgressDecision
    if (action) return { ...await recoverMcpCultivationProgress(await readAuthorizedWorkspace(app.auth), row.nativeRunId, action, row.id), operationId: row.id }
  }
  if (row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id) &&
    (row.name === 'storyforge_work_story_timeline_generate' || row.name === 'storyforge_work_story_timeline_resume' ||
      row.name === 'storyforge_work_story_timeline_adopt' || row.name === 'storyforge_work_story_timeline_abandon')) {
    const { recoverMcpStoryTimelineExtraction } = await import('../../story-timeline-extraction')
    const action = row.name === 'storyforge_work_story_timeline_adopt' ? 'adopt'
      : row.name === 'storyforge_work_story_timeline_abandon' ? 'abandon' : 'extract'
    return { ...await recoverMcpStoryTimelineExtraction(await readAuthorizedWorkspace(app.auth), row.nativeRunId, action,
      row.nativeTimelineSelection, row.id), operationId: row.id }
  }
  if (row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)
    && (row.name === 'storyforge_work_foreshadow_generate' || row.name === 'storyforge_work_foreshadow_candidate_decide' || row.name === 'storyforge_work_foreshadow_abandon')) {
    const { recoverMcpForeshadowSuggestion } = await import('../../foreshadow-suggestions')
    const action = row.name === 'storyforge_work_foreshadow_generate' ? 'generate' : row.nativeForeshadowDecision
    if (action) return { ...await recoverMcpForeshadowSuggestion(await readAuthorizedWorkspace(app.auth), row.nativeRunId, action, row.id), operationId: row.id }
  }
  if (row.name === 'storyforge_world_map_manual_change' &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpWorldMapManual } = await import('../../world-map-manual')
    const result = await recoverMcpWorldMapManual(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.nativeRunId && ['running', 'needs_verification', 'failed'].includes(row.state)
    && !app.executing.has(row.id)) {
    if (row.name === 'storyforge_world_structure_generation_start') {
      const { recoverMcpWorldGroupGenerationStart } = await import('../../world-group-generation')
      const outcome = await recoverMcpWorldGroupGenerationStart(await readAuthorizedWorkspace(app.auth), row.nativeRunId)
      return { ...outcome, operationId: row.id }
    }
    if (row.name === 'storyforge_world_structure_generation_change') {
      const { recoverMcpWorldGroupGenerationDecision } = await import('../../world-group-generation')
      const outcome = await recoverMcpWorldGroupGenerationDecision(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.id)
      if (outcome) return { ...outcome, operationId: row.id }
    }
  }
  if (row.name === 'storyforge_world_structure_change') {
    const { recoverMcpWorldStructure } = await import('../../world-structure')
    const result = await recoverMcpWorldStructure(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_world_power_change' || row.name === 'storyforge_world_power_remove') {
    const { recoverMcpPowerManual } = await import('../../power-manual')
    const result = await recoverMcpPowerManual(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_world_rules_change' || row.name === 'storyforge_world_rules_remove' || row.name === 'storyforge_world_rules_draft_retry') {
    const { recoverMcpWorldRulesChange } = await import('../../world-rules')
    const result = await recoverMcpWorldRulesChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_location_write') {
    const { recoverMcpLocationChange } = await import('../../locations')
    const result = await recoverMcpLocationChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_geography_concept_generate' && row.nativeGeographyConcept && !app.executing.has(row.id)
    && ['running', 'needs_verification', 'failed'].includes(row.state)) {
    const { recoverMcpGeographyConcept } = await import('../../geography-preview')
    const actual = await recoverMcpGeographyConcept(await readAuthorizedWorkspace(app.auth), app.auth, row.id, row.nativeGeographyConcept)
      .catch(() => undefined)
    if (actual) return { state: 'candidate_ready', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_geography_change' && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpGeographyChange } = await import('../../geography')
    const actual = await recoverMcpGeographyChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (actual) return { state: 'committed', result: actual, operationId: row.id }
    return { state: 'needs_verification', message: 'The native geography receipt has not been found.', operationId: row.id }
  }
  if (row.name === 'storyforge_codex_entry_change' && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpCodexEntryChange } = await import('../../codex')
    const actual = await recoverMcpCodexEntryChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (actual) return { state: 'committed', result: actual, operationId: row.id }
    return { state: 'needs_verification', operationId: row.id, message: 'The native Codex receipt has not been found.' }
  }
  if (row.name === 'storyforge_codex_category_change' && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpCodexCategoryChange } = await import('../../codex-categories')
    const actual = await recoverMcpCodexCategoryChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (actual) return { state: 'committed', result: actual, operationId: row.id }
    return { state: 'needs_verification', operationId: row.id, message: 'The native Codex category receipt has not been found.' }
  }
  if ((row.name === 'storyforge_codex_production_start' || row.name === 'storyforge_codex_production_control') && row.nativeRunId
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpCodexProduction } = await import('../../codex-production')
    const actual = await recoverMcpCodexProduction(await readAuthorizedWorkspace(app.auth), row, row.nativeRunId,
      row.name === 'storyforge_codex_production_start')
    if (actual) return { ...actual, operationId: row.id }
  }
}
