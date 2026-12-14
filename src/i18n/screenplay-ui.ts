import { aiProviderAllowsEmptyKey } from '../lib/ai/config-readiness'
import type { AIConfig, ScreenplayReviewCategoryV1, ScreenplayReviewSeverityV1 } from '../lib/types'
import { codexUiTranslator, type CodexUiKey } from './codex-ui'
import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { getLang } from './index'
import { LocalizedDomainError } from './domain-error'
import { LocalizedMessageError } from './message-error'
import { translate } from './core'
import { SCREENPLAY_UI_MESSAGES, screenplayUiTextV1, type ScreenplayUiKeyV1 } from './screenplay-ui-text'
export { SCREENPLAY_UI_MESSAGES, screenplayUiTextV1 } from './screenplay-ui-text'
export type { ScreenplayUiKeyV1 } from './screenplay-ui-text'

type ReviewLabel = ScreenplayReviewCategoryV1 | ScreenplayReviewSeverityV1
const reviewLabels = {
  grounding: 'reviewGrounding', continuity: 'reviewContinuity',
  dramaturgy: 'reviewDramaturgy', format: 'reviewFormat',
  critical: 'msg_9059acb498', major: 'msg_a8cd9642aa', minor: 'msg_91e25f4ddc',
} as const satisfies Record<ReviewLabel, ScreenplayUiKeyV1>

export function screenplayReviewLabelV1(locale: LangCode, value: ReviewLabel): string {
  return screenplayUiTextV1(locale, reviewLabels[value])
}

export interface ScreenplayUiNoticeV1 { readonly kind: 'screenplay-ui-notice'; readonly key: ScreenplayUiKeyV1; readonly params?: MessageParams }
export const screenplayUiNoticeV1 = (key: ScreenplayUiKeyV1, params?: MessageParams): ScreenplayUiNoticeV1 => ({ kind: 'screenplay-ui-notice', key, params })
export class ScreenplayUiErrorV1 extends LocalizedDomainError {
  constructor(readonly key: ScreenplayUiKeyV1, readonly params?: MessageParams) { super(screenplayUiTextV1('zh-CN', key, params)) }
  formatNative(locale: LangCode): string { return screenplayUiTextV1(locale, this.key, this.params) }
}
export function screenplayFailureTextV1(locale: LangCode, failure: unknown): string {
  if (!failure) return ''
  if (typeof failure === 'object' && failure !== null && 'kind' in failure && failure.kind === 'screenplay-config-notice') return codexUiTranslator(locale)((failure as unknown as { key: CodexUiKey }).key)
  if (failure instanceof LocalizedDomainError) return failure.formatNative(locale)
  if (failure instanceof LocalizedMessageError) return translate(locale, failure.key, failure.params)
  if (typeof failure === 'object' && failure !== null && 'kind' in failure && failure.kind === 'screenplay-ui-notice') {
    const notice = failure as ScreenplayUiNoticeV1
    return screenplayUiTextV1(locale, notice.key, notice.params)
  }
  if (locale === 'zh-CN') return String(failure)
  return screenplayUiTextV1(locale, 'failure')
}
export function screenplayDialogNoticeV1(key: ScreenplayUiKeyV1, params?: MessageParams): () => string {
  return () => screenplayUiTextV1(getLang(), key, params)
}

const blockLabels: Readonly<Record<string, ScreenplayUiKeyV1 | undefined>> = {"action": "msg_be37d84119", "character": "msg_c47b54e84e", "parenthetical": "msg_a32fdc79ca", "dialogue": "msg_8b42c4b64e", "transition": "msg_12bb64579c", "shot": "msg_bec5dd6e90", "note": "msg_cbc87f369c"}
export function screenplayBlockLabelV1(locale: LangCode, value: string): string | undefined {
  const key = blockLabels[value]
  return key ? screenplayUiTextV1(locale, key) : undefined
}
export function screenplayOptionTextV1(locale: LangCode, value: string | ScreenplayUiNoticeV1): string {
  return typeof value === 'string' ? value : screenplayUiTextV1(locale, value.key, value.params)
}

export function screenplayConfigNoticeV1(config: Pick<AIConfig, 'provider'>) {
  const key: CodexUiKey = config.provider === 'codex' ? 'configCodex' : aiProviderAllowsEmptyKey(config.provider) ? 'configService' : 'configKey'
  return { kind: 'screenplay-config-notice', key }
}

/** Only compiled showcase metadata enters this exact-label projection. */
const ownedLabels = new Map(Object.entries(SCREENPLAY_UI_MESSAGES['zh-CN']).map(([key, value]) => [value, key as ScreenplayUiKeyV1]))
export function screenplayOwnedLabelV1(locale: LangCode, source: string): string {
  const key = ownedLabels.get(source)
  return key ? screenplayUiTextV1(locale, key) : source
}
