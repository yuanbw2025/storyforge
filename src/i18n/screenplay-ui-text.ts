import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import zh from './domains/screenplay-ui/zh-CN.json'
import en from './domains/screenplay-ui/en.json'
import fr from './domains/screenplay-ui/fr.json'
import de from './domains/screenplay-ui/de.json'
import it from './domains/screenplay-ui/it.json'
import es from './domains/screenplay-ui/es.json'

export const SCREENPLAY_UI_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type ScreenplayUiKeyV1 = keyof typeof zh
export const screenplayUiTextV1 = (locale: LangCode, key: ScreenplayUiKeyV1, params?: MessageParams): string => resolveCatalogMessage(SCREENPLAY_UI_MESSAGES, locale, key, params)
