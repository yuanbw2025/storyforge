import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import zhCN from './domains/quality-review/zh-CN.json'
import en from './domains/quality-review/en.json'
import fr from './domains/quality-review/fr.json'
import de from './domains/quality-review/de.json'
import it from './domains/quality-review/it.json'
import es from './domains/quality-review/es.json'

export const QUALITY_REVIEW_CATALOGS = { 'zh-CN': zhCN, en, fr, de, it, es }
export type QualityReviewKey = keyof typeof zhCN
export function translateQualityReview(locale: LangCode, key: QualityReviewKey, params?: MessageParams): string {
  return resolveCatalogMessage(QUALITY_REVIEW_CATALOGS, locale, key, params)
}
export function displayQualityReview(locale: LangCode, key: QualityReviewKey, params?: MessageParams): string {
  return displayTranslation(locale, () => translateQualityReview(locale, key, params), { strict: import.meta.env.DEV })
}
