import type { LangCode } from './catalog'
import { historyAnalysisTranslator } from './history-analysis'
import { LocalizedMessageError } from './message-error'
import type { HistoryAnalysisProtocolErrorV1 } from '../lib/history/analysis-errors'

/** Passive projection of validated domain resources; heading identities follow
 * the parser contract, without matching a diagnostic's language or text. */
export function historyAnalysisProtocolFailureTextV1(locale: LangCode, error: HistoryAnalysisProtocolErrorV1): string {
  // Keep the authoring UI available even if the optional analysis resources fail to load.
  try {
    const t = historyAnalysisTranslator(locale)
    return t(error.key, error.headingKey === undefined ? undefined : { heading: t(error.headingKey) })
  } catch (cause) {
    if (cause instanceof LocalizedMessageError && cause.key === 'common.unavailable') return cause.message
    throw cause
  }
}
