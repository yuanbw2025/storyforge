import { useTranslation } from '../../i18n'
import { displayPromptFailure, promptOriginalDiagnostic, type PromptFailureKey } from '../../i18n/prompt-failure'

export default function PromptFailure({ cause, kind = 'configurationFailed' }: { cause: unknown; kind?: PromptFailureKey }) {
  const { lang, t } = useTranslation()
  const diagnostic = promptOriginalDiagnostic(cause)
  return <div role="alert" className="text-warning">
    <p>{displayPromptFailure(lang, kind, cause)}</p>
    {diagnostic && <details className="mt-1">
      <summary className="cursor-pointer">{t('startup.diagnostics')}</summary>
      <pre data-i18n-original-diagnostic="prompt" className="mt-1 whitespace-pre-wrap break-words">{diagnostic}</pre>
    </details>}
  </div>
}
