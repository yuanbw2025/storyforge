import { useCallback, useState } from 'react'
import { getLang, useTranslation } from './index'
import type { LangCode } from './catalog'
import { displayTranslation, translate } from './core'
import { LocalizedDomainError } from './domain-error'
import { LocalizedMessageError } from './message-error'
import { ProjectCopyError, ProjectCopyFragment } from './project-copy-value'
import { ProjectCopyAbortError } from './project-copy-abort'

class ProjectUiErrorText {
  constructor(readonly error: LocalizedDomainError | LocalizedMessageError | ProjectCopyError | ProjectCopyAbortError, readonly prefix: string) {}
  formatNative(locale: LangCode): string { return this.prefix + projectUiMessageText(this.error, locale) }
}

export type ProjectUiMessage = string | LocalizedDomainError | LocalizedMessageError | ProjectCopyError | ProjectCopyAbortError | ProjectCopyFragment | ProjectUiErrorText
export type ProjectUiMessageSetter = (value: ProjectUiMessage | ((previous: string) => ProjectUiMessage)) => void
export type ProjectNullableUiMessageSetter = (value: ProjectUiMessage | null | ((previous: string | null) => ProjectUiMessage | null)) => void

/** Only known project errors retain identities; all other values use the
 * caller's original diagnostic conversion, without guessing their language. */
export function preserveProjectUiMessage(value: unknown, legacyDisplay: ProjectUiMessage, style: 'message' | 'string' = 'message'): ProjectUiMessage {
  if (value instanceof ProjectCopyFragment) return value
  if (value instanceof LocalizedDomainError || value instanceof LocalizedMessageError || value instanceof ProjectCopyError || value instanceof ProjectCopyAbortError) {
    return style === 'string' ? new ProjectUiErrorText(value, value.name ? value.name + ': ' : '') : value
  }
  return legacyDisplay
}

/** Capture a caught UI failure before converting it to a plain string. */
export function projectUiFailure(cause: unknown): ProjectUiMessage {
  return preserveProjectUiMessage(cause, cause instanceof Error ? cause.message : String(cause))
}

class ProjectUiMessageParameter extends ProjectCopyFragment {
  constructor(original: string, private readonly value: ProjectUiMessage) { super(original) }
  formatNative(locale: LangCode): string { return projectUiMessageText(this.value, locale) }
}

/** A known project failure nested in fixed UI feedback keeps its identity.
 * Caller-provided diagnostics remain verbatim; no input language is inferred. */
export function projectUiMessageParameter(value: unknown, original: string, style: 'message' | 'string' = 'message'): string | ProjectCopyFragment {
  const captured = preserveProjectUiMessage(value, original, style)
  return typeof captured === 'string' ? captured : new ProjectUiMessageParameter(original, captured)
}

export function projectUiMessageText(value: ProjectUiMessage, locale: LangCode): string {
  if (typeof value === 'string') return value
  if (value instanceof LocalizedMessageError) return translate(locale, value.key, value.params)
  return displayTranslation(locale, () => value.formatNative(locale), { strict: import.meta.env.DEV })
}

/** A store can keep its public string diagnostic while an open panel
 * renders the matching tagged failure in the current language. */
export function useProjectLoadError(legacy: string | null, cause: unknown): string | null {
  const { lang } = useTranslation()
  if (!legacy || !(cause instanceof Error) || cause.message !== legacy) return legacy
  return projectUiMessageText(preserveProjectUiMessage(cause, legacy), lang)
}

/** Dialogs and toasts already accept render callbacks. Capture the message
 * once; their existing language subscription chooses its display language. */
export function renderProjectUiMessage(value: ProjectUiMessage): () => string {
  return () => projectUiMessageText(value, getLang())
}

/** Ephemeral UI feedback only. The outward value stays a string, so existing
 * text attributes, empty checks and string consumers retain their contracts. */
export function useProjectMessageState(initial: string): readonly [string, ProjectUiMessageSetter] {
  const [value, setValue] = useState<ProjectUiMessage>(initial)
  const { lang } = useTranslation()
  const setMessage: ProjectUiMessageSetter = useCallback(next => {
    setValue(previous => typeof next === 'function' ? next(projectUiMessageText(previous, getLang())) : next)
  }, [])
  return [projectUiMessageText(value, lang), setMessage]
}

/** Nullable feedback keeps null distinct from an empty message. This is used
 * only for transient software feedback, never document or input state. */
export function useNullableProjectMessageState(initial: string | null): readonly [string | null, ProjectNullableUiMessageSetter] {
  const [value, setValue] = useState<ProjectUiMessage | null>(initial)
  const { lang } = useTranslation()
  const setMessage: ProjectNullableUiMessageSetter = useCallback(next => {
    setValue(previous => typeof next === 'function' ? next(previous === null ? null : projectUiMessageText(previous, getLang())) : next)
  }, [])
  return [value === null ? null : projectUiMessageText(value, lang), setMessage]
}
