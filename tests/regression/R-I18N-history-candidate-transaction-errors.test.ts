import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { useHistoricalStore } from '../../src/stores/historical'
import { HistoryGuardErrorV1, type HistoryGuardKindV1 } from '../../src/lib/history/guard-errors'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { HISTORY_ERROR_CATALOGS, historyGuardFailureText } from '../../src/i18n/history-errors'
import { historyUIFailureText, historyUIOriginalDiagnostic } from '../../src/i18n/history-ui-failure'
import { allocateHistoryEventDraftIdsV1, type HistoryEventCandidatesV1 } from '../../src/lib/history/event-creation-contract'
import { readHistoryEventCreationSnapshotV1, adoptHistoryEventCreationInTransactionV1 } from '../../src/lib/history/event-creation-adoption'
import { createHistoryKeywordDraftV1, readHistoryKeywordDraftsV1, saveHistoryKeywordDraftsV1 } from '../../src/lib/history/keyword-drafts'
import { allocateHistoryKeywordSuggestionIdsV1, readHistoryKeywordSuggestionsSnapshotV1, adoptHistoryKeywordSuggestionsV1 } from '../../src/lib/history/keyword-suggestions'
import { readHistoryKeywordContentSnapshotV1, adoptHistoryKeywordContentV1 } from '../../src/lib/history/keyword-content'
import { readHistoryKeywordRefineSnapshotV1, adoptHistoryKeywordRefineV1 } from '../../src/lib/history/keyword-refine'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'

beforeEach(async () => {
  await db.delete(); await db.open(); resetPendingEditCoordinatorForTestsV1()
  useHistoricalStore.setState({ events: [], keywords: [], loading: false, loadingKeywords: false, loadedEventsScope: null, loadedKeywordsScope: null, eventsReadFailure: null, keywordsReadFailure: null })
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('CANDIDATE_ERROR_TEST_FORBIDS_NETWORK') }))
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); vi.restoreAllMocks(); vi.unstubAllGlobals(); db.close() })
async function snapshot() { return Promise.all(db.tables.map(async table => [table.name, await table.toArray()])) }

