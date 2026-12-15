import { readAuthorizedWorkspace } from '../../authorization'
import type { McpReceipt, McpResult } from '../../receipts'
import { isCandidateDraftSaveTool } from '../commands'
import type { McpSession } from '../session'

export async function recoverAdaptationReceipt(app: McpSession, row: McpReceipt, result: McpResult): Promise<McpResult | undefined> {
  if (isCandidateDraftSaveTool(row.name) && row.nativeCandidateDraft) {
    const { recoverMcpCandidateDraftSave } = await import('../../candidate-draft-save')
    const actual = await recoverMcpCandidateDraftSave(await readAuthorizedWorkspace(app.auth), row.id, row.nativeCandidateDraft)
    await readAuthorizedWorkspace(app.auth)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_screenplay_candidate_decide' && row.nativeRunId) {
    const { recoverMcpScreenplayDecision } = await import('../../screenplay')
    const actual = await recoverMcpScreenplayDecision(await readAuthorizedWorkspace(app.auth), row.nativeRunId,
      row.nativeScreenplayRecoveryOperationId ?? row.id)
    if (actual) return { ...actual, operationId: row.id }
  }
  if (row.name === 'storyforge_screenplay_task_close' && row.nativeRunId) {
    const { recoverMcpScreenplayTaskClose } = await import('../../screenplay')
    const result = await recoverMcpScreenplayTaskClose(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.id)
    if (result) return { state: 'cancelled', result, operationId: row.id }
  }
  if (row.name === 'storyforge_screenplay_start') {
    const { recoverMcpScreenplayStart } = await import('../../screenplay')
    const result = await recoverMcpScreenplayStart(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_screenplay_scene_status' || row.name === 'storyforge_screenplay_release_publish') {
    const api = await import('../../screenplay')
    const recover = row.name === 'storyforge_screenplay_scene_status' ? api.recoverMcpScreenplaySceneStatus : api.recoverMcpScreenplayRelease
    const result = await recover(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_screenplay_scene_edit') {
    const { recoverMcpScreenplaySceneEdit } = await import('../../screenplay-editor')
    const result = await recoverMcpScreenplaySceneEdit(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_adaptation_reopen') {
    const { recoverMcpAdaptationReopen } = await import('../../adaptation-reopen')
    const result = await recoverMcpAdaptationReopen(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_adaptation_source_sync') {
    const { recoverMcpAdaptationSync } = await import('../../adaptation-source-sync')
    const result = await recoverMcpAdaptationSync(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_adaptation_planning_save') {
    const { recoverMcpAdaptationPlanning } = await import('../../adaptation-planning')
    const result = await recoverMcpAdaptationPlanning(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_adaptation_issue_dismiss') {
    const { recoverMcpAdaptationDismissal } = await import('../../adaptation-review')
    const result = await recoverMcpAdaptationDismissal(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_comic_editor_apply') {
    const { recoverMcpComicEditorChange } = await import('../../comic-editor')
    const result = await recoverMcpComicEditorChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_comic_visual_subject_change') {
    const { recoverMcpComicVisualSubjectChange } = await import('../../comic-subjects')
    const result = await recoverMcpComicVisualSubjectChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_adaptation_author_review') {
    const { recoverMcpAdaptationAuthorReview } = await import('../../adaptation-author-review')
    const result = await recoverMcpAdaptationAuthorReview(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_motion_episode_set' || row.name === 'storyforge_motion_prompt_pack_compile') {
    const api = await import('../../motion')
    const recover = row.name === 'storyforge_motion_episode_set' ? api.recoverMcpMotionEpisode : api.recoverMcpMotionPack
    const result = await recover(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_motion_manual_save') {
    const { recoverMcpMotionManualSave } = await import('../../motion-manual')
    const result = await recoverMcpMotionManualSave(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_motion_media_upload' || row.name === 'storyforge_motion_media_select' || row.name === 'storyforge_motion_material_remove') {
    const { recoverMcpMotionMedia } = await import('../../motion-media')
    const result = await recoverMcpMotionMedia(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_motion_review_decide') {
    const { recoverMcpMotionReviewDecision } = await import('../../motion-review')
    const result = await recoverMcpMotionReviewDecision(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_motion_prompt_edit') {
    const { recoverMcpMotionPrompt } = await import('../../motion-prompt')
    const result = await recoverMcpMotionPrompt(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_comic_media_generate' && row.nativeComicImageRequest
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { readMcpComicGeneratedImages } = await import('../../comic-media')
    const saved = await readMcpComicGeneratedImages(await readAuthorizedWorkspace(app.auth),
      row.nativeComicImageRequest.hash, row.nativeComicImageRequest.count)
    if (saved) return { state: 'candidate_ready', result: saved, operationId: row.id }
  }
  if (row.name === 'storyforge_comic_media_upload' || row.name === 'storyforge_comic_media_select') {
    const { recoverMcpComicMedia } = await import('../../comic-media')
    const result = await recoverMcpComicMedia(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_comic_media_remove') {
    const { recoverMcpComicMediaRemoval } = await import('../../comic-media')
    const result = await recoverMcpComicMediaRemoval(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_comic_start' || row.name === 'storyforge_comic_release_publish') {
    const api = await import('../../comic')
    const recover = row.name === 'storyforge_comic_start' ? api.recoverMcpComicStart : api.recoverMcpComicRelease
    const result = await recover(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_comic_task_stop_waiting' && row.nativeRunId) {
    const { recoverMcpComicStop } = await import('../../comic')
    const result = await recoverMcpComicStop(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.id)
    if (result) return { state: 'completed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_comic_task_recover' && row.nativeRunId) {
    const { readMcpComicCandidateRecovery } = await import('../../comic')
    const result = await readMcpComicCandidateRecovery(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.id)
    if (result) return { state: 'candidate_ready', result, operationId: row.id }
  }
  if (row.name === 'storyforge_comic_candidate_decide' && row.nativeRunId) {
    const { recoverMcpComicDecision } = await import('../../comic')
    const outcome = await recoverMcpComicDecision(await readAuthorizedWorkspace(app.auth), row.nativeRunId,
      row.nativeComicRecoveryOperationId ?? row.id)
    if (outcome) return { ...outcome, operationId: row.id }
  }
  if (row.name === 'storyforge_motion_candidate_decide' && row.nativeRunId) {
    const { recoverMcpMotionDecision } = await import('../../motion')
    const outcome = await recoverMcpMotionDecision(await readAuthorizedWorkspace(app.auth), row.nativeRunId,
      row.nativeMotionRecoveryOperationId ?? row.id)
    if (outcome) return { ...outcome, operationId: row.id }
  }
  if (row.name === 'storyforge_motion_task_stop_waiting' && row.nativeRunId) {
    const { recoverMcpMotionStop } = await import('../../motion')
    const result = await recoverMcpMotionStop(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.id)
    if (result) return { state: 'completed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_motion_task_recover' && row.nativeRunId) {
    const { readMcpMotionCandidateRecovery } = await import('../../motion')
    const result = await readMcpMotionCandidateRecovery(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.id)
    if (result) return { state: 'candidate_ready', result, operationId: row.id }
  }
  if (row.name === 'storyforge_motion_release_publish') {
    const { recoverMcpMotionRelease } = await import('../../motion')
    const result = await recoverMcpMotionRelease(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_project_auto_snapshot_retry' && ['running', 'needs_verification'].includes(row.state)) {
    if (app.executing.has(row.id)) return result
    const { readMcpCreatedSnapshot } = await import('../../snapshots')
    const owner = await readAuthorizedWorkspace(app.auth)
    const snapshot = await readMcpCreatedSnapshot(owner, row.id, app.auth.signal, 'auto').catch(() => undefined)
    if (snapshot) return { state: 'committed', operationId: row.id, result: snapshot }
  }
  if (row.name === 'storyforge_project_snapshot_create') {
    const { readMcpCreatedSnapshot } = await import('../../snapshots')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = await readMcpCreatedSnapshot(owner, row.id, app.auth.signal).catch(() => undefined)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
}
