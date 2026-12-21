import { ProjectCopyText } from '../../i18n/project-copy-value'
import { flushSync } from 'react-dom'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { isVisibleMarkdownControl, listMountedMarkdownSources } from '../editor/mounted-markdown-source'
import { readMountedProjectSection } from '../workspace/mounted-project-section'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpNovelOwner } from './chapters'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Source = ReturnType<typeof listMountedMarkdownSources>[number]
type Selection = McpToolArguments['storyforge_work_markdown_source_copy']
type Change = McpToolArguments['storyforge_work_markdown_source_view']

function mounted(owner: Owner) {
  assertMcpNovelOwner(owner)
  const section = readMountedProjectSection(owner.scope)
  return section ? listMountedMarkdownSources(owner.scope) : []
}

function describeSource(source: Source) {
  const { id: sourceId, label, field, value, mode } = source
  const canEdit = Boolean(source.editor)
  const target = field && { table: field.table, field: field.field, worldGroupId: field.worldGroupId,
    ...('recordId' in field && { recordId: field.recordId }), ...('entryId' in field && { entryId: field.entryId }) }
  const revision = hashCanonicalValueInTransactionV1({ sourceId, label, field, value, mode, canEdit })
  return { sourceId, label, mode, revision, canEdit, ...(target && { target }) }
}

export function listMcpMarkdownSources(owner: Owner) {
  return { sources: mounted(owner).map(describeSource) }
}

function changedSource() {
  return new McpActionError('conflict', new ProjectCopyText('/source_349b9ca04d2a210e1e6e0204', 'The Markdown reader changed or closed. Find the current source in this StoryForge window.'))
}

export function readMcpMarkdownSource(owner: Owner, selection: Selection) {
  const source = mounted(owner).find(item => item.id === selection.sourceId)
  if (!source || describeSource(source).revision !== selection.expectedRevision) throw changedSource()
  return source
}

export function readMcpEditableMarkdownSource(owner: Owner, selection: Selection) {
  const source = readMcpMarkdownSource(owner, selection)
  if (!source.editor) throw mcpUnavailable()
  return { source, editor: source.editor }
}

export async function openMcpMarkdownEditor(owner: Owner, auth: McpAuthorization, selection: Selection): Promise<McpResult> {
  await assertWorkspaceCommitAuthority(auth)
  const { source, editor } = readMcpEditableMarkdownSource(owner, selection)
  const { label, target } = describeSource(source)
  assertMcpAuthorization(auth)
  flushSync(editor.open)
  const control = editor.read()
  // Native textareas expose CRLF and CR as LF through their value property.
  if (source.element.isConnected || !control || !isVisibleMarkdownControl(control) || control.disabled || control.readOnly
    || control.value !== source.value.replace(/\r\n?/g, '\n') || !readMountedProjectSection(owner.scope)) {
    return { state: 'needs_verification', message: 'Check the Markdown editor in the connected StoryForge window.' }
  }
  return { state: 'completed', result: { sourceId: source.id, sourceRevision: selection.expectedRevision,
    label, mode: 'editing', windowLocal: true, ...(target && { target }) } }
}

export async function applyMcpMarkdownSourceView(owner: Owner, auth: McpAuthorization, change: Change) {
  await assertWorkspaceCommitAuthority(auth)
  const before = readMcpMarkdownSource(owner, change)
  assertMcpAuthorization(auth)
  flushSync(() => before.setMode(change.mode))
  const after = mounted(owner).find(source => source.id === before.id)
  if (!after || after.element !== before.element || after.mode !== change.mode || after.value !== before.value
    || (change.mode === 'source' && after.element.querySelector('[data-markdown-source]')?.textContent !== before.value)) {
    throw changedSource()
  }
  return { status: describeSource(after),
    ...(change.mode === 'source' && { original: new Blob([after.value], { type: 'text/markdown;charset=utf-8' }) }) }
}
