import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import zhCN from './domains/prompt-library/zh-CN.json'
import en from './domains/prompt-library/en.json'
import fr from './domains/prompt-library/fr.json'
import de from './domains/prompt-library/de.json'
import it from './domains/prompt-library/it.json'
import es from './domains/prompt-library/es.json'

/** Route-owned dictionaries share the core format contract and switch together. */
export const PROMPT_UI_CATALOGS = { 'zh-CN': zhCN, en, fr, de, it, es }
export type PromptUiKey = keyof typeof zhCN
export function translatePromptUi(locale: LangCode, key: PromptUiKey, params?: MessageParams): string {
  return resolveCatalogMessage(PROMPT_UI_CATALOGS, locale, key, params)
}
export function displayPromptUi(locale: LangCode, key: PromptUiKey, params?: MessageParams): string {
  return displayTranslation(locale, () => translatePromptUi(locale, key, params), { strict: import.meta.env.DEV })
}
