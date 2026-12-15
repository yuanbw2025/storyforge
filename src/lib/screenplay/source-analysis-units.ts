import type { LangCode } from '../../i18n/catalog'
import { screenplayDiagnosticTextV1 } from '../../i18n/screenplay-diagnostics'
import type { AdaptationSourceUnit } from '../types'

/**
 * A full-text adaptation treats the written manuscript as canon. Outline units
 * are only the fallback source when the selected work has no written chapters.
 */
export function screenplaySourceAnalysisUnitsV1(units: AdaptationSourceUnit[]): AdaptationSourceUnit[] {
  const writtenChapters = units.filter(unit => unit.sourceKind === 'chapter' && unit.wordCount > 0)
  if (writtenChapters.length > 0) return writtenChapters
  return units.filter(unit => unit.sourceKind === 'outline-node' && unit.summary.trim().length > 0)
}

export function screenplaySourceAnalysisUnitLabelV1(unit: AdaptationSourceUnit, locale: LangCode = 'zh-CN'): string {
  if (unit.sourceKind === 'chapter') return screenplayDiagnosticTextV1(locale, 'msg_85d18f15ff', { p0: unit.label, p1: unit.wordCount })
  return screenplayDiagnosticTextV1(locale, 'msg_302e6dde37', { p0: unit.label })
}
