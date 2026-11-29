import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import HistoryKeywordSuggestions from '../../src/components/history/HistoryKeywordSuggestions'
import HistoryKeywordContent from '../../src/components/history/HistoryKeywordContent'
import HistoryKeywordRefine from '../../src/components/history/HistoryKeywordRefineAuthoring'
import type { MasterCopilotController, PendingMasterCandidate } from '../../src/components/agent/useMasterCopilot'
import { parseHistoryKeywordSuggestionsSnapshotV1, parseHistoryKeywordSuggestionsV1 } from '../../src/lib/history/keyword-suggestions'
import { parseHistoryKeywordContentSnapshotV1, parseHistoryKeywordContentV1 } from '../../src/lib/history/keyword-content'
import { parseHistoryKeywordRefineSnapshotV1, parseHistoryKeywordRefineCandidateV1 } from '../../src/lib/history/keyword-refine'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayHistoryUI as t, historyCategoryOptions, historyCategoryLabel, historyContentFieldLabel, historyDisplayTime } from '../../src/i18n/history-ui'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { worldviewLFMap } from '../../src/components/worldview/WorldviewTextDiff'
import gold from '../fixtures/i18n/history-generation-legacy-v1.json'
import type { Project } from '../../src/lib/types'

// Actual presentation/parsers with explicit display-only controllers. Transfer,
// durable receipt creation and formal adoption are tested through real hosts.
const mock = vi.hoisted(() => ({ current: null as MasterCopilotController | null }))
vi.mock('../../src/components/agent/useMasterCopilot', () => ({ useMasterCopilot: () => mock.current }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('KEYWORD_DISPLAY_FORBIDS_NETWORK_AND_MODEL') })); resetPendingEditCoordinatorForTestsV1()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled(); resetPendingEditCoordinatorForTestsV1()
  setLang('zh-CN'); window.history.replaceState(null, '', '/'); mock.current = null; vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function settled(check: () => void) { await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); check() }) }
