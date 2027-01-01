import { getLang, type LangCode } from '../i18n'
import { getProjectCopy } from '../i18n/project-copy-browser'
import { ProjectCopyText, joinProjectCopyMessages, projectCopyErrorMessage, projectCopyParts, type ProjectCopyFragment } from '../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { IS_MODEL_DISABLED_BUILD, IS_SHOWCASE } from '../lib/showcase/policy'
import { streamCodex } from '../lib/ai/codex-transport'
import { create } from 'zustand'
import type { AIConfig, AIProvider, AIConfigPreset, EmbeddingConfig } from '../lib/types'
import { normalizeProviderModel, PROVIDER_PRESETS } from '../lib/types'
import { createLog, updateLog } from '../lib/ai/logger'
import { nanoid } from '../lib/utils/id'
import { buildOpenAIEndpoint, normalizeOpenAIBaseUrl } from '../lib/ai/openai-endpoint'
import { sameAICredentialAuthorityV1 } from '../lib/ai/credential-identity'
import { createSessionCredentialV1, readSessionCredentialV1, type SessionCredentialV1 } from '../lib/ai/session-credential'
import { AI_PROXY_ENDPOINTS, hasLoopbackProviderProxy, isOpenCodeGoChatUrl } from '../lib/ai/proxy-endpoints'
import { getAIConfigRequiredCopy } from '../lib/ai/config-readiness'
import { completionTransport } from '../lib/ai/completion-transport'
import { connectionProbeParameters } from '../lib/ai/provider-model-lifecycle'
import { isProviderQuotaRejectionV1 } from '../lib/ai/provider-rejection'
import { AICompletionResponseErrorV1, inspectCompletionResponseV1, requireCompletionTextV1 } from '../lib/ai/completion-response'
import {
  sanitizeAITaskRoutes,
  type AITaskKind,
  type AITaskRoutes,
} from '../lib/ai/task-routing'
import {
  sanitizeAgentContextProfiles,
  type AgentContextProfile,
  type AgentContextProfiles,
  type AgentContextTaskKind,
} from '../lib/agent/context-policy'
import {
  sanitizeAgentTeamBudgetProfile,
  type AgentTeamBudgetProfile,
} from '../lib/agent/team-budget'
import {
  sanitizeCreativeQualityModeV1,
  type CreativeQualityModeV1,
} from '../lib/agent/creative-reliability'

const STORAGE_KEY = 'storyforge-ai-config'
const PRESETS_KEY = 'storyforge-ai-presets'
export const WORK_COVER_PRESET_KEY_V1 = 'storyforge-work-cover-preset-v1'
const SESSION_API_KEY = 'storyforge-ai-api-key-session'
const PRESET_SESSION_API_KEYS = 'storyforge-ai-preset-api-keys-session'
const REMEMBER_API_KEY = 'storyforge-ai-api-key-remember'
const EMBEDDING_KEY = 'storyforge-embedding-config'
const EMBEDDING_SESSION_KEY = 'storyforge-embedding-key-session'
export const TASK_ROUTES_KEY = 'storyforge-ai-task-routes'
export const AGENT_CONTEXT_PROFILES_KEY = 'storyforge-agent-context-profiles'
export const AGENT_TEAM_BUDGET_PROFILE_KEY = 'storyforge-agent-team-budget-profile'
export const CREATIVE_QUALITY_MODE_KEY = 'storyforge-creative-quality-mode-v1'
export const MODEL_CONNECTION_PROBE_PROMPTS = {
  get codex() { return getProjectCopy().text('/source_b0f5e7a42331a40120b7c263') },
  get compatible() { return getProjectCopy().text('/source_873d10fe901ecd4853b2259d') },
} as const

const DEFAULT_CONFIG: AIConfig = {
  provider: 'deepseek',
  apiKey: '',
  model: PROVIDER_PRESETS.deepseek.model!,
  baseUrl: PROVIDER_PRESETS.deepseek.baseUrl!,
  temperature: 0.7,
  maxTokens: 0,
}

/** NS-5 默认：关闭；隐私首选本地 Ollama + bge-m3（手稿不出本机）。 */
const DEFAULT_EMBEDDING: EmbeddingConfig = {
  enabled: false,
  provider: 'ollama',
  apiKey: '',
  baseUrl: 'http://localhost:11434/v1',
  model: 'bge-m3',
}

/** embedding 配置加载：key 复用与聊天 key 相同的「记住」开关（不记住→sessionStorage）。 */
function loadEmbeddingConfig(rememberApiKey: boolean): EmbeddingConfig {
  let saved: Partial<EmbeddingConfig> & { _sessionCredentialId?: string } = {}
  try { const raw = localStorage.getItem(EMBEDDING_KEY); if (raw) saved = JSON.parse(raw) } catch { /* ignore */ }
  const { _sessionCredentialId, ...fields } = saved
  const owner = { ...DEFAULT_EMBEDDING, ...fields }
  const sessionKey = readSessionCredentialV1(sessionStorage.getItem(EMBEDDING_SESSION_KEY), owner, _sessionCredentialId)
  return { ...owner, apiKey: rememberApiKey ? (fields.apiKey || '') : sessionKey }
}

