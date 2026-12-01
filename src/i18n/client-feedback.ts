import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import zh from './domains/client-feedback/zh-CN.json'
import en from './domains/client-feedback/en.json'
import fr from './domains/client-feedback/fr.json'
import de from './domains/client-feedback/de.json'
import it from './domains/client-feedback/it.json'
import es from './domains/client-feedback/es.json'

export const CLIENT_FEEDBACK_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type ClientFeedbackKey = keyof typeof zh
export interface FeedbackNotice { key: ClientFeedbackKey; params?: MessageParams }
export function clientFeedbackText(locale: LangCode, key: ClientFeedbackKey, params?: MessageParams): string {
  return displayTranslation(locale, () => resolveCatalogMessage(CLIENT_FEEDBACK_MESSAGES, locale, key, params), { strict: import.meta.env.DEV })
}
/** Store semantic errors, so an in-flight request never freezes the display language. */
export class FeedbackError extends Error implements FeedbackNotice {
  constructor(public readonly key: ClientFeedbackKey, public readonly params?: MessageParams) {
    super(clientFeedbackText('zh-CN', key, params))
    this.name = 'FeedbackError'
  }
}
