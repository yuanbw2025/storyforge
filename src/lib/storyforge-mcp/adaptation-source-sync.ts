import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie, { type Transaction } from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { AdaptationSourceConflictError, adaptationBriefTransactionTablesV1, inspectAdaptationFreshness, resyncAdaptationSource } from '../adaptation/source-manifest'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { motionDramaSourceResetTablesV1, requireMotionDramaRootsV1, resyncMotionDramaSourceV1 } from '../motion-drama/service'
import type { AdaptationSourceUnit, CreationReleaseV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { readMcpAdaptationRoot } from './adaptation'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Preview = McpToolArguments['storyforge_adaptation_source_sync_preview']
type Sync = McpToolArguments['storyforge_adaptation_source_sync']
type Root = Awaited<ReturnType<typeof readMcpAdaptationRoot>>

const conflict = (message: string | ProjectCopyFragment) => new McpActionError('conflict', message)

function sourceTables() {
  return scopeTransactionTables(...adaptationBriefTransactionTablesV1(), db.creationReleases,
    db.motionDramaProductions, ...motionDramaSourceResetTablesV1(), db.snapshots)
}

function assertOwner(owner: Owner, rows: readonly { id?: number; projectId: number; workId: number }[]) {
  if (rows.some(row => row.id == null || row.projectId !== owner.scope.projectId || row.workId !== owner.scope.workId)) throw mcpUnavailable()
}

async function affectedDraft(owner: Owner, root: Root, transaction: Transaction) {
  const releases = await transaction.table<CreationReleaseV1, number>(db.creationReleases.name).where('workId').equals(owner.scope.workId)
    .filter(release => release.productKind === root.medium).sortBy('version')
  assertOwner(owner, releases)
  const releaseHashes = releases.map(release => release.contentHash)
  if (root.medium !== 'motion-drama') return { productionRevision: null, resetRecords: [], releaseHashes }
  const { production } = await requireMotionDramaRootsV1(owner.scope, false, transaction)
  const resetRecords = await Promise.all(motionDramaSourceResetTablesV1().map(async ({ name }) => {
    const rows = await transaction.table<{ id?: number; projectId: number; workId: number; updatedAt?: number; revision?: number }, number>(name)
      .where('adaptationProjectId').equals(root.id).toArray()
    assertOwner(owner, rows)
    return { table: name, records: rows.map(row => ({ id: row.id, updatedAt: row.updatedAt, revision: row.revision })) }
  }))
  return { productionRevision: production.revision, resetRecords, releaseHashes }
}

async function inspectSync(owner: Owner, args: Preview, transaction: Transaction) {
  const root = await readMcpAdaptationRoot(owner, transaction)
  if (root.revision !== args.adaptationRevision || root.activeSourceManifestHash !== args.manifestHash) {
    throw conflict(new ProjectCopyText('/source_12dc56247cefd289cc30a967', 'Read the current adaptation and frozen source before reviewing synchronization.'))
  }
  const draft = await affectedDraft(owner, root, transaction)
  if (root.medium === 'motion-drama' && args.productionRevision !== undefined && args.productionRevision !== draft.productionRevision) {
    throw conflict(new ProjectCopyText('/source_eff36dc34aac0d5fcc27b0b5', 'Read the current motion-drama production revision before synchronizing.'))
  }
  const current = await inspectAdaptationFreshness(root.id)
  const changes = current.changes.map(({ kind, label }) => ({ kind, label }))
  const state = root.status === 'complete' ? 'complete' : current.status
  const previewHash = state === 'changed' && current.currentSelectionHash
    ? hashCanonicalValueInTransactionV1({ root, selectionHash: current.currentSelectionHash, changes, draft }) : null
  return { root, draft, selectionHash: current.currentSelectionHash, summary: { state, previewHash, changes, medium: root.medium,
    adaptationId: root.id, adaptationRevision: root.revision, sourceWorkId: root.sourceWorkId, manifestVersion: root.activeSourceManifestVersion,
    manifestHash: root.activeSourceManifestHash, productionRevision: draft.productionRevision, releaseHashes: draft.releaseHashes,
    draftReset: draft.resetRecords.filter(entry => entry.records.length > 0).map(entry => ({ table: entry.table, count: entry.records.length })) } }
}

export async function previewMcpAdaptationSync(owner: Owner, args: Preview) {
  await flushPendingEditsV1()
  return db.transaction('r', sourceTables(), transaction => Dexie.waitFor(inspectSync(owner, args, transaction)))
}

export async function prepareMcpAdaptationSync(owner: Owner, args: Sync) {
  const review = await previewMcpAdaptationSync(owner, args)
  if (review.summary.previewHash !== args.previewHash || !review.selectionHash
    || (review.root.medium === 'motion-drama' && args.productionRevision == null)) {
    throw conflict(new ProjectCopyText('/source_4990409a1a30cd8c503f17de', 'Review the changed source preview and its current production revision before synchronizing.'))
  }
  return { ...review, selectionHash: review.selectionHash }
}

export async function recoverMcpAdaptationSync(owner: Owner, operationId: string) {
  const root = await readMcpAdaptationRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const sync = proof?.receipt.adaptationSourceSync
  if (!proof || sync?.adaptationId !== root.id || sync.medium !== root.medium) return undefined
  return { ...sync, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function syncMcpAdaptationSource(owner: Owner, auth: McpAuthorization, args: Sync, operationId: string) {
  const approved = await prepareMcpAdaptationSync(owner, args)
  const { scope } = owner
  const stale = () => conflict(new ProjectCopyText('/source_a754cd2eff6d8b8b3a8bfb22', 'The linked source, draft records or releases changed during author approval.'))
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_ecd17f9688dc6994400d8fb3'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const check = async (transaction: Transaction) => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    const root = await readMcpAdaptationRoot(owner, transaction)
    if (root.revision !== args.adaptationRevision || root.activeSourceManifestHash !== args.manifestHash
      || hashCanonicalValueInTransactionV1(await affectedDraft(owner, root, transaction)) !== hashCanonicalValueInTransactionV1(approved.draft)) throw stale()
  }
  const record = async (transaction: Transaction) => {
    const root = await readMcpAdaptationRoot(owner, transaction)
    const version = root.activeSourceManifestVersion
    if (root.id !== approved.root.id || root.revision !== args.adaptationRevision + 1 || version !== approved.root.activeSourceManifestVersion + 1
      || root.activeSourceManifestHash === approved.root.activeSourceManifestHash || root.sourceWorkId !== approved.root.sourceWorkId) throw stale()
    const units = transaction.table<AdaptationSourceUnit, number>(db.adaptationSourceUnits.name)
    const [priorCount, currentUnits, draft] = await Promise.all([
      units.where('[adaptationProjectId+manifestVersion]').equals([root.id, version - 1]).count(),
      units.where('[adaptationProjectId+manifestVersion]').equals([root.id, version]).sortBy('order'),
      affectedDraft(owner, root, transaction),
    ])
    assertOwner(owner, currentUnits)
    if (!priorCount || !currentUnits.length || draft.resetRecords.some(entry => entry.records.length > 0)
      || hashCanonicalValueInTransactionV1(draft.releaseHashes) !== hashCanonicalValueInTransactionV1(approved.draft.releaseHashes)) throw stale()
    if (root.medium === 'motion-drama') {
      const { production } = await requireMotionDramaRootsV1(scope, false, transaction)
      if (production.phase !== 'source' || production.revision !== args.productionRevision! + 1 || production.activeSeriesBibleVersion !== null) throw stale()
    }
    const resetDraftRecords = approved.summary.draftReset.reduce((count, table) => count + table.count, 0)
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: currentUnits.length + resetDraftRecords + 1, changeCount: 1,
      postStateHash: hashCanonicalValueInTransactionV1({ root, currentUnits, draft }), adaptationSourceSync: { adaptationId: root.id,
        adaptationRevision: root.revision, medium: root.medium, manifestVersion: version, manifestHash: root.activeSourceManifestHash,
        sourceCoverage: root.sourceCoverage, unitCount: currentUnits.length, productionRevision: draft.productionRevision, resetDraftRecords, releaseHashes: draft.releaseHashes },
    }, transaction)
  }
  const before = (transaction: Transaction) => Dexie.waitFor(check(transaction))
  const after = (transaction: Transaction) => Dexie.waitFor(record(transaction))
  try {
    if (approved.root.medium === 'motion-drama') {
      await resyncMotionDramaSourceV1({ scope, expectedSelectionHash: approved.selectionHash,
        expectedAdaptationRevision: args.adaptationRevision, expectedProductionRevision: args.productionRevision!,
        commitTables: sourceTables(), assertBeforeChange: before, assertCommitAuthority: after })
    } else {
      await resyncAdaptationSource({ adaptationProjectId: approved.root.id, expectedRevision: args.adaptationRevision,
        expectedSelectionHash: approved.selectionHash, additionalTransactionTables: sourceTables(),
        beforeSourceCommit: (_context, transaction) => before(transaction), assertCommitAuthority: (_next, transaction) => after(transaction) })
    }
  } catch (error) {
    if (error instanceof AdaptationSourceConflictError) throw stale()
    throw error
  }
  const outcome = await recoverMcpAdaptationSync(owner, operationId)
  if (!outcome || outcome.snapshotId !== snapshotId) throw new ProjectCopyError('/source_a9a3a7284692f4cc75f0a833', 'The native source synchronization receipt could not be verified.')
  return outcome
}