function persistEmbeddingConfig(cfg: EmbeddingConfig, rememberApiKey: boolean): void {
  const referenceId = nanoid()
  const persisted = { ...cfg, apiKey: rememberApiKey ? cfg.apiKey : '', _sessionCredentialId: referenceId }
  localStorage.setItem(EMBEDDING_KEY, JSON.stringify(persisted))
  if (rememberApiKey) sessionStorage.removeItem(EMBEDDING_SESSION_KEY)
  else if (cfg.apiKey) sessionStorage.setItem(EMBEDDING_SESSION_KEY, JSON.stringify(createSessionCredentialV1(cfg, referenceId, cfg.apiKey)))
  else sessionStorage.removeItem(EMBEDDING_SESSION_KEY)
}

/** 从 localStorage 加载预设列表 */
function loadPresets(): AIConfigPreset[] {
  try {
    const saved = localStorage.getItem(PRESETS_KEY)
    if (saved) {
      const arr = JSON.parse(saved)
      if (Array.isArray(arr)) {
        const normalized = arr.map((preset: AIConfigPreset) => ({
          ...preset,
          config: normalizeConfigModel(preset.config),
        }))
        if (normalized.some((preset, index) => preset.config.model !== arr[index]?.config?.model || arr[index]?.config?.contextWindow !== undefined || arr[index]?.config?.modelCapacity !== undefined)) {
          savePresets(normalized)
        }
        return normalized
      }
    }
  } catch { /* ignore */ }
  return []
}

function savePresets(presets: AIConfigPreset[]) {
  localStorage.setItem(PRESETS_KEY, JSON.stringify(presets.map(preset => ({ ...preset, config: normalizeConfigModel(preset.config) }))))
}

function loadPresetSessionApiKeys(): Record<string, unknown> {
  try {
    const raw = sessionStorage.getItem(PRESET_SESSION_API_KEYS)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return Object.assign(Object.create(null) as Record<string, unknown>, parsed)
  } catch {
    return {}
  }
}

function savePresetSessionApiKey(id: string, credential: SessionCredentialV1 | null): void {
  const keys = loadPresetSessionApiKeys()
  if (credential) Object.defineProperty(keys, id, { value: credential, enumerable: true, writable: true, configurable: true })
  else delete keys[id]
  if (Object.keys(keys).length) sessionStorage.setItem(PRESET_SESSION_API_KEYS, JSON.stringify(keys))
  else sessionStorage.removeItem(PRESET_SESSION_API_KEYS)
}

export function getAIConfigPresetSessionApiKey(id: string): string {
  const preset = useAIConfigStore.getState().presets.find(item => item.id === id)
  return preset ? readSessionCredentialV1(loadPresetSessionApiKeys()[id], preset.config, preset.sessionCredentialId) : ''
}

export function getAIConfigPresetApiKeyV1(preset: AIConfigPreset): string {
  return preset.config.apiKey || readSessionCredentialV1(loadPresetSessionApiKeys()[preset.id], preset.config, preset.sessionCredentialId)
}

/** Paid dispatch must re-read the persisted preset: another tab may have
 * replaced its authority or paired credential since this store was loaded. */
export function readPersistedAIConfigPresetV1(id: string): AIConfigPreset | null {
  let rows: unknown
  try { rows = JSON.parse(localStorage.getItem(PRESETS_KEY) ?? '[]') }
  catch { throw new SfProjectCopyError("/source_c32ab30c6e9d16d192c7eb92", '连接预设数据无效，请重新配置。') }
  if (!Array.isArray(rows)) throw new SfProjectCopyError("/source_c32ab30c6e9d16d192c7eb92", '连接预设数据无效，请重新配置。')
  const preset = rows.find(row => row && typeof row === 'object' && row.id === id) as AIConfigPreset | undefined
  if (!preset) return null
  if (!preset.config || typeof preset.config.provider !== 'string' || typeof preset.config.baseUrl !== 'string'
    || typeof preset.config.apiKey !== 'string') throw new SfProjectCopyError("/source_c32ab30c6e9d16d192c7eb92", '连接预设数据无效，请重新配置。')
  return preset
}

/** Retained but unpaired temporary keys need an explicit author re-entry. */
export function hasUnmatchedSessionCredentialV1(kind: 'chat' | 'embedding'): boolean {
  const state = useAIConfigStore.getState()
  const config = kind === 'chat' ? state.config : state.embedding
  if (state.rememberApiKey || config.apiKey) return false
  if (sessionStorage.getItem(kind === 'chat' ? SESSION_API_KEY : EMBEDDING_SESSION_KEY)) return true
  const preset = kind === 'chat' && state.presets.find(item => item.id === state.activePresetId)
  return Boolean(preset && loadPresetSessionApiKeys()[preset.id] && !getAIConfigPresetApiKeyV1(preset))
}

