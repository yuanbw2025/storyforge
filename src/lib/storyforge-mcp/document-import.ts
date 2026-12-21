import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { archiveNonTextImportSourceV1, cancelImportSessionInScopeV1, hashImportChunkTextV1, hasArchivedImportOriginalV1,
  hasFrozenImportIdentityV1, ImportSessionAuthorityError, importSessionRemovalTablesV1, inspectImportSessionRemovalV1,
  readImportOriginalAuthorityV1, readImportSessionAuthorityV1, useImportSessionStore, verifyImportProjectTargetGroupV1 } from '../../stores/import-session'
import { useImportStatusStore } from '../../stores/import-status'
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { verifyVerificationReceiptIntegrityV1 } from '../agent/run/verification-receipt'
import { db } from '../db/schema'
import type { ExtractResult } from '../doc-parser'
import { isLargeImportTextFileV1, openImportBlobTextSourceV1 } from '../import/blob-text-source'
import { chunkDocument, quickHash } from '../import/chunker'
import { clearChunkTexts, registerChunkTexts } from '../import/chunk-text-registry'
import { readImportCharactersByNameV1 } from '../import/chunk-writer'
import { detectDocumentOutlineConflictsV1, detectReferenceDuplicatesV1, documentReferenceTitleV1,
  type ReferenceDuplicateItemV1, type SameNameConflictItemV1 } from '../import/dedup'
import { planNewBlobDocumentImportV1, planNewDocumentImportV1 } from '../import/document-import-plan'
import { confirmDocumentImportChunkV1, DocumentImportReviewConflict, resolveDocumentImportReviewV1 } from '../import/document-parse-adoption'
import { readDocumentImportChunkEvidenceV1 } from '../import/document-parse-durable'
import { recoverFrozenImportSourceV1, registerBlobImportSourceV1, verifyBlobImportSourceV1 } from '../import/frozen-source-recovery'
import { readOwnedImportOriginalV1 } from '../import/original-file'
import { createPastedImportFileV1, PASTED_IMPORT_FILENAME_V1, readPastedImportTextV1 } from '../import/pasted-text-source'
import { runPublishedReferenceAnalysisV1, runSession } from '../import/pipeline'
import { detectVolumeStructure, type VolumeDetectResult } from '../import/volume-detector'
import { workPath } from '../home/catalog'
import { listImportedReferenceSectionsV1 } from '../reference-analysis/imported-reference-view'
import type { ImportSession, OutlineNode, Reference } from '../types'
import type { ImportFileBlob } from '../types/import-file'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows, readOwnedRowsInTransactionV1 } from '../workspace/scope'
import { hashMcpFile } from './attachments'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace,
  type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, captureMcpModel } from './model'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import type { McpResult } from './receipts'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

type Owner = WorkspaceOwnershipResolution
type Prepare = McpToolArguments['storyforge_document_import_prepare']
type Target = Prepare['target']
type Next = McpToolArguments['storyforge_document_import_parse_next']
type Attempt = Omit<Next, 'requestKey'>
type Candidate = Pick<McpToolArguments['storyforge_document_import_candidate_read'], 'sessionId' | 'chunkIndex' | 'candidateHash'>
type AdoptCandidate = McpToolArguments['storyforge_document_import_candidate_adopt']
type OriginalRestore = McpToolArguments['storyforge_document_import_original_restore']
type ReadCandidate = Awaited<ReturnType<typeof readMcpDocumentCandidate>>
type DocumentSourceDiagnostics = Pick<ExtractResult, 'pageCount' | 'sheetCount'> & {
  notices?: ExtractResult['formatNotices']
  warnings?: ExtractResult['warnings']
}
type DocumentImportMatches =
  | { kind: 'reference'; rows: ReferenceDuplicateItemV1[] }
  | { kind: 'project'; rows: SameNameConflictItemV1[] }

async function extractDocument(file: File, signal: AbortSignal, includeDocxStructure = false) {
  if (isLargeImportTextFileV1(file)) {
    const source = await openImportBlobTextSourceV1(file, { signal })
    if (!source.hasText) throw new SfProjectCopyError("/source_26af1a6b98a877bb850603e9", '原文件没有可解析的正文。')
    return { kind: 'streamed' as const, source, characters: source.totalChars, excerpt: source.preview, diagnostics: {} }
  }
  const { extractTextFromFile } = await import('../doc-parser')
  const result = await extractTextFromFile(file, { signal, includeDocxStructure })
  if (result.status === 'empty') return { kind: 'empty' as const, characters: 0, excerpt: '', diagnostics: {
    pageCount: result.pageCount, sheetCount: result.sheetCount, warnings: result.warnings,
  } }
  return { kind: 'text' as const, text: result.text, characters: result.rawChars, excerpt: result.text,
    structure: { csvGrid: result.csvGrid, docxStructure: result.docxStructure }, diagnostics: {
      pageCount: result.pageCount, sheetCount: result.sheetCount,
      notices: result.docxStructure ? undefined : result.formatNotices, warnings: result.warnings,
    } }
}

