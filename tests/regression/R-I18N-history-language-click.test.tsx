import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useMasterCopilot, type MasterCopilotController } from '../../src/components/agent/useMasterCopilot'
import * as orchestrator from '../../src/lib/agent/orchestrator'
import * as pendingEdits from '../../src/lib/authoring/pending-edit-coordinator'
import { resetCandidateDraftCoordinatorForTestsV1 } from '../../src/lib/agent/candidate-draft-coordinator'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import type { Project } from '../../src/lib/types'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { usePromptStore } from '../../src/stores/prompt'
import { parsePromptExecutionOptionsV1 } from '../../src/lib/agent/prompt-execution'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import historyGold from '../fixtures/i18n/history-generation-legacy-v1.json'

prepareLanguageSwitches()

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let project: Project, controller: MasterCopilotController | null = null
let root: ReturnType<typeof createRoot>, host: HTMLDivElement
function Harness() { controller = useMasterCopilot({ project, worldGroupId: null, historyAuthoring: true }); return null }
async function ready(predicate: (value: MasterCopilotController) => boolean) {
  for (let attempt = 0; attempt < 100; attempt++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
    if (controller && predicate(controller)) return controller
  }
  throw Error('SYNTHETIC_HISTORY_CONTROLLER_NOT_READY')
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_MODEL_OR_NETWORK_IN_CLICK_TEST') }))
  resetCandidateDraftCoordinatorForTestsV1(); await db.delete(); await db.open()
  usePromptStore.setState({ templates: [], loaded: false })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); controller = null
  expect(fetch).not.toHaveBeenCalled(); resetCandidateDraftCoordinatorForTestsV1()
  setLang('zh-CN'); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); db.close()
  usePromptStore.setState({ templates: [], loaded: false })
})
it.each(SUPPORTED_LOCALES)('%s accepts the host language captured before an inspiration material-save barrier', async locale => {
  const fixture = await seedCurrentWorkspace('Original author inspiration', { purpose: 'independent-work' })
  project = (await db.projects.get(fixture.scope.projectId))!
  await act(async () => root.render(createElement(Harness)))
  const current = await ready(value => !value.loading && !value.busy)
  const createPlan = vi.spyOn(orchestrator, 'createMasterAgentPlan').mockImplementation(async () => { throw new DOMException('Synthetic planner boundary', 'AbortError') })
  setLang(locale === 'fr' ? 'es' : 'fr')
  await act(async () => {
    await current.submitTargetedRequest('inspirationMode=single\nOriginal author 原文', {
      agentId: 'inspiration', skillId: 'inspiration.reverse', instruction: 'inspirationMode=single\nOriginal author 原文',
      inspirationFragmentIds: ['retained-author-fragment'],
    }, locale)
  })
  expect(createPlan).toHaveBeenCalledOnce()
  expect(createPlan.mock.calls[0][0].instructionLocale).toBe(locale)
  expect(createPlan.mock.calls[0][0].pinnedTask?.inspirationFragmentIds).toEqual(['retained-author-fragment'])
  expect(await db.agentRuns.count()).toBe(0)
})
it.each(SUPPORTED_LOCALES.flatMap(locale => ['world', 'work'].map(owner => ({ locale, owner }))))('$locale/$owner captures the click language and task before pending edits flush, without restarting the mounted conversation', async ({ locale, owner }) => {
  const f = await seedCurrentWorkspace('Original author workspace', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
  project = (await db.projects.get(f.scope.projectId))!
  await act(async () => root.render(createElement(Harness)))
  const current = await ready(value => !value.loading && !value.busy)
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const flush = vi.spyOn(pendingEdits, 'flushPendingEditsV1').mockImplementation(async () => {
    await gate
    return { version: 1, draftFlushersInvoked: 0, writesAwaited: 0 }
  })
  const createPlan = vi.spyOn(orchestrator, 'createMasterAgentPlan').mockImplementation(async () => { throw new DOMException('Synthetic planner boundary', 'AbortError') })
  const options = { pinnedTask: { agentId: 'world-origin' as const, skillId: 'world-origin.history-text' as const, instruction: 'Original author instruction 原文', historyTextRequest: { field: 'overview' as const, mode: 'expand' as const } } }
  let pending!: Promise<void>
  setLang(locale)
  await act(async () => { pending = current.submitRequest('Original author request 原文', options); await Promise.resolve() })
  expect(flush).toHaveBeenCalledTimes(1); expect(createPlan).not.toHaveBeenCalled()
  options.pinnedTask.instruction = 'MUTATED_TASK'
  setLang(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6])
  await act(async () => { release(); await pending })
  expect(createPlan).toHaveBeenCalledTimes(1)
  const input = createPlan.mock.calls[0][0]
  expect(input.instructionLocale).toBe(locale)
  expect(input.pinnedTask!.instruction).toBe('Original author instruction 原文')
  expect(input.request).toBe('Original author request 原文')
  expect(input.scope).toEqual(owner === 'world' ? { projectId: f.scope.projectId, worldId: f.scope.worldId } : f.scope)
  expect(await db.agentConversations.count()).toBe(1)
  expect(await db.agentRuns.count()).toBe(0)
  expect(await db.histories.count()).toBe(0)
})