function sameChatCredentialAuthority(left: AIConfig, right: AIConfig): boolean {
  return sameAICredentialAuthorityV1(
    { provider: left.provider, baseUrl: normalizeOpenAIBaseUrl(left.baseUrl).baseUrl },
    { provider: right.provider, baseUrl: normalizeOpenAIBaseUrl(right.baseUrl).baseUrl },
  )
}

/** Resolve one preset without changing the selected global configuration. */
export function resolveAIConfigPresetV1(preset: AIConfigPreset, current: AIConfig): AIConfig {
  const apiKey = getAIConfigPresetApiKeyV1(preset)
    || (sameChatCredentialAuthority(preset.config, current) ? current.apiKey : '')
  return normalizeConfigModel({ ...preset.config, apiKey })
}

function loadTaskRoutes(): AITaskRoutes {
  try {
    const saved = localStorage.getItem(TASK_ROUTES_KEY)
    return saved ? sanitizeAITaskRoutes(JSON.parse(saved)) : {}
  } catch {
    return {}
  }
}

function saveTaskRoutes(routes: AITaskRoutes): void {
  localStorage.setItem(TASK_ROUTES_KEY, JSON.stringify(routes))
}

function loadAgentContextProfiles(): AgentContextProfiles {
  try {
    const saved = localStorage.getItem(AGENT_CONTEXT_PROFILES_KEY)
    return sanitizeAgentContextProfiles(saved ? JSON.parse(saved) : {})
  } catch {
    return sanitizeAgentContextProfiles({})
  }
}

function saveAgentContextProfiles(profiles: AgentContextProfiles): void {
  localStorage.setItem(AGENT_CONTEXT_PROFILES_KEY, JSON.stringify(profiles))
}

function loadAgentTeamBudgetProfile(): AgentTeamBudgetProfile {
  return sanitizeAgentTeamBudgetProfile(localStorage.getItem(AGENT_TEAM_BUDGET_PROFILE_KEY))
}

function saveAgentTeamBudgetProfile(profile: AgentTeamBudgetProfile): void {
  localStorage.setItem(AGENT_TEAM_BUDGET_PROFILE_KEY, profile)
}

function loadCreativeQualityMode(): CreativeQualityModeV1 {
  return sanitizeCreativeQualityModeV1(localStorage.getItem(CREATIVE_QUALITY_MODE_KEY))
}

function saveCreativeQualityMode(mode: CreativeQualityModeV1): void {
  localStorage.setItem(CREATIVE_QUALITY_MODE_KEY, mode)
}

