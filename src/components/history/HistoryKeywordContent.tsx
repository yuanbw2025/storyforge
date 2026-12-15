import { useState } from 'react'
import type { Project } from '../../lib/types'
import type { HistoryKeywordDraftSetV1 } from '../../lib/history/keyword-drafts'
import { HISTORY_KEYWORD_CONTENT_FIELDS_V1, parseHistoryKeywordContentV1, parseHistoryKeywordContentSnapshotV1, type HistoryKeywordContentFieldV1, type HistoryKeywordContentRequestV1, type HistoryKeywordContentV1 } from '../../lib/history/keyword-content'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useMasterCopilot } from '../agent/useMasterCopilot'
import type { HistoryUIFailure } from '../../i18n/history-ui-failure'
import { HistoryUIGuardErrorV1 } from '../../lib/history/ui-errors'
import { formatNumber } from '../../i18n/format'
import HistoryFailure from './HistoryFailure'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import PromptRunPanel from '../shared/PromptRunPanel'
import { CInput, CTextarea } from '../shared/CompositionInput'
import { getLang, useTranslation } from '../../i18n'
import { historyUITranslator, historyDisplayTime, historyContentFieldLabel } from '../../i18n/history-ui'

export default function HistoryKeywordContent({ project, worldGroupId, value, activeId, formalIds, disabled, transfer }: {
  project: Project; worldGroupId: number | null; value: HistoryKeywordDraftSetV1; activeId: string | null; formalIds: string[]; disabled: boolean
  transfer: (action: () => Promise<boolean | undefined>) => Promise<boolean>
}) {
  const { lang } = useTranslation(), t = historyUITranslator(lang)
  const copilot = useMasterCopilot({ project, worldGroupId, historyAuthoring: true })
  const [fields,setFields] = useState<HistoryKeywordContentFieldV1[]>(['description']), [singleField,setSingleField] = useState<HistoryKeywordContentFieldV1>('description')
  const [mode,setMode] = useState<HistoryKeywordContentRequestV1['mode']>('fill-empty'), [hint,setHint] = useState(''), [failure,setFailure] = useState<HistoryUIFailure|null>(null), [preview,setPreview] = useState<HistoryKeywordContentRequestV1|null>(null)
  const report = (cause: unknown) => setFailure({ cause, fallback: 'operationFailed' })
  const [parameterValues,setParameterValues] = useState<Record<string,unknown>>({}), [systemOverride,setSystemOverride] = useState<string|null>(null), [userOverride,setUserOverride] = useState<string|null>(null)
  const candidate = copilot.pendingCandidates.find(row=>row.payload.skillId==='world-origin.history-keyword-content')
  let data: HistoryKeywordContentV1|null = null, parseFailure: HistoryUIFailure|null=null
  if(candidate)try{data=parseHistoryKeywordContentV1(candidate.event.content,parseHistoryKeywordContentSnapshotV1(candidate.payload.baseSnapshot).request)}catch(cause){parseFailure={ cause, fallback: 'candidateParseFailed' }}
  const blocked=disabled||copilot.busy||copilot.loading, otherPending=copilot.pendingCandidates.some(row=>row!==candidate)
  const previous=copilot.events.flatMap(event=>{if(event.kind!=='candidate'||event.id===candidate?.event.id)return [];try{const payload=JSON.parse(event.payload);if(payload.skillId!=='world-origin.history-keyword-content')return [];const snapshot=parseHistoryKeywordContentSnapshotV1(payload.baseSnapshot);return [{event,snapshot,data:parseHistoryKeywordContentV1(event.content,snapshot.request)}]}catch{return []}})
  const prepare=(single:boolean, oneField?:HistoryKeywordContentFieldV1)=>{
    setFailure(null)
    const targets=value.drafts.filter(row=>!row.deleted&&!formalIds.includes(row.draftId)&&(single?row.draftId===activeId:row.selected)).flatMap(row=>{
      const wanted=(oneField?[oneField]:fields).filter(field=>mode==='rewrite'||!(row[field]??'').trim())
      return wanted.length?[{draftId:row.draftId,fields:wanted}]:[]
    })
    if(!targets.length||targets.some(target=>!value.drafts.find(row=>row.draftId===target.draftId)?.keyword.trim())){report(new HistoryUIGuardErrorV1('contentInvalidTargets'));return}
    setPreview({mode,targets})
  }
  const run = async () => {
    if (!preview) return
    setFailure(null)
    try {
      const request = preview
      const text = historyUITranslator(getLang())
      const submit = copilot.prepareTargetedRequest(text('requestKeywordContent'),{
        id:`history-content-${crypto.randomUUID()}`,agentId:'world-origin',skillId:'world-origin.history-keyword-content',instruction:hint||text('keywordContentDefault'),historyKeywordContentRequest:request,
        promptExecution:{version:1,moduleKey:'history.keyword-content',parameterValues,...(systemOverride===null?{}:{systemOverride}),...(userOverride===null?{}:{userOverride})},
      })
      await flushPendingEditsV1()
      setPreview(null)
      await submit()
    } catch (cause) { report(cause) }
  }
  const change=(edit:(current:HistoryKeywordContentV1)=>HistoryKeywordContentV1)=>{
    if(!candidate)return
    try{const snapshot=parseHistoryKeywordContentSnapshotV1(candidate.payload.baseSnapshot), current=parseHistoryKeywordContentV1(copilot.readVisibleCandidateDraft(candidate.event.id!)?.rawValue??candidate.event.content,snapshot.request);void copilot.updateCandidate(candidate.event.id!,JSON.stringify(edit(current))).catch(report)}catch(cause){report(cause)}
  }
  const requestedFields=candidate&&data?parseHistoryKeywordContentSnapshotV1(candidate.payload.baseSnapshot).request.targets.reduce((sum,row)=>sum+row.fields.length,0):0
  const returnedFields=data?.patches.reduce((sum,row)=>sum+Object.keys(row.values).length,0)??0
  const shownFailure = failure ?? (copilot.error ? { cause: copilot.errorCause ?? copilot.error, fallback: 'operationFailed' as const } : null) ?? parseFailure
  return <section aria-label={t('keywordContentSection')} className="mb-4 rounded border border-border p-3 text-xs">
    <h3 className="mb-2 font-medium">{t('generateEntryContent')}</h3><p className="mb-2 text-text-muted">{t('entryContentHelp')}</p>
    {shownFailure&&<HistoryFailure failure={shownFailure} className="mb-2 text-error"/>}
    {!candidate?<>
      <fieldset disabled={blocked} className="min-w-0 space-y-2">
        <div className="flex flex-wrap gap-3">{Object.keys(HISTORY_KEYWORD_CONTENT_FIELDS_V1).map(key=>key as HistoryKeywordContentFieldV1).map(field=><label key={field}><input type="checkbox" aria-label={t('generateFieldAria', { label: historyContentFieldLabel(lang, field) })} checked={fields.includes(field as HistoryKeywordContentFieldV1)} onChange={event=>setFields(previous=>event.target.checked?[...previous,field as HistoryKeywordContentFieldV1]:previous.filter(item=>item!==field))}/>{historyContentFieldLabel(lang, field)}</label>)}</div>
        <label className="block min-w-0">{t('methodLabel')}<select aria-label={t('entryContentMethod')} className="mt-1 block w-full min-w-0 rounded border border-border bg-bg-base p-1" value={mode} onChange={event=>{setMode(event.target.value as typeof mode);setPreview(null)}}><option value="fill-empty">{t('contentModeFill')}</option><option value="rewrite">{t('contentModeRewrite')}</option></select></label>
        <CInput aria-label={t('entryContentHint')} value={hint} onChange={event=>setHint(event.target.value)} placeholder={t('extraRequirements')} className="w-full"/>
        <div className="flex flex-wrap items-center gap-3"><button disabled={otherPending} onClick={()=>prepare(false)} className="text-accent">{t('generateSelectedEntries')}</button><button disabled={otherPending} onClick={()=>prepare(true)} className="text-accent">{t('generateCurrentEntry')}</button><select aria-label={t('singleFieldTarget')} value={singleField} onChange={event=>setSingleField(event.target.value as HistoryKeywordContentFieldV1)} className="rounded border border-border bg-bg-base p-1">{Object.keys(HISTORY_KEYWORD_CONTENT_FIELDS_V1).map(key=>key as HistoryKeywordContentFieldV1).map(field=><option key={field} value={field}>{historyContentFieldLabel(lang, field)}</option>)}</select><button disabled={otherPending} onClick={()=>prepare(true,singleField)}>{t('generateCurrentField')}</button></div>
      </fieldset>
      {otherPending&&<p className="mt-2 text-text-muted">{t('handleOtherCandidates')}</p>}
      <PromptRunPanel moduleKey="history.keyword-content" parameterValues={parameterValues} onParamChange={setParameterValues} systemOverride={systemOverride} onSystemOverrideChange={setSystemOverride} userOverride={userOverride} onUserOverrideChange={setUserOverride}/>
      {preview&&<div role="region" aria-label={t('entryGenerationScope')} className="my-2 rounded border border-border p-2"><p>{t(preview.mode==='fill-empty'?'previewFillDrafts':'previewRewriteDrafts', { count: formatNumber(lang, preview.targets.length) })}</p>{preview.targets.map(target=><p key={target.draftId}>{t('entryFields', { keyword: value.drafts.find(row=>row.draftId===target.draftId)?.keyword ?? '', fields: target.fields.map(field=>historyContentFieldLabel(lang, field)).join(t('fieldListSeparator')) })}</p>)}<p className="mt-1 text-text-muted">{t('entryScopeHelp')}</p><button disabled={blocked||otherPending} className="mr-3 mt-2 text-accent" onClick={()=>{void run()}}>{t('confirmGenerateFields')}</button><button onClick={()=>setPreview(null)}>{t('cancelGeneration')}</button></div>}
      <div className="mt-2 flex gap-3">{copilot.busy&&<button onClick={copilot.stop}>{t('stopEntryGeneration')}</button>}{copilot.recoveryAvailable&&<button disabled={blocked} onClick={()=>{void copilot.resume().catch(report)}}>{t('resumeEntryGeneration')}</button>}</div>
    </>:<>
      <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope} draftState={copilot.readCandidateLocalDraftState(candidate.event.id!)} busy={copilot.busy} onRetry={()=>copilot.flushCandidateDraft(candidate.event.id!)}>
        {data?data.patches.map(patch=><div key={patch.draftId} className="mb-3 rounded border border-border p-2"><h4>{value.drafts.find(row=>row.draftId===patch.draftId)?.keyword??t('originalKeywordDraft')}</h4>{(Object.keys(patch.values) as HistoryKeywordContentFieldV1[]).map(field=>{
          const selected=!!data!.selectedTargets?.find(row=>row.draftId===patch.draftId)?.fields.includes(field), before=parseHistoryKeywordContentSnapshotV1(candidate.payload.baseSnapshot).baseline.value.drafts.find(row=>row.draftId===patch.draftId)?.[field]??''
          return <fieldset key={field} disabled={blocked} className="mt-2"><label><input type="checkbox" aria-label={t('adoptDraftField', { keyword: value.drafts.find(row=>row.draftId===patch.draftId)?.keyword??t('originalDraft'), label: historyContentFieldLabel(lang, field) })} checked={selected} onChange={event=>{const checked=event.target.checked;change(current=>{const all=current.selectedTargets??[], previous=all.find(row=>row.draftId===patch.draftId)?.fields??[], next=checked?[...previous,field]:previous.filter(item=>item!==field);return {...current,selectedTargets:[...all.filter(row=>row.draftId!==patch.draftId),...(next.length?[{draftId:patch.draftId,fields:next}]:[])]}})}}/>{t('fieldSuggestionPending', { label: historyContentFieldLabel(lang, field) })}</label>{before&&<details className="my-1 text-text-muted"><summary>{t('compareOriginalField')}</summary><p data-i18n-original-text="history-keyword-baseline" className="whitespace-pre-wrap">{before}</p></details>}<CTextarea aria-label={t('draftFieldCandidate', { keyword: value.drafts.find(row=>row.draftId===patch.draftId)?.keyword??t('originalDraft'), label: historyContentFieldLabel(lang, field) })} value={patch.values[field]??''} rows={3} className="mt-1 w-full" onChange={event=>{const text=event.target.value;change(current=>({...current,patches:current.patches.map(row=>row.draftId===patch.draftId?{...row,values:{...row.values,[field]:text}}:row)}))}}/></fieldset>
        })}</div>):<CTextarea aria-label={t('entryRawCandidate')} rows={8} value={candidate.event.content} className="w-full" onChange={event=>{void copilot.updateCandidate(candidate.event.id!,event.target.value).catch(report)}}/>}
      </CandidateSaveFeedback>
      <p className="mb-2 text-text-muted">{t('entryFieldsReturnedHelp', { returned: formatNumber(lang, returnedFields), requested: formatNumber(lang, requestedFields) })}</p>
      <div className="flex justify-end gap-3"><button disabled={blocked} onClick={()=>{void transfer(()=>copilot.rejectCandidate(candidate))}}>{t('discardEntryBatch')}</button><button disabled={blocked||!data?.selectedTargets?.length} onClick={()=>{void transfer(()=>copilot.adoptCandidate(candidate))}} className="text-accent disabled:opacity-40">{t('adoptFieldsToDrafts')}</button></div>
    </>}
    {!!previous.length&&<details className="mt-3 text-text-muted"><summary>{t('previousEntryCandidates', { count: formatNumber(lang, previous.length) })}</summary>{previous.map(({event,snapshot,data:past})=><details key={event.id} className="mt-2"><summary>{t('entryContentAtTime', { time: historyDisplayTime(lang, event.createdAt), returned: formatNumber(lang, past.patches.reduce((sum,row)=>sum+Object.keys(row.values).length,0)), requested: formatNumber(lang, snapshot.request.targets.reduce((sum,row)=>sum+row.fields.length,0)) })}</summary>{past.patches.map(patch=><div key={patch.draftId}>{(Object.entries(patch.values) as [HistoryKeywordContentFieldV1,string][]).map(([field,text])=><p key={field} className="mt-2 whitespace-pre-wrap"><strong>{snapshot.baseline.value.drafts.find(row=>row.draftId===patch.draftId)?.keyword} · {historyContentFieldLabel(lang, field)}</strong>{t('fieldOriginalText', { text })}</p>)}</div>)}</details>)}</details>}
  </section>
}
