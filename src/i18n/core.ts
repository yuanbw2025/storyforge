import type { LangCode } from './catalog'
import { isLangCode } from './catalog'
import type { MessageCatalog, MessageKey, MessageParams } from './types'
import { CORE_CATALOGS } from './resources'
import emergency from './emergency.json'
import { formatMessage, MessageContractError } from './message-contract.mjs'

export { MessageContractError, validateMessageCatalogs } from './message-contract.mjs'

export function createTranslator(catalogs: Readonly<Partial<Record<LangCode, MessageCatalog>>>) {
  return (locale: LangCode, key: MessageKey, params?: MessageParams): string => {
    if (!isLangCode(locale)) throw new MessageContractError('I18N_UNSUPPORTED_LOCALE', String(locale), key)
    if (!Object.prototype.hasOwnProperty.call(catalogs, locale)) throw new MessageContractError('I18N_MISSING_RESOURCE', locale, key)
    let value: unknown = catalogs[locale]
    if (!value) throw new MessageContractError('I18N_MISSING_RESOURCE', locale, key)
    for (const part of key.split('.')) {
      if (!value || typeof value !== 'object' || !Object.prototype.hasOwnProperty.call(value, part)) {
        throw new MessageContractError('I18N_MISSING_MESSAGE', locale, key)
      }
      value = (value as Record<string, unknown>)[part]
    }
    return formatMessage(locale, key, value, params)
  }
}

/** Strict for generation/exports/contracts: missing resources block the action. */
export const translate = createTranslator(CORE_CATALOGS)

/** Diagnostics never contain parameter values or author text. */
export function translateForDisplay(locale: LangCode, key: MessageKey, params?: MessageParams, options?: {
  strict?: boolean
  resolve?: typeof translate
  onIssue?: (error: MessageContractError) => void
}): string {
  try {
    return (options?.resolve ?? translate)(locale, key, params)
  } catch (error) {
    if (!(error instanceof MessageContractError)) throw error
    try { options?.onIssue?.(error) } catch { /* Optional observation cannot break the recovery text. */ }
    if (options?.strict || !isLangCode(locale)) throw error
    return emergency[locale].unavailable
  }
}
