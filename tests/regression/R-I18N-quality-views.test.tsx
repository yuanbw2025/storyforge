import { act, useState, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { WholeQualityReportView, QualityRevisionScopeControls, QualityRevisionComparisonView } from '../../src/components/editor/QualityReviewViews'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { QUALITY_REVIEW_CATALOGS, displayQualityReview, translateQualityReview } from '../../src/i18n/quality-review'
import { MessageContractError } from '../../src/i18n/core'
import emergency from '../../src/i18n/emergency.json'
import { qualityRevisionProtectionIssueV1 } from '../../src/lib/prose/quality-protection'
import { qualityRevisionProtectionErrorV1 } from '../../src/lib/prose/quality-revision'
import { makeQualityViewFixture } from '../fixtures/i18n/quality-view-fixture'

let root: Root, host: HTMLDivElement
const mount = (element: ReactElement) => act(async () => { root.render(element) })
const visibleText = () => {
  const clone = host.cloneNode(true) as HTMLElement
  clone.querySelectorAll('[data-i18n-original-content="quality-review"],[data-i18n-original-identifier="review-model"],[data-i18n-original-diagnostic="quality-protection"]').forEach(node => node.remove())
  return clone.textContent + [...clone.querySelectorAll('[aria-label],[title]')].flatMap(node => ['aria-label', 'title'].map(key => node.getAttribute(key) ?? '')).join(' ')
}
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.stubGlobal('fetch', vi.fn(() => { throw new Error('NO_MODEL_OR_EXTERNAL_CALLS') })); vi.stubEnv('DEV', true)
  window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN'); host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it.each(SUPPORTED_LOCALES)('%s report labels and counts switch without changing the original report or issue selection', async locale => {
  await changeLanguage(locale)
  const f = makeQualityViewFixture(), before = structuredClone(f.result), toggle = vi.fn()
  await mount(<WholeQualityReportView result={f.result} selected={['issue.1']} toggle={toggle} disabled={false} />)
  const checkbox = host.querySelector('input')!; checkbox.focus()
  expect(checkbox.checked).toBe(true)
  expect(checkbox.getAttribute('aria-label')).toBe(translateQualityReview(locale, 'chooseIssueAria', { paragraph: 1 }))
  expect(host.textContent).toContain(translateQualityReview(locale, 'paragraphCount', { count: 2 }))
  const originals = [...host.querySelectorAll('[data-i18n-original-content]')].map(node => node.textContent)
  if (locale !== 'zh-CN') expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
  const next = locale === 'fr' ? 'de' : 'fr'
  await act(async () => { await changeLanguage(next) })
  expect(host.querySelector('input')).toBe(checkbox); expect(document.activeElement).toBe(checkbox); expect(checkbox.checked).toBe(true)
  expect([...host.querySelectorAll('[data-i18n-original-content]')].map(node => node.textContent)).toEqual(originals)
  expect(f.result).toEqual(before); expect(toggle).not.toHaveBeenCalled(); expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
  await act(async () => checkbox.click()); expect(toggle).toHaveBeenCalledExactlyOnceWith('issue.1')
})

it.each(SUPPORTED_LOCALES)('%s preserves protected input, paragraph values, open details and focus through a switch', async locale => {
  await changeLanguage(locale)
  const f = makeQualityViewFixture(), changes = vi.fn(); let current = { paragraphs: [2], text: 'Original protected text. {notASlot}' }
  function Demo() {
    const [paragraphs, setParagraphs] = useState(current.paragraphs), [text, setText] = useState(current.text)
    current = { paragraphs, text }
    return <QualityRevisionScopeControls chapterText={f.chapterText} extraParagraphs={paragraphs} protectedText={text} disabled={false} setExtraParagraphs={value => { changes(value); setParagraphs(value) }} setProtectedText={value => { changes(value); setText(value) }} />
  }
  await mount(<Demo />)
  const textarea = host.querySelector('textarea')!, details = host.querySelector('details')!, before = structuredClone(current)
  details.open = true; textarea.focus()
  await act(async () => { await changeLanguage(locale === 'es' ? 'it' : 'es') })
  expect(host.querySelector('textarea')).toBe(textarea); expect(document.activeElement).toBe(textarea); expect(details.open).toBe(true); expect(current).toEqual(before); expect(changes).not.toHaveBeenCalled()
  expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
  await act(async () => { host.querySelector('input')!.click() }); expect(current.paragraphs).toEqual([2, 1])
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, 'Edited 原文 {request}'); textarea.dispatchEvent(new Event('input', { bubbles: true })) })
  expect(current.text).toBe('Edited 原文 {request}')
})

