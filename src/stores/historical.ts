import { compareHistoricalDatesV1 } from '../lib/history/year'
import { cascadeRegisteredReferences } from '../lib/workspace/lifecycle'
import { transactionTablesForReferenceCascade } from '../lib/registry/lifecycle'
import { create } from 'zustand'
import Dexie from 'dexie'
import { db } from '../lib/db/schema'
import type { HistoricalTimelineEvent, HistoricalKeyword, WorldOwnerScope } from '../lib/types'
import {
  assertRecordInScope,
  getTableSpec,
  readOwnedRows,
  resolveWorldOwnerScopeLike,
  scopeTransactionTables,
  stampNewRecord,
  type WorldOwnerScopeLike,
} from '../lib/workspace/scope'

import { assertHistoryTextSaveExpectedV1, historyTextSaveAckV1, historyTextSaveRequestV1, readHistoryTextSaveAckV1 } from '../lib/authoring/history-local-save-evidence'
import type { LocalSaveAckV1, LocalSaveIntentV1 } from '../lib/authoring/local-save-evidence'

export interface HistoryWriteAuthority<T> {
  scope: WorldOwnerScope
  assertCurrent: () => Promise<void>
  record: (row: T) => Promise<void>
}

interface HistoricalTextUpdateV1<T> {
  (id: number, patch: Partial<T>, scope?: WorldOwnerScopeLike): Promise<void>
  (id: number, patch: Partial<T>, scope: WorldOwnerScopeLike, confirmation: undefined, authority: HistoryWriteAuthority<T>): Promise<void>
  (id: number, patch: Partial<T>, scope: WorldOwnerScopeLike, confirmation: LocalSaveIntentV1): Promise<LocalSaveAckV1>
}
interface HistoricalStore {
  events: HistoricalTimelineEvent[]
  keywords: HistoricalKeyword[]
  loading: boolean
  loadedEventsScope: WorldOwnerScope | null
  loadedKeywordsScope: WorldOwnerScope | null
  loadingKeywords: boolean

  // ── 历史时间线事件 ──
  /** 加载某个项目的所有历史时间线事件（按数字化年份 year 升序排序） */
  loadEvents: (scope: WorldOwnerScopeLike) => Promise<void>
  /** 添加历史事件 */
  addEvent: (event: Omit<HistoricalTimelineEvent, 'createdAt' | 'updatedAt'>, scope?: WorldOwnerScopeLike, authority?: HistoryWriteAuthority<HistoricalTimelineEvent>) => Promise<number>
  /** 更新历史事件 */
  updateEvent: HistoricalTextUpdateV1<HistoricalTimelineEvent>
  /** 删除历史事件 */
  deleteEvent: (id: number, authority?: HistoryWriteAuthority<HistoricalTimelineEvent>) => Promise<void>

  // ── 历史关键词与细节 ──
  /** 加载某个项目的所有历史关键词 */
  loadKeywords: (scope: WorldOwnerScopeLike) => Promise<void>
  /** 添加历史关键词 */
  addKeyword: (keyword: Omit<HistoricalKeyword, 'createdAt' | 'updatedAt'>, scope?: WorldOwnerScopeLike, authority?: HistoryWriteAuthority<HistoricalKeyword>) => Promise<number>
  /** 更新历史关键词 */
  updateKeyword: HistoricalTextUpdateV1<HistoricalKeyword>
  /** 删除历史关键词 */
  deleteKeyword: (id: number, authority?: HistoryWriteAuthority<HistoricalKeyword>) => Promise<void>
}

function confirmedTextUpdateV1(table: 'historicalTimelineEvents' | 'historicalKeywords', id: number,
  patch: Record<string, unknown>, scope: WorldOwnerScopeLike | undefined, confirmation?: LocalSaveIntentV1) {
  if (!confirmation) return undefined
  if (Dexie.currentTransaction) throw new Error('历史本机保存确认需要独立提交。')
  const proof = historyTextSaveRequestV1(patch, confirmation)
  if (typeof scope !== 'object' || proof.identity.table !== table || !('recordId' in proof.identity)
    || proof.identity.recordId !== id || proof.identity.projectId !== scope.projectId || proof.identity.worldId !== scope.worldId)
    throw new Error('历史保存记录或作用域凭据无效。')
  return proof
}

