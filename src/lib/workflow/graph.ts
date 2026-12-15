import type {
  PromptWorkflow,
  PromptWorkflowGraph,
  PromptWorkflowGraphEdge,
  PromptWorkflowStep,
} from '../types/workflow'
import { translate } from '../../i18n/core'
import type { LangCode } from '../../i18n/catalog'
import { WorkflowUiError, type WorkflowUiKey } from '../../i18n/workflow-ui'
import type { MessageParams } from '../../i18n/types'

export const WORKFLOW_GRAPH_VERSION = 1 as const
export const WORKFLOW_NODE_WIDTH = 240
export const WORKFLOW_NODE_HEIGHT = 164
export const WORKFLOW_CANVAS_PADDING = 48

export interface WorkflowGraphIssue {
  code:
    | 'empty-step-id'
    | 'duplicate-step-id'
    | 'unsupported-version'
    | 'missing-node'
    | 'unknown-node'
    | 'duplicate-node'
    | 'invalid-position'
    | 'empty-edge-id'
    | 'duplicate-edge-id'
    | 'unknown-edge-source'
    | 'unknown-edge-target'
    | 'self-edge'
    | 'empty-target-variable'
    | 'invalid-target-variable'
    | 'duplicate-edge'
    | 'cycle'
  message: string
  failure: WorkflowUiError
  stepId?: string
  edgeId?: string
}

export interface CompiledWorkflowGraph {
  graph: PromptWorkflowGraph
  orderedSteps: PromptWorkflowStep[]
  incomingByStep: Map<string, PromptWorkflowGraphEdge[]>
}

export interface WorkflowUpstreamInput {
  sourceStepId: string
  sourceLabel: string
  targetVariable: string
  output: string
}

function defaultNodePosition(index: number): { x: number; y: number } {
  const column = index % 4
  const row = Math.floor(index / 4)
  return {
    x: WORKFLOW_CANVAS_PADDING + column * (WORKFLOW_NODE_WIDTH + 88),
    y: WORKFLOW_CANVAS_PADDING + row * (WORKFLOW_NODE_HEIGHT + 92),
  }
}

function linearTargetVariable(step: PromptWorkflowStep): string {
  return step.inputMapping?.previousOutput?.trim() || 'worldContext'
}

/** 为新建工作流生成一张显式线性图。 */
export function createLinearWorkflowGraph(steps: PromptWorkflowStep[]): PromptWorkflowGraph {
  return {
    version: WORKFLOW_GRAPH_VERSION,
    nodes: steps.map((step, index) => ({
      stepId: step.stepId,
      ...defaultNodePosition(index),
    })),
    edges: steps.slice(1).map((step, index) => ({
      edgeId: `linear-${steps[index].stepId}-${step.stepId}`,
      sourceStepId: steps[index].stepId,
      targetStepId: step.stepId,
      targetVariable: linearTargetVariable(step),
    })),
    viewport: { x: 0, y: 0, zoom: 1 },
  }
}

export function workflowGraphFor(workflow: Pick<PromptWorkflow, 'graph'>): PromptWorkflowGraph {
  return {
    version: workflow.graph.version,
    nodes: workflow.graph.nodes.map(node => ({ ...node })),
    edges: workflow.graph.edges.map(edge => ({ ...edge })),
    viewport: workflow.graph.viewport ? { ...workflow.graph.viewport } : undefined,
  }
}

