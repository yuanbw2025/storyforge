import { useTranslation } from '../../i18n'
import { displayWorldEngine, worldEngineFailureText, worldEngineOriginalDiagnostic, type WorldEngineFailure } from '../../i18n/world-engine'

export default function WorldEngineIssueMessage({ failure }: { failure: WorldEngineFailure }) {
  const { lang } = useTranslation()
  const diagnostic = worldEngineOriginalDiagnostic(failure.cause)
  return <><span>{worldEngineFailureText(lang, failure)}</span>{diagnostic !== undefined && <details className="mt-2 text-xs text-text-muted">
    <summary>{displayWorldEngine(lang, 'originalDiagnostic')}</summary>
    <pre className="whitespace-pre-wrap break-words" data-i18n-origin="original-diagnostic">{diagnostic}</pre>
  </details>}</>
}
