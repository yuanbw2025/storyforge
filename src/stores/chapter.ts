import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../i18n/project-copy-value"
import { create } from 'zustand'
import Dexie, { type Transaction } from 'dexie'
import { db } from '../lib/db/schema'
import { ChapterOpeningConflictV1, readChapterOpeningV1 } from '../lib/chapters/opening'
import { cascadeDeleteChapterRecords } from '../lib/chapters/lifecycle'
import type { Chapter, WorkspaceScope } from '../lib/types'
import { assertRecordInScope, readOwnedRows, resolveReadScopeLike, resolveScopeLike, scopeTransactionTables, stampNewRecord, type WorkspaceScopeLike } from '../lib/workspace/scope'
import { coordinatePendingEditV1 } from '../lib/authoring/pending-edit-coordinator'
import { assertRecordTextSaveExpectedV1, recordTextSaveAckV1, recordTextSaveRequestV1 } from '../lib/authoring/record-text-save-evidence'
import type { LocalSaveAckV1, LocalSaveIntentV1 } from '../lib/authoring/local-save-evidence'
import type { AuthorRecordTransactionV1 } from '../lib/authoring/author-record-transaction'
import { canonicalStringify } from '../lib/agent/run/hash'
import { assertChapterEditorSavedV1 } from '../lib/authoring/chapter-editor-save'
import { CHAPTER_STATUS_VALUES } from '../lib/types/outline'
import type { NarrativeSummaryNode } from '../lib/types/narrative-summary'

type NewChapterContent = Omit<Chapter, 'id' | 'projectId' | 'outlineNodeId' | 'createdAt' | 'updatedAt'>
interface ChapterOpeningOptions {
  scope: WorkspaceScope
  expectedOutline: string
  expectedChapterId: number | null
  newChapterUid?: string
  assertCommitAuthority: (transaction: Transaction) => Promise<void>
}

type ChapterStatusPatch = Pick<Chapter, 'content' | 'wordCount' | 'status'>
type ChapterStatusWriteOptions = { scope: WorkspaceScope; changeStatus: true; authority?: AuthorRecordTransactionV1<Chapter>; confirmation?: undefined }
type ChapterPerspectivePatch = { perspectiveCharacterId: number | null }
type ChapterPerspectiveWriteOptions = { scope: WorkspaceScope; changePerspective: true; authority: AuthorRecordTransactionV1<Chapter>; confirmation?: undefined }
type ChapterWriterOptions = { scope: WorkspaceScope; confirmation: LocalSaveIntentV1 }
  | { scope: WorkspaceScope; authority: AuthorRecordTransactionV1<Chapter>; confirmation?: undefined }
  | ChapterStatusWriteOptions
  | ChapterPerspectiveWriteOptions

interface ChapterAuthorUpdateV1 {
  (id: number, data: Partial<Chapter>): Promise<void>
  (id: number, data: Partial<Chapter>, options: { scope: WorkspaceScope; confirmation: LocalSaveIntentV1 }): Promise<LocalSaveAckV1>
  (id: number, data: Pick<Chapter, 'notes'>, options: { scope: WorkspaceScope; authority: AuthorRecordTransactionV1<Chapter> }): Promise<void>
  (id: number, data: ChapterStatusPatch, options: ChapterStatusWriteOptions): Promise<void>
  (id: number, data: ChapterPerspectivePatch, options: ChapterPerspectiveWriteOptions): Promise<void>
}
const sameWork = (a: WorkspaceScope | null, b: WorkspaceScope) => a?.projectId === b.projectId && a.worldId === b.worldId && a.workId === b.workId
let loadSequence = 0, writeRevision = 0

interface ChapterStore {
  chapters: Chapter[]
  currentChapter: Chapter | null
  loading: boolean
  loadedScope: WorkspaceScope | null

