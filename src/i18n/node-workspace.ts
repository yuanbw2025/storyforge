import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { getLang } from './index'
import { LocalizedDomainError } from './domain-error'
import { authorSaveFailureText, authorSaveOriginalDiagnostic, isKnownAuthorSaveFailure } from './author-save'
import { nodeWorkspaceTranslator, type NodeWorkspaceKey } from './node-workspace-source'
import { nodeFlowTextFieldV1 } from './node-flow-text'
import type { NodeFlow } from '../lib/types/node-flow'
export { NODE_WORKSPACE_MESSAGES, nodeWorkspaceTranslator, nodeSourceLabel, nodeOfficialTemplatePresentation } from './node-workspace-source'
export type { NodeWorkspaceKey } from './node-workspace-source'
export type NodeWorkspaceErrorKey = Extract<NodeWorkspaceKey, `error${string}`>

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
