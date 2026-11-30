import type { LangCode } from './catalog'
import { displayTranslation, resolveCatalogMessage } from './core'
import { OutlineRulesGuardErrorV1, outlineRulesGuardMessageParamsV1 } from '../lib/authoring/outline-rules-errors'
import zh from './domains/outline-rules-errors/zh-CN.json'
import en from './domains/outline-rules-errors/en.json'
import fr from './domains/outline-rules-errors/fr.json'
import de from './domains/outline-rules-errors/de.json'
import it from './domains/outline-rules-errors/it.json'
import es from './domains/outline-rules-errors/es.json'

export const OUTLINE_RULES_ERROR_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export function outlineRulesGuardFailureTextV1(locale: LangCode, error: OutlineRulesGuardErrorV1): string {
  return displayTranslation(locale, () => resolveCatalogMessage(OUTLINE_RULES_ERROR_CATALOGS, locale, error.kind,
    outlineRulesGuardMessageParamsV1(error.params, key => resolveCatalogMessage(OUTLINE_RULES_ERROR_CATALOGS, locale, key))), { strict: import.meta.env.DEV })
}
