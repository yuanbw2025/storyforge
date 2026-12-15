import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import ReviewPanel from '../../src/components/editor/ReviewPanel'
import QualityReviewFailure from '../../src/components/editor/QualityReviewFailure'
import { db } from '../../src/lib/db/schema'
import { useReviewResultStore } from '../../src/stores/review-result'
import { changeLanguage, getLang, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { translateQualityReview, qualityReviewDiagnostic, qualityReviewFailureText, type QualityReviewKey } from '../../src/i18n/quality-review'
import { QualityReviewError } from '../../src/i18n/quality-review-error'
import { ProseGenerationError, prepareProseGenerationLocale, translateProseGeneration } from '../../src/i18n/prose-generation'
import { LocalizedMessageError } from '../../src/i18n/message-error'
import { translate } from '../../src/i18n/core'
import { makeReviewPanelFixture, makeConsistencyDisplayRun } from '../fixtures/i18n/review-panel-fixture'
import type { DurableQualityReviewV1 } from '../../src/lib/agent/run/quality-review-durable'
import type { QualityRevisionViewV1, QualityRevisionRecoveryV1 } from '../../src/lib/agent/run/quality-revision-durable'

const service = vi.hoisted(() => ({ query: vi.fn(), scope: vi.fn(), vector: vi.fn(), readReport: vi.fn(), review: vi.fn(), readRevision: vi.fn(), readRecovery: vi.fn(), revise: vi.fn(), adopt: vi.fn(), reject: vi.fn(), end: vi.fn(), consistency: vi.fn() }))
vi.mock('dexie', async original => ({ ...await original<typeof import('dexie')>(), liveQuery: service.query }))
vi.mock('../../src/lib/workspace/scope', async original => ({ ...await original<typeof import('../../src/lib/workspace/scope')>(), resolveScopeLike: service.scope }))
vi.mock('../../src/lib/authoring/content-revision', async original => ({ ...await original<typeof import('../../src/lib/authoring/content-revision')>(), captureWorkspaceContentRevisionV1: service.vector }))
vi.mock('../../src/lib/agent/run/quality-review-durable', async original => ({ ...await original<typeof import('../../src/lib/agent/run/quality-review-durable')>(), readLatestWholeChapterQualityReviewV1: service.readReport, runWholeChapterQualityReviewV1: service.review }))
vi.mock('../../src/lib/agent/run/quality-revision-durable', async original => ({ ...await original<typeof import('../../src/lib/agent/run/quality-revision-durable')>(), readLatestQualityRevisionV1: service.readRevision, readLatestUnfinishedQualityRevisionV1: service.readRecovery, runQualityRevisionV1: service.revise, adoptQualityRevisionV1: service.adopt, rejectQualityRevisionV1: service.reject, abandonQualityRevisionV1: service.end }))
vi.mock('../../src/lib/agent/run/consistency-audit-durable', async original => ({ ...await original<typeof import('../../src/lib/agent/run/consistency-audit-durable')>(), runDurableConsistencyAuditV1: service.consistency }))

let root: Root, host: HTMLDivElement, f: ReturnType<typeof makeReviewPanelFixture>
let report: DurableQualityReviewV1 | null, view: QualityRevisionViewV1 | null, recovery: QualityRevisionRecoveryV1 | null
let versionFailure: boolean, reportFailure: boolean, revisionFailure: boolean
let observers: { next: (value: unknown) => void; error: (cause: unknown) => void }[]
const mount = (element: ReactElement) => act(async () => { root.render(element) })
const render = (props: Partial<Parameters<typeof ReviewPanel>[0]> = {}) => mount(<ReviewPanel {...f.props} {...props} />)
const q = (key: QualityReviewKey) => translateQualityReview(getLang(), key)
const button = (key: QualityReviewKey) => [...host.querySelectorAll('button')].find(node => node.textContent?.trim() === q(key).trim())!
const tab = (key: string) => host.querySelector<HTMLButtonElement>(`[data-review-tab="${key}"]`)!
const click = (node: HTMLElement) => act(async () => { node.click() })
const setText = (node: HTMLTextAreaElement, value: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', { bubbles: true })) })
const visibleText = () => {
  const clone = host.cloneNode(true) as HTMLElement
  clone.querySelectorAll('[data-i18n-original-content],[data-i18n-original-identifier],[data-i18n-original-diagnostic]').forEach(node => node.remove())
  clone.querySelectorAll('[data-i18n-original-input]').forEach(node => { node.textContent = '' })
  return clone.textContent + [...clone.querySelectorAll('[aria-label],[title],[placeholder]')].flatMap(node => ['aria-label', 'title', 'placeholder'].map(key => node.getAttribute(key) ?? '')).join(' ')
}
function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done }); return { promise, resolve } }
const assertNoModel = () => { for (const fn of [service.review, service.revise, service.consistency]) expect(fn).not.toHaveBeenCalled() }

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.stubGlobal('fetch', vi.fn(() => { throw new Error('NO_MODEL_OR_EXTERNAL_CALLS') })); vi.stubEnv('DEV', true)
  window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN'); useReviewResultStore.setState({ byChapter: {} })
  for (const fn of Object.values(service)) fn.mockReset()
  f = makeReviewPanelFixture(); report = null; view = null; recovery = null; versionFailure = reportFailure = revisionFailure = false; observers = []
  service.scope.mockImplementation(async (projectId: number) => ({ projectId, worldId: projectId, workId: projectId }))
  service.vector.mockImplementation(async () => { if (versionFailure) throw new Error('VERSION_EXACT 原始读取故障'); return { vectorHash: 'synthetic-version' } })
  vi.spyOn(db.works, 'get').mockResolvedValue({ id: 1, title: 'Original work' } as never)
  service.query.mockImplementation((read: () => Promise<unknown>) => ({ subscribe(observer: typeof observers[number]) { observers.push(observer); let active = true; void Promise.resolve().then(read).then(value => { if (active) observer.next(value) }, cause => { if (active) observer.error(cause) }); return { unsubscribe() { active = false } } } }))
  service.readReport.mockImplementation(async ({ chapterId, mode }: { chapterId: number; mode: string }) => { if (reportFailure) throw new Error('REPORT_EXACT 原始读取故障'); return chapterId === 1 && mode === 'quality' ? report : null })
  service.readRevision.mockImplementation(async () => { if (revisionFailure) throw new Error('REVISION_EXACT 原始读取故障'); return view })
  service.readRecovery.mockImplementation(async () => recovery)
  service.review.mockImplementation(async () => { report = f.result; return report })
  service.revise.mockImplementation(async () => { view = f.view; return view })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it.each(SUPPORTED_LOCALES.flatMap(locale => ['review', 'antiAI', 'readability', 'consistency'].map(mode => ({ locale, mode }))))('$locale/$mode changes every owned label while retaining tab, draft, focus and readonly query counts', async ({ locale, mode }) => {
  await changeLanguage(locale); await render(); await click(tab(mode))
  if (mode === 'consistency') await click(host.querySelector('[data-audit-mode="deep"]')!)
  const input = host.querySelector('textarea')
  if (input) await setText(input, 'AUTHOR_EXACT 原稿 {request}')
  const focus = input ?? host.querySelector('[data-audit-mode="deep"]')!; (focus as HTMLElement).focus()
  const calls = [service.query.mock.calls.length, service.readReport.mock.calls.length, service.readRevision.mock.calls.length], cache = useReviewResultStore.getState().byChapter
  await act(async () => { await changeLanguage(locale === 'de' ? 'fr' : 'de') })
  expect(tab(mode).getAttribute('aria-pressed')).toBe('true'); expect(document.activeElement).toBe(focus)
  expect([service.query.mock.calls.length, service.readReport.mock.calls.length, service.readRevision.mock.calls.length]).toEqual(calls)
  expect(useReviewResultStore.getState().byChapter).toBe(cache); if (input) expect(input.value).toBe('AUTHOR_EXACT 原稿 {request}')
  expect(visibleText()).not.toMatch(/\p{Script=Han}/u); assertNoModel()
})

