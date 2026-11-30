import type { LangCode } from './catalog'
import { SUPPORTED_LOCALES } from './catalog'
import type { MessageParams } from './types'
import { formatMessage, validateMessageCatalogs } from './message-contract.mjs'
import { LocalizedDomainError } from './domain-error'
import zh from './domains/outline-rules-content/zh-CN.json'
import en from './domains/outline-rules-content/en.json'
import fr from './domains/outline-rules-content/fr.json'
import de from './domains/outline-rules-content/de.json'
import it from './domains/outline-rules-content/it.json'
import es from './domains/outline-rules-content/es.json'

export const OUTLINE_RULES_CONTENT_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type OutlineRulesContentKeyV1 = keyof typeof zh
export interface OutlineRulesContentSnapshotV1 { readonly locale: LangCode; readonly messages: Readonly<typeof zh> }
/** Capture host-owned defaults before any wait. Saved candidate text remains
 * its original content; changing language never edits a previous candidate. */
export function captureOutlineRulesContentV1(locale: LangCode): OutlineRulesContentSnapshotV1 {
  validateMessageCatalogs(OUTLINE_RULES_CONTENT_CATALOGS, SUPPORTED_LOCALES)
  return Object.freeze({ locale, messages: Object.freeze({ ...OUTLINE_RULES_CONTENT_CATALOGS[locale] }) })
}
export function outlineRulesContentTextV1(snapshot: OutlineRulesContentSnapshotV1, key: OutlineRulesContentKeyV1, params?: MessageParams): string {
  return formatMessage(snapshot.locale, key, snapshot.messages[key], params)
}
export class OutlineRulesVolumeAdoptionErrorV1 extends LocalizedDomainError {
  declare readonly title: string
  constructor(title: string) {
    super(outlineRulesContentTextV1(captureOutlineRulesContentV1('zh-CN'), 'errorVolume', { title }))
    Object.defineProperty(this, 'title', { value: title })
  }
  formatNative(locale: LangCode): string { return outlineRulesContentTextV1(captureOutlineRulesContentV1(locale), 'errorVolume', { title: this.title }) }
}
