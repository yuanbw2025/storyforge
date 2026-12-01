import { aiProviderAllowsEmptyKey } from '../lib/ai/config-readiness'
import type { AIConfig } from '../lib/types'
import { codexUiTranslator, type CodexUiKey } from './codex-ui'
import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { getLang } from './index'
import { LocalizedDomainError } from './domain-error'
import { LocalizedMessageError } from './message-error'
import { comicDiagnosticLabelV1 } from './comic-diagnostics'
import { translate } from './core'
import { COMIC_UI_MESSAGES, comicUiTextV1, type ComicUiKeyV1 } from './comic-ui-text'
export { COMIC_UI_MESSAGES, comicUiTextV1 } from './comic-ui-text'
export type { ComicUiKeyV1 } from './comic-ui-text'
export interface ComicUiNoticeV1 { readonly kind: 'comic-ui-notice'; readonly key: ComicUiKeyV1; readonly params?: MessageParams; readonly diagnosticParams?: Readonly<Record<string, readonly string[]>> }
export const comicUiNoticeV1 = (key: ComicUiKeyV1, params?: MessageParams, diagnosticParams?: ComicUiNoticeV1['diagnosticParams']): ComicUiNoticeV1 => ({ kind: 'comic-ui-notice', key, params, diagnosticParams })
function noticeText(locale: LangCode, notice: ComicUiNoticeV1): string {
  const details = Object.fromEntries(Object.entries(notice.diagnosticParams ?? {}).map(([key, messages]) =>
    [key, messages.map(comicDiagnosticLabelV1).map(format => format(locale)).join(locale === 'zh-CN' ? '；' : '; ')]))
  return comicUiTextV1(locale, notice.key, { ...notice.params, ...details })
}
export class ComicUiErrorV1 extends LocalizedDomainError {
  constructor(readonly key: ComicUiKeyV1, readonly params?: MessageParams, readonly diagnosticParams?: ComicUiNoticeV1['diagnosticParams']) {
    super(noticeText('zh-CN', { kind: 'comic-ui-notice', key, params, diagnosticParams }))
  }
  formatNative(locale: LangCode): string { return noticeText(locale, { kind: 'comic-ui-notice', key: this.key, params: this.params, diagnosticParams: this.diagnosticParams }) }
}
export function comicFailureTextV1(locale: LangCode, failure: unknown): string {
  if (!failure) return ''
  if (typeof failure === 'object' && failure !== null && 'kind' in failure && failure.kind === 'comic-config-notice') return codexUiTranslator(locale)((failure as unknown as { key: CodexUiKey }).key)
  if (failure instanceof LocalizedDomainError) return failure.formatNative(locale)
  if (failure instanceof LocalizedMessageError) return translate(locale, failure.key, failure.params)
  if (typeof failure === 'object' && failure !== null && 'kind' in failure && failure.kind === 'comic-ui-notice') {
    const notice = failure as ComicUiNoticeV1
    return noticeText(locale, notice)
  }
  if (locale === 'zh-CN') return String(failure)
  return comicUiTextV1(locale, 'failure')
}
export function comicDialogNoticeV1(key: ComicUiKeyV1, params?: MessageParams): () => string {
  return () => comicUiTextV1(getLang(), key, params)
}

export function comicOptionTextV1(locale: LangCode, value: string | ComicUiNoticeV1): string {
  return typeof value === 'string' ? value : noticeText(locale, value)
}

export function comicConfigNoticeV1(config: Pick<AIConfig, 'provider'>) {
  const key: CodexUiKey = config.provider === 'codex' ? 'configCodex' : aiProviderAllowsEmptyKey(config.provider) ? 'configService' : 'configKey'
  return { kind: 'comic-config-notice', key }
}

/** Only compiled showcase metadata enters this exact-label projection. */
const ownedLabels = new Map(Object.entries(COMIC_UI_MESSAGES['zh-CN']).map(([key, value]) => [value, key as ComicUiKeyV1]))
export function comicOwnedLabelV1(locale: LangCode, source: string): string {
  const key = ownedLabels.get(source)
  return key ? comicUiTextV1(locale, key) : source
}
