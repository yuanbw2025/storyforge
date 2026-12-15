import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { LocalizedDomainError } from './domain-error'
import { displayInspirationUI, type InspirationUIKey } from './inspiration-ui'

export type InspirationErrorKindV1 = Extract<InspirationUIKey, `error${string}`>
/** Preserve old diagnostic bytes while rendering the finite condition in the
 * current language. Original low-level reasons belong in diagnostic details. */
export class InspirationUIErrorV1 extends LocalizedDomainError {
  declare readonly kind: InspirationErrorKindV1
  declare readonly params: MessageParams
  constructor(kind: InspirationErrorKindV1, params: MessageParams = {}, diagnostic?: unknown) {
    const legacy = Object.fromEntries(Object.entries(params).map(([key, value]) => [key, typeof value === 'number' ? String(value) : value]))
    super(displayInspirationUI('zh-CN', kind === 'errorWriteRejected' ? 'legacyWriteRejected' : kind, legacy), diagnostic)
    Object.defineProperty(this, 'kind', { value: kind })
    Object.defineProperty(this, 'params', { value: structuredClone(params) })
  }
  formatNative(locale: LangCode): string {
    return displayInspirationUI(locale, this.kind, this.kind === 'errorWriteRejected' ? {} : this.params)
  }
}
