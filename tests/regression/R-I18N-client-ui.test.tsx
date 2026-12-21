import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ClientUpdatePanel from '../../src/components/settings/ClientUpdatePanel'
import { changeLanguage, getLang, initializeLanguage, setLang } from '../../src/i18n'
import { NATIVE_CLIENT_MESSAGES } from '../../src/i18n/native-client'
import type { ClientUpdateState } from '../../src/lib/platform/client-updates'
import type { LangCode } from '../../src/i18n/catalog'
import { registerPendingDraftFlusherV1 } from '../../src/lib/authoring/pending-edit-coordinator'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement
let root: Root
beforeEach(() => {
  vi.stubEnv('DEV', false)
  window.history.replaceState(null, '', '/')
  setLang('zh-CN')
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  delete window.storyforgeClient
  setLang('zh-CN')
  host.remove()
  window.history.replaceState(null, '', '/')
  vi.unstubAllEnvs()
})

function bridge(initial: ClientUpdateState) {
  let update!: (value: ClientUpdateState) => void
  const client = {
    setLanguage: vi.fn(async (_value: { locale: LangCode }) => {}), getState: vi.fn(async () => initial),
    check: vi.fn(async () => initial), download: vi.fn(async () => initial), install: vi.fn(async () => initial),
    subscribe: vi.fn((listener: (state: ClientUpdateState) => void) => { update = listener; return vi.fn() }),
  }
  window.storyforgeClient = client
  return { client, update: (value: ClientUpdateState) => update(value) }
}

it('synchronizes startup and committed languages to the native bridge, preserving the same panel and pending state', async () => {
  const state: ClientUpdateState = { platform: 'windows', currentVersion: '4.0.0', status: 'available', version: '4.0.1' }
  const f = bridge(state)
  await act(async () => { await changeLanguage('en'); initializeLanguage(); root.render(<ClientUpdatePanel />) })
  const panel = host.querySelector('section')!
  expect(panel.getAttribute('aria-label')).toBe('Client updates')
  expect(host.textContent).toContain('Version 4.0.1 is available to download.')
  expect(f.client.setLanguage).toHaveBeenLastCalledWith({ locale: 'en' })
  expect(f.client.setLanguage).toHaveBeenCalledTimes(1)
  await act(async () => { await changeLanguage('fr') })
  expect(host.querySelector('section')).toBe(panel)
  expect(host.textContent).toContain(NATIVE_CLIENT_MESSAGES.fr.panelLabel)
  expect(f.client.setLanguage).toHaveBeenLastCalledWith({ locale: 'fr' })
  for (const locale of ['de', 'it', 'es'] as const) {
    await act(async () => { await changeLanguage(locale) })
    expect(host.querySelector('section')).toBe(panel)
    expect(host.textContent).toContain(NATIVE_CLIENT_MESSAGES[locale].available.replace('{version}', '4.0.1'))
    expect(f.client.setLanguage).toHaveBeenLastCalledWith({ locale })
    expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
  }
  expect(f.client.subscribe).toHaveBeenCalledTimes(1)
  expect(f.client.getState).toHaveBeenCalledTimes(1)
  expect(f.client.check).not.toHaveBeenCalled()
  expect(f.client.download).not.toHaveBeenCalled()
  expect(f.client.install).not.toHaveBeenCalled()
})

it('keeps the current UI language if native synchronization fails and does not retry on its own', async () => {
  const f = bridge({ platform: 'windows', currentVersion: '4.0.0', status: 'idle' })
  await act(async () => { await changeLanguage('en') })
  f.client.setLanguage.mockRejectedValueOnce(new Error('native bridge unavailable'))
  await expect(changeLanguage('fr')).rejects.toThrow('native bridge unavailable')
  expect(getLang()).toBe('en')
  expect(f.client.setLanguage).toHaveBeenCalledTimes(2)
  expect(f.client.check).not.toHaveBeenCalled()
})

it('keeps the last selection in the menu and storage when native writes arrive out of order', async () => {
  const f = bridge({ platform: 'macos', currentVersion: '4.0.0', status: 'idle' })
  let nativeLocale: LangCode = 'en'
  let release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  f.client.setLanguage.mockImplementation(async ({ locale }) => {
    if (locale === 'fr') await pending
    nativeLocale = locale
  })
  await act(async () => { await changeLanguage('en') })
  const older = changeLanguage('fr')
  await vi.waitFor(() => expect(f.client.setLanguage).toHaveBeenCalledWith({ locale: 'fr' }))
  expect(await changeLanguage('de')).toBe(true)
  expect(nativeLocale).toBe('de')
  release()
  expect(await older).toBe(false)
  expect(getLang()).toBe('de')
  expect(localStorage.getItem('sf_lang')).toBe('de')
  expect(nativeLocale).toBe('de')
  expect(f.client.check).not.toHaveBeenCalled()
})

