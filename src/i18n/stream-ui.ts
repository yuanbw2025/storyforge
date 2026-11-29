import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import zh from './domains/stream-ui/zh-CN.json'
import en from './domains/stream-ui/en.json'
import fr from './domains/stream-ui/fr.json'
import de from './domains/stream-ui/de.json'
import it from './domains/stream-ui/it.json'
import es from './domains/stream-ui/es.json'

export const STREAM_UI_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type StreamUIKey = keyof typeof zh
export function displayStreamUI(locale: LangCode, key: StreamUIKey, params?: MessageParams): string {
  return displayTranslation(locale, () => resolveCatalogMessage(STREAM_UI_CATALOGS, locale, key, params), { strict: import.meta.env.DEV })
}
export const streamUITranslator = (locale: LangCode) => (key: StreamUIKey, params?: MessageParams) => displayStreamUI(locale, key, params)
