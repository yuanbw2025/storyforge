import { ProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { sha256MediaData } from '../product-production/media-blob-store'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { avgNumber } from './protocol-validation'
import type { AvgForegroundPolicyV4, AvgForegroundPolicyV5, AvgForegroundPolicyV6 } from './image-foreground-contract'

export const AVG_SAM2_LOCAL_ENDPOINT = 'http://127.0.0.1:5278' as const
export const AVG_SAM2_TIMEOUT_MS = 180_000
export const AVG_SAM2_PREFLIGHT_TIMEOUT_MS = 5_000
export type AvgSam2Fetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
export interface AvgSam2TransportInput {
  data: ArrayBuffer
  source: { contentHash: string; mimeType: string; width: number; height: number }
  policy: AvgForegroundPolicyV4 | AvgForegroundPolicyV5 | AvgForegroundPolicyV6
  signal?: AbortSignal
}
export interface AvgSam2DecodedObservation {
  alphaCoverage: number; clearedPixelCount: number; translucentPixelCount: number; opaquePixelCount: number
  cutoutPixelHash: string; policyHash: string
}
interface Sam2ByteClaims { alphaPlaneHash: string; resultPngSha256: string; serviceCutoutPixelHash: string; promptSha256: string }

function interrupted<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(signal.reason ?? new ProjectCopyAbortError(new ProjectCopyText('/source_1c67aecf77a1b43cc49a8093', 'SAM 2 request aborted')))
  return new Promise<T>((resolve, reject) => {
    const cleanup = () => signal.removeEventListener('abort', abort)
    const abort = () => { cleanup(); reject(signal.reason ?? new ProjectCopyAbortError(new ProjectCopyText('/source_1c67aecf77a1b43cc49a8093', 'SAM 2 request aborted'))) }
    signal.addEventListener('abort', abort, { once: true })
    promise.then(value => { cleanup(); resolve(value) }, error => { cleanup(); reject(error) })
  })
}
async function readBoundedBody(response: Response, signal: AbortSignal, maximum: number): Promise<ArrayBuffer> {
  const declaredLength = Number(response.headers.get('content-length'))
  if (Number.isFinite(declaredLength) && declaredLength > maximum) throw new SfProjectCopyError("/source_7b04c0871bf98666cfaa5daa", 'SAM 2 response too large')
  const reader = response.body?.getReader()
  if (!reader) throw new SfProjectCopyError("/source_d10067bd0a31abbd97ee2df7", 'SAM 2 response body missing')
  const chunks: Uint8Array[] = []
  let length = 0, complete = false
  try {
    while (true) {
      const next = await interrupted(reader.read(), signal)
      if (next.done) { complete = true; break }
      length += next.value.byteLength
      if (length > maximum) throw new SfProjectCopyError("/source_7b04c0871bf98666cfaa5daa", 'SAM 2 response too large')
      chunks.push(next.value.slice())
    }
  } finally {
    if (!complete) void reader.cancel().catch(() => {})
    reader.releaseLock()
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  return bytes.buffer
}
function hex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}
async function hashBytes(value: Uint8Array | Uint8ClampedArray): Promise<string> {
  const bytes = new Uint8Array(value.byteLength); bytes.set(value)
  return hex(await crypto.subtle.digest('SHA-256', bytes.buffer))
}
async function hashText(value: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value).buffer))
}
export function readAvgSam2RatioHeader(value: string | null, label: string, min: number, max: number): number {
  if (!value || !/^(?:0|1)(?:\.\d+)?$/.test(value)) throw ((sfErrorP02) => new SfProjectCopyError("/source_dd9c75e25dab98c55f48d06d", `[avg-foreground-sam2] ${sfErrorP02} 服务观察格式无效`, {p0: sfErrorP02}))(`${(label)}`)
  return avgNumber(Number(value), label, min, max, false)
}

/** Shared bounded loopback I/O; each version supplies its exact identity codec.
 * No image or credential is sent by this readiness probe. */
