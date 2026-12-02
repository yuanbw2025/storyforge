import type { LangCode } from '../../i18n/catalog'
import { productProductionText } from '../../i18n/product-production'
import {chatOpeningReferencePromptV3} from './opening-option-repair'
import {chatOpeningReviewPromptV1} from './situation-production-review'
import {chatOpeningDevelopmentReviewRuleV3} from './opening-development'
import {chatOpeningAgencyReviewRuleV2} from './opening-agency'

/** New frozen producer/reviewer policy, using the existing situation fields.
 * These instructions do not grant facts, permissions or predetermined results. */
const preparation = (locale: LangCode) => productProductionText(locale, 'chatAdvancedInstruction7')

const review = (locale: LangCode) => productProductionText(locale, 'chatAdvancedInstruction8')

export function chatOpeningContinuationProductionPromptV1(locale: LangCode = 'zh-CN'): string {
  return preparation(locale) + '\n' + chatOpeningReferencePromptV3(locale)
}

export function chatOpeningContinuationReviewPromptV1(locale: LangCode = 'zh-CN'): string {
  return review(locale) + '\n' + chatOpeningReviewPromptV1(2, locale)
}

/** v4 retains the five existing verdicts and the v2 receipt contract. */
export function chatOpeningScopedReviewPromptV1(locale: LangCode = 'zh-CN'): string {
  return productProductionText(locale, 'chatAdvancedInstruction9') + chatOpeningContinuationReviewPromptV1(locale)
}

/** v5 reviews source/candidates afresh; rejected reports are audit history,
 * never evidence to copy or a draft to repair into a passing verdict. */
export function chatOpeningIndependentReviewPromptV1(locale: LangCode = 'zh-CN'): string {
  return productProductionText(locale, 'chatAdvancedInstruction10') + chatOpeningScopedReviewPromptV1(locale)
}

/** v13 prepares authored circumstances, not future outcomes. Existing facts,
 * audiences and discovery rules carry the background into the same runtime. */
export function chatOpeningBackgroundProductionPromptV1(locale: LangCode = 'zh-CN'): string {
  return productProductionText(locale, 'chatAdvancedInstruction11') + chatOpeningReferencePromptV3(locale)
}

/** v7 tests substantive background within the existing five review dimensions. */
export function chatOpeningBackgroundReviewPromptV1(locale: LangCode = 'zh-CN'): string {
  return productProductionText(locale, 'chatAdvancedInstruction12') + chatOpeningIndependentReviewPromptV1(locale)
}

/** v14 prepares usable circumstances before choosing dramatic directions. */
export function chatOpeningBackgroundProductionPromptV2(locale: LangCode = 'zh-CN'): string {
  return productProductionText(locale, 'chatAdvancedInstruction13') + chatOpeningReferencePromptV3(locale)
}

/** v9 adds an explicit development witness; v7/v8 prompt bytes remain frozen. */
export function chatOpeningBackgroundReviewPromptV2(locale: LangCode = 'zh-CN'): string {
  return chatOpeningDevelopmentReviewRuleV3(locale) + chatOpeningBackgroundReviewPromptV1(locale)
    .replace(productProductionText(locale, 'chatAdvancedInstruction14'), productProductionText(locale, 'chatAdvancedInstruction15'))
    .replace(productProductionText(locale, 'chatAdvancedInstruction16'), productProductionText(locale, 'chatAdvancedInstruction17'))
    .replace(productProductionText(locale, 'chatAdvancedInstruction18'), productProductionText(locale, 'chatAdvancedInstruction19'))
}

/** v10 states the review once instead of stacking every historical amendment.
 * Complete registered sources, both witnesses and the v3 parser stay intact. */
export function chatOpeningBackgroundReviewPromptV3(locale: LangCode = 'zh-CN'): string {
  return productProductionText(locale, 'chatAdvancedInstruction20') + chatOpeningAgencyReviewRuleV2(locale) + '\n' + chatOpeningDevelopmentReviewRuleV3(locale) + productProductionText(locale, 'chatAdvancedInstruction21')
}