const sameWorld = (left: WorldOwnerScope | null, right: WorldOwnerScope) => left?.projectId === right.projectId && left.worldId === right.worldId
let eventLoadSequence = 0
let keywordLoadSequence = 0

const eventIdentityFields = new Set(['id', 'projectId', 'worldId', 'workId', 'createdAt',
  getTableSpec('historicalTimelineEvents').resourceIdentity!.field])

function assertEventIdentityUnchanged(event: HistoricalTimelineEvent, patch: Partial<HistoricalTimelineEvent>): void {
  for (const [key, value] of Object.entries(patch)) {
    // Dexie.update also accepts dot paths such as resourceUid.suffix.
    const field = key.split('.')[0]
    if (eventIdentityFields.has(field) && (key !== field || value !== Reflect.get(event, field))) {
      throw new Error('历史事件的身份与归属不可通过编辑更改')
    }
  }
}

// This cache belongs to the currently selected history view, not to whichever
// author operation finishes last. Reuse the stores' owner/load-sequence pattern.
async function publishEvents(scope: WorldOwnerScope, request: number, get: () => HistoricalStore, set: (patch: Partial<HistoricalStore>) => void): Promise<void> {
  try {
    const events = (await readOwnedRows<HistoricalTimelineEvent>(scope, 'historicalTimelineEvents', { owner: 'world' }))
      .sort(compareHistoricalDatesV1)
    const project = await db.projects.get(scope.projectId)
    if (request !== eventLoadSequence || !sameWorld(get().loadedEventsScope, scope)) return
    if (project?.activeWorldId !== scope.worldId) {
      set({ events: [], loadedEventsScope: null, loading: false })
      return
    }
    set({ events, loading: false })
  } catch (error) {
    if (request === eventLoadSequence && sameWorld(get().loadedEventsScope, scope)) {
      console.error('[HistoricalStore] loadEvents failed:', error)
      set({ events: [], loadedEventsScope: null, loading: false })
    }
  }
}

// Author writes may be nested in a caller's larger atomic operation. Do not
// publish (or invalidate an older committed refresh) until the native root commits.
async function refreshEvents(scope: WorldOwnerScope, get: () => HistoricalStore, set: (patch: Partial<HistoricalStore>) => void): Promise<void> {
  if (!sameWorld(get().loadedEventsScope, scope)) return
  let transaction = Dexie.currentTransaction
  while (transaction?.parent) transaction = transaction.parent
  if (transaction?.db === db && transaction.mode === 'readwrite' && transaction.active) {
    const selectedRequest = eventLoadSequence
    transaction.on('complete', () => {
      if (selectedRequest === eventLoadSequence && sameWorld(get().loadedEventsScope, scope)) {
        void Dexie.ignoreTransaction(() => refreshEvents(scope, get, set))
      }
    })
    return
  }
  await publishEvents(scope, ++eventLoadSequence, get, set)
}

async function publishKeywords(scope: WorldOwnerScope, request: number, get: () => HistoricalStore, set: (patch: Partial<HistoricalStore>) => void): Promise<void> {
  try {
    const keywords = (await readOwnedRows<HistoricalKeyword>(scope, 'historicalKeywords', { owner: 'world' })).sort((a, b) => b.updatedAt - a.updatedAt)
    const project = await db.projects.get(scope.projectId)
    if (request !== keywordLoadSequence || !sameWorld(get().loadedKeywordsScope, scope)) return
    if (project?.activeWorldId !== scope.worldId) { set({ keywords: [], loadedKeywordsScope: null, loadingKeywords: false }); return }
    set({ keywords, loadingKeywords: false })
  } catch (error) {
    if (request === keywordLoadSequence && sameWorld(get().loadedKeywordsScope, scope)) {
      console.error('[HistoricalStore] loadKeywords failed:', error)
      set({ keywords: [], loadedKeywordsScope: null, loadingKeywords: false })
    }
  }
}

