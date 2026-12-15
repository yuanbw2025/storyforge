/** 当前多世界创作域 Store。 */
import { create } from 'zustand'
import Dexie, { type Transaction } from 'dexie'
import { isPortableResourceUidV1 } from '../lib/context-gateway/resource-uid'
import { coordinatePendingEditV1 } from '../lib/authoring/pending-edit-coordinator'
import { db } from '../lib/db/schema'
import type { Project, Work, World, WorldGroup, WorldGroupLink, WorkspaceScope } from '../lib/types'
import { requireBackupBefore } from '../lib/safety/require-backup-before'
import { applyUnscopedWorldAssignmentsV1, cascadeDeleteGroup, readUnscopedWorldAssignmentsV1, transactionTablesFor } from '../lib/registry/lifecycle'
import { assertRecordInScope, assertWorkContentRevisionRowInTransactionV1, readOwnedRows, readWorkContentRevisionRowsInTransactionV1,
  resolveScope, resolveScopeLike, scopeTransactionTables, stampNewRecord, type WorkspaceScopeLike } from '../lib/workspace/scope'
import { updateWorkspace } from '../lib/workspace/works'
import { WORLD_GROUP_TYPE_LABELS, WORLD_LINK_TYPE_LABELS } from '../lib/types/world-group'
import { getLang, type LangCode } from '../i18n'
import { displayWorldGroupSafety, WorldGroupSafetyError } from '../i18n/world-group-safety'

const now = () => Date.now()
let groupReadRequest = 0, groupWriteRevision = 0
const GROUP_AUTHOR_FIELDS = ['name', 'description', 'type', 'icon', 'color', 'entryCondition', 'exitCondition', 'plannedChapterCount', 'powerRestriction', 'takeawayRules', 'order'] as const
type GroupAuthorPatch = Partial<Pick<WorldGroup, typeof GROUP_AUTHOR_FIELDS[number]>>
export interface WorldStructureWriteAuthority {
  assertCurrent: (transaction?: Transaction, enablePlan?: MultiWorldEnablePlanV1) => Promise<void>
  record: (ids: number[], transaction?: Transaction) => Promise<void>
}
interface GroupSaveOptions { scope?: WorkspaceScope; expected?: WorldGroup; authority?: WorldStructureWriteAuthority }
type ReviewedGroupDeletion = { scope: WorkspaceScope; boundary: NonNullable<Parameters<typeof cascadeDeleteGroup>[2]> }
const LINK_AUTHOR_FIELDS = ['fromGroupId', 'toGroupId', 'linkType', 'name', 'description', 'bidirectional'] as const
type LinkAuthorPatch = Partial<Pick<WorldGroupLink, typeof LINK_AUTHOR_FIELDS[number]>>
interface LinkSaveOptions { scope?: WorkspaceScope; expected?: WorldGroupLink; authority?: WorldStructureWriteAuthority }
const authorityTables = (authority?: WorldStructureWriteAuthority) =>
  authority ? [db.projects, db.worldGroups, db.worldGroupLinks, db.snapshots] : []
function validateLinkPatch(patch: LinkAuthorPatch) {
  if (Object.keys(patch).some(key => !LINK_AUTHOR_FIELDS.includes(key as typeof LINK_AUTHOR_FIELDS[number]))) throw new WorldGroupSafetyError('errorLinkAuthorFields')
  for (const field of ['fromGroupId', 'toGroupId'] as const) if (field in patch && (!Number.isSafeInteger(patch[field]) || patch[field]! < 1)) throw new WorldGroupSafetyError('errorLinkEndpointId')
  if ('linkType' in patch && !Object.prototype.hasOwnProperty.call(WORLD_LINK_TYPE_LABELS, patch.linkType!)) throw new WorldGroupSafetyError('errorLinkTypeInvalid')
  for (const field of ['name', 'description'] as const) if (patch[field] !== undefined && typeof patch[field] !== 'string') throw new WorldGroupSafetyError('errorLinkOriginalText')
  if ('bidirectional' in patch && typeof patch.bidirectional !== 'boolean') throw new WorldGroupSafetyError('errorLinkDirection')
}
function linkFieldsMatch(row: WorldGroupLink, patch: LinkAuthorPatch) {
  return Object.entries(patch).every(([field, value]) => Reflect.get(row, field) === value)
}
const sameWorld = (a: WorkspaceScope | null, b: WorkspaceScope) => a?.projectId === b.projectId && a.worldId === b.worldId

