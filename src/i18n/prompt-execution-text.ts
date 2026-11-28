import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import zh from './domains/prompt-execution/zh-CN.json'
import en from './domains/prompt-execution/en.json'
import fr from './domains/prompt-execution/fr.json'
import de from './domains/prompt-execution/de.json'
import it from './domains/prompt-execution/it.json'
import es from './domains/prompt-execution/es.json'

export const PROMPT_EXECUTION_TEXT_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type PromptExecutionTextKey = keyof typeof zh

/** Model-bound text fails closed; callers pass their frozen instruction locale. */
export function translatePromptExecutionText(locale: LangCode, key: PromptExecutionTextKey, params?: MessageParams): string {
  return resolveCatalogMessage(PROMPT_EXECUTION_TEXT_CATALOGS, locale, key, params)
}
