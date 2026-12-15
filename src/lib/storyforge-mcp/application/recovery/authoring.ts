import { readAuthorizedWorkspace } from '../../authorization'
import type { McpReceipt, McpResult } from '../../receipts'
import type { McpSession } from '../session'

export async function recoverAuthoringReceipt(app: McpSession, row: McpReceipt, result: McpResult): Promise<McpResult | undefined> {
  const attachment = (result.result as { attachment?: { id: string } } | undefined)?.attachment
  if (attachment && !app.attachments.has(attachment.id)) {
    return { state: 'not_available', operationId: row.id, message: 'The attachment is no longer available to this connection.' }
  }
  if (row.name === 'storyforge_device_prompt_asset_change' &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpPromptAssetChange } = await import('../../prompt-assets')
    const native = await recoverMcpPromptAssetChange(app.auth, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_device_prompt_library_change' && row.nativePromptImport &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { readMcpLibraryImport } = await import('../../prompt-library')
    const native = await readMcpLibraryImport(app.auth, row.id, row.nativePromptImport)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_device_workflow_change' &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpPromptWorkflowChange } = await import('../../prompt-workflows')
    const native = await recoverMcpPromptWorkflowChange(app.auth, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if ((row.name === 'storyforge_work_cover_upload' || row.name === 'storyforge_work_cover_remove') &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpWorkCoverChange } = await import('../../work-cover')
    const native = await recoverMcpWorkCoverChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_work_cover_image_adopt' && row.nativeCoverAdoption &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpCoverImageAdoption } = await import('../../work-cover-image')
    const { draftId, operationKey } = row.nativeCoverAdoption
    const native = await recoverMcpCoverImageAdoption(await readAuthorizedWorkspace(app.auth), draftId, operationKey)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_short_novel_expand' && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpShortNovelExpansion } = await import('../../short-novel-expansion')
    const actual = await recoverMcpShortNovelExpansion(await readAuthorizedWorkspace(app.auth, 'short-novel-expansion-receipt'), row.id)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.nativeRunId && (row.name === 'storyforge_work_cover_image_generate' || row.name === 'storyforge_work_cover_image_recover') &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { mcpCoverImageRunResult } = await import('../../work-cover-image')
    return { ...await mcpCoverImageRunResult(await readAuthorizedWorkspace(app.auth), row.nativeRunId), operationId: row.id }
  }
  if (row.nativeRunId && (row.name === 'storyforge_work_style_start' || row.name === 'storyforge_work_style_control') &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { readMcpStyleRun } = await import('../../style-learning')
    const native = await readMcpStyleRun(await readAuthorizedWorkspace(app.auth), row.nativeRunId)
    const decision = row.nativeStyleDecision
    const settled = decision && native.decision === decision.kind &&
      (decision.kind === 'abandon' || decision.candidateHash === native.candidateHash)
    const state = row.name === 'storyforge_work_style_start' && native.candidateHash ? 'candidate_ready'
      : settled ? (native.decision === 'adopt' ? 'committed' : 'completed') : 'needs_verification'
    return { state, operationId: row.id, result: native }
  }
  if ((row.name === 'storyforge_work_style_profile_change' || row.name === 'storyforge_work_style_calibration_save') &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpStyleProfileChange } = await import('../../style-profile')
    const native = await recoverMcpStyleProfileChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeRunId && row.nativeReferenceDerivedOperation &&
    (row.name === 'storyforge_document_reference_derived_start' || row.name === 'storyforge_document_reference_derived_decide') &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpReferenceDerived } = await import('../../reference-derived')
    return { ...await recoverMcpReferenceDerived(await readAuthorizedWorkspace(app.auth), row.nativeReferenceDerivedOperation, row.nativeRunId, row.id), operationId: row.id }
  }
  if (row.name === 'storyforge_document_reference_analysis_activate' &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpReferenceActivation } = await import('../../reference-analysis')
    const native = await recoverMcpReferenceActivation(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_document_reference_analysis_prepare' && row.nativeReferenceId && row.nativeSourceSha256 &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpReferenceSource } = await import('../../reference-analysis')
    const native = await recoverMcpReferenceSource(await readAuthorizedWorkspace(app.auth), row.nativeReferenceId, row.id, row.nativeSourceSha256)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_document_reference_analysis_resume' && row.nativeReferenceId && row.nativeRunId &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const owner = await readAuthorizedWorkspace(app.auth)
    if (row.nativeReferenceAnalysisResult) return { ...row.nativeReferenceAnalysisResult, operationId: row.id }
    const { getMcpReferenceAnalysis } = await import('../../reference-analysis')
    const native = await getMcpReferenceAnalysis(owner, { referenceId: row.nativeReferenceId, runId: row.nativeRunId })
    return { state: 'needs_verification', operationId: row.id, result: native,
      message: 'The operation receipt was interrupted. Inspect the saved native analysis before continuing.' }
  }
  if (row.name === 'storyforge_short_novel_candidate_generate' && row.nativeRunId
    && ['running', 'needs_verification', 'candidate_ready'].includes(row.state) && !app.executing.has(row.id)) {
    const { readMcpShortNovelGeneration } = await import('../../short-novel')
    const native = await readMcpShortNovelGeneration(await readAuthorizedWorkspace(app.auth), row.nativeRunId)
    if (native) return { ...native, operationId: row.id }
  }
  if (row.name === 'storyforge_worldview_field_generate' && row.nativeRunId
    && ['running', 'needs_verification', 'candidate_ready'].includes(row.state) && !app.executing.has(row.id)) {
    const { getMcpWorldviewCandidate } = await import('../../worldview')
    const current = await getMcpWorldviewCandidate(await readAuthorizedWorkspace(app.auth), row.nativeRunId).catch(() => undefined)
    if (current) return {
      state: current.status.candidateHash ? 'candidate_ready' : current.status.runState === 'cancelled' ? 'cancelled' : 'needs_verification',
      result: current.status, operationId: row.id,
    }
  }
  if (row.name === 'storyforge_work_scene_outline_generate' && row.nativeRunId
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpSceneGeneration } = await import('../../scene-generation')
    const native = await recoverMcpSceneGeneration(await readAuthorizedWorkspace(app.auth), row.nativeRunId)
    if (native) return { ...native, operationId: row.id }
  }
  if (row.name === 'storyforge_screenplay_generate' && row.nativeRunId
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpScreenplayGeneration } = await import('../../screenplay')
    const native = await recoverMcpScreenplayGeneration(await readAuthorizedWorkspace(app.auth), row.nativeRunId)
    if (native) return { ...native, operationId: row.id }
  }
  if (row.nativeRunId && (row.name === 'storyforge_location_extraction_generate' || row.name === 'storyforge_location_extraction_resume'
    || row.name === 'storyforge_location_extraction_decide' || row.name === 'storyforge_location_extraction_end')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpLocationExtraction } = await import('../../location-extraction')
    const result = await recoverMcpLocationExtraction(await readAuthorizedWorkspace(app.auth), row.nativeRunId)
    if (result) return { ...result, operationId: row.id }
  }
  if (row.name === 'storyforge_character_create' || row.name === 'storyforge_character_update' || row.name === 'storyforge_character_remove') {
    const { recoverMcpCharacterChange } = await import('../../characters')
    const result = await recoverMcpCharacterChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.name === 'storyforge_document_reference_edit' || row.name === 'storyforge_document_reference_remove'
    || row.name === 'storyforge_document_reference_analysis_discard') {
    const { recoverMcpReferenceRecord } = await import('../../reference-records')
    const result = await recoverMcpReferenceRecord(await readAuthorizedWorkspace(app.auth), row.id,
      row.name === 'storyforge_document_reference_edit' ? 'edit' : 'remove')
    if (result) return { state: 'committed', result, operationId: row.id }
  }
  if (row.nativeRunId && (row.name === 'storyforge_character_lifecycle_generate' || row.name === 'storyforge_character_lifecycle_decide') &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpCharacterLifecycleRun } = await import('../../character-lifecycle')
    const actual = await recoverMcpCharacterLifecycleRun(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.nativeCharacterLifecycleDecision)
    if (actual) return { ...actual, operationId: row.id }
  }
  if (row.nativeRunId && (row.name === 'storyforge_character_supplement_start' || row.name === 'storyforge_character_supplement_change')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const native = await import('../../character-supplement')
    const owner = await readAuthorizedWorkspace(app.auth)
    const result = await (row.name === 'storyforge_character_supplement_start'
      ? native.recoverMcpCharacterSupplementStart(owner, row.nativeRunId)
      : native.recoverMcpCharacterSupplementDecision(owner, row.nativeRunId, row.id)).catch(() => undefined)
    if (result) return { ...result, operationId: row.id }
  }
  if (row.nativeRunId && (row.name === 'storyforge_work_storyline_progress_start' || row.name === 'storyforge_work_storyline_progress_change')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const native = await import('../../storyline-progress')
    const owner = await readAuthorizedWorkspace(app.auth)
    const result = await (row.name === 'storyforge_work_storyline_progress_start'
      ? native.recoverMcpStorylineProgressStart(owner, row.nativeRunId)
      : native.recoverMcpStorylineProgressDecision(owner, app.auth, row.nativeRunId, row.id)).catch(() => undefined)
    if (result) return { ...result, operationId: row.id }
  }
  if (row.nativeRunId && (row.name === 'storyforge_character_generation_start' || row.name === 'storyforge_character_generation_change')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const native = await import('../../character-generation')
    const owner = await readAuthorizedWorkspace(app.auth)
    const result = await (row.name === 'storyforge_character_generation_start'
      ? native.recoverMcpCharacterGenerationStart(owner, row.nativeRunId)
      : native.recoverMcpCharacterGenerationDecision(owner, row.nativeRunId, row.id)).catch(() => undefined)
    if (result) return { ...result, operationId: row.id }
  }
}
