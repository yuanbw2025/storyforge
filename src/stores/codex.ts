import { getProjectCopy } from '../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { transactionTablesForReferences, transactionTablesForReferenceCascade } from '../lib/registry/lifecycle'
/**
 * Phase 35-a — 词条系统 store
 *
 * 管理词条分类（内置 + 自定义，树状）与词条条目。
 * 首次加载某项目时自动播种 7 类内置分类（幂等）。
 */
import { create } from 'zustand'
import Dexie, { type Transaction } from 'dexie'
import { db } from '../lib/db/schema'
import type { WorkspaceScope } from '../lib/types'
import { coordinatePendingEditV1 } from '../lib/authoring/pending-edit-coordinator'
import { CODEX_ENTRY_AUTHOR_FIELDS_V1, createCodexLocalSaveWitnessV1, hashCodexLocalSaveValueV1, type CodexLocalSaveWitnessV1 } from '../lib/authoring/codex-local-save-evidence'
import { readCodexCategoryRemovalV1 } from '../lib/codex/category-lifecycle'
import { removeCodexEntryReferences } from '../lib/codex/references'
import { cascadeRegisteredReferences } from '../lib/workspace/lifecycle'
import { assertRegisteredTreeParentV1 } from '../lib/registry/tree-relations'
import {
  BUILTIN_CATEGORIES, stringifyFieldSchema, codexCategoryFormatIssueV1, codexEntryFormatIssueV1, codexEntryInWorld,
  type BuiltInCodexKey, type CodexCategory, type CodexEntry, type CodexDomain, type CodexFieldDef,
} from '../lib/types/codex'
import { parseCultivationStages } from '../lib/types/cultivation'
import { assertRecordInScope, getTableSpec, readOwnedRows, resolveReadScopeLike, resolveScopeLike, scopeTransactionTables, stampNewRecord, type WorkspaceScopeLike } from '../lib/workspace/scope'

type CodexEntryCreationFieldsV1 = Omit<CodexEntry,
  'id' | 'categoryId' | 'order' | 'createdAt' | 'updatedAt' | 'origin' | 'sourceEvidenceQuotes'
  | 'sourceContentHash' | 'producerRunId' | 'producerCandidateHash'>
  & Partial<Pick<CodexEntry, 'order' | 'origin' | 'sourceEvidenceQuotes' | 'sourceContentHash' | 'producerRunId' | 'producerCandidateHash'>>
export type CodexEntryCreationV1 = CodexEntryCreationFieldsV1 & (
  { categoryId: number; builtInCategory?: never } | { categoryId?: never; builtInCategory: BuiltInCodexKey }
)
export interface CodexEntryWriteAuthorityV1 {
  assertCurrent: (transaction: Transaction) => Promise<void>
  record: (entry: CodexEntry & { id: number }, transaction: Transaction) => Promise<void>
}
type CodexEntryWriteOptions = { scope?: WorkspaceScope; expected?: CodexEntry; authority?: CodexEntryWriteAuthorityV1 }
type CodexCategoryRemovalV1 = { categoryIds: number[]; entryIds: number[] }
export interface CodexCategoryWriteAuthorityV1 {
  assertCurrent: (transaction: Transaction) => Promise<void>
  record: (category: CodexCategory & { id: number }, removed: CodexCategoryRemovalV1 | null, transaction: Transaction) => Promise<void>
}
type CodexCategoryWriteOptions = { scope?: WorkspaceScope; expected?: CodexCategory; authority?: CodexCategoryWriteAuthorityV1 }

interface CodexStore {
  categories: CodexCategory[]
  entries: CodexEntry[]
  loading: boolean
  loadedProjectId: number | null
  loadedScope: WorkspaceScope | null
  loadError: string | null
  localSaveWitnesses: Partial<Record<number, CodexLocalSaveWitnessV1>>

  loadAll: (scope: WorkspaceScopeLike) => Promise<void>
  /** 只读加载现有分类/词条，不播种内置分类（供正文档案提示等纯读入口）。 */
  loadExisting: (scope: WorkspaceScopeLike) => Promise<void>
  ensureBuiltIns: (scope: WorkspaceScopeLike) => Promise<void>

