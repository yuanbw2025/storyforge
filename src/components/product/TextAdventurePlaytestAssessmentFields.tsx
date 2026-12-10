import type { TextAdventurePlaytestAssessmentDraft } from '../../lib/product-production/playtest-assessment'

const ratingLabels = [
  ['comprehension', '目标与规则理解', 'Understanding goals and rules'],
  ['pacing', '节奏', 'Pacing'],
  ['agency', '选择能动性', 'Agency'],
  ['emotionalImpact', '情绪触达', 'Emotional impact'],
] as const
const feedbackLabels = [
  ['comprehensionObstacles', '理解障碍', 'Obstacles to understanding'],
  ['boringMoments', '无聊或拖沓点', 'Slow or boring moments'],
  ['errors', '错误或异常', 'Errors or unexpected behavior'],
  ['choiceExperience', '选择与后果感受', 'Choices and consequences'],
  ['endingFeedback', '结局反馈', 'Ending feedback'],
] as const

export function TextAdventurePlaytestAssessmentFields({ draft, onChange, zh = true }: {
  draft: TextAdventurePlaytestAssessmentDraft
  onChange: (draft: TextAdventurePlaytestAssessmentDraft) => void
  zh?: boolean
}) {
  const field = 'rounded border border-border bg-bg-base p-2'
  return <div className="space-y-3 text-xs">
    <fieldset>
      <legend>{zh ? '1–5 分主观评价（3 分为最低通过线）' : 'Ratings from 1 to 5. The passing score is 3.'}</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{ratingLabels.map(([key, chinese, english]) => {
        const label = zh ? chinese : english
        return <label key={key} className="grid gap-1"><span>{label}</span>
          <select aria-label={label} value={draft.ratings[key]} className={field}
            onChange={event => onChange({ ...draft, ratings: { ...draft.ratings, [key]: Number(event.currentTarget.value) } })}>
            <option value={0}>{zh ? '请选择' : 'Select'}</option>
            {[1, 2, 3, 4, 5].map(score => <option key={score} value={score}>{zh ? `${score} 分` : score}</option>)}
          </select>
        </label>
      })}</div>
    </fieldset>
    <div className="grid gap-3 md:grid-cols-2">{feedbackLabels.map(([key, chinese, english]) => <label key={key} className="grid gap-1">
      <span>{zh ? `${chinese}（没有时明确写“无”）` : `${english} (enter “None” if applicable)`}</span>
      <textarea value={draft.feedback[key]} rows={2} maxLength={2000} className={field}
        onChange={event => onChange({ ...draft, feedback: { ...draft.feedback, [key]: event.currentTarget.value } })} />
    </label>)}</div>
    <label className="grid gap-1">
      <span>{zh ? '尚未关闭的阻断问题（每行一项，没有时留空）' : 'Open blocking issues (one per line)'}</span>
      <textarea value={draft.blockingIssuesText} rows={2} maxLength={4000} className={field}
        onChange={event => onChange({ ...draft, blockingIssuesText: event.currentTarget.value })} />
    </label>
    <label className="grid gap-1">
      <span>{zh ? '补充说明（可选）' : 'Additional notes (optional)'}</span>
      <textarea value={draft.note} rows={2} maxLength={4000} className={field}
        onChange={event => onChange({ ...draft, note: event.currentTarget.value })} />
    </label>
  </div>
}
