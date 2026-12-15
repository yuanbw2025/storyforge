import { isLangCode, type LangCode } from './catalog'
import type { MessageParams } from './types'
import { formatMessage } from './message-contract.mjs'
import { LocalizedDomainError } from './domain-error'
import zh from './domains/detail-generation/zh-CN.json'
import en from './domains/detail-generation/en.json'
import fr from './domains/detail-generation/fr.json'
import de from './domains/detail-generation/de.json'
import it from './domains/detail-generation/it.json'
import es from './domains/detail-generation/es.json'

export const DETAIL_GENERATION_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type DetailGenerationMessagesV1 = Readonly<typeof zh>
export const detailGenerationTranslatorV1 = (locale: LangCode, messages: DetailGenerationMessagesV1 = DETAIL_GENERATION_CATALOGS[locale]) =>
  (key: keyof typeof zh, params?: MessageParams): string => formatMessage(locale, key, messages[key], params)

export class DetailGenerationChangedErrorV1 extends LocalizedDomainError {
  constructor() { super(zh.changed) }
  formatNative(locale: LangCode): string { return detailGenerationTranslatorV1(locale)('changed') }
}

export class DetailNodeErrorV1 extends LocalizedDomainError {
  constructor(locale: LangCode, readonly key: 'nodeProjectMissing' | 'nodeTargetAmbiguous' | 'nodeTargetRequired' | 'changed', readonly params?: MessageParams) {
    super(detailGenerationTranslatorV1(locale)(key, params))
  }
  formatNative(locale: LangCode): string { return detailGenerationTranslatorV1(locale)(this.key, this.params) }
}

/** Host-owned metadata for enhanced-detail instructions, not an author template. */
export interface DetailInstructionLanguageV1 {
  version: 1
  locale: LangCode
  resourceVersion: string
}

export function parseDetailInstructionLanguageV1(value: unknown): DetailInstructionLanguageV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new DetailGenerationChangedErrorV1()
  const row = value as Record<string, unknown>, keys = Object.keys(row)
  if (keys.length !== 3 || keys.some(key => !['version', 'locale', 'resourceVersion'].includes(key))
    || row.version !== 1 || !isLangCode(row.locale)
    || typeof row.resourceVersion !== 'string' || !/^[a-f0-9]{64}$/.test(row.resourceVersion)) throw new DetailGenerationChangedErrorV1()
  return { version: 1, locale: row.locale, resourceVersion: row.resourceVersion }
}