/** Keep the provider's original message separate from StoryForge's explanation. */
function connectionExplanation(status: number, msg: string, config: AIConfig): ProjectCopyText | '' {
  const lower = msg.toLowerCase()

  // Go accepts both the legacy preset and the Console Go endpoint. A
  // session rejection is more specific than a generic HTTP status hint.
  if (config.provider === 'opencode' && /\bmissing\s+x-opencode-session\b/i.test(msg)
    && isOpenCodeGoChatUrl(buildOpenAIEndpoint(config.baseUrl, 'chat/completions'))) {
    return new ProjectCopyText('/source_72eed338a32fb4e0ced9cf27', 'OpenCode Go 未收到会话标识。请确认使用的是最新版 StoryForge。如果使用代理，请检查代理是否转发了 x-opencode-session 请求头。')
  }

  if (lower.includes('user location is not supported'))
    return new ProjectCopyText('/source_85227ec264603668ecbdb036', '当前请求所在地不在该平台 API 支持范围内；更换模型或 Key 不会解决，需要从受支持地区访问')
  if (lower.includes('无可用渠道') || lower.includes('distributor'))
    return new ProjectCopyText('/source_e2918626cd6bfc752b241471', '该模型当前无可用上游渠道，请切换其他模型或稍后重试')
  if (lower.includes('api key format is incorrect'))
    return new ProjectCopyText('/source_3e3ee6be75e0e0f3e02bbeaa', 'API Key 类型或格式不正确；豆包请使用火山方舟 API Key，不要使用 IAM Access Key、API Key ID 或 Secret')
  if (lower.includes('has not activated the model'))
    return new ProjectCopyText('/source_b04a2eb58c618339d2d0f660', '账号尚未开通该模型，请在火山方舟「开通管理」启用对应模型')
  if (
    lower.includes('overdue balance')
    || lower.includes('account overdue')
    || lower.includes('accountoverdueerror')
  ) return new ProjectCopyText('/source_24fb6b6d35391730aae26aaa', '账户存在逾期欠费，本次请求已在账户校验层被阻断；结清欠费后再重试')
  if (isProviderQuotaRejectionV1({ status, message: msg }))
    return new ProjectCopyText('/source_5fc1c2979ba6859a351e7b76', '账户余额不足或配额已用完，本次请求未获 Provider 执行；补足额度后再重试')

  // 按 HTTP 状态码
  if (status === 401) return new ProjectCopyText('/source_bc839e3b8d2387485f9bf141', 'API Key 无效或已过期')
  if (status === 402) return new ProjectCopyText('/source_99aaa379e04dbed9b95c1d65', '账户余额不足，请充值后使用')
  if (status === 403) return new ProjectCopyText('/source_38f0db8ca13f9f23ac6c85b6', 'API Key 权限不足，无权访问该模型')
  if (status === 404) return new ProjectCopyText('/source_db93137c3bb99603b13345cc', 'API 地址或模型名称错误，请检查 Base URL 和模型名')
  if (status === 429) return new ProjectCopyText('/source_d8901ed1bb8faf2fb0c7daed', '请求频率超限，请稍后再试')
  if (status === 500) return new ProjectCopyText('/source_4f0dd7e9f9ce960ab2f23bbb', '服务器内部错误，请稍后重试')
  if (status === 502) return new ProjectCopyText('/source_2fc7abf44983be89f6b6013b', '网关错误，服务暂时不可用')
  if (status === 503) return new ProjectCopyText('/source_f549e6852944b4f75c44cb05', '服务暂时不可用，可能正在维护')

  // 按错误信息关键词匹配
  if (lower.includes('invalid api key') || lower.includes('invalid_api_key'))
    return new ProjectCopyText('/source_0f2e5d7299e07d130ac29cba', 'API Key 无效，请检查是否填写正确')
  if (lower.includes('authentication') || lower.includes('unauthorized'))
    return new ProjectCopyText('/source_3327576740b52f5a24a17030', '认证失败，API Key 无效或已过期')
  if (lower.includes('rate limit') || lower.includes('rate_limit'))
    return new ProjectCopyText('/source_d8901ed1bb8faf2fb0c7daed', '请求频率超限，请稍后再试')
  if (lower.includes('model not found') || lower.includes('model_not_found'))
    return new ProjectCopyText('/source_c2e370cb4b2afea416c7a85b', '模型不存在，请检查模型名称是否正确')
  if (lower.includes('context length') || lower.includes('context_length'))
    return new ProjectCopyText('/source_42dba6ee6cdffae45a9e50b6', '输入内容超过模型最大上下文长度')
  if (lower.includes('quota exceeded') || lower.includes('quota_exceeded'))
    return new ProjectCopyText('/source_864023208efef619cab05d3b', '配额已用完')
  if (lower.includes('server error') || lower.includes('internal error'))
    return new ProjectCopyText('/source_036549074827c7c91138646c', '服务器内部错误')
  if (lower.includes('timeout'))
    return new ProjectCopyText('/source_8b7f52f0dbb6ed9fc7ade64c', '请求超时')
  if (lower.includes('bad request'))
    return new ProjectCopyText('/source_42dc9326b9d34f087dfc05c0', '请求格式错误，请检查参数')
  if (lower.includes('not found'))
    return new ProjectCopyText('/source_f527830d13aaae3b5ebb99b0', '接口不存在，请检查 Base URL')
  if (lower.includes('permission denied'))
    return new ProjectCopyText('/source_5e3c8a262b617b452a730087', '权限不足')
  if (lower.includes('billing') || lower.includes('payment'))
    return new ProjectCopyText('/source_37af6f3cecef9857151ba31f', '账单/付款问题，请检查账户')
  if (lower.includes('overloaded') || lower.includes('capacity'))
    return new ProjectCopyText('/source_4fb6f7e5529b717f9e4e9054', '服务过载，请稍后重试')
  if (lower.includes('thinking') && lower.includes('budget'))
    return new ProjectCopyText('/source_9589ff9e982463b4763db21f', '思考模式参数冲突，请不要手动传 thinking 相关参数')

  return ''
}

/** 从 localStorage 加载配置 */
function loadInitialConfig(): { config: AIConfig; rememberApiKey: boolean } {
  if (IS_MODEL_DISABLED_BUILD) return { config: { ...DEFAULT_CONFIG }, rememberApiKey: false }
  let savedConfig: Partial<AIConfig> & { _sessionCredentialId?: string } = {}
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      savedConfig = JSON.parse(saved)
      if (savedConfig.contextWindow !== undefined || savedConfig.modelCapacity !== undefined) {
        delete savedConfig.contextWindow
        delete savedConfig.modelCapacity
        // Preserve the credential reference and every unrelated setting verbatim.
        localStorage.setItem(STORAGE_KEY, JSON.stringify(savedConfig))
      }
    }
  } catch { /* ignore */ }

  const rememberRaw = localStorage.getItem(REMEMBER_API_KEY)
  const rememberApiKey = rememberRaw === 'true'
  const { _sessionCredentialId, ...fields } = savedConfig
  const owner = { ...DEFAULT_CONFIG, ...fields }
  const rawSession = sessionStorage.getItem(SESSION_API_KEY)
  const sessionKey = readSessionCredentialV1(rawSession, owner, _sessionCredentialId)

  const config = normalizeConfigModel({
    ...DEFAULT_CONFIG,
    ...fields,
    apiKey: rememberApiKey ? (fields.apiKey || '') : sessionKey,
  })
  if ((fields.contextWindow !== undefined || fields.modelCapacity !== undefined || (fields.model && config.model !== fields.model)) && (rememberApiKey || !rawSession || sessionKey || !fields.apiKey)) {
    persistConfig(config, rememberApiKey)
  }

  return {
    config,
    rememberApiKey,
  }
}

