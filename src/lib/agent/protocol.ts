import { MessageContractError } from '../../i18n/message-contract.mjs'
import { translateRegisteredContextSource, type RegisteredContextTranslator, type RegisteredContextKey } from '../../i18n/registered-context-source'
import { AGENT_TOOL_BY_NAME } from './tool-registry'

export interface AgentProtocolToolCall {
  name: string
  arguments: Record<string, unknown>
}

export type AgentProtocolAction =
  | { type: 'tool'; calls: AgentProtocolToolCall[] }
  | { type: 'final'; answer: string }

const MAX_CALLS_PER_ACTION = 4

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function exactKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  const keys = Object.keys(value)
  return keys.length === allowed.length && keys.every(key => allowed.includes(key))
}

/**
 * 严格动作边界：只接受单个 JSON 对象，不从自然语言、代码围栏或多个对象中“猜”指令。
 * 参数的最终闭集校验仍由 Tool Registry 执行。
 */
export function parseAgentProtocolAction(raw: string): AgentProtocolAction {
  const text = raw.trim()
  if (!text.startsWith('{') || !text.endsWith('}')) {
    throw new Error('动作必须是单个 JSON 对象，不能包含解释文字或代码围栏')
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('动作不是合法 JSON')
  }
  return parseAgentProtocolActionValue(value)
}

/** Validates actions supplied by a model adapter with the same closed protocol as text JSON. */
export function parseAgentProtocolActionValue(value: unknown): AgentProtocolAction {
  if (!isRecord(value) || typeof value.type !== 'string') throw new Error('动作缺少 type')

  if (value.type === 'final') {
    if (!exactKeys(value, ['type', 'answer'])) throw new Error('final 动作只允许 type 和 answer')
    if (typeof value.answer !== 'string' || !value.answer.trim()) throw new Error('final.answer 必须是非空字符串')
    return { type: 'final', answer: value.answer.trim() }
  }

  if (value.type === 'tool') {
    if (!exactKeys(value, ['type', 'calls'])) throw new Error('tool 动作只允许 type 和 calls')
    if (!Array.isArray(value.calls) || !value.calls.length || value.calls.length > MAX_CALLS_PER_ACTION) {
      throw new Error(`tool.calls 必须包含 1-${MAX_CALLS_PER_ACTION} 个调用`)
    }
    const calls = value.calls.map((call, index): AgentProtocolToolCall => {
      if (!isRecord(call) || !exactKeys(call, ['name', 'arguments'])) {
        throw new Error(`calls[${index}] 只允许 name 和 arguments`)
      }
      if (typeof call.name !== 'string' || !call.name.trim()) throw new Error(`calls[${index}].name 无效`)
      if (!isRecord(call.arguments)) throw new Error(`calls[${index}].arguments 必须是对象`)
      const tool = AGENT_TOOL_BY_NAME.get(call.name)
      if (!tool || tool.risk !== 'read') throw new Error(`calls[${index}] 不是已登记的只读工具`)
      return { name: call.name, arguments: call.arguments }
    })
    return { type: 'tool', calls }
  }

  throw new Error('type 只能是 tool 或 final')
}

/** Strictly converts an OpenAI-compatible tool_calls response into the common Runner action. */
export function parseNativeAgentToolCalls(raw: unknown): AgentProtocolAction {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_CALLS_PER_ACTION) {
    throw new Error(`tool_calls 必须包含 1-${MAX_CALLS_PER_ACTION} 个调用`)
  }
  const ids = new Set<string>()
  const calls = raw.map((item, index) => {
    if (!isRecord(item) || !exactKeys(item, ['id', 'type', 'function'])) {
      throw new Error(`tool_calls[${index}] 只允许 id、type 和 function`)
    }
    if (typeof item.id !== 'string' || !item.id.trim() || ids.has(item.id)) {
      throw new Error(`tool_calls[${index}].id 无效或重复`)
    }
    ids.add(item.id)
    if (item.type !== 'function') throw new Error(`tool_calls[${index}].type 必须是 function`)
    if (!isRecord(item.function) || !exactKeys(item.function, ['name', 'arguments'])) {
      throw new Error(`tool_calls[${index}].function 只允许 name 和 arguments`)
    }
    if (typeof item.function.arguments !== 'string') {
      throw new Error(`tool_calls[${index}].function.arguments 必须是 JSON 字符串`)
    }
    let args: unknown
    try {
      args = JSON.parse(item.function.arguments)
    } catch {
      throw new Error(`tool_calls[${index}].function.arguments 不是合法 JSON`)
    }
    return { name: item.function.name, arguments: args }
  })
  return parseAgentProtocolActionValue({ type: 'tool', calls })
}

function parameterSummary(properties: Record<string, {
  type: string
  description?: string
}>, required: readonly string[] = []): string {
  const entries = Object.entries(properties)
  if (!entries.length) return ''
  return entries.map(([name, property]) => (
    `${name}:${property.type}${required.includes(name) ? '!' : '?'}`
  )).join(', ')
}

/** 比完整 JSON Schema 更短的稳定工具目录；实际执行仍使用注册表 schema/校验器。 */
function resolvedTools(allowedToolNames: readonly string[]) {
  const seen = new Set<string>()
  return allowedToolNames.map(name => {
    if (seen.has(name)) throw new Error(`只读工具授权重复：${name}`)
    seen.add(name)
    const tool = AGENT_TOOL_BY_NAME.get(name)
    if (!tool || tool.risk !== 'read') throw new Error(`未登记只读工具授权：${name}`)
    return tool
  })
}

const GATEWAY_TOOL_DESCRIPTION_KEYS: Readonly<Record<string, RegisteredContextKey | undefined>> = {
  query_world_release: 'gatewayToolQuery', list_context_catalog: 'gatewayToolList',
  search_context: 'gatewayToolSearch', read_context_resource: 'gatewayToolRead', read_original_evidence: 'gatewayToolOriginal',
}

export function formatAgentToolCatalog(allowedToolNames: readonly string[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  return resolvedTools(allowedToolNames).map(tool => {
    const key = Object.prototype.hasOwnProperty.call(GATEWAY_TOOL_DESCRIPTION_KEYS, tool.name) ? GATEWAY_TOOL_DESCRIPTION_KEYS[tool.name] : undefined
    if (key && tool.description !== translateRegisteredContextSource(key)) throw new MessageContractError('I18N_TOOL_METADATA_SOURCE_STALE', 'zh-CN', tool.name)
    return `- ${tool.name}(${parameterSummary(tool.parameters.properties, tool.parameters.required)}): ${key ? t(key) : tool.description}`
  }).join('\n')
}

export function buildAgentProtocolSystemPrompt(allowedToolNames: readonly string[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  return [
    t('agentPersona'),
    t('agentTextDataBoundary'),
    t('agentBatchCalls'),
    t('agentJsonOnly'),
    '{"type":"tool","calls":[{"name":"read_work_status","arguments":{}}]}',
    JSON.stringify({ type: 'final', answer: t('agentFinalExampleAnswer') }),
    t('agentArgumentScope'),
    t('agentUnknownEvidence'),
    t('agentAvailableTools'),
    formatAgentToolCatalog(allowedToolNames, t),
  ].join('\n')
}

/** Native tool declarations carry the full schema, so this prompt omits the duplicated catalog. */
export function buildNativeAgentSystemPrompt(t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  return [
    t('agentPersona'),
    t('agentNativeDataBoundary'),
    t('agentNativeCalls'),
    t('agentNativeScope'),
    t('agentUnknownEvidence'),
  ].join('\n')
}
