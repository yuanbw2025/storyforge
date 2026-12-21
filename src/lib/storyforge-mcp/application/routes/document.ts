import { ProjectCopyError, ProjectCopyText } from '../../../../i18n/project-copy-value'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { updateMcpReceipt } from '../../receipts'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const documentQueries: readonly QueryRoute[] = [
  query('storyforge_document_import_list', async ({ owner }, command) => {
    const { listMcpDocumentImports } = await import('../../document-import')
    return { state: 'available', result: await listMcpDocumentImports(owner!, command.args.beforeSessionId) }
  }),
  query('storyforge_document_import_get', async ({ owner }, command) => {
    const { getMcpDocumentImport } = await import('../../document-import')
    return { state: 'available', result: await getMcpDocumentImport(owner!, command.args) }
  }),
  query('storyforge_document_reference_list', async ({ owner }, command) => {
    const { listMcpDocumentReferences } = await import('../../document-import')
    return { state: 'available', result: await listMcpDocumentReferences(owner!, command.args.afterReferenceId) }
  }),
  query('storyforge_document_reference_analysis_list', async ({ owner }, command) => {
    const { listMcpReferenceAnalyses } = await import('../../reference-analysis')
    return { state: 'available', result: await listMcpReferenceAnalyses(owner!, command.args) }
  }),
  query('storyforge_document_reference_analysis_get', async ({ owner }, command) => {
    const { getMcpReferenceAnalysis } = await import('../../reference-analysis')
    return { state: 'available', result: await getMcpReferenceAnalysis(owner!, command.args) }
  }),
  query('storyforge_document_reference_derived_status', async ({ owner }, command) => {
    const { readMcpReferenceDerivedStatus } = await import('../../reference-derived')
    return { state: 'available', result: await readMcpReferenceDerivedStatus(owner!, command.args) }
  }),
]

