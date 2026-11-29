import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import zh from './domains/text-diff/zh-CN.json'
import en from './domains/text-diff/en.json'
import fr from './domains/text-diff/fr.json'
import de from './domains/text-diff/de.json'
import it from './domains/text-diff/it.json'
import es from './domains/text-diff/es.json'

export const TEXT_DIFF_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type TextDiffKey = keyof typeof zh
export function displayTextDiff(locale: LangCode, key: TextDiffKey, params?: MessageParams): string {
  return displayTranslation(locale, () => resolveCatalogMessage(TEXT_DIFF_CATALOGS, locale, key, params), { strict: import.meta.env.DEV })
}
export const textDiffTranslator = (locale: LangCode) => (key: TextDiffKey, params?: MessageParams) => displayTextDiff(locale, key, params)
