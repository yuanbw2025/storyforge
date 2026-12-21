import type { LangCode } from '../i18n/catalog'
import { formatProjectCopyText } from '../i18n/project-copy-value'
import { ProjectCopyError } from '../i18n/project-copy-value'
/**
 * 情感节拍卡 Store — 管理章节的情感节拍规划
 */
import { create } from 'zustand'
import type { Table } from 'dexie'
import { db } from '../lib/db/schema'
import type { EmotionBeatCard, EmotionBeat, WorkspaceScope } from '../lib/types'
import { stringifyBeats, parseBeats } from '../lib/types/emotion-beat'
import {
  assertRecordInScope,
  readOwnedRows,
  resolveReadScopeLike,
  resolveScopeLike,
  scopeTransactionTables,
  stampNewRecord,
  type WorkspaceScopeLike,
} from '../lib/workspace/scope'

const now = () => Date.now()

export interface EmotionBeatWriteAuthority {
  scope: WorkspaceScope
  additionalUpdateTables?: Table[]
  assertCurrent: () => Promise<void>
  record: (card: DBEmotionBeatCard & { id: number }) => Promise<void>
}

const sameWork = (left: WorkspaceScope | null, right: WorkspaceScope) => left?.projectId === right.projectId && left.worldId === right.worldId && left.workId === right.workId

interface EmotionBeatStore {
  cards: EmotionBeatCard[]
  loading: boolean
  loadedScope: WorkspaceScope | null

  loadAll: (scope: WorkspaceScopeLike) => Promise<void>
  getByChapter: (chapterId: number) => EmotionBeatCard | undefined
  saveCard: (card: Omit<EmotionBeatCard, 'id' | 'createdAt' | 'updatedAt'>, authority?: EmotionBeatWriteAuthority) => Promise<number>
  updateCard: (id: number, data: Partial<EmotionBeatCard>, authority?: EmotionBeatWriteAuthority) => Promise<void>
  deleteCard: (id: number, authority?: EmotionBeatWriteAuthority) => Promise<void>

  /** 构建用于 AI 注入的节拍卡文本 */
  buildBeatContext: (chapterId: number, locale?: LangCode) => string
}

// DB 中 beats 字段存 JSON 字符串，运行时是 EmotionBeat[]
// 需要序列化/反序列化处理
export interface DBEmotionBeatCard extends Omit<EmotionBeatCard, 'beats'> {
  beats: string
}

function fromDB(row: DBEmotionBeatCard): EmotionBeatCard {
  return { ...row, beats: parseBeats(row.beats as string) }
}

function toBeatString(beats: EmotionBeat[]): string {
  return stringifyBeats(beats)
}

