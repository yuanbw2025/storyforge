import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import HistoryPanel from '../../src/components/history/HistoryPanel'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import * as sourceReads from '../../src/lib/workspace/scope'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { useHistoricalStore } from '../../src/stores/historical'
import { useHistoryStore } from '../../src/stores/project-singletons'
import { useWorldGroupStore } from '../../src/stores/world-group'
import { useChapterStore } from '../../src/stores/chapter'
import { usePromptStore } from '../../src/stores/prompt'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import * as pending from '../../src/lib/authoring/pending-edit-coordinator'
import { resetCandidateDraftCoordinatorForTestsV1 } from '../../src/lib/agent/candidate-draft-coordinator'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { displayHistoryUI as t, historyCategoryOptions, historyEraOptions } from '../../src/i18n/history-ui'
import type { HistoryAuthorOriginV1 } from '../../src/lib/types/history'

// Complete mounted panel, real stores/services/isolated IndexedDB. No generation
// request is made, and no model/network boundary is mocked as a successful run.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('PANEL_UI_FORBIDS_NETWORK_AND_MODEL') }))
  pending.resetPendingEditCoordinatorForTestsV1(); resetCandidateDraftCoordinatorForTestsV1(); await db.delete(); await db.open()
  useHistoricalStore.setState({ events: [], keywords: [], loadedEventsScope: null, loadedKeywordsScope: null, loading: false, loadingKeywords: false })
  useHistoryStore.setState({ history: null, loading: false, loadError: null, loadedHistoryAuthorOrigin: null, loadedHistoryAuthorSelection: null })
  useWorldGroupStore.setState({ groups: [], activeGroupId: null, loadedScope: null, loading: false })
  useChapterStore.setState({ chapters: [] })
  const templates = SYSTEM_PROMPT_SEEDS.filter(row => row.moduleKey.startsWith('history.')).map((row, index) => ({ ...structuredClone(row), id: index + 1, createdAt: 1, updatedAt: 1 }))
  await db.promptTemplates.bulkAdd(templates); usePromptStore.setState({ templates, loaded: true, initializationIssue: null })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled(); pending.resetPendingEditCoordinatorForTestsV1(); resetCandidateDraftCoordinatorForTestsV1()
  usePromptStore.setState({ templates: [], loaded: false }); db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function settled(check: () => void) { await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); check() }) }
