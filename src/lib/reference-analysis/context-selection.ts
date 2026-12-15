import type { LangCode } from '../../i18n/catalog'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'

/** Preserve all selected reference analysis units. Request-level reading is accounted for separately. */
export function selectReferenceMethods(units: string[], locale: LangCode = 'zh-CN'): string {
  if (!units.length) return ''
  const copy = readPreparedProjectCopy(locale)
  return copy.text('/source_1c1454b9c1899c8fc096d82b', { p0: copy.text('/source_5b01a9bdd846092533f5e57d'), p1: units.join('\n\n'), p2: units.length, p3: units.length })
}

/** Interleave first, last, middle to avoid always preferring the opening. */
export function spreadReferenceItems<T>(items: T[]): T[] {
  if (items.length < 3) return [...items]
  const indices = [0, items.length - 1, Math.floor(items.length / 2)]
  return [...new Set([...indices, ...items.map((_, index) => index)])].map(index => items[index])
}
