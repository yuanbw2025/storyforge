import type { LangCode } from '../../../i18n/catalog'
import { formatProjectCopyText } from '../../../i18n/project-copy-value'
import { resolveAIConfigPresetV1 } from '../../../stores/ai-config'
import type { AIConfig, AIConfigPreset } from '../../types'
import { AI_PROXY_ENDPOINTS, hasLocalProviderProxy } from '../../ai/proxy-endpoints'
import { normalizeOpenAIBaseUrl } from '../../ai/openai-endpoint'

export type AtlasImageProtocol = 'agnes' | 'openai-edit' | 'gemini-interactions'
export type AtlasImageCapability = 'unknown' | 'text' | 'vision' | 'text-to-image' | 'reference-image'
export interface AtlasImageConnection {
  presetId: string
  model: string
  protocol: AtlasImageProtocol
  capability: AtlasImageCapability
}
export function resolveAtlasImagePresetV1(connection: AtlasImageConnection, presets: readonly AIConfigPreset[], current: AIConfig) {
  if (connection.presetId === '$current') return current
  const preset = presets.find(item => item.id === connection.presetId)
  return preset ? resolveAIConfigPresetV1(preset, current) : undefined
}
const key = 'storyforge-atlas-image-connection-v1'
export function defaultAtlasImageConnection(config?: AIConfig, presetId = ''): AtlasImageConnection {
  const agnes = config?.provider === 'agnes', gemini = config?.provider === 'gemini'
  return { presetId, protocol: agnes ? 'agnes' : gemini ? 'gemini-interactions' : 'openai-edit',
    model: agnes ? 'agnes-image-2.1-flash' : gemini ? 'gemini-nano-banana-2.1' : '',
    capability: agnes || gemini ? 'reference-image' : 'unknown' }
}
export function readAtlasImageConnection(): AtlasImageConnection {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null') as AtlasImageConnection
    if (value && typeof value.presetId === 'string' && typeof value.model === 'string'
      && value.model.length <= 200 && ['agnes', 'openai-edit', 'gemini-interactions'].includes(value.protocol)
      && ['unknown', 'text', 'vision', 'text-to-image', 'reference-image'].includes(value.capability)) return value
  } catch { /* A missing preference never prevents native maps. */ }
  return defaultAtlasImageConnection()
}
/** Stores preset identity and image settings only. Credentials remain in the existing preset store. */
export function saveAtlasImageConnection(value: AtlasImageConnection) {
  localStorage.setItem(key, JSON.stringify({ presetId: value.presetId, model: value.model,
    protocol: value.protocol, capability: value.capability }))
}
export function atlasImageConnectionProblem(connection: AtlasImageConnection, config?: AIConfig, locale?: LangCode): string {
  if (!connection.presetId || !config) return formatProjectCopyText(locale, "/source_9f7e5430d3292f9f196973fa", "请选择已保存的图片连接预设；程序地图可直接使用。")
  if (connection.capability !== 'reference-image') {
    const capability = ({ unknown: formatProjectCopyText(locale, "/source_965dc54f3a697739b11f726e", '尚未声明参考图重绘能力。'),
      text: formatProjectCopyText(locale, "/source_2b3e3512e0ead8104df187f6", '此连接仅支持文本。'),
      vision: formatProjectCopyText(locale, "/source_be1b1069dc6094131473170d", '能看图不代表能生成图片。'),
      'text-to-image': formatProjectCopyText(locale, "/source_5becfd8e46959c00da04d726", '仅文生图不能重绘当前地图。') })[connection.capability]
    return formatProjectCopyText(locale, "/source_4c8e9a2ae41e8f7c49d9a632", `${capability}可另选支持参考图的图片连接；程序地图不受影响。`, {p0: capability})
  }
  if (!connection.model.trim()) return formatProjectCopyText(locale, "/source_3af0e1f9e1959b18af554e49", "请填写图片模型名称。")
  if (!config.baseUrl.trim() || !config.apiKey.trim()) return formatProjectCopyText(locale, "/source_af0f2392beba09b8105572b0", "此预设缺少连接地址或可用凭据，请到模型设置中补齐。")
  if (connection.protocol === 'agnes' && !['agnes-image-2.1-flash', 'agnes-image-2.5-flash'].includes(connection.model)) return formatProjectCopyText(locale, "/source_936b3f8491e5305b6db9e826", "Agnes 请使用已适配的 Image 2.1 或 2.5 Flash。")
  return ''
}
// The registered chat paths end in /openai. Interactions is a sibling,
// not a child. Keep the selected origin and the explicit proxy choice.
function geminiImageBase(config: AIConfig): string {
  const base = config.baseUrl.replace(/\/+$/, '')
  const endpoint = AI_PROXY_ENDPOINTS.gemini!
  if (config.provider !== 'gemini') return base
  if (base === endpoint.direct) return base.replace(/\/openai$/, '')
  if (base === endpoint.proxy && hasLocalProviderProxy() && typeof location !== 'undefined') {
    return new URL(base.replace(/\/openai$/, ''), location.origin).href
  }
  return base
}

export function atlasImageConfig(connection: AtlasImageConnection, config: AIConfig, locale?: LangCode): AIConfig {
  const problem = atlasImageConnectionProblem(connection, config, locale)
  if (problem) throw Error(problem)
  // A protocol selection is explicit. Never infer another provider or send to another connection.
  return { ...config, provider: connection.protocol === 'agnes' ? 'agnes' : connection.protocol === 'gemini-interactions' ? 'gemini' : 'custom',
    baseUrl: connection.protocol === 'gemini-interactions' ? geminiImageBase(config) : normalizeOpenAIBaseUrl(config.baseUrl).baseUrl }
}
