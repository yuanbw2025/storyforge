import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useReferenceStore } from '../../stores/reference'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import { activateReferenceAnalysisRun, createReferenceAnalysisRun, diffReferenceAnalysisChunks, getReferenceAnalysisRunChunks,
  listReferenceAnalysisRuns, readReferenceAnalysisChunkPlanV1, readReferenceAnalysisWaitingRequestV1 } from '../reference-analysis/lifecycle'
import { getActiveRefAnalysisRunId, runRefAnalysis } from '../reference-analysis/pipeline'
import { planReferenceUploadSourceV1 } from '../reference-analysis/upload-source'
import type { Reference, ReferenceAnalysisRun } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, scopeTransactionTables } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, captureMcpModel, hashMcpModelConfig } from './model'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Version = McpToolArguments['storyforge_document_reference_analysis_get']
type Revision = McpToolArguments['storyforge_document_reference_analysis_read']
type Prepare = McpToolArguments['storyforge_document_reference_analysis_prepare']
const pageSize = 25

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_f1726455cc93b555edf5d52d', 'The native bookshelf analysis changed. Inspect the current version again.'))

async function readReference(owner: Owner, referenceId: number, transaction?: Transaction) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const table = transaction?.table<Reference, number>(db.references.name) ?? db.references
  const reference = await table.get(referenceId)
  if (!reference?.id || !await assertRecordInScope(owner.scope, 'references', reference, { owner: 'work' })) throw mcpUnavailable()
  return reference
}

export { readReference as readMcpReference }

function describe(run: ReferenceAnalysisRun) {
  return { runId: run.id, version: run.version, depth: run.depth, status: run.status, progress: run.progress,
    sourceKind: run.sourceKind, usageScope: run.usageScope, rightsConfirmed: run.rightsConfirmed,
    completedChunks: run.completedChunks, expectedChunks: run.expectedChunks, updatedAt: run.updatedAt }
}

export async function listMcpReferenceAnalyses(owner: Owner, { referenceId, offset = 0 }: McpToolArguments['storyforge_document_reference_analysis_list']) {
  const reference = await readReference(owner, referenceId)
  const versions = await listReferenceAnalysisRuns(referenceId)
  return { referenceId, referenceUpdatedAt: reference.updatedAt, activeRunId: versions.find(run => run.status === 'active')?.id ?? null,
    versions: versions.slice(offset, offset + pageSize).map(describe), nextOffset: offset + pageSize < versions.length ? offset + pageSize : null }
}

const reportTables = () => scopeTransactionTables(db.references, db.referenceAnalysisRuns, db.referenceChunkAnalysis)

async function readReport(owner: Owner, { referenceId, runId }: Version, transaction: Transaction) {
  const reference = await readReference(owner, referenceId, transaction)
  const versions = await listReferenceAnalysisRuns(referenceId, transaction)
  const run = versions.find(item => item.id === runId)
  if (!run) throw mcpUnavailable()
  const activeVersions = versions.filter(item => item.status === 'active')
  const active = activeVersions[0]
  const chunks = await getReferenceAnalysisRunChunks(referenceId, runId, transaction)
  const activeChunks = active?.id && active.id !== runId ? await getReferenceAnalysisRunChunks(referenceId, active.id, transaction) : []
  const report = { run, chunks }
  const reportRevision = hashCanonicalValueInTransactionV1(report)
  const activationRevision = hashCanonicalValueInTransactionV1({ reportRevision, reference, activeVersions, activeChunks })
  return { reference, report, activeVersionCount: activeVersions.length, view: { referenceId, ...describe(run), activeRunId: active?.id ?? null, reportRevision,
    activationRevision, diff: run.status === 'ready' ? diffReferenceAnalysisChunks(activeChunks, chunks) : undefined } }
}

export async function getMcpReferenceAnalysis(owner: Owner, input: Version) {
  const { view, report } = await db.transaction('r', reportTables(), transaction => readReport(owner, input, transaction))
  if (view.status !== 'cancelled' && view.status !== 'failed') return view
  const pendingProviderRequest = await readReferenceAnalysisWaitingRequestV1(owner.scope, input.runId, report.run.fileHash)
  return pendingProviderRequest ? { ...view, pendingProviderRequest } : view
}

