import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useBackupStore } from '../../stores/backup'
import { useNodeFlowStore, type NodeFlowWriteAuthority } from '../../stores/node-flow'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { AUTHORING_NODE_BY_ID, AUTHORING_NODE_CATALOG, instantiateAuthoringNode } from '../node-authoring/catalog'
import { emptyAuthoringGraph, redactAuthoringSecrets, safeAuthoringGraphJson, type AuthoringNodeGraph, type AuthoringNodeInstance } from '../node-authoring/contracts'
import { buildAuthoringCreationChainGraph } from '../node-authoring/creation-chain'
import { authoringDomainActionBindingV1 } from '../node-authoring/domain-action-registry'
import { AuthoringFlowBusyError, withAuthoringExecutionOwner } from '../node-authoring/executor'
import { addAuthoringEdge, removeAuthoringNode, validateAuthoringGraph } from '../node-authoring/graph'
import { parseAuthoringGraph } from '../node-authoring/graph-codec'
import { migrateLegacyWorkflowV1, previewLegacyWorkflowMigrationV1 } from '../node-authoring/legacy-workflow-migration'
import { buildAuthoringOverviewGraph } from '../node-authoring/overview'
import { alignAuthoringNodes, autoLayoutAuthoringGraph, copyAuthoringSubgraph, groupAuthoringNodes, setAuthoringNodeFavorite } from '../node-authoring/productivity'
import { configureAuthoringProjectContext, readAuthoringProjectContextConfig } from '../node-authoring/project-context'
import { AUTHORING_OFFICIAL_TEMPLATES, buildOfficialAuthoringFlowForWork } from '../node-authoring/templates'
import { assertCurrentProductEntryV1 } from '../product/product-catalog'
import { projectScopedTables } from '../registry/lifecycle'
import type { NodeFlow, NodeRunRecord } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpNodeCharacterBindingCurrent, describeMcpNodeCharacterTargets, prepareMcpNodeCharacterBinding, requireMcpNodeCharacterDimension } from './node-character'
import { describeMcpNodeProjectContext, prepareMcpNodeContextSelection, requireMcpNodeProjectContext } from './node-context'
import { describeMcpNodePromptControl, prepareMcpNodePromptChange, requireMcpNodePromptControl, verifyMcpNodePromptBinding } from './node-prompt'
import { describeMcpNodeQualityRevision, prepareMcpNodeQualityRevisionSelection, requireMcpNodeQualityRevision } from './node-quality'
import { assertMcpOriginalAppendOwner } from './original-import'
import { describeMcpRegisteredCascade, readMcpRegisteredCascade, verifyMcpRegisteredCascade, type McpCascadeReview } from './registered-cascade'
import { inspectPromptWorkflow, workflowDisplayName } from './prompt-workflows'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_node_flow_read']
type Create = McpToolArguments['storyforge_node_flow_create']
type Edit = McpToolArguments['storyforge_node_flow_edit']
type RunRead = McpToolArguments['storyforge_node_run_read']
type WorkflowPreview = McpToolArguments['storyforge_node_legacy_workflow_preview']
type WorkflowCopy = McpToolArguments['storyforge_node_legacy_workflow_copy']
type SavedFlow = NodeFlow & { id: number }

export type NodeFlowReview = { label: string; action?: string; group?: string; before?: unknown; after?: unknown;
  models?: { node: string; provider: string; destination: string; model: string }[]; draft?: string; proposedDraft?: string; affected?: McpCascadeReview }

function assertNodeOwner(owner: Owner) {
  if (owner.project.workspacePurpose !== 'world-engine') assertMcpOriginalAppendOwner(owner)
  assertCurrentProductEntryV1('authoring.nodes')
}

export function listMcpNodeCatalog(owner: Owner, afterTemplateId?: string, includeExperimental = false) {
  assertNodeOwner(owner)
  const ordered = AUTHORING_NODE_CATALOG.filter(template => includeExperimental || authoringDomainActionBindingV1(template)?.mode !== 'experimental-draft')
    .sort((left, right) => left.id.localeCompare(right.id))
  const cursor = afterTemplateId === undefined ? -1 : ordered.findIndex(template => template.id === afterTemplateId)
  if (afterTemplateId !== undefined && cursor < 0) throw mcpUnavailable()
  const page = ordered.slice(cursor + 1, cursor + 26)
  return { official: AUTHORING_OFFICIAL_TEMPLATES.map(({ id, name, description }) => ({ id, name, description })),
    templates: page.map(template => ({ ...template, action: authoringDomainActionBindingV1(template) })),
    nextAfterTemplateId: ordered.length > cursor + 1 + page.length ? page[page.length - 1].id : null }
}

