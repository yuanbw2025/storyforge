import { readBoundedResponse } from './response'
import { isObject } from './schema'
import { installPackage, type ExtensionPackageAuthority } from './store'
import { MAX_PACKAGE_BYTES } from './package'
import type { ExtensionPackage } from './types'
export interface CatalogEntry { id: string; version: string; name: string; description: string; author: string; kind: 'feature' | 'content' | 'bundle'; owner: 'world' | 'work'; url: string; digest: string; dependencies: Record<string, string> }
export interface ExtensionCatalog { format: 1; name: string; entries: CatalogEntry[] }
export const defaultCatalogUrl = () => new URL(`${import.meta.env.BASE_URL}workshop/catalog.json`, location.origin).href

export function resolveCatalogAddress(address: string): URL {
  const url = new URL(address)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.origin === location.origin)) throw new Error('目录地址需要 HTTPS')
  if (url.username || url.password) throw new Error('目录地址不能携带凭证')
  return url
}

function deadline(milliseconds: number, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(milliseconds)
  return signal ? AbortSignal.any([timeout, signal]) : timeout
}

export async function readCatalog(address = defaultCatalogUrl(), signal?: AbortSignal): Promise<ExtensionCatalog> {
  const url = resolveCatalogAddress(address)
  const response = await fetch(url, { credentials: 'omit', redirect: 'error', signal: deadline(15000, signal) })
  if (!response.ok) throw new Error(`目录读取失败 ${response.status}`)
  const body = new TextDecoder().decode(await readBoundedResponse(response, 1_000_000)); if (body.length > 1_000_000) throw new Error('目录体积过大')
  const value: unknown = JSON.parse(body)
  if (!isObject(value) || value.format !== 1 || typeof value.name !== 'string' || !Array.isArray(value.entries) || value.entries.length > 1000) throw new Error('目录格式不兼容')
  const identities = new Set<string>()
  for (const entry of value.entries) {
    if (!isObject(entry) || ['id','version','name','description','author','url','digest'].some(key => typeof entry[key] !== 'string') || !isObject(entry.dependencies) || Object.values(entry.dependencies).some(version => typeof version !== 'string') || !['feature','content','bundle'].includes(String(entry.kind)) || !['world','work'].includes(String(entry.owner)) || !/^[a-f0-9]{64}$/.test(String(entry.digest))) throw new Error('目录条目无效')
    const identity = `${entry.id}@${entry.version}`; if (identities.has(identity)) throw new Error('目录版本重复'); identities.add(identity)
    const packageUrl = new URL(String(entry.url), url)
    if (packageUrl.protocol !== 'https:' && !(packageUrl.protocol === 'http:' && packageUrl.origin === location.origin)) throw new Error('安装包地址需要 HTTPS')
    if (packageUrl.username || packageUrl.password) throw new Error('安装包地址不能携带凭证')
    entry.url = packageUrl.href
  }
  return value as unknown as ExtensionCatalog
}

export function matchCatalogEntries(catalog: ExtensionCatalog, search = '', kind = 'all'): CatalogEntry[] {
  return catalog.entries.filter(entry => (kind === 'all' || kind === entry.kind)
    && `${entry.name} ${entry.description} ${entry.author}`.includes(search))
}

export function catalogInstallPlan(entry: CatalogEntry, catalog: ExtensionCatalog): CatalogEntry[] {
  const ordered: CatalogEntry[] = [], visiting = new Set<string>(), done = new Map<string, string>()
  const entries = new Map(catalog.entries.map(row => [`${row.id}@${row.version}`, row]))
  function visit(next: CatalogEntry) {
    if (done.has(next.id)) { if (done.get(next.id) !== next.version) throw new Error(`目录依赖要求 ${next.id} 的冲突版本`); return }
    if (visiting.has(next.id)) throw new Error('目录存在循环依赖')
    visiting.add(next.id)
    for (const [id, version] of Object.entries(next.dependencies)) {
      const dep = entries.get(`${id}@${version}`)
      if (!dep) throw new Error(`目录缺少依赖 ${id}@${version}`)
      visit(dep)
    }
    ordered.push(next)
    done.set(next.id, next.version)
    visiting.delete(next.id)
  }
  const root = entries.get(`${entry.id}@${entry.version}`)
  if (!root || root.digest !== entry.digest) throw new Error('目录条目已变化，请重新查看')
  visit(root)
  return ordered
}

export async function installFromCatalog(
  entry: CatalogEntry, catalog: ExtensionCatalog, authority?: ExtensionPackageAuthority,
): Promise<ExtensionPackage[]> {
  const result: ExtensionPackage[] = []
  for (const next of catalogInstallPlan(entry, catalog)) {
    await authority?.assertAuthority()
    const response = await fetch(next.url, { credentials: 'omit', redirect: 'error', signal: deadline(30000, authority?.signal) })
    if (!response.ok) throw new Error(`下载失败 ${response.status}`)
    if (Number(response.headers.get('Content-Length')) > MAX_PACKAGE_BYTES) throw new Error('下载包体积过大')
    const bytes = await readBoundedResponse(response, MAX_PACKAGE_BYTES)
    // Store each verified dependency before its dependants. Installation does not activate code.
    result.push(await installPackage(bytes, { authority, expected: { pluginId: next.id, version: next.version,
      digest: next.digest, kind: next.kind, owner: next.owner, dependencies: next.dependencies } }))
  }
  return result
}
