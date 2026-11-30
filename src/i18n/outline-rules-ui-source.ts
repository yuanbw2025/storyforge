import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import { LocalizedDomainError } from './domain-error'
import zh from './domains/outline-rules-ui/zh-CN.json'
import en from './domains/outline-rules-ui/en.json'
import fr from './domains/outline-rules-ui/fr.json'
import de from './domains/outline-rules-ui/de.json'
import it from './domains/outline-rules-ui/it.json'
import es from './domains/outline-rules-ui/es.json'
export const OUTLINE_RULES_UI_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type OutlineRulesUiKey = keyof typeof zh
export type OutlineRulesUiErrorKey = Extract<OutlineRulesUiKey, `error${string}`>
export const outlineRulesUiTranslator = (locale: LangCode) => (key: OutlineRulesUiKey, params?: MessageParams) =>
  resolveCatalogMessage(OUTLINE_RULES_UI_CATALOGS, locale, key, params)
export class OutlineRulesUiErrorV1 extends LocalizedDomainError {
  constructor(readonly key: OutlineRulesUiErrorKey, diagnostic?: unknown) { super(outlineRulesUiTranslator('zh-CN')(key), diagnostic) }
  formatNative(locale: LangCode): string { return outlineRulesUiTranslator(locale)(this.key) }
}
export function outlineRulesPlanStatus(locale: LangCode, status: string): string {
  const keys = { draft: 'status_draft', generated: 'status_generated', adopted: 'status_adopted' } as const
  return outlineRulesUiTranslator(locale)(Object.prototype.hasOwnProperty.call(keys, status) ? keys[status as keyof typeof keys] : 'status_unknown')
}
export function outlineRulesSeverity(locale: LangCode, severity: string): string {
  const keys = { low: 'severity_low', medium: 'severity_medium', high: 'severity_high', critical: 'severity_critical' } as const
  return outlineRulesUiTranslator(locale)(Object.prototype.hasOwnProperty.call(keys, severity) ? keys[severity as keyof typeof keys] : 'severity_unknown')
}
