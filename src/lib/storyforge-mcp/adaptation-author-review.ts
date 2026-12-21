import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie, { type Transaction } from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { adaptationBriefTransactionTablesV1, inspectAdaptationFreshness } from '../adaptation/source-manifest'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { comicPanelDraftKeyV1, readComicAuthorDraft } from '../comic/authoring'
import { adoptComicReviewIssuesV1 } from '../comic/production'
import { db } from '../db/schema'
import { portableScreenplaySceneDraftV1, readScreenplayAuthorDraft, screenplaySceneDraftKeyV1 } from '../screenplay/author-drafts'
import { adoptScreenplayReviewIssuesV1 } from '../screenplay/production'
import type { AgentRunRecord, ComicPage, ComicPanel, ComicReviewIssueV1, ScreenplayReviewIssueV1, ScreenplayScene } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { readMcpAdaptationRoot } from './adaptation'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Input = McpToolArguments['storyforge_adaptation_author_review']
type Root = Awaited<ReturnType<typeof readMcpAdaptationRoot>>

const conflict = (message: string | ProjectCopyFragment) => new McpActionError('conflict', message)

function reviewTables() {
  return scopeTransactionTables(...adaptationBriefTransactionTablesV1(), db.agentRuns, db.agentEvents, db.agentConversations,
    db.screenplayScenes, db.screenplayReviewIssues, db.comicPages, db.comicPanels, db.comicReviewIssues,
    db.comicVisualSubjects, db.comicMediaAssets, db.snapshots)
}

function checkOwner(owner: Owner, row: { id?: number; projectId: number; workId: number }) {
  if (row.id == null || row.projectId !== owner.scope.projectId || row.workId !== owner.scope.workId) throw mcpUnavailable()
}

async function readTarget(owner: Owner, root: Root, target: Input['target'], transaction: Transaction) {
  const key = [root.id, root.activeSourceManifestVersion]
  if (target.kind !== root.medium) throw mcpUnavailable()
  if (target.kind === 'screenplay') {
    const scene = await transaction.table<ScreenplayScene, number>(db.screenplayScenes.name).get(target.sceneId)
    if (!scene || scene.adaptationProjectId !== root.id) throw mcpUnavailable()
    checkOwner(owner, scene)
    const issues = await transaction.table<ScreenplayReviewIssueV1, number>(db.screenplayReviewIssues.name)
      .where('[adaptationProjectId+manifestVersion]').equals(key).filter(row => row.sceneKey === scene.stableKey && row.category === target.category).sortBy('id')
    for (const issue of issues) checkOwner(owner, issue)
    return { medium: 'screenplay' as const, category: target.category, target: scene, issues,
      replaceableIssueIds: issues.filter(issue => issue.status === 'open').map(issue => issue.id!) }
  }
  const page = await transaction.table<ComicPage, number>(db.comicPages.name).get(target.pageId)
  if (!page || page.adaptationProjectId !== root.id) throw mcpUnavailable()
  checkOwner(owner, page)
  const panels = await transaction.table<ComicPanel, number>(db.comicPanels.name).where('pageId').equals(page.id!).sortBy('order')
  const issues = await transaction.table<ComicReviewIssueV1, number>(db.comicReviewIssues.name)
    .where('[adaptationProjectId+manifestVersion]').equals(key).filter(row => row.pageKey === page.stableKey
      && ['narrative', 'reading-order', 'lettering'].includes(row.category)).sortBy('id')
  for (const row of [...panels, ...issues]) checkOwner(owner, row)
  return { medium: 'comic' as const, category: 'page' as const, target: page, panels, issues, replaceableIssueIds: issues.map(issue => issue.id!) }
}

function checkDraft(saved: string | null, official: unknown) {
  if (saved === null) return
  try {
    if (canonicalStringify(JSON.parse(saved)) === canonicalStringify(official)) return
  } catch { /* Native draft remains available for its author. */ }
  throw conflict(new ProjectCopyText('/source_96e1aad5f608c6b9dd1efb12', 'Save the current author draft in StoryForge before confirming its review.'))
}

async function prepareReview(owner: Owner, input: Input, transaction: Transaction) {
  const root = await readMcpAdaptationRoot(owner, transaction)
  if (root.revision !== input.adaptationRevision || root.activeSourceManifestHash !== input.manifestHash || root.status === 'complete') {
    throw conflict(new ProjectCopyText('/source_09576e555362968e305e1389', 'Read the current editable adaptation revision before confirming its review.'))
  }
  const activeTasks = await transaction.table<AgentRunRecord, number>(db.agentRuns.name).where('workId').equals(root.workId)
    .filter(run => run.projectId === root.projectId && ['running', 'awaiting_confirmation', 'verifying'].includes(run.status)
      && run.contractJson.includes(`${root.medium}-professional:`)).count()
  if (activeTasks) throw conflict(new ProjectCopyText('/source_1a285b98da3a400ca553bbbf', 'Complete the active production candidate before confirming a manual review.'))
  const target = input.target
  const review = await readTarget(owner, root, target, transaction)
  if (review.target.revision !== target.revision) throw conflict(new ProjectCopyText('/source_240828113bc93d78c10894cb', 'The selected scene or page revision changed before review.'))
  if (review.medium === 'screenplay') {
    const saved = await readScreenplayAuthorDraft(owner.scope, screenplaySceneDraftKeyV1(review.target), transaction)
    checkDraft(saved, portableScreenplaySceneDraftV1(review.target))
  } else {
    if (target.kind !== 'comic') throw mcpUnavailable()
    const expected = new Map(target.panels.map(panel => [panel.panelId, panel.revision]))
    if (!review.panels.length || target.panels.length !== review.panels.length || expected.size !== review.panels.length
      || review.panels.some(panel => expected.get(panel.id!) !== panel.revision)) {
      throw conflict(new ProjectCopyText('/source_e2fa97b1a581275976945620', 'Read and supply the exact current revision of every panel on the comic page.'))
    }
    for (const panel of review.panels) {
      checkDraft(await readComicAuthorDraft(owner.scope, comicPanelDraftKeyV1(panel), transaction), panel)
    }
  }
  return { root, review, reviewHash: hashCanonicalValueInTransactionV1({ revision: root.revision, manifestHash: root.activeSourceManifestHash, review }) }
}

