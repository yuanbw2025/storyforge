import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { formatMessage } from './message-contract.mjs'
import { LocalizedDomainError } from './domain-error'
import zh from './domains/chapter-memory/zh-CN.json'
import en from './domains/chapter-memory/en.json'
import fr from './domains/chapter-memory/fr.json'
import de from './domains/chapter-memory/de.json'
import it from './domains/chapter-memory/it.json'
import es from './domains/chapter-memory/es.json'

export const CHAPTER_MEMORY_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type ChapterMemoryMessagesV1 = Readonly<typeof zh>
export function chapterMemoryTextV1(locale: LangCode, key: keyof typeof zh, params?: MessageParams, messages: ChapterMemoryMessagesV1 = CHAPTER_MEMORY_CATALOGS[locale]): string {
  return formatMessage(locale, key, messages[key], params)
}
export class ChapterMemoryInstructionChangedErrorV1 extends LocalizedDomainError {
  constructor() { super(zh.changed) }
  formatNative(locale: LangCode): string { return chapterMemoryTextV1(locale, 'changed') }
}
