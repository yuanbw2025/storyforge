import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { getLang } from './index'
import { LocalizedDomainError } from './domain-error'
import { authorSaveFailureText, authorSaveOriginalDiagnostic, isKnownAuthorSaveFailure } from './author-save'
import { NODE_WORKSPACE_MESSAGES, nodeWorkspaceTranslator, type NodeWorkspaceKey } from './node-workspace-source'
import { registeredSourceLabelTextV1 } from './registered-source-labels.generated'
import { CONTEXT_SOURCE_BY_KEY } from '../lib/registry/context-sources'
import { nodeFlowTextFieldV1 } from './node-flow-text'
import type { NodeFlow } from '../lib/types/node-flow'
export { NODE_WORKSPACE_MESSAGES, nodeWorkspaceTranslator, nodeOfficialTemplatePresentation } from './node-workspace-source'
export type { NodeWorkspaceKey } from './node-workspace-source'
export type NodeWorkspaceErrorKey = Extract<NodeWorkspaceKey, `error${string}`>

/** Project selector metadata only. Use a source's registered translation if
 * it has no node-specific caption. Never read source content to name it. */
export function nodeSourceLabel(locale: LangCode, source: { key: string; label: string }): string {
  const key = `source_${source.key.split('.').join('__dot__').split('-').join('__dash__')}` as NodeWorkspaceKey
  const original = NODE_WORKSPACE_MESSAGES['zh-CN']
  if (Object.prototype.hasOwnProperty.call(original, key)) {
    if (original[key] !== source.label) throw new Error('I18N_NODE_SOURCE_LABEL_CHANGED')
    return nodeWorkspaceTranslator(locale)(key)
  }
  const registered = CONTEXT_SOURCE_BY_KEY.get(source.key)
  if (!registered || registered.label !== source.label) throw new Error('I18N_NODE_SOURCE_LABEL_CHANGED')
  return registeredSourceLabelTextV1(locale, source.key)
}

/** Transient presentation only. Captured parameters retain author bytes while
 * open notices/dialogs follow the current application language. */
export function nodeWorkspaceText(key: NodeWorkspaceKey, params?: MessageParams): () => string {
  const captured = params ? { ...params } : undefined
  return () => nodeWorkspaceTranslator(getLang())(key, captured)
}
export const nodeWorkspaceNotice = (key: NodeWorkspaceKey, params?: MessageParams) => ({ render: nodeWorkspaceText(key, params) })
export function nodeWorkspaceFlowText(key: 'templateCreated' | 'deleteFlowTitle', flow: Pick<NodeFlow, 'name' | 'description' | 'systemTextV1'>): () => string {
  const captured = structuredClone(flow)
  return () => {
    const locale = getLang()
    return nodeWorkspaceTranslator(locale)(key, { name: nodeFlowTextFieldV1(captured, 'name', locale) })
  }
}
export interface NodeWorkspaceFailure { key: NodeWorkspaceErrorKey; cause: unknown }
export function nodeWorkspaceFailureText(locale: LangCode, cause: unknown, key: NodeWorkspaceErrorKey): string {
  return isKnownAuthorSaveFailure(cause) ? authorSaveFailureText(locale, cause) : nodeWorkspaceTranslator(locale)(key)
}
export function nodeWorkspaceFailure(cause: unknown, key: NodeWorkspaceErrorKey) {
  return { render: () => nodeWorkspaceFailureText(getLang(), cause, key), diagnostic: authorSaveOriginalDiagnostic(cause) }
}
export class NodeWorkspaceErrorV1 extends LocalizedDomainError {
  constructor(readonly key: 'adoptionScopeChanged' | 'currentScopeChanged') { super(nodeWorkspaceTranslator('zh-CN')(key)) }
  formatNative(locale: LangCode): string { return nodeWorkspaceTranslator(locale)(this.key) }
}
