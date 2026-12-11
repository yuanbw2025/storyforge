import { db } from '../db/schema'
import type { Transaction } from 'dexie'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import type { AgentRunSnapshotV1 } from '../agent/run/event-store'
import { workPath } from '../home/catalog'
import { worldModulePath } from '../../components/world-engine/navigation'
import type { WorldNode } from '../types'
import { effectiveNovelProfile } from '../workspace/work-kind'
import { assertRecordInScope, readOwnedRows, readWorkContentRevisionRowsInTransactionV1 } from '../workspace/scope'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { mcpUnavailable, McpActionError } from './authorization'

import type { SavedWorldNode as Node } from '../world-map/authoring-commands'

function assertMapProduct(owner: WorkspaceOwnershipResolution) {
  if (owner.project.workspacePurpose !== 'world-engine'
    && (owner.work.kind !== 'novel' || effectiveNovelProfile(owner.work) !== 'long')) throw mcpUnavailable()
}

export function worldMapMcpPath(owner: WorkspaceOwnershipResolution, module: 'world-map' | 'geography' = 'world-map') {
  assertMapProduct(owner)
  return owner.project.workspacePurpose === 'world-engine'
    ? worldModulePath(owner.scope.projectId, module)
    : workPath(owner, module)
}

export async function readMcpMapNode(owner: WorkspaceOwnershipResolution, worldNodeId: number): Promise<Node> {
  assertMapProduct(owner)
  const node = await db.worldNodes.get(worldNodeId)
  if (!node?.id || !await assertRecordInScope(owner.scope, 'worldNodes', node, { owner: 'world' })) throw mcpUnavailable()
  if (!owner.project.enableMultiWorld && node.worldGroupId != null) throw mcpUnavailable()
  return node as Node
}

export function mapMcpRevision(node: Node) {
  return hashCanonicalValueInTransactionV1({ id: node.id, name: node.name, updatedAt: node.updatedAt, config: node.mapConfigJSON ?? null })
}

export async function ensureMapRevision(node: Node, expected: string) {
  if (await mapMcpRevision(node) !== expected) {
    throw new McpActionError('conflict', 'The saved map changed. Read it again before making this request.')
  }
}

export function nativeMapRun(snapshot: AgentRunSnapshotV1) {
  return {
    runId: snapshot.run.id, state: snapshot.projection.state,
    terminalReceiptHash: snapshot.projection.terminalReceiptHash ?? null,
  }
}

export async function readNativeMapCandidate(owner: WorkspaceOwnershipResolution, node: Node) {
  const { readPendingWorldMapConfigCandidateV1 } = await import('../agent/run/world-map-config-durable')
  return readPendingWorldMapConfigCandidateV1({
    scope: owner.scope, worldGroupId: node.worldGroupId ?? null, worldNodeId: node.id, repairCheckpoint: false,
  })
}

export async function readMcpMapTree(owner: WorkspaceOwnershipResolution, transaction?: Transaction) {
  assertMapProduct(owner)
  const projectTable = transaction?.table(db.projects.name) ?? db.projects
  const [project, rows] = await Promise.all([
    projectTable.get(owner.scope.projectId),
    transaction ? readWorkContentRevisionRowsInTransactionV1<WorldNode>(transaction, owner.scope, 'worldNodes', { owner: 'world' })
      : readOwnedRows<WorldNode>(owner.scope, 'worldNodes', { owner: 'world' }),
  ])
  if (!project) throw mcpUnavailable()
  const all = rows.filter((node): node is Node => node.id != null).sort((left, right) => left.id - right.id)
  const enabled = !!project.enableMultiWorld
  const visible = all.filter(node => enabled || node.worldGroupId == null)
  const treeRevision = hashCanonicalValueInTransactionV1({ worldId: owner.scope.worldId, enabled,
    nodes: visible.map(({ id, parentId, name, sortOrder, worldGroupId, updatedAt }) =>
      ({ id, parentId, name, sortOrder, worldGroupId: worldGroupId ?? null, updatedAt })) })
  return { all, visible, enabled, treeRevision }
}

export async function readMcpMap(owner: WorkspaceOwnershipResolution, input: { worldNodeId?: number; afterNodeId?: number }) {
  const path = worldMapMcpPath(owner)
  if (input.worldNodeId != null) {
    const node = await readMcpMapNode(owner, input.worldNodeId)
    const pending = await readNativeMapCandidate(owner, node)
    return {
      path, nodeId: node.id, name: node.name, groupId: node.worldGroupId ?? null,
      hasSavedMap: Boolean(node.mapConfigJSON), revision: await mapMcpRevision(node),
      candidate: pending ? {
        ...nativeMapRun(pending.snapshot), candidateHash: pending.candidate.candidateHash,
        contextManifestHash: pending.candidate.contextManifestHash, mapConfigHash: pending.candidate.mapConfigHash,
      } : null,
    }
  }
  const tree = await readMcpMapTree(owner)
  const remaining = tree.visible.filter(node => node.id > (input.afterNodeId ?? 0))
  const page = remaining.slice(0, 40)
  return {
    path, treeRevision: tree.treeRevision,
    nodes: page.map(node => ({ id: node.id, parentId: node.parentId, name: node.name, sortOrder: node.sortOrder,
      groupId: node.worldGroupId ?? null, hasSavedMap: Boolean(node.mapConfigJSON) })),
    nextAfterNodeId: remaining.length > page.length ? page[page.length - 1]?.id : null,
  }
}
