import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import PromptInitializationNotice from '../../src/components/settings/prompt/PromptInitializationNotice'
import { changeLanguage, setLang, translate } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { usePromptStore } from '../../src/stores/prompt'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const original = usePromptStore.getState()
let root: Root
let host: HTMLDivElement
beforeEach(() => {
  vi.stubEnv('DEV', true)
  window.history.replaceState(null, '', '/')
  setLang('zh-CN')
  usePromptStore.setState({ ...original, initializationIssue: null }, true)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  usePromptStore.setState(original, true)
  setLang('zh-CN')
  window.history.replaceState(null, '', '/')
  vi.unstubAllEnvs()
})

it.each(SUPPORTED_LOCALES)('shows %s initialization recovery without exposing raw errors', async locale => {
  expect(await changeLanguage(locale)).toBe(true)
  const retry = vi.fn(async () => { throw new Error('原始私有诊断，不应泄漏到系统文案') })
  usePromptStore.setState({ loaded: false, initializationIssue: 'identityConflict', init: retry })
  await act(async () => root.render(<PromptInitializationNotice />))
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(translate(locale, 'promptLibrary.identityConflict'))
  expect(host.querySelector('button')?.textContent).toBe(translate(locale, 'common.retry'))
  await act(async () => host.querySelector('button')!.click())
  expect(retry).toHaveBeenCalledTimes(1)
  expect(host.textContent).not.toContain('原始私有诊断')
  if (locale !== 'zh-CN') expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
})

it('keeps draft DOM while retrying and removes the notice after a successful load', async () => {
  let finish!: () => void
  const pending = new Promise<void>(resolve => { finish = resolve })
  const retry = vi.fn(async () => { await pending; usePromptStore.setState({ loaded: true, initializationIssue: null }) })
  usePromptStore.setState({ loaded: false, initializationIssue: 'initializationFailed', init: retry })
  await act(async () => root.render(<><input defaultValue="original draft" /><PromptInitializationNotice /></>))
  const input = host.querySelector('input')!
  input.value = 'still unsaved'
  await act(async () => host.querySelector('button')!.click())
  expect(host.querySelector('button')?.disabled).toBe(true)
  expect(host.querySelector('button')?.textContent).toBe(translate('zh-CN', 'promptLibrary.loading'))
  await act(async () => { finish(); await pending })
  expect(host.querySelector('[role="alert"]')).toBeNull()
  expect(host.querySelector('input')).toBe(input)
  expect(input.value).toBe('still unsaved')
})
