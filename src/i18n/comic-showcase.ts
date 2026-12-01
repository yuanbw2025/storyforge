import type { LangCode } from './catalog'
import { resolveCatalogMessage } from './core'
import zh from './domains/comic-showcase/zh-CN.json'
import en from './domains/comic-showcase/en.json'
import fr from './domains/comic-showcase/fr.json'
import de from './domains/comic-showcase/de.json'
import it from './domains/comic-showcase/it.json'
import es from './domains/comic-showcase/es.json'

export const COMIC_SHOWCASE_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type ComicShowcaseKeyV1 = keyof typeof zh
export const comicShowcaseTextV1 = (locale: LangCode, key: ComicShowcaseKeyV1): string =>
  resolveCatalogMessage(COMIC_SHOWCASE_MESSAGES, locale, key)
