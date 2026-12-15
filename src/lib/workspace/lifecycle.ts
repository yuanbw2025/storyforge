import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/**
 * Workspace/World/Work 生命周期边界。
 *
 * World owns canon; Work owns authored projections. Deleting a Work must never
 * touch World-owned rows, while deleting a World requires explicit confirmation
 * before removing its Works and all dependent content.
 */
import type { Transaction } from 'dexie'
import { db } from '../db/schema'
import { PROJECT_TABLES, REGISTRY_BY_NAME } from '../registry/project-tables'
import { transactionTablesFor, cascadeDeleteProject, type WorkspaceDeletionBoundaryV1 } from '../registry/lifecycle'
import { resolveWorkspaceOwnership, resolveWorldAuthoringOwnershipV1 } from './ownership'
import { markAndSweepAgentRunArtifactsV1 } from '../memory/artifact-retention-store'
import { previewNarrativeReferenceRemovalV1, remapNarrativeDomainReferencesV1 } from '../narrative-domain/lifecycle'
import { clearRegisteredArrayReferences, registeredArrayReferencesTo, visitRegisteredArrayReferenceRemovalV1 } from '../registry/array-references'
import type { Work } from '../types'
import { clearProjectFolderHandle } from '../storage/folder-handle-store'

function ownerField(spec: typeof PROJECT_TABLES[number]): { owner: 'world' | 'work'; field: string } | null {
  const locator = spec.domainOwner?.locator
  if (locator?.kind === 'field' && (locator.owner === 'world' || locator.owner === 'work')) {
    return { owner: locator.owner, field: locator.field }
  }
  return null
}

function parseSimpleTarget(target: string): { tableName: string; field: string } | null {
  const match = target.match(/^([^[]+)\[([^\]]+)\]$/)
  return match ? { tableName: match[1], field: match[2] } : null
}

async function keysReferencingField(
  table: typeof PROJECT_TABLES[number]['table'],
  field: string,
  sourceId: number,
): Promise<number[]> {
  const indexed = table.schema.primKey.keyPath === field
    || table.schema.idxByName[field] != null
  if (indexed) return table.where(field).equals(sourceId).primaryKeys()
  // PROJECT_TABLES may govern semantically important but intentionally
  // unindexed optional references. Deletion is rare and correctness is more
  // important than forcing every nullable evidence pointer into the schema.
  return table.filter(row => row[field] === sourceId).primaryKeys()
}

export async function cascadeRegisteredReferences(
  sourceTableName: string,
  sourceId: number,
  transaction?: Transaction,
): Promise<void> {
  await walkRegisteredReferenceRemoval(sourceTableName, sourceId, new Set(), undefined, transaction)
}

type ReferenceAffectedRow = {
  table: string
  key: number
  row: Record<string, unknown>
  action: 'detach' | 'delete'
  fields: string[]
  fieldsSetNull: string[]
}

export async function previewRegisteredReferenceCascade(sourceTableName: string, sourceId: number, transaction?: Transaction): Promise<ReferenceAffectedRow[]> {
  const changes = new Map<string, ReferenceAffectedRow>()
  await walkRegisteredReferenceRemoval(sourceTableName, sourceId, new Set(), change => {
    const id = `${change.table}:${change.key}`
    const prior = changes.get(id)
    if (!prior || change.action === 'delete') changes.set(id, change)
    else if (prior.action === 'detach') {
      prior.fields = [...new Set([...prior.fields, ...change.fields])].sort()
      prior.fieldsSetNull = [...new Set([...prior.fieldsSetNull, ...change.fieldsSetNull])].sort()
    }
  }, transaction)
  changes.delete(`${sourceTableName}:${sourceId}`)
  return [...changes.values()].sort((left, right) => left.table.localeCompare(right.table) || left.key - right.key)
}