async function readFlows(owner: Owner) {
  assertNodeOwner(owner)
  return (await readOwnedRows<NodeFlow>(owner.scope, 'nodeFlows', { owner: 'work' }))
    .filter((row): row is SavedFlow => row.id !== undefined).sort((left, right) => left.id - right.id)
}

export async function listMcpNodeFlows(owner: Owner, afterFlowId?: number) {
  const flows = await readFlows(owner)
  if (afterFlowId !== undefined && !flows.some(flow => flow.id === afterFlowId)) throw mcpUnavailable()
  const remainder = flows.filter(flow => afterFlowId === undefined || flow.id > afterFlowId)
  const page = remainder.slice(0, 30)
  return { expectedRevision: await hashCanonicalValue(flows), nextAfterFlowId: remainder.length > page.length ? page[page.length - 1].id : null,
    flows: await Promise.all(page.map(async row => ({ flowId: row.id, name: row.name, worldGroupId: row.worldGroupId ?? null, updatedAt: row.updatedAt,
      expectedRevision: await hashCanonicalValue(row) }))) }
}

async function requireFlow(owner: Owner, flowId: number) {
  assertNodeOwner(owner)
  const row = await db.nodeFlows.get(flowId) as SavedFlow | undefined
  if (!row || !await assertRecordInScope(owner.scope, 'nodeFlows', row, { owner: 'work' })) throw mcpUnavailable()
  return row
}

