import { isLangCode, type LangCode } from './catalog'
import { resolveCatalogMessage } from './core'
import { LocalizedDomainError } from './domain-error'
import type { MessageParams } from './types'
import zh from './domains/prose-authoring/zh-CN.json'
import en from './domains/prose-authoring/en.json'
import fr from './domains/prose-authoring/fr.json'
import de from './domains/prose-authoring/de.json'
import it from './domains/prose-authoring/it.json'
import es from './domains/prose-authoring/es.json'

export const PROSE_AUTHORING_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type ProseAuthoringKey = keyof typeof zh
export const proseAuthoringTranslatorV1 = (locale: LangCode) => (key: ProseAuthoringKey, params?: MessageParams) =>
  resolveCatalogMessage(PROSE_AUTHORING_MESSAGES, locale, key, params)
export class ProseBoundaryProtocolErrorV1 extends LocalizedDomainError {
  constructor() { super(zh.errorBoundaryProtocol) }
  formatNative(locale: LangCode): string { return proseAuthoringTranslatorV1(locale)('errorBoundaryProtocol') }
}
export interface ProseInstructionLanguageV1 { version: 1; locale: LangCode; resourceVersion: string }
export class ProseInstructionErrorV1 extends LocalizedDomainError {
  constructor(readonly key: 'errorInvalid' | 'errorChanged', locale: LangCode = 'zh-CN') { super(proseAuthoringTranslatorV1(locale)(key)) }
  formatNative(locale: LangCode): string { return proseAuthoringTranslatorV1(locale)(this.key) }
}
export function parseProseInstructionLanguageV1(value: unknown): ProseInstructionLanguageV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ProseInstructionErrorV1('errorInvalid')
  const row = value as Record<string, unknown>
  if (Object.keys(row).sort().join('|') !== 'locale|resourceVersion|version' || row.version !== 1 || !isLangCode(row.locale)
    || typeof row.resourceVersion !== 'string' || !/^[a-f0-9]{64}$/.test(row.resourceVersion)) throw new ProseInstructionErrorV1('errorInvalid', isLangCode(row.locale) ? row.locale : 'zh-CN')
  return { version: 1, locale: row.locale, resourceVersion: row.resourceVersion }
}
export const PROSE_NATIVE_MOTION_V1 = /决定|选择|拒绝|答应|追|逃|进入|离开|推开|抓住|放下|寻找|阻止|发现|失去|得到|改变|打断|转身|冲向|退后|开口|回答|(?<![\p{L}\p{N}_])(?:decid\p{L}*|cho(?:ose|se|sen)|refus\p{L}*|enter\p{L}*|left|push\p{L}*|find|found|answer\p{L}*|choisi\p{L}*|décid\p{L}*|entr\p{L}*|répond\p{L}*|entscheid\p{L}*|wähl\p{L}*|betritt|verließ|antwort\p{L}*|scel\p{L}*|scegli\p{L}*|rifiut\p{L}*|rispo\p{L}*|eleg\p{L}*|eligi\p{L}*|rechaz\p{L}*|respond\p{L}*)(?![\p{L}\p{N}_])/iu
