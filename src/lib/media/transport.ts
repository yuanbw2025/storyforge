import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { AgnesReferenceImageBindingV1, ImageGenerationBindingV1 } from './capability'
import { assertGenerationAvailable } from '../showcase/policy'

const MAX_BYTES = 25 * 1024 * 1024

function decodeBase64(value: string): ArrayBuffer {
  let binary: string
  try { binary = atob(value) } catch { throw new SfProjectCopyError("/source_00afc86869c729a13cc349a9", '[media] provider 返回的 base64 非法') }
  if (binary.length > MAX_BYTES) throw new SfProjectCopyError("/source_1a852f4d2584871526860060", '[media] provider 图片超过 25 MiB')
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)
  return bytes.buffer
}

async function download(url: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  const parsed = new URL(url)
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname))) throw new SfProjectCopyError("/source_a53f0b7de76432cbc552139f", '[media] provider 返回了不安全图片 URL')
  const response = await fetch(parsed, { signal, credentials: 'omit', redirect: 'follow' })
  const finalUrl = new URL(response.url || parsed.href)
  if (finalUrl.protocol !== 'https:' && !(finalUrl.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(finalUrl.hostname))) throw new SfProjectCopyError("/source_f15168db8627ca08880da771", '[media] provider 图片重定向到不安全地址')
  if (!response.ok) throw ((sfErrorP04) => new SfProjectCopyError("/source_b5f8d95afb2e6a710b0bd421", `[media] 下载 provider 图片失败：HTTP ${sfErrorP04}`, {p0: sfErrorP04}))(`${(response.status)}`)
  const length = Number(response.headers.get('content-length') || 0)
  if (length > MAX_BYTES) throw new SfProjectCopyError("/source_1a852f4d2584871526860060", '[media] provider 图片超过 25 MiB')
  const data = await response.arrayBuffer()
  if (data.byteLength > MAX_BYTES) throw new SfProjectCopyError("/source_1a852f4d2584871526860060", '[media] provider 图片超过 25 MiB')
  return data
}

