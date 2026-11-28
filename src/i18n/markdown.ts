import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage, translate } from './core'
import { LocalizedMessageError } from './message-error'
import zh from './domains/markdown/zh-CN.json'
import en from './domains/markdown/en.json'
import fr from './domains/markdown/fr.json'
import de from './domains/markdown/de.json'
import it from './domains/markdown/it.json'
import es from './domains/markdown/es.json'

export const MARKDOWN_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type MarkdownKey = keyof typeof zh
export type MarkdownLabelKey = Extract<MarkdownKey, 'candidate' | 'workDescription'>
export type MarkdownLabelIdentity = Readonly<{ kind: 'owned'; key: MarkdownLabelKey } | { kind: 'raw'; value: string }>
export function translateMarkdown(locale: LangCode, key: MarkdownKey, params?: MessageParams): string {
  return resolveCatalogMessage(MARKDOWN_CATALOGS, locale, key, params)
}
export function displayMarkdown(locale: LangCode, key: MarkdownKey, params?: MessageParams): string {
  return displayTranslation(locale, () => translateMarkdown(locale, key, params), { strict: import.meta.env.DEV })
}
export function markdownLabelIdentity(label?: string, key?: MarkdownLabelKey): MarkdownLabelIdentity {
  return Object.freeze(key ? { kind: 'owned', key } : label === undefined ? { kind: 'owned', key: 'candidate' } : { kind: 'raw', value: label })
}
export function markdownLabelText(locale: LangCode, label: MarkdownLabelIdentity): string {
  return label.kind === 'owned' ? displayMarkdown(locale, label.key) : label.value
}
/** The finite IME refusal retains an explicit owned/raw label identity. It does
 * not infer a key from a caller's text or change the original commit owner. */
export class MarkdownDraftError extends Error {
  readonly label: MarkdownLabelIdentity
  constructor(label: MarkdownLabelIdentity) {
    super(translateMarkdown('zh-CN', 'errorComposing', { label: markdownLabelText('zh-CN', label) }))
    this.label = Object.freeze({ ...label })
  }
}
export interface MarkdownDraftFailure { cause: unknown; label: MarkdownLabelIdentity }
export function markdownDraftFailureText(locale: LangCode, failure: MarkdownDraftFailure): string {
  return displayTranslation(locale, () => {
    if (failure.cause instanceof MarkdownDraftError) return translateMarkdown(locale, 'errorComposing', { label: markdownLabelText(locale, failure.cause.label) })
    if (failure.cause instanceof LocalizedMessageError) return translate(locale, failure.cause.key, failure.cause.params)
    return translateMarkdown(locale, 'syncFailed', { label: markdownLabelText(locale, failure.label) })
  }, { strict: import.meta.env.DEV })
}
export function markdownDraftOriginalDiagnostic(cause: unknown): string | undefined {
  if (cause === undefined || cause === null || cause instanceof MarkdownDraftError) return undefined
  if (cause instanceof LocalizedMessageError) return markdownDraftOriginalDiagnostic(cause.cause)
  return cause instanceof Error ? cause.message : String(cause)
}
