import { VoiceErrorV1 } from '../../i18n/voice-errors'
export { assertVoiceTransport } from '../agent/limited-ai-transport'

export interface VoiceService {
  baseUrl: string
  model: string
  apiKey: string
  voice: string
}
export interface CompanionPreferences {
  visible: boolean
  portrait: string
  inputMode: 'browser' | 'service'
  outputMode: 'browser' | 'service'
  inputDeviceId: string
  outputDeviceId: string
  browserVoice: string
  autoRead: boolean
  input: VoiceService
  output: VoiceService
}
export const DEFAULT_COMPANION: CompanionPreferences = {
  visible: true, portrait: '', inputMode: 'browser', outputMode: 'browser',
  inputDeviceId: '', outputDeviceId: '', browserVoice: '', autoRead: false,
  input: { baseUrl: '', model: '', apiKey: '', voice: '' },
  output: { baseUrl: '', model: '', apiKey: '', voice: '' },
}
export const VOICE_MAX_TEXT = 2000
export const VOICE_MAX_BYTES = 8 * 1024 * 1024
export const VOICE_MAX_RECORDING_MS = 60_000

export function voiceEndpoint(config: VoiceService, operation: 'transcriptions' | 'speech'): string {
  let url: URL
  try { url = new URL(config.baseUrl.trim()) } catch { throw new VoiceErrorV1("serviceAddressMissing") }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) || url.username || url.password || url.search || url.hash) {
    throw new VoiceErrorV1("serviceAddressInvalid")
  }
  if (!config.model.trim()) throw new VoiceErrorV1("modelMissing")
  if (operation === 'speech' && !config.voice.trim()) throw new VoiceErrorV1("serviceVoiceMissing")
  return url.href.replace(/\/+$/, '') + '/audio/' + operation
}

export function speechText(text: string): string {
  // B40：只做朗读前的文本清理，不再静默截断内容。单次请求的真实上限由实际
  // TTS/协议与调用方显式守卫（如 useChatVoice 的 VOICE_MAX_TEXT 明确报错）
  // 决定；静默 slice 会把长消息尾部悄悄丢掉。
  return text.replace(/```[\s\S]*?```/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#*_`>]/g, '').trim()
}
