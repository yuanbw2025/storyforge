import { flushSync } from 'react-dom'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { listMountedMarkdownSources } from '../editor/mounted-markdown-source'
import { readMountedProjectSection } from '../workspace/mounted-project-section'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, type McpAuthorization } from './authorization'
import { assertMcpNovelOwner } from './chapters'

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
  const target = field && { table: field.table, field: field.field, worldGroupId: field.worldGroupId,
    ...('recordId' in field && { recordId: field.recordId }), ...('entryId' in field && { entryId: field.entryId }) }
  const revision = hashCanonicalValueInTransactionV1({ sourceId, label, field, value, mode })
  return { sourceId, label, mode, revision, ...(target && { target }) }
}

export function listMcpMarkdownSources(owner: Owner) {
  return { sources: mounted(owner).map(describeSource) }
}

function changedSource() {
  return new McpActionError('conflict', 'The Markdown reader changed or closed. Find the current source in this StoryForge window.')
}

export function readMcpMarkdownSource(owner: Owner, selection: Selection) {
  const source = mounted(owner).find(item => item.id === selection.sourceId)
  if (!source || describeSource(source).revision !== selection.expectedRevision) throw changedSource()
  return source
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
