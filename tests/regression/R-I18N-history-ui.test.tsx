import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import HistoryEraInput from '../../src/components/history/HistoryEraInput'
import HistoryOverviewTab from '../../src/components/history/HistoryOverviewTab'
import { TimelineHistoryHelp, KeywordHistoryHelp } from '../../src/components/history/HistoryHelpPanels'
import HistoryChapterPicker from '../../src/components/history/HistoryChapterPicker'
import { HISTORICAL_ERA_LABELS, KEYWORD_CATEGORY_LABELS } from '../../src/lib/types/history'
import { HISTORY_TEXT_LABELS_V1 } from '../../src/lib/agent/history-text-copilot'
import { HISTORY_KEYWORD_CONTENT_FIELDS_V1 } from '../../src/lib/history/keyword-content'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { displayHistoryUI as t, HISTORY_UI_CATALOGS, assertHistoryUIEnumSources, historyEraOptions, historyCategoryOptions, historyEraLabel, historyCategoryLabel, historyTextLabel, historyContentFieldLabel, historyEraInputValue, historyDisplayTime, historyYearLabel } from '../../src/i18n/history-ui'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import type { Chapter } from '../../src/lib/types'
import registeredZh from '../../src/i18n/domains/registered-context/zh-CN.json'
import registeredEn from '../../src/i18n/domains/registered-context/en.json'
import registeredFr from '../../src/i18n/domains/registered-context/fr.json'
import registeredDe from '../../src/i18n/domains/registered-context/de.json'
import registeredIt from '../../src/i18n/domains/registered-context/it.json'
import registeredEs from '../../src/i18n/domains/registered-context/es.json'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const mounts: { host: HTMLDivElement; root: ReturnType<typeof createRoot> }[] = []
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('HISTORY_UI_FORBIDS_NETWORK_AND_MODEL') })); resetPendingEditCoordinatorForTestsV1()
})
afterEach(async () => {
  for (const ui of mounts.splice(0)) { await act(async () => ui.root.unmount()); ui.host.remove() }
  resetPendingEditCoordinatorForTestsV1(); expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function language(locale: LangCode) { await act(async () => { await changeLanguage(locale) }) }
async function mount(node: React.ReactNode) {
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host); mounts.push({ host, root })
  await act(async () => root.render(node)); return { host, root }
}
async function input(element: HTMLInputElement | HTMLTextAreaElement, text: string) {
  await act(async () => { const proto = element.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(element, text); element.dispatchEvent(new Event('input', { bubbles: true })) })
}
const registered = { 'zh-CN': registeredZh, en: registeredEn, fr: registeredFr, de: registeredDe, it: registeredIt, es: registeredEs }
it.each(SUPPORTED_LOCALES)('%s projects canonical labels with stable order/IDs, matching source semantics, while keeping unknown author values literal', locale => {
  expect(() => assertHistoryUIEnumSources()).not.toThrow()
  expect(historyEraOptions(locale).map(([id]) => id)).toEqual(Object.keys(HISTORICAL_ERA_LABELS))
  expect(historyCategoryOptions(locale).map(([id]) => id)).toEqual(Object.keys(KEYWORD_CATEGORY_LABELS))
  for (const [id, text] of historyEraOptions(locale)) {
    expect(historyEraLabel(locale, id)).toBe(text); expect(historyEraInputValue(locale, text, locale)).toBe(id)
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
  }
  for (const [id, text] of historyCategoryOptions(locale)) {
    expect(text).toBe(registered[locale][`ruleKeywordCategory_${id}`]); expect(historyCategoryLabel(locale, id)).toBe(text)
  }
  for (const [field, label] of Object.entries(HISTORY_TEXT_LABELS_V1)) expect(historyTextLabel('zh-CN', field as keyof typeof HISTORY_TEXT_LABELS_V1)).toBe(label)
  for (const [field, label] of Object.entries(HISTORY_KEYWORD_CONTENT_FIELDS_V1)) expect(historyContentFieldLabel('zh-CN', field as keyof typeof HISTORY_KEYWORD_CONTENT_FIELDS_V1)).toBe(label)
  const custom = ' 作者自定时期 {field} $& 👩🏽‍🚀　 '
  expect(historyEraLabel(locale, custom)).toBe(custom); expect(historyCategoryLabel(locale, custom)).toBe(custom); expect(historyEraInputValue(locale, custom, 'zh-CN')).toBe(custom)
  if (locale !== 'zh-CN') expect(Object.values(HISTORY_UI_CATALOGS[locale]).join('\n')).not.toMatch(/\p{Script=Han}/u)
  const timestamp = 1_700_000_000_000
  expect(historyDisplayTime(locale, timestamp)).toBe(new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }).format(timestamp))
  for (const invalid of [NaN, Infinity, 9e18]) expect(historyDisplayTime(locale, invalid)).toBe(t(locale, 'unknownTime'))
  for (const year of [null, NaN, Infinity]) expect(historyYearLabel(locale, year)).toBe(t(locale, 'yearNotSpecified'))
  for (const year of [0, -0]) expect(historyYearLabel(locale, year)).toBe(t(locale, 'yearOrigin'))
  for (const year of [-221, 712, 123456789, -123456789]) {
    expect(historyYearLabel(locale, year)).toBe(t(locale, year > 0 ? 'yearCE' : 'yearBCE', { year: String(Math.abs(year)) }))
    if (locale !== 'zh-CN') expect(historyYearLabel(locale, year)).not.toMatch(/\p{Script=Han}/u)
  }
})

