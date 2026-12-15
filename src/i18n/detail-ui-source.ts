import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import { formatMessage } from './message-contract.mjs'
import { LocalizedDomainError } from './domain-error'
import zh from './domains/detail-ui/zh-CN.json'
import en from './domains/detail-ui/en.json'
import fr from './domains/detail-ui/fr.json'
import de from './domains/detail-ui/de.json'
import it from './domains/detail-ui/it.json'
import es from './domains/detail-ui/es.json'

export const DETAIL_UI_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type DetailUiKey = keyof typeof zh
export type DetailUiErrorKey = Extract<DetailUiKey, `error${string}` | `store${string}`>
export const detailUiTranslator = (locale: LangCode) => (key: DetailUiKey, params?: MessageParams): string =>
  resolveCatalogMessage(DETAIL_UI_CATALOGS, locale, key, params)

/** Preserve the old diagnostic shape; retain explicit identity until rendering. */
export class DetailUiErrorV1 extends LocalizedDomainError {
  declare readonly key: DetailUiErrorKey
  declare readonly params: MessageParams | undefined
  constructor(key: DetailUiErrorKey, params?: MessageParams, diagnostic?: unknown) {
    const captured = params ? Object.freeze({ ...params }) : undefined
    super(formatMessage('zh-CN', key, zh[key], captured), diagnostic)
    Object.defineProperties(this, { key: { value: key }, params: { value: captured } })
  }
  formatNative(locale: LangCode): string { return detailUiTranslator(locale)(this.key, this.params) }
}
