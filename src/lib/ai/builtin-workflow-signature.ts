import type { PromptWorkflow } from '../types/workflow'
import { canonicalContentSignature } from '../../i18n/content-signature'
import { validateWorkflowGraph } from '../workflow/graph'

type WorkflowBody = Omit<PromptWorkflow, 'id' | 'createdAt' | 'updatedAt'>

/** Old seeds allocated random step/edge IDs on each load. Only these identities
 * and presentation coordinates are normalized; instructions, topology, order,
 * bindings, targets, parameters and unknown business fields remain significant. */
export function builtinWorkflowContentSignature(row: WorkflowBody): string {
  if (validateWorkflowGraph(row).length) throw new Error('I18N_WORKFLOW_INVALID_SOURCE')
  const { id: _id, scope: _scope, assetId: _assetId, createdAt: _createdAt, updatedAt: _updatedAt, ...body } = row as PromptWorkflow
  void _id; void _scope; void _assetId; void _createdAt; void _updatedAt
  const stepIds = new Map(row.steps.map((step, index) => [step.stepId, `$step/${index}`]))
  const stepKey = (id: string) => stepIds.get(id) ?? id
  const { x: _x, y: _y, zoom: _zoom, ...viewportMetadata } = row.graph.viewport ?? {}
  void _x; void _y; void _zoom
  return canonicalContentSignature({
    ...body,
    steps: row.steps.map(step => ({ ...step, stepId: stepKey(step.stepId) })),
    graph: {
      ...row.graph,
      nodes: row.graph.nodes.map(node => {
        const { x: _nodeX, y: _nodeY, ...rest } = node
        void _nodeX; void _nodeY
        return { ...rest, stepId: stepKey(node.stepId) }
      }),
      edges: row.graph.edges.map((edge, index) => ({ ...edge, edgeId: `$edge/${index}`,
        sourceStepId: stepKey(edge.sourceStepId), targetStepId: stepKey(edge.targetStepId) })),
      viewport: Object.keys(viewportMetadata).length ? viewportMetadata : undefined,
    },
  })
}
