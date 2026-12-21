import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import { db } from '../db/schema'
import {
  confirmMissingChapterFileDeletionsV1, inspectMissingChapterFilesV1, recoverPendingWorkspaceSyncV1,
  verifyMissingChapterDeletionReadbackV1, type MissingChapterFileDeletionV1,
} from '../memory/workspace-projection'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, scopeTransactionTables } from '../workspace/scope'
import {
  assertWorkspaceCommitAuthority, guardMcpTransaction, isMcpProjectWork, McpActionError, mcpUnavailable, type McpAuthorization,
} from './authorization'
import { assertMcpMemoryFolderWriteAuthority, assertMcpMemoryWorkspaceEnabled, readMcpWorkspaceFolderCheck } from './folder-sync'
import { recordMcpWorkEdit, recoverMcpWorkEdit, type WorkEditOperationReceiptV1 } from './work-edit-receipts'

type Owner = WorkspaceOwnershipResolution
type Operation = { id: string; expiresAt: number }
export interface McpFolderChapterDeletionOrigin {
  originalOperationId: string
  handle: FileSystemDirectoryHandle
}

interface FolderChapterDeletionCompletion {
  operationId: string
  manifestHash: string
  planHash: string
}

export interface McpFolderChapterDeletionReceipt {
  change: 'delete-missing-chapter-files'
  deletion: MissingChapterFileDeletionV1
  completion?: FolderChapterDeletionCompletion
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_20064959e4d7f7079967dfe0', 'The native folder, chapter archive, or reviewed workspace changed. Check it again before continuing.'))

async function assertCreationWorkspace(owner: Owner, auth: McpAuthorization, transaction?: Transaction) {
  if (auth.capability !== 'workspace-lifecycle') throw mcpUnavailable()
  await assertWorkspaceCommitAuthority(auth, transaction)
  const works = (transaction?.table<typeof owner.work, number>(db.works.name) ?? db.works)
  const siblings = await works.where('projectId').equals(owner.scope.projectId).toArray()
  if (!siblings.length || siblings.some(work => !isMcpProjectWork(work))) throw mcpUnavailable()
  return siblings
}

async function readDeletion(auth: McpAuthorization, operationId: string) {
  const receipt = await recoverMcpWorkEdit(auth, operationId)
  return receipt?.change === 'delete-missing-chapter-files'
    && receipt.deletion.projectId === auth.workspace?.projectId && receipt.deletion.workspaceUid === auth.workspace?.workspaceUid
    ? receipt : undefined
}

function completedDeletion(receipt: McpFolderChapterDeletionReceipt, completion: FolderChapterDeletionCompletion) {
  return { deletion: receipt.deletion, manifestHash: completion.manifestHash, planHash: completion.planHash }
}

export async function readMcpFolderChapterDeletion(auth: McpAuthorization, originalId: string, observedId = originalId) {
  const receipt = await readDeletion(auth, originalId)
  if (!receipt) return
  const { completion, deletion } = receipt
  if (completion) {
    return observedId === originalId || observedId === completion.operationId
      ? { state: 'committed' as const, result: completedDeletion(receipt, completion) }
      : { state: 'conflict' as const, message: 'Another confirmation finished the directory sync.',
        result: { completionOperationId: completion.operationId } }
  }
  return { state: 'needs_verification' as const, message: 'The chapters were deleted and archived. The bound folder still needs verification.',
    result: { deletion, phase: 'directory-sync', recoverOperationId: originalId } }
}

export async function reviewMcpFolderChapterDeletion(owner: Owner, auth: McpAuthorization, expectedPlanHash: string,
  origin?: McpFolderChapterDeletionOrigin) {
  const works = await assertCreationWorkspace(owner, auth)
  const workTitles = new Map(works.map(work => [work.id, work.title]))
  const worksByCode = new Map(works.map(work => [work.code, work]))
  const { handle, report } = await readMcpWorkspaceFolderCheck(owner, auth, expectedPlanHash, true)
  let chapters: Array<{ relativePath: string; title: string; workTitle: string }>
  if (origin) {
    if (!await handle.isSameEntry(origin.handle)) throw changed()
    const receipt = await readDeletion(auth, origin.originalOperationId)
    if (!receipt || receipt.completion) throw mcpUnavailable()
    await verifyMissingChapterDeletionReadbackV1(receipt.deletion, handle, expectedPlanHash).catch(() => { throw changed() })
    assertMcpMemoryWorkspaceEnabled()
    chapters = receipt.deletion.chapters.map(({ relativePath, title, workId }) => ({ relativePath, title, workTitle: workTitles.get(workId) ?? '' }))
  } else {
    try {
      chapters = await Promise.all(inspectMissingChapterFilesV1(report).map(async item => {
        const binding = await db.workspaceDocuments.where('[projectId+relativePath]').equals([owner.scope.projectId, item.relativePath]).first()
        const { workCode } = item.identity
        const work = workCode ? worksByCode.get(workCode) : undefined
        const chapter = binding?.tableName === 'chapters' && binding.documentId === item.identity.documentId
          && await db.chapters.get(binding.recordId)
        if (!chapter || !work?.id || !await assertRecordInScope({
          projectId: owner.scope.projectId, worldId: work.worldId, workId: work.id,
        }, 'chapters', chapter, { owner: 'work' })) throw changed()
        return { relativePath: item.relativePath, title: chapter.title, workTitle: work.title }
      }))
    }
    catch (error) {
      throw new McpActionError('conflict', error instanceof Error ? error.message : String(error))
    }
  }
  const chapterPaths = new Set(chapters.map(chapter => chapter.relativePath))
  const syncPaths = report.plan.items.filter(item => ['project-changed', 'file-missing', 'same-change', 'invalid'].includes(item.changeKind)
    && !chapterPaths.has(item.relativePath)).map(item => item.relativePath)
  return { handle, origin, review: { resuming: Boolean(origin), chapters, syncPaths } }
}

export type ReviewedMcpFolderChapterDeletion = Awaited<ReturnType<typeof reviewMcpFolderChapterDeletion>>

export async function commitMcpFolderChapterDeletion(owner: Owner, auth: McpAuthorization, expectedPlanHash: string,
  reviewed: ReviewedMcpFolderChapterDeletion, operation: Operation) {
  const { handle, origin } = reviewed
  const originalId = origin?.originalOperationId ?? operation.id
  const assertFolder = () => assertMcpMemoryFolderWriteAuthority(owner, auth, handle)
  const run = async () => {
    await assertCreationWorkspace(owner, auth)
    await assertFolder()
    let receipt = await readDeletion(auth, originalId)
    if (receipt?.completion) throw mcpUnavailable()
    try {
      if (origin) {
        if (!receipt) throw mcpUnavailable()
        const current = await verifyMissingChapterDeletionReadbackV1(receipt.deletion, handle, expectedPlanHash)
        if (!current.manifestHash) {
          await recoverPendingWorkspaceSyncV1(owner.scope.projectId, handle, { expectedPlanHash, assertCommitAuthority: assertFolder,
            approvedRemovedDocumentIds: receipt.deletion.chapters.map(chapter => chapter.documentId) })
        }
      } else {
        if (receipt) throw changed()
        await confirmMissingChapterFileDeletionsV1({ projectId: owner.scope.projectId, root: handle, expectedPlanHash,
          assertCommitAuthority: assertFolder, boundary: {
            tables: [db.workNoteOperationReceipts],
            async assertBeforeDelete(transaction) {
              guardMcpTransaction(auth, transaction)
              assertMcpMemoryWorkspaceEnabled()
              await assertCreationWorkspace(owner, auth, transaction)
              assertMcpMemoryWorkspaceEnabled()
            },
            async record(deletion, transaction) {
              assertMcpMemoryWorkspaceEnabled()
              await recordMcpWorkEdit(auth, transaction, operation, { change: 'delete-missing-chapter-files', deletion })
              assertMcpMemoryWorkspaceEnabled()
            },
          },
        })
        receipt = await readDeletion(auth, originalId)
      }
    } catch (error) {
      if (error instanceof Error && (error.message.includes('请重新检查') || error.message.includes('拒绝覆盖'))) throw changed()
      throw error
    }
    if (!receipt) throw new ProjectCopyError('/source_6ca01c2b1437285c10735362', 'The native chapter deletion could not be verified.')
    const { report, manifestHash } = await verifyMissingChapterDeletionReadbackV1(receipt.deletion, handle)
    if (!manifestHash) throw changed()
    await assertFolder()
    const completion = { operationId: operation.id, planHash: report.plan.planHash, manifestHash }
    return db.transaction('rw', scopeTransactionTables(db.workNoteOperationReceipts), async transaction => {
      guardMcpTransaction(auth, transaction)
      await assertCreationWorkspace(owner, auth, transaction)
      const records = transaction.table<WorkEditOperationReceiptV1, string>(db.workNoteOperationReceipts.name)
      const current = await records.get(originalId)
      if (current?.scopeKey !== auth.scopeKey || current.expiresAt <= Date.now()
        || current.result.change !== 'delete-missing-chapter-files' || current.result.completion) throw changed()
      if (await records.update(originalId, { result: { ...current.result, completion } }) !== 1) {
        throw new ProjectCopyError('/source_a7bf07224e939a53612df9d3', 'The native chapter deletion confirmation was not saved.')
      }
      return completedDeletion(current.result, completion)
    })
  }
  return navigator.locks ? navigator.locks.request(`storyforge:folder-chapter-deletion:${owner.project.workspaceUid}`,
    { ifAvailable: true }, lock => {
      if (!lock) throw new McpActionError('conflict', new ProjectCopyText('/source_1b9297be953ce88d4f6d239c', 'A directory chapter deletion is already running in this workspace.'))
      return run()
    }) : run()
}