async function readDocumentImportMatches(owner: Owner, target: Target, filename: string, fileHash: string,
  volumes: VolumeDetectResult | null, transaction?: Transaction): Promise<DocumentImportMatches> {
  const scope = owner.scope
  if (target.kind === 'reference') {
    const references = transaction
      ? await readOwnedRowsInTransactionV1<Reference>(transaction, scope, 'references', { owner: 'work' })
      : await readOwnedRows<Reference>(scope, 'references', { owner: 'work' })
    return { kind: 'reference', rows: detectReferenceDuplicatesV1({
      existingReferences: references, incomingTitle: documentReferenceTitleV1(filename), incomingFileHash: fileHash,
    }) }
  }
  if (!volumes?.totalChapters) return { kind: 'project', rows: [] }
  const outlines = transaction
    ? await readOwnedRowsInTransactionV1<OutlineNode>(transaction, scope, 'outlineNodes', { owner: 'work' })
    : await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })
  return { kind: 'project', rows: detectDocumentOutlineConflictsV1(volumes, outlines, target.worldGroupId ?? null) }
}

export async function prepareMcpDocument(owner: Owner, target: Target, source: File | string, signal: AbortSignal) {
  const pasted = typeof source === 'string'
  const file = pasted ? createPastedImportFileV1(source) : source
  const extracted = pasted ? { kind: 'text' as const, text: source, characters: source.length, excerpt: source,
    diagnostics: {} as DocumentSourceDiagnostics, structure: undefined } : await extractDocument(file, signal, true)
  const digest = await hashMcpFile(file, signal)
  const fileHash = extracted.kind === 'streamed' ? extracted.source.fileHash : extracted.kind === 'text' ? quickHash(extracted.text) : digest
  const volumes = extracted.kind === 'text' ? detectVolumeStructure(extracted.text) : null
  const destination = await checkMcpDocumentTarget(owner, target)
  const matches = extracted.kind === 'empty' ? undefined : await readDocumentImportMatches(owner, target, file.name, fileHash, volumes)
  signal.throwIfAborted()
  return { kind: 'document' as const, file, extracted, fileName: file.name, byteSize: file.size, digest,
    fileHash,
    review: { ...(extracted.kind === 'text' ? extracted.structure : undefined), volumes, matches, worldGroupName: destination.worldGroupName },
    sourceInput: pasted ? 'pasted-text' as const : undefined,
    sourceSnippet: extracted.excerpt.slice(0, 1_000),
    preview: { characters: extracted.characters, ...extracted.diagnostics, textLayer: extracted.kind === 'empty' ? 'empty' as const : undefined } }
}

export type PreparedMcpDocument = Awaited<ReturnType<typeof prepareMcpDocument>>

export async function checkMcpDocumentTarget(owner: Owner, target: Target) {
  assertMcpNarrativeWorkbenchOwner(owner)
  if (target.kind === 'reference') return { kind: target.kind, depth: target.depth ?? 'quick' }
  const worldGroupId = target.worldGroupId ?? null
  await verifyImportProjectTargetGroupV1(owner.scope, worldGroupId).catch(() => { throw mcpUnavailable() })
  const group = worldGroupId === null ? undefined : await db.worldGroups.get(worldGroupId)
  if (worldGroupId !== null && (!group || group.projectId !== owner.scope.projectId || group.worldId !== owner.scope.worldId)) throw mcpUnavailable()
  return { kind: target.kind, worldGroupId, worldGroupName: group?.name }
}

function belongsToWork(owner: Owner, session: ImportSession): session is ImportSession & { targetScope: Owner['scope'] } {
  return session.projectId === owner.scope.projectId && session.targetScope?.projectId === owner.scope.projectId
    && session.targetScope.worldId === owner.scope.worldId && session.targetScope.workId === owner.scope.workId
}

function describeSession(owner: Owner, session: ImportSession) {
  return {
    sessionId: session.id, title: session.filename, target: session.importTarget, status: session.status,
    targetWorldGroupId: session.targetWorldGroupId ?? null, analysisDepth: session.analysisDepth ?? null,
    updatedAt: session.updatedAt, totalChars: session.totalChars, totalChunks: session.totalChunks, chunkSize: session.chunkSize,
    finishedChunks: session.chunks.filter(chunk => chunk.status === 'done').length,
    publishedReferenceId: session.publishedReferenceId ?? null, hasFrozenRanges: hasFrozenImportIdentityV1(session),
    codexCandidateCount: session.merged?.codexCandidates?.length ?? 0, codexAdoption: session.codexAdoption ?? null,
    ...(hasArchivedImportOriginalV1(session) && { textLayer: 'empty' as const, sourceDiagnostics: session.archivedSource }),
    sourceSha256: session.originalSha256, sourceInput: session.sourceInput, path: workPath(owner, 'import-doc'),
  }
}

async function readMcpDocumentSession(owner: Owner, sessionId: number, transaction?: Transaction) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const sessions = transaction?.table<ImportSession, number>(db.importSessions.name) ?? db.importSessions
  const row = await sessions.get(sessionId)
  if (!row?.id || !belongsToWork(owner, row)) throw mcpUnavailable()
  return { ...row, id: row.id }
}

export async function listMcpDocumentImports(owner: Owner, beforeSessionId?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const items = await db.importSessions.where('projectId').equals(owner.scope.projectId).reverse()
    .filter(session => belongsToWork(owner, session) && (beforeSessionId === undefined || (session.id ?? 0) < beforeSessionId))
    .limit(26).toArray()
  return { imports: items.slice(0, 25).map(session => describeSession(owner, session)),
    nextBeforeSessionId: items.length > 25 ? items[24].id : null }
}

