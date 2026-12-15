import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage, translate } from './core'
import { LocalizedMessageError } from './message-error'
import { contextPreviewOriginalDiagnostic } from './context-preview'
import { LocalizedDomainError } from './domain-error'
import { ProjectCopyError } from './project-copy-value'
import { codexUiTranslator } from './codex-ui'
import zh from './domains/editor-ui/zh-CN.json'
import en from './domains/editor-ui/en.json'
import fr from './domains/editor-ui/fr.json'
import de from './domains/editor-ui/de.json'
import it from './domains/editor-ui/it.json'
import es from './domains/editor-ui/es.json'

export const EDITOR_UI_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type EditorUiKeyV1 = keyof typeof zh
export const editorUiTextV1 = (locale: LangCode, key: EditorUiKeyV1, params?: MessageParams): string => resolveCatalogMessage(EDITOR_UI_MESSAGES, locale, key, params)
export class EditorUiErrorV1 extends LocalizedDomainError {
  readonly params?: MessageParams
  constructor(readonly key: EditorUiKeyV1, params?: MessageParams) {
    super(editorUiTextV1('zh-CN', key, params))
    this.params = params && Object.freeze({ ...params })
  }
  formatNative(locale: LangCode): string { return editorUiTextV1(locale, this.key, this.params) }
}
export function editorFailureTextV1(locale: LangCode, cause: unknown): string {
  if (!cause) return ''
  if (cause instanceof LocalizedDomainError || cause instanceof ProjectCopyError) return cause.formatNative(locale)
  if (cause instanceof LocalizedMessageError) return translate(locale, cause.key, cause.params)
  return locale === 'zh-CN' ? cause instanceof Error ? cause.message : String(cause) : editorUiTextV1(locale, 'failure')
}
export function editorConfigRequiredTextV1(locale: LangCode, config: { provider: string }): string {
  return codexUiTranslator(locale)(config.provider === 'codex' ? 'configCodex' : ['ollama', 'custom'].includes(config.provider) ? 'configService' : 'configKey')
}

/** Ephemeral view notices retain message identity across a language switch.
 * They never enter manuscripts, candidate payloads, hashes or frozen releases. */
export interface EditorUiNoticeV1 { kind: 'editor-ui-notice-v1'; key: EditorUiKeyV1; params?: Readonly<Record<string, string | number | EditorUiStateV1>> }
export interface EditorUiFailureV1 { kind: 'editor-ui-failure-v1'; cause: unknown }
export interface EditorUiConfigV1 { kind: 'editor-ui-config-v1'; provider: string }
export interface EditorUiJoinV1 { kind: 'editor-ui-join-v1'; items: readonly EditorUiStateV1[]; separator: string }
export type EditorUiStateV1 = string | null | EditorUiNoticeV1 | EditorUiFailureV1 | EditorUiConfigV1 | EditorUiJoinV1
export const editorNoticeV1 = (key: EditorUiKeyV1, params?: EditorUiNoticeV1['params']): EditorUiNoticeV1 => Object.freeze({ kind: 'editor-ui-notice-v1', key, params: params && Object.freeze({ ...params }) })
export const editorFailureNoticeV1 = (cause: unknown): EditorUiFailureV1 => ({ kind: 'editor-ui-failure-v1', cause })
export const editorConfigNoticeV1 = (config: { provider: string }): EditorUiConfigV1 => ({ kind: 'editor-ui-config-v1', provider: config.provider })
export const editorJoinNoticeV1 = (items: readonly EditorUiStateV1[], separator: string): EditorUiJoinV1 => ({ kind: 'editor-ui-join-v1', items: Object.freeze([...items]), separator })
const staticSourceKeys = new Map(Object.entries(zh).filter(([, text]) => typeof text === 'string' && !text.includes('{')).map(([key, text]) => [text, key as EditorUiKeyV1]))
export function editorUiStateTextV1(locale: LangCode, value: EditorUiStateV1): string {
  if (value == null || value === '') return ''
  if (typeof value === 'string') {
    const key = staticSourceKeys.get(value)
    return key ? editorUiTextV1(locale, key) : locale === 'zh-CN' ? value : editorUiTextV1(locale, 'failure')
  }
  if (value.kind === 'editor-ui-failure-v1') return editorFailureTextV1(locale, value.cause)
  if (value.kind === 'editor-ui-config-v1') return editorConfigRequiredTextV1(locale, value)
  if (value.kind === 'editor-ui-join-v1') return value.items.map(item => editorUiStateTextV1(locale, item)).join(value.separator)
  const params = value.params && Object.fromEntries(Object.entries(value.params).map(([key, parameter]) => [key, typeof parameter === 'object' ? editorUiStateTextV1(locale, parameter) : parameter]))
  return editorUiTextV1(locale, value.key, params)
}
export class EditorUiNoticeErrorV1 extends LocalizedDomainError {
  constructor(readonly notice: EditorUiStateV1) { super(editorUiStateTextV1('zh-CN', notice), editorNoticeCauseV1(notice)) }
  formatNative(locale: LangCode): string { return editorUiStateTextV1(locale, this.notice) }
}

/** Reuses the application's existing live-text toast/dialog contracts. */
export const editorToastNoticeV1 = (notice: EditorUiStateV1, readLocale: () => LangCode) => ({ render: () => editorUiStateTextV1(readLocale(), notice), diagnostic: contextPreviewOriginalDiagnostic(editorNoticeCauseV1(notice)) })
export const editorDialogNoticeV1 = (notice: EditorUiStateV1, readLocale: () => LangCode) => () => editorUiStateTextV1(readLocale(), notice)

function editorNoticeCauseV1(notice: EditorUiStateV1): unknown {
  if (!notice || typeof notice === 'string') return undefined
  if (notice.kind === 'editor-ui-failure-v1') return notice.cause
  const children = notice.kind === 'editor-ui-join-v1' ? notice.items : notice.kind === 'editor-ui-notice-v1' ? Object.values(notice.params ?? {}).filter((value): value is EditorUiStateV1 => typeof value === 'object') : []
  const causes = children.map(editorNoticeCauseV1).filter(value => value != null)
  if (causes.length < 2) return causes[0]
  return new Error(causes.map(contextPreviewOriginalDiagnostic).filter(Boolean).join('\n'))
}