function button(label: string) {
  const element = [...host.querySelectorAll('button')].find(node => node.textContent?.trim() === label)
  if (!element) throw Error('MISSING_PANEL_BUTTON: ' + label)
  return element
}
async function click(label: string) { await act(async () => button(label).click()) }
async function snapshot() { return Promise.all(db.tables.map(async table => [table.name, await table.toArray()])) }
const originals = {
  event: 'Original 作者事件 {title}', keyword: 'Original 作者关键词 {keyword}', date: 'Original 相对时间',
  eventBody: 'Original 事件正文 👩🏽‍🚀', keywordBody: 'Original 关键词正文 e\u0301', overview: 'Original 历史总述 $&', calendar: 'Original 作者纪年',
}
function checkNative(locale: LangCode) {
  if (locale === 'zh-CN') return
  const clone = host.cloneNode(true) as HTMLElement, raw = new Set(Object.values(originals))
  const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT), leaves: Text[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) if (raw.has((node as Text).data)) leaves.push(node as Text)
  // Each removed node is one exact saved author value, never an ancestor or a
  // partial match. System defaults and arbitrary diagnostics are not allowed.
  for (const leaf of leaves) leaf.data = ''
  expect(leaves.length).toBeGreaterThan(0); expect(clone.textContent).not.toMatch(/\p{Script=Han}/u)
  const allowed = new Set([t(locale, 'refineEventAria', { title: originals.event }), t(locale, 'refineKeywordAria', { title: originals.keyword })])
  for (const node of clone.querySelectorAll('[aria-label],[title],[placeholder]')) for (const key of ['aria-label', 'title', 'placeholder']) {
    const value = node.getAttribute(key) ?? ''
    if (!allowed.has(value)) expect(value).not.toMatch(/\p{Script=Han}/u)
  }
}
it.each(SUPPORTED_LOCALES.flatMap(locale => (['world', 'work'] as const).map(owner => ({ locale, owner }))))('$locale/$owner keeps the full panel native and author data intact, capturing persisted defaults before save waits', async ({ locale, owner }) => {
  const f = await seedCurrentWorkspace('Original author workspace', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
  const world = { projectId: f.scope.projectId, worldId: f.scope.worldId }
  const origin: HistoryAuthorOriginV1 = owner === 'world' ? { version: 1, kind: 'world', scope: world } : { version: 1, kind: 'work', scope: f.scope }
  if (owner === 'world') { await db.projects.update(f.scope.projectId, { activeWorkId: null }); await db.works.delete(f.scope.workId) }
  const eventId = await useHistoricalStore.getState().addEvent({ projectId: f.scope.projectId, title: originals.event, year: null, date: originals.date, era: 'sui-tang', description: originals.eventBody, isHistorical: true }, world)
  const keywordId = await useHistoricalStore.getState().addKeyword({ projectId: f.scope.projectId, keyword: originals.keyword, category: 'culture', era: 'sui-tang', description: originals.keywordBody }, world)
  await useHistoryStore.getState().saveForHistoryAuthorV1({ origin, selection: { kind: 'partition', worldGroupId: null }, patch: { overview: originals.overview, eraSystem: originals.calendar } })
  const originalEvent = await db.historicalTimelineEvents.get(eventId), originalKeyword = await db.historicalKeywords.get(keywordId)
  await changeLanguage(locale)
  const readers = [vi.spyOn(sourceReads, 'readOwnedRows'), vi.spyOn(sourceReads, 'readOwnedRowsInTransactionV1')]
  const project = (await db.projects.get(f.scope.projectId))!
  await act(async () => root.render(<DialogProvider><ToastProvider><HistoryPanel project={project}/></ToastProvider></DialogProvider>))
  await settled(() => expect(host.querySelector('h4')?.textContent).toBe(originals.event)); checkNative(locale)
  await click(t(locale, 'keywordsTab')); await settled(() => expect(host.textContent).toContain(originals.keyword)); checkNative(locale)
  const selects = [...host.querySelectorAll('select')]
  expect([...selects[0].options].map(node => [node.value, node.textContent])).toEqual([['all', t(locale, 'allCategories')], ...historyCategoryOptions(locale)])
  expect([...selects[1].options].map(node => [node.value, node.textContent])).toEqual([['all', t(locale, 'allPeriods')], ...historyEraOptions(locale)])
  await act(async () => { selects[0].value = 'technology'; selects[0].dispatchEvent(new Event('change', { bubbles: true })) })
  expect(host.textContent).toContain(t(locale, 'noMatchingKeywords')); expect(host.textContent).not.toContain(originals.keyword)
  await act(async () => { selects[0].value = 'all'; selects[0].dispatchEvent(new Event('change', { bubbles: true })) })
  await click(t(locale, 'overviewTab')); await settled(() => expect(host.querySelectorAll('[data-markdown-read-view]')).toHaveLength(2)); checkNative(locale)
  // Wait for the actual authoring controller to finish its initial read;
  // entering a different tab mounts this controller independently of locale.
  const ai = host.querySelector<HTMLButtonElement>(`[aria-label="${t(locale, 'aiField', { label: t(locale, 'text_overview') })}"]`)!
  expect(ai).toBeTruthy(); await act(async () => ai.click())
  await settled(() => expect(button(t(locale, 'generateCandidate')).disabled).toBe(false))
  const before = await snapshot(), readCounts = readers.map(reader => reader.mock.calls.length)
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6]
  await act(async () => { await changeLanguage(next) })
  expect(host.querySelector('nav')?.textContent).toContain(t(next, 'overviewTab')); expect(await snapshot()).toEqual(before); expect(readers.map(reader => reader.mock.calls.length)).toEqual(readCounts); checkNative(next)
  await act(async () => host.querySelector<HTMLButtonElement>(`[aria-label="${t(next, 'closeHistoryCandidate')}"]`)!.click()); await settled(() => expect(host.querySelector('[role=dialog]')).toBeNull())
  // The new default belongs to its author as soon as it is created. A later
  // language change must neither alter it nor change the captured save target.
  await click(t(next, 'timelineTab')); await settled(() => expect(host.querySelector('h4')?.textContent).toBe(originals.event))
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve }), flush = vi.spyOn(pending, 'flushPendingEditsV1').mockImplementation(async () => { await gate; return { version: 1, draftFlushersInvoked: 0, writesAwaited: 0 } })
  await click(t(next, 'addEvent')); expect(flush).toHaveBeenCalledOnce()
  const third = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 2) % 6]
  await act(async () => { await changeLanguage(third) }); expect(await db.historicalTimelineEvents.count()).toBe(1)
  await act(async () => release()); await settled(() => expect(useHistoricalStore.getState().events).toHaveLength(2)); flush.mockRestore()
  const createdEvent = (await db.historicalTimelineEvents.toArray()).find(row => row.id !== eventId)!
  expect({ title: createdEvent.title, date: createdEvent.date, description: createdEvent.description }).toEqual({ title: t(next, 'newEventTitle'), date: t(next, 'eventDatePending'), description: t(next, 'newEventDescription') })
  expect(Reflect.get(createdEvent, 'worldId')).toBe(world.worldId); expect(Reflect.get(createdEvent, 'workId')).toBeUndefined()
  await click(t(third, 'keywordsTab')); await settled(() => expect(host.textContent).toContain(originals.keyword))
  await click(t(third, 'addKeyword')); await settled(() => expect(useHistoricalStore.getState().keywords).toHaveLength(2))
  const createdKeyword = (await db.historicalKeywords.toArray()).find(row => row.id !== keywordId)!
  expect({ keyword: createdKeyword.keyword, description: createdKeyword.description }).toEqual({ keyword: t(third, 'newKeywordTitle'), description: t(third, 'newKeywordDescription') })
  await act(async () => { await changeLanguage(locale) })
  expect(await db.historicalTimelineEvents.get(createdEvent.id!)).toEqual(createdEvent); expect(await db.historicalKeywords.get(createdKeyword.id!)).toEqual(createdKeyword)
  expect(await db.historicalTimelineEvents.get(eventId)).toEqual(originalEvent); expect(await db.historicalKeywords.get(keywordId)).toEqual(originalKeyword); expect(await db.agentRuns.count()).toBe(0)
  if (owner === 'world') expect(await db.works.count()).toBe(0)
})
