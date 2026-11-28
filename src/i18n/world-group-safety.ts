import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import zh from './domains/world-group-safety/zh-CN.json'
import en from './domains/world-group-safety/en.json'
import fr from './domains/world-group-safety/fr.json'
import de from './domains/world-group-safety/de.json'
import it from './domains/world-group-safety/it.json'
import es from './domains/world-group-safety/es.json'

export const WORLD_GROUP_SAFETY_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type WorldGroupSafetyKey = keyof typeof zh
export function translateWorldGroupSafety(locale: LangCode, key: WorldGroupSafetyKey, params?: MessageParams): string {
  return resolveCatalogMessage(WORLD_GROUP_SAFETY_CATALOGS, locale, key, params)
}
export function displayWorldGroupSafety(locale: LangCode, key: WorldGroupSafetyKey, params?: MessageParams): string {
  return displayTranslation(locale, () => translateWorldGroupSafety(locale, key, params), { strict: import.meta.env.DEV })
}
/** A finite owned refusal, without inferring identity from an arbitrary message. */
export class WorldGroupSafetyError extends Error {
  readonly params: MessageParams | undefined
  constructor(readonly key: Extract<WorldGroupSafetyKey, `error${string}`>, params?: MessageParams) {
    super(translateWorldGroupSafety('zh-CN', key, params))
    this.params = params === undefined ? undefined : Object.freeze({ ...params })
  }
}
