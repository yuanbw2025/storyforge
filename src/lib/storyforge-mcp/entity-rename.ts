import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { db } from '../db/schema'
import {
  buildEntityRenamePreview, EntityRenameConflict, EntityRenameTargetUnavailable, executeEntityRename,
  listRenamableEntities, reviewEntityRenameUndoV1, undoEntityRename, type EntityRenamePreview, type EntityRenameRecordChange, type EntityRenameTarget,
} from '../editor/entity-rename'
import { refreshEntityRenameStoresV1 } from '../editor/registered-text-replacement-stores'
import { transactionTablesFor } from '../registry/lifecycle'
import type { Snapshot, SnapshotEntityRenameV1 } from '../types/snapshot'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import {
  assertMcpAuthorization, assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization,
} from './authorization'
import { assertMcpTextReplacementOwner } from './author-text'

type Owner = WorkspaceOwnershipResolution
type RenameInput = Pick<McpToolArguments['storyforge_work_entity_rename_preview'], 'entity' | 'newName'>
type UndoInput = McpToolArguments['storyforge_work_entity_rename_undo']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_0398f720d8a7f74ff546c8d2', 'The native entity rename preview changed. Request a new preview.'))

function nativeRenameError(error: unknown): never {
  if (error instanceof EntityRenameTargetUnavailable) throw mcpUnavailable()
  if (error instanceof EntityRenameConflict) throw new McpActionError('conflict', error.message)
  throw error
}

async function assertRenameAuthority(owner: Owner, auth: McpAuthorization, transaction?: Transaction) {
  await assertWorkspaceCommitAuthority(auth, transaction)
  const { scope, work } = owner
  const current = await db.works.get(scope.workId)
  if (!current || current.projectId !== scope.projectId || current.worldId !== scope.worldId
    || current.code !== work.code || current.kind !== work.kind || current.novelProfile !== work.novelProfile) throw mcpUnavailable()
  assertMcpAuthorization(auth)
}

export async function listMcpEntityRenameTargets(owner: Owner, input: McpToolArguments['storyforge_work_entity_rename_list']) {
  assertMcpTextReplacementOwner(owner)
  const native = await listRenamableEntities(owner.scope)
  const eligible = input.kind ? native.filter(entity => entity.kind === input.kind) : native
  const offset = input.offset ?? 0
  return { entities: eligible.slice(offset, offset + 25), nextOffset: offset + 25 < eligible.length ? offset + 25 : null }
}

export async function describeMcpEntityRenameTarget(owner: Owner, target: EntityRenameTarget) {
  assertMcpTextReplacementOwner(owner)
  const entity = (await listRenamableEntities(owner.scope)).find(item => item.kind === target.kind && item.id === target.id)
  if (!entity) throw mcpUnavailable()
  return entity
}

export function describeMcpEntityRenameChanges(changes: EntityRenameRecordChange[], mode: 'apply' | 'undo' = 'apply') {
  return changes.map(({ target, id, before, after }) => ({
    target, id, label: `${target} #${id}`, fields: Object.keys(after), count: 1,
    before: mode === 'apply' ? before : after, after: mode === 'apply' ? after : before,
  }))
}

function previewHash(preview: EntityRenamePreview) {
  return hash({ baseline: preview.baseline, warnings: preview.warnings, chapterMatches: preview.chapterMatches,
    structuredCounts: preview.structuredCounts, manualReview: preview.manualReview })
}

export async function previewMcpEntityRename(owner: Owner, auth: McpAuthorization, input: RenameInput) {
  assertMcpTextReplacementOwner(owner)
  return db.transaction('r', transactionTablesFor('importProject'), async transaction => {
    await assertRenameAuthority(owner, auth, transaction)
    const preview = await buildEntityRenamePreview(owner.scope, input.entity, input.newName).catch(nativeRenameError)
    assertMcpAuthorization(auth)
    return { preview, previewHash: previewHash(preview) }
  })
}

export async function prepareMcpEntityRename(owner: Owner, auth: McpAuthorization, input: RenameInput & { previewHash: string }) {
  const current = await previewMcpEntityRename(owner, auth, input)
  if (current.previewHash !== input.previewHash) throw changed()
  if (current.preview.blockers.length) throw new McpActionError('conflict', current.preview.blockers.join('；'))
  return current.preview
}

