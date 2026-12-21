import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
/**
 * 物品流水 store — Phase 25.5.2-b
 */
import { create } from 'zustand'
import { db } from '../lib/db/schema'
import { FIELD_BY_TARGET } from '../lib/registry/field-registry'
import type { ItemLedgerEntry, WorkspaceScope } from '../lib/types'
import { assertRecordInScope, readOwnedRows, resolveScopeLike, scopeTransactionTables, stampNewRecord, type WorkspaceScopeLike } from '../lib/workspace/scope'

export interface ItemLedgerWriteAuthority {
  scope: WorkspaceScope
  assertCurrent: () => Promise<void>
  record: (row: ItemLedgerEntry & { id: number }) => Promise<void>
}

const authorFields = new Set((FIELD_BY_TARGET.get('itemLedger') ?? []).filter(field => !field.adoptionPolicy).map(field => field.field))
async function checkGuardedItemFields(scope: WorkspaceScope, patch: Partial<ItemLedgerEntry>) {
  if (Object.keys(patch).some(field => !authorFields.has(field) || field === 'chapterId' || field === 'chapterTitle'))
    throw new SfProjectCopyError('/source_7c03b843b18fcbb6f6cfb926', '物品流水不可变更其归属或原始证据章节。')
  if (patch.characterId != null) {
    const character = await db.characters.get(patch.characterId)
    if (!character || !await assertRecordInScope(scope, 'characters', character, { owner: 'world' }) || patch.heldByName !== character.name)
      throw new SfProjectCopyError('/source_9e9a13d6a913d7c4fb8b61fd', '物品流水持有人已变化或不属于当前作品的 World。')
  }
}

const sameWork = (left: WorkspaceScope | null, right: WorkspaceScope) => left?.projectId === right.projectId && left.worldId === right.worldId && left.workId === right.workId

interface ItemLedgerStore {
  entries: ItemLedgerEntry[]
  loading: boolean
  loadedScope: WorkspaceScope | null

  loadAll: (scope: WorkspaceScopeLike) => Promise<void>
  addEntry: (entry: Omit<ItemLedgerEntry, 'id' | 'createdAt'>, authority?: ItemLedgerWriteAuthority) => Promise<number>
  addEntries: (entries: Omit<ItemLedgerEntry, 'id' | 'createdAt'>[]) => Promise<void>
  updateEntry: (id: number, patch: Partial<ItemLedgerEntry>, authority?: ItemLedgerWriteAuthority) => Promise<void>
  deleteEntry: (id: number, authority?: ItemLedgerWriteAuthority) => Promise<void>
  /** 删除某章节的所有提取记录（重新提取前清理，避免重复） */
  deleteByChapter: (scope: WorkspaceScopeLike, chapterId: number) => Promise<void>
}

const now = () => Date.now()

