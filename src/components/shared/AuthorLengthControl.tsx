import {
  AUTOMATIC_AUTHOR_LENGTH_V1, authorLengthFromControlV1, parseTaskLengthPlanV1,
  type AuthorLengthControlValueV1, type AuthorLengthNoticeKeyV1,
} from '../../lib/ai/author-length-intent'
import type { LengthBasisV1, TaskLengthPlanV1 } from '../../lib/types/agent-run'
import { useTranslation } from '../../i18n'
import { authorLengthDiagnostic, displayAuthorLength, displayAuthorLengthFailure, type AuthorLengthKey } from '../../i18n/author-length'
import { describeProseLengthPlan, translateProseGeneration } from '../../i18n/prose-generation'
import type { MessageParams } from '../../i18n/types'

function AuthorLengthFailure({ cause }: { cause: unknown }) {
  const { lang, t } = useTranslation(), diagnostic = authorLengthDiagnostic(cause)
  return <div role="alert" className="break-words text-xs text-error">
    <p>{displayAuthorLengthFailure(lang, cause)}</p>
    {diagnostic && <details className="mt-1"><summary className="cursor-pointer">{t('startup.diagnostics')}</summary>
      <pre className="whitespace-pre-wrap break-words" data-i18n-original-diagnostic="author-length">{diagnostic}</pre>
    </details>}
  </div>
}

export function AuthorLengthProgress({ rounds, count, status }: { rounds: number; count: number; status: string }) {
  const { lang } = useTranslation()
  return <p role="status" className="break-words text-xs text-text-secondary">
    {displayAuthorLength(lang, 'progressDrafts', { rounds, count })}
    {status === 'revise-length' ? ' ' + displayAuthorLength(lang, 'progressAdjust') : ''}
  </p>
}

export default function AuthorLengthControl({ value, onChange, disabled = false, basis = 'final-text', allowBasisChoice = false, plan, noticeKey, chapterCounting = false }: {
  value: AuthorLengthControlValueV1
  onChange: (value: AuthorLengthControlValueV1) => void
  disabled?: boolean
  basis?: LengthBasisV1
  allowBasisChoice?: boolean
  plan?: TaskLengthPlanV1 | null
  noticeKey?: AuthorLengthNoticeKeyV1 | null
  chapterCounting?: boolean
}) {
  const { lang } = useTranslation()
  const text = (key: AuthorLengthKey, params?: MessageParams) => displayAuthorLength(lang, key, params)
  // Hidden basis controls cannot keep a stale counting mode from an earlier operation.
  const effective = allowBasisChoice ? value : { ...value, basis }
  const change = (next: AuthorLengthControlValueV1) => onChange({ ...next, basis: allowBasisChoice ? next.basis ?? basis : basis })
  let failed = false, failure: unknown, description = '', verified: TaskLengthPlanV1 | undefined
  try {
    authorLengthFromControlV1(effective, basis)
    if (plan) {
      verified = parseTaskLengthPlanV1(plan)
      description = describeProseLengthPlan(lang, verified, { includeComponents: false })
    }
  } catch (cause) { failed = true; failure = cause }
  const amount = (key: 'targetWords' | 'minWords' | 'maxWords', label: string) => <label className="flex min-w-0 max-w-full flex-wrap items-center gap-1 text-xs">
    {label}<input type="number" min={1} step={1} value={value[key] ?? ''} disabled={disabled}
      aria-label={label} className="w-28 max-w-full rounded border border-border bg-bg-base px-2 py-1"
      onChange={event => change({ ...effective, [key]: Number.isSafeInteger(event.target.valueAsNumber) ? event.target.valueAsNumber : null })} />
  </label>
  return <div className="min-w-0 space-y-1">
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex min-w-0 max-w-full flex-wrap items-center gap-1 text-xs">{text('length')}<select aria-label={text('arrangement')} disabled={disabled} value={value.mode}
        className="min-w-0 max-w-full rounded border border-border bg-bg-base px-2 py-1"
        onChange={event => change({ ...AUTOMATIC_AUTHOR_LENGTH_V1, basis: effective.basis ?? basis, mode: event.target.value as AuthorLengthControlValueV1['mode'] })}>
        <option value="automatic">{text('modeAutomatic')}</option><option value="approximate">{text('modeApproximate')}</option>
        <option value="exact">{text('modeExact')}</option><option value="range">{text('modeRange')}</option>
        <option value="at-least">{text('modeAtLeast')}</option><option value="at-most">{text('modeAtMost')}</option>
      </select></label>
      {(value.mode === 'approximate' || value.mode === 'exact') && amount('targetWords', text('target'))}
      {(value.mode === 'range' || value.mode === 'at-least') && amount('minWords', text('minimum'))}
      {(value.mode === 'range' || value.mode === 'at-most') && amount('maxWords', text('maximum'))}
      {allowBasisChoice && <select aria-label={text('countingBasis')} disabled={disabled} value={effective.basis ?? basis}
        className="min-w-0 max-w-full rounded border border-border bg-bg-base px-2 py-1 text-xs"
        onChange={event => change({ ...effective, basis: event.target.value as LengthBasisV1 })}>
        <option value="additional-text">{text('basisAdditional')}</option><option value="final-text">{text('basisFinal')}</option>
      </select>}
    </div>
    {failed ? <AuthorLengthFailure cause={failure} /> : verified ? <div role="status" className="break-words text-xs text-text-secondary">
      <p>{description}</p>
      {verified.mode === 'automatic' && verified.components.length > 0 && <ul className="mt-1 space-y-1">
        {verified.components.map(part => <li key={part.componentKey} className="break-words">
          <code aria-label={text('componentIdentifier')} data-i18n-original-value="length-component" className="break-all">{part.componentKey}</code>{': '}
          {part.referenceWords === null ? translateProseGeneration(lang, 'componentNatural') : translateProseGeneration(lang, 'componentReference', { count: part.referenceWords, countText: String(part.referenceWords) })}
        </li>)}
      </ul>}
    </div> : <p className="break-words text-xs text-text-secondary">{text('helpAutomatic')}</p>}
    {noticeKey && <p role={noticeKey.startsWith('error') ? 'alert' : 'status'} className={`break-words text-xs ${noticeKey.startsWith('error') ? 'text-error' : 'text-warning'}`}>{text(noticeKey)}</p>}
    <p className="break-words text-xs text-text-muted">{text('helpCounter')}</p>
    {chapterCounting && <p className="break-words text-xs text-text-muted">{text('chapterCounting')}</p>}
  </div>
}
