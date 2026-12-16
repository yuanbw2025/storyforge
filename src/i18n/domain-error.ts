import type { LangCode } from './catalog.js'

/** A domain owns its finite message identity and native formatter. Shared UI
 * retains the error instance without importing every product's dictionaries.
 * Legacy diagnostics stay byte-compatible and never become a language guess. */
export abstract class LocalizedDomainError extends Error {
  declare readonly diagnostic: unknown
  constructor(legacyMessage: string, diagnostic?: unknown) {
    super(legacyMessage)
    Object.defineProperty(this, 'diagnostic', { value: diagnostic })
  }
  abstract formatNative(locale: LangCode): string
}
