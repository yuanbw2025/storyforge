import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import zh from './domains/comic-image/zh-CN.json'
import en from './domains/comic-image/en.json'
import fr from './domains/comic-image/fr.json'
import de from './domains/comic-image/de.json'
import it from './domains/comic-image/it.json'
import es from './domains/comic-image/es.json'

export const COMIC_IMAGE_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type ComicImageKeyV1 = keyof typeof zh
export const comicImageTextV1 = (locale: LangCode, key: ComicImageKeyV1, params?: MessageParams): string =>
  resolveCatalogMessage(COMIC_IMAGE_MESSAGES, locale, key, params)
