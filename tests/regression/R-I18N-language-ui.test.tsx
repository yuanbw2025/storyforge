import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import LanguageSelector from '../../src/components/settings/LanguageSelector'
import StartupFailure from '../../src/components/system/StartupFailure'
import { changeLanguage, getLang, setLang, useTranslation } from '../../src/i18n'
import { CORE_CATALOGS } from '../../src/i18n/resources'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { readInitialBrowserLocale } from '../../src/i18n/browser-locale'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: Root
let host: HTMLDivElement
let manifest: HTMLLinkElement
beforeEach(() => {
  vi.stubEnv('DEV', false)
  window.history.replaceState(null, '', '/')
  setLang('zh-CN')
  manifest = document.createElement('link')
  manifest.rel = 'manifest'
  manifest.href = '/storyforge/manifest.webmanifest'
  document.head.append(manifest)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  manifest.remove()
  setLang('zh-CN')
  window.history.replaceState(null, '', '/')
  vi.unstubAllEnvs()
})

it('offers the same six choices in account access and settings without a preview URL', async () => {
  await act(async () => root.render(<><LanguageSelector compact /><LanguageSelector /></>))
  const controls = [...host.querySelectorAll('select')]
  expect(controls).toHaveLength(2)
  for (const select of controls) expect([...select.options].map(option => option.value)).toEqual(SUPPORTED_LOCALES)
  expect(host.querySelector('[role="note"]')).toBeNull()
})

it('switches and restores all six choices without a page reload or remounting the editor', async () => {
  function Example() {
    const { t } = useTranslation()
    return <><input defaultValue="unsaved author draft" aria-label="author draft" /><LanguageSelector /><button>{t('common.save')}</button></>
  }
  await act(async () => root.render(<Example />))
  const draft = host.querySelector('input')!
  draft.value = 'still unsaved'
  const selector = host.querySelector('select')!
  expect([...selector.options].map(option => option.value)).toEqual(SUPPORTED_LOCALES)
  for (const locale of ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const) {
    await act(async () => {
      selector.value = locale
      selector.dispatchEvent(new Event('change', { bubbles: true }))
      await vi.waitFor(() => expect(getLang()).toBe(locale), { timeout: 4000 })
    })
    expect(host.querySelector('button')?.textContent).toBe(CORE_CATALOGS[locale].common.save)
    expect(selector.getAttribute('aria-label')).toBe(CORE_CATALOGS[locale].language.select)
    expect(host.querySelector('input')).toBe(draft)
    expect(draft.value).toBe('still unsaved')
    expect(document.documentElement.lang).toBe(locale)
    expect(new URL(manifest.href).pathname).toBe('/storyforge/manifest.' + locale + '.webmanifest')
    expect(localStorage.getItem('sf_lang')).toBe(locale)
    expect(readInitialBrowserLocale()).toBe(locale)
  }
}, 25_000) // One mounted editor, six cold locale loads with a 4s limit each.

it.each(SUPPORTED_LOCALES)('localizes %s startup failure while retaining the explicitly labeled original diagnostic', async locale => {
  const retry = vi.fn()
  const originalDiagnostic = '原始诊断：版本不匹配'
  await act(async () => { await changeLanguage(locale); root.render(<StartupFailure message={originalDiagnostic} onRetry={retry} />) })
  expect(host.querySelector('h1')?.textContent).toBe(CORE_CATALOGS[locale].startup.title)
  expect(host.querySelector('p')?.textContent).toBe(CORE_CATALOGS[locale].startup.blocked)
  expect(host.querySelector('summary')?.textContent).toBe(CORE_CATALOGS[locale].startup.diagnostics)
  expect(host.querySelector('details')?.open).toBe(false)
  expect(host.querySelector('pre')?.textContent).toBe(originalDiagnostic)
  if (locale !== 'zh-CN') {
    expect(host.querySelector('h1')?.textContent).not.toMatch(/\p{Script=Han}/u)
    expect(host.querySelector('p')?.textContent).not.toMatch(/\p{Script=Han}/u)
  }
  await act(async () => host.querySelector('button')!.click())
  expect(retry).toHaveBeenCalledTimes(1)

  await act(async () => root.render(<StartupFailure message={originalDiagnostic} versionMismatch onRetry={retry} />))
  expect(host.querySelector('p')?.textContent).toBe(CORE_CATALOGS[locale].startup.versionMismatch)
  expect(host.querySelector('pre')?.textContent).toBe(originalDiagnostic)
  expect(host.querySelector('details')?.open).toBe(false)
  expect(retry).toHaveBeenCalledTimes(1)
})
