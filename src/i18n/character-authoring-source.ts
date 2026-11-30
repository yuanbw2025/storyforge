import type { CharacterNarrativeStatus } from '../lib/types/character'
import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import zh from './domains/character-authoring/zh-CN.json'
import en from './domains/character-authoring/en.json'
import fr from './domains/character-authoring/fr.json'
import de from './domains/character-authoring/de.json'
import it from './domains/character-authoring/it.json'
import es from './domains/character-authoring/es.json'

export const CHARACTER_AUTHORING_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type CharacterAuthoringKey = keyof typeof zh
export const characterAuthoringTranslator = (locale: LangCode) => (key: CharacterAuthoringKey, params?: MessageParams) =>
  resolveCatalogMessage(CHARACTER_AUTHORING_CATALOGS, locale, key, params)
const STATUS_KEYS = { planned: 'status_planned', active: 'status_active', inactive: 'status_inactive', retired: 'status_retired', deceased: 'status_deceased' } as const
export function characterStatusLabel(locale: LangCode, status: CharacterNarrativeStatus): string {
  return characterAuthoringTranslator(locale)(STATUS_KEYS[status])
}