export async function readMultiWorldEnablePlanV1(scope: WorkspaceScope, transaction: Transaction) {
  const { projectId } = scope
  await resolveScope({ scope }, transaction)
  const [project, works, worlds, groups] = await Dexie.Promise.all([
    transaction.table<Project, number>(db.projects.name).get(projectId),
    transaction.table<Work, number>(db.works.name).where('projectId').equals(projectId).sortBy('id'),
    transaction.table<World, number>(db.worlds.name).where('projectId').equals(projectId).sortBy('id'),
    transaction.table<WorldGroup, number>(db.worldGroups.name).where('projectId').equals(projectId).toArray(),
  ])
  if (!project) throw new WorldGroupSafetyError('errorWorkspaceChanged')
  const scopes = await Dexie.Promise.all(works.map(work => resolveScope({
    scope: { projectId, worldId: work.worldId, workId: work.id! },
  }, transaction)))
  const worldIds = new Set(scopes.map(owned => owned.worldId))
  const primaryGroups = new Map<number, WorldGroup>()
  for (const group of groups) {
    if (group.type !== 'primary' || group.worldId == null || !worldIds.has(group.worldId)) continue
    if (primaryGroups.has(group.worldId)) throw new WorldGroupSafetyError('errorMultiplePrimaries')
    primaryGroups.set(group.worldId, group)
  }
  const assignments = await readUnscopedWorldAssignmentsV1(projectId, scopes, transaction)
  const unresolved = assignments.find(table => table.unresolvedCount > 0)
  if (unresolved) throw new WorldGroupSafetyError('errorUnresolvedOwnership', { table: unresolved.table })
  return {
    workspaceUpdatedAt: project.updatedAt,
    works: works.map(({ id, worldId, title, code, kind, novelProfile }) => ({ id: id!, worldId, title, code, kind, novelProfile })),
    worlds: worlds.filter(world => world.id != null && worldIds.has(world.id)).map(world => ({
      id: world.id!, name: world.name, code: world.code, primary: primaryGroups.get(world.id!) ?? null,
    })),
    assignments,
  }
}
export type MultiWorldEnablePlanV1 = Awaited<ReturnType<typeof readMultiWorldEnablePlanV1>>

export async function ensurePrimaryInDatabase(scope: WorkspaceScope, transaction?: Transaction, locale: LangCode = 'zh-CN'): Promise<number> {
  const groups = transaction ? await readWorkContentRevisionRowsInTransactionV1<WorldGroup>(transaction, scope, 'worldGroups', { owner: 'world' })
    : await readOwnedRows<WorldGroup>(scope, 'worldGroups', { owner: 'world' })
  const primary = groups.filter(group => group.type === 'primary')
  if (primary.length > 1) throw new WorldGroupSafetyError('errorMultiplePrimaries')
  if (primary[0]?.id) return primary[0].id
  const data = { projectId: scope.projectId, name: displayWorldGroupSafety(locale, 'primaryName'), description: '', type: 'primary' as const, icon: '🏠', order: 0 }
  return insertWorldGroup(scope, data, transaction)
}

type NewWorldGroup = Omit<WorldGroup, 'id' | 'createdAt' | 'updatedAt'>

function insertWorldGroup(scope: WorkspaceScope, data: NewWorldGroup, transaction?: Transaction): Promise<number> {
  const table = transaction ? transaction.table<WorldGroup, number>(db.worldGroups.name) : db.worldGroups
  return table.add(stampNewRecord(scope, 'worldGroups', { ...data, createdAt: now(), updatedAt: now() }, { owner: 'world' })) as Promise<number>
}

export async function createWorldGroupInTransactionV1(scope: WorkspaceScope, data: NewWorldGroup, transaction: Transaction) {
  if (scope.projectId !== data.projectId) throw new WorldGroupSafetyError('errorCreateScope')
  await resolveScope({ scope }, transaction)
  return insertWorldGroup(scope, data, transaction)
}

