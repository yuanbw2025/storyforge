import { PROVIDER_PRESETS, type AIConfig, type AIProvider } from '../types/ai'
import { AI_PROXY_ENDPOINTS } from './proxy-endpoints'
import { normalizeOpenAIBaseUrl } from './openai-endpoint'

type ModelTarget = Pick<AIConfig, 'provider' | 'baseUrl' | 'model'>

/** A provider label does not establish the identity of a private gateway. */
export function targetsOfficialProvider(config: ModelTarget): boolean {
  const endpoint = AI_PROXY_ENDPOINTS[config.provider]
  const direct = endpoint?.direct ?? PROVIDER_PRESETS[config.provider]?.baseUrl
  if (!direct) return false
  const base = normalizeOpenAIBaseUrl(config.baseUrl).baseUrl
  const proxyPaths = endpoint ? [endpoint.proxy, `/storyforge${endpoint.proxy}`] : []
  if (proxyPaths.includes(base)) return true
  try {
    const actual = new URL(base)
    if (actual.username || actual.password || actual.search || actual.hash) return false
    if (typeof location !== 'undefined' && actual.origin === location.origin && proxyPaths.includes(actual.pathname)) return true
    const official = new URL(direct)
    return actual.origin === official.origin && actual.pathname === official.pathname
  } catch {
    return false
  }
}

// Google's compatible catalog can supply a resource name, while the chat
// catalog and the Models.get path use just its ID. Never rewrite a saved ID.
export function providerCatalogId(config: ModelTarget): string {
  const id = /^models\/(gemini-[A-Za-z0-9._-]+)$/.exec(config.model)?.[1]
  return id && config.provider === 'gemini' && targetsOfficialProvider(config) ? id : config.model
}

const OPENAI_DEPRECATIONS = 'https://developers.openai.com/api/docs/deprecations'

const RETIRED_MODELS: ReadonlyArray<{ provider: AIProvider; model: string; retiredOn: string; sourceUrl: string }> = [
  // OpenAI text models retired on the earlier April 22 notice.
  ...['gpt-4o-2024-05-13', 'gpt-4.1-nano', 'gpt-4.1-nano-2025-04-14'].map(model => ({
    provider: 'openai' as const, model, retiredOn: '2026-10-23', sourceUrl: OPENAI_DEPRECATIONS,
  })),
  // Kimi's changelog gives the month only. Similar IDs on other hosts are independent.
  ...['kimi-k2-0905-preview', 'kimi-k2-0711-preview', 'kimi-k2-turbo-preview', 'kimi-k2-thinking', 'kimi-k2-thinking-turbo'].map(model => ({
    provider: 'kimi' as const, model, retiredOn: '2026-05', sourceUrl: 'https://platform.kimi.com/docs/changelog',
  })),
  { provider: 'kimi', model: 'kimi-k2.5', retiredOn: '2026-08', sourceUrl: 'https://platform.kimi.com/docs/changelog' },
  { provider: 'kimi', model: 'moonshot-v1-8k', retiredOn: '2026-08', sourceUrl: 'https://platform.kimi.com/docs/changelog' },
  { provider: 'kimi', model: 'moonshot-v1-32k', retiredOn: '2026-08', sourceUrl: 'https://platform.kimi.com/docs/changelog' },
  { provider: 'kimi', model: 'moonshot-v1-128k', retiredOn: '2026-08', sourceUrl: 'https://platform.kimi.com/docs/changelog' },
  { provider: 'kimi', model: 'moonshot-v1-auto', retiredOn: '2026-08', sourceUrl: 'https://platform.kimi.com/docs/changelog' },
  { provider: 'kimi', model: 'moonshot-v1-8k-vision-preview', retiredOn: '2026-08', sourceUrl: 'https://platform.kimi.com/docs/changelog' },
  { provider: 'kimi', model: 'moonshot-v1-32k-vision-preview', retiredOn: '2026-08', sourceUrl: 'https://platform.kimi.com/docs/changelog' },
  { provider: 'kimi', model: 'moonshot-v1-128k-vision-preview', retiredOn: '2026-08', sourceUrl: 'https://platform.kimi.com/docs/changelog' },

  { provider: 'claude', model: 'claude-sonnet-4-5', retiredOn: '2026-11-30', sourceUrl: 'https://platform.claude.com/docs/en/about-claude/model-deprecations' },
  { provider: 'claude', model: 'claude-sonnet-4-5-20250929', retiredOn: '2026-11-30', sourceUrl: 'https://platform.claude.com/docs/en/about-claude/model-deprecations' },
  { provider: 'claude', model: 'claude-sonnet-4-20250514', retiredOn: '2026-06-15', sourceUrl: 'https://platform.claude.com/docs/en/about-claude/model-deprecations' },
  { provider: 'gemini', model: 'gemini-2.0-flash', retiredOn: '2026-06-01', sourceUrl: 'https://ai.google.dev/gemini-api/docs/deprecations' },
  { provider: 'doubao', model: 'doubao-1-5-pro-32k-250115', retiredOn: '2026-09-21', sourceUrl: 'https://docs.volcengine.com/docs/ark/model-deprecation-notice?lang=zh' },
  { provider: 'doubao', model: 'deepseek-v4-flash-260425', retiredOn: '2026-09-21', sourceUrl: 'https://docs.volcengine.com/docs/ark/model-deprecation-notice?lang=zh' },
  { provider: 'doubao', model: 'deepseek-v4-pro-260425', retiredOn: '2026-11-24', sourceUrl: 'https://docs.volcengine.com/docs/ark/model-deprecation-notice?lang=zh' },
]

