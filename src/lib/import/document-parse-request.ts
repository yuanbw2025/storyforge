import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { AIConfig, ChatMessage, PromptTemplate } from '../types'
import { renderPrompt } from '../ai/prompt-engine'
import { estimateChatRequestOptionsTokens, type ChatRequestOptions } from '../ai/client'
import { estimateTokens } from '../ai/context-budget'
import { formatCodexImportCatalog, type CodexImportCategoryOption } from './codex-classification'

export const DOCUMENT_PARSE_KNOWN_CONTEXT_V1 = '无：仅阅读本块已确认原文。'

/** The real document-parse frame, also available to opt-in new-plan previews.
 * Source/context/catalog are supplied whole; this function never assembles or clips them. */
export function buildDocumentParseFrameV1(input: {
  template: PromptTemplate
  provider: AIConfig['provider']
  sourceText: string
  chunkIndex: number
  totalChunks: number
  knownContext: string
  categories: readonly Pick<CodexImportCategoryOption, 'ref' | 'fields' | 'label'>[]
}): { messages: ChatMessage[]; options: ChatRequestOptions | undefined } {
  const { messages } = renderPrompt(input.template, {
    chunkIndex: input.chunkIndex + 1, totalChunks: input.totalChunks, knownContext: input.knownContext,
    codexCategoryCatalog: formatCodexImportCatalog(input.categories) || '不提供目录；请返回空的 codexCandidates。',
    rawDocument: input.sourceText,
  })
  const options: ChatRequestOptions | undefined = input.provider === 'deepseek'
    ? { responseFormat: 'json_object', thinkingMode: 'disabled' }
    : input.provider === 'custom' ? { responseFormat: 'json_object' } : undefined
  return { messages, options }
}

/** Physical admission only, not a forecast of semantic output size or fact coverage.
 * The caller prepares the actual routed config through the existing capacity helper.
 * Use the same output clamp, options estimate and message-envelope checker as chat(). */
export function assessDocumentParseRequestV1(input: {
  config: AIConfig
  messages: ChatMessage[]
  options?: ChatRequestOptions
  maxInputTokens: number
  maxOutputTokens: number
}) {
  if (![input.maxInputTokens, input.maxOutputTokens].every(value => Number.isSafeInteger(value) && value >= 0)) {
    throw new SfProjectCopyError("/source_4b327ef2b3816455917980c4", '文档解析任务预算无效。')
  }
  const inputTokens = estimateTokens(JSON.stringify(input.messages)) + estimateChatRequestOptionsTokens(input.options)
  return {
    fits: true,
    // These legacy fields record the actual frame, never an application ceiling.
    inputBudget: Math.max(1, inputTokens),
    outputReservation: 0,
    inputTokens,
    wouldTrim: false,
    config: { ...input.config, maxTokens: 0 },
  }
}