it('restores the committed native language when an older command finishes after a newer choice failed', async () => {
  const f = bridge({ platform: 'windows', currentVersion: '4.0.0', status: 'idle' })
  let nativeLocale: LangCode = 'en'
  let finish!: () => void
  const pending = new Promise<void>(resolve => { finish = resolve })
  f.client.setLanguage.mockImplementation(async ({ locale }) => {
    if (locale === 'de') throw new Error('newer native selection failed')
    nativeLocale = locale
    if (locale === 'fr') await pending
  })
  await act(async () => { await changeLanguage('en') })
  const older = changeLanguage('fr')
  await vi.waitFor(() => expect(nativeLocale).toBe('fr'))
  await expect(changeLanguage('de')).rejects.toThrow('newer native selection failed')
  expect(getLang()).toBe('en')
  finish()
  expect(await older).toBe(false)
  expect(nativeLocale).toBe('en')
  expect(f.client.setLanguage.mock.calls.map(call => call[0].locale)).toEqual(['en', 'fr', 'de', 'en'])
  expect(f.client.check).not.toHaveBeenCalled()
})

it('projects a legacy native failure into the current language and confines unknown original causes to a closed diagnostic', async () => {
  const base: ClientUpdateState = { platform: 'android', currentVersion: '4.0.0', status: 'error', error: NATIVE_CLIENT_MESSAGES['zh-CN'].androidNetwork }
  const f = bridge(base)
  await act(async () => { await changeLanguage('en'); root.render(<ClientUpdatePanel />) })
  expect(host.querySelector('[role=status]')?.textContent).toBe(NATIVE_CLIENT_MESSAGES.en.androidNetwork)
  await act(async () => { await changeLanguage('de') })
  expect(host.querySelector('[role=status]')?.textContent).toBe(NATIVE_CLIENT_MESSAGES.de.androidNetwork)
  await act(async () => f.update({ ...base, error: '原始未知诊断 {untouched}' }))
  expect(host.querySelector('[role=status]')?.textContent).toBe(NATIVE_CLIENT_MESSAGES.de.unknownError)
  expect(host.querySelector('details')?.open).toBe(false)
  expect(host.querySelector('pre')?.textContent).toBe('原始未知诊断 {untouched}')
  expect(host.querySelector('pre')?.dataset.i18nOriginalDiagnostic).toBe('client-update')
  expect(f.client.check).not.toHaveBeenCalled()
})

it('retains English save-before-install protection and reprojects its failure on a later UI language change', async () => {
  const f = bridge({ platform: 'windows', currentVersion: '4.0.0', status: 'downloaded', version: '4.0.1' })
  const unregister = registerPendingDraftFlusherV1(async () => { throw new Error('private save cause') })
  try {
    await act(async () => { await changeLanguage('en'); root.render(<ClientUpdatePanel />) })
    await act(async () => [...host.querySelectorAll('button')].find(button => button.textContent === 'Install update')!.click())
    expect(f.client.install).not.toHaveBeenCalled()
    expect(host.querySelector('[role=status]')?.textContent).toBe(NATIVE_CLIENT_MESSAGES.en.actionFailed)
    await act(async () => { await changeLanguage('es') })
    expect(host.querySelector('[role=status]')?.textContent).toBe(NATIVE_CLIENT_MESSAGES.es.actionFailed)
    expect(host.textContent).not.toContain('private save cause')
  } finally { unregister() }
})

it('keeps a busy downloaded update pending while changing the warning language', async () => {
  const { client } = bridge({
    platform: 'windows', currentVersion: '4.0.0', status: 'downloaded', version: '4.0.1', updateOutcome: 'busy',
  })
  await act(async () => { await changeLanguage('en'); root.render(<ClientUpdatePanel />) })
  const status = host.querySelector('[role="status"]')!
  const messages = new Set<string>()
  for (const locale of ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const) {
    await act(async () => { await changeLanguage(locale) })
    expect(host.querySelector('[role="status"]')).toBe(status)
    const message = status.textContent ?? ''
    expect(message.trim()).not.toBe('')
    expect(message).not.toContain('/source_')
    if (locale === 'en') expect(message).toContain('Save your changes')
    if (locale === 'zh-CN') expect(message).toContain('待保存的编辑')
    else expect(message).not.toMatch(/\p{Script=Han}/u)
    messages.add(message)
  }
  expect(messages.size).toBe(6)
  expect(client.install).not.toHaveBeenCalled()
  expect(client.download).not.toHaveBeenCalled()
  expect(client.check).not.toHaveBeenCalled()
})
