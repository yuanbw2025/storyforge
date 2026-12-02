import type { LangCode } from '../../i18n/catalog'
import { productProductionText } from '../../i18n/product-production'
import {chatOpeningAgencyCreationRuleV2} from './opening-agency'

/** v9 only; legacy source-copying prompts keep their frozen bytes. */
export function chatOpeningReferencePromptV1(locale: LangCode = 'zh-CN'): string {
  return productProductionText(locale, 'chatAdvancedInstruction0', { p0: chatOpeningAgencyCreationRuleV2(locale) })
}
