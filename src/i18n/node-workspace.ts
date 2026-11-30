import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import { getLang } from './index'
import { LocalizedDomainError } from './domain-error'
import { authorSaveFailureText, authorSaveOriginalDiagnostic, isKnownAuthorSaveFailure } from './author-save'
import zh from './domains/node-workspace/zh-CN.json'
import en from './domains/node-workspace/en.json'
import fr from './domains/node-workspace/fr.json'
import de from './domains/node-workspace/de.json'
import it from './domains/node-workspace/it.json'
import es from './domains/node-workspace/es.json'

export const NODE_WORKSPACE_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type NodeWorkspaceKey = keyof typeof zh
export type NodeWorkspaceErrorKey = Extract<NodeWorkspaceKey, `error${string}`>
export const nodeWorkspaceTranslator = (locale: LangCode) => (key: NodeWorkspaceKey, params?: MessageParams): string =>
  resolveCatalogMessage(NODE_WORKSPACE_MESSAGES, locale, key, params)

/** Transient presentation only. Captured parameters retain author bytes while
 * open notices/dialogs follow the current application language. */
export function nodeWorkspaceText(key: NodeWorkspaceKey, params?: MessageParams): () => string {
  const captured = params ? { ...params } : undefined
  return () => nodeWorkspaceTranslator(getLang())(key, captured)
}
export const nodeWorkspaceNotice = (key: NodeWorkspaceKey, params?: MessageParams) => ({ render: nodeWorkspaceText(key, params) })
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

/** Only selector metadata is projected. No registry read, permission, budget,
 * source identity, snapshot, or saved graph is changed. A new/edited label
 * must be translated rather than silently falling back to its source text. */
export function nodeSourceLabel(locale: LangCode, source: { key: string; label: string }): string {
  const key = `source_${source.key.split('.').join('__dot__').split('-').join('__dash__')}` as NodeWorkspaceKey
  if (!Object.prototype.hasOwnProperty.call(zh, key) || zh[key] !== source.label) throw new Error('I18N_NODE_SOURCE_LABEL_CHANGED')
  return nodeWorkspaceTranslator(locale)(key)
}

export function nodeOfficialTemplatePresentation<T extends { id: string; name: string; description: string }>(locale: LangCode, template: T): T {
  const fields = ['name', 'description'] as const
  const result = { ...template }
  for (const field of fields) {
    const key = `official_${template.id.split('-').join('__dash__')}_${field}` as NodeWorkspaceKey
    if (!Object.prototype.hasOwnProperty.call(zh, key) || zh[key] !== template[field]) throw new Error('I18N_NODE_OFFICIAL_LABEL_CHANGED')
    result[field] = nodeWorkspaceTranslator(locale)(key)
  }
  return result
}
