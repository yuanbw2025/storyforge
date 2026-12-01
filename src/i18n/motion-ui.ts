import { aiProviderAllowsEmptyKey } from '../lib/ai/config-readiness'
import type { AIConfig } from '../lib/types'
import { codexUiTranslator, type CodexUiKey } from './codex-ui'
import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { getLang } from './index'
import { LocalizedDomainError } from './domain-error'
import { LocalizedMessageError } from './message-error'
import { motionOwnedDiagnosticTextV1, motionDiagnosticLabelV1 } from './motion-diagnostics'
import { translate } from './core'
import { MOTION_UI_MESSAGES, motionUiTextV1, type MotionUiKeyV1 } from './motion-ui-text'
export { MOTION_UI_MESSAGES, motionUiTextV1 } from './motion-ui-text'
export type { MotionUiKeyV1 } from './motion-ui-text'
export interface MotionUiNoticeV1 { readonly kind: 'motion-ui-notice'; readonly key: MotionUiKeyV1; readonly params?: MessageParams; readonly diagnosticParams?: Readonly<Record<string, readonly string[]>> }
export const motionUiNoticeV1 = (key: MotionUiKeyV1, params?: MessageParams, diagnosticParams?: MotionUiNoticeV1['diagnosticParams']): MotionUiNoticeV1 => ({ kind: 'motion-ui-notice', key, params, diagnosticParams })
function noticeText(locale: LangCode, notice: MotionUiNoticeV1): string {
  const details = Object.fromEntries(Object.entries(notice.diagnosticParams ?? {}).map(([key, messages]) =>
    [key, messages.map(motionDiagnosticLabelV1).map(format => format(locale)).join(locale === 'zh-CN' ? '；' : '; ')]))
  return motionUiTextV1(locale, notice.key, { ...notice.params, ...details })
}
export class MotionUiErrorV1 extends LocalizedDomainError {
  constructor(readonly key: MotionUiKeyV1, readonly params?: MessageParams, readonly diagnosticParams?: MotionUiNoticeV1['diagnosticParams']) {
    super(noticeText('zh-CN', { kind: 'motion-ui-notice', key, params, diagnosticParams }))
  }
  formatNative(locale: LangCode): string { return noticeText(locale, { kind: 'motion-ui-notice', key: this.key, params: this.params, diagnosticParams: this.diagnosticParams }) }
}
export function motionFailureTextV1(locale: LangCode, failure: unknown): string {
  if (!failure) return ''
  if (typeof failure === 'object' && failure !== null && 'kind' in failure && failure.kind === 'motion-config-notice') return codexUiTranslator(locale)((failure as unknown as { key: CodexUiKey }).key)
  if (failure instanceof LocalizedDomainError) return failure.formatNative(locale)
  if (failure instanceof LocalizedMessageError) return translate(locale, failure.key, failure.params)
  if (typeof failure === 'object' && failure !== null && 'kind' in failure && failure.kind === 'motion-ui-notice') {
    const notice = failure as MotionUiNoticeV1
    return noticeText(locale, notice)
  }
  if (failure instanceof Error) return locale === 'zh-CN' ? String(failure) : motionOwnedDiagnosticTextV1(locale, failure.message)
  if (locale === 'zh-CN') return String(failure)
  return motionUiTextV1(locale, 'failure')
}
export function motionDialogNoticeV1(key: MotionUiKeyV1, params?: MessageParams): () => string {
  return () => motionUiTextV1(getLang(), key, params)
}

export function motionOptionTextV1(locale: LangCode, value: string | MotionUiNoticeV1): string {
  return typeof value === 'string' ? value : noticeText(locale, value)
}

export function motionConfigNoticeV1(config: Pick<AIConfig, 'provider'>) {
  const key: CodexUiKey = config.provider === 'codex' ? 'configCodex' : aiProviderAllowsEmptyKey(config.provider) ? 'configService' : 'configKey'
  return { kind: 'motion-config-notice', key }
}

/** Only compiled showcase metadata enters this exact-label projection. */
const ownedLabels = new Map(Object.entries(MOTION_UI_MESSAGES['zh-CN']).map(([key, value]) => [value, key as MotionUiKeyV1]))
export function motionOwnedLabelV1(locale: LangCode, source: string): string {
  const key = ownedLabels.get(source)
  return key ? motionUiTextV1(locale, key) : source
}

/** React omits nullish and boolean children; preserve that behavior in complete messages. */
export function motionJsxParamV1(value:unknown):string{return value==null||typeof value==='boolean'?'':String(value)}
