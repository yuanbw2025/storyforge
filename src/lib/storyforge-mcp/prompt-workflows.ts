import { getLang } from '../../i18n'
import { resolveBuiltinWorkflow } from '../../i18n/builtin-workflows'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useWorkflowStore, type WorkflowWriteAuthority } from '../../stores/workflow'
import { encodePromptTemplateExchange } from '../ai/prompt-template-exchange'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { db } from '../db/schema'
import type { PromptWorkflow } from '../types/workflow'
import { parseImportedWorkflow, serializeWorkflows } from '../workflow/import-export'
import { McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertPromptAuthority } from './prompt-assets'

type List = McpToolArguments['storyforge_device_workflow_list']
type Read = McpToolArguments['storyforge_device_workflow_read']
type Change = McpToolArguments['storyforge_device_workflow_change']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_0222892faab9f93c6d52bba9', 'The prompt workflow changed. Inspect its current revision.'))

// Only presentation reads use the localized view. Export, revisions and
// authoring continue to use the exact stored record.
export function workflowDisplayName(row: PromptWorkflow) {
  return resolveBuiltinWorkflow(row, getLang()).name
}

function workflowSummary(row: PromptWorkflow) {
  return { workflowId: row.id!, name: workflowDisplayName(row), scope: row.scope, default: row.isDefault === true,
    stepCount: row.steps.length, updatedAt: row.updatedAt }
}

export async function listMcpPromptWorkflows(auth: McpAuthorization, input: List) {
  assertPromptAuthority(auth)
  await useWorkflowStore.getState().init()
  const rows = (await db.promptWorkflows.toArray()).filter(row => input.scope === undefined || row.scope === input.scope)
  const offset = input.offset ?? 0
  const workflows = await Promise.all(rows.slice(offset, offset + 100).map(async row => ({
    ...workflowSummary(row), expectedRevision: await sha256Text(JSON.stringify(row)),
  })))
  assertPromptAuthority(auth)
  return { workflows, nextOffset: offset + 100 < rows.length ? offset + 100 : null }
}

export async function inspectPromptWorkflow(workflowId: number, expectedRevision: string) {
  const row = await db.promptWorkflows.get(workflowId)
  if (!row) throw mcpUnavailable()
  if (await sha256Text(JSON.stringify(row)) !== expectedRevision) throw changed()
  return row
}

export async function previewMcpPromptWorkflowRead(auth: McpAuthorization, input: Read) {
  assertPromptAuthority(auth)
  const row = await inspectPromptWorkflow(input.workflowId, input.expectedRevision)
  assertPromptAuthority(auth)
  return { kind: 'read' as const, target: workflowDisplayName(row), stepCount: row.steps.length }
}

export async function readMcpPromptWorkflow(auth: McpAuthorization, input: Read) {
  assertPromptAuthority(auth)
  const row = await inspectPromptWorkflow(input.workflowId, input.expectedRevision)
  assertPromptAuthority(auth)
  return { workflow: workflowSummary(row), content: serializeWorkflows([row]), filename: 'storyforge-workflow-' + row.id + '.json' }
}

export async function prepareMcpLibraryExport(auth: McpAuthorization, { library }: McpToolArguments['storyforge_device_prompt_export_all']) {
  assertPromptAuthority(auth)
  if (library === 'workflows') await useWorkflowStore.getState().init()
  const { content, names } = library === 'workflows'
    ? await db.promptWorkflows.toArray().then(rows => ({ content: serializeWorkflows(rows), names: rows.map(row => row.name) }))
    : await db.promptTemplates.toArray().then(rows => ({ content: encodePromptTemplateExchange(rows), names: rows.map(row => row.name) }))
  const revision = await sha256Text(content)
  assertPromptAuthority(auth)
  const name = library === 'templates' ? 'prompts' : 'workflows'
  return { content, filename: 'storyforge-' + name + '-' + new Date().toISOString().slice(0, 10) + '.json',
    review: { library, revision, names } }
}

function workflowContent(value: unknown): PromptWorkflow {
  let workflow: PromptWorkflow | null = null
  try { workflow = parseImportedWorkflow(value) } catch { /* Keep parser details in the application. */ }
  if (!workflow) throw new McpActionError('invalid_input', new ProjectCopyText('/source_c8b5df5e0e048daf74c4a85b', 'Provide a workflow in the native StoryForge exchange format.'))
  return workflow
}

async function planWorkflowChange(auth: McpAuthorization, input: Change) {
  assertPromptAuthority(auth)
  const { change } = input
  const target = 'workflowId' in change ? await inspectPromptWorkflow(change.workflowId, change.expectedRevision) : undefined
  if (change.kind === 'delete' && target?.scope !== 'user') throw mcpUnavailable()
  const content = 'content' in change ? workflowContent(change.content) : undefined
  assertPromptAuthority(auth)
  return { target, content, review: { kind: change.kind, target: target ? workflowDisplayName(target) : content!.name,
    stepCount: content?.steps.length ?? target!.steps.length, content,
    ...(change.kind === 'clone' && { nextName: change.name }) } }
}

export async function previewMcpPromptWorkflowChange(auth: McpAuthorization, input: Change) {
  return (await planWorkflowChange(auth, input)).review
}

export async function recoverMcpPromptWorkflowChange(auth: McpAuthorization, operationId: string) {
  assertPromptAuthority(auth)
  const workflow = await db.promptWorkflows.filter(row => row.lastAuthorOperationId === operationId).first()
  assertPromptAuthority(auth)
  if (workflow) return { workflow: workflowSummary(workflow), operationId }
}

export async function changeMcpPromptWorkflow(auth: McpAuthorization, input: Change, operationId: string) {
  const { target, content } = await planWorkflowChange(auth, input)
  const expected = JSON.stringify(target)
  const authority: WorkflowWriteAuthority = {
    signal: auth.signal, operationId, assertAuthorized: () => assertPromptAuthority(auth),
    assertCurrent: current => { if (JSON.stringify(current) !== expected) throw changed() },
  }
  const store = useWorkflowStore.getState()
  const { change } = input
  try {
    switch (change.kind) {
      case 'create':
        await store.save(content!, authority)
        break
      case 'replace':
        await store.save({ ...content!, id: target!.id, scope: target!.scope, isDefault: target!.isDefault,
          createdAt: target!.createdAt }, authority)
        break
      case 'clone':
        await store.clone(change.workflowId, change.name, authority)
        break
      case 'delete':
        await store.remove(change.workflowId, authority)
        assertPromptAuthority(auth)
        if (await db.promptWorkflows.get(change.workflowId)) throw changed()
        return { deletedWorkflowId: change.workflowId }
    }
  } catch (error) {
    if (auth.signal.aborted) throw mcpUnavailable()
    throw error
  }
  const actual = await recoverMcpPromptWorkflowChange(auth, operationId)
  if (!actual) throw new ProjectCopyError('/source_f03ca0b334ac6d8f9db6617c', 'The exact native prompt workflow acknowledgement could not be verified.')
  return actual
}

export type McpPromptWorkflowReview = Awaited<ReturnType<typeof previewMcpPromptWorkflowRead> | ReturnType<typeof previewMcpPromptWorkflowChange>>
