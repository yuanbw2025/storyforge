import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { AIConfig, MediaProviderReceiptV1 } from '../types'
import { hashCanonicalValue } from '../agent/run/hash'
import { targetsOfficialProvider } from '../ai/provider-model-lifecycle'
import { normalizeOpenAIBaseUrl } from '../ai/openai-endpoint'

export interface ImageProviderCapabilityV1 {
  version: 1
  provider: 'openai-compatible'
  images: true
  referenceImage: boolean
  deterministicSeed: boolean
  inpainting: boolean
  formats: Array<'image/png' | 'image/jpeg' | 'image/webp'>
  maximumBytes: number
  maximumCandidates: number
  supportedSizes: Array<'1024x1024' | '1536x1024' | '1024x1536'>
  commercialRightsMustBeDeclared: true
}

export interface ImageGenerationBindingV1 {
  provider: 'openai-compatible'
  baseUrl: string
  apiKey: string
  model: string
  generationOutputFormat?: 'png'
}

export interface AgnesReferenceImageBindingV1 extends Omit<ImageGenerationBindingV1, 'provider'> {
  provider: 'agnes'
  model: 'agnes-image-2.1-flash' | 'agnes-image-2.5-flash'
}

export function referenceImageBindingFromAIConfigV1(config: AIConfig, imageModel: string): ImageGenerationBindingV1 | AgnesReferenceImageBindingV1 {
  const model = imageModel.trim()
  if (config.provider === 'agnes' || (config.provider === 'custom' && model.startsWith('agnes-image-'))) {
    if (!['agnes-image-2.1-flash', 'agnes-image-2.5-flash'].includes(model)) throw new SfProjectCopyError("/source_bebecaf6ac6798d9b26e8f8c", '[media] 请选择已支持参考图的 Agnes Image 2.1 或 2.5 Flash')
    if (!config.baseUrl.trim() || !config.apiKey.trim()) throw new SfProjectCopyError("/source_72254a965ed1d6e87325fac7", '[media] 请先配置 Agnes 连接地址和 API Key')
    const baseUrl = normalizeOpenAIBaseUrl(config.baseUrl).baseUrl
    return { provider: 'agnes', baseUrl, apiKey: config.apiKey, model: model as AgnesReferenceImageBindingV1['model'] }
  }
  return imageBindingFromAIConfigV1(config, model)
}

export const OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1: ImageProviderCapabilityV1 = {
  version: 1, provider: 'openai-compatible', images: true,
  referenceImage: false, deterministicSeed: false, inpainting: false,
  formats: ['image/png'], maximumBytes: 25 * 1024 * 1024, maximumCandidates: 4,
  supportedSizes: ['1024x1024', '1536x1024', '1024x1536'],
  commercialRightsMustBeDeclared: true,
}

export function resolveOpenAICompatibleImageSizeV1(width: number, height: number): { width: 1024 | 1536; height: 1024 | 1536 } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) throw new SfProjectCopyError("/source_4bc0b167b113d7fb007ce03a", '[media] 图片目标尺寸非法')
  const ratio = width / height
  if (ratio > 1.2) return { width: 1536, height: 1024 }
  if (ratio < 0.84) return { width: 1024, height: 1536 }
  return { width: 1024, height: 1024 }
}

function usesOpenAIImages(config: AIConfig): boolean {
  return config.provider === 'openai' && targetsOfficialProvider(config)
}

export function defaultComicImageModelV1(config: AIConfig): string {
  return usesOpenAIImages(config) ? 'gpt-image-2.6-flare' : 'gpt-image-1'
}

export function imageBindingFromAIConfigV1(config: AIConfig, imageModel = defaultComicImageModelV1(config)): ImageGenerationBindingV1 {
  if (!['openai', 'custom'].includes(config.provider)) throw new SfProjectCopyError("/source_a611c8d6ba06c1410c77208d", '[media] 当前 AI provider 未登记图片生成能力；可改用上传图片')
  if (!config.baseUrl.trim() || !imageModel.trim() || !config.apiKey.trim()) throw new SfProjectCopyError("/source_66896c2f2731d2a31612d4f3", '[media] 图片 provider 的地址、模型或 API Key 未配置')
  const model = imageModel.trim()
  return {
    provider: 'openai-compatible', baseUrl: config.baseUrl.replace(/\/+$/, ''), apiKey: config.apiKey, model,
    ...(usesOpenAIImages(config) && model.startsWith('gpt-image-') ? { generationOutputFormat: 'png' } : {}),
  }
}

export async function createMediaProviderReceiptV1(input: { binding: ImageGenerationBindingV1; requestId: string | null }): Promise<MediaProviderReceiptV1> {
  return {
    version: 1, provider: input.binding.provider, model: input.binding.model,
    requestId: input.requestId, createdAt: Date.now(),
    capabilitySnapshotHash: await hashCanonicalValue(OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1),
  }
}