export function validateWorkflowGraph(workflow: Pick<PromptWorkflow, 'steps' | 'graph'>): WorkflowGraphIssue[] {
  const graph = workflowGraphFor(workflow)
  const issues: WorkflowGraphIssue[] = []
  const add = (issue: Omit<WorkflowGraphIssue, 'message' | 'failure'>, key: WorkflowUiKey, params?: MessageParams) => {
    const failure = new WorkflowUiError(key, params)
    issues.push({ ...issue, failure, message: failure.message })
  }
  const stepIds = new Set<string>()

  for (const step of workflow.steps) {
    if (!step.stepId.trim()) {
      add({ code: 'empty-step-id' }, 'graph_empty_step_id')
      continue
    }
    if (stepIds.has(step.stepId)) {
      add({
        code: 'duplicate-step-id',
        stepId: step.stepId }, 'graph_duplicate_step_id', { id: step.stepId })
    }
    stepIds.add(step.stepId)
  }

  if (graph.version !== WORKFLOW_GRAPH_VERSION) {
    add({
      code: 'unsupported-version' }, 'graph_unsupported_version', { version: String(graph.version) })
  }

  const graphNodeIds = new Set<string>()
  for (const node of graph.nodes) {
    if (!stepIds.has(node.stepId)) {
      add({
        code: 'unknown-node',
        stepId: node.stepId }, 'graph_unknown_node', { id: node.stepId })
    }
    if (graphNodeIds.has(node.stepId)) {
      add({
        code: 'duplicate-node',
        stepId: node.stepId }, 'graph_duplicate_node', { id: node.stepId })
    }
    graphNodeIds.add(node.stepId)
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) {
      add({
        code: 'invalid-position',
        stepId: node.stepId }, 'graph_invalid_position', { id: node.stepId })
    }
  }
  for (const stepId of stepIds) {
    if (!graphNodeIds.has(stepId)) {
      add({
        code: 'missing-node',
        stepId }, 'graph_missing_node', { id: stepId })
    }
  }

  const edgeIds = new Set<string>()
  const edgeKeys = new Set<string>()
  const adjacency = new Map<string, string[]>()
  for (const stepId of stepIds) adjacency.set(stepId, [])

  for (const edge of graph.edges) {
    if (!edge.edgeId.trim()) {
      add({ code: 'empty-edge-id', edgeId: edge.edgeId }, 'graph_empty_edge_id')
    } else if (edgeIds.has(edge.edgeId)) {
      add({
        code: 'duplicate-edge-id',
        edgeId: edge.edgeId }, 'graph_duplicate_edge_id', { id: edge.edgeId })
    }
    edgeIds.add(edge.edgeId)

    const hasSource = stepIds.has(edge.sourceStepId)
    const hasTarget = stepIds.has(edge.targetStepId)
    if (!hasSource) {
      add({
        code: 'unknown-edge-source',
        edgeId: edge.edgeId }, 'graph_unknown_edge_source', { id: edge.sourceStepId })
    }
    if (!hasTarget) {
      add({
        code: 'unknown-edge-target',
        edgeId: edge.edgeId }, 'graph_unknown_edge_target', { id: edge.targetStepId })
    }
    if (edge.sourceStepId === edge.targetStepId) {
      add({
        code: 'self-edge',
        edgeId: edge.edgeId }, 'graph_self_edge', { id: edge.sourceStepId })
    }

    const targetVariable = edge.targetVariable.trim()
    if (!targetVariable) {
      add({
        code: 'empty-target-variable',
        edgeId: edge.edgeId }, 'graph_empty_target_variable')
    } else if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(targetVariable)) {
      add({
        code: 'invalid-target-variable',
        edgeId: edge.edgeId }, 'graph_invalid_target_variable', { variable: edge.targetVariable })
    }

    const edgeKey = `${edge.sourceStepId}\u0000${edge.targetStepId}\u0000${targetVariable}`
    if (edgeKeys.has(edgeKey)) {
      add({
        code: 'duplicate-edge',
        edgeId: edge.edgeId }, 'graph_duplicate_edge', { source: edge.sourceStepId, target: edge.targetStepId, variable: targetVariable })
    }
    edgeKeys.add(edgeKey)

    if (hasSource && hasTarget && edge.sourceStepId !== edge.targetStepId) {
      adjacency.get(edge.sourceStepId)!.push(edge.targetStepId)
    }
  }

  const visitState = new Map<string, 0 | 1 | 2>()
  let cycleFound = false
  const visit = (stepId: string) => {
    if (cycleFound) return
    const state = visitState.get(stepId) ?? 0
    if (state === 1) {
      cycleFound = true
      return
    }
    if (state === 2) return
    visitState.set(stepId, 1)
    for (const target of adjacency.get(stepId) ?? []) visit(target)
    visitState.set(stepId, 2)
  }
  for (const stepId of stepIds) visit(stepId)
  if (cycleFound) {
    add({ code: 'cycle' }, 'graph_cycle')
  }

  return issues
}