async function walkRegisteredReferenceRemoval(sourceTableName: string, sourceId: number, visited: Set<string>,
  preview?: (change: ReferenceAffectedRow) => void,
  transaction?: Transaction,
): Promise<void> {
  const visitKey = `${sourceTableName}:${sourceId}`
  if (visited.has(visitKey)) return
  visited.add(visitKey)
  const source = REGISTRY_BY_NAME.get(sourceTableName)
  if (!source) throw ((sfErrorP03) => new SfProjectCopyError("/source_0ea8b786768bdbf9e996d379", `[workspace-lifecycle] 未登记表 ${sfErrorP03}`, {p0: sfErrorP03}))(`${(sourceTableName)}`)
  if (preview) {
    await visitRegisteredArrayReferenceRemovalV1(sourceTableName, sourceId, ({ table, key, row, patch }) => {
      preview({ table, key, row, action: 'detach', fields: Object.keys(patch).sort(), fieldsSetNull: Object.keys(patch).filter(field => patch[field] === null).sort() })
    }, transaction)
    for (const { table, row, patch } of await previewNarrativeReferenceRemovalV1({ table: sourceTableName, fromId: sourceId }, transaction)) {
      preview({ table, key: row.id as number, row, action: 'detach', fields: Object.keys(patch).sort(), fieldsSetNull: [] })
    }
  } else {
    if (registeredArrayReferencesTo(sourceTableName).length) await clearRegisteredArrayReferences(sourceTableName, sourceId, transaction)
    await remapNarrativeDomainReferencesV1({ table: sourceTableName, fromId: sourceId }, transaction)
  }
  for (const ref of source.refs ?? []) {
    if (ref.kind !== 'simple' || ref.onDelete === 'keep') continue
    const target = parseSimpleTarget(ref.target)
    if (!target) throw ((sfErrorP02, sfErrorP1) => new SfProjectCopyError("/source_2eec6d88607cb91b8389a076", `[workspace-lifecycle] 无效引用 ${sfErrorP02} -> ${sfErrorP1}`, {p0: sfErrorP02, p1: sfErrorP1}))(`${(sourceTableName)}`, `${(ref.target)}`)
    const targetSpec = REGISTRY_BY_NAME.get(target.tableName)
    if (!targetSpec) throw ((sfErrorP0) => new SfProjectCopyError("/source_ae32a380574d738f657adb71", `[workspace-lifecycle] 引用目标未登记 ${sfErrorP0}`, {p0: sfErrorP0}))(`${(target.tableName)}`)
    const table = transaction ? transaction.table(targetSpec.name) : targetSpec.table
    const keys = await keysReferencingField(table, target.field, sourceId)
    for (const key of keys) {
      if (preview) {
        const row = await table.get(key)
        if (!row) continue
        const detaches = ref.onDelete === 'setNull'
        preview({ table: target.tableName, key, row, action: detaches ? 'detach' : 'delete',
          fields: detaches ? [target.field] : [], fieldsSetNull: detaches ? [target.field] : [] })
        if (!detaches) await walkRegisteredReferenceRemoval(target.tableName, key, visited, preview, transaction)
        continue
      }
      if (ref.onDelete === 'setNull') {
        await table.update(key, { [target.field]: null })
      } else {
        await walkRegisteredReferenceRemoval(target.tableName, key, visited, undefined, transaction)
        await table.delete(key)
      }
    }
  }
}

async function deleteOwnerRows(owner: 'world' | 'work', ownerId: number): Promise<void> {
  for (const spec of PROJECT_TABLES) {
    if (!spec.table || spec.name === 'projects' || spec.name === 'worlds' || spec.name === 'works') continue
    const locator = spec.domainOwner?.locator
    let field: string | undefined
    if (locator?.kind === 'field' && locator.owner === owner) {
      field = locator.field
    } else if (locator?.kind === 'exclusive-fields') {
      field = owner === 'world' ? locator.worldField : locator.workField
    } else if (locator?.kind === 'exclusive-work-instance') {
      field = owner === 'work' ? locator.workField : locator.worldField
    }
    if (field === undefined) continue
    // Read native keys from the matching collection: a table may use a key
    // such as analysisRunId, and an unrelated row.id is never authoritative.
    const keys = await spec.table.filter(row => row[field] === ownerId).primaryKeys()
    for (const key of keys) {
      await cascadeRegisteredReferences(spec.name, key)
      await spec.table.delete(key)
    }
  }
}

