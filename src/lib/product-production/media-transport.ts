import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { useAIConfigStore } from '../../stores/ai-config'
import { getAIConfigRequiredMessage, isAIConfigReady } from '../ai/config-readiness'
import type { AIConfig, ProviderCapabilityRequirementV1 } from '../types'
import { hashProductProductionValueV2 } from './hash'
import {
  resolveProductMediaProviderAdapterV1,
  type ProductMediaProviderAdapterV1,
  type MediaProviderTransportV1,
  type MediaTransportResponseV1,
  type RedactedMediaTransportRequestV1,
} from './media-adapters'
import type { ProductProductionCapabilityBindingV1 } from './scheduler'

const MAX_RELAY_RESPONSE_BYTES = 120 * 1024 * 1024
const MAX_USAGE_HEADER_BYTES = 8 * 1024
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

type Fetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

// WebKit requires Window.fetch to be invoked with its owning global. Keeping a
// bound wrapper also makes the default transport behave like injected fetchers
// instead of leaking a browser-only "Illegal invocation" at production time.
const DEFAULT_FETCHER: Fetcher = (input, init) => globalThis.fetch(input, init)

export interface MediaRelayBindingReceiptV1 {
  schema: 'storyforge.media-relay-binding-receipt'
  version: 1
  requirementKey: string
  adapterId: string
  adapterVersion: 1
  relayOrigin: string
  executionLocation: 'trusted-relay'
  credentialSource: 'relay-session'
  capabilityHash: string
  boundAt: number
  receiptHash: string
}

export interface ConfiguredAgnesImageBindingReceiptV1 {
  schema: 'storyforge.configured-agnes-image-binding-receipt'
  version: 1
  requirementKey: string
  adapterId: 'agnes.image-2.1-flash.v1'
  adapterVersion: 1
  provider: 'agnes'
  model: 'agnes-image-2.1-flash'
  endpointOrigin: string
  executionLocation: 'browser-direct'
  credentialSource: 'existing-ai-config'
  credentialPresent: true
  capabilityHash: string
  boundAt: number
  receiptHash: string
}

/** Explicit second image route. V1 remains the original 2.1 identity. */
export interface ConfiguredAgnesImageBindingReceiptV2 extends Omit<ConfiguredAgnesImageBindingReceiptV1,'version'|'adapterId'|'model'> {
  version:2
  adapterId:'agnes.image-2.5-flash.v1'
  model:'agnes-image-2.5-flash'
}
export interface ConfiguredAgnesImageReadinessV2 extends Omit<ConfiguredAgnesImageReadinessV1,'model'> {model:'agnes-image-2.5-flash'}

export interface AuthoredImagePackBindingReceiptV1 {
  schema: 'storyforge.authored-image-pack-binding-receipt'
  version: 1
  requirementKey: string
  adapterId: 'storyforge.authored-image-pack.v1'
  adapterVersion: 1
  packId: string
  manifestPath: string
  manifestContentHash: string
  executionLocation: 'browser-direct'
  credentialSource: 'none'
  capabilityHash: string
  boundAt: number
  receiptHash: string
}

export type ProductMediaCapabilityBindingReceiptV1 =
  | MediaRelayBindingReceiptV1
  | ConfiguredAgnesImageBindingReceiptV1
  | ConfiguredAgnesImageBindingReceiptV2
  | AuthoredImagePackBindingReceiptV1

export interface ResolvedProductMediaCapabilityV1 {
  adapter: ProductMediaProviderAdapterV1
  transport: MediaProviderTransportV1
  binding: ProductProductionCapabilityBindingV1
  receipt: ProductMediaCapabilityBindingReceiptV1
}

export interface MediaRelayConfigurationReadinessV1 {
  configured: boolean
  ready: boolean
  relayOrigin: string | null
  issue: string | null
}

export interface ConfiguredAgnesImageReadinessV1 {
  ready: boolean
  provider: string
  model: 'agnes-image-2.1-flash'
  endpointOrigin: string
  credentialSource: 'existing-ai-config'
  credentialPresent: boolean
  issue: string | null
}

export interface AuthoredImagePackReadinessV1 {
  configured: boolean
  ready: boolean
  manifestPath: string | null
  issue: string | null
}

interface AuthoredImagePackAssetV1 {
  artifactKey: string
  fileName: string
  contentHash: string
  byteSize: number
  mimeType: 'image/png'
  mediaKind: 'background' | 'character-pose' | 'character-expression' | 'cg' | 'ui'
  width: number
  height: number
  title: string
  altText: string
  license: string
  commercialUse: false
  source: string
}

