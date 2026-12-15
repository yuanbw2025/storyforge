import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import HistoryTextAuthoring, { HistoryTextAIButton } from '../../src/components/history/HistoryTextAuthoring'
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
import { displayHistoryUI as t, historyTextLabel } from '../../src/i18n/history-ui'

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
  if (!element) throw Error('MISSING_REAL_TEXT_BUTTON: ' + label)
  return element
}
const cases = SUPPORTED_LOCALES.flatMap((locale, index) => (['overview', 'eraSystem', 'joint'] as const).map((field, fieldIndex) => ({ locale, field, owner: (index + fieldIndex) % 2 === 0 ? 'world' : 'work' })))
it.each(cases)('$locale/$owner/$field builds native complete UI requirements before saving, retaining author hints and the clicked locale through both barriers', async ({ locale, owner, field }) => {
  const f = await seedCurrentWorkspace('Original button fixture', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
  await changeLanguage(locale)
  const adopted = vi.fn(async () => undefined)
  await act(async () => root.render(<DialogProvider><ToastProvider><HistoryTextAuthoring project={f.project} worldGroupId={null} onAdopted={adopted}>
    <HistoryTextAIButton field="overview" /><HistoryTextAIButton field="eraSystem" />
  </HistoryTextAuthoring></ToastProvider></DialogProvider>))
  if (field === 'joint') await act(async () => button(t(locale, 'openJointDraft')).click())
  else await act(async () => host.querySelector<HTMLButtonElement>(`[aria-label="${t(locale, 'aiField', { label: historyTextLabel(locale, field) })}"]`)!.click())
  await settled(() => expect(host.querySelector('[role=dialog]')?.getAttribute('aria-label')).toBe(t(locale, 'historyAIDialog', { label: historyTextLabel(locale, field) })))
  await settled(() => expect(button(t(locale, 'generateCandidate')).disabled).toBe(false))
  const hint = field === 'joint' ? 'Author 原文 {instruction} $& $$ 👩🏽‍🚀\n  ' : ''
  if (hint) await act(async () => {
    const textarea = host.querySelector('textarea')!
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, hint); textarea.dispatchEvent(new Event('input', { bubbles: true }))
  })
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const flush = vi.spyOn(pending, 'flushPendingEditsV1').mockImplementation(async () => { await gate; return { version: 1, draftFlushersInvoked: 0, writesAwaited: 0 } })
  const plan = vi.spyOn(orchestrator, 'createMasterAgentPlan').mockImplementation(async () => { throw new DOMException('Synthetic bounded planner stop', 'AbortError') })
  await act(async () => button(t(locale, 'generateCandidate')).click())
  expect(flush).toHaveBeenCalledOnce(); expect(plan).not.toHaveBeenCalled()
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  await act(async () => { await changeLanguage(next) })
  await act(async () => release())
  await settled(() => expect(plan).toHaveBeenCalledOnce())
  const input = plan.mock.calls[0][0], label = historyTextLabel(locale, field)
  expect(input.instructionLocale).toBe(locale)
  // The existing outer request boundary trims its descriptive envelope. The
  // pinned instruction remains the exact full hint, including trailing input.
  expect(input.request).toBe(t(locale, 'requestTextDraft', { label, hint }).trim())
  expect(input.pinnedTask!.instruction).toBe(t(locale, 'instructionTextDraft', { label, hint: hint || t(locale, 'textDefaultGuidance') }))
  expect(input.pinnedTask!.historyTextRequest).toEqual({ field, mode: 'expand' })
  expect(input.scope).toEqual(owner === 'world' ? { projectId: f.scope.projectId, worldId: f.scope.worldId } : f.scope)
  expect(input.pinnedTask!.promptExecution?.moduleKey).toBe(field === 'joint' ? 'history.overview-calendar' : field === 'eraSystem' ? 'history.calendar' : 'history.overview')
  if (hint) expect(input.pinnedTask!.instruction).toContain(hint)
  if (locale !== 'zh-CN') {
    expect(hint ? input.request.replace(hint.trimEnd(), 'ORIGINAL_AUTHOR_HINT') : input.request).not.toMatch(/\p{Script=Han}/u)
    expect(hint ? input.pinnedTask!.instruction.replace(hint, 'ORIGINAL_AUTHOR_HINT') : input.pinnedTask!.instruction).not.toMatch(/\p{Script=Han}/u)
  }
  expect(flush.mock.calls.length).toBeGreaterThanOrEqual(2)
  expect(await db.agentRuns.count()).toBe(0); expect(await db.histories.count()).toBe(0); expect(await db.agentConversations.count()).toBe(1); expect(adopted).not.toHaveBeenCalled()
})
