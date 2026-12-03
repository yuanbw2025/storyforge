import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { authoringNodeRequiresModel, buildAuthoringExecutionPlan, parseAuthoringExecutionPlan, runAuthoringGraph } from '../node-authoring/executor'
import { authoringExecutionSubgraph, validateAuthoringGraph } from '../node-authoring/graph'
import { parseAuthoringGraph } from '../node-authoring/graph-codec'
import { safeAuthoringGraphJson, type AuthoringNodeGraph } from '../node-authoring/contracts'
import type { NodeRunRecord } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { readMcpNodeFlow, type NodeFlowReview } from './node-flows'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Plan = McpToolArguments['storyforge_node_run_plan']
type Start = McpToolArguments['storyforge_node_run_start']

export async function getMcpNodeRunPlan(owner: Owner, input: Plan) {
  const flow = await readMcpNodeFlow(owner, input)
  let graph: AuthoringNodeGraph
  try { graph = parseAuthoringGraph(flow.graphJson) }
  catch { throw new McpActionError('conflict', 'Open the original malformed graph in StoryForge.') }
  if (input.targetNodeId !== undefined && !graph.nodes.some(node => node.id === input.targetNodeId)) throw mcpUnavailable()
  const branch = authoringExecutionSubgraph(graph, input.targetNodeId)
  const issues = validateAuthoringGraph(branch)
  if (!branch.nodes.length) issues.push({ code: 'empty', message: '所选节点图还没有可运行的节点。' })
  const plan = issues.length ? undefined : buildAuthoringExecutionPlan({ graph, targetNodeId: input.targetNodeId })
  const nodes = plan?.orderedNodeIds.map(id => graph.nodes.find(node => node.id === id)!) ?? []
  const modelNodes = nodes.filter(authoringNodeRequiresModel).map(node => node.id)
  const detail = { flowId: input.flowId, expectedRevision: input.expectedRevision, targetNodeId: input.targetNodeId ?? null,
    nodes: nodes.map(({ id, title, templateId }) => ({ id, title, templateId })), issues, modelNodes,
    estimatedAiCalls: plan?.estimatedAiCalls ?? null, estimatedMaxAiCalls: plan?.estimatedMaxAiCalls ?? null,
    estimatedMaxOutputTokens: plan?.estimatedMaxOutputTokens ?? null }
  return { flow, plan, detail: { ...detail, planHash: await hashCanonicalValue(detail), localExecution: !!plan && modelNodes.length === 0 } }
}

export async function previewMcpLocalNodeRun(owner: Owner, input: Start) {
  const prepared = await getMcpNodeRunPlan(owner, input)
  if (prepared.detail.planHash !== input.planHash) throw new McpActionError('conflict', 'Read the exact native node execution plan again.')
  if (!prepared.plan) throw new McpActionError('invalid_input', prepared.detail.issues[0]?.message ?? 'The selected native graph cannot run.')
  if (!prepared.detail.localExecution) throw new McpActionError('conflict', 'The selected branch requires a model dispatch from its native authoring workflow.')
  const review: NodeFlowReview = { label: prepared.flow.name, action: 'run', after: prepared.detail }
  return { ...prepared, plan: prepared.plan, review }
}

function describeNativeRun(row: NodeRunRecord, planHash: string, expectedRevision: string) {
  return { flowId: row.flowId, runId: row.id, status: row.status, planHash, expectedRevision, startedAt: row.startedAt, completedAt: row.completedAt ?? null }
}

export async function recoverMcpLocalNodeRun(owner: Owner, operationId: string): Promise<McpResult | undefined> {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const started = proof?.receipt.nodeRunStarted
  if (!started) return undefined
  const row = await db.nodeRuns.get(started.runId)
  if (!row || row.flowId !== started.flowId || !await assertRecordInScope(owner.scope, 'nodeRuns', row, { owner: 'work' })) return undefined
  const state = row.status === 'completed' ? 'completed' : row.status === 'cancelled' ? 'cancelled' : row.status === 'failed' ? 'failed' : 'needs_verification'
  return { state, result: describeNativeRun(row, started.planHash, await hashCanonicalValue(row)) }
}

export async function startMcpLocalNodeRun(owner: Owner, auth: McpAuthorization, input: Start, operationId: string) {
  const prepared = await previewMcpLocalNodeRun(owner, input)
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, '运行本地节点前', 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const result = await runAuthoringGraph({ flow: prepared.flow, targetNodeId: input.targetNodeId, signal: auth.signal, localStartAuthority: {
    assertCurrent: async flow => {
      await assertCommitAuthority()
      if (await Dexie.waitFor(hashCanonicalValue(flow)) !== input.expectedRevision) throw new McpActionError('conflict', 'The original graph changed before execution.')
    },
    recordStarted: async saved => {
      const actualPlan = parseAuthoringExecutionPlan(saved.executionPlanJson)
      if (saved.id === undefined || saved.flowId !== input.flowId || saved.graphSnapshotJson !== safeAuthoringGraphJson(prepared.flow.graphJson)
        || !actualPlan || JSON.stringify(actualPlan) !== JSON.stringify({ ...prepared.plan, createdAt: actualPlan.createdAt })) {
        throw Error('The original native node execution plan could not be verified.')
      }
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1, postStateHash: input.planHash,
        nodeRunStarted: { flowId: input.flowId, runId: saved.id, planHash: input.planHash } })
    },
  } })
  const proof = await recoverMcpLocalNodeRun(owner, operationId)
  if (!proof || !proof.result || !('runId' in proof.result) || proof.result.runId !== result.run.id) throw Error('The original node run could not be verified.')
  return proof
}