function storedRename(owner: Owner, snapshot: Snapshot | undefined) {
  const { projectId, workId, worldId } = owner.scope
  const receipt = snapshot?.authorEditReceipt, rename = snapshot?.entityRename
  const patch = rename?.patch
  if (!snapshot?.id || snapshot.type !== 'manual' || snapshot.projectId !== projectId || rename?.version !== 1
    || !receipt || receipt.worldId !== worldId || receipt.workId !== workId || !patch || patch.projectId !== projectId
    || patch.snapshotId !== snapshot.id || patch.scope?.projectId !== projectId || patch.scope.worldId !== worldId
    || patch.scope.workId !== workId || !Array.isArray(patch.changes) || !patch.changes.length
    || patch.changes.length !== receipt.changedRecords) return undefined
  return { snapshotId: snapshot.id, receipt, rename, patch }
}

type SavedRename = NonNullable<ReturnType<typeof storedRename>>

function renameResult(saved: SavedRename) {
  const { snapshotId, receipt, rename, patch } = saved
  return { snapshotId, originalOperationId: receipt.operationId, entity: patch.entity, oldName: patch.oldName, newName: patch.newName,
    changedRecords: receipt.changedRecords, chapterReplacements: rename.chapterReplacements, postStateHash: receipt.postStateHash }
}

function fieldsHash(patch: SavedRename['patch'], side: 'before' | 'after') {
  return hash(patch.changes.map(change => ({ target: change.target, id: change.id, resourceUid: change.resourceUid, fields: change[side] })))
}

export async function listMcpEntityRenameHistory(owner: Owner, beforeSnapshotId?: number) {
  assertMcpTextReplacementOwner(owner)
  const items: Array<ReturnType<typeof renameResult> & { state: 'active' | 'undone'; undo?: SnapshotEntityRenameV1['undo'] }> = []
  await db.snapshots.where('projectId').equals(owner.scope.projectId).reverse().until(() => items.length > 25).each(snapshot => {
    const saved = storedRename(owner, snapshot)
    if (!saved || (beforeSnapshotId !== undefined && saved.snapshotId >= beforeSnapshotId)) return
    const undo = saved.rename.undo
    items.push({ ...renameResult(saved), state: undo ? 'undone' : 'active', ...(undo && { undo }) })
  })
  return { renames: items.slice(0, 25), nextBeforeSnapshotId: items.length > 25 ? items[24].snapshotId : null }
}

export async function recoverMcpEntityRename(owner: Owner, operationId: string) {
  assertMcpTextReplacementOwner(owner)
  const row = await db.snapshots.where('projectId').equals(owner.scope.projectId).filter(snapshot =>
    snapshot.authorEditReceipt?.operationId === operationId && !!snapshot.entityRename).first()
  const saved = storedRename(owner, row)
  return saved && renameResult(saved)
}

export async function applyMcpEntityRename(
  owner: Owner, auth: McpAuthorization, operationId: string,
  input: RenameInput & { previewHash: string }, approved: EntityRenamePreview,
) {
  await assertRenameAuthority(owner, auth)
  const applied = await executeEntityRename({
    projectId: owner.scope.projectId, scope: owner.scope, entity: input.entity, newName: input.newName,
    expectedBaseline: approved.baseline, label: getProjectCopy().text('/source_baf63413b2b399e9399950f4'),
    createSnapshot: (projectId, label, type) => useBackupStore.getState().createSnapshot(
      projectId, label, type, owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }),
    boundary: {
      async assertCommitAuthority(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertRenameAuthority(owner, auth, transaction)
      },
      assertReviewedPreview(current) {
        if (previewHash(current) !== input.previewHash) throw changed()
      },
      async record(result, transaction) {
        const snapshots = transaction.table<Snapshot, number>(db.snapshots.name)
        const snapshot = await snapshots.get(result.snapshotId)
        if (snapshot?.type !== 'manual' || snapshot.projectId !== owner.scope.projectId
          || snapshot.authorEditReceipt || snapshot.entityRename) throw new ProjectCopyError('/source_5a9fe0dda0843b3562dc712c', 'The native entity rename snapshot could not be verified.')
        const { undoPatch: patch } = result
        if (await snapshots.update(result.snapshotId, {
          authorEditReceipt: { operationId, worldId: owner.scope.worldId, workId: owner.scope.workId,
            changedRecords: result.changedRecords, changeCount: result.chapterReplacements, postStateHash: fieldsHash(patch, 'after') },
          entityRename: { version: 1, patch, patchHash: hash(patch), chapterReplacements: result.chapterReplacements },
        }) !== 1) throw new ProjectCopyError('/source_7e4bc95478d4b8076f781715', 'The native entity rename receipt could not be saved.')
      },
    },
  }).catch(nativeRenameError)
  const result = await recoverMcpEntityRename(owner, operationId)
  if (!result || result.snapshotId !== applied.snapshotId) throw new ProjectCopyError('/source_7965a055c9376e5f273397da', 'The saved entity rename could not be read back.')
  await refreshEntityRenameStoresV1(owner.scope).catch(() => undefined)
  return result
}

