import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import { changeLanguage, setLang } from '../../src/i18n'
import { powerTranslator, powerTargetLabel } from '../../src/i18n/power-authoring'
import { displayLocalSave } from '../../src/i18n/local-save'
import { useWorldviewStore } from '../../src/stores/worldview'
import { useCultivationStore } from '../../src/stores/cultivation'
import { useWorldGroupStore } from '../../src/stores/world-group'
import { AuthorRecordSaveScopeV1 } from '../../src/components/shared/AuthorRecordSaveScope'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { PowerAuthoringWorkspaceV1 } from '../../src/components/worldview/PowerAuthoringControls'
import PowerSystemDetails from '../../src/components/worldview/PowerSystemDetails'
import CultivationSystemsPanel from '../../src/components/worldview/CultivationSystemsPanel'
import { useMasterCopilot } from '../../src/components/agent/useMasterCopilot'
import { flushPendingEditsV1, resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { seedPowerLanguageFixture } from '../fixtures/i18n/power-language-fixture'
import type { Project, WorkspaceScope } from '../../src/lib/types'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>, posts: string[]
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  await db.delete(); await db.open(); resetPendingEditCoordinatorForTestsV1()
  useCultivationStore.setState({ systems: [], loadedScope: null, loadError: null, loading: false })
  useWorldGroupStore.setState({ groups: [], activeGroupId: null }); posts = []
  vi.stubGlobal('fetch', vi.fn(async (_url: unknown, init?: RequestInit) => {
    if (init?.method !== 'POST') throw Error('UNEXPECTED_NETWORK')
    posts.push(String(init.body))
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ version: 1, value: 'Candidate native name' }) }, finish_reason: 'stop' }] }), { headers: { 'Content-Type': 'application/json' } })
  }))
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); resetPendingEditCoordinatorForTestsV1()
  await db.delete(); await act(async () => setLang('zh-CN')); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); window.history.replaceState(null, '', '/')
})
function Surface({ project, scope }: { project: Project; scope: WorkspaceScope }) {
  const copilot = useMasterCopilot({ project, worldGroupId: null })
  return <PowerAuthoringWorkspaceV1 project={project} copilot={copilot} onDone={async () => {
    await useWorldviewStore.getState().loadAll(scope); await useCultivationStore.getState().loadAll(scope)
  }}><PowerSystemDetails project={project}/><CultivationSystemsPanel project={project}/></PowerAuthoringWorkspaceV1>
}
async function mount() {
  const f = await seedPowerLanguageFixture()
  await useWorldviewStore.getState().loadAll(f.scope)
  await act(async () => root.render(<DialogProvider><ToastProvider><AuthorRecordSaveScopeV1.Provider value={f.scope}><Surface project={f.project} scope={f.scope}/></AuthorRecordSaveScopeV1.Provider></ToastProvider></DialogProvider>))
  await settled(() => expect(host.querySelector('[aria-label="' + powerTranslator('zh-CN')('systemsAria') + '"]') ?? host.querySelector('section')).not.toBeNull())
  await settled(() => expect(useCultivationStore.getState().loading).toBe(false))
  return f
}
async function settled(check: () => void | Promise<void>) {
  await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); await check() })
}
async function click(text: string) {
  const button = [...host.querySelectorAll('button')].find(node => node.textContent?.trim() === text)!
  expect(button, text).toBeTruthy()
  await settled(() => expect(button.disabled, text).toBe(false))
  await act(async () => button.click())
}
async function edit(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(input instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
function native(locale: LangCode) {
  if (locale === 'zh-CN') return
  const copy = host.cloneNode(true) as HTMLElement
  copy.querySelectorAll('[data-i18n-original-diagnostic]').forEach(node => node.remove())
  expect(copy.textContent).not.toMatch(/\p{Script=Han}/u)
  for (const node of copy.querySelectorAll('[aria-label],[title],[placeholder]')) for (const key of ['aria-label', 'title', 'placeholder']) expect(node.getAttribute(key) ?? '').not.toMatch(/\p{Script=Han}/u)
}
it.each(SUPPORTED_LOCALES)('%s preserves an actual name draft, IME, selection and original writer while language switches, then adds a stage with stable IDs', async locale => {
  await act(async () => { await changeLanguage(locale) }); const f = await mount(); native(locale)
  const name = [...host.querySelectorAll<HTMLDivElement>('div.cursor-text')].find(node => node.textContent === 'Tidal force')!
  expect(name).toBeTruthy(); await act(async () => name.click())
  const input = host.querySelector<HTMLInputElement>('input[value="Tidal force"]') ?? host.querySelector<HTMLInputElement>('input')!
  await act(async () => input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  await edit(input, 'Draft exact name'); input.focus(); input.setSelectionRange(2, 7)
  const before = { power: await db.powerSystems.toArray(), systems: await db.cultivationSystems.toArray() }, next = locale === 'fr' ? 'de' : 'fr'
  await act(async () => changeLanguage(next))
  expect(host.contains(input)).toBe(true); expect(input.value).toBe('Draft exact name'); expect(document.activeElement).toBe(input)
  expect([input.selectionStart, input.selectionEnd]).toEqual([2, 7])
  expect({ power: await db.powerSystems.toArray(), systems: await db.cultivationSystems.toArray() }).toEqual(before)
  await act(async () => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  await act(async () => { await flushPendingEditsV1() })
  expect((await db.powerSystems.get(f.powerId))!.name).toBe('Draft exact name')
  await click(powerTranslator(next)('addNextStage'))
  await settled(async () => expect(JSON.parse((await db.cultivationSystems.get(f.id))!.stages)).toHaveLength(5))
  const stages = JSON.parse((await db.cultivationSystems.get(f.id))!.stages)
  expect(stages.slice(0, 4)).toEqual(JSON.parse(f.stages))
  expect(stages[4]).toMatchObject({ name: powerTranslator(next)('newStage'), parentStageIds: ['join'] })
  expect(stages[4].id).toMatch(/^stage-/); expect(posts).toHaveLength(0); native(next)
})
it.each(SUPPORTED_LOCALES)('%s uses the actual power AI button, preserves an editable candidate during switching, and writes only after author confirmation', async locale => {
  await act(async () => { await changeLanguage(locale) }); const f = await mount()
  const name = powerTargetLabel(locale, { table: 'powerSystems', recordId: f.powerId, field: 'name' })
  const label = projectCopyTranslator(locale).text('/source_bf732ed73de2e6cc5b10e365', { p0: name })
  const button = host.querySelector<HTMLButtonElement>('[aria-label="' + label + '"]')!
  expect(button).toBeTruthy(); await act(async () => button.click())
  const t = powerTranslator(locale)
  await settled(() => expect([...host.querySelectorAll('button')].find(node => node.textContent === t('generate'))?.disabled).toBe(false))
  await click(t('generate'))
  await settled(() => expect(host.querySelector('textarea[aria-label="' + t('candidateFieldAria') + '"]'), host.querySelector('[role="alert"]')?.textContent).not.toBeNull())
  expect(posts).toHaveLength(1); expect((await db.powerSystems.get(f.powerId))!.name).toBe('Tidal force'); native(locale)
  const area = host.querySelector<HTMLTextAreaElement>('textarea[aria-label="' + t('candidateFieldAria') + '"]')!
  await settled(() => expect(area.disabled).toBe(false))
  await act(async () => area.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  await edit(area, 'Candidate revised name'); area.focus(); area.setSelectionRange(1, 5)
  expect(document.activeElement).toBe(area)
  const next = locale === 'fr' ? 'de' : 'fr', before = { events: await db.agentRunEvents.toArray(), artifacts: await db.agentRunArtifacts.toArray() }
  await act(async () => changeLanguage(next))
  expect({ events: await db.agentRunEvents.toArray(), artifacts: await db.agentRunArtifacts.toArray() }).toEqual(before)
  expect(host.contains(area)).toBe(true); expect(area.value).toBe('Candidate revised name'); expect(document.activeElement).toBe(area)
  expect([area.selectionStart, area.selectionEnd]).toEqual([1, 5])
  expect([...host.querySelectorAll('button')].find(node => node.textContent?.trim() === powerTranslator(next)('adopt'))!.disabled).toBe(true)
  await act(async () => area.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  native(next)
  await click(powerTranslator(next)('adopt'))
  await settled(async () => expect((await db.powerSystems.get(f.powerId))!.name, host.querySelector('[role="alert"]')?.textContent).toBe('Candidate revised name'))
  expect((await db.powerSystems.get(f.powerId))!.rules).toBe('Each use consumes stamina.')
  expect((await db.cultivationSystems.get(f.id))!.stages).toBe(f.stages); expect(posts).toHaveLength(1)
})

it.each(SUPPORTED_LOCALES)('%s retains a failed proof-backed power save, switches the failure display, and explicitly retries the original writer', async locale => {
  await act(async () => { await changeLanguage(locale) }); const f = await mount()
  const name = [...host.querySelectorAll<HTMLDivElement>('div.cursor-text')].find(node => node.textContent === 'Tidal force')!
  await act(async () => name.click())
  const input = host.querySelector<HTMLInputElement>('input')!
  await edit(input, 'Exact retry name')
  const fault = vi.spyOn(db.powerSystems, 'update').mockRejectedValueOnce(Error('合成磁盘故障，原始原因'))
  await act(async () => { await expect(flushPendingEditsV1()).rejects.toThrow() })
  await settled(() => expect(host.querySelector('[data-local-save-status="failed"]')).not.toBeNull())
  expect(input.value).toBe('Exact retry name'); expect((await db.powerSystems.get(f.powerId))!.name).toBe('Tidal force')
  const next = locale === 'fr' ? 'de' : 'fr'
  await act(async () => changeLanguage(next)); native(next)
  expect(host.contains(input)).toBe(true); expect(input.value).toBe('Exact retry name')
  fault.mockRestore()
  await click(displayLocalSave(next, 'retry'))
  await settled(async () => expect((await db.powerSystems.get(f.powerId))!.name).toBe('Exact retry name'))
  expect(posts).toHaveLength(0); expect((await db.cultivationSystems.get(f.id))!.stages).toBe(f.stages)
})
