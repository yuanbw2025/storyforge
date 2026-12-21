import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useItemLedgerStore, type ItemLedgerWriteAuthority } from '../../stores/item-ledger'
import { hashExtractionValueV1 as hashRevision } from '../agent/run/extraction-adoption'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import type { Character, ItemLedgerEntry } from '../types'
import { aggregateInventory, inventoryItemKey, manualItemMovement } from '../types/item-ledger'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'

type Owner = WorkspaceOwnershipResolution
type List = McpToolArguments['storyforge_work_inventory_list']
type Totals = McpToolArguments['storyforge_work_inventory_totals']
type Read = Pick<McpToolArguments['storyforge_work_inventory_read'], 'entryId' | 'expectedRevision'>
type Write = McpToolArguments['storyforge_work_inventory_write']
type InventoryReadout = { characterId: number | null; heldByName: string; itemName: string; quantity: number }
export type InventoryReview = { action: 'read' | Write['change']['action']; before?: object; after?: object;
  totalsBefore?: InventoryReadout[]; totalsAfter?: InventoryReadout[] }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_10274f8a2223a9137f3e8d22', 'The native item movement, holder, or resulting inventory changed. Read its current revision.'))

async function getHolder(owner: Owner, characterId: number) {
  const character = await db.characters.get(characterId)
  if (!character || !await assertRecordInScope(owner.scope, 'characters', character, { owner: 'world' })) throw mcpUnavailable()
  return { id: characterId, name: character.name }
}

async function holderPatch(owner: Owner, holder: { characterId: number } | { name: string }) {
  if ('characterId' in holder) {
    const character = await getHolder(owner, holder.characterId)
    return { characterId: character.id, heldByName: character.name }
  }
  const matches = (await readOwnedRows<Character>(owner.scope, 'characters', { owner: 'world' })).filter(row => row.name.trim() === holder.name)
  if (matches.length > 1) throw new McpActionError('invalid_input', new ProjectCopyText('/source_4acd2ab892765bcbe242e59f', 'Select the intended character by its native ID.'))
  return { heldByName: matches[0]?.name ?? holder.name, characterId: matches[0]?.id ?? null }
}

async function readAll(owner: Owner) {
  return (await readOwnedRows<ItemLedgerEntry>(owner.scope, 'itemLedger', { owner: 'work' }))
    .filter((row): row is ItemLedgerEntry & { id: number } => row.id !== undefined).sort((a, b) => a.id - b.id)
}

async function movementMeta(row: ItemLedgerEntry) {
  return { entryId: row.id, itemName: row.itemName, heldByName: row.heldByName, characterId: row.characterId ?? null,
    chapterId: row.chapterId ?? null, chapterTitle: row.chapterTitle ?? null, action: row.action, quantity: row.quantity,
    expectedRevision: await hashRevision(row) }
}

export async function listMcpInventory(owner: Owner, input: List) {
  assertMcpNarrativeWorkbenchOwner(owner)
  if (input.characterId !== undefined) await getHolder(owner, input.characterId)
  const rows = (await readAll(owner)).filter(row => input.characterId === undefined || row.characterId === input.characterId)
  if (input.afterEntryId !== undefined && !rows.some(row => row.id === input.afterEntryId)) throw mcpUnavailable()
  const matching = rows.filter(row => input.afterEntryId === undefined || row.id > input.afterEntryId)
  const page = matching.slice(0, 40)
  return { entries: await Promise.all(page.map(movementMeta)), nextAfterEntryId: matching.length > page.length ? page[page.length - 1].id : null,
    path: workPath(owner, 'inventory') }
}

export async function readMcpInventoryTotals(owner: Owner, input: Totals) {
  assertMcpNarrativeWorkbenchOwner(owner)
  if (input.characterId !== undefined) await getHolder(owner, input.characterId)
  const groups = aggregateInventory(await readAll(owner), input.characterId).map(({ entries, ...total }) => {
    const firstEntryId = entries.reduce((first, entry) => Math.min(first, entry.id!), Number.MAX_SAFE_INTEGER)
    return { ...total, firstEntryId, movementCount: entries.length }
  }).sort((a, b) => a.firstEntryId - b.firstEntryId)
  if (input.afterGroupEntryId !== undefined && !groups.some(group => group.firstEntryId === input.afterGroupEntryId)) throw mcpUnavailable()
  const matching = groups.filter(group => input.afterGroupEntryId === undefined || group.firstEntryId > input.afterGroupEntryId)
  const page = matching.slice(0, 40)
  return { inventory: page, nextAfterGroupEntryId: matching.length > page.length ? page[page.length - 1].firstEntryId : null,
    path: workPath(owner, 'inventory') }
}

export async function readMcpInventoryMovement(owner: Owner, input: Read) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const row = await db.itemLedger.get(input.entryId)
  if (!row || !await assertRecordInScope(owner.scope, 'itemLedger', row, { owner: 'work' })) throw mcpUnavailable()
  const meta = await movementMeta(row)
  if (meta.expectedRevision !== input.expectedRevision) throw changed()
  return { row: { ...row, id: input.entryId }, meta, review: { action: 'read', before: row } satisfies InventoryReview }
}

