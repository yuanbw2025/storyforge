import type { MessageParams } from './types'
import type { PromptUiKey } from './prompt-library'

/** Lightweight transient identity: persistence validators must not load UI dictionaries. */
export class PromptUiError extends Error {
  constructor(readonly key: PromptUiKey, readonly params?: MessageParams, readonly cause?: unknown) {
    super(`I18N_PROMPT_UI: ${key}`)
  }
}
