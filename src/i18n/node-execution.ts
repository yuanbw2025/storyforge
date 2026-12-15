import { isLangCode, type LangCode } from './catalog'
import { resolveCatalogMessage, translate } from './core'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { LocalizedDomainError } from './domain-error'
import type { MessageParams } from './types'
import { NODE_CATALOG_MESSAGES } from './node-catalog'
import zh from './domains/node-execution/zh-CN.json'
import en from './domains/node-execution/en.json'
import fr from './domains/node-execution/fr.json'
import de from './domains/node-execution/de.json'
import it from './domains/node-execution/it.json'
import es from './domains/node-execution/es.json'
import { ProjectCopyDiagnosticError, ProjectCopyError } from './project-copy-value'
import { LocalizedMessageError } from './message-error'

export const NODE_EXECUTION_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type NodeExecutionKey = keyof typeof zh
export const nodeExecutionTranslatorV1 = (locale: LangCode) => (key: NodeExecutionKey, params?: MessageParams) =>
  resolveCatalogMessage(NODE_EXECUTION_MESSAGES, locale, key, params)

export class NodeExecutionInstructionErrorV1 extends LocalizedDomainError {
  constructor(readonly key: 'errorInvalid' | 'errorChanged') { super(nodeExecutionTranslatorV1('zh-CN')(key)) }
  formatNative(locale: LangCode): string { return nodeExecutionTranslatorV1(locale)(this.key) }
}

/** Only registered software errors have native formatters. Unknown provider,
 * model and author diagnostics retain their exact original text. */
export function nodeExecutionErrorTextV1(locale: LangCode, cause: unknown): string {
  if (cause instanceof ProjectCopyError || cause instanceof ProjectCopyDiagnosticError || cause instanceof LocalizedDomainError) return cause.formatNative(locale)
  if (cause instanceof LocalizedMessageError) return translate(locale, cause.key, cause.params)
  return cause instanceof Error ? cause.message : String(cause)
}

/** Records the execution wrappers and catalogue text, not author-owned prompt
 * snapshots or domain-specific instruction versions. Those keep their own
 * contracts. An absent record retains the legacy wrapper language. */
export interface NodeExecutionInstructionLanguageV1 { version: 1; locale: LangCode; resourceVersion: string }
export function captureNodeExecutionInstructionLanguageV1(locale: LangCode): NodeExecutionInstructionLanguageV1 {
  if (!isLangCode(locale)) throw new NodeExecutionInstructionErrorV1('errorInvalid')
  return { version: 1, locale, resourceVersion: messageCatalogSourceHash({
    format: 'node-execution-wrappers-v1', messages: NODE_EXECUTION_MESSAGES[locale], catalog: NODE_CATALOG_MESSAGES[locale],
  }) }
}
export function parseNodeExecutionInstructionLanguageV1(value: unknown): NodeExecutionInstructionLanguageV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new NodeExecutionInstructionErrorV1('errorInvalid')
  const row = value as Record<string, unknown>
  if (Object.keys(row).sort().join('|') !== 'locale|resourceVersion|version' || row.version !== 1 || !isLangCode(row.locale)
    || typeof row.resourceVersion !== 'string' || !/^[a-f0-9]{64}$/.test(row.resourceVersion)) throw new NodeExecutionInstructionErrorV1('errorInvalid')
  return { version: 1, locale: row.locale, resourceVersion: row.resourceVersion }
}
export function assertNodeExecutionInstructionsCurrentV1(value: NodeExecutionInstructionLanguageV1): void {
  const language = parseNodeExecutionInstructionLanguageV1(value)
  if (captureNodeExecutionInstructionLanguageV1(language.locale).resourceVersion !== language.resourceVersion) throw new NodeExecutionInstructionErrorV1('errorChanged')
}
