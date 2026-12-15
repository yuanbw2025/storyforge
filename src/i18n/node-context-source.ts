import { resolveCatalogMessage } from './core'
import { isLangCode, type LangCode } from './catalog'
import type { MessageParams } from './types'
import { LocalizedDomainError } from './domain-error'
import zh from './domains/node-context/zh-CN.json'
import en from './domains/node-context/en.json'
import fr from './domains/node-context/fr.json'
import de from './domains/node-context/de.json'
import it from './domains/node-context/it.json'
import es from './domains/node-context/es.json'

export const NODE_CONTEXT_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type NodeContextKeyV1 = keyof typeof zh
export const nodeContextTranslatorV1 = (locale: LangCode) => (key: NodeContextKeyV1, params?: MessageParams) =>
  resolveCatalogMessage(NODE_CONTEXT_MESSAGES, locale, key, params)

export class NodeContextLanguageErrorV1 extends LocalizedDomainError {
  constructor(readonly key: 'errorAnnotationMode' | 'errorAnnotationSelection' | 'errorInvalid' | 'errorChanged' | 'sourceMissing' | 'errorPresentation', readonly params?: MessageParams, diagnostic?: unknown) {
    super(nodeContextTranslatorV1('zh-CN')(key, params), diagnostic)
  }
  formatNative(locale: LangCode): string { return nodeContextTranslatorV1(locale)(this.key, this.params) }
}

/** Optional on old plans/snapshots; omission retains their original read language. */
export interface NodeContextLanguageV1 { version: 1; locale: LangCode; resourceVersion: string }
export function parseNodeContextLanguageV1(value: unknown): NodeContextLanguageV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new NodeContextLanguageErrorV1('errorInvalid')
  const row = value as Record<string, unknown>
  if (Object.keys(row).sort().join('|') !== 'locale|resourceVersion|version' || row.version !== 1 || !isLangCode(row.locale)
    || typeof row.resourceVersion !== 'string' || !/^[a-f0-9]{64}$/.test(row.resourceVersion)) throw new NodeContextLanguageErrorV1('errorInvalid')
  return { version: 1, locale: row.locale, resourceVersion: row.resourceVersion }
}