export async function readMcpNodeFlow(owner: Owner, input: Pick<Read, 'flowId' | 'expectedRevision'>) {
  const row = await requireFlow(owner, input.flowId)
  if (await hashCanonicalValue(row) !== input.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_8bf93d97f996991694f05a25', 'Read the current native node graph revision.'))
  return row
}

function parseMcpNodeCanvas(graphJson: string) {
  try { return parseAuthoringGraph(graphJson) }
  catch { throw new McpActionError('conflict', new ProjectCopyText('/source_ba57d5e70b6ab0a43d8f2cc0', 'Open the original malformed node graph in StoryForge.')) }
}

export async function getMcpNodeContextCatalog(owner: Owner, input: McpToolArguments['storyforge_node_context_catalog']) {
  const flow = await readMcpNodeFlow(owner, input)
  const node = requireMcpNodeProjectContext(parseMcpNodeCanvas(flow.graphJson), input.nodeId)
  const group = await readGroup(owner, flow.worldGroupId)
  return describeMcpNodeProjectContext({ scope: owner.scope, worldGroupId: group?.id ?? null }, node, input)
}

export async function getMcpNodeCharacterTargets(owner: Owner, input: McpToolArguments['storyforge_node_character_targets']) {
  const flow = await readMcpNodeFlow(owner, input)
  const group = await readGroup(owner, flow.worldGroupId)
  const selected = requireMcpNodeCharacterDimension(parseMcpNodeCanvas(flow.graphJson), input.nodeId)
  return describeMcpNodeCharacterTargets({ scope: owner.scope, worldGroupId: group?.id ?? null, ...selected }, input)
}

export async function getMcpNodePromptCatalog(owner: Owner, input: McpToolArguments['storyforge_node_prompt_catalog']) {
  const flow = await readMcpNodeFlow(owner, input)
  await readGroup(owner, flow.worldGroupId)
  const node = requireMcpNodePromptControl(parseMcpNodeCanvas(flow.graphJson), input.nodeId)
  return describeMcpNodePromptControl(node, input)
}

export async function getMcpNodeQualityRevisionSource(owner: Owner, input: McpToolArguments['storyforge_node_quality_revision_source']) {
  const flow = await readMcpNodeFlow(owner, input)
  const group = await readGroup(owner, flow.worldGroupId)
  const node = requireMcpNodeQualityRevision(parseMcpNodeCanvas(flow.graphJson), input.nodeId)
  return describeMcpNodeQualityRevision({ scope: owner.scope, worldGroupId: group?.id ?? null, node })
}

export function nativeNodeJsonForDisclosure(value: string) {
  if (!value) return value
  try {
    const parsed = JSON.parse(value)
    const safe = redactAuthoringSecrets(parsed)
    return canonicalStringify(parsed) === canonicalStringify(safe) ? value : JSON.stringify(safe)
  } catch {
    throw new McpActionError('conflict', new ProjectCopyText('/source_e178b59fe85b27f1b5668e9e', 'The saved document is malformed. Inspect the original repair in StoryForge.'))
  }
}

export async function readGroup(owner: Owner, worldGroupId?: number | null) {
  if (worldGroupId == null) return null
  const group = await db.worldGroups.get(worldGroupId)
  if (!owner.project.enableMultiWorld || !group || !await assertRecordInScope(owner.scope, 'worldGroups', group, { owner: 'world' })) throw mcpUnavailable()
  return { id: worldGroupId, name: group.name }
}

export async function describeMcpNodeFlowView(owner: Owner, flowId: number, expectedRevision?: string) {
  const flow = expectedRevision === undefined ? await requireFlow(owner, flowId)
    : await readMcpNodeFlow(owner, { flowId, expectedRevision })
  const group = await readGroup(owner, flow.worldGroupId)
  return { path: workPath(owner, 'visual-workflows'), flowId, name: flow.name, group,
    expectedRevision: expectedRevision ?? await hashCanonicalValue(flow) }
}

async function planLegacyWorkflowCopy(owner: Owner, input: WorkflowPreview) {
  assertNodeOwner(owner)
  const [workflow, group] = await Promise.all([
    inspectPromptWorkflow(input.workflowId, input.workflowRevision), readGroup(owner, input.worldGroupId),
  ])
  const { graph, mappings, issues } = previewLegacyWorkflowMigrationV1(workflow)
  const previewHash = await hashCanonicalValue({ workflowRevision: input.workflowRevision, scope: owner.scope, group, graph, mappings, issues })
  return { workflow, group, graph, mappings, issues, previewHash,
    review: { label: workflowDisplayName(workflow), group: group?.name, action: 'copy-legacy-workflow', after: mappings } satisfies NodeFlowReview }
}

export async function previewMcpLegacyWorkflowCopy(owner: Owner, input: WorkflowPreview) {
  const { workflow, group, previewHash, mappings, issues } = await planLegacyWorkflowCopy(owner, input)
  return { workflowId: workflow.id, name: workflowDisplayName(workflow), previewHash, worldGroupId: group?.id ?? null, mappings, issues }
}

const legacyWorkflowChanged = () => new McpActionError('conflict', new ProjectCopyText('/source_609623fe3d00ee5fb59f96ac', 'The reviewed workflow, target Work, or node mapping changed.'))

export async function reviewMcpLegacyWorkflowCopy(owner: Owner, input: WorkflowCopy) {
  const plan = await planLegacyWorkflowCopy(owner, input)
  if (plan.issues.length || plan.previewHash !== input.previewHash) throw legacyWorkflowChanged()
  return plan
}

export async function copyMcpLegacyWorkflow(owner: Owner, auth: McpAuthorization, input: WorkflowCopy, operationId: string) {
  const plan = await reviewMcpLegacyWorkflowCopy(owner, input)
  const scope = owner.scope
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_e5a72371865649cb17f91aae'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const id = await migrateLegacyWorkflowV1(plan.workflow, scope.projectId, plan.group?.id ?? null, {
    signal: auth.signal,
    transactionTables: [db.snapshots, db.worldGroups],
    assertCurrent: async (currentScope, transaction) => {
      await assertWorkspaceCommitAuthority(auth, transaction)
      const [workflow, group] = await Promise.all([db.promptWorkflows.get(input.workflowId), readGroup(owner, input.worldGroupId)])
      if (canonicalStringify(currentScope) !== canonicalStringify(scope) ||
        JSON.stringify(workflow) !== JSON.stringify(plan.workflow) || canonicalStringify(group) !== canonicalStringify(plan.group)) throw legacyWorkflowChanged()
    },
    record: async (saved, transaction) => {
      if (saved.graphJson !== JSON.stringify(plan.graph) || (saved.worldGroupId ?? null) !== (plan.group?.id ?? null)) throw legacyWorkflowChanged()
      const postStateHash = await Dexie.waitFor(hashCanonicalValue(saved))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1, postStateHash,
        nodeFlowChange: { flowId: saved.id, action: 'create' } }, transaction)
    },
  }).catch(error => {
    if (auth.signal.aborted) throw mcpUnavailable()
    throw error
  })
  const result = await recoverMcpNodeFlowChange(owner, operationId)
  if (!result || result.flowId !== id || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_3fdfe2133e3c34f54207ee7e', 'The native node copy did not produce its reviewed receipt.')
  return result
}

async function nativeGraphTemplate(owner: Owner, preset: Create['preset'], worldGroupId: number | null) {
  if (preset.kind === 'blank') return { name: getProjectCopy().text('/source_33df9064bae8156b52999595'), description: '', graph: emptyAuthoringGraph() }
  if (preset.kind === 'creation-chain') return { name: getProjectCopy().text('/source_0f0c4544f4d17f5d62d91c34'),
    description: getProjectCopy().text('/source_a6bc8748daaae1fde4f43814'), graph: buildAuthoringCreationChainGraph().graph }
  if (preset.kind === 'overview') {
    const overview = await buildAuthoringOverviewGraph({ projectId: owner.scope.projectId, worldGroupId })
    return { name: getProjectCopy().text('/source_95db2c80909c65cbe730f3a6'), description: getProjectCopy().text('/source_9cd60a9b5b8e88e970ff9602', { p0: overview.entryCount }), graph: overview.graph }
  }
  if (!('templateId' in preset)) throw mcpUnavailable()
  const template = buildOfficialAuthoringFlowForWork(preset.templateId, owner.work.targetWordCount)
  if (!template) throw mcpUnavailable()
  return template
}

