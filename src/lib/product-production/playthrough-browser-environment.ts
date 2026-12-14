import type { ProductPlaythroughBrowserEnvironmentV1 } from './quality-receipts'

export function captureProductPlaythroughBrowserEnvironmentV1(): ProductPlaythroughBrowserEnvironmentV1 {
  const userAgent = navigator.userAgent || 'unknown-browser'
  const browserName = /Edg\//.test(userAgent) ? 'edge'
    : /Chrome\//.test(userAgent) ? 'chromium'
      : /Firefox\//.test(userAgent) ? 'firefox'
        : /Safari\//.test(userAgent) ? 'safari' : 'browser'
  return {
    browserName,
    browserVersion: userAgent,
    platform: navigator.platform || 'desktop',
    viewport: { width: Math.max(1, window.innerWidth), height: Math.max(1, window.innerHeight) },
  }
}
