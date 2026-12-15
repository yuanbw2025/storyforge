import { getProjectCopy } from '../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
/**
 * 世界节点（世界树）store
 * 支持多世界/多位面的树形管理
 *
 * Phase 25.4：世界树隶属于世界组（WorldGroup）。
 * - 单世界模式（worldGroupId=null）：加载项目全部节点，行为同旧逻辑
 * - 多世界模式：节点按 worldGroupId 隔离，每个世界组有自己的世界树
 */

import { create } from 'zustand'
import { db } from '../lib/db/schema'
import type { WorldNode, WorldPortal } from '../lib/types'
import { parseWorldPortals, stringifyWorldPortals } from '../lib/utils/world-portals'
import { applyWorldNodeChange } from '../lib/world-map/authoring-commands'
import {
  assertRecordInScope,
  readOwnedRows,
  resolveReadScopeLike,
  resolveScopeLike,
  stampNewRecord,
  type WorkspaceScopeLike,
} from '../lib/workspace/scope'

/** 树形节点（带 children） */
export interface WorldTreeNode extends WorldNode {
  children: WorldTreeNode[]
}

/** 防止 StrictMode 双调用产生两个根世界的互斥锁（key = projectId:worldGroupId） */
const _ensureRootLocks = new Map<string, Promise<void>>()

interface WorldNodeStore {
  /** 当前作用域内的世界节点（平铺） */
  nodes: WorldNode[]
  /** 当前选中的世界 ID */
  activeWorldId: number | null
  /** 当前世界组作用域（null = 单世界 / 未指定） */
  activeWorldGroupId: number | null
  /** 是否加载中 */
  loading: boolean

  /** 加载某世界组（或全项目）的世界节点 */
  loadNodes: (scope: WorkspaceScopeLike, worldGroupId?: number | null) => Promise<void>
  /** 选中某个世界 */
  setActiveWorld: (id: number | null) => void
  /** 新建世界节点 */
  createNode: (data: Omit<WorldNode, 'id' | 'createdAt' | 'updatedAt'>) => Promise<number>
  /** 更新世界节点 */
  updateNode: (id: number, patch: Partial<WorldNode>) => Promise<void>
  /** 删除世界节点（及所有子节点） */
  deleteNode: (id: number) => Promise<void>
  /** 移动世界节点（更改父节点） */
  moveNode: (id: number, newParentId: number | null) => Promise<void>
  /** 添加传送门 */
  addPortal: (worldId: number, portal: WorldPortal) => Promise<void>
  /** 删除传送门 */
  removePortal: (worldId: number, targetWorldId: number) => Promise<void>
  /** 构建树形结构 */
  getTree: () => WorldTreeNode[]
  /** 确保该世界组（或项目）至少有一个根世界 */
  ensureRootWorld: (scope: WorkspaceScopeLike, worldGroupId?: number | null) => Promise<void>
}

