import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/**
 * 当前表生命周期派生 API。所有事务表集合从 PROJECT_TABLES 派生，
 * 禁止在 Store 或 service 中维护第二份手写清单。
 */
import Dexie, { type Collection, type Table, type Transaction } from 'dexie'
import { db } from '../db/schema'
import { previewCodexEntryReferenceRemovalsV1, removeCodexEntryReferences } from '../codex/references'
import { clearCultivationSystemReferences, previewCultivationSystemReferenceRemovalsV1 } from '../cultivation/lifecycle'
import { PROJECT_TABLES, REGISTRY_BY_NAME } from './project-tables'
import { markAndSweepAgentRunArtifactsV1 } from '../memory/artifact-retention-store'
import type { TableSpec } from './types'
import { previewNarrativeReferenceRemovalV1, remapNarrativeDomainReferencesV1 } from '../narrative-domain/lifecycle'
import { canonicalStringify } from '../agent/run/hash'
import { assertLifecycleRecordInTransactionV1 } from '../workspace/scope'
import type { WorkspaceScope } from '../types'
import { clearRegisteredArrayReferences, includeReferenceOwnerTables, registeredArrayReferencesTo, visitRegisteredArrayReferenceRemovalV1 } from './array-references'

// ─────────────────────────────────────────────────────────────
// 派生选择器
// ─────────────────────────────────────────────────────────────

/** 参与删项目级联的表(project / direct-child / indirect / transient / blob,不含 global) */
export function projectScopedTables(): TableSpec[] {
  return PROJECT_TABLES.filter(s => s.owner !== 'global')
}

/** 带 worldGroupId 的表(多世界隔离 / 盖章 / 删世界级联) */
export function worldScopedTables(): TableSpec[] {
  return PROJECT_TABLES.filter(s => s.worldScoped)
}

/** 可导出表 */
export function exportableTables(): TableSpec[] {
  return PROJECT_TABLES.filter(s => s.exportable)
}

/** Runtime side tables are selected by their declared owner, including newly registered extensions. */
export function runtimeInstanceTablesV1(): Table[] {
  return PROJECT_TABLES.filter(spec => spec.domainOwner?.allowed.includes('instance')).map(spec => spec.table)
}

/**
 * 某个生命周期操作需要的 Dexie 事务表清单。
 * 防止事务声明漏表。
 */
export function transactionTablesFor(
  op: 'deleteProject' | 'deleteGroup' | 'assignPrimaryWorld' | 'importProject' | 'deleteChapters',
): Table[] {
  if (op === 'deleteProject' || op === 'importProject' || op === 'deleteChapters') {
    // 删项目/导入项目/删章节:所有非 global 表。导入与局部删除事务保持宽表声明,
    // 避免完整性断言或新增 project-scoped 表漏进事务。
    return projectScopedTables().map(s => s.table)
  }
  if (op === 'deleteGroup') {
    // 删世界组:所有 worldScoped 表 + 角色(homeWorldGroupId setNull)+ 大纲(worldGroupId setNull)+ 世界组本身
    const set = new Set<Table>(worldScopedTables().map(s => s.table))
    set.add(db.characters)
    set.add(db.outlineNodes)
    set.add(db.worldGroups)
    set.add(db.worldGroupLinks)
    for (const table of transactionTablesForReferences('cultivationSystems')) set.add(table)
    const refs = registeredArrayReferencesTo('worldGroups')
    const owners = new Set(refs.map(({ holder }) => holder.name))
    if (refs.length) includeReferenceOwnerTables(owners)
    for (const name of owners) set.add(REGISTRY_BY_NAME.get(name)!.table)
    for (const spec of PROJECT_TABLES) if (spec.worldSemantic?.projector) set.add(spec.table)
    return [...set]
  }
  // 归属时还校验 World/Work 根、父记录，并与工作区开关原子提交。
  // 从注册表派生完整作用域，不能只声明待更新的叶表。
  return projectScopedTables().map(s => s.table)
}

