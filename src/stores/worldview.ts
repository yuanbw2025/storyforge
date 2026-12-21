import { ProjectCopyText as AdoptionCopy } from '../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import Dexie from 'dexie'
import { isPortableResourceUidV1 } from '../lib/context-gateway/resource-uid'
import { create } from 'zustand'
import { db } from '../lib/db/schema'
import type { Worldview, StoryCore, PowerSystem, WorkspaceScope, DivineDesign, NaturalResources, WorldGroup } from '../lib/types'
import { EMPTY_DIVINE_DESIGN, EMPTY_NATURAL_RESOURCES } from '../lib/types/worldview'
import type { AdoptResult } from '../lib/registry/types'
import { adoptionSkipReason, adoptionTypeFailure, adopt, adoptionTransactionTablesV1, hashAdoptFieldValueV1 } from '../lib/registry/adopt'
import { refreshSettingAssertionSourceStatus } from '../lib/fact-ledger/setting-assertions'
import { assertRecordInScope, scopeTransactionTables, readOwnedRows, readWorkContentRevisionRowsInTransactionV1, resolveScope, resolveScopeLike, stampNewRecord, type WorkspaceScopeLike } from '../lib/workspace/scope'
import { coordinatePendingEditV1 } from '../lib/authoring/pending-edit-coordinator'
import type { PowerRecordWriteAuthorityV1 } from '../lib/cultivation/manual-authoring'

import { assertRecordTextSaveExpectedV1, recordTextSaveAckV1, recordTextSaveRequestV1, type RecordTextRowV1 } from '../lib/authoring/record-text-save-evidence'

import { LOCAL_SAVE_WORLDVIEW_FIELDS_V1, LOCAL_SAVE_STORY_CORE_FIELDS_V1, type LocalSaveStoryCoreFieldV1, type LocalSaveAckV1, type LocalSaveIntentV1, type LocalSaveWitnessV1, type LocalSaveWorldviewFieldV1 } from '../lib/authoring/local-save-evidence'

interface SaveWorldview {
  (data: WorldviewAuthorPatch, scope?: WorkspaceScope): Promise<void>
  (data: WorldviewAuthorPatch, scope: WorkspaceScope, confirmation: undefined, authority: PowerRecordWriteAuthorityV1): Promise<void>
  (data: WorldviewAuthorPatch, scope: WorkspaceScope, confirmation: LocalSaveIntentV1): Promise<LocalSaveAckV1>
}
interface SaveStoryCore {
  (data: Partial<StoryCore>, scope?: WorkspaceScope): Promise<void>
  (data: Partial<StoryCore>, scope: WorkspaceScope, confirmation: LocalSaveIntentV1, proof?: StoryCoreWriteAuthority): Promise<LocalSaveAckV1>
}
export type StoryCoreWriteAuthority = {
  assertCommitAuthority: () => Promise<void>
  record: (witness: LocalSaveWitnessV1) => Promise<void>
}
export type WorldviewAuthorPatch = Partial<Omit<Worldview, 'divineDesign' | 'naturalResources'>> & {
  divineDesign?: Partial<DivineDesign>
  naturalResources?: Partial<NaturalResources>
}

interface WorldviewStore {
  worldview: Worldview | null
  storyCore: StoryCore | null
  powerSystem: PowerSystem | null
  /** Read cache of original World-owned rows; a write still requires an exact record or a genuinely unique target. */
  powerSystems: PowerSystem[]
  loading: boolean
  loadError: string | null
  loadedProjectId: number | null
  loadedScope: WorkspaceScope | null
  /** 当前加载的世界组（null = 单世界模式 / 未指定） */
  activeWorldGroupId: number | null

  loadAll: (scope: WorkspaceScopeLike, worldGroupId?: number | null) => Promise<void>

  localSaveWitnesses: Partial<Record<LocalSaveWorldviewFieldV1, LocalSaveWitnessV1>>
  storyCoreSaveWitnesses: Partial<Record<LocalSaveStoryCoreFieldV1, LocalSaveWitnessV1>>
  saveWorldview: SaveWorldview
  saveStoryCore: SaveStoryCore
  savePowerSystem: (data: Partial<PowerSystem>, scope?: WorkspaceScope, confirmation?: LocalSaveIntentV1, authority?: PowerRecordWriteAuthorityV1) => Promise<void | LocalSaveAckV1>
}

const now = () => Date.now()
let worldviewLoadRequest = 0
let storyCoreSaveRevision = 0, powerSaveRevision = 0

function captureScope(projectId: number, scope?: WorkspaceScope) {
  const promise = resolveScope({ projectId, scope })
  // Queue admission can precede execution. Observe early read failure while
  // retaining the rejected promise for the writer/navigation barrier.
  void promise.catch(() => undefined)
  return promise
}

function sameScope(left: WorkspaceScope | null, right: WorkspaceScope) {
  return left?.projectId === right.projectId && left.worldId === right.worldId && left.workId === right.workId
}

function requireWritten(result: AdoptResult, fields: string[]) {
  if (result.unknown.length || result.typeErrors.length || result.fkErrors.length || result.skipped.length
    || fields.some(field => !result.written.some(row => row.fields.includes(field)))) {
    throw ((sfErrorP03) => new SfProjectCopyError("/source_b0759a70d06ef0258b6a9375", `编辑未保存：${sfErrorP03}`, {p0: sfErrorP03}))(adoptionTypeFailure(result.typeErrors[0]) || adoptionSkipReason(result.skipped[0]) || (result.unknown.length ? new AdoptionCopy("/source_862a78aceefe12d7503530a5", '包含未登记字段') : new AdoptionCopy("/source_caf284011e6d686c83ccecc4", '字段未写入')))
  }
}

