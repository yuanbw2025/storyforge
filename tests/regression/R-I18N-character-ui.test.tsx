import { usePromptStore } from '../../src/stores/prompt'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { setLang, changeLanguage } from '../../src/i18n'
import { characterAuthoringTranslator, characterDimensionLabel } from '../../src/i18n/character-authoring'
import { captureStructuredOutputRepairV1, structuredOutputRepairTextV1 } from '../../src/i18n/structured-output-repair-source'
import { CHARACTER_DIMENSIONS, type CharacterDimensionKey } from '../../src/lib/character/character-dimensions'
import CharacterSupplementAction from '../../src/components/character/CharacterSupplementAction'
import CharacterLifecycleAction from '../../src/components/character/CharacterLifecycleAction'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { AuthorRecordSaveScopeV1 } from '../../src/components/shared/AuthorRecordSaveScope'
import { useChapterStore } from '../../src/stores/chapter'
import { useOutlineStore } from '../../src/stores/outline'
import { useStoryArcStore } from '../../src/stores/story-arc'
import { useWorldGroupStore } from '../../src/stores/world-group'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import { seedCharacterLanguageFixture } from '../fixtures/i18n/character-language-fixture'
import type { Character } from '../../src/lib/types'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>, posts: string[]
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  await db.delete(); await db.open(); resetPendingEditCoordinatorForTestsV1(); resetModelCapacityForTestsV1(); posts = []
  useChapterStore.setState({ chapters: [] }); useOutlineStore.setState({ nodes: [] }); useStoryArcStore.setState({ arcs: [] })
  useWorldGroupStore.setState({ groups: [], activeGroupId: null })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); resetPendingEditCoordinatorForTestsV1()
  await db.delete(); setLang('zh-CN'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); window.history.replaceState(null, '', '/')
})
async function settled(check: () => void | Promise<void>) {
  await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); await check() })
}
async function click(text: string) {
  const button = [...host.querySelectorAll('button')].find(node => node.textContent?.trim() === text)!
  expect(button, text).toBeTruthy(); await settled(() => expect(button.matches(':disabled')).toBe(false)); await act(async () => button.click())
}
async function edit(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  await settled(() => expect(input.matches(':disabled')).toBe(false))
  await act(async () => {
    Object.getOwnPropertyDescriptor(input instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
async function select(input: HTMLSelectElement, value: string) {
  await settled(() => expect([...input.options].some(option => option.value === value)).toBe(true))
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(input, value); input.dispatchEvent(new Event('change', { bubbles: true })) })
}
function native(locale: LangCode) {
  if (locale === 'zh-CN') return
  const copy = host.cloneNode(true) as HTMLElement
  copy.querySelectorAll('textarea,[data-i18n-original-diagnostic]').forEach(node => node.remove())
  expect(copy.textContent).not.toMatch(/\p{Script=Han}/u)
  for (const node of host.querySelectorAll('[aria-label],[title],[placeholder]')) for (const key of ['aria-label', 'title', 'placeholder']) expect(node.getAttribute(key) ?? '').not.toMatch(/\p{Script=Han}/u)
}
const cases = SUPPORTED_LOCALES.flatMap(locale => ['supplement', 'lifecycle'].map(kind => ({ locale, kind })))
it.each(SUPPORTED_LOCALES)('%s opens a fully populated character without unexpected count parameters and preserves its default all-field selection', async locale => {
  await changeLanguage(locale); const f = await seedCharacterLanguageFixture()
  await db.characters.update(f.characterId, Object.fromEntries(CHARACTER_DIMENSIONS.map(row => [row.key, 'Original ' + row.key])) as Partial<Record<CharacterDimensionKey, string>>)
  const character = (await db.characters.get(f.characterId))!
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('UNEXPECTED_COMPLETE_CHARACTER_NETWORK') }))
  await act(async () => root.render(<DialogProvider><ToastProvider><CharacterSupplementAction project={f.project} character={character} worldGroupId={null}/></ToastProvider></DialogProvider>))
  expect(host.querySelector('button')!.title).toBe(characterAuthoringTranslator(locale)('supplement')); native(locale)
  await act(async () => host.querySelector('button')!.click())
  await settled(() => expect([...host.querySelectorAll('input[type="checkbox"]')].filter(node => (node as HTMLInputElement).checked)).toHaveLength(23))
  native(locale); expect(fetch).not.toHaveBeenCalled()
})
it.each(cases)('$locale $kind uses the actual compact/normal entry, retains an invalid draft and exact diagnostic, switches during IME and confirms only through the original writer', async ({ locale, kind }) => {
  await changeLanguage(locale); const f = await seedCharacterLanguageFixture(), onDone = vi.fn()
  await db.characters.update(f.characterId, Object.fromEntries(CHARACTER_DIMENSIONS.filter(row => !['personality', 'goals'].includes(row.key)).map(row => [row.key, 'Original ' + row.key])) as Partial<Record<CharacterDimensionKey, string>>)
  const character = (await db.characters.get(f.characterId))!, t = characterAuthoringTranslator(locale)
  const content = kind === 'supplement' ? { version: 1, patch: { personality: 'Careful and loyal', goals: 'Protect the harbour' } }
    : { version: 1, characterId: f.characterId, fromStatus: 'active', targetStatus: 'inactive', reason: 'Keeper is unconscious', ending: '', activeChapterRange: 'After the gate closes' }
  vi.stubGlobal('fetch', vi.fn(async (_url: unknown, init?: RequestInit) => {
    if (init?.method !== 'POST') throw Error('UNEXPECTED_CHARACTER_UI_NETWORK')
    posts.push(String(init.body)); return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) }, finish_reason: 'stop' }], usage: { prompt_tokens: 200, completion_tokens: 80, total_tokens: 280 } }), { headers: { 'Content-Type': 'application/json' } })
  }))
  const surface = (compact: boolean) => <DialogProvider><ToastProvider><AuthorRecordSaveScopeV1.Provider value={f.scope}>{
    kind === 'supplement' ? <CharacterSupplementAction project={f.project} character={character} worldGroupId={null} onDone={onDone} compact={compact}/>
      : <CharacterLifecycleAction project={f.project} character={character} worldGroupId={null} onDone={onDone} compact={compact}/>
  }</AuthorRecordSaveScopeV1.Provider></ToastProvider></DialogProvider>
  await act(async () => root.render(surface(false))); native(locale)
  await act(async () => root.render(surface(true))); native(locale)
  const trigger = host.querySelector<HTMLButtonElement>('button')!; expect(trigger.title).not.toBe('')
  await act(async () => trigger.click()); native(locale)
  if (kind === 'supplement') {
    expect([...host.querySelectorAll('input[type="checkbox"]')].filter(node => (node as HTMLInputElement).checked)).toHaveLength(2)
    for (const dimension of CHARACTER_DIMENSIONS) expect(host.textContent).toContain(characterDimensionLabel(locale, dimension.key))
  } else {
    const target = host.querySelector<HTMLSelectElement>('select[aria-label="' + t('targetStatusAria') + '"]')!
    expect(target.value).toBe('inactive')
    await select(host.querySelector<HTMLSelectElement>('select[aria-label="' + t('chapterEvidenceAria') + '"]')!, String(f.chapterId))
    await select(host.querySelector<HTMLSelectElement>('select[aria-label="' + t('arcEvidenceAria') + '"]')!, String(f.storyArcId))
  }
  await click(kind === 'supplement' ? t('generateFields', { count: 2 }) : t('generateCandidate'))
  const aria = kind === 'supplement' ? t('candidateFieldAria', { label: characterDimensionLabel(locale, 'personality') }) : t('reasonAria')
  await settled(() => expect(host.querySelector('textarea[aria-label="' + aria + '"]')).not.toBeNull())
  const area = host.querySelector<HTMLTextAreaElement>('textarea[aria-label="' + aria + '"]')!
  await settled(() => expect(area.matches(':disabled')).toBe(false))
  expect(posts).toHaveLength(1); expect((await db.characters.get(f.characterId))!.personality).toBe('')
  await edit(area, '')
  await settled(() => expect(host.querySelector('[role="alert"]')).not.toBeNull())
  const missingField = (lang: LangCode) => lang === 'zh-CN'
    ? kind === 'supplement' ? '角色补全候选 patch.personality 不能为空。' : 'reason 不能为空。'
    : structuredOutputRepairTextV1(captureStructuredOutputRepairV1(lang), 'missingField', { path: '$' })
  expect(host.querySelector('[role="alert"]')?.textContent).toBe(missingField(locale))
  const diagnostics = [...host.querySelectorAll('[data-i18n-original-diagnostic]')]
  if (kind === 'supplement') {
    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0].getAttribute('data-i18n-original-diagnostic')).toBe('frozen-system-template-name')
    expect(diagnostics[0].textContent).toBe(usePromptStore.getState().getActive('character.dimension', locale).name)
  } else expect(diagnostics).toHaveLength(0)
  const before = { events: await db.agentRunEvents.toArray(), artifacts: await db.agentRunArtifacts.toArray(), character: await db.characters.get(f.characterId) }
  const next = locale === 'fr' ? 'de' : 'fr'
  area.focus(); expect(document.activeElement).toBe(area)
  await act(async () => changeLanguage(next)); native(next)
  expect(host.contains(area)).toBe(true); expect(area.value).toBe(''); expect(document.activeElement).toBe(area)
  expect(host.querySelector('[role="alert"]')?.textContent).toBe(missingField(next))
  expect({ events: await db.agentRunEvents.toArray(), artifacts: await db.agentRunArtifacts.toArray(), character: await db.characters.get(f.characterId) }).toEqual(before)
  await act(async () => area.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  await edit(area, 'Exact author revision e\u0301'); area.focus(); area.setSelectionRange(2, 8)
  await act(async () => changeLanguage(locale)); native(locale)
  expect(host.contains(area)).toBe(true); expect(area.value).toBe('Exact author revision e\u0301')
  expect(document.activeElement).toBe(area); expect([area.selectionStart, area.selectionEnd]).toEqual([2, 8])
  const adoptText = t(kind === 'supplement' ? 'confirmWrite' : 'adopt')
  expect([...host.querySelectorAll('button')].find(button => button.textContent?.trim() === adoptText)!.disabled).toBe(true)
  expect(await db.characters.get(f.characterId)).toEqual(before.character)
  await act(async () => area.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  await click(adoptText)
  await settled(async () => {
    const actual = (await db.characters.get(f.characterId))!
    expect(kind === 'supplement' ? actual.personality : actual.statusReason).toBe('Exact author revision e\u0301')
  })
  const actual: Character = (await db.characters.get(f.characterId))!
  expect(actual.name).toBe(character.name); expect(actual.background).toBe(character.background); expect(actual.ragDocumentId).toBe(character.ragDocumentId)
  if (kind === 'supplement') { expect(actual.goals).toBe('Protect the harbour'); expect(actual.narrativeStatus).toBe('active') }
  else { expect(actual.personality).toBe(''); expect(actual.narrativeStatus).toBe('inactive'); expect(actual.statusEvidenceChapterId).toBe(f.chapterId); expect(actual.statusEvidenceStoryArcId).toBe(f.storyArcId) }
  expect(posts).toHaveLength(1); await settled(() => expect(onDone).toHaveBeenCalledOnce()); native(locale)
})