export async function assertAvgSam2ServiceReady(input: {
  api: 'v1' | 'v2' | 'v3'; assertCapability: (value: unknown) => unknown; fetcher?: AvgSam2Fetcher
}): Promise<void> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new SfProjectCopyError("/source_04bd7f37269278fb32e594b3", 'SAM 2 capability probe timed out')), AVG_SAM2_PREFLIGHT_TIMEOUT_MS)
  try {
    const response = await interrupted((input.fetcher ?? globalThis.fetch)(`${AVG_SAM2_LOCAL_ENDPOINT}/${input.api}/capabilities`, {
      method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', signal: controller.signal,
    }), controller.signal)
    if (!response.ok || response.headers.get('content-type')?.toLowerCase().split(';', 1)[0]?.trim() !== 'application/json') {
      throw new SfProjectCopyError("/source_a1aac2c53b717c13cab15294", 'capability endpoint unavailable')
    }
    const bytes = await readBoundedBody(response, controller.signal, 8192)
    if (controller.signal.aborted) throw controller.signal.reason
    input.assertCapability(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)))
  } catch (cause) {
    throw Object.assign(new SfProjectCopyError("/source_fbd61c0451a90c31beb1d628", '[avg-foreground-sam2] 本机 SAM 2 服务未就绪或版本不匹配；Build 尚未授权，请启动匹配服务后重试'), { cause })
  } finally { clearTimeout(timer) }
}

/** Version-neutral byte transport only. The caller owns the frozen policy,
 * exact header codec, prompt manifest and any version-specific quality gate. */