it.each(SUPPORTED_LOCALES.flatMap(locale => ['world', 'work'].map(owner => ({ locale, owner }))))('$locale/$owner preserves the prepared click through an outer save barrier and the original inner save barrier', async ({ locale, owner }) => {
  const f = await seedCurrentWorkspace('Original author workspace', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
  project = (await db.projects.get(f.scope.projectId))!
  await act(async () => root.render(createElement(Harness)))
  const current = await ready(value => !value.loading && !value.busy)
  let releaseOuter!: () => void, releaseInner!: () => void, enteredInner!: () => void
  const outer = new Promise<void>(resolve => { releaseOuter = resolve }), inner = new Promise<void>(resolve => { releaseInner = resolve }), entered = new Promise<void>(resolve => { enteredInner = resolve })
  const flush = vi.spyOn(pendingEdits, 'flushPendingEditsV1').mockImplementation(async () => {
    enteredInner(); await inner
    return { version: 1, draftFlushersInvoked: 0, writesAwaited: 0 }
  })
  const createPlan = vi.spyOn(orchestrator, 'createMasterAgentPlan').mockImplementation(async () => { throw new DOMException('Synthetic planner boundary', 'AbortError') })
  const task: orchestrator.PinnedMasterAgentTaskV1 = { agentId: 'world-origin', skillId: 'world-origin.history-text', instruction: 'Original author instruction 原文', historyTextRequest: { field: 'overview', mode: 'expand' } }
  setLang(locale)
  const prepared = current.prepareTargetedRequest('Original author request 原文', task)
  expect(flush).not.toHaveBeenCalled(); expect(createPlan).not.toHaveBeenCalled()
  const originalEvents = await db.agentEvents.toArray()
  task.instruction = 'MUTATED_BEFORE_OUTER_SAVE'
  setLang(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6])
  let pending!: Promise<void>
  await act(async () => { pending = (async () => { await outer; await prepared() })(); releaseOuter(); await entered })
  expect(flush).toHaveBeenCalledTimes(1); expect(createPlan).not.toHaveBeenCalled()
  expect(await db.agentEvents.toArray()).toEqual(originalEvents)
  setLang(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 2) % 6])
  await act(async () => { releaseInner(); await pending })
  expect(createPlan).toHaveBeenCalledTimes(1)
  const captured = createPlan.mock.calls[0][0]
  expect(captured.instructionLocale).toBe(locale)
  expect(captured.pinnedTask!.instruction).toBe('Original author instruction 原文')
  expect(captured.pinnedTask!.historyTextRequest).toEqual({ field: 'overview', mode: 'expand' })
  expect(captured.scope).toEqual(owner === 'world' ? { projectId: f.scope.projectId, worldId: f.scope.worldId } : f.scope)
  expect(await db.agentConversations.count()).toBe(1)
  expect(await db.agentRuns.count()).toBe(0)
})

it.each(SUPPORTED_LOCALES)('%s freezes the visible template, overrides and parameters before an outer save barrier can change the active template', async locale => {
  const f = await seedCurrentWorkspace('Original author workspace')
  project = (await db.projects.get(f.scope.projectId))!
  await act(async () => root.render(createElement(Harness)))
  const current = await ready(value => !value.loading && !value.busy)
  const row = historyGold.rows.find(row => row.selected && row.moduleKey === 'history.overview')!
  if (!('promptExecution' in row.input)) throw Error('SELECTED_FIXTURE_REQUIRED')
  const template = parsePromptExecutionOptionsV1(row.input.promptExecution).template
  const a = { ...template, id: 444441, scope: 'user' as const, isActive: true, name: 'Original author template A 原文', systemPrompt: 'Original system A 原文' }
  const b = { ...a, id: 444442, isActive: false, name: 'Original author template B 原文', systemPrompt: 'Original system B 原文' }
  usePromptStore.setState({ templates: [a, b], loaded: true })
  const createPlan = vi.spyOn(orchestrator, 'createMasterAgentPlan').mockImplementation(async () => { throw new DOMException('Synthetic planner boundary', 'AbortError') })
  const task: orchestrator.PinnedMasterAgentTaskV1 = { agentId: 'world-origin', skillId: 'world-origin.history-text', instruction: 'Original instruction 原文', historyTextRequest: { field: 'overview', mode: 'expand' }, promptExecution: { version: 1, moduleKey: 'history.overview', parameterValues: {}, systemOverride: 'Original override 原文 {instruction} $& $$' } }
  setLang(locale)
  const prepared = current.prepareTargetedRequest('Original request 原文', task)
  expect(createPlan).not.toHaveBeenCalled()
  usePromptStore.setState({ templates: [{ ...a, isActive: false }, { ...b, isActive: true }] })
  task.promptExecution!.systemOverride = 'MUTATED_OVERRIDE'
  task.promptExecution!.parameterValues!.injectedAfterClick = true
  setLang(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6])
  await act(async () => { await prepared() })
  expect(createPlan).toHaveBeenCalledTimes(1)
  const input = createPlan.mock.calls[0][0], prompt = input.pinnedTask!.promptExecution!
  expect(input.instructionLocale).toBe(locale)
  expect(prompt.parameterValues).toEqual({})
  expect(prompt.systemOverride).toBe('Original override 原文 {instruction} $& $$')
  expect(prompt.selection!.template.id).toBe(a.id)
  expect(prompt.selection!.template.name).toBe(a.name)
  expect(prompt.selection!.template.systemPrompt).toBe(a.systemPrompt)
  expect(prompt.selection!.templateHash).toBe(await hashCanonicalValue(prompt.selection!.template))
  expect(await db.agentRuns.count()).toBe(0)
})
