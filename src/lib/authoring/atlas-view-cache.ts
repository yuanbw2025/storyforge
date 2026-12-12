import { assertAtlasPaintPackageV2, type AtlasPaintPackageV2 } from '../world-map/atlas/paint-package'
import type { AtlasViewStyle } from '../world-map/atlas/view-style'
import type { AtlasSymbolStyle } from '../world-map/atlas/symbols'
import { authorViewCache } from '../storage/author-view-cache'

/** Browser-owned, disposable author-view cache. Never a world semantic table or a
 * portable project asset. Explicit paint packages remain the portable backup. */
const prefix = '/__storyforge_atlas_author_view__/'
interface Entry { owner: string; art: AtlasPaintPackageV2; error?: string; operationId?: string }
interface AtlasCacheAuthority {
  assertCurrent: (current: AtlasPaintPackageV2 | undefined) => void
  operationId?: string
}
const memory = new Map<string, Entry>()
const queues = new Map<string, Promise<unknown>>()

export function atlasViewOwnerKey(workspaceUid: string, worldNodeId: number) {
  return workspaceUid + ':map:' + worldNodeId
}

export function atlasViewModeKey(owner: string | undefined, style: AtlasViewStyle, symbols: AtlasSymbolStyle) {
  return 'storyforge-atlas-view-mode:' + owner + ':' + style + ':' + symbols
}

export const ATLAS_VIEW_MODE_CHANGED = 'storyforge-atlas-view-mode-changed-v1'
export const ATLAS_VIEW_ARTWORK_CHANGED = 'storyforge-atlas-view-artwork-changed-v1'

function indicateArtworkChanged(owner: string, style: AtlasViewStyle, symbols: AtlasSymbolStyle) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ATLAS_VIEW_ARTWORK_CHANGED, { detail: atlasViewModeKey(owner, style, symbols) }))
  }
}
export type AtlasViewMode = 'procedural' | 'artwork'

export function readAtlasViewMode(owner: string | undefined, style: AtlasViewStyle, symbols: AtlasSymbolStyle): AtlasViewMode | null {
  try {
    const mode = localStorage.getItem(atlasViewModeKey(owner, style, symbols))
    if (mode === 'native') return 'procedural'
    if (mode === 'ai') return 'artwork'
  } catch { /* Restore the default in the map viewer if the preference is unavailable. */ }
  return null
}

export function rememberAtlasViewMode(owner: string | undefined, style: AtlasViewStyle, symbols: AtlasSymbolStyle, enhanced: boolean) {
  const key = atlasViewModeKey(owner, style, symbols)
  const value = enhanced ? 'ai' : 'native'
  try {
    if (localStorage.getItem(key) === value) return true
    localStorage.setItem(key, value)
  } catch { return false }
  window.dispatchEvent(new CustomEvent(ATLAS_VIEW_MODE_CHANGED, { detail: key }))
  return true
}

function cacheKey(owner: string, style: AtlasViewStyle, symbols: AtlasSymbolStyle) {
  if (!owner || owner.length > 300) throw Error('地图视图缺少有效归属。')
  return prefix + encodeURIComponent(owner) + '/' + style + '/' + symbols
}
function serial<T>(key: string, task: () => Promise<T>): Promise<T> {
  const next = (queues.get(key) || Promise.resolve()).catch(() => undefined).then(task)
  queues.set(key, next)
  void next.finally(() => { if (queues.get(key) === next) queues.delete(key) }).catch(() => undefined)
  return next
}
export async function readAtlasView(
  owner: string, style: AtlasViewStyle, symbols: AtlasSymbolStyle, options: { persistedOnly?: boolean } = {},
): Promise<Entry | undefined> {
  const key = cacheKey(owner, style, symbols)
  await queues.get(key)?.catch(() => undefined)
  if (!options.persistedOnly && memory.has(key)) return structuredClone(memory.get(key))
  const value = await authorViewCache.get(key) as Entry | undefined
  if (!value) return undefined
  assertAtlasPaintPackageV2(value.art)
  if (value.owner !== owner || value.art.style !== style || value.art.symbols !== symbols) throw Error('本机增强图归属无效。')
  if (!options.persistedOnly) memory.set(key, value)
  return structuredClone(value)
}
export function saveAtlasView(owner: string, art: AtlasPaintPackageV2, authority?: AtlasCacheAuthority): Promise<void> {
  const snapshot = structuredClone(art)
  assertAtlasPaintPackageV2(snapshot)
  const key = cacheKey(owner, snapshot.style, snapshot.symbols), entry: Entry = { owner, art: snapshot }
  if (authority?.operationId) entry.operationId = authority.operationId
  if (!authority) memory.set(key, entry)
  return serial(key, async () => {
    if (authority) {
      await authorViewCache.compareAndUpdate(key, entry, current => authority.assertCurrent((current as Entry | undefined)?.art))
      memory.set(key, entry)
      indicateArtworkChanged(owner, snapshot.style, snapshot.symbols)
      return
    }
    try {
      await authorViewCache.put(key, { owner, art: snapshot })
      delete entry.error
      indicateArtworkChanged(owner, snapshot.style, snapshot.symbols)
    } catch {
      entry.error = '增强图本机保存失败，当前仅本次查看可用。请导出底图包保留结果。'
      throw Error(entry.error)
    }
  })
}
export function removeAtlasView(owner: string, style: AtlasViewStyle, symbols: AtlasSymbolStyle, authority?: AtlasCacheAuthority): Promise<void> {
  const key = cacheKey(owner, style, symbols)
  return serial(key, async () => {
    if (authority) await authorViewCache.compareAndUpdate(key, undefined, current => authority.assertCurrent((current as Entry | undefined)?.art))
    else await authorViewCache.remove(key)
    memory.delete(key)
    indicateArtworkChanged(owner, style, symbols)
  })
}
export async function clearAtlasWorkspaceViews(workspaceUid: string) {
  const start = prefix + encodeURIComponent(workspaceUid + ':')
  await Promise.all([...queues].filter(([key]) => key.startsWith(start)).map(([, pending]) => pending.catch(() => undefined)))
  // One native transaction: a failed cleanup retains both disk and memory views.
  await authorViewCache.removePrefix(start)
  for (const key of memory.keys()) if (key.startsWith(start)) memory.delete(key)
}