async function checkRevision(owner: Owner, input: Revision, action: 'read' | 'activate' | 'resume', transaction: Transaction) {
  const { reference, report, view, activeVersionCount } = await readReport(owner, input, transaction)
  if (input.expectedRevision !== (action === 'activate' ? view.activationRevision : view.reportRevision)) throw changed()
  if (action === 'activate' && !['ready', 'superseded'].includes(report.run.status)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_f5a173df62bb48defea7d4bc', 'Only a completed inactive analysis can be activated.'))
  }
  if (action === 'resume' && !['analyzing', 'failed', 'cancelled'].includes(report.run.status)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_7e85dc4f32ad9f7c2e565ba0', 'This analysis version has already finished.'))
  }
  return { report, review: { action, title: reference.title, ...view, activeVersionCount, summary: report.run.analysisSummary } }
}

export type McpReferenceAnalysisReview = Awaited<ReturnType<typeof checkRevision>>['review']

export async function previewMcpReferenceAnalysis(owner: Owner, input: Revision, action: 'read' | 'activate' | 'resume') {
  return db.transaction('r', reportTables(), async transaction => (await checkRevision(owner, input, action, transaction)).review)
}

export async function previewMcpReferenceSource(owner: Owner, input: Prepare) {
  const reference = await readReference(owner, input.referenceId)
  if (reference.updatedAt !== input.expectedUpdatedAt) throw changed()
  const { depth, sourceKind, rightsNote } = input
  const usageScope = sourceKind === 'unknown' || sourceKind === 'research' ? 'analysis-only' : input.usageScope
  return { title: reference.title, depth, sourceKind, usageScope, rightsNote }
}

export type McpReferenceSourceReview = Awaited<ReturnType<typeof previewMcpReferenceSource>>

export async function prepareMcpReferenceSource(file: File, signal: AbortSignal) {
  if (!/\.(txt|md)$/i.test(file.name)) throw new McpActionError('invalid_input', new ProjectCopyText('/source_68f1901fe2232e1e96c04c14', 'Choose a TXT or Markdown source file.'))
  const [plan, digest] = await Promise.all([planReferenceUploadSourceV1(file, { signal }), hashMcpFile(file, signal)])
  return { kind: 'reference-source' as const, fileName: file.name, digest, byteSize: file.size, plan,
    preview: { characters: plan.totalChars, chunks: plan.sourceReader.chunks.length } }
}

export type PreparedMcpReferenceSource = Awaited<ReturnType<typeof prepareMcpReferenceSource>>

export async function recoverMcpReferenceSource(owner: Owner, referenceId: number, operationId: string, sha256: string) {
  await readReference(owner, referenceId)
  const runs = await listReferenceAnalysisRuns(referenceId)
  const sources = await db.referenceAnalysisSources.bulkGet(runs.flatMap(run => run.id ? [run.id] : []))
  const source = sources.find(item => item?.admission?.uid === operationId && item.admission.sha256 === sha256)
  const run = source && runs.find(item => item.id === source.analysisRunId)
  if (!source?.admission || !run || !await assertRecordInScope(owner.scope, 'referenceAnalysisSources', source, { owner: 'work' }) ||
    source.fileHash !== run.fileHash) return undefined
  // Analysis can advance independently after the original source save.
  return { referenceId, ...describe({ ...run, status: 'analyzing', completedChunks: 0, progress: 0, updatedAt: source.createdAt }),
    sourceSha256: source.admission.sha256 }
}

export async function saveMcpReferenceSource(owner: Owner, auth: McpAuthorization, input: Prepare,
  prepared: PreparedMcpReferenceSource, operationId: string) {
  const { referenceId, depth, sourceKind, usageScope, rightsNote } = input
  const { sourceReader, totalChars, fileHash } = prepared.plan
  await previewMcpReferenceSource(owner, input)
  await createReferenceAnalysisRun({ referenceId, depth, sourceKind, usageScope, rightsNote, totalChars, fileHash, sourceReader,
    sourceFilename: prepared.fileName, rightsConfirmed: true, expectedChunks: sourceReader.chunks.length, signal: auth.signal,
    sourceAdmission: { uid: operationId, sha256: prepared.digest, assertCurrent: async transaction => {
      await assertWorkspaceCommitAuthority(auth, transaction)
      await previewMcpReferenceSource(owner, input)
    } },
  })
  const result = await recoverMcpReferenceSource(owner, referenceId, operationId, prepared.digest)
  if (!result) throw new ProjectCopyError('/source_947022f7190e8d6554738326', 'The saved reference source could not be verified.')
  return result
}

