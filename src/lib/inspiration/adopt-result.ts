import { ProjectCopyError } from '../../i18n/project-copy-value'
import type { Table, Transaction } from 'dexie'
import { createWorldGroupInTransactionV1, ensurePrimaryInDatabase, updateWorldGroupInTransactionV1, useWorldGroupStore } from '../../stores/world-group'
import type { ReverseCharacter, ReverseMultiWorldResult, ReverseResult, ReverseStoryCore, ReverseWorldview } from '../ai/inspiration-reverse'
import { CHARACTER_DIMENSIONS } from '../character/character-dimensions'
import { db } from '../db/schema'
import { adopt, adoptionTransactionTablesV1 } from '../registry/adopt'
import type { WorkspaceScope } from '../types'
import { resolveScope } from '../workspace/scope'

export type InspirationAdoptionSelectionV1 = { kind: 'single'; worldview: boolean; storyCore: boolean; characterIndexes: number[] } | { kind: 'multiworld' }
type InspirationAdoptionV1 = (Extract<InspirationAdoptionSelectionV1, { kind: 'single' }> & { result: ReverseResult })
  | (Extract<InspirationAdoptionSelectionV1, { kind: 'multiworld' }> & { result: ReverseMultiWorldResult })
type CanonTable = 'worldviews' | 'histories' | 'storyCores' | 'characters'
export type InspirationAppliedRecordV1 = { table: CanonTable | 'worldGroups'; id: number; fields: string[] }
type Authority = {
  tables: readonly Table[]
  assertBeforeWrite: (transaction: Transaction) => Promise<void>
  recordWrite: (records: InspirationAppliedRecordV1[], transaction: Transaction) => Promise<void>
}

function characterFields(character: ReverseCharacter) {
  const source = character as unknown as Record<string, unknown>
  return { name: character.name, roleWeight: character.roleWeight, moralAxis: character.moralAxis, orderAxis: character.orderAxis,
    ...Object.fromEntries(CHARACTER_DIMENSIONS.flatMap(({ key }) => typeof source[key] === 'string' && source[key] ? [[key, source[key]]] : [])) }
}

function storyCoreFields(core: ReverseStoryCore) {
  return { theme: core.theme, centralConflict: core.centralConflict, plotPattern: core.plotPattern, mainPlot: core.mainPlot, logline: core.logline }
}

function worldviewFields(world: ReverseWorldview) {
  return { worldOrigin: world.worldOrigin, powerHierarchy: world.powerHierarchy, continentLayout: world.continentLayout,
    climateByRegion: world.climateByRegion, races: world.races, factionLayout: world.factionLayout }
}

export function validateInspirationAdoptionV1(input: InspirationAdoptionV1) {
  if (input.kind === 'single') {
    const indexes = new Set(input.characterIndexes)
    if (indexes.size !== input.characterIndexes.length || [...indexes].some(index => !Number.isInteger(index) || !input.result.characters[index]?.name)) {
      throw new ProjectCopyError('/source_13ac0a8a08b1d5807ad9ba84', '所选角色不属于该次灵感反推版本。')
    }
    if (!input.worldview && !input.storyCore && !indexes.size) throw new ProjectCopyError('/source_28a2fb9c962d7bcc2fb514ca', '请选择要采纳的世界观、故事核心或角色。')
    return
  }
  const names = new Set(input.result.worlds.map(world => world.name))
  if (!names.size || names.size !== input.result.worlds.length || input.result.worlds.filter(world => world.type === 'primary').length > 1) {
    throw new ProjectCopyError('/source_873c67c4c435ce3dcf8326b9', '请核对原生多世界方案的世界名称及主世界身份。')
  }
  if (input.result.characters.some(character => character.name && !character.isCrossWorld && !names.has(character.homeWorld))) {
    throw new ProjectCopyError('/source_053e76212d724e89ecfcb8f1', '有角色缺少已选的归属世界，请先修订原方案。')
  }
}

