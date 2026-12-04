import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ProductionProductKindV1 } from '../types'

export interface CommunityPrototypeCatalogEntryV1 {
  prototypeId: string
  productType: ProductionProductKindV1
  title: string
  summary: string
  version: string
  language: string
  maturity: 'community-prototype'
  releasePath: string
  heroPath: string
  galleryPaths: string[]
  featureHighlights: string[]
  contentWarnings: string[]
}

export interface CommunityPrototypeCatalogV1 {
  schema: 'storyforge.community-prototype-catalog'
  version: 1
  prototypes: CommunityPrototypeCatalogEntryV1[]
}

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const PRODUCT_TYPES = new Set<ProductionProductKindV1>([
  'ttrpg', 'character-interaction', 'ai-town', 'text-adventure', 'avg', 'text-open-world',
])

const DEFAULT_FETCHER: typeof fetch = (input, init) => globalThis.fetch(input, init)

export function resolveCommunityPrototypePublicPathV1(
  canonicalPath: string,
  basePath = import.meta.env.BASE_URL?.trim() || '/',
): string {
  if (!canonicalPath.startsWith('/prototypes/')) fail(new SfProjectCopyText("/source_8b47533de99cdb7b9e2e50e3",'原型公共路径必须位于 /prototypes/ 下'))
  if (basePath === '/' || canonicalPath.startsWith(`${basePath.replace(/\/$/, '')}/`)) return canonicalPath
  if (!basePath.startsWith('/') || !basePath.endsWith('/') || basePath.includes('..')) fail(new SfProjectCopyText("/source_c3909b8bb4aea344ec491955",'应用 BASE_URL 无效'))
  return `${basePath.replace(/\/$/, '')}${canonicalPath}`
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_ecbc6f61264516a60403ec4f", `[community-prototype-catalog] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exact(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_7f6cdf3b914ccd9d28f175c7",`${sfDetailP02} 字段不符合严格合同`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
}