function normalizeConfigModel(config: AIConfig): AIConfig {
  config = { ...config }
  delete config.contextWindow
  delete config.modelCapacity
  if (config.provider === 'codex') return { ...config, apiKey: '', baseUrl: '/storyforge/local-codex/v1' }
  const model = normalizeProviderModel(config.provider, config.model)
  return model === config.model ? config : { ...config, model }
}

function persistConfig(config: AIConfig, rememberApiKey: boolean): void {
  const referenceId = nanoid()
  const persisted = { ...normalizeConfigModel(config), apiKey: rememberApiKey ? config.apiKey : '', _sessionCredentialId: referenceId }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted))
  localStorage.setItem(REMEMBER_API_KEY, String(rememberApiKey))
  if (rememberApiKey) {
    sessionStorage.removeItem(SESSION_API_KEY)
  } else if (config.apiKey) {
    sessionStorage.setItem(SESSION_API_KEY, JSON.stringify(createSessionCredentialV1(config, referenceId, config.apiKey)))
  } else {
    sessionStorage.removeItem(SESSION_API_KEY)
  }
}

function presetConfig(config: AIConfig, rememberApiKey: boolean): AIConfig {
  return rememberApiKey ? { ...config } : { ...config, apiKey: '' }
}

function connectionMessage(content: string | ProjectCopyFragment, includeLocalHint = false) {
  if (typeof content === 'string') return { message: content }
  const detail = {
    formatNative(locale: LangCode) {
      const message = locale === 'zh-CN' ? content.original : content.formatNative(locale)
      return includeLocalHint ? message + getProjectCopy(locale).text('/source_cf2d8364b5b3873a62305ef0') : message
    },
  }
  return { message: detail.formatNative(getLang()), detail }
}

export interface TestResult {
  ok: boolean
  message: string
  detail?: { formatNative(locale: LangCode): string }
  statusCode?: number
  duration?: number
  logId?: string
}

interface AIConfigStore {
  config: AIConfig
  rememberApiKey: boolean
  presets: AIConfigPreset[]
  workCoverPresetId: string | null
  setWorkCoverPresetId: (id: string | null) => void
  taskRoutes: AITaskRoutes
  agentContextProfiles: AgentContextProfiles
  agentTeamBudgetProfile: AgentTeamBudgetProfile
  creativeQualityMode: CreativeQualityModeV1
  /** 当前生效的预设 id（null = 未对应任何预设/已改动） */
  activePresetId: string | null
  /** 最近一次应用/保存的预设 id；表单改动后仍保留,用于显式覆盖当前预设。 */
  editingPresetId: string | null
  /** NS-5 语义检索（embedding）配置 */
  embedding: EmbeddingConfig
  setEmbeddingConfig: (partial: Partial<EmbeddingConfig>) => void
  setConfig: (config: Partial<AIConfig>) => void
  setRememberApiKey: (remember: boolean) => void
  switchProvider: (provider: AIProvider) => void
  testConnection: (authorSignal?: AbortSignal) => Promise<TestResult>
  // ── 预设管理 ──
  saveAsPreset: (name: string) => string
  applyPreset: (id: string) => void
  updatePresetFromCurrent: (id: string) => void
  renamePreset: (id: string, name: string) => void
  deletePreset: (id: string) => void
  setTaskRoute: (taskKind: AITaskKind, presetId: string | null) => void
  setAgentContextProfile: (taskKind: AgentContextTaskKind, profile: AgentContextProfile) => void
  setAgentTeamBudgetProfile: (profile: AgentTeamBudgetProfile) => void
  setCreativeQualityMode: (mode: CreativeQualityModeV1) => void
}

const initial = loadInitialConfig()

