import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { readQualityRevisionRunV1 } from '../agent/run/quality-revision-durable'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 as hashTransaction } from '../agent/run/hash'
import { db } from '../db/schema'
import { adoptAuthoringCandidate, authoringExecutionGraphHash, fieldProducerNodeV1, readAuthoringRunCandidate, recordQualityAuthoringNodeDecisionV1,
  reviseAuthoringCandidate, withAuthoringExecutionOwner, type NodeCandidateWriteAuthority } from '../node-authoring/executor'
import { authoringExecutionSubgraph } from '../node-authoring/graph'
import { parseAuthoringGraph } from '../node-authoring/graph-codec'
import { readQualityAuthoringRevisionV1 } from '../node-authoring/quality-execution'
import type { NodeFlow, NodeRunRecord } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { readMcpNodeRun, type NodeFlowReview } from './node-flows'
import { decideMcpQualityRevision, previewMcpQualityDecision, recoverMcpQualityDecision } from './quality-review'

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
    variantCount: candidate.variants?.length ?? 0, canonReceipt: candidate.canonReceipt ?? null, fieldProducer: fieldProducerNodeV1(node),
    ...(candidate.domain?.kind === 'quality-revision' && { qualityRevision: true }) }
  return { flow, row, node, candidate, summary }
}

export async function readMcpNodeCandidate(owner: Owner, input: Read) {
  const current = await getMcpNodeCandidate(owner, input)
  if (input.candidateHash !== current.summary.candidateHash) throw new McpActionError('conflict', 'Read the current native node candidate revision.')
  return current
}

export async function previewMcpNodeCandidateChange(owner: Owner, input: Revise | Decide) {
  const current = await readMcpNodeCandidate(owner, input)
  const { candidate, row, node, flow } = current
  if (row.status === 'running' || candidate.status === 'rejected' || candidate.status === 'adopted') {
    throw new McpActionError('conflict', 'Select an unfinished native field candidate.')
  }
  if ('decision' in input && candidate.domain?.kind === 'quality-revision') {
    const domain = candidate.domain
    const original = parseAuthoringGraph(row.graphSnapshotJson ?? flow.graphJson)
    const graph = parseAuthoringGraph(flow.graphJson)
    if (authoringExecutionGraphHash(authoringExecutionSubgraph(original, node.id)) !== authoringExecutionGraphHash(authoringExecutionSubgraph(graph, node.id))) {
      throw new McpActionError('conflict', 'The native revision branch has changed since this candidate was generated.')
    }
    const { chapter, view } = await readQualityAuthoringRevisionV1({ projectId: owner.scope.projectId,
      scope: owner.scope, worldGroupId: flow.worldGroupId ?? null, node, domain }).catch(() => { throw mcpUnavailable() })
    const native = await readQualityRevisionRunV1({ scope: owner.scope, chapterId: chapter.id!, runId: view.runId })
    const decision = { chapterId: chapter.id!, runId: view.runId, candidateHash: domain.candidateHash, decision: input.decision,
      expectedLastSequence: native.projection.lastSequence, requestKey: input.requestKey }
    const { review: nativeReview, candidate: nativeCandidate } = await previewMcpQualityDecision(owner, decision)
    if (nativeCandidate.outputText !== candidate.output) throw new McpActionError('conflict', 'The node candidate differs from the native verified revision.')
    const review: NodeFlowReview = { label: node.title, action: input.decision, draft: nativeReview.before, proposedDraft: nativeReview.after,
      after: { chapterId: decision.chapterId, nativeRunId: decision.runId, protectedQuotes: nativeReview.protectedQuotes } }
    return { current, action: input.decision, review, qualityDecision: decision,
      approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, flow, decision }) }
  }
  if (!current.summary.fieldProducer) throw new McpActionError('conflict', 'Select an editable native field candidate.')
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
  if (proof.receipt.proseDecision && !await recoverMcpQualityDecision(owner, operationId)) return undefined
  return { state: changed.action === 'reject' ? 'cancelled' as const : 'committed' as const,
    result: { ...changed, expectedRevision: proof.receipt.postStateHash, snapshotId: proof.snapshotId,
      ...(proof.receipt.proseDecision && { chapterDecision: proof.receipt.proseDecision }) } }
}

export async function applyMcpNodeCandidateChange(owner: Owner, auth: McpAuthorization, input: Revise | Decide, operationId: string, approvalHash: string) {
  const preview = await previewMcpNodeCandidateChange(owner, input)
  const conflict = () => new McpActionError('conflict', 'The original node graph or candidate changed after review.')
  if (preview.approvalHash !== approvalHash) throw conflict()
  const { scope } = owner
  if (preview.qualityDecision) {
    const qualityDecision = preview.qualityDecision
    await withAuthoringExecutionOwner(input.flowId, () => decideMcpQualityRevision(owner, auth, qualityDecision, operationId, {
      tables: [db.nodeFlows, db.nodeRuns],
      async record(decision, transaction, adopted) {
        const [flow, run] = await Dexie.Promise.all([transaction.table<NodeFlow, number>(db.nodeFlows.name).get(input.flowId),
          transaction.table<NodeRunRecord, number>(db.nodeRuns.name).get(input.runId)])
        if (!flow || !run || run.flowId !== flow.id || hashTransaction(run) !== input.expectedRevision
          || hashTransaction({ revision: input.expectedRevision, flow, decision: qualityDecision }) !== approvalHash) throw conflict()
        const saved = await Dexie.Promise.resolve(recordQualityAuthoringNodeDecisionV1({ scope, flow, run, nodeId: input.nodeId, transaction,
          chapterId: decision.chapterId, candidateHash: decision.candidateHash, decision: decision.decision, adopted }))
        const actual = readAuthoringRunCandidate(saved, input.nodeId)
        if (!actual || (decision.decision === 'adopt' ? actual.status !== 'adopted' || !actual.canonReceipt : actual.status !== 'rejected')) throw conflict()
        return { postStateHash: hashTransaction(saved), nodeCandidateChange: { flowId: input.flowId, runId: input.runId, nodeId: input.nodeId,
          action: decision.decision, candidateHash: hashTransaction(actual), canonReceipt: actual.canonReceipt } }
      },
    }))
    const result = await recoverMcpNodeCandidateChange(owner, operationId)
    if (!result) throw new Error('The native chapter and node decision could not be verified.')
    return result
  }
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
