import { ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import { useAIConfigStore } from '../../stores/ai-config'
import { hashCanonicalValue } from '../agent/run/hash'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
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
    throw new McpActionError('conflict', new ProjectCopyText('/source_02e892e01d5b7be7d67b6c8e', 'The model connection changed. Request a new author confirmation.'))
  }
}

export type McpCapturedModel = Awaited<ReturnType<typeof captureMcpModel>>

export async function readMcpConfirmedModelConfig(models: ReadonlyArray<McpCapturedModel | undefined>, unavailable: string | ProjectCopyFragment) {
  const config = useAIConfigStore.getState().config
  for (const model of models) {
    await assertMcpModelUnchanged(model)
    if (!model || !isAIConfigReady(resolveRequestConfig(config, model).config)) throw new McpActionError('conflict', unavailable)
  }
  return config
}

export async function assertMcpActualModel(models: ReadonlyArray<McpCapturedModel | undefined>, actual: AIConfig, category: string) {
  const model = models.find(item => item?.category === category)
  await assertMcpModelUnchanged(model)
  if (model?.hash !== await hashMcpModelConfig(actual)) throw new McpActionError('conflict', new ProjectCopyText('/source_c4f6838f32be0da0576f27a2', 'The actual native model connection changed.'))
}
