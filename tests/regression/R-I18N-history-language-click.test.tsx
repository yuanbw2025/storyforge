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
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); controller = null
  expect(fetch).not.toHaveBeenCalled(); resetCandidateDraftCoordinatorForTestsV1()
  setLang('zh-CN'); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); db.close()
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
