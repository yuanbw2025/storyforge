import { screenplayDialogNoticeV1 } from '../i18n/screenplay-ui'
import { getLang, useTranslation } from '../i18n'
import type { LangCode } from '../i18n/catalog'
import { screenplayUiTextV1, screenplayFailureTextV1, ScreenplayUiErrorV1 } from '../i18n/screenplay-ui'
import { useAdaptationActiveProject, useAdaptationSourceChapters } from '../hooks/useAdaptationPageSource'
import BrandIcon from '../components/shared/BrandIcon'
import ExampleLibrary from '../components/examples/ExampleLibrary'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { liveQuery } from 'dexie'
import { BookOpen } from 'lucide-react'
import { db } from '../lib/db/schema'
import type { Work, WorkspaceScope, ScreenplayTargetSpecV1 } from '../lib/types'
import { effectiveWorkKind } from '../lib/workspace/work-kind'
import { createImportedAdaptationSource } from '../lib/adaptation/imported-source'
import { switchActiveWork, updateActiveWork } from '../lib/workspace/works'
import { deleteWork } from '../lib/workspace/lifecycle'
import { createAdaptation } from '../lib/adaptation/source-manifest'
import { defaultScreenplayTargetSpec } from '../lib/adaptation/target-defaults'
import { flushPendingEditsV1 } from '../lib/authoring/pending-edit-coordinator'
import { useProductNavigation } from '../components/navigation/product-navigation'
import { screenplayPagePath } from '../components/screenplay/navigation'
import { useMountedProjectSection } from '../lib/workspace/mounted-project-section'
import { useDialog } from '../components/shared/Dialog'
import { useAutoBackup } from '../hooks/useAutoBackup'
import { useGistAutoBackup } from '../hooks/useGistAutoBackup'
import { downloadJSON, exportProjectJSON } from '../lib/export/json-export'
import '../components/longform/longform.css'
import '../components/screenplay/screenplay-pages.css'
import '../components/screenplay/screenplay-layout.css'
const Studio=lazy(()=>import('../components/screenplay/ScreenplayStudio'))
const Settings=lazy(()=>import('../components/settings/SettingsPage'))
const Data=lazy(()=>import('../components/data/DataManagementPanel'))
const pages = (ownedLocale: LangCode) => ([['library',screenplayUiTextV1(ownedLocale, 'msg_0f778fd7c4')],['source',screenplayUiTextV1(ownedLocale, 'msg_7983685f20')],['brief',screenplayUiTextV1(ownedLocale, 'msg_2bf15a89b0')],['structure',screenplayUiTextV1(ownedLocale, 'msg_5cf57eea9a')],['scenes',screenplayUiTextV1(ownedLocale, 'msg_c3f6fba707')],['editor',screenplayUiTextV1(ownedLocale, 'msg_0ee53f44ea')],['grounding',screenplayUiTextV1(ownedLocale, 'msg_d1c53f219d')],['review',screenplayUiTextV1(ownedLocale, 'msg_e05ed9a9d5')],['versions',screenplayUiTextV1(ownedLocale, 'msg_3083a59536')],['settings',screenplayUiTextV1(ownedLocale, 'msg_18a9d61dee')]] as const)
const descriptions = (ownedLocale: LangCode): Record<string,string> => ({source:screenplayUiTextV1(ownedLocale, 'msg_3156b8f2f6'),brief:screenplayUiTextV1(ownedLocale, 'msg_c91432534f'),structure:screenplayUiTextV1(ownedLocale, 'msg_266ccfb83f'),scenes:screenplayUiTextV1(ownedLocale, 'msg_41559930f7'),editor:screenplayUiTextV1(ownedLocale, 'msg_472af44def'),grounding:screenplayUiTextV1(ownedLocale, 'msg_486aee7067'),review:screenplayUiTextV1(ownedLocale, 'msg_0281e770c0'),versions:screenplayUiTextV1(ownedLocale, 'msg_efabee2c6a')})
export { defaultScreenplayTargetSpec } from '../lib/adaptation/target-defaults'
export default function ScreenplayPage(){
  useTranslation()

  const { navigation: productNavigation, t: navigationText } = useProductNavigation()
 const main=useRef<HTMLElement>(null)
 const {pageId='library'}=useParams();const current=pages(getLang()).some(([id])=>id===pageId)?pageId:'library'
 useEffect(()=>{main.current?.scrollTo(0,0);window.scrollTo(0,0)},[current])
 const [params]=useSearchParams();const workId=Number(params.get('work'))||null;const navigate=useNavigate();const dialog=useDialog()
 const [works,setWorks]=useState<Work[]>([]),[loading,setLoading]=useState(true),[failure,setError]=useState<unknown>(''),[busy,setBusy]=useState(false),[creating,setCreating]=useState(params.has('create')),[menu,setMenu]=useState(false),[search,setSearch]=useState(''),[filter,setFilter]=useState('all')
  const error = screenplayFailureTextV1(getLang(), failure)
 const [title,setTitle]=useState(''),[sourceId,setSourceId]=useState(''),[sourceMode,setSourceMode]=useState('local'),[text,setText]=useState(''),[sourceReady,setSourceReady]=useState<WorkspaceScope|null>(null),[range,setRange]=useState('all'),[spec,setSpec]=useState(() => defaultScreenplayTargetSpec(getLang()))
 const work=works.find(w=>w.id===workId&&effectiveWorkKind(w)==='screenplay');const library=works.filter(w=>effectiveWorkKind(w)==='screenplay');const sources=works.filter(w=>effectiveWorkKind(w)==='novel')
 // Keep the scope object stable while live Work metadata changes.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 const scope=useMemo(()=>work?{projectId:work.projectId,workId:work.id!,worldId:work.worldId}:null,[work?.id,work?.projectId,work?.worldId])
 const project=useAdaptationActiveProject(work,setError)
 useMountedProjectSection(project ? scope : null, current === 'library' ? null : current)
 useAutoBackup(work?.projectId??null);useGistAutoBackup(work?.projectId??null)
 useEffect(()=>{const sub=liveQuery(()=>db.works.toArray()).subscribe({next:rows=>{setWorks(rows);setLoading(false)},error:c=>{setError(c);setLoading(false)}});return()=>sub.unsubscribe()},[])
 const {chapters,selection,setSelection}=useAdaptationSourceChapters(sourceId,sources,setError)
 const path = (id: string, selected = workId) => screenplayPagePath(id, selected)
 const go=async(url:string)=>{try{await flushPendingEditsV1();setMenu(false);navigate(url)}catch(c){setError(c)}}
 const choose=async(w:Work,id=current==='library'?'source':current)=>{try{await flushPendingEditsV1();await switchActiveWork(w.projectId,w.id!);setCreating(false);await go(path(id,w.id!))}catch(c){setError(c)}}
 const create=async()=>{
 const ownedRequestLocale = getLang()
const locale = ownedRequestLocale;if(busy)return;setBusy(true);setError('');try{
 if(!title.trim())throw new ScreenplayUiErrorV1('msg_ce5e0d7c37')
 const source=sourceMode==='local'?sources.find(w=>String(w.id)===sourceId):undefined
 let sourceScope=source?{projectId:source.projectId,worldId:source.worldId,workId:source.id!}:sourceReady
 if(sourceMode==='import'&&!sourceScope){const result=await createImportedAdaptationSource({medium:'screenplay',title,text});sourceScope=result.scope;setSourceReady(sourceScope)}
 if(!sourceScope)throw new ScreenplayUiErrorV1('msg_99b6fae599')
 if(sourceMode==='local'&&range==='selected'&&!selection.length)throw new ScreenplayUiErrorV1('msg_7d685b43d7')
 const result=await createAdaptation({sourceScope,sourceWorkId:sourceScope.workId,title:title.trim(),sourceSelection:sourceMode==='local'&&range==='selected'?{mode:'chapters',chapterIds:selection}:{mode:'entire-work'},medium:'screenplay',locale,targetSpec:{...spec,language:locale,titlePage:{...defaultScreenplayTargetSpec(locale).titlePage},episodeCount:spec.format==='film'?null:spec.episodeCount??1}})
 setCreating(false);setTitle('');setSourceReady(null);await go(path('source',result.targetWork.id!))
 }catch(c){setError(c)}finally{setBusy(false)}}
 const rename=async(w:Work)=>{
const title=await dialog.prompt({title:screenplayDialogNoticeV1('msg_954c5a4f3a'),defaultValue:w.title});if(!title?.trim())return;try{await switchActiveWork(w.projectId,w.id!);await updateActiveWork(w.projectId,{title:title.trim()})}catch(c){setError(c)}}
 const remove=async(w:Work)=>{
if(!await dialog.confirm({title:screenplayDialogNoticeV1('msg_b9b7135a70'),message:screenplayDialogNoticeV1('msg_adff7cec58'),confirmText:screenplayDialogNoticeV1('msg_2fb8ff8347')}))return;try{await flushPendingEditsV1();await deleteWork(w.id!);if(workId===w.id)await go('/script/library')}catch(c){setError(c)}}
 return <div className={`longform-app screenplay-app ${menu?'lf-navigation-open':''}`}>
 <header className="lf-top"><button className="lf-brand" aria-label={navigationText('nav.returnHome')} onClick={()=>void go('/')}><BrandIcon/><span><strong>StoryForge</strong><small>{navigationText('nav.brandTagline')}</small></span></button><nav aria-label={navigationText('nav.productNavigation')}>{productNavigation.map(item=><Link key={item.id} to={item.path} aria-current={item.id==='script'?'page':undefined} onClick={e=>{e.preventDefault();void go(item.path)}}>{item.label}</Link>)}</nav></header>
 <aside className="lf-sidebar"><h1>{screenplayUiTextV1(getLang(), 'msg_9661902c51')}</h1><button className="lf-current" onClick={()=>setCreating(!creating)}><BookOpen/><span>{work?.title??screenplayUiTextV1(getLang(), 'msg_1ad2910921')}</span></button><nav aria-label={screenplayUiTextV1(getLang(), 'msg_d64f6e146b')}>{pages(getLang()).map(([id,label])=><button key={id} aria-current={id===current?'page':undefined} onClick={()=>void go(path(id))}>{label}</button>)}</nav></aside>
 <section ref={main} className="lf-main"><header className="lf-heading"><h2>{pages(getLang()).find(([id])=>id===current)?.[1]}</h2><div className="lf-mobile-controls"><button onClick={()=>setMenu(!menu)}>{screenplayUiTextV1(getLang(), 'msg_8dad8e3ba7')}</button></div></header><div className="lf-body"><div className="lf-content">
 {error&&<p role="alert" className="sp-error">{error}</p>}
 {creating&&<section className="lf-paper sp-create"><h3>{screenplayUiTextV1(getLang(), 'msg_1b5ab97827')}</h3>{library.length>0&&<div className="sp-choose">{library.map(w=><button key={w.id} onClick={()=>void choose(w)}>{w.title}</button>)}</div>}<form onSubmit={e=>{e.preventDefault();void create()}}><fieldset disabled={busy}><div className="sp-fields"><label className="sp-wide">{screenplayUiTextV1(getLang(), 'msg_954c5a4f3a')}<input aria-label={screenplayUiTextV1(getLang(), 'msg_954c5a4f3a')} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>{screenplayUiTextV1(getLang(), 'msg_4b296dbd04')}<select aria-label={screenplayUiTextV1(getLang(), 'msg_4b296dbd04')} value={sourceMode} onChange={e=>{setSourceMode(e.target.value);setSourceReady(null)}}><option value="local">{screenplayUiTextV1(getLang(), 'msg_370179f210')}</option><option value="import">{screenplayUiTextV1(getLang(), 'msg_54ac6b1da8')}</option></select></label><label>{screenplayUiTextV1(getLang(), 'msg_0d7a40b0bc')}<select aria-label={screenplayUiTextV1(getLang(), 'msg_0d7a40b0bc')} value={spec.format} onChange={e=>setSpec({...spec,format:e.target.value as ScreenplayTargetSpecV1['format'],episodeCount:e.target.value==='film'?null:1})}><option value="film">{screenplayUiTextV1(getLang(), 'msg_03a3a327af')}</option><option value="series">{screenplayUiTextV1(getLang(), 'msg_cb9a207762')}</option><option value="short-drama">{screenplayUiTextV1(getLang(), 'msg_fc43d4bf61')}</option></select></label><label>{screenplayUiTextV1(getLang(), 'msg_9405f7467f')}<input aria-label={screenplayUiTextV1(getLang(), 'msg_9405f7467f')} type="number" min="1" max="300" value={spec.targetMinutesPerEpisode} onChange={e=>setSpec({...spec,targetMinutesPerEpisode:Number(e.target.value)})}/></label>{spec.format!=='film'&&<label>{screenplayUiTextV1(getLang(), 'msg_6835e15f2b')}<input aria-label={screenplayUiTextV1(getLang(), 'msg_6835e15f2b')} type="number" min="1" value={spec.episodeCount??1} onChange={e=>setSpec({...spec,episodeCount:Number(e.target.value)})}/></label>}
 {sourceMode==='local'?<><label className="sp-wide">{screenplayUiTextV1(getLang(), 'msg_a793903320')}<select aria-label={screenplayUiTextV1(getLang(), 'msg_a793903320')} value={sourceId} onChange={e=>setSourceId(e.target.value)}><option value="">{screenplayUiTextV1(getLang(), 'msg_52b61cf765')}</option>{sources.map(w=><option key={w.id} value={w.id}>{w.title}</option>)}</select></label><label>{screenplayUiTextV1(getLang(), 'msg_7b0f8d1e28')}<select aria-label={screenplayUiTextV1(getLang(), 'msg_7b0f8d1e28')} value={range} onChange={e=>setRange(e.target.value)}><option value="all">{screenplayUiTextV1(getLang(), 'msg_65cd991bbd')}</option><option value="selected">{screenplayUiTextV1(getLang(), 'msg_f9afea4369')}</option></select></label>{range==='selected'&&<div className="sp-wide sp-chapter-picks">{chapters.map(c=><label key={c.id}><input type="checkbox" checked={selection.includes(c.id)} onChange={e=>setSelection(e.target.checked?[...selection,c.id]:selection.filter(id=>id!==c.id))}/>{c.title} · {c.wordCount} {screenplayUiTextV1(getLang(), 'msg_c55038b272')}</label>)}</div>}</>:<label className="sp-wide">{screenplayUiTextV1(getLang(), 'msg_b6241a6f4a')}<textarea aria-label={screenplayUiTextV1(getLang(), 'msg_5f3ad4cadf')} rows={8} value={text} onChange={e=>{setText(e.target.value);setSourceReady(null)}}/><input aria-label={screenplayUiTextV1(getLang(), 'msg_5f5aee1c9f')} type="file" accept=".txt,.md,.docx,.pdf" onChange={e=>{const file=e.target.files?.[0];if(file){setBusy(true);void import('../lib/doc-parser').then(m=>m.extractTextFromFile(file)).then(result=>{setText(result.text);setSourceReady(null)}).catch(c=>setError(c)).finally(()=>setBusy(false))}}}/><small>{screenplayUiTextV1(getLang(), 'msg_a6784c3e8c')}</small></label>}
 </div><button className="lf-action" type="submit">{busy?screenplayUiTextV1(getLang(), 'msg_7c0305bc0c'):screenplayUiTextV1(getLang(), 'msg_4dc5879879')}</button><button type="button" onClick={()=>setCreating(false)}>{screenplayUiTextV1(getLang(), 'msg_2cd0f3be87')}</button></fieldset></form></section>}
 {current==='library'?<section className="sp-library"><div className="sp-library-tools"><button className="lf-action" onClick={()=>setCreating(true)}>{screenplayUiTextV1(getLang(), 'msg_452e5e49e1')}</button><input aria-label={screenplayUiTextV1(getLang(), 'msg_185492a208')} placeholder={screenplayUiTextV1(getLang(), 'msg_7032a908ff')} value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label={screenplayUiTextV1(getLang(), 'msg_76a5e7247b')} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{screenplayUiTextV1(getLang(), 'msg_f505e72b0b')}</option><option value="draft">{screenplayUiTextV1(getLang(), 'msg_3af7842f0a')}</option><option value="complete">{screenplayUiTextV1(getLang(), 'msg_323629b99a')}</option></select></div>{loading?<p>{screenplayUiTextV1(getLang(), 'msg_eccaf952a8')}</p>:<div className="sp-books">{library.filter(w=>w.title.includes(search)&&(filter==='all'||(filter==='complete'?w.status==='completed':w.status!=='completed'))).map(w=><article key={w.id} className="lf-paper"><div className="sp-cover"><BookOpen/><h3>{w.title}</h3><small>{w.status==='completed'?screenplayUiTextV1(getLang(), 'msg_323629b99a'):screenplayUiTextV1(getLang(), 'msg_1b146032c1')}</small></div><p>{w.description||screenplayUiTextV1(getLang(), 'msg_834a26cc6b')}</p><button className="lf-action" onClick={()=>void choose(w,'editor')}>{screenplayUiTextV1(getLang(), 'msg_5a3a7e2d00')}</button><div className="sp-book-actions"><button onClick={()=>void rename(w)}>{screenplayUiTextV1(getLang(), 'msg_0d0cbac2ee')}</button><button onClick={()=>void exportProjectJSON(w.projectId).then(data=>downloadJSON(data,screenplayUiTextV1(getLang(), 'msg_1f2c5de70a', { p0: String(w.title) }))).catch(c=>setError(c))}>{screenplayUiTextV1(getLang(), 'msg_70e372abba')}</button><button onClick={()=>void remove(w)}>{screenplayUiTextV1(getLang(), 'msg_2f9daa8289')}</button></div></article>)}</div>}{!loading&&!library.length&&<section className="lf-paper"><h3>{screenplayUiTextV1(getLang(), 'msg_8476d906be')}</h3><p>{screenplayUiTextV1(getLang(), 'msg_513358b3e0')}</p></section>}</section>:current==='settings'?<Suspense fallback={<p>{screenplayUiTextV1(getLang(), 'msg_1e7f7ca1dd')}</p>}><Settings project={project??undefined} onOpenDataManagement={()=>void go(path('versions'))}/></Suspense>:scope?<Suspense fallback={<p>{screenplayUiTextV1(getLang(), 'msg_c763828a9c')}</p>}><Studio key={scope.workId} scope={scope} page={current}/>{current==='versions'&&project&&<details className="lf-paper"><summary>{screenplayUiTextV1(getLang(), 'msg_5f920858b8')}</summary><Data project={project}/></details>}</Suspense>:<section className="lf-paper sp-empty"><h3>{pages(getLang()).find(([id])=>id===current)?.[1]}</h3><p>{descriptions(getLang())[current]}</p><p>{screenplayUiTextV1(getLang(), 'msg_7886ae4c92')}</p><button className="lf-action" onClick={()=>setCreating(true)}>{screenplayUiTextV1(getLang(), 'msg_1ad2910921')}</button></section>}
 {current==='library'&&<ExampleLibrary kind="script"/>}
 </div></div></section></div>
}