  loadAll: (scope: WorkspaceScopeLike) => Promise<void>
  selectChapter: (id: number) => void
  addChapter: (ch: Omit<Chapter, 'id' | 'createdAt' | 'updatedAt'>) => Promise<number>
  getOrCreateByOutlineNode: (
    projectId: number,
    outlineNodeId: number,
    create?: NewChapterContent,
    options?: ChapterOpeningOptions,
  ) => Promise<Chapter>
  updateChapter: ChapterAuthorUpdateV1
  /** adopt()/事务写回后只刷新内存，不重复写数据库。 */
  refreshChapter: (id: number) => Promise<void>
  deleteChapter: (id: number) => Promise<void>
  /**
   * 章节删除的【唯一入口】(Phase 0.7)。
   * 删 chapters + 紧耦合子表(emotionBeatCards),并更新内存。
   * 单章删除与复合大纲删除共用 cascadeDeleteChapterRecords。
   * 大纲在自己的外层事务中调用该唯一生命周期，整棵树提交后才刷新缓存。
   */
  cascadeDeleteChapters: (ids: number[]) => Promise<void>
}

const now = () => Date.now()

async function invalidateChapterSummaries(scope: WorkspaceScope, chapterId: number) {
  const rows = await readOwnedRows<NarrativeSummaryNode>(scope, 'narrativeSummaryNodes', { owner: 'work' })
  for (const node of rows) {
    if (node.id != null && (node.level === 'book' || node.level === 'volume' || node.sourceChapterId === chapterId)) {
      await db.narrativeSummaryNodes.update(node.id, { status: 'stale', updatedAt: now() })
    }
  }
}

