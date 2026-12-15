import type { ReactNode } from 'react'
import type { DurableQualityReviewV1 } from '../../lib/agent/run/quality-review-durable'
import type { QualityRevisionViewV1 } from '../../lib/agent/run/quality-revision-durable'
import { htmlToPlainText } from '../../lib/utils/html'
import { useTranslation } from '../../i18n'
import { displayQualityReview, QUALITY_REVIEW_CATALOGS, type QualityReviewKey } from '../../i18n/quality-review'
import type { MessageParams } from '../../i18n/types'
import { qualityRevisionProtectionIssueV1 } from '../../lib/prose/quality-protection'

function Original({ children }: { children: ReactNode }) {
  return <span data-i18n-original-content="quality-review">{children}</span>
}

export function WholeQualityReportView({ result, selected, toggle, disabled, verificationUnavailable }: { verificationUnavailable?: boolean; result: DurableQualityReviewV1; selected: string[]; toggle: (id: string) => void; disabled: boolean }) {
  const { lang } = useTranslation()
  const q = (key: QualityReviewKey, params?: MessageParams) => displayQualityReview(lang, key, params)
  const report = result.report
  return <div className="min-w-0 space-y-3 break-words" data-testid="whole-chapter-quality-report">
    <p className={result.current && !verificationUnavailable ? 'text-xs text-text-muted' : 'text-xs text-warning'}>{q(verificationUnavailable ? 'currentSourcesUnverified' : result.current ? 'reportCurrent' : 'reportHistorical')} · {q('reportVerified')}</p>
    <p className="text-[11px] text-text-muted"><span data-i18n-original-identifier="review-model">{report.reviewer.provider} / {report.reviewer.model}</span> · {q('paragraphCount', { count: report.coverage.paragraphs })} · {q('characterCount', { count: report.coverage.utf16Length })} · {q(report.reviewer.correlatedJudge ? 'reviewerCorrelated' : 'reviewerDifferent')}{q('sentenceJoin')}{q('adviceCaveat')}</p>
    <p className="text-sm text-text-primary"><Original>{report.summary}</Original></p>
    {result.authorRequest && <details className="text-xs"><summary className="cursor-pointer text-text-muted">{q('reviewAuthorRequest')}</summary><p className="mt-2 whitespace-pre-wrap"><Original>{result.authorRequest}</Original></p></details>}
    {report.strengths.map((item, index) => <p key={index} className="text-xs text-success">{q('preservePrefix')}<Original>{item}</Original></p>)}
    {report.issues.map(issue => <section key={issue.id} className="rounded border border-border bg-bg-base p-3">
      <label className="mb-2 flex items-start gap-2 text-xs"><input type="checkbox" className="mt-0.5 shrink-0" aria-label={q('chooseIssueAria', { paragraph: issue.paragraph })} checked={selected.includes(issue.id)} disabled={disabled} onChange={() => toggle(issue.id)} />{q('chooseIssue')}</label>
      <p className="text-xs text-text-muted">{q('issuePosition', { paragraph: issue.paragraph, start: issue.start, end: issue.end })} · {q(issue.confidence === 'uncertain' ? 'uncertain' : 'advice')}</p>
      <blockquote className="my-2 border-l-2 border-accent pl-2 text-xs"><Original>{issue.quote}</Original></blockquote>
      <p className="text-xs text-text-primary"><Original>{issue.reason}</Original></p><p className="mt-1 text-xs text-text-secondary"><Original>{issue.suggestion}</Original></p>
    </section>)}
    {!report.issues.length && <p className="text-xs text-text-muted">{q('noIssues')}</p>}
  </div>
}

export function QualityRevisionScopeControls({ chapterText, extraParagraphs, protectedText, disabled, setExtraParagraphs, setProtectedText }: { chapterText: string; extraParagraphs: number[]; protectedText: string; disabled: boolean; setExtraParagraphs: (value: number[]) => void; setProtectedText: (value: string) => void }) {
  const { lang } = useTranslation()
  const q = (key: QualityReviewKey, params?: MessageParams) => displayQualityReview(lang, key, params)
  return <>
    <details className="min-w-0 break-words"><summary className="cursor-pointer text-xs">{q('extraParagraphs')}</summary><div className="mt-2 max-h-40 space-y-1 overflow-y-auto">{chapterText.split('\n').filter(line => line.trim()).map((line, index) => <label key={index} className="flex min-w-0 gap-2 text-xs"><input type="checkbox" className="shrink-0" disabled={disabled} checked={extraParagraphs.includes(index + 1)} onChange={() => setExtraParagraphs(extraParagraphs.includes(index + 1) ? extraParagraphs.filter(item => item !== index + 1) : [...extraParagraphs, index + 1])} /><span className="min-w-0">{q('paragraphPrefix', { paragraph: index + 1 })}<Original>{line}</Original></span></label>)}</div></details>
    <label className="block min-w-0 break-words text-xs">{q('protectionHelp')}<textarea data-i18n-original-input="protected-original" aria-label={q('protectionAria')} className="mt-1 w-full min-w-0 max-w-full rounded border border-border bg-bg-base p-2" value={protectedText} disabled={disabled} onChange={event => setProtectedText(event.target.value)} /></label>
  </>
}