export async function getMcpDocumentImport(owner: Owner, { sessionId, offset = 0 }: McpToolArguments['storyforge_document_import_get']) {
  const session = await readMcpDocumentSession(owner, sessionId)
  const chunks = session.chunks.slice(offset, offset + 25).map(chunk => ({
    index: chunk.index, label: chunk.label, startChar: chunk.startChar, endChar: chunk.endChar, charCount: chunk.charCount,
    sourceTextHash: chunk.sourceTextHash, status: chunk.status, attempts: chunk.attempts, runId: chunk.durableParse?.runId,
    receiptHash: chunk.durableParse?.confirmation?.receipt.receiptHash,
  }))
  return { ...describeSession(owner, session), chunks,
    nextChunkIndex: session.chunks.find(chunk => chunk.status !== 'done')?.index ?? null,
    nextOffset: offset + chunks.length < session.chunks.length ? offset + chunks.length : null }
}

export async function readMcpPreparedDocument(owner: Owner, admissionUid: string, expectedSha256: string, signal: AbortSignal) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const session = await db.importSessions.where('projectId').equals(owner.scope.projectId)
    .filter(row => row.admissionUid === admissionUid && belongsToWork(owner, row)).first()
  if (!session?.id || session.originalSha256 !== expectedSha256) return undefined
  await readOwnedImportOriginalV1({ scope: owner.scope, sessionId: session.id, signal })
  return { ...describeSession(owner, session), sourceSha256: expectedSha256 }
}

export async function createMcpDocumentImport(owner: Owner, auth: McpAuthorization, file: PreparedMcpDocument,
  { target, manualChunkChars }: Pick<Prepare, 'target' | 'manualChunkChars'>, admissionUid: string) {
  const destination = await checkMcpDocumentTarget(owner, target)
  assertMcpAuthorization(auth)
  const settings = { scope: owner.scope, importTarget: destination.kind, targetWorldGroupId: destination.worldGroupId ?? null }
  const source = file.extracted
  const assertDestination = async (transaction: Transaction) => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    const group = settings.targetWorldGroupId === null ? undefined
      : await transaction.table<{ name: string }, number>(db.worldGroups.name).get(settings.targetWorldGroupId)
    if (group?.name !== file.review.worldGroupName) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_63c340e37f3696b922460a95', 'The import destination changed. Review the file again.'))
    }
  }
  const readback = async (id: number) => {
    const actual = await readMcpPreparedDocument(owner, admissionUid, file.digest, auth.signal)
    if (actual?.sessionId !== id) throw new SfProjectCopyError('/source_2a33b99899ca860d7b351ae3', 'The native import and original file could not be verified.')
    return actual
  }
  if (source.kind === 'empty') {
    return readback(await archiveNonTextImportSourceV1({
      scope: owner.scope, original: file.file, diagnostics: source.diagnostics, admissionUid, sourceSha256: file.digest,
      destination: { importTarget: destination.kind, targetWorldGroupId: settings.targetWorldGroupId, analysisDepth: destination.depth },
      signal: auth.signal, assertCommitAuthority: assertDestination,
    }))
  }
  const plans = source.kind === 'streamed'
    ? (await planNewBlobDocumentImportV1({ ...settings, source: source.source, signal: auth.signal, manualChunkChars })).map(plan => ({
      index: plan.index, startChar: plan.startChar, endChar: plan.endChar, charCount: plan.charCount,
      label: plan.label, sourceTextHash: plan.sourceTextHash,
    }))
    : await Promise.all((manualChunkChars === undefined
      ? await planNewDocumentImportV1({ ...settings, text: source.text })
      : chunkDocument(source.text, { targetChars: manualChunkChars })).map(async plan => ({
      index: plan.index, startChar: plan.startChar, endChar: plan.endChar, charCount: plan.charCount,
      label: plan.label, sourceTextHash: await hashImportChunkTextV1(plan.text),
    })))
  if (!plans.length) throw new McpActionError('invalid_input', new ProjectCopyText('/source_130dc498cdc40cc55ea0ff1e', 'The document has no usable native parse ranges.'))
  assertMcpAuthorization(auth)
  const id = await useImportSessionStore.getState().create({
    projectId: owner.scope.projectId, targetScope: owner.scope, admissionUid, originalSha256: file.digest, sourceInput: file.sourceInput,
    filename: file.fileName, fileHash: file.fileHash,
    totalChars: file.preview.characters, totalChunks: plans.length,
    chunkSize: manualChunkChars ?? plans.reduce((largest, chunk) => Math.max(largest, chunk.charCount), 1),
    chunks: plans.map(chunk => ({ ...chunk, status: 'pending', attempts: 0 })),
    merged: { worldview: {}, characters: [], outline: [], codexCandidates: [] }, rollingContext: '',
    importTarget: destination.kind, targetWorldGroupId: settings.targetWorldGroupId, analysisDepth: destination.depth, status: 'pending',
  }, {
    original: file.file, signal: auth.signal, authorityTables: destination.kind === 'reference' ? [db.references] : [db.outlineNodes],
    assertCommitAuthority: async transaction => {
      await assertDestination(transaction)
      const matches = await readDocumentImportMatches(owner, target, file.fileName, file.fileHash, file.review.volumes, transaction)
      if (JSON.stringify(matches) !== JSON.stringify(file.review.matches)) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_294bdb892f1d8092ae69ccc2', 'The duplicate warnings changed. Review the file again.'))
      }
    },
  })
  return readback(id)
}

