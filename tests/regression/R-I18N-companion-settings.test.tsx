import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import CompanionSettings from '../../src/components/agent/CompanionSettings'
import { useCompanionStore, COMPANION_KEY } from '../../src/stores/companion'
import { DEFAULT_COMPANION } from '../../src/lib/longform-voice/contract'
import { MasterUIErrorV1 } from '../../src/i18n/master-ui-errors'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayMasterUI } from '../../src/i18n/master-ui'
import { displayVoiceError } from '../../src/i18n/voice-errors'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const originalShowModal = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'showModal')
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  const preferences = structuredClone(DEFAULT_COMPANION)
  preferences.inputMode = preferences.outputMode = 'service'
  preferences.input.baseUrl = preferences.output.baseUrl = 'https://fixture.invalid/v1'
  preferences.input.model = preferences.output.model = 'Original 原文 {model}'
  useCompanionStore.setState({ preferences, storageError: '', storageErrorCause: undefined })
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: vi.fn() })
  vi.stubGlobal('speechSynthesis', { getVoices: () => [], addEventListener: vi.fn(), removeEventListener: vi.fn() })
  vi.stubGlobal('navigator', {})
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('SETTINGS_TEST_FORBIDS_NETWORK') }))
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled()
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
  if (originalShowModal) Object.defineProperty(HTMLDialogElement.prototype, 'showModal', originalShowModal)
  else Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  setLang('zh-CN'); window.history.replaceState(null, '', '/')
})
it.each(SUPPORTED_LOCALES)('%s changes all settings labels while preserving edited controls and uses finite errors for unsupported devices and storage failure', async locale => {
  await act(async () => root.render(<CompanionSettings onClose={vi.fn()} />))
  const address = host.querySelector<HTMLInputElement>('input[placeholder="http://localhost:8000/v1"]')!
  address.focus(); address.setSelectionRange(3, 10)
  const before = JSON.stringify(useCompanionStore.getState().preferences)
  await act(async () => { await changeLanguage(locale) })
  expect(host.querySelector('input[placeholder="http://localhost:8000/v1"]')).toBe(address)
  expect(document.activeElement).toBe(address); expect(address.selectionStart).toBe(3); expect(address.selectionEnd).toBe(10)
  expect(JSON.stringify(useCompanionStore.getState().preferences)).toBe(before)
  expect(host.querySelector('h2')?.textContent).toBe(displayMasterUI(locale, 'companionSettingsTitle'))
  if (locale !== 'zh-CN') expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
  const refresh = [...host.querySelectorAll('button')].find(button => button.textContent === displayMasterUI(locale, 'companionRefreshMicrophones'))!
  await act(async () => refresh.click())
  expect(host.querySelector('[role=alert] p')?.textContent).toBe(displayVoiceError(locale, 'deviceAccessUnsupported'))
  expect(host.querySelector('details')).toBeNull()
  const diagnostic = new DOMException('Exact storage 原始诊断', 'QuotaExceededError')
  const persist = vi.fn(() => { throw diagnostic })
  vi.stubGlobal('localStorage', { getItem: vi.fn(() => null), setItem: persist })
  await act(async () => host.querySelector<HTMLInputElement>('input[type=checkbox]')!.click())
  const failure = useCompanionStore.getState().storageErrorCause
  expect(failure).toBeInstanceOf(MasterUIErrorV1)
  expect(useCompanionStore.getState().storageError).toBe(displayMasterUI('zh-CN', 'companionStorage'))
  expect(persist).toHaveBeenCalledWith(COMPANION_KEY, expect.any(String))
  // A fresh dialog clears only its private device error, retaining the store's
  // finite failure identity and exact external diagnostic.
  await act(async () => { root.unmount(); root = createRoot(host); root.render(<CompanionSettings onClose={vi.fn()} />) })
  expect(host.querySelector('[role=alert] p')?.textContent).toBe(displayMasterUI(locale, 'companionStorage'))
  expect(host.querySelector('[data-i18n-original-diagnostic=master]')?.textContent).toBe(diagnostic.message)
  expect(host.querySelector('details')?.open).toBe(false)
  expect(useCompanionStore.getState().storageErrorCause).toBe(failure)
})
