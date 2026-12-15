import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage, translate, MessageContractError } from './core'
import { LocalizedMessageError } from './message-error'
import type { PromptTemplate } from '../lib/types/prompt'
import { resolveBuiltinPrompt, PromptTranslationError } from './builtin-prompts'
import zhCN from './domains/workflow-ui/zh-CN.json'
import en from './domains/workflow-ui/en.json'
import fr from './domains/workflow-ui/fr.json'
import de from './domains/workflow-ui/de.json'
import it from './domains/workflow-ui/it.json'
import es from './domains/workflow-ui/es.json'

export const WORKFLOW_UI_CATALOGS = { 'zh-CN': zhCN, en, fr, de, it, es }
export type WorkflowUiKey = keyof typeof zhCN
export function translateWorkflowUi(locale: LangCode, key: WorkflowUiKey, params?: MessageParams): string {
  return resolveCatalogMessage(WORKFLOW_UI_CATALOGS, locale, key, params)
}
export function displayWorkflowUi(locale: LangCode, key: WorkflowUiKey, params?: MessageParams): string {
  return displayTranslation(locale, () => translateWorkflowUi(locale, key, params), { strict: import.meta.env.DEV })
}

/** Transient error identity. A UI language change never requires parsing a message. */
export class WorkflowUiError extends Error {
  constructor(readonly key: WorkflowUiKey, readonly params?: MessageParams, readonly details: WorkflowUiError[] = []) {
    super(translateWorkflowUi('zh-CN', key, details.length ? { ...params, detail: details.map(error => error.message).join('\n') } : params))
  }
}
export class WorkflowInputError extends Error {
  constructor(readonly kind: 'scopes' | 'variables', readonly items: string[], readonly template?: PromptTemplate) { super(`WORKFLOW_REQUIRED_${kind.toUpperCase()}: ${items.join(', ')}`) }
}
export function workflowFailureText(locale: LangCode, cause: unknown): string {
  if (cause instanceof MessageContractError) throw cause
  if (cause instanceof WorkflowUiError) return translateWorkflowUi(locale, cause.key, cause.details.length
    ? { ...cause.params, detail: cause.details.map(error => workflowFailureText(locale, error)).join('\n') } : cause.params)
  if (cause instanceof WorkflowInputError) {
    const separator = locale === 'zh-CN' ? '、' : ', '
    if (cause.kind === 'variables') {
      let fields = cause.items
      if (cause.template) {
        try {
          const view = resolveBuiltinPrompt(cause.template, locale)
          fields = cause.items.map(variable => view.variableBindings?.find(binding => binding.variable === variable)?.label ?? variable)
        } catch (error) {
          if (!(error instanceof PromptTranslationError)) throw error
          return workflowFailureText(locale, error)
        }
      }
      return translate(locale, 'promptBinding.requiredVariables', { fields: fields.join(separator) })
    }
    const scopes = cause.items.map(scope => translate(locale, `promptBinding.scopes.${scope as 'project' | 'work' | 'world' | 'outline' | 'chapter'}`)).join(separator)
    return translate(locale, 'promptBinding.requiredScopes', { scopes })
  }
  if (cause instanceof LocalizedMessageError) return translate(locale, cause.key, cause.params)
  if (cause instanceof PromptTranslationError) return translate(locale, cause.assetId ? 'promptLibrary.translationUnavailable' : 'promptLibrary.translationLoadFailed', cause.assetId ? { id: cause.assetId } : undefined)
  return translateWorkflowUi(locale, 'operationFailed')
}

/** Known application messages are already translated; only native/unknown causes are raw diagnostics. */
export function workflowOriginalDiagnostic(cause: unknown): unknown | undefined {
  if (cause instanceof LocalizedMessageError) return cause.cause === undefined ? undefined : workflowOriginalDiagnostic(cause.cause)
  if (cause instanceof WorkflowUiError || cause instanceof WorkflowInputError || cause instanceof PromptTranslationError) return undefined
  return cause
}

/** Display recovery stays in the selected language; strict operations still stop. */
export function displayWorkflowFailure(locale: LangCode, cause: unknown): string {
  return displayTranslation(locale, () => workflowFailureText(locale, cause), { strict: import.meta.env.DEV })
}
