import type { LangCode } from '../../i18n/catalog'
import { masterGenerationTranslator } from '../../i18n/master-generation'

/** Transient arguments for an explicit direction-selection action. */
export interface InspirationDirectionChoiceV1 {
  kind: 'compare' | 'position-open'
  index: number
  title: string
}
export function parseInspirationDirectionChoiceV1(value: unknown): InspirationDirectionChoiceV1 | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const row = value as Record<string, unknown>
  if (Object.keys(row).some(key => !['kind', 'index', 'title'].includes(key))
    || (row.kind !== 'compare' && row.kind !== 'position-open')
    || !Number.isInteger(row.index) || Number(row.index) < 1 || Number(row.index) > 4
    || typeof row.title !== 'string' || !row.title.trim()) return null
  return { kind: row.kind, index: Number(row.index), title: row.title }
}

export function appendInspirationDirectionV1(hint: string, choice: InspirationDirectionChoiceV1, locale: LangCode): string {
  const t = masterGenerationTranslator(locale)
  const direction = t(choice.kind === 'position-open' ? 'inspirationPositionDirectionRequest' : 'inspirationComparedDirectionRequest', { index: choice.index, title: choice.title })
  return [hint, direction, `inspirationDirectionIndex=${choice.index}`].filter(Boolean).join('\n')
}
