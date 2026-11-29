import Dexie from 'dexie'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { useHistoricalStore } from '../../src/stores/historical'
import * as scopes from '../../src/lib/workspace/scope'
import { useHistoryStore } from '../../src/stores/project-singletons'
import { HistoryGuardErrorV1, type HistoryGuardKindV1 } from '../../src/lib/history/guard-errors'
import { historyGuardFailureText } from '../../src/i18n/history-errors'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import type { WorldOwnerScope } from '../../src/lib/types'
import type { HistoryAuthorOriginV1 } from '../../src/lib/types/history'

beforeEach(async () => {
  resetPendingEditCoordinatorForTestsV1(); await db.delete(); await db.open()
  useHistoricalStore.setState({ events: [], keywords: [], loadedEventsScope: null, loadedKeywordsScope: null, loading: false, loadingKeywords: false, eventsReadFailure: null, keywordsReadFailure: null })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('READ_RECOVERY_FORBIDS_NETWORK') }))
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); vi.restoreAllMocks(); vi.unstubAllGlobals(); db.close() })
async function seed() {
  const f = await seedCurrentWorkspace('History recovery 作者', { purpose: 'world-engine' })
  const scope = { projectId: f.scope.projectId, worldId: f.scope.worldId }
  await db.projects.update(scope.projectId, { activeWorkId: null }); await db.works.delete(f.scope.workId)
  const state = useHistoricalStore.getState()
  const eventId = await state.addEvent({ projectId: scope.projectId, title: 'Original 作者 event', description: 'Original 事件 text', year: null, date: 'Before the flood', era: 'custom', isHistorical: false }, scope)
  const keywordId = await state.addKeyword({ projectId: scope.projectId, keyword: 'Original 作者 keyword', description: 'Original 词条 text', category: 'culture', era: 'custom' }, scope)
  return { scope, eventId, keywordId }
}
async function snapshot() { return Promise.all(db.tables.map(async table => [table.name, await table.toArray()])) }
const lists = [
  { table: 'historicalTimelineEvents', load: 'loadEvents', rows: 'events', failure: 'eventsReadFailure', loading: 'loading' },
  { table: 'historicalKeywords', load: 'loadKeywords', rows: 'keywords', failure: 'keywordsReadFailure', loading: 'loadingKeywords' },
] as const

it.each(lists)('$table retains exact read failure and recovers original records only on explicit reload', async list => {
  const { scope } = await seed(), original = scopes.readOwnedRows, cause = new DOMException('原始 quota diagnostic 👩🏽‍🚀', 'UnknownError')
  const before = await snapshot(), state = useHistoricalStore.getState()
  await state[list.load](scope)
  const spy = vi.spyOn(scopes, 'readOwnedRows').mockImplementation((...args) => args[1] === list.table ? Promise.reject(cause) : original(...args))
  await state[list.load](scope)
  expect(useHistoricalStore.getState()[list.failure]).toEqual({ scope, cause })
  expect(useHistoricalStore.getState()[list.failure]?.cause).toBe(cause)
  expect(useHistoricalStore.getState()[list.loading]).toBe(false)
  expect(useHistoricalStore.getState()[list.rows]).toEqual([])
  expect(await snapshot()).toEqual(before)
  const failedReads = spy.mock.calls.length
  await new Promise(resolve => setTimeout(resolve, 10))
  expect(spy.mock.calls).toHaveLength(failedReads)
  spy.mockRestore(); await state[list.load](scope)
  expect(useHistoricalStore.getState()[list.rows]).toHaveLength(1)
  expect(useHistoricalStore.getState()[list.failure]).toBeNull()
  expect(await snapshot()).toEqual(before); expect(await db.works.count()).toBe(0)
})

