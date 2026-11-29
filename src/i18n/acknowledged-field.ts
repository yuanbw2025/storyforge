import type { LangCode } from './catalog'
import { LocalizedDomainError } from './domain-error'
import { displayLocalSave } from './local-save'

export type AcknowledgedFieldGuardKey = 'ackUnreadable' | 'ackComposing' | 'ackChangedRecord' | 'ackMissingReceipt' | 'ackFailed'
/** Same legacy messages; the registered author-save UI can render the exact
 * finite failure identity in the current language without rebinding a writer. */
export class AcknowledgedFieldGuardErrorV1 extends LocalizedDomainError {
  constructor(readonly key: AcknowledgedFieldGuardKey, diagnostic?: unknown) { super(displayLocalSave('zh-CN', key), diagnostic) }
  formatNative(locale: LangCode): string { return displayLocalSave(locale, this.key) }
}
