import { useTranslation } from '../../i18n'
import { authorSaveOriginalDiagnostic } from '../../i18n/author-save'
import { nodeWorkspaceFailureText, nodeWorkspaceTranslator, type NodeWorkspaceFailure } from '../../i18n/node-workspace'

/** Original diagnostics are leaf text, never mixed into the native summary. */
export default function NodeWorkspaceFailureView({ failure }: { failure: NodeWorkspaceFailure | null }) {
  const { lang } = useTranslation()
  if (!failure) return null
  const diagnostic = authorSaveOriginalDiagnostic(failure.cause)
  return <div role="alert" className="space-y-1 text-xs text-error">
    <p>{nodeWorkspaceFailureText(lang, failure.cause, failure.key)}</p>
    {diagnostic && <details data-node-original-diagnostic><summary className="cursor-pointer">{nodeWorkspaceTranslator(lang)('originalDiagnostic')}</summary><pre dir="auto" className="max-h-32 overflow-auto whitespace-pre-wrap">{diagnostic}</pre></details>}
  </div>
}
