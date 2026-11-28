import type { LangCode } from './catalog'
import { displayTranslation, resolveCatalogMessage } from './core'
import zh from './domains/work-kind/zh-CN.json'
import en from './domains/work-kind/en.json'
import fr from './domains/work-kind/fr.json'
import de from './domains/work-kind/de.json'
import it from './domains/work-kind/it.json'
import es from './domains/work-kind/es.json'

export const WORK_KIND_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type WorkKindKey = keyof typeof zh
export function displayWorkKind(locale: LangCode, key: WorkKindKey): string {
  return displayTranslation(locale, () => resolveCatalogMessage(WORK_KIND_CATALOGS, locale, key), { strict: import.meta.env.DEV })
}