it.each(SUPPORTED_LOCALES.flatMap(locale => ['ready', 'stale', 'incomplete', 'adopted', 'rejected', 'missing', 'duplicate', 'blocked'].map(surface => ({ locale, surface }))))('$locale/$surface keeps original candidate, status, protected gate and folded diagnostics', async ({ locale, surface }) => {
  await changeLanguage(locale)
  const f = makeQualityViewFixture(surface), before = structuredClone(f.view)
  await mount(<QualityRevisionComparisonView view={f.view} />)
  const statuses = { ready: 'recheckReady', stale: 'staleRevision', incomplete: 'recheckIncomplete', adopted: 'adopted', rejected: 'rejected', missing: 'protectionMissing', duplicate: 'protectionDuplicate', blocked: 'unknownProtection' } as const
  const expected = statuses[surface as keyof typeof statuses]
  expect(host.textContent).toContain(translateQualityReview(locale, expected))
  const diagnostic = host.querySelector('[data-i18n-original-diagnostic="quality-protection"]')
  if (surface === 'blocked') { expect(diagnostic?.textContent).toBe(f.view.protectionError); expect(diagnostic!.closest('details')!.open).toBe(false) }
  else expect(diagnostic).toBeNull()
  expect(f.view).toEqual(before)
  if (locale !== 'zh-CN') expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
  await act(async () => { await changeLanguage(locale === 'de' ? 'fr' : 'de') })
  expect(f.view).toEqual(before); expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('%s keeps Chinese original leaves exact and isolates only genuinely unknown protection text', async locale => {
  await changeLanguage(locale)
  const f = makeQualityViewFixture('blocked'); f.result.report.summary = '作者评审原文 {summary}'; f.result.authorRequest = '原始作者要求 {request}'; f.result.report.issues[0].quote = '原始引文 {quote}'
  await mount(<><WholeQualityReportView result={f.result} selected={[]} toggle={vi.fn()} disabled /><QualityRevisionComparisonView view={f.view} /></>)
  for (const value of [f.result.report.summary, f.result.authorRequest, f.result.report.issues[0].quote]) expect([...host.querySelectorAll('[data-i18n-original-content]')].some(node => node.textContent === value)).toBe(true)
  expect(host.querySelector('input')!.disabled).toBe(true)
  if (locale !== 'zh-CN') expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('%s correctly formats singular and empty reports with exact counts and model caveats', async locale => {
  await changeLanguage(locale)
  const f = makeQualityViewFixture(); f.result.report.issues = []; f.result.report.coverage.paragraphs = 1; f.result.report.coverage.utf16Length = 1; f.result.report.reviewer.correlatedJudge = true; f.result.current = false
  await mount(<WholeQualityReportView result={f.result} selected={[]} toggle={vi.fn()} disabled />)
  for (const key of ['reportHistorical', 'reviewerCorrelated', 'noIssues', 'adviceCaveat'] as const) expect(host.textContent).toContain(translateQualityReview(locale, key))
  expect(host.textContent).toContain(translateQualityReview(locale, 'paragraphCount', { count: 1 })); expect(host.textContent).toContain(translateQualityReview(locale, 'characterCount', { count: 1 }))
  expect(host.querySelector('input')).toBeNull()
  f.result.report.coverage.utf16Length = 12345
  await mount(<WholeQualityReportView result={f.result} selected={[]} toggle={vi.fn()} disabled />)
  expect(host.textContent).toContain(new Intl.NumberFormat(locale).format(12345))
})

it('retains the exact original deterministic protection results and rejects duplicated or absent protected text', () => {
  const plan = { protectedQuotes: ['Unique 原句.'] }
  expect(qualityRevisionProtectionIssueV1(plan, 'Unique 原句.')).toBeNull()
  expect(qualityRevisionProtectionErrorV1(plan, 'Unique 原句.')).toBeNull()
  expect(qualityRevisionProtectionIssueV1(plan, 'Other.')).toBe('protectionMissing')
  expect(qualityRevisionProtectionErrorV1(plan, 'Other.')).toBe('修订稿缺少受保护原句，不能采纳。')
  expect(qualityRevisionProtectionIssueV1(plan, 'Unique 原句.Unique 原句.')).toBe('protectionDuplicate')
  expect(qualityRevisionProtectionErrorV1(plan, 'Unique 原句.Unique 原句.')).toBe('修订稿重复附加受保护原句，不能采纳。')
})

it.each(SUPPORTED_LOCALES)('%s missing display resources use the independent same-language failure and fail strictly in development', locale => {
  const dictionary = QUALITY_REVIEW_CATALOGS[locale], value = dictionary.comparison
  try {
    Reflect.deleteProperty(dictionary, 'comparison'); vi.stubEnv('DEV', false)
    expect(displayQualityReview(locale, 'comparison')).toBe(emergency[locale].unavailable)
    expect(() => translateQualityReview(locale, 'comparison')).toThrow(MessageContractError)
    vi.stubEnv('DEV', true); expect(() => displayQualityReview(locale, 'comparison')).toThrow(MessageContractError)
  } finally { dictionary.comparison = value }
})

it('has no owned Chinese text or Chinese-only punctuation in the complete three-view module', () => {
  const file = 'src/components/editor/QualityReviewViews.tsx', source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true), residual: string[] = []
  const visit = (node: ts.Node) => { if ((ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && /[\p{Script=Han}。：「」『』]/u.test(node.getText(source))) residual.push(node.getText(source)); ts.forEachChild(node, visit) }
  visit(source); expect(residual).toEqual([])
})
