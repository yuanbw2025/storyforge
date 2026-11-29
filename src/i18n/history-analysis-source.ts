import { formatMessage } from './message-contract.mjs'
import type { MessageParams } from './types'
import source from './domains/history-analysis/zh-CN.json'
import type { HistoricalEra } from '../lib/types/history'

export type HistoryAnalysisKey = keyof typeof source
export type HistoryAnalysisTranslator = (key: HistoryAnalysisKey, params?: MessageParams) => string
export const translateHistoryAnalysisSource: HistoryAnalysisTranslator = (key, params) => formatMessage('zh-CN', key, source[key], params)

/** Display identities only; the history types remain the canonical enum registry. */
export const HISTORY_ANALYSIS_ERA_KEYS: Record<HistoricalEra, HistoryAnalysisKey> = {
  'pre-qin': 'era_pre_qin', 'qin-han': 'era_qin_han', 'wei-jin': 'era_wei_jin',
  'sui-tang': 'era_sui_tang', 'song-yuan': 'era_song_yuan', 'ming-qing': 'era_ming_qing',
  republic: 'era_republic', modern: 'era_modern', 'ancient-global': 'era_ancient_global',
  'medieval-global': 'era_medieval_global', 'renaissance-global': 'era_renaissance_global',
  'industrial-global': 'era_industrial_global', 'world-wars-global': 'era_world_wars_global',
  'cold-war-global': 'era_cold_war_global', custom: 'era_custom',
}
export function historyAnalysisEra(value: string, t: HistoryAnalysisTranslator): string {
  const key = Object.prototype.hasOwnProperty.call(HISTORY_ANALYSIS_ERA_KEYS, value) ? HISTORY_ANALYSIS_ERA_KEYS[value as HistoricalEra] : undefined
  return key ? t(key) : value
}
export function historyAnalysisCategory(value: string, t: HistoryAnalysisTranslator): string {
  const key = `category_${value}`
  return Object.prototype.hasOwnProperty.call(source, key) ? t(key as HistoryAnalysisKey) : value
}
/** Request numbers remain ungrouped protocol values, separate from UI formatting. */
export function historyAnalysisYear(year: number | null, t: HistoryAnalysisTranslator): string {
  return year === null || !Number.isFinite(year) ? t('yearMissing') : year === 0 ? t('yearOrigin') : t(year < 0 ? 'yearBCE' : 'yearCE', { year: String(Math.abs(year)) })
}
