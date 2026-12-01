import { motionFailureTextV1 } from '../i18n/motion-ui'
import { getLang, useTranslation } from '../i18n'
import type { LangCode } from '../i18n/catalog'
import { motionUiTextV1, MotionUiErrorV1, motionDialogNoticeV1, motionJsxParamV1 } from '../i18n/motion-ui'
import { useAdaptationActiveProject, useAdaptationSourceChapters } from '../hooks/useAdaptationPageSource'
import { useCompactCategoryScroll } from '../hooks/useCompactCategoryScroll'
import BrandIcon from '../components/shared/BrandIcon'
import ExampleLibrary from '../components/examples/ExampleLibrary'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { liveQuery } from 'dexie'
import { BookOpen } from 'lucide-react'
import { db } from '../lib/db/schema'
import type { Work, WorkspaceScope, MotionDramaTargetSpecV1 } from '../lib/types'
import { effectiveWorkKind } from '../lib/workspace/work-kind'
import { createWorkspace } from '../lib/workspace/create-workspace'
import { switchActiveWork, updateActiveWork } from '../lib/workspace/works'
import { deleteWork } from '../lib/workspace/lifecycle'
import { createAdaptation } from '../lib/adaptation/source-manifest'
import { flushPendingEditsV1 } from '../lib/authoring/pending-edit-coordinator'
import { useProductNavigation } from '../components/navigation/product-navigation'
import { useDialog } from '../components/shared/Dialog'
import { useAutoBackup } from '../hooks/useAutoBackup'
import { useGistAutoBackup } from '../hooks/useGistAutoBackup'
import { downloadJSON, exportProjectJSON } from '../lib/export/json-export'
import '../components/longform/longform.css'
import '../components/motion-drama/motion-materials.css'
import '../components/motion-drama/motion-layout-compact.css'
import { motionNavigationV1 } from '../components/motion-drama/navigation'
import { countWords } from '../lib/utils/html'
const Studio=lazy(()=>import('../components/motion-drama/MotionDramaStudio'))
const Settings=lazy(()=>import('../components/settings/SettingsPage'))
const Data=lazy(()=>import('../components/data/DataManagementPanel'))
export function defaultMotionTargetSpec(locale:LangCode='zh-CN'): MotionDramaTargetSpecV1 { return {format:'motion-drama',language:locale,episodeCount:12,targetSecondsPerEpisode:60,aspectRatio:'9:16',narrativeMode:'animated-comic',audience:motionUiTextV1(locale, 'msg_89e65f6a87'),rating:'PG-13',dialogueDensity:'balanced',artDirection:motionUiTextV1(locale, 'msg_12c80f2840'),providerTargets:['seedance']} }
export default function MotionMaterialsPage(){
 const setError=useCallback((failure:unknown)=>setErrorState(()=>failure),[])
 const {lang}=useTranslation()
 const {pages,groups,contentGroups,descriptions}=motionNavigationV1(lang)
  const { navigation: productNavigation, t: navigationText } = useProductNavigation()
 const main=useRef<HTMLElement>(null)
 const {pageId='library'}=useParams();const current=pages.some(([id])=>id===pageId)?pageId:'library'
 useEffect(()=>{main.current?.scrollTo(0,0);window.scrollTo(0,0);const nav=main.current?.querySelector<HTMLElement>('.mm-subnav');const active=nav?.querySelector<HTMLElement>('button[aria-current="page"]');if(nav&&active)nav.scrollTop+=active.getBoundingClientRect().top-nav.getBoundingClientRect().top-nav.clientHeight/2},[current])
 useCompactCategoryScroll(main, '.mm-subnav', current)
 const [params]=useSearchParams();const workId=Number(params.get('work'))||null;const navigate=useNavigate();const dialog=useDialog()
 const [works,setWorks]=useState<Work[]>([]),[loading,setLoading]=useState(true),[error,setErrorState]=useState<unknown>(''),[busy,setBusy]=useState(false),[creating,setCreating]=useState(params.has('create')),[menu,setMenu]=useState(false),[search,setSearch]=useState(''),[filter,setFilter]=useState('all')
 const [premise,setPremise]=useState('')
 const [title,setTitle]=useState(''),[sourceId,setSourceId]=useState(''),[sourceMode,setSourceMode]=useState('local'),[text,setText]=useState(''),[sourceReady,setSourceReady]=useState<WorkspaceScope|null>(null),[range,setRange]=useState('all'),[spec,setSpec]=useState(()=>defaultMotionTargetSpec(getLang()))
 const authoredDefaults=useRef({audience:false,artDirection:false})
 const defaultSpecLocale=useRef(lang)
 useEffect(()=>{
  const previous=defaultMotionTargetSpec(defaultSpecLocale.current)
  const next=defaultMotionTargetSpec(lang)
  defaultSpecLocale.current=lang
  setSpec(value=>({...value,language:lang,audience:!authoredDefaults.current.audience&&value.audience===previous.audience?next.audience:value.audience,artDirection:!authoredDefaults.current.artDirection&&value.artDirection===previous.artDirection?next.artDirection:value.artDirection}))
 },[lang])
 const work=works.find(w=>w.id===workId&&effectiveWorkKind(w)==='motion-drama');const library=works.filter(w=>effectiveWorkKind(w)==='motion-drama');const sources=works.filter(w=>effectiveWorkKind(w)==='novel')
 // Keep the scope object stable while live Work metadata changes.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 const scope=useMemo(()=>work?{projectId:work.projectId,workId:work.id!,worldId:work.worldId}:null,[work?.id,work?.projectId,work?.worldId])
 const [releasedWorks,setReleasedWorks]=useState<number[]>([])
 const project=useAdaptationActiveProject(work,setError)
 useAutoBackup(work?.projectId??null);useGistAutoBackup(work?.projectId??null)
 useEffect(()=>{const sub=liveQuery(async()=>({works:await db.works.toArray(),releases:await db.creationReleases.filter(row=>row.productKind==='motion-drama').toArray()})).subscribe({next:value=>{setWorks(value.works);setReleasedWorks(value.releases.map(r=>r.workId));setLoading(false)},error: c=>{setError(c);setLoading(false)}});return()=>sub.unsubscribe()},[setError])
 const {chapters,selection,setSelection}=useAdaptationSourceChapters(sourceId,sources,setError)
 const path=(id:string,selected:number|null=workId)=>`/motion/${id}${selected?`?work=${selected}`:''}`
 const go=async(url:string)=>{try{await flushPendingEditsV1();setMenu(false);navigate(url)}catch(c){setError(c)}}
 const choose=async(w:Work,id=current==='library'?'source':current)=>{try{await flushPendingEditsV1();await switchActiveWork(w.projectId,w.id!);setCreating(false);await go(path(id,w.id!))}catch(c){setError(c)}}
 const create=async()=>{
const ownedRequestLocale=getLang()
if(busy)return;setBusy(true);setError('');try{
 if(!title.trim())throw new MotionUiErrorV1('msg_43bc74b254')
 const source=sourceMode==='local'?sources.find(w=>String(w.id)===sourceId):undefined
 let sourceScope=source?{projectId:source.projectId,worldId:source.worldId,workId:source.id!}:sourceReady
 if(sourceMode!=='local'&&!sourceScope){
 const imported=sourceMode==='import'?text.trim():undefined
 if(sourceMode==='import'&&!imported)throw new MotionUiErrorV1('msg_e41bcccaa8')
 if(imported&&countWords(imported)>25000)throw new MotionUiErrorV1('msg_834a8f7c55')
 if(sourceMode==='premise'&&!premise.trim())throw new MotionUiErrorV1('msg_45e622ad84')
 const result=await createWorkspace({name:motionUiTextV1(ownedRequestLocale, 'msg_350885de45', { p0: String(title.trim()) }),description:premise.trim()||imported?.slice(0,240)||'',genres:[],status:'drafting',targetWordCount:imported?Math.max(5000,countWords(imported)):20000}, {purpose:'independent-work',kind:'novel',novelProfile:'short',initialChapterSummary:premise.trim()||motionUiTextV1(ownedRequestLocale, 'msg_e765769920'),initialChapterContent:imported, locale:ownedRequestLocale})
 sourceScope=result.scope;setSourceReady(sourceScope)
 }
 if(!sourceScope)throw new MotionUiErrorV1('msg_99b6fae599')
 if(sourceMode==='local'&&range==='selected'&&!selection.length)throw new MotionUiErrorV1('msg_7d685b43d7')
 const result=await createAdaptation({sourceScope,sourceWorkId:sourceScope.workId,title:title.trim(),sourceSelection:sourceMode==='local'&&range==='selected'?{mode:'chapters',chapterIds:selection}:{mode:'entire-work'},medium:'motion-drama',targetSpec:spec,locale:ownedRequestLocale})
 setCreating(false);setTitle('');setSourceReady(null);await go(path('source',result.targetWork.id!))
 }catch(c){setError(c)}finally{setBusy(false)}}
 const rename=async(w:Work)=>{const title=await dialog.prompt({title:motionDialogNoticeV1('msg_ec24b0eb80'),defaultValue:w.title});if(!title?.trim())return;try{await switchActiveWork(w.projectId,w.id!);await updateActiveWork(w.projectId,{title:title.trim()})}catch(c){setError(c)}}
 const remove=async(w:Work)=>{if(!await dialog.confirm({title:motionDialogNoticeV1('msg_359e570cff'),message:motionDialogNoticeV1('msg_255dda7765'),confirmText:motionDialogNoticeV1('msg_fe2e760894')}))return;try{await flushPendingEditsV1();await deleteWork(w.id!);if(workId===w.id)await go('/motion/library')}catch(c){setError(c)}}
 return <div className={`longform-app motion-materials-app ${menu?'lf-navigation-open':''}`}>
 <header className="lf-top"><button className="lf-brand" aria-label={navigationText('nav.returnHome')} onClick={()=>void go('/')}><BrandIcon/><span><strong>StoryForge</strong><small>{navigationText('nav.brandTagline')}</small></span></button><nav aria-label={navigationText('nav.productNavigation')}>{productNavigation.map(item=><Link key={item.id} to={item.path} aria-current={item.id==='motion'?'page':undefined} onClick={e=>{e.preventDefault();void go(item.path)}}>{item.label}</Link>)}</nav></header>
 <aside className="lf-sidebar"><small>{motionUiTextV1(getLang(), 'msg_d4a0a0d6df')}</small><h1>{motionUiTextV1(getLang(), 'msg_d12372882d')}</h1><p>{motionUiTextV1(getLang(), 'msg_2a697a6d0c')}</p><button className="lf-current" onClick={()=>setCreating(!creating)}><BookOpen/><span>{work?.title??motionUiTextV1(getLang(), 'msg_1ea80f0581')}</span></button><nav aria-label={motionUiTextV1(getLang(), 'msg_86849d3f28')}>{groups.map(group=><button key={group.id} aria-current={group.pages.includes(current)?'page':undefined} onClick={()=>void go(path(group.id))}>{group.label}</button>)}</nav></aside>
 <section ref={main} className="lf-main"><header className="lf-heading"><small>{motionUiTextV1(getLang(), 'msg_1182d5b54d', { p0: motionJsxParamV1(pages.find(([id])=>id===current)?.[1]) })}</small><h2>{groups.find(g=>g.pages.includes(current))?.label}</h2><div className="lf-mobile-controls"><button onClick={()=>setMenu(!menu)}>{motionUiTextV1(getLang(), 'msg_e845a831fa')}</button></div></header><div className="lf-body"><div className="lf-content">{(groups.find(g=>g.pages.includes(current))?.pages.length??0)>1&&<nav className="mm-subnav" aria-label={motionUiTextV1(getLang(), 'msg_9c74658ad0')}>{contentGroups.map(group=>{const items=group.pages.filter(id=>groups.find(g=>g.pages.includes(current))?.pages.includes(id));return items.length>0&&<section key={group.id}><small>{items.length>1?group.label:null}</small>{items.map(id=><button key={id} aria-current={id===current?'page':undefined} onClick={()=>void go(path(id))}>{pages.find(([key])=>key===id)?.[1]}</button>)}</section>})}</nav>}
 {Boolean(error)&&<p role="alert" className="mm-error">{motionFailureTextV1(getLang(),error)}</p>}
 {creating&&<section className="lf-paper mm-create"><h3>{motionUiTextV1(getLang(), 'msg_09da21e399')}</h3>{library.length>0&&<div className="mm-choose">{library.map(w=><button key={w.id} onClick={()=>void choose(w)}>{w.title}</button>)}</div>}<form onSubmit={e=>{e.preventDefault();void create()}}><fieldset disabled={busy}><div className="mm-fields"><label className="mm-wide">{motionUiTextV1(getLang(), 'msg_ec24b0eb80')}<input aria-label={motionUiTextV1(getLang(), 'msg_ec24b0eb80')} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>{motionUiTextV1(getLang(), 'msg_4b296dbd04')}<select aria-label={motionUiTextV1(getLang(), 'msg_4b296dbd04')} value={sourceMode} onChange={e=>{setSourceMode(e.target.value);setSourceReady(null)}}><option value="local">{motionUiTextV1(getLang(), 'msg_370179f210')}</option><option value="import">{motionUiTextV1(getLang(), 'msg_54ac6b1da8')}</option><option value="premise">{motionUiTextV1(getLang(), 'msg_0641ada9bf')}</option></select></label><label>{motionUiTextV1(getLang(), 'msg_9eb3cad5b1')}<input aria-label={motionUiTextV1(getLang(), 'msg_9eb3cad5b1')} type="number" min="1" max="200" value={spec.episodeCount} onChange={e=>setSpec({...spec,episodeCount:Number(e.target.value)})}/></label><label>{motionUiTextV1(getLang(), 'msg_0a8c764f2c')}<input aria-label={motionUiTextV1(getLang(), 'msg_0a8c764f2c')} type="number" min="1" max="600" value={spec.targetSecondsPerEpisode} onChange={e=>setSpec({...spec,targetSecondsPerEpisode:Number(e.target.value)})}/></label><label>{motionUiTextV1(getLang(), 'msg_9b7a0bf8b5')}<select aria-label={motionUiTextV1(getLang(), 'msg_9b7a0bf8b5')} value={spec.aspectRatio} onChange={e=>setSpec({...spec,aspectRatio:e.target.value as MotionDramaTargetSpecV1['aspectRatio']})}><option>9:16</option><option>16:9</option><option>1:1</option></select></label><label>{motionUiTextV1(getLang(), 'msg_5e92eebd0c')}<select value={spec.narrativeMode} onChange={e=>setSpec({...spec,narrativeMode:e.target.value as MotionDramaTargetSpecV1['narrativeMode']})}><option value="animated-comic">{motionUiTextV1(getLang(), 'msg_414e432936')}</option><option value="illustrated-motion">{motionUiTextV1(getLang(), 'msg_053b9c3bfd')}</option><option value="hybrid">{motionUiTextV1(getLang(), 'msg_32c6593127')}</option></select></label><label className="mm-wide">{motionUiTextV1(getLang(), 'msg_1ca8a12b23')}<textarea aria-label={motionUiTextV1(getLang(), 'msg_1ca8a12b23')} value={spec.artDirection} onChange={e=>{authoredDefaults.current.artDirection=true;setSpec({...spec,artDirection:e.target.value})}}/></label><label>{motionUiTextV1(getLang(), 'msg_4dce8cc9e8')}<input value={spec.audience} onChange={e=>{authoredDefaults.current.audience=true;setSpec({...spec,audience:e.target.value})}}/></label><small>{motionUiTextV1(getLang(), 'msg_f9b85aae3f')}</small>

 {sourceMode==='local'?<><label className="mm-wide">{motionUiTextV1(getLang(), 'msg_a793903320')}<select aria-label={motionUiTextV1(getLang(), 'msg_a793903320')} value={sourceId} onChange={e=>setSourceId(e.target.value)}><option value="">{motionUiTextV1(getLang(), 'msg_52b61cf765')}</option>{sources.map(w=><option key={w.id} value={w.id}>{w.title}</option>)}</select></label><label>{motionUiTextV1(getLang(), 'msg_7b0f8d1e28')}<select aria-label={motionUiTextV1(getLang(), 'msg_7b0f8d1e28')} value={range} onChange={e=>setRange(e.target.value)}><option value="all">{motionUiTextV1(getLang(), 'msg_65cd991bbd')}</option><option value="selected">{motionUiTextV1(getLang(), 'msg_f9afea4369')}</option></select></label>{range==='selected'&&<div className="mm-wide mm-chapter-picks">{chapters.map(c=><label key={c.id}><input type="checkbox" checked={selection.includes(c.id)} onChange={e=>setSelection(e.target.checked?[...selection,c.id]:selection.filter(id=>id!==c.id))}/>{motionUiTextV1(getLang(), 'msg_5723a8de3d', { p0: motionJsxParamV1(c.title), p1: motionJsxParamV1(c.wordCount) })}</label>)}</div>}</>:sourceMode==='premise'?<label className="mm-wide">{motionUiTextV1(getLang(), 'msg_2220060bb9')}<textarea aria-label={motionUiTextV1(getLang(), 'msg_2220060bb9')} value={premise} onChange={e=>{setPremise(e.target.value);setSourceReady(null)}}/><small>{motionUiTextV1(getLang(), 'msg_1f3d7d7bf7')}</small></label>:<label className="mm-wide">{motionUiTextV1(getLang(), 'msg_b6241a6f4a')}<textarea aria-label={motionUiTextV1(getLang(), 'msg_5f3ad4cadf')} rows={8} value={text} onChange={e=>{setText(e.target.value);setSourceReady(null)}}/><input aria-label={motionUiTextV1(getLang(), 'msg_5f5aee1c9f')} type="file" accept=".txt,.md,.docx,.pdf" onChange={e=>{const file=e.target.files?.[0];if(file){setBusy(true);void import('../lib/doc-parser').then(m=>m.extractTextFromFile(file)).then(result=>{setText(result.text);setSourceReady(null)}).catch(c=>setError(c)).finally(()=>setBusy(false))}}}/><small>{motionUiTextV1(getLang(), 'msg_f02d8913f1')}</small></label>}
 </div><button className="lf-action" type="submit">{busy?motionUiTextV1(getLang(), 'msg_7c0305bc0c'):motionUiTextV1(getLang(), 'msg_f15d167e00')}</button><button type="button" onClick={()=>setCreating(false)}>{motionUiTextV1(getLang(), 'msg_2cd0f3be87')}</button></fieldset></form></section>}
 {current==='library'?<section className="mm-library"><div className="mm-library-tools"><button className="lf-action" onClick={()=>setCreating(true)}>{motionUiTextV1(getLang(), 'msg_fed3b58157')}</button><input aria-label={motionUiTextV1(getLang(), 'msg_a245bbd3d2')} placeholder={motionUiTextV1(getLang(), 'msg_7032a908ff')} value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label={motionUiTextV1(getLang(), 'msg_2bc4e5eb0c')} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{motionUiTextV1(getLang(), 'msg_f505e72b0b')}</option><option value="draft">{motionUiTextV1(getLang(), 'msg_3af7842f0a')}</option><option value="complete">{motionUiTextV1(getLang(), 'msg_bece60adcd')}</option></select></div>{loading?<p>{motionUiTextV1(getLang(), 'msg_eccaf952a8')}</p>:<div className="mm-books">{library.filter(w=>w.title.includes(search)&&(filter==='all'||(filter==='complete'?releasedWorks.includes(w.id!):!releasedWorks.includes(w.id!)))).map(w=><article key={w.id} className="lf-paper"><div className="mm-cover"><BookOpen/><h3>{w.title}</h3><small>{releasedWorks.includes(w.id!)?motionUiTextV1(getLang(), 'msg_bece60adcd'):motionUiTextV1(getLang(), 'msg_1b146032c1')}</small></div><p>{w.description||motionUiTextV1(getLang(), 'msg_665e2fc85f')}</p><button className="lf-action" onClick={()=>void choose(w,'source')}>{motionUiTextV1(getLang(), 'msg_c7b98bc0d7')}</button><div className="mm-book-actions"><button onClick={()=>void rename(w)}>{motionUiTextV1(getLang(), 'msg_0d0cbac2ee')}</button><button onClick={()=>void exportProjectJSON(w.projectId).then(data=>downloadJSON(data,motionUiTextV1(getLang(), 'msg_1f2c5de70a', { p0: String(w.title) }))).catch(c=>setError(c))}>{motionUiTextV1(getLang(), 'msg_70e372abba')}</button><button onClick={()=>void remove(w)}>{motionUiTextV1(getLang(), 'msg_2f9daa8289')}</button></div></article>)}</div>}{!loading&&!library.length&&<section className="lf-paper"><h3>{motionUiTextV1(getLang(), 'msg_4290416de1')}</h3><p>{motionUiTextV1(getLang(), 'msg_513358b3e0')}</p></section>}</section>:current==='settings'?<Suspense fallback={<p>{motionUiTextV1(getLang(), 'msg_1e7f7ca1dd')}</p>}><Settings project={project??undefined} onOpenDataManagement={()=>void go(path('versions'))}/></Suspense>:scope?<Suspense fallback={<p>{motionUiTextV1(getLang(), 'msg_fe46882ca9')}</p>}>{project&&<Studio key={scope.workId} project={project} scope={scope} page={current}/>}{current==='versions'&&project&&<details className="lf-paper"><summary>{motionUiTextV1(getLang(), 'msg_5f920858b8')}</summary><Data project={project}/></details>}</Suspense>:<section className="lf-paper mm-empty"><h3>{pages.find(([id])=>id===current)?.[1]}</h3><p>{descriptions[current]}</p><p>{motionUiTextV1(getLang(), 'msg_ce56025414')}</p><button className="lf-action" onClick={()=>setCreating(true)}>{motionUiTextV1(getLang(), 'msg_1ea80f0581')}</button></section>}
 {current==='library'&&<ExampleLibrary kind="motion"/>}
 </div></div></section></div>
}
