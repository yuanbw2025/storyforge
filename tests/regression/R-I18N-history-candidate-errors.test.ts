import { expect, it } from 'vitest'
import gold from '../fixtures/i18n/history-candidate-errors-legacy-v1.json'
import { historyCandidateErrorCasesV1 } from '../helpers/history-candidate-error-cases'
import { HistoryGuardErrorV1, historyTaggedGuardErrorV1, type HistoryGuardDiagnosticTagV1, type HistoryGuardKindV1 } from '../../src/lib/history/guard-errors'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { HISTORY_ERROR_CATALOGS, historyGuardFailureText } from '../../src/i18n/history-errors'
import { historyUIFailureText, historyUIOriginalDiagnostic } from '../../src/i18n/history-ui-failure'
import { authorSaveFailureText, authorSaveOriginalDiagnostic } from '../../src/i18n/author-save'

it.each(historyCandidateErrorCasesV1())('%s preserves actual independently captured failure bytes and Error shape', (id, run) => {
  const before = gold.errors.find(row => row.id === id)!
  expect(before, id).toBeTruthy()
  let caught: unknown
  try { run() } catch (cause) { caught = cause }
  expect(caught, id).toBeInstanceOf(HistoryGuardErrorV1)
  const error = caught as HistoryGuardErrorV1
  expect({ message: error.message, name: error.name, keys: Object.keys(error), json: JSON.stringify(error) }).toEqual({ message: before.message, name: before.name, keys: before.keys, json: before.json })
  expect(Object.getOwnPropertyDescriptor(error, 'kind')).toMatchObject({ enumerable: false, writable: false })
  expect(Reflect.set(error, 'kind', 'recordInvalid')).toBe(false)
})

it.each(SUPPORTED_LOCALES)('%s translates actual parser failures at each current-language consumer without exposing source tags or changing candidates', locale => {
  const cases = historyCandidateErrorCasesV1()
  expect(cases).toHaveLength(58)
  for (const [id, run] of cases) {
    let caught: unknown
    try { run() } catch (cause) { caught = cause }
    expect(caught, id).toBeInstanceOf(HistoryGuardErrorV1)
    const error = caught as HistoryGuardErrorV1, native = historyGuardFailureText(locale, error)
    expect(native).toBe(HISTORY_ERROR_CATALOGS[locale][error.kind])
    expect(native).not.toMatch(/\[History(?:Events|Keyword)/)
    if (locale !== 'zh-CN') expect(native).not.toMatch(/\p{Script=Han}/u)
    expect(historyUIFailureText(locale, { cause: error, fallback: 'candidateParseFailed' })).toBe(native)
    expect(authorSaveFailureText(locale, error)).toBe(native)
    expect(historyUIOriginalDiagnostic({ cause: error, fallback: 'candidateParseFailed' })).toBeUndefined()
    expect(authorSaveOriginalDiagnostic(error)).toBeUndefined()
    expect(error.message).toBe(gold.errors.find(row => row.id === id)!.message)
  }
})

it('keeps finite diagnostic tags in legacy Error.message with unchanged enumerable shape', () => {
  const cases: Array<[Exclude<HistoryGuardKindV1, 'recordInvalid'>, HistoryGuardDiagnosticTagV1]> = [
    ['eventTimelineChanged', 'HistoryEvents'], ['suggestionDraftChanged', 'HistoryKeywordSuggestions'],
    ['contentDraftAlreadySaved', 'HistoryKeywordContent'], ['contentDraftChanged', 'HistoryKeywordContent'], ['refineOriginalChanged', 'HistoryKeywordRefine'],
  ]
  for (const [kind, tag] of cases) {
    const error = historyTaggedGuardErrorV1(kind, tag)
    expect(error).toBeInstanceOf(HistoryGuardErrorV1)
    expect(error.message).toBe(`[${tag}] ${HISTORY_ERROR_CATALOGS['zh-CN'][kind]}`)
    expect(error.name).toBe('Error'); expect(Object.keys(error)).toEqual([]); expect(JSON.stringify(error)).toBe('{}')
    for (const locale of SUPPORTED_LOCALES) expect(historyGuardFailureText(locale, error)).toBe(HISTORY_ERROR_CATALOGS[locale][kind])
  }
})
