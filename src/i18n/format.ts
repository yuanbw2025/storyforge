import type { LangCode } from './catalog'

/** Display only. Canonical JSON, hashes, amounts and stored timestamps stay raw. */
export function formatNumber(locale: LangCode, value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(locale, options).format(value)
}

export function formatDate(locale: LangCode, value: number | Date, options?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale, options).format(value)
}

/** Formats the stated currency; this never converts an amount or exchange rate. */
export function formatCurrency(locale: LangCode, value: number, currency: string): string {
  return formatNumber(locale, value, { style: 'currency', currency })
}

export function compareDisplayText(locale: LangCode, left: string, right: string): number {
  return new Intl.Collator(locale, { numeric: true, sensitivity: 'base' }).compare(left, right)
}
