import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage, getLang, setLang } from '../../src/i18n'
import { codexCategoryDisplayName, codexUiTranslator } from '../../src/i18n/codex-ui'
import { codexFieldPresentation } from '../../src/i18n/codex-fields'
import { BUILTIN_CATEGORIES, parseFieldSchema, stringifyFieldSchema, type BuiltInCodexKey, type CodexCategory, type CodexEntry } from '../../src/lib/types/codex'
import { flushPendingEditsV1, resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import CodexCategoryFieldsEditor from '../../src/components/codex/CodexCategoryFieldsEditor'
import CodexEntryDetail from '../../src/components/codex/CodexEntryDetail'
import type { SaveCodexDraft } from '../../src/components/codex/useCodexEntryDraft'

const linked = vi.hoisted(() => ({
  cultivation: { systems: [] as unknown[], loadedScope: { projectId: 1, worldId: 1 }, loadError: null as string | null, loadAll: vi.fn<() => Promise<void>>(async () => undefined) },
  locations: { locations: [{ id: 51, projectId: 1, name: 'Harbor' }, { id: 52, projectId: 2, name: 'Other project' }], loadAll: vi.fn<() => Promise<void>>(async () => undefined) },
}))
vi.mock('../../src/stores/cultivation', () => {
  const useCultivationStore = Object.assign((selector: (state: typeof linked.cultivation) => unknown) => selector(linked.cultivation), { getState: () => linked.cultivation })
  return { useCultivationStore }
})
vi.mock('../../src/stores/location', () => ({ useLocationStore: (selector: (state: typeof linked.locations) => unknown) => selector(linked.locations) }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/')
  resetPendingEditCoordinatorForTestsV1()
  linked.cultivation.loadedScope = { projectId: 1, worldId: 1 }; linked.cultivation.systems = []; linked.cultivation.loadError = null
  linked.cultivation.loadAll.mockReset().mockResolvedValue(undefined); linked.locations.loadAll.mockClear()
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_MODEL_OR_EXTERNAL_REQUESTS') }))
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove()
  expect(fetch).not.toHaveBeenCalled(); resetPendingEditCoordinatorForTestsV1()
  await act(async () => setLang('zh-CN')); window.history.replaceState(null, '', '/'); vi.unstubAllEnvs(); vi.unstubAllGlobals()
})
function category(key: BuiltInCodexKey = 'mineral'): CodexCategory {
  const seed = BUILTIN_CATEGORIES.find(seed => seed.builtInKey === key)!
  return { id: 3, projectId: 1, domain: seed.domain, parentId: null, name: seed.name, builtInKey: key, fieldSchema: stringifyFieldSchema(seed.fields), order: 0, createdAt: 1, updatedAt: 1 }
}
function entry(): CodexEntry {
  return { id: 7, projectId: 1, categoryId: 3, name: 'Moonstone', summary: 'Author summary', description: 'Author description', fields: '{}', refs: '{}', tags: '[]',
    origin: 'manual', sourceEvidenceQuotes: '[]', sourceContentHash: '', producerRunId: null, producerCandidateHash: null, order: 0, createdAt: 1, updatedAt: 1 }
}
function native(locale: typeof SUPPORTED_LOCALES[number]) {
  if (locale === 'zh-CN') return
  const copy = host.cloneNode(true) as HTMLElement
  copy.querySelectorAll('[data-i18n-original-diagnostic]').forEach(node => node.remove())
  expect(copy.textContent).not.toMatch(/\p{Script=Han}/u)
  for (const node of host.querySelectorAll('[aria-label],[placeholder],[title]')) for (const attr of ['aria-label', 'placeholder', 'title']) expect(node.getAttribute(attr) || '').not.toMatch(/\p{Script=Han}/u)
}
async function button(text: string) {
  const target = [...host.querySelectorAll('button')].find(button => button.textContent === text)!
  expect(target).toBeTruthy(); await act(async () => target.click())
}
async function edit(input: HTMLInputElement | HTMLSelectElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
  })
}
it('an English schema editor preserves stored input through a display switch and saves authored or cleared values', async () => {
  await act(async () => { await changeLanguage('en') })
  const cat = category(), before = JSON.stringify(cat), definitions = parseFieldSchema(cat.fieldSchema)
  const save = vi.fn<(schema: string) => void>()
  await act(async () => root.render(<CodexCategoryFieldsEditor category={cat} onClose={vi.fn()} onSave={save} />))
  const inputs = [...host.querySelectorAll<HTMLInputElement>('input')]
  const initial = inputs.map(input => input.value)
  const firstName = inputs[0], rank = definitions.find(field => field.key === 'rank')!
  expect(firstName.value).toBe(definitions[0].label)
  const rankLabel = codexFieldPresentation('en', cat, rank).label
  const firstOption = host.querySelector<HTMLInputElement>('input[aria-label="' + codexUiTranslator('en')('optionAria', { name: rankLabel, index: 1 }) + '"]')!
  expect(firstOption.value).toBe(rank.options![0])
  await act(async () => { await changeLanguage('fr') })
  expect([...host.querySelectorAll('input')]).toEqual(inputs)
  expect(inputs.map(input => input.value)).toEqual(initial)
  expect(save).not.toHaveBeenCalled()
  const authored = definitions[0].label + ' e\u0301 {literal}'
  await edit(firstName, authored); await edit(firstOption, '')
  await act(async () => { await changeLanguage('en') })
  expect(firstName.value).toBe(authored); expect(firstOption.value).toBe('')
  await button(codexUiTranslator('en')('save'))
  expect(save).toHaveBeenCalledTimes(1)
  const expected = definitions.map(field => ({ ...field,
    ...(field.key === definitions[0].key ? { label: authored } : {}),
    ...(field.key === rank.key ? { options: ['', ...rank.options!.slice(1)] } : {}),
  }))
  expect(parseFieldSchema(save.mock.calls[0][0])).toEqual(expected)
  expect(JSON.stringify(cat)).toBe(before)
})
it.each(SUPPORTED_LOCALES)('%s renders and saves all 19 built-in schemas without translating persisted metadata', async locale => {
  await act(async () => { await changeLanguage(locale) })
  const save = vi.fn()
  for (const seed of BUILTIN_CATEGORIES) {
    const cat = category(seed.builtInKey), before = JSON.stringify(cat)
    await act(async () => root.render(<CodexCategoryFieldsEditor key={seed.builtInKey} category={cat} onClose={vi.fn()} onSave={save} />))
    expect(host.textContent).toContain(codexCategoryDisplayName(locale, cat))
    native(locale); expect(save).toHaveBeenCalledTimes(BUILTIN_CATEGORIES.indexOf(seed))
    await act(async () => flushPendingEditsV1())
    await button(codexUiTranslator(locale)('save'))
    expect(save.mock.calls[save.mock.calls.length - 1][0]).toBe(cat.fieldSchema)
    expect(JSON.stringify(cat)).toBe(before)
  }
})
it.each(SUPPORTED_LOCALES)('%s retains author drafts and IME through language changes, save failure and explicit retry', async locale => {
  await act(async () => { await changeLanguage(locale) })
  const cat = category(), before = JSON.stringify(cat), close = vi.fn()
  const save = vi.fn().mockRejectedValueOnce(Error('原始保存错误')).mockResolvedValue(undefined)
  await act(async () => root.render(<CodexCategoryFieldsEditor category={cat} onClose={close} onSave={save} />))
  const name = host.querySelector<HTMLInputElement>('input')!
  await act(async () => name.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  await edit(name, 'Author draft')
  await expect(flushPendingEditsV1()).rejects.toThrow()
  const next = locale === 'fr' ? 'de' : 'fr'
  name.focus(); name.setSelectionRange(1, 4)
  await act(async () => { await changeLanguage(next) })
  expect(host.querySelector('input')).toBe(name); expect(name.value).toBe('Author draft')
  expect(document.activeElement).toBe(name); expect([name.selectionStart, name.selectionEnd]).toEqual([1, 4])
  expect(save).not.toHaveBeenCalled()
  await act(async () => name.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  const rank = parseFieldSchema(cat.fieldSchema).find(field => field.key === 'rank')!
  const rankLabel = codexFieldPresentation(next, cat, rank).label
  const option = host.querySelector<HTMLInputElement>('input[aria-label="' + codexUiTranslator(next)('optionAria', { name: rankLabel, index: 1 }) + '"]')!
  await edit(option, 'Author grade')
  await button(codexUiTranslator(next)('optionAdd'))
  const newOption = host.querySelector<HTMLInputElement>('input[aria-label="' + codexUiTranslator(next)('optionAria', { name: rankLabel, index: 7 }) + '"]')!
  expect(newOption).toBeTruthy()
  await edit(newOption, 'Another grade')
  const remove = host.querySelector<HTMLButtonElement>('[aria-label="' + codexUiTranslator(next)('optionDelete', { name: rankLabel, index: 7 }) + '"]')!
  await act(async () => remove.click())
  const down = host.querySelector<HTMLButtonElement>('[aria-label="' + codexUiTranslator(next)('optionDown', { name: rankLabel, index: 1 }) + '"]')!
  await act(async () => down.click())
  expect(host.querySelector<HTMLInputElement>('input[aria-label="' + codexUiTranslator(next)('optionAria', { name: rankLabel, index: 2 }) + '"]')!.value).toBe('Author grade')
  const up = host.querySelector<HTMLButtonElement>('[aria-label="' + codexUiTranslator(next)('optionUp', { name: rankLabel, index: 2 }) + '"]')!
  await act(async () => up.click())
  native(next)
  await button(codexUiTranslator(next)('save'))
  expect(host.textContent).toContain(codexUiTranslator(next)('fieldsSaveFailed'))
  expect(host.querySelector('details')!.open).toBe(false)
  expect(host.querySelector('[data-i18n-original-diagnostic]')?.textContent).toContain('原始保存错误')
  expect(name.value).toBe('Author draft'); expect(option.value).toBe('Author grade'); native(next)
  await button(codexUiTranslator(next)('save'))
  expect(save).toHaveBeenCalledTimes(2)
  expect(save.mock.calls[0][0]).toBe(save.mock.calls[1][0])
  const saved = parseFieldSchema(save.mock.calls[1][0])
  expect(saved[0].label).toBe('Author draft')
  expect(saved.find(field => field.key === 'rank')!.options).toEqual(['Author grade', ...rank.options!.slice(1)])
  expect(JSON.stringify(cat)).toBe(before); expect(close).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s renders native entry controls while saving the original option value and reference IDs', async locale => {
  await act(async () => { await changeLanguage(locale) })
  const cat = category(), value = entry(), original = JSON.stringify({ cat, value })
  const mineral = category(), allEntries = [value, { ...value, id: 8, name: 'Silver' }, { ...value, id: 9, name: 'Other world', worldGroupId: 99 }]
  const save = vi.fn<SaveCodexDraft>(async () => undefined)
  await act(async () => root.render(<CodexEntryDetail entry={value} category={cat} allCategories={[mineral]} allEntries={allEntries} nameDuplicate onChange={save} />))
  native(locale)
  const rank = parseFieldSchema(cat.fieldSchema).find(field => field.key === 'rank')!
  const label = codexFieldPresentation(locale, cat, rank).label
  const select = host.querySelector<HTMLSelectElement>('select[aria-label="' + label + '"]')!
  expect([...select.options].slice(1).map(option => option.value)).toEqual(rank.options)
  await edit(select, '神品')
  await act(async () => flushPendingEditsV1())
  expect(save.mock.calls.some(call => JSON.parse((call[0] as { fields?: string }).fields || '{}').rank === '神品')).toBe(true)
  const count = save.mock.calls.length, name = host.querySelector<HTMLInputElement>('input[placeholder="' + codexUiTranslator(locale)('name') + '"]')!
  name.focus(); name.setSelectionRange(1, 3)
  const next = locale === 'fr' ? 'de' : 'fr'
  await act(async () => { await changeLanguage(next) })
  expect(host.contains(name)).toBe(true); expect(document.activeElement).toBe(name)
  expect([name.selectionStart, name.selectionEnd]).toEqual([1, 3]); expect(name.value).toBe('Moonstone')
  expect(save).toHaveBeenCalledTimes(count); expect(select.value).toBe('神品')
  await button(codexUiTranslator(next)('linkEntry'))
  expect(host.textContent).not.toContain('Other world')
  const reference = host.querySelector<HTMLInputElement>('input[type="checkbox"]')!
  await act(async () => reference.click())
  await act(async () => flushPendingEditsV1())
  expect(save.mock.calls.some(call => JSON.parse((call[0] as { refs?: string }).refs || '{}').craftInto?.[0] === 8)).toBe(true)
  native(next); expect(JSON.stringify({ cat, value })).toBe(original)
})
it.each(SUPPORTED_LOCALES)('%s shows invalid original schema and entry only in folded source diagnostics', async locale => {
  await act(async () => { await changeLanguage(locale) })
  const cat = { ...category(), fieldSchema: '原始损坏内容' }, save = vi.fn()
  await act(async () => root.render(<CodexCategoryFieldsEditor category={cat} onClose={vi.fn()} onSave={save} />))
  expect(host.textContent).toContain(codexUiTranslator(locale)('fieldsFormatInvalid'))
  expect(host.querySelector('fieldset')!.disabled).toBe(true)
  expect(host.querySelector('details')!.open).toBe(false); native(locale)
  await act(async () => root.render(<CodexEntryDetail entry={entry()} category={cat} allCategories={[cat]} allEntries={[]} onChange={save} />))
  expect(host.textContent).toContain(codexUiTranslator(locale)('entryFormatInvalid'))
  expect(host.querySelector('[data-i18n-original-diagnostic="codex-entry"]')!.textContent).toContain('原始损坏内容')
  expect(host.querySelector('input')).toBeNull(); native(locale); expect(save).not.toHaveBeenCalled()
})
it('redisplays the cultivation scope change without reading a second time until retry', async () => {
  const value = { ...entry(), worldId: 1 }, save = vi.fn<SaveCodexDraft>(async () => undefined), cat = category('beast')
  linked.cultivation.loadedScope = { projectId: 1, worldId: 2 }
  await act(async () => root.render(<CodexEntryDetail entry={value} category={cat} allCategories={[cat]} allEntries={[]} onChange={save} />))
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    expect(host.textContent).toContain(getProjectCopy(locale).text('/source_e63bb62ad1246acb698d69d0'))
    expect(host.querySelector('[data-i18n-original-diagnostic=master]')).toBeNull()
    expect(linked.cultivation.loadAll).toHaveBeenCalledTimes(1)
  }
  linked.cultivation.loadedScope = { projectId: 1, worldId: 1 }
  await button(codexUiTranslator(getLang())('reload'))
  expect(linked.cultivation.loadAll).toHaveBeenCalledTimes(2)
  expect(host.querySelector('[role=alert]')).toBeNull()
  expect(save).not.toHaveBeenCalled()
}, 30000)

it.each(SUPPORTED_LOCALES)('%s keeps cultivation read recovery and city location owners in their original scopes', async locale => {
  await act(async () => { await changeLanguage(locale) })
  const value = { ...entry(), worldId: 1 }, save = vi.fn<SaveCodexDraft>(async () => undefined), cat = category('beast')
  linked.cultivation.loadAll.mockRejectedValueOnce(Error('原始读取错误'))
  await act(async () => root.render(<CodexEntryDetail entry={value} category={cat} allCategories={[cat]} allEntries={[]} onChange={save} />))
  expect(host.textContent).toContain(codexUiTranslator(locale)('cultivationReadFailed')); native(locale)
  const next = locale === 'fr' ? 'de' : 'fr'
  await act(async () => { await changeLanguage(next) })
  expect(linked.cultivation.loadAll).toHaveBeenCalledTimes(1)
  await button(codexUiTranslator(next)('reload'))
  expect(linked.cultivation.loadAll).toHaveBeenCalledTimes(2)
  const system = host.querySelector<HTMLSelectElement>('select[aria-label="' + codexUiTranslator(next)('beastSystemAria') + '"]')!
  expect(system.disabled).toBe(false); native(next); expect(save).not.toHaveBeenCalled()
  const city = category('city')
  await act(async () => root.render(<CodexEntryDetail key="city" entry={value} category={city} allCategories={[city]} allEntries={[]} onChange={save} />))
  const location = host.querySelector<HTMLSelectElement>('select[aria-label="' + codexUiTranslator(next)('cityLocationAria') + '"]')!
  expect([...location.options].map(option => option.value)).toEqual(['', '51'])
  await edit(location, '51')
  await act(async () => flushPendingEditsV1())
  expect(save).toHaveBeenCalledWith({ importantLocationId: 51 }, expect.objectContaining({ id: 7, projectId: 1 }))
  expect(host.textContent).toContain(codexUiTranslator(next)('locationSaved')); native(next)
})
it.each(SUPPORTED_LOCALES)('%s retains custom category names, labels, placeholders and option values as author originals', async locale => {
  await act(async () => { await changeLanguage(locale) })
  const seed = BUILTIN_CATEGORIES.find(seed => seed.builtInKey === 'mineral')!
  const cat = { ...category(), builtInKey: undefined, name: '作者自定分类',
    fieldSchema: stringifyFieldSchema([seed.fields[1], { key: 'custom', type: 'text', label: '作者标签', placeholder: '作者提示' }]) }
  const before = JSON.stringify(cat), save = vi.fn<(schema: string) => void>()
  await act(async () => root.render(<CodexCategoryFieldsEditor category={cat} onClose={vi.fn()} onSave={save} />))
  expect(host.textContent).toContain(codexUiTranslator(locale)('fieldsTitle', { name: cat.name }))
  const rawInputs = [...host.querySelectorAll('input')].map(input => input.value)
  expect(rawInputs).toEqual(expect.arrayContaining(['品级品阶', '凡品', '神品', '作者标签']))
  await button(codexUiTranslator(locale)('save'))
  expect(save).toHaveBeenCalledWith(cat.fieldSchema); expect(JSON.stringify(cat)).toBe(before)
  await act(async () => root.render(<CodexEntryDetail entry={entry()} category={cat} allCategories={[cat]} allEntries={[]} onChange={vi.fn<SaveCodexDraft>()} />))
  expect(host.querySelector<HTMLInputElement>('input[placeholder="作者提示"]')).not.toBeNull()
  expect(host.querySelector<HTMLSelectElement>('select[aria-label="品级品阶"]')!.options[1].textContent).toBe('凡品')
})
it.each(SUPPORTED_LOCALES)('%s keeps an unhashable legacy importance readable without passing it to plural formatting', async locale => {
  await act(async () => { await changeLanguage(locale) })
  const cat = category(), value = { ...entry(), importance: 5n } as unknown as CodexEntry, save = vi.fn<SaveCodexDraft>()
  await act(async () => root.render(<CodexEntryDetail entry={value} category={cat} allCategories={[cat]} allEntries={[]} onChange={save} />))
  expect(host.textContent).toContain(codexUiTranslator(locale)('invalidImportance'))
  expect(host.querySelector<HTMLInputElement>('input[placeholder="' + codexUiTranslator(locale)('name') + '"]')!.value).toBe(value.name)
  expect(Reflect.get(value, 'importance')).toBe(5n); expect(save).not.toHaveBeenCalled(); native(locale)
})
