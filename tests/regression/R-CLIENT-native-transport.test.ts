import { changeLanguage, getLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { preserveProjectUiMessage, projectUiMessageText } from '../../src/i18n/project-message-state'
import { fetchOpenAIModels } from '../../src/lib/ai/model-list'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import { describe, expect, it, vi } from 'vitest'
import { createAndroidFetch } from '../../src/lib/platform/android-fetch'

function fixture() {
  const native = {
    open: vi.fn<import('../../src/lib/platform/android-fetch').NativeHttp['open']>()
      .mockResolvedValue({ status: 200, headers: { 'content-type': 'text/event-stream' } }),
    read: vi.fn<() => Promise<{ done: boolean; data?: string }>>(),
    cancel: vi.fn(async () => {}),
  }
  const browser = vi.fn(async () => new Response('local'))
  return { native, browser, fetch: createAndroidFetch(native, browser, 'https://localhost') }
}
describe('Android native streaming boundary', () => {
  it('preserves the address rejection when listing models or testing a connection without sending', async () => {
    const original = getLang(), f = fixture()
    try {
      const base = 'http://127.0.0.1:1234/v1'
      const failure: unknown = await fetchOpenAIModels({ baseUrl: base, fetchImpl: f.fetch }).catch(error => error)
      if (!(failure instanceof Error)) throw new Error('Expected an address rejection')
      const feedback = preserveProjectUiMessage(failure, failure.message)
      for (const locale of SUPPORTED_LOCALES) {
        await changeLanguage(locale)
        const expected = projectCopyTranslator(locale).text('/source_c0f27a99310ed2d12e320a71', {
          p0: 'Android', p1: locale === 'zh-CN' ? ' HTTPS' : 'HTTPS',
        })
        expect(projectUiMessageText(feedback, locale)).toBe(expected)
        for (const baseUrl of [base, 'https://user@example.invalid/v1']) {
          for (const provider of ['custom', 'ollama'] as const) {
            await expect(fetchOpenAIModels({ baseUrl, provider, fetchImpl: f.fetch })).rejects.toThrow(expected)
          }
          await expect(f.fetch(baseUrl + '/chat/completions', { method: 'POST' })).rejects.toThrow(expected)
        }
      }
      expect(f.native.open).not.toHaveBeenCalled()
      expect(f.browser).not.toHaveBeenCalled()
    } finally { await changeLanguage(original) }
  }, 20_000)
  it('keeps the connectivity hint for transport failures after a valid address check', async () => {
    const f = fixture()
    f.native.open.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(fetchOpenAIModels({ baseUrl: 'https://example.invalid/v1', fetchImpl: f.fetch }))
      .rejects.toThrow(/CORS/)
    expect(f.native.open).toHaveBeenCalledTimes(1)
    expect(f.browser).not.toHaveBeenCalled()
  })
  it('uses the active language for local rejections and for an interrupted stream without resending', async () => {
    const original = getLang(), f = fixture()
    try {
      await changeLanguage('en')
      await expect(f.fetch('http://example.invalid/v1')).rejects.toThrow(
        'The Android model service requires an HTTPS address without a username or password.')
      expect(f.native.open).not.toHaveBeenCalled()
      let interrupt!: () => void
      f.native.read.mockReturnValueOnce(new Promise((_, reject) => { interrupt = () => reject(new Error('private')) }))
      const response = await f.fetch('https://example.invalid/v1')
      const pending = response.text()
      await changeLanguage('es')
      interrupt()
      await expect(pending).rejects.toThrow(projectCopyTranslator('es').text('/source_ae4c1e5809f375ce38d15191', {p0:'[Android]'}))
      expect(f.native.cancel).toHaveBeenCalledTimes(1)
      expect(f.native.open).toHaveBeenCalledTimes(1)
      expect(f.browser).not.toHaveBeenCalled()
    } finally { await changeLanguage(original) }
  }, 12_000)
  it('streams split UTF-8 chunks and propagates credentials only to the configured HTTPS request', async () => {
    const f = fixture()
    const encoded = new TextEncoder().encode('data: 中文\n\n')
    const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
    f.native.read.mockResolvedValueOnce({ done: false, data: encode(encoded.slice(0, 7)) })
      .mockResolvedValueOnce({ done: false, data: encode(encoded.slice(7)) }).mockResolvedValue({ done: true })
    const response = await f.fetch('https://api.example.com/v1', { method: 'POST', headers: { Authorization: 'Bearer test-only' }, body: '{}' })
    expect(await response.text()).toBe('data: 中文\n\n')
    expect(f.native.open).toHaveBeenCalledTimes(1)
    expect(f.native.open.mock.calls[0][0]).toMatchObject({ url: 'https://api.example.com/v1', method: 'POST' })
    expect(new Headers(f.native.open.mock.calls[0][0].headers).get('authorization')).toBe('Bearer test-only')
    expect(f.browser).not.toHaveBeenCalled()
  })
  it('cancels a dispatched stream without replaying it', async () => {
    const f = fixture(); const controller = new AbortController()
    f.native.read.mockImplementation(() => new Promise(() => {}))
    const response = await f.fetch('https://api.example.com/v1', { signal: controller.signal })
    const reading = response.text(); controller.abort()
    await expect(reading).rejects.toThrow()
    expect(f.native.cancel).toHaveBeenCalled(); expect(f.native.open).toHaveBeenCalledTimes(1)
  })
  it('binds an explicit cross-origin MCP request to the native window origin', async () => {
    const f = fixture()
    f.native.read.mockResolvedValue({ done: true })
    const response = await f.fetch('https://relay.example.com/mcp/device/open', {
      method: 'POST', mode: 'cors', credentials: 'omit', headers: { Origin: 'https://unrelated.example.com' }, body: '{}',
    })
    await response.text()
    expect(f.native.open).toHaveBeenCalledOnce()
    expect(f.native.open.mock.calls[0][0].headers.origin).toBe('https://localhost')
    expect(f.browser).not.toHaveBeenCalled()
  })
  it('never submits an already aborted request or falls back after an unknown native error', async () => {
    const f = fixture(); const controller = new AbortController(); controller.abort()
    await expect(f.fetch('https://api.example.com/v1', { signal: controller.signal })).rejects.toThrow()
    expect(f.native.open).not.toHaveBeenCalled()
    f.native.open.mockRejectedValueOnce(new Error('unknown'))
    await expect(f.fetch('https://api.example.com/v1')).rejects.toThrow('unknown')
    expect(f.native.open).toHaveBeenCalledTimes(1); expect(f.browser).not.toHaveBeenCalled()
  })
  it('keeps local assets in WebView and refuses cleartext credential transport', async () => {
    const f = fixture()
    expect(await (await f.fetch('/storyforge/assets/file.json')).text()).toBe('local')
    await expect(f.fetch('http://example.com/v1')).rejects.toThrow('HTTPS')
    expect(f.native.open).not.toHaveBeenCalled()
  })
})