export function mergeAuthorWorldviewObjects(current: Worldview | undefined, patch: Record<string, unknown>) {
  for (const [field, defaults] of [['divineDesign', EMPTY_DIVINE_DESIGN], ['naturalResources', EMPTY_NATURAL_RESOURCES]] as const) {
    const delta = patch[field]
    if (delta === undefined) continue
    const before = current?.[field]
    if (!delta || typeof delta !== 'object' || Array.isArray(delta)
      || Object.entries(delta).some(([key, value]) => !Object.prototype.hasOwnProperty.call(defaults, key)
        || typeof value !== typeof (defaults as Record<string, unknown>)[key])) {
      throw ((sfErrorP02) => new SfProjectCopyError("/source_5524b5b61ab2c1103ee25178", `编辑未保存：${sfErrorP02} 子项格式无效`, {p0: sfErrorP02}))(`${(field)}`)
    }
    if (before != null && (typeof before !== 'object' || Array.isArray(before)
      || Object.entries(defaults).some(([key, value]) => Object.prototype.hasOwnProperty.call(before, key)
        && typeof (before as unknown as Record<string, unknown>)[key] !== typeof value))) {
      throw ((sfErrorP0) => new SfProjectCopyError("/source_90f093e8e84b6cd7b3228e94", `编辑未保存：已有 ${sfErrorP0} 数据格式无效，请先恢复数据`, {p0: sfErrorP0}))(`${(field)}`)
    }
    patch[field] = { ...defaults, ...before, ...delta }
  }
  return patch
}

function worldviewTextLocation(field: LocalSaveWorldviewFieldV1) {
  const [root, leaf] = field.split('.')
  return { root: root as keyof Worldview, leaf }
}
function worldviewTextSource(row: Worldview | undefined, field: LocalSaveWorldviewFieldV1) {
  const { root, leaf } = worldviewTextLocation(field)
  const container = row?.[root]
  if (!leaf) return { present: row != null && Object.prototype.hasOwnProperty.call(row, root), value: container }
  if (container === undefined) return { present: false, value: undefined }
  if (!container || typeof container !== 'object' || Array.isArray(container)) throw new SfProjectCopyError("/source_c9ad66121f8e251481afe0d9", '对象子项格式异常，不能确认本机保存。')
  // Check known sibling types using the original object contract, without
  // writing defaults or losing historical extra keys.
  mergeAuthorWorldviewObjects(row, { [root]: {} })
  const source = container as unknown as Record<string, unknown>
  return { present: Object.prototype.hasOwnProperty.call(source, leaf), value: source[leaf] }
}
async function worldviewTextWitness(row: Worldview | undefined, scope: WorkspaceScope, worldGroupId: number | null,
  field: LocalSaveWorldviewFieldV1, source: LocalSaveWitnessV1['source']): Promise<LocalSaveWitnessV1> {
  const { value, present } = worldviewTextSource(row, field)
  if (value !== undefined && typeof value !== 'string') throw new SfProjectCopyError("/source_27edc7cbf466410188efcb6b", '字段格式异常，不能确认本机保存。')
  if (row && (row.id == null || !isPortableResourceUidV1(row.ragDocumentId, 'worldview'))) throw new SfProjectCopyError("/source_653d99d0e983245451181daa", '字段记录身份不完整，不能确认本机保存。')
  return { version: 1, source, identity: { ...scope, table: 'worldviews', field, worldGroupId },
    recordId: row?.id ?? null, resourceUid: row?.ragDocumentId ?? null,
    present, value, valueHash: await hashAdoptFieldValueV1(value), confirmedAt: Date.now() }
}
async function worldviewTextWitnesses(row: Worldview | undefined, scope: WorkspaceScope, group: number | null) {
  const pairs = await Promise.all(LOCAL_SAVE_WORLDVIEW_FIELDS_V1.map(async field => {
    try { return [field, await worldviewTextWitness(row, scope, group, field, 'database-read')] as const }
    catch { return [field, undefined] as const }
  }))
  return Object.fromEntries(pairs) as WorldviewStore['localSaveWitnesses']
}

/** One opt-in branch of the existing writer, never a second UI write callback.
 * Keep every transactional continuation on the original Dexie transaction;
 * native promises are bridged only for the existing scoped reads/hashes. */
