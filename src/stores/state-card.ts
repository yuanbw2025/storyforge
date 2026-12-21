import { getProjectCopy } from '../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
/**
 * 状态表 Store — 管理角色/地点/物品/势力的状态卡 CRUD
 */
import { create } from 'zustand'
import Dexie, { type Transaction } from 'dexie'
import { db } from '../lib/db/schema'
import type { StateCard, StateDiffItem, StateField, Character, WorkspaceScope } from '../lib/types'
import { formatStateCardContext, readStateCardFields, selectStateCardContextV1, stringifyFields } from '../lib/types/state-card'
import { adopt, adoptionTransactionTablesV1, hashAdoptRecordFieldsV1 } from '../lib/registry/adopt'
import { asScopeInput, assertRecordInScope, assertWorkContentRevisionRowInTransactionV1, readOwnedRows,
  readWorkContentRevisionRowsInTransactionV1, resolveScope, resolveScopeLike, scopeTransactionTables, stampNewRecord, type WorkspaceScopeLike } from '../lib/workspace/scope'

const now = () => Date.now()
let loadRequest = 0, writeRevision = 0
const sameScope = (left: WorkspaceScope | null, right: WorkspaceScope) =>
  left?.projectId === right.projectId && left.worldId === right.worldId && left.workId === right.workId

export type { StateContextPresentation, StateSelectiveContextPresentation } from '../lib/types/state-card'
import type { StateContextPresentation, StateSelectiveContextPresentation } from '../lib/types/state-card'

export interface StateCardWriteAuthority {
  scope: WorkspaceScope
  assertCurrent: () => Promise<void>
  record: (card: StateCard & { id: number }) => Promise<void>
}

interface StateCardStore {
  cards: StateCard[]
  loading: boolean
  loadedScope: WorkspaceScope | null

  /** 加载项目的全部状态卡 */
  loadAll: (scope: WorkspaceScopeLike) => Promise<void>

  /** 新增一张状态卡 */
  addCard: (card: Omit<StateCard, 'id' | 'createdAt' | 'updatedAt'>, options?: { scope?: WorkspaceScopeLike; authority?: StateCardWriteAuthority }) => Promise<number>

  /** 更新一张状态卡 */
  updateCard: (id: number, data: Partial<StateCard>, options?: { expectedFields?: unknown; scope?: WorkspaceScopeLike; authority?: StateCardWriteAuthority }) => Promise<void>

  /** 删除一张状态卡 */
  deleteCard: (id: number) => Promise<void>

  /** 批量应用 diff（用于章后审核确认） */
  applyDiffs: (scope: WorkspaceScopeLike, diffs: StateDiffItem[], chapterId?: number, transaction?: Transaction) => Promise<void>

  /** 构建用于 AI 注入的状态表文本（全量） */
  buildStateContext: (presentation?: StateContextPresentation) => string

  /** 按需召回：只注入与参考文本相关的状态卡 */
  buildSelectiveStateContext: (referenceText: string, extraIds?: number[], presentation?: StateSelectiveContextPresentation) => { text: string; matchedIds: number[]; allIds: number[] }

  // ── Phase G1 ──
  /** 获取角色当前状态（从状态卡中筛选） */
  getCharacterState: (characterName: string) => { fields: { key: string; value: string }[]; card: StateCard | null }
}

