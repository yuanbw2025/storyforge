import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {formatProjectCopyText, readPreparedProjectCopy} from '../../i18n/project-copy-value'
import {isLangCode, type LangCode} from '../../i18n/catalog'
import type { ProductMediaKind } from '../types'
import { AIError } from '../types'
import { assertExactRunArtifactBodySafeV1 } from '../memory/evidence-policy'
import { sha256MediaData } from './media-blob-store'

export type ProductMediaClassV1 = 'image' | 'music' | 'sfx'
export type MediaExecutionLocationV1 = 'browser-direct' | 'local-relay' | 'trusted-relay'

export interface ProductMediaProviderCapabilityV1 {
  adapterId: string
  version: 1
  mediaClasses: ProductMediaClassV1[]
  operations: Array<'generate' | 'reuse' | 'import'>
  executionLocations: MediaExecutionLocationV1[]
  maximumOutputsPerRequest: number
  commercialEligible: boolean
  availability: 'implemented' | 'catalog-service' | 'import-service'
}

export interface ProductMediaRequestV1 {
  schema: 'storyforge.product-media-request'
  version: 1
  requestId: string
  adapterId: string
  mediaClass: ProductMediaClassV1
  mediaKind: ProductMediaKind
  requirementKey: string
  artifactKey: string
  prompt: string
  negativePrompt: string
  /** Captured for new requests; absent historical requests retain their bytes. */
  instructionLocale?: LangCode
  count: number
  width: number | null
  height: number | null
  durationMs: number | null
  inputHash: string
  qualityProfile: 'prototype' | 'internal' | 'commercial-candidate'
  environment: 'test' | 'development' | 'production'
  allowedDataClasses: string[]
  rightsPolicyVersion: string
}

export interface ProductMediaEstimateV1 {
  requestId: string
  outputCount: number
  estimatedCostUsd: number | null
  estimatedDurationMs: number
  estimatedStorageBytes: number
}

export interface RedactedMediaTransportRequestV1 {
  adapterId: string
  requestId: string
  method: 'POST'
  endpoint: string
  body: Record<string, unknown>
  allowedDataClasses: string[]
}

export interface MediaTransportResponseV1 {
  status: number
  contentType: string | null
  body: ArrayBuffer | null
  json: unknown
  providerRequestId: string | null
  usage: unknown
  costUsd: number | null
}

export interface MediaProviderTransportV1 {
  executionLocation: MediaExecutionLocationV1
  rawResponseEvidence?: 'utf8-text-v1'
  request(input: RedactedMediaTransportRequestV1, signal: AbortSignal,
    onRawResponse?: (response: { status: number; contentType: string | null; providerRequestId: string | null; text: string }) => Promise<void>): Promise<MediaTransportResponseV1>
  fetchExternalAsset?(input: { url: string; maximumBytes: number }, signal: AbortSignal): Promise<ArrayBuffer>
}

export interface ProductMediaCandidateV1 {
  schema: 'storyforge.product-media-candidate'
  version: 1
  adapterId: string
  requestId: string
  candidateIndex: number
  mediaClass: ProductMediaClassV1
  mediaKind: ProductMediaKind
  mimeType: string
  byteSize: number
  contentHash: string
  data: ArrayBuffer
  metadata: Record<string, unknown>
  rights: {
    origin: 'generated' | 'procedural' | 'fixture'
    adapterId: string
    rightsPolicyVersion: string
    commercialUse: boolean
    requiresProviderTermsReview: boolean
  }
  providerReceipt: {
    providerRequestId: string | null
    executionLocation: MediaExecutionLocationV1
    usage: unknown
    costUsd: number | null
  }
}

export interface ProductMediaProviderAdapterV1 {
  capability: ProductMediaProviderCapabilityV1
  estimate(request: ProductMediaRequestV1): Promise<ProductMediaEstimateV1>
  generate(
    request: ProductMediaRequestV1,
    transport: MediaProviderTransportV1,
    signal: AbortSignal,
  ): Promise<ProductMediaCandidateV1[]>
  parseAndVerify(candidate: unknown): Promise<ProductMediaCandidateV1>
}

const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const HASH = /^[a-f0-9]{64}$/

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_6f89355d6261544b6d686abc", `[product-media-adapter] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function providerSafetyRefused(response: MediaTransportResponseV1): boolean {
  if (response.status !== 400 && response.status !== 403 && response.status !== 422) return false
  let summary = ''
  try { summary = JSON.stringify(response.json ?? '').slice(0, 4_000).toLowerCase() } catch { return false }
  return /safety|content[_ -]?policy|moderation|unsafe|blocked[_ -]?prompt/.test(summary)
}

