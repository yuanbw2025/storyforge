import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { factPredicateLabel } from '../../src/i18n/fact-predicate-copy'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import type { Project } from '../../src/lib/types'
import PlacesWorkspace from '../../src/components/location/PlacesWorkspace'
import FactLibraryPanel from '../../src/components/facts/FactLibraryPanel'

const { readRows, resolve, factLoad, confirm, reject, importDiff, facts } = vi.hoisted(() => ({
  readRows: vi.fn(), resolve: vi.fn(), factLoad: vi.fn(), confirm: vi.fn(), reject: vi.fn(), importDiff: vi.fn(),
  facts: [{ id: 71, projectId: 1, status: 'candidate', subjectName: '作者名字 {keep} 😀', predicate: 'location', value: 'English et français 中文', locked: false }],
}))
vi.mock('../../src/lib/workspace/scope', async original => ({ ...await original<typeof import('../../src/lib/workspace/scope')>(), resolveScope: resolve, readOwnedRows: readRows }))
vi.mock('../../src/stores/fact-ledger', () => ({ useFactLedgerStore: () => ({ facts, loading: false, load: factLoad, confirmFact: confirm, rejectFact: reject, importCandidateDiff: importDiff }) }))
const previousUrl = location.href, previousAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
const locales = ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const
const project = { id: 1, activeWorldId: 2, activeWorkId: 3, enableMultiWorld: false } as Project
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  history.replaceState(null, '', '/?i18nPreview=1')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
})
beforeEach(async () => {
  vi.clearAllMocks(); await changeLanguage('en')
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); await changeLanguage('zh-CN') })
afterAll(() => {
  expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', previousUrl)
  if (previousAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', previousAct)
})

it('switches the existing location-link preview without re-reading or changing any author-owned names or rows', async () => {
  const name = '地点 {keep} e\u0301 😀'
  const rows = {
    importantLocations: [{ id: 8, name }],
    geographies: [{ worldGroupId: null, locations: JSON.stringify([{ id: 'n1', name, parentId: null }, { id: 'n2', name: '孤立节点', parentId: 'missing' }]) }],
    codexEntries: [{ id: 21, importantLocationId: 8, name: '词条 English', worldGroupId: null }, { id: 22, importantLocationId: 99, name: 'Référence 中文', worldGroupId: null }],
  }
  const original = JSON.stringify(rows)
  resolve.mockResolvedValue({ projectId: 1, worldId: 2, workId: 3 })
  readRows.mockImplementation(async (_scope, table: keyof typeof rows) => rows[table])
  await act(async () => root.render(<PlacesWorkspace project={project} tab="links" onTab={vi.fn()} />))
  const links = [...host.querySelectorAll('p.rounded')]
  expect(links).toHaveLength(4); expect(readRows).toHaveBeenCalledTimes(3); expect(resolve).toHaveBeenCalledOnce()
  const nav = host.querySelector('nav')!, english = links.map(p => p.textContent)
  expect(english[0]).toContain('词条 English'); expect(english[0]).toContain(name)
  expect(english[1]).toContain('Référence 中文'); expect(english[2]).toContain(name); expect(english[3]).toContain('孤立节点')
  for (const locale of locales) {
    await act(async () => { await changeLanguage(locale) })
    expect(host.querySelector('nav')).toBe(nav)
    expect([...host.querySelectorAll('p.rounded')]).toEqual(links)
    expect(nav.textContent).toContain(getProjectCopy().text('/source_72950c5e93b00a240bd4d0fd'))
    expect(links[2].textContent).toContain(getProjectCopy().text('/source_e7aa8fe7853481e7300abd4f', { p0: 1 }))
    expect(links[2].textContent).toContain(getProjectCopy().text('/source_4b7eb3d026a81912b5951286'))
    expect(links[3].textContent).toContain(getProjectCopy().text('/source_ad6d586a5ac18242fdbd9ed5'))
    expect(links[0].textContent).toContain(name); expect(links[1].textContent).toContain('Référence 中文')
    if (locale !== 'en') expect(links.map(p => p.textContent)).not.toEqual(english)
  }
  expect(readRows).toHaveBeenCalledTimes(3); expect(resolve).toHaveBeenCalledOnce(); expect(JSON.stringify(rows)).toBe(original)
})

it('keeps the fact review and unsubmitted input while an existing confirmation status follows the selected language', async () => {
  confirm.mockResolvedValue({ confirmed: false, reason: 'locked-conflict', clashes: [] })
  const original = JSON.stringify(facts)
  await act(async () => root.render(<FactLibraryPanel project={project} />))
  const candidate = [...host.querySelectorAll('button')].find(b => b.textContent?.startsWith(getProjectCopy().text('/source_ead8cc295b25966255fc42b5')))!
  await act(async () => candidate.click())
  const input = host.querySelector('textarea')!, author = '用户自由输入 English français 中文 {keep}'
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, author); input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })) })
  const confirmButton = [...host.querySelectorAll('button')].find(b => b.title === getProjectCopy().text('/source_b9c5429473daa5f8572ff562'))!
  await act(async () => confirmButton.click())
  expect(confirm).toHaveBeenCalledExactlyOnceWith(1, 71)
  const status = host.querySelector('[role="status"]')!, reads = factLoad.mock.calls.length
  for (const locale of locales) {
    await act(async () => { await changeLanguage(locale) })
    expect(host.querySelector('[role="status"]')).toBe(status)
    expect(status.textContent).toBe(getProjectCopy().text('/source_bee6b53e626739afce5e564c'))
    expect(host.querySelector('textarea')).toBe(input); expect(input.value).toBe(author)
    expect(host.textContent).toContain(factPredicateLabel('location', locale)); expect(host.textContent).toContain(facts[0].subjectName); expect(host.textContent).toContain(facts[0].value)
    expect(host.querySelector('button[title]')).toBe(confirmButton)
  }
  expect(confirm).toHaveBeenCalledOnce(); expect(factLoad).toHaveBeenCalledTimes(reads)
  expect(importDiff).not.toHaveBeenCalled(); expect(reject).not.toHaveBeenCalled(); expect(JSON.stringify(facts)).toBe(original)
})
