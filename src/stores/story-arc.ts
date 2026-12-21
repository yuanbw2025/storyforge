import type { LangCode } from '../i18n/catalog'
import { formatProjectCopyText } from '../i18n/project-copy-value'
import { preserveProjectUiMessage, type ProjectUiMessage } from '../i18n/project-message-state'
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
/** Scoped manual story-arc authoring; AI adoption keeps its registered path. */
import { create } from 'zustand'
import { db } from '../lib/db/schema'
import type { StoryArc, WorkspaceScope } from '../lib/types'
import { inspectStages, parseStages, stringifyStages, parseAuthorStoryStagesV1, validateAuthorStoryStagesV1, type StoryStage } from '../lib/types/story-arc'
import { deleteStoryArcLifecycle, updateStoryArcStagesLifecycle } from '../lib/storyline/lifecycle'
import { readStoryCoreIntentSnapshotV1, storyArcIntentAlignmentV1, type StoryArcIntentAlignmentV1 } from '../lib/storyline/intent-projection'
import { assertRecordInScope, readOwnedRows, resolveReadScopeLike, resolveScopeLike, scopeTransactionTables, stampNewRecord, type WorkspaceScopeLike } from '../lib/workspace/scope'
import { coordinatePendingEditV1 } from '../lib/authoring/pending-edit-coordinator'
import { FIELD_BY_TARGET } from '../lib/registry/field-registry'
import { transactionTablesForReferenceCascade } from '../lib/registry/lifecycle'
import Dexie from 'dexie'
import type { LocalSaveAckV1, LocalSaveIntentV1 } from '../lib/authoring/local-save-evidence'
import { assertRecordTextSaveExpectedV1, recordTextSaveAckV1, recordTextSaveRequestV1 } from '../lib/authoring/record-text-save-evidence'

export type ArcPatch = Partial<Pick<StoryArc, 'name' | 'description' | 'type'>>
type StagePatch = Partial<Omit<StoryStage, 'id'>>
export interface StoryArcWriteAuthority {
  assertCurrent: () => Promise<void>
  record: (row: StoryArc) => Promise<void>
}
export type StoryStageEditV1 =
  | { kind: 'patch'; stageId: string; patch: StagePatch; expected?: StagePatch }
  | { kind: 'add'; stage: StoryStage }
  | { kind: 'remove'; stageId: string; expected?: StoryStage }
