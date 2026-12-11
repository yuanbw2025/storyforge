import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerStoryForgeServiceWorker, shouldRegisterStoryForgeServiceWorker } from '../../src/lib/pwa/register-service-worker'

function registerInDocument(state: DocumentReadyState) {
  const register = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { serviceWorker: { register } })
  vi.stubGlobal('location', { hostname: 'storyforge.example.com' })
  vi.spyOn(document, 'readyState', 'get').mockReturnValue(state)
  registerStoryForgeServiceWorker()
  return register
}

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('CF-20260702-13 · 本地构建禁用 PWA service worker', () => {
  it('localhost / loopback 不注册 service worker，避免本地坏 SW 劫持导航', () => {
    expect(shouldRegisterStoryForgeServiceWorker('localhost')).toBe(false)
    expect(shouldRegisterStoryForgeServiceWorker('127.0.0.1')).toBe(false)
    expect(shouldRegisterStoryForgeServiceWorker('::1')).toBe(false)
    expect(shouldRegisterStoryForgeServiceWorker('[::1]')).toBe(false)
  })

  it('线上域名仍注册 service worker，保留 PWA 能力', () => {
    expect(shouldRegisterStoryForgeServiceWorker('storyforge.example.com')).toBe(true)
    expect(shouldRegisterStoryForgeServiceWorker('storyforge.vercel.app')).toBe(true)
  })
})

describe('production service worker registration', () => {
  it('registers immediately when the lazy application entry loads after the page', () => {
    const register = registerInDocument('complete')
    expect(register).toHaveBeenCalledExactlyOnceWith('/storyforge/sw.js', { scope: '/storyforge/' })
  })

  it('registers once after page load when the application is already running', () => {
    const register = registerInDocument('loading')
    expect(register).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('load'))
    window.dispatchEvent(new Event('load'))
    expect(register).toHaveBeenCalledTimes(1)
  })
})