export const useChapterStore = create<ChapterStore>((set, get) => ({
  chapters: [],
  currentChapter: null,
  loading: false,
  loadedScope: null,

  loadAll: async (scopeInput: WorkspaceScopeLike) => {
    const request = ++loadSequence
    set({ loading: true })
    try {
      const scope = await resolveReadScopeLike(typeof scopeInput === 'number' ? scopeInput : { ...scopeInput })
      let chapters: Chapter[] = [], observed = -1
      for (let attempt = 0; attempt < 3; attempt++) {
        observed = writeRevision
        chapters = await readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' })
        if (request !== loadSequence) return
        if (observed === writeRevision) break
      }
      if (observed !== writeRevision) throw new SfProjectCopyError("/source_2fd39f0b7e4af38badd96fb4", '读取期间章节持续变化，请重新读取。')
      if (request === loadSequence) set({ chapters: chapters.sort((a, b) => a.order - b.order), loadedScope: scope, loading: false })
    } catch (cause) { if (request === loadSequence) set({ loading: false }); throw cause }
  },

  selectChapter: (id: number) => {
    const ch = get().chapters.find(c => c.id === id) || null
    set({ currentChapter: ch })
  },

  addChapter: async (ch) => {
    const newCh = stampNewRecord(await resolveScopeLike(ch.projectId), 'chapters', {
      ...ch, createdAt: now(), updatedAt: now(),
    } as Chapter, { owner: 'work' })
    const id = await db.chapters.add(newCh) as number
    const withId = { ...newCh, id }
    set({ chapters: [...get().chapters, withId] })
    return id
  },

  getOrCreateByOutlineNode: async (projectId, outlineNodeId, create, options) => {
    const scope = await resolveScopeLike(options?.scope ?? projectId)
    if (scope.projectId !== projectId) throw new ChapterOpeningConflictV1(new ProjectCopyText('/source_b7b1e52d5e6b00abd3d82bc5', '章节与当前作品不一致。'))
    const { chapter, created } = await db.transaction('rw', scopeTransactionTables(db.chapters, db.outlineNodes), async transaction => {
      if (options) await Dexie.waitFor(options.assertCommitAuthority(transaction))
      const opening = await readChapterOpeningV1(scope, outlineNodeId, transaction)
      if (!opening || options && (canonicalStringify(opening.outline) !== options.expectedOutline
        || (opening.chapter?.id ?? null) !== options.expectedChapterId)) throw new ChapterOpeningConflictV1(new ProjectCopyText('/source_8ac39174fcaaf2a98682e866', '章纲或对应的正文已变化，请重新打开。'))
      if (opening.chapter?.id) return { chapter: opening.chapter, created: false }
      const initial = create ?? {
        title: opening.outline.title, content: '', wordCount: 0, status: 'outline', notes: '',
        order: (await readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' })).length,
      }
      const ts = now()
      const newChapter = stampNewRecord(scope, 'chapters', {
        ...initial,
        ...(options?.newChapterUid && { ragDocumentId: options.newChapterUid }),
        projectId,
        outlineNodeId,
        createdAt: ts,
        updatedAt: ts,
      }, { owner: 'work' }) as Chapter
      const id = await db.chapters.add(newChapter) as number
      return { chapter: { ...newChapter, id }, created: true }
    })

    if (created) writeRevision++
    if (get().loadedScope !== null && !sameWork(get().loadedScope, scope)) return chapter
    const current = get().chapters
    const known = current.some(row => row.id === chapter.id)
    set({
      chapters: known
        ? current.map(row => row.id === chapter.id ? chapter : row)
        : [...current, chapter],
    })
    return chapter
  },

  updateChapter: ((id: number, input: Partial<Chapter>, options?: ChapterWriterOptions) => {
    const data = structuredClone(input)
    const config = options && { scope: { ...options.scope }, confirmation: structuredClone(options.confirmation),
      changeStatus: 'changeStatus' in options && options.changeStatus,
      changePerspective: 'changePerspective' in options && options.changePerspective,
      authority: 'authority' in options ? options.authority : undefined }
    const selected = (async () => {
      if (config) return resolveScopeLike(config.scope)
      const initial = await db.chapters.get(id)
      if (!initial?.projectId) throw new SfProjectCopyError("/source_4ec614b2d1b03bc9ed6b47eb", '原章节已不存在；修改仍保留，请重新读取后重试。')
      return resolveScopeLike(initial.projectId)
    })()
    void selected.catch(() => undefined)
    return coordinatePendingEditV1({
      key: `chapter:${id}`,
      persist: async () => {
        const scope = await selected
        if (config) {
          if (Dexie.currentTransaction) throw new SfProjectCopyError("/source_58f85ea59c95807c3fbc4e7d", '章节保存确认需要独立提交。')
          const { authority, confirmation, changeStatus, changePerspective } = config
          const proof = confirmation && recordTextSaveRequestV1('chapters', id, data, config.scope, confirmation)
          const statusPatch = changeStatus && Object.keys(data).length === 3 && typeof data.content === 'string'
            && typeof data.wordCount === 'number' && Number.isSafeInteger(data.wordCount) && data.wordCount >= 0
            && data.status !== undefined && CHAPTER_STATUS_VALUES.includes(data.status)
          const perspectivePatch = changePerspective && Object.keys(data).length === 1
            && (data.perspectiveCharacterId === null || (typeof data.perspectiveCharacterId === 'number'
              && Number.isSafeInteger(data.perspectiveCharacterId) && data.perspectiveCharacterId > 0))
          const notePatch = !changeStatus && !changePerspective && Object.keys(data).length === 1 && typeof data.notes === 'string'
          if (!statusPatch && !perspectivePatch && !notePatch) {
            throw new SfProjectCopyError('/source_ec19f8caba4904b3417c64d7', '章节保存字段与原生编辑入口不一致。')
          }
          const tables = scopeTransactionTables(db.chapters, ...(changeStatus ? [db.narrativeSummaryNodes] : []), ...(authority?.tables ?? []))
          await db.transaction('rw', tables, async transaction => {
            const table = transaction.table<Chapter, number>('chapters'), current = await table.get(id)
            if (authority) await Dexie.Promise.resolve(authority.before(current, transaction))
            if (!current) throw new SfProjectCopyError('/source_3b8045dec6f375e5fd48a0fb', '原章节已删除，输入已保留。')
            if (!await assertRecordInScope(scope, 'chapters', current, { owner: 'work' })) throw new SfProjectCopyError('/source_73b0b657930a062c01615851', '原章节不属于当前作品。')
            if (confirmation) await Dexie.waitFor(assertRecordTextSaveExpectedV1(current, confirmation, transaction))
            if (await db.chapters.update.bind(table)(id, { ...data, updatedAt: Math.max(now(), current.updatedAt + 1) }) !== 1) throw new SfProjectCopyError("/source_4e09a17ef3a2f6b421deb3b2", '章节写入0行，输入已保留。')
            const saved = await table.get(id)
            if (!saved || saved.createdAt !== current.createdAt || saved.ragDocumentId !== current.ragDocumentId
              || !await assertRecordInScope(scope, 'chapters', saved, { owner: 'work' })) throw new SfProjectCopyError('/source_504045e2eda6c1595e1a3a70', '原章节保存后未能核对。')
            if (confirmation && proof) await Dexie.waitFor(recordTextSaveAckV1(saved, confirmation, proof.raw))
            if (changeStatus) {
              assertChapterEditorSavedV1(current, saved, data)
              await invalidateChapterSummaries(scope, id)
            } else if (changePerspective) {
              if (saved.perspectiveCharacterId !== data.perspectiveCharacterId) throw new SfProjectCopyError('/source_2161f8c30d647f958413a6c0', '章节叙事视角未能精确保存。')
            } else if (saved.notes !== data.notes) throw new SfProjectCopyError('/source_22b33744907fd45460856450', '作者笔记未能精确保存。')
            if (authority) await Dexie.Promise.resolve(authority.record(saved, transaction))
          })
          const revision = ++writeRevision
          const actual = await db.chapters.get(id)
          const ack = confirmation && proof ? await recordTextSaveAckV1(actual, confirmation, proof.raw) : undefined
          if (actual && revision === writeRevision && sameWork(get().loadedScope, scope)) set({
            chapters: get().chapters.map(row => row.id === id ? actual : row),
            currentChapter: get().currentChapter?.id === id ? actual : get().currentChapter,
          })
          return ack
        }
        const before = await db.chapters.get(id)
        if (!before || !await assertRecordInScope(scope, 'chapters', before, { owner: 'work' })) throw new SfProjectCopyError("/source_48c45c0750eeb599075a5153", '原章节已不存在或不属于当前作品；修改仍保留。')
        const updated = { ...data, updatedAt: now() }
        const written = await db.chapters.update(id, updated)
        if (!written) throw new SfProjectCopyError("/source_e8048b0139b2900730d75a67", '章节未写入：目标已不存在；修改仍保留，请重试。')
        writeRevision++
        if (Object.prototype.hasOwnProperty.call(data, 'content') && before.projectId != null) await invalidateChapterSummaries(scope, id)
        const chapters = get().chapters.map(c =>
          c.id === id ? { ...c, ...updated } : c
        )
        const currentChapter = get().currentChapter?.id === id
          ? { ...get().currentChapter!, ...updated }
          : get().currentChapter
        set({ chapters, currentChapter })
      },
    })
  }) as ChapterAuthorUpdateV1,

  refreshChapter: async (id) => {
    const fresh = await db.chapters.get(id)
    if (!fresh) return
    set({
      chapters: get().chapters.map(chapter => chapter.id === id ? fresh : chapter),
      currentChapter: get().currentChapter?.id === id ? fresh : get().currentChapter,
    })
  },

  deleteChapter: async (id) => {
    // 复用唯一入口,保证级联一致(Phase 0.7)
    await get().cascadeDeleteChapters([id])
  },

  cascadeDeleteChapters: async (ids) => {
    if (!ids.length) return
    await cascadeDeleteChapterRecords(ids)
    // 注：物品栏/故事年表/伏笔 中以 chapterId 关联的记录保留(含冗余章节标题,属独立产物,
    //     是否随章删除语义不明确,不强删以免误删用户产物)。
    // 内存层:从 chapters 移除,currentChapter 若被删则置空
    const idSet = new Set(ids)
    const cur = get().currentChapter
    set({
      chapters: get().chapters.filter(c => !idSet.has(c.id!)),
      currentChapter: cur && idSet.has(cur.id!) ? null : cur,
    })
  },
}))