function saveConfirmedWorldviewTextField(data: WorldviewAuthorPatch, scope: WorkspaceScope, intent: LocalSaveIntentV1) {
  if (Dexie.currentTransaction) return Promise.reject(new SfProjectCopyError("/source_369d77103de0a67912cd8c8c", '本机保存确认需要独立提交事务。'))
  scope = { ...scope }
  const request = structuredClone(intent)
  const { expected } = request
  const identity = expected?.identity?.table === 'worldviews' ? expected.identity : undefined
  const field = identity?.field
  if (request.kind !== 'natural-field-local-save-v1' || !identity || !field || identity.table !== 'worldviews'
    || !LOCAL_SAVE_WORLDVIEW_FIELDS_V1.includes(field) || !request.session || !Number.isSafeInteger(request.generation)
    || request.generation < 0 || expected.version !== 1
    || !['database-read', 'committed-write'].includes(expected.source)
    || identity.projectId !== scope.projectId || identity.worldId !== scope.worldId || identity.workId !== scope.workId
    || data.projectId !== scope.projectId || (data.worldGroupId ?? null) !== identity.worldGroupId) {
    return Promise.reject(new SfProjectCopyError("/source_e9cdec0054fc07e7dc46d712", '本机保存字段或作用域凭据无效。'))
  }
  const { root, leaf } = worldviewTextLocation(field)
  const provided = data[root]
  const leafObject = leaf && provided && typeof provided === 'object' && !Array.isArray(provided) ? provided as Record<string, unknown> : undefined
  const raw = leaf ? leafObject?.[leaf] : provided
  if (Object.keys(data).some(key => !['projectId', 'worldGroupId', root].includes(key)) || typeof raw !== 'string'
    || leaf && (!leafObject || Object.keys(leafObject).length !== 1 || !Object.prototype.hasOwnProperty.call(leafObject, leaf))) {
    return Promise.reject(new SfProjectCopyError("/source_e9cdec0054fc07e7dc46d712", '本机保存字段或作用域凭据无效。'))
  }
  const requestedPatch = { [root]: leaf ? { [leaf]: raw } : raw }
  const group = identity.worldGroupId
  const tables = scopeTransactionTables(...adoptionTransactionTablesV1('worldviews', requestedPatch, { callerOwned: true }), db.worldGroups)
  return coordinatePendingEditV1({ key: `worldview:${scope.projectId}:${group ?? 'default'}`, persist: () => {
    if (Dexie.currentTransaction) throw new SfProjectCopyError("/source_369d77103de0a67912cd8c8c", '本机保存确认需要独立提交事务。')
    return db.transaction('rw', tables, () => {
      const transaction = Dexie.currentTransaction!
      const owned = { transaction }
      return Dexie.Promise.resolve(Dexie.waitFor(resolveScope({ projectId: scope.projectId, scope }))).then(() => {
        return transaction.table('projects').get(scope.projectId)
      }).then(project => {
        if (project?.workspacePurpose !== 'independent-work') throw new SfProjectCopyError("/source_d5017592360a3bd1970792c0", '本机保存确认仅开放独立长篇。')
        return transaction.table('works').get(scope.workId)
      }).then(work => {
        if (work?.kind !== 'novel' || work.novelProfile !== 'long') throw new SfProjectCopyError("/source_d5017592360a3bd1970792c0", '本机保存确认仅开放独立长篇。')
        return group == null ? undefined : transaction.table('worldGroups').get(group).then(row =>
          Dexie.waitFor(assertRecordInScope(scope, 'worldGroups', row, { owner: 'world' })).then(valid => {
            if (!valid) throw new SfProjectCopyError("/source_16462721827344a55f74ac03", '世界组已失效，已保留草稿。')
          }))
      }).then(() => Dexie.waitFor(readOwnedRows<Worldview>(scope, 'worldviews', { owner: 'world' }))).then(rows => {
        const matches = rows.filter(row => (row.worldGroupId ?? null) === group)
        if (matches.length > 1) throw new SfProjectCopyError("/source_6a70be4e1ec61b9ac1f6ce32", '世界设定记录不唯一，已保留草稿。')
        const row = matches[0]
        const currentSource = worldviewTextSource(row, field)
        if ((row?.id ?? null) !== expected.recordId || (row?.ragDocumentId ?? null) !== expected.resourceUid
          || currentSource.present !== expected.present || currentSource.value !== expected.value) {
          throw new SfProjectCopyError("/source_abd0d997411022787c6182a7", '此字段已被修改或记录已变化，已保留草稿；请核对后重新读取。')
        }
        return Dexie.waitFor(hashAdoptFieldValueV1(currentSource.value)).then(hash => {
          if (hash !== expected.valueHash) throw new SfProjectCopyError("/source_ce3b7e1c78aa2d282e7a7443", '字段预像已变化，已保留草稿。')
          const patch = mergeAuthorWorldviewObjects(row, structuredClone(requestedPatch))
          const base = { projectId: scope.projectId, scope, worldGroupId: group, target: 'worldviews', mode: 'replace' as const, data: patch }
          if (row?.id != null) {
            if (currentSource.value === raw) return row.id
            return Dexie.Promise.resolve(adopt({ ...base, recordId: row.id, preserveAuthorText: true }, owned)).then(result => {
              requireWritten(result, [root]); return row.id!
            })
          }
          if (raw === '') throw new SfProjectCopyError("/source_6e267076dae8ad347f239785", '尚未填写：空字段未创建记录，不能确认已保存。')
          return Dexie.Promise.resolve(adopt(base, owned)).then(created => {
            requireWritten(created, [root])
            if (created.written.length !== 1) throw new SfProjectCopyError("/source_0d8e785b44f241bdbf21de0a", '首建记录不唯一。')
            const id = created.written[0].id
            return Dexie.Promise.resolve(adopt({ ...base, recordId: id, preserveAuthorText: true }, owned)).then(exact => {
              requireWritten(exact, [root]); return id
            })
          })
        })
      }).then(id => transaction.table('worldviews').get(id).then(row => {
        if (!row || worldviewTextSource(row, field).value !== raw || !row.ragDocumentId || (row.worldGroupId ?? null) !== group) throw new SfProjectCopyError("/source_4c699ed1f1e7315b804d5bc2", '事务内精确保存校验失败。')
        return { id, uid: row.ragDocumentId as string }
      }))
    }).then(async committed => {
      // The root promise resolves after commit. Read the original identity,
      // never select whatever record happens to be current in the UI now.
      await resolveScope({ projectId: scope.projectId, scope })
      const rows = (await readOwnedRows<Worldview>(scope, 'worldviews', { owner: 'world' }))
        .filter(row => (row.worldGroupId ?? null) === group)
      const row = rows[0]
      if (rows.length !== 1 || row.id !== committed.id || row.ragDocumentId !== committed.uid || worldviewTextSource(row, field).value !== raw) {
        throw new SfProjectCopyError("/source_664c3baf579ad9ae2b8851e8", '提交后字段已变化，未确认保存；已保留草稿。')
      }
      return { kind: 'natural-field-local-save-ack-v1' as const, session: request.session, generation: request.generation,
        witness: await worldviewTextWitness(row, scope, group, field, 'committed-write'), row,
        witnesses: await worldviewTextWitnesses(row, scope, group) }
    })
  } })
}

