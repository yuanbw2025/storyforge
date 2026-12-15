import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import zh from './domains/comic-ui/zh-CN.json'
import en from './domains/comic-ui/en.json'
import fr from './domains/comic-ui/fr.json'
import de from './domains/comic-ui/de.json'
import it from './domains/comic-ui/it.json'
import es from './domains/comic-ui/es.json'

export const COMIC_UI_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type ComicUiKeyV1 = keyof typeof zh
export const comicUiTextV1 = (locale: LangCode, key: ComicUiKeyV1, params?: MessageParams): string => resolveCatalogMessage(COMIC_UI_MESSAGES, locale, key, params)
