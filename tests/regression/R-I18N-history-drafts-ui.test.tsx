import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import HistoryKeywordDrafts from '../../src/components/history/HistoryKeywordDrafts'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { createHistoryKeywordDraftV1, readHistoryKeywordDraftsV1, saveHistoryKeywordDraftsV1 } from '../../src/lib/history/keyword-drafts'
import * as draftsService from '../../src/lib/history/keyword-drafts'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { usePromptStore } from '../../src/stores/prompt'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { resetCandidateDraftCoordinatorForTestsV1 } from '../../src/lib/agent/candidate-draft-coordinator'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayHistoryUI as t, historyCategoryOptions, historyEraLabel } from '../../src/i18n/history-ui'

// Real mounted draft editor, all child widgets/controllers, isolated DB and
// original draft services. No generation or formal adoption is requested.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('DRAFT_CHECK_FORBIDS_NETWORK_AND_MODEL') }))
  resetPendingEditCoordinatorForTestsV1(); resetCandidateDraftCoordinatorForTestsV1(); await db.delete(); await db.open()
  const templates = SYSTEM_PROMPT_SEEDS.filter(row => row.moduleKey.startsWith('history.')).map((row, index) => ({ ...structuredClone(row), id: index + 1, createdAt: 1, updatedAt: 1 }))
  await db.promptTemplates.bulkAdd(templates); usePromptStore.setState({ templates, loaded: true, initializationIssue: null })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled()
  resetPendingEditCoordinatorForTestsV1(); resetCandidateDraftCoordinatorForTestsV1(); db.close(); setLang('zh-CN')
  usePromptStore.setState({ templates: [], loaded: false }); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function settled(check: () => void) { await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); check() }) }
