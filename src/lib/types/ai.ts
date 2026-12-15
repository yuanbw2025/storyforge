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
    { value: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash', desc: '快速，性价比高' },
    { value: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro', desc: '最强，支持深度思考' },
  ],
  doubao: [
    { value: 'doubao-seed-2-0-lite-260428', label: 'Doubao Seed 2.0 Lite（LTS）', desc: '官方当前推荐迁移项；新建配置使用，已有配置不迁移' },
    { value: 'doubao-1-5-pro-32k-250115', label: 'Doubao 1.5 Pro 32K', desc: '官方 API 已于 2026-09-21 下线；已有配置保留，需手动选择可用型号' },
    { value: 'deepseek-v4-flash-ga-260731', label: 'DeepSeek V4 Flash 正式版', desc: '火山方舟·快速文本推理' },
    { value: 'deepseek-v4-pro-260425', label: 'DeepSeek V4 Pro', desc: '火山方舟官方已于 2026-11-24 下线；接入点替换或关停以平台为准，已有配置保留' },
    { value: 'deepseek-v4-flash-260425', label: 'DeepSeek V4 Flash', desc: '火山方舟官方 API 已于 2026-09-21 下线；已有配置保留' },
  ],
  // Gemini lifecycle labels reviewed 2026-11-19; saved IDs remain author-owned.
  gemini: [
    { value: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash', desc: '兼容别名；官方 API 自动路由至 3.6，未关闭' },
    { value: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash', desc: '官方稳定版；请先做当前任务预检' },
    { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', desc: '高吞吐轻量版' },
    { value: 'gemini-3.7-flash', label: 'Gemini 3.7 Flash', desc: '官方当前新一代 Flash；使用前先做任务预检' },
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', desc: 'Google 官方 API 将于 2026-12-01 起自动路由至 3.5 Flash-Lite；请核对参数与费用' },
    { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite', desc: 'Google 官方 API 仍可用；暂未宣布下线日期' },
    { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', desc: 'Google 官方 API 将于 2026-12-01 起自动路由至 3.8 Flash；请核对参数与费用' },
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
    { value: 'GLM-5.1-FM', label: 'GLM 5.1 FM' },
  ],
  nvidia: [
    { value: 'nvidia/nemotron-3-super-120b-a12b', label: 'Nemotron 3 Super 120B', desc: 'NVIDIA 托管大模型端点 · 适合长上下文结构化生产，受开发账户限速' },
    { value: 'mistralai/mistral-nemotron', label: 'Mistral Nemotron ⭐', desc: 'NVIDIA 托管文本端点·当前实测低延迟' },
    { value: 'deepseek-ai/deepseek-v4-flash-0731', label: 'DeepSeek V4 Flash 0731', desc: 'NVIDIA 托管目录当前 V4 端点；可能冷启动或长时间排队' },
    { value: 'minimaxai/minimax-m3', label: 'MiniMax M3', desc: 'NVIDIA 托管目录当前文本端点·推理与 Agent' },
    { value: 'meta/llama-3.3-70b-instruct', label: 'Llama 3.3 70B', desc: 'NVIDIA 当前 Llama 文本端点' },
    { value: 'meta/llama-3.1-70b-instruct', label: 'Llama 3.1 70B', desc: '高性能' },
    { value: 'meta/llama-3.1-8b-instruct', label: 'Llama 3.1 8B', desc: '低延迟兼容端点' },
  ],
  modelscope: [
    { value: 'Qwen/Qwen3-235B-A22B', label: 'Qwen3 235B A22B', desc: '最强 MoE 模型' },
    { value: 'Qwen/Qwen3-32B', label: 'Qwen3 32B', desc: '高性能密集模型' },
    { value: 'Qwen/Qwen3-30B-A3B', label: 'Qwen3 30B A3B', desc: '轻量 MoE，性价比高' },
    { value: 'Qwen/Qwen3-14B', label: 'Qwen3 14B', desc: '中等规模密集模型' },
    { value: 'Qwen/Qwen3-8B', label: 'Qwen3 8B', desc: '轻量密集模型' },
    { value: 'Qwen/Qwen3-4B', label: 'Qwen3 4B', desc: '超轻量' },
  ],
  agnes: [
    { value: 'agnes-3.0-flash', label: 'Agnes 3.0 Flash', desc: '服务实时目录·新版 Flash' },
    { value: 'agnes-3.0-pro', label: 'Agnes 3.0 Pro', desc: '服务实时目录·新版 Pro' },
    { value: 'agnes-2.5-flash', label: 'Agnes 2.5 Flash', desc: '512K 上下文·Agent/推理推荐' },
    { value: 'agnes-2.5-pro', label: 'Agnes 2.5 Pro', desc: '历史型号·以服务可用性为准' },
    { value: 'agnes-2.5-pro-alpha', label: 'Agnes 2.5 Pro Alpha', desc: '服务实时目录·实验性' },
    { value: 'agnes-2.5-pro-beta', label: 'Agnes 2.5 Pro Beta', desc: '服务实时目录·实验性' },
    { value: 'agnes-3.0-flash', label: 'Agnes 3.0 Flash', desc: '服务实时目录·实验性' },
    { value: 'agnes-3.0-pro', label: 'Agnes 3.0 Pro', desc: '服务目录可见·使用前验证访问与任务质量' },
    { value: 'agnes-2.0-flash', label: 'Agnes 2.0 Flash', desc: '256K 上下文·备用模型' },
  ],
  longcat: [
    { value: 'LongCat-2.0', label: 'LongCat 2.0', desc: '美团 LongCat · OpenAI 兼容 · 1M 上下文' },
  ],
  opencode: [
    { value: 'kimi-k2.7-code', label: 'Kimi K2.7 Code', desc: 'OpenCode Go · chat/completions' },
    { value: 'kimi-k2.6', label: 'Kimi K2.6', desc: 'OpenCode Go · chat/completions' },
    { value: 'glm-5.2', label: 'GLM-5.2', desc: 'OpenCode Go · chat/completions' },
    { value: 'glm-5.1', label: 'GLM-5.1', desc: 'OpenCode Go · chat/completions' },
    { value: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro', desc: 'OpenCode Go · chat/completions' },
    { value: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash', desc: 'OpenCode Go · chat/completions' },
    { value: 'mimo-v2.5-pro', label: 'MiMo-V2.5-Pro', desc: 'OpenCode Go · chat/completions' },
    { value: 'mimo-v2.5', label: 'MiMo-V2.5', desc: 'OpenCode Go · chat/completions' },
  ],
}

/** 提供商预设 */
export const PROVIDER_PRESETS: Record<string, Partial<AIConfig>> = {
  codex: { baseUrl: '/storyforge/local-codex/v1', model: '', apiKey: '', maxTokens: 8_192 },
  deepseek: {
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-v4-flash',
  },
  qwen: {
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-max',
  },
  doubao: {
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    model: 'doubao-seed-2-0-lite-260428',
  },
  minimax: {
    baseUrl: 'https://api.minimax.chat/v1',
    model: 'MiniMax-Text-01',
  },
  glm: {
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4-flash',
  },
  wenxin: {
    baseUrl: 'https://qianfan.baidubce.com/v2',
    model: 'ernie-4.0-8k',
  },
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-3.5-flash',
  },
  poe: {
    baseUrl: 'https://api.poe.com/v1',
    model: 'GPT-4o',
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o',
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
    model: 'mistralai/mistral-nemotron',
  },
  modelscope: {
    baseUrl: 'https://api-inference.modelscope.cn/v1',
    model: 'Qwen/Qwen3-235B-A22B',
  },
  agnes: {
    baseUrl: 'https://apihub.agnes-ai.com/v1',
    model: 'agnes-2.5-flash',
  },
  longcat: {
    baseUrl: 'https://api.longcat.chat/openai/v1',
    model: 'LongCat-2.0',
  },
  opencode: {
    baseUrl: 'https://opencode.ai/zen/go/v1',
    model: 'kimi-k2.7-code',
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
