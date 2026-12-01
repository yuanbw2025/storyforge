import type { LangCode } from './catalog'
import { resolveCatalogMessage } from './core'
import { LocalizedDomainError } from './domain-error'
import type { MessageParams } from './types'
import zh from './domains/examples/zh-CN.json'
import en from './domains/examples/en.json'
import fr from './domains/examples/fr.json'
import de from './domains/examples/de.json'
import it from './domains/examples/it.json'
import es from './domains/examples/es.json'
export const EXAMPLE_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type ExampleMessageKey = keyof typeof zh
export const exampleTranslatorV1 = (locale: LangCode) => (key: ExampleMessageKey, params?: MessageParams) => resolveCatalogMessage(EXAMPLE_MESSAGES, locale, key, params)
export function exampleFailureTextV1(locale: LangCode, cause: unknown): string {
  if (!cause) return ''
  if (cause instanceof LocalizedDomainError) return cause.formatNative(locale)
  return locale === 'zh-CN' ? cause instanceof Error ? cause.message : String(cause) : exampleTranslatorV1(locale)('failure')
}