function insertByAuthorOrder(queue: string[], stepId: string, order: Map<string, number>) {
  const targetOrder = order.get(stepId) ?? Number.MAX_SAFE_INTEGER
  const index = queue.findIndex(current => (order.get(current) ?? Number.MAX_SAFE_INTEGER) > targetOrder)
  if (index < 0) queue.push(stepId)
  else queue.splice(index, 0, stepId)
}

export function compileWorkflowGraph(workflow: PromptWorkflow): CompiledWorkflowGraph {
  const graph = workflowGraphFor(workflow)
  const issues = validateWorkflowGraph({ ...workflow, graph })
  if (issues.length) {
    throw new WorkflowUiError('graphInvalid', undefined, issues.map(issue => issue.failure))
  }

  const authorOrder = new Map(workflow.steps.map((step, index) => [step.stepId, index]))
  const stepById = new Map(workflow.steps.map(step => [step.stepId, step]))
  const indegree = new Map(workflow.steps.map(step => [step.stepId, 0]))
  const outgoing = new Map(workflow.steps.map(step => [step.stepId, [] as string[]]))
  const incomingByStep = new Map(workflow.steps.map(step => [step.stepId, [] as PromptWorkflowGraphEdge[]]))

  graph.edges.forEach(edge => {
    outgoing.get(edge.sourceStepId)!.push(edge.targetStepId)
    indegree.set(edge.targetStepId, (indegree.get(edge.targetStepId) ?? 0) + 1)
    incomingByStep.get(edge.targetStepId)!.push(edge)
  })
  for (const edges of incomingByStep.values()) {
    edges.sort((a, b) => {
      const bySource = (authorOrder.get(a.sourceStepId) ?? 0) - (authorOrder.get(b.sourceStepId) ?? 0)
      return bySource || (a.edgeId < b.edgeId ? -1 : a.edgeId > b.edgeId ? 1 : 0)
    })
  }

  const queue: string[] = []
  workflow.steps.forEach(step => {
    if ((indegree.get(step.stepId) ?? 0) === 0) insertByAuthorOrder(queue, step.stepId, authorOrder)
  })
  const orderedIds: string[] = []
  while (queue.length) {
    const stepId = queue.shift()!
    orderedIds.push(stepId)
    for (const target of outgoing.get(stepId) ?? []) {
      const next = (indegree.get(target) ?? 0) - 1
      indegree.set(target, next)
      if (next === 0) insertByAuthorOrder(queue, target, authorOrder)
    }
  }
  if (orderedIds.length !== workflow.steps.length) {
    throw new WorkflowUiError('graph_sort')
  }

  return {
    graph,
    orderedSteps: orderedIds.map(stepId => stepById.get(stepId)!),
    incomingByStep,
  }
}

export function collectWorkflowUpstreamInputs(
  compiled: CompiledWorkflowGraph,
  targetStepId: string,
  outputs: Map<string, string>,
): WorkflowUpstreamInput[] {
  const labelById = new Map(compiled.orderedSteps.map(step => [step.stepId, step.label]))
  return (compiled.incomingByStep.get(targetStepId) ?? [])
    .map(edge => ({
      sourceStepId: edge.sourceStepId,
      sourceLabel: labelById.get(edge.sourceStepId) ?? edge.sourceStepId,
      targetVariable: edge.targetVariable,
      output: outputs.get(edge.sourceStepId) ?? '',
    }))
    .filter(input => input.output.trim())
}

export function groupWorkflowInputsByVariable(
  inputs: WorkflowUpstreamInput[],
  locale: LangCode = 'zh-CN',
): Record<string, string> {
  const grouped = new Map<string, string[]>()
  for (const input of inputs) {
    const rows = grouped.get(input.targetVariable) ?? []
    rows.push(`${translate(locale, 'promptBinding.sourceNodeTitle', { label: input.sourceLabel })}\n${input.output}`)
    grouped.set(input.targetVariable, rows)
  }
  return Object.fromEntries([...grouped].map(([key, values]) => [key, values.join('\n\n')]))
}

export function formatWorkflowUpstreamContext(inputs: WorkflowUpstreamInput[], locale: LangCode = 'zh-CN'): string {
  return inputs
    .map(input => `${translate(locale, 'promptBinding.routedNodeTitle', { label: input.sourceLabel, variable: input.targetVariable })}\n${input.output}`)
    .join('\n\n')
}
