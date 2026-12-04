import { db } from '../db/schema'
import { previewNarrativeReferenceRemovalV1, remapNarrativeDomainReferencesV1 } from '../narrative-domain/lifecycle'
import { parseEntryRefs, stringifyEntryRefs } from '../types/codex'

/**
 * 从项目内所有剩余词条的 refs JSON 中移除已删除词条 ID。
 *
 * 调用方负责把本函数与实际删除放进同一个 Dexie 事务，确保不会出现
 * “目标已删但引用清理失败”的半完成状态。
 */
export async function removeCodexEntryReferences(
  projectId: number,
  deletedIds: ReadonlySet<number>,
): Promise<void> {
  if (deletedIds.size === 0) return
  for (const id of deletedIds) await remapNarrativeDomainReferencesV1({ table: 'codexEntries', fromId: id })
  const changes = await directCodexEntryReferenceRemovals(projectId, deletedIds)
  for (const change of changes) {
    if (change.table === 'codexEntries') await db.codexEntries.update(change.row.id!, { refs: change.patch.refs, updatedAt: Date.now() })
    else await db.characters.update(change.row.id!, { raceEntryId: null, updatedAt: Date.now() })
  }
}

async function directCodexEntryReferenceRemovals(projectId: number, deletedIds: ReadonlySet<number>) {
  const [entries, characters] = await Promise.all([
    db.codexEntries.where('projectId').equals(projectId).toArray(), db.characters.where('projectId').equals(projectId).toArray(),
  ])
  const codex = entries.flatMap(row => {
    if (row.id == null || deletedIds.has(row.id)) return []
    const refs = parseEntryRefs(row.refs)
    let changed = false
    const next: Record<string, number[]> = {}
    for (const [field, ids] of Object.entries(refs)) {
      const kept = ids.filter(id => !deletedIds.has(id))
      if (kept.length !== ids.length) changed = true
      next[field] = kept
    }
    return changed ? [{ table: 'codexEntries' as const, row, patch: { refs: stringifyEntryRefs(next) } }] : []
  })
  const races = characters.filter(row => row.id != null && row.raceEntryId != null && deletedIds.has(row.raceEntryId))
    .map(row => ({ table: 'characters' as const, row, patch: { raceEntryId: null } }))
  return [...codex, ...races]
}

export async function previewCodexEntryReferenceRemovalV1(projectId: number, entryId: number) {
  return previewCodexEntryReferenceRemovalsV1(projectId, new Set([entryId]))
}

export async function previewCodexEntryReferenceRemovalsV1(projectId: number, deletedIds: ReadonlySet<number>) {
  if (!deletedIds.size) return []
  const direct = await directCodexEntryReferenceRemovals(projectId, deletedIds)
  const narrative = []
  for (const fromId of deletedIds) {
    const changes = await previewNarrativeReferenceRemovalV1({ table: 'codexEntries', fromId })
    for (const change of changes) {
      if (change.table !== 'codexEntries' || !deletedIds.has(change.row.id as number)) narrative.push(change)
    }
  }
  return [...direct, ...narrative]
}
