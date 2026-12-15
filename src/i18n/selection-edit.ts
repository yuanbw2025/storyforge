import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage, translate, MessageContractError } from './core'
import { SelectionEditError } from './selection-edit-error'
import { LocalizedMessageError } from './message-error'
import { PromptTranslationError } from './builtin-prompts'
import zhCN from './domains/selection-edit/zh-CN.json'
import en from './domains/selection-edit/en.json'
import fr from './domains/selection-edit/fr.json'
import de from './domains/selection-edit/de.json'
import it from './domains/selection-edit/it.json'
import es from './domains/selection-edit/es.json'

export const SELECTION_EDIT_CATALOGS = { 'zh-CN': zhCN, en, fr, de, it, es }
export type SelectionEditKey = keyof typeof zhCN

export function translateSelectionEdit(locale: LangCode, key: SelectionEditKey, params?: MessageParams): string {
  return resolveCatalogMessage(SELECTION_EDIT_CATALOGS, locale, key, params)
}

export function displaySelectionEdit(locale: LangCode, key: SelectionEditKey, params?: MessageParams): string {
  return displayTranslation(locale, () => translateSelectionEdit(locale, key, params), { strict: import.meta.env.DEV })
}

export function selectionEditDiagnostic(cause: unknown): string | undefined {
  if (cause instanceof SelectionEditError || cause instanceof LocalizedMessageError) return cause.cause === undefined ? undefined : selectionEditDiagnostic(cause.cause)
  if (cause instanceof PromptTranslationError || cause instanceof MessageContractError) return undefined
  return cause instanceof Error ? cause.message : String(cause)
}

export function selectionEditFailureText(locale: LangCode, cause: unknown): string {
  if (cause instanceof MessageContractError) throw cause
  if (cause instanceof SelectionEditError) return translateSelectionEdit(locale, cause.key, cause.params)
  if (cause instanceof LocalizedMessageError) return translate(locale, cause.key, cause.params)
  if (cause instanceof PromptTranslationError) return cause.assetId
    ? translate(locale, 'promptLibrary.translationUnavailable', { id: cause.assetId })
    : translate(locale, 'promptLibrary.translationLoadFailed')
  return translateSelectionEdit(locale, 'operationFailed')
}

export function displaySelectionEditFailure(locale: LangCode, cause: unknown): string {
  return displayTranslation(locale, () => selectionEditFailureText(locale, cause), { strict: import.meta.env.DEV })
}
