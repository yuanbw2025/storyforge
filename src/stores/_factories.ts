import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { HistoryGuardErrorV1 } from '../lib/history/guard-errors'
/**
 * Store 工厂集合
 * ------------------------------------------------------------
 * 抽出"项目级单例 store"的公共样板 —— 即每个 project 对应
 * 一条记录的 Dexie 表所对应的 store（geography / history /
 * itemSystem / creativeRules 等）。
 *
 * 调用方仍然使用 `create` 返回的 hook，API 与原手写 store 100%
 * 一致：`{ [key]: T | null, loading, loadAll(projectId), save(data) }`。
 */

import { create } from 'zustand'
import Dexie, { type Table, type Transaction, type UpdateSpec } from 'dexie'
import type { CreativeRules, History, WorkspaceScope, WorldOwnerScope } from '../lib/types'
import {
  copyHistoryAuthorOriginV1, copyHistoryAuthorSelectionV1, copyHistoryTextPatchV1,
  historyAuthorRecordV1, HISTORY_TEXT_DEFAULTS_V1,
  type HistoryAuthorOriginV1, type HistoryAuthorPartitionV1, type HistoryAuthorSelectionV1, type HistoryTextPatchV1,
} from '../lib/types/history'
import { db } from '../lib/db/schema'
import { assertRecordInScope, getTableSpec, readOwnedRows, readOwnedRowsInTransactionV1, readWorkContentRevisionRowsInTransactionV1, resolveScopeLike, scopeTransactionTables, stampNewRecord, type WorkspaceScopeLike } from '../lib/workspace/scope'
import { resolveHistoryWorkAuthorScopeV1, resolveWorldAuthoringOwnershipV1 } from '../lib/workspace/ownership'
import { coordinatePendingEditV1 } from '../lib/authoring/pending-edit-coordinator'
import type { LocalSaveAckV1, LocalSaveIntentV1 } from '../lib/authoring/local-save-evidence'
import { assertCreativeRuleSaveExpectedV1, creativeRuleSaveRequestV1, creativeRuleTextWitnessV1, creativeRuleProofValueV1,
  assertCreativeRulesFormExpectedV1, assertCreativeRulesFormWrittenV1, creativeRulesFormFieldsV1, type CreativeRulesFormSaveV1 } from '../lib/authoring/creative-rules-local-save-evidence'

import { assertGeographyFormExpectedV1, assertGeographyFormWrittenV1, geographyFormRequestV1, readGeographyFormV1, type GeographyFormRecordV1, type GeographyFormSaveV1 } from '../lib/authoring/geography-local-save-evidence'

import { assertHistoryTextSaveExpectedV1, historyTextSaveAckV1, historyTextSaveRequestV1 } from '../lib/authoring/history-local-save-evidence'

const now = () => Date.now()

/** 项目级单例记录的最小形状 */
interface ProjectScopedRecord {
  id?: number
  projectId: number
  createdAt: number
  updatedAt: number
}

/**
 * `db` 实例里所有"值为 Dexie Table"的键，用来约束 table 参数
 * 必须是数据库里真实存在的表。
 */
type DbTableKey = {
  [K in keyof typeof db]: (typeof db)[K] extends Table<infer _U, any> ? K : never
}[keyof typeof db]

/**
 * 单例 store 的公共状态 & 动作
 * - `K` 是暴露给 UI 的字段名（例如 `'geography'`）
 * - `T` 是记录类型（例如 `Geography`）
 */
interface SingletonSave<T> {
  (data: Partial<T>, scope?: WorkspaceScopeLike): Promise<void>
  (data: Partial<T>, scope: WorkspaceScope, confirmation: LocalSaveIntentV1): Promise<LocalSaveAckV1>
  (data: Partial<T>, scope: WorkspaceScope, confirmation: GeographyFormSaveV1): Promise<T>
  (data: Partial<T>, scope: WorkspaceScope, confirmation: CreativeRulesFormSaveV1): Promise<T>
}
export type ProjectSingletonStore<K extends string, T extends ProjectScopedRecord> = {
  loading: boolean
  loadError: string | null
  loadErrorCause?: Error | null
  loadedScope: WorkspaceScope | null
  /** 当前加载的世界组（null = 单世界 / 未指定，Phase 25.4） */
  activeWorldGroupId: number | null
  loadAll: (scope: WorkspaceScopeLike, worldGroupId?: number | null) => Promise<void>
  save: SingletonSave<T>
} & { [P in K]: T | null }

