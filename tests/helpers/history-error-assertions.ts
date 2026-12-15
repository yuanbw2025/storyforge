import { expect } from 'vitest'
import type { LangCode } from '../../src/i18n/catalog'
import { HISTORY_ERROR_CATALOGS } from '../../src/i18n/history-errors'
import { displayHistoryUI } from '../../src/i18n/history-ui'
import { HistoryGuardErrorV1, type HistoryRecordLabelKeyV1, type HistoryGuardKindV1 } from '../../src/lib/history/guard-errors'

/** Each caller supplies its expected parser label. Expected text is not
 * obtained from the same production failure presenter being tested. */
export function assertHistoryParserFailureV1(host: HTMLElement, locale: LangCode, cause: unknown, recordLabel?: HistoryRecordLabelKeyV1, kind?: Exclude<HistoryGuardKindV1, 'recordInvalid'>) {
  const diagnostic = host.querySelector('[data-i18n-original-diagnostic=history]')
  if (recordLabel !== undefined) {
    expect(cause).toBeInstanceOf(HistoryGuardErrorV1)
    expect((cause as HistoryGuardErrorV1).kind).toBe('recordInvalid')
    expect((cause as HistoryGuardErrorV1).label).toBe(recordLabel)
    const catalog = HISTORY_ERROR_CATALOGS[locale]
    expect(host.querySelector('[role=alert] p')?.textContent).toBe(catalog.recordInvalid.replace('{label}', () => catalog[`label_${recordLabel}`]))
    expect(diagnostic).toBeNull()
  } else if (kind !== undefined) {
    expect(cause).toBeInstanceOf(HistoryGuardErrorV1)
    expect((cause as HistoryGuardErrorV1).kind).toBe(kind)
    expect(host.querySelector('[role=alert] p')?.textContent).toBe(HISTORY_ERROR_CATALOGS[locale][kind])
    expect(diagnostic).toBeNull()
  } else {
    expect(cause).toBeInstanceOf(Error); expect(cause).not.toBeInstanceOf(HistoryGuardErrorV1)
    expect(host.querySelector('[role=alert] p')?.textContent).toBe(displayHistoryUI(locale, 'candidateParseFailed'))
    expect(diagnostic?.textContent).toBe((cause as Error).message)
    expect(diagnostic?.closest('details')?.open).toBe(false)
  }
}