interface AuthoredImagePackManifestV1 {
  schema: 'storyforge.authored-image-pack'
  version: 1
  packId: string
  title: string
  rightsReview: 'community-prototype-only'
  assets: AuthoredImagePackAssetV1[]
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_1f8dce90302a042f5c9cb00f", `[product-media-relay] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail(((sfDetailP0)=>new SfProjectCopyText("/source_7f6cdf3b914ccd9d28f175c7",`${sfDetailP0} 字段不符合严格合同`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  }
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP02)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP02} 必须是对象`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function parseAuthoredImagePackManifestV1(value: unknown): AuthoredImagePackManifestV1 {
  const root = record(value, new SfProjectCopyText("/source_73f1ab163d57bd0f8c666afa",'作者媒资包清单'))
  exactKeys(root, ['schema', 'version', 'packId', 'title', 'rightsReview', 'assets'], new SfProjectCopyText("/source_73f1ab163d57bd0f8c666afa",'作者媒资包清单'))
  if (root.schema !== 'storyforge.authored-image-pack' || root.version !== 1
    || !SAFE_ID.test(String(root.packId ?? ''))
    || typeof root.title !== 'string' || root.title.trim().length < 1 || root.title.length > 200
    || root.rightsReview !== 'community-prototype-only'
    || !Array.isArray(root.assets) || root.assets.length < 1 || root.assets.length > 100) {
    fail(new SfProjectCopyText("/source_06a859c222fb9538021423e6",'作者媒资包清单无效'))
  }
  const assets = root.assets.map((raw, index) => {
    const asset = record(raw, ((sfDetailP03)=>new SfProjectCopyText("/source_9db26d7c28b984a4aa6c2f5a",`作者媒资包 assets[${sfDetailP03}]`,{p0:sfDetailP03}))(sfCopyParameter(index)))
    exactKeys(asset, [
      'artifactKey', 'fileName', 'contentHash', 'byteSize', 'mimeType', 'mediaKind',
      'width', 'height', 'title', 'altText', 'license', 'commercialUse', 'source',
    ], ((sfDetailP04)=>new SfProjectCopyText("/source_9db26d7c28b984a4aa6c2f5a",`作者媒资包 assets[${sfDetailP04}]`,{p0:sfDetailP04}))(sfCopyParameter(index)))
    if (!SAFE_ID.test(String(asset.artifactKey ?? ''))
      || typeof asset.fileName !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,199}\.png$/.test(asset.fileName)
      || !/^[a-f0-9]{64}$/.test(String(asset.contentHash ?? ''))
      || !Number.isInteger(asset.byteSize) || Number(asset.byteSize) < 8 || Number(asset.byteSize) > 100 * 1024 * 1024
      || asset.mimeType !== 'image/png'
      || !['background', 'character-pose', 'character-expression', 'cg', 'ui'].includes(String(asset.mediaKind))
      || !Number.isInteger(asset.width) || Number(asset.width) < 1 || Number(asset.width) > 32_768
      || !Number.isInteger(asset.height) || Number(asset.height) < 1 || Number(asset.height) > 32_768
      || typeof asset.title !== 'string' || asset.title.length > 200
      || typeof asset.altText !== 'string' || asset.altText.length > 1_000
      || typeof asset.license !== 'string' || asset.license.length < 1 || asset.license.length > 200
      || asset.commercialUse !== false
      || typeof asset.source !== 'string' || asset.source.length < 1 || asset.source.length > 300) {
      fail(((sfDetailP05)=>new SfProjectCopyText("/source_8316607d2973edcf3db5e3db",`作者媒资包 assets[${sfDetailP05}] 无效`,{p0:sfDetailP05}))(sfCopyParameter(index)))
    }
    return structuredClone(asset) as unknown as AuthoredImagePackAssetV1
  })
  if (new Set(assets.map(asset => asset.artifactKey)).size !== assets.length) fail(new SfProjectCopyText("/source_2e42e53134bdd8819f3e14f0",'作者媒资包 artifactKey 重复'))
  if (new Set(assets.map(asset => asset.fileName)).size !== assets.length) fail(new SfProjectCopyText("/source_72b008c94722b676819a7c57",'作者媒资包 fileName 重复'))
  return {
    schema: 'storyforge.authored-image-pack', version: 1,
    packId: String(root.packId), title: String(root.title),
    rightsReview: 'community-prototype-only', assets,
  }
}

function currentPageOrigin(): string {
  const origin = globalThis.location?.origin
  return origin && origin !== 'null' ? origin : 'http://localhost'
}

function authoredPackManifestUrl(input: {
  manifestUrl: string
  environment: 'test' | 'development' | 'production'
  pageOrigin?: string
}): URL {
  let base: URL
  let target: URL
  try {
    base = new URL(input.pageOrigin ?? currentPageOrigin())
    target = new URL(input.manifestUrl, base)
  } catch { fail(new SfProjectCopyText("/source_6fa9229736277031a8b1c076",'作者媒资包清单 URL 无效')) }
  if (target.username || target.password || target.search || target.hash) {
    fail(new SfProjectCopyText("/source_f4e37335a3882c35a53d9cb5",'作者媒资包清单 URL 不能包含凭据、查询或片段'))
  }
  if (target.origin !== base.origin) fail(new SfProjectCopyText("/source_2de524af5e7d09c8e7a37a41",'作者媒资包清单必须与应用同源'))
  const loopback = target.hostname === '127.0.0.1' || target.hostname === 'localhost' || target.hostname === '::1'
  if (target.protocol !== 'https:' && !(input.environment !== 'production' && target.protocol === 'http:' && loopback)) {
    fail(new SfProjectCopyText("/source_84d541aeace9a7d8bb6fbb78",'作者媒资包清单必须使用同源 HTTPS；开发 HTTP 仅允许 loopback'))
  }
  if (!target.pathname.endsWith('.json')) fail(new SfProjectCopyText("/source_18bf5fba88c368377025bda8",'作者媒资包清单必须是 JSON 文件'))
  return target
}

async function readAuthoredImagePackManifestV1(input: {
  url: URL
  fetcher: Fetcher
  signal?: AbortSignal
}): Promise<AuthoredImagePackManifestV1> {
  const response = await input.fetcher(input.url, {
    method: 'GET', credentials: 'omit', redirect: 'error', cache: 'no-store',
    referrerPolicy: 'no-referrer', signal: input.signal,
  })
  if (!response.ok) fail(((sfDetailP06)=>new SfProjectCopyText("/source_3c1203e124ad4c8043fbeb0e",`作者媒资包清单读取失败:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(response.status)))
  const declared = response.headers.get('content-length')
  if (declared != null && (!Number.isInteger(Number(declared)) || Number(declared) > 1024 * 1024)) {
    fail(new SfProjectCopyText("/source_2b718b5bf8d7a2536835d1ab",'作者媒资包清单大小声明无效'))
  }
  const text = await response.text()
  if (new TextEncoder().encode(text).byteLength > 1024 * 1024) fail(new SfProjectCopyText("/source_75d418e7d8f3b6aab67da501",'作者媒资包清单过大'))
  let parsed: unknown
  try { parsed = JSON.parse(text) } catch { fail(new SfProjectCopyText("/source_afe553bbe82226f9af48a1e2",'作者媒资包清单不是合法 JSON')) }
  return parseAuthoredImagePackManifestV1(parsed)
}