interface ArcAuthorUpdateV1 {
  (id: number, data: ArcPatch, scope?: WorkspaceScopeLike, expected?: ArcPatch): Promise<void>
  (id: number, data: ArcPatch, scope: WorkspaceScope, expected: ArcPatch | undefined, confirmation: undefined, authority: StoryArcWriteAuthority): Promise<void>
  (id: number, data: ArcPatch, scope: WorkspaceScopeLike | undefined, expected: ArcPatch | undefined, confirmation: LocalSaveIntentV1): Promise<LocalSaveAckV1>
}
interface StageAuthorUpdateV1 {
  (id: number, edit: StoryStageEditV1, scope?: WorkspaceScopeLike): Promise<void>
  (id: number, edit: StoryStageEditV1, scope: WorkspaceScope, confirmation: undefined, authority: StoryArcWriteAuthority): Promise<void>
  (id: number, edit: StoryStageEditV1, scope: WorkspaceScopeLike | undefined, confirmation: LocalSaveIntentV1): Promise<LocalSaveAckV1>
}
interface StoryArcStore {
  arcs: StoryArc[]
  intentAlignmentByArcId: Record<number, StoryArcIntentAlignmentV1>
  activeArcId: number | null
  loading: boolean
  loadedScope: WorkspaceScope | null
  loadError: ProjectUiMessage | null
  loadAll: (scope: WorkspaceScopeLike) => Promise<void>
  setActiveArc: (id: number | null) => void
  addArc: (arc: Omit<StoryArc, 'id' | 'createdAt' | 'updatedAt'>, scope?: WorkspaceScopeLike, authority?: StoryArcWriteAuthority) => Promise<number>
  updateArc: ArcAuthorUpdateV1
  deleteArc: (id: number, scope?: WorkspaceScopeLike, authority?: StoryArcWriteAuthority) => Promise<void>
  getActiveStages: () => StoryStage[]
  updateStages: (arcId: number, stages: StoryStage[], scopeOrExpected?: WorkspaceScopeLike | string, expected?: string, authority?: StoryArcWriteAuthority) => Promise<void>
  editStage: StageAuthorUpdateV1
  buildStoryArcContext: (currentChapterOrder?: number, locale?: LangCode) => string
}
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const sameWork = (a: WorkspaceScope | null, b: WorkspaceScope) => a?.projectId === b.projectId && a.worldId === b.worldId && a.workId === b.workId
const authorFields = new Map((FIELD_BY_TARGET.get('storyArcs') ?? []).filter(field => ['name', 'description', 'type'].includes(field.field)).map(field => [field.field, field]))
const stageFields = new Set(['title', 'description', 'startVolume', 'endVolume', 'keyEvents', 'turningPoint'])
let loadSequence = 0, writeRevision = 0
export function assertStoryArcAuthorFieldsV1(patch: ArcPatch): void {
  for (const [key, value] of Object.entries(patch)) {
    const spec = authorFields.get(key)
    if (!spec) throw new SfProjectCopyError("/source_e550089994920695e803f90c", '故事线更新包含身份、归属或未登记的作者字段。')
    if ((['string', 'longtext'].includes(spec.type) && typeof value !== 'string') || (spec.type === 'enum' && !spec.enums?.includes(value as string))) throw ((sfErrorP0) => new SfProjectCopyError("/source_7df24c1e6bd9c041c1a9e2b9", `故事线 ${sfErrorP0} 格式异常。`, {p0: sfErrorP0}))(`${(key)}`)
  }
}
function stagesOf(row: StoryArc): StoryStage[] { return parseAuthorStoryStagesV1(row.stages) }
function validateRow(row: StoryArc): StoryArc {
  assertStoryArcAuthorFieldsV1({ name: row.name, type: row.type, ...(row.description === undefined ? {} : { description: row.description }) })
  return row
}
function captureScope(input: WorkspaceScopeLike | undefined, displayed: WorkspaceScope | null, id: number): Promise<WorkspaceScope> {
  const selected = input ?? displayed
  const promise = selected != null ? resolveScopeLike(typeof selected === 'number' ? selected : { ...selected }) : (async () => {
    const row = await db.storyArcs.get(id)
    const work = row?.workId == null ? undefined : await db.works.get(row.workId)
    if (!row || !work) throw new SfProjectCopyError("/source_cfef6d806a92ccde0ca6f705", '故事线已删除或作品归属无效，输入未保存。')
    return resolveScopeLike({ projectId: row.projectId, worldId: work.worldId, workId: work.id! })
  })()
  void promise.catch(() => undefined)
  return promise
}
async function ownedRow(scope: WorkspaceScope, id: number): Promise<StoryArc> {
  const row = await db.storyArcs.get(id)
  if (!row || !await assertRecordInScope(scope, 'storyArcs', row, { owner: 'work' })) throw new SfProjectCopyError("/source_339f079fdb5cfaf837c81158", '故事线已删除或不属于原作品，输入未保存。')
  return validateRow(row)
}
async function persistStages(scope: WorkspaceScope, row: StoryArc, stages: StoryStage[]): Promise<StoryArc> {
  validateAuthorStoryStagesV1(stages)
  for (const progress of await db.storylineProgress.where('arcId').equals(row.id!).toArray()) {
    if (!await assertRecordInScope(scope, 'storylineProgress', progress, { owner: 'work' })) throw new SfProjectCopyError("/source_4f4b4e9b32a7881fc47ba974", '故事线进度引用的作品归属异常，修改未保存。')
  }
  await updateStoryArcStagesLifecycle({ arcId: row.id!, stages: stringifyStages(stages), validStageIds: stages.map(stage => stage.id), expectedStagesJson: row.stages })
  return ownedRow(scope, row.id!)
}

