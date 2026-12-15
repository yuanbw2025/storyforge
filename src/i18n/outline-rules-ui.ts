import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { getLang } from './index'
import { authorSaveFailureText, isKnownAuthorSaveFailure } from './author-save'
import { outlineRulesUiTranslator, type OutlineRulesUiErrorKey, type OutlineRulesUiKey } from './outline-rules-ui-source'
import { outlineRulesGenerationTranslator } from './outline-rules-generation-source'
import { SYSTEM_FICTION_ELEMENT_FIELDS } from '../lib/prose/system-fiction-contract'
import type { CreativeRulesField } from '../lib/agent/creative-rules-copilot'
export { OUTLINE_RULES_UI_CATALOGS, outlineRulesUiTranslator, OutlineRulesUiErrorV1, outlineRulesPlanStatus, outlineRulesSeverity, type OutlineRulesUiKey, type OutlineRulesUiErrorKey } from './outline-rules-ui-source'
export interface OutlineRulesUiFailure { cause: unknown; fallback: OutlineRulesUiErrorKey }
export function outlineRulesUiFailureText(locale: LangCode, cause: unknown, fallback: OutlineRulesUiErrorKey = 'errorOperation'): string {
  return isKnownAuthorSaveFailure(cause) ? authorSaveFailureText(locale, cause) : outlineRulesUiTranslator(locale)(fallback)
}
export function outlineRulesUiText(key: OutlineRulesUiKey, params?: MessageParams): () => string {
  const captured = params ? { ...params } : undefined
  return () => outlineRulesUiTranslator(getLang())(key, captured)
}
export function systemFictionFieldsPresentation(locale: LangCode) {
  const u = outlineRulesUiTranslator(locale), g = outlineRulesGenerationTranslator(locale)
  return SYSTEM_FICTION_ELEMENT_FIELDS.map(field => {
    const key = ('placeholder_' + field.key) as OutlineRulesUiKey
    if (outlineRulesUiTranslator('zh-CN')(key) !== field.placeholder || outlineRulesGenerationTranslator('zh-CN')(('system_' + field.key) as Parameters<typeof g>[0]) !== field.label) throw new Error('I18N_SYSTEM_FICTION_FIELD_SOURCE_CHANGED')
    return { ...field, label: g(('system_' + field.key) as Parameters<typeof g>[0]), placeholder: u(key) }
  })
}
export function outlineRulesFieldLabel(locale: LangCode, field: CreativeRulesField | undefined): string {
  const u = outlineRulesUiTranslator(locale)
  return field === 'systemFictionElements' ? u('elements') : field === 'writingStyle' || field === 'atmosphere' || field === 'specialRequirements' ? u(field) : u('candidate')
}
