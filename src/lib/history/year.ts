import { HistoryGuardErrorV1 } from './guard-errors'
export { formatHistoricalYear, compareHistoricalDatesV1 } from './year-format'

/** Author text may be a relative date. Blank numeric input is not year zero. */
export function parseHistoricalYearInputV1(value: string): number | null {
  if (!value.trim()) return null
  const year = Number(value)
  if (!/^[+-]?\d+$/.test(value.trim()) || !Number.isSafeInteger(year)) throw new HistoryGuardErrorV1('yearIntegerRequired')
  return year
}
