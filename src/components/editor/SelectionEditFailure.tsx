import { ProjectCopyError } from '../../i18n/project-copy-value'
import { projectUiMessageText } from '../../i18n/project-message-state'
import { useTranslation } from '../../i18n'
import { displaySelectionEditFailure, selectionEditDiagnostic } from '../../i18n/selection-edit'

export default function SelectionEditFailure({ cause }: { cause: unknown }) {
  const { lang, t } = useTranslation()
  if (cause instanceof ProjectCopyError) return <div role="alert" className="mb-2 text-xs text-error">
    <p>{projectUiMessageText(cause, lang)}</p>
  </div>
  const diagnostic = selectionEditDiagnostic(cause)
  return <div role="alert" className="mb-2 text-xs text-error">
    <p>{displaySelectionEditFailure(lang, cause)}</p>
    {diagnostic && <details className="mt-1"><summary className="cursor-pointer">{t('startup.diagnostics')}</summary>
      <pre data-i18n-original-diagnostic="selection-edit" className="whitespace-pre-wrap break-words">{diagnostic}</pre>
    </details>}
  </div>
}