function endpointOrigin(baseUrl: string): string {
  try { return new URL(baseUrl).origin } catch { return 'custom-endpoint' }
}

function configuredAgnesConfig(config?: AIConfig): AIConfig {
  // Text task routes do not select an image provider. Keep the existing global
  // Agnes connection even when, for example, creation is routed to Codex.
  return config ?? useAIConfigStore.getState().config
}

function agnesImageEndpoint(baseUrl: string): URL {
  let root = baseUrl.trim().replace(/\/+$/, '')
  root = root.replace(/\/(?:chat\/completions|images\/generations)$/i, '')
  let endpoint: URL
  try { endpoint = new URL(`${root}/images/generations`) } catch { fail(new SfProjectCopyText("/source_e853fb217dbaa013783d21af",'Agnes Base URL 无效')) }
  if (endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    fail(new SfProjectCopyText("/source_a955f2f193fd549c0b4ee1d0",'Agnes Base URL 不能包含凭据、查询或片段'))
  }
  const loopback = endpoint.hostname === '127.0.0.1' || endpoint.hostname === 'localhost' || endpoint.hostname === '::1'
  if (endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && loopback)) {
    fail(new SfProjectCopyText("/source_4f57d1cfcd8952a0ca33923f",'Agnes 图片直连必须使用 HTTPS；本地代理仅允许 loopback HTTP'))
  }
  return endpoint
}

/** Non-secret exact route identity for products that freeze provider routes.
 * Existing capability receipts keep their V1 bytes and identity semantics. */
export async function configuredAgnesImageEndpointHashV1(input: { projectId: number; config?: AIConfig }): Promise<string> {
  const endpoint = agnesImageEndpoint(configuredAgnesConfig(input.config).baseUrl)
  return hashProductProductionValueV2({ schema: 'storyforge.agnes-image-route', version: 1,
    method: 'POST', origin: endpoint.origin, path: endpoint.pathname, model: 'agnes-image-2.1-flash' })
}

/** No dispatch/selection authority. Callers must freeze the explicit model and
 * route instead of rewriting an earlier 2.1 request or receipt. */
export async function configuredAgnesImageEndpointHashV2(input:{projectId:number;config?:AIConfig}):Promise<string>{
  const endpoint=agnesImageEndpoint(configuredAgnesConfig(input.config).baseUrl)
  return hashProductProductionValueV2({schema:'storyforge.agnes-image-route',version:2,
    method:'POST',origin:endpoint.origin,path:endpoint.pathname,model:'agnes-image-2.5-flash'})
}
export function inspectConfiguredAgnesImageCapabilityV2(input:{projectId:number;config?:AIConfig}):ConfiguredAgnesImageReadinessV2{
  return {...inspectConfiguredAgnesImageCapabilityV1(input),model:'agnes-image-2.5-flash'}
}

export function inspectConfiguredAgnesImageCapabilityV1(input: {
  projectId: number
  config?: AIConfig
}): ConfiguredAgnesImageReadinessV1 {
  const config = configuredAgnesConfig(input.config)
  const credentialPresent = isAIConfigReady(config)
  let issue: string | null = null
  if (config.provider !== 'agnes') issue = '全局 AI 提供商当前不是 Agnes，无法复用同一配置生成图片。'
  else if (!credentialPresent) issue = getAIConfigRequiredMessage(config)
  else {
    try { agnesImageEndpoint(config.baseUrl) } catch (cause) {
      issue = cause instanceof Error ? cause.message : 'Agnes 图片端点无效。'
    }
  }
  return {
    ready: issue == null,
    provider: config.provider,
    model: 'agnes-image-2.1-flash',
    endpointOrigin: endpointOrigin(config.baseUrl),
    credentialSource: 'existing-ai-config',
    credentialPresent,
    issue,
  }
}

function responseRequestId(response: Response, json?: unknown): string | null {
  const value = response.headers.get('x-request-id') ?? response.headers.get('request-id')
  if (value && SAFE_ID.test(value)) return value
  if (json && typeof json === 'object' && !Array.isArray(json)) {
    const taskId = (json as Record<string, unknown>).task_id
    if (typeof taskId === 'string' && SAFE_ID.test(taskId)) return taskId
  }
  return null
}

