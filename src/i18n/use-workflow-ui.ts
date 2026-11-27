import { getLang, useTranslation } from './index'
import { displayWorkflowUi, workflowFailureText, workflowOriginalDiagnostic, type WorkflowUiKey } from './workflow-ui'
import type { MessageParams } from './types'
import type { ToastContent } from '../components/shared/Toast'

export function useWorkflowTranslation() {
  const { lang } = useTranslation()
  return { lang, wt: (key: WorkflowUiKey, params?: MessageParams) => displayWorkflowUi(lang, key, params) }
}
export function workflowUiText(key: WorkflowUiKey, params?: MessageParams): () => string {
  return () => displayWorkflowUi(getLang(), key, params)
}
export function workflowUiNotice(key: WorkflowUiKey, params?: MessageParams): ToastContent {
  return { render: workflowUiText(key, params) }
}
export function workflowUiFailure(cause: unknown): ToastContent {
  const diagnostic = workflowOriginalDiagnostic(cause)
  return { render: () => workflowFailureText(getLang(), cause), ...(diagnostic === undefined ? {} : { diagnostic: diagnostic instanceof Error ? diagnostic.message : String(diagnostic) }) }
}
