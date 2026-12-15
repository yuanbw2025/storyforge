import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { Transaction } from 'dexie'
import { db } from '../db/schema'
import type { Work } from '../types'
import { PROJECT_TABLES, REGISTRY_BY_NAME } from './project-tables'
import type { ArrayRef, DomainOwnerKind, ScopedScalarRef, TableSpec } from './types'

/** Array declarations belong to the holder; their items point to the source. */
export function registeredArrayReferencesTo(sourceTableName: string): { holder: TableSpec; ref: ArrayRef | ScopedScalarRef }[] {
  return PROJECT_TABLES.flatMap(holder => (holder.refs ?? []).flatMap(ref =>
    (ref.kind === 'array' && ref.itemTarget === sourceTableName && ref.onDelete !== 'keep') ||
      (ref.kind === 'scoped-scalar' && ref.sourceTable === sourceTableName)
      ? [{ holder, ref }] : []))
}

/** A reference update reads the same registered parent chain as its holder. */
export function includeReferenceOwnerTables(names: Set<string>): void {
  names.add('projects'); names.add('worlds'); names.add('works')
  const pending = [...names]
  while (pending.length) {
    const name = pending.pop()!
    const locator = REGISTRY_BY_NAME.get(name)?.domainOwner?.locator
    if (locator?.kind !== 'parent' || names.has(locator.table)) continue
    names.add(locator.table)
    pending.push(locator.table)
  }
}

type ReferenceOwner = { kind: DomainOwnerKind; id: number }

async function referenceOwner(spec: TableSpec, row: Record<string, unknown>, visited: Set<string>, transaction?: Transaction): Promise<ReferenceOwner | null> {
  const locator = spec.domainOwner?.locator
  if (!locator) return null
  if (locator.kind === 'parent') {
    const key = `${spec.name}:${String(row.id)}`
    if (visited.has(key)) return null
    visited.add(key)
    const parentSpec = REGISTRY_BY_NAME.get(locator.table)
    const parentId = row[locator.field]
    if (!parentSpec || typeof parentId !== 'number') return null
    const parents = transaction ? transaction.table(parentSpec.name) : parentSpec.table
    const parent = await parents.get(parentId) as Record<string, unknown> | undefined
    return parent && parent.projectId === row.projectId ? referenceOwner(parentSpec, parent, visited, transaction) : null
  }
  if (locator.kind === 'workspace') return typeof row.projectId === 'number' ? { kind: 'workspace', id: row.projectId } : null
  let kind: DomainOwnerKind, id: unknown
  if (locator.kind === 'field') { kind = locator.owner; id = row[locator.field] }
  else if (locator.kind === 'exclusive-fields') {
    if ((row[locator.worldField] != null) === (row[locator.workField] != null)) return null
    kind = row[locator.worldField] != null ? 'world' : 'work'
    id = row[kind === 'world' ? locator.worldField : locator.workField]
  } else {
    if ((row[locator.workField] != null) === (row[locator.instanceField] != null)) return null
    kind = row[locator.workField] != null ? 'work' : 'instance'
    id = row[kind === 'work' ? locator.workField : locator.instanceField]
  }
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? { kind, id } : null
}

async function sameReferenceOwner(source: ReferenceOwner, holder: ReferenceOwner | null, projectId: number,
  allowParentWorld: boolean, transaction?: Transaction): Promise<boolean> {
  if (!holder) return false
  if (source.kind === 'workspace') return source.id === projectId
  if (source.kind === holder.kind) return source.id === holder.id
  const works = transaction ? transaction.table<Work, number>(db.works.name) : db.works
  if (source.kind === 'world' && holder.kind === 'work') {
    const work = await works.get(holder.id)
    return work?.projectId === projectId && work.worldId === source.id
  }
  if (allowParentWorld && source.kind === 'work' && holder.kind === 'world') {
    const work = await works.get(source.id)
    return work?.projectId === projectId && work.worldId === holder.id
  }
  return false
}

/** Inside the caller's native rw transaction. Never change other owners or
 * normalize retained members, author text or an unrelated JSON string. */
