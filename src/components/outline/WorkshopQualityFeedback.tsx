import { useTranslation } from '../../i18n'
import { workshopUiTranslatorV1 } from '../../i18n/outline-workshop-ui-source'
import { workshopAdvisoryCategoryV1, workshopIssuePresentationV1 } from '../../i18n/outline-workshop-ui'
import { hasWorkshopDefaultCategoryV1 } from '../../lib/outline/workshop-presentation'
import type { WorkshopQualityEvaluation } from '../../lib/outline/workshop'
import { displayLocalSave } from '../../i18n/local-save'

export default function WorkshopQualityFeedback({ quality }: { quality: WorkshopQualityEvaluation }) {
  const { lang } = useTranslation(), u = workshopUiTranslatorV1(lang)
  return <div className="space-y-2">
    {quality.gate.issues.length > 0 && <div className="rounded border border-error/30 bg-error/10 p-3 text-xs text-error">
      <p className="font-medium">{u('blocked')}</p>
      <ul className="mt-1 list-disc space-y-1 pl-4">{quality.gate.issues.map(issue => {
        const display = workshopIssuePresentationV1(lang, issue)
        return <li key={issue.code}>{display.parts.map((part, index) => part.original
          ? <span key={index} data-i18n-original-content="workshop-quality-evidence">{part.text}</span> : part.text)}
          {display.diagnostic !== undefined && <details className="mt-1 text-xs text-text-muted"><summary>{displayLocalSave(lang, 'originalDiagnostic')}</summary><pre data-i18n-original-diagnostic="workshop-quality" className="whitespace-pre-wrap break-words">{display.diagnostic}</pre></details>}
        </li>
      })}</ul>
    </div>}
    {quality.advisories.length > 0 && <div className="rounded border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
      <p className="font-medium">{u('advisories')}</p>
      <ul className="mt-1 list-disc space-y-1 pl-4">{quality.advisories.map((item, index) => <li key={`${item.category}-${index}`}>
        {hasWorkshopDefaultCategoryV1(item) ? workshopAdvisoryCategoryV1(lang, item) : <span data-i18n-original-content="workshop-advisory-category">{item.category}</span>}
        {u('advisorySeparator')}<span data-i18n-original-content="workshop-advisory-reason">{item.reason}</span>
        {item.suggestion && <>{u('suggestionPrefix')}<span data-i18n-original-content="workshop-advisory-suggestion">{item.suggestion}</span></>}
      </li>)}</ul>
    </div>}
  </div>
}