export async function requestOpenAICompatibleImagesV1(input: {
  binding: ImageGenerationBindingV1
  prompt: string
  count: number
  width: number
  height: number
  signal?: AbortSignal
}): Promise<{ requestId: string | null; images: ArrayBuffer[] }> {
  assertGenerationAvailable()
  if (!Number.isInteger(input.count) || input.count < 1 || input.count > 4 || !input.prompt.trim()) throw new SfProjectCopyError("/source_c73983c6a0804aad71784614", '[media] 图片请求数量或 Prompt 非法')
  const response = await fetch(`${input.binding.baseUrl}/images/generations`, {
    method: 'POST', signal: input.signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${input.binding.apiKey}` },
    body: JSON.stringify({
      model: input.binding.model, prompt: input.prompt, n: input.count, size: `${input.width}x${input.height}`,
      // GPT Image returns base64 by default and rejects the legacy response_format field.
      ...(input.binding.generationOutputFormat
        ? { output_format: input.binding.generationOutputFormat }
        : { response_format: 'b64_json' }),
    }),
  })
  if (!response.ok) throw ((sfErrorP03) => new SfProjectCopyError("/source_28f5e3a1ad341b1217af7836", `[media] 图片 provider 调用失败：HTTP ${sfErrorP03}`, {p0: sfErrorP03}))(`${(response.status)}`)
  const json = await response.json() as { id?: string; data?: Array<{ b64_json?: string; url?: string }> }
  if (!Array.isArray(json.data) || json.data.length !== input.count) throw new SfProjectCopyError("/source_7842374e00e18d8b138d1113", '[media] 图片 provider 响应数量与请求不一致')
  const images: ArrayBuffer[] = []
  for (const [index, item] of json.data.entries()) {
    if (typeof item.b64_json === 'string') images.push(decodeBase64(item.b64_json))
    else if (typeof item.url === 'string') images.push(await download(item.url, input.signal))
    else throw ((sfErrorP02) => new SfProjectCopyError("/source_7de75b084eb912b5a0fa384a", `[media] 图片 provider 第 ${sfErrorP02} 个候选缺少内容`, {p0: sfErrorP02}))(`${(index + 1)}`)
  }
  return { requestId: typeof json.id === 'string' ? json.id : response.headers.get('x-request-id'), images }
}

/** Reference-preserving edit route. Deliberately separate from text-to-image:
 * no unsupported reference capability or automatic fallback is implied. */
export async function requestOpenAICompatibleImageEditV1(input: {
  binding: ImageGenerationBindingV1
  prompt: string
  reference: Blob
  width: number
  height: number
  signal?: AbortSignal
  onRequestStart?: () => void
}): Promise<ArrayBuffer> {
  assertGenerationAvailable()
  if (input.reference.type !== 'image/png' || !input.reference.size || input.reference.size > MAX_BYTES
    || !input.prompt.trim() || ![input.width, input.height].every(n => Number.isInteger(n) && n >= 256 && n <= 4096)) {
    throw new SfProjectCopyError("/source_d5d2d71a9ebe5bd1cc8134eb", '[media] 地图参考图片或编辑请求无效')
  }
  const body = new FormData()
  body.append('model', input.binding.model)
  body.append('prompt', input.prompt)
  body.append('n', '1')
  body.append('size', `${input.width}x${input.height}`)
  body.append('image', input.reference, 'map-reference.png')
  input.signal?.throwIfAborted()
  input.onRequestStart?.()
  const response = await fetch(`${input.binding.baseUrl}/images/edits`, {
    method: 'POST', body, signal: input.signal,
    headers: { Authorization: `Bearer ${input.binding.apiKey}` },
  })
  return readReferenceImageResponse(response, input.signal)
}

/** Agnes uses reference images on generations, not images/edits.
 * https://agnes-ai.com/zh-Hans/docs/agnes-image-21-flash */
export async function requestAgnesReferenceImageV1(input: {
  binding: AgnesReferenceImageBindingV1
  prompt: string
  reference: Blob
  ratio: string
  signal?: AbortSignal
  onRequestStart?: () => void
}): Promise<ArrayBuffer> {
  assertGenerationAvailable()
  if (input.reference.type !== 'image/png' || !input.reference.size || input.reference.size > MAX_BYTES
    || !input.prompt.trim() || !['1:1', '3:4', '4:3', '16:9', '9:16', '2:3', '3:2', '21:9'].includes(input.ratio)) {
    throw new SfProjectCopyError("/source_bc3cc16961ec4f7e5e46902d", '[media] Agnes 地图参考图或画幅无效')
  }
  const bytes = new Uint8Array(await input.reference.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  input.signal?.throwIfAborted()
  input.onRequestStart?.()
  const response = await fetch(`${input.binding.baseUrl}/images/generations`, {
    method: 'POST', signal: input.signal, credentials: 'omit',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${input.binding.apiKey}` },
    body: JSON.stringify({ model: input.binding.model, prompt: input.prompt, size: '2K', ratio: input.ratio,
      extra_body: { image: ['data:image/png;base64,' + btoa(binary)], response_format: 'b64_json' } }),
  })
  return readReferenceImageResponse(response, input.signal)
}

/** Gemini native Interactions protocol, explicitly selected by the image connection.
 * https://aistudio.google.com/docs/image-generation (Api-Revision 2026-05-20).
 * No fallback to chat, text-to-image, a different model or another endpoint. */
