import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie, { type Transaction } from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import { inspectMotionDramaQualityV1 } from '../motion-drama/quality'
import { readMotionDramaDraftV1, requireMotionDramaRootsV1, updateMotionDramaReviewIssueStatusV1 } from '../motion-drama/service'
import type { MotionDramaReviewIssueV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpMotionRevision } from './motion'

type Owner = WorkspaceOwnershipResolution
type Report = McpToolArguments['storyforge_motion_quality_report']
type Decide = McpToolArguments['storyforge_motion_review_decide']

export async function readMcpMotionQuality(owner: Owner, args: Report) {
  const { scope } = owner
  const native = await readMotionDramaDraftV1(scope)
  assertMcpMotionRevision(native, args)
  const report = await inspectMotionDramaQualityV1({ scope, episodeNumber: args.episodeNumber })
  assertMcpMotionRevision(await requireMotionDramaRootsV1(scope), args)
  const issues = native.reviewIssues.filter(issue => issue.episodeNumber === args.episodeNumber)
  if (issues.some(issue => issue.workId !== scope.workId || issue.projectId !== scope.projectId)) throw mcpUnavailable()
  const value = { report, issues, adaptationRevision: native.adaptation.revision, productionRevision: native.production.revision,
    manifestHash: native.adaptation.activeSourceManifestHash }
  return { ...value, reportHash: hashCanonicalValueInTransactionV1(value) }
}

function reviewTables() {
  return scopeTransactionTables(db.adaptationProjects, db.motionDramaProductions, db.motionDramaReviewIssues, db.snapshots)
}

async function readMcpMotionIssue(owner: Owner, args: Decide, transaction: Transaction) {
  const roots = await requireMotionDramaRootsV1(owner.scope, false, transaction)
  assertMcpMotionRevision(roots, args)
  const issue = await transaction.table<MotionDramaReviewIssueV1, number>(db.motionDramaReviewIssues.name).get(args.issueId)
  if (!issue || issue.adaptationProjectId !== roots.adaptation.id || issue.projectId !== owner.scope.projectId
    || issue.workId !== owner.scope.workId || issue.episodeNumber !== args.episodeNumber) throw mcpUnavailable()
  return { roots, issue }
}

async function inspectDecision(owner: Owner, args: Decide, transaction: Transaction) {
  const { issue } = await readMcpMotionIssue(owner, args, transaction)
  if (issue.status !== 'open') throw new McpActionError('conflict', new ProjectCopyText('/source_b435651928246f12b1ce8c79', 'This native motion-drama issue is already closed.'))
  return { issue, hash: hashCanonicalValueInTransactionV1({ issue, args }) }
}

export async function prepareMcpMotionReviewDecision(owner: Owner, args: Decide) {
  return db.transaction('r', reviewTables(), transaction => Dexie.waitFor(inspectDecision(owner, args, transaction)))
}

export async function recoverMcpMotionReviewDecision(owner: Owner, operationId: string) {
  const roots = await requireMotionDramaRootsV1(owner.scope)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const review = proof?.receipt.motionDramaReview
  if (!proof || review?.productionId !== roots.production.id || review.adaptationId !== roots.adaptation.id) return undefined
  return { ...review, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function decideMcpMotionReview(owner: Owner, auth: McpAuthorization, args: Decide, operationId: string, approvedHash: string) {
  const stale = () => new McpActionError('conflict', new ProjectCopyText('/source_68c431347e1a2b456d610e22', 'The native motion-drama issue or production changed during approval.'))
  if ((await prepareMcpMotionReviewDecision(owner, args)).hash !== approvedHash) throw stale()
  const { scope } = owner
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_d40fd679fe0b68426459fb68'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const inspect = async (transaction: Transaction) => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    if ((await inspectDecision(owner, args, transaction)).hash !== approvedHash) throw stale()
  }
  const confirm = async (transaction: Transaction) => {
    const productionRevision = args.productionRevision + 1
    const { issue, roots } = await readMcpMotionIssue(owner, { ...args, productionRevision }, transaction)
    if (issue.status !== args.status) throw stale()
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1,
      postStateHash: hashCanonicalValueInTransactionV1(issue), motionDramaReview: { productionId: roots.production.id,
        adaptationId: roots.adaptation.id, productionRevision, episodeNumber: issue.episodeNumber,
        issueId: args.issueId, issueKey: issue.stableKey, status: issue.status },
    }, transaction)
  }
  await updateMotionDramaReviewIssueStatusV1({ scope, issueId: args.issueId, status: args.status, expectedProductionRevision: args.productionRevision,
    commitTables: reviewTables(), assertBeforeChange: transaction => Dexie.waitFor(inspect(transaction)),
    assertCommitAuthority: transaction => Dexie.waitFor(confirm(transaction)) })
  const saved = await recoverMcpMotionReviewDecision(owner, operationId)
  if (!saved || saved.snapshotId !== snapshotId) throw new ProjectCopyError('/source_906df497a16e5fda8e2fe0cb', 'The native motion-drama review decision could not be verified.')
  return saved
}
