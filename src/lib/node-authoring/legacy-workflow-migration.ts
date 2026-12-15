import { AUTHORING_NODE_CATALOG, defaultConfigForTemplate } from './catalog'
import { authoringDomainActionBindingV1 } from './domain-action-registry'
import { emptyAuthoringGraph, type AuthoringNodeGraph, type AuthoringNodeTemplate, type AuthoringPortDefinition } from './contracts'
import { validateAuthoringGraph, type AuthoringGraphIssue } from './graph'
import { compileWorkflowGraph } from '../workflow/graph'
import type { PromptWorkflow, SaveTarget } from '../types/workflow'
import { db } from '../db/schema'
import type { Table, Transaction } from 'dexie'
import { resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { canonicalStringify } from '../agent/run/hash'
import type { LangCode } from '../../i18n/catalog'
import { translateWorkflowUi, workflowFailureText, WorkflowUiError, type WorkflowUiKey } from '../../i18n/workflow-ui'
import { prepareBuiltinWorkflowLocale, resolveBuiltinWorkflow } from '../../i18n/builtin-workflows'
import type { NodeFlow, WorkspaceScope } from '../types'

function sameTarget(template: AuthoringNodeTemplate, target: SaveTarget | undefined): boolean {
  if (!target) return true
  if (target.type === 'worldview-field' || target.type === 'storyCore-field' || target.type === 'creativeRules-field') {
    const table = { 'worldview-field': 'worldviews', 'storyCore-field': 'storyCores', 'creativeRules-field': 'creativeRules' }[target.type]
    return target.mode !== 'append' && template.writes?.target === table && !!template.writes.fields?.includes(target.field)
  }
  const table = { 'create-characters': 'characters', 'create-outline-nodes': 'outlineNodes', 'create-foreshadows': 'foreshadows' }[target.type]
  return template.writes?.target === table
}

const FORMAL_LABEL_KEYS: Readonly<Record<string, WorkflowUiKey>> = {
  'world.origin': 'field_worldOrigin', 'world.power': 'field_powerHierarchy',
  'story.logline': 'field_logline', 'story.concept': 'field_concept', 'story.theme': 'field_theme',
  'story.conflict': 'field_centralConflict', 'story.main-plot': 'field_mainPlot',
  'continuity.storyline': 'formal_story_arc',
  'world.divinity': 'formal_world_divinity',
  'world.structure': 'formal_world_structure',
  'world.dimensions': 'formal_world_dimensions',
  'world.terrain': 'formal_world_terrain',
  'world.region-size': 'formal_world_region_size',
  'world.waterways': 'formal_world_waterways',
  'world.climate': 'formal_world_climate',
  'world.resources-overview': 'formal_world_resources_overview',
  'world.resources-detail': 'formal_world_resources_detail',
  'world.races': 'formal_world_races',
  'world.factions': 'formal_world_factions',
  'world.politics': 'formal_world_politics',
  'world.economy': 'formal_world_economy',
  'world.culture': 'formal_world_culture',
  'world.conflicts': 'formal_world_conflicts',
  'world.items': 'formal_world_items',
  'story.pattern': 'formal_story_pattern',
  'story.sub-plots': 'formal_story_sub_plots',
  'character.profile': 'formal_character_profile',
  'character.relation': 'formal_character_relation',
  'story.arc': 'formal_story_arc',
  'outline.volume': 'formal_outline_volume',
  'outline.chapter': 'formal_outline_chapter',
  'outline.plan': 'formal_outline_plan',
  'chapter.prose': 'formal_chapter_prose',
  'chapter.quality-review': 'formal_chapter_quality_review',
  'chapter.quality-revision': 'formal_chapter_quality_revision',
  'chapter.organize': 'formal_chapter_organize',
  'continuity.fact': 'formal_continuity_fact',
}

const PORT_LABEL_KEYS: Readonly<Record<string, WorkflowUiKey>> = {
  context: 'port_context', 'ai-profile': 'port_aiProfile', prompt: 'port_prompt', temperature: 'port_temperature',
  'max-tokens': 'port_maxTokens', 'word-count': 'port_wordCount', 'context-budget': 'port_contextBudget',
  'candidate-count': 'port_candidateCount', candidate: 'port_candidate', volume: 'port_volume',
  chapter: 'port_chapter', plan: 'port_plan', report: 'port_report',
  'volume-count': 'port_volumeCount', 'chapter-count': 'port_chapterCount',
}
function translatedPorts(template: AuthoringNodeTemplate, ports: AuthoringPortDefinition[], locale: LangCode) {
  if (locale === 'zh-CN') return structuredClone(ports)
  return ports.map(port => {
    let key = PORT_LABEL_KEYS[port.id]
    if (template.id === 'chapter.organize' && port.id === 'chapter') key = 'port_targetChapter'
    if (template.id === 'chapter.organize' && port.id === 'candidate') key = 'port_sixDomains'
    if (template.id === 'chapter.quality-review' && port.id === 'chapter') key = 'port_savedChapter'
    if (template.id === 'chapter.quality-review' && port.id === 'prompt') key = 'port_reviewPrompt'
    if (template.id === 'chapter.quality-revision' && port.id === 'report') key = 'port_selectedReport'
    if (template.id === 'chapter.quality-revision' && port.id === 'prompt') key = 'port_revisionPrompt'
    if (template.id === 'chapter.quality-revision' && port.id === 'candidate') key = 'port_revisedCandidate'
    if (!key) throw new WorkflowUiError('conversion_labelUnavailable', { id: `${template.id}.${port.id}` })
    return { ...structuredClone(port), label: translateWorkflowUi(locale, key) }
  })
}

function formalGraphFailure(issue: AuthoringGraphIssue, graph: AuthoringNodeGraph): WorkflowUiError {
  const node = graph.nodes.find(node => node.id === issue.nodeId)
  const edge = graph.edges.find(edge => edge.id === issue.edgeId)
  const source = graph.nodes.find(node => node.id === edge?.sourceNodeId)
  const target = graph.nodes.find(node => node.id === edge?.targetNodeId)
  const label = node?.title ?? source?.title ?? issue.nodeId ?? '—'
  const id = issue.edgeId ?? issue.nodeId ?? '—'
  switch (issue.code) {
    case 'version': return new WorkflowUiError('formalGraph_version')
    case 'node-id': return new WorkflowUiError('formalGraph_nodeId', { id })
    case 'template': return new WorkflowUiError('formalGraph_template', { id: node?.templateId ?? id })
    case 'position': return new WorkflowUiError('formalGraph_position', { label })
    case 'port-id': return new WorkflowUiError('formalGraph_portId', { label })
    case 'edge-id': return new WorkflowUiError('formalGraph_edgeId', { id })
    case 'dangling-edge': return new WorkflowUiError('formalGraph_dangling', { id })
    case 'self-edge': return new WorkflowUiError('formalGraph_self', { label })
    case 'missing-port': return new WorkflowUiError('formalGraph_missingPort', { id })
    case 'type-mismatch': return new WorkflowUiError('formalGraph_mismatch', {
      source: `${source?.title ?? edge?.sourceNodeId}.${source?.outputs.find(port => port.id === edge?.sourcePortId)?.label ?? edge?.sourcePortId}`,
      target: `${target?.title ?? edge?.targetNodeId}.${target?.inputs.find(port => port.id === edge?.targetPortId)?.label ?? edge?.targetPortId}`,
    })
    case 'duplicate-edge': return new WorkflowUiError('formalGraph_duplicate', { id })
    case 'cycle': return new WorkflowUiError('formalGraph_cycle')
    case 'required-port':
    case 'single-port': {
      const ports = node?.inputs.filter(port => {
        const count = graph.edges.filter(edge => edge.targetNodeId === node.id && edge.targetPortId === port.id).length
        return issue.code === 'required-port' ? port.required && count === 0 : !port.multiple && count > 1
      }).map(port => port.label).join(', ') ?? '—'
      return new WorkflowUiError(issue.code === 'required-port' ? 'formalGraph_required' : 'formalGraph_single', { label, ports })
    }
    default: return new WorkflowUiError('conversion_graphIssue', { code: issue.code, node: issue.nodeId ?? '—', edge: issue.edgeId ?? '—' })
  }
}

export function previewLegacyWorkflowMigrationV1(workflow: PromptWorkflow, locale: LangCode = 'zh-CN'): {
  graph: AuthoringNodeGraph; issues: string[]; mappings: string[]; failures: WorkflowUiError[]
} {
  const graph = emptyAuthoringGraph(); const failures: WorkflowUiError[] = []; const mappings: string[] = []
  const result = () => ({ graph, issues: [...new Set(failures.map(error => workflowFailureText(locale, error)))], mappings, failures })
  try { compileWorkflowGraph(workflow) } catch (error) {
    failures.push(error instanceof WorkflowUiError ? error : new WorkflowUiError('operationFailed'))
    return result()
  }
  for (const step of workflow.steps) {
    const candidates = AUTHORING_NODE_CATALOG.filter(template => template.promptModuleKey === step.promptModuleKey
      && authoringDomainActionBindingV1(template)?.mode === 'formal-domain-action' && sameTarget(template, step.saveTarget))
    if (candidates.length !== 1) {
      failures.push(new WorkflowUiError(candidates.length ? 'conversion_multiple' : 'conversion_noEquivalent', { label: step.label, module: step.promptModuleKey }))
      continue
    }
    const template = candidates[0]
    const labelKey = FORMAL_LABEL_KEYS[template.id]
    if (locale !== 'zh-CN' && !labelKey) {
      failures.push(new WorkflowUiError('conversion_labelUnavailable', { id: template.id })); continue
    }
    if (step.templateId != null) failures.push(new WorkflowUiError('conversion_template', { label: step.label, id: step.templateId }))
    if (Object.keys(step.parameterValues ?? {}).length || Object.keys(step.inputValues ?? {}).length) failures.push(new WorkflowUiError('conversion_values', { label: step.label }))
    for (const [source, variable] of Object.entries(step.inputMapping ?? {})) {
      if (source !== 'previousOutput' || variable !== 'worldContext') failures.push(new WorkflowUiError('conversion_mapping', { label: step.label, source, variable }))
    }
    let inputs: AuthoringPortDefinition[]; let outputs: AuthoringPortDefinition[]
    try { inputs = translatedPorts(template, template.inputs, locale); outputs = translatedPorts(template, template.outputs, locale) }
    catch (error) { failures.push(error instanceof WorkflowUiError ? error : new WorkflowUiError('operationFailed')); continue }
    const position = workflow.graph.nodes.find(node => node.stepId === step.stepId)
    graph.nodes.push({ id: step.stepId, templateId: template.id, templateVersion: 1, title: step.label,
      x: position?.x ?? 0, y: position?.y ?? 0, config: { ...defaultConfigForTemplate(template), request: step.userHint ?? '' },
      inputs, outputs,
      note: translateWorkflowUi(locale, 'conversion_note') })
    const label = locale === 'zh-CN' ? template.label : translateWorkflowUi(locale, labelKey)
    mappings.push(`${step.label} → ${label}`)
  }
  for (const edge of workflow.graph.edges) {
    if (edge.targetVariable !== 'worldContext') {
      failures.push(new WorkflowUiError('conversion_edge', { id: edge.edgeId, variable: edge.targetVariable })); continue
    }
    graph.edges.push({ id: edge.edgeId, sourceNodeId: edge.sourceStepId, sourcePortId: 'candidate', targetNodeId: edge.targetStepId, targetPortId: 'context', mapping: { mode: 'full', missingPolicy: 'block', refreshPolicy: 'live' } })
  }
  if (workflow.graph.viewport) graph.viewport = { ...workflow.graph.viewport }
  failures.push(...validateAuthoringGraph(graph).map(issue => formalGraphFailure(issue, graph)))
  if (!graph.nodes.length) failures.push(new WorkflowUiError('conversion_empty'))
  return result()
}

export interface LegacyWorkflowMigrationAuthorityV1 {
  signal: AbortSignal
  transactionTables: Table[]
  assertCurrent: (scope: WorkspaceScope, transaction: Transaction) => Promise<void>
  record: (saved: NodeFlow & { id: number }, transaction: Transaction) => Promise<void>
}

/** Copy only. Never remove or rewrite a legacy template, run output, or Canon record. */
export async function migrateLegacyWorkflowV1(workflow: PromptWorkflow, projectId: number, worldGroupId: number | null,
  authority?: LegacyWorkflowMigrationAuthorityV1, locale: LangCode = 'zh-CN') {
  const original = structuredClone(workflow)
  const scope = await resolveScope({ projectId })
  await prepareBuiltinWorkflowLocale(locale)
  const view = resolveBuiltinWorkflow(original, locale)
  const preview = previewLegacyWorkflowMigrationV1(view, locale)
  if (preview.failures.length) throw new WorkflowUiError('graphInvalid', undefined, preview.failures)
  return db.transaction('rw', scopeTransactionTables(db.promptWorkflows, db.nodeFlows, ...(authority?.transactionTables ?? [])), async transaction => {
    if (original.id == null || canonicalStringify(await db.promptWorkflows.get(original.id)) !== canonicalStringify(original)) throw new WorkflowUiError('conversion_changed')
    if (canonicalStringify(await resolveScope({ projectId })) !== canonicalStringify(scope)) throw new WorkflowUiError('conversion_scope')
    const abort = () => transaction.abort()
    authority?.signal.addEventListener('abort', abort, { once: true })
    try {
      await authority?.assertCurrent(scope, transaction)
      const now = Date.now()
      const row = stampNewRecord(scope, 'nodeFlows', { projectId, worldGroupId,
        name: translateWorkflowUi(locale, 'conversion_name', { name: view.name }),
      description: translateWorkflowUi(locale, 'conversion_description', { id: original.id, description: view.description }),
        graphJson: JSON.stringify(preview.graph), createdAt: now, updatedAt: now }, { owner: 'work' })
      const id = await db.nodeFlows.add(row)
      await authority?.record({ ...row, id }, transaction)
      await authority?.assertCurrent(scope, transaction)
      return id
    } finally {
      authority?.signal.removeEventListener('abort', abort)
    }
  })
}
