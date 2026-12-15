import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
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
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.origin === location.origin)) throw new SfProjectCopyError("/source_23b40618512ec1fff5ea8c21", '目录地址需要 HTTPS')
  if (url.username || url.password) throw new SfProjectCopyError('/source_7fddebfb3aff87d190a50782', '目录地址不能携带凭证')
  return url
}

function deadline(milliseconds: number, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(milliseconds)
  return signal ? AbortSignal.any([timeout, signal]) : timeout
}

export async function readCatalog(address = defaultCatalogUrl(), signal?: AbortSignal): Promise<ExtensionCatalog> {
  const url = resolveCatalogAddress(address)
  const response = await fetch(url, { credentials: 'omit', redirect: 'error', signal: deadline(15000, signal) })
  if (!response.ok) throw ((sfErrorP04) => new SfProjectCopyError("/source_11cd6e735f845c45d8364b4b", `目录读取失败 ${sfErrorP04}`, {p0: sfErrorP04}))(`${(response.status)}`)
  const body = new TextDecoder().decode(await readBoundedResponse(response, 1_000_000)); if (body.length > 1_000_000) throw new SfProjectCopyError("/source_11907da1023abae70bb1e2eb", '目录体积过大')
  const value: unknown = JSON.parse(body)
  if (!isObject(value) || value.format !== 1 || typeof value.name !== 'string' || !Array.isArray(value.entries) || value.entries.length > 1000) throw new SfProjectCopyError("/source_a0b28224aac410d517d3320f", '目录格式不兼容')
  const identities = new Set<string>()
  for (const entry of value.entries) {
    if (!isObject(entry) || ['id','version','name','description','author','url','digest'].some(key => typeof entry[key] !== 'string') || !isObject(entry.dependencies) || Object.values(entry.dependencies).some(version => typeof version !== 'string') || !['feature','content','bundle'].includes(String(entry.kind)) || !['world','work'].includes(String(entry.owner)) || !/^[a-f0-9]{64}$/.test(String(entry.digest))) throw new SfProjectCopyError("/source_de314a4d487c0289c2b8d90f", '目录条目无效')
    const identity = `${entry.id}@${entry.version}`; if (identities.has(identity)) throw new SfProjectCopyError("/source_554f4bc48fd3254b6cd474c0", '目录版本重复'); identities.add(identity)
    const packageUrl = new URL(String(entry.url), url)
    if (packageUrl.protocol !== 'https:' && !(packageUrl.protocol === 'http:' && packageUrl.origin === location.origin)) throw new SfProjectCopyError("/source_6edad53b8daa839529f31763", '安装包地址需要 HTTPS')
    if (packageUrl.username || packageUrl.password) throw new SfProjectCopyError("/source_df3849b7472e6aa6cf63438d", '安装包地址不能携带凭证')
    entry.url = packageUrl.href
  }
  return value as unknown as ExtensionCatalog
}

export function matchCatalogEntries(catalog: ExtensionCatalog, search = '', kind = 'all',
  display: (entry: CatalogEntry) => CatalogEntry = entry => entry): CatalogEntry[] {
  return catalog.entries.filter(entry => {
    if (kind !== 'all' && kind !== entry.kind) return false
    const { name, description, author } = display(entry)
    return [name, description, author].join(' ').includes(search)
  })
}

export function catalogInstallPlan(entry: CatalogEntry, catalog: ExtensionCatalog): CatalogEntry[] {
  const ordered: CatalogEntry[] = [], visiting = new Set<string>(), done = new Map<string, string>()
  const entries = new Map(catalog.entries.map(row => [`${row.id}@${row.version}`, row]))
  function visit(next: CatalogEntry) {
    if (done.has(next.id)) { if (done.get(next.id) !== next.version) throw ((sfErrorP03) => new SfProjectCopyError("/source_a96171df055578980b6899d2", `目录依赖要求 ${sfErrorP03} 的冲突版本`, {p0: sfErrorP03}))(`${(next.id)}`); return }
    if (visiting.has(next.id)) throw new SfProjectCopyError("/source_36f0b310ffb9598b0c77e4a2", '目录存在循环依赖')
    visiting.add(next.id)
    for (const [id, version] of Object.entries(next.dependencies)) {
      const dep = entries.get(`${id}@${version}`)
      if (!dep) throw ((sfErrorP02, sfErrorP1) => new SfProjectCopyError("/source_2f6d3c8b50457522e1a5fb94", `目录缺少依赖 ${sfErrorP02}@${sfErrorP1}`, {p0: sfErrorP02, p1: sfErrorP1}))(`${(id)}`, `${(version)}`)
      visit(dep)
    }
    ordered.push(next)
    done.set(next.id, next.version)
    visiting.delete(next.id)
  }
  const root = entries.get(`${entry.id}@${entry.version}`)
  if (!root || root.digest !== entry.digest) throw new SfProjectCopyError('/source_837f47d2e3dec0559bb675dd', '目录条目已变化，请重新查看')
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
    if (!response.ok) throw ((sfErrorP0) => new SfProjectCopyError("/source_baa97aa77060617f56755d3f", `下载失败 ${sfErrorP0}`, {p0: sfErrorP0}))(`${(response.status)}`)
    if (Number(response.headers.get('Content-Length')) > MAX_PACKAGE_BYTES) throw new SfProjectCopyError("/source_b1d22c08d5844486a1725c04", '下载包体积过大')
    const bytes = await readBoundedResponse(response, MAX_PACKAGE_BYTES)
    // Store each verified dependency before its dependants. Installation does not activate code.
    result.push(await installPackage(bytes, { authority, expected: { pluginId: next.id, version: next.version,
      digest: next.digest, kind: next.kind, owner: next.owner, dependencies: next.dependencies } }))
  }
  return result
}
