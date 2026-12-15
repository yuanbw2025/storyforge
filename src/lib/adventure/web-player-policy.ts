import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import emergency from '../../i18n/emergency.json'
import { matchLocale } from '../../i18n/catalog'

export const IS_ADVENTURE_WEB_PLAYER = import.meta.env.MODE === 'adventure-player'
export const ADVENTURE_WEB_PLAYER_NOTICE = IS_ADVENTURE_WEB_PLAYER && typeof document !== 'undefined'
  ? document.getElementById('root')?.dataset.playerNotice || emergency[matchLocale(document.documentElement.lang) ?? 'en'].unavailable
  : emergency.en.unavailable

export function adventureWebPlayerStorageName(hash: string): string {
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new SfProjectCopyError("/source_3870644d792dc6dfaa088ced", '游戏包身份无效，请重新导出。')
  return `storyforge-adventure-player-v1-${hash}`
}

export function adventureWebPlayerIdentity(): string {
  return document.querySelector<HTMLMetaElement>('meta[name="storyforge-game"]')?.content ?? ''
}

export function isAdventureWebAssetPath(path: string): boolean {
  // The locally bundled PDF worker is the only module asset emitted with an .mjs extension.
  return /^assets\/[\w.-]+\.(?:js|css|woff2?|png|jpe?g|webp|svg|gif|ico)$/.test(path)
    || /^assets\/pdf\.worker-[\w-]{8}\.mjs$/.test(path)
}

/** Relative deployment below any directory; no remote media, API or traversal. */
export function isAdventureWebPlayerAssetRequest(input: string, method: string, page: string): boolean {
  try {
    const base = new URL('.', page)
    const url = new URL(input, base)
    if (!['GET', 'HEAD'].includes(method) || url.origin !== base.origin || url.username || url.password) return false
    const path = url.pathname.slice(base.pathname.length)
    return url.pathname.startsWith(base.pathname) && (isAdventureWebAssetPath(path)
      || /^(?:game\.json|media\/[a-f0-9]{64}-\d+\.bin)$/.test(path))
  } catch { return false }
}
