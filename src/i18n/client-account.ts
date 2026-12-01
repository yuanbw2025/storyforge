import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import zh from './domains/client-account/zh-CN.json'
import en from './domains/client-account/en.json'
import fr from './domains/client-account/fr.json'
import de from './domains/client-account/de.json'
import it from './domains/client-account/it.json'
import es from './domains/client-account/es.json'

export const CLIENT_ACCOUNT_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type ClientAccountKey = keyof typeof zh
export function clientAccountText(locale: LangCode, key: ClientAccountKey, params?: MessageParams): string {
  return displayTranslation(locale, () => resolveCatalogMessage(CLIENT_ACCOUNT_MESSAGES, locale, key, params), { strict: import.meta.env.DEV })
}