export const useAIConfigStore = create<AIConfigStore>((set, get) => ({
  config: initial.config,
  rememberApiKey: initial.rememberApiKey,
  presets: IS_MODEL_DISABLED_BUILD ? [] : loadPresets(),
  taskRoutes: loadTaskRoutes(),
  agentContextProfiles: loadAgentContextProfiles(),
  agentTeamBudgetProfile: loadAgentTeamBudgetProfile(),
  creativeQualityMode: loadCreativeQualityMode(),
  activePresetId: null,
  editingPresetId: null,
  workCoverPresetId: IS_MODEL_DISABLED_BUILD ? null : localStorage.getItem(WORK_COVER_PRESET_KEY_V1),
  setWorkCoverPresetId: id => {
    if (IS_MODEL_DISABLED_BUILD) return
    if (id && !get().presets.some(preset => preset.id === id)) throw new SfProjectCopyError("/source_f15c376f46a0d4f8b282f581", '图片连接预设不存在。')
    if (id) localStorage.setItem(WORK_COVER_PRESET_KEY_V1, id)
    else localStorage.removeItem(WORK_COVER_PRESET_KEY_V1)
    set({ workCoverPresetId: id })
  },
  embedding: IS_MODEL_DISABLED_BUILD ? { ...DEFAULT_EMBEDDING } : loadEmbeddingConfig(initial.rememberApiKey),

  setEmbeddingConfig: (partial: Partial<EmbeddingConfig>) => {
    if (IS_MODEL_DISABLED_BUILD) return
    const previous = get().embedding
    const next = { ...previous, ...partial }
    const identityChanged = previous.provider !== next.provider || previous.baseUrl !== next.baseUrl
    if (!Object.prototype.hasOwnProperty.call(partial, 'apiKey') && identityChanged && !sameAICredentialAuthorityV1(previous, next)) next.apiKey = ''
    persistEmbeddingConfig(next, get().rememberApiKey)
    set({ embedding: next })
  },

  setConfig: (partial: Partial<AIConfig>) => {
    if (IS_MODEL_DISABLED_BUILD) return
    const previous = get().config
    const newConfig = normalizeConfigModel({ ...previous, ...partial })
    const identityChanged = previous.provider !== newConfig.provider || previous.baseUrl !== newConfig.baseUrl
    if (!Object.prototype.hasOwnProperty.call(partial, 'apiKey') && identityChanged && !sameChatCredentialAuthority(previous, newConfig)) newConfig.apiKey = ''
    persistConfig(newConfig, get().rememberApiKey)
    // 手动改动配置后，与已选预设脱钩（除非改动等于该预设）
    set({ config: newConfig, activePresetId: null })
  },

  setRememberApiKey: (remember: boolean) => {
    if (IS_MODEL_DISABLED_BUILD) return
    const state = get(), config = { ...state.config }, embedding = { ...state.embedding }
    persistConfig(config, remember)
    persistEmbeddingConfig(embedding, remember)
    set({ rememberApiKey: remember })
  },

  saveAsPreset: (name: string) => {
    if (IS_MODEL_DISABLED_BUILD) return ''
    const state = get(), config = { ...state.config }, remember = state.rememberApiKey
    const id = nanoid()
    const preset: AIConfigPreset = {
      id,
      name: name.trim() || getProjectCopy().text('/source_3f3bd1799ec1f342c51c9bec'),
      config: presetConfig(config, remember),
      sessionCredentialId: nanoid(),
    }
    const presets = [...state.presets, preset]
    savePresets(presets)
    savePresetSessionApiKey(id, remember || !config.apiKey ? null
      : createSessionCredentialV1(config, preset.sessionCredentialId!, config.apiKey))
    set({ presets, activePresetId: id, editingPresetId: id })
    return id
  },

  applyPreset: (id: string) => {
    if (IS_MODEL_DISABLED_BUILD) return
    const preset = get().presets.find(p => p.id === id)
    if (!preset) return
    const newConfig = resolveAIConfigPresetV1(preset, get().config)
    persistConfig(newConfig, get().rememberApiKey)
    set({ config: newConfig, activePresetId: id, editingPresetId: id })
  },

  updatePresetFromCurrent: (id: string) => {
    if (IS_MODEL_DISABLED_BUILD) return
    const state = get(), config = { ...state.config }, remember = state.rememberApiKey
    if (!state.presets.some(preset => preset.id === id)) return
    const referenceId = nanoid()
    const presets = state.presets.map(p => p.id === id ? {
      ...p,
      config: presetConfig(config, remember),
      sessionCredentialId: referenceId,
    } : p)
    savePresets(presets)
    savePresetSessionApiKey(id, remember || !config.apiKey ? null
      : createSessionCredentialV1(config, referenceId, config.apiKey))
    set({ presets, activePresetId: id, editingPresetId: id })
  },

  renamePreset: (id: string, name: string) => {
    const presets = get().presets.map(p => p.id === id ? { ...p, name: name.trim() || p.name } : p)
    savePresets(presets)
    set({ presets })
  },

  deletePreset: (id: string) => {
    const state = get()
    const presets = state.presets.filter(p => p.id !== id)
    const taskRoutes = Object.fromEntries(
      Object.entries(state.taskRoutes).filter(([, presetId]) => presetId !== id),
    ) as AITaskRoutes
    const workCoverPresetId = state.workCoverPresetId === id ? null : state.workCoverPresetId
    savePresets(presets)
    saveTaskRoutes(taskRoutes)
    savePresetSessionApiKey(id, null)
    if (state.workCoverPresetId === id) localStorage.removeItem(WORK_COVER_PRESET_KEY_V1)
    set({
      presets,
      taskRoutes,
      workCoverPresetId,
      activePresetId: state.activePresetId === id ? null : state.activePresetId,
      editingPresetId: state.editingPresetId === id ? null : state.editingPresetId,
    })
  },

  setTaskRoute: (taskKind, presetId) => {
    const taskRoutes = { ...get().taskRoutes }
    if (presetId && get().presets.some(preset => preset.id === presetId)) {
      taskRoutes[taskKind] = presetId
    } else {
      delete taskRoutes[taskKind]
    }
    saveTaskRoutes(taskRoutes)
    set({ taskRoutes })
  },

  setAgentContextProfile: (taskKind, profile) => {
    const agentContextProfiles = sanitizeAgentContextProfiles({
      ...get().agentContextProfiles,
      [taskKind]: profile,
    })
    saveAgentContextProfiles(agentContextProfiles)
    set({ agentContextProfiles })
  },

  setAgentTeamBudgetProfile: profile => {
    const agentTeamBudgetProfile = sanitizeAgentTeamBudgetProfile(profile)
    saveAgentTeamBudgetProfile(agentTeamBudgetProfile)
    set({ agentTeamBudgetProfile })
  },

  setCreativeQualityMode: mode => {
    const creativeQualityMode = sanitizeCreativeQualityModeV1(mode)
    saveCreativeQualityMode(creativeQualityMode)
    set({ creativeQualityMode })
  },

  switchProvider: (provider: AIProvider) => {
    if (IS_MODEL_DISABLED_BUILD) return
    const state = get(), previous = { ...state.config }
    const preset = PROVIDER_PRESETS[provider] || {}
    const owner = { ...previous, provider, ...preset }
    // Go has no browser preflight on the direct completion endpoint. Only
    // choose our bundled proxy when the author explicitly selects Go.
    if (provider === 'opencode' && hasLoopbackProviderProxy()) {
      owner.baseUrl = AI_PROXY_ENDPOINTS.opencode!.proxy
    }
    const newConfig = normalizeConfigModel({
      ...owner,
      apiKey: sameChatCredentialAuthority(previous, owner) ? previous.apiKey : (preset.apiKey || ''),
    })
    persistConfig(newConfig, state.rememberApiKey)
    set({ config: newConfig, activePresetId: null, editingPresetId: null })
  },

  testConnection: async (authorSignal): Promise<TestResult> => {
    authorSignal?.throwIfAborted()
    const copy = getProjectCopy()
    if (IS_MODEL_DISABLED_BUILD) return { ok: false, message: IS_SHOWCASE
      ? copy.text('/source_221a8c66ded0b968e26fe030')
      : copy.text('/source_3f1604cc64491799e3ad5de3') }
    const { config } = get()
    if (config.provider === 'xindu' && !config.apiKey.trim()) {
      return { ok: false, ...connectionMessage(getAIConfigRequiredCopy(config)) }
    }
    if (config.provider === 'codex') {
      const startedAt = Date.now()
      const log = createLog({ type: 'test', provider: 'codex', model: config.model, url: config.baseUrl, status: 'pending' })
      try {
        let text = ''
        const timeout = AbortSignal.timeout(120_000)
        const signal = authorSignal ? AbortSignal.any([timeout, authorSignal]) : timeout
        for await (const delta of streamCodex([{ role: 'user', content: MODEL_CONNECTION_PROBE_PROMPTS.codex }], config.model, signal)) text += delta
        const ok = Boolean(text.trim())
        updateLog(log.id, { status: ok ? 'success' : 'error', duration: Date.now() - startedAt })
        const detail = ok
          ? new ProjectCopyText('/source_699f59acc8fbe01c9af84cef', 'Codex 最小生成成功，使用本机 ChatGPT 登录；消耗套餐额度，不代表长文或剩余额度充足。')
          : new ProjectCopyText('/source_b444001a5839a145134e544c', 'Codex 返回了空答复。')
        return { ok, ...connectionMessage(detail), duration: Date.now() - startedAt, logId: log.id }
      } catch (error) {
        const detail = projectCopyErrorMessage(error) ?? (error instanceof Error ? error.message : new ProjectCopyText('/source_854e186e3ebdc926bdee48a7', 'Codex 连接失败'))
        const result = connectionMessage(detail)
        updateLog(log.id, { status: 'error', duration: Date.now() - startedAt, errorMessage: result.message }, { detail })
        return { ok: false, ...result, duration: Date.now() - startedAt, logId: log.id }
      }
    }
    const warnings: ProjectCopyText[] = []
    const normalized = normalizeOpenAIBaseUrl(config.baseUrl, warning => warnings.push(warning))
    if (normalized.changed) {
      const newConfig = { ...config, baseUrl: normalized.baseUrl }
      persistConfig(newConfig, get().rememberApiKey)
      set({ config: newConfig, activePresetId: null })
    }
    const url = buildOpenAIEndpoint(normalized.baseUrl, 'chat/completions')
    const transport = completionTransport(config, url)
    const startTime = Date.now()
    const controller = new AbortController()
    // NVIDIA 的托管开发端点常有冷启动；连接探活只限制输出，不把首 token
    // 超过 15 秒误判为 Key/模型失效。真实生成仍由调用方自己的 signal 控制。
    const timeoutMs = config.provider === 'nvidia' ? 60_000 : 20_000
    const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs)
    const signal = authorSignal ? AbortSignal.any([controller.signal, authorSignal]) : controller.signal

    // 创建日志
    const log = createLog({
      type: 'test',
      provider: config.provider,
      url,
      model: config.model,
      status: 'pending',
    }, {
      sensitiveValues: transport.sensitiveValues,
      baseUrl: config.baseUrl,
    })

    let statusCode: number | undefined
    try {
      const response = await fetch(url, {
        method: 'POST',
        signal,
        ...(authorSignal && { redirect: 'error' as const }),
        ...transport.init,
        body: JSON.stringify({
          model: config.model,
          messages: [{ role: 'user', content: MODEL_CONNECTION_PROBE_PROMPTS.compatible }],
          ...connectionProbeParameters(config),
        }),
      })

      statusCode = response.status
      const duration = Date.now() - startTime
      const bodyText = await response.text()

      if (response.ok) {
        let completion
        try { completion = JSON.parse(bodyText) } catch {
          throw new AICompletionResponseErrorV1('invalid-json', new ProjectCopyText('/source_bebd8dcb1fce3682126627e9', '连接测试收到 HTTP 200，但响应不是 JSON。'))
        }
        const responseSummary = inspectCompletionResponseV1(completion).summary
        updateLog(log.id, { statusCode: response.status, responseSummary })
        requireCompletionTextV1(completion)
        updateLog(log.id, { status: 'success', statusCode: response.status, duration })
        const prefix = warnings.length ? projectCopyParts([joinProjectCopyMessages(warnings, ' '), ' ']) : ''
        return {
          ok: true,
          ...connectionMessage(new ProjectCopyText('/source_cd9482fece7de1058c9482d8', `✅ ${prefix}最小连接成功；仅证明当前模型可完成短请求，不代表长输出或批量评测额度`, { p0: prefix })),
          statusCode: response.status,
          duration,
          logId: log.id,
        }
      }

      // 解析错误信息
      let rawErrorMsg = `HTTP ${response.status}`
      try {
        const parsed = JSON.parse(bodyText)
        // Gemini OpenAI compatibility can wrap its normal error object in a
        // one-element array. Normalize both shapes before classification.
        const errJson = Array.isArray(parsed) ? parsed[0] : parsed
        if (errJson.error?.message) rawErrorMsg = errJson.error.message
        else if (errJson.message) rawErrorMsg = errJson.message
        else if (errJson.error_msg) rawErrorMsg = errJson.error_msg
        else if (bodyText.trim()) rawErrorMsg = bodyText.slice(0, 500)
      } catch {
        if (bodyText.trim()) rawErrorMsg += ': ' + bodyText.slice(0, 500)
      }

      const explanation = connectionExplanation(response.status, rawErrorMsg, config)
      const urlHint = warnings.length ? projectCopyParts([' ', joinProjectCopyMessages(warnings, ' ')]) : ''
      const includeLocalHint = ['custom', 'ollama'].includes(config.provider)
      const detail = projectCopyParts([rawErrorMsg, ...(explanation ? [' (', explanation, ')'] : []), urlHint])
      const errorMsg = connectionMessage(detail, includeLocalHint).message

      updateLog(log.id, { status: 'error', statusCode: response.status, duration, errorMessage: errorMsg, responseBody: bodyText.slice(0, 500) }, { detail, includeLocalHint })
      return { ok: false, ...connectionMessage(projectCopyParts(['❌ ', detail]), includeLocalHint), statusCode: response.status, duration, logId: log.id }

    } catch (err: unknown) {
      const duration = Date.now() - startTime
      const error = err as Error
      let detail: string | ProjectCopyFragment

      if (error.name === 'TypeError' && /Failed to fetch|Load failed|NetworkError|network request failed/i.test(error.message)) {
        detail = new ProjectCopyText('/source_392980eddb56e699d6669c5b', '网络错误 — 浏览器未提供可读的 HTTP 响应，无法据此判断 Key 是否正确。请核对 Base URL 和网络；若控制台显示 CORS/预检失败，需要服务方放行当前网页来源。')
      } else if (error.name === 'AbortError') {
        detail = new ProjectCopyText('/source_8b7f52f0dbb6ed9fc7ade64c', '请求超时')
      } else {
        detail = error instanceof AICompletionResponseErrorV1 ? error.detail
          : projectCopyErrorMessage(error) ?? (error.message || new ProjectCopyText('/source_13a46616e16fe5e684349b20', '未知错误'))
      }

      updateLog(log.id, { status: 'error', duration, errorMessage: connectionMessage(detail).message }, { detail })
      return { ok: false, ...connectionMessage(projectCopyParts(['❌ ', detail])), statusCode, duration, logId: log.id }
    } finally {
      window.clearTimeout(timeoutId)
    }
  },
}))
