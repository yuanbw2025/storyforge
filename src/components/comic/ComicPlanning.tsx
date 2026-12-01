import { comicUiNoticeV1 } from '../../i18n/comic-ui'
import { comicDialogNoticeV1 } from '../../i18n/comic-ui'
import { getLang, useTranslation } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { comicUiTextV1, comicFailureTextV1, ComicUiErrorV1 } from '../../i18n/comic-ui'
import { useEffect, useRef, useState } from 'react'
import type { AdaptationProject, AdaptationSourceUnit, WorkspaceScope } from '../../lib/types'
import { adoptAdaptationSourceFactsV1, adoptAdaptationCausalEdgesV1, adoptAdaptationDecisionsV1, listAdaptationAnalysisV1 } from '../../lib/adaptation/analysis'
import { confirmAdaptationBrief, saveAdaptationBriefDraft } from '../../lib/adaptation/source-manifest'
import { adoptComicScriptBeatsV1, adoptComicPagePlansV1, adoptComicVisualBibleV1, listComicProductionV1 } from '../../lib/comic/production'
import { readComicAuthorDraft, saveComicAuthorDraft } from '../../lib/comic/authoring'
import { listComicVisualSubjects } from '../../lib/comic/service'
import { COMIC_SCRIPT_BEAT_KEYS_V1, COMIC_PAGE_PLAN_KEYS_V1 } from '../../lib/comic/production-contracts'
import { queueCandidateDraftV1, flushCandidateDraftsV1 } from '../../lib/agent/candidate-draft-coordinator'
import { registerPendingDraftFlusherV1, flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { downloadJSON, exportProjectJSON } from '../../lib/export/json-export'
import { useDialog } from '../shared/Dialog'
import ComicFields, {type FieldOption} from './ComicFields'
export type ComicPlanningStage='facts'|'causal'|'brief'|'decisions'|'script'|'rhythm'|'visual'
const titles = (ownedLocale: LangCode): Record<ComicPlanningStage,string> => ({facts:comicUiTextV1(ownedLocale, 'msg_7ac525d7f6'),causal:comicUiTextV1(ownedLocale, 'msg_73daecac2c'),brief:comicUiTextV1(ownedLocale, 'msg_46882c03bd'),decisions:comicUiTextV1(ownedLocale, 'msg_821efeb148'),script:comicUiTextV1(ownedLocale, 'msg_1c9379650e'),rhythm:comicUiTextV1(ownedLocale, 'msg_446768f665'),visual:comicUiTextV1(ownedLocale, 'msg_cf0cd95a2c')})
const keys:Record<string,readonly string[]>={facts:['stableKey','kind','statement','subjectKeys','sourceUnitKeys','confidence'],causal:['stableKey','fromFactKey','toFactKey','relation','rationale','sourceUnitKeys'],decisions:['stableKey','action','sourceFactKeys','targetKeys','rationale'],script:COMIC_SCRIPT_BEAT_KEYS_V1,rhythm:COMIC_PAGE_PLAN_KEYS_V1}
export function emptyComicBrief(sourceLocale?: LangCode){const locale=sourceLocale??'zh-CN';return {version:1,coreTheme:'',dominantEmotion:'',mustKeep:[],mayCut:[],mayMerge:[],mayReorder:[],allowedAdditions:[],audience:comicUiTextV1(locale, sourceLocale?'defaultAudience':'msg_f4ccf52753'),rating:'PG-13',targetScale:comicUiTextV1(locale, 'msg_e5eff91b62'),narrativePerspective:comicUiTextV1(locale, 'msg_b61e8c901b'),timeBudget:'',costLimit:'',deviationNotes:'',unresolvedQuestions:[],assumptions:[]}}
export default function ComicPlanning({scope,root,units,stage,onChanged}:{scope:WorkspaceScope;root:AdaptationProject;units:AdaptationSourceUnit[];stage:ComicPlanningStage;onChanged:()=>Promise<void>}) {
  useTranslation()

 const [value,setValue]=useState<any>(null),[options,setOptions]=useState<Record<string,FieldOption[]>>({}),[busy,setBusy]=useState(false),[failure,setError]=useState<unknown>(''),[loaded,setLoaded]=useState(false)
  const error = comicFailureTextV1(getLang(), failure)
 const freshBriefDefaults=useRef(new Set<string>())
 const defaults=emptyComicBrief(getLang())
 const displayedValue=stage==='brief'&&value?{...value,...Object.fromEntries([...freshBriefDefaults.current].map(key=>[key,defaults[key as keyof typeof defaults]]))}:value
 const [confirmed,setConfirmed]=useState('')
 const edit=useRef(0),dialog=useDialog();const prefix=`comic:${scope.workId}:`;const draftKey=`planning:${stage}:r${root.revision}`
 useEffect(()=>registerPendingDraftFlusherV1(()=>flushCandidateDraftsV1(prefix)),[prefix])
 useEffect(()=>{let cancelled=false;setLoaded(false);const initial=edit.current
 void Promise.all([listAdaptationAnalysisV1({scope,adaptationProjectId:root.id!}),listComicProductionV1(scope),listComicVisualSubjects(scope),readComicAuthorDraft(scope,draftKey,getLang())]).then(([a,p,subjects,saved])=>{
  if(cancelled||initial!==edit.current)return
  const facts=a.facts.filter(x=>x.authorStatus==='confirmed'),decisions=a.decisions.filter(x=>x.authorStatus==='confirmed');const f=facts.map(x=>({value:x.stableKey,label:x.statement}));
  setOptions({subjectIdentity:[...new Set(facts.flatMap(f=>f.subjectKeys))].map(value=>({value,label:value})),sourceUnitKeys:units.filter(x=>x.sourceKind!=='work').map(x=>({value:x.sourceUnitKey,label:x.label})),sourceFactKeys:f,causalFactKeys:f,fromFactKey:f,toFactKey:f,decisionKeys:decisions.map(x=>({value:x.stableKey,label:x.rationale})),beatKeys:p.scriptBeats.map(x=>({value:x.stableKey,label:x.visualAction})),...(stage==='visual'?{kind:['character','location','prop','style'].map((value,i)=>({value,label:[comicUiNoticeV1('msg_8d7aff5a59'),comicUiNoticeV1('msg_253ac66fb8'),comicUiNoticeV1('msg_7483f8ec95'),comicUiNoticeV1('msg_1bfde6b7ea')][i]}))}:{})})
  const rows:any={facts,causal:a.edges.filter(x=>x.authorStatus==='confirmed'),decisions,script:p.scriptBeats,rhythm:p.pagePlans}
  const formal=stage==='brief'?(root.brief??emptyComicBrief(getLang())):stage==='visual'?{global:root.visualBible??{version:1,artDirection:'',linework:'',palette:[],lighting:'',periodAndMaterials:'',cameraLanguage:[],prohibitedDepictions:[]},subjects:subjects.map(s=>({stableKey:s.stableKey,kind:s.kind,label:s.label,design:s.design,sourceUnitKeys:s.sourceUnitIds.map(id=>units.find(u=>u.id===id)?.sourceUnitKey).filter(Boolean)}))}:rows[stage].map((r:any)=>Object.fromEntries(keys[stage].map(k=>[k,r[k]])))
  freshBriefDefaults.current=new Set(stage==='brief'&&!saved&&!root.brief?['audience','targetScale','narrativePerspective']:[]);setValue(saved?JSON.parse(saved):formal);setLoaded(true)
 }).catch(c=>setError(c));return()=>{cancelled=true}
 },[scope,root,units,stage,draftKey])
 const change=(next:any)=>{for(const key of freshBriefDefaults.current)if(next[key]!==displayedValue[key])freshBriefDefaults.current.delete(key);setConfirmed('');edit.current++;setValue(next);queueCandidateDraftV1({key:prefix+draftKey,draft:JSON.stringify(next),debounceMs:250,persist:text=>saveComicAuthorDraft(scope,draftKey,text,getLang()),onError:c=>setError(c)})}
 const add=()=>{const id=crypto.randomUUID(),n=Array.isArray(value)?value.length:0;const source=options.sourceUnitKeys?.[0]?.value,fact=options.sourceFactKeys?.[0]?.value,decision=options.decisionKeys?.[0]?.value,beat=options.beatKeys?.[0]?.value;const refs=source?[source]:[]
 const templates:any={facts:{stableKey:id,kind:'event',statement:'',subjectKeys:[],sourceUnitKeys:refs,confidence:1},causal:{stableKey:id,fromFactKey:fact??'',toFactKey:options.sourceFactKeys?.[1]?.value??fact??'',relation:'cause',rationale:'',sourceUnitKeys:refs},decisions:{stableKey:id,action:'keep',sourceFactKeys:fact?[fact]:[],targetKeys:[],rationale:''},script:{stableKey:id,sectionKey:'chapter_1',chapterNumber:1,order:n,narrativeFunction:'develop',visualAction:'',dialogueIntent:'',emotion:'',causalFactKeys:fact?[fact]:[],decisionKeys:decision?[decision]:[],sourceUnitKeys:refs,estimatedPanels:1},rhythm:{stableKey:id,chapterNumber:1,pageNumber:n+1,order:n,goal:'',beatKeys:beat?[beat]:[],endReveal:'',pageTurn:'none',expectedPanelCount:1,textBudget:80}}
 if(stage==='visual')change({...value,subjects:[...value.subjects,{stableKey:options.subjectIdentity?.find(o=>!value.subjects.some((s:any)=>s.stableKey===o.value))?.value??`subject_${id}`,kind:'character',label:'',design:{description:'',silhouette:'',facialFeatures:'',hairAndCostume:'',palette:[],materials:[],distinguishingMarks:[],prohibitedChanges:[]},sourceUnitKeys:refs}]})
 else change([...(value??[]),templates[stage]])
 }
 const save=async()=>{const submittedValue=displayedValue;
const ownedRequestLocale=getLang()
if(busy)return;setBusy(true);setError('');try{
 await flushPendingEditsV1();let replace=false
 if(stage==='visual'&&(!value.global.palette.length||!value.global.cameraLanguage.length))throw new ComicUiErrorV1('msg_b9cf15216b')
 const p=await listComicProductionV1(scope)
 if(['facts','causal','decisions','brief'].includes(stage)&&p.scriptBeats.length&&!await dialog.confirm({title:comicDialogNoticeV1('msg_2d4e3726f3'),message:comicDialogNoticeV1('msg_388ffbd114'),confirmText:comicDialogNoticeV1('msg_4c62c9c5a5')}))return
 if((['script','rhythm'].includes(stage)&&p.pagePlans.length)||(stage==='visual'&&(await listComicVisualSubjects(scope)).length)){
 if(!await dialog.confirm({title:comicDialogNoticeV1('msg_4ed73af828'),message:comicDialogNoticeV1('msg_6d0a76840e'),confirmText:comicDialogNoticeV1('msg_d4798d10d4')}))return
 await downloadJSON(await exportProjectJSON(scope.projectId),comicUiTextV1(ownedRequestLocale, 'msg_b71d89e014'));replace=true
 }
 const common={scope,adaptationProjectId:root.id!,expectedAdaptationRevision:root.revision,sourceManifestVersion:root.activeSourceManifestVersion};const items=Array.isArray(value)?value.map(candidate=>({candidate,authorStatus:'confirmed' as const})):[]
 if(stage==='facts')await adoptAdaptationSourceFactsV1({...common,items})
 else if(stage==='causal')await adoptAdaptationCausalEdgesV1({...common,items})
 else if(stage==='decisions')await adoptAdaptationDecisionsV1({...common,items})
 else if(stage==='brief'){const saved=await saveAdaptationBriefDraft({adaptationProjectId:root.id!,expectedRevision:root.revision,brief:submittedValue});await confirmAdaptationBrief({adaptationProjectId:root.id!,expectedRevision:saved.revision})}
 else if(stage==='script')await adoptComicScriptBeatsV1({...common,candidates:value,allowReplaceDownstream:replace})
 else if(stage==='rhythm')await adoptComicPagePlansV1({...common,locale:ownedRequestLocale,candidates:value,allowReplaceDownstream:replace})
 else await adoptComicVisualBibleV1({...common,candidate:value,allowReplaceExisting:replace})
 await onChanged();setConfirmed(stage)
 }catch(c){setError(c)}finally{setBusy(false)}}
 return <section className="cp-planning"><h3>{titles(getLang())[stage]}</h3><p>{comicUiTextV1(getLang(), 'msg_febcf154b1')}</p>{error&&<p role="alert">{error}</p>}{confirmed===stage&&<p role="status">{comicUiTextV1(getLang(), 'msg_4d6bf31df0', { p0: String(titles(getLang())[stage]) })}</p>}{loaded?<fieldset disabled={busy||root.status==='complete'}><ComicFields value={displayedValue} onChange={change} options={options}/>{(Array.isArray(value)||stage==='visual')&&<button onClick={add}>{comicUiTextV1(getLang(), 'msg_bdb86a1198', { p0: String(stage==='visual'?comicUiTextV1(getLang(), 'msg_029d9ed1aa'):titles(getLang())[stage]) })}</button>}<button className="primary" onClick={()=>void save()}>{comicUiTextV1(getLang(), 'msg_16fc57e5da', { p0: String(titles(getLang())[stage]) })}</button></fieldset>:<p>{comicUiTextV1(getLang(), 'msg_c4c8fce516')}</p>}</section>
}
