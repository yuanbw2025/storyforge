import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage, translate } from './core'
import { LocalizedMessageError } from './message-error'
import { WorldGenerationError, translateWorldGeneration } from './world-generation'
import { WorldGroupSafetyError, translateWorldGroupSafety } from './world-group-safety'
import zh from './domains/world-group/zh-CN.json'
import en from './domains/world-group/en.json'
import fr from './domains/world-group/fr.json'
import de from './domains/world-group/de.json'
import it from './domains/world-group/it.json'
import es from './domains/world-group/es.json'

export const WORLD_GROUP_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type WorldGroupKey = keyof typeof zh
export function translateWorldGroup(locale: LangCode, key: WorldGroupKey, params?: MessageParams): string {
  return resolveCatalogMessage(WORLD_GROUP_CATALOGS, locale, key, params)
}
export function displayWorldGroup(locale: LangCode, key: WorldGroupKey, params?: MessageParams): string {
  return displayTranslation(locale, () => translateWorldGroup(locale, key, params), { strict: import.meta.env.DEV })
}
export const worldGroupTranslator = (locale: LangCode) => (key: WorldGroupKey, params?: MessageParams): string => displayWorldGroup(locale, key, params)
/** Retain identity so existing notices and failures follow later UI changes. */
export type WorldGroupNoticeKey = 'suggestRecovery' | 'suggestUnknown' | 'selectionRequired' | 'expandRecovery' | 'expandUnknown' | 'unsavedBeforeExpand'
export type WorldGroupFallbackKey = 'operationFailed' | 'suggestFailed' | 'expandFailed' | 'saveFailed' | 'switchFailed'
export type WorldGroupIssue = { kind: 'notice'; key: WorldGroupNoticeKey }
  | { kind: 'failure'; cause: unknown; fallback: WorldGroupFallbackKey }
export const worldGroupNotice = (key: WorldGroupNoticeKey): WorldGroupIssue => ({ kind: 'notice', key })
export const worldGroupFailure = (cause: unknown, fallback: WorldGroupFallbackKey): WorldGroupIssue => ({ kind: 'failure', cause, fallback })
export class WorldGroupUiError extends Error {
  readonly params: MessageParams | undefined
  constructor(readonly key: Extract<WorldGroupKey, `error${string}`>, params?: MessageParams) {
    super(translateWorldGroup('zh-CN', key, params))
    this.params = params === undefined ? undefined : Object.freeze({ ...params })
  }
}
const AUTHOR_FIELD_KEYS = {
  name: 'worldName', description: 'worldDescription', type: 'worldType', icon: 'icon', color: 'color', order: 'order',
  entryCondition: 'entryCondition', exitCondition: 'exitCondition', plannedChapterCount: 'plannedChapterCount', powerRestriction: 'powerRestriction', takeawayRules: 'takeawayRules',
} satisfies Record<string, WorldGroupKey>
export function worldGroupIssueText(locale: LangCode, issue: WorldGroupIssue): string {
  return displayTranslation(locale, () => {
    if (issue.kind === 'notice') return translateWorldGroup(locale, issue.key)
    const cause = issue.cause
    if (cause instanceof WorldGenerationError) return translateWorldGeneration(locale, cause.key, cause.params)
    if (cause instanceof WorldGroupSafetyError) {
      const field = cause.params?.field
      const key = typeof field === 'string' && Object.prototype.hasOwnProperty.call(AUTHOR_FIELD_KEYS, field) ? AUTHOR_FIELD_KEYS[field as keyof typeof AUTHOR_FIELD_KEYS] : undefined
      const params = locale !== 'zh-CN' && cause.key === 'errorFieldText' && key ? { ...cause.params, field: translateWorldGroup(locale, key) } : cause.params
      return translateWorldGroupSafety(locale, cause.key, params)
    }
    if (cause instanceof WorldGroupUiError) return translateWorldGroup(locale, cause.key, cause.params)
    if (cause instanceof LocalizedMessageError) return translate(locale, cause.key, cause.params)
    return translateWorldGroup(locale, issue.fallback)
  }, { strict: import.meta.env.DEV })
}
export function worldGroupOriginalDiagnostic(issue: WorldGroupIssue): string | undefined {
  if (issue.kind === 'notice') return undefined
  const original = (cause: unknown): string | undefined => {
    if (cause instanceof WorldGenerationError) return cause.originalDiagnostic
    if (cause instanceof WorldGroupSafetyError || cause instanceof WorldGroupUiError || cause === undefined || cause === null) return undefined
    if (cause instanceof LocalizedMessageError) return original(cause.cause)
    return cause instanceof Error ? cause.message : String(cause)
  }
  return original(issue.cause)
}