export async function updateWorldGroupInTransactionV1(scope: WorkspaceScope, id: number, patch: GroupAuthorPatch,
  transaction: Transaction, expected?: WorldGroup) {
  if (Object.keys(patch).some(key => !GROUP_AUTHOR_FIELDS.includes(key as typeof GROUP_AUTHOR_FIELDS[number]))) throw new WorldGroupSafetyError('errorAuthorFields')
  await resolveScope({ scope }, transaction)
  const table = transaction.table<WorldGroup, number>(db.worldGroups.name)
  const current = await table.get(id)
  const isOwned = (row: WorldGroup) => assertWorkContentRevisionRowInTransactionV1(transaction, scope, 'worldGroups', row, { owner: 'world' })
  if (!current || !await isOwned(current)) throw new WorldGroupSafetyError('errorChangedScopeDraft')
  if (expected && GROUP_AUTHOR_FIELDS.some(field => JSON.stringify(current[field]) !== JSON.stringify(expected[field]))) throw new WorldGroupSafetyError('errorConcurrentDraft')
  if (patch.name !== undefined && (typeof patch.name !== 'string' || !patch.name.trim())) throw new WorldGroupSafetyError('errorNameRequired')
  if (patch.type !== undefined && (typeof patch.type !== 'string' || !Object.prototype.hasOwnProperty.call(WORLD_GROUP_TYPE_LABELS, patch.type) || (patch.type === 'primary') !== (current.type === 'primary'))) throw new WorldGroupSafetyError('errorWorldType')
  for (const field of GROUP_AUTHOR_FIELDS.filter(field => !['type', 'plannedChapterCount', 'order'].includes(field))) {
    if (patch[field] !== undefined && typeof patch[field] !== 'string') throw new WorldGroupSafetyError('errorFieldText', { field })
  }
  for (const field of ['plannedChapterCount', 'order'] as const) if (patch[field] !== undefined && (!Number.isSafeInteger(patch[field]) || patch[field]! < 0)) throw new WorldGroupSafetyError('errorNonNegativeNumbers')
  if (await table.update(id, { ...patch, updatedAt: Math.max(now(), current.updatedAt + 1) }) !== 1) throw new WorldGroupSafetyError('errorDeletedDraft')
  const actual = await table.get(id)
  if (!actual || actual.ragDocumentId !== current.ragDocumentId || !await isOwned(actual)
    || Object.entries(patch).some(([field, value]) => JSON.stringify(Reflect.get(actual, field)) !== JSON.stringify(value))) throw new WorldGroupSafetyError('errorGroupReadback')
  return actual
}

// 删除、重分配作用域均由 PROJECT_TABLES 派生完整生命周期。

interface WorldGroupStore {
  groups: WorldGroup[]
  links: WorldGroupLink[]
  activeGroupId: number | null
  loading: boolean
  loadedScope: WorkspaceScope | null

  // 加载
  loadAll: (scope: WorkspaceScopeLike) => Promise<void>

  // 世界组 CRUD
  createGroup: (data: Omit<WorldGroup, 'id' | 'createdAt' | 'updatedAt'>, scope?: WorkspaceScope, authority?: WorldStructureWriteAuthority) => Promise<number>
  updateGroup: (id: number, patch: GroupAuthorPatch, options?: GroupSaveOptions) => Promise<WorldGroup>
  deleteGroup: (id: number, reviewed?: ReviewedGroupDeletion) => Promise<void>
  reorderGroups: (scope: WorkspaceScopeLike, orderedIds: number[], authority?: WorldStructureWriteAuthority) => Promise<void>

  // 世界间关系
  createLink: (data: Omit<WorldGroupLink, 'id' | 'createdAt' | 'updatedAt'>, scope?: WorkspaceScope, authority?: WorldStructureWriteAuthority) => Promise<number>
  updateLink: (id: number, patch: LinkAuthorPatch, options?: LinkSaveOptions) => Promise<WorldGroupLink>
  deleteLink: (id: number, scope?: WorkspaceScope, authority?: WorldStructureWriteAuthority) => Promise<void>

  // 确保默认主世界组存在
  ensurePrimaryGroup: (scope: WorkspaceScopeLike) => Promise<number>

  // 开启多世界：确保主世界组 + 把现有项目级数据归属到主世界组
  enableMultiWorld: (scope: WorkspaceScopeLike, authority?: WorldStructureWriteAuthority) => Promise<boolean>
  disableMultiWorld: (scope: WorkspaceScopeLike, authority?: WorldStructureWriteAuthority) => Promise<void>

  // 切换活跃世界
  setActiveGroup: (id: number | null) => void
}