async function verifyFrozenMcpOriginal(file: File, session: ImportSession, signal: AbortSignal) {
  const pasted = session.sourceInput === 'pasted-text' ||
    (!session.originalSha256 && session.filename === '未命名文档' && file.name === PASTED_IMPORT_FILENAME_V1)
  const source = pasted
    ? { kind: 'text' as const, text: await readPastedImportTextV1(file, signal) }
    : await extractDocument(file, signal)
  if (source.kind === 'empty') throw new McpActionError('conflict', new ProjectCopyText('/source_7733969121ca8f73fdf19f6c', 'The native parser found no copyable text in this original.'))
  if (source.kind === 'streamed') {
    await verifyBlobImportSourceV1(source.source, session, signal)
    return source
  }
  return { kind: 'planned' as const, plans: await recoverFrozenImportSourceV1(source.text, session) }
}

export async function restoreMcpOriginal(owner: Owner, auth: McpAuthorization, session: ImportSession & { id: number }, signal = auth.signal) {
  const original = await readOwnedImportOriginalV1({ scope: owner.scope, sessionId: session.id, signal }).catch(() => {
    signal.throwIfAborted()
    throw new McpActionError('conflict', new ProjectCopyText('/source_6de9ba8b6565feffb26a4ef5', 'The original document is missing or changed. Restore the originally confirmed file.'))
  })
  const file = new File([original.blob], original.filename, { type: original.blob.type })
  const source = await verifyFrozenMcpOriginal(file, session, signal)
  await readImportSessionAuthorityV1(session.id, owner.scope.projectId, session)
  assertMcpAuthorization(auth)
  signal.throwIfAborted()
  if (source.kind === 'streamed') registerBlobImportSourceV1(session.id, source.source, session.chunks)
  else registerChunkTexts(session.id, source.plans)
}

export async function checkMcpDocumentNext(owner: Owner, input: Next) {
  const session = await readMcpDocumentSession(owner, input.sessionId)
  if (session.status === 'archived') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a189b361dfed7655cf94322a', 'This original has no copyable text. Provide a readable source for a new import.'))
  }
  const chunk = session.chunks.find(item => item.status !== 'done')
  if (!hasFrozenImportIdentityV1(session) || session.status === 'done' || session.status === 'cancelled' ||
    chunk?.index !== input.chunkIndex || chunk.sourceTextHash !== input.sourceTextHash || chunk.durableParse ||
    chunk.status !== 'pending' || chunk.attempts !== 0) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_5633a72a14a04fb4f267a55d', 'The selected document chunk changed or has already run. Read the native import status.'))
  }
  return { session, chunk }
}

function documentAttemptClaim(operationId: string) {
  return hashCanonicalValue({ documentImportOperationId: operationId })
}

export async function parseMcpDocumentNext(owner: Owner, auth: McpAuthorization, input: Next,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, operationId: string, stop: AbortSignal): Promise<McpResult> {
  const { session } = await checkMcpDocumentNext(owner, input)
  const signal = AbortSignal.any([auth.signal, stop])
  const claimKey = await documentAttemptClaim(operationId)
  const assertBeforeDispatch = async () => {
    assertMcpAuthorization(auth)
    await assertMcpModelUnchanged(model)
    signal.throwIfAborted()
  }
  try {
    await assertBeforeDispatch()
    await restoreMcpOriginal(owner, auth, session, signal)
    await runSession({ projectId: owner.scope.projectId, sessionId: input.sessionId, signal },
      { expectedChunkIndex: input.chunkIndex, assertBeforeDispatch, claimKey })
  } catch (error) {
    if (!stop.aborted || error !== stop.reason) throw error
  }
  await readAuthorizedWorkspace(auth)
  const actual = await recoverMcpDocumentAttempt(owner, input, operationId)
  if (actual) return actual
  if (stop.aborted) return { state: 'cancelled', message: 'StoryForge stopped before claiming this document chunk.' }
  throw new SfProjectCopyError('/source_31c47444dc605a7c6ffba7ec', 'The native document parse did not produce a verified candidate. Check the import report.')
}

export async function recoverMcpDocumentAttempt(owner: Owner, { sessionId, chunkIndex, sourceTextHash }: Attempt,
  operationId?: string): Promise<McpResult | undefined> {
  const session = await readMcpDocumentSession(owner, sessionId)
  const chunk = session.chunks[chunkIndex]
  const link = chunk?.durableParse
  if (chunk?.sourceTextHash !== sourceTextHash || !link || (operationId && link.claimKey !== await documentAttemptClaim(operationId))) return
  const evidence = await readDocumentImportChunkEvidenceV1({ projectId: owner.scope.projectId, sessionId, chunkIndex })
  if (!evidence) return
  const identity = { ...describeSession(owner, session), chunkIndex, sourceTextHash, runId: link.runId }
  if (evidence.candidate) return { state: 'candidate_ready', result: { ...identity, candidateHash: evidence.candidate.candidateHash } }
  return { state: 'needs_verification', result: { ...identity, runState: evidence.state,
    providerOutcomeUnknown: evidence.providerOutcomeUnknown, originalResponseSaved: evidence.raw !== null },
  message: evidence.providerOutcomeUnknown
    ? 'The original provider outcome is unknown. StoryForge kept this attempt and will not resend it.'
    : 'Inspect the saved native document attempt before continuing.' }
}

