import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, translate } from './core'
import { MessageContractError } from './message-contract.mjs'
import { LocalizedMessageError } from './message-error'
import { PromptTranslationError } from './builtin-prompts'
import { PromptTemplateExchangeError } from '../lib/ai/prompt-template-exchange'
import { translatePromptUi, type PromptUiKey } from './prompt-library'

/** Transient identity only; never serialized into author templates or run snapshots. */
export class PromptUiError extends Error {
  constructor(readonly key: PromptUiKey, readonly params?: MessageParams, readonly cause?: unknown) {
    super(`I18N_PROMPT_UI: ${key}`)
  }
}

export type PromptFailureKey = 'exportFailed' | 'importFailed' | 'generationFailed' | 'saveFailed' | 'activateFailed' | 'cloneFailed' | 'deleteFailed' | 'createFailed' | 'genreFailed' | 'configurationFailed' | 'loadFailed'

export function promptOriginalDiagnostic(cause: unknown): string | undefined {
  if (cause instanceof PromptUiError || cause instanceof LocalizedMessageError) return cause.cause === undefined ? undefined : promptOriginalDiagnostic(cause.cause)
  if (cause instanceof PromptTemplateExchangeError) {
    const path = cause.path.replace(/^模板文件/, '')
    return /\p{Script=Han}/u.test(path) ? path : undefined
  }
  if (cause instanceof PromptTranslationError || cause instanceof MessageContractError) return undefined
  return cause instanceof Error ? cause.message : String(cause)
}

export function promptFailureText(locale: LangCode, key: PromptFailureKey, cause: unknown): string {
  if (cause instanceof MessageContractError) throw cause
  let detail: string | undefined
  if (cause instanceof PromptUiError) detail = translatePromptUi(locale, cause.key, cause.params)
  else if (cause instanceof LocalizedMessageError) detail = translate(locale, cause.key, cause.params)
  else if (cause instanceof PromptTranslationError) detail = cause.assetId
    ? translate(locale, 'promptLibrary.translationUnavailable', { id: cause.assetId })
    : translate(locale, 'promptLibrary.translationLoadFailed')
  else if (cause instanceof PromptTemplateExchangeError) {
    detail = translatePromptUi(locale, `exchange_${cause.code}`)
    const path = cause.path.replace(/^模板文件/, 'file')
    // An author's malformed field name is not interface text.
    if (!/\p{Script=Han}/u.test(path)) detail += ` ${translatePromptUi(locale, 'errorLocation', { path })}`
  }
  if (key === 'exportFailed' || key === 'importFailed' || key === 'generationFailed') {
    return translatePromptUi(locale, key, { detail: detail ?? translatePromptUi(locale, 'unknownFailure') })
  }
  return detail ?? translatePromptUi(locale, key)
}

export function displayPromptFailure(locale: LangCode, key: PromptFailureKey, cause: unknown): string {
  return displayTranslation(locale, () => promptFailureText(locale, key, cause), { strict: import.meta.env.DEV })
}
