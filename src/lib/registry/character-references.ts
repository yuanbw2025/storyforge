import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import { remapTemporalFactCharacterRefs } from '../fact-ledger/lifecycle'
import { remapKnowledgeCharacterRefs } from '../knowledge-ledger/lifecycle'
import { remapCultivationProgressCharacterRefs } from '../cultivation/progress-lifecycle'
import { readStateCardFields, stringifyFields } from '../types/state-card'
import { PROJECT_TABLES } from './project-tables'
import type { ArrayRef, JsonRef } from './types'
import { previewNarrativeReferenceRemovalV1, remapNarrativeDomainReferencesV1 } from '../narrative-domain/lifecycle'
import type { Character, StateCard } from '../types'

interface CharacterReferenceRemapInput {
  projectId: number
  fromCharacterId: number
  fromName: string
  toCharacterId?: number
  toName?: string
}

export type CharacterRemovalReferenceV1 = {
  table: string
  row: Record<string, unknown>
  action: 'delete' | 'detach'
  fields: string[]
}

type RemovalReview = (table: string, row: object, action: CharacterRemovalReferenceV1['action'], fields?: string[]) => void

export async function previewCharacterRemovalReferencesV1(input: Pick<CharacterReferenceRemapInput, 'projectId' | 'fromCharacterId' | 'fromName'>) {
  const affected = new Map<string, CharacterRemovalReferenceV1>()
  await remapCharacterReferences(input, (table, original, action, fields = []) => {
    const row = original as Record<string, unknown>
    if (typeof row.id !== 'number') throw new SfProjectCopyError('/source_092fe0dbfd0b4c538e91e325', '角色引用缺少原始记录编号。')
    const key = table + ':' + row.id
    const previous = affected.get(key)
    affected.set(key, { table, row, action: previous?.action === 'delete' ? 'delete' : action,
      fields: [...new Set([...(previous?.fields ?? []), ...fields.filter(field => field !== 'updatedAt')])].sort() })
  })
  return [...affected.values()].sort((left, right) => left.table.localeCompare(right.table) || Number(left.row.id) - Number(right.row.id))
}

/** Remove or remap every registered reference to a character. Must run inside a rw transaction. */
export async function applyCharacterReferenceRemap(input: CharacterReferenceRemapInput): Promise<void> {
  await remapCharacterReferences(input)
}

async function characterNarrativeReferences(table: string, fromId: number, toId: number | undefined, review?: RemovalReview) {
  if (review) {
    for (const change of await previewNarrativeReferenceRemovalV1({ table, fromId })) {
      review(change.table, change.row, 'detach', Object.keys(change.patch))
    }
  } else await remapNarrativeDomainReferencesV1({ table, fromId, toId })
}