export async function readMcpDocumentResponse(owner: Owner, input: McpToolArguments['storyforge_document_import_response_export'], signal: AbortSignal) {
  const { sessionId, chunkIndex, runId } = input
  const session = await readMcpDocumentSession(owner, sessionId)
  if (session.chunks[chunkIndex]?.durableParse?.runId !== runId) throw mcpUnavailable()
  const evidence = await readDocumentImportChunkEvidenceV1({ projectId: owner.scope.projectId, sessionId, chunkIndex })
  if (evidence?.raw == null) throw mcpUnavailable()
  const file = new Blob([evidence.raw], { type: 'text/plain;charset=utf-8' })
  return { filename: session.filename, file, sha256: await hashMcpFile(file, signal), excerpt: evidence.raw.slice(0, 1_200) }
}

export async function readMcpDocumentCandidate(owner: Owner, input: Candidate) {
  const session = await readMcpDocumentSession(owner, input.sessionId)
  const { sessionId, chunkIndex, candidateHash } = input
  const evidence = await readDocumentImportChunkEvidenceV1({ projectId: owner.scope.projectId, sessionId, chunkIndex })
  if (!evidence?.candidate || evidence.candidate.candidateHash !== candidateHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a53f9045347a49da36665ad7', 'The document candidate changed or is unavailable.'))
  }
  return { session, candidate: evidence.candidate }
}

export async function prepareMcpDocumentCandidateAdoption({ session, candidate }: ReadCandidate, edited?: AdoptCandidate['reviewedResult']) {
  const reviewedResult = resolveDocumentImportReviewV1(candidate.result, edited)
  const reviewedResultHash = hashCanonicalValueInTransactionV1(reviewedResult)
  const names = session.importTarget === 'project' ? [...new Set((reviewedResult.characters ?? []).flatMap(row =>
    typeof row.name === 'string' && row.name.trim() ? [row.name.trim()] : []))] : []
  const targets = names.length ? await readImportCharactersByNameV1(session.targetScope, session.targetWorldGroupId ?? null) : undefined
  const original = names.map(name => ({ name, saved: targets?.get(name) ?? null }))
  return {
    reviewedResult,
    reviewedResultHash,
    characterMatches: original.flatMap(({ name, saved }) => saved ? [{ name, id: saved.id }] : []),
    approvalHash: hashCanonicalValueInTransactionV1({ candidateHash: candidate.candidateHash, reviewedResultHash, original }),
  }
}

function documentConfirmationKey(operationId: string) {
  return hashCanonicalValueInTransactionV1({ documentImportConfirmationOperationId: operationId })
}

export async function recoverMcpDocumentAdoption(owner: Owner, input: Candidate,
  expected?: { reviewedResultHash: string; operationId: string }) {
  const session = await readMcpDocumentSession(owner, input.sessionId)
  const chunk = session.chunks[input.chunkIndex]
  const link = chunk?.durableParse
  const confirmation = link?.confirmation
  const receipt = confirmation?.receipt
  if (chunk?.status !== 'done' || !link?.runId || !confirmation || !receipt || !receipt.candidateHashes.includes(input.candidateHash) ||
    !await verifyVerificationReceiptIntegrityV1(receipt)) return undefined
  let expectedReviewedResultHash = expected?.reviewedResultHash
  if (expectedReviewedResultHash === undefined) {
    // Older connections could adopt only the original candidate.
    const { candidate } = await readMcpDocumentCandidate(owner, input)
    expectedReviewedResultHash = hashCanonicalValueInTransactionV1(resolveDocumentImportReviewV1(candidate.result))
  }
  if (confirmation.editedHash !== expectedReviewedResultHash ||
    (expected && confirmation.confirmationKey !== documentConfirmationKey(expected.operationId))) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a47fb2754d7b635540274848', 'The native chunk was saved by a different author confirmation.'))
  }
  const { projection } = await readAgentRunV1(owner.scope, link.runId)
  if (projection.state !== 'completed' || projection.terminalReceiptHash !== receipt.receiptHash) return undefined
  const reference = session.publishedReferenceId === undefined ? undefined : await db.references.get(session.publishedReferenceId)
  if (session.publishedReferenceId !== undefined && (!reference || reference.importSessionId !== session.id ||
    !await assertRecordInScope(owner.scope, 'references', reference, { owner: 'work' }))) return undefined
  return { ...describeSession(owner, session), chunkIndex: input.chunkIndex, candidateHash: input.candidateHash, receiptHash: receipt.receiptHash,
    reviewedResultHash: confirmation.editedHash, postStateHash: receipt.postStateHash, counts: chunk.extractedCounts,
    reference: reference && describeReference(reference) }
}

