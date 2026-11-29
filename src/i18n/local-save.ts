import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import zh from './domains/local-save/zh-CN.json'
import en from './domains/local-save/en.json'
import fr from './domains/local-save/fr.json'
import de from './domains/local-save/de.json'
import it from './domains/local-save/it.json'
import es from './domains/local-save/es.json'
export const LOCAL_SAVE_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type LocalSaveKey = keyof typeof zh
export function displayLocalSave(locale: LangCode, key: LocalSaveKey, params?: MessageParams): string {
  return displayTranslation(locale, () => resolveCatalogMessage(LOCAL_SAVE_CATALOGS, locale, key, params), { strict: import.meta.env.DEV })
}
