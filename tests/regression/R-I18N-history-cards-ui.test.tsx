import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, type ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import HistoryKeywordCard from '../../src/components/history/HistoryKeywordCard'
import HistoryEventCard from '../../src/components/history/HistoryTimelineEventCard'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayHistoryUI as t, historyEraOptions, historyCategoryOptions, historyYearLabel } from '../../src/i18n/history-ui'
import { displayMarkdown } from '../../src/i18n/markdown'
import { displayLocalSave } from '../../src/i18n/local-save'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import type { HistoricalKeyword, HistoricalTimelineEvent } from '../../src/lib/types'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('CARD_DISPLAY_FORBIDS_NETWORK_AND_MODEL') })); resetPendingEditCoordinatorForTestsV1()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled(); resetPendingEditCoordinatorForTestsV1(); setLang('zh-CN')
  window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function settled(check: () => void) { await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); check() }) }
const author = { title: 'Original 作者名称 {name} $&', description: 'Original 作者正文 👩🏽‍🚀', conceptNote: 'Original 作者方向 e\u0301', date: 'Original 相对日期', consultPrompt: 'Original 考据补充', stormPrompt: 'Original 风暴补充' }
const variants = ['event-historical', 'event-fictional', 'keyword'] as const
for (const variant of variants) for (const view of ['expanded', 'collapsed', 'read-only'] as const) {
  it.each(SUPPORTED_LOCALES)(`%s renders ${variant}/${view} with native fields and exact authored values through language switching`, async locale => {
    await changeLanguage(locale)
    const event: HistoricalTimelineEvent = { id: 7, projectId: 1, title: author.title, era: 'sui-tang', year: -221, date: author.date, description: author.description, conceptNote: author.conceptNote, consultPrompt: author.consultPrompt, stormPrompt: author.stormPrompt, isHistorical: variant === 'event-historical', createdAt: 1, updatedAt: 1 }
    const keyword: HistoricalKeyword = { id: 8, projectId: 1, keyword: author.title, era: 'sui-tang', category: 'culture', description: author.description, conceptNote: author.conceptNote, consultPrompt: author.consultPrompt, stormPrompt: author.stormPrompt, createdAt: 1, updatedAt: 1 }
    const lane = { candidate: null, runId: null, busy: false, message: null, unsafeRunId: null, adoptionPending: false }
    const props: Omit<ComponentProps<typeof HistoryEventCard>, 'event'> = { chapters: [], expanded: view !== 'collapsed', canEdit: view !== 'read-only', consultActive: false, stormActive: false, consultAI: lane, stormAI: lane, onToggle: vi.fn(), onChange: vi.fn(async () => undefined), onConsult: vi.fn(), onStorm: vi.fn(), onDelete: vi.fn(), onAcceptConsult: vi.fn(), onAcceptStorm: vi.fn(), onRejectConsult: vi.fn(), onRejectStorm: vi.fn(), onRetryConsult: vi.fn(), onRetryStorm: vi.fn() }
    const before = structuredClone({ event, keyword })
    await act(async () => root.render(variant === 'keyword' ? <HistoryKeywordCard {...props} keyword={keyword}/> : <HistoryEventCard {...props} event={event}/>))
    if (variant !== 'keyword') expect(host.textContent).toContain(author.date + ' (' + historyYearLabel(locale, event.year) + ')')
    const clone = host.cloneNode(true) as HTMLElement
    // Exact authored heading/date/summary leaves; labels and native controls
    // in the surrounding card remain in the language-residue check.
    if (variant === 'keyword') {
      const title = [...clone.querySelectorAll('span')].find(node => node.textContent === '#' + author.title)!
      expect(title).toBeTruthy(); title.replaceChildren()
    } else {
      expect(clone.querySelector('h4')!.textContent).toBe(author.title); clone.querySelector('h4')!.replaceChildren()
      const date = [...clone.querySelectorAll('span')].find(node => node.textContent?.trim() === author.date + ' (' + historyYearLabel(locale, event.year) + ')')!
      expect(date).toBeTruthy(); date.textContent = '(' + historyYearLabel(locale, event.year) + ')'
    }
    if (view === 'collapsed') {
      const summary = [...clone.querySelectorAll('p')].find(node => node.textContent === author.description)!
      expect(summary).toBeTruthy(); summary.replaceChildren()
    } else {
      const areas = [...host.querySelectorAll('textarea')]
      expect(areas.map(node => node.value)).toEqual([author.consultPrompt, author.stormPrompt])
      const bodies = [...clone.querySelectorAll('[data-markdown-body]')]
      const expectedBodies = variant !== 'keyword' && view === 'read-only' ? [author.description, '', author.conceptNote] : [author.description, author.conceptNote]
      expect(bodies.map(node => node.textContent?.trim())).toEqual(expectedBodies)
      bodies.forEach(node => node.replaceChildren())
      for (const area of clone.querySelectorAll('textarea')) { expect([author.consultPrompt, author.stormPrompt]).toContain(area.value); area.remove() }
      for (const select of host.querySelectorAll('select')) {
        const expected = select.getAttribute('aria-label') === t(locale, 'keywordCategory') ? historyCategoryOptions(locale) : historyEraOptions(locale)
        expect([...select.options].map(option => [option.value, option.textContent])).toEqual(expected)
      }
    }
    if (locale !== 'zh-CN') {
      expect(clone.textContent).not.toMatch(/\p{Script=Han}/u)
      for (const node of clone.querySelectorAll('[aria-label],[title],[placeholder]')) expect(['aria-label', 'title', 'placeholder'].map(key => node.getAttribute(key) ?? '').join('')).not.toMatch(/\p{Script=Han}/u)
    }
    const controls = [...host.querySelectorAll('input,textarea,select')], next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6]
    await act(async () => { await changeLanguage(next) })
    expect([...host.querySelectorAll('input,textarea,select')]).toEqual(controls); expect({ event, keyword }).toEqual(before); expect(props.onChange).not.toHaveBeenCalled(); expect(props.onConsult).not.toHaveBeenCalled(); expect(props.onStorm).not.toHaveBeenCalled()
    if (view !== 'collapsed') {
      // Explicit source editing preserves the same underlying author body.
      const editor = [...host.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent === displayMarkdown(next, 'viewSource'))!
      expect(editor).toBeTruthy(); await act(async () => editor.click())
      expect(host.querySelector('[data-markdown-source]')!.textContent).toBe(author.description)
    }
  })
}
it.each(SUPPORTED_LOCALES)('%s translates numeric-year validation while preserving the invalid draft and refusing to call the field writer', async locale => {
  await changeLanguage(locale)
  const event: HistoricalTimelineEvent = { id: 7, projectId: 1, title: author.title, era: 'custom', year: 0, date: author.date, description: '', isHistorical: false, createdAt: 1, updatedAt: 1 }
  const lane = { candidate: null, runId: null, busy: false, message: null, unsafeRunId: null, adoptionPending: false }, change = vi.fn(async () => undefined)
  await act(async () => root.render(<HistoryEventCard event={event} chapters={[]} expanded canEdit consultActive={false} stormActive={false} consultAI={lane} stormAI={lane} onToggle={vi.fn()} onChange={change} onConsult={vi.fn()} onStorm={vi.fn()} onDelete={vi.fn()} onAcceptConsult={vi.fn()} onAcceptStorm={vi.fn()} onRejectConsult={vi.fn()} onRejectStorm={vi.fn()} onRetryConsult={vi.fn()} onRetryStorm={vi.fn()}/>))
  const read = [...host.querySelectorAll<HTMLElement>('.cursor-text')].find(node => node.textContent === '0')!
  expect(read).toBeTruthy(); await act(async () => read.click())
  const input = host.querySelector<HTMLInputElement>(`input[placeholder="${t(locale, 'numericYearPlaceholder')}"]`)!, invalid = 'twenty 原文 $&'
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, invalid); input.dispatchEvent(new Event('input', { bubbles: true })) })
  await act(async () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
  await settled(() => expect(host.querySelector('[role=alert]')?.textContent).toContain(displayLocalSave(locale, 'invalidHistoricalYear')))
  expect(change).not.toHaveBeenCalled(); expect(input.value).toBe(invalid); expect(host.querySelector('[data-i18n-original-diagnostic]')).toBeNull()
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6]
  await act(async () => { await changeLanguage(next) })
  expect(host.contains(input)).toBe(true); expect(input.value).toBe(invalid); expect(host.querySelector('[role=alert]')!.textContent).toContain(displayLocalSave(next, 'invalidHistoricalYear')); expect(change).not.toHaveBeenCalled()
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '-221'); input.dispatchEvent(new Event('input', { bubbles: true })) })
  await act(async () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
  await settled(() => expect(change).toHaveBeenCalledWith({ year: -221 }))
})