  // 分类
  addCategory: (c: Omit<CodexCategory, 'id' | 'createdAt' | 'updatedAt' | 'order'> & { order?: number }, options?: CodexCategoryWriteOptions) => Promise<number>
  updateCategory: (target: number | BuiltInCodexKey, patch: Partial<CodexCategory>, options?: CodexCategoryWriteOptions) => Promise<void>
  deleteCategory: (id: number, options?: CodexCategoryWriteOptions) => Promise<void>   // 仅自定义可删（连带词条）
  setCategoryHidden: (id: number, hidden: boolean) => Promise<void>

  // 词条
  addEntry: (e: CodexEntryCreationV1, options?: CodexEntryWriteOptions) => Promise<number>
  updateEntry: (id: number, patch: Partial<CodexEntry>, options?: CodexEntryWriteOptions) => Promise<CodexEntry>
  deleteEntry: (id: number, options?: CodexEntryWriteOptions) => Promise<void>

  // 查询辅助
  getCategoriesByDomain: (domain: CodexDomain) => CodexCategory[]
  getEntriesByCategory: (categoryId: number) => CodexEntry[]
}

const now = () => Date.now()

let loadSequence = 0
const sameWorld = (a: WorkspaceScope | null, b: WorkspaceScope) => a?.projectId === b.projectId && a.worldId === b.worldId
const AUTHOR_FIELDS = CODEX_ENTRY_AUTHOR_FIELDS_V1

async function readCheckedCodexEntry(row: CodexEntry & { id: number }, scope: WorkspaceScope, transaction?: Transaction) {
  const actual = await (transaction ? transaction.table<CodexEntry, number>(db.codexEntries.name) : db.codexEntries).get(row.id)
  if (!actual || !await assertRecordInScope(scope, 'codexEntries', actual, { owner: 'world' })
    || actual.ragDocumentId !== row.ragDocumentId || actual.createdAt !== row.createdAt || actual.updatedAt !== row.updatedAt
    || await Dexie.waitFor(hashCodexLocalSaveValueV1(actual)) !== await Dexie.waitFor(hashCodexLocalSaveValueV1(row))) {
    throw new SfProjectCopyError("/source_3a3a893011120e72cd47cc4e", '词条提交后的原记录或内容已变化，未确认保存；输入已保留，请核对后重新读取。')
  }
  return { ...actual, id: row.id }
}

async function confirmCodexEntryCommit(row: CodexEntry & { id: number }, scope: WorkspaceScope) {
  const actual = await readCheckedCodexEntry(row, scope)
  return { row: actual, witness: await createCodexLocalSaveWitnessV1(actual, scope, 'committed-write') }
}

async function seedCodexBuiltInsV1(scope: WorkspaceScope) {
  const categories = await readOwnedRows<CodexCategory>(scope, 'codexCategories', { owner: 'world' })
  const existingKeys = new Set(categories.map(category => category.builtInKey))
  const missing = BUILTIN_CATEGORIES.filter(seed => !existingKeys.has(seed.builtInKey))
  if (!missing.length) return
  const ts = now()
  const rows = missing.map((seed, index) => stampNewRecord(scope, 'codexCategories', {
    projectId: scope.projectId, domain: seed.domain, parentId: null, name: seed.name, icon: seed.icon, builtInKey: seed.builtInKey,
    fieldSchema: stringifyFieldSchema(seed.fields), hidden: false, order: categories.length + index, createdAt: ts, updatedAt: ts,
  }, { owner: 'world' }) as CodexCategory)
  await db.codexCategories.bulkAdd(rows)
}

async function readOrSeedCodexBuiltInV1(scope: WorkspaceScope, key: BuiltInCodexKey) {
  const matches = async () => (await readOwnedRows<CodexCategory>(scope, 'codexCategories', { owner: 'world' }))
    .filter(category => category.builtInKey === key)
  let selected = await matches()
  if (!selected.length) {
    await seedCodexBuiltInsV1(scope)
    selected = await matches()
  }
  if (selected.length !== 1 || selected[0]?.id == null) throw new SfProjectCopyError('/source_31fa5a76665b41778a7bfd08', '内置词条分类无法唯一识别。')
  return selected[0] as CodexCategory & { id: number }
}