type HistoryAuthorSaveInputV1 = { origin: HistoryAuthorOriginV1; selection: HistoryAuthorPartitionV1; patch: HistoryTextPatchV1 }
interface HistoryAuthorSaveV1 {
  (input: HistoryAuthorSaveInputV1): Promise<void>
  (input: HistoryAuthorSaveInputV1 & { confirmation: LocalSaveIntentV1 }): Promise<LocalSaveAckV1>
}
export interface HistoryAuthorSingletonStateV1 {
  loadedHistoryAuthorOrigin: HistoryAuthorOriginV1 | null
  loadedHistoryAuthorSelection: HistoryAuthorSelectionV1 | null
  historyLoadFailureV1: { origin: HistoryAuthorOriginV1; selection: HistoryAuthorSelectionV1; cause: unknown } | null
  loadForHistoryAuthorV1: (input: { origin: HistoryAuthorOriginV1; selection: HistoryAuthorSelectionV1 }) => Promise<void>
  saveForHistoryAuthorV1: HistoryAuthorSaveV1
}

interface FactoryOptions<K extends string, T extends ProjectScopedRecord, HistoryAuthoring extends boolean> {
  /** Dexie 表名，例如 `'geographies'` */
  table: DbTableKey
  /** 暴露到 store state 的字段名，例如 `'geography'` */
  key: K
  /** 新建记录时用到的默认字段（不含 id/projectId/createdAt/updatedAt） */
  defaults: Omit<T, 'id' | 'projectId' | 'createdAt' | 'updatedAt'>
  /** Only the history singleton opts in; existing factory callers keep their API. */
  historyAuthoring?: HistoryAuthoring
}

function historyRootTransactionV1(): Transaction | undefined {
  let transaction = Dexie.currentTransaction
  while (transaction?.parent) transaction = transaction.parent
  return transaction?.db === db && transaction.mode === 'readwrite' && transaction.active ? transaction : undefined
}

function historyRootCompletionV1(root: Transaction): Promise<void> {
  const completion = new Dexie.Promise<void>((resolve, reject) => {
    root.on('complete', resolve)
    root.on('abort', () => reject(root.idbtrans.error ?? new HistoryGuardErrorV1('transactionRolledBack')))
  })
  void completion.catch(() => undefined)
  return completion
}

function assertHistoryTransactionV1(transaction: Transaction, native: IDBTransaction, tables: readonly Table[], write = false): void {
  let root = transaction
  while (root.parent) root = root.parent
  if (transaction.db !== db || !transaction.active || !native || transaction.idbtrans !== native
    || root.db !== db || !root.active || root.idbtrans !== native || (write && transaction.mode !== 'readwrite')
    || tables.some(table => !transaction.storeNames.includes(table.name) || !native.objectStoreNames.contains(table.name))) {
    throw new HistoryGuardErrorV1('transactionInvalid')
  }
  const current = Dexie.currentTransaction
  if (current && (current.db !== db || current.idbtrans !== native)) throw new HistoryGuardErrorV1('transactionChanged')
}

function sameHistoryOriginV1(left: HistoryAuthorOriginV1, right: HistoryAuthorOriginV1): boolean {
  return left.kind === right.kind && left.scope.projectId === right.scope.projectId && left.scope.worldId === right.scope.worldId
    && (left.kind !== 'work' || right.kind === 'work' && left.scope.workId === right.scope.workId)
}

function sameHistorySelectionV1(left: HistoryAuthorSelectionV1, right: HistoryAuthorSelectionV1): boolean {
  return left.kind === right.kind && (left.kind === 'all' || right.kind === 'partition' && left.worldGroupId === right.worldGroupId)
}

/**
 * 创建"一个项目对应一条记录"的 Zustand store。
 *
 * 行为语义与原 4 个手写 store 保持一致：
 * - `loadAll(projectId)`：按 projectId 取唯一一条记录，写入 state
 * - `save(data)`：
 *    - 已有记录 → `update(id, { ...data, updatedAt })`
 *    - 没记录但传了 `projectId` → 用 defaults + data `add(...)`，拿回 id 回填 state
 */
