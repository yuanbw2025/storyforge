import type { LangCode } from './catalog'
import { displayLocalSave, type LocalSaveKey } from './local-save'
import { AuthorSaveGuardErrorV1, PendingEditFlushErrorV1, type AuthorSaveGuardKindV1 } from '../lib/authoring/save-errors'
import { MarkdownDraftError, markdownLabelText, displayMarkdown } from './markdown'
import { LocalizedMessageError } from './message-error'
import { displayTranslation, translate } from './core'
import { HistoryGuardErrorV1 } from '../lib/history/guard-errors'
import { LocalizedDomainError } from './domain-error'
import { HistoryAnalysisProtocolErrorV1 } from '../lib/history/analysis-errors'
import { historyAnalysisProtocolFailureTextV1 } from './history-analysis-errors'
import { historyGuardFailureText } from './history-errors'
import { OutlineRulesGuardErrorV1 } from '../lib/authoring/outline-rules-errors'
import { outlineRulesGuardFailureTextV1 } from './outline-rules-errors'
import { isOutlineRulesCopilotFailureV1, outlineRulesCopilotFailureTextV1, outlineRulesCopilotOriginalDiagnosticV1 } from './outline-rules-copilot-errors'

const GUARD_KEYS: Record<AuthorSaveGuardKindV1, LocalSaveKey> = {
  emptyKey: 'guardEmptyKey', invalidReceipt: 'guardInvalidReceipt', stillSaving: 'guardStillSaving',
  changedReceipt: 'guardChangedReceipt', productionReset: 'guardProductionReset',
  candidateComposing: 'candidateComposing', candidateUnsaved: 'candidateUnsaved',
  historyEventNotReady: 'historyEventNotReady', historyKeywordNotReady: 'historyKeywordNotReady', invalidHistoricalYear: 'invalidHistoricalYear',
  inlineUnreadable: 'inlineUnreadable', inlineComposing: 'inlineComposing',
  inlineMissingWitness: 'inlineMissingWitness', inlineMismatchedWitness: 'inlineMismatchedWitness',
}
export interface AuthorSaveFailure { cause: unknown }
export function isKnownAuthorSaveFailure(cause: unknown): boolean {
  return isOutlineRulesCopilotFailureV1(cause) || cause instanceof AuthorSaveGuardErrorV1 || cause instanceof PendingEditFlushErrorV1
    || cause instanceof MarkdownDraftError || cause instanceof LocalizedMessageError || cause instanceof HistoryGuardErrorV1 || cause instanceof HistoryAnalysisProtocolErrorV1 || cause instanceof LocalizedDomainError || cause instanceof OutlineRulesGuardErrorV1
}
/** Error identity is retained until render. Changing the UI language neither
 * retries a write nor guesses an error kind from a persisted diagnostic. */
export function authorSaveFailureText(locale: LangCode, cause: unknown, fallback: 'failedHelp' | 'saveIncomplete' = 'failedHelp'): string {
  if (isOutlineRulesCopilotFailureV1(cause)) return outlineRulesCopilotFailureTextV1(locale, cause)
  if (cause instanceof OutlineRulesGuardErrorV1) return outlineRulesGuardFailureTextV1(locale, cause)
  if (cause instanceof LocalizedDomainError) return displayTranslation(locale, () => cause.formatNative(locale), { strict: import.meta.env.DEV })
  if (cause instanceof HistoryAnalysisProtocolErrorV1) return historyAnalysisProtocolFailureTextV1(locale, cause)
  if (cause instanceof HistoryGuardErrorV1) return historyGuardFailureText(locale, cause)
  if (cause instanceof AuthorSaveGuardErrorV1) return displayLocalSave(locale, GUARD_KEYS[cause.kind])
  if (cause instanceof PendingEditFlushErrorV1) return displayLocalSave(locale, 'saveBarrierFailed', {
    reasons: cause.failures.map(failure => authorSaveFailureText(locale, failure, fallback)).join(displayLocalSave(locale, 'saveReasonSeparator')),
  })
  if (cause instanceof MarkdownDraftError) return displayMarkdown(locale, 'errorComposing', { label: markdownLabelText(locale, cause.label) })
  if (cause instanceof LocalizedMessageError) return displayTranslation(locale, () => translate(locale, cause.key, cause.params), { strict: import.meta.env.DEV })
  return displayLocalSave(locale, fallback)
}
export function authorSaveOriginalDiagnostic(cause: unknown): string | undefined {
  if (isOutlineRulesCopilotFailureV1(cause)) return outlineRulesCopilotOriginalDiagnosticV1(cause)
  if (cause instanceof LocalizedDomainError) return authorSaveOriginalDiagnostic(cause.diagnostic)
  if (cause === undefined || cause === null || cause instanceof MarkdownDraftError || cause instanceof HistoryGuardErrorV1 || cause instanceof HistoryAnalysisProtocolErrorV1 || cause instanceof OutlineRulesGuardErrorV1) return undefined
  if (cause instanceof AuthorSaveGuardErrorV1) return authorSaveOriginalDiagnostic(cause.diagnostic)
  if (cause instanceof LocalizedMessageError) return authorSaveOriginalDiagnostic(cause.cause)
  if (cause instanceof PendingEditFlushErrorV1) {
    const entries = cause.failures.map(authorSaveOriginalDiagnostic).filter((value): value is string => value !== undefined)
    return entries.length ? entries.join('\n') : undefined
  }
  return cause instanceof Error ? cause.message : String(cause)
}
