import source from './domains/canon-context/zh-CN.json'
import { formatMessage } from './message-contract.mjs'
import type { MessageParams } from './types'
import type { MessageDomainTranslator } from './message-domain'

export type CanonContextErrorKey = Extract<keyof typeof source, `error${string}`>
export interface CanonContextErrorIdentity {
  readonly key: CanonContextErrorKey
  readonly params?: MessageParams
}

/** Keep the public code/message constructor and instanceof contract. Only
 * explicitly keyed, system-owned errors may be translated; legacy and unknown
 * diagnostics retain their original bytes. */
export class CanonResourceProviderError extends Error {
  readonly identity?: CanonContextErrorIdentity
  constructor(readonly code: string, message: string, identity?: CanonContextErrorIdentity, readonly cause?: unknown) {
    super(`[canon-resource:${code}] ${message}`)
    this.name = 'CanonResourceProviderError'
    this.identity = identity ? Object.freeze({ key: identity.key, params: identity.params ? Object.freeze({ ...identity.params }) : undefined }) : undefined
  }
}

export function canonContextError(code: string, key: CanonContextErrorKey, params?: MessageParams): CanonResourceProviderError {
  return new CanonResourceProviderError(code, formatMessage('zh-CN', key, source[key], params), { key, params })
}

/** The caller supplies a renderer captured for this operation. Re-rendering a
 * retained identity later also permits a language switch without parsing text. */
export function localizeCanonContextError(cause: unknown, t: MessageDomainTranslator): unknown {
  if (!(cause instanceof CanonResourceProviderError) || !cause.identity) return cause
  const { key, params } = cause.identity
  const localized = new CanonResourceProviderError(cause.code, t(key, params), cause.identity, cause.cause ?? cause)
  return localized.message === cause.message ? cause : localized
}