export async function deleteWork(workId: number, options?: { expected?: Work; boundary?: WorkspaceDeletionBoundaryV1 }): Promise<void> {
  const work = await db.works.get(workId)
  if (!work) {
    if (options?.expected || options?.boundary) throw new SfProjectCopyError("/source_132cf567026805c4dfa87c3e", '作品已变化或删除，请刷新作品库后重新确认。')
    return
  }
  await resolveWorkspaceOwnership(work.projectId)
  const boundary = options?.boundary
  await db.transaction('rw', [...transactionTablesFor('deleteProject'), ...(boundary?.tables ?? [])], async transaction => {
    const current = await db.works.get(workId)
    const expected = options?.expected
    if (!current || (expected && (expected.id !== workId || current.projectId !== expected.projectId
      || current.worldId !== expected.worldId || current.code !== expected.code || current.kind !== expected.kind || current.updatedAt !== expected.updatedAt))) {
      throw new SfProjectCopyError("/source_132cf567026805c4dfa87c3e", '作品已变化或删除，请刷新作品库后重新确认。')
    }
    if (boundary) await boundary.assertBefore(transaction)
    await cascadeRegisteredReferences('works', workId)
    await deleteOwnerRows('work', workId)
    await db.works.delete(workId)
    const project = await db.projects.get(work.projectId)
    if (project?.activeWorkId === workId) {
      const replacement = await db.works.where('worldId').equals(work.worldId).and(row => row.projectId === work.projectId).sortBy('updatedAt')
      const nextWork = replacement[replacement.length - 1]
      const world = await db.worlds.get(work.worldId)
      if (!world) throw new SfProjectCopyError("/source_b25dfa35e7c22aeb024b16ad", '[workspace-lifecycle] Work 的语义作用域根在删除过程中丢失')
      await db.projects.update(work.projectId, {
        activeWorldId: world.id!,
        activeWorkId: nextWork?.id ?? null,
        updatedAt: Date.now(),
      })
    }
    if (boundary) await boundary.recordAfter(transaction)
  })
  await markAndSweepAgentRunArtifactsV1(work.projectId)
}

export async function deleteWorld(worldId: number, options: { confirm: boolean } = { confirm: false }): Promise<void> {
  const world = await db.worlds.get(worldId)
  if (!world) return
  const works = await db.works.where('worldId').equals(worldId).toArray()
  if (works.length && !options.confirm) {
    throw new SfProjectCopyError("/source_f006526faefa09d75d468850", '[workspace-lifecycle] 删除 World 前必须显式确认其 Works 将一并删除')
  }
  const projectRoot = await db.projects.get(world.projectId)
  if (projectRoot?.workspacePurpose === 'world-engine') {
    await resolveWorldAuthoringOwnershipV1({ projectId: world.projectId, worldId })
  } else {
    await resolveWorkspaceOwnership(world.projectId)
  }
  await db.transaction('rw', transactionTablesFor('deleteProject'), async () => {
    for (const work of works) {
      await cascadeRegisteredReferences('works', work.id!)
      await deleteOwnerRows('work', work.id!)
    }
    await db.works.bulkDelete(works.map(work => work.id!).filter(Boolean))
    await cascadeRegisteredReferences('worlds', worldId)
    await deleteOwnerRows('world', worldId)
    await db.worlds.delete(worldId)
    const project = await db.projects.get(world.projectId)
    if (project?.activeWorldId === worldId) {
      const replacement = await db.worlds.where('projectId').equals(world.projectId).sortBy('updatedAt')
      const nextWorld = replacement[replacement.length - 1]
      let nextWork
      if (nextWorld?.id != null) {
        const candidates = await db.works.where('worldId').equals(nextWorld.id).sortBy('updatedAt')
        nextWork = candidates[candidates.length - 1]
      }
      await db.projects.update(world.projectId, {
        activeWorldId: nextWorld?.id ?? null,
        activeWorkId: nextWork?.id ?? null,
        updatedAt: Date.now(),
      })
    }
  })
  await markAndSweepAgentRunArtifactsV1(world.projectId)
}

export async function deleteWorkspace(projectId: number, boundary?: WorkspaceDeletionBoundaryV1): Promise<void> {
  const project = await db.projects.get(projectId)
  await cascadeDeleteProject(projectId, boundary)
  if (project) {
    await clearProjectFolderHandle(project).catch(error => {
      console.warn('[project-storage] 删除项目后清理文件夹关联失败', error)
    })
  }
}

export function registeredOwnerField(tableName: string): { owner: 'world' | 'work'; field: string } | null {
  const spec = PROJECT_TABLES.find(candidate => candidate.name === tableName)
  return spec ? ownerField(spec) : null
}
