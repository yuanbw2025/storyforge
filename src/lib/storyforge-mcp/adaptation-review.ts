import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { updateComicReviewIssueStatusV1 } from '../comic/production'
import { db } from '../db/schema'
import { readScreenplayAuthorDraft, saveScreenplayAuthorDraft } from '../screenplay/author-drafts'
import { updateScreenplayReviewIssueStatusV1 } from '../screenplay/production'
import type { ComicReviewIssueV1, ScreenplayReviewIssueV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { readMcpAdaptationRoot } from './adaptation'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Issue = (ComicReviewIssueV1 | ScreenplayReviewIssueV1) & { id: number }
type IssueReference = { adaptationRevision: number; manifestHash: string; issueId: number; issueHash: string }
type Dismiss = IssueReference & { reason?: string }

function issueTables() {
  return scopeTransactionTables(db.adaptationProjects, db.screenplayReviewIssues, db.comicReviewIssues, db.agentConversations, db.agentEvents, db.snapshots)
}

function reasonKey(issue: Issue) {
  return `issue:${issue.stableKey}:dismissal`
}

async function readIssue(owner: Owner, input: IssueReference, transaction: Transaction) {
  const root = await readMcpAdaptationRoot(owner, transaction)
  if (root.medium !== 'comic' && root.medium !== 'screenplay') throw mcpUnavailable()
  if (root.revision !== input.adaptationRevision || root.activeSourceManifestHash !== input.manifestHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_5f32c579016de40790d8ea6c', 'Read the current production state before reviewing this finding.'))
  }
  const table = transaction.table<ComicReviewIssueV1 | ScreenplayReviewIssueV1, number>(
    root.medium === 'comic' ? db.comicReviewIssues.name : db.screenplayReviewIssues.name)
  const found = await table.get(input.issueId)
  if (found?.id == null || found.projectId !== owner.scope.projectId || found.workId !== owner.scope.workId
    || found.adaptationProjectId !== root.id || found.manifestVersion !== root.activeSourceManifestVersion) throw mcpUnavailable()
  const issue = { ...found, id: found.id }
  const issueHash = hashCanonicalValueInTransactionV1(issue)
  if (issueHash !== input.issueHash) throw new McpActionError('conflict', new ProjectCopyText('/source_e0ba6f72b2402767fcb4287d', 'The finding changed. Read its current reference from the production status.'))
  const authorReason = root.medium === 'screenplay' ? await readScreenplayAuthorDraft(owner.scope, reasonKey(issue), transaction) : null
  const evidence = { adaptationId: root.id, adaptationRevision: root.revision, manifestHash: input.manifestHash,
    medium: root.medium, issueHash, issue, authorReason }
  return { root, evidence, reviewHash: hashCanonicalValueInTransactionV1(evidence) }
}

function checkDismissal(current: Awaited<ReturnType<typeof readIssue>>, input: Dismiss) {
  if (current.root.status === 'complete' || current.evidence.issue.status !== 'open') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_7fd45de1996bdbfe5f8ef284', 'Only an open finding in an editable production draft can be dismissed.'))
  }
  if (current.root.medium === 'comic' && input.reason !== undefined) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_2ab64be883e4c756c6936cca', 'Dismiss this comic finding using its native issue reference.'))
  }
  if (current.root.medium === 'screenplay' && !input.reason?.trim()) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_4b856bb6db38227dbd59e879', 'Enter the reason the screenplay author keeps the current scene.'))
  }
}

export async function prepareMcpAdaptationIssue(owner: Owner, input: Dismiss, dismiss = false) {
  await flushPendingEditsV1()
  const current = await db.transaction('r', issueTables(), transaction => Dexie.waitFor(readIssue(owner, input, transaction)))
  if (dismiss) checkDismissal(current, input)
  return current
}

export async function recoverMcpAdaptationDismissal(owner: Owner, operationId: string) {
  const root = await readMcpAdaptationRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const saved = proof?.receipt.adaptationDismissal
  if (!proof || saved?.adaptationId !== root.id || saved.medium !== root.medium) return undefined
  return { ...saved, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function dismissMcpAdaptationIssue(owner: Owner, auth: McpAuthorization, input: Dismiss, reviewHash: string, operationId: string) {
  const stale = () => new McpActionError('conflict', new ProjectCopyText('/source_2b742e04c7886551f9920d99', 'The native review finding or its author reason changed during approval.'))
  if ((await prepareMcpAdaptationIssue(owner, input, true)).reviewHash !== reviewHash) throw stale()
  const { scope, project } = owner
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_99ccc7f1d28a3f79b091c0fe'), 'manual', project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await db.transaction('rw', issueTables(), async transaction => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    const current = await Dexie.waitFor(readIssue(owner, input, transaction))
    if (current.reviewHash !== reviewHash) throw stale()
    checkDismissal(current, input)
    const issue = current.evidence.issue
    const { medium } = current.evidence
    if (medium === 'screenplay' && current.evidence.authorReason !== input.reason) {
      await Dexie.waitFor(saveScreenplayAuthorDraft(scope, reasonKey(issue), input.reason!, transaction))
    }
    const update = medium === 'comic' ? updateComicReviewIssueStatusV1 : updateScreenplayReviewIssueStatusV1
    const updated = await Dexie.waitFor<ScreenplayReviewIssueV1 | ComicReviewIssueV1>(update({ scope, issueId: issue.id, status: 'dismissed' }, transaction))
    const actual = await Dexie.waitFor(readIssue(owner, { ...input, issueHash: hashCanonicalValueInTransactionV1(updated) }, transaction))
    if (actual.evidence.issue.status !== 'dismissed' || actual.evidence.authorReason !== (input.reason ?? null)) {
      throw new ProjectCopyError('/source_2c94354998ec3ad1370cca80', 'The native finding and author dismissal could not be verified.')
    }
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1,
      postStateHash: actual.reviewHash, adaptationDismissal: { adaptationId: current.root.id, medium, issueId: issue.id,
        issueKey: issue.stableKey, issueHash: actual.evidence.issueHash, status: 'dismissed',
        reasonHash: input.reason === undefined ? null : hashCanonicalValueInTransactionV1({ reason: input.reason }) },
    }, transaction)
  })
  const result = await recoverMcpAdaptationDismissal(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_52958bda0eee6de1d6d20f39', 'The native review dismissal receipt could not be verified.')
  return result
}
