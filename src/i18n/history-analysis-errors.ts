import type { LangCode } from './catalog'
import { HISTORY_ANALYSIS_CATALOGS } from './history-analysis-catalogs'
import { formatMessage } from './message-contract.mjs'
import type { HistoryAnalysisProtocolErrorV1 } from '../lib/history/analysis-errors'

/** Passive projection of validated domain resources; heading identities follow
 * the parser contract, without matching a diagnostic's language or text. */
export function historyAnalysisProtocolFailureTextV1(locale: LangCode, error: HistoryAnalysisProtocolErrorV1): string {
  const catalog = HISTORY_ANALYSIS_CATALOGS[locale]
  return formatMessage(locale, error.key, catalog[error.key], error.headingKey === undefined ? undefined : { heading: catalog[error.headingKey] })
}