export async function previewMcpNodeFlowCreate(owner: Owner, input: Create) {
  if (await hashCanonicalValue(await readFlows(owner)) !== input.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_ae2b20c13840c44acbcf3bb7', 'Read the current native node graph roster.'))
  const group = await readGroup(owner, input.worldGroupId)
  const overviewSource = async () => input.preset.kind === 'overview'
    ? (await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId: group?.id ?? null })).vectorHash : null
  const source = await overviewSource()
  const built = await nativeGraphTemplate(owner, input.preset, group?.id ?? null)
  if (source !== await overviewSource()) throw new McpActionError('conflict', new ProjectCopyText('/source_5c641038219aecdafb9d3604', 'The native overview sources changed.'))
  const review: NodeFlowReview = { label: built.name, action: input.preset.kind, group: group?.name,
    after: { description: built.description, nodes: built.graph.nodes.length, edges: built.graph.edges.length } }
  return { review, built, group, source, approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, group, source, wordCount: owner.work.targetWordCount }) }
}

type CanvasEdit = { graph: AuthoringNodeGraph; before?: unknown; after?: unknown; nodeId?: string; edgeId?: string; groupId?: string; copiedNodeIds?: string[] }

const describeCanvasNode = ({ id, title, x, y, groupId }: AuthoringNodeInstance) => ({ id, title, x, y, groupId })

function editCanvasSelection(graph: AuthoringNodeGraph, edit: Extract<Edit['edit'], { nodeIds: string[] }>): CanvasEdit {
  const selected = new Set(edit.nodeIds)
  const nodes = graph.nodes.filter(node => selected.has(node.id))
  if (nodes.length !== selected.size) throw mcpUnavailable()
  const before = nodes.map(describeCanvasNode)
  if (edit.kind === 'align-selection') {
    const next = alignAuthoringNodes(graph, selected, edit.axis)
    return { graph: next, before, after: next.nodes.filter(node => selected.has(node.id)).map(describeCanvasNode) }
  }
  if (edit.kind === 'group-selection') {
    const next = groupAuthoringNodes(graph, selected, edit.title)
    const groups = next.groups ?? []
    const group = groups[groups.length - 1]
    return { graph: next, before, after: { title: group?.title, nodes: nodes.map(node => node.title) }, groupId: group?.id }
  }
  const copied = copyAuthoringSubgraph(graph, selected)
  const copies = copied.graph.nodes.slice(graph.nodes.length).map(({ title, x, y }) => ({ title, x, y }))
  const internalConnections = graph.edges.filter(edge => selected.has(edge.sourceNodeId) && selected.has(edge.targetNodeId))
  return { ...copied, before, after: { nodes: copies, internalConnections } }
}

