import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { transactionTablesForReferenceCascade } from '../lib/registry/lifecycle'
import { cascadeRegisteredReferences } from '../lib/workspace/lifecycle'
/**
 * 故事进程年表 store — Phase 25.5.2-a
 */
import { create } from 'zustand'
import { db } from '../lib/db/schema'
import { FIELD_BY_TARGET } from '../lib/registry/field-registry'
import type { StoryTimelineEvent, WorkspaceScope } from '../lib/types'
import { assertRecordInScope, readOwnedRows, resolveScopeLike, scopeTransactionTables, stampNewRecord, type WorkspaceScopeLike } from '../lib/workspace/scope'

export interface StoryTimelineWriteAuthority {
  scope: WorkspaceScope
  assertCurrent: () => Promise<void>
  record: (row: StoryTimelineEvent & { id: number }) => Promise<void>
}

const authorFields = new Set((FIELD_BY_TARGET.get('storyTimelineEvents') ?? []).filter(field => !field.adoptionPolicy).map(field => field.field))
async function checkGuardedTimelineFields(scope: WorkspaceScope, fields: Partial<StoryTimelineEvent>) {
  if (Object.keys(fields).some(field => !authorFields.has(field))) throw new SfProjectCopyError('/source_c38daefa2e48002e46151dc9', '故事年表修改包含身份、归属或未登记作者字段。')
  if (fields.chapterId != null) {
    const chapter = await db.chapters.get(fields.chapterId)
    if (!chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' }) || fields.chapterTitle !== chapter.title)
      throw new SfProjectCopyError('/source_5b4081606dc4e44f0783d30d', '故事年表来源章节已变化或不属于当前作品。')
  }
}

interface StoryTimelineStore {
  events: StoryTimelineEvent[]
  loading: boolean
  loadedScope: WorkspaceScope | null

  loadAll: (scope: WorkspaceScopeLike) => Promise<void>
  addEvent: (e: Omit<StoryTimelineEvent, 'id' | 'createdAt'>, scope?: WorkspaceScopeLike, authority?: StoryTimelineWriteAuthority) => Promise<number>
  addEvents: (es: Omit<StoryTimelineEvent, 'id' | 'createdAt'>[]) => Promise<void>
  updateEvent: (id: number, patch: Partial<StoryTimelineEvent>, authority?: StoryTimelineWriteAuthority) => Promise<void>
  deleteEvent: (id: number, authority?: StoryTimelineWriteAuthority) => Promise<void>
  deleteByChapter: (scope: WorkspaceScopeLike, chapterId: number) => Promise<void>
}

const now = () => Date.now()
let loadSequence = 0
const sameWork = (left: WorkspaceScope | null, right: WorkspaceScope) => left?.projectId === right.projectId && left.worldId === right.worldId && left.workId === right.workId

export const useStoryTimelineStore = create<StoryTimelineStore>((set, get) => ({
  events: [],
  loading: false,
  loadedScope: null,

  loadAll: async (scopeInput) => {
    const sequence = ++loadSequence
    set({ loading: true })
    try {
      const scope = await resolveScopeLike(scopeInput)
      const events = await readOwnedRows<StoryTimelineEvent>(scope, 'storyTimelineEvents', { owner: 'work' })
      if (sequence === loadSequence) set({ events, loading: false, loadedScope: scope })
    } catch (error) {
      if (sequence === loadSequence) set({ loading: false })
      throw error
    }
  },

  addEvent: async (e, scopeInput, authority) => {
    const scope = await resolveScopeLike(authority?.scope ?? scopeInput ?? e.projectId)
    const stamped = stampNewRecord(scope, 'storyTimelineEvents', { ...e, createdAt: now() } as StoryTimelineEvent, { owner: 'work' }) as StoryTimelineEvent
    const id = authority ? await db.transaction('rw', scopeTransactionTables(db.storyTimelineEvents, db.chapters, db.snapshots), async () => {
      const { projectId, ...fields } = e
      if (projectId !== scope.projectId) throw new SfProjectCopyError('/source_f9b986155b190a1d253daf64', '故事年表创建作用域不匹配。')
      await authority.assertCurrent()
      await checkGuardedTimelineFields(scope, fields)
      const savedId = await db.storyTimelineEvents.add(stamped)
      const actual = await db.storyTimelineEvents.get(savedId)
      if (!actual) throw new SfProjectCopyError('/source_ed2df16ce5a3f123ebf72cca', '未读到保存的故事年表。')
      await authority.record({ ...actual, id: savedId })
      return savedId
    }) : await db.storyTimelineEvents.add(stamped)
    if (!authority || sameWork(get().loadedScope, scope)) {
      set({ events: [...get().events, { ...stamped, id }] })
    }
    return id
  },

  addEvents: async (es) => {
    if (es.length === 0) return
    const ts = now()
    const scope = await resolveScopeLike(es[0].projectId)
    if (es.some(e => e.projectId !== scope.projectId)) throw new SfProjectCopyError("/source_ae27983e78dee7eff0d4b3d9", '[StoryTimeline] 批量写入跨工作区')
    const rows = es.map(e => stampNewRecord(scope, 'storyTimelineEvents', { ...e, createdAt: ts } as StoryTimelineEvent, { owner: 'work' })) as StoryTimelineEvent[]
    const ids = await db.storyTimelineEvents.bulkAdd(rows, { allKeys: true }) as number[]
    set({ events: [...get().events, ...rows.map((r, i) => ({ ...r, id: ids[i] }))] })
  },

  updateEvent: async (id, patch, authority) => {
    const selected = (authority ? undefined : get().events.find(event => event.id === id)) ?? await db.storyTimelineEvents.get(id)
    if (!selected && !authority) return
    const scope = await resolveScopeLike(authority?.scope ?? selected!.projectId)
    const actual = await db.transaction('rw', scopeTransactionTables(db.storyTimelineEvents, ...(authority ? [db.chapters, db.snapshots] : [])), async () => {
      if (authority) await authority.assertCurrent()
      const current = await db.storyTimelineEvents.get(id)
      if (!current || !await assertRecordInScope(scope, 'storyTimelineEvents', current, { owner: 'work' })) {
        if (!authority) return
        throw new SfProjectCopyError('/source_c2c39a5399adad130f452103', '原故事年表记录已变化。')
      }
      if (authority) await checkGuardedTimelineFields(scope, patch)
      if (await db.storyTimelineEvents.update(id, patch) !== 1) throw new SfProjectCopyError('/source_ab7cab4b79fb6758033714c1', '故事年表写入0行。')
      const actual = await db.storyTimelineEvents.get(id)
      if (!actual || !await assertRecordInScope(scope, 'storyTimelineEvents', actual, { owner: 'work' })) throw new SfProjectCopyError('/source_27390f521fc649d862d0719f', '未读到原作品更新后的年表。')
      if (authority) await authority.record({ ...actual, id })
      return actual
    })
    if (actual) set({ events: get().events.map(event => event.id === id ? actual : event) })
  },

  deleteEvent: async (id, authority) => {
    const current = (authority ? undefined : get().events.find(e => e.id === id)) ?? await db.storyTimelineEvents.get(id)
    if (!current) return
    const scope = await resolveScopeLike(authority?.scope ?? current.projectId)
    if (!await assertRecordInScope(scope, 'storyTimelineEvents', current, { owner: 'work' })) return
    const tables = transactionTablesForReferenceCascade('storyTimelineEvents')
    await db.transaction('rw', scopeTransactionTables(...tables, ...(authority ? [db.snapshots] : [])), async () => {
      if (authority) await authority.assertCurrent()
      const original = await db.storyTimelineEvents.get(id)
      if (!original) return
      if (!await assertRecordInScope(scope, 'storyTimelineEvents', original, { owner: 'work' })) throw new SfProjectCopyError('/source_36b977a3a721722d6ff0312d', '故事年表归属已变化。')
      await cascadeRegisteredReferences('storyTimelineEvents', id)
      await db.storyTimelineEvents.delete(id)
      if (authority) await authority.record({ ...original, id })
    })
    set({ events: get().events.filter(e => e.id !== id) })
  },

  deleteByChapter: async (scopeInput, chapterId) => {
    const scope = await resolveScopeLike(scopeInput)
    const projectId = scope.projectId
    const toDelete: StoryTimelineEvent[] = []
    for (const event of get().events) {
      if (event.projectId === projectId && event.chapterId === chapterId && event.id != null
        && await assertRecordInScope(scope, 'storyTimelineEvents', event, { owner: 'work' })) toDelete.push(event)
    }
    await db.transaction('rw', transactionTablesForReferenceCascade('storyTimelineEvents'), async () => {
      for (const event of toDelete) await cascadeRegisteredReferences('storyTimelineEvents', event.id!)
      await db.storyTimelineEvents.bulkDelete(toDelete.map(e => e.id!).filter(Boolean))
    })
    const deletedIds = new Set(toDelete.map(e => e.id))
    set({ events: get().events.filter(e => !deletedIds.has(e.id)) })
  },
}))
