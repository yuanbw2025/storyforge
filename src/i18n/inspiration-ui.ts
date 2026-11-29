import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import { formatMessageParts, type MessagePart } from './message-contract.mjs'
import zh from './domains/inspiration-ui/zh-CN.json'
import en from './domains/inspiration-ui/en.json'
import fr from './domains/inspiration-ui/fr.json'
import de from './domains/inspiration-ui/de.json'
import it from './domains/inspiration-ui/it.json'
import es from './domains/inspiration-ui/es.json'

export const INSPIRATION_UI_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type InspirationUIKey = keyof typeof zh
export function displayInspirationUI(locale: LangCode, key: InspirationUIKey, params?: MessageParams): string {
  return displayTranslation(locale, () => resolveCatalogMessage(INSPIRATION_UI_CATALOGS, locale, key, params), { strict: import.meta.env.DEV })
}
export const inspirationUITranslator = (locale: LangCode) => (key: InspirationUIKey, params?: MessageParams) => displayInspirationUI(locale, key, params)
export function inspirationUIPartsV1(locale: LangCode, key: InspirationUIKey, params?: MessageParams): MessagePart[] {
  let parts: MessagePart[] | undefined
  const text = displayTranslation(locale, () => {
    const text = resolveCatalogMessage(INSPIRATION_UI_CATALOGS, locale, key, params)
    parts = formatMessageParts(locale, key, INSPIRATION_UI_CATALOGS[locale][key], params)
    return text
  }, { strict: import.meta.env.DEV })
  return parts ?? [{ kind: 'literal', text }]
}