export function previewStoryStageEditV1(row: StoryArc, edit: StoryStageEditV1): StoryStage[] {
  const stages = stagesOf(row)
  if (edit.kind === 'add') {
    if (stages.some(stage => stage.id === edit.stage.id)) throw new SfProjectCopyError('/source_3082c394002a3dfdbaefb97a', '故事阶段标识已存在。')
    return [...stages, edit.stage]
  }
  const current = stages.find(stage => stage.id === edit.stageId)
  if (!current) throw new SfProjectCopyError('/source_2ec8b4d5809a105096b31bd4', '故事阶段已删除，输入未保存。')
  if (edit.kind === 'remove') {
    if (edit.expected && !equal(current, edit.expected)) throw new SfProjectCopyError('/source_a0d1d498925d3f328631da54', '故事阶段已被修改，删除未执行。')
    return stages.filter(stage => stage.id !== edit.stageId)
  }
  for (const key of Object.keys(edit.patch)) {
    if (!stageFields.has(key)) throw new SfProjectCopyError('/source_ae1cda55740b6dd649b3c029', '故事阶段包含身份或未知作者字段。')
    if (edit.expected && Object.prototype.hasOwnProperty.call(edit.expected, key) && !equal(current[key as keyof StoryStage], edit.expected[key as keyof StagePatch])) throw new SfProjectCopyError('/source_f958fc4412ccc2ba8042040a', '故事阶段字段已被另一页面修改，输入已保留。')
  }
  return stages.map(stage => stage.id === current.id ? { ...stage, ...edit.patch } : stage)
}

