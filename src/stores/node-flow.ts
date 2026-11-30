import { create } from 'zustand'
import { getLang, type LangCode } from '../i18n'
import { newBlankNodeFlowTextV1, assertNewNodeFlowTextV1, editNodeFlowTextV1 } from '../i18n/node-flow-text'
import { messageCatalogSourceHash } from '../i18n/catalog-source-contract.mjs'
import { parseNodeFlowSystemTextV1, type NodeFlowSystemTextV1 } from '../lib/node-authoring/flow-text-contract'
import { assertCurrentProductEntryV1 } from '../lib/product/product-catalog'
import { db } from '../lib/db/schema'
import type { NodeFlow, NodeRunRecord } from '../lib/types'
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
  stampNewRecord,
  type WorkspaceScopeLike,
} from '../lib/workspace/scope'

interface NodeFlowStore {
  projectId: number | null
  workId: number | null
  flows: NodeFlow[]
  runs: NodeRunRecord[]
  loading: boolean
  load(scope: WorkspaceScopeLike): Promise<void>
  createFlow(projectId: number, worldGroupId: number | null, options?: { name?: string; description?: string; graph?: AuthoringNodeGraph; locale?: LangCode; systemTextV1?: NodeFlowSystemTextV1 }): Promise<number>
  saveFlow(flow: NodeFlow): Promise<number>
  removeFlow(flowId: number): Promise<void>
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

  createFlow: async (projectId, worldGroupId, options) => {
    assertCurrentProductEntryV1('authoring.nodes')
    options = options == null ? options : structuredClone(options)
    const blank = options?.name == null ? newBlankNodeFlowTextV1(options?.locale ?? getLang()) : undefined
    const text = { name: options?.name ?? blank!.name, description: options?.description ?? '',
      ...(blank || options?.systemTextV1 ? { systemTextV1: { ...blank?.systemTextV1, ...options?.systemTextV1 } as NodeFlowSystemTextV1 } : {}) }
    assertNewNodeFlowTextV1(text)
    const scope = await resolveScopeLike(projectId)
    const now = Date.now()
    const row = stampNewRecord(scope, 'nodeFlows', {
      projectId,
      worldGroupId,
      ...text,
      graphJson: JSON.stringify(options?.graph ?? emptyAuthoringGraph()),
      createdAt: now,
      updatedAt: now,
    } as NodeFlow, { owner: 'work' }) as NodeFlow
    assertCurrentProductEntryV1('authoring.nodes')
    const id = await db.nodeFlows.add(row) as number
    await get().load(scope)
    return id
  },

  saveFlow: async flow => {
    assertCurrentProductEntryV1('authoring.nodes')
    flow = structuredClone(flow)
    if (flow.systemTextV1) {
      const source = parseNodeFlowSystemTextV1(flow.systemTextV1)
      for (const field of ['name', 'description'] as const) if (source[field]
        && source[field].valueHash !== messageCatalogSourceHash(flow[field])) flow = editNodeFlowTextV1(flow, field, flow[field])
    }
    // 草稿阶段允许缺少连线、必需输入或暂时存在循环；运行前会进行完整图校验。
    // 这里只验证 JSON 外壳，避免作者尚未完成的节点图无法被持久化。
    parseAuthoringGraph(flow.graphJson)
    const scope = await resolveScopeLike(flow.projectId)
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
    const id = await db.nodeFlows.put(row) as number
    if (get().projectId === scope.projectId && get().workId === scope.workId) await get().load(scope)
    return id
  },

  removeFlow: async flowId => {
    const existingRecord = await db.nodeFlows.get(flowId)
    if (!existingRecord) return
    const scope = await resolveScopeLike(existingRecord.projectId)
    const flow = await db.nodeFlows.get(flowId)
    if (!flow || !await assertRecordInScope(scope, 'nodeFlows', flow, { owner: 'work' })) return
    await db.transaction('rw', transactionTablesForReferenceCascade('nodeFlows'), async () => {
      const current = await db.nodeFlows.get(flowId)
      if (!current || !await assertRecordInScope(scope, 'nodeFlows', current, { owner: 'work' })) return
      await cascadeRegisteredReferences('nodeFlows', flowId)
      await db.nodeFlows.delete(flowId)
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