export const useEmotionBeatStore = create<EmotionBeatStore>((set, get) => ({
  cards: [],
  loading: false,
  loadedScope: null,

  loadAll: async (scopeInput) => {
    set({ loading: true })
    try {
      const scope = await resolveReadScopeLike(scopeInput)
      const rows = await readOwnedRows<DBEmotionBeatCard>(scope, 'emotionBeatCards', { owner: 'work' })
      set({ cards: rows.map(fromDB), loading: false, loadedScope: scope })
      console.log(`[EmotionBeat] 加载 ${rows.length} 张节拍卡`)
    } catch (err) {
      console.error('[EmotionBeat] loadAll 失败:', err)
      set({ loading: false })
    }
  },

  getByChapter: (chapterId: number) => {
    return get().cards.find(c => c.chapterId === chapterId)
  },

  saveCard: async (card, authority) => {
    try {
      const scope = authority?.scope ?? await resolveScopeLike(card.projectId)
      const dbCard = stampNewRecord(scope, 'emotionBeatCards', {
        ...card,
        beats: toBeatString(card.beats),
        createdAt: now(),
        updatedAt: now(),
      }, { owner: 'work' })

      const saved = await db.transaction('rw', scopeTransactionTables(db.emotionBeatCards, db.chapters,
        ...(authority ? [db.outlineNodes, db.worldGroups, db.snapshots] : [])), async () => {
        if (authority) await authority.assertCurrent()
        const chapter = await db.chapters.get(card.chapterId)
        if (scope.projectId !== card.projectId || !chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' }))
          throw new ProjectCopyError('/source_4e829fb9b8555750ab198cf8', '情感节拍卡关联章节不属于当前作品')
        const existing = (await readOwnedRows<DBEmotionBeatCard>(scope, 'emotionBeatCards', { owner: 'work' }))
          .find(row => row.chapterId === card.chapterId)
        let id: number
        if (existing?.id) {
          if (authority) throw new ProjectCopyError('/source_fd53c0ee152f9a3c0f2ca2ee', '本章已保存情感节拍卡，请读取现有卡后明确修改。')
          if (await db.emotionBeatCards.update(existing.id, dbCard as any) !== 1) throw new ProjectCopyError('/source_3857bc8fb8698a918ac03edb', '情感节拍卡未保存。')
          id = existing.id
        } else id = await db.emotionBeatCards.add(dbCard as any)
        const actual = await db.emotionBeatCards.get(id) as unknown as DBEmotionBeatCard | undefined
        if (!actual || !await assertRecordInScope(scope, 'emotionBeatCards', actual, { owner: 'work' })) throw new ProjectCopyError('/source_77bae2fac2d199b63f31e036', '未读到保存的情感节拍卡。')
        if (authority) await authority.record({ ...actual, id })
        return { actual: { ...actual, id }, existing: Boolean(existing?.id) }
      })
      if (!authority || sameWork(get().loadedScope, scope)) {
        const actual = fromDB(saved.actual)
        set({ cards: saved.existing ? get().cards.map(row => row.id === actual.id ? actual : row) : [...get().cards, actual] })
      }
      return saved.actual.id
    } catch (err) {
      console.error('[EmotionBeat] saveCard 失败:', err)
      throw err
    }
  },

  updateCard: async (id, data, authority) => {
    try {
      const existingRecord = await db.emotionBeatCards.get(id)
      if (!existingRecord && !authority) return
      const scope = authority?.scope ?? await resolveScopeLike(existingRecord!.projectId)
      const saved = await db.transaction('rw', scopeTransactionTables(db.emotionBeatCards,
        ...(authority ? [db.outlineNodes, db.chapters, db.worldGroups, db.snapshots] : []),
        ...(authority?.additionalUpdateTables ?? [])), async () => {
        if (authority) {
          if (Object.keys(data).some(key => key !== 'beats' && key !== 'overallArc')) throw new ProjectCopyError('/source_521a7ba3119373fdc38ff347', '只能保存情感节拍字段。')
          await authority.assertCurrent()
        }
        const current = await db.emotionBeatCards.get(id)
        if (!current || !await assertRecordInScope(scope, 'emotionBeatCards', current, { owner: 'work' })) {
          if (authority) throw new ProjectCopyError('/source_60ebfeb0991bbe087bd8b409', '原情感节拍卡已变化。')
          return undefined
        }
        const patch: Record<string, unknown> = { ...data, updatedAt: now(), ...(data.beats && { beats: toBeatString(data.beats) }) }
        if (await db.emotionBeatCards.update(id, patch as any) !== 1) throw new ProjectCopyError('/source_3857bc8fb8698a918ac03edb', '情感节拍卡未保存。')
        const actual = await db.emotionBeatCards.get(id) as unknown as DBEmotionBeatCard | undefined
        if (!actual || !await assertRecordInScope(scope, 'emotionBeatCards', actual, { owner: 'work' })) throw new ProjectCopyError('/source_77bae2fac2d199b63f31e036', '未读到保存的情感节拍卡。')
        if (authority) await authority.record({ ...actual, id })
        return fromDB(actual)
      })
      if (saved && (!authority || sameWork(get().loadedScope, scope))) set({ cards: get().cards.map(row => row.id === id ? saved : row) })
    } catch (err) {
      console.error('[EmotionBeat] updateCard 失败:', id, err)
      throw err
    }
  },

  deleteCard: async (id, authority) => {
    try {
      const existingRecord = await db.emotionBeatCards.get(id)
      if (!existingRecord && !authority) return
      const scope = authority?.scope ?? await resolveScopeLike(existingRecord!.projectId)
      const removed = await db.transaction('rw', scopeTransactionTables(db.emotionBeatCards,
        ...(authority ? [db.outlineNodes, db.chapters, db.worldGroups, db.snapshots] : [])), async () => {
        if (authority) await authority.assertCurrent()
        const current = await db.emotionBeatCards.get(id) as unknown as DBEmotionBeatCard | undefined
        if (!current || !await assertRecordInScope(scope, 'emotionBeatCards', current, { owner: 'work' })) {
          if (authority) throw new ProjectCopyError('/source_60ebfeb0991bbe087bd8b409', '原情感节拍卡已变化。')
          return false
        }
        await db.emotionBeatCards.delete(id)
        if (authority) await authority.record({ ...current, id })
        return true
      })
      if (removed && (!authority || sameWork(get().loadedScope, scope))) set({ cards: get().cards.filter(row => row.id !== id) })
    } catch (err) {
      console.error('[EmotionBeat] deleteCard 失败:', id, err)
      throw err
    }
  },

  buildBeatContext: (chapterId: number, locale?: LangCode) => {
    const card = get().cards.find(c => c.chapterId === chapterId)
    if (!card || !card.beats.length) return ''

    const parts: string[] = [formatProjectCopyText(locale, '/source_4e2d4a5e773fdd12cfd6f44a', `【本章情感节拍规划】`)]
    if (card.overallArc) parts.push(((p0) => formatProjectCopyText(locale, '/source_d0b9547f37c05f00fedb1cba', `整体弧线：${p0}`, { p0 }))(`${(card.overallArc)}`))
    parts.push('')
    for (const beat of card.beats) {
      parts.push(`▸ ${beat.label}`)
      if (beat.sceneGoal) parts.push(((p0) => formatProjectCopyText(locale, '/source_457ccd24b2702228efe02dfe', `  场景目标：${p0}`, { p0 }))(`${(beat.sceneGoal)}`))
      if (beat.emotionTone) parts.push(((p0) => formatProjectCopyText(locale, '/source_5d76160856e1d5b0a2c89ce1', `  情感基调：${p0}`, { p0 }))(`${(beat.emotionTone)}`))
      if (beat.readerFeeling) parts.push(((p0) => formatProjectCopyText(locale, '/source_dbedca8cdf8d2757b97dcdce', `  读者感受：${p0}`, { p0 }))(`${(beat.readerFeeling)}`))
      if (beat.characterGrowth) parts.push(((p0) => formatProjectCopyText(locale, '/source_f3402d47a4ed727bda53df32', `  角色变化：${p0}`, { p0 }))(`${(beat.characterGrowth)}`))
    }

    return parts.join('\n')
  },
}))