async function assertCodexEntryLinksV1(scope: WorkspaceScope, category: CodexCategory, entry: CodexEntry, change: Partial<CodexEntry>) {
  if ('importantLocationId' in change && entry.importantLocationId != null) {
    const location = await db.importantLocations.get(entry.importantLocationId)
    if (category.builtInKey !== 'city' || !location || !await assertRecordInScope(scope, 'importantLocations', location, { owner: 'world' })) {
      throw new SfProjectCopyError("/source_943ea7011df1229f125ed37f", '只能把当前 World 的重要地点关联到城池词条。')
    }
  }
  if (!('cultivationSystemId' in change) && !('cultivationStageId' in change)) return
  if (entry.cultivationSystemId == null && entry.cultivationStageId == null) return
  const system = entry.cultivationSystemId == null ? undefined : await db.cultivationSystems.get(entry.cultivationSystemId)
  if (category.builtInKey !== 'beast' || !system || !await assertRecordInScope(scope, 'cultivationSystems', system, { owner: 'world' })
    || (system.worldGroupId ?? null) !== (entry.worldGroupId ?? null)
    || entry.cultivationStageId != null && !parseCultivationStages(system.stages).some(stage => stage.id === entry.cultivationStageId)) {
    throw new SfProjectCopyError('/source_2202c1bd0cc1e763fa244e46', '修炼体系和境界需要属于该异兽所在的世界组。')
  }
}

const codexAuthorTables = (authority?: CodexEntryWriteAuthorityV1) => authority ? [db.worldGroups, db.importantLocations, db.cultivationSystems, db.snapshots] : []

const categoryAuthorFields = ['name', 'icon', 'parentId', 'fieldSchema', 'hidden', 'order'] as const

async function readCheckedCodexCategoryV1(scope: WorkspaceScope, expected: CodexCategory & { id: number }, transaction: Transaction) {
  const saved = await transaction.table<CodexCategory, number>(db.codexCategories.name).get(expected.id)
  if (!saved || !await assertRecordInScope(scope, 'codexCategories', saved, { owner: 'world' })
    || saved.ragDocumentId !== expected.ragDocumentId || saved.domain !== expected.domain || saved.builtInKey !== expected.builtInKey
    || saved.updatedAt !== expected.updatedAt || categoryAuthorFields.some(field => saved[field] !== expected[field])) {
    throw new SfProjectCopyError("/source_48890659d8e17633fc3f8667", '原生分类写入后的身份或内容不一致。')
  }
  return { ...saved, id: expected.id }
}

async function loadRows(input: WorkspaceScopeLike, seed: boolean, set: (patch: Partial<CodexStore>) => void, get: () => CodexStore) {
  const request = ++loadSequence
  set({ loading: true, loadError: null, localSaveWitnesses: {} })
  try {
    const scope = await (seed ? resolveScopeLike(input) : resolveReadScopeLike(input))
    if (request !== loadSequence) return
    if (!sameWorld(get().loadedScope, scope)) set({ categories: [], entries: [], loadedProjectId: null, loadedScope: null })
    if (seed) await get().ensureBuiltIns(scope)
    const [categories, entries] = await Promise.all([
      readOwnedRows<CodexCategory>(scope, 'codexCategories', { owner: 'world' }),
      readOwnedRows<CodexEntry>(scope, 'codexEntries', { owner: 'world' }),
    ])
    const pairs = await Promise.all(entries.map(async entry => {
      const witness = await createCodexLocalSaveWitnessV1(entry, scope, 'database-read')
      return witness ? [[witness.recordId, witness] as const] : []
    }))
    if (request === loadSequence) set({ categories, entries, localSaveWitnesses: Object.fromEntries(pairs.flat()),
      loading: false, loadedProjectId: scope.projectId, loadedScope: scope })
  } catch (cause) {
    if (request === loadSequence) set({ loading: false, loadError: cause instanceof Error ? cause.message : getProjectCopy().text('/source_fd13254349b30a2f8ec71656') })
  }
}

