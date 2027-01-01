import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
/** AI 提供商 */
export type AIProvider =
  | 'codex'
  | 'deepseek'
  | 'openai'
  | 'qwen'
  | 'doubao'
  | 'minimax'
  | 'glm'
  | 'wenxin'
  | 'gemini'
  | 'poe'
  | 'kimi'
  | 'claude'
  | 'modelscope'
  | 'nvidia'
  | 'agnes'
  | 'longcat'
  | 'opencode'
  | 'xindu'
  | 'ollama'
  | 'custom'

/** AI 配置 */
export interface AIConfig {
  provider: AIProvider
  apiKey: string
  model: string
  baseUrl: string
  temperature: number
  maxTokens: number
  /** @deprecated Read only for legacy import compatibility; automatic capability policy ignores it. */
  contextWindow?: number
  /** Runtime-only, connection-bound capability decision; never a user setting. */
  modelCapacity?: import('../ai/model-capacity').ModelCapacityV1
}

/**
 * NS-5 · Embedding（语义检索通道）配置。与聊天 AIConfig 分开存——换写作模型不影响向量。
 * enabled=false（默认）时检索只走关键词通道（优雅降级）。走 OpenAI 兼容 /embeddings 端点。
 */
export interface EmbeddingConfig {
  /** 是否启用语义检索通道（默认 false = 纯关键词，零额外成本/不外传） */
  enabled: boolean
  provider: AIProvider
  apiKey: string
  baseUrl: string
  model: string
}

/** API 配置预设（多套配置一键切换） */
export interface AIConfigPreset {
  id: string
  name: string
  config: AIConfig
  /** Non-sensitive local/session save pairing, never part of a model request. */
  sessionCredentialId?: string
}

/** 聊天消息 */
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

/** Local subscription failures require inspection, never an automatic inference replay. */
export class CodexRequestError extends SfNativeDiagnosticError {
  constructor(message: string | SfNativeDiagnosticFragment) { super(message); this.name = 'CodexRequestError' }
}

/** AI 错误 */
export class AIError extends Error {
  status: number
  body: string

  constructor(status: number, body: string) {
    super(`AI API Error (${status}): ${body}`)
    this.name = 'AIError'
    this.status = status
    this.body = body
  }
}

