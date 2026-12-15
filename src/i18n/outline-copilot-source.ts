import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { formatMessage } from './message-contract.mjs'
import { LocalizedDomainError } from './domain-error'
import zh from './domains/outline-copilot/zh-CN.json'
import en from './domains/outline-copilot/en.json'
import fr from './domains/outline-copilot/fr.json'
import de from './domains/outline-copilot/de.json'
import it from './domains/outline-copilot/it.json'
import es from './domains/outline-copilot/es.json'

export const OUTLINE_COPILOT_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type OutlineCopilotMessagesV1 = Readonly<typeof zh>
export const outlineCopilotTranslatorV1 = (locale: LangCode, messages: OutlineCopilotMessagesV1 = OUTLINE_COPILOT_CATALOGS[locale]) =>
  (key: keyof typeof zh, params?: MessageParams): string => formatMessage(locale, key, messages[key], params)

export class OutlineCopilotTargetErrorV1 extends LocalizedDomainError {
  constructor(readonly key: 'targetMissingTitle' | 'targetAmbiguous' | 'targetMissingOrdinal' | 'targetMismatch' | 'targetNoVolumes' | 'workRequired', readonly params?: MessageParams) {
    super(outlineCopilotTranslatorV1('zh-CN')(key, params))
  }
  formatNative(locale: LangCode): string { return outlineCopilotTranslatorV1(locale)(this.key, this.params) }
}
