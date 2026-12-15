import { useTranslation } from '../../i18n'
import { displayQualityReview, displayQualityReviewFailure, qualityReviewDiagnostic, type QualityReviewFailureNotice } from '../../i18n/quality-review'

export default function QualityReviewFailure({ notice, onRetry, disabled }: { notice: QualityReviewFailureNotice; onRetry?: () => void; disabled?: boolean }) {
  const { lang, t } = useTranslation()
  const diagnostic = qualityReviewDiagnostic(notice.cause)
  return <div role="alert" data-testid="quality-review-failure" className="mb-3 min-w-0 break-words rounded-lg bg-error/10 px-3 py-2 text-xs text-error">
    <p>{displayQualityReviewFailure(lang, notice)}</p>
    {diagnostic && <details className="mt-1"><summary className="cursor-pointer">{t('startup.diagnostics')}</summary><pre data-i18n-original-diagnostic="quality-review" className="whitespace-pre-wrap break-words">{diagnostic}</pre></details>}
    {onRetry && <button type="button" className="mt-2 max-w-full rounded border border-border px-3 py-2 disabled:opacity-50" disabled={disabled} onClick={onRetry}>{displayQualityReview(lang, 'retryRead')}</button>}
  </div>
}