async function remapCharacterReferences(input: CharacterReferenceRemapInput, review?: RemovalReview): Promise<void> {
  const source = await db.characters.get(input.fromCharacterId)
  const sourceWorldId = (source as (Character & { worldId?: number }) | undefined)?.worldId
  if (!source || source.projectId !== input.projectId || typeof sourceWorldId !== 'number') throw new SfProjectCopyError("/source_c7c9b3de34adf86df1312578", '角色引用重映射缺少原 World 归属；原数据保持不变。')
  if (typeof source.name === 'string' && source.name !== input.fromName) throw new SfProjectCopyError("/source_80a2c2d7af7c6f83ba730b4b", '角色名称已变化，请重新审阅合并。')
  if (input.toCharacterId != null) {
    const target = await db.characters.get(input.toCharacterId)
    if (!target || target.projectId !== source.projectId || (target as Character & { worldId?: number }).worldId !== sourceWorldId || target.id === source.id) throw new SfProjectCopyError("/source_ee7f591c56a3d46d3fcd370c", '角色合并不能跨 World/Work，目标须属于原 World 且不能是原角色。')
  }
  const toCharacterId = input.toCharacterId
  const toName = input.toName
  await characterNarrativeReferences('characters', input.fromCharacterId, toCharacterId, review)

  // itemLedger 同时保存稳定 ID 与作者可读名称；必须先更新两者，再让
  // 注册表通用重映射处理其余 ID 引用。否则通用步骤先改 ID 后，名称
  // 修复就再也找不到原角色记录。
  await remapItemLedgerCharacterRefs(
    input.projectId,
    input.fromCharacterId,
    toCharacterId,
    toName,
    review,
  )
  await remapSimpleCharacterRefs(input.projectId, input.fromCharacterId, toCharacterId, review)
  await remapRegisteredCharacterArrays(input.projectId, input.fromCharacterId, toCharacterId, review)
  await remapRegisteredCharacterJson(
    input.projectId,
    input.fromCharacterId,
    toCharacterId,
    toName,
    review,
  )
  await remapCharacterStateCards(source, sourceWorldId, input.fromName, toName, review)
  await remapTemporalFactCharacterRefs({
    projectId: input.projectId,
    fromCharacterId: input.fromCharacterId,
    toCharacterId,
    toName,
  }, review && ((row, fields) => review(db.temporalFacts.name, row, 'detach', fields)))
  await remapKnowledgeCharacterRefs({
    projectId: input.projectId,
    fromCharacterId: input.fromCharacterId,
    toCharacterId,
    toName,
  }, review && ((row, fields) => review(db.knowledgeLedger.name, row, 'detach', fields)))
  await remapCultivationProgressCharacterRefs({
    projectId: input.projectId,
    fromCharacterId: input.fromCharacterId,
    toCharacterId,
    toName,
  }, review && ((row, fields) => review(db.cultivationProgress.name, row, 'detach', fields)))
}

/**
 * itemLedger 是角色的软引用：删除角色时只断开 ID 并保留原持有人名；
 * 合并角色时同时把 ID 和持有人名改为 canonical，避免物品留在已删除别名下。
 */
async function remapItemLedgerCharacterRefs(
  projectId: number,
  fromCharacterId: number,
  toCharacterId?: number,
  toName?: string,
  review?: RemovalReview,
): Promise<void> {
  const rows = await db.itemLedger
    .where('projectId').equals(projectId)
    .filter(entry => entry.characterId === fromCharacterId)
    .toArray()
  for (const row of rows) {
    if (row.id == null) continue
    const patch = {
      characterId: toCharacterId ?? null,
      ...(toCharacterId != null && toName ? { heldByName: toName } : {}),
    }
    if (review) review(db.itemLedger.name, row, 'detach', Object.keys(patch))
    else await db.itemLedger.update(row.id, patch)
  }
}

function targetTable(target: string): string {
  return target.split('[')[0]
}

function targetField(target: string): string | null {
  const match = target.match(/\[([^\]]+)\]/)
  return match?.[1] ?? null
}

async function remapSimpleCharacterRefs(projectId: number, fromId: number, toId?: number, review?: RemovalReview): Promise<void> {
  const spec = PROJECT_TABLES.find(s => s.name === 'characters')
  for (const ref of spec?.refs ?? []) {
    if (ref.kind !== 'simple' || ref.field !== 'id') continue
    const tableName = targetTable(ref.target)
    const field = targetField(ref.target)
    const targetSpec = PROJECT_TABLES.find(s => s.name === tableName)
    if (!field || !targetSpec) continue
    const matching = targetSpec.table.filter((row: Record<string, unknown>) => row.projectId === projectId && row[field] === fromId)
    if (review) {
      for (const row of await matching.toArray() as Array<Record<string, unknown> & { id?: number }>) {
        if (ref.onDelete === 'setNull') review(tableName, row, 'detach', [field])
        else if (ref.onDelete === 'cascade' && row.id != null) {
          await characterNarrativeReferences(tableName, row.id, undefined, review)
          review(tableName, row, 'delete')
        }
      }
      continue
    }
    const keys = await matching.primaryKeys() as number[]

    if (toId == null) {
      if (ref.onDelete === 'setNull') {
        for (const key of keys) {
          await targetSpec.table.update(key, { [field]: null } as any)
        }
      } else if (ref.onDelete === 'cascade') {
        for (const key of keys) await remapNarrativeDomainReferencesV1({ table: tableName, fromId: key })
        if (keys.length) await targetSpec.table.bulkDelete(keys)
      }
    } else {
      for (const key of keys) {
        await targetSpec.table.update(key, { [field]: toId } as any)
      }
    }
  }

  if (toId != null) {
    const rows = await db.characterRelations.where('projectId').equals(projectId).toArray()
    const selfIds = rows
      .filter(r => r.fromCharacterId === r.toCharacterId)
      .map(r => r.id)
      .filter((id): id is number => id != null)
    for (const id of selfIds) await remapNarrativeDomainReferencesV1({ table: 'characterRelations', fromId: id })
    if (selfIds.length) await db.characterRelations.bulkDelete(selfIds)
  }
}

