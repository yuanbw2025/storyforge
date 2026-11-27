import { getLang, useTranslation } from './index'
import { displayPromptUi, type PromptUiKey } from './prompt-library'
import type { MessageParams } from './types'
import type { ToastContent } from '../components/shared/Toast'
import { translate } from './core'
import { LocalizedMessageError } from './message-error'
import { PromptTranslationError } from './builtin-prompts'
import { PromptTemplateExchangeError } from '../lib/ai/prompt-template-exchange'

type FailureKey = 'exportFailed' | 'importFailed' | 'generationFailed' | 'saveFailed' | 'activateFailed' | 'cloneFailed' | 'deleteFailed' | 'createFailed' | 'genreFailed'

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
export function promptUiFailure(key: FailureKey, cause: unknown): ToastContent {
  const diagnostic = cause instanceof LocalizedMessageError && cause.cause !== undefined ? cause.cause : cause
  return {
    render: () => {
      const locale = getLang()
      let detail: string | undefined
      if (cause instanceof LocalizedMessageError) detail = translate(locale, cause.key, cause.params)
      else if (cause instanceof PromptTranslationError) detail = cause.assetId
        ? translate(locale, 'promptLibrary.translationUnavailable', { id: cause.assetId })
        : translate(locale, 'promptLibrary.translationLoadFailed')
      else if (cause instanceof PromptTemplateExchangeError) {
        detail = displayPromptUi(locale, `exchange_${cause.code}`)
        const path = cause.path.replace(/^模板文件/, 'file')
        // A malformed author's field name can itself contain arbitrary text.
        if (!/\p{Script=Han}/u.test(path)) detail += ` ${displayPromptUi(locale, 'errorLocation', { path })}`
      }
      if (key === 'exportFailed' || key === 'importFailed' || key === 'generationFailed') {
        return displayPromptUi(locale, key, { detail: detail ?? displayPromptUi(locale, 'unknownFailure') })
      }
      return detail ?? displayPromptUi(locale, key)
    },
    diagnostic: diagnostic instanceof Error ? diagnostic.message : String(diagnostic),
  }
}
