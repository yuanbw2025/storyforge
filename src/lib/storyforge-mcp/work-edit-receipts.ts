import { ProjectCopyError } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import { acknowledgePendingEditFailureV1, capturePendingEditFailureV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import type { WorkNoteOperationResultV1 } from '../types/note'
import type { ChapterStatus } from '../types/outline'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, mcpUnavailable, type McpAuthorization } from './authorization'
import type { McpAdaptationCreationReceipt } from './adaptation'
import type { ImportedAdaptationReceipt, ImportedAdaptationSourceReceipt } from './imported-adaptation'
import type { describeMcpChapter } from './chapters'
import type { ChapterPerspectiveCharacter } from './chapter-perspective'
import type { McpOrganizationSelectionReceipt } from './chapter-organization-adoption'
import type { McpChapterAfterSettingsResult } from './chapter-after-settings'
import type { McpLongformCompletionResult } from './longform-completion'
import type { McpWorkInfoResult } from './work-info'
import type { McpWorkspaceMetadataResult } from './workspace'
import type { McpFolderChapterDeletionReceipt } from './folder-chapter-deletion'
import type { McpSceneSummaryReviewResult } from './scene-outline'
import type { McpChapterCoordinationResult } from './chapter-coordination'
import type { McpOutlineWorkshopAdoption } from './outline-workshop'
import type { McpNarrativeCompilationEvidence } from './narrative-compilation'
import type { McpStorylineProgressRevision } from './storyline-progress'
import type { McpDocumentProjectReuseResult, McpDocumentReferenceReuseResult } from './document-reuse'
import type { McpDocumentCleanupResult, McpDocumentOriginalRestoreResult } from './document-import'
import type { McpDocumentCodexAdoptionResult } from './document-codex-review'

export type McpChapterStatusResult = { change: 'set-chapter-status'; previousStatus: ChapterStatus; chapter: ReturnType<typeof describeMcpChapter> }
type McpChapterPerspectiveResult = {
  change: 'set-chapter-perspective'
  previousPerspective: ChapterPerspectiveCharacter | null
  perspective: ChapterPerspectiveCharacter | null
  chapter: ReturnType<typeof describeMcpChapter>
}
type WorkEditResult = WorkNoteOperationResultV1 | McpChapterStatusResult | McpChapterPerspectiveResult | McpLongformCompletionResult | McpWorkInfoResult
  | McpWorkspaceMetadataResult | McpFolderChapterDeletionReceipt | McpAdaptationCreationReceipt
  | ImportedAdaptationSourceReceipt | ImportedAdaptationReceipt | McpChapterAfterSettingsResult | McpSceneSummaryReviewResult
  | McpChapterCoordinationResult | McpOutlineWorkshopAdoption | McpNarrativeCompilationEvidence | McpStorylineProgressRevision
  | McpDocumentProjectReuseResult | McpDocumentReferenceReuseResult | McpDocumentCleanupResult | McpDocumentCodexAdoptionResult
  | McpDocumentOriginalRestoreResult | McpOrganizationSelectionReceipt

export interface WorkEditOperationReceiptV1 {
  operationId: string
  scopeKey: string
  expiresAt: number
  result: WorkEditResult
}

export async function recoverMcpWorkEdit(auth: McpAuthorization, operationId: string) {
  assertMcpAuthorization(auth)
  const receipt = await db.workNoteOperationReceipts.get(operationId)
  assertMcpAuthorization(auth)
  return receipt?.scopeKey === auth.scopeKey && receipt.expiresAt > Date.now() ? receipt.result : undefined
}

export async function recordMcpWorkEdit(auth: McpAuthorization, transaction: Transaction, operation: { id: string; expiresAt: number }, result: WorkEditResult) {
  await assertWorkspaceCommitAuthority(auth, transaction)
  const receipts = transaction.table<WorkEditOperationReceiptV1, string>(db.workNoteOperationReceipts.name)
  const now = Date.now()
  if (operation.expiresAt <= now) throw mcpUnavailable()
  await receipts.where('expiresAt').belowOrEqual(now).delete()
  await receipts.add({ operationId: operation.id, expiresAt: operation.expiresAt, scopeKey: auth.scopeKey, result })
  assertMcpAuthorization(auth)
}

export async function applyMcpWorkEditWithReceipt<Result>(recover: () => Promise<Result | undefined>, apply: () => Promise<unknown>) {
  const prior = await recover()
  if (prior !== undefined) return prior
  let failure: unknown
  try { await apply() }
  catch (error) {
    // This MCP operation retains its own failure independently of editor input.
    const token = capturePendingEditFailureV1(error)
    if (token) {
      try { acknowledgePendingEditFailureV1({ token, decision: 'abandon-command' }) }
      catch { /* A later editor write or failure owns the coordinator entry. */ }
    }
    failure = error
  }
  const committed = await recover()
  if (committed !== undefined) return committed
  if (failure !== undefined) throw failure
  throw new ProjectCopyError('/source_60f0daea8c61143bd58d4b33', 'The native author edit could not be verified.')
}