export const useWorldNodeStore = create<WorldNodeStore>((set, get) => ({
  nodes: [],
  activeWorldId: null,
  activeWorldGroupId: null,
  loading: false,

  loadNodes: async (scopeInput, worldGroupId: number | null = null) => {
    set({ loading: true, activeWorldGroupId: worldGroupId })
    const scope = await resolveReadScopeLike(scopeInput)
    const all = (await readOwnedRows<WorldNode>(scope, 'worldNodes', { owner: 'world' }))
      .sort((left, right) => left.sortOrder - right.sortOrder)
    // 多世界模式只取本世界组的节点；单世界取全部
    const nodes = worldGroupId == null
      ? all
      : all.filter(n => n.worldGroupId === worldGroupId)
    set({ nodes, loading: false })

    // 如果没有选中的世界，或选中的世界已不在当前作用域内，自动选第一个根世界
    const { activeWorldId } = get()
    if (!activeWorldId || !nodes.find(n => n.id === activeWorldId)) {
      const root = nodes.find(n => n.parentId === null)
      set({ activeWorldId: root?.id ?? null })
    }
  },

  setActiveWorld: (id) => set({ activeWorldId: id }),

  createNode: async (data) => {
    const scope = await resolveScopeLike(data.projectId)
    const worldGroupId = data.worldGroupId === undefined ? get().activeWorldGroupId : data.worldGroupId
    const result = await applyWorldNodeChange(scope, { kind: 'create', data: { ...data, worldGroupId } })
    if (!result) throw new SfProjectCopyError("/source_22c74df2b27011216adeddcc", '[WorldNode] 无法创建世界节点')
    await get().loadNodes(scope, get().activeWorldGroupId)
    return result.nodeId
  },

  updateNode: async (id, patch) => {
    const existingNode = await db.worldNodes.get(id)
    if (!existingNode) return
    const scope = await resolveScopeLike(existingNode.projectId)
    const result = await applyWorldNodeChange(scope, { kind: 'update', id, patch })
    if (result) await get().loadNodes(scope, get().activeWorldGroupId)
  },

  deleteNode: async (id) => {
    const existingNode = await db.worldNodes.get(id)
    if (!existingNode) return
    const scope = await resolveScopeLike(existingNode.projectId)
    const result = await applyWorldNodeChange(scope, { kind: 'delete', id })
    if (result) await get().loadNodes(scope, get().activeWorldGroupId)
  },

  moveNode: async (id, newParentId) => {
    await get().updateNode(id, { parentId: newParentId })
  },

  addPortal: async (worldId, portal) => {
    const existingRecord = await db.worldNodes.get(worldId)
    if (!existingRecord) return
    const scope = await resolveScopeLike(existingRecord.projectId)
    const [node, target] = await Promise.all([
      db.worldNodes.get(worldId),
      db.worldNodes.get(portal.targetWorldId),
    ])
    if (!node || !target
      || !await assertRecordInScope(scope, 'worldNodes', node, { owner: 'world' })
      || !await assertRecordInScope(scope, 'worldNodes', target, { owner: 'world' })) return
    const portals = parseWorldPortals(node.portalsJSON)
    portals.push(portal)
    await db.worldNodes.update(worldId, {
      portalsJSON: stringifyWorldPortals(portals),
      updatedAt: Date.now(),
    })
    await get().loadNodes(scope, get().activeWorldGroupId)
  },

  removePortal: async (worldId, targetWorldId) => {
    const existingRecord = await db.worldNodes.get(worldId)
    if (!existingRecord) return
    const scope = await resolveScopeLike(existingRecord.projectId)
    const node = await db.worldNodes.get(worldId)
    if (!node || !await assertRecordInScope(scope, 'worldNodes', node, { owner: 'world' })) return
    const portals = parseWorldPortals(node.portalsJSON)
    const filtered = portals.filter(p => p.targetWorldId !== targetWorldId)
    await db.worldNodes.update(worldId, {
      portalsJSON: stringifyWorldPortals(filtered),
      updatedAt: Date.now(),
    })
    await get().loadNodes(scope, get().activeWorldGroupId)
  },

  getTree: () => {
    const { nodes } = get()
    const map = new Map<number, WorldTreeNode>()
    const roots: WorldTreeNode[] = []

    // 先创建所有树节点
    for (const n of nodes) {
      map.set(n.id!, { ...n, children: [] })
    }

    // 组装树
    for (const n of nodes) {
      const treeNode = map.get(n.id!)!
      if (n.parentId == null) {
        roots.push(treeNode)
      } else {
        const parent = map.get(n.parentId)
        if (parent) {
          parent.children.push(treeNode)
        } else {
          roots.push(treeNode) // 父节点不存在（或在别的世界组），当作根
        }
      }
    }

    return roots
  },

  ensureRootWorld: async (scopeInput, worldGroupId: number | null = null) => {
    const copy = getProjectCopy()
    const scope = await resolveScopeLike(scopeInput)
    // 互斥锁：防止 React StrictMode 下两次 useEffect 同时执行导致双根世界
    // key 含 worldGroupId，避免不同世界组互相阻塞
    const lockKey = `${scope.worldId}:${worldGroupId ?? 'none'}`
    const existing = _ensureRootLocks.get(lockKey)
    if (existing) { await existing; return }

    const task = (async () => {
      try {
        const all = await readOwnedRows<WorldNode>(scope, 'worldNodes', { owner: 'world' })
        const scoped = worldGroupId == null
          ? all
          : all.filter(n => n.worldGroupId === worldGroupId)
        if (scoped.length > 0) return

        // 创建默认根世界（多世界模式下盖章所属世界组）
        const now = Date.now()
        const root = stampNewRecord(scope, 'worldNodes', {
          projectId: scope.projectId,
          parentId: null,
          name: copy.text('/source_7c6b6e9124bfc132929988bf'),
          description: copy.text('/source_fc2677dbcf1174f0856e7375'),
          sortOrder: 0,
          icon: '🌍',
          worldGroupId,
          createdAt: now,
          updatedAt: now,
        } as WorldNode, { owner: 'world' }) as WorldNode
        const id = await db.worldNodes.add(root)
        set({
          nodes: [{ ...root, id }],
          activeWorldId: id,
          activeWorldGroupId: worldGroupId,
        })
      } finally {
        _ensureRootLocks.delete(lockKey)
      }
    })()

    _ensureRootLocks.set(lockKey, task)
    await task
  },
}))