export function inspirationAdoptionTablesV1() {
  const tables: CanonTable[] = ['worldviews', 'histories', 'storyCores', 'characters']
  return [...new Set([db.worldGroups, ...tables.flatMap(table => adoptionTransactionTablesV1(table, undefined, { callerOwned: true }))])]
}

export async function commitInspirationAdoptionV1(scope: WorkspaceScope, original: InspirationAdoptionV1, authority?: Authority) {
  const input = structuredClone(original)
  validateInspirationAdoptionV1(input)
  const records = await db.transaction('rw', [...inspirationAdoptionTablesV1(), ...(authority?.tables ?? [])], async transaction => {
    await resolveScope({ scope }, transaction)
    await authority?.assertBeforeWrite(transaction)
    const project = await transaction.table(db.projects.name).get(scope.projectId)
    if (project?.activeWorldId !== scope.worldId || project.activeWorkId !== scope.workId) throw new ProjectCopyError('/source_6ba98a595408ea24dd30864a', '当前打开的作品已变化，请重新核对。')
    if (Boolean(project.enableMultiWorld) !== (input.kind === 'multiworld')) throw new ProjectCopyError('/source_ae396bf9f8450ef967b30c26', '作品当前的多世界开关已发生变化，请重新核对。')

    const written: InspirationAppliedRecordV1[] = []
    const save = async (target: CanonTable, data: Record<string, unknown>, worldGroupId: number | null = null) => {
      const result = await adopt({ projectId: scope.projectId, scope, target, data, worldGroupId,
        mode: target === 'characters' ? 'add' : 'replace' }, { transaction, bindInspirationTransaction: 'adoption' })
      if (result.unknown.length || result.typeErrors.length || result.fkErrors.length || result.skipped.length) throw new ProjectCopyError('/source_5fdfa8dee39957a6ba773f48', '灵感结果无法保存为原生正式设定。')
      written.push(...result.written.map(({ id, fields }) => ({ table: target, id, fields })))
    }

    if (input.kind === 'single') {
      if (input.worldview) {
        await save('worldviews', worldviewFields(input.result.worldview))
        if (input.result.history.overview) await save('histories', { overview: input.result.history.overview })
      }
      if (input.storyCore) await save('storyCores', storyCoreFields(input.result.storyCore))
      for (const index of [...input.characterIndexes].sort((a, b) => a - b)) {
        await save('characters', characterFields(input.result.characters[index]))
      }
    } else {
      const primaryId = await ensurePrimaryInDatabase(scope, transaction)
      await save('storyCores', storyCoreFields(input.result.storyCore))
      const groups = new Map<string, number>()
      for (const [order, world] of input.result.worlds.entries()) {
        const base = { name: world.name, description: world.worldOrigin.slice(0, 100) }
        let id: number
        if (world.type === 'primary') {
          id = primaryId
          await updateWorldGroupInTransactionV1(scope, id, base, transaction)
          written.push({ table: 'worldGroups', id, fields: Object.keys(base) })
        } else {
          const group = { ...base, type: world.type, icon: '🌐', order,
            entryCondition: world.entryCondition || undefined, powerRestriction: world.powerRestriction || undefined }
          id = await createWorldGroupInTransactionV1(scope, { ...group, projectId: scope.projectId }, transaction)
          written.push({ table: 'worldGroups', id, fields: Object.keys(group) })
        }
        groups.set(world.name, id)
        await save('worldviews', worldviewFields(world), id)
        if (world.historyOverview) await save('histories', { overview: world.historyOverview }, id)
      }
      for (const character of input.result.characters) {
        if (!character.name) continue
        const group = character.isCrossWorld ? null : groups.get(character.homeWorld)!
        await save('characters', { ...characterFields(character), isCrossWorld: character.isCrossWorld }, group)
      }
    }
    await authority?.recordWrite(written, transaction)
    return written
  })
  if (input.kind === 'multiworld') await useWorldGroupStore.getState().loadAll(scope)
  return records
}
