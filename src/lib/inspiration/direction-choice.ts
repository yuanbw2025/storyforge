/** Local UI draft state, not a new Work preference or model permission. */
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

/** Recognize only the complete two legacy generated wrappers with matching
 * ordinals. Keep the stored hint intact; the caller projects a read-only view.
 * Unknown/ambiguous author text is never removed by a prefix-only regex. */
export function legacyInspirationDirectionViewV1(hint: string): { hint: string; choice: InspirationDirectionChoiceV1 } | null {
  if (typeof hint !== 'string') return null
  const pattern = /^【准备方向选择】灵感方向选择=([1-4])。从最近已确认(定位|方向)比较中选择第\1项“([\s\S]*?)”，沿此方向深化；保留作者原有要求。$/gm
  const matches = [...hint.matchAll(pattern)]
  if (matches.length !== 1 || !matches[0][3].trim()) return null
  if ([...hint.matchAll(/(?:灵感方向选择|\binspirationDirectionIndex)\s*=/g)].length !== 1) return null
  const match = matches[0], start = match.index!, end = start + match[0].length
  return { hint: hint.slice(0, start > 0 && hint[start - 1] === '\n' ? start - 1 : start) + hint.slice(end),
    choice: { kind: match[2] === '定位' ? 'position-open' : 'compare', index: Number(match[1]), title: match[3] } }
}