function displayController(candidate: PendingMasterCandidate, previous?: { body: string; snapshot: unknown }) {
  const update = vi.fn(async (_id: number, _raw: string) => undefined), adopt = vi.fn(async () => false), reject = vi.fn(async () => false)
  mock.current = { loading: false, busy: false, error: null, pendingCandidates: [candidate], recoveryAvailable: false,
    events: previous ? [{ id: 76, kind: 'candidate', content: previous.body, createdAt: 1795800000123, payload: JSON.stringify({ ...candidate.payload, baseSnapshot: previous.snapshot }) }] : [],
    updateCandidate: update, adoptCandidate: adopt, rejectCandidate: reject, flushCandidateDraft: vi.fn(async () => undefined), readCandidateLocalDraftState: () => undefined, readVisibleCandidateDraft: () => undefined,
  } as unknown as MasterCopilotController
  return { update, adopt, reject }
}
function candidate(skill: string, snapshot: unknown, body: string) {
  return { event: { id: 77, conversationId: 88, createdAt: 1, content: body }, payload: { skillId: skill, label: '旧系统中文标签', baseSnapshot: structuredClone(snapshot) } } as unknown as PendingMasterCandidate
}
function checkNative(element: HTMLElement, locale: string, originalAttributeValues: string[] = []) {
  if (locale === 'zh-CN') return
  expect(element.textContent).not.toMatch(/\p{Script=Han}/u)
  for (const node of element.querySelectorAll('[aria-label],[title],[placeholder]')) {
    let value = ['aria-label', 'title', 'placeholder'].map(key => node.getAttribute(key) ?? '').join('\n')
    // Every supplied author attribute value is independently checked at its
    // actual control below; no whole-container content is exempted.
    for (const original of originalAttributeValues) value = value.replaceAll(original, '')
    expect(value).not.toMatch(/\p{Script=Han}/u)
  }
}
const states = ['valid', 'invalid-baseline', 'invalid-content'] as const
for (const state of states) {
  it.each(SUPPORTED_LOCALES)(`%s displays ${state} suggestions and prior batches with native categories, dates and actions`, async locale => {
    await changeLanguage(locale)
    const snapshot = parseHistoryKeywordSuggestionsSnapshotV1(gold.rows.find(row => row.moduleKey === 'history.keyword-suggestions')!.snapshot)
    const suggestion = { draftId: snapshot.request.draftIds[0], keyword: 'Original 关键词 {keyword} 👩🏽‍🚀', category: 'culture' as const, era: 'custom', reason: 'Original 理由 $&\n' }
    const body = JSON.stringify({ version: 1, suggestions: [suggestion], selectedIds: [] })
    const current = candidate('world-origin.history-keyword-suggestions', state === 'invalid-baseline' ? { invalid: true } : snapshot, state === 'invalid-content' ? '原始建议响应 {incomplete' : body)
    const original = structuredClone(current), calls = displayController(current, { body, snapshot }), transfer = vi.fn(async () => false)
    await act(async () => root.render(<HistoryKeywordSuggestions project={{ id: snapshot.scope.projectId } as Project} worldGroupId={null} disabled={false} transfer={transfer} />))
    const section = host.querySelector<HTMLElement>('section')!
    expect(section.getAttribute('aria-label')).toBe(t(locale, 'keywordSuggestionsSection'))
    const clone = section.cloneNode(true) as HTMLElement
    if (state === 'valid') {
      expect(section.querySelector<HTMLInputElement>('input:not([type=checkbox])')!.value).toBe(suggestion.keyword)
      const select = section.querySelector<HTMLSelectElement>('select')!
      expect([...select.options].map(node => [node.value, node.textContent])).toEqual(historyCategoryOptions(locale)); expect(select.value).toBe(suggestion.category)
      const checkbox = section.querySelector<HTMLInputElement>('input[type=checkbox]')!
      expect(checkbox.getAttribute('aria-label')).toBe(t(locale, 'selectSuggestion', { index: '1', keyword: suggestion.keyword }))
      const label = clone.querySelector('fieldset > label')!
      expect(label.textContent).toBe(suggestion.keyword); label.replaceChildren()
      const reason = clone.querySelector('fieldset > p')!
      expect(reason.textContent).toBe(t(locale, 'suggestionReason', { reason: suggestion.reason })); reason.replaceChildren()
    } else {
      expect(section.querySelector<HTMLTextAreaElement>('textarea')!.value).toBe(current.event.content)
      expect(section.querySelector('[role=alert] p')!.textContent).toBe(t(locale, 'candidateParseFailed'))
      let cause: unknown
      try { if (state === 'invalid-baseline') parseHistoryKeywordSuggestionsSnapshotV1(current.payload.baseSnapshot); else parseHistoryKeywordSuggestionsV1(current.event.content, snapshot.request) } catch (error) { cause = error }
      expect(section.querySelector('[data-i18n-original-diagnostic=history]')!.textContent).toBe((cause as Error).message)
    }
    const previous = clone.querySelector('section > details')!
    expect(previous.querySelector('summary')!.textContent).toBe(t(locale, 'previousSuggestions', { count: '1' }))
    const past = previous.querySelector('details')!
    expect(past.querySelector('summary')!.textContent).toBe(t(locale, 'suggestionsAtTime', { time: historyDisplayTime(locale, 1795800000123) }))
    expect(past.querySelector('p')!.textContent).toBe(suggestion.keyword + t(locale, 'pastSuggestionDetails', { category: historyCategoryLabel(locale, suggestion.category), reason: suggestion.reason }))
    past.querySelector('p')!.replaceChildren()
    clone.querySelectorAll('input,textarea,[data-i18n-original-diagnostic=history]').forEach(node => node.remove()); checkNative(clone, locale)
    const inputs = [...section.querySelectorAll('input,textarea,select')]
    await act(async () => { await changeLanguage(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6]) })
    expect([...section.querySelectorAll('input,textarea,select')]).toEqual(inputs); expect(current).toEqual(original); expect(calls.update).not.toHaveBeenCalled(); expect(transfer).not.toHaveBeenCalled()
    if (state === 'valid') {
      await act(async () => section.querySelector<HTMLInputElement>('input[type=checkbox]')!.click())
      expect(JSON.parse(calls.update.mock.calls[0][1])).toEqual({ version: 1, suggestions: [suggestion], selectedIds: [suggestion.draftId] })
    }
    expect(calls.adopt).not.toHaveBeenCalled(); expect(calls.reject).not.toHaveBeenCalled(); expect(current).toEqual(original)
  })
  it.each(SUPPORTED_LOCALES)(`%s displays ${state} entry field candidates and exact prior results without adopting on language changes`, async locale => {
    await changeLanguage(locale)
    const snapshot = parseHistoryKeywordContentSnapshotV1(gold.rows.find(row => row.moduleKey === 'history.keyword-content' && row.snapshot.request && Reflect.get(row.snapshot.request, 'mode') === 'rewrite')!.snapshot)
    const draft = snapshot.baseline.value.drafts[0], values = { description: 'Original 字段 {description} $&\n', conceptNote: 'Original 方向 👩🏽‍🚀' }
    const body = JSON.stringify({ version: 1, patches: [{ draftId: draft.draftId, values }], selectedTargets: [] })
    const current = candidate('world-origin.history-keyword-content', state === 'invalid-baseline' ? { invalid: true } : snapshot, state === 'invalid-content' ? '原始内容响应 {incomplete' : body)
    const original = structuredClone(current), calls = displayController(current, { body, snapshot }), transfer = vi.fn(async () => false)
    await act(async () => root.render(<HistoryKeywordContent project={{ id: snapshot.scope.projectId } as Project} worldGroupId={null} value={snapshot.baseline.value} activeId={draft.draftId} formalIds={[]} disabled={false} transfer={transfer} />))
    const section = host.querySelector<HTMLElement>('section')!, clone = section.cloneNode(true) as HTMLElement
    expect(section.getAttribute('aria-label')).toBe(t(locale, 'keywordContentSection'))
    if (state === 'valid') {
      expect([...section.querySelectorAll('textarea')].map(node => node.value)).toEqual(Object.values(values))
      expect(clone.querySelector('h4')!.textContent).toBe(draft.keyword); clone.querySelector('h4')!.replaceChildren()
      for (const [index, field] of (['description', 'conceptNote'] as const).entries()) {
        const label = historyContentFieldLabel(locale, field), fieldset = section.querySelectorAll('fieldset')[index]
        expect(fieldset.querySelector('input')!.getAttribute('aria-label')).toBe(t(locale, 'adoptDraftField', { keyword: draft.keyword, label }))
        expect(fieldset.querySelector('textarea')!.getAttribute('aria-label')).toBe(t(locale, 'draftFieldCandidate', { keyword: draft.keyword, label }))
        const before = clone.querySelectorAll('fieldset')[index].querySelector('[data-i18n-original-text=history-keyword-baseline]')!
        expect(before.textContent).toBe(draft[field]); before.replaceChildren()
      }
    } else {
      expect(section.querySelector<HTMLTextAreaElement>('textarea')!.value).toBe(current.event.content)
      expect(section.querySelector('[role=alert] p')!.textContent).toBe(t(locale, 'candidateParseFailed'))
      let cause: unknown
      try { if (state === 'invalid-baseline') parseHistoryKeywordContentSnapshotV1(current.payload.baseSnapshot); else parseHistoryKeywordContentV1(current.event.content, snapshot.request) } catch (error) { cause = error }
      expect(section.querySelector('[data-i18n-original-diagnostic=history]')!.textContent).toBe((cause as Error).message)
    }
    const previous = clone.querySelector('section > details')!, past = previous.querySelector('details')!
    expect(previous.querySelector('summary')!.textContent).toBe(t(locale, 'previousEntryCandidates', { count: '1' }))
    expect(past.querySelector('summary')!.textContent).toBe(t(locale, 'entryContentAtTime', { time: historyDisplayTime(locale, 1795800000123), returned: '2', requested: '2' }))
    for (const [index, field] of (['description', 'conceptNote'] as const).entries()) {
      const p = past.querySelectorAll('p')[index]
      expect(p.textContent).toBe(draft.keyword + ' · ' + historyContentFieldLabel(locale, field) + t(locale, 'fieldOriginalText', { text: values[field] })); p.replaceChildren()
    }
    clone.querySelectorAll('textarea,[data-i18n-original-diagnostic=history]').forEach(node => node.remove()); checkNative(clone, locale, state === 'valid' ? [draft.keyword] : [])
    const inputs = [...section.querySelectorAll('input,textarea')]
    await act(async () => { await changeLanguage(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6]) })
    expect([...section.querySelectorAll('input,textarea')]).toEqual(inputs); expect(calls.update).not.toHaveBeenCalled(); expect(transfer).not.toHaveBeenCalled()
    if (state === 'valid') {
      await act(async () => section.querySelector<HTMLInputElement>('input[type=checkbox]')!.click())
      expect(JSON.parse(calls.update.mock.calls[0][1])).toEqual({ version: 1, patches: [{ draftId: draft.draftId, values }], selectedTargets: [{ draftId: draft.draftId, fields: ['description'] }] })
    }
    expect(calls.adopt).not.toHaveBeenCalled(); expect(calls.reject).not.toHaveBeenCalled(); expect(current).toEqual(original)
  })
  it.each(SUPPORTED_LOCALES)(`%s displays ${state} original keyword refinement with native system labels and unchanged original field ranges`, async locale => {
    await changeLanguage(locale)
    const snapshot = parseHistoryKeywordRefineSnapshotV1(gold.rows.find(row => row.moduleKey === 'history.keyword-refine')!.snapshot)
    const values = { description: 'Original 修订 {description} $&\n', location: 'Original 地点 👩🏽‍🚀' }, body = JSON.stringify({ version: 1, values, selectedFields: [] })
    const current = candidate('world-origin.history-keyword-refine', state === 'invalid-baseline' ? { invalid: true } : snapshot, state === 'invalid-content' ? '原始完善响应 {incomplete' : body)
    current.payload.historyKeywordRefineRequest = snapshot.request
    const original = structuredClone(current), calls = displayController(current)
    await act(async () => root.render(<HistoryKeywordRefine project={{ id: snapshot.scope.projectId } as Project} worldGroupId={null} onAdopted={async () => undefined}>fixture</HistoryKeywordRefine>))
    const keyword = state === 'invalid-baseline' ? t(locale, 'originalKeyword') : snapshot.baseline.keyword
    const open = [...host.querySelectorAll('button')].find(node => node.textContent === t(locale, 'continueEditing', { label: t(locale, 'refineExistingKeyword') }))!
    expect(open).toBeTruthy(); await act(async () => open.click()); await settled(() => expect(host.querySelector('[role=dialog]')).toBeTruthy())
    const dialog = host.querySelector<HTMLElement>('[role=dialog]')!
    expect(dialog.getAttribute('aria-label')).toBe(t(locale, 'refineKeywordDialog'))
    const heading = t(locale, 'keywordFieldDraftHeading', { keyword })
    expect(dialog.querySelector('h3')!.textContent).toBe(heading); expect(dialog.textContent).not.toContain(current.payload.label)
    if (state === 'valid') {
      expect([...dialog.querySelectorAll('textarea')].map(node => node.value)).toEqual(Object.values(values))
      await settled(() => expect(dialog.querySelector('[data-i18n-original-text=text-diff]')).toBeTruthy())
      for (const [index, field] of (['description', 'location'] as const).entries()) {
        const fieldset = dialog.querySelectorAll('fieldset')[index]
        for (const span of fieldset.querySelectorAll<HTMLElement>('[data-i18n-original-text=text-diff]')) {
          const side = span.closest<HTMLElement>('[data-diff-side]')!.dataset.diffSide
          expect(['left', 'right']).toContain(side)
          const source = side === 'left' ? snapshot.baseline[field] ?? '' : values[field]
          const start = Number(span.dataset.rawStart), end = Number(span.dataset.rawEnd)
          expect(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start && end <= source.length).toBe(true)
          expect(span.textContent).toBe(worldviewLFMap(source.slice(start, end)).domText)
        }
      }
    } else {
      expect(dialog.querySelector('textarea')).toBeNull(); expect(dialog.querySelector('[role=alert] p')!.textContent).toBe(t(locale, 'candidateParseFailed'))
      expect(dialog.textContent).toContain(t(locale, 'invalidKeywordCandidateHelp'))
      let cause: unknown
      try { if (state === 'invalid-baseline') parseHistoryKeywordRefineSnapshotV1(current.payload.baseSnapshot); else parseHistoryKeywordRefineCandidateV1(current.event.content, snapshot.request) } catch (error) { cause = error }
      expect(dialog.querySelector('[data-i18n-original-diagnostic=history]')!.textContent).toBe((cause as Error).message)
    }
    const clone = dialog.cloneNode(true) as HTMLElement
    expect(clone.querySelector('h3')!.textContent).toBe(heading); clone.querySelector('h3')!.replaceChildren()
    clone.querySelectorAll('textarea,[data-i18n-original-text=text-diff],[data-i18n-original-diagnostic=history]').forEach(node => node.remove()); checkNative(clone, locale)
    const inputs = [...dialog.querySelectorAll('input,textarea')]
    await act(async () => { await changeLanguage(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6]) })
    expect([...dialog.querySelectorAll('input,textarea')]).toEqual(inputs); expect(calls.update).not.toHaveBeenCalled()
    if (state === 'valid') {
      await act(async () => dialog.querySelector<HTMLInputElement>('input[type=checkbox]')!.click())
      expect(JSON.parse(calls.update.mock.calls[0][1])).toEqual({ version: 1, values, selectedFields: ['description'] })
    }
    expect(calls.adopt).not.toHaveBeenCalled(); expect(calls.reject).not.toHaveBeenCalled(); expect(current).toEqual(original)
  })
}
