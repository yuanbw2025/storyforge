import { APP_VERSION } from '../version'
import type { AIProvider } from '../types'

export interface AIProxyEndpoint {
  proxy: string
  direct: string
}

export const AI_PROXY_ENDPOINTS: Partial<Record<AIProvider, AIProxyEndpoint>> = {
  deepseek: { proxy: '/deepseek-proxy/v1', direct: 'https://api.deepseek.com/v1' },
  openai: { proxy: '/openai-proxy/v1', direct: 'https://api.openai.com/v1' },
  glm: { proxy: '/glm-proxy/api/paas/v4', direct: 'https://open.bigmodel.cn/api/paas/v4' },
  kimi: { proxy: '/kimi-proxy/v1', direct: 'https://api.moonshot.cn/v1' },
  claude: { proxy: '/claude-proxy/v1', direct: 'https://api.anthropic.com/v1' },
  nvidia: { proxy: '/nvidia-proxy/v1', direct: 'https://integrate.api.nvidia.com/v1' },
  gemini: { proxy: '/gemini-proxy/v1beta/openai', direct: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  doubao: { proxy: '/doubao-proxy/api/v3', direct: 'https://ark.cn-beijing.volces.com/api/v3' },
  agnes: { proxy: '/agnes-proxy/v1', direct: 'https://apihub.agnes-ai.com/v1' },
  longcat: { proxy: '/longcat-proxy/openai/v1', direct: 'https://api.longcat.chat/openai/v1' },
  opencode: { proxy: '/opencode-proxy/v1', direct: 'https://opencode.ai/zen/go/v1' },
}

/** The embedding picker and credential identity checks share these aliases. */
export const EMBEDDING_PROXY_ENDPOINTS: readonly AIProxyEndpoint[] = [
  { proxy: '/siliconflow-proxy/v1', direct: 'https://api.siliconflow.cn/v1' },
  { proxy: '/qwen-proxy/compatible-mode/v1', direct: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
  AI_PROXY_ENDPOINTS.glm!,
  AI_PROXY_ENDPOINTS.openai!,
]

export function hasLoopbackProviderProxy(): boolean {
  return (import.meta.env.DEV || import.meta.env.MODE === 'portable')
    && typeof location !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
}

/** Portable builds expose the existing proxy only on a loopback origin. */
export function hasLocalProviderProxy(): boolean {
  return import.meta.env.DEV || hasLoopbackProviderProxy()
}

export const storyForgeAgent = 'StoryForge/' + APP_VERSION.slice(1)

export function isOpenCodeGoChatUrl(url: string): boolean {
  if (/[?#\\\s]/.test(url)) return false
  const endpoint = AI_PROXY_ENDPOINTS.opencode!
  const suffix = '/chat/completions'
  const paths = [endpoint.proxy + suffix, '/storyforge' + endpoint.proxy + suffix]
  if (paths.includes(url)) return true
  try {
    const target = new URL(url)
    if (target.username || target.password) return false
    return target.href === endpoint.direct + suffix
      || target.href === 'https://opencode.ai/inference/go/openai/v1/chat/completions'
      || (typeof location !== 'undefined' && target.origin === location.origin && paths.includes(target.pathname))
  } catch { return false }
}