function requireUndoPatch(owner: Owner, row: Snapshot | undefined, postStateHash: string) {
  const saved = storedRename(owner, row)
  if (!saved) throw mcpUnavailable()
  const { receipt, rename, patch } = saved
  if (receipt.postStateHash !== postStateHash || rename.undo || hash(patch) !== rename.patchHash
    || fieldsHash(patch, 'after') !== receipt.postStateHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_6ab14bddad1aa44ea748d258', 'The original entity rename receipt is changed or already undone.'))
  }
  return saved
}

export function prepareMcpEntityRenameUndo(owner: Owner, auth: McpAuthorization, input: UndoInput) {
  assertMcpTextReplacementOwner(owner)
  return db.transaction('r', transactionTablesFor('importProject'), async transaction => {
    await assertRenameAuthority(owner, auth, transaction)
    const saved = requireUndoPatch(owner, await db.snapshots.get(input.snapshotId), input.postStateHash)
    await reviewEntityRenameUndoV1(saved.patch).catch(nativeRenameError)
    assertMcpAuthorization(auth)
    return saved
  })
}

export async function recoverMcpEntityRenameUndo(owner: Owner, snapshotId: number, operationId: string) {
  assertMcpTextReplacementOwner(owner)
  const saved = storedRename(owner, await db.snapshots.get(snapshotId))
  const undo = saved?.rename.undo
  if (!saved || undo?.operationId !== operationId) return undefined
  return { snapshotId, originalOperationId: saved.receipt.operationId, entity: saved.patch.entity,
    restoredName: saved.patch.oldName, changedRecords: saved.receipt.changedRecords,
    postStateHash: undo.postStateHash, savedAt: undo.savedAt }
}

export async function undoMcpEntityRename(owner: Owner, auth: McpAuthorization, operationId: string, input: UndoInput, approved: SavedRename) {
  const readReviewedSnapshot = async (transaction: Transaction) => {
    const table = transaction.table<Snapshot, number>(db.snapshots.name)
    const current = requireUndoPatch(owner, await table.get(input.snapshotId), input.postStateHash)
    if (current.rename.patchHash !== approved.rename.patchHash || current.receipt.operationId !== approved.receipt.operationId) throw changed()
    return { table, current }
  }
  await undoEntityRename(approved.patch, {
    async assertCommitAuthority(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertRenameAuthority(owner, auth, transaction)
    },
    async assertReviewedPatch(transaction) {
      await readReviewedSnapshot(transaction)
    },
    async record(transaction) {
      const { table, current } = await readReviewedSnapshot(transaction)
      const undo = { operationId, savedAt: Date.now(), postStateHash: fieldsHash(current.patch, 'before') }
      if (await table.update(input.snapshotId, { entityRename: { ...current.rename, undo } }) !== 1) {
        throw new ProjectCopyError('/source_e47f2b811362aba72b124f56', 'The native entity rename undo receipt could not be saved.')
      }
    },
  }).catch(nativeRenameError)
  const result = await recoverMcpEntityRenameUndo(owner, input.snapshotId, operationId)
  if (!result) throw new ProjectCopyError('/source_5984a9fbed48281679b033e2', 'The restored entity rename receipt could not be read back.')
  await refreshEntityRenameStoresV1(owner.scope).catch(() => undefined)
  return result
}