export function getModelRetirement(config: ModelTarget) {
  if (!targetsOfficialProvider(config)) return undefined
  const id = providerCatalogId(config)
  return RETIRED_MODELS.find(item => item.provider === config.provider && item.model === id)
}

// Plans are advisory: they never disable a model or migrate author-owned settings.
const MODEL_RETIREMENT_PLANS = [
  // Qwen notice dated November 30, 2026 applies to all regions unless explicitly excluded.
  {
    provider: 'qwen',
    model: 'qwen-max',
    stopsNewPurchasesOn: '2026-12-30',
    retiresOn: '2027-03-01',
    sourceUrl: 'https://help.aliyun.com/zh/model-studio/model-depreciation',
  },
  // OpenAI's October 14 notice names both aliases and individual snapshots.
  ...[
    'gpt-4o', 'gpt-4o-2024-08-06', 'gpt-4o-2024-11-20',
    'gpt-4o-mini', 'gpt-4o-mini-2024-07-18',
    'gpt-4.1', 'gpt-4.1-2025-04-14', 'gpt-4.1-mini', 'gpt-4.1-mini-2025-04-14',
  ].map(model => ({ provider: 'openai' as const, model, retiresOn: '2027-01-14', sourceUrl: OPENAI_DEPRECATIONS })),
] as const

export function getModelRetirementPlan(config: ModelTarget) {
  if (!targetsOfficialProvider(config)) return undefined
  const id = providerCatalogId(config)
  return MODEL_RETIREMENT_PLANS.find(item => item.provider === config.provider && item.model === id)
}

// Official OpenAI compatibility docs reject custom sampling on these model families.
// Keep older Claude models and private/custom gateways on their existing contracts.
const CLAUDE_FIXED_SAMPLING_MODELS = new Set([
  'claude-opus-4-7', 'claude-opus-4-8', 'claude-opus-5', 'claude-opus-5-5',
  'claude-sonnet-5', 'claude-sonnet-5-5', 'claude-haiku-5-5',
  'claude-fable-5', 'claude-fable-5-1', 'claude-mythos-preview', 'claude-mythos-5', 'claude-mythos-5-1',
])

// A deployment name alone cannot establish the wire contract. Both the
// connection probe and prepared requests must agree on the output field.
export function completionTokenContract(config: ModelTarget) {
  if (!targetsOfficialProvider(config)) return undefined
  if (config.provider === 'kimi' && ['kimi-k3', 'kimi-k3.1-pro', 'kimi-k3.1-pro-highspeed'].includes(config.model)) return 'kimi'
  if (config.provider === 'minimax' && ['MiniMax-M3.1-Flash', 'MiniMax-M3', 'MiniMax-M4', 'MiniMax-M4-Highspeed'].includes(config.model)) return 'minimax'
  if (config.provider === 'openai' && config.model === 'gpt-6-luna') return 'luna'
  return undefined
}

export function connectionProbeParameters(config: ModelTarget): Record<string, unknown> {
  const contract = completionTokenContract(config)
  if (contract === 'luna') return { max_completion_tokens: 32, reasoning_effort: 'none' }
  if (contract) {
    // K3 and M3.1 Flash count mandatory reasoning against this ceiling. M3
    // does not accept an effort; only the short probe disables its thinking.
    return config.provider === 'minimax' && config.model === 'MiniMax-M3'
      ? { max_completion_tokens: 32, thinking: { type: 'disabled' } }
      : { max_completion_tokens: 1024, reasoning_effort: 'low' }
  }
  if (targetsOfficialProvider(config)) {
    if (config.provider === 'qwen' && config.model === 'qwen4-max') return { max_tokens: 32, enable_thinking: false }
    if (config.provider === 'glm' && config.model === 'glm-4.7-flash') return { max_tokens: 32, thinking: { type: 'disabled' } }
    if (config.provider === 'deepseek' && ['deepseek-flash', 'deepseek-v4-flash', 'deepseek-v4-pro'].includes(config.model)) {
      return { max_tokens: 32, thinking: { type: 'disabled' } }
    }
    if (['nvidia', 'modelscope', 'opencode'].includes(config.provider) && config.model === PROVIDER_PRESETS[config.provider].model) {
      return { max_tokens: 1024 }
    }
  }
  return { max_tokens: config.provider === 'agnes' ? 1024 : 32 }
}

export function allowsSamplingTemperature(config: ModelTarget): boolean {
  const contract = completionTokenContract(config)
  if (contract) return contract === 'luna'
  return !(config.provider === 'claude' && targetsOfficialProvider(config) && CLAUDE_FIXED_SAMPLING_MODELS.has(config.model))
}
