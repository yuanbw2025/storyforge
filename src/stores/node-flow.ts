import { create } from 'zustand'
import Dexie, { type Table, type Transaction } from 'dexie'
import { assertCurrentProductEntryV1 } from '../lib/product/product-catalog'
import { db } from '../lib/db/schema'
import type { NodeFlow, NodeRunRecord, WorkspaceScope } from '../lib/types'
import { parseAuthoringGraph } from '../lib/node-authoring/graph-codec'
import { emptyAuthoringGraph, safeAuthoringGraphJson } from '../lib/node-authoring/contracts'
import type { AuthoringNodeGraph } from '../lib/node-authoring/contracts'
import { transactionTablesForReferenceCascade } from '../lib/registry/lifecycle'
import { cascadeRegisteredReferences } from '../lib/workspace/lifecycle'
import {
  assertRecordInScope,
  readOwnedRows,
  resolveReadScopeLike,
  resolveScopeLike,
  scopeTransactionTables,
  stampNewRecord,
  type WorkspaceScopeLike,
} from '../lib/workspace/scope'

export interface NodeFlowWriteAuthority {
  scope: WorkspaceScope
  tables?: Table[]
  assertCurrent: (transaction: Transaction) => Promise<void>
  record: (row: NodeFlow, transaction: Transaction) => Promise<void>
}

interface NodeFlowStore {
  projectId: number | null
  workId: number | null
  flows: NodeFlow[]
  runs: NodeRunRecord[]
  loading: boolean
  load(scope: WorkspaceScopeLike): Promise<void>
  createFlow(projectId: number, worldGroupId: number | null, options?: { name?: string; description?: string; graph?: AuthoringNodeGraph }, authority?: NodeFlowWriteAuthority): Promise<number>
  saveFlow(flow: NodeFlow, authority?: NodeFlowWriteAuthority): Promise<number>
  removeFlow(flowId: number, authority?: NodeFlowWriteAuthority): Promise<void>
  loadRuns(scope: WorkspaceScopeLike, flowId?: number): Promise<void>
}

let loadGeneration = 0
let runsGeneration = 0

