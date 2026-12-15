import type { LangCode } from './catalog'
import type { MessageKey, MessageParams } from './types'
import { translate } from './core'

/** A displayable error retains its message identity across later language changes. */
export class LocalizedMessageError extends Error {
  constructor(locale: LangCode, readonly key: MessageKey, readonly params?: MessageParams, readonly cause?: unknown) {
    super(translate(locale, key, params))
  }
}
