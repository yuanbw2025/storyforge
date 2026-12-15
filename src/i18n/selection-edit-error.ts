import type { MessageParams } from './types'
import type { SelectionEditKey } from './selection-edit'

/** Transient identity only. Durable validators do not load UI dictionaries. */
export class SelectionEditError extends Error {
  constructor(readonly key: SelectionEditKey, readonly params?: MessageParams, readonly cause?: unknown) {
    super(`I18N_SELECTION_EDIT: ${key}`)
  }
}
