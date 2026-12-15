import { WorkspaceSafetyError, translateWorkspaceSafety } from './workspace-safety'
import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage, translate } from './core'
import { LocalizedMessageError } from './message-error'
import { translateWorldGroupSafety, WorldGroupSafetyError } from './world-group-safety'
import { GENRE_OPTIONS, WORK_STATUS_LABELS, type WorkStatus } from '../lib/types/project'
import zh from './domains/work-info/zh-CN.json'
import en from './domains/work-info/en.json'
import fr from './domains/work-info/fr.json'
import de from './domains/work-info/de.json'
import it from './domains/work-info/it.json'
import es from './domains/work-info/es.json'

export const WORK_INFO_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type WorkInfoKey = keyof typeof zh
const source = zh as Record<string, unknown>
type WorkGenreGroup = typeof GENRE_OPTIONS[number]['group']
const groupKeys: Readonly<Record<WorkGenreGroup, Extract<WorkInfoKey, `group_${string}`>>> = {
  '玄幻': 'group_xuanhuan', '仙侠': 'group_xianxia', '武侠': 'group_wuxia', '科幻': 'group_kehuan', '奇幻': 'group_qihuan',
  '都市': 'group_dushi', '历史': 'group_lishi', '游戏': 'group_youxi', '轻小说': 'group_qingxiaoshuo', '其他': 'group_other',
}
export function assertWorkInfoSources(): void {
  const expected = new Set<string>()
  for (const option of GENRE_OPTIONS) {
    const key = `genre_${option.value}`
    expected.add(key)
    if (source[key] !== option.label || source[groupKeys[option.group]] !== option.group) throw new Error(`I18N_WORK_INFO_SOURCE_STALE:${key}`)
  }
  const groups = new Set(GENRE_OPTIONS.map(option => option.group))
  if (Object.keys(groupKeys).length !== groups.size || Object.keys(groupKeys).some(group => !groups.has(group as typeof GENRE_OPTIONS[number]['group']))) throw new Error('I18N_WORK_INFO_SOURCE_STALE:groups')
  for (const [status, label] of Object.entries(WORK_STATUS_LABELS)) {
    const key = `status_${status}`; expected.add(key)
    if (source[key] !== label) throw new Error(`I18N_WORK_INFO_SOURCE_STALE:${key}`)
  }
  for (const key of Object.keys(source).filter(key => /^(genre_|status_)/.test(key))) if (!expected.has(key)) throw new Error(`I18N_WORK_INFO_SOURCE_STALE:${key}`)
}
export function translateWorkInfo(locale: LangCode, key: WorkInfoKey, params?: MessageParams): string {
  return resolveCatalogMessage(WORK_INFO_CATALOGS, locale, key, params)
}
export function displayWorkInfo(locale: LangCode, key: WorkInfoKey, params?: MessageParams): string {
  return displayTranslation(locale, () => translateWorkInfo(locale, key, params), { strict: import.meta.env.DEV })
}
/** Original values, grouping identity and order remain canonical. Only explicit
 * owned display fields change; unknown authored IDs are never guessed. */
export function getWorkGenreOptions(locale: LangCode) {
  assertWorkInfoSources()
  return GENRE_OPTIONS.map(option => ({ ...option,
    label: displayWorkInfo(locale, `genre_${option.value}`), groupLabel: displayWorkInfo(locale, groupKeys[option.group]),
  }))
}
export function workStatusLabel(locale: LangCode, status: WorkStatus): string {
  assertWorkInfoSources()
  return Object.prototype.hasOwnProperty.call(WORK_STATUS_LABELS, status) ? displayWorkInfo(locale, `status_${status}`) : String(status)
}
/** Retain the stored timestamp and the original valid-date formatting. A bad
 * value is explicit localized display, never a replacement current date. */
export function formatWorkInfoDate(locale: LangCode, value: number): string {
  const date = new Date(value)
  return typeof value === 'number' && Number.isFinite(date.getTime()) ? date.toLocaleString(locale) : displayWorkInfo(locale, 'invalidDate')
}
export class WorkInfoError extends Error {
  constructor(readonly key: Extract<WorkInfoKey, `error${string}`>) { super(translateWorkInfo('zh-CN', key)) }
}
export interface WorkInfoFailure { cause: unknown; kind: 'save' | 'mode' | 'share' }
export function workInfoFailureText(locale: LangCode, failure: WorkInfoFailure): string {
  return displayTranslation(locale, () => {
    if (failure.cause instanceof WorkspaceSafetyError) return translateWorkspaceSafety(locale, failure.cause.key)
    if (failure.cause instanceof WorkInfoError) return translateWorkInfo(locale, failure.cause.key)
    if (failure.cause instanceof WorldGroupSafetyError) return translateWorldGroupSafety(locale, failure.cause.key, failure.cause.params)
    if (failure.cause instanceof LocalizedMessageError) return translate(locale, failure.cause.key, failure.cause.params)
    return translateWorkInfo(locale, failure.kind === 'mode' ? 'modeFailed' : failure.kind === 'share' ? 'shareFailed' : 'saveFailed')
  }, { strict: import.meta.env.DEV })
}
export function workInfoOriginalDiagnostic(cause: unknown): string | undefined {
  if (cause === undefined || cause === null || cause instanceof WorkInfoError || cause instanceof WorldGroupSafetyError || cause instanceof WorkspaceSafetyError) return undefined
  if (cause instanceof LocalizedMessageError) return workInfoOriginalDiagnostic(cause.cause)
  return cause instanceof Error ? cause.message : String(cause)
}
