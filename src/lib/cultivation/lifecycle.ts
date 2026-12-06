import type { Transaction } from 'dexie'
import { db } from '../db/schema'
import { previewNarrativeReferenceRemovalV1, remapNarrativeDomainReferencesV1 } from '../narrative-domain/lifecycle'
import {
  cultivationLifecycleTableV1,
  detachCultivationProgressSystems,
  previewCultivationProgressSystemDetachesV1,
  refreshCultivationProgressStageSources,
  verifyCultivationReferencePatchV1,
} from './progress-lifecycle'

/** 必须在 transactionTablesForReferences('cultivationSystems') 的 rw 事务中调用。 */
export async function clearCultivationSystemReferences(
  projectId: number,
  systemIds: ReadonlySet<number>,
  transaction?: Transaction,
): Promise<void> {
  if (systemIds.size === 0) return
  for (const id of systemIds) await remapNarrativeDomainReferencesV1({ table: 'cultivationSystems', fromId: id }, transaction)
  for (const { table, row, patch } of await readDirectCultivationSystemRemovals(projectId, systemIds, transaction)) {
    const records = transaction ? transaction.table(table) : db.table(table)
    await records.update(row.id!, { ...patch, updatedAt: Date.now() })
  }
  await detachCultivationProgressSystems(projectId, systemIds, transaction)
}

async function readDirectCultivationSystemRemovals(projectId: number, systemIds: ReadonlySet<number>, transaction?: Transaction) {
  const characterTable = cultivationLifecycleTableV1(db.characters, transaction)
  const entryTable = cultivationLifecycleTableV1(db.codexEntries, transaction)
  const factTable = cultivationLifecycleTableV1(db.temporalFacts, transaction)
  const [characters, entries, facts] = await Promise.all([
    characterTable.where('projectId').equals(projectId).toArray(),
    entryTable.where('projectId').equals(projectId).toArray(),
    factTable.where('projectId').equals(projectId).toArray(),
  ])
  const fields = { cultivationSystemId: null, cultivationStageId: null }
  return [
    ...characters.filter(row => row.id != null && row.cultivationSystemId != null && systemIds.has(row.cultivationSystemId))
      .map(row => ({ table: 'characters', row, patch: fields })),
    ...entries.filter(row => row.id != null && row.cultivationSystemId != null && systemIds.has(row.cultivationSystemId))
      .map(row => ({ table: 'codexEntries', row, patch: fields })),
    ...facts.filter(row => row.id != null && row.sourceCultivationSystemId != null && systemIds.has(row.sourceCultivationSystemId))
      .map(row => ({ table: 'temporalFacts', row, patch: { sourceCultivationSystemId: null,
        status: row.status === 'rejected' || row.status === 'superseded' ? row.status : 'source-missing' } })),
  ]
}

export async function previewCultivationSystemReferenceRemovalsV1(projectId: number, systemIds: ReadonlySet<number>, transaction?: Transaction) {
  if (!systemIds.size) return []
  const direct = await readDirectCultivationSystemRemovals(projectId, systemIds, transaction)
  const progress = await previewCultivationProgressSystemDetachesV1(projectId, systemIds, transaction)
  const narrative = []
  for (const fromId of systemIds) narrative.push(...await previewNarrativeReferenceRemovalV1({ table: 'cultivationSystems', fromId }, transaction))
  return [...direct, ...progress, ...narrative]
}

/** 阶段从图谱删除时，只清该阶段引用，保留仍有效的体系关联。 */
export async function clearRemovedCultivationStageReferences(
  projectId: number,
  systemId: number,
  removedStageIds: ReadonlySet<string>,
  transaction?: Transaction,
): Promise<void> {
  if (removedStageIds.size === 0) return
  const characterTable = cultivationLifecycleTableV1(db.characters, transaction), entryTable = cultivationLifecycleTableV1(db.codexEntries, transaction)
  const updateCharacter = db.characters.update.bind(characterTable), updateEntry = db.codexEntries.update.bind(entryTable)
  const [characters, entries] = await Promise.all([
    characterTable.where('projectId').equals(projectId).toArray(),
    entryTable.where('projectId').equals(projectId).toArray(),
  ])
  for (const character of characters) {
    if (character.id != null && character.cultivationSystemId === systemId
      && character.cultivationStageId && removedStageIds.has(character.cultivationStageId)) {
      const patch = { cultivationStageId: null, updatedAt: Date.now() }
      await verifyCultivationReferencePatchV1(characterTable, character, patch, await updateCharacter(character.id, patch))
    }
  }
  for (const entry of entries) {
    if (entry.id != null && entry.cultivationSystemId === systemId
      && entry.cultivationStageId && removedStageIds.has(entry.cultivationStageId)) {
      const patch = { cultivationStageId: null, updatedAt: Date.now() }
      await verifyCultivationReferencePatchV1(entryTable, entry, patch, await updateEntry(entry.id, patch))
    }
  }
}

export { refreshCultivationProgressStageSources }
