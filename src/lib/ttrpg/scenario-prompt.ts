import type { LangCode } from '../../i18n/catalog'
import { productProductionText } from '../../i18n/product-production'

/** Prompt schema is paired with scenario-authoring's deterministic parser and compiler. */
export function ttrpgScenarioPromptV1(locale: LangCode = 'zh-CN'): string {
  return productProductionText(locale, 'ttrpgScenario')
}

/** Original default-language export retained for existing callers. */
export const TTRPG_SCENARIO_PROMPT_V1 = ttrpgScenarioPromptV1()
