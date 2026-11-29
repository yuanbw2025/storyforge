import type { LangCode } from './catalog'
import { displayInspirationUI, type InspirationUIKey } from './inspiration-ui'
import { masterCandidateEnumLabel } from './master-candidate-fields'
import { formatDate } from './format'
import type { ReverseCharacter, ReverseMultiWorldResult } from '../lib/ai/inspiration-reverse'
import type { InspirationResultMode, InspirationSourceKind } from '../lib/types/inspiration-workspace'

export function inspirationModeLabelV1(locale: LangCode, mode: InspirationResultMode | 'full'): string {
  const labels: Record<InspirationResultMode | 'full', InspirationUIKey> = { single: 'reverseLabel', multiworld: 'reverseLabel', full: 'mode_full', organize: 'mode_organize', compare: 'mode_compare', deepen: 'mode_deepen', 'position-open': 'mode_position_open', 'position-defined': 'mode_position_defined' }
  return displayInspirationUI(locale, labels[mode])
}
export function inspirationSourceLabelV1(locale: LangCode, source: InspirationSourceKind): string {
  return displayInspirationUI(locale, `source_${source}`)
}
const worldTypes = {
  primary: 'worldType_primary', traversal: 'worldType_traversal', instance: 'worldType_instance',
  parallel: 'worldType_parallel', ascension: 'worldType_ascension', custom: 'worldType_custom',
} satisfies Record<ReverseMultiWorldResult['worlds'][number]['type'], InspirationUIKey>
export function inspirationWorldTypeLabelV1(locale: LangCode, type: ReverseMultiWorldResult['worlds'][number]['type']): string {
  return displayInspirationUI(locale, Object.prototype.hasOwnProperty.call(worldTypes, type) ? worldTypes[type] : 'unknownWorldType')
}
export function inspirationCharacterAxesLabelV1(locale: LangCode, character: Pick<ReverseCharacter, 'roleWeight' | 'orderAxis' | 'moralAxis'>): string {
  if (!['main', 'secondary', 'npc', 'extra'].includes(character.roleWeight)
    || !['lawful', 'neutral', 'chaotic'].includes(character.orderAxis)
    || !['good', 'neutral', 'evil'].includes(character.moralAxis)) return displayInspirationUI(locale, 'incompleteAxes')
  return displayInspirationUI(locale, 'characterAxes', {
    role: masterCandidateEnumLabel(locale, 'roleWeight', character.roleWeight),
    order: masterCandidateEnumLabel(locale, 'orderAxis', character.orderAxis),
    moral: masterCandidateEnumLabel(locale, 'moralAxis', character.moralAxis),
  })
}
export function inspirationFragmentDateV1(locale: LangCode, timestamp: number): string {
  return Number.isFinite(new Date(timestamp).getTime())
    ? formatDate(locale, timestamp, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' })
    : displayInspirationUI(locale, 'unknownDate')
}