it.each(lists)('$table discards a late read failure from the previous World and its retry sequence', async list => {
  const a = await seed(), b = await seedCurrentWorkspace('Other World', { purpose: 'world-engine' })
  const scopeB = { projectId: b.scope.projectId, worldId: b.scope.worldId }, original = scopes.readOwnedRows
  let reject!: (cause: unknown) => void, entered!: () => void
  const ready = new Promise<void>(resolve => { entered = resolve }), gate = new Promise<never>((_, fail) => { reject = fail })
  const spy = vi.spyOn(scopes, 'readOwnedRows').mockImplementation((...args) => {
    if (args[1] === list.table && args[0].worldId === a.scope.worldId) { entered(); return gate }
    return original(...args)
  })
  const stale = useHistoricalStore.getState()[list.load](a.scope)
  await ready; await useHistoricalStore.getState()[list.load](scopeB)
  const current = useHistoricalStore.getState()
  reject(new Error('Late 作者 error')); await stale
  expect(useHistoricalStore.getState()[list.failure]).toBeNull()
  expect(useHistoricalStore.getState()[list.rows]).toEqual(current[list.rows])
  expect(useHistoricalStore.getState()[list.loading]).toBe(false)
  spy.mockRestore()
})

it.each(lists)('$table captures the input owner before asynchronous resolution and clears a superseded resolution failure', async list => {
  const { scope } = await seed(), input = { ...scope }, resolve = scopes.resolveWorldOwnerScopeLike
  let release!: () => void, entered!: () => void
  const ready = new Promise<void>(done => { entered = done }), gate = new Promise<void>(done => { release = done })
  const cause = new Error('Scope resolver 作者 failure')
  const spy = vi.spyOn(scopes, 'resolveWorldOwnerScopeLike').mockImplementationOnce(async () => { entered(); await gate; throw cause })
  const failed = useHistoricalStore.getState()[list.load](input)
  await ready; input.worldId += 100; release(); await failed
  expect(useHistoricalStore.getState()[list.failure]).toEqual({ scope, cause })
  spy.mockRestore(); expect(scopes.resolveWorldOwnerScopeLike).toBe(resolve)
  await useHistoricalStore.getState()[list.load](scope)
  expect(useHistoricalStore.getState()[list.failure]).toBeNull()
})

it.each(lists)('$table reports a failed post-commit refresh without losing the committed author edit', async list => {
  const f = await seed(), state = useHistoricalStore.getState(), original = scopes.readOwnedRows
  await state[list.load](f.scope)
  const cause = new Error('Readback 作者 unavailable')
  vi.spyOn(scopes, 'readOwnedRows').mockImplementation((...args) => args[1] === list.table ? Promise.reject(cause) : original(...args))
  const table = db.table(list.table), id = list.rows === 'events' ? f.eventId : f.keywordId
  if (list.rows === 'events') await state.updateEvent(id, { description: 'Committed 作者 input' }, f.scope)
  else await state.updateKeyword(id, { description: 'Committed 作者 input' }, f.scope)
  expect((await table.get(id)).description).toBe('Committed 作者 input')
  expect(useHistoricalStore.getState()[list.failure]?.cause).toBe(cause)
  expect(await db.agentRuns.count()).toBe(0)
})

