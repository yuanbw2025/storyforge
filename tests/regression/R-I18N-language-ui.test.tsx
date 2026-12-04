import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import LanguageSelector from '../../src/components/settings/LanguageSelector'
import StartupFailure from '../../src/components/system/StartupFailure'
import { changeLanguage, getLang, setLang, useTranslation } from '../../src/i18n'
import { CORE_CATALOGS } from '../../src/i18n/resources'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: Root
let host: HTMLDivElement
beforeEach(() => {
  vi.stubEnv('DEV', true)
  window.history.replaceState(null, '', '/')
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

it('keeps incomplete languages out of ordinary and production settings', async () => {
  await act(async () => root.render(<LanguageSelector />))
  expect(host.querySelector('select')).toBeNull()
  window.history.replaceState(null, '', '/?i18nPreview=1')
  vi.stubEnv('DEV', false)
  await act(async () => root.render(<LanguageSelector />))
  expect(host.querySelector('select')).toBeNull()
})

it('changes an explicit development preview atomically without remounting an author draft', async () => {
  window.history.replaceState(null, '', '/?i18nPreview=1')
  function Example() {
    const { t } = useTranslation()
    return <><input defaultValue="unsaved author draft" aria-label="author draft" /><LanguageSelector /><button>{t('common.save')}</button></>
  }
  await act(async () => root.render(<Example />))
  const draft = host.querySelector('input')!
  draft.value = 'still unsaved'
  const selector = host.querySelector('select')!
  expect([...selector.options].map(option => option.value)).toEqual(SUPPORTED_LOCALES)
  await act(async () => {
    selector.value = 'de'
    selector.dispatchEvent(new Event('change', { bubbles: true }))
    await vi.waitFor(() => expect(getLang()).toBe('de'))
  })
  expect(host.textContent).toContain('Speichern')
  expect(host.textContent).toContain(CORE_CATALOGS.de.language.previewNotice)
  expect(host.querySelector('input')).toBe(draft)
  expect(draft.value).toBe('still unsaved')
  expect(document.documentElement.lang).toBe('de')
  expect(localStorage.getItem('sf_lang')).toBe('de')
})

it.each(SUPPORTED_LOCALES)('localizes %s startup failure while retaining the explicitly labeled original diagnostic', async locale => {
  window.history.replaceState(null, '', '/?i18nPreview=1')
  const retry = vi.fn()
  const originalDiagnostic = '原始诊断：版本不匹配'
  await act(async () => { await changeLanguage(locale); root.render(<StartupFailure message={originalDiagnostic} onRetry={retry} />) })
  expect(host.querySelector('h1')?.textContent).toBe(CORE_CATALOGS[locale].startup.title)
  expect(host.querySelector('summary')?.textContent).toBe(CORE_CATALOGS[locale].startup.diagnostics)
  expect(host.querySelector('details')?.open).toBe(false)
  expect(host.querySelector('pre')?.textContent).toBe(originalDiagnostic)
  if (locale !== 'zh-CN') {
    expect(host.querySelector('h1')?.textContent).not.toMatch(/\p{Script=Han}/u)
    expect(host.querySelector('p')?.textContent).not.toMatch(/\p{Script=Han}/u)
  }
  await act(async () => host.querySelector('button')!.click())
  expect(retry).toHaveBeenCalledTimes(1)
})