it.each(SUPPORTED_LOCALES)('%s preserves the active era editor buffer/IME/selection and writes canonical IDs rather than translated labels', async locale => {
  const write = vi.fn()
  function Harness() {
    const [value, setValue] = useState('sui-tang')
    return <HistoryEraInput value={value} aria-label="Era fixture" onChange={next => { write(next); setValue(next) }} />
  }
  const ui = await mount(<Harness />), element = ui.host.querySelector('input')!
  expect(element.value).toBe(HISTORICAL_ERA_LABELS['sui-tang'])
  await act(async () => { element.focus(); element.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })) })
  await input(element, HISTORICAL_ERA_LABELS['sui-tang']); element.setSelectionRange(1, 3)
  await language(locale)
  expect(ui.host.querySelector('input')).toBe(element); expect(document.activeElement).toBe(element)
  expect([element.selectionStart, element.selectionEnd]).toEqual([1, 3]); expect(element.value).toBe(HISTORICAL_ERA_LABELS['sui-tang']); expect(write).not.toHaveBeenCalled()
  await act(async () => element.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  expect(write).toHaveBeenCalledExactlyOnceWith('sui-tang')
  await act(async () => element.blur()); expect(element.value).toBe(historyEraLabel(locale, 'sui-tang'))
  await act(async () => element.focus())
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  await language(next); expect(write).toHaveBeenCalledOnce()
  await input(element, historyEraLabel(next, 'modern'))
  expect(write.mock.calls.at(-1)).toEqual(['modern'])
  const original = ' 作者原始纪年 {era} $& <script> 👩🏽‍🚀　 '
  await input(element, original); expect(write.mock.calls.at(-1)).toEqual([original])
  await language(locale); expect(element.value).toBe(original); expect(write).toHaveBeenCalledTimes(3)
  await act(async () => element.blur()); expect(element.value).toBe(original)
})