function assertProviderResponse(response: MediaTransportResponseV1, label: string, locale?: LangCode, requiresBody = false): void {
  if (providerSafetyRefused(response)) fail('provider-safety-refusal')
  if (response.status < 200 || response.status >= 300) {
    const root = response.json && typeof response.json === 'object' ? response.json as Record<string, unknown> : {}
    const error = root.error && typeof root.error === 'object' ? root.error as Record<string, unknown> : root
    let detail = ['code', 'type', 'message', 'param'].flatMap(key => (
      typeof error[key] === 'string' ? [`${key}: ${String(error[key]).slice(0, 600)}`] : []
    )).join(' · ')
    detail = detail.replace(/\bBearer\s+\S+/gi, 'Bearer [redacted]')
      .replace(/\b(?:sk|ak)-[A-Za-z0-9_-]{8,}\b/g, '[redacted]')
      .replace(/(?:authorization|api[-_ ]?key)\s*[:=]\s*\S+/gi, 'credential=[redacted]')
    try { assertExactRunArtifactBodySafeV1({ artifactKind: 'tool-result', body: detail }) }
    catch { detail = formatProjectCopyText(locale, '/source_c4c977b43ee4afdb635428c4', '服务端错误详情包含不适合保存的内容') }
    throw new AIError(response.status, ((p0, p1, p2) => formatProjectCopyText(locale, '/source_78a5ab6700b03bfa8207084d', `${p0} 响应无效:${p1}${p2}`, { p0, p1, p2 }))(`${(label)}`, `${(response.status)}`, `${(detail ? ` · ${detail}` : '')}`))
  }
  if (requiresBody && !response.body) fail(((sfDetailP0)=>new SfProjectCopyText("/source_5da9ed4c87e95585f7496478",`${sfDetailP0} 响应缺少媒体载荷`,{p0:sfDetailP0}))(sfCopyParameter(label)))
}