export async function runAvgSam2Transport<C extends Sam2ByteClaims>(input: AvgSam2TransportInput, profile: {
  api: 'v1' | 'v2' | 'v3'; prompts: readonly unknown[]; parseClaims: (headers: Headers) => C
}): Promise<{ rgba: Uint8ClampedArray; observation: C & AvgSam2DecodedObservation; thresholdCoverage: number }> {
  if (input.signal?.aborted) throw new ProjectCopyAbortError(new ProjectCopyText('/source_df22cc45f579adf5d2f61ca3', 'AVG SAM 2 processing aborted'))
  if (input.data.byteLength < 1 || input.data.byteLength > 32 * 1024 * 1024) throw new SfProjectCopyError("/source_1595f82b1971d56b23897064", '[avg-foreground-sam2] 原图字节超出上限')
  const data = input.data.slice(0)
  if (await sha256MediaData(data) !== input.source.contentHash) throw new SfProjectCopyError("/source_35454b75115122a69f682f66", '[avg-foreground-sam2] 原图字节 hash 与冻结来源不一致')
  if (input.signal?.aborted) throw new ProjectCopyAbortError(new ProjectCopyText('/source_df22cc45f579adf5d2f61ca3', 'AVG SAM 2 processing aborted'))
  const controller = new AbortController(), abort = () => controller.abort(input.signal?.reason)
  input.signal?.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(() => controller.abort(new SfProjectCopyError("/source_edc5b1b06091d546a68afab3", '本机 SAM 2 处理超时；不自动重发')), AVG_SAM2_TIMEOUT_MS)
  try {
    const response = await interrupted(fetch(`${AVG_SAM2_LOCAL_ENDPOINT}/${profile.api}/segment`, {
      method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', signal: controller.signal,
      headers: { 'Content-Type': 'application/octet-stream', 'X-SF-Operation-ID': crypto.randomUUID(),
        'X-SF-Source-SHA256': input.source.contentHash, 'X-SF-Source-Mime': input.source.mimeType,
        'X-SF-Source-Width': String(input.source.width), 'X-SF-Source-Height': String(input.source.height) }, body: data,
    }), controller.signal)
    if (!response.ok) throw ((sfErrorP0) => new SfProjectCopyError("/source_7cfd2a712a7ae0bc39e8f365", `[avg-foreground-sam2] 本机处理未成功（HTTP ${sfErrorP0}）；没有自动重试`, {p0: sfErrorP0}))(`${(response.status)}`)
    if (response.headers.get('content-type')?.toLowerCase().split(';', 1)[0]?.trim() !== 'image/png') throw new SfProjectCopyError("/source_e5ee296d1452341504aaa898", '[avg-foreground-sam2] 本机服务没有返回 PNG 候选')
    const claims = profile.parseClaims(response.headers)
    const expectedPromptHash = await hashText(JSON.stringify({ prompts: profile.prompts, strategy: input.policy.promptStrategy }))
    if (claims.promptSha256 !== expectedPromptHash) throw new SfProjectCopyError("/source_83be953fac974dc5ccee9a76", '[avg-foreground-sam2] 本地服务没有执行冻结的人物提示策略')
    const encoded = await readBoundedBody(response, controller.signal, 32 * 1024 * 1024)
    if (encoded.byteLength < 1 || await sha256MediaData(encoded) !== claims.resultPngSha256) throw new SfProjectCopyError("/source_618b5bfbfd173e82c97d31fe", '[avg-foreground-sam2] 候选 PNG 传输 hash 不一致')
    const decoding = createImageBitmap(new Blob([encoded], { type: 'image/png' })).then(bitmap => {
      if (controller.signal.aborted) bitmap.close()
      return bitmap
    })
    const bitmap = await interrupted(decoding, controller.signal)
    const canvas = document.createElement('canvas'); canvas.width = input.source.width; canvas.height = input.source.height
    try {
      if (bitmap.width !== input.source.width || bitmap.height !== input.source.height) throw new SfProjectCopyError("/source_03d3a63ed5a8fc7c70b6e179", '[avg-foreground-sam2] 候选 PNG 尺寸与冻结原图不符')
      const context = canvas.getContext('2d', { alpha: true, willReadFrequently: true, colorSpace: 'srgb' })
      if (!context) throw new SfProjectCopyError("/source_2452238d1ac6686c6eccced3", '[avg-foreground-sam2] 当前浏览器不能读取本地候选像素')
      context.drawImage(bitmap, 0, 0)
      const rgba = new Uint8ClampedArray(context.getImageData(0, 0, input.source.width, input.source.height).data)
      const alpha = new Uint8Array(input.source.width * input.source.height)
      let clearedPixelCount = 0, translucentPixelCount = 0, opaquePixelCount = 0, alphaSum = 0, thresholdPixels = 0
      for (let index = 0, pixel = 0; index < rgba.length; index += 4, pixel += 1) {
        const value = rgba[index + 3]; alpha[pixel] = value; alphaSum += value
        if (value >= 128) thresholdPixels += 1
        if (value === 0) clearedPixelCount += 1
        else if (value === 255) opaquePixelCount += 1
        else translucentPixelCount += 1
      }
      if (!clearedPixelCount || !opaquePixelCount) throw new SfProjectCopyError("/source_834c574659234f38aea28703", '[avg-foreground-sam2] 候选没有真实透明区域或前景区域')
      const [alphaPlaneHash, cutoutPixelHash] = await Promise.all([hashBytes(alpha), hashBytes(rgba)])
      if (alphaPlaneHash !== claims.alphaPlaneHash) throw new SfProjectCopyError("/source_274eaf92ad7b5b687c80ec6d", '[avg-foreground-sam2] 浏览器解码 alpha 与本机服务 hash 不一致')
      const policyHash = await hashProductProductionValueV2(input.policy)
      if (controller.signal.aborted) throw controller.signal.reason
      return { rgba, thresholdCoverage: thresholdPixels / alpha.length, observation: { ...claims,
        alphaCoverage: alphaSum / (255 * alpha.length), clearedPixelCount, translucentPixelCount, opaquePixelCount,
        cutoutPixelHash, policyHash } }
    } finally { bitmap.close(); canvas.width = 0; canvas.height = 0 }
  } catch (error) {
    if (input.signal?.aborted) throw new ProjectCopyAbortError(new ProjectCopyText('/source_df22cc45f579adf5d2f61ca3', 'AVG SAM 2 processing aborted'))
    if (controller.signal.aborted) throw new SfProjectCopyError("/source_42a83c803b3c0e6bacaa47f2", '[avg-foreground-sam2] 本机处理超时或中止；没有自动重发')
    throw error
  } finally { clearTimeout(timer); input.signal?.removeEventListener('abort', abort) }
}