export async function adoptMcpDocumentCandidate(owner: Owner, auth: McpAuthorization, input: AdoptCandidate,
  approvalHash: string, expected: { reviewedResultHash: string; operationId: string }) {
  const original = await readMcpDocumentCandidate(owner, input)
  await restoreMcpOriginal(owner, auth, original.session)
  const { sessionId, chunkIndex, candidateHash, reviewedResult } = input
  const receipt = await confirmDocumentImportChunkV1({ projectId: owner.scope.projectId, sessionId, chunkIndex, candidateHash,
    reviewedResult, confirmationKey: documentConfirmationKey(expected.operationId) },
    () => assertWorkspaceCommitAuthority(auth), async transaction => {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if ((await prepareMcpDocumentCandidateAdoption(original, reviewedResult)).approvalHash !== approvalHash) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_c34ca47b5dce21590905f16d', 'A native character in this document review changed. Review the current import again.'))
      }
    }).catch(error => {
    if (error instanceof DocumentImportReviewConflict) throw new McpActionError('conflict', error.message)
    throw error
  })
  const actual = await recoverMcpDocumentAdoption(owner, input, expected)
  if (actual?.receiptHash !== receipt.receiptHash) throw new SfProjectCopyError('/source_1227c3b7364c452e850bb2e3', 'The native document adoption could not be verified.')
  return actual
}

export async function readMcpOriginalDocument(owner: Owner, sessionId: number, signal: AbortSignal) {
  const session = await readMcpDocumentSession(owner, sessionId)
  const file = await readOwnedImportOriginalV1({ scope: owner.scope, sessionId, signal }).catch(() => { throw mcpUnavailable() })
  return { session: describeSession(owner, session), file }
}

type DocumentRevision = { sessionId: number; expectedUpdatedAt: number }

export async function readMcpDocumentRevision(owner: Owner, input: DocumentRevision, transaction?: Transaction) {
  const session = await readMcpDocumentSession(owner, input.sessionId, transaction)
  if (session.updatedAt !== input.expectedUpdatedAt) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_fa8f70581b27667b97d7c366', 'The native import changed. Read its latest revision.'))
  }
  return session
}

export async function checkMcpDocumentOriginalRestore(owner: Owner, input: OriginalRestore) {
  const session = await readMcpDocumentRevision(owner, input)
  if (!(hasArchivedImportOriginalV1(session) || session.chunks.length && hasFrozenImportIdentityV1(session)) || session.status === 'cancelled') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_66fe1bff69087f56545cdbf1', 'This import has no verified source to restore.'))
  }
  if (input.source === 'paste' && session.sourceInput !== 'pasted-text' &&
    (session.originalSha256 || session.filename !== '未命名文档')) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_4ea1930fe4ca74b4b6901a1a', 'This import requires the original file.'))
  }
  return session
}

function originalArchiveRevision(archive: ImportFileBlob | undefined) {
  return hashCanonicalValueInTransactionV1(archive ? {
    sessionId: archive.sessionId, filename: archive.filename, fileSize: archive.fileSize,
    fileHash: archive.fileHash, createdAt: archive.createdAt, type: archive.blob?.type, size: archive.blob?.size,
  } : null)
}

export async function prepareMcpDocumentOriginalRestore(owner: Owner, input: OriginalRestore, source: File | string, signal: AbortSignal) {
  const session = await checkMcpDocumentOriginalRestore(owner, input)
  const selected = typeof source === 'string' ? createPastedImportFileV1(source) : source
  const filename = session.originalSha256 ? session.filename
    : session.sourceInput === 'pasted-text' || session.filename === '未命名文档' ? PASTED_IMPORT_FILENAME_V1 : session.filename
  const file = selected.name === filename ? selected : new File([selected], filename, { type: selected.type })
  const digest = await hashMcpFile(file, signal)
  if (session.originalSha256 && session.originalSha256 !== digest) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_fe17783f3c8cc80145c49230', '原件字节与本次导入保存的 SHA-256 不一致。'))
  }
  if (!hasArchivedImportOriginalV1(session)) {
    await verifyFrozenMcpOriginal(file, session, signal).catch(() => {
      signal.throwIfAborted()
      throw new McpActionError('conflict', new ProjectCopyText('/source_3b7701792fc6e8073bb22ebb', '提供的原件与已确认的分块范围或摘要不一致。'))
    })
  }
  const archive = await db.importFiles.get(session.id)
  if (!session.originalSha256 && archive) {
    const readable = await readOwnedImportOriginalV1({ scope: owner.scope, sessionId: session.id, signal }).then(async original => {
      await verifyFrozenMcpOriginal(new File([original.blob], original.filename, { type: original.blob.type }), session, signal)
      return true
    }).catch(() => { signal.throwIfAborted(); return false })
    if (readable) throw new McpActionError('conflict', new ProjectCopyText('/source_cadcd087a117f9e1d7ec7d5f', '这份旧导入的现有原件仍可使用，请从原会话继续。'))
  }
  await readImportOriginalAuthorityV1(session.id, owner.scope.projectId, session)
  return { kind: 'document-original-restore' as const, file, fileName: filename, byteSize: file.size, digest, session,
    archiveRevision: originalArchiveRevision(archive),
    preview: { sessionId: session.id, chunks: session.totalChunks,
      verification: session.originalSha256 ? 'original-bytes' as const : 'frozen-ranges' as const } }
}

