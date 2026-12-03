import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { adoptAuthoringCandidate, fieldProducerNodeV1, readAuthoringRunCandidate, reviseAuthoringCandidate, type NodeCandidateWriteAuthority } from '../node-authoring/executor'
import { parseAuthoringGraph } from '../node-authoring/graph-codec'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { readMcpNodeRun, type NodeFlowReview } from './node-flows'

type Owner = WorkspaceOwnershipResolution
type Get = McpToolArguments['storyforge_node_candidate_get']
type Read = McpToolArguments['storyforge_node_candidate_read']
type Revise = McpToolArguments['storyforge_node_candidate_revise']
type Decide = McpToolArguments['storyforge_node_candidate_decide']

export async function getMcpNodeCandidate(owner: Owner, input: Get) {
  const { flow, row } = await readMcpNodeRun(owner, input)
  const node = parseAuthoringGraph(row.graphSnapshotJson ?? flow.graphJson).nodes.find(node => node.id === input.nodeId)
  const candidate = readAuthoringRunCandidate(row, input.nodeId)
  if (!node || !candidate) throw mcpUnavailable()
  const candidateHash = await hashCanonicalValue(candidate)
  const summary = { flowId: input.flowId, runId: input.runId, nodeId: node.id, title: node.title,
    candidateHash, expectedRevision: input.expectedRevision, status: candidate.status, selectedVariantIndex: candidate.selectedVariantIndex ?? 0,
    variantCount: candidate.variants?.length ?? 0, canonReceipt: candidate.canonReceipt ?? null, fieldProducer: fieldProducerNodeV1(node) }
  return { flow, row, node, candidate, summary }
}

export async function readMcpNodeCandidate(owner: Owner, input: Read) {
  const current = await getMcpNodeCandidate(owner, input)
  if (input.candidateHash !== current.summary.candidateHash) throw new McpActionError('conflict', 'Read the current native node candidate revision.')
  return current
}

export async function previewMcpNodeCandidateChange(owner: Owner, input: Revise | Decide) {
  const current = await readMcpNodeCandidate(owner, input)
  const { candidate, row, node } = current
  if (!current.summary.fieldProducer || row.status === 'running' || candidate.status === 'rejected' || candidate.status === 'adopted') {
    throw new McpActionError('conflict', 'Select an unfinished native field candidate.')
  }
  const action: 'adopt' | 'reject' | 'revise' = 'decision' in input ? input.decision : 'revise'
  let proposedDraft: string | undefined
  if (!('decision' in input)) {
    if (input.variantIndex !== undefined && candidate.variants?.[input.variantIndex] === undefined) throw mcpUnavailable()
    proposedDraft = input.draft ?? (input.variantIndex === undefined ? undefined : candidate.variants?.[input.variantIndex])
    if (proposedDraft === undefined) throw new McpActionError('invalid_input', 'Submit the edited draft or choose a saved variant.')
    if (proposedDraft === candidate.output && (input.variantIndex ?? candidate.selectedVariantIndex ?? 0) === (candidate.selectedVariantIndex ?? 0)) {
      throw new McpActionError('invalid_input', 'The proposed draft matches the current candidate.')
    }
  }
  if (action === 'adopt' && candidate.status === 'blocked' && !candidate.authorEditedAfterArtifact) {
    throw new McpActionError('conflict', 'Repair the blocked native candidate before adoption.')
  }
  const review: NodeFlowReview = { label: node.title, action, draft: candidate.output, proposedDraft }
  return { current, action, review, approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, flow: current.flow }) }
}

export async function recoverMcpNodeCandidateChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const changed = proof?.receipt.nodeCandidateChange
  if (!proof || !changed) return undefined
  return { state: changed.action === 'reject' ? 'cancelled' as const : 'committed' as const,
    result: { ...changed, expectedRevision: proof.receipt.postStateHash, snapshotId: proof.snapshotId } }
}

export async function applyMcpNodeCandidateChange(owner: Owner, auth: McpAuthorization, input: Revise | Decide, operationId: string, approvalHash: string) {
  const preview = await previewMcpNodeCandidateChange(owner, input)
  const conflict = () => new McpActionError('conflict', 'The original node graph or candidate changed after review.')
  if (preview.approvalHash !== approvalHash) throw conflict()
  const { scope } = owner
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, '处理节点候选前', 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const authority: NodeCandidateWriteAuthority = {
    assertCurrent: async () => {
      await assertCommitAuthority()
      const [flow, run] = await Promise.all([db.nodeFlows.get(input.flowId), db.nodeRuns.get(input.runId)])
      if (!flow || !run || run.flowId !== flow.id) throw conflict()
      const revision = await Dexie.waitFor(hashCanonicalValue(run))
      if (await Dexie.waitFor(hashCanonicalValue({ revision, flow })) !== approvalHash) throw conflict()
    },
    record: async saved => {
      const actual = readAuthoringRunCandidate(saved, input.nodeId)
      if (!actual || (preview.action === 'adopt' && (actual.status !== 'adopted' || !actual.canonReceipt))
        || (preview.action === 'reject' && actual.status !== 'rejected')
        || (preview.action === 'revise' && actual.output !== preview.review.proposedDraft)
        || ('variantIndex' in input && input.variantIndex !== undefined && actual.selectedVariantIndex !== input.variantIndex)) {
        throw Error('The original native candidate change could not be verified.')
      }
      const candidateHash = await Dexie.waitFor(hashCanonicalValue(actual))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: preview.action === 'adopt' ? 2 : 1,
        changeCount: 1, postStateHash: await Dexie.waitFor(hashCanonicalValue(saved)), nodeCandidateChange: {
          flowId: input.flowId, runId: input.runId, nodeId: input.nodeId, action: preview.action, candidateHash, canonReceipt: actual.canonReceipt,
        } })
    },
  }
  const common = { scope, flow: preview.current.flow, runId: input.runId, nodeId: input.nodeId, authority }
  if ('decision' in input) {
    if (input.decision === 'adopt') await adoptAuthoringCandidate({ ...common, output: preview.current.candidate.output })
    else await reviseAuthoringCandidate({ ...common, reject: true })
  } else await reviseAuthoringCandidate({ ...common, output: input.draft, selectedVariantIndex: input.variantIndex })
  const result = await recoverMcpNodeCandidateChange(owner, operationId)
  if (!result || result.result.snapshotId !== snapshotId) throw Error('The original native candidate receipt could not be verified.')
  return result
}
