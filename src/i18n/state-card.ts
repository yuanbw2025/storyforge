import type { LangCode } from './catalog'
import { resolveCatalogMessage } from './core'
import type { MessageParams } from './types'
import { LocalizedDomainError } from './domain-error'
import { renderStateFieldsErrorIdentity, type StateCardKey, type StateCardTranslator } from './state-card-source'
import { StateFieldsParseError, STATE_CATEGORY_LABELS, type StateCategory } from '../lib/types/state-card'
import zhCN from './domains/state-card/zh-CN.json'
import en from './domains/state-card/en.json'
import fr from './domains/state-card/fr.json'
import de from './domains/state-card/de.json'
import it from './domains/state-card/it.json'
import es from './domains/state-card/es.json'

export const STATE_CARD_CATALOGS = { 'zh-CN': zhCN, en, fr, de, it, es }
export function translateStateCard(locale: LangCode, key: StateCardKey, params?: MessageParams): string {
  return resolveCatalogMessage(STATE_CARD_CATALOGS, locale, key, params)
}
export const stateCardTranslator = (locale: LangCode): StateCardTranslator => (key, params) => translateStateCard(locale, key, params)
export function stateFieldsFailureText(locale: LangCode, cause: unknown): string | undefined {
  return cause instanceof StateFieldsParseError && cause.identity ? renderStateFieldsErrorIdentity(cause.identity, stateCardTranslator(locale)) : undefined
}
export function localizeStateFieldsError(locale: LangCode, cause: unknown): unknown {
  const message = stateFieldsFailureText(locale, cause)
  if (!(cause instanceof StateFieldsParseError) || message === undefined || message === cause.message) return cause
  return new StateFieldsParseError(message, cause.identity, cause)
}

class StateFieldsPresentationError extends LocalizedDomainError {
  constructor(private readonly source: StateFieldsParseError) { super(source.message, source); this.name = source.name }
  formatNative(locale: LangCode): string { return stateFieldsFailureText(locale, this.source)! }
}
/** Typed parser evidence only. Unknown errors and their diagnostics stay raw. */
export function stateFieldsPresentationCause(cause: unknown): unknown {
  return cause instanceof StateFieldsParseError && cause.identity ? new StateFieldsPresentationError(cause) : cause
}

const categoryKeys: Record<StateCategory, StateCardKey> = { character: 'categoryCharacter', location: 'categoryLocation', item: 'categoryItem', faction: 'categoryFaction', event: 'categoryEvent' }
export function stateCardCategoryLabel(locale: LangCode, category: StateCategory): string {
  if (!Object.prototype.hasOwnProperty.call(categoryKeys, category)) return String(category)
  const key = categoryKeys[category]
  if (zhCN[key] !== STATE_CATEGORY_LABELS[category]) throw new Error(`I18N_STATE_CATEGORY_SOURCE_STALE:${category}`)
  return translateStateCard(locale, key)
}
