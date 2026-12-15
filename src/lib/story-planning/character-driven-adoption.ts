import { ProjectCopyError as SfProjectCopyError } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import { adopt } from '../registry/adopt'
import type { OutlineNode, Project, WorldGroup } from '../types'
import { parseCharacterDrivenPlotVolumes, type CharacterDrivenPlan, type CharacterDrivenPlotVolume } from '../types/character-driven-plan'
import type { WorkspaceScope } from '../types/world-ownership'
import { assertRecordInScope, readOwnedRows, readWorkContentRevisionRowsInTransactionV1, resolveScope, resolveScopeLike, scopeTransactionTables } from '../workspace/scope'
import type { LangCode } from '../../i18n/catalog'
import { captureOutlineRulesContentV1, outlineRulesContentTextV1, OutlineRulesVolumeAdoptionErrorV1 } from '../../i18n/outline-rules-content-source'

export interface CharacterDrivenAdoptionResult {
  volumeIds: number[]
  chapterIds: number[]
}

export async function readCharacterDrivenAdoptionGroupV1(scope: WorkspaceScope, transaction?: Transaction): Promise<number | null> {
  const projects = transaction ? transaction.table<Project, number>('projects') : db.projects
  const project = await projects.get(scope.projectId)
  if (!project?.enableMultiWorld) return null
  const groups = transaction ? await readWorkContentRevisionRowsInTransactionV1<WorldGroup>(transaction, scope, 'worldGroups', { owner: 'world' })
    : await readOwnedRows<WorldGroup>(scope, 'worldGroups', { owner: 'world' })
  const primary = groups
    .find(group => group.type === 'primary')
  return primary?.id ?? null
}

type PlanSelection = { id: number; original: string; indexes: readonly number[] }
type AdoptionInput = { locale?: LangCode; projectId: number; scope?: WorkspaceScope; authority?: {
  assertCurrent(transaction: Transaction): Promise<void>
  record(result: CharacterDrivenAdoptionResult, transaction: Transaction): Promise<void>
} } & ({ volumes: CharacterDrivenPlotVolume[]; selection?: never } | { selection: PlanSelection; volumes?: never })

async function readSelectedVolumes(scope: WorkspaceScope, transaction: Transaction, selection: PlanSelection) {
  const plans = transaction.table<CharacterDrivenPlan, number>('characterDrivenPlans')
  const plan = await plans.get(selection.id)
  if (!plan || !await assertRecordInScope(scope, 'characterDrivenPlans', plan, { owner: 'work' })
    || plan.generatedVolumes !== selection.original || plan.status !== 'generated') throw new SfProjectCopyError('/source_c7d2d6797743350b1561aea4', '原角色驱动候选或归属已变化，请重新核对。')
  const original = parseCharacterDrivenPlotVolumes(plan.generatedVolumes)
  const indexes = [...new Set(selection.indexes)].sort((a, b) => a - b)
  if (!indexes.length || indexes.some(index => !Number.isInteger(index) || index < 0 || index >= original.length)) throw new SfProjectCopyError('/source_51b4b824cf525956ebdc741a', '应选择原角色驱动候选中的一个或多个卷。')
  return indexes.map(index => original[index])
}

/**
 * 角色驱动结果写入大纲的唯一领域入口。
 * 每一行都经过 adopt()/FIELD_REGISTRY/ADOPTION_SCHEMAS；重复卷复用既有节点，
 * 不绕过统一写回层，也不触碰 storyCore 或既有正文。
 */
export async function adoptCharacterDrivenVolumes(input: AdoptionInput): Promise<CharacterDrivenAdoptionResult> {
  const scope = await resolveScopeLike(input.scope ?? input.projectId)
  const content = captureOutlineRulesContentV1(input.locale ?? 'zh-CN')
  const selection = input.selection ? structuredClone(input.selection) : undefined
  const provided = input.volumes && parseCharacterDrivenPlotVolumes(input.volumes)
  const { authority } = input
  return db.transaction('rw', scopeTransactionTables(db.outlineNodes, db.worldGroups, db.characterDrivenPlans,
    ...(authority ? [db.snapshots] : [])), transaction => Dexie.waitFor((async () => {
    await resolveScope({ scope, projectId: input.projectId }, transaction)
    if (authority) await authority.assertCurrent(transaction)
    const volumes = selection ? await readSelectedVolumes(scope, transaction, selection) : provided!
    const worldGroupId = await readCharacterDrivenAdoptionGroupV1(scope, transaction)
    const readOutline = () => readWorkContentRevisionRowsInTransactionV1<OutlineNode>(transaction, scope, 'outlineNodes', { owner: 'work' })
    const topLevel = (await readOutline()).filter(node => node.parentId === null)
    const adopted: CharacterDrivenAdoptionResult = { volumeIds: [], chapterIds: [] }
    const add = async (data: Record<string, unknown>) => {
      const written = await adopt({ projectId: input.projectId, scope, worldGroupId, target: 'outlineNodes', mode: 'add', data },
        { transaction, bindOutlineTransaction: true })
      if (written.unknown.length || written.typeErrors.length || written.fkErrors.length
        || written.skipped.some(row => row.reason !== '重复(skip)')) throw new SfProjectCopyError('/source_7a957ce4556162609cbfcbf5', '角色驱动卷章未通过原生大纲校验。')
      return written.written[0]?.id
    }
    for (const [index, volume] of volumes.entries()) {
      const volumeId = await add({ parentId: null, type: 'volume', title: volume.volumeTitle, summary: volume.volumeSummary, order: topLevel.length + index })
        ?? (await readOutline()).find(node => node.parentId === null && node.type === 'volume'
          && (node.worldGroupId ?? null) === worldGroupId && node.title === volume.volumeTitle.trim())?.id
      if (volumeId == null) throw new OutlineRulesVolumeAdoptionErrorV1(volume.volumeTitle)
      adopted.volumeIds.push(volumeId)
      for (const [order, chapter] of volume.chapters.entries()) {
        const chapterId = await add({ parentId: volumeId, type: 'chapter', title: chapter.title,
          summary: `${chapter.summary}${chapter.arcProgress ? outlineRulesContentTextV1(content, 'arcSuffix', { progress: chapter.arcProgress }) : ''}`, order })
        if (chapterId != null) adopted.chapterIds.push(chapterId)
      }
    }
    if (selection) {
      const plans = transaction.table<CharacterDrivenPlan, number>('characterDrivenPlans')
      if (await plans.update(selection.id, { status: 'adopted', updatedAt: Date.now() }) !== 1
        || (await plans.get(selection.id))?.status !== 'adopted') throw new SfProjectCopyError('/source_16a759517c4069e6a444d617', '角色驱动方案采纳状态未能核对。')
    }
    if (authority) await authority.record(adopted, transaction)
    return adopted
  })()))
}
