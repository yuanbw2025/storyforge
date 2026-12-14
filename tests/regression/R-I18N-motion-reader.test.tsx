import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import MotionDramaShowcase, { MOTION_DRAMA_SHOWCASE } from '../../src/components/motion-drama/MotionDramaShowcase'
import { motionUiTextV1 } from '../../src/i18n/motion-ui'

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

it('switches download and close controls without changing the visible or downloaded pack', async () => {
  const { title, pack } = MOTION_DRAMA_SHOWCASE
  let captured: Blob | undefined, filename = ''
  vi.spyOn(URL, 'createObjectURL').mockImplementation(value => { captured = value as Blob; return 'blob:test-motion' })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { filename = this.download })
  await act(async () => root.render(<MotionDramaShowcase />))
  const trigger = host.querySelector<HTMLButtonElement>('.motion-showcase-copy button')!
  expect(trigger.getAttribute('aria-label')).toContain(title)
  trigger.focus()
  await act(async () => trigger.click())
  const download = host.querySelector<HTMLButtonElement>('.motion-showcase-modal header button')!
  expect(download.textContent).toBe('Download Markdown')
  expect(host.querySelector('pre')?.textContent).toBe(pack)
  await act(async () => { await changeLanguage('it') })
  expect(download.textContent).toBe(motionUiTextV1('it', 'msg_6aa9c09687'))
  expect(host.querySelector('pre')?.textContent).toBe(pack)
  await act(async () => download.click())
  expect(await captured!.text()).toBe(pack)
  expect(filename).toBe(motionUiTextV1('it', 'msg_ab7d746452', { p0: title }))
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  expect(host.querySelector('[role="dialog"]')).toBeNull()
  expect(document.activeElement).toBe(trigger)
})
