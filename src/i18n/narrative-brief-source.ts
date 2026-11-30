import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { formatMessage } from './message-contract.mjs'
import zh from './domains/narrative-brief/zh-CN.json'
import en from './domains/narrative-brief/en.json'
import fr from './domains/narrative-brief/fr.json'
import de from './domains/narrative-brief/de.json'
import it from './domains/narrative-brief/it.json'
import es from './domains/narrative-brief/es.json'

export const NARRATIVE_BRIEF_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type NarrativeBriefMessagesV1 = Readonly<typeof zh>
export const narrativeBriefTranslatorV1 = (locale: LangCode, messages: NarrativeBriefMessagesV1 = NARRATIVE_BRIEF_CATALOGS[locale]) =>
  (key: keyof typeof zh, params?: MessageParams): string => formatMessage(locale, key, messages[key], params)
