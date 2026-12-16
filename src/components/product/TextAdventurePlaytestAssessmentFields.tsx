import { useProjectCopy } from '../../i18n/project-copy-react'
import type { TextAdventurePlaytestAssessmentDraft } from '../../lib/product-production/playtest-assessment'

export function TextAdventurePlaytestAssessmentFields({ draft, onChange }: {
  draft: TextAdventurePlaytestAssessmentDraft
  onChange: (draft: TextAdventurePlaytestAssessmentDraft) => void
}) {
  const copy = useProjectCopy()
  const ratingLabels = [
    ['comprehension', copy.text('/source_81b4849fd619ca66d6bde110')],
    ['pacing', copy.text('/source_b61fabd02e3f0d74c88079b2')],
    ['agency', copy.text('/source_c2bc0fd63a52596f542f0b04')],
    ['emotionalImpact', copy.text('/source_ff1bfe0e2c7ae38b6fc7a3a3')],
  ] as const
  const feedbackLabels = [
    ['comprehensionObstacles', copy.text('/source_d1a8d2a9c1c70ad2316ee482')],
    ['boringMoments', copy.text('/source_cf62f9f6d5a9c15d83730613')],
    ['errors', copy.text('/source_b8f406eda20f71aa8e152bcb')],
    ['choiceExperience', copy.text('/source_fa91fd338b7192e9b188eed3')],
    ['endingFeedback', copy.text('/source_5c7e974862250314ad16055d')],
  ] as const
  const field = 'rounded border border-border bg-bg-base p-2'
  return <div className="space-y-3 text-xs">
    <fieldset>
      <legend>{copy.text('/source_cbdd7907843ed2830895f434')}</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{ratingLabels.map(([key, label]) => (
        <label key={key} className="grid gap-1"><span>{label}</span>
          <select aria-label={label} value={draft.ratings[key]} className={field}
            onChange={event => onChange({ ...draft, ratings: { ...draft.ratings, [key]: Number(event.currentTarget.value) } })}>
            <option value={0}>{copy.text('/source_5fab2ec82cd2498999dba9e7')}</option>
            {[1, 2, 3, 4, 5].map(score => <option key={score} value={score}>{copy.text('/source_fb36be9756f7eeaa9775d575', { p0: score })}</option>)}
          </select>
        </label>
      ))}</div>
    </fieldset>
    <div className="grid gap-3 md:grid-cols-2">{feedbackLabels.map(([key, label]) => <label key={key} className="grid gap-1">
      <span>{copy.text('/source_9ad8b998e04e1d9fa6c64bec', { p0: label })}</span>
      <textarea value={draft.feedback[key]} rows={2} maxLength={2000} className={field}
        onChange={event => onChange({ ...draft, feedback: { ...draft.feedback, [key]: event.currentTarget.value } })} />
    </label>)}</div>
    <label className="grid gap-1">
      <span>{copy.text('/source_aad1874c736172ae150d8792')}</span>
      <textarea value={draft.blockingIssuesText} rows={2} maxLength={4000} className={field}
        onChange={event => onChange({ ...draft, blockingIssuesText: event.currentTarget.value })} />
    </label>
    <label className="grid gap-1">
      <span>{copy.text('/source_9b9dd306b7fef60e32242910')}</span>
      <textarea value={draft.note} rows={2} maxLength={4000} className={field}
        onChange={event => onChange({ ...draft, note: event.currentTarget.value })} />
    </label>
  </div>
}