export const useNodeFlowStore = create<NodeFlowStore>((set, get) => ({
  projectId: null,
  workId: null,
  flows: [],
  runs: [],
  loading: false,

  load: async scopeInput => {
    const generation = ++loadGeneration
    set({ loading: true })
    try {
      const scope = await resolveReadScopeLike(scopeInput)
      const flows = await readOwnedRows<NodeFlow>(scope, 'nodeFlows', { owner: 'work' })
      flows.sort((left, right) => right.updatedAt - left.updatedAt)
      if (generation === loadGeneration) set({ projectId: scope.projectId, workId: scope.workId ?? null, flows, loading: false })
    } finally {
      if (generation === loadGeneration) set({ loading: false })
    }
  },

  createFlow: async (projectId, worldGroupId, options, authority) => {
    assertCurrentProductEntryV1('authoring.nodes')
    options = options == null ? options : structuredClone(options)
    const scope = await resolveScopeLike(authority?.scope ?? projectId)
    const now = Date.now()
    const row = stampNewRecord(scope, 'nodeFlows', {
      projectId,
      worldGroupId,
      name: options?.name ?? '未命名节点图',
      description: options?.description ?? '',
      graphJson: JSON.stringify(options?.graph ?? emptyAuthoringGraph()),
      createdAt: now,
      updatedAt: now,
    } as NodeFlow, { owner: 'work' }) as NodeFlow
    assertCurrentProductEntryV1('authoring.nodes')
    const id = authority ? await db.transaction('rw', scopeTransactionTables(db.nodeFlows, db.worldGroups, db.snapshots, ...(authority.tables ?? [])), async transaction => {
      await resolveScopeLike(scope)
      await authority.assertCurrent(transaction)
      const inserted = await db.nodeFlows.add(row) as number
      const actual = await db.nodeFlows.get(inserted)
      if (!actual || !await assertRecordInScope(scope, 'nodeFlows', actual, { owner: 'work' })) throw Error('原生节点图未能回读。')
      await Dexie.Promise.resolve(authority.record(actual, transaction))
      return inserted
    }) : await db.nodeFlows.add(row) as number
    await get().load(scope)
    return id
  },

  saveFlow: async (flow, authority) => {
    assertCurrentProductEntryV1('authoring.nodes')
    flow = structuredClone(flow)
    // 草稿阶段允许缺少连线、必需输入或暂时存在循环；运行前会进行完整图校验。
    // 这里只验证 JSON 外壳，避免作者尚未完成的节点图无法被持久化。
    parseAuthoringGraph(flow.graphJson)
    const scope = await resolveScopeLike(authority?.scope ?? flow.projectId)
    if (flow.id != null) {
      const current = await db.nodeFlows.get(flow.id)
      if (!current || !await assertRecordInScope(scope, 'nodeFlows', current, { owner: 'work' })) {
        throw new Error('节点图不存在或不属于当前作品')
      }
    }
    const now = Date.now()
    const row = stampNewRecord(scope, 'nodeFlows', {
      ...flow,
      graphJson: safeAuthoringGraphJson(flow.graphJson),
      updatedAt: now,
    }, { owner: 'work' })
    assertCurrentProductEntryV1('authoring.nodes')
    const id = authority ? await db.transaction('rw', scopeTransactionTables(db.nodeFlows, db.worldGroups, db.snapshots, ...(authority.tables ?? [])), async transaction => {
      await resolveScopeLike(scope)
      await authority.assertCurrent(transaction)
      if (flow.id === undefined) throw Error('已授权的节点图保存需要原生记录 ID。')
      const saved = await db.nodeFlows.put(row) as number
      const actual = await db.nodeFlows.get(saved)
      if (!actual || !await assertRecordInScope(scope, 'nodeFlows', actual, { owner: 'work' })) throw Error('原生节点图变更未能回读。')
      await Dexie.Promise.resolve(authority.record(actual, transaction))
      return saved
    }) : await db.nodeFlows.put(row) as number
    if (get().projectId === scope.projectId && get().workId === scope.workId) await get().load(scope)
    return id
  },

  removeFlow: async (flowId, authority) => {
    const existingRecord = await db.nodeFlows.get(flowId)
    if (!existingRecord) return
    const scope = await resolveScopeLike(authority?.scope ?? existingRecord.projectId)
    const flow = await db.nodeFlows.get(flowId)
    if (!flow || !await assertRecordInScope(scope, 'nodeFlows', flow, { owner: 'work' })) return
    const nativeTables = transactionTablesForReferenceCascade('nodeFlows')
    const tables = authority ? scopeTransactionTables(...nativeTables, db.snapshots, ...(authority.tables ?? [])) : nativeTables
    await db.transaction('rw', tables, async transaction => {
      await authority?.assertCurrent(transaction)
      const current = await db.nodeFlows.get(flowId)
      if (!current || !await assertRecordInScope(scope, 'nodeFlows', current, { owner: 'work' })) return
      await cascadeRegisteredReferences('nodeFlows', flowId)
      await db.nodeFlows.delete(flowId)
      if (authority) {
        if (await db.nodeFlows.get(flowId)) throw new Error('删除后仍可读到原节点图。')
        await Dexie.Promise.resolve(authority.record(current, transaction))
      }
    })
    await get().load(scope)
  },

  loadRuns: async (scopeInput, flowId) => {
    const generation = ++runsGeneration
    const scope = await resolveReadScopeLike(scopeInput)
    const rows = (await readOwnedRows<NodeRunRecord>(scope, 'nodeRuns', { owner: 'work' }))
      .filter(row => flowId == null || row.flowId === flowId)
    rows.sort((left, right) => right.startedAt - left.startedAt)
    if (generation === runsGeneration) set({ runs: rows })
  },
}))