it.each(SUPPORTED_LOCALES)('%s retains selections and both author drafts, captures the start language before saving and passes exact inputs', async locale => {
  await changeLanguage(locale); report = f.result; await render()
  const issue = host.querySelector<HTMLInputElement>('[data-testid="whole-chapter-quality-report"] input')!
  await click(issue)
  const reviewInput = host.querySelector<HTMLTextAreaElement>('[data-i18n-original-input="review-author-request"]')!, revisionInput = host.querySelector<HTMLTextAreaElement>('[data-i18n-original-input="revision-author-request"]')!, protectedInput = host.querySelector<HTMLTextAreaElement>('[data-i18n-original-input="protected-original"]')!
  await setText(reviewInput, 'Original review draft {guidance}'); await setText(revisionInput, 'Original revision draft {request}'); await setText(protectedInput, 'A trusted note.')
  protectedInput.focus(); const old = structuredClone(f.result)
  const next: LangCode = locale === 'it' ? 'es' : 'it'
  await act(async () => { await changeLanguage(next) })
  expect(issue.checked).toBe(true); expect(document.activeElement).toBe(protectedInput); expect(reviewInput.value).toBe('Original review draft {guidance}'); expect(revisionInput.value).toBe('Original revision draft {request}'); expect(protectedInput.value).toBe('A trusted note.'); expect(f.result).toEqual(old)
  const saved = deferred<void>(); await render({ onBeforeConsistencyRun: () => saved.promise })
  await click(button('revise')); expect(button('revisionBusy').disabled).toBe(true); expect(service.revise).not.toHaveBeenCalled()
  await act(async () => { await changeLanguage(locale) }); expect(service.revise).not.toHaveBeenCalled()
  await act(async () => saved.resolve())
  expect(service.revise).toHaveBeenCalledOnce()
  expect(service.revise.mock.calls[0][0]).toMatchObject({ locale: next, selectedIssueIds: ['issue.1'], authorRequest: 'Original revision draft {request}', protectedQuotes: ['A trusted note.'] })
})

