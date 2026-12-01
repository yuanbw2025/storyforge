import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage, translate, MessageContractError } from './core'
import { LocalizedMessageError } from './message-error'
import { LocalizedDomainError } from './domain-error'
import { RegisteredContextError, registeredContextErrorText } from './registered-context-error'
import { registeredContextTranslator } from './registered-context'
import { CanonResourceProviderError } from './canon-context-error'
import { canonContextTranslator } from './canon-context'
import { StateFieldsParseError } from '../lib/types/state-card'
import { stateFieldsFailureText } from './state-card'
import zhCN from './domains/context-preview/zh-CN.json'
import en from './domains/context-preview/en.json'
import fr from './domains/context-preview/fr.json'
import de from './domains/context-preview/de.json'
import it from './domains/context-preview/it.json'
import es from './domains/context-preview/es.json'

export const CONTEXT_PREVIEW_CATALOGS = { 'zh-CN': zhCN, en, fr, de, it, es }
export type ContextPreviewKey = keyof typeof zhCN
export function translateContextPreview(locale: LangCode, key: ContextPreviewKey, params?: MessageParams): string {
  return resolveCatalogMessage(CONTEXT_PREVIEW_CATALOGS, locale, key, params)
}
export function displayContextPreview(locale: LangCode, key: ContextPreviewKey, params?: MessageParams): string {
  return displayTranslation(locale, () => translateContextPreview(locale, key, params), { strict: import.meta.env.DEV })
}
export class ContextPreviewError extends Error {
  readonly params?: MessageParams
  constructor(readonly key: Extract<ContextPreviewKey, `error${string}`>, params?: MessageParams, readonly cause?: unknown) {
    const captured = params ? Object.freeze({ ...params }) : undefined
    super(translateContextPreview('zh-CN', key, captured))
    this.params = captured
  }
}
export interface ContextPreviewFailureNotice { cause: unknown }
export function contextPreviewFailureText(locale: LangCode, cause: unknown): string {
  try {
    if (cause instanceof MessageContractError) throw cause
    if (cause instanceof ContextPreviewError) return translateContextPreview(locale, cause.key, cause.params)
    if (cause instanceof LocalizedDomainError) return cause.formatNative(locale)
    if (cause instanceof RegisteredContextError) return registeredContextErrorText(cause, registeredContextTranslator(locale))!
    if (cause instanceof CanonResourceProviderError && cause.identity) return canonContextTranslator(locale)(cause.identity.key, cause.identity.params)
    const state = stateFieldsFailureText(locale, cause)
    if (state !== undefined) return state
    if (cause instanceof LocalizedMessageError) return translate(locale, cause.key, cause.params)
    return translateContextPreview(locale, 'loadFailed')
  } catch (error) {
    // A retained Chinese error can be shown before its foreign lazy domain has
    // loaded. Use independent same-language recovery until preparation finishes.
    if (error instanceof LocalizedMessageError) return translate(locale, error.key, error.params)
    throw error
  }
}
export function displayContextPreviewFailure(locale: LangCode, cause: unknown): string {
  return displayTranslation(locale, () => contextPreviewFailureText(locale, cause), { strict: import.meta.env.DEV })
}
export function contextPreviewOriginalDiagnostic(cause: unknown): string | undefined {
  if (cause === undefined || cause === null) return undefined
  if (cause instanceof LocalizedDomainError) return contextPreviewOriginalDiagnostic(cause.diagnostic)
  if (cause instanceof RegisteredContextError || cause instanceof MessageContractError) return undefined
  if (cause instanceof CanonResourceProviderError && cause.identity) return cause.cause === undefined ? undefined : contextPreviewOriginalDiagnostic(cause.cause)
  if (cause instanceof StateFieldsParseError && cause.identity) return cause.cause === undefined ? undefined : contextPreviewOriginalDiagnostic(cause.cause)
  if (cause instanceof ContextPreviewError || cause instanceof LocalizedMessageError) return cause.cause === undefined ? undefined : contextPreviewOriginalDiagnostic(cause.cause)
  return cause instanceof Error ? cause.message : String(cause)
}
