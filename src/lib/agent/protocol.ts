import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { MessageContractError } from '../../i18n/message-contract.mjs'
import { translateRegisteredContextSource, type RegisteredContextTranslator, type RegisteredContextKey } from '../../i18n/registered-context-source'
import { AGENT_TOOL_BY_NAME } from './tool-registry'
import type { LangCode } from '../../i18n/catalog'
import { agentToolPresentationV1 } from '../../i18n/agent-tool-presentation'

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
    throw new SfProjectCopyError("/source_ff0935e45409c1bcad2d239b", '动作必须是单个 JSON 对象，不能包含解释文字或代码围栏')
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new SfProjectCopyError("/source_e62c59af686edb3c2549e1b2", '动作不是合法 JSON')
  }
  return parseAgentProtocolActionValue(value)
}

/** Validates actions supplied by a model adapter with the same closed protocol as text JSON. */
export function parseAgentProtocolActionValue(value: unknown): AgentProtocolAction {
  if (!isRecord(value) || typeof value.type !== 'string') throw new SfProjectCopyError("/source_030db7778313bc29bfe45cdc", '动作缺少 type')

  if (value.type === 'final') {
    if (!exactKeys(value, ['type', 'answer'])) throw new SfProjectCopyError("/source_01a225bc2ec436dd222a4883", 'final 动作只允许 type 和 answer')
    if (typeof value.answer !== 'string' || !value.answer.trim()) throw new SfProjectCopyError("/source_1a845e241e76846008863b59", 'final.answer 必须是非空字符串')
    return { type: 'final', answer: value.answer.trim() }
  }

  if (value.type === 'tool') {
    if (!exactKeys(value, ['type', 'calls'])) throw new SfProjectCopyError("/source_7774e68fd49d8fc286342141", 'tool 动作只允许 type 和 calls')
    if (!Array.isArray(value.calls) || !value.calls.length || value.calls.length > MAX_CALLS_PER_ACTION) {
      throw ((sfErrorP014) => new SfProjectCopyError("/source_ec33ce894f0891f4e48acbb7", `tool.calls 必须包含 1-${sfErrorP014} 个调用`, {p0: sfErrorP014}))(`${(MAX_CALLS_PER_ACTION)}`)
    }
    const calls = value.calls.map((call, index): AgentProtocolToolCall => {
      if (!isRecord(call) || !exactKeys(call, ['name', 'arguments'])) {
        throw ((sfErrorP013) => new SfProjectCopyError("/source_82479022da364b0f7ddadf2c", `calls[${sfErrorP013}] 只允许 name 和 arguments`, {p0: sfErrorP013}))(`${(index)}`)
      }
      if (typeof call.name !== 'string' || !call.name.trim()) throw ((sfErrorP012) => new SfProjectCopyError("/source_d717af039140b819242ca758", `calls[${sfErrorP012}].name 无效`, {p0: sfErrorP012}))(`${(index)}`)
      if (!isRecord(call.arguments)) throw ((sfErrorP011) => new SfProjectCopyError("/source_828b968c2e48caf7acc79e96", `calls[${sfErrorP011}].arguments 必须是对象`, {p0: sfErrorP011}))(`${(index)}`)
      const tool = AGENT_TOOL_BY_NAME.get(call.name)
      if (!tool || tool.risk !== 'read') throw ((sfErrorP010) => new SfProjectCopyError("/source_c8a4cde861c7a9e4eea143cd", `calls[${sfErrorP010}] 不是已登记的只读工具`, {p0: sfErrorP010}))(`${(index)}`)
      return { name: call.name, arguments: call.arguments }
    })
    return { type: 'tool', calls }
  }

  throw new SfProjectCopyError("/source_2c9ca7725693781c0a3fb28a", 'type 只能是 tool 或 final')
}

