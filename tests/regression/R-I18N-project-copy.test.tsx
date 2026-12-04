import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { changeLanguage, getLang, prepareLocale, setLang } from '../../src/i18n'
import { isProjectCopyLocalePrepared, projectCopyTranslator } from '../../src/i18n/project-copy'
import { ProjectCopyMessage } from '../../src/i18n/project-copy-react'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeAll(async () => {
  vi.stubEnv('DEV', true)
  window.history.replaceState(null, '', '/?i18nPreview=1')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
  await prepareLocale('zh-CN')
})
afterAll(() => {
  setLang('zh-CN')
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('uses generated resources through the existing switch and retains author nodes when word order changes', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const title = '作者原文 / texte français {p1}'
  try {
    await act(async () => root.render(<ProjectCopyMessage id="/source_73338fe506069ce531119f10"
      params={{ p0: <input defaultValue={title} />, p1: <strong>能力</strong> }} />))
    const input = host.querySelector('input')!
    input.value = '用户正在编辑 / Author draft'
    expect(host.firstChild).toBe(input)
    await act(async () => { expect(await changeLanguage('en')).toBe(true) })
    expect(getLang()).toBe('en')
    expect(host.textContent).toBe('能力 of ')
    expect(host.querySelector('input')).toBe(input)
    expect(input.value).toBe('用户正在编辑 / Author draft')
    const capturedEnglish = projectCopyTranslator('en')
    expect(capturedEnglish.text('/source_ea7a13a92d8a6e484225ca53')).toBe('Save')
    await act(async () => { expect(await changeLanguage('fr')).toBe(true) })
    expect(host.textContent).toBe('能力 de ')
    expect(projectCopyTranslator('fr').text('/source_ea7a13a92d8a6e484225ca53')).toBe('Enregistrer')
    expect(host.querySelector('input')).toBe(input)
    expect(input.value).toBe('用户正在编辑 / Author draft')
    expect(capturedEnglish.text('/source_73338fe506069ce531119f10', { p0: title, p1: 10000 })).toBe('10000 of ' + title)
  } finally {
    await act(async () => root.unmount())
    host.remove()
  }
})

it('keeps a not-yet-loaded language out of the synchronous commit path', () => {
  expect(isProjectCopyLocalePrepared('de')).toBe(false)
  const current = getLang()
  expect(() => setLang('de')).toThrow('I18N_LOCALE_NOT_PREPARED')
  expect(getLang()).toBe(current)
})
