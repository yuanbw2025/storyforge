import type {
  PromptWorkflow,
  PromptWorkflowGraph,
  PromptWorkflowGraphEdge,
  PromptWorkflowGraphNode,
  PromptWorkflowStep,
} from '../types/workflow'
import { validateWorkflowGraph } from './graph'
import { WorkflowUiError } from '../../i18n/workflow-ui'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseNode(value: unknown): PromptWorkflowGraphNode | null {
  if (!isRecord(value)) return null
  if (typeof value.stepId !== 'string') return null
  if (typeof value.x !== 'number' || !Number.isFinite(value.x)) return null
  if (typeof value.y !== 'number' || !Number.isFinite(value.y)) return null
  return { stepId: value.stepId, x: value.x, y: value.y }
}

function parseEdge(value: unknown): PromptWorkflowGraphEdge | null {
  if (!isRecord(value)) return null
  if (
    typeof value.edgeId !== 'string' ||
    typeof value.sourceStepId !== 'string' ||
    typeof value.targetStepId !== 'string' ||
    typeof value.targetVariable !== 'string'
  ) return null
  return {
    edgeId: value.edgeId,
    sourceStepId: value.sourceStepId,
    targetStepId: value.targetStepId,
    targetVariable: value.targetVariable,
  }
}

function parseGraph(value: unknown): PromptWorkflowGraph {
  if (value == null) throw new WorkflowUiError('exchange_missingGraph')
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.nodes) || !Array.isArray(value.edges)) {
    throw new WorkflowUiError('exchange_graphVersion')
  }
  const nodes = value.nodes.map(parseNode)
  const edges = value.edges.map(parseEdge)
  if (nodes.some(node => node == null) || edges.some(edge => edge == null)) {
    throw new WorkflowUiError('exchange_graphItems')
  }
  const viewport = value.viewport
  let parsedViewport: PromptWorkflowGraph['viewport']
  if (viewport != null) {
    if (
      !isRecord(viewport) ||
      typeof viewport.x !== 'number' ||
      typeof viewport.y !== 'number' ||
      typeof viewport.zoom !== 'number' ||
      !Number.isFinite(viewport.x) ||
      !Number.isFinite(viewport.y) ||
      !Number.isFinite(viewport.zoom)
    ) {
      throw new WorkflowUiError('exchange_viewport')
    }
    parsedViewport = { x: viewport.x, y: viewport.y, zoom: viewport.zoom }
  }
  return {
    version: 1,
    nodes: nodes as PromptWorkflowGraphNode[],
    edges: edges as PromptWorkflowGraphEdge[],
    viewport: parsedViewport,
  }
}

export function parseImportedWorkflow(value: unknown, now = Date.now()): PromptWorkflow {
  if (!isRecord(value) || typeof value.name !== 'string' || !Array.isArray(value.steps)) throw new WorkflowUiError('exchange_format')
  if (value.assetId !== undefined && (typeof value.assetId !== 'string' || !value.assetId.trim())) throw new WorkflowUiError('exchange_assetId')
  const steps = value.steps.filter(isRecord)
  if (
    steps.length !== value.steps.length ||
    steps.some(step =>
      typeof step.stepId !== 'string' ||
      typeof step.label !== 'string' ||
      typeof step.promptModuleKey !== 'string'
    )
  ) {
    throw new WorkflowUiError('exchange_steps', { name: value.name })
  }
  const workflow: PromptWorkflow = {
    scope: 'user',
    ...(typeof value.assetId === 'string' ? { assetId: value.assetId } : {}),
    name: value.name,
    description: typeof value.description === 'string' ? value.description : '',
    genres: Array.isArray(value.genres)
      ? value.genres.filter((genre): genre is string => typeof genre === 'string')
      : undefined,
    steps: steps as unknown as PromptWorkflowStep[],
    graph: parseGraph(value.graph),
    isDefault: false,
    createdAt: now,
    updatedAt: now,
  }
  const issues = validateWorkflowGraph(workflow)
  if (issues.length) {
    throw new WorkflowUiError('graphInvalid', undefined, issues.map(issue => issue.failure))
  }
  return workflow
}

export function parseImportedWorkflows(value: unknown, now = Date.now()): PromptWorkflow[] {
  const items = Array.isArray(value) ? value : [value]
  return items.map(item => parseImportedWorkflow(item, now))
}

export function serializeWorkflows(workflows: PromptWorkflow[]): string {
  return JSON.stringify(workflows.map(({ lastAuthorOperationId: _receipt, ...workflow }) => workflow), null, 2)
}