const authorityTables = () => [db.snapshots, db.worldGroups, db.storylineProgress, db.storylineCrossings]
export const useStoryArcStore = create<StoryArcStore>((set, get) => {
  const publish = (scope: WorkspaceScope, row: StoryArc) => {
    if (!sameWork(get().loadedScope, scope) && (get().loading || get().loadedScope || get().arcs.some(arc => arc.workId !== scope.workId))) return
    set({ loadedScope: scope, arcs: get().arcs.some(arc => arc.id === row.id) ? get().arcs.map(arc => arc.id === row.id ? row : arc) : [...get().arcs, row] })
  }
  return {
    arcs: [], intentAlignmentByArcId: {}, activeArcId: null, loading: false, loadedScope: null, loadError: null,
    loadAll: async input => {
      const request = ++loadSequence
      set({ loading: true, loadError: null })
      try {
        const scope = await resolveReadScopeLike(typeof input === 'number' ? input : { ...input })
        if (request !== loadSequence) return
        if (!sameWork(get().loadedScope, scope)) set({ arcs: [], activeArcId: null, loadedScope: null, intentAlignmentByArcId: {} })
        let rows: StoryArc[] = [], observed = -1
        const intent = await readStoryCoreIntentSnapshotV1(scope)
        for (let attempt = 0; attempt < 3; attempt++) {
          observed = writeRevision
          rows = await readOwnedRows<StoryArc>(scope, 'storyArcs', { owner: 'work' })
          if (request !== loadSequence) return
          if (observed === writeRevision) break
        }
        if (observed !== writeRevision) throw new SfProjectCopyError("/source_b9b11b058fe79acf84af3eb9", '读取期间故事线持续变化，请重新读取。')
        if (request !== loadSequence) return
        const arcs = rows.map(validateRow)
        const current = get().activeArcId
        set({ arcs, loadedScope: scope, loading: false, loadError: null,
          activeArcId: arcs.some(arc => arc.id === current) ? current : (arcs.find(arc => arc.type === 'main')?.id ?? arcs[0]?.id ?? null),
          intentAlignmentByArcId: Object.fromEntries(arcs.flatMap(arc => arc.id == null ? [] : [[arc.id, storyArcIntentAlignmentV1(arc, intent)]])) })
      } catch (error) {
        if (request === loadSequence) set({ loading: false, loadError: preserveProjectUiMessage(error, error instanceof Error ? error.message : new SfProjectCopyError('/source_d2ae30a72c1421cde423ea1e', '故事线读取失败。')) })
      }
    },
    setActiveArc: id => {
      if (id != null && !get().arcs.some(arc => arc.id === id)) return
      set({ activeArcId: id })
    },
    addArc: async (input, scopeInput, authority) => {
      const data = structuredClone(input)
      const selected = scopeInput ?? get().loadedScope ?? data.projectId
      const scope = await resolveScopeLike(typeof selected === 'number' ? selected : { ...selected })
      if (data.projectId !== scope.projectId || (data.workId !== undefined && data.workId !== scope.workId)) throw new SfProjectCopyError("/source_ad73da05f2d7de31fba3fb8f", '新故事线不属于指定作品。')
      const now = Date.now()
      const row = stampNewRecord(scope, 'storyArcs', { ...data, origin: 'manual', status: 'active', createdAt: now, updatedAt: now }, { owner: 'work' }) as StoryArc
      validateRow(row)
      const id = await db.transaction('rw', scopeTransactionTables(db.storyArcs, db.worldGroups, ...(authority ? authorityTables() : [])), async () => {
        await resolveScopeLike(scope)
        await authority?.assertCurrent()
        if (data.worldGroupId != null) {
          const group = await db.worldGroups.get(data.worldGroupId)
          if (!group || !await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) throw new SfProjectCopyError("/source_60b75902bf243bbe549b7bc6", '故事线的世界分组已删除或不属于原世界。')
        }
        const inserted = await db.storyArcs.add(row) as number
        if (authority) await Dexie.Promise.resolve(authority.record(await ownedRow(scope, inserted)))
        return inserted
      })
      publish(scope, { ...row, id }); return id
    },
    updateArc: ((id: number, input: ArcPatch, scopeInput?: WorkspaceScopeLike, inputExpected?: ArcPatch, inputConfirmation?: LocalSaveIntentV1, authority?: StoryArcWriteAuthority) => {
      const patch = structuredClone(input)
      const confirmation = inputConfirmation ? structuredClone(inputConfirmation) : undefined
      if (confirmation && Dexie.currentTransaction) return Promise.reject(new SfProjectCopyError("/source_432ca244dd71ebb9c98e25fc", '故事线保存确认需要独立提交。'))
      const cached = get().arcs.find(arc => arc.id === id)
      const expected = structuredClone(inputExpected ?? (cached ? Object.fromEntries(Object.keys(patch).map(key => [key, cached[key as keyof StoryArc]])) : {}))
      const captured = captureScope(scopeInput, get().loadedScope, id)
      return coordinatePendingEditV1({ key: `story-arc:${id}`, persist: async () => {
        const scope = await captured; assertStoryArcAuthorFieldsV1(patch)
        const proof = confirmation ? recordTextSaveRequestV1('storyArcs', id, patch, scope, confirmation) : undefined
        if (proof?.identity.entryId !== undefined) throw new SfProjectCopyError("/source_212c58e78127fd66ea0ba0fa", '故事线保存凭据与目标不符。')
        let saved = await db.transaction('rw', scopeTransactionTables(db.storyArcs, ...(authority ? authorityTables() : [])), async transaction => {
          const table = transaction.table<StoryArc, number>('storyArcs'), update = db.storyArcs.update.bind(table)
          const row = await ownedRow(scope, id)
          await authority?.assertCurrent()
          for (const key of Object.keys(patch)) if (Object.prototype.hasOwnProperty.call(expected, key) && !equal(row[key as keyof StoryArc], expected[key as keyof typeof expected])) throw new SfProjectCopyError("/source_ea7cf808a9890532b515e7b2", '故事线已被另一页面修改，输入已保留。')
          if (confirmation) await Dexie.waitFor(assertRecordTextSaveExpectedV1(row, confirmation, transaction))
          if (await update(id, { ...patch, updatedAt: Math.max(Date.now(), row.updatedAt + 1) }) !== 1) throw new SfProjectCopyError("/source_2d687329cf98524bf5927020", '故事线写入0行，输入未保存。')
          const next = await table.get(id)
          if (!next || !await assertRecordInScope(scope, 'storyArcs', next, { owner: 'work' })) throw new SfProjectCopyError("/source_339f079fdb5cfaf837c81158", '故事线已删除或不属于原作品，输入未保存。')
          if (authority) await Dexie.Promise.resolve(authority.record(next))
          if (confirmation && proof) await Dexie.waitFor(recordTextSaveAckV1(next, confirmation, proof.raw))
          return validateRow(next)
        })
        const revision = ++writeRevision
        let ack: LocalSaveAckV1 | undefined
        if (confirmation && proof) {
          const actual = await db.storyArcs.get(id)
          ack = await recordTextSaveAckV1(actual, confirmation, proof.raw); saved = actual!
        }
        if (revision === writeRevision) publish(scope, saved)
        return ack
      } })
    }) as ArcAuthorUpdateV1,
    deleteArc: (id, scopeInput, authority) => {
      const expected = structuredClone(get().arcs.find(arc => arc.id === id))
      const captured = captureScope(scopeInput, get().loadedScope, id)
      return coordinatePendingEditV1({ key: `story-arc:${id}`, persist: async () => {
        const scope = await captured
        await db.transaction('rw', scopeTransactionTables(...transactionTablesForReferenceCascade('storyArcs'), ...(authority ? [db.snapshots] : [])), async () => {
          const row = await ownedRow(scope, id)
          await authority?.assertCurrent()
          if (expected && !equal(row, expected)) throw new SfProjectCopyError("/source_ede6f995299e505514ace44c", '故事线已被另一页面修改，删除未执行；请重新读取后确认。')
          await deleteStoryArcLifecycle(id)
          if (await db.storyArcs.get(id)) throw new SfProjectCopyError("/source_684ff90ac60437d83f5fb612", '故事线删除未生效，原数据已保留。')
          if (authority) await Dexie.Promise.resolve(authority.record(row))
        })
        ++writeRevision
        if (!sameWork(get().loadedScope, scope)) return
        const arcs = get().arcs.filter(arc => arc.id !== id)
        set({ arcs, activeArcId: get().activeArcId === id ? (arcs[0]?.id ?? null) : get().activeArcId })
      } })
    },
    getActiveStages: () => { const arc = get().arcs.find(row => row.id === get().activeArcId); return arc ? parseStages(arc.stages) : [] },
    updateStages: (id, input, scopeOrExpected, rawExpected, authority) => {
      const scopeInput = typeof scopeOrExpected === 'string' ? undefined : scopeOrExpected
      const expectedInput = typeof scopeOrExpected === 'string' ? scopeOrExpected : rawExpected
      const stages = structuredClone(input)
      const expected = expectedInput ?? get().arcs.find(arc => arc.id === id)?.stages
      const captured = captureScope(scopeInput, get().loadedScope, id)
      return coordinatePendingEditV1({ key: `story-arc:${id}`, persist: async () => {
        const scope = await captured
        const saved = await db.transaction('rw', scopeTransactionTables(db.storyArcs, db.storylineProgress, ...(authority ? authorityTables() : [])), async () => {
          const row = await ownedRow(scope, id)
          await authority?.assertCurrent()
          if (!inspectStages(row.stages).valid) {
            if (expectedInput === undefined) throw new SfProjectCopyError("/source_7b7442474f339cb9c07562ae", '原阶段数据格式异常，请先检查原始数据并显式保存修复。')
            const activeScope = await resolveScopeLike(scope.projectId)
            if (activeScope.workId !== scope.workId || activeScope.worldId !== scope.worldId) throw new SfProjectCopyError("/source_285cf80b0377d9d062f38855", '故事线不属于当前作品，修复尚未保存。')
          }
          if (expected !== undefined && row.stages !== expected) throw new SfProjectCopyError("/source_984546709615b1ee6a49b193", '故事线阶段已变化，请刷新页面后检查，当前修复尚未保存。')
          const next = await persistStages(scope, row, stages)
          if (authority) await Dexie.Promise.resolve(authority.record(next))
          return next
        })
        publish(scope, saved)
      } })
    },
    editStage: ((id: number, input: StoryStageEditV1, scopeInput?: WorkspaceScopeLike, inputConfirmation?: LocalSaveIntentV1, authority?: StoryArcWriteAuthority) => {
      const edit = structuredClone(input); const captured = captureScope(scopeInput, get().loadedScope, id)
      const confirmation = inputConfirmation ? structuredClone(inputConfirmation) : undefined
      if (confirmation && Dexie.currentTransaction) return Promise.reject(new SfProjectCopyError("/source_8a698f7f5ddd54d4021072f9", '故事阶段保存确认需要独立提交。'))
      return coordinatePendingEditV1({ key: `story-arc:${id}`, persist: async () => {
        const scope = await captured
        const proof = confirmation ? recordTextSaveRequestV1('storyArcs', id, edit.kind === 'patch' ? edit.patch : {}, scope, confirmation) : undefined
        if (proof && (edit.kind !== 'patch' || proof.identity.entryId !== edit.stageId || !proof.identity.field.startsWith('stages.'))) throw new SfProjectCopyError("/source_1d21a8b9b70299efd0738d51", '故事阶段保存凭据与目标不符。')
        let saved = await db.transaction('rw', scopeTransactionTables(db.storyArcs, db.storylineProgress, ...(authority ? authorityTables() : [])), async transaction => {
          const row = await ownedRow(scope, id)
          await authority?.assertCurrent()
          if (confirmation) await Dexie.waitFor(assertRecordTextSaveExpectedV1(row, confirmation, transaction))
          const next = await persistStages(scope, row, previewStoryStageEditV1(row, edit))
          if (authority) await Dexie.Promise.resolve(authority.record(next))
          if (confirmation && proof) await Dexie.waitFor(recordTextSaveAckV1(next, confirmation, proof.raw))
          return next
        })
        const revision = ++writeRevision
        let ack: LocalSaveAckV1 | undefined
        if (confirmation && proof) {
          const actual = await db.storyArcs.get(id)
          ack = await recordTextSaveAckV1(actual, confirmation, proof.raw); saved = actual!
        }
        if (revision === writeRevision) publish(scope, saved)
        return ack
      } })
    }) as StageAuthorUpdateV1,
  buildStoryArcContext: (currentChapterOrder?: number, locale?: LangCode) => {
    const arcs = get().arcs.filter(arc => arc.status !== 'deprecated')
    if (!arcs.length) return ''

    const parts: string[] = [formatProjectCopyText(locale, '/source_823ce3385506850b0eced796', '【全局故事线】')]

    for (const arc of arcs) {
      const inspected = inspectStages(arc.stages)
      if (!inspected.valid) {
        parts.push(((p0) => formatProjectCopyText(locale, '/source_534fbb164842310964692aa1', `
故事线「${p0}」阶段数据格式异常，原始数据已保留，请先在故事线页面检查并修复。`, { p0 }))(`${(arc.name)}`))
        continue
      }
      const stages = inspected.stages
      if (!stages.length) continue

      const typeLabel = arc.type === 'main' ? formatProjectCopyText(locale, '/source_6c36146b3baf29f2bd75ec30', '主线') : formatProjectCopyText(locale, '/source_363c2703b66e0e415f658af4', '支线')
      parts.push(`\n[${typeLabel}] ${arc.name}${arc.description ? `：${arc.description}` : ''}`)

      for (let i = 0; i < stages.length; i++) {
        const s = stages[i]
        // 标注当前所处阶段
        const marker = ''
        if (currentChapterOrder !== undefined && s.startVolume !== undefined && s.endVolume !== undefined) {
          // 简化：暂用卷序号近似
        }
        const eventsStr = s.keyEvents.length > 0 ? ((p0) => formatProjectCopyText(locale, '/source_de4d963593036b2c88f2eba2', ` | 关键事件：${p0}`, { p0 }))(`${(s.keyEvents.join('、'))}`) : ''
        const tpStr = s.turningPoint ? ((p0) => formatProjectCopyText(locale, '/source_6203fb9374ed1f7da4285225', ` | 转折：${p0}`, { p0 }))(`${(s.turningPoint)}`) : ''
        parts.push(`  ${i + 1}. ${s.title}${marker}：${s.description}${eventsStr}${tpStr}`)
      }
    }

    return parts.join('\n')
  },
  }
})
