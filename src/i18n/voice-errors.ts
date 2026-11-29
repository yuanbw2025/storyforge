import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { LocalizedDomainError } from './domain-error'
import { displayTranslation, resolveCatalogMessage } from './core'
import zh from './domains/voice-errors/zh-CN.json'
import en from './domains/voice-errors/en.json'
import fr from './domains/voice-errors/fr.json'
import de from './domains/voice-errors/de.json'
import it from './domains/voice-errors/it.json'
import es from './domains/voice-errors/es.json'

export const VOICE_ERROR_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type VoiceErrorKindV1 = keyof typeof zh
export function displayVoiceError(locale: LangCode, kind: VoiceErrorKindV1, params?: MessageParams): string {
  return displayTranslation(locale, () => resolveCatalogMessage(VOICE_ERROR_CATALOGS, locale, kind, params), { strict: import.meta.env.DEV })
}
export class VoiceErrorV1 extends LocalizedDomainError {
  declare readonly kind: VoiceErrorKindV1
  declare readonly params: MessageParams
  constructor(kind: VoiceErrorKindV1, params: MessageParams = {}, diagnostic?: unknown) {
    super(resolveCatalogMessage(VOICE_ERROR_CATALOGS, 'zh-CN', kind, params), diagnostic)
    Object.defineProperties(this, { kind: { value: kind }, params: { value: Object.freeze({ ...params }) } })
  }
  formatNative(locale: LangCode): string { return displayVoiceError(locale, this.kind, this.params) }
}

/** Only browser error classes/names are classified. Identical text in an
 * unrelated error never becomes a product-owned message. */
export function voiceFailureCauseV1(cause: unknown): unknown {
  if (cause instanceof VoiceErrorV1) return cause
  if (cause instanceof TypeError) return new VoiceErrorV1('connection', {}, cause)
  if (cause instanceof DOMException) {
    const kinds: Readonly<Record<string, VoiceErrorKindV1>> = { NotAllowedError: 'permission', NotFoundError: 'deviceMissing', NotReadableError: 'deviceBusy', OverconstrainedError: 'deviceUnavailable' }
    const kind = Object.prototype.hasOwnProperty.call(kinds, cause.name) ? kinds[cause.name] : undefined
    if (kind) return new VoiceErrorV1(kind, {}, cause)
  }
  return cause
}
export function voiceFailureTextV1(locale: LangCode, cause: unknown): string {
  const failure = voiceFailureCauseV1(cause)
  return failure instanceof VoiceErrorV1 ? failure.formatNative(locale) : displayVoiceError(locale, 'failed')
}
