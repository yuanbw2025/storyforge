import { getProjectCopy } from '../../i18n/project-copy-browser'
import { createNativeFetch, type NativeHttp } from './android-fetch'

/** Only existing model endpoints use native HTTP. Assets, fixed local proxies,
 * telemetry, downloads and all ordinary browser builds retain their transport. */
export function createDesktopFetch(native: NativeHttp, browserFetch: typeof fetch, origin: string): typeof fetch {
  const nativeFetch = createNativeFetch(native, browserFetch, origin, {
    get label() { return getProjectCopy().text('/source_a3dc386f84de1e1f71fce395') },
    allowHttp: true,
  })
  return (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), origin)
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined))
    if (headers.has('x-storyforge-image-adapter')) {
      if (headers.get('x-storyforge-image-adapter') !== 'work-cover-b64-sync-v1' || method !== 'POST'
        || url.protocol !== 'https:' || url.hostname !== 'apihub.agnes-ai.com' || url.port
        || url.pathname !== '/v1/images/generations' || /[?#]/.test(url.href) || url.username || url.password)
        throw new TypeError(getProjectCopy().text('/source_b7d9003cbaefe5862da260c1'))
      return nativeFetch(input, init)
    }
    if (url.origin !== origin && ['https:', 'http:'].includes(url.protocol) && ['GET', 'POST'].includes(method)
        && /\/(?:models|embeddings|chat\/completions|messages|responses)\/?$/.test(url.pathname)) return nativeFetch(input, init)
    return browserFetch(input, init)
  }
}

export function installDesktopFetch(): void {
  if (window.storyforgeClient?.http) {
    window.fetch = createDesktopFetch(window.storyforgeClient.http, window.fetch.bind(window), location.origin)
  }
}
