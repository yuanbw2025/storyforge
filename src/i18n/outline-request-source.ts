import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { formatMessage } from './message-contract.mjs'
import { LocalizedDomainError } from './domain-error'
import zh from './domains/outline-request/zh-CN.json'
import en from './domains/outline-request/en.json'
import fr from './domains/outline-request/fr.json'
import de from './domains/outline-request/de.json'
import it from './domains/outline-request/it.json'
import es from './domains/outline-request/es.json'

export const OUTLINE_REQUEST_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type OutlineRequestMessagesV1 = Readonly<typeof zh>
export const outlineRequestTranslatorV1 = (locale: LangCode, messages: OutlineRequestMessagesV1 = OUTLINE_REQUEST_CATALOGS[locale]) =>
  (key: keyof typeof zh, params?: MessageParams): string => formatMessage(locale, key, messages[key], params)

export class OutlineRequestChangedErrorV1 extends LocalizedDomainError {
  constructor() { super(zh.changed) }
  formatNative(locale: LangCode): string { return outlineRequestTranslatorV1(locale)('changed') }
}