function affectedTotals(entries: ItemLedgerEntry[], targets: ItemLedgerEntry[]): InventoryReadout[] {
  const groups = new Map(aggregateInventory(entries).map(row => [inventoryItemKey(row), row]))
  const unique = new Map(targets.map(target => [inventoryItemKey(target), target]))
  return [...unique].map(([key, target]) => {
    const group = groups.get(key)
    return { itemName: target.itemName.trim(), heldByName: target.heldByName, characterId: target.characterId ?? null,
      quantity: group?.quantity ?? 0 }
  })
}

export async function previewMcpInventoryChange(owner: Owner, input: Write) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const { change } = input
  const current = change.action === 'create' ? undefined : (await readMcpInventoryMovement(owner, change)).row
  const movements = await readAll(owner)
  let originalAddition: ReturnType<typeof manualItemMovement> | undefined
  let patch: Partial<ItemLedgerEntry> | undefined
  if (change.action === 'create') {
    originalAddition = manualItemMovement(owner.scope.projectId, await getHolder(owner, change.characterId), change)
  } else if (change.action === 'edit') {
    const { holder, ...fields } = change.fields
    patch = { ...fields, ...(holder && await holderPatch(owner, holder)) }
  }
  const proposed = originalAddition ? { ...originalAddition, createdAt: Number.MAX_SAFE_INTEGER }
    : change.action === 'edit' && current ? { ...current, ...patch } : undefined
  const targets = [current, proposed].filter((row): row is ItemLedgerEntry => row !== undefined)
  const retained = movements.filter(row => row.id !== current?.id)
  const newMovements = proposed ? [...retained, proposed] : retained
  const targetKeys = new Set(targets.map(inventoryItemKey))
  const affected = movements.filter(row => targetKeys.has(inventoryItemKey(row)))
  const totalsBefore = affectedTotals(affected, targets)
  const totalsAfter = affectedTotals(newMovements, targets)
  return { current, originalAddition, patch, targets, totalsAfter, approvalHash: await hashRevision({ action: change.action, affected, current, proposed, totalsAfter }),
    review: { action: change.action, before: current, after: proposed ? (originalAddition ?? proposed) : undefined, totalsBefore, totalsAfter } satisfies InventoryReview }
}

export async function recoverMcpInventoryChange(owner: Owner, operationId: string) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const saved = proof?.receipt.itemLedgerChange
  return saved && proof ? { changed: true, ...saved, expectedRevision: proof.receipt.postStateHash, snapshotId: proof.snapshotId,
    path: workPath(owner, 'inventory') } : undefined
}

export async function writeMcpInventory(owner: Owner, auth: McpAuthorization, input: Write, operationId: string, approvalHash: string) {
  const plan = await previewMcpInventoryChange(owner, input)
  if (plan.approvalHash !== approvalHash) throw changed()
  const { change } = input
  if (change.action === 'edit' && plan.current && Object.entries(plan.patch ?? {}).every(([key, value]) => Reflect.get(plan.current!, key) === value)) {
    return { changed: false, entryId: change.entryId, expectedRevision: change.expectedRevision, path: workPath(owner, 'inventory') }
  }
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_3ba42c954a3045ee3c1d436b'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const authority: ItemLedgerWriteAuthority = { scope: owner.scope,
    assertCurrent: async () => {
      await assertCommitAuthority()
      if ((await previewMcpInventoryChange(owner, input)).approvalHash !== approvalHash) throw changed()
    },
    record: async row => {
      const saved = await db.itemLedger.get(row.id)
      const actualTotals = affectedTotals(await readAll(owner), plan.targets)
      if (change.action === 'remove' ? saved !== undefined : !saved || !await assertRecordInScope(owner.scope, 'itemLedger', saved, { owner: 'work' }) ||
        Object.entries(plan.originalAddition ?? plan.patch ?? {}).some(([key, value]) => Reflect.get(saved, key) !== value)) {
        throw new ProjectCopyError('/source_77ac9b7815751957976b66ba', 'The original item movement could not be verified.')
      }
      if (await hashRevision(actualTotals) !== await hashRevision(plan.totalsAfter)) throw changed()
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1,
        postStateHash: await hashRevision(saved ?? { removedEntryId: row.id, totals: actualTotals }),
        itemLedgerChange: { entryId: row.id, action: change.action, totals: actualTotals } })
    },
  }
  const store = useItemLedgerStore.getState()
  if (change.action === 'create') await store.addEntry(plan.originalAddition!, authority)
  else if (change.action === 'edit') await store.updateEntry(change.entryId, plan.patch!, authority)
  else await store.deleteEntry(change.entryId, authority)
  const result = await recoverMcpInventoryChange(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_66b52391e3dfd1b9adb3707b', 'The original item movement receipt could not be verified.')
  return result
}
