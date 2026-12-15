import { useTranslation } from '../../i18n'
import { displayLocalSave } from '../../i18n/local-save'
import { historyUIFailureText, historyUIOriginalDiagnostic, type HistoryUIFailure } from '../../i18n/history-ui-failure'

export default function HistoryFailure({ failure, className = 'text-xs text-error' }: { failure: HistoryUIFailure; className?: string }) {
  const { lang } = useTranslation(), diagnostic = historyUIOriginalDiagnostic(failure)
  return <div role="alert" className={className}>
    <p>{historyUIFailureText(lang, failure)}</p>
    {diagnostic !== undefined && <details className="mt-1 text-xs text-text-muted"><summary>{displayLocalSave(lang, 'originalDiagnostic')}</summary><pre data-i18n-original-diagnostic="history" className="whitespace-pre-wrap break-words">{diagnostic}</pre></details>}
  </div>
}