function graphEdit(graph: AuthoringNodeGraph, edit: Exclude<Edit['edit'], { kind: 'rename' | 'apply-official-template' | 'configure-context' | 'configure-prompt' | 'configure-quality-revision' }>, operationId: string): CanvasEdit {
  if ('nodeIds' in edit) return editCanvasSelection(graph, edit)
  if (edit.kind === 'auto-layout') {
    const next = autoLayoutAuthoringGraph(graph)
    return { graph: next, before: { viewport: graph.viewport, nodes: graph.nodes.map(describeCanvasNode) },
      after: { viewport: next.viewport, nodes: next.nodes.map(describeCanvasNode) } }
  }
  const nodeId = 'nodeId' in edit ? edit.nodeId : undefined
  const node = graph.nodes.find(item => item.id === nodeId)
  if (nodeId !== undefined && !node) throw mcpUnavailable()
  if (edit.kind === 'add-node') {
    const template = AUTHORING_NODE_BY_ID.get(edit.templateId)
    if (!template) throw mcpUnavailable()
    const added = { ...instantiateAuthoringNode(template, graph.nodes.length, operationId.slice(3)), ...edit.position }
    return { graph: { ...graph, nodes: [...graph.nodes, added] }, nodeId: added.id, after: { title: added.title, templateId: added.templateId, x: added.x, y: added.y } }
  }
  if (edit.kind === 'connect') {
    const { sourceNodeId, sourcePortId, targetNodeId, targetPortId } = edit
    const edge = { id: operationId.slice(3), sourceNodeId, sourcePortId, targetNodeId, targetPortId,
      mapping: { mode: 'full', missingPolicy: 'block', refreshPolicy: 'live' } as const }
    const next = addAuthoringEdge(graph, edge)
    const prior = new Set(validateAuthoringGraph(graph).map(issue => canonicalStringify(issue)))
    const issue = validateAuthoringGraph(next).find(item => item.code !== 'required-port' && !prior.has(canonicalStringify(item)))
    if (issue) throw new McpActionError('invalid_input', issue.message)
    const endpoint = (id: string, portId: string, side: 'inputs' | 'outputs') => {
      const node = graph.nodes.find(item => item.id === id)
      return { title: node?.title, port: node?.[side].find(port => port.id === portId)?.label }
    }
    return { graph: next, edgeId: edge.id, after: { from: endpoint(sourceNodeId, sourcePortId, 'outputs'), to: endpoint(targetNodeId, targetPortId, 'inputs') } }
  }
  if (edit.kind === 'disconnect') {
    const edge = graph.edges.find(edge => edge.id === edit.edgeId)
    if (!edge) throw mcpUnavailable()
    return { graph: { ...graph, edges: graph.edges.filter(row => row.id !== edit.edgeId) }, edgeId: edit.edgeId, before: edge }
  }
  if (edit.kind === 'viewport') {
    const viewport = { ...edit.position, zoom: edit.zoom }
    return { graph: { ...graph, viewport }, before: graph.viewport, after: viewport }
  }
  if (!node) throw mcpUnavailable()
  if (edit.kind === 'remove-node') return { graph: removeAuthoringNode(graph, node.id), nodeId: node.id,
    before: { title: node.title, edges: graph.edges.filter(edge => edge.sourceNodeId === node.id || edge.targetNodeId === node.id) } }
  if (edit.kind === 'favorite-node') return { graph: setAuthoringNodeFavorite(graph, node.id, edit.favorite), nodeId: node.id,
    before: { title: node.title, favorite: Boolean(node.favorite) }, after: { title: node.title, favorite: edit.favorite } }
  let before: unknown = node.title
  let after: unknown
  let updated = node
  if (edit.kind === 'rename-node') { after = edit.title; updated = { ...node, title: edit.title } }
  if (edit.kind === 'move-node') { before = { x: node.x, y: node.y }; after = edit.position; updated = { ...node, ...edit.position } }
  if (edit.kind === 'set-parameter') {
    const parameter = AUTHORING_NODE_BY_ID.get(node.templateId)?.parameters?.find(item => item.key === edit.parameter)
    if (!parameter) throw new McpActionError('invalid_input', new ProjectCopyText('/source_295bf3ef855b398090996966', 'Select a parameter registered for this node.'))
    const { value } = edit
    const allowed = parameter.key === 'presetId' ? value === '' || useAIConfigStore.getState().presets.some(preset => preset.id === value)
      : parameter.type === 'select' ? typeof value === 'string' && !!parameter.options?.includes(value)
      : typeof value === (parameter.type === 'text' ? 'string' : parameter.type)
    if (!allowed || (typeof value === 'number' && ((parameter.min != null && value < parameter.min) || (parameter.max != null && value > parameter.max)))) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_35b21ea76a6c72ef0b8697fe', 'The value is invalid for this native node parameter.'))
    }
    before = { [parameter.label]: node.config[parameter.key] }; after = { [parameter.label]: value }
    updated = { ...node, config: { ...node.config, [parameter.key]: value } }
  }
  return { graph: { ...graph, nodes: graph.nodes.map(item => item.id === node.id ? updated : item) }, nodeId: node.id, before, after }
}

