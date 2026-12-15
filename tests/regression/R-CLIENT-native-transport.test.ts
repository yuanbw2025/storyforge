import { changeLanguage, getLang } from '../../src/i18n'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import { describe, expect, it, vi } from 'vitest'
import { createAndroidFetch, type NativeHttp } from '../../src/lib/platform/android-fetch'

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