export async function clearRegisteredArrayReferences(sourceTableName: string, sourceId: number, transaction?: Transaction): Promise<void> {
  await visitRegisteredArrayReferenceRemovalV1(sourceTableName, sourceId, async ({ table, key, row, patch }) => {
    const records = transaction ? transaction.table(table) : REGISTRY_BY_NAME.get(table)!.table
    await records.update(key, { ...patch,
      updatedAt: Math.max(Date.now(), typeof row.updatedAt === 'number' && Number.isFinite(row.updatedAt) ? row.updatedAt + 1 : 0),
    })
  }, transaction)
}

export async function visitRegisteredArrayReferenceRemovalV1(sourceTableName: string, sourceId: number,
  visit: (change: { table: string; key: number; row: Record<string, unknown>; patch: Record<string, unknown> }) => void | Promise<void>,
  transaction?: Transaction,
): Promise<void> {
  const incoming = registeredArrayReferencesTo(sourceTableName)
  if (!incoming.length) return
  const sourceSpec = REGISTRY_BY_NAME.get(sourceTableName)!
  const sources = transaction ? transaction.table(sourceSpec.name) : sourceSpec.table
  const source = await sources.get(sourceId) as Record<string, unknown> | undefined
  if (!source || typeof source.projectId !== 'number') return
  const sourceOwner = await referenceOwner(sourceSpec, source, new Set(), transaction)
  // Parent roots may already be removed during a whole-owner deletion. Its
  // remaining children are deleted by that lifecycle, not assigned a new owner.
  if (!sourceOwner) return
  for (const holder of new Set(incoming.map(item => item.holder))) {
    const refs = incoming.filter(item => item.holder === holder).map(item => item.ref)
    const records = transaction ? transaction.table(holder.name) : holder.table
    const rows = records.schema.idxByName.projectId
      ? records.where('projectId').equals(source.projectId)
      : records.filter(row => row.projectId === source.projectId)
    for (const key of await rows.primaryKeys()) {
      const row = await records.get(key) as Record<string, unknown> | undefined
      if (!row) continue
      const owner = await referenceOwner(holder, row, new Set(), transaction)
      const patch: Record<string, unknown> = {}
      for (const ref of refs) {
        if (!await sameReferenceOwner(sourceOwner, owner, source.projectId, ref.scope === 'same-owner-or-parent-world', transaction)) continue
        const current = row[ref.field]
        if (current == null) continue
        if (ref.kind === 'scoped-scalar') {
          if ((!ref.when || row[ref.when.field] === ref.when.equals) && current === sourceId) patch[ref.field] = null
          continue
        }
        let values: unknown = current
        if (typeof current === 'string') {
          try { values = JSON.parse(current) }
          catch { throw ((sfErrorP02, sfErrorP12) => new SfProjectCopyError("/source_43936c5964f1ca8cb17f51ca", `引用清理遇到损坏的 ${sfErrorP02}.${sfErrorP12}；删除已取消，原数据保留。`, {p0: sfErrorP02, p1: sfErrorP12}))(`${(holder.name)}`, `${(ref.field)}`) }
        }
        if (!Array.isArray(values)) throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_35311ce611ced9af8d73d931", `引用清理遇到无效的 ${sfErrorP0}.${sfErrorP1}；删除已取消，原数据保留。`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(holder.name)}`, `${(ref.field)}`)
        if (ref.itemField) {
          const field = ref.itemField
          let changed = false
          const next = values.map(item => {
            if (item === null || typeof item !== 'object' || Array.isArray(item) || (item as Record<string, unknown>)[field] !== sourceId) return item
            changed = true
            return { ...item, [field]: null }
          })
          if (changed) patch[ref.field] = typeof current === 'string' ? JSON.stringify(next) : next
          continue
        }
        if (!values.includes(sourceId)) continue
        const next = ref.onDelete === 'setNullItem' ? values.map(value => value === sourceId ? null : value)
          : values.filter(value => value !== sourceId)
        patch[ref.field] = typeof current === 'string' ? JSON.stringify(next) : next
      }
      if (Object.keys(patch).length) await visit({ table: holder.name, key, row, patch })
    }
  }
}