/**
 * 根记录及其在 PROJECT_TABLES.refs 中声明的直接引用方。
 * 供领域级生命周期事务使用；新增引用表时只改注册表，事务边界会自动扩展。
 */
export function transactionTablesForReferences(sourceTableName: string): Table[] {
  const source = REGISTRY_BY_NAME.get(sourceTableName)
  if (!source) throw ((sfErrorP04) => new SfProjectCopyError("/source_889ceb5a788690efc005ec2e", `未知 PROJECT_TABLES 表: ${sfErrorP04}`, {p0: sfErrorP04}))(`${(sourceTableName)}`)
  const names = new Set([sourceTableName])
  for (const ref of source.refs ?? []) {
    if (ref.kind !== 'simple' && ref.kind !== 'json') continue
    const targetName = ref.target.match(/^([^[]+)\[/)?.[1]
    if (targetName) names.add(targetName)
  }
  for (const spec of PROJECT_TABLES) if (spec.refs?.some(ref =>
    ref.kind === 'narrative-source-refs-v1' && ref.targetTables.includes(sourceTableName))) names.add(spec.name)
  const arrays = registeredArrayReferencesTo(sourceTableName)
  for (const { holder } of arrays) names.add(holder.name)
  if (arrays.length) includeReferenceOwnerTables(names)
  return [...names].map(name => {
    const spec = REGISTRY_BY_NAME.get(name)
    if (!spec) throw ((sfErrorP03, sfErrorP12) => new SfProjectCopyError("/source_85d8117fc21b45f931a06e0a", `PROJECT_TABLES 引用目标未登记: ${sfErrorP03} → ${sfErrorP12}`, {p0: sfErrorP03, p1: sfErrorP12}))(`${(sourceTableName)}`, `${(name)}`)
    return spec.table
  })
}

/** Recursive transaction closure for a lifecycle that follows registered
 * cascade refs beyond one level (for example Instance -> Run -> Event). */
export function transactionTablesForReferenceCascade(sourceTableName: string): Table[] {
  const source = REGISTRY_BY_NAME.get(sourceTableName)
  if (!source) throw ((sfErrorP02) => new SfProjectCopyError("/source_889ceb5a788690efc005ec2e", `未知 PROJECT_TABLES 表: ${sfErrorP02}`, {p0: sfErrorP02}))(`${(sourceTableName)}`)
  const names = new Set([sourceTableName])
  const pending = [source]
  while (pending.length > 0) {
    const current = pending.shift()!
    for (const ref of current.refs ?? []) {
      if (ref.kind !== 'simple' && ref.kind !== 'json') continue
      const targetName = ref.target.match(/^([^[]+)\[/)?.[1]
      if (!targetName || names.has(targetName)) continue
      const target = REGISTRY_BY_NAME.get(targetName)
      if (!target) throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_85d8117fc21b45f931a06e0a", `PROJECT_TABLES 引用目标未登记: ${sfErrorP0} → ${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(current.name)}`, `${(targetName)}`)
      names.add(targetName)
      pending.push(target)
    }
  }
  const sources = [...names]
  for (const spec of PROJECT_TABLES) if (spec.refs?.some(ref =>
    ref.kind === 'narrative-source-refs-v1' && sources.some(name => ref.targetTables.includes(name)))) names.add(spec.name)
  const arrays = sources.flatMap(name => registeredArrayReferencesTo(name))
  for (const { holder } of arrays) names.add(holder.name)
  if (arrays.length) includeReferenceOwnerTables(names)
  return [...names].map(name => REGISTRY_BY_NAME.get(name)!.table)
}

// ─────────────────────────────────────────────────────────────
// cascadeDeleteProject - 删项目级联清理(派生自注册表)
// ─────────────────────────────────────────────────────────────

/** Called inside the existing lifecycle write transaction. Batch exact,
 * consecutive integer keys so IndexedDB can remove each index range once.
 * Count the complete primary-key range before deleting: an imported fractional
 * or foreign key between two integers must never be swept into this scope. */
async function deleteScopedRows(table: Table, rows: Collection): Promise<void> {
  const keys = await rows.primaryKeys()
  if (!keys.length) return
  if (keys.some(key => typeof key !== 'number' || !Number.isSafeInteger(key))) {
    await rows.delete()
    return
  }
  const sorted = (keys as number[]).sort((left, right) => left - right)
  for (let start = 0; start < sorted.length;) {
    let end = start + 1
    while (end < sorted.length && sorted[end] === sorted[end - 1] + 1) end += 1
    if (end === start + 1) {
      await table.delete(sorted[start])
    } else {
      const range = table.where(':id').between(sorted[start], sorted[end - 1], true, true)
      if (await range.count() === end - start) await range.delete()
      else await table.where(':id').anyOf(sorted.slice(start, end)).delete()
    }
    start = end
  }
}

export interface WorkspaceDeletionBoundaryV1 {
  tables: readonly Table[]
  assertBefore(transaction: Transaction): Promise<void>
  recordAfter(transaction: Transaction): Promise<void>
}

async function clearDeletedWorkspaceAtlasViews(workspaceUid: string) {
  const cleanup = import('../authoring/atlas-view-cache')
    .then(({ clearAtlasWorkspaceViews }) => clearAtlasWorkspaceViews(workspaceUid))
  // Eval rollback can call this cascade while holding the root-identity locks.
  // Separate IDB work/imports must not let that enclosing transaction expire.
  if (Dexie.currentTransaction) await Dexie.waitFor(cleanup)
  else await cleanup
}

export async function cascadeDeleteProject(projectId: number, boundary?: WorkspaceDeletionBoundaryV1): Promise<void> {
  const workspaceUid = (await db.projects.get(projectId))?.workspaceUid
  if (!boundary && workspaceUid) await clearDeletedWorkspaceAtlasViews(workspaceUid)
  await db.transaction('rw', [...transactionTablesFor('deleteProject'), ...(boundary?.tables ?? [])], async transaction => {
    if (boundary) await boundary.assertBefore(transaction)
    // 同一写事务内先固定全部父键，再删任何父行；并发新导入不得漏入快照。
    // 写入端也在相同父表锁内复验根，删除提交后的旧任务不能再建子项。
    const indirectKeys = new Map<string, number[]>()
    for (const spec of projectScopedTables()) {
      if ((spec.owner === 'direct-child' || spec.owner === 'indirect') && spec.projectResolver) {
        indirectKeys.set(spec.name, await spec.projectResolver(projectId))
      }
    }
    // blob owner 父行(用于计算 blob key)
    const blobOwnerRows = new Map<string, any[]>()
    for (const spec of PROJECT_TABLES) {
      if (spec.refs?.some(r => r.kind === 'blob-owner')) {
        blobOwnerRows.set(spec.name, await (spec.table as any).where('projectId').equals(projectId).toArray())
      }
    }
    const importSessionIds = (await db.importSessions
      .where('projectId').equals(projectId).primaryKeys()) as number[]

    for (const spec of projectScopedTables()) {
      if (spec.name === 'projects') continue // 根表最后删

      if (spec.owner === 'project' || spec.owner === 'transient') {
        await deleteScopedRows(spec.table, spec.table.where('projectId').equals(projectId))
      } else if (spec.owner === 'direct-child' || spec.owner === 'indirect') {
        const parentKeys = indirectKeys.get(spec.name) ?? []
        const linkField = resolveLinkField(spec)
        if (parentKeys.length && linkField) {
          await deleteScopedRows(spec.table, spec.table.where(linkField).anyOf(parentKeys))
        }
      } else if (spec.owner === 'blob') {
        await deleteBlobsInTransaction(importSessionIds, blobOwnerRows)
      }
    }
    await db.projects.delete(projectId) // 根表最后删
    if (boundary) await boundary.recordAfter(transaction)
  })
  if (boundary && workspaceUid) {
    await clearDeletedWorkspaceAtlasViews(workspaceUid).catch(error => {
      console.warn('[workspace-lifecycle] 删除项目后清理地图视图失败', error)
    })
  }
}

/** 取间接归属表的关联字段名(从 indirect ref 里读;direct-child 用约定) */
function resolveLinkField(spec: TableSpec): string | null {
  for (const ref of spec.refs ?? []) {
    if (ref.kind === 'indirect') return ref.via.field
  }
  if (spec.name === 'referenceChunkAnalysis') return 'referenceId'
  return null
}

/** 事务内清理 blob(用预收集的数据,不重新查已被删的父表) */
async function deleteBlobsInTransaction(
  importSessionIds: number[],
  blobOwnerRows: Map<string, any[]>,
): Promise<void> {
  // (1) 普通导入 blob:importFiles 主键 = importSessions.id
  if (importSessionIds.length) await db.importFiles.bulkDelete(importSessionIds)

  // (2) blob-owner ref:用 keyResolver 计算 importFiles key(通用机制,当前无表使用)
  for (const spec of PROJECT_TABLES) {
    for (const ref of spec.refs ?? []) {
      if (ref.kind !== 'blob-owner') continue
      const owners = blobOwnerRows.get(spec.name) ?? []
      const keys = owners.map(row => ref.keyResolver(row)) as number[]
      if (keys.length) await db.importFiles.bulkDelete(keys)
    }
  }
}

// ─────────────────────────────────────────────────────────────
// cascadeDeleteGroup - 删世界组级联清理(派生自注册表)
// ─────────────────────────────────────────────────────────────

type GroupRow = Record<string, unknown> & { id: number }
export type WorldGroupDeletionRecordV1 = { table: string; key: number; row: GroupRow; action: 'delete' | 'detach'; fields: string[]; fieldsSetNull: string[] }

async function readWorldGroupDeletionRows(projectId: number, groupId: number, transaction?: Transaction) {
  const table = (name: string) => transaction?.table<GroupRow, number>(name) ?? db.table<GroupRow, number>(name)
  const group = await table('worldGroups').get(groupId)
  if (!group || group.projectId !== projectId) throw new SfProjectCopyError('/source_ae56baee9c39f11972b1c078', '原世界分组不存在或已不属于该项目。')
  const [scoped, characters, fromLinks, toLinks] = await Dexie.Promise.all([
    Dexie.Promise.all(worldScopedTables().map(async spec => {
      const field = spec.worldGroupField ?? 'worldGroupId'
      const rows = await table(spec.name).where('projectId').equals(projectId).filter(row => row[field] === groupId).toArray()
      return { name: spec.name, field, rows }
    })),
    table('characters').where('projectId').equals(projectId).filter(row => row.homeWorldGroupId === groupId).toArray(),
    table('worldGroupLinks').where('fromGroupId').equals(groupId).toArray(),
    table('worldGroupLinks').where('toGroupId').equals(groupId).toArray(),
  ])
  const links = [...new Map([...fromLinks, ...toLinks].map(row => [row.id, row])).values()]
  return { table, group, scoped, characters, links }
}

export async function previewWorldGroupDeletionV1(projectId: number, groupId: number, transaction?: Transaction): Promise<WorldGroupDeletionRecordV1[]> {
  const { group, scoped, characters, links } = await readWorldGroupDeletionRows(projectId, groupId, transaction)
  const changes = new Map<string, WorldGroupDeletionRecordV1>()
  const remove = (table: string, row: GroupRow) => changes.set(`${table}:${row.id}`, { table, key: row.id, row, action: 'delete', fields: [], fieldsSetNull: [] })
  const detach = (table: string, record: object, patch: object) => {
    const row = record as GroupRow
    const key = `${table}:${row.id}`
    const existing = changes.get(key)
    if (existing?.action === 'delete') return
    const fields = Object.keys(patch).filter(field => canonicalStringify(Reflect.get(patch, field)) !== canonicalStringify(row[field]))
    const fieldsSetNull = fields.filter(field => Reflect.get(patch, field) === null)
    if (!fields.length) return
    changes.set(key, { table, key: row.id, row, action: 'detach', fields: [...new Set([...(existing?.fields ?? []), ...fields])].sort(),
      fieldsSetNull: [...new Set([...(existing?.fieldsSetNull ?? []), ...fieldsSetNull])].sort() })
  }
  const collectNarrative = async (table: string, id: number) => {
    for (const change of await previewNarrativeReferenceRemovalV1({ table, fromId: id }, transaction)) detach(change.table, change.row, change.patch)
  }
  await visitRegisteredArrayReferenceRemovalV1('worldGroups', groupId, ({ table, row, patch }) => detach(table, row, patch), transaction)
  for (const { name, field, rows: linkedRows } of scoped) {
    const rows = linkedRows.filter(row => !changes.get(`${name}:${row.id}`)?.fieldsSetNull.includes(field))
    if (name === 'outlineNodes') {
      for (const row of rows) detach(name, row, { [field]: null })
      continue
    }
    const ids = new Set(rows.map(row => row.id))
    if (name === 'codexEntries' || name === 'cultivationSystems') {
      const references = name === 'codexEntries' ? await previewCodexEntryReferenceRemovalsV1(projectId, ids, transaction)
        : await previewCultivationSystemReferenceRemovalsV1(projectId, ids, transaction)
      for (const change of references) detach(change.table, change.row, change.patch)
    } else {
      for (const row of rows) await collectNarrative(name, row.id)
    }
    for (const row of rows) remove(name, row)
  }
  for (const row of characters) detach('characters', row, { homeWorldGroupId: null })
  for (const row of links) remove('worldGroupLinks', row)
  await collectNarrative('worldGroups', groupId)
  remove('worldGroups', group)
  return [...changes.values()].sort((left, right) => left.table.localeCompare(right.table) || left.key - right.key)
}

export async function cascadeDeleteGroup(projectId: number, wgId: number, boundary?: { tables: Table[];
  assertCurrent(transaction: Transaction): Promise<void>; recordAfter(transaction: Transaction): Promise<void> }): Promise<void> {
  const tables = [...transactionTablesFor('deleteGroup'), ...(boundary?.tables ?? [])]
  await db.transaction('rw', tables, async transaction => {
    if (boundary) await Dexie.Promise.resolve(boundary.assertCurrent(transaction))
    if ((await transaction.table('worldGroups').get(wgId))?.projectId !== projectId) throw new SfProjectCopyError('/source_ae56baee9c39f11972b1c078', '原世界分组不存在或已不属于该项目。')
    await clearRegisteredArrayReferences('worldGroups', wgId, transaction)
    const { table, scoped, characters, links } = await readWorldGroupDeletionRows(projectId, wgId, transaction)
    for (const { name, field, rows } of scoped) {
      if (name === 'outlineNodes') {
        for (const row of rows) await table(name).update(row.id, { [field]: null })
        continue
      }
      const ids = new Set(rows.map(row => row.id))
      if (name === 'codexEntries') await removeCodexEntryReferences(projectId, ids, transaction)
      else if (name === 'cultivationSystems') await clearCultivationSystemReferences(projectId, ids, transaction)
      else {
        for (const row of rows) {
          await remapNarrativeDomainReferencesV1({ table: name, fromId: row.id }, transaction)
          await table(name).delete(row.id)
        }
        continue
      }
      if (ids.size) await table(name).bulkDelete([...ids])
    }
    for (const row of characters) await table('characters').update(row.id, { homeWorldGroupId: null })
    if (links.length) await table('worldGroupLinks').bulkDelete(links.map(row => row.id))
    await remapNarrativeDomainReferencesV1({ table: 'worldGroups', fromId: wgId }, transaction)
    await table('worldGroups').delete(wgId)
    if (boundary) await Dexie.Promise.resolve(boundary.recordAfter(transaction))
  })
  await markAndSweepAgentRunArtifactsV1(projectId)
}

// ─────────────────────────────────────────────────────────────
// assignUnscopedRecordsToPrimaryWorld - 开启多世界时归属无主记录
// ─────────────────────────────────────────────────────────────

type UnscopedWorldRow = Record<string, unknown> & { id: number }
export type UnscopedWorldAssignmentV1 = {
  table: string
  field: string
  rows: { worldId: number; row: UnscopedWorldRow }[]
  unresolvedCount: number
}

/** Freeze the existing registered owner before assigning a group. A World-owned
 * row can match several Works in that World, but never two different Worlds. */
export async function readUnscopedWorldAssignmentsV1(
  projectId: number, scopes: readonly WorkspaceScope[], transaction: Transaction,
): Promise<UnscopedWorldAssignmentV1[]> {
  return Dexie.Promise.all(worldScopedTables().map(async spec => {
    const field = spec.worldGroupField ?? 'worldGroupId'
    const table = transaction.table<UnscopedWorldRow, number>(spec.name)
    const unassigned = (await table.where('projectId').equals(projectId).toArray())
      .filter(row => row[field] == null).sort((left, right) => left.id - right.id)
    const matchingWorlds = await Dexie.Promise.all(unassigned.map(row =>
      Dexie.Promise.all(scopes.map(scope => assertLifecycleRecordInTransactionV1(transaction, scope, spec.name, row)))
        .then(matches => [...new Set(scopes.filter((_, index) => matches[index]).map(scope => scope.worldId))]),
    ))
    const rows = unassigned.flatMap((row, index) => {
      const worlds = matchingWorlds[index]
      if (worlds.length > 1) throw ((p0) => new SfProjectCopyError('/source_be3418482a14d8b7f3a59f54', `无法唯一确认 ${p0} 的原 World；未调整任何归属。`, { p0 }))(spec.name)
      return worlds.length === 1 ? [{ worldId: worlds[0], row }] : []
    })
    return { table: spec.name, field, rows, unresolvedCount: unassigned.length - rows.length }
  }))
}

export async function applyUnscopedWorldAssignmentsV1(
  plan: readonly UnscopedWorldAssignmentV1[], primaryGroups: ReadonlyMap<number, number>, transaction: Transaction,
) {
  for (const { table, field, rows } of plan) {
    const records = transaction.table<UnscopedWorldRow, number>(table)
    for (const { worldId, row } of rows) {
      const groupId = primaryGroups.get(worldId)
      if (groupId == null || await records.update(row.id, { [field]: groupId }) !== 1) {
        throw ((p0) => new SfProjectCopyError('/source_629cb6948532e62260135ffe', `无法保存 ${p0} 的主世界归属；已撤销本次调整。`, { p0 }))(table)
      }
    }
  }
}

export async function assignUnscopedRecordsToPrimaryWorld(projectId: number, primaryId: number): Promise<void> {
  await db.transaction('rw', transactionTablesFor('assignPrimaryWorld'), async transaction => {
    const primary = await db.worldGroups.get(primaryId)
    const primaryWorldId = primary?.worldId
    const world = typeof primaryWorldId === 'number' ? await db.worlds.get(primaryWorldId) : undefined
    if (!primary || typeof primaryWorldId !== 'number' || primary.projectId !== projectId || primary.type !== 'primary' || world?.projectId !== projectId) {
      throw new SfProjectCopyError("/source_4a58f9fedcb8d02b1c52e5fb", '主世界归属无效；未调整任何记录。')
    }
    const works = await db.works.where('projectId').equals(projectId).filter(work => work.worldId === primaryWorldId).toArray()
    const scopes = works.map(work => ({ projectId, worldId: primaryWorldId, workId: work.id! }))
    const plan = await readUnscopedWorldAssignmentsV1(projectId, scopes, transaction)
    await applyUnscopedWorldAssignmentsV1(plan, new Map([[primaryWorldId, primaryId]]), transaction)
  })
}
