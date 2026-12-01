import { screenplayDialogNoticeV1 } from '../../i18n/screenplay-ui'
import { getLang, useTranslation } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { screenplayUiTextV1, screenplayFailureTextV1, screenplayUiNoticeV1 } from '../../i18n/screenplay-ui'
import { useEffect, useRef, useState } from 'react'
import type { AdaptationProject, AdaptationSourceUnit, WorkspaceScope } from '../../lib/types'
import { adoptAdaptationSourceFactsV1, adoptAdaptationCausalEdgesV1, adoptAdaptationDecisionsV1, listAdaptationAnalysisV1 } from '../../lib/adaptation/analysis'
import { confirmAdaptationBrief, saveAdaptationBriefDraft, updateScreenplayTargetSpecV1 } from '../../lib/adaptation/source-manifest'
import { adoptScreenplayBeatsV1, adoptScreenplaySceneCardsV1, listScreenplayProductionV1 } from '../../lib/screenplay/production'
import { readScreenplayAuthorDraft, saveScreenplayAuthorDraft } from '../../lib/screenplay/author-drafts'
import { queueCandidateDraftV1, flushCandidateDraftsV1 } from '../../lib/agent/candidate-draft-coordinator'
import { registerPendingDraftFlusherV1, flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { downloadJSON, exportProjectJSON } from '../../lib/export/json-export'
import { useDialog } from '../shared/Dialog'
import ScreenplayFields, { type FieldOption } from './ScreenplayFields'
export type PlanningStage = 'facts'|'edges'|'brief'|'decisions'|'beats'|'cards'|'settings'
const titles = (ownedLocale: LangCode) => ({facts:screenplayUiTextV1(ownedLocale, 'msg_7ac525d7f6'),edges:screenplayUiTextV1(ownedLocale, 'msg_73daecac2c'),brief:screenplayUiTextV1(ownedLocale, 'msg_f541bad282'),decisions:screenplayUiTextV1(ownedLocale, 'msg_821efeb148'),beats:screenplayUiTextV1(ownedLocale, 'msg_5cf57eea9a'),cards:screenplayUiTextV1(ownedLocale, 'msg_710e900a21'),settings:screenplayUiTextV1(ownedLocale, 'msg_2687799e3f')})
const keys: Record<string,string[]> = {
 facts:['stableKey','kind','statement','subjectKeys','sourceUnitKeys','confidence'],edges:['stableKey','fromFactKey','toFactKey','relation','rationale','sourceUnitKeys'],decisions:['stableKey','action','sourceFactKeys','targetKeys','rationale'],
 beats:['stableKey','sectionKey','sectionTitle','scope','episodeNumber','order','objective','conflict','turn','outcome','causalFactKeys','decisionKeys','sourceUnitKeys','estimatedSeconds'],
 cards:['stableKey','beatKey','episodeNumber','sceneNumber','order','purpose','conflict','entryState','exitState','visibleAction','informationReveal','sourceUnitKeys','estimatedSeconds'],
}
export function emptyScreenplayBrief(sourceLocale?: LangCode){const locale=sourceLocale??'zh-CN';return {version:1,coreTheme:'',dominantEmotion:'',mustKeep:[],mayCut:[],mayMerge:[],mayReorder:[],allowedAdditions:[],audience:screenplayUiTextV1(locale, sourceLocale?'defaultAudience':'msg_28c6cbe1d4'),rating:'PG-13',targetScale:screenplayUiTextV1(locale, 'msg_03a3a327af'),narrativePerspective:screenplayUiTextV1(locale, 'msg_b61e8c901b'),timeBudget:'',costLimit:screenplayUiTextV1(locale, 'msg_6bea77acef'),deviationNotes:'',unresolvedQuestions:[],assumptions:[]}}
export default function ScreenplayPlanning({scope,root,units,stage,onChanged}:{scope:WorkspaceScope;root:AdaptationProject;units:AdaptationSourceUnit[];stage:PlanningStage;onChanged:()=>Promise<void>}){
  useTranslation()

 const [value,setValue]=useState<any>(null),[options,setOptions]=useState<Record<string,FieldOption[]>>({}),[busy,setBusy]=useState(false),[failure,setError]=useState<unknown>(''),[loaded,setLoaded]=useState(false)
  const error = screenplayFailureTextV1(getLang(), failure)
 const dialog=useDialog();const edit=useRef(0);const prefix=`screenplay:${scope.workId}:`;const draftKey=`planning:${stage}:r${root.revision}`
 const freshDefaults=useRef(new Set<string>())
 const defaults=emptyScreenplayBrief(getLang())
 const displayedValue=stage==='brief'&&value?{...value,...Object.fromEntries([...freshDefaults.current].map(key=>[key,defaults[key as keyof typeof defaults]]))}:value
 useEffect(()=>registerPendingDraftFlusherV1(()=>flushCandidateDraftsV1(prefix)),[prefix])
 // Same-revision parent refreshes must not hide the editable form or discard newer input.
 useEffect(()=>{let cancelled=false;const initial=edit.current
 void Promise.all([listAdaptationAnalysisV1({scope,adaptationProjectId:root.id!}),listScreenplayProductionV1(scope),readScreenplayAuthorDraft(scope,draftKey)]).then(([a,p,saved])=>{
 if(cancelled||initial!==edit.current)return
 const facts=a.facts.filter(x=>x.authorStatus==='confirmed');const decisions=a.decisions.filter(x=>x.authorStatus==='confirmed')
 const factOptions=facts.map(x=>({value:x.stableKey,label:x.statement}));const sourceOptions=units.map(x=>({value:x.sourceUnitKey,label:x.label}));const cardOptions=p.sceneCards.map(x=>({value:x.stableKey,label:screenplayUiNoticeV1( 'msg_9c523b2914', { p0: String(x.episodeNumber), p1: String(x.sceneNumber), p2: String(x.purpose) })}))
 setOptions({sourceUnitKeys:sourceOptions,sourceFactKeys:factOptions,causalFactKeys:factOptions,fromFactKey:factOptions,toFactKey:factOptions,decisionKeys:decisions.map(x=>({value:x.stableKey,label:x.rationale})),beatKey:p.beats.map(x=>({value:x.stableKey,label:x.sectionTitle+' · '+x.objective})),targetKeys:cardOptions})
 const collections:any={facts,edges:a.edges.filter(x=>x.authorStatus==='confirmed'),decisions,beats:p.beats,cards:p.sceneCards}
 const formal=stage==='brief'?(root.brief??emptyScreenplayBrief(getLang())):stage==='settings'?root.targetSpec:collections[stage].map((row:any)=>Object.fromEntries(keys[stage].map(key=>[key,row[key]])))
 freshDefaults.current=new Set(stage==='brief'&&!saved&&!root.brief?['audience','targetScale','narrativePerspective','costLimit']:[])
 setValue(saved?JSON.parse(saved):formal);setLoaded(true)
 }).catch(c=>setError(c));return()=>{cancelled=true}
 },[scope,root,stage,draftKey,units])
 const change=(next:any)=>{for(const key of freshDefaults.current)if(next[key]!==displayedValue[key])freshDefaults.current.delete(key);edit.current++;setValue(next);queueCandidateDraftV1({key:prefix+draftKey,draft:JSON.stringify(next),debounceMs:250,persist:text=>saveScreenplayAuthorDraft(scope,draftKey,text),onError:c=>setError(c)})}
 const add=()=>{
 const id=crypto.randomUUID();const source=options.sourceUnitKeys?.[0]?.value;const fact=options.sourceFactKeys?.[0]?.value;const n=Array.isArray(value)?value.length:0
 const templates:any={facts:{stableKey:id,kind:'event',statement:'',subjectKeys:[],sourceUnitKeys:source?[source]:[],confidence:1},edges:{stableKey:id,fromFactKey:fact??'',toFactKey:options.sourceFactKeys?.[1]?.value??fact??'',relation:'cause',rationale:'',sourceUnitKeys:source?[source]:[]},decisions:{stableKey:id,action:'keep',sourceFactKeys:fact?[fact]:[],targetKeys:[],rationale:''},beats:{stableKey:id,sectionKey:'act-1',sectionTitle:screenplayUiTextV1(getLang(), 'msg_3c6bc0557b'),scope:'act',episodeNumber:1,order:n,objective:'',conflict:'',turn:'',outcome:'',causalFactKeys:fact?[fact]:[],decisionKeys:options.decisionKeys?.[0]?[options.decisionKeys[0].value]:[],sourceUnitKeys:source?[source]:[],estimatedSeconds:60},cards:{stableKey:id,beatKey:options.beatKey?.[0]?.value??'',episodeNumber:1,sceneNumber:n+1,order:n,purpose:'',conflict:'',entryState:'',exitState:'',visibleAction:'',informationReveal:'',sourceUnitKeys:source?[source]:[],estimatedSeconds:60}}
 change([...(value??[]),templates[stage]])
 }
 const save=async()=>{
 const ownedRequestLocale = getLang();const submittedValue=displayedValue
setBusy(true);setError('');try{
 await flushPendingEditsV1();let allowReplaceDownstream=false
 if(stage==='facts'){
 const analysis=await listAdaptationAnalysisV1({scope,adaptationProjectId:root.id!})
 if(analysis.edges.length||analysis.decisions.length){
 if(!await dialog.confirm({title:screenplayDialogNoticeV1('msg_a9cb007e26'),message:screenplayDialogNoticeV1('msg_81b759f78d'),confirmText:screenplayDialogNoticeV1('msg_6faac0647a')}))return
 await downloadJSON(await exportProjectJSON(scope.projectId),screenplayUiTextV1(ownedRequestLocale, 'msg_815dd66dba'))
 }
 }
 if(['beats','cards'].includes(stage)){
 const p=await listScreenplayProductionV1(scope)
 // This confirmation backs up the complete project before the existing governed replacement transaction.
 if(p.sceneCards.length){if(!await dialog.confirm({title:screenplayDialogNoticeV1('msg_e0d33c2b50'),message:screenplayDialogNoticeV1('msg_293a8a06ea'),confirmText:screenplayDialogNoticeV1('msg_d4798d10d4')}))return;await downloadJSON(await exportProjectJSON(scope.projectId),screenplayUiTextV1(ownedRequestLocale, 'msg_1836cc65e9'));allowReplaceDownstream=true}
 }
 const common={scope,adaptationProjectId:root.id!,expectedAdaptationRevision:root.revision,sourceManifestVersion:root.activeSourceManifestVersion}
 const items=Array.isArray(value)?value.map(candidate=>({candidate,authorStatus:'confirmed' as const})):[]
 if(stage==='facts')await adoptAdaptationSourceFactsV1({...common,items})
 else if(stage==='edges')await adoptAdaptationCausalEdgesV1({...common,items})
 else if(stage==='decisions')await adoptAdaptationDecisionsV1({...common,items})
 else if(stage==='brief'){const saved=await saveAdaptationBriefDraft({adaptationProjectId:root.id!,expectedRevision:root.revision,brief:submittedValue});await confirmAdaptationBrief({adaptationProjectId:root.id!,expectedRevision:saved.revision})}
 else if(stage==='settings')await updateScreenplayTargetSpecV1({scope,expectedRevision:root.revision,targetSpec:{...value,episodeCount:value.format==='film'?null:Number(value.episodeCount)||1}})
 else if(stage==='beats')await adoptScreenplayBeatsV1({...common,candidates:value,allowReplaceDownstream})
 else await adoptScreenplaySceneCardsV1({...common,candidates:value,allowReplaceDownstream})
 await onChanged()
 }catch(c){setError(c)}finally{setBusy(false)}}
 return <section className="sp-planning"><header><h3>{titles(getLang())[stage]}</h3><p>{screenplayUiTextV1(getLang(), 'msg_b91410c50a')}</p></header>{error&&<p role="alert">{error}</p>}{!loaded?<p>{screenplayUiTextV1(getLang(), 'msg_c4c8fce516')}</p>:<fieldset disabled={busy||root.status==='complete'}><ScreenplayFields value={displayedValue} onChange={change} options={options}/>{Array.isArray(value)&&<button onClick={add}>{screenplayUiTextV1(getLang(), 'msg_bdb86a1198', { p0: String(titles(getLang())[stage]) })}</button>}<button className="primary" onClick={()=>void save()}>{screenplayUiTextV1(getLang(), 'msg_16fc57e5da', { p0: String(titles(getLang())[stage]) })}</button></fieldset>}</section>
}
