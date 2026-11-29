import type { LangCode } from './catalog'
import { getLang } from './index'
import { LocalizedDomainError } from './domain-error'
import { authorSaveFailureText, isKnownAuthorSaveFailure } from './author-save'
import type { MessageParams } from './types'
import { CODEX_UI_CATALOGS, codexUiTranslator, type CodexUiKey } from './codex-ui'
import { CodexExtractionAdmissionUnavailableV2 } from '../lib/agent/run/codex-extraction-v2-contract'
import { aiProviderAllowsEmptyKey } from '../lib/ai/config-readiness'
import type { AIConfig } from '../lib/types'

export const CODEX_PANEL_GUARD_KEYS = [
  'panelScopeNotReady', 'panelScopeChanged', 'panelPointerChanged',
  'panelOwnerMissing', 'panelAdmissionOwnerMissing', 'panelAdmissionMissing',
] as const
type GuardKey = typeof CODEX_PANEL_GUARD_KEYS[number]

/** Transient dialog/toast copy resolves when displayed, preserving the original
 * action target while an already-open prompt follows a language switch. */
export const codexPanelMessage = (key: CodexUiKey, params?: MessageParams) =>
  () => codexUiTranslator(getLang())(key, params)

/** Stable error identity keeps callbacks independent of the current locale.
 * The original message remains compatible; rendering uses the current language. */
export class CodexPanelGuardErrorV1 extends LocalizedDomainError {
  constructor(readonly key: GuardKey) {
    super(CODEX_UI_CATALOGS['zh-CN'][key])
    this.name = 'CodexPanelGuardErrorV1'
  }
  formatNative(locale: LangCode): string { return codexUiTranslator(locale)(this.key) }
}

export function codexPanelErrorText(locale: LangCode, cause: unknown, fallback: CodexUiKey): string {
  const t = codexUiTranslator(locale)
  if (cause instanceof CodexPanelGuardErrorV1) return t(cause.key)
  if (cause instanceof CodexExtractionAdmissionUnavailableV2) {
    for (const key of ['admissionBrowser', 'admissionOccupied'] as const) {
      if (cause.message === CODEX_UI_CATALOGS['zh-CN'][key]) return t(key)
    }
    const original = CODEX_UI_CATALOGS['zh-CN'].admissionPendingRun
    const [prefix, suffix] = original.split('{id}')
    if (cause.message.startsWith(prefix) && cause.message.endsWith(suffix)) {
      const id = cause.message.slice(prefix.length, -suffix.length)
      if (/^[1-9]\d*$/.test(id) && id === id.trim()) return t('admissionPendingRun', { id })
    }
    return t('admissionUnknown')
  }
  return isKnownAuthorSaveFailure(cause) ? authorSaveFailureText(locale, cause) : t(fallback)
}

export function codexPanelConfigMessage(locale: LangCode, config: Pick<AIConfig, 'provider'>): string {
  return codexUiTranslator(locale)(config.provider === 'codex' ? 'configCodex'
    : aiProviderAllowsEmptyKey(config.provider) ? 'configService' : 'configKey')
}
