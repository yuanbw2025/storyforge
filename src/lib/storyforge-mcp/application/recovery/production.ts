import { McpActionError, readAuthorizedWorkspace } from '../../authorization'
import { updateMcpReceipt, type McpReceipt, type McpResult } from '../../receipts'
import { worldviewDecisions, issue } from '../commands'
import type { McpSession } from '../session'

export async function recoverProductionReceipt(app: McpSession, row: McpReceipt, result: McpResult): Promise<McpResult | undefined> {
  if (row.name === 'storyforge_document_import_prepare' && row.nativeSourceSha256) {
    if (app.executing.has(row.id) || !['running', 'needs_verification', 'failed'].includes(row.state)) return result
    const { readMcpPreparedDocument } = await import('../../document-import')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = await readMcpPreparedDocument(owner, row.id.slice(3), row.nativeSourceSha256, app.auth.signal).catch(() => undefined)
    if (actual) {
      const committed = { state: 'committed' as const, result: actual, message: undefined }
      await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state, patch: committed })
      return { ...committed, operationId: row.id }
    }
  }
  if (row.name === 'storyforge_document_import_reference_analysis_start' && row.nativeDocumentSessionId) {
    if (row.state === 'needs_verification' && row.result) return result
    const { recoverMcpImportedReferenceAnalysis } = await import('../../document-import')
    const actual = await recoverMcpImportedReferenceAnalysis(await readAuthorizedWorkspace(app.auth), row.nativeDocumentSessionId, row.id)
      .catch(() => undefined)
    if (actual) return { ...actual, operationId: row.id }
  }
  if (row.name === 'storyforge_document_import_cancel' && row.nativeDocumentSessionId) {
    const { readMcpCancelledDocument } = await import('../../document-import')
    const owner = await readAuthorizedWorkspace(app.auth)
    const actual = await readMcpCancelledDocument(owner, row.nativeDocumentSessionId).catch(() => undefined)
    if (actual) return { state: 'committed', operationId: row.id, result: actual }
  }
  if (row.nativeDocumentSessionId && row.nativeDocumentChunkIndex !== undefined) {
    const api = await import('../../document-import')
    const owner = await readAuthorizedWorkspace(app.auth)
    const sessionId = row.nativeDocumentSessionId, chunkIndex = row.nativeDocumentChunkIndex
    if (row.name === 'storyforge_document_import_parse_next' && row.nativeDocumentSourceTextHash) {
      if (row.state === 'needs_verification' && row.result) return result
      const actual = await api.recoverMcpDocumentAttempt(owner, { sessionId, chunkIndex, sourceTextHash: row.nativeDocumentSourceTextHash },
        row.nativeDocumentParseBound ? row.id : undefined).catch(() => undefined)
      if (actual && (row.nativeDocumentParseBound || actual.state === 'candidate_ready')) return { ...actual, operationId: row.id }
    }
    if (row.name === 'storyforge_document_import_candidate_adopt' && row.nativeDocumentCandidateHash) {
      if (app.executing.has(row.id) || !['running', 'needs_verification', 'failed'].includes(row.state)) return result
      try {
        const actual = await api.recoverMcpDocumentAdoption(owner, { sessionId, chunkIndex, candidateHash: row.nativeDocumentCandidateHash },
          row.nativeDocumentReviewedResultHash ? { reviewedResultHash: row.nativeDocumentReviewedResultHash, operationId: row.id } : undefined)
        if (actual) {
          const committed = { state: 'committed' as const, result: actual, message: undefined }
          await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state, patch: committed })
          return { ...committed, operationId: row.id }
        }
      } catch (error) {
        if (error instanceof McpActionError && error.state === 'conflict') return { ...issue(error), operationId: row.id }
      }
    }
  }
  if (row.name === 'storyforge_adaptation_create' && row.nativeAdaptationWorkCode) {
    if (app.executing.has(row.id) || (row.state === 'committed' && row.result)) return result
    const { recoverMcpAdaptationCreation, readMcpCreatedAdaptation } = await import('../../adaptation')
    const owner = await readAuthorizedWorkspace(app.auth)
    const receipt = await recoverMcpAdaptationCreation(app.auth, row.id, row.nativeAdaptationWorkCode)
    if (receipt) return { state: 'committed', operationId: row.id, result: receipt }
    if (!row.nativeAdaptationReceiptRequired) {
      const legacy = await readMcpCreatedAdaptation(owner, row.nativeAdaptationWorkCode).catch(() => undefined)
      if (legacy) return { state: 'committed', operationId: row.id, result: legacy }
    }
  }
  if (row.nativeRunId && (row.name === 'storyforge_short_novel_candidate_adopt' || row.name === 'storyforge_short_novel_candidate_reject')) {
    const { recoverMcpShortNovelDecision } = await import('../../short-novel')
    const native = await recoverMcpShortNovelDecision(await readAuthorizedWorkspace(app.auth), { ...row, nativeRunId: row.nativeRunId })
    if (native) return { ...native, operationId: row.id }
  }
  if (row.nativeRunId && row.name === 'storyforge_short_novel_task_change') {
    const { recoverMcpShortNovelTaskChange } = await import('../../short-novel')
    const native = await recoverMcpShortNovelTaskChange(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.id)
    if (native) return { ...native, operationId: row.id }
  }
  if (row.nativeRunId && (row.name === 'storyforge_worldview_candidate_revise' || row.name === 'storyforge_worldview_candidate_adopt'
    || row.name === 'storyforge_worldview_candidate_reject')) {
    const { recoverMcpWorldviewDecision } = await import('../../worldview')
    const native = await recoverMcpWorldviewDecision(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.id, worldviewDecisions[row.name])
    if (native) return { ...native, operationId: row.id }
  }
  if (row.nativeRunId && row.name === 'storyforge_worldview_run_end') {
    const { recoverMcpWorldviewEnd } = await import('../../worldview')
    const native = await recoverMcpWorldviewEnd(await readAuthorizedWorkspace(app.auth), row.nativeRunId, row.id)
    if (native) return { ...native, operationId: row.id }
  }
  if (row.name === 'storyforge_product_production_brief_save' || row.name === 'storyforge_avg_revision_prepare') {
    const { recoverMcpProductionBrief } = await import('../../production')
    const native = await recoverMcpProductionBrief(await readAuthorizedWorkspace(app.auth), row.id, row.nativeProductionId)
    if (native) return { ...native, operationId: row.id }
  }
  if (row.name === 'storyforge_product_permissions_set' && !app.executing.has(row.id)) {
    const { recoverMcpProductPermission } = await import('../../product-permissions')
    const result = await recoverMcpProductPermission(await readAuthorizedWorkspace(app.auth), row.id)
    if (result) return { state: 'committed', operationId: row.id, result }
  }
  if (row.nativeProductionId && row.name === 'storyforge_product_production_authorize') {
    const { recoverMcpProductionStart } = await import('../../production')
    const native = await recoverMcpProductionStart(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.id)
    if (native) return { ...native, operationId: row.id }
  }
  if (row.nativeProductionId && row.name === 'storyforge_product_production_publish') {
    const { recoverMcpProductPublication } = await import('../../production')
    const native = await recoverMcpProductPublication(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.id)
    if (native) return { ...native, operationId: row.id }
  }
  if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_open_world_creator_publish') {
    const { recoverMcpProductPublication } = await import('../../production')
    const native = await recoverMcpProductPublication(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.id, row.nativeBuildId)
    if (native) return { ...native, operationId: row.id }
  }
  if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_open_world_creator_quality_change') {
    const { recoverMcpCreatorQualityChange } = await import('../../open-world-creator-quality')
    const native = await recoverMcpCreatorQualityChange(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.nativeBuildId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_open_world_creator_play') {
    const { recoverMcpCreatorPreviewPlay } = await import('../../open-world-creator-preview')
    const native = await recoverMcpCreatorPreviewPlay(await readAuthorizedWorkspace(app.auth), {
      productionId: row.nativeProductionId, buildId: row.nativeBuildId,
    }, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_open_world_creator_visual_confirm') {
    const { recoverMcpCreatorVisualConfirmation } = await import('../../open-world-creator-visual')
    const native = await recoverMcpCreatorVisualConfirmation(await readAuthorizedWorkspace(app.auth), row.nativeProductionId, row.nativeBuildId, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_open_world_creator_media_stage' && !app.executing.has(row.id)) {
    const { recoverMcpCreatorMediaStage } = await import('../../open-world-creator-media')
    const native = await recoverMcpCreatorMediaStage(await readAuthorizedWorkspace(app.auth), row)
    if (native) {
      const { blobObjectId: _blobId, ...result } = native
      return { state: 'committed', operationId: row.id, result }
    }
  }
  if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_open_world_creator_media_start') {
    const { recoverMcpCreatorMediaStart } = await import('../../open-world-creator-media')
    const native = await recoverMcpCreatorMediaStart(await readAuthorizedWorkspace(app.auth), {
      productionId: row.nativeProductionId, buildId: row.nativeBuildId,
    }, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_open_world_creator_rebuild') {
    const { recoverMcpCreatorRebuild } = await import('../../open-world-creator-recovery')
    const native = await recoverMcpCreatorRebuild(await readAuthorizedWorkspace(app.auth), {
      productionId: row.nativeProductionId, buildId: row.nativeBuildId,
    }, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_open_world_creator_resume') {
    const { recoverMcpCreatorResume } = await import('../../open-world-creator-pause')
    const native = await recoverMcpCreatorResume(await readAuthorizedWorkspace(app.auth), {
      productionId: row.nativeProductionId, buildId: row.nativeBuildId,
    }, row.id)
    if (native) return native
  }
  if (row.nativeProductionId && row.nativeBuildId && row.nativeRunId
    && (row.name === 'storyforge_open_world_creator_edit_generate' || row.name === 'storyforge_open_world_creator_edit_control')
    && ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { readMcpCreatorEditState, recoverMcpCreatorEditIntakeClosure } = await import('../../open-world-creator-edit')
    const owner = await readAuthorizedWorkspace(app.auth)
    const exact = {
      productionId: row.nativeProductionId, buildId: row.nativeBuildId, runId: row.nativeRunId,
    }
    if (row.nativeCreatorEditIntakeClosure && row.name === 'storyforge_open_world_creator_edit_control') {
      const terminal = await recoverMcpCreatorEditIntakeClosure(owner, exact, row.nativeCreatorEditIntakeClosure)
      if (terminal) return { ...terminal, operationId: row.id }
    }
    const result = await readMcpCreatorEditState(owner, exact)
    return { state: row.name === 'storyforge_open_world_creator_edit_generate' && result.candidateHash ? 'candidate_ready' : 'needs_verification',
      operationId: row.id, result }
  }
  if (row.name === 'storyforge_product_runtime_create') {
    const { recoverMcpRuntimeCreation } = await import('../../runtime')
    const native = await recoverMcpRuntimeCreation(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_product_production_preview_open' && row.nativeProductionId && row.nativeBuildId) {
    const { recoverMcpProductPreview } = await import('../../runtime')
    const native = await recoverMcpProductPreview(await readAuthorizedWorkspace(app.auth),
      { productionId: row.nativeProductionId, buildId: row.nativeBuildId }, row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
  if (row.name === 'storyforge_avg_authoring_consult_generate' && row.nativeRunId &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpAvgConsultation } = await import('../../avg-consultation')
    return { ...await recoverMcpAvgConsultation(await readAuthorizedWorkspace(app.auth), row.nativeRunId), operationId: row.id }
  }
  if ((row.name === 'storyforge_avg_authoring_image_draft' || row.name === 'storyforge_avg_authoring_consult_adopt' || row.name === 'storyforge_avg_authoring_consult_archive'
    || row.name === 'storyforge_avg_authoring_save' || row.name === 'storyforge_avg_authoring_world_select'
    || row.name === 'storyforge_avg_revision_save' || row.name === 'storyforge_avg_authoring_editor_save' || row.name === 'storyforge_avg_authoring_sound_change'
    || row.name === 'storyforge_avg_authoring_voice_change' || row.name === 'storyforge_avg_authoring_image_retain') &&
    ['running', 'needs_verification'].includes(row.state) && !app.executing.has(row.id)) {
    const { recoverMcpAvgDraftChange } = await import('../../avg-authoring')
    const native = await recoverMcpAvgDraftChange(await readAuthorizedWorkspace(app.auth), row.id)
    if (native) return { state: 'committed', operationId: row.id, result: native }
  }
}
