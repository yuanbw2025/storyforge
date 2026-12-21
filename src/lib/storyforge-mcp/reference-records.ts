import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie, { type Transaction } from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { useReferenceStore } from '../../stores/reference'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { listImportedReferenceSectionsV1, projectImportedReferenceV1 } from '../reference-analysis/imported-reference-view'
import { deleteReferenceWithAnalysis, discardReferenceAnalysisRun, inspectReferenceRemovalV1, referenceRemovalTransactionTablesV1 } from '../reference-analysis/lifecycle'
import type { CreativeRules, Reference, ReferenceAnalysisRun } from '../types'
import { parseLegacyIdArray } from '../utils/legacy-id-array'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { readMcpReference } from './reference-analysis'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_document_reference_read']
type Edit = McpToolArguments['storyforge_document_reference_edit']
type Remove = McpToolArguments['storyforge_document_reference_remove'] | McpToolArguments['storyforge_document_reference_analysis_discard']

function conflict() {
  return new McpActionError('conflict', new ProjectCopyText('/source_1a858b4d1ac50fa799e3dac9', 'The native bookshelf record or selected analysis changed. Read its current revision.'))
}

function visible(reference: Reference) {
  return { referenceId: reference.id!, title: reference.title, author: reference.author, type: reference.type, note: reference.note, url: reference.url,
    updatedAt: reference.updatedAt, sourceFileHash: reference.fileHash ?? null, importSessionId: reference.importSessionId ?? null }
}

export async function readMcpReferenceRecord(owner: Owner, args: Read) {
  await flushPendingEditsV1()
  const value = visible(await readMcpReference(owner, args.referenceId))
  if (value.updatedAt !== args.expectedUpdatedAt) throw conflict()
  return { value, valueHash: hashCanonicalValueInTransactionV1(value) }
}

export async function readMcpImportedReferenceRecord(owner: Owner, args: McpToolArguments['storyforge_document_reference_imported_read']) {
  const reference = await readMcpReference(owner, args.referenceId)
  if (reference.updatedAt !== args.expectedUpdatedAt) throw conflict()
  const available = listImportedReferenceSectionsV1(reference.importedData)
  const sections = args.sections ?? available
  if (!sections.length || sections.some(section => !available.includes(section))) throw mcpUnavailable()
  const value = { referenceId: reference.id!, title: reference.title, updatedAt: reference.updatedAt,
    sections: projectImportedReferenceV1(reference.importedData, sections) }
  return { sections, value, valueHash: hashCanonicalValueInTransactionV1(value) }
}

export async function prepareMcpReferenceRecordEdit(owner: Owner, args: Edit) {
  if (!Object.keys(args.changes).length) throw new McpActionError('invalid_input', new ProjectCopyText('/source_2409ae62e9a60f72cff0a307', 'Choose at least one native bookshelf field to edit.'))
  const before = await readMcpReferenceRecord(owner, args)
  return { ...before, reviewHash: hashCanonicalValueInTransactionV1({ value: before.value, changes: args.changes }) }
}

