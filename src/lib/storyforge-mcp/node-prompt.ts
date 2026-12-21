import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { usePromptStore } from '../../stores/prompt'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { db } from '../db/schema'
import type { AuthoringNodeGraph, AuthoringNodeInstance } from '../node-authoring/contracts'
import { bindAuthoringPromptControl, editAuthoringPromptControl, readAuthoringPromptControlSnapshot,
  type AuthoringPromptControlEdit } from '../node-authoring/prompt-control-config'
import { isRetiredPromptModuleKey, type PromptTemplate } from '../types/prompt'
import { McpActionError, mcpUnavailable } from './authorization'

type Catalog = McpToolArguments['storyforge_node_prompt_catalog']
type Change = Extract<McpToolArguments['storyforge_node_flow_edit']['edit'], { kind: 'configure-prompt' }>['change']
type Binding = Extract<Change, { kind: 'bind' }>
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_0b98fc0304e10f7c42cb9a21', 'The selectable source template changed. Read its current revision.'))

export function requireMcpNodePromptControl(graph: AuthoringNodeGraph, nodeId: string) {
  const node = graph.nodes.find(item => item.id === nodeId)
  if (node?.templateId !== 'control.prompt') throw mcpUnavailable()
  return node
}

function listable(row: PromptTemplate) {
  return row.id != null && !isRetiredPromptModuleKey(row.moduleKey)
}

function templateIdentity(row: PromptTemplate) {
  return { templateId: row.id, name: row.name, moduleKey: row.moduleKey, scope: row.scope, templateRevision: hash(row) }
}

async function preparePromptLibrary() {
  const store = usePromptStore.getState()
  if (!store.loaded) await store.init()
}

export async function describeMcpNodePromptControl(node: AuthoringNodeInstance, input: Catalog) {
  await preparePromptLibrary()
  const query = input.query?.toLocaleLowerCase()
  const templates = (await db.promptTemplates.toArray()).filter(row => listable(row)
    && (!query || `${row.name} ${row.moduleKey}`.toLocaleLowerCase().includes(query)))
    .sort((left, right) => left.id! - right.id!).map(templateIdentity)
  const catalogRevision = hash(templates)
  if ((input.catalogRevision !== undefined || input.afterTemplateId !== undefined) && input.catalogRevision !== catalogRevision) throw changed()
  const cursor = input.afterTemplateId === undefined ? -1 : templates.findIndex(row => row.templateId === input.afterTemplateId)
  if (input.afterTemplateId !== undefined && cursor < 0) throw mcpUnavailable()
  const page = templates.slice(cursor + 1, cursor + 26)
  const snapshot = readAuthoringPromptControlSnapshot(node.config)
  return { flowId: input.flowId, nodeId: node.id, expectedRevision: input.expectedRevision, catalogRevision, templates: page,
    nextAfterTemplateId: templates.length > cursor + 1 + page.length ? page[page.length - 1].templateId : null,
    selectedTemplateId: String(node.config.templateId ?? ''), snapshot: snapshot ? templateIdentity(snapshot) : null,
    parameters: snapshot?.parameters?.map(({ key, label, type, options, min, max }) => ({ key, label, type, options, min, max })) ?? [],
    variables: snapshot?.variableBindings?.filter(item => item.manual || item.required)
      .map(({ variable, label, required }) => ({ variable, label, required })) ?? [] }
}

export async function verifyMcpNodePromptBinding(change: Binding) {
  const row = await db.promptTemplates.get(change.templateId)
  if (!row || !listable(row)) throw mcpUnavailable()
  if (hash(row) !== change.templateRevision) throw changed()
  return row
}

function validateEdit(snapshot: PromptTemplate, edit: AuthoringPromptControlEdit) {
  for (const [key, value] of Object.entries(edit.parameters ?? {})) {
    const parameter = snapshot.parameters?.find(item => item.key === key)
    const valid = parameter?.type === 'select' ? typeof value === 'string' && parameter.options?.includes(value)
      : parameter?.type === 'boolean' ? typeof value === 'boolean'
        : parameter?.type === 'text' ? typeof value === 'string'
          : parameter != null && typeof value === 'number' && (parameter.min == null || value >= parameter.min) && (parameter.max == null || value <= parameter.max)
    if (!valid) throw new McpActionError('invalid_input', new ProjectCopyText('/source_8701bbe44f0d241c1521f488', 'Provide a valid value for a declared prompt parameter.'))
  }
  const variables = snapshot.variableBindings?.filter(item => item.manual || item.required)
  if (Object.keys(edit.variables ?? {}).some(key => !variables?.some(item => item.variable === key))) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_f3d028d23760728c2c3ae315', 'Select a prompt variable that accepts author input.'))
  }
}

function forReview(config: Record<string, unknown>, fields?: AuthoringPromptControlEdit) {
  const snapshot = readAuthoringPromptControlSnapshot(config)
  return { template: snapshot ? templateIdentity(snapshot) : String(config.templateId ?? ''),
    ...((!fields || fields.system !== undefined) && { system: snapshot?.systemPrompt }),
    ...((!fields || fields.user !== undefined) && { user: snapshot?.userPromptTemplate }),
    ...(fields?.parameters && { parameters: config.parameterValues }), ...(fields?.variables && { variables: config.manualValues }),
    ...(fields?.supplement !== undefined && { supplement: config.supplement }) }
}

export async function prepareMcpNodePromptChange(node: AuthoringNodeInstance, change: Change) {
  if (change.kind === 'bind') {
    await preparePromptLibrary()
    const template = await verifyMcpNodePromptBinding(change)
    const config = bindAuthoringPromptControl(node.config, template)
    return { config, before: forReview(node.config), after: forReview(config) }
  }
  const snapshot = readAuthoringPromptControlSnapshot(node.config)
  if (snapshot) validateEdit(snapshot, change.fields)
  else if (Object.keys(change.fields).some(key => key !== 'supplement')) throw mcpUnavailable()
  const config = editAuthoringPromptControl(node.config, change.fields)
  return { config, before: forReview(node.config, change.fields), after: forReview(config, change.fields) }
}