export type PreparedMcpDocumentOriginalRestore = Awaited<ReturnType<typeof prepareMcpDocumentOriginalRestore>>

export interface McpDocumentOriginalRestoreResult {
  change: 'restore-document-original'
  sessionId: number
  updatedAt: number
  filename: string
  size: number
  sourceSha256: string
  verification: PreparedMcpDocumentOriginalRestore['preview']['verification']
}

export async function applyMcpDocumentOriginalRestore(owner: Owner, auth: McpAuthorization, input: OriginalRestore,
  prepared: PreparedMcpDocumentOriginalRestore, operation: { id: string; expiresAt: number }) {
  return applyMcpWorkEditWithReceipt(async () => {
    const receipt = await recoverMcpWorkEdit(auth, operation.id)
    return receipt?.change === 'restore-document-original' ? receipt : undefined
  }, async () => {
    const { session, file, digest } = prepared
    if (session.id !== input.sessionId || session.updatedAt !== input.expectedUpdatedAt) throw mcpUnavailable()
    await useImportSessionStore.getState().saveBlob(session.id, file.name, file, session.fileHash, {
      session, sourceSha256: digest, signal: auth.signal, transactionTables: [db.workNoteOperationReceipts],
      async assertBeforeSave(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
        await readMcpDocumentRevision(owner, input, transaction)
        const archive = await transaction.table<ImportFileBlob, number>(db.importFiles.name).get(session.id)
        if (originalArchiveRevision(archive) !== prepared.archiveRevision) {
          throw new McpActionError('conflict', new ProjectCopyText('/source_4374947279b731db6a824474', 'The original archive changed. Review the source again.'))
        }
      },
      async recordSave(saved, transaction) {
        await recordMcpWorkEdit(auth, transaction, operation, { change: 'restore-document-original', sessionId: session.id,
          updatedAt: session.updatedAt, filename: saved.filename, size: saved.fileSize, sourceSha256: digest,
          verification: prepared.preview.verification })
      },
    }).catch(error => {
      if (error instanceof ImportSessionAuthorityError) throw new McpActionError('conflict', error.message)
      throw error
    })
    await readAuthorizedWorkspace(auth)
  })
}

export async function checkMcpImportedReferenceAnalysis(owner: Owner, input: DocumentRevision) {
  const session = await readMcpDocumentRevision(owner, input)
  if (session.importTarget !== 'reference' || session.status !== 'done' || session.publishedReferenceId == null ||
    !hasFrozenImportIdentityV1(session) || !session.chunks.every(chunk => chunk.durableParse?.confirmation)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_96dc40521576121f61c3b3d6', 'The original document must be fully approved as a bookshelf reference first.'))
  }
  const { readMcpReference } = await import('./reference-analysis')
  const reference = await readMcpReference(owner, session.publishedReferenceId)
  if (reference.importSessionId !== session.id) throw mcpUnavailable()
  if (session.referenceAnalysisStartedAt != null) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_8a591165546ff4a1ce2cc23d', 'Analysis has already started for this import. Inspect the original bookshelf version.'))
  }
  return { session, depth: session.analysisDepth ?? 'quick', title: reference.title }
}

function importedReferenceAnalysisClaim(operationId: string) {
  return hashCanonicalValue({ importedReferenceAnalysisOperationId: operationId })
}

export async function recoverMcpImportedReferenceAnalysis(owner: Owner, sessionId: number, operationId: string, stopped = false) {
  const session = await readMcpDocumentSession(owner, sessionId)
  const started = session.referenceAnalysisStart
  if (!started || session.publishedReferenceId == null || started.claimKey !== await importedReferenceAnalysisClaim(operationId)) return
  const { readMcpReferenceAnalysisOutcome } = await import('./reference-analysis')
  return readMcpReferenceAnalysisOutcome(owner, { referenceId: session.publishedReferenceId, runId: started.runId }, stopped)
}