export async function previewMcpNodeFlowEdit(owner: Owner, input: Edit, operationId: string) {
  const row = await readMcpNodeFlow(owner, input)
  const group = await readGroup(owner, row.worldGroupId)
  const edit = input.edit
  if (edit.kind === 'rename') {
    const next = { ...row, name: edit.name, description: edit.description ?? row.description }
    const review: NodeFlowReview = { label: row.name, group: group?.name, action: edit.kind,
      before: { name: row.name, description: row.description }, after: { name: next.name, description: next.description } }
    return { row, group, next, review, changed: next.name !== row.name || next.description !== row.description }
  }
  const graph = parseMcpNodeCanvas(row.graphJson)
  if (edit.kind === 'apply-official-template') {
    const built = buildOfficialAuthoringFlowForWork(edit.templateId, owner.work.targetWordCount)
    if (!built) throw mcpUnavailable()
    const next = { ...row, name: built.name, description: built.description, graphJson: JSON.stringify(built.graph) }
    const review: NodeFlowReview = { label: row.name, group: group?.name, action: edit.kind,
      before: { name: row.name, nodes: graph.nodes.length, connections: graph.edges.length },
      after: { template: edit.templateId, name: built.name, description: built.description,
        nodes: built.graph.nodes.length, connections: built.graph.edges.length } }
    return { row, group, next, review, changed: next.graphJson !== row.graphJson || next.name !== row.name || next.description !== row.description,
      officialTemplateId: edit.templateId }
  }
  let edited: CanvasEdit
  let contextRevision: string | null | undefined
  let characterTarget: Awaited<ReturnType<typeof prepareMcpNodeCharacterBinding>>['after'] | undefined
  if (edit.kind === 'configure-context') {
    const node = requireMcpNodeProjectContext(graph, edit.nodeId)
    const sourceSelection = await prepareMcpNodeContextSelection({ scope: owner.scope, worldGroupId: group?.id ?? null }, edit.selection)
    contextRevision = sourceSelection.revision
    const config = configureAuthoringProjectContext(node.config, edit.selection)
    edited = { graph: { ...graph, nodes: graph.nodes.map(item => item.id === node.id ? { ...item, config } : item) }, nodeId: node.id,
      before: readAuthoringProjectContextConfig(node.config), after: { kind: edit.selection.kind, sources: sourceSelection.sources } }
  } else if (edit.kind === 'bind-character') {
    const selected = requireMcpNodeCharacterDimension(graph, edit.nodeId)
    const { binding, before, after } = await prepareMcpNodeCharacterBinding({ scope: owner.scope, worldGroupId: group?.id ?? null, ...selected }, edit.target)
    characterTarget = after
    edited = { graph: { ...graph, nodes: graph.nodes.map(item => item.id === selected.node.id ? { ...item, binding } : item) }, nodeId: selected.node.id, before, after }
  } else if (edit.kind === 'configure-prompt') {
    const node = requireMcpNodePromptControl(graph, edit.nodeId)
    const { config, before, after } = await prepareMcpNodePromptChange(node, edit.change)
    edited = { graph: { ...graph, nodes: graph.nodes.map(item => item.id === node.id ? { ...item, config } : item) }, nodeId: node.id, before, after }
  } else if (edit.kind === 'configure-quality-revision') {
    const node = requireMcpNodeQualityRevision(graph, edit.nodeId)
    const { config, before, after } = await prepareMcpNodeQualityRevisionSelection({ scope: owner.scope, worldGroupId: group?.id ?? null, node }, edit)
    edited = { graph: { ...graph, nodes: graph.nodes.map(item => item.id === node.id ? { ...item, config } : item) }, nodeId: node.id, before, after }
  } else edited = graphEdit(graph, edit, operationId)
  const review: NodeFlowReview = { label: row.name, group: group?.name, action: edit.kind, before: edited.before, after: edited.after }
  const changed = canonicalStringify(graph) !== canonicalStringify(edited.graph)
  const graphJson = changed ? JSON.stringify({ ...JSON.parse(row.graphJson.trim() || '{}'), ...edited.graph }) : row.graphJson
  return { row, group, next: { ...row, graphJson }, review, changed, nodeId: edited.nodeId, edgeId: edited.edgeId,
    groupId: edited.groupId, copiedNodeIds: edited.copiedNodeIds, contextRevision, characterTarget }
}

export async function recoverMcpNodeFlowChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const data = proof?.receipt.nodeFlowChange
  if (!proof || !data) return undefined
  return { ...data, changed: true, expectedRevision: proof.receipt.postStateHash, snapshotId: proof.snapshotId, path: workPath(owner, 'visual-workflows') }
}

export async function writeMcpNodeFlow(owner: Owner, auth: McpAuthorization, input: Create | Edit, operationId: string, approvalHash: string) {
  const persist = () => persistMcpNodeFlow(owner, auth, input, operationId, approvalHash)
  if (!('flowId' in input)) return persist()
  // Verify ownership before reserving the original graph's native execution slot.
  await readMcpNodeFlow(owner, input)
  try { return await withAuthoringExecutionOwner(input.flowId, persist) }
  catch (error) {
    if (error instanceof AuthoringFlowBusyError) throw new McpActionError('conflict', new ProjectCopyText('/source_4acd83b547011990edcb67e5', 'Finish the active run or candidate adoption before editing this node graph.'))
    throw error
  }
}

function usesWorkTemplateLength(input: Create | Edit) {
  return 'edit' in input && input.edit.kind === 'apply-official-template' && input.edit.templateId === 'short-novel'
}

