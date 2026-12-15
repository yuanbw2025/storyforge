import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { changeLanguage, getLang, setLang } from '../../src/i18n'
import { LANGUAGE_STORAGE_KEY, SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { CORE_CATALOGS } from '../../src/i18n/resources'
import HomePage from '../../src/pages/HomePage'

const fixture = vi.hoisted(() => {
  const rows = ['long', 'short'].map((novelProfile, index) => ({
    work: { id: index + 1, code: `author-${index}`, projectId: index + 1, worldId: index + 1,
      kind: 'novel', novelProfile, status: 'drafting', title: index ? 'Second / segundo' : 'Auteur / 作者原文',
      description: 'Contenido / 内容原文', coverImage: '', currentWordCount: 12345, targetWordCount: 20000,
      genres: [], updatedAt: 1 },
    project: { id: index + 1, workspacePurpose: 'independent-work' }, world: { id: index + 1 },
  }))
  return { data: { rows, works: rows, worlds: [], projects: [], products: [], releases: [], runs: [], imports: [] } }
})
vi.mock('../../src/components/home/useHomeData', () => ({ useHomeData: () => ({ data: fixture.data, error: '' }) }))
vi.mock('../../src/components/examples/ExampleLibrary', () => ({ default: () => null, ExampleShelf: () => null }))

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeAll(() => {
  vi.stubEnv('DEV', false)
  window.history.replaceState(null, '', '/')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK') }))
})
afterAll(() => {
  setLang('zh-CN')
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('switches languages from the sidebar footer while retaining filters, input nodes and author records', async () => {
  const host = document.createElement('div'), root = createRoot(host), before = JSON.stringify(fixture.data)
  document.body.append(host)
  try {
    await act(async () => {
      expect(await changeLanguage('en')).toBe(true)
      root.render(<MemoryRouter initialEntries={['/home/library']}><Routes>
        <Route path="/home/:pageId" element={<HomePage />} />
      </Routes></MemoryRouter>)
    })
    expect(host.querySelectorAll('.home-work-card')).toHaveLength(2)
    expect(host.querySelector('h2')?.textContent).toBe('Works overview')
    const picker = host.querySelector<HTMLSelectElement>('aside footer select')!
    expect([...picker.options].map(option => option.value)).toEqual(SUPPORTED_LOCALES)
    expect(picker.value).toBe('en')
    expect(picker.getAttribute('aria-label')).toBe(CORE_CATALOGS.en.language.select)
    const input = host.querySelector('input')!, kind = host.querySelector<HTMLSelectElement>('.home-filters select')!
    const nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      kind.value = '长篇'
      kind.dispatchEvent(new Event('change', { bubbles: true }))
      nativeValueSetter.call(input, 'Auteur')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(host.querySelectorAll('.home-work-card')).toHaveLength(1)
    expect(kind.selectedOptions[0].textContent).toBe('Long fiction')
    const stats = () => host.querySelector('.home-work-card')?.textContent
    const { currentWordCount, updatedAt } = fixture.data.rows[0].work
    expect(stats()).toContain(currentWordCount.toLocaleString('en'))
    expect(stats()).toContain(new Date(updatedAt).toLocaleString('en'))
    const heading = host.querySelector('h2')!.textContent
    await act(async () => {
      picker.value = 'fr'
      picker.dispatchEvent(new Event('change', { bubbles: true }))
      await vi.waitFor(() => expect(getLang()).toBe('fr'), { timeout: 4000 })
    })
    expect(picker.selectedOptions[0].textContent).toBe('Français')
    expect(picker.getAttribute('aria-label')).toBe(CORE_CATALOGS.fr.language.select)
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('fr')
    expect(host.querySelector('h2')?.textContent).not.toBe(heading)
    expect(stats()).toContain(currentWordCount.toLocaleString('fr'))
    expect(stats()).toContain(new Date(updatedAt).toLocaleString('fr'))
    expect(host.querySelector('input')).toBe(input)
    expect(input.value).toBe('Auteur')
    expect(host.querySelector('.home-filters select')).toBe(kind)
    expect(kind.value).toBe('长篇')
    expect(kind.selectedOptions[0].textContent).not.toBe('长篇')
    expect(host.querySelectorAll('.home-work-card')).toHaveLength(1)
    expect(host.querySelector('.home-work-card h3')?.textContent).toBe('Auteur / 作者原文')
    expect(JSON.stringify(fixture.data)).toBe(before)
  } finally {
    await act(async () => root.unmount())
    host.remove()
  }
})