export const documentActions: readonly ActionRoute[] = [
  workspaceAction('storyforge_document_reference_analysis_read', async ({ app, owner }, command) => {
    const { discloseMcpReferenceAnalysis } = await import('../../reference-analysis')
    const blob = await discloseMcpReferenceAnalysis(owner, app.auth, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(blob, `reference-analysis-${command.args.runId}.json`, app.auth.signal)
    return { state: 'completed', result: { referenceId: command.args.referenceId, runId: command.args.runId, attachment } }
  }),
  workspaceAction('storyforge_document_reference_derived_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpReferenceDerived } = await import('../../reference-derived')
    const result = await startMcpReferenceDerived(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
    return { state: 'candidate_ready', result }
  }),
  workspaceAction('storyforge_document_reference_derived_read', async ({ app, owner }, command) => {
    const { readMcpReferenceDerivedArtifact } = await import('../../reference-derived')
    const { content, digest, filename, mimeType } = await readMcpReferenceDerivedArtifact(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type: mimeType }), filename, app.auth.signal)
    return { state: 'completed', result: { runId: command.args.runId, digest, attachment } }
  }),
  workspaceAction('storyforge_document_reference_derived_decide', async ({ app, owner, row }, command) => {
    const { decideMcpReferenceDerived } = await import('../../reference-derived')
    const result = await decideMcpReferenceDerived(owner, app.auth, command.args, row.id)
    return { state: command.args.decision.kind === 'adopt' ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_document_reference_analysis_activate', async ({ app, owner, row }, command) => {
    const { commitMcpReferenceActivation } = await import('../../reference-analysis')
    return { state: 'committed', result: await commitMcpReferenceActivation(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_document_reference_read', async ({ app, owner, pending }, command) => {
    const { readMcpReferenceRecord } = await import('../../reference-records')
    const { value, valueHash } = await readMcpReferenceRecord(owner, command.args)
    if (valueHash !== pending.referenceRecordReviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_6e53358bd19a122367024910', 'The bookshelf record changed during review.'))
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { referenceId: value.referenceId, updatedAt: value.updatedAt, valueHash,
      attachment: await app.attachments.add(blob, `reference-${value.referenceId}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_document_reference_imported_read', async ({ app, pending }, command) => {
    const { readMcpImportedReferenceRecord } = await import('../../reference-records')
    const readReviewed = async () => {
      const record = await readMcpImportedReferenceRecord(await readAuthorizedWorkspace(app.auth), command.args)
      if (record.valueHash !== pending.referenceRecordReviewHash) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_865037bb9d43bc1bc7efcff6', 'The imported reference content changed during author review.'))
      }
      return record
    }
    const { sections, value, valueHash } = await readReviewed()
    const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { referenceId: value.referenceId, updatedAt: value.updatedAt, sections, valueHash,
      attachment: await app.attachments.add(blob, `reference-${value.referenceId}-imported.json`, app.auth.signal,
        undefined, async () => { await readReviewed() }) } }
  }),
  workspaceAction('storyforge_document_reference_edit', async ({ app, owner, pending, row }, command) => {
    const { editMcpReferenceRecord } = await import('../../reference-records')
    if (!pending.referenceRecordReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await editMcpReferenceRecord(owner, app.auth, command.args, row.id, pending.referenceRecordReviewHash) }
  }),
  workspaceAction(['storyforge_document_reference_remove', 'storyforge_document_reference_analysis_discard'],
    async ({ app, owner, pending, row }, command) => {
    const { removeMcpReferenceRecord } = await import('../../reference-records')
    if (!pending.referenceRecordReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await removeMcpReferenceRecord(owner, app.auth, command.args, row.id, pending.referenceRecordReviewHash) }
  }),
  workspaceAction('storyforge_document_reference_analysis_prepare', async ({ app, owner, row, file }, command) => {
    if (file?.kind !== 'reference-source') throw mcpUnavailable()
    const { saveMcpReferenceSource } = await import('../../reference-analysis')
    return { state: 'committed', result: await saveMcpReferenceSource(owner, app.auth, command.args, file, row.id) }
  }),
  workspaceAction('storyforge_document_reference_analysis_resume', async ({ app, owner, pending, row }, command) => {
    const { resumeMcpReferenceAnalysis } = await import('../../reference-analysis')
    const signal = app.cancellableRequests.get(row.id)?.controller.signal
    if (!signal) throw new ProjectCopyError('/source_75186ef8993b8a8103245c1b', 'The bookshelf request lost its cancellation control.')
    const result = await resumeMcpReferenceAnalysis(owner, app.auth, command.args, pending.model, signal)
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeReferenceAnalysisResult: result } })
    if (!saved) throw new ProjectCopyError('/source_06ffe760f30768fae3987e67', 'The native bookshelf result could not be recorded.')
    return result
  }),
  workspaceAction('storyforge_document_import_prepare', async ({ app, owner, row, file }, command) => {
    if (file?.kind !== 'document') throw mcpUnavailable()
    const { createMcpDocumentImport } = await import('../../document-import')
    return { state: 'committed', result: await createMcpDocumentImport(owner, app.auth, file, command.args, row.id.slice(3)) }
  }),
  workspaceAction('storyforge_document_import_original_restore', async ({ app, owner, row, file }, command) => {
    if (file?.kind !== 'document-original-restore' || row.nativeSourceSha256 !== file.digest) throw mcpUnavailable()
    const { applyMcpDocumentOriginalRestore } = await import('../../document-import')
    return { state: 'committed', result: await applyMcpDocumentOriginalRestore(owner, app.auth, command.args, file, row) }
  }),
  workspaceAction('storyforge_document_import_parse_next', async ({ app, owner, pending, row }, command) => {
    const { parseMcpDocumentNext } = await import('../../document-import')
    const signal = app.cancellableRequests.get(row.id)?.controller.signal
    if (!signal) throw new ProjectCopyError('/source_0194bfcc43704dbb7b928a2c', 'The document parse lost its cancellation control.')
    return parseMcpDocumentNext(owner, app.auth, command.args, pending.model, row.id, signal)
  }),
  workspaceAction('storyforge_document_import_candidate_read', async ({ app, owner }, command) => {
    const { readMcpDocumentCandidate } = await import('../../document-import')
    const { candidate } = await readMcpDocumentCandidate(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(candidate, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { sessionId: candidate.sessionId, chunkIndex: candidate.chunkIndex,
      candidateHash: candidate.candidateHash,
      attachment: await app.attachments.add(blob, 'document-candidate-' + candidate.runId + '.json', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_document_import_candidate_adopt', async ({ app, owner, pending, row }, command) => {
    const { adoptMcpDocumentCandidate } = await import('../../document-import')
    if (!pending.documentApprovalHash || !row.nativeDocumentReviewedResultHash) throw mcpUnavailable()
    return { state: 'committed', result: await adoptMcpDocumentCandidate(owner, app.auth, command.args, pending.documentApprovalHash,
      { operationId: row.id, reviewedResultHash: row.nativeDocumentReviewedResultHash }) }
  }),
  workspaceAction('storyforge_document_import_apply_to_project', async ({ app, owner, pending, row }, command) => {
    const { applyMcpDocumentToProject } = await import('../../document-reuse')
    if (!pending.documentApprovalHash) throw mcpUnavailable()
    return { state: 'committed', result: await applyMcpDocumentToProject(owner, app.auth, command.args, row, pending.documentApprovalHash) }
  }),
  workspaceAction('storyforge_document_import_apply_to_reference', async ({ app, owner, pending, row }, command) => {
    const { applyMcpDocumentToReference } = await import('../../document-reuse')
    const signal = app.cancellableRequests.get(row.id)?.controller.signal
    if (!signal || !pending.documentApprovalHash) throw mcpUnavailable()
    return applyMcpDocumentToReference(owner, app.auth, command.args, row, pending.model, pending.documentApprovalHash, signal)
  }),
  workspaceAction('storyforge_document_import_codex_review', async ({ app, owner, pending }, command) => {
    const { prepareMcpDocumentCodexReview } = await import('../../document-codex-review')
    const { document, reviewHash } = await prepareMcpDocumentCodexReview(owner, command.args)
    if (pending.documentApprovalHash !== reviewHash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_c72041075cd14de32660e2b4', 'The native document review changed. Review it again before disclosing it.'))
    }
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(document, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { sessionId: document.sessionId, updatedAt: document.updatedAt,
      worldGroupId: document.worldGroupId, reviewHash, candidateCount: document.candidates.length,
      attachment: await app.attachments.add(blob, 'document-codex-review-' + document.sessionId + '.json', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_document_import_codex_adopt', async ({ app, owner, pending, row }, command) => {
    const { adoptMcpDocumentCodex } = await import('../../document-codex-review')
    if (!pending.documentApprovalHash) throw mcpUnavailable()
    return { state: 'committed', result: await adoptMcpDocumentCodex(owner, app.auth, command.args, row, pending.documentApprovalHash) }
  }),
  workspaceAction('storyforge_document_import_reference_analysis_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpImportedReferenceAnalysis } = await import('../../document-import')
    const signal = app.cancellableRequests.get(row.id)?.controller.signal
    if (!signal) throw new ProjectCopyError('/source_3e1fcc2375f90e8f3acd60f1', 'The imported bookshelf analysis lost its cancellation control.')
    return startMcpImportedReferenceAnalysis(owner, app.auth, command.args, row.id, pending.model, signal)
  }),
  workspaceAction('storyforge_document_import_response_export', async ({ app, owner, pending }, command) => {
    const { readMcpDocumentResponse } = await import('../../document-import')
    const response = await readMcpDocumentResponse(owner, command.args, app.auth.signal)
    if (pending.document?.hash !== response.sha256) throw new McpActionError('conflict', new ProjectCopyText('/source_b1ca858a6b2028fdbc5082b7', 'The original document response changed. Review it again.'))
    await readAuthorizedWorkspace(app.auth)
    const { sessionId, chunkIndex, runId } = command.args
    const attachment = await app.attachments.add(response.file, 'document-response-' + runId + '.txt', app.auth.signal, response.sha256)
    return { state: 'completed', result: { sessionId, chunkIndex, runId, attachment } }
  }),
  workspaceAction('storyforge_document_import_cancel', async ({ app, owner }, command) => {
    const { cancelMcpDocument } = await import('../../document-import')
    return { state: 'committed', result: await cancelMcpDocument(owner, app.auth, command.args) }
  }),
  workspaceAction('storyforge_document_import_clear', async ({ app, owner, pending, row }, command) => {
    const { clearMcpDocument } = await import('../../document-import')
    if (!pending.documentApprovalHash) throw mcpUnavailable()
    return { state: 'committed', result: await clearMcpDocument(owner, app.auth, command.args, row, pending.documentApprovalHash) }
  }),
  workspaceAction('storyforge_document_import_report_export', async ({ app, owner }, command) => {
    const { session, report } = await (await import('../../document-import')).readMcpDocumentReport(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { session,
      attachment: await app.attachments.add(blob, 'storyforge-import-' + session.sessionId + '-report.txt', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_document_import_original_export', async ({ app, owner, pending }, command) => {
    const { readMcpOriginalDocument } = await import('../../document-import')
    const { session, file: original } = await readMcpOriginalDocument(owner, command.args.sessionId, app.auth.signal)
    if (!pending.document?.hash || original.filename !== pending.document.filename) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_640b344ebe8d1c6029c2a50c', 'The original file changed. Request a new author confirmation.'))
    }
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { session,
      attachment: await app.attachments.add(original.blob, original.filename, app.auth.signal, pending.document.hash),
    } }
  }),
]