it.each(SUPPORTED_LOCALES)('%s captures consistency instruction locale before saving the author draft', async locale => {
  await changeLanguage(locale); await render(); await click(tab('consistency'))
  const saved = deferred<void>()
  await render({ onBeforeConsistencyRun: () => saved.promise })
  vi.spyOn(db.chapters, 'get').mockResolvedValue({ id: 1, content: f.props.chapterContent } as never)
  service.consistency.mockImplementation(async () => ({ run: makeConsistencyDisplayRun() }))
  await click(button('startCheck'))
  await act(async () => { await changeLanguage(locale === 'de' ? 'fr' : 'de') })
  expect(service.consistency).not.toHaveBeenCalled()
  await act(async () => saved.resolve())
  expect(service.consistency).toHaveBeenCalledOnce()
  expect(service.consistency.mock.calls[0][0]).toMatchObject({ locale, chapterId: 1, mode: 'fast' })
})

it.each(SUPPORTED_LOCALES.flatMap(locale => (['version', 'report', 'revision'] as const).map(phase => ({ locale, phase }))))('$locale/$phase exposes a current-language readonly retry without model calls, data loss or duplicate diagnostics', async ({ locale, phase }) => {
  await changeLanguage(locale); report = f.result; await render()
  const issue = host.querySelector<HTMLInputElement>('[data-testid="whole-chapter-quality-report"] input')!; await click(issue)
  const protectedInput = host.querySelector<HTMLTextAreaElement>('[data-i18n-original-input="protected-original"]')!; await setText(protectedInput, 'KEEP_EXACT 原句 {quote}')
  if (phase === 'version') await act(async () => observers.slice(-1)[0].error(new Error('VERSION_EXACT 原始读取故障')))
  else { reportFailure = phase === 'report'; revisionFailure = phase === 'revision'; await render({ chapterContent: f.props.chapterContent + ' ' }) }
  const key = ({ version: 'failureVersionRead', report: 'failureReportRead', revision: 'failureRevisionRead' } as const)[phase]
  expect(host.textContent).toContain(q(key)); expect(host.textContent).toContain(q('currentSourcesUnverified')); expect(button('startCheck').disabled).toBe(true); expect(button('revise').disabled).toBe(true)
  const diagnostic = host.querySelector('[data-i18n-original-diagnostic="quality-review"]')!; expect(diagnostic.textContent).toContain('EXACT 原始读取故障'); expect(diagnostic.closest('details')!.open).toBe(false)
  const calls = [service.query.mock.calls.length, service.readReport.mock.calls.length, service.readRevision.mock.calls.length]
  await act(async () => { await changeLanguage(locale === 'fr' ? 'de' : 'fr') })
  expect([service.query.mock.calls.length, service.readReport.mock.calls.length, service.readRevision.mock.calls.length]).toEqual(calls); expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
  versionFailure = reportFailure = revisionFailure = false; await click(button('retryRead'))
  expect(host.querySelector('[data-testid="quality-review-failure"]')).toBeNull(); expect(button('startCheck').disabled).toBe(false)
  expect(issue.checked).toBe(true); expect(protectedInput.value).toBe('KEEP_EXACT 原句 {quote}'); assertNoModel()
})

