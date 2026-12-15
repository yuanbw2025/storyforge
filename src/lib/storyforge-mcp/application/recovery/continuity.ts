import { assertWorkspaceCommitAuthority, McpActionError, readAuthorizedWorkspace } from '../../authorization'
import { readMcpReceipt, updateMcpReceipt, type McpReceipt, type McpResult } from '../../receipts'
import type { McpSession } from '../session'

export async function recoverContinuityReceipt(app: McpSession, row: McpReceipt, result: McpResult): Promise<McpResult | undefined> {
  if (row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id) &&
    (row.name === 'storyforge_work_inventory_generate' || row.name === 'storyforge_work_inventory_resume' ||
      row.name === 'storyforge_work_inventory_adopt' || row.name === 'storyforge_work_inventory_abandon')) {
    const { recoverMcpInventoryExtraction } = await import('../../inventory-extraction')
    const action = row.name === 'storyforge_work_inventory_adopt' ? 'adopt' : row.name === 'storyforge_work_inventory_abandon' ? 'abandon' : 'extract'
    return { ...await recoverMcpInventoryExtraction(await readAuthorizedWorkspace(app.auth), row.nativeRunId, action,
      row.nativeInventorySelection), operationId: row.id }
  }
  if (row.nativeSceneVerificationReportId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id) &&
    (row.name === 'storyforge_scene_verify_generate' || row.name === 'storyforge_scene_verify_stop')) {
    const { recoverMcpSceneVerification } = await import('../../scene-verification')
    const result = await recoverMcpSceneVerification(await readAuthorizedWorkspace(app.auth), { worldGroupId: row.nativeSceneVerificationGroupId },
      row.nativeSceneVerificationReportId)
    if (result && (row.name !== 'storyforge_scene_verify_stop' || result.state === 'cancelled')) return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_impact_review' && row.nativeImpactAuthorReview && row.nativeRunId &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpImpactReview } = await import('../../chapter-impact')
    const result = await recoverMcpImpactReview(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.nativeImpactAuthorReview)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if ((row.name === 'storyforge_work_impact_handoff_start' || row.name === 'storyforge_work_impact_handoff_complete') &&
    row.nativeImpactHandoff && row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpImpactHandoff } = await import('../../impact-handoff')
    const action = row.name === 'storyforge_work_impact_handoff_start' ? 'start' : 'complete'
    return { ...await recoverMcpImpactHandoff(await readAuthorizedWorkspace(app.auth), row.nativeImpactHandoff.chapterId,
      row.nativeRunId, action, row.nativeImpactHandoff.targetHash), operationId: row.id }
  }
  if (row.name === 'storyforge_work_impact_stale_apply') {
    const { recoverMcpImpactStale } = await import('../../chapter-impact')
    const result = await recoverMcpImpactStale(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_memory_review' || row.name === 'storyforge_work_memory_foreshadow') {
    const { recoverMcpChapterReconciliation } = await import('../../chapter-memory')
    const result = await recoverMcpChapterReconciliation(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.nativeRunId && row.nativeProseChapterId && !app.executing.has(row.id) && ['running', 'needs_verification'].includes(row.state) &&
    (row.name === 'storyforge_work_memory_generate' || row.name === 'storyforge_work_memory_decide' || row.name === 'storyforge_work_memory_abandon')) {
    const { recoverMcpChapterMemoryRun } = await import('../../chapter-memory-generation')
    return { ...await recoverMcpChapterMemoryRun(await readAuthorizedWorkspace(app.auth), {
      chapterId: row.nativeProseChapterId, runId: row.nativeRunId,
    }, row.nativeChapterMemoryDecision ?? 'generate'), operationId: row.id }
  }
  if (row.nativeRunId && row.nativeProseChapterId && !app.executing.has(row.id) && ['running', 'needs_verification'].includes(row.state) &&
    (row.name === 'storyforge_work_impact_patch_create' || row.name === 'storyforge_work_impact_patch_decide')) {
    const { recoverMcpImpactPatch } = await import('../../impact-patch')
    try {
      const result = await recoverMcpImpactPatch(await readAuthorizedWorkspace(app.auth), { chapterId: row.nativeProseChapterId,
        runId: row.nativeRunId, candidateHash: row.nativeImpactPatchDecision?.candidateHash }, row.nativeImpactPatchDecision?.decision)
      return { ...result, operationId: row.id }
    } catch (error) {
      if (!(error instanceof McpActionError) || error.state !== 'not_available') throw error
    }
  }
  if (row.nativeRunId && row.nativeProseChapterId && !app.executing.has(row.id) && ['running', 'needs_verification'].includes(row.state) &&
    (row.name === 'storyforge_work_impact_rebuild_start' || row.name === 'storyforge_work_impact_rebuild_resume')) {
    const { recoverMcpImpactRebuild } = await import('../../impact-rebuild')
    return { ...await recoverMcpImpactRebuild(await readAuthorizedWorkspace(app.auth), {
      chapterId: row.nativeProseChapterId, runId: row.nativeRunId,
    }), operationId: row.id }
  }
  if (row.nativeRunId && row.nativeProseChapterId && !app.executing.has(row.id) && ['running', 'needs_verification'].includes(row.state) &&
    (row.name === 'storyforge_work_impact_regeneration_start' || row.name === 'storyforge_work_impact_regeneration_decide')) {
    const { recoverMcpImpactRegeneration } = await import('../../impact-regeneration')
    return { ...await recoverMcpImpactRegeneration(await readAuthorizedWorkspace(app.auth), {
      chapterId: row.nativeProseChapterId, runId: row.nativeRunId,
    }, row.nativeImpactRegenerationDecision), operationId: row.id }
  }
  if (row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id) &&
    (row.name === 'storyforge_work_emotion_generate' || row.name === 'storyforge_work_emotion_decide' || row.name === 'storyforge_work_emotion_abandon')) {
    const { recoverMcpEmotionGeneration } = await import('../../emotion-beat-generation')
    const action = row.name === 'storyforge_work_emotion_generate' ? 'generate' : row.name === 'storyforge_work_emotion_decide' ? 'decide' : 'abandon'
    return { ...await recoverMcpEmotionGeneration(await readAuthorizedWorkspace(app.auth), row.nativeRunId, action,
      row.nativeEmotionDecision, row.id), operationId: row.id }
  }
  if (row.name === 'storyforge_work_emotion_write') {
    const { recoverMcpEmotionBeatChange } = await import('../../emotion-beats')
    const result = await recoverMcpEmotionBeatChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_state_write') {
    const { recoverMcpStateChange } = await import('../../state-cards')
    const result = await recoverMcpStateChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_inventory_write') {
    const { recoverMcpInventoryChange } = await import('../../inventory')
    const result = await recoverMcpInventoryChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_knowledge_create' || row.name === 'storyforge_work_knowledge_decide') {
    const { recoverMcpKnowledgeWrite } = await import('../../knowledge')
    const result = await recoverMcpKnowledgeWrite(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.nativeTableDesk && !app.executing.has(row.id) && ['running', 'needs_verification'].includes(row.state)) {
    const { recoverMcpDesk } = await import('../../ttrpg-desks')
    const result = await recoverMcpDesk(await readAuthorizedWorkspace(app.auth), row.nativeTableDesk)
    if (result) return { state: 'committed', operationId: row.id, result }
  }
  if (row.nativeFactRun && !app.executing.has(row.id) && ['running', 'needs_verification'].includes(row.state)) {
    const { recoverMcpFactRun } = await import('../../fact-runs')
    const result = await recoverMcpFactRun(await readAuthorizedWorkspace(app.auth), app.auth, row.nativeFactRun)
    return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_retrieval_policy' || row.name === 'storyforge_work_retrieval_index'
    || row.name === 'storyforge_fact_candidate_import') {
    const { recoverMcpRetrievalChange } = await import('../../retrieval')
    const native = await recoverMcpRetrievalChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { operationId: row.id, state: 'committed', result: native }
  }
  if (row.name === 'storyforge_fact_decide') {
    const { recoverMcpFactDecision } = await import('../../facts')
    const outcome = await recoverMcpFactDecision(await readAuthorizedWorkspace(app.auth), row.id)
    if (outcome) return { ...outcome, operationId: row.id }
  }
  if (row.nativeRunId && row.nativeProseChapterId && (row.name === 'storyforge_work_consistency_start' || row.name === 'storyforge_work_consistency_resume')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpConsistencyAudit } = await import('../../consistency-audit')
    const result = await recoverMcpConsistencyAudit(await readAuthorizedWorkspace(app.auth), { chapterId: row.nativeProseChapterId, runId: row.nativeRunId })
    return { ...result, operationId: row.id }
  }
  if (row.nativeRunId && row.nativeProseChapterId && !app.executing.has(row.id) && ['running', 'needs_verification', 'failed'].includes(row.state)
    && (row.name === 'storyforge_work_quality_start' || row.name === 'storyforge_work_quality_revise')) {
    const { recoverMcpQualityRun } = await import('../../quality-review')
    const kind = row.name === 'storyforge_work_quality_start' ? 'review' : 'revision'
    const result = await recoverMcpQualityRun(await readAuthorizedWorkspace(app.auth), { chapterId: row.nativeProseChapterId, runId: row.nativeRunId, kind })
    return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_quality_decide') {
    const { recoverMcpQualityDecision } = await import('../../quality-review')
    const result = await recoverMcpQualityDecision(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_quality_abandon' && row.nativeRunId && row.nativeProseChapterId) {
    const { recoverMcpQualityAbandon } = await import('../../quality-review')
    const result = await recoverMcpQualityAbandon(await readAuthorizedWorkspace(app.auth), { chapterId: row.nativeProseChapterId, runId: row.nativeRunId }, row.id)
    if (result) return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_inspiration_fragment_change') {
    const { recoverMcpInspirationFragment } = await import('../../inspiration')
    const result = await recoverMcpInspirationFragment(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_inspiration_version_apply') {
    const { recoverMcpInspirationAdoption } = await import('../../inspiration-adoption')
    const result = await recoverMcpInspirationAdoption(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_inspiration_prompt_change') {
    const { recoverMcpInspirationPromptChange } = await import('../../inspiration-prompt')
    const result = await recoverMcpInspirationPromptChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_inspiration_prompt_draft_change' && row.state !== 'committed' && !app.executing.has(row.id)) {
    const { recoverMcpInspirationPromptDraftChange } = await import('../../inspiration-prompt')
    const result = recoverMcpInspirationPromptDraftChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) {
      await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state,
        patch: { state: 'committed', result, message: undefined } })
      return { state: 'committed', result, operationId: row.id }
    }
  }
  if (row.name === 'storyforge_work_creative_rules_write') {
    const { recoverMcpCreativeRulesWrite } = await import('../../creative-rules')
    const result = await recoverMcpCreativeRulesWrite(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_creative_rules_run_start' && row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpCreativeRulesRun } = await import('../../creative-rules-run')
    const result = await recoverMcpCreativeRulesRun(await readAuthorizedWorkspace(app.auth), row.nativeRunId)
    return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_creative_rules_run_change' && row.nativeRunId && !app.executing.has(row.id)) {
    const { recoverMcpCreativeRulesDecision } = await import('../../creative-rules-run')
    const result = await recoverMcpCreativeRulesDecision(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.id)
    if (result) return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_inspiration_start' && row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpInspirationStart } = await import('../../inspiration')
    const result = await recoverMcpInspirationStart(await readAuthorizedWorkspace(app.auth), row.nativeRunId)
    return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_inspiration_run_change' && row.nativeRunId && !app.executing.has(row.id)) {
    const { recoverMcpInspirationCandidate } = await import('../../inspiration')
    const result = await recoverMcpInspirationCandidate(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.id)
    if (result) return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_chapter_organization_start' && row.nativeRunId && row.nativeProseChapterId
    && ['running', 'needs_verification', 'failed'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpChapterOrganization } = await import('../../chapter-organization')
    return { ...await recoverMcpChapterOrganization(await readAuthorizedWorkspace(app.auth), row.nativeProseChapterId, row.nativeRunId), operationId: row.id }
  }
  if (row.name === 'storyforge_work_chapter_organization_adopt' && row.nativeRunId && row.nativeProseChapterId
    && ['running', 'needs_verification', 'failed'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpChapterOrganizationAdoption } = await import('../../chapter-organization-adoption')
    const actual = await recoverMcpChapterOrganizationAdoption(await readAuthorizedWorkspace(app.auth),
      { chapterId: row.nativeProseChapterId, runId: row.nativeRunId }, row.id)
    if (actual) return { ...actual, operationId: row.id }
  }
  if (row.name === 'storyforge_work_chapter_after_candidate_adopt' && row.nativeRunId && row.nativeParentRunId && row.nativeProseChapterId
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpChapterAfterAdoption } = await import('../../chapter-after')
    const result = await recoverMcpChapterAfterAdoption(await readAuthorizedWorkspace(app.auth),
      { chapterId: row.nativeProseChapterId, parentRunId: row.nativeParentRunId, childRunId: row.nativeRunId }, row.id)
    if (result) return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_chapter_after_run' && row.nativeRunId && row.nativeParentRunId && row.nativeProseChapterId
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpChapterAfter } = await import('../../chapter-after')
    return { ...await recoverMcpChapterAfter(await readAuthorizedWorkspace(app.auth),
      { chapterId: row.nativeProseChapterId, parentRunId: row.nativeParentRunId }, row.nativeRunId), operationId: row.id }
  }
  if (row.name === 'storyforge_work_chapter_after_skip' && row.nativeRunId && row.nativeParentRunId && row.nativeProseChapterId
    && ['running', 'needs_verification', 'failed'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpChapterAfterSkip } = await import('../../chapter-after')
    const actual = await recoverMcpChapterAfterSkip(await readAuthorizedWorkspace(app.auth),
      { chapterId: row.nativeProseChapterId, parentRunId: row.nativeParentRunId, childRunId: row.nativeRunId }, row.id)
    if (actual) {
      await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state,
        patch: { ...actual, message: undefined } })
      return { ...actual, operationId: row.id }
    }
    if (row.state === 'running') return { ...result, state: 'needs_verification', message: 'No native skip has been verified for this request.' }
  }
  if ((row.name === 'storyforge_work_prose_selection_start' || row.name === 'storyforge_work_prose_selection_change')
    && row.nativeRunId && row.nativeProseChapterId && ['running', 'needs_verification'].includes(row.state)) {
    if (app.executing.has(row.id)) return result
    if (row.state === 'running') {
      const persisted = await readMcpReceipt(app.auth.scopeKey, row.id)
      if (persisted && persisted.state !== 'running') return app.inspect(persisted)
    }
    const { recoverMcpSelectionEdit } = await import('../../selection-edit')
    const actual = await recoverMcpSelectionEdit(await readAuthorizedWorkspace(app.auth), row.nativeProseChapterId, row.nativeRunId,
      row.name === 'storyforge_work_prose_selection_change' ? row.id : undefined)
    await assertWorkspaceCommitAuthority(app.auth)
    if (actual) return { ...actual, operationId: row.id }
    if (row.state === 'needs_verification') return result
  }
  if ((row.name === 'storyforge_work_prose_generate' || row.name === 'storyforge_work_prose_task_resume') && row.nativeRunId && row.nativeProseChapterId
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpProseGeneration } = await import('../../prose')
    return { ...await recoverMcpProseGeneration(await readAuthorizedWorkspace(app.auth), row.nativeProseChapterId, row.nativeRunId), operationId: row.id }
  }
  if (row.name === 'storyforge_work_prose_task_end' && row.nativeProseChapterId && row.nativeRunId) {
    const { recoverMcpProseEnd } = await import('../../prose')
    const result = await recoverMcpProseEnd(await readAuthorizedWorkspace(app.auth),
      { chapterId: row.nativeProseChapterId, runId: row.nativeRunId }, row.id)
    if (result) return { state: 'cancelled', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_prose_candidate_revise') {
    const { recoverMcpProseRevision } = await import('../../prose')
    const result = await recoverMcpProseRevision(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'candidate_ready', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_prose_candidate_decide') {
    if (app.executing.has(row.id)) return result
    const { recoverMcpProseDecision } = await import('../../prose')
    const decision = await recoverMcpProseDecision(await readAuthorizedWorkspace(app.auth), app.auth, row.id)
    if (decision) return { ...decision, operationId: row.id }
  }
  if (row.name === 'storyforge_comic_generate' && row.nativeRunId
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpComicGeneration } = await import('../../comic')
    return { ...await recoverMcpComicGeneration(await readAuthorizedWorkspace(app.auth), row.nativeRunId), operationId: row.id }
  }
  if (row.name === 'storyforge_motion_generate' && row.nativeRunId
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpMotionGeneration } = await import('../../motion')
    const result = await recoverMcpMotionGeneration(await readAuthorizedWorkspace(app.auth), row.nativeRunId)
    return { ...result, operationId: row.id }
  }
  if (row.nativeProductionId && row.nativeBuildId && (row.name === 'storyforge_product_production_run' || row.name === 'storyforge_open_world_creator_run')
    && ['running', 'needs_verification'].includes(row.state)) {
    const { readMcpProductionProgress } = await import('../../production')
    const native = await readMcpProductionProgress(await readAuthorizedWorkspace(app.auth), {
      productionId: row.nativeProductionId, buildId: row.nativeBuildId,
    }).catch(() => undefined)
    if (native) return app.executing.has(row.id) ? { ...result, result: native } : {
      state: 'needs_verification', operationId: row.id, result: native,
      message: 'Read the native Build projection before requesting any continuation.',
    }
  }
}
