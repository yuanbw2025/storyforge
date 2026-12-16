import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { setLang, changeLanguage } from '../../src/i18n'
import { characterUiTranslator, characterRoleLabel, characterAlignmentLabel } from '../../src/i18n/character-ui'
import { characterAuthoringTranslator, characterDimensionLabel } from '../../src/i18n/character-authoring'
import { useCharacterStore } from '../../src/stores/character'
import { useCodexStore } from '../../src/stores/codex'
import { useCultivationStore } from '../../src/stores/cultivation'
import { useWorldGroupStore } from '../../src/stores/world-group'
import { AuthorRecordSaveScopeV1 } from '../../src/components/shared/AuthorRecordSaveScope'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { flushPendingEditsV1, resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { seedCharacterLanguageFixture } from '../fixtures/i18n/character-language-fixture'
import legacy from '../fixtures/i18n/character-panel-request-v1.json'
import type { StateCard, Character } from '../../src/lib/types'
import type { PinnedMasterAgentTaskV1 } from '../../src/lib/agent/orchestrator'

const mocks = vi.hoisted(() => ({ submit: vi.fn(async (_request: string, _task: PinnedMasterAgentTaskV1, _locale: LangCode) => undefined) }))
// UI contract test: the real store/DB/save owners remain active. The already
// covered durable model transport is replaced only at the copilot boundary.
vi.mock('../../src/components/agent/useMasterCopilot', () => ({ useMasterCopilot: () => ({
  loading: false, busy: false, error: null, pendingCandidates: [], submitTargetedRequest: mocks.submit,
}) }))
vi.mock('../../src/components/shared/PromptRunPanel', () => ({ default: () => null }))
import CharacterPanel from '../../src/components/character/CharacterPanel'
import CharacterMinorPanel from '../../src/components/character/CharacterMinorPanel'
import CharacterNPCPanel from '../../src/components/character/CharacterNPCPanel'
import CharacterExtraPanel from '../../src/components/character/CharacterExtraPanel'
import CharacterStatusPanel from '../../src/components/character/CharacterStatusPanel'
import CharacterWorldAffiliations from '../../src/components/character/CharacterWorldAffiliations'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  await db.delete(); await db.open(); resetPendingEditCoordinatorForTestsV1()
  useCharacterStore.setState(useCharacterStore.getInitialState())
  useCodexStore.setState(useCodexStore.getInitialState())
  useCultivationStore.setState(useCultivationStore.getInitialState())
  useWorldGroupStore.setState({ groups: [], activeGroupId: null }); mocks.submit.mockClear()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); resetPendingEditCoordinatorForTestsV1()
  await db.delete(); setLang('zh-CN'); vi.restoreAllMocks(); vi.unstubAllEnvs(); window.history.replaceState(null, '', '/')
})
async function settled(check: () => void | Promise<void>) {
  await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); await check() })
}
async function click(text: string, attribute?: 'title') {
  const button = [...host.querySelectorAll('button')].find(node => attribute ? node.getAttribute(attribute) === text : node.textContent?.trim() === text)!
  expect(button, text).toBeTruthy(); await settled(() => expect(button.matches(':disabled')).toBe(false))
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
  copy.querySelectorAll('textarea,[data-i18n-original-diagnostic]').forEach(node => node.remove())
  expect(copy.textContent).not.toMatch(/\p{Script=Han}/u)
  for (const node of host.querySelectorAll('[aria-label],[title],[placeholder]'))
    for (const key of ['aria-label', 'title', 'placeholder']) expect(node.getAttribute(key) ?? '').not.toMatch(/\p{Script=Han}/u)
}
const pages = SUPPORTED_LOCALES.flatMap(locale => ['main', 'secondary', 'npc', 'extra'].map(page => ({ locale, page })))
it.each(pages)('$locale $page preserves the actual field node, IME draft, owner and receipt while changing language', async ({ locale, page }) => {
  await changeLanguage(locale); const f = await seedCharacterLanguageFixture()
  await db.characters.update(f.characterId, { roleWeight: page as 'main' | 'secondary' | 'npc' | 'extra' })
  const load = vi.spyOn(useCharacterStore.getState(), 'loadAll')
  const surface = page === 'main' ? <CharacterPanel project={f.project} view="main" initialCharacterId={f.characterId}/>
    : page === 'secondary' ? <CharacterMinorPanel project={f.project}/> : page === 'npc' ? <CharacterNPCPanel project={f.project}/> : <CharacterExtraPanel project={f.project}/>
  await act(async () => root.render(<DialogProvider><ToastProvider><AuthorRecordSaveScopeV1.Provider value={f.scope}>{surface}</AuthorRecordSaveScopeV1.Provider></ToastProvider></DialogProvider>))
  await settled(() => expect(useCharacterStore.getState().characters[0]?.name).toBe('Keeper'))
  const t = characterUiTranslator(locale)
  if (page === 'secondary') await click(t('expandSettingsArrow'))
  else if (page !== 'main') await click(t('expandSettings'), 'title')
  const label = characterDimensionLabel(locale, 'personality')
  await settled(() => expect(host.querySelector('textarea[aria-label="' + label + '"]')).not.toBeNull())
  const area = host.querySelector<HTMLTextAreaElement>('textarea[aria-label="' + label + '"]')!
  await settled(() => expect(area.parentElement!.querySelector('[data-local-save-status]')?.getAttribute('data-local-save-status')).toBe('saved'))
  native(locale)
  const before = await db.characters.toArray(), next = locale === 'fr' ? 'de' : 'fr'
  load.mockClear()
  area.focus()
  await act(async () => area.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  await edit(area, 'Exact author draft e\u0301 😀')
  area.focus(); area.setSelectionRange(2, 11)
  await act(async () => changeLanguage(next)); native(next)
  expect(host.contains(area)).toBe(true); expect(area.value).toBe('Exact author draft e\u0301 😀')
  expect(document.activeElement).toBe(area); expect([area.selectionStart, area.selectionEnd]).toEqual([2, 11])
  expect(load).not.toHaveBeenCalled(); expect(await db.characters.toArray()).toEqual(before)
  await act(async () => area.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  await act(async () => flushPendingEditsV1())
  await settled(async () => expect((await db.characters.get(f.characterId))!.personality).toBe('Exact author draft e\u0301 😀'))
  const saved = (await db.characters.get(f.characterId))!, prior = before[0]
  expect({ ...saved, personality: prior.personality, updatedAt: prior.updatedAt }).toEqual(prior)
  await settled(() => expect(area.parentElement!.querySelector('[data-local-save-status]')?.getAttribute('data-local-save-status')).toBe('saved'))
  if (page !== 'main') {
    await act(async () => changeLanguage(locale))
    const nt = characterUiTranslator(locale), names = { secondary: 'newSecondary', npc: 'newNpc', extra: 'newExtra' } as const
    await click(nt('add'))
    await settled(async () => expect(await db.characters.count()).toBe(2))
    const created = (await db.characters.toArray()).find(row => row.id !== f.characterId)!
    expect(created.name).toBe(nt(names[page as keyof typeof names])); expect(created.roleWeight).toBe(page)
    const deletes = [...host.querySelectorAll<HTMLButtonElement>('button[title="' + nt('delete') + '"]')]
    await act(async () => deletes[deletes.length - 1].click())
    await settled(async () => expect(await db.characters.count()).toBe(1))
    expect(await db.characters.get(f.characterId)).toEqual(saved); native(locale)
  }
})
it.each(SUPPORTED_LOCALES)('%s submits native default/roster/partial requests from the real generator controls, preserving the original Chinese request byte for byte', async locale => {
  await changeLanguage(locale); const f = await seedCharacterLanguageFixture()
  await db.characters.delete(f.characterId)
  await act(async () => root.render(<DialogProvider><ToastProvider><CharacterPanel project={f.project}/></ToastProvider></DialogProvider>))
  await settled(() => expect(useCharacterStore.getState().loading).toBe(false))
  const t = characterUiTranslator(locale)
  await click(t('aiDesign'))
  let call = mocks.submit.mock.calls[0]
  expect(call[2]).toBe(locale)
  if (locale === 'zh-CN') expect(call.slice(0, 2)).toEqual(legacy.cases[0].args)
  else expect(call[0]).not.toMatch(/\p{Script=Han}/u)
  await click(t('newCharacterButton'))
  await click(characterRoleLabel(locale, 'secondary'))
  await click(characterAlignmentLabel(locale, 'lawful', 'good', true))
  await click(t('createAndRoute'))
  await settled(async () => expect(await db.characters.count()).toBe(1))
  const created = (await db.characters.toArray())[0]
  expect(created).toMatchObject({ name: t('newCharacter'), roleWeight: 'secondary', moralAxis: 'good', orderAxis: 'lawful' })
  // Newly created defaults are now authored data. Use an explicit author rename
  // before checking whether foreign UI contains fixed Chinese text.
  await act(async () => useCharacterStore.getState().updateCharacter(created.id!, { name: 'Original cast member' }, { scope: f.scope }))
  const hint = host.querySelector<HTMLInputElement>('input[placeholder="' + t('characterHint') + '"]')!
  await edit(hint, 'Author request e\u0301 😀')
  await click(t('dimensionCount', { selected: 23, total: 23 }))
  await click(characterAuthoringTranslator(locale)('clearSelection'))
  for (const key of ['personality', 'goals'] as const) {
    const input = [...host.querySelectorAll('label')].find(node => node.textContent?.trim() === characterDimensionLabel(locale, key))!.querySelector('input')!
    await act(async () => input.click())
  }
  await click(t('aiDesign'))
  call = mocks.submit.mock.calls[1]
  expect(call[0]).toContain('Author request e\u0301 😀')
  expect(call[0]).toContain('Original cast member')
  expect(call[0]).toContain(characterDimensionLabel(locale, 'personality'))
  expect(call[0]).toContain(characterDimensionLabel(locale, 'goals'))
  expect(call[0]).toContain(t('generation_partialDimensions', { labels: ['personality', 'goals'].map(key => characterDimensionLabel(locale, key as 'personality' | 'goals')).join(locale === 'zh-CN' ? '、' : ', ') }))
  expect(call[1]).toMatchObject({ agentId: 'character', skillId: 'character.create', instruction: call[0], promptExecution: { version: 1, moduleKey: 'character.generate' } })
  expect(call[2]).toBe(locale); expect(await db.characters.count()).toBe(1)
  if (locale !== 'zh-CN') expect(call[0]).not.toMatch(/\p{Script=Han}/u)
  native(locale)
})
it.each(SUPPORTED_LOCALES)('%s renders readonly state and corrupt-data recovery without translating or rewriting author fields', async locale => {
  await changeLanguage(locale); const f = await seedCharacterLanguageFixture(), now = Date.now(), t = characterUiTranslator(locale)
  const keys = {
    'zh-CN': ['地点', '境界', '装备', '技能'],
    en: ['Location', 'Level', 'Items', 'Combat'],
    fr: ['Emplacement', 'Niveau', 'Équipement', 'Compétences'],
    de: ['Aufenthaltsort', 'Stufe', 'Ausrüstung', 'Kampfstärke'],
    it: ['Luogo', 'Livello', 'Equipaggiamento', 'Abilità'],
    es: ['Ubicación', 'Nivel', 'Inventario', 'Habilidades'],
  }[locale].map(key => key.normalize('NFD'))
  const fields = JSON.stringify([
    { key: keys[0], value: 'Original harbour e\u0301' },
    { key: keys[1], value: '3' }, { key: keys[2], value: 'Old compass' }, { key: keys[3], value: 'Hold fast' },
    { key: 'Fortschritt', value: 'A retained record' },
  ])
  const id = await db.stateCards.add(stampNewRecord<StateCard>(f.scope, 'stateCards', { projectId: f.scope.projectId, category: 'character', entityName: 'Keeper', fields, lastChapterId: f.chapterId, createdAt: now, updatedAt: now }, { owner: 'work' }))
  await act(async () => root.render(<CharacterStatusPanel scope={f.scope} characterId={f.characterId} characterName="Keeper"/>))
  await settled(() => expect(host.textContent).toContain('Original harbour e\u0301')); native(locale)
  expect([...host.querySelectorAll('svg')].map(icon => [...icon.classList].find(name => name.startsWith('lucide-'))))
    .toEqual(['lucide-map-pin', 'lucide-zap', 'lucide-package', 'lucide-swords', 'lucide-history'])
  for (const key of keys) expect(host.textContent).toContain(key)
  expect(host.textContent).toContain(t('lastUpdated', { title: 'The gate falls silent' }))
  const original = await db.stateCards.get(id)
  await act(async () => changeLanguage(locale === 'fr' ? 'de' : 'fr'))
  expect(await db.stateCards.get(id)).toEqual(original)
  await act(async () => db.stateCards.update(id, { fields: '{"broken":true}' }))
  await settled(() => expect(host.textContent).toContain(characterUiTranslator(locale === 'fr' ? 'de' : 'fr')('stateRepair')))
  native(locale === 'fr' ? 'de' : 'fr')
  expect((await db.stateCards.get(id))!.fields).toBe('{"broken":true}')
})
it.each(legacy.cases)('preserves the independently captured original Chinese generator click: $mode', async row => {
  setLang('zh-CN'); const f = await seedCharacterLanguageFixture()
  useCharacterStore.setState({ characters: structuredClone(row.characters) as Character[], loadAll: vi.fn(async () => undefined) })
  await act(async () => root.render(<CharacterPanel project={f.project}/>))
  if (row.mode !== 'empty') await edit(host.querySelector('input[placeholder="角色要求（可选）"]')!, 'Original author text e\u0301 😀\r\nSecond line')
  if (row.mode === 'partial') {
    await click(characterUiTranslator('zh-CN')('dimensionCount', { selected: 23, total: 23 }))
    await click(characterAuthoringTranslator('zh-CN')('clearSelection'))
    for (const key of ['personality', 'goals'] as const) await act(async () => [...host.querySelectorAll('label')]
      .find(node => node.textContent?.trim() === characterDimensionLabel('zh-CN', key))!.querySelector('input')!.click())
  }
  await click(characterUiTranslator('zh-CN')('aiDesign'))
  expect(mocks.submit.mock.calls[0].slice(0, 2)).toEqual(row.args)
  expect(mocks.submit.mock.calls[0][2]).toBe('zh-CN')
})
it.each(SUPPORTED_LOCALES)('%s retains affiliation selections and errors across language switches; only explicit retry reads sources again', async locale => {
  await changeLanguage(locale); const f = await seedCharacterLanguageFixture(), character = (await db.characters.get(f.characterId))!
  const failure = new Error('Original diagnostic 原始诊断'), load = vi.spyOn(useCultivationStore.getState(), 'loadAll').mockRejectedValueOnce(failure)
  const codex = vi.spyOn(useCodexStore.getState(), 'loadExisting'), onChange = vi.fn()
  await act(async () => root.render(<CharacterWorldAffiliations character={character} projectId={f.scope.projectId} worldGroups={[]} onChange={onChange}/>))
  await settled(() => expect(host.textContent).toContain(characterUiTranslator(locale)('errorLinksLoad')))
  expect(host.querySelector('[data-i18n-original-diagnostic]')?.textContent).toContain(failure.message); native(locale)
  const previousLoads = [load.mock.calls.length, codex.mock.calls.length], next = locale === 'fr' ? 'de' : 'fr'
  await act(async () => changeLanguage(next)); native(next)
  expect([load.mock.calls.length, codex.mock.calls.length]).toEqual(previousLoads); expect(onChange).not.toHaveBeenCalled()
  await click(characterUiTranslator(next)('retryLinksRead'))
  await settled(() => expect([...host.querySelectorAll('select')].every(node => !node.disabled || node.getAttribute('aria-label') === characterUiTranslator(next)('cultivationStageLink'))).toBe(true))
  expect(load).toHaveBeenCalledTimes(2); expect(onChange).not.toHaveBeenCalled(); native(next)
})
