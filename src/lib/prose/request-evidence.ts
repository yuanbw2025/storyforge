import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { parseModelCapacityV1 } from '../ai/model-capacity'
import type { AIRequestSettingsV1 } from '../ai/client'
import type { ChatMessage } from '../types'
import { supportsAgnesThinkingModeV1 } from '../ai/agnes-parameters'

export interface ProseRenderedRequestV1 {
  version: 'prose-rendered-request-v1'
  messages: ChatMessage[]
  settings: AIRequestSettingsV1
}

/** No endpoint, credentials or arbitrary configuration may enter durable prose evidence. */
export function parseProseRequestSettingsV1(value: unknown): AIRequestSettingsV1 {
  const row = value as AIRequestSettingsV1
  const exact = (value: unknown, keys: string[]) => !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).sort().join('|') === keys.sort().join('|')
  if (!exact(row, ['version', 'provider', 'model', 'transport', 'stream', 'requested', 'parameters', ...(row?.modelCapacity ? ['modelCapacity'] : [])])
    || row.version !== 'ai-request-settings-v1' || typeof row.provider !== 'string' || !row.provider || row.provider.length > 100
    || typeof row.model !== 'string' || !row.model || row.model.length > 300
    || !['openai-compatible', 'codex-bridge'].includes(row.transport) || typeof row.stream !== 'boolean'
    || !exact(row.requested, ['temperature', 'maxTokens'])
    || !row.parameters || typeof row.parameters !== 'object' || Array.isArray(row.parameters)) throw new SfProjectCopyError("/source_3f65d6d887f7b50e56bb9847", '正文模型参数证据无效。')
  if (row.modelCapacity) {
    const capacity = parseModelCapacityV1(row.modelCapacity)
    if (capacity.provider !== row.provider || capacity.model !== row.model) throw new SfProjectCopyError("/source_43e3b0b6fe8590d4f96a1a02", '正文模型能力身份不匹配。')
  }
  for (const [key, number] of Object.entries(row.requested)) {
    if (number !== null && (typeof number !== 'number' || !Number.isFinite(number) || number < 0 || (key === 'maxTokens' && !Number.isSafeInteger(number)))) throw new SfProjectCopyError("/source_b478ae2c9c6176b1f8fc22f5", '正文要求参数无效。')
  }
  for (const [key, value] of Object.entries(row.parameters)) {
    if (key === 'temperature' || key === 'max_tokens') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || (key === 'max_tokens' && !Number.isSafeInteger(value))) throw new SfProjectCopyError("/source_79f8701c41b15c1f9931d4d1", '正文发送参数无效。')
    } else if (key === 'reasoning_effort') {
      if (!['minimal', 'low', 'medium', 'high'].includes(String(value))) throw new SfProjectCopyError("/source_5a2174f71d42f54f7a26f131", '正文推理参数无效。')
    } else if (key === 'thinking') {
      if (!exact(value, ['type']) || !['enabled', 'disabled'].includes(String((value as { type: string }).type))) throw new SfProjectCopyError("/source_65f26e448438a2216973e34c", '正文推理模式无效。')
    } else if (key === 'chat_template_kwargs') {
      if (!supportsAgnesThinkingModeV1(row) || !exact(value, ['enable_thinking']) || typeof (value as { enable_thinking: unknown }).enable_thinking !== 'boolean') throw new SfProjectCopyError("/source_27a6a571e0f0395a2f188e82", '正文思考输出参数无效。')
    } else if (key === 'response_format') {
      if (!exact(value, ['type']) || (value as { type: unknown }).type !== 'json_object') throw new SfProjectCopyError("/source_66ac50116361130eb2d2bfbb", '正文JSON输出模式无效。')
    } else throw ((sfErrorP0) => new SfProjectCopyError("/source_b2b48bc57e2375bc44b2da29", `正文参数证据禁止保存 ${sfErrorP0}。`, {p0: sfErrorP0}))(`${(key)}`)
  }
  if (row.transport === 'codex-bridge' && Object.keys(row.parameters).length) throw new SfProjectCopyError("/source_fd5ac1545666378c8730ce15", 'Codex 连接不能冒充 HTTP 参数。')
  return structuredClone(row)
}

export function proseRenderedRequestV1(messages: ChatMessage[], settings: AIRequestSettingsV1): ProseRenderedRequestV1 {
  return { version: 'prose-rendered-request-v1', messages: messages.map(message => ({ ...message })), settings: parseProseRequestSettingsV1(settings) }
}
