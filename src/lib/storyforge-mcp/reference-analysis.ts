import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useReferenceStore } from '../../stores/reference'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { activateReferenceAnalysisRun, diffReferenceAnalysisChunks, getReferenceAnalysisRunChunks,
  listReferenceAnalysisRuns } from '../reference-analysis/lifecycle'
import type { ReferenceAnalysisRun } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, scopeTransactionTables } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type Version = McpToolArguments['storyforge_document_reference_analysis_get']
type Revision = McpToolArguments['storyforge_document_reference_analysis_read']
const pageSize = 25

const changed = () => new McpActionError('conflict', 'The native bookshelf analysis changed. Inspect the current version again.')

async function readReference(owner: Owner, referenceId: number) {
  assertMcpOriginalAppendOwner(owner)
  const reference = await db.references.get(referenceId)
  if (!reference?.id || !await assertRecordInScope(owner.scope, 'references', reference, { owner: 'work' })) throw mcpUnavailable()
  return reference
}

function describe(run: ReferenceAnalysisRun) {
  return { runId: run.id, version: run.version, depth: run.depth, status: run.status, progress: run.progress,
    sourceKind: run.sourceKind, usageScope: run.usageScope, rightsConfirmed: run.rightsConfirmed,
    completedChunks: run.completedChunks, expectedChunks: run.expectedChunks, updatedAt: run.updatedAt }
}

export async function listMcpReferenceAnalyses(owner: Owner, { referenceId, offset = 0 }: McpToolArguments['storyforge_document_reference_analysis_list']) {
  await readReference(owner, referenceId)
  const versions = await listReferenceAnalysisRuns(referenceId)
  return { referenceId, activeRunId: versions.find(run => run.status === 'active')?.id ?? null,
    versions: versions.slice(offset, offset + pageSize).map(describe), nextOffset: offset + pageSize < versions.length ? offset + pageSize : null }
}

const reportTables = () => scopeTransactionTables(db.references, db.referenceAnalysisRuns, db.referenceChunkAnalysis)

async function readReport(owner: Owner, { referenceId, runId }: Version) {
  const reference = await readReference(owner, referenceId)
  const versions = await listReferenceAnalysisRuns(referenceId)
  const run = versions.find(item => item.id === runId)
  if (!run) throw mcpUnavailable()
  const activeVersions = versions.filter(item => item.status === 'active')
  const active = activeVersions[0]
  const chunks = await getReferenceAnalysisRunChunks(referenceId, runId)
  const activeChunks = active?.id && active.id !== runId ? await getReferenceAnalysisRunChunks(referenceId, active.id) : []
  const report = { run, chunks }
  const reportRevision = await Dexie.waitFor(hashCanonicalValue(report))
  const activationRevision = await Dexie.waitFor(hashCanonicalValue({ reportRevision, reference, activeVersions, activeChunks }))
  return { reference, report, activeVersionCount: activeVersions.length, view: { referenceId, ...describe(run), activeRunId: active?.id ?? null, reportRevision,
    activationRevision, diff: run.status === 'ready' ? diffReferenceAnalysisChunks(activeChunks, chunks) : undefined } }
}

export async function getMcpReferenceAnalysis(owner: Owner, input: Version) {
  return db.transaction('r', reportTables(), async () => (await readReport(owner, input)).view)
}

async function checkRevision(owner: Owner, input: Revision, action: 'read' | 'activate') {
  const { reference, report, view, activeVersionCount } = await readReport(owner, input)
  if (input.expectedRevision !== (action === 'read' ? view.reportRevision : view.activationRevision)) throw changed()
  if (action === 'activate' && !['ready', 'superseded'].includes(report.run.status)) {
    throw new McpActionError('conflict', 'Only a completed inactive analysis can be activated.')
  }
  return { report, review: { action, title: reference.title, ...view, activeVersionCount, summary: report.run.analysisSummary } }
}

export type McpReferenceAnalysisReview = Awaited<ReturnType<typeof checkRevision>>['review']

export async function previewMcpReferenceAnalysis(owner: Owner, input: Revision, action: 'read' | 'activate') {
  return db.transaction('r', reportTables(), async () => (await checkRevision(owner, input, action)).review)
}

export async function discloseMcpReferenceAnalysis(owner: Owner, auth: McpAuthorization, input: Revision) {
  return db.transaction('r', reportTables(), async transaction => {
    await assertWorkspaceCommitAuthority(auth, transaction)
    const { report } = await checkRevision(owner, input, 'read')
    await assertWorkspaceCommitAuthority(auth, transaction)
    return new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
  })
}

export async function recoverMcpReferenceActivation(owner: Owner, operationId: string) {
  assertMcpOriginalAppendOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (proof?.receipt.referenceAnalysisActivation) {
    return { ...proof.receipt.referenceAnalysisActivation, status: 'active', snapshotId: proof.snapshotId,
      postStateHash: proof.receipt.postStateHash }
  }
}

export async function commitMcpReferenceActivation(owner: Owner, auth: McpAuthorization, input: Revision, operationId: string) {
  const review = await previewMcpReferenceAnalysis(owner, input, 'activate')
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, '激活参考资料分析前', 'manual',
    owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })

  await activateReferenceAnalysisRun(input.runId, {
    transactionTables: [db.referenceChunkAnalysis, db.snapshots],
    assertCurrent: async transaction => {
      await assertWorkspaceCommitAuthority(auth, transaction)
      await checkRevision(owner, input, 'activate')
    },
    record: async (saved, reference, transaction) => {
      const postStateHash = await Dexie.waitFor(hashCanonicalValue({ saved, reference }))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 2 + review.activeVersionCount,
        changeCount: 1, postStateHash, referenceAnalysisActivation: { referenceId: input.referenceId, runId: input.runId,
          version: saved.version, previousRunId: review.activeRunId } }, transaction)
    },
  })

  const result = await recoverMcpReferenceActivation(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new Error('The native bookshelf activation receipt could not be verified.')
  await useReferenceStore.getState().loadAll(owner.scope).catch(() => undefined)
  return result
}
