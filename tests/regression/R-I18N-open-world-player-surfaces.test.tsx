import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeAll, expect, it, vi } from 'vitest'
import { changeLanguage, prepareLocale } from '../../src/i18n'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import TextOpenWorldScenePanel from '../../src/components/text-game/TextOpenWorldScenePanel'
import { createTextOpenWorldActionRegistryV1 } from '../../src/lib/open-world/action-registry'
import { projectTextOpenWorldScenesV1 } from '../../src/lib/open-world/scene-projection'
import { createInitialTextOpenWorldSessionProjectionV1, deriveTextOpenWorldContextsV1 } from '../../src/lib/open-world/session-projection'
import { createTextOpenWorldVNextP9Fixture } from '../helpers/text-open-world-vnext-fixture'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeAll(async () => {
  for (const locale of ['zh-CN', 'en', 'fr'] as const) await prepareLocale(locale)
}, 20_000)

it('switches an existing scene boundary notice while keeping author text, the active input and the original action boundary', async () => {
  const oldUrl = location.href
  history.replaceState(null, '', '/?i18nPreview=1')
  const host = document.createElement('div'), root = createRoot(host)
  document.body.append(host)
  const onExecute = vi.fn()
  try {
    await changeLanguage('en')
    const runtime = createTextOpenWorldVNextP9Fixture()
    const snapshot = createInitialTextOpenWorldSessionProjectionV1(runtime)
    const projection = projectTextOpenWorldScenesV1(snapshot)
    const action = createTextOpenWorldActionRegistryV1(runtime)
      .project(deriveTextOpenWorldContextsV1(snapshot).action)
      .find(row => row.action.key === 'action.accept-main')!
    const before = JSON.stringify({ runtime, snapshot, projection, action })
    await act(async () => root.render(createElement(TextOpenWorldScenePanel, {
      sessionKey: 'i18n-existing-scene-notice', eventSequence: 0,
      projection, availableActions: [{ ...action, available: true, validTargetKeys: [] }],
      feedback: null, busy: false,
      fallback: { regionTitle: '作者地区', locationTitle: 'Lieu 原字', description: 'Author scene', playerName: 'Auteur' },
      onExecute,
    })))
    const input = host.querySelector<HTMLInputElement>('#text-open-world-natural-command')!
    const typed = 'Je reste ici / 作者原字 {p0}'
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, typed)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const choice = Array.from(host.querySelectorAll<HTMLButtonElement>('[data-testid="text-open-world-fixed-choices"] button'))
      .find(button => button.textContent?.includes('接下盐渠委托'))!
    expect(choice).toBeTruthy()
    await act(async () => choice.click())
    const notice = () => host.querySelector('[data-testid="text-open-world-input-notice"]')?.textContent
    const key = '/source_4c228bf7fd5520c1f28931c3'
    expect(notice()).toBe(projectCopyTranslator('en').text(key, { p0: action.action.label }))
    await act(async () => { expect(await changeLanguage('fr')).toBe(true) })
    expect(notice()).toBe(projectCopyTranslator('fr').text(key, { p0: action.action.label }))
    expect(notice()).not.toContain('当前没有合法目标')
    expect(host.querySelector('#text-open-world-natural-command')).toBe(input)
    expect(input.value).toBe(typed)
    expect(choice.textContent).toContain('接下盐渠委托')
    expect(JSON.stringify({ runtime, snapshot, projection, action })).toBe(before)
    expect(onExecute).not.toHaveBeenCalled()
  } finally {
    await act(async () => root.unmount())
    host.remove()
    await changeLanguage('zh-CN')
    history.replaceState(null, '', oldUrl)
  }
})