async function persistMcpNodeFlow(owner: Owner, auth: McpAuthorization, input: Create | Edit, operationId: string, approvalHash: string) {
  const creating = 'preset' in input ? await previewMcpNodeFlowCreate(owner, input) : undefined
  const editing = 'flowId' in input ? await previewMcpNodeFlowEdit(owner, input, operationId) : undefined
  const group = creating?.group ?? editing?.group
  const conflict = () => new McpActionError('conflict', new ProjectCopyText('/source_e1cdf8eed0cb313372353a50', 'The original graph, Work or World group changed after review.'))
  const usesWordCount = usesWorkTemplateLength(input)
  const context = 'edit' in input && input.edit.kind === 'configure-context' ? input.edit.selection : undefined
  const characterTarget = editing?.characterTarget
  const promptBinding = 'edit' in input && input.edit.kind === 'configure-prompt' && input.edit.change.kind === 'bind' ? input.edit.change : undefined
  const qualityRevision = 'edit' in input && input.edit.kind === 'configure-quality-revision' ? input.edit : undefined
  const hash = creating?.approvalHash ?? await hashCanonicalValue({ revision: input.expectedRevision, group,
    ...(usesWordCount && { wordCount: owner.work.targetWordCount }), ...(context && { contextRevision: editing?.contextRevision }) })
  if (hash !== approvalHash) throw conflict()
  if (editing && !editing.changed) return { flowId: editing.row.id, changed: false, expectedRevision: input.expectedRevision }
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const scope = owner.scope
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_900048616d4691e563813a5f'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  if (creating?.source && creating.source !== (await captureWorkspaceContentRevisionV1({ scope, worldGroupId: group?.id ?? null })).vectorHash) throw conflict()
  const authority: NodeFlowWriteAuthority = {
    scope,
    tables: promptBinding ? [db.promptTemplates]
      : qualityRevision || (context?.kind === 'exact' && context.keys.length) ? projectScopedTables().map(spec => spec.table)
        : characterTarget ? [db.characters] : [],
    assertCurrent: async transaction => {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      const baseline = editing ? await db.nodeFlows.get(editing.row.id) : await readFlows(owner)
      const currentGroup = await readGroup(owner, group?.id)
      const revision = await Dexie.waitFor(hashCanonicalValue(baseline))
      const work = creating || usesWordCount ? await db.works.get(scope.workId) : undefined
      const contextRevision = context ? (await prepareMcpNodeContextSelection({ scope, worldGroupId: currentGroup?.id ?? null }, context)).revision : undefined
      if (promptBinding) await verifyMcpNodePromptBinding(promptBinding)
      const current = { revision, group: currentGroup,
        ...(creating && { source: creating.source }), ...((creating || usesWordCount) && { wordCount: work?.targetWordCount }),
        ...(context && { contextRevision }) }
      if (await Dexie.waitFor(hashCanonicalValue(current)) !== approvalHash) throw conflict()
      if (qualityRevision) {
        if (!baseline || Array.isArray(baseline)) throw conflict()
        const node = requireMcpNodeQualityRevision(parseMcpNodeCanvas(baseline.graphJson), qualityRevision.nodeId)
        await prepareMcpNodeQualityRevisionSelection({ scope, worldGroupId: currentGroup?.id ?? null, node }, qualityRevision)
      }
      if (characterTarget) await assertMcpNodeCharacterBindingCurrent(scope, characterTarget, transaction)
    },
    record: async (saved, transaction) => {
      const expected = editing?.next
      const expectedGraph = expected?.graphJson ?? JSON.stringify(creating?.built.graph)
      if (saved.id === undefined || (saved.worldGroupId ?? null) !== (group?.id ?? null) || saved.name !== (expected?.name ?? creating?.built.name)
        || saved.description !== (expected?.description ?? creating?.built.description)
        || saved.graphJson !== (creating ? expectedGraph : safeAuthoringGraphJson(expectedGraph))) throw new ProjectCopyError('/source_3f34df48b4a130cb1c7052ad', 'The original node graph could not be verified.')
      const postStateHash = await Dexie.waitFor(hashCanonicalValue(saved))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1, postStateHash,
        nodeFlowChange: { flowId: saved.id, action: creating ? 'create' : 'edit', nodeId: editing?.nodeId, edgeId: editing?.edgeId,
          groupId: editing?.groupId, copiedNodeIds: editing?.copiedNodeIds, officialTemplateId: editing?.officialTemplateId } }, transaction)
    },
  }
  const store = useNodeFlowStore.getState()
  if (creating) await store.createFlow(scope.projectId, group?.id ?? null, creating.built, authority)
  else if (editing) await store.saveFlow(editing.next, authority)
  const result = await recoverMcpNodeFlowChange(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_550787796357e6629b6c860c', 'The original node graph receipt could not be verified.')
  return result
}

export async function getMcpNodeFlowEditApproval(owner: Owner, input: Edit, operationId: string) {
  const plan = await previewMcpNodeFlowEdit(owner, input, operationId)
  return { review: plan.review, approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, group: plan.group,
    ...(usesWorkTemplateLength(input) && { wordCount: owner.work.targetWordCount }),
    ...(input.edit.kind === 'configure-context' && { contextRevision: plan.contextRevision }) }) }
}