export const useCodexStore = create<CodexStore>((set, get) => ({
  categories: [],
  entries: [],
  localSaveWitnesses: {},
  loading: false,
  loadedProjectId: null,

  loadedScope: null,
  loadError: null,
  loadAll: input => loadRows(input, true, set, get),
  loadExisting: input => loadRows(input, false, set, get),

  ensureBuiltIns: async (scopeInput) => {
    const scope = await resolveScopeLike(scopeInput)
    await db.transaction('rw', scopeTransactionTables(db.codexCategories), async () => {
      await resolveScopeLike(scope)
      await seedCodexBuiltInsV1(scope)
    })
  },

  addCategory: async (c, options) => {
    const input = { ...c }
    const authority = options?.authority
    const ts = now()
    const scope = await resolveScopeLike(options?.scope ? { ...options.scope } : input.projectId)
    if (scope.projectId !== input.projectId) throw new SfProjectCopyError('/source_71e394cb0a2b055371853963', '分类保存目标与工作区作用域不一致。')
    if (codexCategoryFormatIssueV1(input)) throw new SfProjectCopyError("/source_48f3fc1aabc93026263396a9", '专属字段格式异常，请检查字段名称、类型及选项。')
    const created = await db.transaction('rw', scopeTransactionTables(db.codexCategories, ...(authority ? [db.snapshots] : [])), async transaction => {
      await resolveScopeLike(scope)
      if (authority) await Dexie.Promise.resolve(authority.assertCurrent(transaction))
      await assertRegisteredTreeParentV1({ spec: getTableSpec('codexCategories'), scope, parentId: input.parentId })
      const order = input.order ?? (await readOwnedRows<CodexCategory>(scope, 'codexCategories', { owner: 'world' }))
        .filter(category => category.domain === input.domain).length
      const row = stampNewRecord(scope, 'codexCategories', { ...input, order, createdAt: ts, updatedAt: ts }, { owner: 'world' }) as CodexCategory
      const id = await db.codexCategories.add(row) as number
      if (authority) await Dexie.Promise.resolve(authority.record(await readCheckedCodexCategoryV1(scope, { ...row, id }, transaction), null, transaction))
      return { ...row, id }
    })
    if (sameWorld(get().loadedScope, scope)) set({ categories: [...get().categories, created] })
    return created.id
  },

  updateCategory: async (target, patch, options) => {
    const capturedPatch = { ...patch }
    const expected = options?.expected ? { ...options.expected } : undefined
    const authority = options?.authority
    const requestedScope = options?.scope ? { ...options.scope } : undefined
    const cached = get().categories.find(category => category.id === target)
    const loaded = get().loadedScope
    const scope = requestedScope ?? (cached && loaded ? { ...loaded } : null)
    const currentScope = scope ?? (typeof target === 'number' ? await db.codexCategories.get(target).then(row => {
      if (!row) throw new SfProjectCopyError("/source_fc3e6e24cd82f13d7b40f0be", '分类已删除，修改尚未保存。')
      return resolveScopeLike(row.projectId)
    }) : null)
    if (!currentScope) throw new SfProjectCopyError("/source_a78c07b14a551bcc65610ba6", '分类所属的世界不可用，修改尚未保存。')
    if (Object.keys(capturedPatch).some(key => !categoryAuthorFields.includes(key as typeof categoryAuthorFields[number]))) throw new SfProjectCopyError("/source_d6da30966351f185dcdcd97f", '分类更新包含非作者字段。')
    if ('fieldSchema' in capturedPatch && (typeof capturedPatch.fieldSchema !== 'string' || codexCategoryFormatIssueV1({ fieldSchema: capturedPatch.fieldSchema }))) throw new SfProjectCopyError("/source_48f3fc1aabc93026263396a9", '专属字段格式异常，请检查字段名称、类型及选项。')
    {
      const next = await db.transaction('rw', scopeTransactionTables(db.codexCategories, ...(authority ? [db.snapshots, db.codexEntries] : [])), async transaction => {
        await resolveScopeLike(currentScope)
        if (authority) await Dexie.Promise.resolve(authority.assertCurrent(transaction))
        const current = typeof target === 'number' ? await db.codexCategories.get(target) : await readOrSeedCodexBuiltInV1(currentScope, target)
        if (current?.id == null || !await assertRecordInScope(currentScope, 'codexCategories', current, { owner: 'world' })) throw new SfProjectCopyError("/source_a7fdf3a7e2b0be759b1a1c5d", '分类已删除或不属于原来的世界；修改尚未保存。')
        const id = current.id
        if (expected && Object.keys(capturedPatch).some(key => JSON.stringify(current[key as keyof CodexCategory]) !== JSON.stringify(expected[key as keyof CodexCategory]))) throw new SfProjectCopyError("/source_411adc6fcc7ac079120f5564", '分类已被其他页面修改；输入已保留，请核对后再保存。')
        if (Object.prototype.hasOwnProperty.call(capturedPatch, 'parentId')) {
          await assertRegisteredTreeParentV1({ spec: getTableSpec('codexCategories'), scope: currentScope, recordId: id, parentId: capturedPatch.parentId })
        }
        const written = { ...current, ...capturedPatch, updatedAt: Math.max(now(), (Number.isFinite(current.updatedAt) ? current.updatedAt : 0) + 1) }
        if (await db.codexCategories.update(id, { ...capturedPatch, updatedAt: written.updatedAt }) !== 1) throw new SfProjectCopyError("/source_fc3e6e24cd82f13d7b40f0be", '分类已删除，修改尚未保存。')
        if (authority) await Dexie.Promise.resolve(authority.record(await readCheckedCodexCategoryV1(currentScope, { ...written, id }, transaction), null, transaction))
        return written
      })
      if (sameWorld(get().loadedScope, currentScope)) {
        if (get().categories.some(category => category.id === next.id)) set({ categories: get().categories.map(category => category.id === next.id ? next : category) })
        else await get().loadExisting(currentScope)
      }
    }
  },

  deleteCategory: async (id, options) => {
    const request = loadSequence
    const loaded = get().loadedScope
    const explicitScope = options?.scope ?? loaded
    const requestedScope = explicitScope ? { ...explicitScope } : undefined
    const authority = options?.authority
    const existing = await db.codexCategories.get(id)
    if (!existing) return
    const scope = await resolveScopeLike(requestedScope ?? existing.projectId)
    const deleted = await db.transaction('rw', scopeTransactionTables(...transactionTablesForReferenceCascade('codexCategories'),
      ...(authority ? [db.snapshots] : [])), async transaction => {
      await resolveScopeLike(scope)
      if (authority) await Dexie.Promise.resolve(authority.assertCurrent(transaction))
      const current = await db.codexCategories.get(id)
      if (!current) return null
      if (!await assertRecordInScope(scope, 'codexCategories', current, { owner: 'world' })) {
        throw new SfProjectCopyError("/source_566dd8a565b95593bcac1685", '分类已不属于当前世界；未删除任何内容。')
      }
      if (current.builtInKey) {
        console.warn('[Codex] 内置分类不可删除，仅可隐藏')
        return null
      }
      const { categories, categoryIds, entryIds } = await readCodexCategoryRemovalV1(scope, current)
      await removeCodexEntryReferences(scope.projectId, entryIds)
      for (const category of categories.reverse()) {
        await cascadeRegisteredReferences('codexCategories', category.id!)
        await db.codexCategories.delete(category.id!)
      }
      if (authority) await Dexie.Promise.resolve(authority.record({ ...current, id }, { categoryIds: [...categoryIds], entryIds: [...entryIds] }, transaction))
      return { categoryIds, entryIds }
    })
    if (!deleted || !sameWorld(get().loadedScope, scope)) return
    set({
      categories: get().categories.filter(category => !deleted.categoryIds.has(category.id!)),
      entries: get().entries.filter(entry => !deleted.entryIds.has(entry.id!)),
      localSaveWitnesses: Object.fromEntries(Object.entries(get().localSaveWitnesses).filter(([entryId]) => !deleted.entryIds.has(Number(entryId)))),
    })
    // Never cancel a newer view load to refresh this completed deletion.
    if (request === loadSequence && sameWorld(get().loadedScope, scope)) await get().loadExisting(scope)
  },

  setCategoryHidden: async (id, hidden) => {
    await get().updateCategory(id, { hidden })
  },

  addEntry: async (e, options) => {
    const { builtInCategory, categoryId: requestedCategoryId, ...input } = e
    const authority = options?.authority
    const ts = now()
    const scope = await resolveScopeLike(options?.scope ? { ...options.scope } : input.projectId)
    if (scope.projectId !== input.projectId) throw new SfProjectCopyError('/source_63787301cb898ec619f27d5a', '词条保存目标与工作区作用域不一致。')
    const created = await db.transaction('rw', scopeTransactionTables(db.codexEntries, db.codexCategories, db.importantLocations, db.cultivationSystems,
      ...codexAuthorTables(authority)), async transaction => {
      await resolveScopeLike(scope)
      if (authority) await Dexie.Promise.resolve(authority.assertCurrent(transaction))
      let category: CodexCategory | undefined
      if (builtInCategory) category = await readOrSeedCodexBuiltInV1(scope, builtInCategory)
      else if (requestedCategoryId != null) category = await db.codexCategories.get(requestedCategoryId)
      if (!category || !await assertRecordInScope(scope, 'codexCategories', category, { owner: 'world' })) {
        throw new SfProjectCopyError("/source_87e0ed20fbbc079828a00c75", '[Codex] 分类不属于当前 World')
      }
      const order = input.order ?? (await readOwnedRows<CodexEntry>(scope, 'codexEntries', { owner: 'world' }))
        .filter(entry => entry.categoryId === category.id && codexEntryInWorld(entry, input.worldGroupId ?? null)).length
      const row = stampNewRecord(scope, 'codexEntries', {
        ...input, categoryId: category.id!, order,
        origin: 'manual',
        sourceEvidenceQuotes: '[]',
        sourceContentHash: '',
        producerRunId: null,
        producerCandidateHash: null,
        ...(input.origin ? { origin: input.origin } : {}),
        ...(input.sourceEvidenceQuotes ? { sourceEvidenceQuotes: input.sourceEvidenceQuotes } : {}),
        ...(input.sourceContentHash ? { sourceContentHash: input.sourceContentHash } : {}),
        ...(input.producerRunId != null ? { producerRunId: input.producerRunId } : {}),
        ...(input.producerCandidateHash != null ? { producerCandidateHash: input.producerCandidateHash } : {}),
        createdAt: ts,
        updatedAt: ts,
      } as CodexEntry, { owner: 'world' }) as CodexEntry
      await assertCodexEntryLinksV1(scope, category, row, input)
      const id = await db.codexEntries.add(row) as number
      const written = { ...row, id }
      if (authority) await Dexie.Promise.resolve(authority.record(await readCheckedCodexEntry(written, scope, transaction), transaction))
      return written
    })
    const committed = await confirmCodexEntryCommit(created, scope)
    if (sameWorld(get().loadedScope, scope)) set({ entries: [...get().entries, committed.row],
      localSaveWitnesses: { ...get().localSaveWitnesses, ...(committed.witness ? { [created.id]: committed.witness } : {}) } })
    return created.id
  },

  updateEntry: (id, patch, options) => {
    const capturedPatch = { ...patch }
    const expected = options?.expected ? { ...options.expected } : undefined
    const authority = options?.authority
    const cached = get().entries.find(entry => entry.id === id)
    const loadedScope = get().loadedScope
    const selectedScope = options?.scope ?? (cached?.projectId === loadedScope?.projectId ? loadedScope ?? undefined : undefined)
    const selected = selectedScope ? { ...selectedScope } : undefined
    const scopePromise = selected ? Promise.resolve(selected) : db.codexEntries.get(id).then(row => {
      if (!row) throw new SfProjectCopyError("/source_019508159329e028f18e974c", '词条已删除，输入尚未保存。')
      return resolveScopeLike(row.projectId)
    })
    void scopePromise.catch(() => undefined)
    return coordinatePendingEditV1({ key: `codex-entry:${id}`, persist: async () => {
      if (Object.keys(capturedPatch).some(key => !AUTHOR_FIELDS.includes(key as typeof AUTHOR_FIELDS[number]))) throw new SfProjectCopyError("/source_289984a28e53043381bfefe3", '词条更新包含非作者字段。')
      const scope = await scopePromise
      const updated = await db.transaction('rw', scopeTransactionTables(db.codexEntries, db.codexCategories, db.worldGroups,
        db.importantLocations, db.cultivationSystems, ...codexAuthorTables(authority)), async transaction => {
        await resolveScopeLike(scope)
        if (authority) await Dexie.Promise.resolve(authority.assertCurrent(transaction))
        const current = await db.codexEntries.get(id)
        if (!current || !await assertRecordInScope(scope, 'codexEntries', current, { owner: 'world' })) throw new SfProjectCopyError("/source_bac1de82f26209c341ec3c8c", '词条已删除或不属于原来的 World；输入尚未保存。')
        if (expected && Object.keys(capturedPatch).some(key => JSON.stringify(current[key as keyof CodexEntry]) !== JSON.stringify(expected[key as keyof CodexEntry]))) throw new SfProjectCopyError("/source_5f8fcf0dac85c95e3a960468", '词条已被其他页面修改；输入已保留，请核对后再保存。')
        const categoryId = Object.prototype.hasOwnProperty.call(capturedPatch, 'categoryId') ? capturedPatch.categoryId : current.categoryId
        if (typeof categoryId !== 'number' || !Number.isSafeInteger(categoryId) || categoryId < 1) throw new SfProjectCopyError("/source_bd64671033d383f181c552eb", '分类编号无效；原文保持不变。')
        const category = await db.codexCategories.get(categoryId)
        if (!category || !await assertRecordInScope(scope, 'codexCategories', category, { owner: 'world' })) throw new SfProjectCopyError("/source_f9b2282dabf9bbc407e8ec95", '分类不属于原来的 World。')
        if (capturedPatch.worldGroupId != null) {
          const group = await db.worldGroups.get(capturedPatch.worldGroupId)
          if (!group || !await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) throw new SfProjectCopyError("/source_d8823e3b69a63acf02342a06", '世界分组不属于原来的 World。')
        }
        for (const key of ['name', 'icon', 'summary', 'description', 'fields', 'refs', 'tags'] as const) if (key in capturedPatch && typeof capturedPatch[key] !== 'string') throw new SfProjectCopyError("/source_13399c86f4f93cc91f5da94a", '词条文本字段格式异常；原文保持不变。')
        const next = { ...current, ...capturedPatch, updatedAt: Math.max(now(), (Number.isFinite(current.updatedAt) ? current.updatedAt : 0) + 1) }
        await assertCodexEntryLinksV1(scope, category, next, capturedPatch)
        const issue = codexEntryFormatIssueV1(next)
        if (issue) throw ((sfErrorP0) => new SfProjectCopyError("/source_f0e19424edffb98fadefa19c", `词条格式异常：${sfErrorP0}；原始数据已保留。`, {p0: sfErrorP0}))(`${(issue)}`)
        if (await db.codexEntries.update(id, { ...capturedPatch, updatedAt: next.updatedAt }) !== 1) throw new SfProjectCopyError("/source_019508159329e028f18e974c", '词条已删除，输入尚未保存。')
        if (authority) await Dexie.Promise.resolve(authority.record(await readCheckedCodexEntry({ ...next, id }, scope, transaction), transaction))
        return next
      })
      const committed = await confirmCodexEntryCommit(updated as CodexEntry & { id: number }, scope)
      if (sameWorld(get().loadedScope, scope)) {
        const { [id]: _old, ...retained } = get().localSaveWitnesses
        set({ entries: get().entries.map(entry => entry.id === id ? committed.row : entry),
          localSaveWitnesses: { ...retained, ...(committed.witness ? { [id]: committed.witness } : {}) } })
      }
      return committed.row
    } })
  },

  deleteEntry: async (id, options) => {
    const authority = options?.authority
    const existingEntry = await db.codexEntries.get(id)
    if (!existingEntry) return
    const scope = await resolveScopeLike(options?.scope ? { ...options.scope } : existingEntry.projectId)
    const deleted = await db.transaction('rw', scopeTransactionTables(...transactionTablesForReferences('codexEntries'),
      ...(authority ? [db.codexCategories, ...codexAuthorTables(authority)] : [])), async transaction => {
      if (authority) await Dexie.Promise.resolve(authority.assertCurrent(transaction))
      const entry = await db.codexEntries.get(id)
      if (!entry || !await assertRecordInScope(scope, 'codexEntries', entry, { owner: 'world' })) return false
      await removeCodexEntryReferences(entry.projectId, new Set([id]))
      await db.codexEntries.delete(id)
      if (authority) await Dexie.Promise.resolve(authority.record({ ...entry, id }, transaction))
      return true
    })
    if (!deleted) return
    const { [id]: _old, ...retained } = get().localSaveWitnesses
    set({ entries: get().entries.filter(e => e.id !== id), localSaveWitnesses: retained })
  },

  getCategoriesByDomain: (domain) => {
    return get().categories
      .filter(c => c.domain === domain)
      .sort((a, b) => a.order - b.order)
  },

  getEntriesByCategory: (categoryId) => {
    return get().entries
      .filter(e => e.categoryId === categoryId)
      .sort((a, b) => a.order - b.order)
  },
}))

export type { CodexFieldDef }
