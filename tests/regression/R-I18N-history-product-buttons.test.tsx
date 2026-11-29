import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import HistoryEventAuthoring, { HistoryEventAIButtonV1 } from '../../src/components/history/HistoryEventAuthoring'
import HistoryKeywordSuggestions from '../../src/components/history/HistoryKeywordSuggestions'
import HistoryKeywordContent from '../../src/components/history/HistoryKeywordContent'
import HistoryKeywordRefine, { HistoryKeywordRefineButtonV1 } from '../../src/components/history/HistoryKeywordRefineAuthoring'
import { createHistoryKeywordDraftV1 } from '../../src/lib/history/keyword-drafts'
import { parseHistoryEventCreationRequestV1 } from '../../src/lib/history/event-creation-contract'
import type { HistoricalTimelineEvent } from '../../src/lib/types'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { usePromptStore } from '../../src/stores/prompt'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import * as pending from '../../src/lib/authoring/pending-edit-coordinator'
import * as orchestrator from '../../src/lib/agent/orchestrator'
import { resetCandidateDraftCoordinatorForTestsV1 } from '../../src/lib/agent/candidate-draft-coordinator'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayHistoryUI as t } from '../../src/i18n/history-ui'

// Real UI, hook, prepared action, template selection and save barriers. Stop at
// the existing planner boundary: no synthetic controller or formal model call.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('BUTTON_CHECK_FORBIDS_MODEL_AND_NETWORK') }))
  pending.resetPendingEditCoordinatorForTestsV1(); resetCandidateDraftCoordinatorForTestsV1(); await db.delete(); await db.open()
  const templates = SYSTEM_PROMPT_SEEDS.filter(row => row.moduleKey.startsWith('history.')).map((row, index) => ({ ...structuredClone(row), id: index + 1, createdAt: 1, updatedAt: 1 }))
  await db.promptTemplates.bulkAdd(templates); usePromptStore.setState({ templates, loaded: true, initializationIssue: null })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled()
  pending.resetPendingEditCoordinatorForTestsV1(); resetCandidateDraftCoordinatorForTestsV1(); db.close(); setLang('zh-CN')
  usePromptStore.setState({ templates: [], loaded: false }); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function settled(check: () => void) { await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); check() }) }