export const useWorldGroupStore = create<WorldGroupStore>((set, get) => ({
  groups: [],
  links: [],
  activeGroupId: null,
  loading: false,
  loadedScope: null,

  loadAll: async (scopeInput: WorkspaceScopeLike) => {
    const request = ++groupReadRequest
    set({ loading: true })
    try {
      const scope = await resolveScopeLike(scopeInput)
      let groups: WorldGroup[] = [], links: WorldGroupLink[] = [], observed = -1
      for (let attempt = 0; attempt < 3; attempt++) {
        observed = groupWriteRevision
        ;[groups, links] = await Promise.all([
          readOwnedRows<WorldGroup>(scope, 'worldGroups', { owner: 'world' }).then(rows => rows.sort((a, b) => a.order - b.order)),
          readOwnedRows<WorldGroupLink>(scope, 'worldGroupLinks', { owner: 'world' }),
        ])
        if (request !== groupReadRequest) return
        if (observed === groupWriteRevision) break
      }
      if (observed !== groupWriteRevision) throw new WorldGroupSafetyError('errorReadChanged')
      if (request !== groupReadRequest) return
      const current = get()
      const activeGroupId = sameWorld(current.loadedScope, scope) && groups.some(group => group.id === current.activeGroupId)
        ? current.activeGroupId : groups.find(group => group.type === 'primary')?.id ?? groups[0]?.id ?? null
      set({ groups, links, activeGroupId, loadedScope: scope, loading: false })
    } finally { if (request === groupReadRequest) set({ loading: false }) }
  },

  createGroup: async (data, frozenScope, authority) => {
    const scope = await resolveScopeLike(frozenScope ?? data.projectId)
    if (scope.projectId !== data.projectId) throw new WorldGroupSafetyError('errorCreateScope')
    const id = await db.transaction('rw', scopeTransactionTables(db.worldGroups, ...authorityTables(authority)), async transaction => {
      await authority?.assertCurrent()
      const id = await createWorldGroupInTransactionV1(scope, data, transaction)
      if (authority) await Dexie.Promise.resolve(authority.record([id]))
      return id
    })
    groupWriteRevision++
    const groups = (await readOwnedRows<WorldGroup>(scope, 'worldGroups', { owner: 'world' })).sort((a, b) => a.order - b.order)
    if (sameWorld(get().loadedScope, scope)) set({ groups })
    return id
  },

  updateGroup: async (id, patch, options) => {
    patch = structuredClone(patch)
    const expected = options?.expected ? structuredClone(options.expected) : undefined
    const explicitScope = options?.scope ? { ...options.scope } : undefined
    const selected = explicitScope ? resolveScopeLike(explicitScope) : db.worldGroups.get(id).then(row => {
      if (!row) throw new WorldGroupSafetyError('errorDeletedDraft')
      return resolveScopeLike(row.projectId)
    })
    const scope = await selected
    const authority = options?.authority
    const committed = await db.transaction('rw', scopeTransactionTables(db.worldGroups, ...authorityTables(authority)), async transaction => {
      await authority?.assertCurrent()
      const actual = await updateWorldGroupInTransactionV1(scope, id, patch, transaction, expected)
      if (authority) await Dexie.Promise.resolve(authority.record([id]))
      return actual
    })
    const revision = ++groupWriteRevision
    const updated = await db.worldGroups.get(id)
    if (!updated || updated.ragDocumentId !== committed.ragDocumentId || !await assertRecordInScope(scope, 'worldGroups', updated, { owner: 'world' })
      || Object.entries(patch).some(([field, value]) => JSON.stringify(Reflect.get(updated, field)) !== JSON.stringify(value))) throw new WorldGroupSafetyError('errorGroupPostCommitChanged')
    if (revision === groupWriteRevision && sameWorld(get().loadedScope, scope)) set({ groups: get().groups.map(group => group.id === id ? updated : group) })
    return updated
  },

  deleteGroup: async (id, reviewed) => {
    const group = reviewed ? await db.worldGroups.get(id) : get().groups.find(g => g.id === id)
    if (!group || group.type === 'primary') {
      if (reviewed) throw new WorldGroupSafetyError('errorGroupRemovalMissing')
      return
    }
    const scope = await resolveScopeLike(reviewed?.scope ?? group.projectId)
    if (!await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) {
      if (reviewed) throw new WorldGroupSafetyError('errorGroupRemovalScope')
      return
    }
    if (!reviewed && !await requireBackupBefore({
      operation: () => displayWorldGroupSafety(getLang(), 'deleteOperation', { name: group.name }),
      projectId: group.projectId,
      details: () => displayWorldGroupSafety(getLang(), 'deleteDetails'),
    })) return
    await cascadeDeleteGroup(scope.projectId, id, reviewed?.boundary)

    // 刷新 store
    ++groupWriteRevision
    if (!sameWorld(get().loadedScope, scope)) return
    const groups = get().groups.filter(g => g.id !== id)
    const links = get().links.filter(l => l.fromGroupId !== id && l.toGroupId !== id)
    const activeGroupId = get().activeGroupId === id
      ? (groups.find(g => g.type === 'primary')?.id ?? groups[0]?.id ?? null)
      : get().activeGroupId
    set({ groups, links, activeGroupId })
  },

  reorderGroups: async (scopeInput, orderedIds, authority) => {
    const scope = await resolveScopeLike(scopeInput)
    await db.transaction('rw', scopeTransactionTables(db.worldGroups, ...authorityTables(authority)), async () => {
      await resolveScopeLike(scope)
      await authority?.assertCurrent()
      for (const [order, id] of orderedIds.entries()) {
        const group = await db.worldGroups.get(id)
        if (!group || !await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) {
          throw new WorldGroupSafetyError('errorSortScope')
        }
        await db.worldGroups.update(id, { order, updatedAt: Math.max(now(), group.updatedAt + 1) })
      }
      if (authority) await Dexie.Promise.resolve(authority.record(orderedIds))
    })
    groupWriteRevision++
    const groups = (await readOwnedRows<WorldGroup>(scope, 'worldGroups', { owner: 'world' })).sort((a, b) => a.order - b.order)
    if (sameWorld(get().loadedScope, scope)) set({ groups })
  },

  createLink: async (input, frozenScope, authority) => {
    const data = structuredClone(input), target = frozenScope ? { ...frozenScope } : data.projectId
    const { projectId, ...patch } = data
    validateLinkPatch(patch)
    if (['fromGroupId', 'toGroupId', 'linkType', 'bidirectional'].some(field => !Object.prototype.hasOwnProperty.call(patch, field))) throw new WorldGroupSafetyError('errorLinkRequired')
    const scope = await resolveScopeLike(target)
    if (scope.projectId !== projectId) throw new WorldGroupSafetyError('errorLinkCreateScope')
    const created = await db.transaction('rw', scopeTransactionTables(db.worldGroupLinks, db.worldGroups, ...authorityTables(authority)), async transaction => {
      const table = transaction.table<WorldGroupLink, number>('worldGroupLinks'), groups = transaction.table<WorldGroup, number>('worldGroups')
      await resolveScopeLike(scope)
      await authority?.assertCurrent()
      if (data.fromGroupId === data.toGroupId) throw new WorldGroupSafetyError('errorLinkSelf')
      const [from, to] = await Promise.all([groups.get(data.fromGroupId), groups.get(data.toGroupId)])
      if (!from || !to || !await assertRecordInScope(scope, 'worldGroups', from, { owner: 'world' })
        || !await assertRecordInScope(scope, 'worldGroups', to, { owner: 'world' })) throw new WorldGroupSafetyError('errorLinkEndpoints')
      const original = stampNewRecord(scope, 'worldGroupLinks', { ...data, createdAt: now(), updatedAt: now() } as WorldGroupLink, { owner: 'world' })
      const id = await db.worldGroupLinks.add.bind(table)(original) as number
      const actual = await table.get(id)
      if (!actual || !isPortableResourceUidV1(actual.ragDocumentId, 'world-group-link') || !await assertRecordInScope(scope, 'worldGroupLinks', actual, { owner: 'world' })
        || !linkFieldsMatch(actual, patch)) throw new WorldGroupSafetyError('errorLinkCreatedReadback')
      if (authority) await Dexie.Promise.resolve(authority.record([id]))
      return actual
    })
    groupWriteRevision++
    let actual: WorldGroupLink | undefined
    try {
      actual = await db.worldGroupLinks.get(created.id!)
      if (!actual || actual.ragDocumentId !== created.ragDocumentId || !await assertRecordInScope(scope, 'worldGroupLinks', actual, { owner: 'world' })
        || !linkFieldsMatch(actual, patch)) throw new WorldGroupSafetyError('errorLinkPostCommitChanged')
    } catch {
      throw Object.assign(new WorldGroupSafetyError('errorLinkCreateReadUnconfirmed'), { committedWorldLink: { id: created.id!, ragDocumentId: created.ragDocumentId } })
    }
    if (sameWorld(get().loadedScope, scope)) set({ links: [...get().links.filter(link => link.id !== actual!.id), actual] })
    return actual.id!
  },

  updateLink: async (id, input, options) => {
    const patch = structuredClone(input)
    const config = options ? structuredClone({ scope: options.scope, expected: options.expected }) : undefined
    const authority = options?.authority
    validateLinkPatch(patch)
    const initialRead = db.worldGroupLinks.get(id)
    void initialRead.catch(() => undefined)
    const selected = config?.scope ? resolveScopeLike(config.scope) : initialRead.then(row => {
      if (!row) throw new WorldGroupSafetyError('errorLinkMissing')
      return resolveScopeLike(row.projectId)
    })
    void selected.catch(() => undefined)
    return coordinatePendingEditV1({ key: `world-link:${id}`, persist: async () => {
      const scope = await selected, initial = await initialRead
      const updated = await db.transaction('rw', scopeTransactionTables(db.worldGroupLinks, db.worldGroups, ...authorityTables(authority)), async transaction => {
        const table = transaction.table<WorldGroupLink, number>('worldGroupLinks'), groups = transaction.table<WorldGroup, number>('worldGroups')
        const update = db.worldGroupLinks.update.bind(table)
        await resolveScopeLike(scope)
        await authority?.assertCurrent()
        const current = await table.get(id)
        if (!current || !initial || current.ragDocumentId !== initial.ragDocumentId || !await assertRecordInScope(scope, 'worldGroupLinks', current, { owner: 'world' })) throw new WorldGroupSafetyError('errorLinkGoneScope')
        if (config?.expected && (current.id !== config.expected.id || current.ragDocumentId !== config.expected.ragDocumentId
          || !isPortableResourceUidV1(current.ragDocumentId, 'world-group-link') || !linkFieldsMatch(current, Object.fromEntries(LINK_AUTHOR_FIELDS.map(field => [field, config.expected![field]]))))) throw new WorldGroupSafetyError('errorLinkConcurrent')
        const fromId = patch.fromGroupId ?? current.fromGroupId, toId = patch.toGroupId ?? current.toGroupId
        if (fromId === toId) throw new WorldGroupSafetyError('errorLinkSelf')
        const [from, to] = await Promise.all([groups.get(fromId), groups.get(toId)])
        if (!from || !to || !await assertRecordInScope(scope, 'worldGroups', from, { owner: 'world' })
          || !await assertRecordInScope(scope, 'worldGroups', to, { owner: 'world' })) throw new WorldGroupSafetyError('errorLinkEndpoints')
        if (await update(id, { ...patch, updatedAt: Math.max(now(), current.updatedAt + 1) }) !== 1) throw new WorldGroupSafetyError('errorLinkZeroRows')
        const actual = await table.get(id)
        if (!actual || actual.ragDocumentId !== current.ragDocumentId || !await assertRecordInScope(scope, 'worldGroupLinks', actual, { owner: 'world' }) || !linkFieldsMatch(actual, patch)) throw new WorldGroupSafetyError('errorLinkExactReadback')
        if (authority) await Dexie.Promise.resolve(authority.record([id]))
        return actual
      })
      groupWriteRevision++
      let actual: WorldGroupLink | undefined
      try {
        actual = await db.worldGroupLinks.get(id)
        if (!actual || actual.ragDocumentId !== updated.ragDocumentId || !await assertRecordInScope(scope, 'worldGroupLinks', actual, { owner: 'world' }) || !linkFieldsMatch(actual, patch)) throw new WorldGroupSafetyError('errorLinkContentsChanged')
      } catch {
        throw Object.assign(new WorldGroupSafetyError('errorLinkUpdateReadUnconfirmed'), { committedWorldLink: { id, ragDocumentId: updated.ragDocumentId } })
      }
      if (sameWorld(get().loadedScope, scope)) {
        const cached = get().links
        set({ links: cached.some(link => link.id === id) ? cached.map(link => link.id === id ? actual! : link) : [...cached, actual] })
      }
      return actual
    } })
  },

  deleteLink: async (id, frozenScope, authority) => {
    const current = await db.worldGroupLinks.get(id)
    if (!current) return
    const scope = await resolveScopeLike(frozenScope ?? current.projectId)
    await db.transaction('rw', scopeTransactionTables(db.worldGroupLinks, ...authorityTables(authority)), async () => {
      await resolveScopeLike(scope)
      await authority?.assertCurrent()
      const latest = await db.worldGroupLinks.get(id)
      if (!latest || !await assertRecordInScope(scope, 'worldGroupLinks', latest, { owner: 'world' })) return
      await db.worldGroupLinks.delete(id)
      if (authority) await Dexie.Promise.resolve(authority.record([id]))
    })
    groupWriteRevision++
    if (sameWorld(get().loadedScope, scope)) set({ links: get().links.filter(l => l.id !== id) })
  },

  ensurePrimaryGroup: async (scopeInput: WorkspaceScopeLike) => {
    const locale = getLang()
    const scope = await resolveScopeLike(scopeInput)
    const id = await db.transaction('rw', db.worldGroups, () => ensurePrimaryInDatabase(scope, undefined, locale))

    // 刷新
    const groups = (await readOwnedRows<WorldGroup>(scope, 'worldGroups', { owner: 'world' })).sort((a, b) => a.order - b.order)
    if (sameWorld(get().loadedScope, scope)) set({ groups, activeGroupId: get().activeGroupId ?? id })
    return id
  },

  enableMultiWorld: async (scopeInput: WorkspaceScopeLike, authority?: WorldStructureWriteAuthority) => {
    const locale = getLang()
    const scope = await resolveScopeLike(scopeInput)
    const projectId = scope.projectId
    // 从单世界创作切换到多世界创作会批量重分配语义记录的 worldGroupId，
    // 因此即使不删除数据，也必须先经过显式备份确认。
    const proceed = authority || await requireBackupBefore({
      operation: () => displayWorldGroupSafety(getLang(), 'enableOperation'),
      projectId,
      details: () => displayWorldGroupSafety(getLang(), 'enableDetails'),
    })
    if (!proceed) return false  // 用户取消

    // 整个工作区的开关只提交一次；每个 World 使用自己的主世界。
    // 在事务确认前，不把临时主世界发布进全局缓存。
    let primaryId: number | null = null
    await db.transaction('rw', [...new Set([...transactionTablesFor('assignPrimaryWorld'), ...authorityTables(authority)])], async transaction => {
      const plan = await readMultiWorldEnablePlanV1(scope, transaction)
      await authority?.assertCurrent(transaction, plan)
      const primaryGroups = new Map<number, number>()
      for (const world of plan.worlds) {
        const work = plan.works.find(work => work.worldId === world.id)!
        const id = world.primary?.id ?? await ensurePrimaryInDatabase({ projectId, worldId: world.id, workId: work.id }, transaction, locale)
        primaryGroups.set(world.id, id)
      }
      await applyUnscopedWorldAssignmentsV1(plan.assignments, primaryGroups, transaction)
      primaryId = primaryGroups.get(scope.worldId) ?? null
      await updateWorkspace(projectId, { enableMultiWorld: true })
      if (authority) await Dexie.Promise.resolve(authority.record(primaryId === null ? [] : [primaryId], transaction))
    })
    groupWriteRevision++
    const groups = (await readOwnedRows<WorldGroup>(scope, 'worldGroups', { owner: 'world' })).sort((a, b) => a.order - b.order)
    if (sameWorld(get().loadedScope, scope)) set({ groups, activeGroupId: primaryId })
    return true
  },

  disableMultiWorld: async (scopeInput, authority) => {
    const scope = await resolveScopeLike(scopeInput)
    await db.transaction('rw', scopeTransactionTables(...authorityTables(authority)), async transaction => {
      await resolveScope({ scope }, transaction)
      await authority?.assertCurrent(transaction)
      await updateWorkspace(scope.projectId, { enableMultiWorld: false })
      const project = await transaction.table(db.projects.name).get(scope.projectId)
      if (project?.enableMultiWorld !== false) throw new WorldGroupSafetyError('errorDisableUnconfirmed')
      if (authority) await Dexie.Promise.resolve(authority.record([], transaction))
    })
  },

  setActiveGroup: (id) => {
    set({ activeGroupId: id })
  },
}))
