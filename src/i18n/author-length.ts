import type { LangCode } from './catalog'
import { displayTranslation, MessageContractError, resolveCatalogMessage, translate } from './core'
import type { MessageParams } from './types'
import { AuthorLengthError } from './author-length-error'
import { LocalizedMessageError } from './message-error'
import { ProseGenerationError, translateProseGeneration } from './prose-generation'
import zhCN from './domains/author-length/zh-CN.json'
import en from './domains/author-length/en.json'
import fr from './domains/author-length/fr.json'
import de from './domains/author-length/de.json'
import it from './domains/author-length/it.json'
import es from './domains/author-length/es.json'

export const AUTHOR_LENGTH_CATALOGS = { 'zh-CN': zhCN, en, fr, de, it, es }
export type AuthorLengthKey = keyof typeof zhCN
export function translateAuthorLength(locale: LangCode, key: AuthorLengthKey, params?: MessageParams): string {
  return resolveCatalogMessage(AUTHOR_LENGTH_CATALOGS, locale, key, params)
}
export function displayAuthorLength(locale: LangCode, key: AuthorLengthKey, params?: MessageParams): string {
  return displayTranslation(locale, () => translateAuthorLength(locale, key, params), { strict: import.meta.env.DEV })
}
export function authorLengthDiagnostic(cause: unknown): string | undefined {
  if (cause instanceof AuthorLengthError || cause instanceof ProseGenerationError || cause instanceof LocalizedMessageError) return cause.cause === undefined ? undefined : authorLengthDiagnostic(cause.cause)
  if (cause instanceof MessageContractError) return undefined
  return cause instanceof Error ? cause.message : String(cause)
}
export function authorLengthFailureText(locale: LangCode, cause: unknown): string {
  if (cause instanceof MessageContractError) throw cause
  if (cause instanceof AuthorLengthError) return translateAuthorLength(locale, cause.key)
  if (cause instanceof ProseGenerationError) return cause.cause instanceof AuthorLengthError
    ? translateAuthorLength(locale, cause.cause.key) : translateProseGeneration(locale, cause.key)
  if (cause instanceof LocalizedMessageError) return translate(locale, cause.key, cause.params)
  return translateAuthorLength(locale, 'validationFailed')
}
export function displayAuthorLengthFailure(locale: LangCode, cause: unknown): string {
  return displayTranslation(locale, () => authorLengthFailureText(locale, cause), { strict: import.meta.env.DEV })
}
