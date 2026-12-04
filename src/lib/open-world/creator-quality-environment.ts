import type { TextOpenWorldCreatorGrayboxEnvironmentV1 } from './creator-quality-contract'

export function captureTextOpenWorldCreatorBrowserEnvironment(): TextOpenWorldCreatorGrayboxEnvironmentV1 {
  const clientHints = (navigator as Navigator & {
    userAgentData?: { brands?: Array<{ brand: string }>; platform?: string }
  }).userAgentData
  return {
    browserName: clientHints?.brands?.map(brand => brand.brand).join(', ') || 'browser',
    browserVersion: navigator.userAgent,
    platform: clientHints?.platform || navigator.platform || 'unknown',
    viewport: { width: window.innerWidth, height: window.innerHeight },
  }
}