function button(label: string) {
  const element = [...host.querySelectorAll('button')].find(node => node.textContent?.trim() === label)
  if (!element) throw Error('MISSING_DRAFT_BUTTON: ' + label)
  return element
}
it.each(SUPPORTED_LOCALES.flatMap(locale => (['world', 'work'] as const).map(owner => ({ locale, owner }))))('$locale/$owner preserves draft identity, active composition, exact saved text and reversible deletion through language changes', async ({ locale, owner }) => {
  const f = await seedCurrentWorkspace('Original author draft workspace', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
  const scope = owner === 'world' ? { projectId: f.scope.projectId, worldId: f.scope.worldId } : f.scope, origin = { scope, worldGroupId: null }
  const draft = { ...createHistoryKeywordDraftV1('Original 作者关键词 $&'), era: 'sui-tang', category: 'culture' as const, description: 'Original 正文 {instruction}\n👩🏽‍🚀', conceptNote: 'Original 方向', customTimeRange: 'Original 时间', location: 'Original 地点', aiBrainstorm: 'Original 灵感' }
  await saveHistoryKeywordDraftsV1({ ...origin, expectedRevision: null, value: { version: 1, drafts: [draft] } })
  await changeLanguage(locale)
  const close = vi.fn(), open = vi.fn(), created = vi.fn(async () => undefined)
  await act(async () => root.render(<DialogProvider><ToastProvider><HistoryKeywordDrafts project={f.project} worldGroupId={null} keywords={[]} onCreated={created} onOpen={open} onClose={close}/></ToastProvider></DialogProvider>))
  await settled(() => expect(host.querySelector(`[aria-label="${t(locale, 'draftKeywordNameAria')}"]`)).toBeTruthy())
  const dialog = host.querySelector<HTMLElement>('[role=dialog]')!
  expect(dialog.getAttribute('aria-label')).toBe(t(locale, 'keywordDrafts'))
  expect([...dialog.querySelector<HTMLSelectElement>(`[aria-label="${t(locale, 'draftCategoryAria')}"]`)!.options].map(node => [node.value, node.textContent])).toEqual(historyCategoryOptions(locale))
  const fields = { draftKeywordNameAria: draft.keyword, draftTimeRangeAria: draft.customTimeRange, draftLocationAria: draft.location, draftContentAria: draft.description, draftDirectionAria: draft.conceptNote, draftBrainstormAria: draft.aiBrainstorm }
  for (const [key, expected] of Object.entries(fields)) expect(dialog.querySelector<HTMLInputElement>(`[aria-label="${t(locale, key as keyof typeof fields)}"]`)!.value).toBe(expected)
  expect(dialog.querySelector<HTMLInputElement>(`[aria-label="${t(locale, 'draftEraAria')}"]`)!.value).toBe(historyEraLabel(locale, draft.era))
  if (locale !== 'zh-CN') {
    const clone = dialog.cloneNode(true) as HTMLElement
    const authorButton = [...clone.querySelectorAll('button')].find(node => node.textContent === draft.keyword)!
    expect(authorButton).toBeTruthy(); authorButton.replaceChildren()
    const checkbox = clone.querySelector(`[aria-label="${t(locale, 'selectDraftAria', { index: '1', keyword: draft.keyword })}"]`)!
    expect(checkbox).toBeTruthy(); checkbox.removeAttribute('aria-label')
    for (const [key, expected] of Object.entries(fields)) {
      const control = clone.querySelector<HTMLInputElement>(`[aria-label="${t(locale, key as keyof typeof fields)}"]`)!
      expect(control.value).toBe(expected); control.remove()
    }
    expect(clone.textContent).not.toMatch(/\p{Script=Han}/u)
    for (const node of clone.querySelectorAll('[aria-label],[title],[placeholder]')) expect(['aria-label', 'title', 'placeholder'].map(key => node.getAttribute(key) ?? '').join('')).not.toMatch(/\p{Script=Han}/u)
  }
  const textarea = dialog.querySelector<HTMLTextAreaElement>(`[aria-label="${t(locale, 'draftContentAria')}"]`)!, text = draft.description + '\nUnsaved 未保存 e\u0301'
  await act(async () => {
    textarea.focus(); textarea.setSelectionRange(3, 7); textarea.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, text); textarea.dispatchEvent(new Event('input', { bubbles: true }))
    textarea.setSelectionRange(3, 7)
  })
  // The save guard is raised by the actual editor during composition.
  await act(async () => button(t(locale, 'saveDrafts')).click())
  await settled(() => expect(dialog.querySelector('[role=alert] p')?.textContent).toBe(t(locale, 'errorDraftComposingSave')))
  expect((await readHistoryKeywordDraftsV1(origin)).value.drafts).toEqual([draft])
  const events = await db.agentEvents.toArray(), inputs = [...dialog.querySelectorAll('input,textarea,select')]
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6]
  await act(async () => { await changeLanguage(next) })
  expect([...dialog.querySelectorAll('input,textarea,select')]).toEqual(inputs); expect(document.activeElement).toBe(textarea); expect(textarea.value).toBe(text); expect([textarea.selectionStart, textarea.selectionEnd]).toEqual([3, 7])
  expect(dialog.querySelector('[role=alert] p')!.textContent).toBe(t(next, 'errorDraftComposingSave')); expect(await db.agentEvents.toArray()).toEqual(events)
  await act(async () => textarea.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  await act(async () => button(t(next, 'saveDrafts')).click())
  await settled(() => expect([...dialog.querySelectorAll('[role=status]')].some(node => node.textContent === t(next, 'draftsSavedLocally'))).toBe(true))
  const saved = await readHistoryKeywordDraftsV1(origin)
  expect(saved.value.drafts).toEqual([{ ...draft, description: text }]); expect(saved.revision).not.toBeNull()
  await act(async () => button(t(next, 'deleteDraft')).click())
  expect(dialog.querySelector('summary')?.textContent).not.toBe('')
  expect(button(t(next, 'undoDraftDelete'))).toBeTruthy()
  await act(async () => button(t(next, 'undoDraftDelete')).click())
  expect(dialog.querySelector<HTMLTextAreaElement>(`[aria-label="${t(next, 'draftContentAria')}"]`)!.value).toBe(text)
  // Deletion and undo affect only the in-memory draft until explicit saving.
  expect(await readHistoryKeywordDraftsV1(origin)).toEqual(saved)
  const unsaved = text + '\nReload decision 未保存', editor = dialog.querySelector<HTMLTextAreaElement>(`[aria-label="${t(next, 'draftContentAria')}"]`)!
  await act(async () => {
    editor.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(editor, unsaved); editor.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => button(t(next, 'saveDrafts')).click())
  await settled(() => expect(dialog.querySelector('[role=alert] p')?.textContent).toBe(t(next, 'errorDraftComposingSave')))
  await act(async () => editor.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  // Completing composition can legitimately update the edit buffer and clear
  // its old guard. Exercise reread with a separate controlled save rejection.
  const diagnostic = new Error('Original 本机保存异常 $&')
  vi.spyOn(draftsService, 'saveHistoryKeywordDraftsV1').mockRejectedValueOnce(diagnostic)
  await act(async () => button(t(next, 'saveDrafts')).click())
  await settled(() => expect(dialog.querySelector('[data-i18n-original-diagnostic=history]')?.textContent).toBe(diagnostic.message))
  await act(async () => button(t(next, 'reloadSavedDrafts')).click())
  await settled(() => expect(host.querySelector('#storyforge-dialog-title')?.textContent).toBe(t(next, 'reloadDraftTitle')))
  const third = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 2) % 6]
  await act(async () => { await changeLanguage(third) })
  expect(host.querySelector('#storyforge-dialog-title')!.textContent).toBe(t(third, 'reloadDraftTitle'))
  expect(host.textContent).toContain(t(third, 'reloadDraftHelp')); expect(editor.value).toBe(unsaved); expect(await readHistoryKeywordDraftsV1(origin)).toEqual(saved)
  await act(async () => button(t(third, 'discardAndReloadDrafts')).click())
  await settled(() => expect(host.querySelector('#storyforge-dialog-title')).toBeNull())
  await settled(() => expect(dialog.querySelector<HTMLTextAreaElement>(`[aria-label="${t(third, 'draftContentAria')}"]`)!.value).toBe(text))
  expect(await readHistoryKeywordDraftsV1(origin)).toEqual(saved)
  expect(await db.historicalKeywords.count()).toBe(0); expect(await db.agentRuns.count()).toBe(0); expect(created).not.toHaveBeenCalled(); expect(open).not.toHaveBeenCalled(); expect(close).not.toHaveBeenCalled()
})
