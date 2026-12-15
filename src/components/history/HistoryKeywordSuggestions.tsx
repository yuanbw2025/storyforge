import { useState } from 'react'
import type { Project } from '../../lib/types'
import HistoryEraInput from './HistoryEraInput'
import { getLang, useTranslation } from '../../i18n'
import { historyUITranslator, historyDisplayTime, historyCategoryOptions, historyCategoryLabel } from '../../i18n/history-ui'
import { allocateHistoryKeywordSuggestionIdsV1, parseHistoryKeywordSuggestionsV1, parseHistoryKeywordSuggestionsSnapshotV1, type HistoryKeywordSuggestionsV1, type HistoryKeywordSuggestionV1 } from '../../lib/history/keyword-suggestions'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useMasterCopilot } from '../agent/useMasterCopilot'
import type { HistoryUIFailure } from '../../i18n/history-ui-failure'
import { formatNumber } from '../../i18n/format'
import HistoryFailure from './HistoryFailure'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import PromptRunPanel from '../shared/PromptRunPanel'
import { CInput, CTextarea } from '../shared/CompositionInput'

export default function HistoryKeywordSuggestions({ project, worldGroupId, disabled, transfer }: {
  project: Project; worldGroupId: number | null; disabled: boolean; transfer: (action: () => Promise<boolean | undefined>) => Promise<boolean>
}) {
  const { lang } = useTranslation(), t = historyUITranslator(lang)
  const copilot = useMasterCopilot({ project, worldGroupId, historyAuthoring: true })
  const [hint,setHint] = useState(''), [count,setCount] = useState(12), [failure,setFailure] = useState<HistoryUIFailure|null>(null)
  const report = (cause: unknown) => setFailure({ cause, fallback: 'operationFailed' })
  const [parameterValues,setParameterValues] = useState<Record<string,unknown>>({}), [systemOverride,setSystemOverride] = useState<string|null>(null), [userOverride,setUserOverride] = useState<string|null>(null)
  const candidate = copilot.pendingCandidates.find(row => row.payload.skillId === 'world-origin.history-keyword-suggestions')
  let data: HistoryKeywordSuggestionsV1 | null = null, parseFailure: HistoryUIFailure | null = null
  if (candidate) {
    try { data = parseHistoryKeywordSuggestionsV1(candidate.event.content,parseHistoryKeywordSuggestionsSnapshotV1(candidate.payload.baseSnapshot).request) }
    catch (cause) { parseFailure = { cause, fallback: 'candidateParseFailed' } }
  }
  const update = (change: (value: HistoryKeywordSuggestionsV1) => HistoryKeywordSuggestionsV1) => {
    if (!candidate) return
    try {
      const snapshot = parseHistoryKeywordSuggestionsSnapshotV1(candidate.payload.baseSnapshot)
      const current = parseHistoryKeywordSuggestionsV1(copilot.readVisibleCandidateDraft(candidate.event.id!)?.rawValue ?? candidate.event.content,snapshot.request)
      void copilot.updateCandidate(candidate.event.id!,JSON.stringify(change(current))).catch(report)
    } catch(cause) {report(cause)}
  }
  const edit = (id: string, patch: Partial<HistoryKeywordSuggestionV1>) => update(current=>({...current,suggestions:current.suggestions.map(row=>row.draftId===id?{...row,...patch}:row)}))
  const run = async () => {
    setFailure(null)
    try {
      const text = historyUITranslator(getLang())
      const submit = copilot.prepareTargetedRequest(text('requestKeywordSuggestions'),{
        id:`history-keywords-${crypto.randomUUID()}`,agentId:'world-origin',skillId:'world-origin.history-keyword-suggestions',instruction:hint || text('keywordSuggestionsDefault'),
        historyKeywordSuggestionRequest:{draftIds:allocateHistoryKeywordSuggestionIdsV1(count)},
        promptExecution:{version:1,moduleKey:'history.keyword-suggestions',parameterValues,...(systemOverride===null?{}:{systemOverride}),...(userOverride===null?{}:{userOverride})},
      })
      await flushPendingEditsV1()
      await submit()
    } catch (cause) { report(cause) }
  }
  const blocked = disabled || copilot.busy || copilot.loading
  const otherPending = copilot.pendingCandidates.some(row=>row!==candidate)
  const old = copilot.events.flatMap(event=>{
    if(event.kind!=='candidate'||event.id===candidate?.event.id)return []
    try {
      const payload=JSON.parse(event.payload)
      if(payload.skillId!=='world-origin.history-keyword-suggestions')return []
      return [{event,data:parseHistoryKeywordSuggestionsV1(event.content,parseHistoryKeywordSuggestionsSnapshotV1(payload.baseSnapshot).request)}]
    } catch {return []}
  })
  const shownFailure = failure ?? (copilot.error ? { cause: copilot.errorCause ?? copilot.error, fallback: 'operationFailed' as const } : null) ?? parseFailure
  return <section aria-label={t('keywordSuggestionsSection')} className="mb-4 rounded border border-border p-3 text-xs">
    <h3 className="mb-2 font-medium">{t('recommendKeywords')}</h3>
    <p className="mb-2 text-text-muted">{t('suggestionHelp')}</p>
    {shownFailure&&<HistoryFailure failure={shownFailure} className="mb-2 text-error"/>}
    {!candidate?<>
      <div className="flex flex-wrap items-end gap-3"><label className="min-w-0 flex-1">{t('suggestionDirectionLabel')}<CInput aria-label={t('suggestionDirectionAria')} value={hint} onChange={event=>setHint(event.target.value)} className="mt-1 w-full"/></label><label>{t('maxSuggestionsBatch')}<input aria-label={t('maxSuggestionsBatch')} type="number" min={1} max={1000} step={1} value={count} onChange={event=>setCount(Number(event.target.value))} className="ml-2 w-20 rounded border border-border bg-bg-base p-1"/></label></div>
      <PromptRunPanel moduleKey="history.keyword-suggestions" parameterValues={parameterValues} onParamChange={setParameterValues} systemOverride={systemOverride} onSystemOverrideChange={setSystemOverride} userOverride={userOverride} onUserOverrideChange={setUserOverride}/>
      {otherPending&&<p className="my-2 text-text-muted">{t('otherCandidatesBeforeSuggest')}</p>}
      <div className="mt-2 flex flex-wrap justify-end gap-3">{copilot.busy&&<button onClick={copilot.stop}>{t('stopSuggestions')}</button>}{copilot.recoveryAvailable&&<button disabled={blocked} onClick={()=>{void copilot.resume().catch(report)}}>{t('resumeSuggestions')}</button>}<button disabled={blocked||otherPending} onClick={()=>{void run()}} className="text-accent disabled:opacity-40">{t(copilot.busy?'suggesting':old.length?'suggestAgain':'suggestBatch')}</button></div>
    </>:<>
      <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope} draftState={copilot.readCandidateLocalDraftState(candidate.event.id!)} busy={copilot.busy} onRetry={()=>copilot.flushCandidateDraft(candidate.event.id!)}>
        {data?<div className="space-y-2">{data.suggestions.map((row,index)=><fieldset key={row.draftId} disabled={blocked} className="rounded border border-border p-2">
          <label className="flex items-center gap-2"><input type="checkbox" aria-label={t('selectSuggestion', { index: formatNumber(lang, index + 1), keyword: row.keyword || t('unnamed') })} checked={!!data!.selectedIds?.includes(row.draftId)} onChange={event=>{const checked=event.target.checked;update(current=>({...current,selectedIds:checked?[...current.selectedIds??[],row.draftId]:(current.selectedIds??[]).filter(id=>id!==row.draftId)}))}}/>{row.keyword||t('unnamedSuggestion')}</label>
          <div className="mt-2 grid gap-2 sm:grid-cols-3"><label>{t('keywordNameLabel')}<CInput aria-label={t('suggestionKeywordAria', { index: formatNumber(lang, index + 1) })} value={row.keyword} onChange={event=>edit(row.draftId,{keyword:event.target.value})} className="mt-1 w-full"/></label><label>{t('categoryLabel')}<select aria-label={t('suggestionCategoryAria', { index: formatNumber(lang, index + 1) })} value={row.category} onChange={event=>edit(row.draftId,{category:event.target.value as HistoryKeywordSuggestionV1['category']})} className="mt-1 w-full rounded border border-border bg-bg-base p-1">{historyCategoryOptions(lang).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label>{t('eventField_era')}<HistoryEraInput aria-label={t('suggestionEraAria', { index: formatNumber(lang, index + 1) })} value={row.era} onChange={era=>edit(row.draftId,{era})} className="mt-1 w-full"/></label></div>
          <p className="mt-2 text-text-muted">{t('suggestionReason', { reason: row.reason })}</p>
        </fieldset>)}</div>:<CTextarea aria-label={t('suggestionRawCandidate')} value={candidate.event.content} rows={8} className="w-full" onChange={event=>{void copilot.updateCandidate(candidate.event.id!,event.target.value).catch(report)}}/>}
      </CandidateSaveFeedback>
      <div className="mt-3 flex justify-end gap-3"><button disabled={blocked} onClick={()=>{void transfer(()=>copilot.rejectCandidate(candidate))}}>{t('rejectSuggestionsBatch')}</button><button disabled={blocked||!data?.selectedIds?.length} className="text-accent disabled:opacity-40" onClick={()=>{void transfer(()=>copilot.adoptCandidate(candidate))}}>{t('addSuggestionsToDrafts', { count: formatNumber(lang, data?.selectedIds?.length ?? 0) })}</button></div>
    </>}
    {!!old.length&&<details className="mt-3 text-text-muted"><summary>{t('previousSuggestions', { count: formatNumber(lang, old.length) })}</summary>{old.map(({event,data:past})=><details key={event.id} className="mt-2"><summary>{t('suggestionsAtTime', { time: historyDisplayTime(lang, event.createdAt) })}</summary>{past.suggestions.map(row=><p key={row.draftId} className="mt-1"><strong>{row.keyword}</strong>{t('pastSuggestionDetails', { category: historyCategoryLabel(lang, row.category), reason: row.reason })}</p>)}</details>)}</details>}
  </section>
}