async function refreshKeywords(scope: WorldOwnerScope, get: () => HistoricalStore, set: (patch: Partial<HistoricalStore>) => void): Promise<void> {
  if (!sameWorld(get().loadedKeywordsScope, scope)) return
  let transaction = Dexie.currentTransaction
  while (transaction?.parent) transaction = transaction.parent
  if (transaction?.db === db && transaction.mode === 'readwrite' && transaction.active) {
    const selected = keywordLoadSequence
    transaction.on('complete', () => {
      if (selected === keywordLoadSequence && sameWorld(get().loadedKeywordsScope, scope)) void Dexie.ignoreTransaction(() => refreshKeywords(scope, get, set))
    })
    return
  }
  await publishKeywords(scope, ++keywordLoadSequence, get, set)
}

async function assertNewHistoryGroup(scope: WorldOwnerScope, groupId?: number | null) {
  if (groupId != null && !await assertRecordInScope(scope, 'worldGroups', await db.worldGroups.get(groupId), { owner: 'world' })) throw new Error('历史分区不属于指定 World。')
}

const historyAuthorityTables = [db.worldGroups, db.chapters, db.snapshots]

export const useHistoricalStore = create<HistoricalStore>((set, get) => ({
  events: [],
  keywords: [],
  loading: false,
  loadedEventsScope: null,
  loadedKeywordsScope: null,
  loadingKeywords: false,

  // ── 历史时间线事件 ──
  loadEvents: async (scopeInput) => {
    const request = ++eventLoadSequence
    set({ events: [], loadedEventsScope: null, loading: true })
    try {
      const scope = await resolveWorldOwnerScopeLike(scopeInput)
      if (request !== eventLoadSequence) return
      set({ loadedEventsScope: scope })
      await publishEvents(scope, request, get, set)
    } catch (error) {
      if (request === eventLoadSequence) {
        console.error('[HistoricalStore] loadEvents failed:', error)
        set({ events: [], loadedEventsScope: null, loading: false })
      }
    }
  },

  addEvent: async (event, scopeInput, authority) => {
    event = { ...event }; scopeInput = typeof scopeInput === 'object' ? { ...scopeInput } : scopeInput
    const { id, scope } = await db.transaction('rw', scopeTransactionTables(db.historicalTimelineEvents,
      ...(authority ? historyAuthorityTables : event.worldGroupId != null ? [db.worldGroups] : [])), async () => {
      const scope = await resolveWorldOwnerScopeLike(authority?.scope ?? scopeInput ?? event.projectId)
      if (scope.projectId !== event.projectId) throw new Error('历史事件工作区与目标不一致。')
      await authority?.assertCurrent()
      await assertNewHistoryGroup(scope, event.worldGroupId)
      const now = Date.now()
      const row = stampNewRecord(scope, 'historicalTimelineEvents', { ...event, createdAt: now, updatedAt: now }, { owner: 'world' })
      const id = await db.historicalTimelineEvents.add(row)
      if (authority) await Dexie.Promise.resolve(authority.record({ ...row, id }))
      return { id, scope }
    })
    await refreshEvents(scope, get, set)
    return id
  },

  updateEvent: (async (id: number, patch: Partial<HistoricalTimelineEvent>, scopeInput?: WorldOwnerScopeLike, intent?: LocalSaveIntentV1, authority?: HistoryWriteAuthority<HistoricalTimelineEvent>) => {
    patch = { ...patch }
    const confirmation = intent ? structuredClone(intent) : undefined
    const proof = confirmedTextUpdateV1('historicalTimelineEvents', id, patch, scopeInput, confirmation)
    const selectedScope = typeof scopeInput === 'object' ? { ...scopeInput } : scopeInput
    const shown = get().events.find(event => event.id === id)
    const scope = await db.transaction('rw', scopeTransactionTables(db.historicalTimelineEvents, ...(authority ? historyAuthorityTables : [])), async () => {
      const transaction = Dexie.currentTransaction!
      const table = transaction.table<HistoricalTimelineEvent, number>('historicalTimelineEvents')
      const event = await table.get(id)
      if (!event) {
        if (selectedScope != null) throw new Error('历史事件已不存在，输入已保留')
        return
      }
      const owner = await resolveWorldOwnerScopeLike(authority?.scope ?? selectedScope ?? shown?.projectId ?? event.projectId)
      if (!await assertRecordInScope(owner, 'historicalTimelineEvents', event, { owner: 'world' })) {
        if (selectedScope != null) throw new Error('历史事件不属于打开编辑时的世界，输入已保留')
        return
      }
      if (confirmation) await Dexie.waitFor(assertHistoryTextSaveExpectedV1(event, confirmation, transaction))
      await authority?.assertCurrent()
      const changes = { ...patch, updatedAt: Date.now() }
      assertEventIdentityUnchanged(event, changes)
      if (await table.update(id, changes) !== 1) throw new Error('历史事件保存未完成，输入已保留')
      if (confirmation && proof) await Dexie.waitFor(historyTextSaveAckV1(await table.get(id), confirmation, proof.raw))
      if (authority) await Dexie.Promise.resolve(authority.record({ ...event, ...changes, id }))
      return owner
    })
    const ack = confirmation && proof ? await readHistoryTextSaveAckV1(confirmation, proof.raw) : undefined
    if (scope) await refreshEvents(scope, get, set)
    return ack
  }) as HistoricalTextUpdateV1<HistoricalTimelineEvent>,

  deleteEvent: async (id, authority) => {
    const tables = scopeTransactionTables(...transactionTablesForReferenceCascade('historicalTimelineEvents'), ...(authority ? historyAuthorityTables : []))
    const scope = await db.transaction('rw', tables, async () => {
      const event = await db.historicalTimelineEvents.get(id)
      if (!event) return
      const owner = await resolveWorldOwnerScopeLike(authority?.scope ?? event.projectId)
      if (!await assertRecordInScope(owner, 'historicalTimelineEvents', event, { owner: 'world' })) return
      await authority?.assertCurrent()
      await cascadeRegisteredReferences('historicalTimelineEvents', id)
      await db.historicalTimelineEvents.delete(id)
      if (authority) await Dexie.Promise.resolve(authority.record(event))
      return owner
    })
    if (scope) await refreshEvents(scope, get, set)
  },

  // ── 历史关键词与细节 ──
  loadKeywords: async (scopeInput) => {
    const request = ++keywordLoadSequence
    set({ keywords: [], loadedKeywordsScope: null, loadingKeywords: true })
    try {
      const scope = await resolveWorldOwnerScopeLike(scopeInput)
      if (request !== keywordLoadSequence) return
      set({ loadedKeywordsScope: scope })
      await publishKeywords(scope, request, get, set)
    } catch (err) {
      if (request === keywordLoadSequence) {
        console.error('[HistoricalStore] loadKeywords failed:', err)
        set({ keywords: [], loadedKeywordsScope: null, loadingKeywords: false })
      }
    }
  },

  addKeyword: async (keyword, scopeInput, authority) => {
    const caller = Dexie.currentTransaction
    keyword = { ...keyword }; scopeInput = typeof scopeInput === 'object' ? { ...scopeInput } : scopeInput
    const { id, scope } = await db.transaction('rw', scopeTransactionTables(db.historicalKeywords,
      ...(authority ? historyAuthorityTables : keyword.worldGroupId != null ? [db.worldGroups] : [])), async () => {
      const scope = await resolveWorldOwnerScopeLike(authority?.scope ?? scopeInput ?? keyword.projectId)
      if (scope.projectId !== keyword.projectId) throw new Error('历史关键词工作区与目标不一致。')
      await authority?.assertCurrent()
      await assertNewHistoryGroup(scope, keyword.worldGroupId)
      const now = Date.now()
      const row = stampNewRecord(scope, 'historicalKeywords', { ...keyword, createdAt: now, updatedAt: now }, { owner: 'world' }) as HistoricalKeyword
      const id = await db.historicalKeywords.add(row) as number
      if (authority) await Dexie.Promise.resolve(authority.record({ ...row, id }))
      return { id, scope }
    })
    if (!caller && !get().loadedKeywordsScope && !get().loadingKeywords) await get().loadKeywords(scope)
    else await refreshKeywords(scope, get, set)
    return id
  },

  updateKeyword: (async (id: number, patch: Partial<HistoricalKeyword>, scopeInput?: WorldOwnerScopeLike, intent?: LocalSaveIntentV1, authority?: HistoryWriteAuthority<HistoricalKeyword>) => {
    patch = { ...patch }
    const confirmation = intent ? structuredClone(intent) : undefined
    const proof = confirmedTextUpdateV1('historicalKeywords', id, patch, scopeInput, confirmation)
    // Existing callers keep their lookup API. Text editors supply their frozen
    // World owner so a late save cannot follow a newly selected active World.
    const selectedScope = authority?.scope ?? (typeof scopeInput === 'object' ? { ...scopeInput } : scopeInput)
    if (selectedScope != null) {
      const next = await db.transaction('rw', scopeTransactionTables(db.historicalKeywords, ...(authority ? historyAuthorityTables : [])), async () => {
        const transaction = Dexie.currentTransaction!
        const table = transaction.table<HistoricalKeyword, number>('historicalKeywords')
        const scope = await resolveWorldOwnerScopeLike(selectedScope)
        const current = await table.get(id)
        if (!current) throw new Error('历史关键词已不存在，输入已保留')
        if (!await assertRecordInScope(scope, 'historicalKeywords', current, { owner: 'world' })) {
          throw new Error('历史关键词不属于打开编辑时的世界，输入已保留')
        }
        const immutable = new Set(['id', 'projectId', 'worldId', 'workId', 'createdAt', getTableSpec('historicalKeywords').resourceIdentity?.field])
        for (const [key, value] of Object.entries(patch)) {
          if (immutable.has(key.split('.')[0]) && (key.includes('.') || value !== Reflect.get(current, key))) {
            throw new Error('历史关键词的身份与归属不可通过编辑更改')
          }
        }
        if (confirmation) await Dexie.waitFor(assertHistoryTextSaveExpectedV1(current, confirmation, transaction))
        await authority?.assertCurrent()
        const changes = { ...patch, updatedAt: Date.now() }
        if (await table.update(id, changes) !== 1) throw new Error('历史关键词保存未完成，输入已保留')
        if (confirmation && proof) await Dexie.waitFor(historyTextSaveAckV1(await table.get(id), confirmation, proof.raw))
        if (authority) await Dexie.Promise.resolve(authority.record({ ...current, ...changes, id }))
        return { changes, scope }
      })
      const ack = confirmation && proof ? await readHistoryTextSaveAckV1(confirmation, proof.raw) : undefined
      await refreshKeywords(next.scope, get, set)
      return ack
    }
    const existingRecord = get().keywords.find(keyword => keyword.id === id)
      ?? await db.historicalKeywords.get(id)
    if (!existingRecord) return
    const scope = await resolveWorldOwnerScopeLike(existingRecord.projectId)
    const current = await db.historicalKeywords.get(id)
    if (!current || !await assertRecordInScope(scope, 'historicalKeywords', current, { owner: 'world' })) return
    const now = Date.now()
    const next = {
      ...patch,
      updatedAt: now,
    }
    await db.historicalKeywords.update(id, next)
    await refreshKeywords(scope, get, set)
  }) as HistoricalTextUpdateV1<HistoricalKeyword>,

  deleteKeyword: async (id, authority) => {
    if (authority) {
      const scope = await db.transaction('rw', scopeTransactionTables(db.historicalKeywords, ...historyAuthorityTables), async () => {
        const scope = await resolveWorldOwnerScopeLike(authority.scope)
        const keyword = await db.historicalKeywords.get(id)
        if (!keyword || !await assertRecordInScope(scope, 'historicalKeywords', keyword, { owner: 'world' })) throw new Error('历史关键词已变化。')
        await authority.assertCurrent()
        await db.historicalKeywords.delete(id)
        await Dexie.Promise.resolve(authority.record(keyword))
        return scope
      })
      await refreshKeywords(scope, get, set)
      return
    }
    const existingRecord = await db.historicalKeywords.get(id)
    if (!existingRecord) return
    const scope = await resolveWorldOwnerScopeLike(existingRecord.projectId)
    const keyword = await db.historicalKeywords.get(id)
    if (!keyword || !await assertRecordInScope(scope, 'historicalKeywords', keyword, { owner: 'world' })) return
    await db.historicalKeywords.delete(id)
    await refreshKeywords(scope, get, set)
  },
}))
