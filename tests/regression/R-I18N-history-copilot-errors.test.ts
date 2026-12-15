import { afterEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/history-copilot-errors-legacy-v1.json'
import { historyCopilotErrorCasesV1 } from '../helpers/history-copilot-error-cases'
import { HistoryGuardErrorV1, type HistoryGuardKindV1 } from '../../src/lib/history/guard-errors'
import { HISTORY_ERROR_CATALOGS, historyGuardFailureText } from '../../src/i18n/history-errors'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { historyUIFailureText, historyUIOriginalDiagnostic } from '../../src/i18n/history-ui-failure'
import { authorSaveFailureText, authorSaveOriginalDiagnostic } from '../../src/i18n/author-save'

const kinds: Record<string, HistoryGuardKindV1> = {
  'text-request-options': 'textRequestOptions', 'text-snapshot-hash': 'textSnapshotBaseline', 'text-json': 'textCandidateJSON',
  'text-value': 'textCandidateText', 'joint-json': 'jointTextCandidateJSON', 'joint-values': 'jointTextCandidateFields',
  'joint-selection': 'jointTextSelection', 'text-candidate-owner': 'textCandidateOwner', 'text-baseline-hash': 'textBaselineHash',
  'text-no-fields': 'textSelectionRequired', 'text-project': 'textProjectMismatch', 'event-project': 'eventProjectMismatch',
  'suggestion-project': 'suggestionProjectMismatch', 'content-project': 'keywordProjectMismatch', 'refine-project': 'keywordProjectMismatch',
  'adopt-world-text-contract': 'adoptWorldTextContract', 'adopt-world-overview-readonly': 'adoptOverviewReadOnly',
  'adopt-work-text-contract': 'adoptWorkTextContract', 'adopt-work-text-baseline': 'adoptTextBaseline',
  'adopt-suggestion-channel': 'adoptSuggestionOnly', 'adopt-world-analysis-fields': 'adoptWorldAnalysisFields',
}
afterEach(() => vi.unstubAllGlobals())
async function failure(id: string, run: () => unknown | Promise<unknown>) {
  let cause: unknown
  try { await run() } catch (error) { cause = error }
  expect(cause, id).toBeInstanceOf(HistoryGuardErrorV1)
  const error = cause as HistoryGuardErrorV1
  expect(error.kind).toBe(kinds[id])
  return error
}
it.each(historyCopilotErrorCasesV1())('%s preserves independently captured old diagnostics and error shape', async (id, run) => {
  const error = await failure(id, run), old = gold.errors.find(row => row.id === id)!
  expect(old).toBeTruthy()
  expect({ message: error.message, name: error.name, keys: Object.keys(error), json: JSON.stringify(error) })
    .toEqual({ message: old.message, name: old.name, keys: old.keys, json: old.json })
})
it.each(SUPPORTED_LOCALES)('%s displays actual admission failures in the current language without model/database work or flattened tags', async locale => {
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('ADMISSION_FAILURE_FORBIDS_NETWORK') }))
  const cases = historyCopilotErrorCasesV1()
  expect(cases).toHaveLength(21); expect(Object.keys(kinds).sort()).toEqual(cases.map(([id]) => id).sort())
  for (const [id, run] of cases) {
    const error = await failure(id, run), expected = HISTORY_ERROR_CATALOGS[locale][kinds[id]]
    expect(historyGuardFailureText(locale, error)).toBe(expected)
    expect(historyUIFailureText(locale, { cause: error, fallback: 'candidateParseFailed' })).toBe(expected)
    expect(authorSaveFailureText(locale, error)).toBe(expected)
    expect(historyUIOriginalDiagnostic({ cause: error, fallback: 'candidateParseFailed' })).toBeUndefined()
    expect(authorSaveOriginalDiagnostic(error)).toBeUndefined()
    expect(expected).not.toMatch(/\[(?:adopt|HistoryText)\]/)
    if (locale !== 'zh-CN') expect(expected).not.toMatch(/\p{Script=Han}/u)
    expect(error.message).toBe(gold.errors.find(row => row.id === id)!.message)
  }
  expect(fetch).not.toHaveBeenCalled()
})
