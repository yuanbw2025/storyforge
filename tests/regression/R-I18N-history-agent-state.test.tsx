import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { changeLanguage, setLang, useTranslation } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayHistoryUI as t } from '../../src/i18n/history-ui'
import { historyUIFailureText, historyUIOriginalDiagnostic, type HistoryUIFailure } from '../../src/i18n/history-ui-failure'
import type { HistoryAgentCandidateV1 } from '../../src/lib/agent/run/history-agent-durable'
import type { AIConfig, HistoricalTimelineEvent } from '../../src/lib/types'
import { usePromptStore } from '../../src/stores/prompt'
import { readHistoryAgentPromptTemplateV1 } from '../../src/lib/history/ai-plan'
import { registerPendingDraftFlusherV1, resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'

const mock = vi.hoisted(() => ({ generate: vi.fn(), adopt: vi.fn(), reject: vi.fn(), abandon: vi.fn(), pending: vi.fn(), recoverable: vi.fn(), scope: vi.fn() }))
vi.mock('../../src/lib/agent/run/history-agent-durable', () => ({ generateHistoryAgentCandidateV1: mock.generate, adoptHistoryAgentCandidateV1: mock.adopt, rejectHistoryAgentCandidateV1: mock.reject, abandonHistoryAgentRunV1: mock.abandon, readPendingHistoryAgentCandidateV1: mock.pending, readRecoverableHistoryAgentRunV1: mock.recoverable }))
vi.mock('../../src/lib/workspace/scope', () => ({ resolveScopeLike: mock.scope }))
import { useHistoryAI } from '../../src/components/history/useHistoryAI'

// Actual controller and locale state, with explicit durable-service boundary
// fixtures. This verifies presentation identity and I/O timing, not receipts.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>, controller: ReturnType<typeof useHistoryAI>
const config: AIConfig = { provider: 'deepseek', model: 'fixture-model', apiKey: '', baseUrl: '', temperature: 0.7, maxTokens: 1024 }
const scope = { projectId: 1, worldId: 2, workId: 3 }
const target: HistoricalTimelineEvent = { id: 7, projectId: 1, title: 'Original 作者事件', era: 'custom', year: null, date: 'Original 日期', description: 'Original 正文', isHistorical: false, createdAt: 1, updatedAt: 1 }
beforeEach(() => {
  resetPendingEditCoordinatorForTestsV1(); usePromptStore.setState({ templates: [], loaded: true, initializationIssue: null })
  vi.clearAllMocks(); vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('AGENT_STATE_FORBIDS_NETWORK_AND_MODEL') }))
  mock.scope.mockResolvedValue(scope); mock.pending.mockResolvedValue(null); mock.recoverable.mockResolvedValue(null)
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN')
  window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
  resetPendingEditCoordinatorForTestsV1(); usePromptStore.setState({ templates: [], loaded: false })
})
it.each(SUPPORTED_LOCALES)('%s captures language and exact selected template before the real pending author-save barrier', async locale => {
  await changeLanguage(locale)
  const first = { ...readHistoryAgentPromptTemplateV1('consult'), id: 31, scope: 'user' as const, isActive: true, systemPrompt: 'First author rules 原文 {{literal}}' }
  usePromptStore.setState({ templates: [first], loaded: true })
  await mount(vi.fn()); await settled(() => expect(controller.consult.busy).toBe(false))
  let release!: () => void
  const flush = vi.fn(() => new Promise<void>(resolve => { release = resolve })), unregister = registerPendingDraftFlusherV1(flush)
  const candidate = { request: { mode: 'consult', targetKind: 'event', targetId: 7, worldGroupId: 9 }, result: 'Synthetic original candidate' } as unknown as HistoryAgentCandidateV1
  mock.generate.mockResolvedValue({ candidate, snapshot: { run: { id: 42 } } })
  let run!: Promise<void>
  await act(async () => { run = controller.run('consult', { kind: 'event', item: target }) })
  expect(flush).toHaveBeenCalledOnce(); expect(mock.generate).not.toHaveBeenCalled()
  await act(async () => { await changeLanguage(locale === 'de' ? 'en' : 'de') })
  usePromptStore.setState({ templates: [{ ...first, systemPrompt: 'Later author rules 原文 B' }] })
  await act(async () => { release(); await run }); unregister()
  expect(mock.generate).toHaveBeenCalledOnce()
  expect(mock.generate.mock.calls[0][0]).toMatchObject({ locale, template: first, scope })
  expect(mock.generate.mock.calls[0][0].template).not.toBe(first)
  expect(controller.consult.candidate).toBe(candidate)
})
it.each(SUPPORTED_LOCALES)('%s freezes an explicit retry at its click before rejecting the earlier candidate', async locale => {
  await changeLanguage(locale)
  const first = { ...readHistoryAgentPromptTemplateV1('consult'), id: 32, scope: 'user' as const, isActive: true, systemPrompt: 'Retry author rules 原文 A' }
  usePromptStore.setState({ templates: [first], loaded: true })
  const oldCandidate = { request: { mode: 'consult', targetKind: 'event', targetId: 7, worldGroupId: 9 }, result: 'Original prior candidate' } as unknown as HistoryAgentCandidateV1
  mock.pending.mockImplementation(async ({ mode }: { mode: string }) => mode === 'consult' ? { candidate: oldCandidate, snapshot: { run: { id: 41 } } } : null)
  await mount(vi.fn()); await settled(() => expect(controller.consult.candidate).toBe(oldCandidate))
  let release!: () => void
  mock.reject.mockImplementation(() => new Promise<void>(resolve => { release = resolve }))
  mock.generate.mockResolvedValue({ candidate: oldCandidate, snapshot: { run: { id: 42 } } })
  let retry!: Promise<void>
  await act(async () => { retry = controller.retry('consult') })
  await settled(() => expect(mock.reject).toHaveBeenCalledOnce()); expect(mock.generate).not.toHaveBeenCalled()
  await act(async () => { await changeLanguage(locale === 'fr' ? 'it' : 'fr') })
  usePromptStore.setState({ templates: [{ ...first, systemPrompt: 'Later retry choice 原文 B' }] })
  await act(async () => { release(); await retry })
  expect(mock.generate).toHaveBeenCalledOnce(); expect(mock.generate.mock.calls[0][0]).toMatchObject({ locale, template: first })
  expect(mock.reject).toHaveBeenCalledWith({ scope, runId: 41 })
})
async function settled(check: () => void) { await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); check() }) }
async function mount(onFailure: (failure: HistoryUIFailure) => void) {
  const options: Parameters<typeof useHistoryAI>[0] = { projectId: 1, activeWorldId: 2, activeWorkId: 3, worldGroupId: 9, aiConfig: config, reloadEvents: vi.fn(async () => undefined), reloadKeywords: vi.fn(async () => undefined), onError: vi.fn(), onFailure }
  function Harness() {
    const { lang } = useTranslation(); controller = useHistoryAI(options)
    return <p>{controller.consult.notice ? t(lang, controller.consult.notice) : null}</p>
  }
  await act(async () => root.render(<Harness/>)); return options
}
it.each(SUPPORTED_LOCALES)('%s reprojects an in-flight recovery notice without rereading scope, reopening runs or changing the restored candidate', async locale => {
  await changeLanguage(locale)
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve }), onFailure = vi.fn()
  const candidate = { result: 'Original 原始候选 {instruction} $&\n👩🏽‍🚀', request: { mode: 'consult', targetKind: 'event', targetId: 7, worldGroupId: 9 } } as unknown as HistoryAgentCandidateV1
  const original = structuredClone(candidate)
  mock.pending.mockImplementation(async ({ mode }: { mode: string }) => { await gate; return mode === 'consult' ? { candidate, snapshot: { run: { id: 41 } } } : null })
  await mount(onFailure); await settled(() => expect(mock.pending).toHaveBeenCalledTimes(2))
  expect(controller.consult.notice).toBe('laneChecking'); expect(host.textContent).toBe(t(locale, 'laneChecking'))
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6], reads = mock.scope.mock.calls.length
  await act(async () => { await changeLanguage(next) })
  expect(host.textContent).toBe(t(next, 'laneChecking')); expect(mock.scope).toHaveBeenCalledTimes(reads); expect(mock.pending).toHaveBeenCalledTimes(2)
  await act(async () => release()); await settled(() => expect(controller.consult.candidate).toBe(candidate))
  expect(controller.consult.notice).toBe('laneRecovered'); expect(host.textContent).toBe(t(next, 'laneRecovered')); expect(controller.consult.message).toBe(t('zh-CN', 'laneRecovered'))
  expect(candidate).toEqual(original); expect(controller.consult.runId).toBe(41); expect(mock.generate).not.toHaveBeenCalled(); expect(mock.adopt).not.toHaveBeenCalled(); expect(mock.reject).not.toHaveBeenCalled(); expect(mock.abandon).not.toHaveBeenCalled(); expect(onFailure).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s retains a late unknown generation cause and uses the current native failure view without automatic retry', async locale => {
  await changeLanguage(locale)
  const onFailure = vi.fn<(failure: HistoryUIFailure) => void>(), options = await mount(onFailure)
  await settled(() => expect(controller.consult.busy || controller.storm.busy).toBe(false))
  const cause = new Error('Original 原始运行诊断 {reasons} $&\n'), original = structuredClone(target)
  let reject!: (cause: unknown) => void
  mock.generate.mockImplementation(() => new Promise((_resolve, fail) => { reject = fail }))
  let run!: Promise<void>
  await act(async () => { run = controller.run('consult', { kind: 'event', item: target }) })
  await settled(() => expect(mock.generate).toHaveBeenCalledOnce()); expect(controller.consult.notice).toBe('laneGenerating')
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6], reads = mock.scope.mock.calls.length
  await act(async () => { await changeLanguage(next) })
  expect(mock.scope).toHaveBeenCalledTimes(reads); expect(mock.generate).toHaveBeenCalledOnce(); expect(host.textContent).toBe(t(next, 'laneGenerating'))
  await act(async () => { reject(cause); await run })
  expect(onFailure).toHaveBeenCalledOnce(); const failure = onFailure.mock.calls[0][0]
  expect(failure.cause).toBe(cause); expect(failure.fallback).toBe('agentGenerationFailed'); expect(controller.consult.failure?.cause).toBe(cause)
  expect(historyUIFailureText(next, failure)).toBe(t(next, 'agentGenerationFailed')); expect(historyUIOriginalDiagnostic(failure)).toBe(cause.message)
  expect(options.onError).not.toHaveBeenCalled(); expect(mock.generate).toHaveBeenCalledOnce(); expect(mock.adopt).not.toHaveBeenCalled(); expect(mock.reject).not.toHaveBeenCalled(); expect(mock.abandon).not.toHaveBeenCalled(); expect(target).toEqual(original)
})
