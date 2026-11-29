import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import zh from './domains/input-area/zh-CN.json'
import en from './domains/input-area/en.json'
import fr from './domains/input-area/fr.json'
import de from './domains/input-area/de.json'
import it from './domains/input-area/it.json'
import es from './domains/input-area/es.json'

export const INPUT_AREA_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type InputAreaKey = keyof typeof zh
export function displayInputArea(locale: LangCode, key: InputAreaKey, params?: MessageParams): string {
  return displayTranslation(locale, () => resolveCatalogMessage(INPUT_AREA_CATALOGS, locale, key, params), { strict: import.meta.env.DEV })
}