async function storyCoreTextWitness(row: StoryCore | undefined, scope: WorkspaceScope,
  field: LocalSaveStoryCoreFieldV1, source: LocalSaveWitnessV1['source']): Promise<LocalSaveWitnessV1> {
  const value = row?.[field]
  if (value !== undefined && typeof value !== 'string') throw new SfProjectCopyError("/source_53ca01e57ad6d36032a30f68", '故事字段格式异常，不能确认本机保存。')
  if (row && (row.id == null || !isPortableResourceUidV1(row.ragDocumentId, 'story-core'))) throw new SfProjectCopyError("/source_76416b0d64fa5363de0c7376", '故事记录身份不完整，不能确认本机保存。')
  return { version: 1, source, identity: { ...scope, table: 'storyCores', field, worldGroupId: null },
    recordId: row?.id ?? null, resourceUid: row?.ragDocumentId ?? null,
    present: row != null && Object.prototype.hasOwnProperty.call(row, field), value,
    valueHash: await hashAdoptFieldValueV1(value), confirmedAt: Date.now() }
}
async function storyCoreTextWitnesses(row: StoryCore | undefined, scope: WorkspaceScope) {
  return Object.fromEntries(await Promise.all(LOCAL_SAVE_STORY_CORE_FIELDS_V1.map(async field => {
    try { return [field, await storyCoreTextWitness(row, scope, field, 'database-read')] }
    catch { return [field, undefined] }
  }))) as WorldviewStore['storyCoreSaveWitnesses']
}

export async function readStoryCoreTextWitnessV1(scope: WorkspaceScope, field: LocalSaveStoryCoreFieldV1) {
  const rows = await readOwnedRows<StoryCore>(scope, 'storyCores', { owner: 'work' })
  if (rows.length > 1) throw new SfProjectCopyError('/source_43e375ab3122c0298daa0f65', '故事核心记录不唯一。')
  return storyCoreTextWitness(rows[0], scope, field, 'database-read')
}

/** Confirmation branch of the existing StoryCore author writer. Uses the same
 * registered adoption transaction, field hash CAS and post-commit readback. */
