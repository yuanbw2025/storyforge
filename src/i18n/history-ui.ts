import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import { formatDate, formatNumber } from './format'
import { HISTORICAL_ERA_LABELS, KEYWORD_CATEGORY_LABELS, type HistoricalEra, type HistoricalKeywordCategory } from '../lib/types/history'
import type { HistoryTextRequestV1 } from '../lib/agent/history-text-copilot'
import type { HistoryKeywordContentFieldV1 } from '../lib/history/keyword-content'
import type { HistoryEventEditableFieldV1 } from '../lib/history/event-creation-contract'
import zh from './domains/history-ui/zh-CN.json'
import en from './domains/history-ui/en.json'
import fr from './domains/history-ui/fr.json'
import de from './domains/history-ui/de.json'
import it from './domains/history-ui/it.json'
import es from './domains/history-ui/es.json'

export const HISTORY_UI_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type HistoryUIKey = keyof typeof zh
export function displayHistoryUI(locale: LangCode, key: HistoryUIKey, params?: MessageParams): string {
  return displayTranslation(locale, () => resolveCatalogMessage(HISTORY_UI_CATALOGS, locale, key, params), { strict: import.meta.env.DEV })
}
export const historyUITranslator = (locale: LangCode) => (key: HistoryUIKey, params?: MessageParams) => displayHistoryUI(locale, key, params)
const ERA_KEYS: Record<HistoricalEra, HistoryUIKey> = {
  'pre-qin': 'era_pre_qin', 'qin-han': 'era_qin_han', 'wei-jin': 'era_wei_jin',
  'sui-tang': 'era_sui_tang', 'song-yuan': 'era_song_yuan', 'ming-qing': 'era_ming_qing',
  republic: 'era_republic', modern: 'era_modern', 'ancient-global': 'era_ancient_global',
  'medieval-global': 'era_medieval_global', 'renaissance-global': 'era_renaissance_global',
  'industrial-global': 'era_industrial_global', 'world-wars-global': 'era_world_wars_global',
  'cold-war-global': 'era_cold_war_global', custom: 'era_custom',
}

/** These are presentation checks, never an enum migration or permission list.
 * Heavy history AI/storage modules above are imported only as types. */
export function assertHistoryUIEnumSources(): void {
  const eraKeys = Object.keys(zh).filter(key => key.startsWith('era_')), categoryKeys = Object.keys(zh).filter(key => key.startsWith('category_'))
  if (eraKeys.length !== Object.keys(HISTORICAL_ERA_LABELS).length || categoryKeys.length !== Object.keys(KEYWORD_CATEGORY_LABELS).length
    || Object.entries(HISTORICAL_ERA_LABELS).some(([key, label]) => zh[ERA_KEYS[key as HistoricalEra]] !== label)
    || Object.entries(KEYWORD_CATEGORY_LABELS).some(([key, label]) => zh[`category_${key as HistoricalKeywordCategory}`] !== label)) throw new Error('I18N_HISTORY_UI_ENUM_SOURCE_STALE')
}
export function historyEraOptions(locale: LangCode): Array<[HistoricalEra, string]> {
  assertHistoryUIEnumSources()
  return (Object.keys(HISTORICAL_ERA_LABELS) as HistoricalEra[]).map(key => [key, displayHistoryUI(locale, ERA_KEYS[key])])
}
export function historyCategoryOptions(locale: LangCode): Array<[HistoricalKeywordCategory, string]> {
  assertHistoryUIEnumSources()
  return (Object.keys(KEYWORD_CATEGORY_LABELS) as HistoricalKeywordCategory[]).map(key => [key, displayHistoryUI(locale, `category_${key}`)])
}
export function historyEraLabel(locale: LangCode, value: string): string {
  return historyEraOptions(locale).find(([key]) => key === value)?.[1] ?? value
}
export function historyCategoryLabel(locale: LangCode, value: string): string {
  return historyCategoryOptions(locale).find(([key]) => key === value)?.[1] ?? value
}
export function historyTextLabel(locale: LangCode, field: HistoryTextRequestV1['field']): string {
  return displayHistoryUI(locale, `text_${field}`)
}
export function historyContentFieldLabel(locale: LangCode, field: HistoryKeywordContentFieldV1): string {
  return displayHistoryUI(locale, `contentField_${field}`)
}
export function historyEventFieldLabel(locale: LangCode, field: HistoryEventEditableFieldV1): string {
  return displayHistoryUI(locale, `eventField_${field}`)
}
/** Recognize only exact labels from the active edit's captured display language
 * and the current datalist language. Unknown/freeform author text is literal. */
export function historyEraInputValue(locale: LangCode, text: string, capturedLocale: LangCode): string {
  return historyEraOptions(capturedLocale).find(([, label]) => label === text)?.[0]
    ?? historyEraOptions(locale).find(([, label]) => label === text)?.[0] ?? text
}
/** UI locale only; stored epoch values and ordering are unchanged. */
export function historyDisplayTime(locale: LangCode, timestamp: number): string {
  if (!Number.isFinite(timestamp) || !Number.isFinite(new Date(timestamp).getTime())) return displayHistoryUI(locale, 'unknownTime')
  return formatDate(locale, timestamp, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' })
}
/** Numeric chronology is unchanged. This projects its existing year semantics
 * for UI only; original AI packets still use the legacy year formatter. */
export function historyYearLabel(locale: LangCode, year: number | null): string {
  if (year === null || !Number.isFinite(year)) return displayHistoryUI(locale, 'yearNotSpecified')
  if (year === 0) return displayHistoryUI(locale, 'yearOrigin')
  return displayHistoryUI(locale, year > 0 ? 'yearCE' : 'yearBCE', { year: formatNumber(locale, Math.abs(year), { useGrouping: false, maximumSignificantDigits: 21 }) })
}