it.each(SUPPORTED_LOCALES)('%s renders native overview/calendar empty fields and preserves a focused original draft when switching language', async locale => {
  await language(locale); const save = vi.fn(async () => undefined)
  const ui = await mount(<HistoryOverviewTab overview="" eraSystem="" onSaveOverview={save} onSaveEraSystem={save} />)
  expect(ui.host.textContent).toContain(historyTextLabel(locale, 'overview')); expect(ui.host.textContent).toContain(historyTextLabel(locale, 'eraSystem'))
  expect(ui.host.textContent).toContain(t(locale, 'overviewExample')); expect(ui.host.textContent).toContain(t(locale, 'calendarExample'))
  if (locale !== 'zh-CN') expect(ui.host.textContent).not.toMatch(/\p{Script=Han}/u)
  await act(async () => [...ui.host.querySelectorAll<HTMLElement>('.cursor-text')].find(node => node.textContent === t(locale, 'overviewExample'))!.click())
  const area = ui.host.querySelector('textarea')!, original = '作者正在输入 {instruction} $& 👩🏽‍🚀'
  expect(area.placeholder).toBe(t(locale, 'overviewExample'))
  await act(async () => area.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  await input(area, original); area.setSelectionRange(2, 4)
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  await language(next)
  expect(ui.host.querySelector('textarea')).toBe(area); expect(document.activeElement).toBe(area); expect(area.value).toBe(original)
  expect([area.selectionStart, area.selectionEnd]).toEqual([2, 4]); expect(area.placeholder).toBe(t(next, 'overviewExample')); expect(save).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s translates the chapter empty state and keeps authored chapter titles/selected identities exact', async locale => {
  await language(locale); const change = vi.fn(), ui = await mount(<HistoryChapterPicker chapters={[]} onChange={change} />)
  expect(ui.host.textContent).toBe(t(locale, 'noChapters'))
  // Presentation fixture only; this component reads exactly the saved id/title.
  const chapters = [{ id: 17, title: '作者原章节 {count} $&' }, { id: 29, title: 'Original chapter 👩🏽‍🚀' }] as Chapter[]
  await act(async () => ui.root.render(<HistoryChapterPicker chapters={chapters} relatedChapterIds={[17]} onChange={change} />))
  const buttons = [...ui.host.querySelectorAll('button')]
  expect(buttons.map(node => node.textContent)).toEqual(chapters.map(row => row.title))
  await act(async () => buttons[0].click()); expect(change.mock.calls.at(-1)).toEqual([[]])
  await act(async () => buttons[1].click()); expect(change.mock.calls.at(-1)).toEqual([[17, 29]])
  await language('zh-CN'); expect([...ui.host.querySelectorAll('button')].map(node => node.textContent)).toEqual(chapters.map(row => row.title))
})

it.each(SUPPORTED_LOCALES)('%s translates complete history help and keeps the adoption boundary explicit', async locale => {
  await language(locale)
  const ui = await mount(<><TimelineHistoryHelp/><KeywordHistoryHelp/></>)
  expect([...ui.host.querySelectorAll('h3')].map(node => node.textContent?.trim())).toEqual([t(locale, 'timelineHelpTitle'), t(locale, 'historyTipsTitle'), t(locale, 'keywordHelpTitle'), t(locale, 'historyTipsTitle')])
  expect([...ui.host.querySelectorAll('strong')].map(node => node.textContent)).toEqual(historyCategoryOptions(locale).map(([, label]) => label))
  expect(ui.host.querySelector('code')!.textContent).toBe('-221')
  expect(ui.host.textContent).toContain(t(locale, 'brainstormSavedTip'))
  for (const key of ['researchModeHelp', 'fictionDetailHelp', 'helpTechnology', 'helpInstitution', 'helpCulture', 'helpEconomy', 'helpArchitecture'] as const) expect(ui.host.textContent).toContain(t(locale, key))
  if (locale !== 'zh-CN') expect(ui.host.textContent).not.toMatch(/\p{Script=Han}/u)
  const nodes = [...ui.host.querySelectorAll('h3,strong,code')], next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6]
  await language(next)
  expect([...ui.host.querySelectorAll('h3,strong,code')]).toEqual(nodes)
  expect(ui.host.textContent).toContain(t(next, 'brainstormSavedTip'))
})
