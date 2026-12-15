import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import zh from './domains/motion-ui/zh-CN.json'
import en from './domains/motion-ui/en.json'
import fr from './domains/motion-ui/fr.json'
import de from './domains/motion-ui/de.json'
import it from './domains/motion-ui/it.json'
import es from './domains/motion-ui/es.json'

export const MOTION_UI_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type MotionUiKeyV1 = keyof typeof zh
export const motionUiTextV1 = (locale: LangCode, key: MotionUiKeyV1, params?: MessageParams): string => resolveCatalogMessage(MOTION_UI_MESSAGES, locale, key, params)