it.each(SUPPORTED_LOCALES.flatMap(locale => (['world', 'work'] as const).map(owner => ({ locale, owner }))))('$locale/$owner retains original records and candidates when real scoped adoption detects a stale baseline', async ({ locale, owner }) => {
  const f = await seedCurrentWorkspace('Author 原始 workspace', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
  const world = { projectId: f.scope.projectId, worldId: f.scope.worldId }
  if (owner === 'world') { await db.projects.update(world.projectId, { activeWorkId: null }); await db.works.delete(f.scope.workId) }
  const scope = owner === 'world' ? world : f.scope, selection = { scope, worldGroupId: null }
  const store = useHistoricalStore.getState()
  const eventId = await store.addEvent({ ...world, title: 'Author 原始 event', year: null, date: 'Before the flood', era: 'custom', description: 'Author 原始 event body', isHistorical: false }, world)
  const keywordId = await store.addKeyword({ ...world, keyword: 'Author 原始 keyword', category: 'culture', era: 'custom', description: 'Author 原始 keyword body' }, world)
  async function unchangedFailure(kind: Exclude<HistoryGuardKindV1, 'recordInvalid'>, action: () => Promise<unknown>, candidate: unknown) {
    const before = await snapshot(), original = structuredClone(candidate)
    let caught: unknown
    try { await action() } catch (cause) { caught = cause }
    expect(caught, kind).toBeInstanceOf(HistoryGuardErrorV1)
    const error = caught as HistoryGuardErrorV1
    expect(error.kind).toBe(kind)
    const native = historyGuardFailureText(locale, error)
    expect(native).toBe(HISTORY_ERROR_CATALOGS[locale][kind]); expect(native).not.toMatch(/\[History(?:Events|Keyword)/)
    if (locale !== 'zh-CN') expect(native).not.toMatch(/\p{Script=Han}/u)
    expect(historyUIFailureText(locale, { cause: error, fallback: 'agentAdoptionFailed' })).toBe(native)
    expect(historyUIOriginalDiagnostic({ cause: error, fallback: 'agentAdoptionFailed' })).toBeUndefined()
    expect(candidate).toEqual(original); expect(await snapshot()).toEqual(before)
    expect(await db.agentRuns.count()).toBe(0)
  }
  const eventSnapshot = await readHistoryEventCreationSnapshotV1({ ...scope, worldGroupId: null }, { mode: 'supplement', draftIds: allocateHistoryEventDraftIdsV1(1) })
  const events: HistoryEventCandidatesV1 = { version: 1, events: [{ draftId: eventSnapshot.request.draftIds[0], title: 'Candidate 作者 title', era: 'custom', date: 'Later', description: 'Candidate 作者 body', impact: '' }], selectedIds: [eventSnapshot.request.draftIds[0]] }
  await store.updateEvent(eventId, { description: 'Author 后续 event edit' }, world)
  await unchangedFailure('eventTimelineChanged', () => adoptHistoryEventCreationInTransactionV1({ target: 'historicalTimelineEvents', mode: 'add-many', historyEventCreation: eventSnapshot, data: events }), events)
  expect((await db.historicalTimelineEvents.get(eventId))?.description).toBe('Author 后续 event edit')
  expect(await db.historicalTimelineEvents.count()).toBe(1)

  const draft = { ...createHistoryKeywordDraftV1('Author 原始 draft'), description: 'Author 原始 draft body' }
  let current = await saveHistoryKeywordDraftsV1({ ...selection, expectedRevision: null, value: { version: 1, drafts: [draft] } })
  const suggestionSnapshot = await readHistoryKeywordSuggestionsSnapshotV1(selection, { draftIds: allocateHistoryKeywordSuggestionIdsV1(1) })
  const suggestions = { version: 1 as const, suggestions: [{ draftId: suggestionSnapshot.request.draftIds[0], keyword: 'Candidate 作者 keyword', category: 'culture' as const, era: 'custom', reason: 'Candidate 作者 reason' }], selectedIds: [...suggestionSnapshot.request.draftIds] }
  current = await saveHistoryKeywordDraftsV1({ ...selection, expectedRevision: current.revision, value: { version: 1, drafts: [{ ...draft, conceptNote: 'Author 后续 intention' }] } })
  await unchangedFailure('suggestionDraftChanged', () => adoptHistoryKeywordSuggestionsV1({ target: 'agentEvents', mode: 'add-many', historyKeywordSuggestions: suggestionSnapshot, data: suggestions }), suggestions)

  const contentSnapshot = await readHistoryKeywordContentSnapshotV1(selection, { mode: 'fill-empty', targets: [{ draftId: draft.draftId, fields: ['location'] }] })
  const content = { version: 1 as const, patches: [{ draftId: draft.draftId, values: { location: 'Candidate 作者 location' } }], selectedTargets: [{ draftId: draft.draftId, fields: ['location' as const] }] }
  current = await saveHistoryKeywordDraftsV1({ ...selection, expectedRevision: current.revision, value: { version: 1, drafts: [{ ...current.value.drafts[0], description: 'Author 再次 draft edit' }] } })
  await unchangedFailure('contentDraftChanged', () => adoptHistoryKeywordContentV1({ target: 'agentEvents', mode: 'add-many', historyKeywordContent: contentSnapshot, data: content }), content)
  expect((await readHistoryKeywordDraftsV1(selection)).value).toEqual(current.value)
  expect(await db.historicalKeywords.count()).toBe(1)

  const refineSnapshot = await readHistoryKeywordRefineSnapshotV1(selection, { keywordId, fields: ['description'], mode: 'polish' })
  const refinement = { version: 1 as const, values: { description: 'Candidate 作者 refinement' }, selectedFields: ['description' as const] }
  await store.updateKeyword(keywordId, { description: 'Author 后续 saved entry' }, world)
  await unchangedFailure('refineOriginalChanged', () => adoptHistoryKeywordRefineV1({ target: 'historicalKeywords', mode: 'replace', historyKeywordRefine: refineSnapshot, data: refinement }), refinement)
  expect((await db.historicalKeywords.get(keywordId))?.description).toBe('Author 后续 saved entry')
  if (owner === 'world') expect(await db.works.count()).toBe(0)
})
