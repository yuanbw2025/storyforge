import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage, translate, MessageContractError } from './core'
import { QualityReviewError } from './quality-review-error'
import { LocalizedMessageError } from './message-error'
import { ProseGenerationError, translateProseGeneration } from './prose-generation'
import { PromptTranslationError } from './builtin-prompts'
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

export type QualityReviewFailureKey = Extract<QualityReviewKey, `failure${string}`>
export interface QualityReviewFailureNotice { key: QualityReviewFailureKey; cause?: unknown }

/** Keep unknown native/service diagnostics separate from owned UI messages. */
export function qualityReviewDiagnostic(cause: unknown): string | undefined {
  if (cause === undefined) return undefined
  if (cause instanceof QualityReviewError || cause instanceof LocalizedMessageError || cause instanceof ProseGenerationError) {
    return cause.cause === undefined ? undefined : qualityReviewDiagnostic(cause.cause)
  }
  if (cause instanceof MessageContractError || cause instanceof PromptTranslationError) return undefined
  return cause instanceof Error ? cause.message : String(cause)
}
export function qualityReviewFailureText(locale: LangCode, notice: QualityReviewFailureNotice): string {
  // Cancellation is an observed operation state, not an inference from a cause.
  if (notice.key === 'failureQualityStopped') return translateQualityReview(locale, notice.key)
  const cause = notice.cause
  if (cause instanceof MessageContractError) throw cause
  if (cause instanceof QualityReviewError) return translateQualityReview(locale, cause.key)
  if (cause instanceof ProseGenerationError) return translateProseGeneration(locale, cause.key)
  if (cause instanceof LocalizedMessageError) return translate(locale, cause.key, cause.params)
  if (cause instanceof PromptTranslationError) return cause.assetId
    ? translate(locale, 'promptLibrary.translationUnavailable', { id: cause.assetId })
    : translate(locale, 'promptLibrary.translationLoadFailed')
  return translateQualityReview(locale, notice.key)
}
export function displayQualityReviewFailure(locale: LangCode, notice: QualityReviewFailureNotice): string {
  return displayTranslation(locale, () => qualityReviewFailureText(locale, notice), { strict: import.meta.env.DEV })
}
