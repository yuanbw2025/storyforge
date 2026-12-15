import { readAuthorizedWorkspace } from '../../authorization'
import type { McpReceipt, McpResult } from '../../receipts'
import { nativeMapRun, readMcpMapNode, readNativeMapCandidate, worldMapMcpPath } from '../../world-map'
import type { McpSession } from '../session'

export async function recoverMapRunReceipt(app: McpSession, row: McpReceipt): Promise<McpResult | undefined> {
  if (row.nativeRunId && row.nativeNodeId) {
    const owner = await readAuthorizedWorkspace(app.auth)
    const path = worldMapMcpPath(owner)
    if (row.name === 'storyforge_world_map_reject') {
      const { readWorldMapConfigRejectionV1 } = await import('../../../agent/run/world-map-config-durable')
      const actual = await readWorldMapConfigRejectionV1({ scope: owner.scope, worldNodeId: row.nativeNodeId,
        runId: row.nativeRunId, operationId: row.id }).catch(() => undefined)
      return actual ? { state: 'cancelled', operationId: row.id,
        result: { ...nativeMapRun(actual.snapshot), path, candidateHash: actual.candidateHash } }
        : { state: 'needs_verification', operationId: row.id, message: 'The original map rejection was not found in the native run.' }
    }
    if (row.name === 'storyforge_world_map_adopt') {
      const { readWorldMapConfigAdoptionV1 } = await import('../../../agent/run/world-map-config-durable')
      const actual = await readWorldMapConfigAdoptionV1({ scope: owner.scope, worldNodeId: row.nativeNodeId,
        runId: row.nativeRunId, operationId: row.nativeMapAdoptionOrigin ?? row.id }).catch(() => undefined)
      return actual ? { state: 'committed', operationId: row.id,
        result: { ...nativeMapRun(actual.snapshot), path, candidateHash: actual.candidate.candidateHash, receiptHash: actual.receiptHash } }
        : { state: 'needs_verification', operationId: row.id, message: 'The original map adoption receipt was not found in the native run.' }
    }
    const { readAgentRunV1 } = await import('../../../agent/run/event-store')
    const node = await readMcpMapNode(owner, row.nativeNodeId)
    const run = await readAgentRunV1(owner.scope, row.nativeRunId).catch(() => undefined)
    if (run?.projection.state === 'failed') {
      return { state: 'failed', operationId: row.id, result: { ...nativeMapRun(run), path } }
    }
    if (run?.projection.state === 'cancelled') {
      return { state: 'cancelled', operationId: row.id, result: { ...nativeMapRun(run), path } }
    }
    if (run?.projection.state === 'completed' && run.projection.terminalReceiptHash) {
      return { state: 'committed', operationId: row.id, result: { ...nativeMapRun(run), path } }
    }
    if (row.name === 'storyforge_world_map_generate') {
      const candidate = await readNativeMapCandidate(owner, node)
      if (candidate?.snapshot.run.id === row.nativeRunId) {
        return { state: 'candidate_ready', operationId: row.id, result: {
          ...nativeMapRun(candidate.snapshot), candidateHash: candidate.candidate.candidateHash, nodeId: node.id, path,
        } }
      }
    }
  }
}
