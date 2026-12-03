import { useAIConfigStore } from '../../stores/ai-config'
import { hashCanonicalValue } from '../agent/run/hash'
import { resolveRequestConfig } from '../ai/client'
import type { AIConfig } from '../types'
import { McpActionError } from './authorization'

export function hashMcpModelConfig(config: AIConfig) {
  return hashCanonicalValue({ provider: config.provider, model: config.model, baseUrl: config.baseUrl, apiKey: config.apiKey, temperature: config.temperature })
}

export async function captureMcpModel(category: string, projectId?: number) {
  const requested = useAIConfigStore.getState().config
  const { config } = resolveRequestConfig(requested, { category, projectId })
  let destination: string = config.provider
  try { destination = new URL(config.baseUrl).origin } catch { /* The native provider may have no HTTP endpoint. */ }
  return {
    model: config.model, provider: config.provider, destination, category,
    ...(projectId !== undefined && { projectId }),
    hash: await hashMcpModelConfig(config),
  }
}

export async function assertMcpModelUnchanged(confirmed: Awaited<ReturnType<typeof captureMcpModel>> | undefined) {
  if (!confirmed || confirmed.hash !== (await captureMcpModel(confirmed.category, confirmed.projectId)).hash) {
    throw new McpActionError('conflict', 'The model connection changed. Request a new author confirmation.')
  }
}