async function remapRegisteredCharacterArrays(
  projectId: number,
  fromId: number,
  toId?: number,
  review?: RemovalReview,
): Promise<void> {
  for (const spec of PROJECT_TABLES) {
    const refs = (spec.refs ?? []).filter((ref): ref is ArrayRef =>
      ref.kind === 'array' && ref.itemTarget === 'characters' && ref.onDelete === 'removeItem')
    if (!refs.length) continue

    const rows = await (spec.table as any).where('projectId').equals(projectId).toArray()
    for (const row of rows as any[]) {
      const patch: Record<string, unknown> = {}
      for (const ref of refs) {
        const current = row[ref.field]
        if (!Array.isArray(current)) continue
        const next = remapIdArray(current, fromId, toId)
        if (next.changed) patch[ref.field] = next.values
      }
      if (Object.keys(patch).length) {
        patch.updatedAt = Date.now()
        if (review) review(spec.name, row, 'detach', Object.keys(patch))
        else await spec.table.update(row.id, patch as any)
      }
    }
  }
}

async function remapRegisteredCharacterJson(
  projectId: number,
  fromId: number,
  toId?: number,
  toName?: string,
  review?: RemovalReview,
): Promise<void> {
  for (const spec of PROJECT_TABLES) {
    const refs = (spec.refs ?? []).filter((ref): ref is JsonRef =>
      ref.kind === 'json' && targetTable(ref.target) === 'characters' && ref.onDelete === 'remap')
    if (!refs.length) continue

    const rows = await (spec.table as any).where('projectId').equals(projectId).toArray()
    for (const row of rows as any[]) {
      const patch: Record<string, unknown> = {}
      for (const ref of refs) {
        if (ref.jsonPath === '$[].characterIds[]') {
          const next = remapSceneCharacterIds(row[ref.field], fromId, toId)
          if (next.changed) patch[ref.field] = next.value
        } else if (ref.jsonPath === '$[].characterId') {
          const next = remapCharacterPlanArcs(row[ref.field], fromId, toId, toName)
          if (next.changed) patch[ref.field] = next.value
        }
      }
      if (Object.keys(patch).length) {
        patch.updatedAt = Date.now()
        if (review) review(spec.name, row, 'detach', Object.keys(patch))
        else await spec.table.update(row.id, patch as any)
      }
    }
  }
}

function remapCharacterPlanArcs(
  value: unknown,
  fromId: number,
  toId?: number,
  toName?: string,
): { value: unknown; changed: boolean } {
  const storedAsJson = typeof value === 'string'
  let arcs: unknown = value
  if (storedAsJson) {
    try {
      arcs = JSON.parse(value)
    } catch {
      return { value, changed: false }
    }
  }
  if (!Array.isArray(arcs)) return { value, changed: false }

  let changed = false
  const next = arcs.map(arc => {
    if (!arc || typeof arc !== 'object') return arc
    const record = arc as Record<string, unknown>
    if (record.characterId !== fromId) return arc
    changed = true
    return {
      ...record,
      characterId: toId ?? null,
      // 删除只断开 ID 并保留快照名；合并才更新到 canonical 名称。
      ...(toId != null && toName ? { name: toName } : {}),
    }
  })
  return {
    value: storedAsJson ? JSON.stringify(next) : next,
    changed,
  }
}