export async function previewMcpNodeFlowRemoval(owner: Owner, input: Read) {
  const flow = await readMcpNodeFlow(owner, input)
  const changes = await readMcpRegisteredCascade(owner.scope, 'nodeFlows', flow.id)
  const review: NodeFlowReview = { label: flow.name, action: 'remove', affected: describeMcpRegisteredCascade(changes) }
  return { review, changes, approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, changes }) }
}

export async function removeMcpNodeFlow(owner: Owner, auth: McpAuthorization, input: Read, operationId: string, approvalHash: string) {
  return withAuthoringExecutionOwner(input.flowId, async () => {
    const preview = await previewMcpNodeFlowRemoval(owner, input)
    const conflict = () => new McpActionError('conflict', new ProjectCopyText('/source_f36bbe091a9dd1cf70a898ba', 'The original graph or attached run records changed after review.'))
    if (preview.approvalHash !== approvalHash) throw conflict()
    const scope = owner.scope
    const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
    const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_e8bc9d6cd4480f5eda0f50c1'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
    const authority: NodeFlowWriteAuthority = {
      scope,
      assertCurrent: async () => {
        await assertCommitAuthority()
        const flow = await requireFlow(owner, input.flowId)
        const revision = await Dexie.waitFor(hashCanonicalValue(flow))
        const changes = await readMcpRegisteredCascade(scope, 'nodeFlows', input.flowId)
        if (await Dexie.waitFor(hashCanonicalValue({ revision, changes })) !== approvalHash) throw conflict()
      },
      record: async () => {
        const observed = await verifyMcpRegisteredCascade(preview.changes)
        const postStateHash = await Dexie.waitFor(hashCanonicalValue({ removedFlowId: input.flowId, observed }))
        await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1 + observed.length, changeCount: 1, postStateHash,
          nodeFlowChange: { flowId: input.flowId, action: 'remove', affected: observed.map(({ table, id, action }) => ({ table, id, action })) } })
      },
    }
    await useNodeFlowStore.getState().removeFlow(input.flowId, authority)
    const result = await recoverMcpNodeFlowChange(owner, operationId)
    if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_ad1e5df434a2ca2160617bf2', 'The original node graph removal could not be verified.')
    return result
  }, true)
}

export async function listMcpNodeRuns(owner: Owner, flowId: number, afterRunId?: number) {
  await requireFlow(owner, flowId)
  const rows = (await readOwnedRows<NodeRunRecord>(owner.scope, 'nodeRuns', { owner: 'work' }))
    .filter((row): row is NodeRunRecord & { id: number } => row.flowId === flowId && row.id !== undefined).sort((left, right) => left.id - right.id)
  if (afterRunId !== undefined && !rows.some(row => row.id === afterRunId)) throw mcpUnavailable()
  const remaining = rows.filter(row => afterRunId === undefined || row.id > afterRunId)
  const page = remaining.slice(0, 30)
  return { flowId, nextAfterRunId: remaining.length > page.length ? page[page.length - 1].id : null,
    runs: await Promise.all(page.map(async row => ({ runId: row.id, status: row.status, startedAt: row.startedAt, updatedAt: row.updatedAt,
      expectedRevision: await hashCanonicalValue(row) }))) }
}

export async function readMcpNodeRunIdentity(owner: Owner, input: Pick<RunRead, 'flowId' | 'runId'>) {
  const flow = await requireFlow(owner, input.flowId)
  const row = await db.nodeRuns.get(input.runId)
  if (!row || row.flowId !== flow.id || !await assertRecordInScope(owner.scope, 'nodeRuns', row, { owner: 'work' })) throw mcpUnavailable()
  return { flow, row }
}

export async function readMcpNodeRun(owner: Owner, input: Pick<RunRead, 'flowId' | 'runId' | 'expectedRevision'>) {
  const { flow, row } = await readMcpNodeRunIdentity(owner, input)
  if (await hashCanonicalValue(row) !== input.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_d4a854e3d502f89658863fb9', 'Read the original node run revision.'))
  return { flow, row }
}

export async function readMcpNodeRunPart(owner: Owner, input: RunRead) {
  const { flow, row } = await readMcpNodeRun(owner, input)
  const parts = { inputs: row.inputSnapshotsJson, results: row.nodeResultsJson, plan: row.executionPlanJson, graph: row.graphSnapshotJson }
  const selected = parts[input.part]
  if (!selected) throw mcpUnavailable()
  return { flow, row, part: input.part, content: nativeNodeJsonForDisclosure(selected) }
}