async function readAgnesJson(response: Response, onRawResponse?: Parameters<MediaProviderTransportV1['request']>[2]): Promise<unknown> {
  boundedContentLength(response)
  const text = await response.text()
  await onRawResponse?.({ status: response.status, contentType: response.headers.get('content-type'), providerRequestId: responseRequestId(response), text })
  if (new TextEncoder().encode(text).byteLength > MAX_RELAY_RESPONSE_BYTES) fail(new SfProjectCopyText("/source_9bdb7f25a5f2e6c1a592bcf0",'Agnes 图片响应过大'))
  try { return text ? JSON.parse(text) : null } catch { fail(new SfProjectCopyText("/source_f1ff719c18ca7a838e2cd422",'Agnes 图片响应不是合法 JSON')) }
}

function createConfiguredAgnesImageTransportV1(input: {
  config: AIConfig
  fetcher?: Fetcher
  image25?: boolean
}): MediaProviderTransportV1 {
  const adapterId=input.image25?'agnes.image-2.5-flash.v1':'agnes.image-2.1-flash.v1'
  const model=input.image25?'agnes-image-2.5-flash':'agnes-image-2.1-flash'
  const endpoint = agnesImageEndpoint(input.config.baseUrl)
  const fetcher = input.fetcher ?? DEFAULT_FETCHER
  const validateAssetUrl = (raw: string): URL => {
    let url: URL
    try { url = new URL(raw) } catch { fail(new SfProjectCopyText("/source_481b030d6fd3f5bd8df0e1ed",'Agnes 图片 URL 无效')) }
    const agnesHost = url.hostname === 'agnes-ai.com' || url.hostname.endsWith('.agnes-ai.com')
      || url.hostname === 'platform-outputs.agnes-ai.space'
    if (url.protocol !== 'https:' || url.username || url.password || url.hash
      || (!agnesHost && url.hostname !== 'storage.googleapis.com')) {
      fail(((sfDetailP07)=>new SfProjectCopyText("/source_9046f8de64654748a2f22aa7",`Agnes 图片 URL 不在允许的 HTTPS 存储域:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(url.hostname || 'invalid-host')))
    }
    return url
  }
  return {
    executionLocation: 'browser-direct',
    rawResponseEvidence: 'utf8-text-v1',
    async request(request: RedactedMediaTransportRequestV1, signal: AbortSignal, onRawResponse?: Parameters<MediaProviderTransportV1['request']>[2]) {
      if (request.adapterId !== adapterId || request.body.model!==model || !SAFE_ID.test(request.requestId)
        || request.method !== 'POST' || request.endpoint !== '/v1/images/generations'
        || request.allowedDataClasses.some(item => !SAFE_ID.test(item))) {
        fail(new SfProjectCopyText("/source_e72e0b0940ec4e6a431e1cad",'Agnes 图片请求不符合已登记能力合同'))
      }
      if (Object.keys(request.body).some(key => /api[-_]?key|authorization|credential/i.test(key))) {
        fail(new SfProjectCopyText("/source_9b6bad9b9b4f406fd1c54785",'Agnes 图片请求体不能携带凭据字段'))
      }
      const response = await fetcher(endpoint, {
        method: 'POST', mode: 'cors', credentials: 'omit', signal,
        headers: {
          authorization: `Bearer ${input.config.apiKey}`,
          'content-type': 'application/json',
          'x-storyforge-idempotency-key': request.requestId,
        },
        body: JSON.stringify(request.body),
      })
      const json = await readAgnesJson(response, onRawResponse)
      const usage = json && typeof json === 'object' && !Array.isArray(json)
        ? (json as Record<string, unknown>).usage ?? null
        : null
      return {
        status: response.status, contentType: response.headers.get('content-type'), body: null, json,
        providerRequestId: responseRequestId(response, json), usage, costUsd: null,
      }
    },
    async fetchExternalAsset(asset, signal) {
      if (!Number.isInteger(asset.maximumBytes) || asset.maximumBytes < 1
        || asset.maximumBytes > MAX_RELAY_RESPONSE_BYTES) fail(new SfProjectCopyText("/source_2c9d492513aeecf1d68b6403",'Agnes 图片下载上限无效'))
      const url = validateAssetUrl(asset.url)
      const response = await fetcher(url, {
        method: 'GET', mode: 'cors', credentials: 'omit', redirect: 'follow',
        referrerPolicy: 'no-referrer', signal,
      })
      if (!response.ok) fail(((sfDetailP08)=>new SfProjectCopyText("/source_bbe81ef27a498adef751a165",`Agnes 图片下载失败:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(response.status)))
      const finalUrl = validateAssetUrl(response.url || url.href)
      void finalUrl
      const declared = response.headers.get('content-length')
      if (declared != null) {
        const length = Number(declared)
        if (!Number.isInteger(length) || length < 1 || length > asset.maximumBytes) {
          fail(new SfProjectCopyText("/source_efeb19b3a3fb14db18e407a0",'Agnes 图片下载大小声明无效'))
        }
      }
      const body = await response.arrayBuffer()
      if (body.byteLength < 1 || body.byteLength > asset.maximumBytes) fail(new SfProjectCopyText("/source_66d11686dad4f405f723d816",'Agnes 图片下载大小无效'))
      return body
    },
  }
}

interface ConfiguredAgnesImageInput {
  projectId: number
  requirement: ProviderCapabilityRequirementV1
  config?: AIConfig
  fetcher?: Fetcher
  now?: number
}
async function resolveConfiguredAgnesImage(input:ConfiguredAgnesImageInput,image25:boolean):Promise<ResolvedProductMediaCapabilityV1>{
  if (input.requirement.mediaClass !== 'image') fail(new SfProjectCopyText("/source_d33e2e1ce495f9dfb1bbc32e",'Agnes 图片 capability 只能绑定 image requirement'))
  const config = configuredAgnesConfig(input.config)
  const readiness = inspectConfiguredAgnesImageCapabilityV1({ projectId: input.projectId, config })
  if (!readiness.ready) fail(readiness.issue || new SfForwardedCopy("/source_f5d9c219b89ba663862ded5c",'Agnes 图片能力未就绪'))
  const adapterId = image25?'agnes.image-2.5-flash.v1' as const:'agnes.image-2.1-flash.v1' as const
  const model=image25?'agnes-image-2.5-flash' as const:'agnes-image-2.1-flash' as const
  const version=image25?2 as const:1 as const
  const adapter = resolveProductMediaProviderAdapterV1(adapterId)
  const identity = {
    schema: 'storyforge.configured-agnes-image-capability' as const, version,
    requirementKey: input.requirement.requirementKey, adapterId, adapterVersion: 1 as const,
    provider: 'agnes' as const, model,
    endpointOrigin: readiness.endpointOrigin, executionLocation: 'browser-direct' as const,
    credentialSource: 'existing-ai-config' as const, credentialPresent: true as const,
  }
  const capabilityHash = await hashProductProductionValueV2(identity)
  const body = {
    schema: 'storyforge.configured-agnes-image-binding-receipt' as const, version,
    requirementKey: input.requirement.requirementKey, adapterId, adapterVersion: 1 as const,
    provider: 'agnes' as const, model,
    endpointOrigin: readiness.endpointOrigin, executionLocation: 'browser-direct' as const,
    credentialSource: 'existing-ai-config' as const, credentialPresent: true as const,
    capabilityHash, boundAt: input.now ?? Date.now(),
  }
  const receipt = {
    ...body, receiptHash: await hashProductProductionValueV2(body),
  } as ConfiguredAgnesImageBindingReceiptV1|ConfiguredAgnesImageBindingReceiptV2
  if (/api[-_]?key|authorization|bearer/i.test(JSON.stringify(receipt))) {
    fail(new SfProjectCopyText("/source_44d92599ffa20e874a2f85c3",'Agnes 图片 binding receipt 含敏感字段'))
  }
  return {
    adapter,
    transport: createConfiguredAgnesImageTransportV1({ config, fetcher: input.fetcher,image25 }),
    binding: { requirementKey: input.requirement.requirementKey, adapterId, bindingHash: capabilityHash },
    receipt,
  }
}

/** Legacy route remains exactly 2.1 regardless of the configured text model. */
export function resolveConfiguredAgnesImageCapabilityV1(input:ConfiguredAgnesImageInput){return resolveConfiguredAgnesImage(input,false)}
/** Explicit 2.5 route only; no fallback to 2.1 on any failure. */
export function resolveConfiguredAgnesImageCapabilityV2(input:ConfiguredAgnesImageInput){return resolveConfiguredAgnesImage(input,true)}

export function configuredAuthoredImagePackUrlV1(): string | null {
  const value = import.meta.env.VITE_STORYFORGE_AUTHORED_IMAGE_PACK_URL?.trim()
  if (!value) return null
  const base = import.meta.env.BASE_URL?.trim() || '/'
  if (value.startsWith('/prototypes/') && base !== '/') {
    return `${base.replace(/\/$/, '')}${value}`
  }
  return value
}

export function inspectAuthoredImagePackConfigurationV1(input: {
  manifestUrl?: string | null
  environment?: 'test' | 'development' | 'production'
  pageOrigin?: string
} = {}): AuthoredImagePackReadinessV1 {
  const manifestUrl = input.manifestUrl === undefined ? configuredAuthoredImagePackUrlV1() : input.manifestUrl
  if (!manifestUrl) return {
    configured: false, ready: false, manifestPath: null,
    issue: getProjectCopy().text('/source_37274382ea1857ba626a0961'),
  }
  try {
    const environment = input.environment
      ?? (import.meta.env.PROD ? 'production' : import.meta.env.MODE === 'test' ? 'test' : 'development')
    const url = authoredPackManifestUrl({ manifestUrl, environment, pageOrigin: input.pageOrigin })
    return { configured: true, ready: true, manifestPath: url.pathname, issue: null }
  } catch (cause) {
    return {
      configured: true, ready: false, manifestPath: null,
      issue: cause instanceof Error ? cause.message : getProjectCopy().text('/source_c6e84c7f9ce6eef483ab7ba7'),
    }
  }
}

export function createAuthoredImagePackTransportV1(input: {
  manifestUrl: URL
  manifest: AuthoredImagePackManifestV1
  fetcher?: Fetcher
}): MediaProviderTransportV1 {
  const fetcher = input.fetcher ?? DEFAULT_FETCHER
  const manifestDirectory = new URL('.', input.manifestUrl)
  const assets = new Map(input.manifest.assets.map(asset => [asset.artifactKey, asset]))
  return {
    executionLocation: 'browser-direct',
    async request(request: RedactedMediaTransportRequestV1, signal: AbortSignal) {
      if (request.adapterId !== 'storyforge.authored-image-pack.v1'
        || !SAFE_ID.test(request.requestId)
        || request.method !== 'POST'
        || request.endpoint !== '/v1/storyforge/authored-image-pack/read'
        || request.allowedDataClasses.some(item => !SAFE_ID.test(item))) {
        fail(new SfProjectCopyText("/source_020c95bee2b7f4a97240f788",'作者媒资包请求不符合已登记能力合同'))
      }
      const body = record(request.body, new SfProjectCopyText("/source_b819a757aa3e519c238b5980",'作者媒资包请求'))
      exactKeys(body, ['artifactKey', 'mediaKind'], new SfProjectCopyText("/source_b819a757aa3e519c238b5980",'作者媒资包请求'))
      if (!SAFE_ID.test(String(body.artifactKey ?? ''))) fail(new SfProjectCopyText("/source_7443572595e15601fc597f9c",'作者媒资包 artifactKey 无效'))
      const asset = assets.get(String(body.artifactKey))
      if (!asset) fail(((sfDetailP09)=>new SfProjectCopyText("/source_b0459af909e7871d33baad70",`作者媒资包缺少 Artifact:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(String(body.artifactKey))))
      if (body.mediaKind !== asset.mediaKind) fail(((sfDetailP010)=>new SfProjectCopyText("/source_2ba6ec0553c4a6f09eb500ed",`作者媒资包 mediaKind 不匹配:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(asset.artifactKey)))
      const assetUrl = new URL(asset.fileName, manifestDirectory)
      if (assetUrl.origin !== input.manifestUrl.origin
        || !assetUrl.pathname.startsWith(manifestDirectory.pathname)
        || assetUrl.pathname.includes('/../')) {
        fail(((sfDetailP011)=>new SfProjectCopyText("/source_c8a13a352bb9f31152f59ce8",`作者媒资包资产路径越界:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(asset.artifactKey)))
      }
      const response = await fetcher(assetUrl, {
        method: 'GET', credentials: 'omit', mode: 'same-origin', redirect: 'error',
        cache: 'no-store', referrerPolicy: 'no-referrer', signal,
      })
      if (!response.ok) fail(((sfDetailP012,sfDetailP1)=>new SfProjectCopyText("/source_1042b5f223010495d7deb0cd",`作者媒资包资产读取失败:${sfDetailP012}/${sfDetailP1}`,{p0:sfDetailP012,p1:sfDetailP1}))(sfCopyParameter(asset.artifactKey),sfCopyParameter(response.status)))
      const declared = response.headers.get('content-length')
      if (declared != null && (!Number.isInteger(Number(declared)) || Number(declared) !== asset.byteSize)) {
        fail(((sfDetailP013)=>new SfProjectCopyText("/source_0e8faf17308cb8549c96137f",`作者媒资包资产大小声明不一致:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(asset.artifactKey)))
      }
      const data = await response.arrayBuffer()
      if (data.byteLength !== asset.byteSize) fail(((sfDetailP014)=>new SfProjectCopyText("/source_a87fdf70881d027d4909f3d5",`作者媒资包资产大小不一致:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(asset.artifactKey)))
      return {
        status: response.status,
        contentType: response.headers.get('content-type'),
        body: data,
        json: {
          packId: input.manifest.packId,
          packVersion: input.manifest.version,
          artifactKey: asset.artifactKey,
          fileName: asset.fileName,
          declaredContentHash: asset.contentHash,
          mimeType: asset.mimeType,
          width: asset.width,
          height: asset.height,
          title: asset.title,
          altText: asset.altText,
          license: asset.license,
          commercialUse: asset.commercialUse,
          source: asset.source,
        },
        providerRequestId: null,
        usage: null,
        costUsd: null,
      }
    },
  }
}

export async function resolveAuthoredImagePackCapabilityV1(input: {
  requirement: ProviderCapabilityRequirementV1
  manifestUrl?: string | null
  environment?: 'test' | 'development' | 'production'
  pageOrigin?: string
  fetcher?: Fetcher
  now?: number
}): Promise<ResolvedProductMediaCapabilityV1> {
  if (input.requirement.mediaClass !== 'image') fail(new SfProjectCopyText("/source_b169b74546fb8b76146e2e39",'作者媒资包只能绑定 image requirement'))
  const manifestUrl = input.manifestUrl ?? configuredAuthoredImagePackUrlV1()
  if (!manifestUrl) fail(new SfProjectCopyText("/source_9460d1383ec2b8a4ed1c65ce",'当前部署未绑定作者媒资包'))
  const environment = input.environment
    ?? (import.meta.env.PROD ? 'production' : import.meta.env.MODE === 'test' ? 'test' : 'development')
  const url = authoredPackManifestUrl({ manifestUrl, environment, pageOrigin: input.pageOrigin })
  const fetcher = input.fetcher ?? DEFAULT_FETCHER
  const manifest = await readAuthoredImagePackManifestV1({ url, fetcher })
  const adapterId = 'storyforge.authored-image-pack.v1' as const
  const adapter = resolveProductMediaProviderAdapterV1(adapterId)
  if (!adapter.capability.mediaClasses.includes('image') || adapter.capability.commercialEligible) {
    fail(new SfProjectCopyText("/source_17d71cc15e9f6d233242f029",'作者媒资包 adapter capability 无效'))
  }
  const manifestContentHash = await hashProductProductionValueV2(manifest)
  const identity = {
    schema: 'storyforge.authored-image-pack-capability' as const,
    version: 1 as const,
    requirementKey: input.requirement.requirementKey,
    adapterId,
    adapterVersion: 1 as const,
    packId: manifest.packId,
    manifestPath: url.pathname,
    manifestContentHash,
    executionLocation: 'browser-direct' as const,
    credentialSource: 'none' as const,
  }
  const capabilityHash = await hashProductProductionValueV2(identity)
  const body = {
    schema: 'storyforge.authored-image-pack-binding-receipt' as const,
    version: 1 as const,
    requirementKey: input.requirement.requirementKey,
    adapterId,
    adapterVersion: 1 as const,
    packId: manifest.packId,
    manifestPath: url.pathname,
    manifestContentHash,
    executionLocation: 'browser-direct' as const,
    credentialSource: 'none' as const,
    capabilityHash,
    boundAt: input.now ?? Date.now(),
  }
  const receipt: AuthoredImagePackBindingReceiptV1 = {
    ...body,
    receiptHash: await hashProductProductionValueV2(body),
  }
  return {
    adapter,
    transport: createAuthoredImagePackTransportV1({ manifestUrl: url, manifest, fetcher }),
    binding: { requirementKey: input.requirement.requirementKey, adapterId, bindingHash: capabilityHash },
    receipt,
  }
}


function relayEndpoint(value: string, environment: 'test' | 'development' | 'production'): URL {
  let base: URL
  try { base = new URL(value) } catch { fail(new SfProjectCopyText("/source_c572ff3e328f06711f9faf26",'Relay URL 无效')) }
  if (base.username || base.password || base.search || base.hash) fail(new SfProjectCopyText("/source_9718a6f3d48e35cd8fbfc8b4",'Relay URL 不能包含凭据、查询或片段'))
  const loopback = base.hostname === '127.0.0.1' || base.hostname === 'localhost' || base.hostname === '::1'
  if (base.protocol !== 'https:' && !(environment !== 'production' && base.protocol === 'http:' && loopback)) {
    fail(new SfProjectCopyText("/source_8f103de59b29961103f88b66",'生产 Relay 必须使用 HTTPS；开发 HTTP 仅允许 loopback'))
  }
  base.pathname = `${base.pathname.replace(/\/+$/, '')}/v1/storyforge/game-media/execute`
  return base
}

function boundedContentLength(response: Response): void {
  const raw = response.headers.get('content-length')
  if (raw == null) return
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 0 || value > MAX_RELAY_RESPONSE_BYTES) fail(new SfProjectCopyText("/source_55971115e9d0baf8fa6dce67",'Relay 响应大小声明无效'))
}

function providerRequestId(response: Response): string | null {
  const value = response.headers.get('x-storyforge-provider-request-id')
  if (value == null || value === '') return null
  if (!SAFE_ID.test(value)) fail(new SfProjectCopyText("/source_ee2a575d4cea22560419a97c",'Relay provider request id 无效'))
  return value
}

function providerCost(response: Response): number | null {
  const raw = response.headers.get('x-storyforge-provider-cost-usd')
  if (raw == null || raw === '') return null
  const value = Number(raw)
  if (!Number.isFinite(value) || value < 0 || value > 1_000_000) fail(new SfProjectCopyText("/source_d9057f769741b7714df4a9f5",'Relay provider cost 无效'))
  return value
}

function providerUsage(response: Response): unknown {
  const raw = response.headers.get('x-storyforge-provider-usage-b64')
  if (raw == null || raw === '') return null
  if (raw.length > MAX_USAGE_HEADER_BYTES * 2 || !/^[A-Za-z0-9_-]+={0,2}$/.test(raw)) fail(new SfProjectCopyText("/source_28c12f65a68492c00f1f8b2e",'Relay usage header 无效'))
  let binary: string
  try { binary = atob(raw.replace(/-/g, '+').replace(/_/g, '/')) } catch { fail(new SfProjectCopyText("/source_6743a60e683af470135913cd",'Relay usage header 无法解码')) }
  if (binary.length > MAX_USAGE_HEADER_BYTES) fail(new SfProjectCopyText("/source_61bfc1e49f505d26f357b54a",'Relay usage header 过大'))
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0))
  try { return JSON.parse(new TextDecoder().decode(bytes)) } catch { fail(new SfProjectCopyText("/source_e30e97e438f52ce2d7dc26d0",'Relay usage header 不是合法 JSON')) }
}


async function readRelayResponse(response: Response): Promise<Pick<MediaTransportResponseV1, 'body' | 'json'>> {
  boundedContentLength(response)
  const contentType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ?? ''
  if (contentType === 'application/json' || contentType.endsWith('+json')) {
    const text = await response.text()
    if (new TextEncoder().encode(text).byteLength > MAX_RELAY_RESPONSE_BYTES) fail(new SfProjectCopyText("/source_4440675a7c1811da3637bb12",'Relay JSON 响应过大'))
    try { return { body: null, json: text ? JSON.parse(text) : null } } catch { fail(new SfProjectCopyText("/source_74b2987783014edac94b9512",'Relay JSON 响应损坏')) }
  }
  const body = await response.arrayBuffer()
  if (body.byteLength > MAX_RELAY_RESPONSE_BYTES) fail(new SfProjectCopyText("/source_92cccece00d37a4a86d31000",'Relay 二进制响应过大'))
  return { body, json: null }
}

export function createTrustedRelayMediaTransportV1(input: {
  relayUrl: string
  environment: 'test' | 'development' | 'production'
  fetcher?: Fetcher
}): MediaProviderTransportV1 {
  const endpoint = relayEndpoint(input.relayUrl, input.environment)
  const fetcher = input.fetcher ?? DEFAULT_FETCHER
  return {
    executionLocation: 'trusted-relay',
    async request(request: RedactedMediaTransportRequestV1, signal: AbortSignal) {
      if (!SAFE_ID.test(request.adapterId) || !SAFE_ID.test(request.requestId)
        || request.method !== 'POST' || !request.endpoint.startsWith('/')
        || request.allowedDataClasses.some(item => !SAFE_ID.test(item))) fail(new SfProjectCopyText("/source_8668c14141141c9e3be7abff",'Relay 请求不符合去敏合同'))
      const envelope = {
        schema: 'storyforge.media-relay-request', version: 1,
        adapterId: request.adapterId, requestId: request.requestId,
        upstream: { method: request.method, endpoint: request.endpoint, body: request.body },
        allowedDataClasses: [...request.allowedDataClasses],
      }
      const serialized = JSON.stringify(envelope)
      if (/api[-_]?key|authorization|bearer\s|sk-[A-Za-z0-9]/i.test(serialized)) fail(new SfProjectCopyText("/source_6c914923fadf65e60e1cf4e0",'Relay 请求含疑似凭据'))
      const response = await fetcher(endpoint, {
        method: 'POST', credentials: 'include', mode: 'cors', signal,
        headers: {
          'content-type': 'application/json',
          'x-storyforge-relay-contract': '1',
          'x-storyforge-idempotency-key': request.requestId,
        },
        body: serialized,
      })
      const parsed = await readRelayResponse(response)
      return {
        status: response.status,
        contentType: response.headers.get('content-type'),
        ...parsed,
        providerRequestId: providerRequestId(response),
        usage: providerUsage(response),
        costUsd: providerCost(response),
      }
    },
  }
}

function adapterIdFor(requirement: ProviderCapabilityRequirementV1): string {
  if (requirement.mediaClass === 'image') return 'openai.gpt-image-2.v1'
  if (requirement.mediaClass === 'music') return 'elevenlabs.music.v2'
  if (requirement.mediaClass === 'sfx') return 'elevenlabs.sound-effects.v2'
  fail(((sfDetailP015)=>new SfProjectCopyText("/source_f4132571c8a6a2cab7b1084f",`Relay 不支持 capability mediaClass:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(requirement.mediaClass)))
}

export function configuredMediaRelayUrlV1(): string | null {
  const value = import.meta.env.VITE_STORYFORGE_MEDIA_RELAY_URL?.trim()
  return value || null
}

/**
 * Safe deployment preflight. It validates only the non-secret relay location;
 * provider credentials remain on the relay and are never returned to the UI.
 */
export function inspectTrustedRelayMediaConfigurationV1(input: {
  relayUrl?: string | null
  environment?: 'test' | 'development' | 'production'
} = {}): MediaRelayConfigurationReadinessV1 {
  const relayUrl = input.relayUrl === undefined ? configuredMediaRelayUrlV1() : input.relayUrl
  if (!relayUrl) return {
    configured: false,
    ready: false,
    relayOrigin: null,
    issue: '外部媒体可信中继尚未由部署方配置。',
  }
  try {
    const environment = input.environment
      ?? (import.meta.env.PROD ? 'production' : import.meta.env.MODE === 'test' ? 'test' : 'development')
    const endpoint = relayEndpoint(relayUrl, environment)
    return { configured: true, ready: true, relayOrigin: endpoint.origin, issue: null }
  } catch (cause) {
    return {
      configured: true,
      ready: false,
      relayOrigin: null,
      issue: cause instanceof Error ? cause.message : '外部媒体可信中继配置无效。',
    }
  }
}

export async function resolveTrustedRelayMediaCapabilityV1(input: {
  requirement: ProviderCapabilityRequirementV1
  relayUrl?: string | null
  environment?: 'test' | 'development' | 'production'
  fetcher?: Fetcher
  now?: number
}): Promise<ResolvedProductMediaCapabilityV1> {
  const relayUrl = input.relayUrl ?? configuredMediaRelayUrlV1()
  if (!relayUrl) fail(new SfProjectCopyText("/source_92a91c91f06dbeb77fb483dc",'未配置可信媒资 Relay；生产页不会要求重复填写 provider Key'))
  const environment = input.environment ?? (import.meta.env.PROD ? 'production' : import.meta.env.MODE === 'test' ? 'test' : 'development')
  const adapterId = adapterIdFor(input.requirement)
  const adapter = resolveProductMediaProviderAdapterV1(adapterId)
  if (!adapter.capability.commercialEligible || !adapter.capability.mediaClasses.includes(input.requirement.mediaClass as never)) {
    fail(new SfProjectCopyText("/source_6559e5dbe99e5ac7c762eef1",'adapter capability 与 Brief requirement 不一致'))
  }
  const endpoint = relayEndpoint(relayUrl, environment)
  const identity = {
    schema: 'storyforge.media-relay-capability' as const, version: 1 as const,
    requirementKey: input.requirement.requirementKey, adapterId, adapterVersion: 1 as const,
    relayOrigin: endpoint.origin, executionLocation: 'trusted-relay' as const,
    credentialSource: 'relay-session' as const,
  }
  const capabilityHash = await hashProductProductionValueV2(identity)
  const body = {
    schema: 'storyforge.media-relay-binding-receipt' as const, version: 1 as const,
    requirementKey: input.requirement.requirementKey, adapterId, adapterVersion: 1 as const,
    relayOrigin: endpoint.origin, executionLocation: 'trusted-relay' as const,
    credentialSource: 'relay-session' as const, capabilityHash,
    boundAt: input.now ?? Date.now(),
  }
  const receipt: MediaRelayBindingReceiptV1 = {
    ...body, receiptHash: await hashProductProductionValueV2(body),
  }
  return {
    adapter,
    transport: createTrustedRelayMediaTransportV1({ relayUrl, environment, fetcher: input.fetcher }),
    binding: { requirementKey: input.requirement.requirementKey, adapterId, bindingHash: capabilityHash },
    receipt,
  }
}
