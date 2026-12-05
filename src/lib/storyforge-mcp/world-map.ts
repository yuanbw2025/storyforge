import { db } from '../db/schema'
import { hashCanonicalValue } from '../agent/run/hash'
import type { AgentRunSnapshotV1 } from '../agent/run/event-store'
import { workPath } from '../home/catalog'
import { worldModulePath } from '../../components/world-engine/navigation'
import type { WorldNode } from '../types'
import { effectiveNovelProfile } from '../workspace/work-kind'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { mcpUnavailable, McpActionError } from './authorization'

type Node = WorldNode & { id: number }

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
  return hashCanonicalValue({ id: node.id, name: node.name, updatedAt: node.updatedAt, config: node.mapConfigJSON ?? null })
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
  const nodes = await readOwnedRows<WorldNode>(owner.scope, 'worldNodes', { owner: 'world' })
  const visible = nodes.filter((node): node is Node => node.id != null && node.id > (input.afterNodeId ?? 0)
    && (owner.project.enableMultiWorld || node.worldGroupId == null)).sort((a, b) => a.id - b.id)
  const page = visible.slice(0, 40)
  return {
    path,
    nodes: page.map(node => ({ id: node.id, name: node.name, groupId: node.worldGroupId ?? null, hasSavedMap: Boolean(node.mapConfigJSON) })),
    nextAfterNodeId: visible.length > page.length ? page[page.length - 1]?.id : null,
  }
}
