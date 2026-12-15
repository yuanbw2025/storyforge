import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import { LocalizedDomainError } from './domain-error'
import zh from './domains/character-interaction/zh-CN.json'
import en from './domains/character-interaction/en.json'
import fr from './domains/character-interaction/fr.json'
import de from './domains/character-interaction/de.json'
import it from './domains/character-interaction/it.json'
import es from './domains/character-interaction/es.json'

export const CHARACTER_INTERACTION_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type CharacterInteractionKey = keyof typeof zh
export function characterInteractionText(locale: LangCode, key: CharacterInteractionKey, params?: MessageParams): string {
  return displayTranslation(locale, () => resolveCatalogMessage(CHARACTER_INTERACTION_MESSAGES, locale, key, params), { strict: import.meta.env.DEV })
}
export class CharacterInteractionError extends LocalizedDomainError {
  constructor(readonly key: CharacterInteractionKey, readonly params?: MessageParams, diagnostic?: unknown) {
    super(characterInteractionText('zh-CN', key, params), diagnostic)
  }
  formatNative(locale: LangCode): string { return characterInteractionText(locale, this.key, this.params) }
}
/** Keep the original cause until render; changing language never retries an operation. */
export function characterInteractionFailureText(locale: LangCode, cause: unknown): string {
  if (cause instanceof LocalizedDomainError) return cause.formatNative(locale)
  if (locale === 'zh-CN') return cause instanceof Error ? cause.message : String(cause)
  return characterInteractionText(locale, 'chatPage114')
}
