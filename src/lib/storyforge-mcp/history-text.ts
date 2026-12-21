import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useHistoryStore } from '../../stores/project-singletons'
import { readHistoryTextBaselineV1, type HistoryTextFieldV1 } from '../agent/history-text-copilot'
import { hashCanonicalValue } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { copyHistoryTextPatchV1, historyAuthorOriginForScopeV1 } from '../types/history'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { getMcpHistoryPartition } from './history'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_history_text_read']
type Save = McpToolArguments['storyforge_history_text_save']
const fields = ['overview', 'eraSystem'] as const
const historyPath = (owner: Owner) => workPath(owner, 'history')
export const staleHistoryText = () => new McpActionError('conflict', new ProjectCopyText('/source_b50330b0dd6d0e8d1f93ef1b', 'The saved history overview or calendar changed. Review the current history again.'))

export async function readMcpHistoryTextSource(owner: Owner, worldGroupId: number | null) {
  const partition = await getMcpHistoryPartition(owner, worldGroupId)
  const { baseline } = await readHistoryTextBaselineV1(partition.scope, worldGroupId)
  const revision = hashCanonicalValue({ partition, baseline })
  return { partition, baseline, revision: await (Dexie.currentTransaction ? Dexie.waitFor(revision) : revision) }
}

export async function describeMcpHistoryText(owner: Owner, worldGroupId: number | null) {
  const { partition, baseline, revision } = await readMcpHistoryTextSource(owner, worldGroupId)
  return { recordId: baseline.recordId, worldGroupId, group: partition.groupName ?? null, expectedRevision: revision,
    fields: fields.map(field => ({ field, length: baseline[field].length })), path: historyPath(owner) }
}

export interface McpHistoryTextReview {
  action: 'read' | 'save'
  group?: string
  fields: { field: HistoryTextFieldV1; original?: string; proposed?: string; length?: number }[]
}

export async function readMcpHistoryText(owner: Owner, input: Read) {
  const { partition, baseline, revision } = await readMcpHistoryTextSource(owner, input.worldGroupId ?? null)
  if (revision !== input.expectedRevision) throw staleHistoryText()
  if (baseline.recordId === null) throw mcpUnavailable()
  if (new Set(input.fields).size !== input.fields.length) throw new McpActionError('invalid_input', new ProjectCopyText('/source_d39d199bd4b8f6e70da57872', 'Choose distinct history fields.'))
  const review: McpHistoryTextReview = { action: 'read', group: partition.groupName,
    fields: input.fields.map(field => ({ field, length: baseline[field].length })) }
  return { review, original: { recordId: baseline.recordId, worldGroupId: partition.worldGroupId, expectedRevision: revision,
    fields: Object.fromEntries(input.fields.map(field => [field, baseline[field]])) } }
}

export async function prepareMcpHistoryTextSave(owner: Owner, input: Save) {
  const { partition, baseline, revision } = await readMcpHistoryTextSource(owner, input.worldGroupId ?? null)
  if (revision !== input.expectedRevision) throw staleHistoryText()
  const selected = fields.filter(field => input.fields[field] !== undefined && input.fields[field] !== baseline[field])
  if (!selected.length) throw new McpActionError('invalid_input', new ProjectCopyText('/source_10092315c9e57b8297ff82f5', 'Enter a changed history field.'))
  const review: McpHistoryTextReview = { action: 'save', group: partition.groupName,
    fields: selected.map(field => ({ field, original: baseline[field], proposed: input.fields[field] })) }
  return { partition, selected, review, patch: copyHistoryTextPatchV1(Object.fromEntries(selected.map(field => [field, input.fields[field]]))) }
}

export async function recoverMcpHistoryTextSave(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (!proof?.receipt.historyTextChange) return undefined
  return { ...proof.receipt.historyTextChange, snapshotId: proof.snapshotId,
    expectedRevision: proof.receipt.postStateHash, path: historyPath(owner) }
}

export async function saveMcpHistoryText(owner: Owner, auth: McpAuthorization, input: Save, operationId: string) {
  await flushPendingEditsV1()
  await prepareMcpHistoryTextSave(owner, input)
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_aeff4c82a2c8907d9b6c4d84'), 'manual',
    owner.project.workspaceUid, { assertCommitAuthority })
  await db.transaction('rw', scopeTransactionTables(db.worldGroups, db.histories, db.snapshots), async transaction => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    const { partition, selected, patch } = await prepareMcpHistoryTextSave(owner, input)
    const { scope, worldGroupId } = partition
    await useHistoryStore.getState().saveForHistoryAuthorV1({ origin: historyAuthorOriginForScopeV1(scope),
      selection: { kind: 'partition', worldGroupId }, patch })
    const { baseline, revision } = await readMcpHistoryTextSource(owner, worldGroupId)
    if (baseline.recordId === null || selected.some(field => baseline[field] !== input.fields[field])) {
      throw new ProjectCopyError('/source_2dfbee7130aea8aaffcbc296', 'The original history editor result could not be verified.')
    }
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: selected.length, postStateHash: revision,
      historyTextChange: { recordId: baseline.recordId, worldGroupId, fields: selected } }, transaction)
  })
  const result = await recoverMcpHistoryTextSave(owner, operationId)
  if (!result) throw new ProjectCopyError('/source_8592a1001e2b4acecae23ff3', 'The original history save receipt is unavailable.')
  return result
}
