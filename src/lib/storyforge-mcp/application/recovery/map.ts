import { readAuthorizedWorkspace } from '../../authorization'
import { readMcpReceipt, type McpReceipt, type McpResult } from '../../receipts'
import type { McpSession } from '../session'

export async function recoverMapReceipt(app: McpSession, row: McpReceipt, result: McpResult, verifyTemporaryPaint: boolean): Promise<McpResult | undefined> {
  if (row.name === 'storyforge_world_map_paint_cache_clear' && row.nativeAtlasPaintTarget) {
    const { recoverMcpAtlasCacheClear } = await import('../../atlas-cache')
    const actual = await recoverMcpAtlasCacheClear(await readAuthorizedWorkspace(app.auth), row.nativeAtlasPaintTarget, row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_world_map_paint_adopt' && row.nativeAtlasPaintTarget) {
    const { readMcpAdoptedPaint } = await import('../../atlas-paint')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = await readMcpAdoptedPaint(owner, row.nativeAtlasPaintTarget, row.id).catch(() => undefined)
    if (verifyTemporaryPaint) return actual ? result : { state: 'not_available', operationId: row.id,
      message: 'The temporary artwork is no longer selected in this author window.' }
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.nativeRunId && (row.name === 'storyforge_story_core_generate' || row.name === 'storyforge_story_core_candidate_decide')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpStoryCoreRun } = await import('../../story-core-generation')
    const result = await recoverMcpStoryCoreRun(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.name === 'storyforge_story_core_candidate_decide')
    if (result) return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_story_core_candidate_revise') {
    const { recoverMcpStoryCoreRevision } = await import('../../story-core-generation')
    const result = await recoverMcpStoryCoreRevision(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.nativeRunId && (row.name === 'storyforge_story_arc_generate' || row.name === 'storyforge_story_arc_candidate_decide')) {
    const { recoverMcpStoryArcRun } = await import('../../story-arc-generation')
    const result = await recoverMcpStoryArcRun(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.name === 'storyforge_story_arc_candidate_decide')
    if (result) return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_story_arc_candidate_revise') {
    const { recoverMcpStoryArcRevision } = await import('../../story-arc-generation')
    const result = await recoverMcpStoryArcRevision(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_story_core_field_save') {
    const { recoverMcpStoryCoreSave } = await import('../../story-core')
    const result = await recoverMcpStoryCoreSave(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_worldview_field_save') {
    const { recoverMcpWorldviewSave } = await import('../../worldview')
    const result = await recoverMcpWorldviewSave(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_work_chapter_save' || row.name === 'storyforge_work_text_replace_apply'
    || row.name === 'storyforge_work_manuscript_replace_apply') {
    if (app.executing.has(row.id)) return result
    if (row.state === 'running') {
      const persisted = await readMcpReceipt(app.auth.scopeKey, row.id)
      if (persisted && persisted.state !== 'running') return app.inspect(persisted)
    }
    const { readMcpCommittedTextEdit } = await import('../../author-text')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = await readMcpCommittedTextEdit(owner, row.id).catch(() => undefined)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_work_text_replace_undo' && row.nativeSnapshotId) {
    if (app.executing.has(row.id)) return result
    const { readMcpTextReplacementUndo } = await import('../../author-text')
    const actual = await readMcpTextReplacementUndo(await readAuthorizedWorkspace(app.auth), row.nativeSnapshotId, row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_work_entity_rename_apply' || row.name === 'storyforge_work_entity_rename_undo' && row.nativeSnapshotId) {
    if (app.executing.has(row.id)) return result
    const api = await import('../../entity-rename')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = row.name === 'storyforge_work_entity_rename_apply' ? await api.recoverMcpEntityRename(owner, row.id)
      : await api.recoverMcpEntityRenameUndo(owner, row.nativeSnapshotId!, row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_work_outline_write' || row.name === 'storyforge_work_outline_review') {
    const { recoverMcpOutlineWrite } = await import('../../outline')
    const actual = await recoverMcpOutlineWrite(await readAuthorizedWorkspace(app.auth), row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_short_novel_authoring_write') {
    const { recoverMcpShortNovelAuthoring } = await import('../../short-novel-authoring')
    const actual = await recoverMcpShortNovelAuthoring(await readAuthorizedWorkspace(app.auth), row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_work_scene_outline_write') {
    const { recoverMcpSceneWrite } = await import('../../scene-outline')
    const actual = await recoverMcpSceneWrite(await readAuthorizedWorkspace(app.auth), row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_work_scene_outline_workshop_change' && ['running', 'needs_verification'].includes(row.state)
    && !app.executing.has(row.id)) {
    const { recoverMcpOutlineWorkshopAdoption } = await import('../../outline-workshop')
    await readAuthorizedWorkspace(app.auth)
    const actual = await recoverMcpOutlineWorkshopAdoption(app.auth, row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.name === 'storyforge_world_narrative_compile_start' || row.name === 'storyforge_world_narrative_compile_control'
    || row.name === 'storyforge_world_narrative_compile_seal') {
    if (row.state === 'needs_verification' && row.result) return result
    const { recoverMcpNarrativeCompilation } = await import('../../narrative-compilation')
    const actual = await recoverMcpNarrativeCompilation(await readAuthorizedWorkspace(app.auth), app.auth, row)
    if (actual) return { ...actual, operationId: row.id }
  }
  if (row.name === 'storyforge_work_scene_outline_candidate_decide') {
    const { recoverMcpSceneDecision } = await import('../../scene-generation')
    const actual = await recoverMcpSceneDecision(await readAuthorizedWorkspace(app.auth), row.id)
    if (actual) return { ...actual, operationId: row.id }
  }
  if (row.name === 'storyforge_work_scene_outline_candidate_revise') {
    const { recoverMcpSceneRevision } = await import('../../scene-generation')
    const actual = await recoverMcpSceneRevision(await readAuthorizedWorkspace(app.auth), row.id)
    if (actual) return { state: 'candidate_ready', operationId: row.id, result: actual }
  }
}