/** Strictly converts an OpenAI-compatible tool_calls response into the common Runner action. */
export function parseNativeAgentToolCalls(raw: unknown): AgentProtocolAction {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_CALLS_PER_ACTION) {
    throw ((sfErrorP09) => new SfProjectCopyError("/source_3e5d980c8d13a0cbb003148f", `tool_calls 必须包含 1-${sfErrorP09} 个调用`, {p0: sfErrorP09}))(`${(MAX_CALLS_PER_ACTION)}`)
  }
  const ids = new Set<string>()
  const calls = raw.map((item, index) => {
    if (!isRecord(item) || !exactKeys(item, ['id', 'type', 'function'])) {
      throw ((sfErrorP08) => new SfProjectCopyError("/source_a2aea353f9284023983f5d58", `tool_calls[${sfErrorP08}] 只允许 id、type 和 function`, {p0: sfErrorP08}))(`${(index)}`)
    }
    if (typeof item.id !== 'string' || !item.id.trim() || ids.has(item.id)) {
      throw ((sfErrorP07) => new SfProjectCopyError("/source_25a05a11f48ce42a79907dea", `tool_calls[${sfErrorP07}].id 无效或重复`, {p0: sfErrorP07}))(`${(index)}`)
    }
    ids.add(item.id)
    if (item.type !== 'function') throw ((sfErrorP06) => new SfProjectCopyError("/source_cfbb0153a537409313649787", `tool_calls[${sfErrorP06}].type 必须是 function`, {p0: sfErrorP06}))(`${(index)}`)
    if (!isRecord(item.function) || !exactKeys(item.function, ['name', 'arguments'])) {
      throw ((sfErrorP05) => new SfProjectCopyError("/source_2a4f1a2fd44d7ee04fec5d11", `tool_calls[${sfErrorP05}].function 只允许 name 和 arguments`, {p0: sfErrorP05}))(`${(index)}`)
    }
    if (typeof item.function.arguments !== 'string') {
      throw ((sfErrorP04) => new SfProjectCopyError("/source_7b7cade38b5637a082496dbf", `tool_calls[${sfErrorP04}].function.arguments 必须是 JSON 字符串`, {p0: sfErrorP04}))(`${(index)}`)
    }
    let args: unknown
    try {
      args = JSON.parse(item.function.arguments)
    } catch {
      throw ((sfErrorP03) => new SfProjectCopyError("/source_6f25d79f2fa4a33c1c45cc81", `tool_calls[${sfErrorP03}].function.arguments 不是合法 JSON`, {p0: sfErrorP03}))(`${(index)}`)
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
    if (seen.has(name)) throw ((sfErrorP02) => new SfProjectCopyError("/source_0ed098c08a9e4d01a145bf4a", `只读工具授权重复：${sfErrorP02}`, {p0: sfErrorP02}))(`${(name)}`)
    seen.add(name)
    const tool = AGENT_TOOL_BY_NAME.get(name)
    if (!tool || tool.risk !== 'read') throw ((sfErrorP0) => new SfProjectCopyError("/source_94124bfeb9e6a2a0fc7fbb33", `未登记只读工具授权：${sfErrorP0}`, {p0: sfErrorP0}))(`${(name)}`)
    return tool
  })
}

const GATEWAY_TOOL_DESCRIPTION_KEYS: Readonly<Record<string, RegisteredContextKey | undefined>> = {
  query_world_release: 'gatewayToolQuery', list_context_catalog: 'gatewayToolList',
  search_context: 'gatewayToolSearch', read_context_resource: 'gatewayToolRead', read_original_evidence: 'gatewayToolOriginal',
}

export function formatAgentToolCatalog(allowedToolNames: readonly string[], t: RegisteredContextTranslator = translateRegisteredContextSource, locale?: LangCode): string {
  return resolvedTools(allowedToolNames).map(tool => {
    const key = Object.prototype.hasOwnProperty.call(GATEWAY_TOOL_DESCRIPTION_KEYS, tool.name) ? GATEWAY_TOOL_DESCRIPTION_KEYS[tool.name] : undefined
    if (key && tool.description !== translateRegisteredContextSource(key)) throw new MessageContractError('I18N_TOOL_METADATA_SOURCE_STALE', 'zh-CN', tool.name)
    return `- ${tool.name}(${parameterSummary(tool.parameters.properties, tool.parameters.required)}): ${locale ? agentToolPresentationV1(locale, tool.name).description : key ? t(key) : tool.description}`
  }).join('\n')
}

export function buildAgentProtocolSystemPrompt(allowedToolNames: readonly string[], t: RegisteredContextTranslator = translateRegisteredContextSource, locale?: LangCode): string {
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
    formatAgentToolCatalog(allowedToolNames, t, locale),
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
