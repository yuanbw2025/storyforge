import type { LangCode } from './catalog'
import type { StoryCoreGeneratableField } from '../lib/registry/field-registry'
import { masterUITranslator } from './master-ui'

// Presentation only. The field registry continues to own targets and permissions.
const EMOJI: Record<StoryCoreGeneratableField, string> = {
  logline: '📜', concept: '💡', theme: '🎯', centralConflict: '⚔️',
  plotPattern: '📊', mainPlot: '🛤', subPlots: '🎼',
}

export function storyCoreFieldLabelV1(locale: LangCode, field: StoryCoreGeneratableField): string {
  return masterUITranslator(locale)(`storyLabel_${field}`)
}

export function storyCoreFieldPresentationV1(locale: LangCode, field: StoryCoreGeneratableField) {
  const t = masterUITranslator(locale), label = storyCoreFieldLabelV1(locale, field)
  return {
    emoji: EMOJI[field], label, description: t(`storyDescription_${field}`),
    dimension: field === 'logline' || field === 'concept' ? t(`storyDimension_${field}`) : label,
  }
}