export const useStateCardStore = create<StateCardStore>((set, get) => ({
  cards: [],
  loading: false,
  loadedScope: null,

  loadAll: async (scopeInput: WorkspaceScopeLike) => {
    const request = ++loadRequest
    set({ loading: true, loadedScope: null })
    try {
      const scope = await resolveScopeLike(scopeInput)
      let cards: StateCard[] = [], observed = -1
      for (let attempt = 0; attempt < 3; attempt++) {
        observed = writeRevision
        cards = await readOwnedRows<StateCard>(scope, 'stateCards', { owner: 'work' })
        if (request !== loadRequest) return
        if (observed === writeRevision) break
      }
      if (observed !== writeRevision) throw new SfProjectCopyError("/source_0bbd5c0b67ae7a70b653b654", '读取期间状态持续变化，请重新读取。')
      if (request === loadRequest) set({ cards, loadedScope: scope })
    } catch (err) {
      console.error('[StateCard] loadAll 失败:', err)
    } finally {
      if (request === loadRequest) set({ loading: false })
    }
  },

  addCard: async (card, options) => {
    try {
      card = structuredClone(card)
      const authority = options?.authority
      const target = authority?.scope ?? (typeof options?.scope === 'object' ? { ...options.scope } : options?.scope ?? card.projectId)
      readStateCardFields(card)
      const scope = await resolveScopeLike(target)
      if (scope.projectId !== card.projectId) throw new SfProjectCopyError("/source_7f586af697222d038236c469", '状态卡与指定作品不属于同一工作区，未保存。')
      const newCard = stampNewRecord(
        scope,
        'stateCards',
        { ...card, createdAt: now(), updatedAt: now() } as StateCard,
        { owner: 'work' },
      ) as StateCard
      const id = await db.transaction('rw', scopeTransactionTables(db.stateCards, ...(authority ? [db.characters, db.snapshots] : [])), async () => {
        if (authority) await authority.assertCurrent()
        const created = await db.stateCards.add(newCard) as number
        const actual = await db.stateCards.get(created)
        if (!actual || !await assertRecordInScope(scope, 'stateCards', actual, { owner: 'work' })
          || Object.entries(newCard).some(([field, value]) => JSON.stringify(Reflect.get(actual, field)) !== JSON.stringify(value))) throw new SfProjectCopyError("/source_98d856f576b409db4cc43315", '状态卡创建后未读到相同原文，输入已保留。')
        if (authority) await authority.record({ ...actual, id: created })
        return created
      })
      const saved = await db.stateCards.get(id)
      if (!saved || !await assertRecordInScope(scope, 'stateCards', saved, { owner: 'work' })
        || Object.entries(newCard).some(([field, value]) => JSON.stringify(Reflect.get(saved, field)) !== JSON.stringify(value))) throw new SfProjectCopyError("/source_024d011bc640119986eb1a5d", '状态卡提交后未读到相同原文，输入已保留。')
      writeRevision++
      set(state => {
        const view = state.loadedScope
        const matchingView = view != null && view.projectId === scope.projectId
          && view.worldId === scope.worldId && view.workId === scope.workId
        if (matchingView) return { cards: [...state.cards, saved] }
        return view == null && !state.loading && options?.scope == null && state.cards.length === 0
          ? { cards: [saved], loadedScope: scope } : state
      })
      console.log('[StateCard] 新增:', card.entityName, id)
      return id
    } catch (err) {
      console.error('[StateCard] addCard 失败:', err)
      throw err
    }
  },

  updateCard: async (id, data, options) => {
    data = structuredClone(data)
    const authority = options?.authority
    const expectedFields = options && 'expectedFields' in options ? structuredClone(options.expectedFields) : undefined
    const hasExpected = options != null && 'expectedFields' in options
    const target = authority?.scope ?? (typeof options?.scope === 'object' ? { ...options.scope } : options?.scope)
    const initial = await db.stateCards.get(id)
    if (!initial) throw new SfProjectCopyError("/source_26e73d2b9dbe6391c3545477", '状态卡已不存在，未保存。')
    const scope = await resolveScopeLike(target ?? initial.projectId)
    const commit = async () => {
      if (authority) {
        if (Object.keys(data).length !== 1 || typeof data.fields !== 'string' || hasExpected) throw new SfProjectCopyError('/source_0937a4bda8310edc537fca05', '审批后的状态卡仅允许按原记录修改状态字段。')
        await authority.assertCurrent()
      }
      const current = await db.stateCards.get(id)
      if (!current || Reflect.get(current, 'ragDocumentId') !== Reflect.get(initial, 'ragDocumentId')
        || !await assertRecordInScope(scope, 'stateCards', current, { owner: 'work' })) throw new SfProjectCopyError("/source_604ad717e315d94868e6469c", '状态卡不属于当前作品或身份已变化，未保存。')
      const result = await adopt({
        projectId: current.projectId, scope, target: 'stateCards', recordId: id,
        mode: 'replace', data,
        ...(hasExpected ? { compareAndSet: {
          kind: 'record-fields-value-hash' as const, fields: ['fields'],
          expectedHash: await hashAdoptRecordFieldsV1({ fields: expectedFields }, ['fields']),
        } } : {}),
      }, authority ? { transaction: Dexie.currentTransaction! } : undefined)
      if (!result.written.some(row => row.id === id)) {
        const reason = result.typeErrors[0]?.got || result.skipped[0]?.reason || getProjectCopy().text('/source_9dfa9c943a7e0208a492452d')
        throw reason.startsWith('CAS 失败')
        ? new SfProjectCopyError('/source_d9e0bd544c88563d419c0807', '状态字段已被另一页面修改，请重新打开后修复。当前输入已保留。')
        : new Error(reason)
      }
      const revision = authority ? null : ++writeRevision
      const saved = await db.stateCards.get(id)
      if (!saved || Reflect.get(saved, 'ragDocumentId') !== Reflect.get(current, 'ragDocumentId')
        || !await assertRecordInScope(scope, 'stateCards', saved, { owner: 'work' })
        || Object.entries(data).some(([field, value]) => JSON.stringify(Reflect.get(saved, field)) !== JSON.stringify(field === 'lastChapterId' && value == null ? null : value)))
        throw new SfProjectCopyError('/source_a59ea02842d6de08af92c43b', '状态卡精确保存校验失败，输入已保留。')
      if (authority) await authority.record({ ...saved, id })
      return { saved, revision }
    }
    const applied = authority ? await db.transaction('rw', scopeTransactionTables(...adoptionTransactionTablesV1('stateCards', data), db.snapshots), commit)
      : await commit()
    const { saved } = applied
    const revision = applied.revision ?? ++writeRevision
    if (revision === writeRevision && (sameScope(get().loadedScope, scope)
      || (get().loadedScope == null && !get().loading && get().cards.some(card => card.id === id && Reflect.get(card, 'ragDocumentId') === Reflect.get(saved, 'ragDocumentId'))))) set({ cards: get().cards.map(card => card.id === id ? saved : card) })
  },

  deleteCard: async (id) => {
    try {
      const current = get().cards.find(c => c.id === id) ?? await db.stateCards.get(id)
      if (!current || !await assertRecordInScope(await resolveScopeLike(current.projectId), 'stateCards', current, { owner: 'work' })) return
      await db.stateCards.delete(id)
      set({ cards: get().cards.filter(c => c.id !== id) })
      console.log('[StateCard] 删除:', id)
    } catch (err) {
      console.error('[StateCard] deleteCard 失败:', id, err)
      throw err
    }
  },

  applyDiffs: async (scopeInput, diffs, chapterId, transaction) => {
    const frozenDiffs = diffs.map(diff => ({ ...diff }))
    const scope = await resolveScope(asScopeInput(typeof scopeInput === 'number' ? scopeInput : { ...scopeInput }), transaction)
    // Read the target and apply its delta under the same owner transaction.
    // A global display cache is never a baseline for formal adoption.
    const write = async (active: Transaction) => {
      await resolveScope({ scope }, active)
      if (chapterId != null && !await assertWorkContentRevisionRowInTransactionV1(active, scope, 'chapters',
        await active.table(db.chapters.name).get(chapterId), { owner: 'work' })) {
        throw new SfProjectCopyError("/source_6748d35204c2d52f6786e749", '状态候选的来源章节不属于指定作品，未采纳。')
      }
      const knownCharacters = new Set(
        (await readWorkContentRevisionRowsInTransactionV1<Character>(active, scope, 'characters', { owner: 'world' })).map(character => character.name),
      )
      const cards = await readWorkContentRevisionRowsInTransactionV1<StateCard>(active, scope, 'stateCards', { owner: 'work' })
      const byEntity = new Map<string, { entityName: string; fields: StateField[] }>()
      for (const diff of frozenDiffs) {
        if (diff.category !== 'character' || !knownCharacters.has(diff.entityName)) {
          throw new SfProjectCopyError("/source_02fc21e869eb90b405d293ce", '状态候选只能修改指定世界内已登记的角色，未采纳。')
        }
        let acc = byEntity.get(diff.entityName)
        if (!acc) {
          const existing = cards.find(card => card.entityName === diff.entityName && card.category === 'character')
          acc = { entityName: diff.entityName, fields: existing ? readStateCardFields(existing) : [] }
          byEntity.set(diff.entityName, acc)
        }
        const index = acc.fields.findIndex(field => field.key === diff.field)
        if ((index >= 0 ? acc.fields[index].value : null) !== diff.oldValue) {
          throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_44ef7d5a12181add7a30d10f", `角色“${sfErrorP0}”的“${sfErrorP1}”已变化，状态候选已过期；请重新核对。`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(diff.entityName)}`, `${(diff.field)}`)
        }
        if (index >= 0) acc.fields[index] = { key: diff.field, value: diff.newValue }
        else acc.fields.push({ key: diff.field, value: diff.newValue })
      }
      const result = await adopt({
        projectId: scope.projectId, scope, target: 'stateCards', mode: 'add-many',
        data: [...byEntity.values()].map(acc => ({
          category: 'character', entityName: acc.entityName,
          fields: stringifyFields(acc.fields), lastChapterId: chapterId ?? null,
        })),
      }, { transaction: active, bindChapterOrganizationTransaction: true })
      if (result.written.length !== byEntity.size || result.skipped.length || result.typeErrors.length || result.fkErrors.length || result.unknown.length) {
        throw new SfProjectCopyError("/source_05c5a86f67c0adad030e8aec", '状态候选未完整写入，整批已回滚；请核对后重试。')
      }
      return readWorkContentRevisionRowsInTransactionV1<StateCard>(active, scope, 'stateCards', { owner: 'work' })
    }
    const refreshed = transaction ? await write(transaction)
      : await db.transaction('rw', scopeTransactionTables(db.stateCards, db.characters, db.chapters), write)
    if (!transaction && sameScope(get().loadedScope, scope)) set({ cards: refreshed })
  },

  buildStateContext: (presentation) => formatStateCardContext(get().cards, presentation),

  buildSelectiveStateContext: (referenceText, extraIds, presentation) => selectStateCardContextV1(get().cards, referenceText, extraIds, presentation),

  // ── Phase G1 ──
  getCharacterState: (characterName: string) => {
    const card = get().cards.find(
      c => c.category === 'character' && c.entityName === characterName
    )
    if (!card) return { fields: [], card: null }
    return { fields: readStateCardFields(card), card }
  },
}))
