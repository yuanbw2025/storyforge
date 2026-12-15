import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeEach, expect, it } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import PropertiesPanel from '../../src/components/layout/PropertiesPanel'
import type { SidebarModule } from '../../src/components/layout/sidebar-tree'

const priorAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
afterAll(() => {
  if (priorAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
  else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', priorAct)
})
const originalUrl = location.href
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(async () => {
  history.replaceState(null, '', '/?i18nPreview=1')
  await changeLanguage('en')
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove()
  await changeLanguage('zh-CN'); history.replaceState(null, '', originalUrl)
})

it('all nine passive property help groups display native text and follow a language switch', async () => {
  for (const activeModule of ['worldview', 'story-design', 'power-system', 'history', 'rules', 'backup', 'export', 'settings', 'info'] as SidebarModule[]) {
    await act(async () => root.render(<PropertiesPanel activeModule={activeModule} onClose={() => undefined}/>))
    expect(host.querySelectorAll('p').length).toBeGreaterThanOrEqual(2)
    expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
  }
  const before = host.textContent, panel = host.firstElementChild
  await act(async () => { await changeLanguage('fr') })
  expect(host.firstElementChild).toBe(panel)
  expect(host.textContent).not.toBe(before)
  expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
})
