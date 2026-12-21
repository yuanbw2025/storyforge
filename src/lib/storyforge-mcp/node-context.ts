import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import type { AuthoringNodeGraph, AuthoringNodeInstance } from '../node-authoring/contracts'
import { readAuthoringProjectContextConfig, type AuthoringProjectContextSelection } from '../node-authoring/project-context'
import { CONTEXT_SOURCES, CONTEXT_SOURCE_BY_KEY } from '../registry/context-sources'
import { buildRagLibrary } from '../retrieval/rag-library'
import type { RagLibraryEntry } from '../types/rag-library'
import type { WorkspaceScope } from '../types/world-ownership'
import { McpActionError, mcpUnavailable } from './authorization'

type Catalog = McpToolArguments['storyforge_node_context_catalog']
type ContextScope = { scope: WorkspaceScope; worldGroupId: number | null }
const conflict = () => new McpActionError('conflict', new ProjectCopyText('/source_e86f479043e8fba5e1ff8d0a', 'The node’s available fields or their source revisions changed.'))

export function requireMcpNodeProjectContext(graph: AuthoringNodeGraph, nodeId: string) {
  const node = graph.nodes.find(item => item.id === nodeId)
  if (node?.templateId !== 'source.project-context') throw mcpUnavailable()
  return node
}

function library({ scope, worldGroupId }: ContextScope) {
  return buildRagLibrary({ projectId: scope.projectId, scope, worldGroupId })
}

function describeField({ key, title, sourceLabel, fieldLabel, enabled, weight, tokenCap }: RagLibraryEntry) {
  return { key, title, sourceLabel, fieldLabel, enabled, weight, tokenCap }
}

export async function describeMcpNodeProjectContext(target: ContextScope, node: AuthoringNodeInstance, input: Catalog) {
  const current = readAuthoringProjectContextConfig(node.config)
  const identity = { flowId: input.flowId, nodeId: node.id, expectedRevision: input.expectedRevision,
    worldGroupId: target.worldGroupId, current }
  if (input.catalog === 'registered') {
    if (input.afterFieldKey !== undefined || input.catalogRevision !== undefined) throw new McpActionError('invalid_input', new ProjectCopyText('/source_4913840b7e6b1ff00361d8c3', 'Field continuations use the exact-field catalog.'))
    return { ...identity, registeredSources: CONTEXT_SOURCES.filter(source => source.key !== 'ragSelection')
      .map(({ key, label, scope, layer }) => ({ key, label, scope, layer })) }
  }
  const fields = (await library(target)).map(describeField)
  const catalogRevision = hash(fields)
  if ((input.catalogRevision !== undefined || input.afterFieldKey !== undefined) && input.catalogRevision !== catalogRevision) throw conflict()
  const cursor = input.afterFieldKey === undefined ? -1 : fields.findIndex(entry => entry.key === input.afterFieldKey)
  if (input.afterFieldKey !== undefined && cursor < 0) throw mcpUnavailable()
  const page = fields.slice(cursor + 1, cursor + 31)
  return { ...identity, fields: page, catalogRevision, nextAfterFieldKey: fields.length > cursor + 1 + page.length ? page[page.length - 1].key : null }
}

export async function prepareMcpNodeContextSelection(target: ContextScope, selection: AuthoringProjectContextSelection) {
  if (selection.kind === 'registered') {
    const sources = selection.keys.map(key => {
      const source = CONTEXT_SOURCE_BY_KEY.get(key)
      if (!source || key === 'ragSelection') throw new McpActionError('invalid_input', new ProjectCopyText('/source_9bed29b06e7cb4e428294bbe', 'Select registered source keys from the node catalog.'))
      return { key, label: source.label }
    })
    return { sources, revision: null }
  }
  const entries = selection.keys.length ? await library(target) : []
  const byKey = new Map(entries.map(entry => [entry.key, entry]))
  const chosen = selection.keys.map(key => {
    const entry = byKey.get(key)
    if (!entry?.enabled) throw mcpUnavailable()
    return entry
  })
  const sources = chosen.map(describeField)
  return { sources, revision: hash(chosen.map((entry, index) => ({ ...sources[index], contentHash: hash(entry.content), sourceRevision: entry.updatedAt }))) }
}
