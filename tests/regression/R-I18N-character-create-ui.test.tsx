import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { setLang, changeLanguage } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { characterUiTranslator } from '../../src/i18n/character-ui'
import { characterAuthoringTranslator } from '../../src/i18n/character-authoring'
import { masterUITranslator, masterDomainLabels } from '../../src/i18n/master-ui'
import CharacterPanel from '../../src/components/character/CharacterPanel'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { AuthorRecordSaveScopeV1 } from '../../src/components/shared/AuthorRecordSaveScope'
import { CHARACTER_DIMENSIONS } from '../../src/lib/character/character-dimensions'
import { flushPendingEditsV1, resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { useCharacterStore } from '../../src/stores/character'
import { useCodexStore } from '../../src/stores/codex'
import { useCultivationStore } from '../../src/stores/cultivation'
import { useWorldGroupStore } from '../../src/stores/world-group'
import { useChapterStore } from '../../src/stores/chapter'
import { useStoryArcStore } from '../../src/stores/story-arc'
import { useOutlineStore } from '../../src/stores/outline'
import { seedCharacterLanguageFixture } from '../fixtures/i18n/character-language-fixture'
import coreGold from '../fixtures/i18n/core-plan-legacy-v1.json'
import type { AIConfig } from '../../src/lib/types'
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  await db.delete(); await db.open(); resetPendingEditCoordinatorForTestsV1(); resetModelCapacityForTestsV1()
  usePromptStore.setState(usePromptStore.getInitialState()); useCharacterStore.setState(useCharacterStore.getInitialState())
  useCodexStore.setState(useCodexStore.getInitialState()); useCultivationStore.setState(useCultivationStore.getInitialState())
  useWorldGroupStore.setState({ groups: [], activeGroupId: null })
  useChapterStore.setState({ chapters: [] }); useStoryArcStore.setState({ arcs: [] }); useOutlineStore.setState({ nodes: [] })
  useAIConfigStore.setState({ config: structuredClone(coreGold.config) as AIConfig, presets: [], taskRoutes: {} })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); resetPendingEditCoordinatorForTestsV1()
  await db.delete(); setLang('zh-CN'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); window.history.replaceState(null, '', '/')
})
async function settled(check: () => void | Promise<void>) {
  await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); await check() }, { timeout: 5000 })
}
async function click(text: string) {
  const button = [...host.querySelectorAll('button')].find(node => node.textContent?.trim() === text)!
  expect(button, text).toBeTruthy(); await settled(() => expect(button.matches(':disabled')).toBe(false))
  await act(async () => button.click())
}
it.each(SUPPORTED_LOCALES)('%s generates one native request, keeps a live candidate across IME/language switches and adopts through the original owner', async locale => {
  await changeLanguage(locale); const f = await seedCharacterLanguageFixture(), before = await db.characters.get(f.characterId)
  // main.tsx finishes initializing the library before enabling authoring.
  await usePromptStore.getState().init()
  const output = { ...Object.fromEntries(CHARACTER_DIMENSIONS.map(row => [row.key, ''])), name: 'Mara', roleWeight: 'main', moralAxis: 'good', orderAxis: 'neutral', relationships: '', shortDescription: 'An original mapmaker' }
  const next = locale === 'fr' ? 'de' : 'fr', transport = vi.fn(async (_url: unknown, init?: RequestInit) => {
    expect(init?.method).toBe('POST')
    const body = JSON.parse(String(init?.body)), wire = body.messages.map((row: { content: string }) => row.content).join('\n')
    if (locale !== 'zh-CN') expect(wire).not.toMatch(/\p{Script=Han}/u)
    await changeLanguage(next)
    return Response.json({ choices: [{ message: { content: JSON.stringify(output) }, finish_reason: 'stop' }], usage: { prompt_tokens: 200, completion_tokens: 80, total_tokens: 280 } })
  })
  vi.stubGlobal('fetch', transport)
  await act(async () => root.render(<DialogProvider><ToastProvider><AuthorRecordSaveScopeV1.Provider value={f.scope}><CharacterPanel project={f.project}/></AuthorRecordSaveScopeV1.Provider></ToastProvider></DialogProvider>))
  await settled(() => expect(useCharacterStore.getState().characters).toHaveLength(1))
  await click(characterUiTranslator(locale)('aiDesign'))
  await settled(() => expect(host.textContent).toContain(characterUiTranslator(next)('pendingCandidate', { label: masterUITranslator(next)('characterCandidateLabel') })))
  expect(transport).toHaveBeenCalledOnce(); expect(await db.characters.count()).toBe(1)
  await click(masterUITranslator(next)('viewRaw'))
  const aria = masterUITranslator(next)('candidateContentAria', { label: masterDomainLabels(next).character })
  const area = host.querySelector<HTMLTextAreaElement>('textarea[aria-label="' + aria + '"]')!
  await settled(() => expect(area.matches(':disabled')).toBe(false))
  area.focus(); await act(async () => area.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  const revised = JSON.stringify({ ...output, name: 'Author revision e\u0301 😀' }, null, 2)
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, revised)
    area.dispatchEvent(new Event('input', { bubbles: true }))
  })
  area.focus(); area.setSelectionRange(3, 12)
  await act(async () => changeLanguage(locale))
  expect(host.contains(area)).toBe(true); expect(area.value).toBe(revised); expect(document.activeElement).toBe(area)
  expect([area.selectionStart, area.selectionEnd]).toEqual([3, 12]); expect(area.matches(':disabled')).toBe(false)
  for (const key of ['adopt', 'reject'] as const) expect([...host.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent?.trim() === characterAuthoringTranslator(locale)(key))!.disabled).toBe(true)
  expect(await db.characters.get(f.characterId)).toEqual(before); expect(await db.characters.count()).toBe(1)
  await act(async () => area.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  await act(async () => flushPendingEditsV1())
  await click(characterAuthoringTranslator(locale)('adopt'))
  await settled(async () => expect(await db.characters.count()).toBe(2))
  const adopted = (await db.characters.toArray()).find(row => row.id !== f.characterId)!
  expect(adopted).toMatchObject({ name: 'Author revision e\u0301 😀', roleWeight: 'main', moralAxis: 'good', orderAxis: 'neutral' })
  expect(await db.characters.get(f.characterId)).toEqual(before); expect(transport).toHaveBeenCalledOnce()
  // The first DB write precedes terminal verification and the panel's reload.
  // Wait for the actual onAdopted completion before closing the isolated DB.
  await settled(() => expect(host.querySelector('[aria-label="' + characterUiTranslator(locale)('collapseDetails') + '"]')).not.toBeNull())
  await settled(() => expect([...host.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent?.trim() === characterUiTranslator(locale)('aiDesign'))!.disabled).toBe(false))
})
