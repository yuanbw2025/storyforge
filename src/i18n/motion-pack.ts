import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import zh from './domains/motion-pack/zh-CN.json'
import en from './domains/motion-pack/en.json'
import fr from './domains/motion-pack/fr.json'
import de from './domains/motion-pack/de.json'
import it from './domains/motion-pack/it.json'
import es from './domains/motion-pack/es.json'

export const MOTION_PACK_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type MotionPackKeyV1 = keyof typeof zh
export const motionPackTextV1 = (locale: LangCode, key: MotionPackKeyV1, params?: MessageParams): string => resolveCatalogMessage(MOTION_PACK_MESSAGES, locale, key, params)