export function QualityRevisionComparisonView({ view, children, verificationUnavailable }: { verificationUnavailable?: boolean; view: QualityRevisionViewV1; children?: ReactNode }) {
  const { lang, t } = useTranslation()
  const q = (key: QualityReviewKey, params?: MessageParams) => displayQualityReview(lang, key, params)
  const protectionBlocked = Boolean(view.protectionError) && !['completed', 'cancelled'].includes(view.state)
  const protectionIssue = protectionBlocked && Array.isArray(view.draft.plan.protectedQuotes)
    && view.draft.plan.protectedQuotes.every(quote => typeof quote === 'string')
    ? qualityRevisionProtectionIssueV1(view.draft.plan, view.draft.outputText) : null
  // Historical exact reasons remain recognized without mutating the saved view.
  // Any unrecognized diagnostic is shown only in an explicitly marked leaf.
  const knownProtection = protectionIssue && view.protectionError === QUALITY_REVIEW_CATALOGS['zh-CN'][protectionIssue] ? protectionIssue : null
  const status = view.state === 'completed' ? q('adopted') : view.state === 'cancelled' ? q('rejected')
    : protectionBlocked ? knownProtection ? `${q(knownProtection)}${q('previewOnly')}` : q('unknownProtection')
      : verificationUnavailable ? q('currentSourcesUnverified') : !view.current ? q('staleRevision') : !view.candidate || view.state !== 'awaiting_confirmation' ? q('recheckIncomplete') : q('recheckReady')
  return <div data-testid="quality-revision-preview" className="mt-4 min-w-0 space-y-3 break-words rounded border border-border p-3">
    <p className="text-sm font-medium">{q('comparison')}</p>
    <p role={protectionBlocked ? 'alert' : undefined} className={protectionBlocked ? 'text-xs text-warning' : 'text-xs text-text-muted'}>{status}</p>
    {protectionBlocked && !knownProtection && <details className="text-xs"><summary className="cursor-pointer">{t('startup.diagnostics')}</summary><pre data-i18n-original-diagnostic="quality-protection" className="whitespace-pre-wrap break-words">{view.protectionError}</pre></details>}
    {view.draft.plan.authorRequest && <details className="text-xs"><summary className="cursor-pointer text-text-muted">{q('revisionAuthorRequest')}</summary><p className="mt-2 whitespace-pre-wrap"><Original>{view.draft.plan.authorRequest}</Original></p></details>}
    <div className="grid min-w-0 gap-3 md:grid-cols-2"><div className="min-w-0"><p className="text-xs text-text-muted">{q('original')}</p><p className="whitespace-pre-wrap text-sm"><Original>{htmlToPlainText(view.draft.sourceHtml)}</Original></p></div><div className="min-w-0"><p className="text-xs text-text-muted">{q('revised')}</p><p className="whitespace-pre-wrap text-sm"><Original>{view.draft.outputText}</Original></p></div></div>
    {view.candidate?.qualityRevision?.recheck.outcomes.map(item => <p key={item.issueId} className="text-xs">{q(item.status === 'improved' ? 'improved' : item.status === 'unchanged' ? 'unchanged' : 'outcomeUncertain')}{q('outcomeJoin')}<Original>{item.reason}</Original><br />{q('evidencePrefix')}{q('quoteOpen')}<Original>{item.quote}</Original>{q('quoteClose')}</p>)}
    {view.candidate?.qualityRevision?.recheck.review.issues.map(item => <p key={item.id} className="text-xs text-warning">{q('recheckAdvice')}<Original>{item.reason}</Original> · {q('quoteOpen')}<Original>{item.quote}</Original>{q('quoteClose')}</p>)}
    {children}
  </div>
}
