import type { AIConfig, ChatMessage } from '../types'
import { estimateTokens } from '../ai/context-budget'

export class ReferenceServiceWindowError extends Error {
  constructor(readonly inputLimit: number) {
    super('当前模型服务无法一次承载完整资料；需要继续分批处理。')
  }
}

/** Unknown capability is unknown, not a small provider-default window. */
export function referenceServiceInputLimit(config: AIConfig): number | null {
  void config
  // Capability metadata is descriptive. Only the service may reject a complete
  // request; neither a fallback nor a known window creates a local quota.
  return null
}

export function referenceServiceOutputLimit(config: AIConfig, messages: ReadonlyArray<{ content: unknown }>, reservedInputTokens = 0): number | null {
  void config; void messages; void reservedInputTokens
  return null
}

export function referenceRequestTokens(messages: readonly ChatMessage[]): number {
  return estimateTokens(JSON.stringify(messages))
}
