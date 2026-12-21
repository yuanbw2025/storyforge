import { ProjectCopyText } from '../../i18n/project-copy-value'
import { db } from '../db/schema'
import { downloadAndCommitLongformCompletionV1, LongformCompletionConflict, readLongformCompletionV1 } from '../longform/completion'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { effectiveNovelProfile, effectiveWorkKind } from '../workspace/work-kind'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

export interface McpLongformCompletionResult {
  change: 'complete-longform'
  workId: number
  status: 'completed'
  updatedAt: number
  reviewedContentHash: string
  backup: { filename: string; size: number; sha256: string }
}

export async function inspectMcpLongformCompletion(owner: WorkspaceOwnershipResolution, expectedContentHash?: string) {
  if (owner.project.workspacePurpose !== 'independent-work'
    || effectiveWorkKind(owner.work) !== 'novel' || effectiveNovelProfile(owner.work) !== 'long') throw mcpUnavailable()
  const { work, ...coverage } = await readLongformCompletionV1(owner.scope)
  if (expectedContentHash !== undefined && (!coverage.ready || coverage.contentHash !== expectedContentHash)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_324c6a154ca8bf45fa2002a7', 'The longform completion check changed or has unresolved items. Review it again.'))
  }
  return { ...coverage, workId: owner.scope.workId, title: work.title, status: work.status, targetWordCount: work.targetWordCount }
}

export async function commitMcpLongformCompletion(auth: McpAuthorization, owner: WorkspaceOwnershipResolution,
  expectedContentHash: string, operation: { id: string; expiresAt: number }) {
  return applyMcpWorkEditWithReceipt(async () => {
    const result = await recoverMcpWorkEdit(auth, operation.id)
    return result?.change === 'complete-longform' ? result : undefined
  }, async () => {
    await downloadAndCommitLongformCompletionV1(owner.scope, expectedContentHash, {
      authorize(transaction) {
        if (transaction) guardMcpTransaction(auth, transaction)
        return assertWorkspaceCommitAuthority(auth, transaction)
      },
      async prepareEvidence(blob, filename) {
        const backup = { filename, size: blob.size, sha256: await hashMcpFile(blob, auth.signal) }
        return {
          tables: [db.workNoteOperationReceipts],
          record: (work, transaction) => recordMcpWorkEdit(auth, transaction, operation, {
            change: 'complete-longform', workId: owner.scope.workId, status: 'completed', updatedAt: work.updatedAt,
            reviewedContentHash: expectedContentHash, backup,
          }),
        }
      },
    }).catch(error => {
      if (error instanceof LongformCompletionConflict) throw new McpActionError('conflict', error.message)
      throw error
    })
  })
}
