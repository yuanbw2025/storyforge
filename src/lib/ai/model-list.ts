import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { getAIConfigRequiredError } from './config-readiness'
import { buildOpenAIEndpoint } from './openai-endpoint'
import type { AIProvider } from '../types/ai'
import { providerCatalogId } from './provider-model-lifecycle'

interface FetchOpenAIModelsOptions {
  provider?: AIProvider
  baseUrl: string
  apiKey?: string
  timeoutMs?: number
  fetchImpl?: typeof fetch
}

export async function fetchOpenAIModels({
  provider = 'custom',
  baseUrl,
  apiKey = '',
  timeoutMs = 10_000,
  fetchImpl = fetch,
}: FetchOpenAIModelsOptions): Promise<string[]> {
  if (provider === 'xindu' && !apiKey.trim()) throw getAIConfigRequiredError({ provider })
  const controller = new AbortController()
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetchImpl(buildOpenAIEndpoint(baseUrl, 'models'), {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
    })

    if (!response.ok) {
      throw ((sfErrorP0) => new SfProjectCopyError("/source_8e14d8ec0c547e9c56c4be68", `模型列表请求失败（HTTP ${sfErrorP0}）`, {p0: sfErrorP0}))(`${(response.status)}`)
    }

    const body: unknown = await response.json()
    // Some compatible gateways include an empty or stale catalog with an error.
    // Never surface a raw upstream message, which can echo credentials.
    if (body && typeof body === 'object' && 'error' in body && body.error) {
      throw new SfProjectCopyError('/source_9864fb3ad381f807822ffabc', '刷新模型列表失败')
    }
    if (!body || typeof body !== 'object' || !Array.isArray((body as { data?: unknown }).data)) {
      throw new SfProjectCopyError("/source_9892c32e84213b8b9966d9e0", '模型列表响应格式无效，服务需兼容 OpenAI /v1/models')
    }

    const models = (body as { data: unknown[] }).data
      .map(item => item && typeof item === 'object' ? (item as { id?: unknown }).id : undefined)
      .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      .map(id => providerCatalogId({ provider, baseUrl, model: id.trim() }))

    return [...new Set(models)].sort((left, right) => left.localeCompare(right))
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new SfProjectCopyError("/source_01c94735bc88a5bd71df46e7", '刷新模型列表超时，请确认本地模型服务已启动')
    }
    if (error instanceof TypeError) {
      throw new SfProjectCopyError("/source_55cbb5066a8fc17cabcd42d3", '无法连接模型服务，请检查 Base URL、服务状态或 CORS 设置')
    }
    throw error
  } finally {
    globalThis.clearTimeout(timeoutId)
  }
}

