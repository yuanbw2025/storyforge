import { ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { ImportSessionAuthorityError, ImportSessionUnavailableError } from '../../stores/import-session'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import { buildCodexImportCategoryOptions } from '../import/codex-classification'
import { detectCodexSameNameConflictsV1 } from '../import/dedup'
import { applyDocumentCodexReviewV1, documentCodexReviewTablesV1, readDocumentCodexReviewV1 } from '../import/document-codex-review'
import type { CodexCategory, CodexEntry, CodexImportCandidate, ImportSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readWorkContentRevisionRowsInTransactionV1 } from '../workspace/scope'
import {
  assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization,
} from './authorization'
import { readMcpDocumentRevision } from './document-import'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

type ReadInput = McpToolArguments['storyforge_document_import_codex_review']
type AdoptInput = McpToolArguments['storyforge_document_import_codex_adopt']
type NativeReview = Awaited<ReturnType<typeof readDocumentCodexReviewV1>>

export interface McpDocumentCodexAdoptionResult {
  change: 'adopt-document-codex'
  sessionId: number
  worldGroupId: number | null
  updatedAt: number
  adoption: NonNullable<ImportSession['codexAdoption']>
  postStateHash: string
}

function nativeReviewIssue(error: unknown): never {
  if (error instanceof ImportSessionUnavailableError) throw mcpUnavailable()
  if (error instanceof ImportSessionAuthorityError) throw new McpActionError('conflict', error.message)
  throw error
}

function selectCandidates(candidates: readonly CodexImportCandidate[], selection: AdoptInput['selection']) {
  if (selection === 'all') return candidates.map((candidate, index) => ({ index, candidate }))
  const used = new Set<number>()
  return [...selection].sort((left, right) => left.index - right.index).map(({ index, ...edit }) => {
    const original = candidates[index]
    if (!original || used.has(index)) throw new McpActionError('conflict', new ProjectCopyText('/source_dcb9d5aa4f3a0ab8034d2788', 'Choose each index at most once from the current native review.'))
    used.add(index)
    return { index, candidate: { ...original, ...edit } }
  })
}

async function inspectReview(review: NativeReview, selection: AdoptInput['selection'], transaction: Transaction) {
  const { session, worldGroupId, worldGroupName } = review
  const scope = session.targetScope
  const candidates = selectCandidates(review.candidates, selection)
  const categories = buildCodexImportCategoryOptions(await readWorkContentRevisionRowsInTransactionV1<CodexCategory>(
    transaction, scope, 'codexCategories', { owner: 'world' }))
  const entryRows = await readWorkContentRevisionRowsInTransactionV1<CodexEntry>(transaction, scope, 'codexEntries', { owner: 'world' })
  const categoryIds = new Map(categories.map(category => [category.ref, category.categoryId]))
  const matches = detectCodexSameNameConflictsV1({ worldGroupId, existingEntries: entryRows,
    incomingCandidates: candidates.map(({ candidate }) => ({
      categoryRef: candidate.categoryRef, name: candidate.name, categoryId: categoryIds.get(candidate.categoryRef) ?? null,
    })),
  })
  const document = { sessionId: session.id, filename: session.filename, updatedAt: session.updatedAt,
    worldGroupId, worldGroupName, candidates, categories, sameNameMatches: matches }
  const matchedIds = new Set(matches.map(match => match.existingId))
  const reviewHash = hashCanonicalValueInTransactionV1({
    document, scope, sources: session.chunks.map(chunk => chunk.durableParse?.confirmation?.receipt.receiptHash),
    rows: entryRows.filter(entry => matchedIds.has(entry.id)),
  })
  return { document, reviewHash }
}

export async function prepareMcpDocumentCodexReview(owner: WorkspaceOwnershipResolution, input: ReadInput | AdoptInput) {
  const source = await readMcpDocumentRevision(owner, input)
  return db.transaction('r', documentCodexReviewTablesV1(), async transaction => {
    const review = await readDocumentCodexReviewV1({ ...input, projectId: owner.scope.projectId }, transaction, source)
    return Dexie.waitFor(inspectReview(review, 'selection' in input ? input.selection : 'all', transaction))
  }).catch(nativeReviewIssue)
}

export async function adoptMcpDocumentCodex(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: AdoptInput,
  operation: { id: string; expiresAt: number }, expectedHash: string) {
  const recover = async () => {
    const saved = await recoverMcpWorkEdit(auth, operation.id)
    return saved?.change === 'adopt-document-codex' ? saved : undefined
  }
  const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_cb9e25ab3e4cfda1cd21adb3', 'The native candidates, categories, or matched entries changed. Review them again.'))
  return applyMcpWorkEditWithReceipt(recover, async () => {
    const reviewed = await prepareMcpDocumentCodexReview(owner, input)
    if (reviewed.reviewHash !== expectedHash) throw changed()
    await applyDocumentCodexReviewV1({ ...input, projectId: owner.scope.projectId }, reviewed.document.candidates.map(item => item.candidate), {
      tables: [db.workNoteOperationReceipts],
      async assertCurrent(live, transaction) {
        guardMcpTransaction(auth, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
        if ((await inspectReview(live, input.selection, transaction)).reviewHash !== expectedHash) throw changed()
      },
      async record({ adoption, updatedAt, written }, transaction) {
        await recordMcpWorkEdit(auth, transaction, operation, {
          change: 'adopt-document-codex', sessionId: input.sessionId, worldGroupId: reviewed.document.worldGroupId,
          adoption, updatedAt, postStateHash: hashCanonicalValueInTransactionV1(written),
        })
      },
    }).catch(nativeReviewIssue)
    await readAuthorizedWorkspace(auth)
  })
}