function saveConfirmedStoryCoreTextField(data: Partial<StoryCore>, scope: WorkspaceScope, intent: LocalSaveIntentV1, proof?: StoryCoreWriteAuthority) {
  if (Dexie.currentTransaction) return Promise.reject(new SfProjectCopyError("/source_369d77103de0a67912cd8c8c", '本机保存确认需要独立提交事务。'))
  scope = { ...scope }
  const request = structuredClone(intent), expected = request.expected
  const identity = expected?.identity?.table === 'storyCores' ? expected.identity : undefined
  const field = identity?.field
  if (request.kind !== 'natural-field-local-save-v1' || !identity || !field || !LOCAL_SAVE_STORY_CORE_FIELDS_V1.includes(field)
    || !request.session || !Number.isSafeInteger(request.generation) || request.generation < 0 || expected.version !== 1
    || !['database-read', 'committed-write'].includes(expected.source) || identity.worldGroupId !== null
    || identity.projectId !== scope.projectId || identity.worldId !== scope.worldId || identity.workId !== scope.workId
    || data.projectId !== scope.projectId || Object.keys(data).some(key => !['projectId', field].includes(key))
    || typeof data[field] !== 'string') return Promise.reject(new SfProjectCopyError("/source_e9cdec0054fc07e7dc46d712", '本机保存字段或作用域凭据无效。'))
  const raw = data[field]!, patch = { [field]: raw }
  const tables = scopeTransactionTables(...adoptionTransactionTablesV1('storyCores', patch, { callerOwned: true }), ...(proof ? [db.snapshots] : []))
  return coordinatePendingEditV1({ key: `story-core:${scope.projectId}`, persist: () => db.transaction('rw', tables, () => {
    const transaction = Dexie.currentTransaction!, owned = { transaction }
    return Dexie.Promise.resolve(Dexie.waitFor(resolveScope({ projectId: scope.projectId, scope })))
      .then(() => proof?.assertCommitAuthority())
      .then(() => Dexie.Promise.all([transaction.table('projects').get(scope.projectId), transaction.table('works').get(scope.workId)]))
      .then(([project, work]) => {
        const supported = project?.workspacePurpose === 'independent-work' && work?.novelProfile === 'long'
          || project?.workspacePurpose === 'world-engine' && proof != null
        if (!supported || work?.kind !== 'novel') throw new SfProjectCopyError('/source_dbf9b981c00fe87e7f892367', '故事核心保存需要独立长篇或已确认的世界叙事作品。')
        return Dexie.waitFor(readOwnedRows<StoryCore>(scope, 'storyCores', { owner: 'work' }))
      }).then(rows => {
        if (rows.length > 1) throw new SfProjectCopyError("/source_80a93541de3e1fc5c899ef08", '故事核心记录不唯一，已保留草稿。')
        const row = rows[0], value = row?.[field], present = row != null && Object.prototype.hasOwnProperty.call(row, field)
        if ((row?.id ?? null) !== expected.recordId || (row?.ragDocumentId ?? null) !== expected.resourceUid
          || present !== expected.present || value !== expected.value) throw new SfProjectCopyError("/source_abd0d997411022787c6182a7", '此字段已被修改或记录已变化，已保留草稿；请核对后重新读取。')
        return Dexie.waitFor(hashAdoptFieldValueV1(value)).then(hash => {
          if (hash !== expected.valueHash) throw new SfProjectCopyError("/source_ce3b7e1c78aa2d282e7a7443", '字段预像已变化，已保留草稿。')
          const base = { projectId: scope.projectId, scope, target: 'storyCores', mode: 'replace' as const, data: patch }
          if (row?.id != null) {
            if (value === raw) return row.id
            return Dexie.Promise.resolve(adopt({ ...base, recordId: row.id, preserveAuthorText: true }, owned)).then(result => {
              requireWritten(result, [field]); return row.id!
            })
          }
          if (raw === '') throw new SfProjectCopyError("/source_6e267076dae8ad347f239785", '尚未填写：空字段未创建记录，不能确认已保存。')
          return Dexie.Promise.resolve(adopt(base, owned)).then(created => {
            requireWritten(created, [field])
            if (created.written.length !== 1) throw new SfProjectCopyError("/source_a400bc3c333884d4ba76bcd5", '故事核心首建记录不唯一。')
            const id = created.written[0].id
            return Dexie.Promise.resolve(adopt({ ...base, recordId: id, preserveAuthorText: true }, owned)).then(exact => {
              requireWritten(exact, [field]); return id
            })
          })
        })
      }).then(id => transaction.table('storyCores').get(id).then(row => {
        if (!row || row[field] !== raw || !isPortableResourceUidV1(row.ragDocumentId, 'story-core')) throw new SfProjectCopyError("/source_4c699ed1f1e7315b804d5bc2", '事务内精确保存校验失败。')
        const committed = { id, uid: row.ragDocumentId as string }
        if (!proof) return committed
        return Dexie.waitFor(storyCoreTextWitness(row, scope, field, 'committed-write'))
          .then(witness => Dexie.Promise.resolve(proof.record(witness))).then(() => proof.assertCommitAuthority()).then(() => committed)
      }))
  }).then(async committed => {
    await resolveScope({ projectId: scope.projectId, scope })
    const rows = await readOwnedRows<StoryCore>(scope, 'storyCores', { owner: 'work' }), row = rows[0]
    if (rows.length !== 1 || row.id !== committed.id || row.ragDocumentId !== committed.uid || row[field] !== raw) {
      throw new SfProjectCopyError("/source_664c3baf579ad9ae2b8851e8", '提交后字段已变化，未确认保存；已保留草稿。')
    }
    return { kind: 'natural-field-local-save-ack-v1' as const, session: request.session, generation: request.generation,
      witness: await storyCoreTextWitness(row, scope, field, 'committed-write'), row,
      witnesses: await storyCoreTextWitnesses(row, scope) }
  }) })
}