export function createProjectSingletonStore<K extends string, T extends ProjectScopedRecord, HistoryAuthoring extends boolean = false>(
  options: FactoryOptions<K, T, HistoryAuthoring>,
) {
  const { table, key, defaults } = options
  const historyAuthoring = options.historyAuthoring === true
  if (historyAuthoring && (table !== 'histories' || key !== 'history')) throw new HistoryGuardErrorV1('singletonOnly')
  // 必要的强转：TS 无法从字符串 key 静态推导出 `db[table]` 的元素类型，
  // 但运行时 Dexie 会保证 table 里存的是 T。调用方在 `table` 字段上受
  // `DbTableKey` 约束，不会传错表名；记录类型交给返回类型控制。
  const getTable = () => (db as unknown as Record<string, Table<T, number>>)[table]

  type State = ProjectSingletonStore<K, T> & (HistoryAuthoring extends true ? HistoryAuthorSingletonStateV1 : unknown)

  return create<State>((set, get) => {
    let loadRequest = 0
    let loadingScope: WorkspaceScope | null = null
    let historyView: { request: number; origin: HistoryAuthorOriginV1; selection: HistoryAuthorSelectionV1 } | null = null
    const historyAdmissions = new Map<number, Promise<void>>()
    // Reserve registration order at API invocation, before a legacy numeric
    // scope can finish resolving. A slot waits only for target registration,
    // never for its write/parent commit. Keep the legacy pending lookup slot
    // separate: a named call must not acknowledge its unresolved Work failure.
    const admitHistoryWrite = (projectId: number, register: () => Promise<{ write: Promise<void> }>) => {
      const previous = historyAdmissions.get(projectId) ?? Promise.resolve()
      const admitted = Dexie.Promise.resolve(previous).catch(() => undefined).then(register)
      const tail = admitted.then(() => undefined, () => undefined)
      historyAdmissions.set(projectId, tail)
      void tail.then(() => { if (historyAdmissions.get(projectId) === tail) historyAdmissions.delete(projectId) })
      return admitted
    }
    const sameScope = (left: WorkspaceScope | null, right: WorkspaceScope) =>
      left?.projectId === right.projectId && left.worldId === right.worldId && left.workId === right.workId
    const initialState = {
      [key]: null,
      loading: false,
      loadError: null,
      loadedScope: null,
      activeWorldGroupId: null,
      ...(historyAuthoring ? { loadedHistoryAuthorOrigin: null, loadedHistoryAuthorSelection: null } : {}),
    } as unknown as State

    const authorTables = (origin: HistoryAuthorOriginV1): Table[] => [
      db.projects, db.worlds, db.worldGroups, db.histories, ...(origin.kind === 'work' ? [db.works] : []),
    ]
    const resolveAuthor = (origin: HistoryAuthorOriginV1, transaction: Transaction): Promise<WorldOwnerScope> => {
      if (origin.kind === 'world') return resolveWorldAuthoringOwnershipV1(origin.scope, transaction).then(result => result.scope)
      return resolveHistoryWorkAuthorScopeV1(origin.scope, transaction)
    }
    const readAuthorPartition = (origin: HistoryAuthorOriginV1, selection: HistoryAuthorSelectionV1, transaction: Transaction): Promise<{ scope: WorldOwnerScope; record: History | null }> => {
      const native = transaction.idbtrans
      const check = () => assertHistoryTransactionV1(transaction, native, authorTables(origin))
      check()
      return resolveAuthor(origin, transaction).then(scope => {
        check()
        if (selection.kind === 'all') return { scope, record: null }
        const groupId = selection.worldGroupId
        const group = groupId == null ? Dexie.Promise.resolve(true)
          : readOwnedRowsInTransactionV1<{ id?: number }>(transaction, scope, 'worldGroups', { owner: 'world' })
            .then(groups => groups.some(row => row.id === groupId))
        return group.then(valid => {
          check()
          if (!valid) throw new HistoryGuardErrorV1('singletonGroupOutsideWorld')
          return readOwnedRowsInTransactionV1<History>(transaction, scope, 'histories', { owner: 'world' }).then(rows => {
            check()
            const matches = rows.filter(row => (row.worldGroupId ?? null) === groupId)
            if (matches.length > 1) throw new HistoryGuardErrorV1('singletonNotUnique')
            return { scope, record: matches[0] ?? null }
          })
        })
      })
    }
    const readCommittedAuthor = (origin: HistoryAuthorOriginV1, selection: HistoryAuthorSelectionV1) =>
      db.transaction('r', authorTables(origin), () => {
        const transaction = Dexie.currentTransaction
        if (!transaction) throw new HistoryGuardErrorV1('readTransactionMissing')
        // Every helper returns the Dexie chain; no native async bridge can let
        // the original native transaction finish between owner and row reads.
        return readAuthorPartition(origin, selection, transaction).then(result => result.record)
      })
    const ownsAuthorView = (request: number, origin: HistoryAuthorOriginV1, selection: HistoryAuthorSelectionV1) =>
      request === loadRequest && historyView?.request === request
      && sameHistoryOriginV1(historyView.origin, origin) && sameHistorySelectionV1(historyView.selection, selection)
    const publishAuthor = (request: number, origin: HistoryAuthorOriginV1, selection: HistoryAuthorSelectionV1, record: History | null) => {
      if (!ownsAuthorView(request, origin, selection)) return
      set({
        [key]: record, loading: false, loadError: null, historyLoadFailureV1: null,
        loadedScope: origin.kind === 'work' ? { ...origin.scope } : null,
        activeWorldGroupId: selection.kind === 'partition' ? selection.worldGroupId : null,
        loadedHistoryAuthorOrigin: copyHistoryAuthorOriginV1(origin),
        loadedHistoryAuthorSelection: copyHistoryAuthorSelectionV1(selection),
      } as unknown as Partial<State>)
    }
    const failAuthorLoad = (request: number, error: unknown) => {
      if (request === loadRequest) set({ loading: false, loadedScope: null,
        loadedHistoryAuthorOrigin: null, loadError: error instanceof Error ? error.message : String(error),
        historyLoadFailureV1: historyView?.request === request ? { origin: copyHistoryAuthorOriginV1(historyView.origin),
          selection: copyHistoryAuthorSelectionV1(historyView.selection), cause: error } : null } as unknown as Partial<State>)
    }
    const authorActions: HistoryAuthorSingletonStateV1 = {
      loadedHistoryAuthorOrigin: null,
      loadedHistoryAuthorSelection: null,
      historyLoadFailureV1: null,
      loadForHistoryAuthorV1: input => {
        try {
          historyAuthorRecordV1(input, ['origin', 'selection'], { key: 'read' })
          const origin = copyHistoryAuthorOriginV1(input.origin)
          const selection = copyHistoryAuthorSelectionV1(input.selection)
          const prior = historyView
          const preserve = prior && sameHistoryOriginV1(prior.origin, origin) && sameHistorySelectionV1(prior.selection, selection)
          const request = ++loadRequest
          historyView = { request, origin, selection }
          set({ loading: true, loadError: null, historyLoadFailureV1: null, loadedScope: null, loadedHistoryAuthorOrigin: null,
            loadedHistoryAuthorSelection: copyHistoryAuthorSelectionV1(selection), ...(!preserve ? { [key]: null } : {}) } as unknown as Partial<State>)
          const root = historyRootTransactionV1()
          const completion = root ? historyRootCompletionV1(root) : null
          return readCommittedAuthor(origin, selection).then(record => {
            if (completion) {
              void completion.then(() => Dexie.ignoreTransaction(() => readCommittedAuthor(origin, selection))).then(committed => {
                publishAuthor(request, origin, selection, committed)
              }).catch(error => failAuthorLoad(request, error))
            } else publishAuthor(request, origin, selection, record)
          }).catch(error => { failAuthorLoad(request, error); throw error })
        } catch (error) { return Dexie.Promise.reject(error) }
      },
      saveForHistoryAuthorV1: ((input: HistoryAuthorSaveInputV1 & { confirmation?: LocalSaveIntentV1 }) => {
        try {
          historyAuthorRecordV1(input, ['origin', 'selection', 'patch', 'confirmation'], { key: 'save' })
          const origin = copyHistoryAuthorOriginV1(input.origin)
          const selection = copyHistoryAuthorSelectionV1(input.selection)
          if (selection.kind !== 'partition') throw new HistoryGuardErrorV1('overviewReadOnly')
          const patch = copyHistoryTextPatchV1(input.patch)
          const confirmation = input.confirmation ? structuredClone(input.confirmation) : undefined
          const proof = confirmation ? historyTextSaveRequestV1(patch, confirmation) : undefined
          if (proof && (proof.identity.table !== 'histories' || origin.kind !== 'work'
            || proof.identity.projectId !== origin.scope.projectId || proof.identity.worldId !== origin.scope.worldId
            || proof.identity.workId !== origin.scope.workId || proof.identity.worldGroupId !== selection.worldGroupId))
            throw new HistoryGuardErrorV1('singletonProofInvalid')
          const tables = authorTables(origin)
          const ambient = Dexie.currentTransaction
          if (ambient && (ambient.db !== db || ambient.mode !== 'readwrite' || !ambient.active
            || tables.some(table => !ambient.storeNames.includes(table.name)))) throw new HistoryGuardErrorV1('writeTransactionIncomplete')
          if (proof && ambient) throw new HistoryGuardErrorV1('singletonCommitIndependent')
          const native = ambient?.idbtrans
          const root = historyRootTransactionV1()
          const completion = root ? historyRootCompletionV1(root) : null
          const request = loadRequest
          const targetKey = `project-singleton:histories:${origin.scope.projectId}:${origin.scope.worldId}:${selection.worldGroupId ?? 'default'}`
          const persist = () => {
            // A captured caller transaction must not turn into a detached write.
            if (ambient && native) assertHistoryTransactionV1(ambient, native, tables, true)
            const write = (transaction: Transaction) => {
              const originalNative = transaction.idbtrans
              const check = () => assertHistoryTransactionV1(transaction, originalNative, tables, true)
              check()
              return readAuthorPartition(origin, selection, transaction).then(({ scope, record: current }) => {
                check()
                const history = transaction.table<History, number>(getTableSpec('histories').table.name)
                const validate = confirmation ? Dexie.waitFor(assertHistoryTextSaveExpectedV1(current, confirmation, transaction)) : Dexie.Promise.resolve()
                return validate.then(() => {
                  check()
                  const ts = now()
                  const written = current?.id != null
                    ? history.update(current.id, { ...patch, updatedAt: ts }).then(count => {
                      check(); if (!count) throw new HistoryGuardErrorV1('singletonMissing'); return current.id!
                    })
                    : history.add(stampNewRecord(scope, 'histories', {
                      ...HISTORY_TEXT_DEFAULTS_V1, ...patch, projectId: scope.projectId, worldGroupId: selection.worldGroupId,
                      createdAt: ts, updatedAt: ts,
                    }, { owner: 'world' }))
                  return written.then(id => {
                    check()
                    if (!confirmation || !proof) return
                    return history.get(id).then(row => Dexie.waitFor(historyTextSaveAckV1(row, confirmation, proof.raw))).then(() => { check() })
                  })
                })
              })
            }
            if (ambient) return write(ambient)
            return db.transaction('rw', tables, () => {
              const transaction = Dexie.currentTransaction
              if (!transaction) throw new HistoryGuardErrorV1('writeTransactionMissing')
              return write(transaction)
            })
          }
          // Serialize the formal target across both APIs. A separate fieldset
          // identity keeps another field's success from acknowledging failed text.
          const admitted = admitHistoryWrite(origin.scope.projectId, () => Dexie.Promise.resolve({
            write: coordinatePendingEditV1({ key: targetKey, persist }),
          }))
          const written = admitted.then(slot => slot.write)
          let ack: LocalSaveAckV1 | undefined, publishRequest = request
          const committed = written.then(() => completion ?? Dexie.Promise.resolve()).then(() => {
            if (proof && historyView && sameHistoryOriginV1(historyView.origin, origin) && sameHistorySelectionV1(historyView.selection, selection)) {
              publishRequest = ++loadRequest
              historyView = { request: publishRequest, origin, selection }
            }
          })
            .then(() => Dexie.ignoreTransaction(() => readCommittedAuthor(origin, selection))).then(async record => {
              if (confirmation && proof) ack = await historyTextSaveAckV1(record, confirmation, proof.raw)
              publishAuthor(publishRequest, origin, selection, record)
            })
          void committed.catch(() => undefined)
          const pending = coordinatePendingEditV1({ key: `history-author-fields:${targetKey}:${Object.keys(patch).sort().join('+')}`, persist: () => committed })
          // Parent code must be able to continue and commit/abort. Its completion
          // remains registered with the pending-edit barrier independently.
          return root ? written : pending.then(() => ack)
        } catch (error) { return Dexie.Promise.reject(error) }
      }) as HistoryAuthorSaveV1,
    }

    return {
      ...initialState,

      loadAll: async (scopeInput: WorkspaceScopeLike, worldGroupId: number | null = null) => {
        const request = ++loadRequest
        loadingScope = null
        historyView = null
        set({ loading: true, loadError: null, loadErrorCause: null, ...(historyAuthoring ? { historyLoadFailureV1: null } : {}), loadedScope: null, activeWorldGroupId: worldGroupId,
          ...(historyAuthoring ? { loadedHistoryAuthorOrigin: null, loadedHistoryAuthorSelection: null } : {}) } as Partial<State> as State)
        try {
          const scope = await resolveScopeLike(scopeInput)
          if (request === loadRequest) loadingScope = scope
          const owner = getTableSpec(String(table)).domainOwner?.defaultOwner
          const scopedRows = await readOwnedRows<T>(scope, String(table), {
            owner: owner === 'world' || owner === 'work' ? owner : undefined,
          })
          // Retain the existing single-world first-row selection contract.
          const record = worldGroupId == null ? scopedRows[0]
            : scopedRows.find(r => (r as { worldGroupId?: number | null }).worldGroupId === worldGroupId)
          if (request === loadRequest) set({ [key]: record ?? null, loadedScope: scope } as unknown as Partial<State> as State)
        } catch (cause) {
          if (request === loadRequest) set({ loadError: cause instanceof Error ? cause.message : String(cause), loadErrorCause: cause instanceof Error ? cause : null } as Partial<State> as State)
          throw cause
        } finally {
          if (request === loadRequest) { loadingScope = null; set({ loading: false } as Partial<State> as State) }
        }
      },

      save: (async (input: Partial<T>, targetScope?: WorkspaceScopeLike, confirmation?: LocalSaveIntentV1 | GeographyFormSaveV1 | CreativeRulesFormSaveV1) => {
        const data = confirmation ? structuredClone(input) : { ...input }
        const geographyProof = confirmation?.kind === 'geography-form-save-v1'
          ? { ...confirmation, expected: structuredClone(confirmation.expected) } : undefined
        const geographyAuthority = geographyProof?.authority
        const rulesForm = confirmation?.kind === 'creative-rules-form-v1' ? { ...confirmation, expected: structuredClone(confirmation.expected) } : undefined
        const proof = confirmation?.kind === 'natural-field-local-save-v1' ? structuredClone(confirmation) : undefined
        const confirmed = Boolean(proof || geographyProof || rulesForm)
        if (geographyProof && (table !== 'geographies' || typeof targetScope !== 'object')) throw new SfProjectCopyError("/source_a90ab61274eb59ae9b1b9c33", '地理保存凭据无效。')
        if ((proof || rulesForm) && (table !== 'creativeRules' || typeof targetScope !== 'object')) throw new SfProjectCopyError("/source_e9cdec0054fc07e7dc46d712", '本机保存字段或作用域凭据无效。')
        if (confirmed && Dexie.currentTransaction) throw new SfProjectCopyError("/source_369d77103de0a67912cd8c8c", '本机保存确认需要独立提交事务。')
        const proofRequest = proof ? creativeRuleSaveRequestV1(data as Record<string, unknown>, targetScope as WorkspaceScope, proof) : undefined
        const geographyFields = geographyProof ? geographyFormRequestV1(data as Record<string, unknown>, targetScope as WorkspaceScope) : undefined
        const rulesFormFields = rulesForm ? creativeRulesFormFieldsV1(data as Record<string, unknown>, targetScope as WorkspaceScope) : undefined
        let completedForm: T | undefined
        let completedAck: LocalSaveAckV1 | undefined
        const state = get()
        const memoryCurrent = (state as unknown as Record<string, T | null>)[key]
        const spec = getTableSpec(String(table))
        const suppliedGroup = (data as { worldGroupId?: number | null }).worldGroupId
        const groupId = spec.worldScoped ? (suppliedGroup !== undefined ? suppliedGroup : state.activeWorldGroupId) : null
        const pendingProjectId = data.projectId ?? (memoryCurrent as { projectId?: number } | null)?.projectId
        if (pendingProjectId == null) throw new SfProjectCopyError("/source_ccfed8b9a032ba583c7a4fe2", '单例保存缺少工作区')
        // Start scope resolution before queue admission, never after a later owner switch.
        const scopeInput = typeof targetScope === 'object' ? { ...targetScope } : targetScope ?? pendingProjectId
        const scopePromise = resolveScopeLike(scopeInput)
        void scopePromise.catch(() => undefined)
        const request = loadRequest
        const owner = spec.domainOwner?.defaultOwner
        const ownerField = owner === 'world' ? 'worldId' : owner === 'work' ? 'workId' : 'projectId'
        const writeForOwner = (target: WorkspaceScope) => coordinatePendingEditV1({
          key: `project-singleton:${String(table)}:${pendingProjectId}:${target[ownerField]}:${groupId ?? 'default'}`,
          persist: async () => {
            const projectId = pendingProjectId
            const scope = await scopePromise
            if (scope.projectId !== projectId) throw new SfProjectCopyError("/source_66212800af47b319e2ba6dec", '单例保存目标与工作区作用域不一致')
            if (groupId != null && !await assertRecordInScope(scope, 'worldGroups', await db.worldGroups.get(groupId), { owner: 'world' })) {
              throw new SfProjectCopyError("/source_90d3cada4e8dd8a437c1f3b4", '单例保存世界组不属于指定作用域')
            }
            const publish = (record: T) => {
              const current = get()
              if (confirmed && historyView === null
                && (current.activeWorldGroupId === groupId || (current.activeWorldGroupId == null && memoryCurrent?.id === record.id)) && (sameScope(current.loadedScope, scope) || sameScope(loadingScope, scope))) {
                // A fresh committed record supersedes any older same-owner read.
                loadRequest++; loadingScope = null
                set({ [key]: record, loadedScope: scope, loading: false, loadError: null } as unknown as Partial<State> as State)
                return
              }
              if (request === loadRequest && historyView === null && !current.loading && sameScope(current.loadedScope, scope)
                && (current.activeWorldGroupId === groupId
                  || (current.activeWorldGroupId == null && memoryCurrent?.id === record.id))) {
                set({ [key]: record } as unknown as Partial<State> as State)
              }
            }
            const write = async (transaction?: Transaction): Promise<T | undefined> => {
              const writeTable = transaction ? transaction.table<T, number>(String(table)) : getTable()
              // 缓存只能供界面展示；每次写入都从指定 owner 作用域定位真实单例。
              // Admit the registered reader in the root transaction's zone,
              // before native awaits; subsequent I/O uses its captured table.
              const reading = rulesForm && transaction
                ? readWorkContentRevisionRowsInTransactionV1<T>(transaction, scope, 'creativeRules', { owner: 'work' })
                : readOwnedRows<T>(scope, String(table), { owner: owner === 'world' || owner === 'work' ? owner : undefined })
              void reading.catch(() => undefined)
              if (confirmed) await resolveHistoryWorkAuthorScopeV1(scope, transaction)
              const all = await reading
              const current = (groupId == null && !geographyAuthority
                ? (all.find(r => ((r as { worldGroupId?: number | null }).worldGroupId ?? null) === null) ?? all[0])
                : all.find(r => ((r as { worldGroupId?: number | null }).worldGroupId ?? null) === groupId)) ?? null
              if (geographyProof) {
                if (all.filter(row => ((row as { worldGroupId?: number | null }).worldGroupId ?? null) === groupId).length > 1) throw new SfProjectCopyError("/source_79b8e2dee30bfcc45f8803fc", '地理分区记录不唯一。')
                await assertGeographyFormExpectedV1(current as unknown as GeographyFormRecordV1 | null, scope, groupId, geographyProof, geographyFields!, transaction!)
                if (!current && (data as Record<string, unknown>).overview === '' && !geographyFields!.includes('locations')) throw new SfProjectCopyError("/source_6e267076dae8ad347f239785", '尚未填写：空字段未创建记录，不能确认已保存。')
              }
              if (proof) {
                if (all.length > 1) throw new SfProjectCopyError("/source_662e0628233e7b7ecf9ac885", '创作规则记录不唯一，已保留草稿。')
                await assertCreativeRuleSaveExpectedV1((current ?? undefined) as unknown as CreativeRules | undefined, scope, proof, transaction!)
                if (!current && proofRequest!.raw === '') throw new SfProjectCopyError("/source_6e267076dae8ad347f239785", '尚未填写：空字段未创建记录，不能确认已保存。')
              }
              if (rulesForm) {
                if (all.length > 1) throw new SfProjectCopyError('/source_669bcb1a671918525639d186', '创作规则记录不唯一，已保留输入。')
                await assertCreativeRulesFormExpectedV1(scope, data as Record<string, unknown>, current as unknown as CreativeRules | null, rulesForm, transaction!)
              }
              if (data.id != null && data.id !== current?.id) {
                throw new SfProjectCopyError("/source_31bfa231a066e0b4535472f2", '单例保存记录不属于指定作用域')
              }
              if (ownerField !== 'projectId') {
                const supplied = (data as Record<string, unknown>)[ownerField]
                if (supplied != null && supplied !== scope[ownerField]) {
                  throw new SfProjectCopyError("/source_e355802b7372474530276b75", '单例保存不能更改数据 owner')
                }
              }

              if (current?.id) {
                const ts = now()
                const update = transaction ? getTable().update.bind(writeTable) : getTable().update.bind(getTable())
                const written = await update(
                  current.id,
                  { ...data, updatedAt: ts } as UpdateSpec<T>,
                )
                if (!written) throw new SfProjectCopyError("/source_b42e6145435c74b8e72a379a", '单例保存目标已不存在，请重新读取')
                return confirmed ? await writeTable.get(current.id) : { ...current, ...data, updatedAt: ts }
              }

              if (data.projectId) {
                const ts = now()
                const toInsert = stampNewRecord(scope, String(table), {
                  ...(defaults as object),
                  projectId: data.projectId,
                  // 多世界模式下盖章当前世界组（单世界时为 null，不影响）
                  ...(groupId != null ? { worldGroupId: groupId } : {}),
                  createdAt: ts,
                  updatedAt: ts,
                  ...data,
                } as T, {
                  owner: owner === 'world' ? 'world' : 'work',
                })
                const id = (await writeTable.add(toInsert)) as number
                return confirmed ? await writeTable.get(id) : { ...toInsert, id }
              }
            }
            const written = rulesForm ? await db.transaction('rw', scopeTransactionTables(getTable(), db.references, db.snapshots), async transaction => {
              const record = await write(transaction)
              const saved = assertCreativeRulesFormWrittenV1(record as unknown as CreativeRules | undefined, scope, data as Record<string, unknown>, rulesFormFields!, rulesForm.expected)
              await rulesForm.authority.record(saved, rulesFormFields!, transaction)
              return record
            }) : geographyAuthority ? await db.transaction('rw', scopeTransactionTables(getTable(), db.worldGroups, db.snapshots), async transaction => {
              await Dexie.Promise.resolve(geographyAuthority.assertMayCommit(transaction))
              const record = await Dexie.Promise.resolve(write(transaction))
              const saved = assertGeographyFormWrittenV1(record as unknown as GeographyFormRecordV1 | undefined, scope, groupId, geographyProof!.expected, data as Record<string, unknown>, geographyFields!)
              await Dexie.Promise.resolve(geographyAuthority.record(saved, transaction))
              return record
            }) : confirmed ? await db.transaction('rw', scopeTransactionTables(getTable()), () => Dexie.waitFor(write(Dexie.currentTransaction!).then(record => {
              if (geographyProof) {
                assertGeographyFormWrittenV1(record as unknown as GeographyFormRecordV1 | undefined, scope, groupId, geographyProof.expected, data as Record<string, unknown>, geographyFields!)
                return record
              }
              if (!record || creativeRuleProofValueV1(proofRequest!.field, (record as unknown as Record<string, unknown>)[proofRequest!.field]) !== proofRequest!.raw) throw new SfProjectCopyError("/source_4c699ed1f1e7315b804d5bc2", '事务内精确保存校验失败。')
              return creativeRuleTextWitnessV1(record as unknown as CreativeRules, scope, proofRequest!.field, 'committed-write').then(() => record)
            }))) : await write()
            if (!written) return
            if (geographyProof) {
              const row = await readGeographyFormV1(scope, groupId)
              const committed = assertGeographyFormWrittenV1(row ?? undefined, scope, groupId, geographyProof.expected, data as Record<string, unknown>, geographyFields!)
              if (committed.id !== written.id || committed.ragDocumentId !== (written as unknown as GeographyFormRecordV1).ragDocumentId) throw new SfProjectCopyError("/source_b812a1b7a7957bb4554d69aa", '地理提交后记录身份已变化。')
              completedForm = committed as unknown as T
              publish(completedForm)
            } else if (proof) {
              await resolveScopeLike(scope)
              const rows = await readOwnedRows<CreativeRules>(scope, 'creativeRules', { owner: 'work' }), row = rows[0]
              if (rows.length !== 1 || row.id !== written.id || row.ragDocumentId !== (written as unknown as CreativeRules).ragDocumentId
                || creativeRuleProofValueV1(proofRequest!.field, row[proofRequest!.field]) !== proofRequest!.raw) throw new SfProjectCopyError("/source_664c3baf579ad9ae2b8851e8", '提交后字段已变化，未确认保存；已保留草稿。')
              completedAck = { kind: 'natural-field-local-save-ack-v1', session: proof.session, generation: proof.generation,
                witness: await creativeRuleTextWitnessV1(row, scope, proofRequest!.field, 'committed-write') }
              publish(row as unknown as T)
            } else {
              publish(written)
              if (rulesForm) completedForm = written
            }
          },
        })
        // Admit in call order even when a numeric project must first read its active pointers.
        // The lookup slot only awaits registration. Actual write failures belong to the owner slot.
        const register = async () => ({ write: writeForOwner(typeof scopeInput === 'number' ? await scopePromise : scopeInput) })
        const historyAdmission = historyAuthoring ? admitHistoryWrite(pendingProjectId, register) : null
        const admitted = await coordinatePendingEditV1({
          key: `project-singleton-lookup:${String(table)}:${pendingProjectId}`,
          persist: () => historyAdmission ?? register(),
        })
        await admitted.write
        return geographyProof || rulesForm ? completedForm : completedAck
      }) as SingletonSave<T>,
      ...(historyAuthoring ? authorActions : {}),
    } as State
  })
}