export async function requestGeminiReferenceImageV1(input: {
  binding: { baseUrl: string; apiKey: string; model: string }
  prompt: string; reference: Blob; ratio: string; signal?: AbortSignal
  onRequestStart?: () => void
}): Promise<ArrayBuffer> {
  assertGenerationAvailable()
  if (input.reference.type !== 'image/png' || !input.reference.size || input.reference.size > MAX_BYTES
    || !input.prompt.trim() || !input.binding.apiKey.trim() || !input.binding.model.trim() || !['1:1', '3:4', '4:3', '16:9', '9:16', '2:3', '3:2', '21:9'].includes(input.ratio)) throw new SfProjectCopyError("/source_d0ab9e4fbde4d8129cc33302", '[media] Gemini 地图参考图或连接无效')
  const url = new URL(input.binding.baseUrl)
  if (url.username || url.password || url.search || url.hash || (url.protocol !== 'https:'
    && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))) throw new SfProjectCopyError("/source_c502742a7c48de563510fab6", '[media] Gemini 连接地址无效')
  url.pathname = url.pathname.replace(/\/+$/, '') || '/v1beta'
  if (!url.pathname.endsWith('/interactions')) url.pathname += '/interactions'
  const bytes = new Uint8Array(await input.reference.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  input.signal?.throwIfAborted()
  input.onRequestStart?.()
  const response = await fetch(url, { method: 'POST', credentials: 'omit', signal: input.signal, redirect: 'error',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': input.binding.apiKey, 'Api-Revision': '2026-05-20' },
    body: JSON.stringify({ model: input.binding.model, input: [{ type: 'text', text: input.prompt },
      { type: 'image', mime_type: 'image/png', data: btoa(binary) }],
      response_format: { type: 'image', aspect_ratio: input.ratio, image_size: '2K' } }) })
  const json = await readBoundedImageJson(response) as { output_image?: { data?: string }; steps?: Array<{ type?: string; content?: Array<{ type?: string; data?: string }> }> }
  const images = (Array.isArray(json?.steps) ? json.steps : []).filter(s => s?.type === 'model_output')
    .flatMap(s => Array.isArray(s.content) ? s.content : []).filter(c => c?.type === 'image')
  if (!images.length && json?.output_image?.data) images.push(json.output_image)
  if (images.length !== 1 || typeof images[0].data !== 'string') throw new SfProjectCopyError("/source_380edd783a113d064212ee0c", '[media] Gemini 未返回唯一图片候选，未自动重试')
  return decodeBase64(images[0].data)
}

async function readBoundedImageJson(response: Response): Promise<unknown> {
  if (!response.ok) throw ((sfErrorP0) => new SfProjectCopyError("/source_248e22ddff5e917ff8ae4db9", `[media] 绘画底图生成失败：HTTP ${sfErrorP0}。未自动重试，请核对图片模型与参考图接口。`, {p0: sfErrorP0}))(`${(response.status)}`)
  const reader = response.body?.getReader()
  if (!reader) throw new SfProjectCopyError("/source_e3e34ae4968b4031ac42381e", '[media] 图片编辑响应为空')
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BYTES * 1.5) { await reader.cancel(); throw new SfProjectCopyError("/source_405346ae9d6d58b4b0fea371", '[media] 图片编辑响应超过上限') }
      chunks.push(value)
    }
  } finally { reader.releaseLock() }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  try { return JSON.parse(new TextDecoder().decode(bytes)) }
  catch { throw new SfProjectCopyError("/source_73ef8efbb96672caa89c2798", '[media] 图片服务返回的数据无法解析，未自动重试') }
}
async function readReferenceImageResponse(response: Response, signal?: AbortSignal): Promise<ArrayBuffer> {
  const json = await readBoundedImageJson(response) as { data?: Array<{ b64_json?: string; url?: string }> }
  if (!json || !Array.isArray(json.data) || json.data.length !== 1 || !json.data[0]) throw new SfProjectCopyError("/source_7107d0ddd813f2b88803604b", '[media] 图片编辑必须返回一个候选')
  const item = json.data[0]
  if (typeof item.b64_json === 'string') return decodeBase64(item.b64_json)
  if (typeof item.url === 'string') return download(item.url, signal)
  throw new SfProjectCopyError("/source_7185e2b2262395f942e0a5b9", '[media] 图片编辑候选缺少内容')
}
