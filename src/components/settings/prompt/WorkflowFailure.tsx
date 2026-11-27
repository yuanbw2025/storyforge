import { useWorkflowTranslation } from '../../../i18n/use-workflow-ui'
import { displayWorkflowFailure, workflowOriginalDiagnostic } from '../../../i18n/workflow-ui'

/** Raw diagnostics have their own attributed leaf; they are never system copy. */
export default function WorkflowFailure({ cause }: { cause: unknown }) {
  const { lang, wt } = useWorkflowTranslation()
  const diagnostic = workflowOriginalDiagnostic(cause)
  return <div role="alert" className="text-xs text-error whitespace-pre-wrap">
    <p>{displayWorkflowFailure(lang, cause)}</p>
    {diagnostic !== undefined && <details><summary>{wt('originalDiagnostic')}</summary><pre data-i18n-original-diagnostic="workflow">{diagnostic instanceof Error ? diagnostic.message : String(diagnostic)}</pre></details>}
  </div>
}
