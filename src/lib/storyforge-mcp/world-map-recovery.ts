import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import {
  applyWorldMapConfigRecoveryV1, readWorldMapConfigRecoveryReceiptV1, type WorldMapConfigCandidateV1,
} from '../agent/run/world-map-config-durable'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { indicateMapChanged } from '../world-map/update-events'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, type McpAuthorization } from './authorization'
import { mapMcpRevision, readMcpMapNode, readMcpMapRecovery, worldMapMcpPath } from './world-map'

type Owner = WorkspaceOwnershipResolution
type Input = McpToolArguments['storyforge_world_map_recover']
export type McpWorldMapRecoveryReview = {
  nodeName: string
  worldGroupId: number | null
  runId: number
  action: Input['change']['action']
  mapRevision: string
}

function changed() {
  return new McpActionError('conflict', new ProjectCopyText('/source_1cfc830b32e22bc74551bf00', 'The native map run or its target changed. Read its current recovery status again.'))
}

export async function prepareMcpWorldMapRecovery(owner: Owner, input: Input): Promise<McpWorldMapRecoveryReview> {
  const node = await readMcpMapNode(owner, input.worldNodeId)
  const current = await readMcpMapRecovery(owner, node)
  const { action } = input.change
  const candidateHash = current?.action === 'restore-candidate' ? current.candidateHash : undefined
  if (!current || current.runId !== input.runId || current.expectedLastSequence !== input.expectedLastSequence
    || current.action !== action || input.change.action === 'restore-candidate' && candidateHash !== input.change.candidateHash) {
    throw changed()
  }
  return { nodeName: node.name, worldGroupId: node.worldGroupId ?? null, runId: input.runId, action, mapRevision: mapMcpRevision(node) }
}

function result(owner: Owner, input: Input, candidate: WorldMapConfigCandidateV1 | null) {
  const original = { runId: input.runId, nodeId: input.worldNodeId, path: worldMapMcpPath(owner),
    lastSequence: input.expectedLastSequence + 1, terminalReceiptHash: null }
  return candidate ? { state: 'candidate_ready' as const, result: { ...original, state: 'awaiting_confirmation',
      candidateHash: candidate.candidateHash, contextManifestHash: candidate.contextManifestHash, mapConfigHash: candidate.mapConfigHash } }
    : { state: 'cancelled' as const, result: { ...original, state: 'cancelled' } }
}

export async function executeMcpWorldMapRecovery(owner: Owner, auth: McpAuthorization, input: Input,
  approved: McpWorldMapRecoveryReview, operationId: string) {
  const confirmed = await prepareMcpWorldMapRecovery(owner, input)
  if (confirmed.mapRevision !== approved.mapRevision || confirmed.worldGroupId !== approved.worldGroupId) throw changed()
  const { candidate } = await applyWorldMapConfigRecoveryV1({
    ...input, scope: owner.scope, worldGroupId: approved.worldGroupId, operationId,
    async assertMayCommit(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      const node = await readMcpMapNode(owner, input.worldNodeId)
      if (mapMcpRevision(node) !== approved.mapRevision || (node.worldGroupId ?? null) !== approved.worldGroupId) throw changed()
    },
  })
  indicateMapChanged(owner.scope.projectId)
  return result(owner, input, candidate)
}

export async function recoverMcpWorldMapRecovery(owner: Owner, input: Input, worldGroupId: number | null, operationId: string) {
  worldMapMcpPath(owner)
  const saved = await readWorldMapConfigRecoveryReceiptV1({ ...input, scope: owner.scope, worldGroupId, operationId })
  return saved && result(owner, input, saved.candidate)
}