function row(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP02)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP02} 必须是对象`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function allowedKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const unknown = Object.keys(value).filter(key => !keys.includes(key))
  if (unknown.length) fail(((sfDetailP03,sfDetailP1)=>new SfProjectCopyText("/source_159c7b315f03a18c90959981",`${sfDetailP03} 包含未允许字段:${sfDetailP1}`,{p0:sfDetailP03,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(unknown.join(','))))
}

function assertRequest(request: ProductMediaRequestV1, capability: ProductMediaProviderCapabilityV1): void {
  if (request.schema !== 'storyforge.product-media-request' || request.version !== 1
    || request.adapterId !== capability.adapterId || !KEY.test(request.requestId)
    || !KEY.test(request.requirementKey) || !KEY.test(request.artifactKey)
    || !HASH.test(request.inputHash) || !request.prompt.trim() || request.instructionLocale !== undefined && !isLangCode(request.instructionLocale) || !Number.isInteger(request.count) || request.count < 1 || request.count > capability.maximumOutputsPerRequest || !capability.mediaClasses.includes(request.mediaClass) || request.allowedDataClasses.some(item => !KEY.test(item)) || !KEY.test(request.rightsPolicyVersion)) fail(new SfProjectCopyText("/source_a93dc1b7fe61d28657ac8a51",'媒体请求不符合 adapter capability'))
  if (request.mediaClass === 'image' && !['background', 'character-pose', 'character-expression', 'cg', 'ui'].includes(request.mediaKind)) {
    fail(new SfProjectCopyText("/source_b7e3ab8c17a7befc96258a1d",'图片请求的 mediaKind 无效'))
  }
  if (request.mediaClass === 'music' && request.mediaKind !== 'bgm') fail(new SfProjectCopyText("/source_68cdd4470414c47085a4eb31",'音乐请求必须使用 bgm'))
  if (request.mediaClass === 'sfx' && !['sfx', 'ambience'].includes(request.mediaKind)) fail(new SfProjectCopyText("/source_2aa03ee831a8c13ded527a6e",'音效请求 mediaKind 无效'))
}

/** Author prompts are opaque parameters. The adapter adds only its fixed
 * negative-instruction wrapper in the request's captured language. */
export function productMediaProviderPromptV1(request: Pick<ProductMediaRequestV1, 'prompt' | 'negativePrompt' | 'instructionLocale'>): string {
  if (!request.negativePrompt.trim()) return request.prompt
  const negative = request.instructionLocale === undefined ? `Avoid: ${request.negativePrompt}`
    : readPreparedProjectCopy(request.instructionLocale).text('/source_ae35c3febbf3dc223095cb0e', {p0: request.negativePrompt})
  return `${request.prompt}\n${negative}`
}

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

function decodeBase64(value: unknown): ArrayBuffer {
  if (typeof value !== 'string' || value.length < 8 || value.length > 150_000_000) {
    fail(new SfProjectCopyText("/source_a4c7581195e7e0b9bca3a759",'provider base64 无效'))
  }
  // Some OpenAI-compatible image gateways preserve RFC 4648 line wrapping,
  // omit padding, use the URL-safe alphabet, or return a Data URI even though
  // the field is named b64_json. Normalize only those bounded encodings; the
  // decoded bytes are still checked against their real MIME signature below.
  const dataUri = value.match(/^data:(image\/(?:png|jpeg|webp));base64,/i)
  const payload = (dataUri ? value.slice(dataUri[0].length) : value)
    .replace(/[\t\n\f\r ]/g, '')
    .replace(/-/g, '+')
    .replace(/_/g, '/')
  const padding = payload.length % 4 === 0 ? '' : '='.repeat(4 - (payload.length % 4))
  const normalized = `${payload}${padding}`
  if (normalized.length < 8 || normalized.length > 150_000_000
    || normalized.length % 4 !== 0
    || !/^[A-Za-z0-9+/]+={0,2}$/.test(normalized)) fail(new SfProjectCopyText("/source_a4c7581195e7e0b9bca3a759",'provider base64 无效'))
  let decoded: string
  try { decoded = atob(normalized) } catch { fail(new SfProjectCopyText("/source_1d46fb1ae01ae3ff00f1eae9",'provider base64 无法解码')) }
  const bytes = new Uint8Array(decoded.length)
  for (let index = 0; index < decoded.length; index += 1) bytes[index] = decoded.charCodeAt(index)
  return asArrayBuffer(bytes)
}

/** Detect the real supported media MIME from bytes; caller metadata is never trusted. */
export function detectProductMediaMimeTypeV1(data: ArrayBuffer): string | null {
  const bytes = new Uint8Array(data)
  const ascii = (start: number, length: number) => String.fromCharCode(...bytes.slice(start, start + length))
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(1, 3) === 'PNG') return 'image/png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return 'image/webp'
  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WAVE') return 'audio/wav'
  if (bytes.length >= 4 && ascii(0, 4) === 'OggS') return 'audio/ogg'
  if (bytes.length >= 3 && ascii(0, 3) === 'ID3') return 'audio/mpeg'
  if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return 'audio/mpeg'
  return null
}

/** Reads intrinsic dimensions from provider bytes without trusting request metadata. */
export function detectProductImageDimensionsV1(data: ArrayBuffer): { width: number; height: number } | null {
  const bytes = new Uint8Array(data)
  const view = new DataView(data)
  const valid = (width: number, height: number) => (
    Number.isInteger(width) && Number.isInteger(height)
      && width > 0 && height > 0 && width <= 32_768 && height <= 32_768
      ? { width, height } : null
  )
  if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50
    && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return valid(view.getUint32(16, false), view.getUint32(20, false))
  }
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) { offset += 1; continue }
      while (offset < bytes.length && bytes[offset] === 0xff) offset += 1
      const marker = bytes[offset++]
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
      if (offset + 2 > bytes.length) break
      const length = view.getUint16(offset, false)
      if (length < 2 || offset + length > bytes.length) break
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)
        && length >= 7) return valid(view.getUint16(offset + 5, false), view.getUint16(offset + 3, false))
      offset += length
    }
    return null
  }
  const ascii = (start: number, length: number) => String.fromCharCode(...bytes.slice(start, start + length))
  if (bytes.length >= 30 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
    const chunk = ascii(12, 4)
    if (chunk === 'VP8X') {
      const width = 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16)
      const height = 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16)
      return valid(width, height)
    }
    if (chunk === 'VP8L' && bytes[20] === 0x2f) {
      const width = 1 + bytes[21] + ((bytes[22] & 0x3f) << 8)
      const height = 1 + ((bytes[22] >> 6) | (bytes[23] << 2) | ((bytes[24] & 0x0f) << 10))
      return valid(width, height)
    }
    if (chunk === 'VP8 ' && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      return valid(view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff)
    }
  }
  return null
}

/**
 * Providers may honor an authorized aspect ratio with a native 1K/2K size
 * rather than the exact requested pixels. Preserve the actual dimensions and
 * accept only a useful delivery whose ratio stays within the governed target.
 */
export function isProductImageDeliveryDimensionCompatibleV1(input: {
  requestedWidth: number
  requestedHeight: number
  actualWidth: number
  actualHeight: number
}): boolean {
  const values = [input.requestedWidth, input.requestedHeight, input.actualWidth, input.actualHeight]
  if (values.some(value => !Number.isSafeInteger(value) || value < 1 || value > 32_768)) return false
  if (input.actualWidth < 320 || input.actualHeight < 320) return false
  const requestedRatio = input.requestedWidth / input.requestedHeight
  const actualRatio = input.actualWidth / input.actualHeight
  return Math.abs(actualRatio - requestedRatio) / requestedRatio <= 0.08
}

async function candidate(input: {
  adapterId: string
  request: ProductMediaRequestV1
  candidateIndex: number
  data: ArrayBuffer
  expectedMimeTypes: string[]
  metadata?: Record<string, unknown>
  origin: ProductMediaCandidateV1['rights']['origin']
  commercialUse: boolean
  transport: MediaProviderTransportV1
  response?: MediaTransportResponseV1
}): Promise<ProductMediaCandidateV1> {
  if (input.data.byteLength < 4 || input.data.byteLength > 100 * 1024 * 1024) fail(new SfProjectCopyText("/source_b8fc72820f596be322658cce",'候选大小无效'))
  const mimeType = detectProductMediaMimeTypeV1(input.data)
  if (!mimeType || !input.expectedMimeTypes.includes(mimeType)) fail(new SfProjectCopyText("/source_e060e83cae1e9178d135be91",'候选真实 MIME 与请求不一致'))
  const contentHash = await sha256MediaData(input.data)
  return {
    schema: 'storyforge.product-media-candidate', version: 1,
    adapterId: input.adapterId, requestId: input.request.requestId,
    candidateIndex: input.candidateIndex, mediaClass: input.request.mediaClass,
    mediaKind: input.request.mediaKind, mimeType, byteSize: input.data.byteLength,
    contentHash, data: input.data.slice(0), metadata: structuredClone(input.metadata ?? {}),
    rights: {
      origin: input.origin, adapterId: input.adapterId,
      rightsPolicyVersion: input.request.rightsPolicyVersion,
      commercialUse: input.commercialUse,
      requiresProviderTermsReview: input.origin === 'generated',
    },
    providerReceipt: {
      providerRequestId: input.response?.providerRequestId ?? null,
      executionLocation: input.transport.executionLocation,
      usage: structuredClone(input.response?.usage ?? null),
      costUsd: input.response?.costUsd ?? null,
    },
  }
}

async function verifyCandidate(value: unknown, adapterId: string): Promise<ProductMediaCandidateV1> {
  const item = row(value, 'candidate') as unknown as ProductMediaCandidateV1
  if (item.schema !== 'storyforge.product-media-candidate' || item.version !== 1
    || item.adapterId !== adapterId || !KEY.test(item.requestId) || !Number.isInteger(item.candidateIndex)
    || item.candidateIndex < 0 || !(item.data instanceof ArrayBuffer)
    || item.byteSize !== item.data.byteLength || !HASH.test(item.contentHash)
    || await sha256MediaData(item.data) !== item.contentHash
    || detectProductMediaMimeTypeV1(item.data) !== item.mimeType) fail(new SfProjectCopyText("/source_f43e6f690820151c57c5cd23",'候选验证失败'))
  return structuredClone(item)
}

function estimate(request: ProductMediaRequestV1, bytesPerOutput: number, durationMs: number): ProductMediaEstimateV1 {
  return {
    requestId: request.requestId, outputCount: request.count, estimatedCostUsd: null,
    estimatedDurationMs: durationMs, estimatedStorageBytes: bytesPerOutput * request.count,
  }
}

const OPENAI_IMAGE_CAPABILITY: ProductMediaProviderCapabilityV1 = {
  adapterId: 'openai.gpt-image-2.v1', version: 1, mediaClasses: ['image'], operations: ['generate'],
  executionLocations: ['local-relay', 'trusted-relay'], maximumOutputsPerRequest: 4,
  commercialEligible: true, availability: 'implemented',
}

const AGNES_IMAGE_CAPABILITY: ProductMediaProviderCapabilityV1 = {
  adapterId: 'agnes.image-2.1-flash.v1', version: 1, mediaClasses: ['image'], operations: ['generate'],
  executionLocations: ['browser-direct'], maximumOutputsPerRequest: 1,
  commercialEligible: true, availability: 'implemented',
}

const AUTHORED_IMAGE_PACK_CAPABILITY: ProductMediaProviderCapabilityV1 = {
  adapterId: 'storyforge.authored-image-pack.v1', version: 1, mediaClasses: ['image'],
  operations: ['reuse', 'import'], executionLocations: ['browser-direct'], maximumOutputsPerRequest: 1,
  commercialEligible: false, availability: 'implemented',
}

function agnesImageRatio(width: number | null, height: number | null): string {
  if (width == null || height == null || width === height) return '1:1'
  const requested = width / height
  const supported = [
    ['3:4', 3 / 4], ['4:3', 4 / 3], ['16:9', 16 / 9], ['9:16', 9 / 16],
    ['2:3', 2 / 3], ['3:2', 3 / 2], ['21:9', 21 / 9],
  ] as const
  return supported.reduce((best, candidate) => (
    Math.abs(candidate[1] - requested) < Math.abs(best[1] - requested) ? candidate : best
  ))[0]
}

/**
 * Agnes image generation uses the same user-owned Agnes connection as text,
 * but a dedicated image model and endpoint. The adapter receives only a
 * credential-holding transport; requests and durable receipts stay redacted.
 */
function createAgnesImageAdapterV1(model:'agnes-image-2.1-flash'|'agnes-image-2.5-flash'):ProductMediaProviderAdapterV1 {
  const capability:ProductMediaProviderCapabilityV1=model==='agnes-image-2.1-flash'?AGNES_IMAGE_CAPABILITY
    :{...AGNES_IMAGE_CAPABILITY,adapterId:'agnes.image-2.5-flash.v1'}
  return {
    capability,
    async estimate(request) { assertRequest(request, capability); return estimate(request, 4_000_000, 120_000) },
    async generate(request, transport, signal) {
      assertRequest(request, capability)
      if (!capability.executionLocations.includes(transport.executionLocation)) {
        fail(new SfProjectCopyText("/source_36b972e2e19e5d5e80a824aa",'Agnes 图片 transport 位置未授权'))
      }
      const ratio = agnesImageRatio(request.width, request.height)
      const prompt = productMediaProviderPromptV1(request)
      const requiresAlpha = request.mediaKind === 'character-pose' || request.mediaKind === 'character-expression'
      const response = await transport.request({
        adapterId: capability.adapterId, requestId: request.requestId, method: 'POST',
        endpoint: '/v1/images/generations', allowedDataClasses: [...request.allowedDataClasses],
        body: {
          model, prompt, size: '1K', ratio, return_base64: true,
          extra_body: { response_format: 'b64_json' },
        },
      }, signal)
      assertProviderResponse(response, formatProjectCopyText(request.instructionLocale, '/source_d4e64a727115a107dfeb8627', 'Agnes 图片'), request.instructionLocale)
      const root = row(response.json, new SfProjectCopyText("/source_a9b06a3c54c262f01e55f889",'Agnes image response'))
      allowedKeys(root, [
        'created', 'data', 'usage',
        'background', 'output_format', 'quality', 'size', 'task_id',
      ], new SfProjectCopyText("/source_a9b06a3c54c262f01e55f889",'Agnes image response'))
      if (root.task_id != null && (typeof root.task_id !== 'string' || !KEY.test(root.task_id))) {
        fail(new SfProjectCopyText("/source_1f75f94a3d02a29ade9a4853",'Agnes image response.task_id 元数据无效'))
      }
      for (const metadataKey of ['background', 'output_format', 'quality', 'size'] as const) {
        const value = root[metadataKey]
        if (value != null && (typeof value !== 'string' || value.length > 100)) {
          fail(((sfDetailP04)=>new SfProjectCopyText("/source_25ae80cef4fabd84c327e17c",`Agnes image response.${sfDetailP04} 元数据无效`,{p0:sfDetailP04}))(sfCopyParameter(metadataKey)))
        }
      }
      if (!Array.isArray(root.data) || root.data.length !== request.count) fail(new SfProjectCopyText("/source_f58385e535bef2c434361c46",'Agnes 图片数量不一致'))
      return Promise.all(root.data.map(async (raw, index) => {
        const image = row(raw, ((sfDetailP05)=>new SfProjectCopyText("/source_42b0f4b87627826b0c905ab5",`Agnes image data[${sfDetailP05}]`,{p0:sfDetailP05}))(sfCopyParameter(index)))
        allowedKeys(image, ['url', 'b64_json', 'revised_prompt'], ((sfDetailP06)=>new SfProjectCopyText("/source_42b0f4b87627826b0c905ab5",`Agnes image data[${sfDetailP06}]`,{p0:sfDetailP06}))(sfCopyParameter(index)))
        const hasBase64 = typeof image.b64_json === 'string' && image.b64_json.trim().length > 0
        const hasUrl = typeof image.url === 'string' && image.url.trim().length > 0
        if (hasBase64 === hasUrl) fail(((sfDetailP07)=>new SfProjectCopyText("/source_18d00a79bae30a6959742319",`Agnes image data[${sfDetailP07}] 必须且只能提供一个图片载荷`,{p0:sfDetailP07}))(sfCopyParameter(index)))
        let data: ArrayBuffer
        let providerDelivery: 'base64' | 'url'
        let providerAssetOrigin: string | null = null
        if (hasBase64) {
          data = decodeBase64(image.b64_json)
          providerDelivery = 'base64'
        } else {
          if (!transport.fetchExternalAsset) fail(new SfProjectCopyText("/source_4829291a6289ae594efc0086",'Agnes URL 图片 transport 未授权'))
          data = await transport.fetchExternalAsset({ url: String(image.url), maximumBytes: 100 * 1024 * 1024 }, signal)
          providerDelivery = 'url'
          try { providerAssetOrigin = new URL(String(image.url)).origin } catch { fail(new SfProjectCopyText("/source_481b030d6fd3f5bd8df0e1ed",'Agnes 图片 URL 无效')) }
        }
        return candidate({
          adapterId: capability.adapterId, request, candidateIndex: index,
          data, expectedMimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
          origin: 'generated', commercialUse: true, transport, response,
          metadata: {
            model, providerSize: '1K', providerRatio: ratio,
            requestedWidth: request.width, requestedHeight: request.height,
            requestedTransparentBackground: requiresAlpha,
            providerDelivery, providerAssetOrigin,
            providerBackground: typeof root.background === 'string' ? root.background : null,
            providerOutputFormat: typeof root.output_format === 'string' ? root.output_format : null,
            providerQuality: typeof root.quality === 'string' ? root.quality : null,
            providerResolvedSize: typeof root.size === 'string' ? root.size : null,
            revisedPrompt: typeof image.revised_prompt === 'string' ? image.revised_prompt : null,
          },
        })
      }))
    },
    parseAndVerify(value) { return verifyCandidate(value, capability.adapterId) },
  }
}

export const agnesImage21FlashAdapterV1=createAgnesImageAdapterV1('agnes-image-2.1-flash')
export const agnesImage25FlashAdapterV1=createAgnesImageAdapterV1('agnes-image-2.5-flash')

/**
 * Imports a project-owned, pre-generated image from a deployment-bundled media
 * pack. The transport owns manifest/path/hash validation; this adapter repeats
 * byte-level MIME, hash and intrinsic-dimension checks before the candidate can
 * enter a Product Build. It is intentionally not commercial-eligible because
 * an authored pack still needs a separate rights review for public sale.
 */
export const authoredImagePackAdapterV1: ProductMediaProviderAdapterV1 = {
  capability: AUTHORED_IMAGE_PACK_CAPABILITY,
  async estimate(request) {
    assertRequest(request, AUTHORED_IMAGE_PACK_CAPABILITY)
    return estimate(request, 4_000_000, 100)
  },
  async generate(request, transport, signal) {
    assertRequest(request, AUTHORED_IMAGE_PACK_CAPABILITY)
    if (request.qualityProfile === 'commercial-candidate') {
      fail(new SfProjectCopyText("/source_12c3f6fed89744d8868c223a",'作者媒资包尚未完成商业权利复核，不能作为商业候选'))
    }
    if (transport.executionLocation !== 'browser-direct') fail(new SfProjectCopyText("/source_17333fe7b854c50c62915619",'作者媒资包只能由浏览器同源读取'))
    const response = await transport.request({
      adapterId: AUTHORED_IMAGE_PACK_CAPABILITY.adapterId,
      requestId: request.requestId,
      method: 'POST',
      endpoint: '/v1/storyforge/authored-image-pack/read',
      allowedDataClasses: [...request.allowedDataClasses],
      body: { artifactKey: request.artifactKey, mediaKind: request.mediaKind },
    }, signal)
    assertProviderResponse(response, formatProjectCopyText(request.instructionLocale, '/source_f1e53ea4e87fc77ef24b2ab0', '作者媒资包'), request.instructionLocale, true)
    const metadata = row(response.json, new SfProjectCopyText("/source_e80893c83ec7a8bc59a9279d",'作者媒资包记录'))
    allowedKeys(metadata, [
      'packId', 'packVersion', 'artifactKey', 'fileName', 'declaredContentHash',
      'mimeType', 'width', 'height', 'title', 'altText', 'license', 'commercialUse', 'source',
    ], new SfProjectCopyText("/source_e80893c83ec7a8bc59a9279d",'作者媒资包记录'))
    if (!KEY.test(String(metadata.packId ?? '')) || metadata.packVersion !== 1
      || metadata.artifactKey !== request.artifactKey
      || !HASH.test(String(metadata.declaredContentHash ?? ''))
      || typeof metadata.fileName !== 'string' || metadata.fileName.length > 300
      || metadata.mimeType !== 'image/png'
      || !Number.isInteger(metadata.width) || !Number.isInteger(metadata.height)
      || metadata.commercialUse !== false
      || typeof metadata.license !== 'string' || metadata.license.length > 200
      || typeof metadata.source !== 'string' || metadata.source.length > 300) {
      fail(new SfProjectCopyText("/source_0a0954bb5e2a48dd284afe53",'作者媒资包记录不符合严格合同'))
    }
    const result = await candidate({
      adapterId: AUTHORED_IMAGE_PACK_CAPABILITY.adapterId,
      request,
      candidateIndex: 0,
      data: response.body!,
      expectedMimeTypes: ['image/png'],
      origin: 'generated',
      commercialUse: false,
      transport,
      response,
      metadata: structuredClone(metadata),
    })
    if (result.contentHash !== metadata.declaredContentHash) fail(new SfProjectCopyText("/source_7d209fab3177af4620576779",'作者媒资包内容哈希与清单不一致'))
    const dimensions = detectProductImageDimensionsV1(result.data)
    if (!dimensions || dimensions.width !== metadata.width || dimensions.height !== metadata.height) {
      fail(new SfProjectCopyText("/source_852e09648ce9cdb0ed626b88",'作者媒资包图片尺寸与清单不一致'))
    }
    return [result]
  },
  parseAndVerify(value) { return verifyCandidate(value, AUTHORED_IMAGE_PACK_CAPABILITY.adapterId) },
}

export const openAIGptImage2AdapterV1: ProductMediaProviderAdapterV1 = {
  capability: OPENAI_IMAGE_CAPABILITY,
  async estimate(request) { assertRequest(request, OPENAI_IMAGE_CAPABILITY); return estimate(request, 4_000_000, 120_000) },
  async generate(request, transport, signal) {
    assertRequest(request, OPENAI_IMAGE_CAPABILITY)
    if (request.qualityProfile === 'commercial-candidate' && transport.executionLocation !== 'trusted-relay') {
      fail(new SfProjectCopyText("/source_0277612359293c6260ebe0a4",'商业候选的 OpenAI 图片调用必须使用 trusted-relay'))
    }
    if (!OPENAI_IMAGE_CAPABILITY.executionLocations.includes(transport.executionLocation)) fail(new SfProjectCopyText("/source_641d8d507da8431b91c9b05a",'OpenAI 图片 transport 位置未授权'))
    const size = request.width == null || request.height == null
      ? 'auto'
      : request.width === request.height
        ? '1024x1024'
        : request.width > request.height ? '1536x1024' : '1024x1536'
    const response = await transport.request({
      adapterId: OPENAI_IMAGE_CAPABILITY.adapterId, requestId: request.requestId, method: 'POST',
      endpoint: '/v1/images/generations', allowedDataClasses: [...request.allowedDataClasses],
      body: {
        model: 'gpt-image-2', prompt: request.prompt, n: request.count,
        size,
        output_format: 'png', quality: request.qualityProfile === 'prototype' ? 'low' : 'high',
      },
    }, signal)
    assertProviderResponse(response, formatProjectCopyText(request.instructionLocale, '/source_dca6ade4a78e889f22df6dee', 'OpenAI 图片'), request.instructionLocale)
    const root = row(response.json, new SfProjectCopyText("/source_4a8b6bfe4d87cba2e2dea0bf",'OpenAI image response'))
    allowedKeys(root, ['created', 'data', 'usage'], new SfProjectCopyText("/source_4a8b6bfe4d87cba2e2dea0bf",'OpenAI image response'))
    if (!Array.isArray(root.data) || root.data.length !== request.count) fail(new SfProjectCopyText("/source_4395056ef0d705c1c465c7ac",'OpenAI 图片数量不一致'))
    return Promise.all(root.data.map(async (raw, index) => {
      const image = row(raw, ((sfDetailP08)=>new SfProjectCopyText("/source_8a07dd95ee0f5fdfb71c7073",`OpenAI image data[${sfDetailP08}]`,{p0:sfDetailP08}))(sfCopyParameter(index)))
      allowedKeys(image, ['b64_json', 'revised_prompt'], ((sfDetailP09)=>new SfProjectCopyText("/source_8a07dd95ee0f5fdfb71c7073",`OpenAI image data[${sfDetailP09}]`,{p0:sfDetailP09}))(sfCopyParameter(index)))
      return candidate({
        adapterId: OPENAI_IMAGE_CAPABILITY.adapterId, request, candidateIndex: index,
        data: decodeBase64(image.b64_json), expectedMimeTypes: ['image/png'], origin: 'generated',
        commercialUse: true, transport, response,
        metadata: {
          model: 'gpt-image-2', providerSize: size,
          requestedWidth: request.width, requestedHeight: request.height,
          revisedPrompt: typeof image.revised_prompt === 'string' ? image.revised_prompt : null,
        },
      })
    }))
  },
  parseAndVerify(value) { return verifyCandidate(value, OPENAI_IMAGE_CAPABILITY.adapterId) },
}

function elevenAdapter(input: {
  adapterId: 'elevenlabs.sound-effects.v2' | 'elevenlabs.music.v2'
  mediaClass: 'sfx' | 'music'
  endpoint: string
}): ProductMediaProviderAdapterV1 {
  const capability: ProductMediaProviderCapabilityV1 = {
    adapterId: input.adapterId, version: 1, mediaClasses: [input.mediaClass], operations: ['generate'],
    executionLocations: ['local-relay', 'trusted-relay'], maximumOutputsPerRequest: 1,
    commercialEligible: true, availability: 'implemented',
  }
  return {
    capability,
    async estimate(request) { assertRequest(request, capability); return estimate(request, 5_000_000, 120_000) },
    async generate(request, transport, signal) {
      assertRequest(request, capability)
      if (request.qualityProfile === 'commercial-candidate' && transport.executionLocation !== 'trusted-relay') {
        fail(new SfProjectCopyText("/source_b0f36994508d088461e6d6cd",'商业候选的 ElevenLabs 调用必须使用 trusted-relay'))
      }
      if (!capability.executionLocations.includes(transport.executionLocation)) fail(new SfProjectCopyText("/source_3e74b5571eca4518f7759e55",'ElevenLabs transport 位置未授权'))
      const response = await transport.request({
        adapterId: capability.adapterId, requestId: request.requestId, method: 'POST',
        endpoint: input.endpoint, allowedDataClasses: [...request.allowedDataClasses],
        body: input.mediaClass === 'music'
          ? { prompt: request.prompt, music_length_ms: request.durationMs, instrumental: true, output_format: 'mp3_44100_128' }
          : { text: request.prompt, duration_seconds: request.durationMs == null ? null : request.durationMs / 1000, prompt_influence: 0.3 },
      }, signal)
      assertProviderResponse(response, 'ElevenLabs', request.instructionLocale, true)
      return [await candidate({
        adapterId: capability.adapterId, request, candidateIndex: 0, data: response.body!,
        expectedMimeTypes: ['audio/mpeg'], origin: 'generated', commercialUse: true,
        transport, response, metadata: { outputFormat: 'mp3' },
      })]
    },
    parseAndVerify(value) { return verifyCandidate(value, capability.adapterId) },
  }
}

export const elevenLabsSoundEffectsAdapterV2 = elevenAdapter({
  adapterId: 'elevenlabs.sound-effects.v2', mediaClass: 'sfx', endpoint: '/v1/sound-generation',
})
export const elevenLabsMusicAdapterV2 = elevenAdapter({
  adapterId: 'elevenlabs.music.v2', mediaClass: 'music', endpoint: '/v1/music',
})

function wavTone(durationMs: number): ArrayBuffer {
  const sampleRate = 8_000
  const sampleCount = Math.max(80, Math.min(sampleRate * 10, Math.floor(sampleRate * durationMs / 1000)))
  const buffer = new ArrayBuffer(44 + sampleCount * 2)
  const view = new DataView(buffer)
  const write = (offset: number, value: string) => [...value].forEach((character, index) => view.setUint8(offset + index, character.charCodeAt(0)))
  write(0, 'RIFF'); view.setUint32(4, 36 + sampleCount * 2, true); write(8, 'WAVE'); write(12, 'fmt ')
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); write(36, 'data')
  view.setUint32(40, sampleCount * 2, true)
  for (let index = 0; index < sampleCount; index += 1) {
    const envelope = 1 - index / sampleCount
    view.setInt16(44 + index * 2, Math.round(Math.sin(index / sampleRate * Math.PI * 880) * 4_000 * envelope), true)
  }
  return buffer
}

const PROCEDURAL_CAPABILITY: ProductMediaProviderCapabilityV1 = {
  adapterId: 'procedural-audio.v1', version: 1, mediaClasses: ['sfx'], operations: ['generate'],
  executionLocations: ['browser-direct'], maximumOutputsPerRequest: 1,
  commercialEligible: false, availability: 'implemented',
}

export const proceduralAudioAdapterV1: ProductMediaProviderAdapterV1 = {
  capability: PROCEDURAL_CAPABILITY,
  async estimate(request) { assertRequest(request, PROCEDURAL_CAPABILITY); return estimate(request, 160_044, 10) },
  async generate(request, transport) {
    assertRequest(request, PROCEDURAL_CAPABILITY)
    if (request.qualityProfile === 'commercial-candidate') fail(new SfProjectCopyText("/source_0ad0b5bc1e3524b543b5ec1f",'procedural audio 不能作为商业候选完成证据'))
    return [await candidate({
      adapterId: PROCEDURAL_CAPABILITY.adapterId, request, candidateIndex: 0,
      data: wavTone(request.durationMs ?? 1_000), expectedMimeTypes: ['audio/wav'],
      origin: 'procedural', commercialUse: false, transport,
      metadata: { generator: 'storyforge-decay-tone-v1' },
    })]
  },
  parseAndVerify(value) { return verifyCandidate(value, PROCEDURAL_CAPABILITY.adapterId) },
}

const UNIMPLEMENTED_CAPABILITIES: ProductMediaProviderCapabilityV1[] = [
  {
    adapterId: 'fixture.media.v1', version: 1, mediaClasses: ['image', 'music', 'sfx'],
    operations: ['generate'], executionLocations: ['browser-direct'], maximumOutputsPerRequest: 8,
    commercialEligible: false, availability: 'import-service',
  },
  {
    adapterId: 'existing-project-media.v1', version: 1, mediaClasses: ['image', 'music', 'sfx'],
    operations: ['reuse'], executionLocations: ['browser-direct'], maximumOutputsPerRequest: 100,
    commercialEligible: true, availability: 'catalog-service',
  },
  {
    adapterId: 'local-import-media.v1', version: 1, mediaClasses: ['image', 'music', 'sfx'],
    operations: ['import'], executionLocations: ['browser-direct'], maximumOutputsPerRequest: 100,
    commercialEligible: true, availability: 'import-service',
  },
]

const IMPLEMENTED_ADAPTERS = new Map<string, ProductMediaProviderAdapterV1>([
  authoredImagePackAdapterV1,
  agnesImage21FlashAdapterV1,
  agnesImage25FlashAdapterV1,
  openAIGptImage2AdapterV1,
  elevenLabsSoundEffectsAdapterV2,
  elevenLabsMusicAdapterV2,
  proceduralAudioAdapterV1,
].map(adapter => [adapter.capability.adapterId, adapter]))

export function listProductMediaProviderCapabilitiesV1(): ProductMediaProviderCapabilityV1[] {
  return [[...IMPLEMENTED_ADAPTERS.values()].map(adapter => adapter.capability), UNIMPLEMENTED_CAPABILITIES]
    .flat()
    .map(item => structuredClone(item))
    .sort((left, right) => left.adapterId.localeCompare(right.adapterId))
}

export function resolveProductMediaProviderAdapterV1(adapterId: string): ProductMediaProviderAdapterV1 {
  const adapter = IMPLEMENTED_ADAPTERS.get(adapterId)
  if (!adapter) {
    const declared = UNIMPLEMENTED_CAPABILITIES.find(item => item.adapterId === adapterId)
    if (declared) fail(((sfDetailP010,sfDetailP12)=>new SfProjectCopyText("/source_67dae60543db630a4f8e8fdf",`${sfDetailP010} 必须通过 ${sfDetailP12} 绑定，不能伪装成 provider generate`,{p0:sfDetailP010,p1:sfDetailP12}))(sfCopyParameter(adapterId),sfCopyParameter(declared.availability)))
    fail(((sfDetailP011)=>new SfProjectCopyText("/source_d912d8a00f96991466c612a8",`未知 adapter:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(adapterId)))
  }
  return adapter
}
