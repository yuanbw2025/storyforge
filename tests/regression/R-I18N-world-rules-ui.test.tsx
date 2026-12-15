import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { useWorldRulesStore } from '../../src/stores/world-rules'
import { useWorldGroupStore } from '../../src/stores/world-group'
import { seedCurrentWorkspace, addCurrentWorldFixtureV1 } from '../helpers/current-workspace'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import type { HistoricalTimelineEvent, HistoricalKeyword } from '../../src/lib/types/history'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { AuthorRecordSaveScopeV1 } from '../../src/components/shared/AuthorRecordSaveScope'
import WorldRulesPanel from '../../src/components/worldview/WorldRulesPanel'
import { changeLanguage, setLang } from '../../src/i18n'
import { worldRulesUiTranslator } from '../../src/i18n/world-rules-ui'
import { worldRuleTreePresentation, worldRulePrioritiesPresentation, worldRulesDisplayContextTranslator } from '../../src/i18n/world-rules-ui'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { changeLanguage } from '../../src/i18n'
import { WorldSettingsLayoutProvider } from '../../src/components/longform/WorldSettingsLayout'
import { buildWorldRulesManifest } from '../../src/lib/ai/world-rules-manifest'
import { displayLocalSave } from '../../src/i18n/local-save'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const initial = useWorldRulesStore.getState()
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_IN_RULES_UI') }))
  await db.delete(); await db.open(); resetPendingEditCoordinatorForTestsV1()
  useWorldRulesStore.setState({ ...initial, profile: null, loading: false, loadedScope: null, dirty: false, pendingSaves: 0, saveError: '', failureCause: null, failureToken: null, localSaveEvidence: null }, true)
  useWorldGroupStore.setState({ groups: [], activeGroupId: null })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); resetPendingEditCoordinatorForTestsV1()
  expect(fetch).not.toHaveBeenCalled(); await db.delete(); setLang('zh-CN'); window.history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function settled(check: () => void | Promise<void>) {
  await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); await check() })
}
async function fixture() {
  const f = await seedCurrentWorkspace('Original rule workspace')
  await useWorldRulesStore.getState().loadProfile(f.scope, null)
  await useWorldRulesStore.getState().updateGlobalNote('Original global note')
  return f
}
async function mount(f: Awaited<ReturnType<typeof fixture>>, compact = false) {
  await act(async () => root.render(<DialogProvider><AuthorRecordSaveScopeV1.Provider value={f.scope}><WorldSettingsLayoutProvider value={compact ? { tools: null } : null}><WorldRulesPanel project={f.project}/></WorldSettingsLayoutProvider></AuthorRecordSaveScopeV1.Provider></DialogProvider>))
  await settled(() => expect(host.querySelectorAll('textarea').length).toBeGreaterThan(0))
}
async function edit(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(input instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
async function clickLabel(label: string) {
  const button = [...host.querySelectorAll('button')].find(node => node.textContent?.includes(label))!
  expect(button, label).toBeTruthy(); await settled(() => expect(button.disabled).toBe(false)); await act(async () => button.click())
}
function native(locale: LangCode) {
  if (locale === 'zh-CN') return
  const copy = host.cloneNode(true) as HTMLElement
  copy.querySelectorAll('[data-i18n-original-diagnostic]').forEach(node => node.remove())
  expect(copy.textContent).not.toMatch(/\p{Script=Han}/u)
  for (const node of copy.querySelectorAll('[aria-label],[title],[placeholder]')) for (const key of ['aria-label', 'title', 'placeholder']) expect(node.getAttribute(key) ?? '').not.toMatch(/\p{Script=Han}/u)
}
const layouts = SUPPORTED_LOCALES.flatMap(locale => [false, true].map(compact => ({ locale, compact })))
it.each(layouts)('$locale compact=$compact edits both rule fields, preserves an IME draft/focus/selection across a language switch and updates the native preview without changing persisted data', async ({ locale, compact }) => {
  await changeLanguage(locale); const f = await fixture(), store = useWorldRulesStore.getState()
  await store.updateEntry('era.period', 'historicalAnchors', 'Original reference')
  await store.updateEntry('era.period', 'fictionalAdaptations', 'Original adaptation')
  const load = vi.spyOn(useWorldRulesStore.getState(), 'loadProfile')
  await mount(f, compact); native(locale)
  const node = worldRuleTreePresentation(locale)[0].children![0], t = worldRulesUiTranslator(locale)
  await clickLabel(node.label)
  await settled(() => expect(host.querySelectorAll('textarea')).toHaveLength(3))
  for (const hint of node.hints!) expect(host.textContent).toContain(hint)
  await click(t('preview'))
  const reference = host.querySelector<HTMLTextAreaElement>('textarea[placeholder="' + t('referencePlaceholder') + '"]')!
  const fiction = host.querySelector<HTMLTextAreaElement>('textarea[placeholder="' + t('fictionPlaceholder') + '"]')!
  await edit(fiction, 'Revised adaptation')
  await settled(() => expect(useWorldRulesStore.getState().pendingSaves).toBe(0))
  const priorities = worldRulePrioritiesPresentation(locale)
  await clickLabel(priorities.find(row => row.value === 'fictional')!.label)
  await settled(() => expect(useWorldRulesStore.getState().dirty).toBe(false))
  await act(async () => reference.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  await edit(reference, 'Exact uncommitted reference e\u0301')
  reference.focus(); reference.setSelectionRange(2, 7); expect(document.activeElement).toBe(reference)
  const before = await db.worldRulesProfiles.toArray(); load.mockClear()
  const next = locale === 'fr' ? 'de' : 'fr'
  await act(async () => changeLanguage(next))
  expect(host.contains(reference)).toBe(true); expect(reference.value).toBe('Exact uncommitted reference e\u0301')
  expect(document.activeElement).toBe(reference); expect([reference.selectionStart, reference.selectionEnd]).toEqual([2, 7])
  expect(await db.worldRulesProfiles.toArray()).toEqual(before); expect(load).not.toHaveBeenCalled()
  native(next)
  expect(host.querySelector('pre')!.textContent).toBe(buildWorldRulesManifest(useWorldRulesStore.getState().profile, { translator: worldRulesDisplayContextTranslator(next) }))
  await act(async () => reference.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  await settled(async () => expect((await db.worldRulesProfiles.get(before[0].id!))!.entries['era.period']).toEqual({ historicalAnchors: 'Exact uncommitted reference e\u0301', fictionalAdaptations: 'Revised adaptation', priority: 'fictional' }))
  expect(useWorldRulesStore.getState().loadedScope).toEqual(f.scope)
  expect(host.querySelector('pre')!.textContent).toContain('Exact uncommitted reference e\u0301')
})
it.each(SUPPORTED_LOCALES)('%s blocks custom category IME confirmation, retains author labels/hints and translates an already-open destructive dialog', async locale => {
  await changeLanguage(locale); const f = await fixture(); await mount(f)
  const t = worldRulesUiTranslator(locale), before = await db.worldRulesProfiles.toArray()
  await click(t('addCategory'))
  const input = host.querySelector<HTMLInputElement>('input[placeholder="' + t('newCategoryPlaceholder') + '"]')!
  await act(async () => input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  await edit(input, 'Author category'); input.focus(); input.setSelectionRange(1, 4)
  const next = locale === 'fr' ? 'de' : 'fr', nt = worldRulesUiTranslator(next)
  await act(async () => changeLanguage(next))
  expect(host.contains(input)).toBe(true); expect(input.value).toBe('Author category'); expect(document.activeElement).toBe(input)
  expect([input.selectionStart, input.selectionEnd]).toEqual([1, 4])
  expect(host.querySelector<HTMLButtonElement>('[aria-label="' + nt('confirmAddCategory') + '"]')!.disabled).toBe(true)
  await act(async () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, isComposing: true, bubbles: true })))
  expect(await db.worldRulesProfiles.toArray()).toEqual(before)
  await act(async () => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  const confirm = host.querySelector<HTMLButtonElement>('[aria-label="' + nt('confirmAddCategory') + '"]')!
  await settled(() => expect(confirm.disabled).toBe(false)); await act(async () => confirm.click())
  await settled(() => expect(useWorldRulesStore.getState().profile!.customNodes).toHaveLength(1))
  const id = useWorldRulesStore.getState().profile!.customNodes[0].id
  await act(async () => { await useWorldRulesStore.getState().updateCustomNode(id, { label: '作者自定义分类', hints: ['作者原文提示'] }) })
  await clickLabel('作者自定义分类'); await clickLabel(nt('overview'))
  await settled(() => expect(host.textContent).toContain('作者原文提示'))
  await click(nt('deleteNode'))
  await settled(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull())
  await act(async () => changeLanguage(locale))
  const dialog = document.querySelector('[role="dialog"]')!
  expect(dialog.textContent).toContain(t('deleteNodeTitle', { label: '🔖 作者自定义分类' }))
  expect(dialog.textContent).toContain(t('irreversible'))
  expect(useWorldRulesStore.getState().profile!.customNodes[0]).toMatchObject({ id, label: '作者自定义分类', hints: ['作者原文提示'] })
  const cancel = [...dialog.querySelectorAll('button')].find(button => button.textContent?.trim() !== t('delete'))!
  await act(async () => cancel.click())
  expect((await db.worldRulesProfiles.toArray())[0].customNodes).toHaveLength(1)
})
it.each(SUPPORTED_LOCALES)('%s retains a native failed save and exact diagnostic, exports the original draft and retries its original writer after switching', async locale => {
  await changeLanguage(locale); const f = await fixture(); await mount(f)
  const t = worldRulesUiTranslator(locale), note = host.querySelector<HTMLTextAreaElement>('textarea[placeholder="' + t('notePlaceholder') + '"]')!
  const before = await db.worldRulesProfiles.toArray()
  const fault = vi.spyOn(db.worldRulesProfiles, 'update').mockRejectedValueOnce(Error('合成原始磁盘错误'))
  await edit(note, 'Retained exact author draft')
  await settled(() => expect(useWorldRulesStore.getState().saveError).not.toBe(''))
  expect(await db.worldRulesProfiles.toArray()).toEqual(before)
  const next = locale === 'fr' ? 'de' : 'fr', nt = worldRulesUiTranslator(next)
  await act(async () => changeLanguage(next)); native(next)
  expect(note.value).toBe('Retained exact author draft')
  expect(host.querySelector('[data-i18n-original-diagnostic]')?.textContent).toContain('合成原始磁盘错误')
  expect(host.querySelector('details')?.open).toBe(false)
  const expected = { format: 'storyforge-world-rules-draft-v1', scope: f.scope, profile: useWorldRulesStore.getState().profile }
  const blobs: Blob[] = []
  vi.spyOn(URL, 'createObjectURL').mockImplementation(blob => { blobs.push(blob as Blob); return 'blob:rules-test' })
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
  await click(nt('exportDraft'))
  expect(download).toHaveBeenCalledOnce(); expect(JSON.parse(await blobs[0].text())).toEqual(expected)
  fault.mockRestore()
  await click(nt('retrySave'))
  await settled(async () => expect((await db.worldRulesProfiles.get(before[0].id!))!.globalNote).toBe('Retained exact author draft'))
  expect(useWorldRulesStore.getState().loadedScope).toEqual(f.scope)
  expect(useWorldRulesStore.getState().failureCause).toBeNull()
  await settled(() => expect(host.textContent).toContain(displayLocalSave(next, 'saved')))
})
async function click(text: string) {
  const button = [...host.querySelectorAll('button')].find(node => node.textContent?.trim() === text)!
  expect(button, text).toBeTruthy(); await settled(() => expect(button.disabled).toBe(false)); await act(async () => button.click())
}
it('excludes history owned by another World and shares the registered reader’s order for unplaced dates without inventing chronology', async () => {
  await changeLanguage('en'); const f = await fixture(), other = await addCurrentWorldFixtureV1({ projectId: f.scope.projectId, name: 'Other World' })
  await db.historicalTimelineEvents.add(stampNewRecord<HistoricalTimelineEvent>({ ...f.scope, worldId: other.id! }, 'historicalTimelineEvents', {
    projectId: f.scope.projectId, era: 'custom', worldGroupId: null, date: 'FOREIGN_DATE', title: 'FOREIGN_HISTORY_TITLE', year: 1, description: 'FOREIGN_HISTORY_DESCRIPTION', isHistorical: true, createdAt: 1, updatedAt: 1,
  }, { owner: 'world' }))
  await db.historicalTimelineEvents.add(stampNewRecord<HistoricalTimelineEvent>(f.scope, 'historicalTimelineEvents', {
    projectId: f.scope.projectId, era: 'custom', worldGroupId: null, date: 'OWN_DATE', title: 'OWN_HISTORY_TITLE', year: 2, description: 'Original local event', isHistorical: true, createdAt: 1, updatedAt: 1,
  }, { owner: 'world' }))
  await db.historicalTimelineEvents.add(stampNewRecord<HistoricalTimelineEvent>(f.scope, 'historicalTimelineEvents', {
    projectId: f.scope.projectId, era: 'custom', worldGroupId: null, date: 'Relative author date', title: 'UNPLACED_HISTORY_TITLE', year: null, description: 'Unplaced original local event', isHistorical: true, createdAt: 1, updatedAt: 1,
  }, { owner: 'world' }))
  for (const [scope, keyword] of [[f.scope, 'OWN_HISTORY_KEYWORD'], [{ ...f.scope, worldId: other.id! }, 'FOREIGN_HISTORY_KEYWORD']] as const) {
    await db.historicalKeywords.add(stampNewRecord<HistoricalKeyword>(scope, 'historicalKeywords', {
      projectId: f.scope.projectId, era: 'custom', worldGroupId: null, keyword, category: 'technology', description: 'Original author keyword', createdAt: 1, updatedAt: 1,
    }, { owner: 'world' }))
  }
  await mount(f); await click(worldRulesUiTranslator('en')('preview'))
  await settled(() => expect(host.querySelector('pre')?.textContent).toContain('OWN_HISTORY_TITLE'))
  expect(host.querySelector('pre')!.textContent).not.toContain('FOREIGN_HISTORY')
  expect(host.querySelector('pre')!.textContent).toContain('OWN_HISTORY_KEYWORD')
  expect(host.querySelector('pre')!.textContent!.indexOf('OWN_HISTORY_TITLE')).toBeLessThan(host.querySelector('pre')!.textContent!.indexOf('UNPLACED_HISTORY_TITLE'))
})