it.each(SUPPORTED_LOCALES)('%s keeps simultaneous read faults separate and prevents a successful phase from clearing another failure', async locale => {
  await changeLanguage(locale); versionFailure = reportFailure = revisionFailure = true; await render()
  expect(host.querySelectorAll('[data-testid="quality-review-failure"]')).toHaveLength(3)
  reportFailure = false
  const reportBox = [...host.querySelectorAll('[data-testid="quality-review-failure"]')].find(node => node.textContent?.includes(q('failureReportRead')))!
  await click(reportBox.querySelector('button')!)
  expect(host.querySelectorAll('[data-testid="quality-review-failure"]')).toHaveLength(2); expect(button('startCheck').disabled).toBe(true)
  revisionFailure = false; const revisionBox = [...host.querySelectorAll('[data-testid="quality-review-failure"]')].find(node => node.textContent?.includes(q('failureRevisionRead')))!
  await click(revisionBox.querySelector('button')!)
  expect(host.querySelectorAll('[data-testid="quality-review-failure"]')).toHaveLength(1); expect(button('startCheck').disabled).toBe(true)
  versionFailure = false; await click(button('retryRead')); expect(host.querySelectorAll('[data-testid="quality-review-failure"]')).toHaveLength(0); assertNoModel()
})

it.each(SUPPORTED_LOCALES)('%s save and service failures retranslate; unknown Chinese stays in a closed exact diagnostic and retries are explicit', async locale => {
  await changeLanguage(locale); const native = new Error('SAVE_EXACT 原始保存诊断')
  await render({ onBeforeConsistencyRun: async () => { throw native } }); await click(button('startCheck'))
  expect(host.querySelector('[role="alert"] p')!.textContent).toBe(q('failureQuality')); expect(host.querySelector('[data-i18n-original-diagnostic]')!.textContent).toBe(native.message); expect(host.querySelector('details')!.open).toBe(false); assertNoModel()
  await act(async () => { await changeLanguage(locale === 'es' ? 'it' : 'es') }); expect(host.querySelector('[role="alert"] p')!.textContent).toBe(q('failureQuality')); assertNoModel()
  service.review.mockRejectedValueOnce(new QualityReviewError('errorOutline'))
  await render(); await click(button('startCheck')); expect(host.querySelector('[role="alert"] p')!.textContent).toBe(q('errorOutline')); expect(host.querySelector('[data-i18n-original-diagnostic]')).toBeNull(); expect(service.review).toHaveBeenCalledOnce()
  await click(button('startCheck')); expect(service.review).toHaveBeenCalledTimes(2)
})