/** 各 provider 的可选模型列表（有下拉菜单的 provider 才需要配） */
export const PROVIDER_MODELS: Record<string, { value: string; label: string; desc?: string }[]> = {
  deepseek: [
    { value: 'deepseek-flash', label: 'DeepSeek Flash' },
    { value: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash', desc: '快速，性价比高' },
    { value: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro' },
  ],
  doubao: [
    { value: 'doubao-seed-2-0-lite-260428', label: 'Doubao Seed 2.0 Lite（LTS）', desc: '官方当前推荐迁移项；新建配置使用，已有配置不迁移' },
    { value: 'doubao-1-5-pro-32k-250115', label: 'Doubao 1.5 Pro 32K', desc: '官方 API 已于 2026-09-21 下线；已有配置保留，需手动选择可用型号' },
    { value: 'deepseek-v4-flash-ga-260731', label: 'DeepSeek V4 Flash 正式版', desc: '火山方舟·快速文本推理' },
    { value: 'deepseek-v4-pro-260425', label: 'DeepSeek V4 Pro', desc: '火山方舟官方已于 2026-11-24 下线；接入点替换或关停以平台为准，已有配置保留' },
    { value: 'deepseek-v4-flash-260425', label: 'DeepSeek V4 Flash', desc: '火山方舟官方 API 已于 2026-09-21 下线；已有配置保留' },
  ],
  // Keep aliases selectable without rerouting saved configurations.
  gemini: [
    { value: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash', desc: '兼容别名；官方 API 自动路由至 3.6，未关闭' },
    { value: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash', desc: '官方稳定版；请先做当前任务预检' },
    { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', desc: '高吞吐轻量版' },
    { value: 'gemini-3.7-flash', label: 'Gemini 3.7 Flash' },
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', desc: 'Google API → gemini-3.5-flash-lite (2026-12-01)' },
    { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite', desc: 'Google 官方 API 仍可用；暂未宣布下线日期' },
    { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', desc: 'Google API → gemini-3.8-flash (2026-12-01)' },
    { value: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite', desc: '稳定版；官方 API 计划于 2027-05-07 下线' },
    { value: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro (Preview)', desc: '⚠️ 预览版，可能不稳定' },
    { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash', desc: '官方 API 已于 2026-06-01 下线；已保存配置保留，需手动选择可用型号' },
  ],
  poe: [
    { value: 'GPT-4o', label: 'GPT-4o' },
    { value: 'Claude-Sonnet-4.6', label: 'Claude Sonnet 4.6' },
    { value: 'Claude-Opus-4.7', label: 'Claude Opus 4.7' },
    { value: 'Gemini-3.1-Pro', label: 'Gemini 3.1 Pro' },
    { value: 'GPT-5.4', label: 'GPT-5.4' },
    { value: 'glm-5.3-flash', label: 'GLM 5.3 Flash' },
  ],
  nvidia: [
    { value: 'nvidia/nemotron-3.5-lightning-30b-a3b', label: 'nemotron-3.5-lightning-30b-a3b' },
    { value: 'nvidia/nemotron-3.5-bolt-e4b', label: 'nemotron-3.5-bolt-e4b' },
    { value: 'google/gemma-3-12b-it', label: 'gemma-3-12b-it' },
    { value: 'google/gemma-3-4b-it', label: 'gemma-3-4b-it' },
    { value: 'qwen/qwen4-35b-a3b', label: 'qwen4-35b-a3b' },
    { value: 'z-ai/glm-5.3-flash', label: 'glm-5.3-flash' },
  ],
  modelscope: [
    { value: 'Qwen/Qwen3.5-35B-A3B', label: 'Qwen3.5-35B-A3B' },
    { value: 'Qwen/Qwen3.5-27B', label: 'Qwen3.5-27B' },
    { value: 'Qwen/Qwen4-35B-A3B', label: 'Qwen4-35B-A3B' },
    { value: 'deepseek-ai/DeepSeek-V4.1-Flash', label: 'DeepSeek-V4.1-Flash' },
    { value: 'ZhipuAI/GLM-4.7-Flash', label: 'GLM-4.7-Flash' },
    { value: 'mistralai/Mistral-Large-Instruct-2407', label: 'Mistral-Large-Instruct-2407' },
  ],
  agnes: [
    { value: 'agnes-3.0-flash', label: 'Agnes 3.0 Flash', desc: '服务实时目录·新版 Flash' },
    { value: 'agnes-2.5-flash', label: 'Agnes 2.5 Flash' },
  ],
  longcat: [
    { value: 'LongCat-2.0', label: 'LongCat 2.0', desc: '美团 LongCat · OpenAI 兼容 · 1M 上下文' },
  ],
  xindu: [
    { value: 'gpt-6.3-astra', label: 'gpt-6.3-astra' },
    { value: 'claude-opus-5-6', label: 'claude-opus-5-6' },
    { value: 'gemini-4-argon', label: 'gemini-4-argon' },
  ],
  opencode: [
    { value: 'glm-5.3', label: 'glm-5.3' },
    { value: 'kimi-k3', label: 'kimi-k3' },
    { value: 'deepseek-v4-pro', label: 'deepseek-v4-pro' },
  ],
}

/** 提供商预设 */
export const PROVIDER_PRESETS: Record<string, Partial<AIConfig>> = {
  codex: { baseUrl: '/storyforge/local-codex/v1', model: '', apiKey: '', maxTokens: 8_192 },
  deepseek: {
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-flash',
  },
  qwen: {
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen4-max',
  },
  doubao: {
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    model: 'doubao-seed-2-0-lite-260428',
  },
  minimax: {
    baseUrl: 'https://api.minimax.cn/v1',
    model: 'MiniMax-M3.1-Flash',
  },
  glm: {
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4.7-flash',
  },
  wenxin: {
    baseUrl: 'https://qianfan.baidubce.com/v2',
    model: 'ernie-4.0-8k',
  },
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-3.6-flash',
  },
  poe: {
    baseUrl: 'https://api.poe.com/v1',
    model: 'GPT-4o',
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-6-luna',
  },
  kimi: {
    baseUrl: 'https://api.moonshot.cn/v1',
    model: 'kimi-k3',
  },
  claude: {
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-sonnet-4-6',
  },
  nvidia: {
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    model: 'nvidia/nemotron-3.5-lightning-30b-a3b',
  },
  modelscope: {
    baseUrl: 'https://api-inference.modelscope.cn/v1',
    model: 'Qwen/Qwen3.5-35B-A3B',
  },
  agnes: {
    baseUrl: 'https://apihub.agnes-ai.com/v1',
    model: 'agnes-3.0-flash',
  },
  longcat: {
    baseUrl: 'https://api.longcat.chat/openai/v1',
    model: 'LongCat-2.0',
  },
  xindu: {
    baseUrl: 'https://xindu.xyz/v1',
    model: 'gpt-6.3-astra',
  },
  opencode: {
    baseUrl: 'https://opencode.ai/zen/go/v1',
    model: 'glm-5.3',
  },
  ollama: {
    baseUrl: 'http://localhost:11434/v1',
    model: 'qwen2.5:7b',
    apiKey: 'ollama',
  },
}

/** The catalog is a suggestion, not a persistence whitelist or permission to switch the author's model. */
export function normalizeProviderModel(_provider: AIProvider, model: string): string {
  return typeof model === 'string' ? model.trim() : ''
}
