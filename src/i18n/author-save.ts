import type { LangCode } from './catalog'
import { displayLocalSave, type LocalSaveKey } from './local-save'
import { AuthorSaveGuardErrorV1, PendingEditFlushErrorV1, type AuthorSaveGuardKindV1 } from '../lib/authoring/save-errors'
import { MarkdownDraftError, markdownLabelText, displayMarkdown } from './markdown'
import { LocalizedMessageError } from './message-error'
import { displayTranslation, translate } from './core'

const GUARD_KEYS: Record<AuthorSaveGuardKindV1, LocalSaveKey> = {
  emptyKey: 'guardEmptyKey', invalidReceipt: 'guardInvalidReceipt', stillSaving: 'guardStillSaving',
  changedReceipt: 'guardChangedReceipt', productionReset: 'guardProductionReset',
  candidateComposing: 'candidateComposing', candidateUnsaved: 'candidateUnsaved',
}
/** Error identity is retained until render. Changing the UI language neither
 * retries a write nor guesses an error kind from a persisted diagnostic. */
export function authorSaveFailureText(locale: LangCode, cause: unknown): string {
  if (cause instanceof AuthorSaveGuardErrorV1) return displayLocalSave(locale, GUARD_KEYS[cause.kind])
  if (cause instanceof PendingEditFlushErrorV1) return displayLocalSave(locale, 'saveBarrierFailed', {
    reasons: cause.failures.map(failure => authorSaveFailureText(locale, failure)).join(displayLocalSave(locale, 'saveReasonSeparator')),
  })
  if (cause instanceof MarkdownDraftError) return displayMarkdown(locale, 'errorComposing', { label: markdownLabelText(locale, cause.label) })
  if (cause instanceof LocalizedMessageError) return displayTranslation(locale, () => translate(locale, cause.key, cause.params), { strict: import.meta.env.DEV })
  return displayLocalSave(locale, 'failedHelp')
}
export function authorSaveOriginalDiagnostic(cause: unknown): string | undefined {
  if (cause === undefined || cause === null || cause instanceof MarkdownDraftError) return undefined
  if (cause instanceof AuthorSaveGuardErrorV1) return authorSaveOriginalDiagnostic(cause.diagnostic)
  if (cause instanceof LocalizedMessageError) return authorSaveOriginalDiagnostic(cause.cause)
  if (cause instanceof PendingEditFlushErrorV1) {
    const entries = cause.failures.map(authorSaveOriginalDiagnostic).filter((value): value is string => value !== undefined)
    return entries.length ? entries.join('\n') : undefined
  }
  return cause instanceof Error ? cause.message : String(cause)
}
