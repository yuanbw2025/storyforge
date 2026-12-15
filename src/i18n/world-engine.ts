import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage, translate } from './core'
import { LocalizedMessageError } from './message-error'
import { ProjectCopyError } from './project-copy-value'
import { WorkspaceSafetyError, translateWorkspaceSafety } from './workspace-safety'
import { WorldGroupSafetyError, translateWorldGroupSafety } from './world-group-safety'
import { WorkInfoError, translateWorkInfo } from './work-info'
import zh from './domains/world-engine/zh-CN.json'
import en from './domains/world-engine/en.json'
import fr from './domains/world-engine/fr.json'
import de from './domains/world-engine/de.json'
import it from './domains/world-engine/it.json'
import es from './domains/world-engine/es.json'

export const WORLD_ENGINE_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type WorldEngineKey = keyof typeof zh
export function translateWorldEngine(locale: LangCode, key: WorldEngineKey, params?: MessageParams): string {
  return resolveCatalogMessage(WORLD_ENGINE_CATALOGS, locale, key, params)
}
export function displayWorldEngine(locale: LangCode, key: WorldEngineKey, params?: MessageParams): string {
  return displayTranslation(locale, () => translateWorldEngine(locale, key, params), { strict: import.meta.env.DEV })
}
export const worldEngineTranslator = (locale: LangCode) => (key: WorldEngineKey, params?: MessageParams) => displayWorldEngine(locale, key, params)
export interface WorldEngineFailure { cause: unknown; fallback: 'operationFailed' | 'loadFailed' | 'switchFailed' | 'createFailed' | 'deleteFailed' }
export function worldEngineFailureText(locale: LangCode, { cause, fallback }: WorldEngineFailure): string {
  return displayTranslation(locale, () => {
    if (cause instanceof ProjectCopyError) return cause.formatNative(locale)
    if (cause instanceof WorkspaceSafetyError) return translateWorkspaceSafety(locale, cause.key)
    if (cause instanceof WorldGroupSafetyError) return translateWorldGroupSafety(locale, cause.key, cause.params)
    if (cause instanceof WorkInfoError) return translateWorkInfo(locale, cause.key)
    if (cause instanceof LocalizedMessageError) return translate(locale, cause.key, cause.params)
    return translateWorldEngine(locale, fallback)
  }, { strict: import.meta.env.DEV })
}
export function worldEngineOriginalDiagnostic(cause: unknown): string | undefined {
  if (cause === undefined || cause === null || cause instanceof ProjectCopyError || cause instanceof WorkspaceSafetyError || cause instanceof WorldGroupSafetyError || cause instanceof WorkInfoError) return undefined
  if (cause instanceof LocalizedMessageError) return worldEngineOriginalDiagnostic(cause.cause)
  return cause instanceof Error ? cause.message : String(cause)
}
export function formatWorldEngineDate(locale: LangCode, timestamp: number): string {
  const date = new Date(timestamp)
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString(locale) : displayWorldEngine(locale, 'invalidDate')
}
