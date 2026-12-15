import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ProductFrame from '../../src/components/navigation/ProductFrame'
import { getProductNavigation, PRODUCT_NAVIGATION } from '../../src/components/navigation/product-navigation'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { translate } from '../../src/i18n/core'
import { products } from '../../ui-preview/src/catalog'

prepareLanguageSwitches()

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: Root
let host: HTMLDivElement
beforeEach(() => {
  vi.stubEnv('DEV', true)
  window.history.replaceState(null, '', '/?i18nPreview=1')
  setLang('zh-CN')
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  setLang('zh-CN')
  window.history.replaceState(null, '', '/')
  vi.unstubAllEnvs()
})

it('keeps source-language navigation labels identical to the admitted design catalog', () => {
  expect(getProductNavigation('zh-CN').map(item => item.label)).toEqual(
    PRODUCT_NAVIGATION.map(item => products.find(product => product.id === item.id)!.short),
  )
})

it.each(SUPPORTED_LOCALES)('uses %s labels without changing admitted identities, order or paths', locale => {
  const localized = getProductNavigation(locale)
  expect(localized.map(({ id, path }) => ({ id, path }))).toEqual(
    PRODUCT_NAVIGATION.map(({ id, path }) => ({ id, path })),
  )
  for (const item of localized) {
    expect(item.label).toBe(translate(locale, item.labelKey))
    if (locale !== 'zh-CN') expect(item.label).not.toMatch(/\p{Script=Han}/u)
  }
})

it('updates the mounted frame in every language while preserving draft DOM, menu state and active-product override', async () => {
  await act(async () => root.render(<MemoryRouter><ProductFrame
    product="long" productPath="/workspace/42?work=9" title="My manuscript {draft}" page="Overview"
    navigation={[{ label: 'My chapter', path: '/my-chapter', active: true }]}
  ><input defaultValue="unsaved author draft" /></ProductFrame></MemoryRouter>))
  const input = host.querySelector('input')!
  input.value = 'author changes'
  const menu = host.querySelector<HTMLButtonElement>('.product-frame-menu')!
  await act(async () => menu.click())
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => setLang(locale))
    const top = host.querySelector<HTMLElement>('.lf-top')!
    expect(top.querySelector('nav')?.getAttribute('aria-label')).toBe(translate(locale, 'nav.productNavigation'))
    expect(top.querySelector('.lf-brand')?.getAttribute('aria-label')).toBe(translate(locale, 'nav.returnHome'))
    expect(top.querySelector('.lf-brand small')?.textContent).toBe(translate(locale, 'nav.brandTagline'))
    expect([...top.querySelectorAll('nav a')].map(link => link.textContent)).toEqual(getProductNavigation(locale).map(item => item.label))
    expect(top.querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe('/workspace/42?work=9')
    expect(host.querySelector('.lf-sidebar nav')?.getAttribute('aria-label')).toBe(translate(locale, 'nav.pageNavigation', { title: 'My manuscript {draft}' }))
    expect(menu.textContent).toBe(translate(locale, 'nav.pageMenu'))
    expect(menu.getAttribute('aria-expanded')).toBe('true')
    expect(host.querySelector('input')).toBe(input)
    expect(input.value).toBe('author changes')
    if (locale !== 'zh-CN') expect(top.textContent).not.toMatch(/\p{Script=Han}/u)
  }
  const leaf = host.querySelector<HTMLAnchorElement>('.lf-sidebar a')!
  await act(async () => leaf.click())
  expect(menu.getAttribute('aria-expanded')).toBe('false')
})