it.each(['new-owner', 'same-owner-retry'] as const)('singleton %s never receives a late failure from an earlier native read', async mode => {
  const a = await seed(), b = await seedCurrentWorkspace('Other history scope', { purpose: 'world-engine' })
  const originA: HistoryAuthorOriginV1 = { version: 1, kind: 'world', scope: a.scope }
  const originB: HistoryAuthorOriginV1 = mode === 'new-owner' ? { version: 1, kind: 'world', scope: { projectId: b.scope.projectId, worldId: b.scope.worldId } } : originA
  const selection = { kind: 'partition' as const, worldGroupId: null }, original = scopes.readOwnedRowsInTransactionV1
  let release!: () => void, entered!: () => void, armed = true
  const ready = new Promise<void>(resolve => { entered = resolve }), gate = new Promise<void>(resolve => { release = resolve })
  const cause = new Error('Delayed 原始 singleton failure')
  vi.spyOn(scopes, 'readOwnedRowsInTransactionV1').mockImplementation((...args) => {
    const result = original(...args)
    if (armed && args[2] === 'histories' && args[1].worldId === a.scope.worldId) {
      armed = false
      return result.then(async () => { entered(); await Dexie.waitFor(gate); throw cause })
    }
    return result
  })
  const before = await snapshot(), state = useHistoryStore.getState()
  const stale = state.loadForHistoryAuthorV1({ origin: originA, selection }).catch(error => error)
  try {
    await ready; await state.loadForHistoryAuthorV1({ origin: originB, selection })
    expect(useHistoryStore.getState().loadedHistoryAuthorOrigin).toEqual(originB)
  } finally { release() }
  expect(await stale).toBe(cause)
  expect(useHistoryStore.getState().loadError).toBeNull(); expect(useHistoryStore.getState().historyLoadFailureV1).toBeNull()
  expect(useHistoryStore.getState().loadedHistoryAuthorOrigin).toEqual(originB); expect(await snapshot()).toEqual(before)
})

it.each(SUPPORTED_LOCALES)('%s keeps owner/identity/missing-record and singleton guards typed through native transactions', async locale => {
  const f = await seed(), state = useHistoricalStore.getState(), other = await seedCurrentWorkspace('Foreign scope', { purpose: 'world-engine' })
  const foreign: WorldOwnerScope = { projectId: other.scope.projectId, worldId: other.scope.worldId }
  const cases: Array<[HistoryGuardKindV1, () => Promise<unknown>]> = [
    ['eventWorkspaceMismatch', () => state.addEvent({ projectId: f.scope.projectId, title: '', description: '', year: null, date: '', era: 'custom', isHistorical: false }, foreign)],
    ['keywordWorkspaceMismatch', () => state.addKeyword({ projectId: f.scope.projectId, keyword: '', category: 'culture', era: 'custom', description: '' }, foreign)],
    ['eventMissing', () => state.updateEvent(f.eventId + 100, { description: 'must not save' }, f.scope)],
    ['keywordMissing', () => state.updateKeyword(f.keywordId + 100, { description: 'must not save' }, f.scope)],
    ['eventEditWorldChanged', () => state.updateEvent(f.eventId, { description: 'must not save' }, foreign)],
    ['keywordEditWorldChanged', () => state.updateKeyword(f.keywordId, { description: 'must not save' }, foreign)],
    ['eventIdentityImmutable', () => state.updateEvent(f.eventId, { worldId: foreign.worldId } as never, f.scope)],
    ['keywordIdentityImmutable', () => state.updateKeyword(f.keywordId, { worldId: foreign.worldId } as never, f.scope)],
    // Deliberately bypass the public partition-only type to verify runtime
    // rejection of a malformed external call as well.
    ['overviewReadOnly', () => useHistoryStore.getState().saveForHistoryAuthorV1({ origin: { version: 1, kind: 'world', scope: f.scope }, selection: { kind: 'all' } as never, patch: { overview: 'must not save' } })],
  ]
  const before = await snapshot()
  for (const [kind, run] of cases) {
    let caught: unknown
    try { await run() } catch (cause) { caught = cause }
    expect(caught, kind).toBeInstanceOf(HistoryGuardErrorV1)
    expect((caught as HistoryGuardErrorV1).kind).toBe(kind)
    if (locale !== 'zh-CN') expect(historyGuardFailureText(locale, caught as HistoryGuardErrorV1)).not.toMatch(/\p{Script=Han}/u)
    expect(await snapshot()).toEqual(before)
  }
  await expect(db.transaction('rw', scopes.scopeTransactionTables(db.historicalTimelineEvents), () => state.updateEvent(f.eventId, { description: 'legacy transaction edit' }, f.scope))).resolves.toBeUndefined()
  expect((await db.historicalTimelineEvents.get(f.eventId))?.description).toBe('legacy transaction edit')
})