export const useWorldviewStore = create<WorldviewStore>((set, get) => ({
  worldview: null,
  localSaveWitnesses: {},
  storyCoreSaveWitnesses: {},
  storyCore: null,
  powerSystem: null,
  powerSystems: [],
  loading: false,
  loadError: null,
  loadedProjectId: null,
  loadedScope: null,
  activeWorldGroupId: null,

  loadAll: async (scopeInput: WorkspaceScopeLike, worldGroupId: number | null = null) => {
    const request = ++worldviewLoadRequest
    set({ loading: true, loadError: null, activeWorldGroupId: worldGroupId, localSaveWitnesses: {}, storyCoreSaveWitnesses: {} })
    try {
      const scope = await resolveScopeLike(scopeInput)
      if (request !== worldviewLoadRequest) return
      if (!sameScope(get().loadedScope, scope)) set({ worldview: null, storyCore: null, powerSystem: null, powerSystems: [] })
      set({ loadedProjectId: scope.projectId, loadedScope: scope })
      const storyRevision = storyCoreSaveRevision, powerRevision = powerSaveRevision
      const [wvList, scList, psList, groups] = await Promise.all([
        readOwnedRows<Worldview>(scope, 'worldviews', { owner: 'world' }),
        readOwnedRows<StoryCore>(scope, 'storyCores', { owner: 'work' }),
        readOwnedRows<PowerSystem>(scope, 'powerSystems', { owner: 'world' }),
        worldGroupId == null ? readOwnedRows<WorldGroup>(scope, 'worldGroups', { owner: 'world' }) : Promise.resolve([] as WorldGroup[]),
      ])
      if (request !== worldviewLoadRequest || get().loadedProjectId !== scope.projectId || get().activeWorldGroupId !== worldGroupId) return
      // 关闭多世界只收起分组入口，不把已归属主世界的记录隐藏或复制。
      const primaryId = groups.find(group => group.type === 'primary')?.id
      const wv = worldGroupId == null
        ? wvList.find(w => w.worldGroupId == null) ?? wvList.find(w => w.worldGroupId === primaryId)
        : wvList.find(w => w.worldGroupId === worldGroupId)
      let powerRows = psList
      let ps = worldGroupId == null
        ? psList.find(p => p.worldGroupId == null) ?? psList.find(p => p.worldGroupId === primaryId)
        : psList.find(p => p.worldGroupId === worldGroupId)
      const witnesses = await worldviewTextWitnesses(wv, scope, wv?.worldGroupId ?? worldGroupId)
      const storyWitnesses = scList.length <= 1 ? await storyCoreTextWitnesses(scList[0], scope) : {}
      let observedPowerRevision = powerRevision
      for (let attempt = 0; observedPowerRevision !== powerSaveRevision && attempt < 3; attempt++) {
        observedPowerRevision = powerSaveRevision
        const fresh = await readOwnedRows<PowerSystem>(scope, 'powerSystems', { owner: 'world' })
        powerRows = fresh
        ps = worldGroupId == null ? fresh.find(row => row.worldGroupId == null) ?? fresh.find(row => row.worldGroupId === primaryId)
          : fresh.find(row => row.worldGroupId === worldGroupId)
      }
      if (observedPowerRevision !== powerSaveRevision) throw new SfProjectCopyError("/source_abbbf203c2539351dd264289", '读取期间力量信息持续变化，请重新读取。')
      if (request !== worldviewLoadRequest || !sameScope(get().loadedScope, scope) || get().activeWorldGroupId !== worldGroupId) return
      set({
        localSaveWitnesses: witnesses,
        worldview: wv ?? null,
        // A completed original writer takes precedence over a delayed read.
        ...(storyRevision === storyCoreSaveRevision ? { storyCore: scList[0] ?? null, storyCoreSaveWitnesses: storyWitnesses } : {}),
        powerSystem: ps || null,
        powerSystems: powerRows,
        loading: false,
      })
    } catch (cause) {
      if (request === worldviewLoadRequest) set({ loadError: cause instanceof Error ? cause.message : String(cause) })
      throw cause
    } finally {
      if (request === worldviewLoadRequest) set({ loading: false })
    }
  },

  saveWorldview: ((data: WorldviewAuthorPatch, frozenScope?: WorkspaceScope, confirmation?: LocalSaveIntentV1, authority?: PowerRecordWriteAuthorityV1) => {
    if (confirmation) {
      if (!frozenScope) return Promise.reject(new SfProjectCopyError("/source_5b086f835b43a04addaeb692", '缺少冻结的工作区。'))
      const confirmedScope = { ...frozenScope }
      return saveConfirmedWorldviewTextField(data, confirmedScope, confirmation).then(({ row, witnesses, ...ack }) => {
        const current = get()
        if (sameScope(current.loadedScope, confirmedScope) && (current.activeWorldGroupId === ack.witness.identity.worldGroupId
          || (current.activeWorldGroupId == null && current.worldview?.id === row.id))) {
          worldviewLoadRequest++
          set({ loading: false, loadError: null, worldview: row, localSaveWitnesses: { ...witnesses, [ack.witness.identity.field]: ack.witness } })
        } else if (sameScope(current.loadedScope, confirmedScope) && current.activeWorldGroupId == null && row.worldGroupId == null) {
          worldviewLoadRequest++
          set({ loading: false, loadError: null, worldview: row, localSaveWitnesses: { ...witnesses, [ack.witness.identity.field]: ack.witness } })
        }
        return ack
      })
    }
    const { worldview, activeWorldGroupId } = get()
    const projectId = data.projectId ?? worldview?.projectId
    if (projectId == null) return Promise.reject(new SfProjectCopyError("/source_b173493c0790fa37947561c1", '编辑未保存：缺少工作区'))
    const { id: selectedId, projectId: __, createdAt: ___, updatedAt: ____, worldGroupId, ...patch } = data
    const targetWorldGroupId = worldGroupId !== undefined ? worldGroupId : activeWorldGroupId
    const scopePromise = captureScope(projectId, frozenScope)
    return coordinatePendingEditV1({
      key: `worldview:${projectId}:${targetWorldGroupId ?? 'default'}`,
      persist: async () => {
        const scope = await scopePromise
        const tables = scopeTransactionTables(...adoptionTransactionTablesV1('worldviews', patch, { callerOwned: true }), db.worldGroups,
          ...(authority ? [db.snapshots] : []))
        const saved = await db.transaction('rw', tables, () => {
          const owned = { transaction: Dexie.currentTransaction! }
          const checkAuthority = authority ? Dexie.waitFor(authority.assertCurrent(owned.transaction)) : Dexie.Promise.resolve()
          return checkAuthority.then(() => readWorkContentRevisionRowsInTransactionV1<Worldview>(
            owned.transaction, scope, 'worldviews', { owner: 'world' },
          )).then(list => {
            const matches = list.filter(row => (row.worldGroupId ?? null) === targetWorldGroupId)
            const target = authority && selectedId !== undefined ? matches.find(row => row.id === selectedId) : matches[0]
            if (authority && (selectedId !== undefined ? !target : matches.length > 0)) throw new SfProjectCopyError('/source_19e24ab5731ff2d5a8e5b261', '原世界设定已变化，未保存。')
            const merged = mergeAuthorWorldviewObjects(target, { ...patch })
            const base = { projectId, scope, worldGroupId: targetWorldGroupId, target: 'worldviews', mode: 'replace' as const, data: merged }
            if (target?.id != null) return Dexie.Promise.resolve(adopt({ ...base, recordId: target.id, preserveAuthorText: true }, owned))
              .then(result => { requireWritten(result, Object.keys(merged)); return target.id! })
            // Admission first creates the registered row. Preserve the author's
            // exact Markdown before that same transaction becomes observable.
            return Dexie.Promise.resolve(adopt(base, owned)).then(created => {
              requireWritten(created, Object.keys(merged))
              if (created.written.length !== 1) throw new SfProjectCopyError("/source_505ec670c9dcd4a5784096e7", '世界设定首建记录不唯一。')
              const id = created.written[0].id
              return Dexie.Promise.resolve(adopt({ ...base, recordId: id, preserveAuthorText: true }, owned))
                .then(exact => { requireWritten(exact, Object.keys(merged)); return id })
            })
          }).then(id => authority ? Dexie.waitFor(authority.record(id, owned.transaction)).then(() => id) : id)
        })
        const next = (await readOwnedRows<Worldview>(scope, 'worldviews', { owner: 'world' }))
          .find(row => (row.worldGroupId ?? null) === targetWorldGroupId) ?? null
        const witnesses = await worldviewTextWitnesses(next ?? undefined, scope, targetWorldGroupId)
        const current = get()
        if (sameScope(current.loadedScope, scope) && (current.activeWorldGroupId === targetWorldGroupId
          || (current.activeWorldGroupId == null && current.worldview?.id === saved))) set({ worldview: next, localSaveWitnesses: witnesses })
      },
    })
  }) as SaveWorldview,

  saveStoryCore: ((data: Partial<StoryCore>, frozenScope?: WorkspaceScope, confirmation?: LocalSaveIntentV1, proof?: StoryCoreWriteAuthority) => {
    if (confirmation) {
      if (!frozenScope) return Promise.reject(new SfProjectCopyError("/source_5b086f835b43a04addaeb692", '缺少冻结的工作区。'))
      const confirmedScope = { ...frozenScope }
      return saveConfirmedStoryCoreTextField(data, confirmedScope, confirmation, proof).then(({ row, witnesses, ...ack }) => {
        if (sameScope(get().loadedScope, confirmedScope)) {
          storyCoreSaveRevision++
          set({ storyCore: row, storyCoreSaveWitnesses: { ...witnesses, [ack.witness.identity.field]: ack.witness } })
        }
        return ack
      })
    }
    const { storyCore } = get()
    const projectId = data.projectId ?? storyCore?.projectId
    if (projectId == null) return Promise.reject(new SfProjectCopyError("/source_b173493c0790fa37947561c1", '编辑未保存：缺少工作区'))
    const { id: _, projectId: __, createdAt: ___, updatedAt: ____, ...patch } = data
    const scopePromise = captureScope(projectId, frozenScope)
    return coordinatePendingEditV1({
      key: `story-core:${projectId}`,
      persist: async () => {
        const scope = await scopePromise
        const tables = scopeTransactionTables(...adoptionTransactionTablesV1('storyCores', patch, { callerOwned: true }))
        await db.transaction('rw', tables, () => {
          const owned = { transaction: Dexie.currentTransaction! }
          return Dexie.Promise.resolve(Dexie.waitFor(readOwnedRows<StoryCore>(scope, 'storyCores', { owner: 'work' }))).then(list => {
            const target = list[0]
            const base = { projectId, scope, target: 'storyCores', mode: 'replace' as const, data: patch as Record<string, unknown> }
            if (target?.id != null) return Dexie.Promise.resolve(adopt({ ...base, recordId: target.id, preserveAuthorText: true }, owned))
              .then(result => { requireWritten(result, Object.keys(patch)) })
            return Dexie.Promise.resolve(adopt(base, owned)).then(created => {
              requireWritten(created, Object.keys(patch))
              if (created.written.length !== 1) throw new SfProjectCopyError("/source_a400bc3c333884d4ba76bcd5", '故事核心首建记录不唯一。')
              return Dexie.Promise.resolve(adopt({ ...base, recordId: created.written[0].id, preserveAuthorText: true }, owned))
                .then(exact => { requireWritten(exact, Object.keys(patch)) })
            })
          })
        })
        const next = (await readOwnedRows<StoryCore>(scope, 'storyCores', { owner: 'work' }))[0] ?? null
        if (sameScope(get().loadedScope, scope)) {
          const witnesses = await storyCoreTextWitnesses(next ?? undefined, scope)
          if (sameScope(get().loadedScope, scope)) {
            storyCoreSaveRevision++
            set({ storyCore: next, storyCoreSaveWitnesses: witnesses })
          }
        }
      },
    })
  }) as SaveStoryCore,

  savePowerSystem: (input: Partial<PowerSystem>, frozenScope?: WorkspaceScope, confirmation?: LocalSaveIntentV1, authority?: PowerRecordWriteAuthorityV1) => {
    const data = { ...input }, proof = confirmation ? structuredClone(confirmation) : undefined
    const explicitScope = frozenScope ? { ...frozenScope } : undefined
    const { powerSystem, activeWorldGroupId } = get()
    const projectId = data.projectId ?? powerSystem?.projectId
    if (projectId == null) return Promise.reject(new SfProjectCopyError("/source_13bdff4319fd59287c335e36", '力量体系缺少工作区，未保存。'))
    if (proof && Dexie.currentTransaction) return Promise.reject(new SfProjectCopyError("/source_369d77103de0a67912cd8c8c", '本机保存确认需要独立提交事务。'))
    const worldGroupId = data.worldGroupId !== undefined ? data.worldGroupId : activeWorldGroupId
    const patch = Object.fromEntries(
      (['name', 'description', 'levels', 'rules'] as const)
        .filter(field => data[field] !== undefined).map(field => [field, data[field]]),
    )
    if (!Object.keys(patch).length) return Promise.resolve()
    if (Object.values(patch).some(value => typeof value !== 'string')) return Promise.reject(new SfProjectCopyError("/source_346af3ef92972fe3ae628fd4", '力量体系字段必须是文本。'))
    const proofId = proof?.expected?.recordId
    const selectedId = data.id ?? proofId
    if (selectedId !== undefined && (typeof selectedId !== 'number' || !Number.isSafeInteger(selectedId) || selectedId < 1)) return Promise.reject(new SfProjectCopyError("/source_0dd07d8903aa9c48e283ac05", '力量规则目标记录 ID 无效。'))
    if (proof && selectedId !== proofId) return Promise.reject(new SfProjectCopyError("/source_3b9a7d4e613d07532b777122", '力量保存目标与本机凭据不一致。'))
    const request = proof ? recordTextSaveRequestV1('powerSystems', proofId!, patch, explicitScope, proof) : undefined
    if (proof && (Object.keys(data).some(key => !['id', 'projectId', 'worldGroupId', ...Object.keys(patch)].includes(key))
      || request!.identity.worldGroupId !== worldGroupId || projectId !== explicitScope?.projectId)) return Promise.reject(new SfProjectCopyError("/source_452d19d95556034d380f5d86", '力量保存分区或作用域凭据无效。'))
    const scopePromise = captureScope(projectId, explicitScope)
    return coordinatePendingEditV1({ key: `power-system:${projectId}:${worldGroupId ?? 'default'}`, persist: async () => {
      const scope = await scopePromise
      const tables = scopeTransactionTables(db.powerSystems, db.worldGroups, db.temporalFacts, ...(authority ? [db.snapshots] : []))
      const next = await db.transaction('rw', tables, () => {
        const transaction = Dexie.currentTransaction!, table = transaction.table<PowerSystem, number>('powerSystems')
        const update = db.powerSystems.update.bind(table)
        return Dexie.waitFor((async () => {
          if (authority) await authority.assertCurrent(transaction)
          if (worldGroupId != null && !await assertRecordInScope(scope, 'worldGroups', await transaction.table('worldGroups').get(worldGroupId), { owner: 'world' })) throw new SfProjectCopyError("/source_ffbcd548bded1f66cc9ef0d9", '力量体系世界组不属于当前 World。')
          const list = (await readWorkContentRevisionRowsInTransactionV1<PowerSystem>(
            transaction, scope, 'powerSystems', { owner: 'world' },
          )).filter(row => (row.worldGroupId ?? null) === worldGroupId)
          if (selectedId === undefined && list.length > 1) throw new SfProjectCopyError("/source_54c797931f6aede585d92fcc", '存在多条力量规则明细，请先明确选择目标记录。')
          const target = selectedId === undefined ? list[0] : list.find(row => row.id === selectedId)
          if (selectedId !== undefined && !target) throw new SfProjectCopyError("/source_a190d9fd57599a245102de88", '选中的力量规则已删除或不属于当前世界分区，未保存。')
          if (proof) await assertRecordTextSaveExpectedV1(target as unknown as RecordTextRowV1 | undefined, proof, transaction)
          let id: number
          if (target?.id) {
            if (await update(target.id, { ...patch, updatedAt: now() }) !== 1) throw new SfProjectCopyError("/source_8ffdc2e5c8a4e74facc7ac81", '力量体系记录已不存在，输入已保留。')
            id = target.id
          } else {
            id = await table.add(stampNewRecord(scope, 'powerSystems', {
              projectId, name: '', description: '', levels: '', rules: '', ...patch, worldGroupId, createdAt: now(), updatedAt: now(),
            }, { owner: 'world' }) as PowerSystem) as number
          }
          await refreshSettingAssertionSourceStatus({ projectId, table: 'powerSystems', recordId: id, changedFields: Object.keys(patch) }, transaction)
          const actual = await table.get(id)
          if (!actual || !await assertRecordInScope(scope, 'powerSystems', actual, { owner: 'world' })
            || !isPortableResourceUidV1(Reflect.get(actual, 'ragDocumentId'), 'power-system')
            || (target && Reflect.get(actual, 'ragDocumentId') !== Reflect.get(target, 'ragDocumentId'))
            || Object.entries(patch).some(([field, value]) => Reflect.get(actual, field) !== value)) throw new SfProjectCopyError("/source_5e380d11b1c3da4209892dae", '力量体系精确保存校验失败，输入已保留。')
          if (proof) await recordTextSaveAckV1(actual as unknown as RecordTextRowV1, proof, request!.raw)
          if (authority) await authority.record(id, transaction)
          return actual
        })())
      })
      powerSaveRevision++
      const committed = await db.powerSystems.get(next.id!)
      if (!committed || Reflect.get(committed, 'ragDocumentId') !== Reflect.get(next, 'ragDocumentId')
        || !await assertRecordInScope(scope, 'powerSystems', committed, { owner: 'world' })
        || Object.entries(patch).some(([field, value]) => Reflect.get(committed, field) !== value)) throw new SfProjectCopyError("/source_fa53ebb7792a5c3c1fa34096", '力量体系提交后内容已变化，未确认保存。')
      const ack = proof ? await recordTextSaveAckV1(committed as unknown as RecordTextRowV1, proof, request!.raw) : undefined
      const current = get()
      if ((current.activeWorldGroupId === worldGroupId || (current.activeWorldGroupId == null && current.powerSystem?.id === committed.id))
        && sameScope(current.loadedScope, scope)) set({ powerSystem: committed, powerSystems: current.powerSystems.some(row => row.id === committed.id)
          ? current.powerSystems.map(row => row.id === committed.id ? committed : row) : [...current.powerSystems, committed] })
      return ack
    } })
  },
}))
