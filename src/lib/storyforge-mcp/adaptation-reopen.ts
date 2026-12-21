import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { useBackupStore } from '../../stores/backup'
import { reopenAdaptationProductionV1 } from '../adaptation/completion'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { listComicReleasesV1 } from '../comic/release'
import { db } from '../db/schema'
import { listScreenplayReleasesV1 } from '../screenplay/release'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { readMcpAdaptationRoot } from './adaptation'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution

async function readNativeReleaseHistory(owner: Owner, medium: 'comic' | 'screenplay') {
  const list = medium === 'comic' ? listComicReleasesV1 : listScreenplayReleasesV1
  const releases = await list(owner.scope)
  if (releases.some(row => row.id == null || row.projectId !== owner.scope.projectId || row.worldId !== owner.scope.worldId)) throw mcpUnavailable()
  return { historyHash: hashCanonicalValueInTransactionV1(releases), releases: releases.map(row => ({ releaseId: row.id!,
    version: row.version, label: row.label, releaseHash: row.contentHash })) }
}

export async function prepareMcpAdaptationReopen(owner: Owner, adaptationRevision: number) {
  const root = await readMcpAdaptationRoot(owner)
  if (root.medium !== 'comic' && root.medium !== 'screenplay') throw mcpUnavailable()
  if (root.status !== 'complete' || root.revision !== adaptationRevision) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_929d9c8e24aa236a024702dc', 'Read the current completed screenplay or comic before reopening review.'))
  }
  const { releases, historyHash } = await readNativeReleaseHistory(owner, root.medium)
  const reviewHash = hashCanonicalValueInTransactionV1({ root, historyHash })
  return { root, historyHash, releases, reviewHash }
}

export async function recoverMcpAdaptationReopen(owner: Owner, operationId: string) {
  const root = await readMcpAdaptationRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const saved = proof?.receipt.adaptationReopen
  if (!proof || saved?.adaptationId !== root.id) return undefined
  return { ...saved, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function reopenMcpAdaptation(owner: Owner, auth: McpAuthorization, adaptationRevision: number, reviewHash: string, operationId: string) {
  const stale = () => new McpActionError('conflict', new ProjectCopyText('/source_11575cfa39dbf85073a0d491', 'The completed adaptation or its release history changed during author review.'))
  if ((await prepareMcpAdaptationReopen(owner, adaptationRevision)).reviewHash !== reviewHash) throw stale()
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_8c9def95dfc34bdefef14dd7'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await db.transaction('rw', scopeTransactionTables(db.adaptationProjects, db.creationReleases, db.snapshots), async transaction => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    const preview = await prepareMcpAdaptationReopen(owner, adaptationRevision)
    if (preview.reviewHash !== reviewHash) throw stale()
    await reopenAdaptationProductionV1({ scope: owner.scope, expectedRevision: adaptationRevision })
    const [actual, work, history] = await Promise.all([readMcpAdaptationRoot(owner), db.works.get(owner.scope.workId),
      readNativeReleaseHistory(owner, preview.root.medium)])
    if (actual.id !== preview.root.id || actual.status !== 'review' || actual.revision !== adaptationRevision + 1
      || work?.status !== 'ongoing' || history.historyHash !== preview.historyHash) throw new ProjectCopyError('/source_7d0efe571ab689e289596caf', 'The reopened draft and its published versions could not be verified.')
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 2, changeCount: 1,
      postStateHash: hashCanonicalValueInTransactionV1({ actual, work, releases: history.historyHash }), adaptationReopen: {
        adaptationId: actual.id, adaptationRevision: actual.revision, state: actual.status, workStatus: work.status, releases: history.releases,
      } }, transaction)
  })
  const result = await recoverMcpAdaptationReopen(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_fb6b80483b14bc500a2f0bd5', 'The native adaptation reopen receipt could not be verified.')
  return result
}