export async function startMcpImportedReferenceAnalysis(owner: Owner, auth: McpAuthorization, input: DocumentRevision, operationId: string,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, stop: AbortSignal): Promise<McpResult> {
  const { session, depth } = await checkMcpImportedReferenceAnalysis(owner, input)
  const { createMcpReferenceAnalysisExecution } = await import('./reference-analysis')
  const signal = AbortSignal.any([auth.signal, stop])
  const claimKey = await importedReferenceAnalysisClaim(operationId)
  try {
    if (depth === 'deep') {
      await assertMcpModelUnchanged(model)
      await restoreMcpOriginal(owner, auth, session, signal)
    }
    await runPublishedReferenceAnalysisV1({ projectId: owner.scope.projectId, sessionId: input.sessionId }, undefined, {
      claimKey, execution: createMcpReferenceAnalysisExecution(auth, model, signal),
      assertCommitAuthority: async transaction => {
        signal.throwIfAborted()
        guardMcpTransaction({ ...auth, signal }, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
        await readMcpDocumentRevision(owner, input)
        signal.throwIfAborted()
      },
    })
  } catch (error) {
    if (!stop.aborted || (!(error instanceof Error && error.name === 'AbortError') && error !== stop.reason)) throw error
  }
  await readAuthorizedWorkspace(auth)
  const result = await recoverMcpImportedReferenceAnalysis(owner, input.sessionId, operationId, stop.aborted)
  if (result) return result
  if (stop.aborted) return { state: 'cancelled' }
  throw new McpActionError('conflict', new ProjectCopyText('/source_2042529c0b04c45b68764b5f', 'No bookshelf analysis was started for this operation. Inspect the original import.'))
}

export async function readMcpCancelledDocument(owner: Owner, sessionId: number) {
  const session = await readMcpDocumentSession(owner, sessionId)
  return session.status === 'cancelled' ? describeSession(owner, session) : undefined
}

export async function checkMcpDocumentCancellation(owner: Owner, input: DocumentRevision) {
  const session = await readMcpDocumentRevision(owner, input)
  if (session.status === 'done' || session.status === 'archived') throw new McpActionError('conflict', new ProjectCopyText('/source_26378ac95f4c808e6d50e946', 'This native import has no pending work.'))
  return session
}

export async function cancelMcpDocument(owner: Owner, auth: McpAuthorization, input: DocumentRevision) {
  await checkMcpDocumentCancellation(owner, input)
  await cancelImportSessionInScopeV1({ sessionId: input.sessionId, projectId: owner.scope.projectId },
    { expectedUpdatedAt: input.expectedUpdatedAt, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const actual = await readMcpCancelledDocument(owner, input.sessionId)
  if (!actual) throw new SfProjectCopyError('/source_6088132a3e2032ee59af40e8', 'The native import cancellation could not be verified.')
  return actual
}

export interface McpDocumentCleanupResult {
  change: 'clear-document-import'
  sessionId: number
  removedLogs: number
  removedOriginal: { size: number; sha256?: string } | null
}

async function reviewDocumentCleanup(owner: Owner, input: DocumentRevision, transaction: Transaction) {
  const session = await readMcpDocumentRevision(owner, input, transaction)
  const impact = await inspectImportSessionRemovalV1(session.id, transaction)
  return { session, impact, reviewHash: hashCanonicalValueInTransactionV1({ session, impact }) }
}

export function prepareMcpDocumentCleanup(owner: Owner, input: DocumentRevision) {
  return db.transaction('r', importSessionRemovalTablesV1(), transaction => Dexie.waitFor(reviewDocumentCleanup(owner, input, transaction)))
}

export async function clearMcpDocument(owner: Owner, auth: McpAuthorization, input: DocumentRevision,
  operation: { id: string; expiresAt: number }, reviewHash: string) {
  const result = await applyMcpWorkEditWithReceipt(async () => {
    const prior = await recoverMcpWorkEdit(auth, operation.id)
    return prior?.change === 'clear-document-import' ? prior : undefined
  }, async () => {
    const reviewed = await prepareMcpDocumentCleanup(owner, input)
    if (reviewed.reviewHash !== reviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_7e179ebdf47727d2530d9ecc', 'The local import records changed. Review the cleanup again.'))
    await useImportSessionStore.getState().deleteSession(input.sessionId, {
      transactionTables: [db.workNoteOperationReceipts],
      async assertBeforeRemoval(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
        if ((await reviewDocumentCleanup(owner, input, transaction)).reviewHash !== reviewHash) {
          throw new McpActionError('conflict', new ProjectCopyText('/source_7e179ebdf47727d2530d9ecc', 'The local import records changed. Review the cleanup again.'))
        }
      },
      async recordRemoval(transaction) {
        const impact = await inspectImportSessionRemovalV1(input.sessionId, transaction)
        if (impact.logCount || impact.original || await transaction.table(db.importSessions.name).get(input.sessionId)) {
          throw new SfProjectCopyError('/source_91ee8b3a9d6acbc282313d44', 'The original import records were not removed.')
        }
        await recordMcpWorkEdit(auth, transaction, operation, { change: 'clear-document-import', sessionId: input.sessionId,
          removedLogs: reviewed.impact.logCount, removedOriginal: reviewed.impact.original
            ? { size: reviewed.impact.original.size, sha256: reviewed.session.originalSha256 } : null })
      },
    })
    await readAuthorizedWorkspace(auth)
  })
  clearChunkTexts(input.sessionId)
  const status = useImportStatusStore.getState()
  if (status.sessionId === input.sessionId) status.reset()
  return result
}

export async function readMcpDocumentReport(owner: Owner, input: DocumentRevision) {
  const session = await readMcpDocumentRevision(owner, input)
  if (session.status !== 'done' || !session.finalReport) throw mcpUnavailable()
  return { session: describeSession(owner, session), report: session.finalReport }
}

function describeReference(reference: Reference) {
  return { referenceId: reference.id, title: reference.title, type: reference.type,
    sourceSessionId: reference.importSessionId, analysisDepth: reference.analysisDepth, analysisStatus: reference.analysisStatus,
    updatedAt: reference.updatedAt, importedSections: listImportedReferenceSectionsV1(reference.importedData) }
}

export async function listMcpDocumentReferences(owner: Owner, afterReferenceId = 0) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const owned = await readOwnedRows<Reference>(owner.scope, 'references', { owner: 'work' })
  const items = owned.filter(reference => (reference.id ?? 0) > afterReferenceId)
    .sort((a, b) => a.id! - b.id!).slice(0, 26)
  return { references: items.slice(0, 25).map(describeReference),
    nextAfterReferenceId: items.length > 25 ? items[24].id : null }
}