function button(label: string) {
  const element = [...host.querySelectorAll('button')].find(node => node.textContent === label)
  if (!element) throw Error('MISSING_REAL_HISTORY_BUTTON: ' + label)
  return element
}
function select(element: HTMLSelectElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(element, value)
  element.dispatchEvent(new Event('change', { bubbles: true }))
}
const variants = [
  ...(['from-empty', 'supplement', 'bridge', 'refine'] as const).map(mode => ({ product: 'events' as const, mode })),
  ...(['expand', 'rewrite', 'polish'] as const).map(mode => ({ product: 'refine' as const, mode })),
  ...(['fill-empty', 'rewrite'] as const).flatMap(mode => (['selected', 'current', 'single'] as const).map(target => ({ product: 'content' as const, mode, target }))),
  { product: 'suggestions' as const, mode: 'suggest' as const },
]
const cases = SUPPORTED_LOCALES.flatMap((locale, index) => variants.map((variant, variantIndex) => ({ ...variant, locale, owner: (index + variantIndex) % 2 === 0 ? 'world' : 'work' })))
it.each(cases)('$locale/$owner/$product/$mode freezes native full UI requirements and exact target authority before saving', async testCase => {
  const { locale, owner, product, mode } = testCase
  const f = await seedCurrentWorkspace('Original author history', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
  await changeLanguage(locale)
  const adopted = vi.fn(async () => undefined), transfer = vi.fn(async () => false)
  const draft = { ...createHistoryKeywordDraftV1('Original 关键词 {keyword} $&'), selected: true, description: mode === 'rewrite' ? 'Original 正文' : '' }
  // Existing event options are presentation inputs; no official event writes
  // occur. The actual UI/hook/template/plan/save boundaries below are real.
  const events: HistoricalTimelineEvent[] = [1, 2].map(id => ({ id, projectId: f.scope.projectId, worldId: f.scope.worldId, title: 'Original event ' + id, era: 'custom', date: '', description: 'Original event body', year: null, isHistorical: false, createdAt: 1, updatedAt: 1 }))
  await act(async () => root.render(<DialogProvider><ToastProvider>
    {product === 'events' ? <HistoryEventAuthoring project={f.project} worldGroupId={null} hasEvents={mode !== 'from-empty'} events={mode === 'from-empty' ? [] : events} onAdopted={adopted}><HistoryEventAIButtonV1 /></HistoryEventAuthoring>
      : product === 'refine' ? <HistoryKeywordRefine project={f.project} worldGroupId={null} onAdopted={adopted}><HistoryKeywordRefineButtonV1 id={1} title="Original keyword" /></HistoryKeywordRefine>
      : product === 'content' ? <HistoryKeywordContent project={f.project} worldGroupId={null} value={{ version: 1, drafts: [draft] }} activeId={draft.draftId} formalIds={[]} disabled={false} transfer={transfer} />
      : <HistoryKeywordSuggestions project={f.project} worldGroupId={null} disabled={false} transfer={transfer} />}
  </ToastProvider></DialogProvider>))
  let label: string
  if (product === 'events') {
    await act(async () => button(t(locale, 'generateEventsAI')).click())
    await settled(() => expect(host.querySelector('[role=dialog]')).toBeTruthy())
    await act(async () => select(host.querySelector<HTMLSelectElement>(`[aria-label="${t(locale, 'eventMethodAria')}"]`)!, mode))
    if (mode === 'bridge') await act(async () => {
      select(host.querySelector<HTMLSelectElement>(`[aria-label="${t(locale, 'bridgeStartAria')}"]`)!, '1')
      select(host.querySelector<HTMLSelectElement>(`[aria-label="${t(locale, 'bridgeEndAria')}"]`)!, '2')
    })
    if (mode === 'refine') await act(async () => select(host.querySelector<HTMLSelectElement>(`[aria-label="${t(locale, 'refineOriginalEventAria')}"]`)!, '1'))
    label = t(locale, 'generateEventCandidates')
  } else if (product === 'refine') {
    await act(async () => button(t(locale, 'refineKeywordAI')).click())
    await settled(() => expect(host.querySelector('[role=dialog]')).toBeTruthy())
    await act(async () => select(host.querySelector<HTMLSelectElement>(`[aria-label="${t(locale, 'keywordRefineMode')}"]`)!, mode))
    label = t(locale, 'generateFieldCandidates')
  } else if (product === 'content') {
    await act(async () => select(host.querySelector<HTMLSelectElement>(`[aria-label="${t(locale, 'entryContentMethod')}"]`)!, mode))
    if (testCase.target === 'single') await act(async () => select(host.querySelector<HTMLSelectElement>(`[aria-label="${t(locale, 'singleFieldTarget')}"]`)!, 'location'))
    const prepareLabel = t(locale, testCase.target === 'selected' ? 'generateSelectedEntries' : testCase.target === 'current' ? 'generateCurrentEntry' : 'generateCurrentField')
    await settled(() => expect(button(prepareLabel).disabled).toBe(false)); await act(async () => button(prepareLabel).click())
    expect(host.querySelector(`[aria-label="${t(locale, 'entryGenerationScope')}"]`)).toBeTruthy()
    label = t(locale, 'confirmGenerateFields')
  } else label = t(locale, 'suggestBatch')
  await settled(() => expect(button(label).disabled).toBe(false))
  const hint = mode === 'bridge' || mode === 'polish' || mode === 'rewrite' ? 'Author 原文 {instruction} $& $$ 👩🏽‍🚀' + (product === 'content' ? '  ' : '\n  ') : ''
  if (hint) await act(async () => {
    const input = product === 'content' ? host.querySelector<HTMLInputElement>(`[aria-label="${t(locale, 'entryContentHint')}"]`)! : host.querySelector('textarea')!
    const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(input, hint); expect(input.value).toBe(hint); input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const flush = vi.spyOn(pending, 'flushPendingEditsV1').mockImplementation(async () => { await gate; return { version: 1, draftFlushersInvoked: 0, writesAwaited: 0 } })
  const plan = vi.spyOn(orchestrator, 'createMasterAgentPlan').mockImplementation(async () => { throw new DOMException('Synthetic bounded planner stop', 'AbortError') })
  await act(async () => button(label).click()); expect(flush).toHaveBeenCalledOnce(); expect(plan).not.toHaveBeenCalled()
  await act(async () => { await changeLanguage(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6]) })
  await act(async () => release()); await settled(() => expect(plan).toHaveBeenCalledOnce())
  const input = plan.mock.calls[0][0], task = input.pinnedTask!
  expect(input.instructionLocale).toBe(locale); expect(input.scope).toEqual(owner === 'world' ? { projectId: f.scope.projectId, worldId: f.scope.worldId } : f.scope)
  if (product === 'events') {
    expect(input.request).toBe(t(locale, 'requestEventsDraft'))
    expect(task.instruction).toBe(t(locale, 'eventInstruction', { guidance: t(locale, mode === 'refine' ? 'eventRefineGuidance' : mode === 'from-empty' ? 'eventEmptyGuidance' : 'eventSupplementGuidance'), hint: hint || t(locale, 'eventDefaultGuidance') }))
    const request = parseHistoryEventCreationRequestV1(task.historyEventRequest)
    expect(request.mode).toBe(mode); expect(request.draftIds).toHaveLength(mode === 'refine' ? 1 : 6)
    expect(request.fields).toEqual(mode === 'refine' ? ['description', 'impact'] : undefined); expect(request.targetId).toBe(mode === 'refine' ? 1 : undefined); expect(request.anchorIds).toEqual(mode === 'bridge' ? [1, 2] : undefined)
    expect(task.promptExecution?.moduleKey).toBe(mode === 'refine' ? 'history.event-refine' : 'history.timeline')
  } else if (product === 'refine') {
    expect(input.request).toBe(t(locale, 'requestKeywordRefine')); expect(task.instruction).toBe(hint || t(locale, 'keywordRefineDefault'))
    expect(task.historyKeywordRefineRequest).toEqual({ keywordId: 1, fields: ['description'], mode }); expect(task.promptExecution?.moduleKey).toBe('history.keyword-refine')
  } else if (product === 'content') {
    expect(input.request).toBe(t(locale, 'requestKeywordContent')); expect(task.instruction).toBe(hint || t(locale, 'keywordContentDefault'))
    expect(task.historyKeywordContentRequest).toEqual({ mode, targets: [{ draftId: draft.draftId, fields: [testCase.target === 'single' ? 'location' : 'description'] }] }); expect(task.promptExecution?.moduleKey).toBe('history.keyword-content')
  } else {
    expect(input.request).toBe(t(locale, 'requestKeywordSuggestions')); expect(task.instruction).toBe(t(locale, 'keywordSuggestionsDefault'))
    expect(task.historyKeywordSuggestionRequest?.draftIds).toHaveLength(12); expect(task.promptExecution?.moduleKey).toBe('history.keyword-suggestions')
  }
  if (hint) expect(task.instruction).toContain(hint)
  if (locale !== 'zh-CN') {
    expect(input.request).not.toMatch(/\p{Script=Han}/u)
    expect(hint ? task.instruction.replace(hint, 'ORIGINAL_AUTHOR_HINT') : task.instruction).not.toMatch(/\p{Script=Han}/u)
  }
  expect(flush.mock.calls.length).toBeGreaterThanOrEqual(2); expect(await db.agentRuns.count()).toBe(0); expect(await db.histories.count()).toBe(0); expect(await db.historicalTimelineEvents.count()).toBe(0); expect(await db.historicalKeywords.count()).toBe(0); expect(await db.agentConversations.count()).toBe(1)
  expect(adopted).not.toHaveBeenCalled(); expect(transfer).not.toHaveBeenCalled()
})
