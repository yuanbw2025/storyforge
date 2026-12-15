import { shortNovelCompiledCardFieldsV1 } from '../lib/short-novel/card'
export { shortNovelModelCardV1 } from '../lib/short-novel/card'
import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage, MessageContractError } from './core'
import { LocalizedDomainError } from './domain-error'
import zh from './domains/short-novel/zh-CN.json'
import en from './domains/short-novel/en.json'
import fr from './domains/short-novel/fr.json'
import de from './domains/short-novel/de.json'
import it from './domains/short-novel/it.json'
import es from './domains/short-novel/es.json'

export const SHORT_NOVEL_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type ShortNovelMessageKey = keyof typeof zh
export const shortNovelTranslatorV1 = (locale: LangCode) => (key: ShortNovelMessageKey, params?: MessageParams) =>
  resolveCatalogMessage(SHORT_NOVEL_MESSAGES, locale, key, params)

/** Only compiled product labels call this adapter. Author text never enters it. */
const sourceKeys = new Map(Object.entries(zh).map(([key, value]) => [value, key as ShortNovelMessageKey]))
export function shortNovelOwnedLabelV1(locale: LangCode, source: string): string {
  const key = sourceKeys.get(source)
  if (!key) throw new MessageContractError('I18N_UNKNOWN_OWNED_LABEL', locale, 'domain:short-novel')
  return shortNovelTranslatorV1(locale)(key)
}
export class ShortNovelMessageErrorV1 extends LocalizedDomainError {
  constructor(readonly key: ShortNovelMessageKey, readonly params?: MessageParams) { super(shortNovelTranslatorV1('zh-CN')(key, params)) }
  formatNative(locale: LangCode): string { return shortNovelTranslatorV1(locale)(this.key, this.params) }
}
export function shortNovelFailureTextV1(locale: LangCode, cause: unknown): string {
  if (!cause) return ''
  if (cause instanceof LocalizedDomainError) return cause.formatNative(locale)
  if (locale === 'zh-CN') return cause instanceof Error ? cause.message : String(cause)
  return shortNovelTranslatorV1(locale)('failure')
}

export interface ShortNovelNoticeV1 { key: ShortNovelMessageKey; params?: MessageParams }
export const shortNovelNoticeTextV1 = (locale: LangCode, notice: ShortNovelNoticeV1): string => shortNovelTranslatorV1(locale)(notice.key, notice.params)
export class ShortNovelCompletionGateErrorV1 extends ShortNovelMessageErrorV1 {
  constructor(readonly blockers: readonly ShortNovelNoticeV1[]) {
    super('service_publishShortNovelReleaseV1_b7216f', { p0: blockers.map(n => shortNovelNoticeTextV1('zh-CN', n)).join('；') })
  }
  override formatNative(locale: LangCode): string {
    return shortNovelTranslatorV1(locale)(this.key, { p0: this.blockers.map(n => shortNovelNoticeTextV1(locale, n)).join(locale === 'zh-CN' ? '；' : '; ') })
  }
}

/** Presentation of the existing compiled card wire format, never a data migration.
 * Arbitrary author summaries are returned byte for byte. */
export function shortNovelCardForLocaleV1(locale: LangCode, summary: string): string {
  if (locale === 'zh-CN') return summary
  const fields = shortNovelCompiledCardFieldsV1(summary)
  if (!fields) return summary
  const keys: ShortNovelMessageKey[] = ['cardGoalNative', 'cardOpeningNative', 'cardConflictNative', 'cardTurnNative', 'cardExitNative', 'cardViewpointNative', 'cardBudgetNative']
  return keys.map((key, index) => shortNovelTranslatorV1(locale)(key, { p0: fields[index + 1] })).join('\n')
}
export function shortNovelEnumLabelV1(locale: LangCode, value: string): string {
  if (value === 'critical' || value === 'major' || value === 'minor') return shortNovelTranslatorV1(locale)(value)
  const key = `enum_${value.replace(/-/g, '_')}`
  if (!Object.prototype.hasOwnProperty.call(zh, key)) throw new MessageContractError('I18N_UNKNOWN_ENUM', locale, 'domain:short-novel')
  return shortNovelTranslatorV1(locale)(key as ShortNovelMessageKey)
}