export const useItemLedgerStore = create<ItemLedgerStore>((set, get) => ({
  entries: [],
  loading: false,
  loadedScope: null,

  loadAll: async (scopeInput) => {
    set({ loading: true })
    const scope = await resolveScopeLike(scopeInput)
    const entries = await readOwnedRows<ItemLedgerEntry>(scope, 'itemLedger', { owner: 'work' })
    set({ entries, loading: false, loadedScope: scope })
  },

  addEntry: async (entry, authority) => {
    const scope = authority?.scope ?? await resolveScopeLike(entry.projectId)
    const stamped = stampNewRecord(scope, 'itemLedger', { ...entry, createdAt: now() } as ItemLedgerEntry, { owner: 'work' }) as ItemLedgerEntry
    const id = authority ? await db.transaction('rw', scopeTransactionTables(db.itemLedger, db.characters, db.snapshots), async () => {
      const { projectId, ...fields } = entry
      if (projectId !== scope.projectId) throw new SfProjectCopyError('/source_dcc588753bd6bcdb7788100a', '物品流水创建工作区已变化。')
      await authority.assertCurrent()
      await checkGuardedItemFields(scope, fields)
      const id = await db.itemLedger.add(stamped)
      const saved = await db.itemLedger.get(id)
      if (!saved) throw new SfProjectCopyError('/source_8e4968397d7f5dc572adac8b', '未读到保存的物品流水。')
      await authority.record({ ...saved, id })
      return id
    }) : await db.itemLedger.add(stamped)
    if (!authority || sameWork(get().loadedScope, scope)) set({ entries: [...get().entries, { ...stamped, id }] })
    return id
  },

  addEntries: async (entries) => {
    if (entries.length === 0) return
    const ts = now()
    const scope = await resolveScopeLike(entries[0].projectId)
    if (entries.some(e => e.projectId !== scope.projectId)) throw new SfProjectCopyError("/source_fe810c589776ed8e2ce0425b", '[ItemLedger] 批量写入跨工作区')
    const rows = entries.map(e => stampNewRecord(scope, 'itemLedger', { ...e, createdAt: ts } as ItemLedgerEntry, { owner: 'work' })) as ItemLedgerEntry[]
    const ids = await db.itemLedger.bulkAdd(rows, { allKeys: true }) as number[]
    const withIds = rows.map((r, i) => ({ ...r, id: ids[i] }))
    set({ entries: [...get().entries, ...withIds] })
  },

  updateEntry: async (id, patch, authority) => {
    const selected = (authority ? undefined : get().entries.find(e => e.id === id)) ?? await db.itemLedger.get(id)
    if (!selected && !authority) return
    const scope = authority?.scope ?? await resolveScopeLike(selected!.projectId)
    const saved = await db.transaction('rw', scopeTransactionTables(db.itemLedger, ...(authority ? [db.characters, db.snapshots] : [])), async () => {
      await authority?.assertCurrent()
      const current = await db.itemLedger.get(id)
      if (!current || !await assertRecordInScope(scope, 'itemLedger', current, { owner: 'work' })) {
        if (authority) throw new SfProjectCopyError('/source_b6c6fc94fdda8a104796f5df', '原物品流水已变化。')
        return undefined
      }
      if (authority) await checkGuardedItemFields(scope, patch)
      if (await db.itemLedger.update(id, patch) !== 1) throw new SfProjectCopyError('/source_765d20d711163ddbe48aa495', '物品流水保存失败。')
      const saved = await db.itemLedger.get(id)
      if (!saved || !await assertRecordInScope(scope, 'itemLedger', saved, { owner: 'work' })) throw new SfProjectCopyError('/source_8e4968397d7f5dc572adac8b', '未读到保存的物品流水。')
      await authority?.record({ ...saved, id })
      return saved
    })
    if (saved && (!authority || sameWork(get().loadedScope, scope))) set({ entries: get().entries.map(e => e.id === id ? saved : e) })
  },

  deleteEntry: async (id, authority) => {
    const selected = (authority ? undefined : get().entries.find(e => e.id === id)) ?? await db.itemLedger.get(id)
    if (!selected && !authority) return
    const scope = authority?.scope ?? await resolveScopeLike(selected!.projectId)
    const removed = await db.transaction('rw', scopeTransactionTables(db.itemLedger, ...(authority ? [db.snapshots] : [])), async () => {
      await authority?.assertCurrent()
      const current = await db.itemLedger.get(id)
      if (!current || !await assertRecordInScope(scope, 'itemLedger', current, { owner: 'work' })) {
        if (authority) throw new SfProjectCopyError('/source_b6c6fc94fdda8a104796f5df', '原物品流水已变化。')
        return false
      }
      await db.itemLedger.delete(id)
      await authority?.record({ ...current, id })
      return true
    })
    if (removed && (!authority || sameWork(get().loadedScope, scope))) set({ entries: get().entries.filter(e => e.id !== id) })
  },

  deleteByChapter: async (scopeInput, chapterId) => {
    const scope = await resolveScopeLike(scopeInput)
    const projectId = scope.projectId
    const toDelete: ItemLedgerEntry[] = []
    for (const entry of get().entries) {
      if (entry.projectId === projectId && entry.chapterId === chapterId && entry.id != null
        && await assertRecordInScope(scope, 'itemLedger', entry, { owner: 'work' })) toDelete.push(entry)
    }
    await db.itemLedger.bulkDelete(toDelete.map(e => e.id!).filter(Boolean))
    const deletedIds = new Set(toDelete.map(e => e.id))
    set({ entries: get().entries.filter(e => !deletedIds.has(e.id)) })
  },
}))