function authorBackup(owner: Owner, auth: McpAuthorization, label: string) {
  return useBackupStore.getState().createSnapshot(owner.scope.projectId, label, 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
}

export async function recoverMcpReferenceRecord(owner: Owner, operationId: string, action: 'edit' | 'remove') {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const result = action === 'edit' ? proof?.receipt.referenceRecordEdit : proof?.receipt.referenceRecordRemoval
  if (!proof || !result) return undefined
  return { ...result, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function editMcpReferenceRecord(owner: Owner, auth: McpAuthorization, args: Edit, operationId: string, reviewHash: string) {
  const before = await prepareMcpReferenceRecordEdit(owner, args)
  if (before.reviewHash !== reviewHash) throw conflict()
  const snapshotId = await authorBackup(owner, auth, getProjectCopy().text('/source_d943cd11552b93608752ee1e'))
  const { title, author, type, note } = before.value
  await useReferenceStore.getState().updateReference(args.referenceId, args.changes, { scope: owner.scope, expected: { title, author, type, note },
    review: { tables: [db.snapshots], async assertBeforeChange(reference, transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if (hashCanonicalValueInTransactionV1({ value: visible(reference), changes: args.changes }) !== reviewHash) throw conflict()
    }, async recordChange(reference, transaction) {
      if (reference.id !== args.referenceId || reference.updatedAt <= args.expectedUpdatedAt
        || Object.entries(args.changes).some(([field, value]) => Reflect.get(reference, field) !== value)) throw conflict()
      const valueHash = hashCanonicalValueInTransactionV1(visible(reference))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: Object.keys(args.changes).length,
        postStateHash: valueHash, referenceRecordEdit: { referenceId: args.referenceId, updatedAt: reference.updatedAt, valueHash },
      }, transaction)
    } },
  })
  const result = await recoverMcpReferenceRecord(owner, operationId, 'edit')
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_8a9fd747b5d9a0228634c03b', 'The saved bookshelf edit could not be verified.')
  return result
}

function removalTables() { return scopeTransactionTables(...referenceRemovalTransactionTablesV1(), db.snapshots) }

async function inspectRemoval(owner: Owner, args: Remove, transaction: Transaction) {
  const reference = await readMcpReference(owner, args.referenceId, transaction)
  if (reference.updatedAt !== args.expectedUpdatedAt) throw conflict()
  const runId = 'runId' in args ? args.runId : undefined
  if ('runId' in args) {
    const run = await transaction.table<ReferenceAnalysisRun, number>(db.referenceAnalysisRuns.name).get(args.runId)
    if (!run || run.referenceId !== reference.id || run.projectId !== owner.scope.projectId || run.workId !== owner.scope.workId) throw mcpUnavailable()
    if (run.updatedAt !== args.expectedRunUpdatedAt || run.status === 'active') throw conflict()
  }
  const { versions, runIds, chunkIds, sourceRunIds, affectedRules } = await inspectReferenceRemovalV1(owner.scope, args.referenceId, transaction, runId)
  const value = { referenceId: args.referenceId, title: reference.title, runId: runId ?? null,
    removedVersions: versions.map(run => ({ id: run.id, version: run.version, status: run.status, updatedAt: run.updatedAt })),
    removedChunkCount: chunkIds.length, removedLocalSourceCount: sourceRunIds.length, updatedRuleIds: affectedRules.map(row => row.id) }
  const reviewHash = hashCanonicalValueInTransactionV1({ value, reference: visible(reference), chunkIds, sourceRunIds, affectedRules })
  return { value, reviewHash, runIds, chunkIds, sourceRunIds, affectedRules }
}

export async function prepareMcpReferenceRemoval(owner: Owner, args: Remove) {
  await flushPendingEditsV1()
  return db.transaction('r', removalTables(), transaction => Dexie.waitFor(inspectRemoval(owner, args, transaction)))
}

export async function removeMcpReferenceRecord(owner: Owner, auth: McpAuthorization, args: Remove, operationId: string, reviewHash: string) {
  const before = await prepareMcpReferenceRemoval(owner, args)
  if (before.reviewHash !== reviewHash) throw conflict()
  const snapshotId = await authorBackup(owner, auth, getProjectCopy().text('/source_d287eac934c8166a203fa314'))
  const recordRemoval = async (transaction: Transaction) => {
    const ref = await transaction.table(db.references.name).get(args.referenceId)
    if ('runId' in args ? ref?.id !== args.referenceId : ref !== undefined) throw conflict()
    const remaining = (name: string, ids: number[]) => transaction.table(name).bulkGet(ids)
    const [runs, chunks, sources, rules] = await Promise.all([
      remaining(db.referenceAnalysisRuns.name, before.runIds), remaining(db.referenceChunkAnalysis.name, before.chunkIds),
      remaining(db.referenceAnalysisSources.name, before.sourceRunIds), transaction.table<CreativeRules, number>(db.creativeRules.name).bulkGet(before.value.updatedRuleIds),
    ])
    if ([...runs, ...chunks, ...sources].some(Boolean) || rules.some(rule => !rule || parseLegacyIdArray(rule.citedReferenceIds).includes(args.referenceId))) throw conflict()
    const { referenceId, runId, removedChunkCount, removedLocalSourceCount, updatedRuleIds } = before.value
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: before.runIds.length + removedChunkCount
      + removedLocalSourceCount + updatedRuleIds.length + (runId == null ? 1 : 0), changeCount: 1,
      postStateHash: hashCanonicalValueInTransactionV1({ referenceId, runId, runs, chunks, sources, rules }),
      referenceRecordRemoval: { referenceId, runId, removedRunIds: before.runIds, removedChunkCount, removedLocalSourceCount, updatedRuleIds },
    }, transaction)
  }
  const review = { scope: owner.scope, tables: removalTables(), async assertBeforeRemoval(transaction: Transaction) {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    if ((await inspectRemoval(owner, args, transaction)).reviewHash !== reviewHash) throw conflict()
  }, recordRemoval }
  if ('runId' in args) await discardReferenceAnalysisRun(args.runId, review)
  else await deleteReferenceWithAnalysis(args.referenceId, review)
  const result = await recoverMcpReferenceRecord(owner, operationId, 'remove')
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_0f982894ee4d192fac7030fc', 'The native bookshelf removal could not be verified.')
  const store = useReferenceStore.getState()
  if (!('runId' in args) && store.loadedScope?.projectId === owner.scope.projectId && store.loadedScope.workId === owner.scope.workId) {
    await store.loadAll(owner.scope).catch(() => undefined)
  }
  return result
}
