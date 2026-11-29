import type { LangCode } from './catalog'
import { displayTranslation, resolveCatalogMessage } from './core'
import { HistoryGuardErrorV1 } from '../lib/history/guard-errors'
import zh from './domains/history-errors/zh-CN.json'
import en from './domains/history-errors/en.json'
import fr from './domains/history-errors/fr.json'
import de from './domains/history-errors/de.json'
import it from './domains/history-errors/it.json'
import es from './domains/history-errors/es.json'

export const HISTORY_ERROR_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export function historyGuardFailureText(locale: LangCode, error: HistoryGuardErrorV1): string {
  return displayTranslation(locale, () => resolveCatalogMessage(HISTORY_ERROR_CATALOGS, locale, error.kind,
    error.label === undefined ? undefined : { label: resolveCatalogMessage(HISTORY_ERROR_CATALOGS, locale, `label_${error.label}`) }), { strict: import.meta.env.DEV })
}