export function createMcpReferenceAnalysisExecution(auth: McpAuthorization, model: Awaited<ReturnType<typeof captureMcpModel>> | undefined,
  signal: AbortSignal): import('../reference-analysis/pipeline').ReferenceAnalysisExecutionGuardV1 {
  return {
    signal,
    assertCurrent: () => assertWorkspaceCommitAuthority(auth),
    assertModel: async config => {
      await readAuthorizedWorkspace(auth)
      await assertMcpModelUnchanged(model)
      if (!model || await hashMcpModelConfig(config) !== model.hash) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_96dd1988e486b5bb5fbd093e', 'The chosen native connection changed before dispatch.'))
      }
    },
  }
}

export async function readMcpReferenceAnalysisOutcome(owner: Owner, input: Version, stopped = false): Promise<McpResult> {
  const result = await getMcpReferenceAnalysis(owner, input)
  if ('pendingProviderRequest' in result) return { state: 'needs_verification', result,
    message: 'The provider outcome for the original request is unknown. StoryForge kept the original request record.' }
  if (result.status === 'ready') return { state: 'candidate_ready', result }
  if (result.status === 'active') return { state: 'completed', result }
  if (stopped || result.status === 'cancelled') return { state: 'cancelled', result }
  return { state: result.status === 'failed' ? 'failed' : 'needs_verification', result }
}

export async function resumeMcpReferenceAnalysis(owner: Owner, auth: McpAuthorization, input: Revision,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, stop: AbortSignal): Promise<McpResult> {
  await previewMcpReferenceAnalysis(owner, input, 'resume')
  if (!(await readReferenceAnalysisChunkPlanV1(input.runId))?.length) throw mcpUnavailable()
  if (getActiveRefAnalysisRunId() !== null) throw new McpActionError('conflict', new ProjectCopyText('/source_7785e590e4cd1d9f9be3b55d', 'A native bookshelf analysis is already running.'))
  await assertMcpModelUnchanged(model)
  try {
    const authority = createMcpReferenceAnalysisExecution(auth, model, AbortSignal.any([auth.signal, stop]))
    await runRefAnalysis(input.referenceId, input.runId, authority)
  } catch (error) {
    // The stop can arrive before the native pipeline claims the run.
    if (!stop.aborted || error !== stop.reason) throw error
  }
  await readAuthorizedWorkspace(auth)
  return readMcpReferenceAnalysisOutcome(owner, input, stop.aborted)
}

export async function discloseMcpReferenceAnalysis(owner: Owner, auth: McpAuthorization, input: Revision) {
  return db.transaction('r', reportTables(), async transaction => {
    await assertWorkspaceCommitAuthority(auth, transaction)
    const { report } = await checkRevision(owner, input, 'read', transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    return new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
  })
}

export async function recoverMcpReferenceActivation(owner: Owner, operationId: string) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (proof?.receipt.referenceAnalysisActivation) {
    return { ...proof.receipt.referenceAnalysisActivation, status: 'active', snapshotId: proof.snapshotId,
      postStateHash: proof.receipt.postStateHash }
  }
}

export async function commitMcpReferenceActivation(owner: Owner, auth: McpAuthorization, input: Revision, operationId: string) {
  const review = await previewMcpReferenceAnalysis(owner, input, 'activate')
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_fb3453ceb4bd653bfc9f63cb'), 'manual',
    owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })

  await activateReferenceAnalysisRun(input.runId, {
    transactionTables: [db.referenceChunkAnalysis, db.snapshots],
    assertCurrent: async transaction => {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      await checkRevision(owner, input, 'activate', transaction)
    },
    record: async (saved, reference, transaction) => {
      const postStateHash = hashCanonicalValueInTransactionV1({ saved, reference })
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 2 + review.activeVersionCount,
        changeCount: 1, postStateHash, referenceAnalysisActivation: { referenceId: input.referenceId, runId: input.runId,
          version: saved.version, previousRunId: review.activeRunId } }, transaction)
    },
  })

  const result = await recoverMcpReferenceActivation(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_c9c32f465cb5c477ff0c624a', 'The native bookshelf activation receipt could not be verified.')
  await useReferenceStore.getState().loadAll(owner.scope).catch(() => undefined)
  return result
}
