import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ThemeSelector from '../../src/components/settings/ThemeSelector'
import { changeLanguage, setLang } from '../../src/i18n'
import { LANGUAGE_STORAGE_KEY, SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { THEME_UI_MESSAGES, themeTranslator } from '../../src/i18n/theme-ui'
import { applyStoryForgeTheme, getStoryForgeTheme, getThemeWorkspaceOpacity, setThemeWorkspaceOpacity, THEME_OPTIONS } from '../../src/lib/theme'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: ReturnType<typeof createRoot> | undefined
let host: HTMLDivElement
const opacityKey = 'storyforge-workspace-opacity-v1'
beforeEach(() => {
  history.replaceState(null, '', '/?i18nPreview=1')
  setLang('zh-CN')
  localStorage.removeItem(opacityKey)
  applyStoryForgeTheme('ember')
  host = document.createElement('div')
  document.body.append(host)
})
afterEach(async () => {
  await act(async () => { root?.unmount(); setLang('zh-CN') })
  root = undefined
  host.remove()
  vi.restoreAllMocks()
  localStorage.removeItem(opacityKey)
  applyStoryForgeTheme('ember')
  history.replaceState(null, '', '/')
})

it('preserves the current main theme catalog and retained historical identities', () => {
  const original: unknown = JSON.parse(readFileSync('tests/fixtures/i18n/theme-catalog-main-20261202.json', 'utf8'))
  expect(THEME_OPTIONS.map(({ id, name, description, group }) => ({ id, name, description, group }))).toEqual(original)
  const legacy = JSON.parse(readFileSync('tests/fixtures/i18n/theme-catalog-legacy-v1.json', 'utf8')) as { id: string }[]
  for (const theme of legacy.filter(theme => theme.id !== 'warm-xuan')) {
    expect(THEME_OPTIONS.find(current => current.id === theme.id)).toMatchObject(theme)
  }
  expect(new Set(THEME_OPTIONS.map(theme => theme.id)).size).toBe(25)
  for (const locale of SUPPORTED_LOCALES) {
    const t = themeTranslator(locale)
    for (const theme of THEME_OPTIONS) {
      expect(t(theme.nameKey)).toBe(THEME_UI_MESSAGES[locale][theme.nameKey])
      expect(t(theme.descriptionKey)).toBe(THEME_UI_MESSAGES[locale][theme.descriptionKey])
    }
    expect(t('count', { count: 1 })).not.toContain('{count}')
    expect(t('count', { count: 25 })).not.toContain('{count}')
  }
})

it('switches all actual theme content and aria text in six languages without altering selection, preferences, focus or author text', async () => {
  setThemeWorkspaceOpacity(73)
  localStorage.setItem('i18n-author-theme-fixture', '中文 original {name} <b>é</b>')
  root = createRoot(host)
  await act(async () => root!.render(createElement(ThemeSelector)))
  const select = host.querySelector('select')!
  const slider = host.querySelector<HTMLInputElement>('input[type=range]')!
  const button = host.querySelector<HTMLButtonElement>('[data-theme-swatch="ember"]')!.closest('button')!
  const originalPrefs = localStorage.getItem(opacityKey)
  const writes = vi.spyOn(Storage.prototype, 'setItem')
  for (const locale of SUPPORTED_LOCALES) {
    slider.focus()
    writes.mockClear()
    await act(async () => { await changeLanguage(locale) })
    const t = themeTranslator(locale)
    expect(host.querySelector('h3')!.textContent).toBe(t('heading'))
    expect(host.querySelector('[role=status]')!.textContent).toBe(t('current', { name: t('theme_ember_name') }))
    expect(host.querySelector('select')).toBe(select)
    expect(select.value).toBe(THEME_UI_MESSAGES['zh-CN'].group_all)
    expect(host.querySelector('input')).toBe(slider)
    expect(document.activeElement).toBe(slider)
    expect(slider.value).toBe('73')
    expect(slider.getAttribute('aria-valuetext')).toBe(new Intl.NumberFormat(locale, { style: 'percent' }).format(0.73))
    expect(host.querySelector('output')!.textContent).toBe(slider.getAttribute('aria-valuetext'))
    expect(button.getAttribute('aria-label')).toBe(t('theme_ember_name'))
    expect(button.getAttribute('aria-pressed')).toBe('true')
    const actual = [...host.querySelectorAll<HTMLButtonElement>('.theme-option')]
    expect(actual).toHaveLength(25)
    actual.forEach((node, index) => {
      const theme = THEME_OPTIONS[index]
      expect(node.querySelector('.theme-option-title')!.textContent).toBe(t(theme.nameKey))
      expect(node.querySelector('.theme-option-description')!.getAttribute('title')).toBe(t(theme.descriptionKey))
      expect(node.querySelector('.theme-sample b')!.textContent).toBe(t('sample'))
    })
    if (locale !== 'zh-CN') {
      expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
      for (const node of host.querySelectorAll('[aria-label], [title], [aria-valuetext]')) {
        for (const name of ['aria-label', 'title', 'aria-valuetext']) expect(node.getAttribute(name) ?? '').not.toMatch(/\p{Script=Han}/u)
      }
    }
    expect(getStoryForgeTheme()).toBe('ember')
    expect(getThemeWorkspaceOpacity()).toBe(73)
    expect(localStorage.getItem(opacityKey)).toBe(originalPrefs)
    expect(localStorage.getItem('i18n-author-theme-fixture')).toBe('中文 original {name} <b>é</b>')
    expect(writes.mock.calls.every(([key]) => key === LANGUAGE_STORAGE_KEY)).toBe(true)
  }
  localStorage.removeItem('i18n-author-theme-fixture')
})

it('keeps filter machine values across language changes and applies opacity/reset through the native controls', async () => {
  root = createRoot(host)
  await act(async () => root!.render(createElement(ThemeSelector)))
  const select = host.querySelector('select')!
  await act(async () => {
    select.value = THEME_UI_MESSAGES['zh-CN'].group_light
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await changeLanguage('fr')
  })
  expect(select.value).toBe(THEME_UI_MESSAGES['zh-CN'].group_light)
  expect(select.selectedOptions[0].textContent).toBe(THEME_UI_MESSAGES.fr.group_light)
  expect(host.querySelectorAll('.theme-option')).toHaveLength(THEME_OPTIONS.filter(theme => theme.group === THEME_UI_MESSAGES['zh-CN'].group_light).length)
  const landscape = host.querySelector('[data-theme-swatch="storyforge"]')!.closest('button')!
  await act(async () => landscape.click())
  expect(getStoryForgeTheme()).toBe('storyforge')
  const slider = host.querySelector<HTMLInputElement>('input[type=range]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(slider, '0')
    slider.dispatchEvent(new Event('input', { bubbles: true }))
    slider.dispatchEvent(new Event('change', { bubbles: true }))
  })
  expect(getThemeWorkspaceOpacity()).toBe(0)
  expect(host.querySelector('output')!.textContent).toBe('0 %')
  await act(async () => host.querySelector<HTMLButtonElement>('.theme-opacity-reset')!.click())
  expect(getThemeWorkspaceOpacity()).toBe(100)
})

it('binds each reviewed decorative asset to its exact bytes and keeps its original format', () => {
  const review = JSON.parse(readFileSync('tests/fixtures/i18n/theme-assets-review-v1.json', 'utf8')) as {
    version: number; assets: { path: string; bytes: number; sha256: string; kind: string }[]
  }
  expect(review.version).toBe(1)
  expect(review.assets).toHaveLength(12)
  expect(new Set(review.assets.map(asset => asset.path)).size).toBe(12)
  for (const asset of review.assets) {
    const bytes = readFileSync(asset.path)
    expect(bytes.length).toBe(asset.bytes)
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(asset.sha256)
    if (asset.kind === 'font-glyph-data') {
      expect(bytes.toString('ascii', 0, 4)).toBe('wOF2')
      expect(bytes.readUInt32BE(8)).toBe(bytes.length)
    } else if (asset.kind === 'vector-background') {
      const tree = new DOMParser().parseFromString(bytes.toString('utf8'), 'image/svg+xml')
      expect(tree.querySelector('parsererror, text, foreignObject, image')).toBeNull()
      expect(tree.documentElement.textContent?.trim()).toBe('')
    } else expect([...bytes.subarray(0, 2)]).toEqual([255, 216])
  }
})