function strings(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string[] {
  if (!Array.isArray(value) || value.length > maximum
    || value.some(item => typeof item !== 'string' || !item.trim() || item.length > 500)) {
    fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  }
  const result = value.map(item => String(item).trim().normalize('NFC'))
  if (new Set(result).size !== result.length) fail(((sfDetailP04)=>new SfProjectCopyText("/source_d02bd29b797e58f877f62b2f",`${sfDetailP04} 不能重复`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return result
}

function sameOriginPath(value: unknown, label: string | SfProjectCopyFragment, extension: '.json' | '.png', pageOrigin: string): string {
  if (typeof value !== 'string' || value.length > 500) fail(((sfDetailP05)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP05} 无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  let base: URL
  let url: URL
  try {
    base = new URL(pageOrigin)
    url = new URL(value, base)
  } catch { fail(((sfDetailP06)=>new SfProjectCopyText("/source_f9d3f4f3b5558cc325f54e5c",`${sfDetailP06} URL 无效`,{p0:sfDetailP06}))(sfCopyParameter(label))) }
  if (url.origin !== base.origin || url.username || url.password || url.search || url.hash
    || !url.pathname.startsWith('/prototypes/') || !url.pathname.endsWith(extension)
    || url.pathname.includes('/../')) fail(((sfDetailP07,sfDetailP1)=>new SfProjectCopyText("/source_349b77b7f0ce5f186547faa3",`${sfDetailP07} 必须是 /prototypes/ 下的同源 ${sfDetailP1} 文件`,{p0:sfDetailP07,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(extension)))
  return url.pathname
}

export function parseCommunityPrototypeCatalogV1(
  value: unknown,
  pageOrigin = globalThis.location?.origin || 'http://localhost',
): CommunityPrototypeCatalogV1 {
  const root = record(value, new SfProjectCopyText("/source_5391d833b7b615b517689a12",'原型目录'))
  exact(root, ['schema', 'version', 'prototypes'], new SfProjectCopyText("/source_5391d833b7b615b517689a12",'原型目录'))
  if (root.schema !== 'storyforge.community-prototype-catalog' || root.version !== 1
    || !Array.isArray(root.prototypes) || root.prototypes.length > 100) fail(new SfProjectCopyText("/source_fc7f45724c6df4448b257c12",'原型目录无效'))
  const prototypes = root.prototypes.map((raw, index) => {
    const item = record(raw, `prototypes[${index}]`)
    exact(item, [
      'prototypeId', 'productType', 'title', 'summary', 'version', 'language', 'maturity',
      'releasePath', 'heroPath', 'galleryPaths', 'featureHighlights', 'contentWarnings',
    ], `prototypes[${index}]`)
    if (!SAFE_ID.test(String(item.prototypeId ?? ''))
      || !PRODUCT_TYPES.has(item.productType as ProductionProductKindV1)
      || typeof item.title !== 'string' || !item.title.trim() || item.title.length > 200
      || typeof item.summary !== 'string' || !item.summary.trim() || item.summary.length > 2_000
      || typeof item.version !== 'string' || !SAFE_ID.test(item.version)
      || typeof item.language !== 'string' || !/^[a-z]{2}(?:-[A-Z]{2})?$/.test(item.language)
      || item.maturity !== 'community-prototype') fail(((sfDetailP08)=>new SfProjectCopyText("/source_17248ca75b83485138b17cf0",`prototypes[${sfDetailP08}] 元数据无效`,{p0:sfDetailP08}))(sfCopyParameter(index)))
    return {
      prototypeId: String(item.prototypeId),
      productType: item.productType as ProductionProductKindV1,
      title: item.title.trim().normalize('NFC'),
      summary: item.summary.trim().normalize('NFC'),
      version: item.version,
      language: item.language,
      maturity: 'community-prototype' as const,
      releasePath: sameOriginPath(item.releasePath, `prototypes[${index}].releasePath`, '.json', pageOrigin),
      heroPath: sameOriginPath(item.heroPath, `prototypes[${index}].heroPath`, '.png', pageOrigin),
      galleryPaths: strings(item.galleryPaths, `prototypes[${index}].galleryPaths`, 12)
        .map((path, imageIndex) => sameOriginPath(path, `prototypes[${index}].galleryPaths[${imageIndex}]`, '.png', pageOrigin)),
      featureHighlights: strings(item.featureHighlights, `prototypes[${index}].featureHighlights`, 12),
      contentWarnings: strings(item.contentWarnings, `prototypes[${index}].contentWarnings`, 20),
    }
  })
  if (new Set(prototypes.map(item => item.prototypeId)).size !== prototypes.length) fail(new SfProjectCopyText("/source_e1b6fe44f39590daa7493ed0",'prototypeId 重复'))
  return { schema: 'storyforge.community-prototype-catalog', version: 1, prototypes }
}

async function boundedJson(response: Response, maximumBytes: number, label: string | SfProjectCopyFragment): Promise<unknown> {
  if (!response.ok) fail(((sfDetailP09,sfDetailP12)=>new SfProjectCopyText("/source_cc3dd9fb6013850dbc55a824",`${sfDetailP09} 读取失败:${sfDetailP12}`,{p0:sfDetailP09,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(response.status)))
  const declared = response.headers.get('content-length')
  if (declared != null && (!Number.isInteger(Number(declared)) || Number(declared) > maximumBytes)) {
    fail(((sfDetailP010)=>new SfProjectCopyText("/source_e27e62b4c0723b6895dfe516",`${sfDetailP010} 大小声明无效`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  }
  const text = await response.text()
  if (new TextEncoder().encode(text).byteLength > maximumBytes) fail(((sfDetailP011)=>new SfProjectCopyText("/source_2ea2eae247181d797abd035d",`${sfDetailP011} 超过大小上限`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  try { return JSON.parse(text) } catch { fail(((sfDetailP012)=>new SfProjectCopyText("/source_6b829d9a47e0af065d8b8000",`${sfDetailP012} 不是合法 JSON`,{p0:sfDetailP012}))(sfCopyParameter(label))) }
}

export async function loadCommunityPrototypeCatalogV1(input: {
  catalogPath?: string
  fetcher?: typeof fetch
  pageOrigin?: string
  basePath?: string
  signal?: AbortSignal
} = {}): Promise<CommunityPrototypeCatalogV1> {
  const pageOrigin = input.pageOrigin ?? globalThis.location?.origin ?? 'http://localhost'
  const catalogPath = sameOriginPath(input.catalogPath ?? '/prototypes/catalog.json', new SfProjectCopyText("/source_011e0b12a9fc185786ae7c6a",'原型目录路径'), '.json', pageOrigin)
  const publicPath = resolveCommunityPrototypePublicPathV1(catalogPath, input.basePath)
  const value = await boundedJson(await (input.fetcher ?? DEFAULT_FETCHER)(new URL(publicPath, pageOrigin), {
    method: 'GET', credentials: 'omit', mode: 'same-origin', redirect: 'error', cache: 'no-store',
    referrerPolicy: 'no-referrer', signal: input.signal,
  }), 512 * 1024, new SfProjectCopyText("/source_5391d833b7b615b517689a12",'原型目录'))
  return parseCommunityPrototypeCatalogV1(value, pageOrigin)
}

export async function loadCommunityPrototypeReleaseBundleV1(input: {
  entry: CommunityPrototypeCatalogEntryV1
  fetcher?: typeof fetch
  pageOrigin?: string
  basePath?: string
  signal?: AbortSignal
}): Promise<unknown> {
  const pageOrigin = input.pageOrigin ?? globalThis.location?.origin ?? 'http://localhost'
  const path = sameOriginPath(input.entry.releasePath, new SfProjectCopyText("/source_ebddecc4b2be568ae957d663",'原型发行包路径'), '.json', pageOrigin)
  const publicPath = resolveCommunityPrototypePublicPathV1(path, input.basePath)
  return boundedJson(await (input.fetcher ?? DEFAULT_FETCHER)(new URL(publicPath, pageOrigin), {
    method: 'GET', credentials: 'omit', mode: 'same-origin', redirect: 'error', cache: 'no-store',
    referrerPolicy: 'no-referrer', signal: input.signal,
  }), 256 * 1024 * 1024, new SfProjectCopyText("/source_ce633fb134e20dc941227c4d",'原型发行包'))
}
