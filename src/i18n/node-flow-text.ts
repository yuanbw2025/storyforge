import type { LangCode } from './catalog'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { LocalizedDomainError } from './domain-error'
import { NODE_WORKSPACE_MESSAGES, nodeWorkspaceTranslator, nodeOfficialTemplatePresentation, type NodeWorkspaceKey } from './node-workspace-source'
import { parseNodeFlowSystemTextV1, type NodeFlowSystemTextV1, type NodeFlowTextRefV1 } from '../lib/node-authoring/flow-text-contract'
import type { NodeFlow } from '../lib/types/node-flow'

export class NodeFlowTextErrorV1 extends LocalizedDomainError {
  constructor() { super('I18N_NODE_FLOW_TEXT_INVALID') }
  formatNative(locale: LangCode) { return nodeWorkspaceTranslator(locale)('errorSave') }
}
const owns = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key)
function recognized(value: string, ref: NodeFlowTextRefV1): boolean {
  const source = NODE_WORKSPACE_MESSAGES['zh-CN']
  return messageCatalogSourceHash(value) === ref.valueHash && owns(source, ref.key)
    && messageCatalogSourceHash(source[ref.key as NodeWorkspaceKey]) === ref.sourceHash
    && nodeWorkspaceTranslator(ref.locale)(ref.key as NodeWorkspaceKey, ref.params) === value
}
export function nodeFlowTextFieldV1(flow: Pick<NodeFlow, 'name' | 'description' | 'systemTextV1'>, field: 'name' | 'description', locale: LangCode): string {
  const value = flow[field]
  if (!flow.systemTextV1) return value
  let ref: NodeFlowTextRefV1 | undefined
  // Damaged or future provenance must not hide the stored author text. Writers
  // and import still validate the complete optional contract before persisting.
  try { ref = parseNodeFlowSystemTextV1(flow.systemTextV1)[field] } catch { return value }
  return ref && recognized(value, ref) ? nodeWorkspaceTranslator(locale)(ref.key as NodeWorkspaceKey, ref.params) : value
}
function defaults(locale: LangCode, nameKey: NodeWorkspaceKey, descriptionKey?: NodeWorkspaceKey, count?: number) {
  const t = nodeWorkspaceTranslator(locale), systemTextV1: NodeFlowSystemTextV1 = { version: 1 }
  const create = (key: NodeWorkspaceKey, field: 'name' | 'description', params?: { count: number }) => {
    const value = t(key, params)
    systemTextV1[field] = { version: 1, domain: 'node-workspace', key, locale,
      sourceHash: messageCatalogSourceHash(NODE_WORKSPACE_MESSAGES['zh-CN'][key]), valueHash: messageCatalogSourceHash(value), ...(params ? { params } : {}) }
    return value
  }
  const name = create(nameKey, 'name'), description = descriptionKey ? create(descriptionKey, 'description', count === undefined ? undefined : { count }) : ''
  parseNodeFlowSystemTextV1(systemTextV1)
  return { name, description, systemTextV1 }
}
export const newBlankNodeFlowTextV1 = (locale: LangCode) => defaults(locale, 'untitledFlow')
export const newChainNodeFlowTextV1 = (locale: LangCode) => defaults(locale, 'creationChainName', 'creationChainDescription')
export const newOverviewNodeFlowTextV1 = (locale: LangCode, count: number) => defaults(locale, 'overviewName', 'overviewDescription', count)
export function newOfficialNodeFlowTextV1(locale: LangCode, template: { id: string; name: string; description: string }) {
  nodeOfficialTemplatePresentation(locale, template)
  const prefix = `official_${template.id.split('-').join('__dash__')}`
  return defaults(locale, `${prefix}_name` as NodeWorkspaceKey, `${prefix}_description` as NodeWorkspaceKey)
}
export function assertNewNodeFlowTextV1(flow: Pick<NodeFlow, 'name' | 'description' | 'systemTextV1'>): void {
  if (!flow.systemTextV1) return
  try {
    const text = parseNodeFlowSystemTextV1(flow.systemTextV1)
    for (const field of ['name', 'description'] as const) if (text[field] && !recognized(flow[field], text[field])) throw new NodeFlowTextErrorV1()
  } catch { throw new NodeFlowTextErrorV1() }
}
/** Explicit edits, including replacing a default by identical text, are author-owned. */
export function editNodeFlowTextV1(flow: NodeFlow, field: 'name' | 'description', value: string): NodeFlow {
  const result = { ...flow, [field]: value }
  if (flow.systemTextV1) {
    const text = { ...flow.systemTextV1 }; delete text[field]
    result.systemTextV1 = text
  }
  return result
}