function remapIdArray(values: unknown[], fromId: number, toId?: number): { values: number[]; changed: boolean } {
  let changed = false
  const next: number[] = []
  for (const value of values) {
    if (value === fromId) {
      changed = true
      if (toId != null && !next.includes(toId)) next.push(toId)
      continue
    }
    if (typeof value === 'number' && !next.includes(value)) next.push(value)
  }
  return { values: next, changed }
}

function remapSceneCharacterIds(
  scenes: unknown,
  fromId: number,
  toId?: number,
): { value: unknown; changed: boolean } {
  if (!Array.isArray(scenes)) return { value: scenes, changed: false }
  let changed = false
  const next = scenes.map(scene => {
    if (!scene || typeof scene !== 'object') return scene
    const record = scene as Record<string, unknown>
    if (!Array.isArray(record.characterIds)) return scene
    const remapped = remapIdArray(record.characterIds, fromId, toId)
    if (!remapped.changed) return scene
    changed = true
    return { ...record, characterIds: remapped.values }
  })
  return { value: next, changed }
}

async function remapCharacterStateCards(
  source: Character,
  worldId: number,
  fromName: string,
  toName?: string,
  review?: RemovalReview,
): Promise<void> {
  // State cards carry a Work owner and a name snapshot, not a character ID.
  // Equal names retain their existing snapshot; ambiguous survivors must not
  // lose it. A World-owned character can serve several independent Works.
  if (toName === fromName) return
  const workIds = new Set((await db.works.where('worldId').equals(worldId).toArray()).filter(work => work.projectId === source.projectId).map(work => work.id))
  type ScopedCard = StateCard & { workId?: number; worldGroupId?: number | null }
  const rows = (await db.stateCards.where('projectId').equals(source.projectId).toArray() as ScopedCard[]).filter(card => card.workId != null && workIds.has(card.workId))
  const sameNames = (await db.characters.where('projectId').equals(source.projectId).toArray()).filter(character => (character as Character & { worldId?: number }).worldId === worldId && character.id !== source.id && character.name === fromName)
  const fromCards = rows.filter(c => c.category === 'character' && c.entityName === fromName
    && (source.isCrossWorld || (c.worldGroupId ?? null) === (source.homeWorldGroupId ?? null))
    && !sameNames.some(character => character.isCrossWorld || (character.homeWorldGroupId ?? null) === (c.worldGroupId ?? null)))
  if (!fromCards.length) return

  if (!toName) {
    if (review) fromCards.forEach(card => review(db.stateCards.name, card, 'delete'))
    else {
      const ids = fromCards.map(c => c.id).filter((id): id is number => id != null)
      if (ids.length) await db.stateCards.bulkDelete(ids)
    }
    return
  }

  // A rename/merge must not discard unreadable fields while removing duplicate cards.
  fromCards.forEach(readStateCardFields)
  const groups = new Map<string, ScopedCard[]>()
  for (const card of fromCards) {
    const key = `${card.workId}:${card.worldGroupId ?? 'default'}`
    groups.set(key, [...(groups.get(key) ?? []), card])
  }
  for (const cards of groups.values()) {
    const primary = rows.find(c => c.category === 'character' && c.entityName === toName && c.workId === cards[0].workId && (c.worldGroupId ?? null) === (cards[0].worldGroupId ?? null))
    if (!primary?.id) {
      const [first, ...rest] = cards
      if (first.id) await db.stateCards.update(first.id, { entityName: toName, updatedAt: Date.now() })
      const restIds = rest.map(c => c.id).filter((id): id is number => id != null)
      if (restIds.length) await db.stateCards.bulkDelete(restIds)
      continue
    }

    const mergedFields = readStateCardFields(primary)
    for (const card of cards) {
      for (const field of readStateCardFields(card)) {
        const existing = mergedFields.find(f => f.key === field.key)
        if (!existing) mergedFields.push(field)
        else if (!existing.value && field.value) existing.value = field.value
      }
    }
    await db.stateCards.update(primary.id, { fields: stringifyFields(mergedFields), updatedAt: Date.now() })
    const fromIds = cards.map(c => c.id).filter((id): id is number => id != null)
    if (fromIds.length) await db.stateCards.bulkDelete(fromIds)
  }
}
