import type { RegisteredContextKey, RegisteredContextTranslator } from './registered-context-source'
import type { MessageParams } from './types'

export type RegisteredContextErrorKey = Extract<RegisteredContextKey, `error${string}`>

/** Read/preparation failure identity. The operation supplies its captured
 * renderer; a later UI can render the retained key in its current language.
 * Author values are opaque interpolation parameters, never translation keys. */
export class RegisteredContextError extends Error {
  readonly params?: MessageParams
  constructor(t: RegisteredContextTranslator, readonly key: RegisteredContextErrorKey, params?: MessageParams) {
    const captured = params ? Object.freeze({ ...params }) : undefined
    super(t(key, captured))
    this.params = captured
  }
}

export function registeredContextErrorText(cause: unknown, t: RegisteredContextTranslator): string | undefined {
  return cause instanceof RegisteredContextError ? t(cause.key, cause.params) : undefined
}
