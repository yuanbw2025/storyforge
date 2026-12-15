import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import zh from './domains/inline-editor/zh-CN.json'
import en from './domains/inline-editor/en.json'
import fr from './domains/inline-editor/fr.json'
import de from './domains/inline-editor/de.json'
import it from './domains/inline-editor/it.json'
import es from './domains/inline-editor/es.json'

export const INLINE_EDITOR_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type InlineEditorKey = keyof typeof zh
export function displayInlineEditor(locale: LangCode, key: InlineEditorKey, params?: MessageParams): string {
  return displayTranslation(locale, () => resolveCatalogMessage(INLINE_EDITOR_CATALOGS, locale, key, params), { strict: import.meta.env.DEV })
}