it.each(SUPPORTED_LOCALES)('%s decision and run-ending failures keep the candidate, use current labels and make no model calls', async locale => {
  await changeLanguage(locale); view = f.view; await render()
  const original = structuredClone(view)
  for (const [key, fn] of [['adoptRevision', service.adopt], ['discardRevision', service.reject]] as const) {
    fn.mockRejectedValueOnce(new Error('DECISION_EXACT 原始决定诊断')); await click(button(key)); expect(host.querySelector('[role="alert"] p')!.textContent).toBe(q('failureDecision')); expect(view).toEqual(original); expect(fn).toHaveBeenCalledOnce()
  }
  view = null; recovery = { runId: 2, state: 'running' }; await render({ chapterContent: f.props.chapterContent + ' ' }); service.end.mockRejectedValueOnce(new Error('END_EXACT 原始结束诊断'))
  await click(button('endRun')); expect(host.querySelector('[role="alert"] p')!.textContent).toBe(q('failureEnd')); expect(button('endRun')).toBeTruthy(); assertNoModel()
  await act(async () => { await changeLanguage(locale === 'de' ? 'fr' : 'de') }); expect(host.querySelector('[role="alert"] p')!.textContent).toBe(q('failureEnd')); expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('%s consistency metrics, every evidence type and original identifiers use localized displays with unchanged report bytes', async locale => {
  await changeLanguage(locale); const run = makeConsistencyDisplayRun(), before = structuredClone(run)
  useReviewResultStore.getState().setActiveTab(1, 'consistency'); await render({ consistencyRun: run, consistencyCurrent: false })
  for (const key of ['consistencyStale', 'partialSources', 'missingSourceVersion', 'severityHard', 'severityRisk', 'severityUnknown', 'sourceChapter', 'sourceCanon', 'sourceObservation', 'unverifiedQuote', 'citationWarning'] as const) expect(host.textContent).toContain(q(key))
  expect(host.textContent).toContain(new Intl.NumberFormat(locale).format(12345)); expect(host.querySelector('[data-i18n-original-identifier="consistency-source"]')!.textContent).toBe('#10000'); expect(host.querySelector('[data-i18n-original-identifier="consistency-anchor"]')!.textContent).toBe('p1')
  const targetLocale: LangCode = locale === 'fr' ? 'de' : 'fr'; await act(async () => { await changeLanguage(targetLocale) }); expect(run).toEqual(before); expect(visibleText()).not.toMatch(/\p{Script=Han}/u); assertNoModel()
  run.candidate.budget.profile = 'service-capacity'; run.candidate.budget.maxCalls = 0; run.candidate.budget.maxTokens = 0
  await render({ consistencyRun: { ...run } }); expect(host.textContent).toContain(translateQualityReview(targetLocale, 'modelCallsUnlimited', { calls: 2 })); expect(host.textContent).toContain(translateQualityReview(targetLocale, 'tokenBudgetUnlimited', { used: 12345 }))
})

it.each(SUPPORTED_LOCALES)('%s typed failures, prompt failures and cancellation keep identity independently of old message language', async locale => {
  await changeLanguage(locale); await prepareProseGenerationLocale(locale)
  const native = new Error('NATIVE_EXACT 原始诊断'), typed = new QualityReviewError('errorOutline', native)
  expect(qualityReviewDiagnostic(typed)).toBe(native.message)
  expect(qualityReviewFailureText(locale, { key: 'failureQuality', cause: typed })).toBe(q('errorOutline'))
  expect(qualityReviewFailureText(locale, { key: 'failureQualityStopped', cause: typed })).toBe(q('failureQualityStopped'))
  for (const [cause, expected] of [[new QualityReviewError('errorOutline'), q('errorOutline')], [new ProseGenerationError(locale, 'qualityEmptyReview'), translateProseGeneration(locale, 'qualityEmptyReview')], [new LocalizedMessageError(locale, 'promptLibrary.translationLoadFailed'), translate(locale, 'promptLibrary.translationLoadFailed')]] as const) {
    await mount(<QualityReviewFailure notice={{ key: 'failureQuality', cause }} />); expect(host.querySelector('p')!.textContent).toBe(expected); expect(host.querySelector('details')).toBeNull(); expect(qualityReviewDiagnostic(cause)).toBeUndefined()
  }
  expect(qualityReviewFailureText(locale, { key: 'failureQualityStopped', cause: new QualityReviewError('errorOutline') })).toBe(q('failureQualityStopped'))
  expect(new QualityReviewError('errorOutline').message).toBe('全文评审缺少目标章纲。')
})

it.each(SUPPORTED_LOCALES)('%s busy review keeps the captured language and draft while later display changes do not repeat or cancel a call', async locale => {
  await changeLanguage(locale); const saved = deferred<void>(); await render({ onBeforeConsistencyRun: () => saved.promise }); await setText(host.querySelector('textarea')!, 'AUTHOR_START_EXACT')
  await click(button('startCheck')); expect(button('checking').disabled).toBe(true); expect(host.textContent).toContain(q('analysing')); assertNoModel()
  await act(async () => { await changeLanguage(locale === 'fr' ? 'de' : 'fr') }); expect(button('checking').disabled).toBe(true); expect(host.querySelector('textarea')!.value).toBe('AUTHOR_START_EXACT'); assertNoModel()
  await act(async () => saved.resolve()); expect(service.review).toHaveBeenCalledOnce(); expect(service.review.mock.calls[0][0]).toMatchObject({ locale, authorRequest: 'AUTHOR_START_EXACT' }); expect(service.review.mock.calls[0][0].signal.aborted).toBe(false)
})

it('readonly reload cannot submit an enclosing form', async () => {
  const submit = vi.fn((event: import('react').FormEvent) => event.preventDefault()), retry = vi.fn()
  await mount(<form onSubmit={submit}><QualityReviewFailure notice={{ key: 'failureReportRead' }} onRetry={retry} /></form>)
  await click(button('retryRead')); expect(retry).toHaveBeenCalledOnce(); expect(submit).not.toHaveBeenCalled(); assertNoModel()
})

it('returning to the same chapter starts a new UI session, ignores the old save and keeps a new pending operation busy', async () => {
  const oldSave = deferred<void>(), newSave = deferred<void>(); await render({ onBeforeConsistencyRun: () => oldSave.promise }); await click(button('startCheck'))
  await render({ chapterId: 2, outlineNodeId: 2 }); expect(button('startCheck').disabled).toBe(false)
  await render({ onBeforeConsistencyRun: () => newSave.promise }); await click(button('startCheck')); expect(button('checking').disabled).toBe(true)
  await act(async () => oldSave.resolve()); expect(button('checking').disabled).toBe(true); expect(service.review).not.toHaveBeenCalled()
  await act(async () => newSave.resolve()); expect(service.review).toHaveBeenCalledOnce(); expect(service.review.mock.calls[0][0].chapterId).toBe(1)
})

it('old read diagnostics and late reports cannot appear in a new workspace or world-group session', async () => {
  reportFailure = true; await render(); expect(host.querySelector('[role="alert"]')).toBeTruthy()
  reportFailure = false; const delayed = deferred<DurableQualityReviewV1 | null>(); service.readReport.mockImplementation(({ chapterId, mode }) => chapterId === 1 && mode === 'quality' ? delayed.promise : Promise.resolve(null))
  await render({ chapterContent: f.props.chapterContent + ' ' })
  expect(service.readReport.mock.calls.some(([input]) => input.chapterId === 1 && input.mode === 'quality')).toBe(true)
  await render({ projectId: 2, chapterId: 2, outlineNodeId: 2 }); expect(host.querySelector('[role="alert"]')).toBeNull()
  await act(async () => delayed.resolve(f.result)); expect(host.querySelector('[data-testid="whole-chapter-quality-report"]')).toBeNull()
  await render({ projectId: 2, chapterId: 2, outlineNodeId: 2, worldGroupId: 10 }); expect(host.querySelector('[role="alert"]')).toBeNull(); assertNoModel()
})

it('closes a pending review without sending a request after the save completes', async () => {
  const saved = deferred<void>(), close = vi.fn(); await render({ onClose: close, onBeforeConsistencyRun: () => saved.promise }); await click(button('startCheck'))
  const closeButton = host.querySelector<HTMLButtonElement>(`[aria-label="${q('closePanel')}"]`)!; await click(closeButton); expect(close).toHaveBeenCalledOnce()
  await act(async () => saved.resolve()); assertNoModel()
})

it('rejects owned Chinese runtime text, Chinese punctuation, direct error.message display and default-locale numeric formatting', () => {
  for (const file of ['src/components/editor/ReviewPanel.tsx', 'src/components/editor/QualityReviewFailure.tsx']) {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true), problems: string[] = []
    const visit = (node: ts.Node) => { if ((ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && /[\p{Script=Han}。：「」『』]/u.test(node.getText(source))) problems.push(node.getText(source)); if (ts.isPropertyAccessExpression(node) && ['message', 'toLocaleString'].includes(node.name.text)) problems.push(node.getText(source)); ts.forEachChild(node, visit) }
    visit(source); expect(problems, file).toEqual([])
  }
})
