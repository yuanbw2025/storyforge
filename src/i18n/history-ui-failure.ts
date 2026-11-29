import type { LangCode } from './catalog'
import { displayHistoryUI, type HistoryUIKey } from './history-ui'
import { authorSaveFailureText, authorSaveOriginalDiagnostic, isKnownAuthorSaveFailure } from './author-save'
import { PendingEditFlushErrorV1 } from '../lib/authoring/save-errors'
import { HistoryUIGuardErrorV1, type HistoryUIGuardKindV1 } from '../lib/history/ui-errors'
import { displayLocalSave } from './local-save'

const GUARD_KEYS: Record<HistoryUIGuardKindV1, HistoryUIKey> = {
  contentInvalidTargets: 'errorContentInvalidTargets',
  agentScopeChanged: 'errorAgentScopeChanged', agentUnsavedTarget: 'errorAgentUnsavedTarget',
  eventOutsideScope: 'errorEventOutsideScope', draftComposingSave: 'errorDraftComposingSave',
  draftNotLoaded: 'errorDraftNotLoaded', draftComposingSwitch: 'errorDraftComposingSwitch',
  draftComposingAdd: 'errorDraftComposingAdd', draftComposingDelete: 'errorDraftComposingDelete',
  draftSaveFirst: 'errorDraftSaveFirst',
}

export type HistoryUIFailureKey = 'operationFailed' | 'candidateParseFailed' | 'agentRecoveryFailed' | 'agentGenerationFailed'
  | 'historyReadFailed' | 'chaptersReadFailed' | 'agentAdoptionFailed' | 'agentRejectionFailed' | 'agentRetryFailed' | 'agentAbandonFailed'
  | 'eventsReadFailed' | 'keywordsReadFailed'
export interface HistoryUIFailure { cause: unknown; fallback: HistoryUIFailureKey }
/** Keep real causes until render, rather than guessing types from old strings.
 * Unmigrated backend errors remain explicit original diagnostics. */
export function historyUIFailureText(locale: LangCode, failure: HistoryUIFailure): string {
  if (failure.cause instanceof HistoryUIGuardErrorV1) return displayHistoryUI(locale, GUARD_KEYS[failure.cause.kind])
  if (failure.cause instanceof PendingEditFlushErrorV1) return displayLocalSave(locale, 'saveBarrierFailed', {
    reasons: failure.cause.failures.map(cause => historyUIFailureText(locale, { cause, fallback: failure.fallback })).join(displayLocalSave(locale, 'saveReasonSeparator')),
  })
  return isKnownAuthorSaveFailure(failure.cause) ? authorSaveFailureText(locale, failure.cause) : displayHistoryUI(locale, failure.fallback)
}
export function historyUIOriginalDiagnostic(failure: HistoryUIFailure): string | undefined {
  if (failure.cause instanceof HistoryUIGuardErrorV1) return undefined
  if (failure.cause instanceof PendingEditFlushErrorV1) {
    const entries = failure.cause.failures.map(cause => historyUIOriginalDiagnostic({ cause, fallback: failure.fallback })).filter((entry): entry is string => entry !== undefined)
    return entries.length ? entries.join('\n') : undefined
  }
  return authorSaveOriginalDiagnostic(failure.cause)
}
