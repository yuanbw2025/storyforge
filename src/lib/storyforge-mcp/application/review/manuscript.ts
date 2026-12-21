import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { hashCanonicalValue } from '../../../agent/run/hash'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { hashMcpFile } from '../../attachments'
import { captureMcpModel } from '../../model'
import { readMcpReceipt } from '../../receipts'
import type { RequestedCommand } from '../commands'
import type { PendingRequest } from '../requests'
import type { McpSession } from '../session'

export async function prepareManuscriptReview(app: McpSession, command: RequestedCommand, pending: PendingRequest): Promise<void> {
  if (command.name === 'storyforge_work_entity_rename_preview') {
    const { describeMcpEntityRenameTarget } = await import('../../entity-rename')
    const owner = await readAuthorizedWorkspace(app.auth)
    const entity = await describeMcpEntityRenameTarget(owner, command.args.entity)
    pending.authorText = { entityRename: { target: command.args.entity, workTitle: owner.work.title, oldName: entity.name,
      newName: command.args.newName.normalize('NFKC').trim() } }
  }
  if (command.name === 'storyforge_work_entity_rename_apply') {
    const { previewOperationId, previewHash, entity, newName } = command.args
    const original = await readMcpReceipt(app.auth.scopeKey, previewOperationId)
    if (original?.name !== 'storyforge_work_entity_rename_preview' || original.state !== 'completed') throw mcpUnavailable()
    if ((original.result as { previewHash?: string } | undefined)?.previewHash !== previewHash
      || original.inputHash !== await hashCanonicalValue({ requestKey: original.requestKey, entity, newName })) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_d09141eb7199f9c92d42f4e4', 'Use the exact name and target of the approved entity rename preview.'))
    }
    const api = await import('../../entity-rename')
    const owner = await readAuthorizedWorkspace(app.auth)
    const preview = await api.prepareMcpEntityRename(owner, app.auth, command.args)
    pending.entityRenamePreview = preview
    const { chapterReplacementCount, structuredCounts, manualReview, warnings } = preview
    pending.authorText = { entityRename: { target: entity, workTitle: owner.work.title, oldName: preview.entity.name, newName: preview.newName,
      impact: { chapterReplacementCount, structuredCounts, manualReview, warnings } },
    changes: api.describeMcpEntityRenameChanges(preview.changes) }
  }
  if (command.name === 'storyforge_work_entity_rename_undo') {
    const api = await import('../../entity-rename')
    const owner = await readAuthorizedWorkspace(app.auth)
    const saved = await api.prepareMcpEntityRenameUndo(owner, app.auth, command.args)
    pending.entityRenameUndo = saved
    pending.authorText = { entityRename: { target: saved.patch.entity, workTitle: owner.work.title,
      oldName: saved.patch.newName, newName: saved.patch.oldName, snapshotId: saved.snapshotId },
    changes: api.describeMcpEntityRenameChanges(saved.patch.changes, 'undo') }
  }
  if (command.name === 'storyforge_work_manuscript_replace_preview' || command.name === 'storyforge_work_manuscript_replace_apply') {
    const api = await import('../../manuscript-replace')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { query, replacement, target, caseSensitive, wholeWord, useRegex } = command.args
    pending.authorText = { query, replacement, caseSensitive, wholeWord, useRegex,
      manuscript: await api.describeMcpManuscriptReplaceTarget(owner, target) }
    if (command.name === 'storyforge_work_manuscript_replace_apply') {
      const { requestKey: _applyKey, previewOperationId, previewHash, ...request } = command.args
      const original = await readMcpReceipt(app.auth.scopeKey, previewOperationId)
      const preview = original?.result as { previewHash?: unknown; sourceRevision?: unknown } | undefined
      if (original?.name !== 'storyforge_work_manuscript_replace_preview' || original.state !== 'completed'
        || typeof preview?.sourceRevision !== 'string') throw mcpUnavailable()
      if (preview.previewHash !== previewHash
        || original.inputHash !== await hashCanonicalValue({ requestKey: original.requestKey, ...request })) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_00e91108eedff4d98865d511', 'Use exactly the query, scope and replacement of the approved manuscript preview.'))
      }
      pending.manuscriptReplacement = await api.prepareMcpManuscriptReplacement(
        owner, app.auth, request, preview.sourceRevision, previewHash)
      const { describeMcpTextChanges } = await import('../../author-text')
      pending.authorText.changes = describeMcpTextChanges(pending.manuscriptReplacement.changes)
    }
  }
  if (command.name === 'storyforge_work_text_replace_preview' || command.name === 'storyforge_work_text_replace_apply') {
    const api = await import('../../author-text')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { query, replacement, targets, caseSensitive } = command.args
    const worldGroupName = await api.checkMcpReplacementTarget(owner, command.args)
    pending.authorText = { query, replacement, targets, worldGroupName, caseSensitive }
    if (command.name === 'storyforge_work_text_replace_apply') {
      const { preview } = await api.checkMcpTextReplacement(owner, command.args)
      pending.authorText.changes = api.describeMcpTextChanges(preview.changes)
      pending.authorText.protectedNames = preview.protectedNames
    }
  }
  if (command.name === 'storyforge_work_text_replace_undo') {
    const { prepareMcpTextReplacementUndo, describeMcpTextChanges } = await import('../../author-text')
    const { receipt, reviewHash } = await prepareMcpTextReplacementUndo(await readAuthorizedWorkspace(app.auth), command.args)
    pending.replacementUndoReviewHash = reviewHash
    pending.authorText = { replacementUndo: { snapshotId: receipt.snapshotId },
      changes: describeMcpTextChanges(receipt.changes).map(change => ({ ...change, before: change.after, after: change.before })) }
  }
  if (command.name === 'storyforge_document_import_prepare') {
    const { checkMcpDocumentTarget } = await import('../../document-import')
    const { kind: target, ...selection } = await checkMcpDocumentTarget(await readAuthorizedWorkspace(app.auth), command.args.target)
    pending.document = { target, ...selection, manualChunkChars: command.args.manualChunkChars }
  }
  if (command.name === 'storyforge_document_import_original_restore') {
    const { checkMcpDocumentOriginalRestore } = await import('../../document-import')
    const session = await checkMcpDocumentOriginalRestore(await readAuthorizedWorkspace(app.auth), command.args)
    pending.document = { target: session.importTarget, filename: session.filename, hash: session.originalSha256 }
  }
  if (command.name === 'storyforge_document_import_parse_next') {
    const { checkMcpDocumentNext } = await import('../../document-import')
    const { session, chunk } = await checkMcpDocumentNext(await readAuthorizedWorkspace(app.auth), command.args)
    pending.document = { target: session.importTarget, filename: session.filename, chunkIndex: chunk.index,
      charCount: chunk.charCount, hash: chunk.sourceTextHash }
    pending.model = await captureMcpModel('import.parse-chunk')
  }
  if (command.name === 'storyforge_document_import_candidate_read' || command.name === 'storyforge_document_import_candidate_adopt') {
    const api = await import('../../document-import')
    const original = await api.readMcpDocumentCandidate(await readAuthorizedWorkspace(app.auth), command.args)
    const { session, candidate } = original
    pending.document = { target: session.importTarget, filename: session.filename, chunkIndex: candidate.chunkIndex,
      hash: candidate.candidateHash }
    if (command.name === 'storyforge_document_import_candidate_adopt') {
      if (session.chunks[candidate.chunkIndex]?.durableParse?.confirmation) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_d1e68f543129d58e84100b03', 'The native chunk already has an author confirmation. Read its import status.'))
      }
      const reviewed = await api.prepareMcpDocumentCandidateAdoption(original, command.args.reviewedResult)
      pending.document.hasReviewedEdits = command.args.reviewedResult !== undefined
      pending.document.candidateResult = reviewed.reviewedResult
      pending.document.characterMatches = reviewed.characterMatches
      pending.documentApprovalHash = reviewed.approvalHash
      pending.documentReviewedResultHash = reviewed.reviewedResultHash
    }
  }
  if (command.name === 'storyforge_document_import_response_export') {
    const { readMcpDocumentResponse } = await import('../../document-import')
    const response = await readMcpDocumentResponse(await readAuthorizedWorkspace(app.auth), command.args, app.auth.signal)
    pending.document = { filename: response.filename, chunkIndex: command.args.chunkIndex, hash: response.sha256, responseExcerpt: response.excerpt }
  }
  if (command.name === 'storyforge_document_import_original_export') {
    const { readMcpOriginalDocument } = await import('../../document-import')
    const { session, file: original } = await readMcpOriginalDocument(await readAuthorizedWorkspace(app.auth), command.args.sessionId, app.auth.signal)
    const hash = session.sourceSha256 ?? await hashMcpFile(original.blob, app.auth.signal)
    if (command.args.expectedSha256 !== undefined && command.args.expectedSha256 !== hash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_5f2039b88acccfef67185368', 'The document does not match the requested original file digest.'))
    }
    pending.document = { filename: original.filename, hash }
  }
  if (command.name === 'storyforge_document_import_cancel') {
    const { checkMcpDocumentCancellation } = await import('../../document-import')
    const session = await checkMcpDocumentCancellation(await readAuthorizedWorkspace(app.auth), command.args)
    pending.document = { target: session.importTarget, filename: session.filename }
  }
  if (command.name === 'storyforge_document_import_clear') {
    const { prepareMcpDocumentCleanup } = await import('../../document-import')
    const reviewed = await prepareMcpDocumentCleanup(await readAuthorizedWorkspace(app.auth), command.args)
    pending.document = { target: reviewed.session.importTarget, filename: reviewed.session.filename,
      cleanup: { logCount: reviewed.impact.logCount, originalBytes: reviewed.impact.original?.size ?? null } }
    pending.documentApprovalHash = reviewed.reviewHash
  }
  if (command.name === 'storyforge_document_import_reference_analysis_start') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const { checkMcpImportedReferenceAnalysis } = await import('../../document-import')
    const { session, depth, title } = await checkMcpImportedReferenceAnalysis(owner, command.args)
    pending.document = { target: 'reference', filename: session.filename, depth }
    pending.target = [pending.target, title].filter(Boolean).join(' / ')
    if (depth === 'deep') pending.model = await captureMcpModel('reference.analysis', owner.scope.projectId)
  }
  if (command.name === 'storyforge_document_import_apply_to_project') {
    const { prepareMcpDocumentProjectReuse } = await import('../../document-reuse')
    const reviewed = await prepareMcpDocumentProjectReuse(await readAuthorizedWorkspace(app.auth), command.args)
    pending.document = reviewed.consent
    pending.documentApprovalHash = reviewed.reviewHash
  }
  if (command.name === 'storyforge_document_import_apply_to_reference') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const { prepareMcpDocumentReferenceReuse } = await import('../../document-reuse')
    const reviewed = await prepareMcpDocumentReferenceReuse(owner, app.auth, command.args)
    pending.document = reviewed.consent
    pending.documentApprovalHash = reviewed.reviewHash
    if (command.args.depth === 'deep') pending.model = await captureMcpModel('reference.analysis', owner.scope.projectId)
  }
  if (command.name === 'storyforge_document_import_codex_review' || command.name === 'storyforge_document_import_codex_adopt') {
    const { prepareMcpDocumentCodexReview } = await import('../../document-codex-review')
    const { document, reviewHash } = await prepareMcpDocumentCodexReview(await readAuthorizedWorkspace(app.auth), command.args)
    pending.document = { target: 'project', filename: document.filename, worldGroupName: document.worldGroupName,
      hash: reviewHash, candidateResult: document }
    pending.documentApprovalHash = reviewHash
  }
  if (command.name === 'storyforge_document_import_report_export') {
    const { readMcpDocumentReport } = await import('../../document-import')
    const { session } = await readMcpDocumentReport(await readAuthorizedWorkspace(app.auth), command.args)
    pending.document = { target: session.target, filename: session.title }
  }
  if (command.name === 'storyforge_work_world_derive') {
    const { checkMcpNovelWorldPreview } = await import('../../derivation')
    const { preview } = await checkMcpNovelWorldPreview(await readAuthorizedWorkspace(app.auth), app.auth, command.args.sourcePreviewHash)
    pending.target = preview.workTitle
  }
}
