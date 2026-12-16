import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { useAIConfigStore } from '../../src/stores/ai-config'
import EmbeddingConfigCard from '../../src/components/settings/EmbeddingConfigCard'

const previousUrl = location.href, previousAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT'), previousEmbedding = useAIConfigStore.getState().embedding
beforeAll(() => { Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true); history.replaceState(null, '', '/?i18nPreview=1'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })) })
afterAll(async () => {
  useAIConfigStore.setState({ embedding: previousEmbedding }); await changeLanguage('zh-CN')
  expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', previousUrl)
  if (previousAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', previousAct)
})
it('switches all five preset captions while preserving the existing form, focus and arbitrary custom model configuration', async () => {
  await changeLanguage('en')
  useAIConfigStore.setState({ embedding: { ...previousEmbedding, enabled: true, provider: 'custom', baseUrl: 'https://example.invalid/v1', model: 'initial-model', apiKey: '' } })
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host)
  try {
    await act(async () => root.render(<EmbeddingConfigCard />))
    const details = host.querySelector('details')!; details.open = true
    const buttons = [...host.querySelectorAll('button')]; expect(buttons).toHaveLength(5)
    const inputs = [...host.querySelectorAll('input')], model = inputs.filter(n => n.type === 'text')[1], custom = 'User 模型 français {keep} 😀'
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(model, custom); model.dispatchEvent(new Event('input', { bubbles: true })); model.dispatchEvent(new Event('change', { bubbles: true })) })
    expect(useAIConfigStore.getState().embedding.model).toBe(custom); model.focus()
    const before = JSON.stringify(useAIConfigStore.getState().embedding), english = buttons.map(n => n.textContent)
    for (const locale of ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect([...host.querySelectorAll('button')]).toEqual(buttons); expect([...host.querySelectorAll('input')]).toEqual(inputs)
      expect(host.querySelector('details')).toBe(details); expect(details.open).toBe(true); expect(document.activeElement).toBe(model)
      expect(model.value).toBe(custom); expect(JSON.stringify(useAIConfigStore.getState().embedding)).toBe(before)
      if (locale !== 'zh-CN') expect(buttons.map(n => n.textContent).join('')).not.toMatch(/\p{Script=Han}/u)
      if (locale !== 'en') expect(buttons.map(n => n.textContent)).not.toEqual(english)
    }
  } finally { await act(async () => root.unmount()); host.remove() }
})

it('shows the key rotation deadline only for SiliconFlow embedding targets without inspecting or replacing the credential', async () => {
  const host = document.createElement('div')
  const root = createRoot(host)
  const select = async (baseUrl: string) => {
    await act(async () => {
      useAIConfigStore.setState({ embedding: { ...previousEmbedding, enabled: true, provider: 'custom', model: 'BAAI/bge-m3', baseUrl, apiKey: '' } })
    })
  }
  try {
    await select('https://api.siliconflow.cn/v1/')
    await act(async () => root.render(<EmbeddingConfigCard />))
    const before = useAIConfigStore.getState().embedding
    for (const locale of ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const) {
      await act(async () => { await changeLanguage(locale) })
      const note = host.querySelector('[role="note"]')
      expect(note?.id).toBeTruthy()
      expect(note?.textContent).toContain('2027-01-01')
      expect(note?.textContent).toContain('2026-12-09 20:00')
      expect(host.querySelector('input[type="password"]')?.getAttribute('aria-describedby')).toBe(note?.id)
      expect(useAIConfigStore.getState().embedding).toBe(before)
      if (locale !== 'zh-CN') expect(note?.textContent).not.toMatch(/\p{Script=Han}/u)
    }
    await select('/siliconflow-proxy/v1')
    expect(host.textContent).toContain('2027-01-01')
    for (const address of [
      'https://example.invalid/v1', 'https://api.siliconflow.cn.example.invalid/v1',
      'https://api.siliconflow.com/v1', 'https://api.siliconflow.cn/v1?other=1',
      'https://api.siliconflow.cn/v1/private', '/glm-proxy/api/paas/v4', '/siliconflow-proxy/v1/custom',
    ]) {
      await select(address)
      expect(host.textContent).not.toContain('2027-01-01')
      expect(host.querySelector('input[type="password"]')?.hasAttribute('aria-describedby')).toBe(false)
    }
  } finally { await act(async () => root.unmount()) }
})
