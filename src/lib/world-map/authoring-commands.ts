import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { Table, Transaction } from 'dexie'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import type { WorldNode, WorkspaceScope } from '../types'
import { parseWorldPortals, stringifyWorldPortals } from '../utils/world-portals'
import { assertWorkContentRevisionRowInTransactionV1, readWorkContentRevisionRowsInTransactionV1, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import type { MapGenConfig } from './engine'

export type SavedWorldNode = WorldNode & { id: number }
export type WorldMapConfigurationChange = { action: 'regenerate' } | { action: 'scale'; kmPerPixel: number }

export type WorldNodeChange =
  | { kind: 'create'; data: Omit<WorldNode, 'id' | 'createdAt' | 'updatedAt'> }
  | { kind: 'update'; id: number; patch: Partial<WorldNode> }
  | { kind: 'config'; id: number; change: WorldMapConfigurationChange }
  | { kind: 'delete'; id: number }

type WorldNodeChangeResult = { nodeId: number; deletedNodeIds: number[]; updatedPortalNodeIds: number[] }
type WorldNodeWriteAuthority = {
  tables: Table[]
  assertCurrent: (transaction: Transaction) => Promise<void>
  recordAfter: (result: WorldNodeChangeResult, transaction: Transaction) => Promise<void>
}

export function planWorldNodeRemoval(nodes: readonly SavedWorldNode[], node: SavedWorldNode) {
  const children = new Map<number, SavedWorldNode[]>()
  for (const child of nodes) {
    if (child.parentId == null) continue
    const siblings = children.get(child.parentId) ?? []
    siblings.push(child)
    children.set(child.parentId, siblings)
  }
  const subtree = new Map<number, SavedWorldNode>()
  const pending = [node]
  while (pending.length) {
    const next = pending.pop()!
    if (subtree.has(next.id)) continue
    subtree.set(next.id, next)
    pending.push(...(children.get(next.id) ?? []))
  }
  const portals = nodes.flatMap(source => {
    if (subtree.has(source.id)) return []
    const previous = parseWorldPortals(source.portalsJSON)
    const remaining = previous.filter(portal => !subtree.has(portal.targetWorldId))
    return remaining.length === previous.length ? [] : [{ source, portalsJSON: stringifyWorldPortals(remaining) }]
  })
  return { subtree: [...subtree.values()], portals }
}

export function worldMapRevision(node: SavedWorldNode): string {
  return hashCanonicalValueInTransactionV1({
    id: node.id, name: node.name, worldGroupId: node.worldGroupId ?? null, updatedAt: node.updatedAt, config: node.mapConfigJSON ?? null,
  })
}

export function readWorldMapConfiguration(node: WorldNode): MapGenConfig | undefined {
  if (!node.mapConfigJSON) return undefined
  try {
    const config = JSON.parse(node.mapConfigJSON)
    if (config && typeof config === 'object' && !Array.isArray(config)) return config
  } catch { /* A legacy malformed configuration is treated as an unsaved map. */ }
  return undefined
}

export async function applyWorldNodeChange(scope: WorkspaceScope, change: WorldNodeChange, authority?: WorldNodeWriteAuthority) {
  return db.transaction('rw', scopeTransactionTables(db.worldNodes, ...(authority?.tables ?? [])), async transaction => {
    const table = transaction.table<WorldNode, number>(db.worldNodes.name)
    const ownedNode = async (id: number) => {
      const row = await table.get(id)
      if (row?.id != null && await assertWorkContentRevisionRowInTransactionV1(transaction, scope, 'worldNodes', row, { owner: 'world' })) {
        return row as SavedWorldNode
      }
      return undefined
    }
    const now = Date.now()
    const result: WorldNodeChangeResult = { nodeId: 0, deletedNodeIds: [], updatedPortalNodeIds: [] }
    await authority?.assertCurrent(transaction)
    if (change.kind === 'create') {
      if (change.data.parentId != null && !await ownedNode(change.data.parentId)) {
        throw new SfProjectCopyError("/source_a0e5e5be38ee3122fe7db978", '[WorldNode] 父节点不属于当前 World')
      }
      result.nodeId = await table.add(stampNewRecord(scope, 'worldNodes', {
        ...change.data, createdAt: now, updatedAt: now,
      }, { owner: 'world' }))
    } else {
      const node = await ownedNode(change.id)
      if (!node) return undefined
      result.nodeId = node.id
      if (change.kind === 'delete') {
        const rows = await readWorkContentRevisionRowsInTransactionV1<WorldNode>(transaction, scope, 'worldNodes', { owner: 'world' })
        const plan = planWorldNodeRemoval(rows.filter((row): row is SavedWorldNode => row.id != null), node)
        for (const { source, portalsJSON } of plan.portals) {
          await table.update(source.id, { portalsJSON, updatedAt: now })
          result.updatedPortalNodeIds.push(source.id)
        }
        result.deletedNodeIds = plan.subtree.map(item => item.id)
        await table.bulkDelete(result.deletedNodeIds)
      } else {
        let patch: Partial<WorldNode>
        if (change.kind === 'config') {
          const config = readWorldMapConfiguration(node)
          patch = { mapConfigJSON: JSON.stringify({ ...config, ...(change.change.action === 'regenerate'
            ? { seed: crypto.randomUUID() } : { kmPerPixel: change.change.kmPerPixel }) }) }
        } else {
          patch = change.patch
          if (patch.parentId != null && !await ownedNode(patch.parentId)) return undefined
        }
        await table.update(node.id, { ...patch, updatedAt: now })
      }
    }
    await authority?.recordAfter(result, transaction)
    return result
  })
}
