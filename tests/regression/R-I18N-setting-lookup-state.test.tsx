import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { characterAxesSummary } from '../../src/i18n/character-ui'
import { worldRuleTreePresentation } from '../../src/i18n/world-rules-ui'
import { codexCategoryDisplayName } from '../../src/i18n/codex-ui'
import { codexFieldPresentation } from '../../src/i18n/codex-fields'
import { stateCardCategoryLabel } from '../../src/i18n/state-card'
import SettingLookupPanel from '../../src/components/editor/SettingLookupPanel'
import StatePanel from '../../src/components/state/StatePanel'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { db } from '../../src/lib/db/schema'
import { BUILTIN_CATEGORIES, stringifyFieldSchema } from '../../src/lib/types/codex'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import * as scopeReaders from '../../src/lib/workspace/scope'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { useCharacterStore } from '../../src/stores/character'
import { useStateCardStore } from '../../src/stores/state-card'
import { useChapterStore } from '../../src/stores/chapter'
import { useItemLedgerStore } from '../../src/stores/item-ledger'
import { useCodexStore } from '../../src/stores/codex'

const author = '作者原文 {keep} e\u0301 😀', oldUrl = location.href, priorAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
const urlCreate = Object.getOwnPropertyDescriptor(URL, 'createObjectURL'), urlRevoke = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL')
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeAll(() => { Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true); history.replaceState(null, '', '/?i18nPreview=1'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })) })
beforeEach(async () => {
  resetPendingEditCoordinatorForTestsV1(); await db.delete(); await db.open(); await changeLanguage('en')
  useCharacterStore.setState({ characters: [], loading: false, loadedScope: null, loadError: null }); useStateCardStore.setState({ cards: [], loading: false, loadedScope: null })
  useChapterStore.setState({ chapters: [] }); useItemLedgerStore.setState({ entries: [] }); useCodexStore.setState({ categories: [], entries: [] })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); resetPendingEditCoordinatorForTestsV1(); await changeLanguage('zh-CN'); db.close()
  if (urlCreate) Object.defineProperty(URL, 'createObjectURL', urlCreate); else Reflect.deleteProperty(URL, 'createObjectURL')
  if (urlRevoke) Object.defineProperty(URL, 'revokeObjectURL', urlRevoke); else Reflect.deleteProperty(URL, 'revokeObjectURL')
})
afterAll(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', oldUrl); if (priorAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', priorAct) })
const snapshot = () => Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))
const copy = (key: Parameters<ReturnType<typeof getProjectCopy>['text']>[0]) => getProjectCopy().text(key)
async function settle(check: () => boolean) { for (let n = 0; n < 100; n++) { if (check()) return; await act(async () => { await new Promise(resolve => setTimeout(resolve, 2)) }) } throw Error('LOOKUP_STATE_NOT_SETTLED') }
async function input(node: HTMLInputElement, value: string) { await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', { bubbles: true })) }) }
async function search(value: string) { const node = host.querySelector<HTMLInputElement>('input[type="text"]')!; await input(node, value); return node }
async function selectResult(name: string) { const result = [...host.querySelectorAll<HTMLButtonElement>('button')].find(node => node.querySelector('p')?.textContent === name)!; expect(result).toBeDefined(); await act(async () => result.click()) }

it('searches the native rule tree and keeps an open detail current across language switches without re-reading or rewriting the profile', async () => {
  const f = await seedCurrentWorkspace('Lookup workspace')
  await db.worldRulesProfiles.add(stampNewRecord(f.scope, 'worldRulesProfiles', { projectId: f.scope.projectId, worldGroupId: null, entries: { 'era.period': { historicalAnchors: author, fictionalAdaptations: author, priority: 'historical' } }, customNodes: [], createdAt: 1, updatedAt: 1 }) as never)
  const reads = vi.spyOn(scopeReaders, 'readOwnedRows'), before = await snapshot()
  await act(async () => root.render(<MemoryRouter><DialogProvider><SettingLookupPanel project={f.project} onClose={vi.fn()}/></DialogProvider></MemoryRouter>))
  await settle(() => reads.mock.calls.length === 4)
  await act(async () => { await Promise.all(reads.mock.results.map(result => result.value)) })
  const node = worldRuleTreePresentation('en')[0].children![0], query = await search(node.label)
  await selectResult(node.label)
  expect(host.querySelector('h3')!.textContent).toBe(node.label); for (const hint of node.hints!) expect(host.textContent).toContain(hint)
  expect(host.textContent).toContain(author)
  const readCount = reads.mock.calls.length, original = (await db.worldRulesProfiles.toArray())[0]
  await act(async () => { await changeLanguage('de') })
  const native = worldRuleTreePresentation('de')[0].children![0]
  expect(host.querySelector('h3')!.textContent).toBe(native.label); for (const hint of native.hints!) expect(host.textContent).toContain(hint)
  expect(query.isConnected).toBe(true); expect(query.value).toBe(node.label); expect(reads).toHaveBeenCalledTimes(readCount)
  expect(host.textContent).toContain(author); expect((await db.worldRulesProfiles.toArray())[0]).toEqual(original); expect(await snapshot()).toEqual(before)
})

it('presents built-in codex names, field labels and options while preserving custom labels, author content and character enum identities', async () => {
  const f = await seedCurrentWorkspace('Lookup fields'), seed = BUILTIN_CATEGORIES.find(row => row.builtInKey === 'mineral')!, select = seed.fields.find(field => field.type === 'select' && field.options?.length)!
  const category = stampNewRecord(f.scope, 'codexCategories', { projectId: f.scope.projectId, domain: seed.domain, name: seed.name, builtInKey: seed.builtInKey, fieldSchema: stringifyFieldSchema([...seed.fields, { key: 'author-field', label: author, type: 'text' }]), order: 0, createdAt: 1, updatedAt: 1 })
  const categoryId = await db.codexCategories.add(category as never)
  await db.codexEntries.add(stampNewRecord(f.scope, 'codexEntries', { projectId: f.scope.projectId, categoryId, name: 'Entry ' + author, summary: author, description: author, fields: JSON.stringify({ [select.key]: select.options![0], 'author-field': author }), tags: '[]', createdAt: 1, updatedAt: 1 }) as never)
  const customId = await db.codexCategories.add(stampNewRecord(f.scope, 'codexCategories', { projectId: f.scope.projectId, domain: seed.domain, name: 'Category ' + author, builtInKey: seed.builtInKey, fieldSchema: category.fieldSchema, order: 1, createdAt: 1, updatedAt: 1 }) as never)
  await db.codexEntries.add(stampNewRecord(f.scope, 'codexEntries', { projectId: f.scope.projectId, categoryId: customId, name: 'Custom ' + author, summary: author, fields: '{}', tags: '[]', createdAt: 1, updatedAt: 1 }) as never)
  const characterId = await useCharacterStore.getState().addCharacter({ projectId: f.scope.projectId, name: 'Character ' + author, roleWeight: 'main', moralAxis: 'good', orderAxis: 'lawful', shortDescription: author, appearance: '', personality: '', background: '', motivation: '', abilities: '', relationships: '[]', arc: '' })
  const character = (await db.characters.get(characterId))!, before = await snapshot()
  await act(async () => root.render(<MemoryRouter><DialogProvider><SettingLookupPanel project={f.project} onClose={vi.fn()}/></DialogProvider></MemoryRouter>))
  await search('Entry ' + author); await settle(() => [...host.querySelectorAll('button p')].some(node => node.textContent === 'Entry ' + author)); await selectResult('Entry ' + author)
  expect(host.textContent).toContain(codexCategoryDisplayName('en', category)); expect(host.textContent).toContain(codexFieldPresentation('en', category, select).label); expect(host.textContent).toContain(codexFieldPresentation('en', category, select).optionLabel(select.options![0])); expect(host.textContent).toContain(author)
  await act(async () => { await changeLanguage('fr') })
  expect(host.textContent).toContain(codexCategoryDisplayName('fr', category)); expect(host.textContent).toContain(codexFieldPresentation('fr', category, select).label); expect(host.textContent).toContain(author)
  await search('Custom ' + author); await selectResult('Custom ' + author); expect(host.textContent).toContain('Category ' + author)
  await search('Character ' + author); expect(host.textContent).toContain(characterAxesSummary('fr', character))
  expect(await snapshot()).toEqual(before)
})

it('localizes state metadata and a new export while retaining old context bytes, unsaved input and the original field default after a switch', async () => {
  const f = await seedCurrentWorkspace('State workspace'); await db.works.update(f.work.id!, { title: author })
  const characterId = await useCharacterStore.getState().addCharacter({ projectId: f.scope.projectId, name: author, roleWeight: 'main', moralAxis: 'good', orderAxis: 'lawful', shortDescription: author, appearance: '', personality: '', background: '', motivation: '', abilities: '', relationships: '[]', arc: '' })
  await useStateCardStore.getState().addCard({ projectId: f.scope.projectId, category: 'character', entityName: author, fields: '[]' })
  const target = await useStateCardStore.getState().addCard({ projectId: f.scope.projectId, category: 'location', entityName: 'Place ' + author, fields: JSON.stringify([{ key: '作者字段', value: author }]) })
  await useCodexStore.getState().loadAll(f.scope.projectId)
  const character = (await db.characters.get(characterId))!, before = await snapshot()
  await act(async () => root.render(<StatePanel project={f.project} initialStateCardId={target}/>))
  await settle(() => Boolean(host.querySelector('article')) && host.textContent!.includes(characterAxesSummary('en', character)))
  expect(host.textContent).toContain(stateCardCategoryLabel('en', 'location')); expect(host.textContent).toContain(copy('/source_9a6dbcd5859149446567fd83'))
  const legacy = useStateCardStore.getState().buildStateContext(); let blob: Blob | undefined, filename = ''
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: (value: Blob) => { blob = value; return 'blob:isolated-state-export' } })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { filename = this.download })
  await act(async () => [...host.querySelectorAll<HTMLButtonElement>('button')].find(node => node.title === copy('/source_b2c8f48e276a2f2419808d75'))!.click())
  expect(filename).toBe(getProjectCopy().text('/source_6b73ec273990074b6bf91c8e', { p0: author }))
  let exported = ''
  await act(async () => { exported = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsText(blob!) }) })
  expect(exported).toContain(copy('/source_ba49c0a2cb21e10a2105d257')); expect(exported).toContain('[' + stateCardCategoryLabel('en', 'location') + ']'); expect(exported).toContain('作者字段：' + author); expect(useStateCardStore.getState().buildStateContext()).toBe(legacy)
  const article = [...host.querySelectorAll('article')].find(node => node.querySelector('h3')?.textContent === author)!
  await act(async () => article.querySelector<HTMLButtonElement>('button[title]')!.click())
  const key = article.querySelector<HTMLInputElement>('input')!, value = article.querySelectorAll<HTMLInputElement>('input')[1]
  expect(key.value).toBe(copy('/source_04bb0a1ed38b4ff148d37cd8')); const openedDefault = key.value
  await input(value, author); await act(async () => { await changeLanguage('fr') })
  expect(key.value).toBe(openedDefault); expect(value.value).toBe(author); expect(key.isConnected).toBe(true)
  await input(key, '')
  await act(async () => [...article.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent?.trim() === copy('/source_ea7a13a92d8a6e484225ca53').trim())!.click())
  await settle(() => article.textContent!.includes(copy('/source_c02f0ee9bcf435270c7266ac')))
  await act(async () => { await changeLanguage('de') })
  expect(article.textContent).toContain(copy('/source_c02f0ee9bcf435270c7266ac')); expect(key.value).toBe(''); expect(value.value).toBe(author)
  expect(await snapshot()).toEqual(before)
})
