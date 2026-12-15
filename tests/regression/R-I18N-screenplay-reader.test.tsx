import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import ScreenplayShowcase, { SCREENPLAY_SHOWCASES } from '../../src/components/screenplay/ScreenplayShowcase'
import { screenplayUiTextV1 } from '../../src/i18n/screenplay-ui'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
beforeEach(async () => {
  await changeLanguage('en')
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  setLang('zh-CN')
  vi.restoreAllMocks()
})

it('keeps Fountain and its original filename while localizing the open reader', async () => {
  const { title, fountain } = SCREENPLAY_SHOWCASES[0]
  let payload: Blob | undefined, name = ''
  vi.spyOn(URL, 'createObjectURL').mockImplementation(value => { payload = value as Blob; return 'blob:test-screenplay' })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { name = this.download })
  await act(async () => root.render(<ScreenplayShowcase />))
  const trigger = host.querySelector<HTMLButtonElement>('article button')!
  expect(trigger.getAttribute('aria-label')).toContain(title)
  await act(async () => trigger.click())
  const download = host.querySelector<HTMLButtonElement>('[role="dialog"] header button')!
  expect(download.textContent).toBe('Download Fountain')
  expect(host.querySelector('pre')?.textContent).toBe(fountain)
  await act(async () => { await changeLanguage('es') })
  expect(download.textContent).toBe(screenplayUiTextV1('es', 'msg_be2587a89f'))
  expect(host.querySelector('#screenplay-reader-title')?.textContent).toBe(title)
  expect(host.querySelector('pre')?.textContent).toBe(fountain)
  await act(async () => download.click())
  expect(await payload!.text()).toBe(fountain)
  expect(name).toBe(title + '.fountain')
})
