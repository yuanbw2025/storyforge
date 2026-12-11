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

const RETIRED_MODELS: ReadonlyArray<{ provider: AIProvider; model: string; retiredOn: string; sourceUrl: string }> = [
  // The official notice specifies August 2026, without an exact shutdown day.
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
  return RETIRED_MODELS.find(item => item.provider === config.provider && item.model === config.model)
}

// Reviewed 2026-12-08: announced 2026-11-30; all regions unless explicitly excluded.
// Plans are advisory: they never disable a model or migrate author-owned settings.
const MODEL_RETIREMENT_PLANS = [{
  provider: 'qwen',
  model: 'qwen-max',
  stopsNewPurchasesOn: '2026-12-30',
  retiresOn: '2027-03-01',
  sourceUrl: 'https://help.aliyun.com/zh/model-studio/model-depreciation',
}] as const

export function getModelRetirementPlan(config: ModelTarget) {
  if (!targetsOfficialProvider(config)) return undefined
  return MODEL_RETIREMENT_PLANS.find(item => item.provider === config.provider && item.model === config.model)
}

// Official OpenAI compatibility docs reject custom sampling on these model families.
// Keep older Claude models and private/custom gateways on their existing contracts.
const CLAUDE_FIXED_SAMPLING_MODELS = new Set([
  'claude-opus-4-7', 'claude-opus-4-8', 'claude-opus-5', 'claude-opus-5-5',
  'claude-sonnet-5', 'claude-sonnet-5-5', 'claude-haiku-5-5',
  'claude-fable-5', 'claude-fable-5-1', 'claude-mythos-preview', 'claude-mythos-5', 'claude-mythos-5-1',
])

/** Exact official K3 request contract; private gateways retain their own protocol. */
export function usesKimiK3RequestParametersV1(config: ModelTarget): boolean {
  return config.provider === 'kimi' && config.model === 'kimi-k3' && targetsOfficialProvider(config)
}

export function allowsSamplingTemperature(config: ModelTarget): boolean {
  if (usesKimiK3RequestParametersV1(config)) return false
  return !(config.provider === 'claude' && targetsOfficialProvider(config) && CLAUDE_FIXED_SAMPLING_MODELS.has(config.model))
}
