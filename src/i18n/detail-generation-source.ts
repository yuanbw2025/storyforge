import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { formatMessage } from './message-contract.mjs'
import { LocalizedDomainError } from './domain-error'
import zh from './domains/detail-generation/zh-CN.json'
import en from './domains/detail-generation/en.json'
import fr from './domains/detail-generation/fr.json'
import de from './domains/detail-generation/de.json'
import it from './domains/detail-generation/it.json'
import es from './domains/detail-generation/es.json'

export const DETAIL_GENERATION_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type DetailGenerationMessagesV1 = Readonly<typeof zh>
export const detailGenerationTranslatorV1 = (locale: LangCode, messages: DetailGenerationMessagesV1 = DETAIL_GENERATION_CATALOGS[locale]) =>
  (key: keyof typeof zh, params?: MessageParams): string => formatMessage(locale, key, messages[key], params)

export class DetailGenerationChangedErrorV1 extends LocalizedDomainError {
  constructor() { super(zh.changed) }
  formatNative(locale: LangCode): string { return detailGenerationTranslatorV1(locale)('changed') }
}