export async function prepareMcpAdaptationAuthorReview(owner: Owner, input: Input) {
  await flushPendingEditsV1()
  return db.transaction('r', reviewTables(), transaction => Dexie.waitFor(prepareReview(owner, input, transaction)))
}

export async function recoverMcpAdaptationAuthorReview(owner: Owner, operationId: string) {
  const root = await readMcpAdaptationRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const saved = proof?.receipt.adaptationAuthorReview
  if (!proof || saved?.adaptationId !== root.id || saved.medium !== root.medium) return undefined
  return { ...saved, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function confirmMcpAdaptationAuthorReview(owner: Owner, auth: McpAuthorization, input: Input, reviewHash: string, operationId: string) {
  const stale = () => conflict(new ProjectCopyText('/source_5bd5ed97d7bc7422ef7b425e', 'The selected native review data changed during author approval.'))
  const before = await prepareMcpAdaptationAuthorReview(owner, input)
  if (before.reviewHash !== reviewHash) throw stale()
  const { scope } = owner
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_d5352fe87414a593a6d90ffa'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const beforeChange = async (transaction: Transaction) => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    if ((await prepareReview(owner, input, transaction)).reviewHash !== reviewHash
      || (await inspectAdaptationFreshness(before.root.id)).status !== 'unchanged') throw stale()
  }
  const saveReceipt = async (transaction: Transaction) => {
    const root = await readMcpAdaptationRoot(owner, transaction)
    if (root.id !== before.root.id || root.revision !== before.root.revision + 1 || root.status !== 'review'
      || root.activeSourceManifestHash !== input.manifestHash) throw stale()
    const actual = await readTarget(owner, root, input.target, transaction)
    if (actual.replaceableIssueIds.length) throw new ProjectCopyError('/source_cfbf505e0ebf400749ab80d4', 'The native issue review could not be verified.')
    const reviewedPanels = actual.medium === 'comic' ? actual.panels.map(panel => ({ panelId: panel.id!, revision: panel.revision })) : []
    const confirmed = actual.medium === 'comic' ? actual.target.revision === before.review.target.revision + 1 && actual.target.status === 'reviewed'
      && actual.panels.every(panel => panel.narrativeReviewRevision === panel.revision) : actual.target.revision === before.review.target.revision
      && (actual.category === 'grounding' ? actual.target.groundingReviewRevision : actual.target.dramaturgyReviewRevision) === actual.target.revision
    if (!confirmed) throw new ProjectCopyError('/source_b4575306a4a53fd7fd0a4fbb', 'The native author review revision could not be verified.')
    const removedIssueIds = before.review.replaceableIssueIds
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 2 + reviewedPanels.length + removedIssueIds.length,
      changeCount: 1, postStateHash: hashCanonicalValueInTransactionV1({ root, actual }),
      adaptationAuthorReview: { adaptationId: root.id, adaptationRevision: root.revision, medium: actual.medium, category: actual.category,
        targetId: actual.target.id!, targetKey: actual.target.stableKey, targetRevision: actual.target.revision, reviewedPanels, removedIssueIds },
    }, transaction)
  }
  const commit = { scope, expectedAdaptationRevision: before.root.revision, sourceManifestVersion: before.root.activeSourceManifestVersion,
    commitTables: reviewTables(), assertBeforeChange: (transaction: Transaction) => Dexie.waitFor(beforeChange(transaction)),
    assertCommitAuthority: (transaction: Transaction) => Dexie.waitFor(saveReceipt(transaction)) }
  const { review } = before
  if (review.medium === 'screenplay') {
    await adoptScreenplayReviewIssuesV1({ ...commit, category: review.category, targetSceneKeys: [review.target.stableKey],
      expectedSceneRevisions: { [review.target.stableKey]: review.target.revision }, candidates: [] })
  } else {
    await adoptComicReviewIssuesV1({ ...commit, reviewKind: 'page', targetPageKeys: [review.target.stableKey],
      expectedPanelRevisions: Object.fromEntries(review.panels.map(panel => [panel.stableKey, panel.revision])), candidates: [] })
  }
  const result = await recoverMcpAdaptationAuthorReview(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_cc2ba44fd958403d8fa21561', 'The native author review receipt could not be verified.')
  return result
}
