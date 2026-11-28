import { getLang, useTranslation } from './index'
import { displayPromptUi, type PromptUiKey } from './prompt-library'
import type { MessageParams } from './types'
import type { ToastContent } from '../components/shared/Toast'
import { displayPromptFailure, promptOriginalDiagnostic, type PromptFailureKey } from './prompt-failure'

export function usePromptLibraryTranslation() {
  const { lang } = useTranslation()
  return { lang, pt: (key: PromptUiKey, params?: MessageParams) => displayPromptUi(lang, key, params) }
}

export function promptUiText(key: PromptUiKey, params?: MessageParams): () => string {
  return () => displayPromptUi(getLang(), key, params)
}

/** Resolve when displayed so an already-visible notification follows the language. */
export function promptUiNotice(key: PromptUiKey, params?: MessageParams, cause?: unknown): ToastContent {
  return {
    render: () => displayPromptUi(getLang(), key, params),
    ...(cause === undefined ? {} : { diagnostic: cause instanceof Error ? cause.message : String(cause) }),
  }
}

/** Known failures are translated by identity; unknown diagnostics remain explicitly raw. */
export function promptUiFailure(key: PromptFailureKey, cause: unknown, wrapper?: 'genrePartiallyApplied'): ToastContent {
  const diagnostic = promptOriginalDiagnostic(cause)
  return {
    render: () => { const locale = getLang(), detail = displayPromptFailure(locale, key, cause); return wrapper ? displayPromptUi(locale, wrapper, { detail }) : detail },
    ...(diagnostic === undefined ? {} : { diagnostic }),
  }
}
