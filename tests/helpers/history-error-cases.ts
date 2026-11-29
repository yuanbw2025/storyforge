import { copyHistoryAuthorOriginV1, copyHistoryAuthorScopeV1, copyHistoryAuthorSelectionV1, copyHistoryTextPatchV1, historyAuthorRecordV1 } from '../../src/lib/types/history'
import { parseHistoricalYearInputV1 } from '../../src/lib/history/year'

/** Invalid public inputs exercise the real parsers, not copies of their predicates. */
export function historyParserErrorCasesV1(): Array<[string, () => unknown]> {
  return [
    ['scope-array', () => copyHistoryAuthorScopeV1([])],
    ['origin-null', () => copyHistoryAuthorOriginV1(null)],
    ['origin-version', () => copyHistoryAuthorOriginV1({ version: 2, kind: 'world', scope: {} })],
    ['scope-unknown-field', () => copyHistoryAuthorOriginV1({ version: 1, kind: 'world', scope: { projectId: 1, worldId: 1, workId: 1 } })],
    ['scope-missing-id', () => copyHistoryAuthorOriginV1({ version: 1, kind: 'work', scope: { projectId: 1, worldId: 1 } })],
    ['scope-unsafe-id', () => copyHistoryAuthorOriginV1({ version: 1, kind: 'world', scope: { projectId: Number.MAX_SAFE_INTEGER + 1, worldId: 1 } })],
    ['selection-null', () => copyHistoryAuthorSelectionV1(null)],
    ['selection-all-target', () => copyHistoryAuthorSelectionV1({ kind: 'all', worldGroupId: null })],
    ['selection-zero-target', () => copyHistoryAuthorSelectionV1({ kind: 'partition', worldGroupId: 0 })],
    ['patch-unknown-field', () => copyHistoryTextPatchV1({ overview: '', events: '[]' })],
    ['patch-empty', () => copyHistoryTextPatchV1({})],
    ['patch-nontext', () => copyHistoryTextPatchV1({ overview: false })],
    ['record-prototype', () => historyAuthorRecordV1(new Date(), [], 'External 作者 label')],
    ['record-symbol', () => historyAuthorRecordV1({ [Symbol('private')]: 1 }, [], 'External 作者 label')],
    ['record-accessor', () => historyAuthorRecordV1(Object.defineProperty({}, 'x', { get() { throw Error('GETTER_MUST_NOT_RUN') } }), ['x'], 'External 作者 label')],
    ['year-fraction', () => parseHistoricalYearInputV1('1.5')],
    ['year-unsafe', () => parseHistoricalYearInputV1('9007199254740992')],
  ]
}
