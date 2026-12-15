import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { Table, Transaction } from 'dexie'
import { db } from '../db/schema'
import { parseCultivationStages, type CultivationProgress, type CultivationStage } from '../types'
import { canonicalStringify } from '../agent/run/hash'

/** A lifecycle success must describe the actual native row, including retained
 * evidence and owner fields; a zero-row or collateral hook update is failure. */
export async function verifyCultivationReferencePatchV1(table: Table, before: { id?: number }, patch: Record<string, unknown>, written: number): Promise<void> {
  if (written !== 1 || before.id == null) throw new SfProjectCopyError("/source_e74609e8a5c98927664c0048", '修炼引用更新0行，原事务已回滚。')
  const actual = await table.get(before.id)
  if (!actual || canonicalStringify(actual) !== canonicalStringify({ ...before, ...patch })) throw new SfProjectCopyError("/source_a8ac9522201b3d06b901245b", '修炼引用后态不匹配，原事务已回滚。')
}

/** Capture the original native table even after a cryptographic preimage await. */
export function cultivationLifecycleTableV1<T>(table: Table<T, number>, transaction?: Transaction): Table<T, number> {
  if (!transaction) return table
  const native = transaction.idbtrans
  if (transaction.db !== db || !transaction.active || transaction.mode !== 'readwrite' || !native
    || !transaction.storeNames.includes(table.name) || !native.objectStoreNames.contains(table.name))
    throw new SfProjectCopyError("/source_c9dda172af18b65262cce792", '修炼引用更新缺少原生写事务或登记表。')
  return transaction.table<T, number>(table.name)
}

/** 章节删除保留正文证据与冗余标题，只断开 FK 并降级复核。 */
export async function detachCultivationProgressForDeletedChapters(
  chapterIds: readonly number[],
): Promise<void> {
  if (!chapterIds.length) return
  const deleted = new Set(chapterIds)
  const rows = await db.cultivationProgress.toArray()
  for (const row of rows) {
    if (row.id == null || row.sourceChapterId == null || !deleted.has(row.sourceChapterId)) continue
    await db.cultivationProgress.update(row.id, {
      sourceChapterId: null,
      status: 'source-missing',
      updatedAt: Date.now(),
    })
  }
}

/** 角色合并重映射；删除则保留角色名并断开软引用。 */
export async function remapCultivationProgressCharacterRefs(args: {
  projectId: number
  fromCharacterId: number
  toCharacterId?: number
  toName?: string
}, inspect?: (row: CultivationProgress, fields: string[]) => void): Promise<void> {
  const rows = await db.cultivationProgress
    .where('projectId').equals(args.projectId)
    .filter(row => row.characterId === args.fromCharacterId)
    .toArray()
  for (const row of rows) {
    if (row.id == null) continue
    const patch: Partial<CultivationProgress> = {
      characterId: args.toCharacterId ?? null,
      ...(args.toCharacterId != null && args.toName ? { characterName: args.toName } : {}),
      ...(args.toCharacterId == null ? { status: 'source-missing' as const } : {}),
      updatedAt: Date.now(),
    }
    if (inspect) inspect(row, Object.keys(patch))
    else await db.cultivationProgress.update(row.id, patch)
  }
}

/** 体系删除时保留历史证据和冗余名称，清除结构化引用。 */
export async function detachCultivationProgressSystems(
  projectId: number,
  systemIds: ReadonlySet<number>,
  transaction?: Transaction,
): Promise<void> {
  if (!systemIds.size) return
  const table = cultivationLifecycleTableV1(db.cultivationProgress, transaction)
  for (const { row, patch } of await previewCultivationProgressSystemDetachesV1(projectId, systemIds, transaction)) {
    await table.update(row.id!, { ...patch, updatedAt: Date.now() })
  }
}

export async function previewCultivationProgressSystemDetachesV1(projectId: number, systemIds: ReadonlySet<number>, transaction?: Transaction) {
  const table = cultivationLifecycleTableV1(db.cultivationProgress, transaction)
  const rows = await table.where('projectId').equals(projectId).toArray()
  return rows.filter(row => row.id != null && row.cultivationSystemId != null && systemIds.has(row.cultivationSystemId))
    .map(row => ({ table: 'cultivationProgress', row, patch: { cultivationSystemId: null, stageId: null, status: 'source-missing' as const } }))
}

/**
 * 阶段图谱变化：
 * - 被删阶段断引用并 source-missing；
 * - 保留 ID 但名称/父关系变化时标 stale，避免旧路径继续注入。
 */
export async function refreshCultivationProgressStageSources(args: {
  projectId: number
  systemId: number
  previousStages: string
  nextStages: string
}, transaction?: Transaction): Promise<void> {
  const previous = new Map(parseCultivationStages(args.previousStages).map(stage => [stage.id, stage]))
  const next = new Map(parseCultivationStages(args.nextStages).map(stage => [stage.id, stage]))
  const table = cultivationLifecycleTableV1(db.cultivationProgress, transaction), update = db.cultivationProgress.update.bind(table)
  const rows = await table
    .where('projectId').equals(args.projectId)
    .filter(row => row.cultivationSystemId === args.systemId)
    .toArray()
  for (const row of rows) {
    if (row.id == null || row.stageId == null) continue
    const fields = cultivationProgressStageSourceChangeV1(row.status, previous.get(row.stageId), next.get(row.stageId))
    if (!fields) continue
    const patch = { ...fields, updatedAt: Date.now() }
    await verifyCultivationReferencePatchV1(table, row, patch, await update(row.id, patch))
  }
}

export function cultivationProgressStageSourceChangeV1(status: CultivationProgress['status'], before: CultivationStage | undefined, after: CultivationStage | undefined) {
  if (!after) return { stageId: null, status: 'source-missing' as const }
  if (before && cultivationStageDefinitionChangedV1(before, after) && status === 'confirmed') return { status: 'stale' as const }
}

export function cultivationStageDefinitionChangedV1(left: CultivationStage, right: CultivationStage): boolean {
  return left.name !== right.name
    || [...left.parentStageIds].sort().join('\u0000') !== [...right.parentStageIds].sort().join('\u0000')
}
