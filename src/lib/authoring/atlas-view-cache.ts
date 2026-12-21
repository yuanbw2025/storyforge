import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyDiagnosticError, ProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import type { AtlasGeometry } from '../world-map/atlas/geometry'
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
export class AtlasViewCacheChanged extends ProjectCopyDiagnosticError {}
type CacheDamageReason = 'invalid-entry' | 'unreadable-image'
type CacheInspection =
  | { state: 'absent' | 'stored' | 'stale' | 'ownership-conflict' | 'unverifiable' }
  | { state: 'damaged'; revision: string; reason: CacheDamageReason }
type CacheRepairReceipt = { operationId: string; clearedRevision: string }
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
  if (!owner || owner.length > 300) throw new SfProjectCopyError("/source_11f79d11b66a87520551992d", '地图视图缺少有效归属。')
  return prefix + encodeURIComponent(owner) + '/' + style + '/' + symbols
}
function serial<T>(key: string, task: () => Promise<T>): Promise<T> {
  const next = (queues.get(key) || Promise.resolve()).catch(() => undefined).then(task)
  queues.set(key, next)
  void next.finally(() => { if (queues.get(key) === next) queues.delete(key) }).catch(() => undefined)
  return next
}
function checkEntry(raw: unknown, owner: string, style: AtlasViewStyle, symbols: AtlasSymbolStyle): Entry {
  const entry = raw as Entry | undefined
  assertAtlasPaintPackageV2(entry?.art)
  if (!entry || entry.owner !== owner || entry.art.style !== style || entry.art.symbols !== symbols) throw new SfProjectCopyError('/source_28baa721a8cd02dca34a6257', '本机增强图归属无效。')
  return entry
}

export async function readAtlasView(
  owner: string, style: AtlasViewStyle, symbols: AtlasSymbolStyle, options: { persistedOnly?: boolean } = {},
): Promise<Entry | undefined> {
  const key = cacheKey(owner, style, symbols)
  await queues.get(key)?.catch(() => undefined)
  if (!options.persistedOnly && memory.has(key)) return structuredClone(memory.get(key))
  const value = await authorViewCache.get(key)
  if (value === undefined) return undefined
  const entry = checkEntry(value, owner, style, symbols)
  if (!options.persistedOnly) memory.set(key, entry)
  return structuredClone(entry)
}

function hasDifferentOwner(raw: unknown, owner: string, style: AtlasViewStyle, symbols: AtlasSymbolStyle) {
  const entry = raw as Partial<Entry> | null | undefined
  const existingStyle = entry?.art?.style, existingSymbols = entry?.art?.symbols
  return (typeof entry?.owner === 'string' && entry.owner.length > 0 && entry.owner !== owner)
    || (['sketch', 'illustrated', 'painted'].includes(existingStyle ?? '') && existingStyle !== style)
    || (['watercolor', 'ink'].includes(existingSymbols ?? '') && existingSymbols !== symbols)
}

function damagedRevision(key: string, raw: unknown) {
  // The native writer stores JSON-shaped values. Avoid losing bytes or types
  // when identifying a malformed entry from another storage format.
  const entry = JSON.stringify(raw, function (property, value: unknown) {
    const original: unknown = this[property]
    if (original === null || typeof original === 'string' || typeof original === 'boolean'
      || typeof original === 'number' && Number.isFinite(original) && !Object.is(original, -0)) return value
    if (Array.isArray(original) && Object.keys(original).every((key, index) => key === String(index))
      && Object.keys(original).length === original.length) return value
    if (original && typeof original === 'object' && Object.getPrototypeOf(original) === Object.prototype) return value
    throw new SfProjectCopyError('/source_185ccb8a1084ddef536520fc', '无法核对本机底图记录的原始格式。')
  })
  return hashCanonicalValueInTransactionV1({ key, entry })
}

export async function inspectAtlasViewCache(owner: string, style: AtlasViewStyle, symbols: AtlasSymbolStyle,
  basis: { geometry: AtlasGeometry; terrainHash: string }): Promise<CacheInspection> {
  const key = cacheKey(owner, style, symbols)
  await queues.get(key)?.catch(() => undefined)
  const raw = await authorViewCache.get(key)
  if (raw === undefined) return { state: 'absent' }
  if (hasDifferentOwner(raw, owner, style, symbols)) return { state: 'ownership-conflict' }

  let entry: Entry
  try { entry = checkEntry(raw, owner, style, symbols) }
  catch { return describeDamage(key, raw, 'invalid-entry') }
  if (entry.art.geometryHash !== basis.terrainHash) return { state: 'stale' }
  const { loadStoredAtlasArtwork } = await import('../world-map/atlas/paint-preview')
  try { await loadStoredAtlasArtwork(entry.art, basis.geometry, basis.terrainHash) }
  catch { return describeDamage(key, raw, 'unreadable-image') }
  return { state: 'stored' }
}

function describeDamage(key: string, raw: unknown, reason: CacheDamageReason): CacheInspection {
  try { return { state: 'damaged', revision: damagedRevision(key, raw), reason } }
  catch { return { state: 'unverifiable' } }
}

function matchesDamageRevision(key: string, raw: unknown, expectedRevision: string) {
  try { return raw !== undefined && damagedRevision(key, raw) === expectedRevision }
  catch { return false }
}

export function clearDamagedAtlasView(owner: string, style: AtlasViewStyle, symbols: AtlasSymbolStyle, expectedRevision: string,
  authority?: { operationId: string; assertCurrent(): void }): Promise<void> {
  const key = cacheKey(owner, style, symbols)
  const receipt = authority ? { key: key + '/repair', value: { operationId: authority.operationId, clearedRevision: expectedRevision } } : undefined
  return serial(key, async () => {
    await authorViewCache.compareAndUpdate(key, undefined, current => {
      authority?.assertCurrent()
      if (hasDifferentOwner(current, owner, style, symbols) || !matchesDamageRevision(key, current, expectedRevision)) {
        throw new AtlasViewCacheChanged(new ProjectCopyText('/source_6745896ac06bd283feab9aff', '本机底图缓存已变更，请重新核对。'))
      }
    }, receipt)
    const currentView = memory.get(key)
    if (currentView && !matchesDamageRevision(key, currentView, expectedRevision)) {
      currentView.error ??= getProjectCopy().text('/source_7a851efa6985c9137492bf23')
    } else {
      memory.delete(key)
      rememberAtlasViewMode(owner, style, symbols, false)
    }
    indicateArtworkChanged(owner, style, symbols)
  })
}

export async function readAtlasCacheRepairReceipt(owner: string, style: AtlasViewStyle, symbols: AtlasSymbolStyle,
  operationId: string): Promise<CacheRepairReceipt | undefined> {
  const key = cacheKey(owner, style, symbols)
  await queues.get(key)?.catch(() => undefined)
  const receipt = await authorViewCache.get(key + '/repair') as CacheRepairReceipt | undefined
  return receipt?.operationId === operationId && /^[a-f0-9]{64}$/.test(receipt.clearedRevision) ? receipt : undefined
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
      entry.error = getProjectCopy().text('/source_81ee4d6a0611e87775699c56')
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
