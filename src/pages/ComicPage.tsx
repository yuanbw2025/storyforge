import { comicNavigationV1 } from '../components/comic/navigation'
import { comicDialogNoticeV1 } from '../i18n/comic-ui'
import { getLang, useTranslation } from '../i18n'

import { comicUiTextV1, comicFailureTextV1, ComicUiErrorV1 } from '../i18n/comic-ui'
import { useAdaptationActiveProject, useAdaptationSourceChapters } from '../hooks/useAdaptationPageSource'
import { useCompactCategoryScroll } from '../hooks/useCompactCategoryScroll'
import BrandIcon from '../components/shared/BrandIcon'
import ExampleLibrary from '../components/examples/ExampleLibrary'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { liveQuery } from 'dexie'
import { BookOpen } from 'lucide-react'
import { db } from '../lib/db/schema'
import type { Work, WorkspaceScope } from '../lib/types'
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
import '../components/comic/comic-pages.css'
import '../components/comic/comic-layout-compact.css'

import ComicTargetFields from '../components/comic/ComicTargetFields'
const Studio=lazy(()=>import('../components/comic/ComicStudio'))
const Settings=lazy(()=>import('../components/settings/SettingsPage'))
const Data=lazy(()=>import('../components/data/DataManagementPanel'))
export { defaultComicTargetSpec } from '../lib/comic/authoring'
import { defaultComicTargetSpec } from '../lib/comic/authoring'
export default function ComicPage(){
  useTranslation()
 const {pages,groups:comicGroups,contentGroups:comicContentGroups,descriptions}=comicNavigationV1(getLang())

  const { navigation: productNavigation, t: navigationText } = useProductNavigation()
 const main=useRef<HTMLElement>(null)
 const {pageId='library'}=useParams();const current=pages.some(([id])=>id===pageId)?pageId:'library'
 useEffect(()=>{main.current?.scrollTo(0,0);window.scrollTo(0,0);const nav=main.current?.querySelector<HTMLElement>('.cp-subnav');const active=nav?.querySelector<HTMLElement>('button[aria-current="page"]');if(nav&&active)nav.scrollTop+=active.getBoundingClientRect().top-nav.getBoundingClientRect().top-nav.clientHeight/2},[current])
 useCompactCategoryScroll(main, '.cp-subnav', current)
 const [params]=useSearchParams();const workId=Number(params.get('work'))||null;const navigate=useNavigate();const dialog=useDialog()
 const [works,setWorks]=useState<Work[]>([]),[loading,setLoading]=useState(true),[failure,setError]=useState<unknown>(''),[busy,setBusy]=useState(false),[creating,setCreating]=useState(params.has('create')),[menu,setMenu]=useState(false),[search,setSearch]=useState(''),[filter,setFilter]=useState('all')
  const error = comicFailureTextV1(getLang(), failure)
 const [title,setTitle]=useState(''),[sourceId,setSourceId]=useState(''),[sourceMode,setSourceMode]=useState('local'),[text,setText]=useState(''),[sourceReady,setSourceReady]=useState<WorkspaceScope|null>(null),[range,setRange]=useState('all'),[spec,setSpec]=useState(()=>defaultComicTargetSpec(getLang()))
 const freshTargetDefaults=useRef(new Set(['audience','artStyleBrief']))
 const targetDefaults=defaultComicTargetSpec(getLang())
 const displayedSpec={...spec,...Object.fromEntries([...freshTargetDefaults.current].map(key=>[key,targetDefaults[key as 'audience'|'artStyleBrief']]))}
 const changeSpec=(next:typeof spec)=>{for(const key of freshTargetDefaults.current)if(next[key as 'audience'|'artStyleBrief']!==displayedSpec[key as 'audience'|'artStyleBrief'])freshTargetDefaults.current.delete(key);setSpec(next)}
 const work=works.find(w=>w.id===workId&&effectiveWorkKind(w)==='comic');const library=works.filter(w=>effectiveWorkKind(w)==='comic');const sources=works.filter(w=>effectiveWorkKind(w)==='novel')
 // Keep the scope object stable while live Work metadata changes.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 const scope=useMemo(()=>work?{projectId:work.projectId,workId:work.id!,worldId:work.worldId}:null,[work?.id,work?.projectId,work?.worldId])
 const project=useAdaptationActiveProject(work,setError)
 useAutoBackup(work?.projectId??null);useGistAutoBackup(work?.projectId??null)
 useEffect(()=>{const sub=liveQuery(()=>db.works.toArray()).subscribe({next:rows=>{setWorks(rows);setLoading(false)},error:c=>{setError(c);setLoading(false)}});return()=>sub.unsubscribe()},[])
 const {chapters,selection,setSelection}=useAdaptationSourceChapters(sourceId,sources,setError)
 const path=(id:string,selected:number|null=workId)=>`/comic/${id}${selected?`?work=${selected}`:''}`
 const go=async(url:string)=>{try{await flushPendingEditsV1();setMenu(false);navigate(url)}catch(c){setError(c)}}
 const choose=async(w:Work,id=current==='library'?'source':current)=>{try{await flushPendingEditsV1();await switchActiveWork(w.projectId,w.id!);setCreating(false);await go(path(id,w.id!))}catch(c){setError(c)}}
 const create=async()=>{
const targetSpecSnapshot=structuredClone(displayedSpec)

const ownedRequestLocale=getLang()
if(busy)return;setBusy(true);setError('');try{
 if(!title.trim())throw new ComicUiErrorV1('msg_fd030a11a7')
 const source=sourceMode==='local'?sources.find(w=>String(w.id)===sourceId):undefined
 let sourceScope=source?{projectId:source.projectId,worldId:source.worldId,workId:source.id!}:sourceReady
 if(sourceMode==='import'&&!sourceScope){if(!text.trim())throw new ComicUiErrorV1('msg_79b55a80f0');const result=await createWorkspace({name:comicUiTextV1(ownedRequestLocale, 'msg_73175f65f9', { p0: String(title.trim()) }),description:comicUiTextV1(ownedRequestLocale, 'msg_f70feddec1'),genres:[],status:'drafting',targetWordCount:Math.max(5000,text.length)},{purpose:'independent-work',kind:'novel',novelProfile:'long',importedNovelText:text,locale:ownedRequestLocale});sourceScope=result.scope;setSourceReady(sourceScope)}
 if(!sourceScope)throw new ComicUiErrorV1('msg_99b6fae599')
 if(sourceMode==='local'&&range==='selected'&&!selection.length)throw new ComicUiErrorV1('msg_7d685b43d7')
 const result=await createAdaptation({sourceScope,sourceWorkId:sourceScope.workId,title:title.trim(),sourceSelection:sourceMode==='local'&&range==='selected'?{mode:'chapters',chapterIds:selection}:{mode:'entire-work'},medium:'comic',targetSpec:targetSpecSnapshot,locale:ownedRequestLocale})
 setCreating(false);setTitle('');setSourceReady(null);await go(path('source',result.targetWork.id!))
 }catch(c){setError(c)}finally{setBusy(false)}}
 const rename=async(w:Work)=>{

const title=await dialog.prompt({title:comicDialogNoticeV1('msg_f90934c541'),defaultValue:w.title});if(!title?.trim())return;try{await switchActiveWork(w.projectId,w.id!);await updateActiveWork(w.projectId,{title:title.trim()})}catch(c){setError(c)}}
 const remove=async(w:Work)=>{

if(!await dialog.confirm({title:comicDialogNoticeV1('msg_5617faa3af'),message:comicDialogNoticeV1('msg_9d36b9e813'),confirmText:comicDialogNoticeV1('msg_cf712e5bef')}))return;try{await flushPendingEditsV1();await deleteWork(w.id!);if(workId===w.id)await go('/comic/library')}catch(c){setError(c)}}
 return <div className={`longform-app comic-app ${menu?'lf-navigation-open':''}`}>
 <header className="lf-top"><button className="lf-brand" aria-label={navigationText('nav.returnHome')} onClick={()=>void go('/')}><BrandIcon/><span><strong>StoryForge</strong><small>{navigationText('nav.brandTagline')}</small></span></button><nav aria-label={navigationText('nav.productNavigation')}>{productNavigation.map(item=><Link key={item.id} to={item.path} aria-current={item.id==='comic'?'page':undefined} onClick={e=>{e.preventDefault();void go(item.path)}}>{item.label}</Link>)}</nav></header>
 <aside className="lf-sidebar"><small>{comicUiTextV1(getLang(), 'msg_c63add243b')}</small><h1>{comicUiTextV1(getLang(), 'msg_854f5bfea3')}</h1><p>{comicUiTextV1(getLang(), 'msg_ed62bd2d58')}</p><button className="lf-current" onClick={()=>setCreating(!creating)}><BookOpen/><span>{work?.title??comicUiTextV1(getLang(), 'msg_2038745f92')}</span></button><nav aria-label={comicUiTextV1(getLang(), 'msg_19afcfcfd0')}>{comicGroups.map(group=><button key={group.id} aria-current={group.pages.includes(current)?'page':undefined} onClick={()=>void go(path(group.id))}>{group.label}</button>)}</nav></aside>
 <section ref={main} className="lf-main"><header className="lf-heading"><small>{comicUiTextV1(getLang(), 'msg_d7c51b6522', { p0: String(pages.find(([id])=>id===current)?.[1]) })}</small><h2>{comicGroups.find(g=>g.pages.includes(current))?.label}</h2><div className="lf-mobile-controls"><button onClick={()=>setMenu(!menu)}>{comicUiTextV1(getLang(), 'msg_4d1d118ccc')}</button></div></header><div className="lf-body"><div className="lf-content">{(comicGroups.find(group=>group.pages.includes(current))?.pages.length??0)>1&&<nav className="cp-subnav" aria-label={comicUiTextV1(getLang(), 'msg_352990c36d')}>{comicContentGroups.map(group=>{const items=group.pages.filter(id=>comicGroups.find(g=>g.pages.includes(current))?.pages.includes(id));return items.length>0&&<section key={group.id}><small>{items.length>1?group.label:null}</small>{items.map(id=><button key={id} aria-current={id===current?'page':undefined} onClick={()=>void go(path(id))}>{pages.find(([key])=>key===id)?.[1]}</button>)}</section>})}</nav>}
 {error&&<p role="alert" className="cp-error">{error}</p>}
 {creating&&<section className="lf-paper cp-create"><h3>{comicUiTextV1(getLang(), 'msg_5d28d8c799')}</h3>{library.length>0&&<div className="cp-choose">{library.map(w=><button key={w.id} onClick={()=>void choose(w)}>{w.title}</button>)}</div>}<form onSubmit={e=>{e.preventDefault();void create()}}><fieldset disabled={busy}><div className="cp-fields"><label className="cp-wide">{comicUiTextV1(getLang(), 'msg_f90934c541')}<input aria-label={comicUiTextV1(getLang(), 'msg_f90934c541')} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>{comicUiTextV1(getLang(), 'msg_4b296dbd04')}<select aria-label={comicUiTextV1(getLang(), 'msg_4b296dbd04')} value={sourceMode} onChange={e=>{setSourceMode(e.target.value);setSourceReady(null)}}><option value="local">{comicUiTextV1(getLang(), 'msg_370179f210')}</option><option value="import">{comicUiTextV1(getLang(), 'msg_54ac6b1da8')}</option></select></label><ComicTargetFields value={displayedSpec} onChange={changeSpec}/>
 {sourceMode==='local'?<><label className="cp-wide">{comicUiTextV1(getLang(), 'msg_a793903320')}<select aria-label={comicUiTextV1(getLang(), 'msg_a793903320')} value={sourceId} onChange={e=>setSourceId(e.target.value)}><option value="">{comicUiTextV1(getLang(), 'msg_52b61cf765')}</option>{sources.map(w=><option key={w.id} value={w.id}>{w.title}</option>)}</select></label><label>{comicUiTextV1(getLang(), 'msg_7b0f8d1e28')}<select aria-label={comicUiTextV1(getLang(), 'msg_7b0f8d1e28')} value={range} onChange={e=>setRange(e.target.value)}><option value="all">{comicUiTextV1(getLang(), 'msg_65cd991bbd')}</option><option value="selected">{comicUiTextV1(getLang(), 'msg_f9afea4369')}</option></select></label>{range==='selected'&&<div className="cp-wide cp-chapter-picks">{chapters.map(c=><label key={c.id}><input type="checkbox" checked={selection.includes(c.id)} onChange={e=>setSelection(e.target.checked?[...selection,c.id]:selection.filter(id=>id!==c.id))}/>{c.title} · {c.wordCount} {comicUiTextV1(getLang(), 'msg_c55038b272')}</label>)}</div>}</>:<label className="cp-wide">{comicUiTextV1(getLang(), 'msg_b6241a6f4a')}<textarea aria-label={comicUiTextV1(getLang(), 'msg_5f3ad4cadf')} rows={8} value={text} onChange={e=>{setText(e.target.value);setSourceReady(null)}}/><input aria-label={comicUiTextV1(getLang(), 'msg_5f5aee1c9f')} type="file" accept=".txt,.md,.docx,.pdf" onChange={e=>{const file=e.target.files?.[0];if(file){setBusy(true);void import('../lib/doc-parser').then(m=>m.extractTextFromFile(file)).then(result=>{setText(result.text);setSourceReady(null)}).catch(c=>setError(c)).finally(()=>setBusy(false))}}}/><small>{comicUiTextV1(getLang(), 'msg_3534ba7251')}</small></label>}
 </div><button className="lf-action" type="submit">{busy?comicUiTextV1(getLang(), 'msg_7c0305bc0c'):comicUiTextV1(getLang(), 'msg_66017e7932')}</button><button type="button" onClick={()=>setCreating(false)}>{comicUiTextV1(getLang(), 'msg_2cd0f3be87')}</button></fieldset></form></section>}
 {current==='library'?<section className="cp-library"><div className="cp-library-tools"><button className="lf-action" onClick={()=>setCreating(true)}>{comicUiTextV1(getLang(), 'msg_fcf0becd6c')}</button><input aria-label={comicUiTextV1(getLang(), 'msg_68f335f1cc')} placeholder={comicUiTextV1(getLang(), 'msg_7032a908ff')} value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label={comicUiTextV1(getLang(), 'msg_dab7677a05')} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{comicUiTextV1(getLang(), 'msg_f505e72b0b')}</option><option value="draft">{comicUiTextV1(getLang(), 'msg_3af7842f0a')}</option><option value="complete">{comicUiTextV1(getLang(), 'msg_323629b99a')}</option></select></div>{loading?<p>{comicUiTextV1(getLang(), 'msg_eccaf952a8')}</p>:<div className="cp-books">{library.filter(w=>w.title.includes(search)&&(filter==='all'||(filter==='complete'?w.status==='completed':w.status!=='completed'))).map(w=><article key={w.id} className="lf-paper"><div className="cp-cover"><BookOpen/><h3>{w.title}</h3><small>{w.status==='completed'?comicUiTextV1(getLang(), 'msg_323629b99a'):comicUiTextV1(getLang(), 'msg_1b146032c1')}</small></div><p>{w.description||comicUiTextV1(getLang(), 'msg_d0324e4f22')}</p><button className="lf-action" onClick={()=>void choose(w,'layout')}>{comicUiTextV1(getLang(), 'msg_84b97f1996')}</button><div className="cp-book-actions"><button onClick={()=>void rename(w)}>{comicUiTextV1(getLang(), 'msg_0d0cbac2ee')}</button><button onClick={()=>void exportProjectJSON(w.projectId).then(data=>downloadJSON(data,comicUiTextV1(getLang(), 'msg_1f2c5de70a', { p0: String(w.title) }))).catch(c=>setError(c))}>{comicUiTextV1(getLang(), 'msg_70e372abba')}</button><button onClick={()=>void remove(w)}>{comicUiTextV1(getLang(), 'msg_2f9daa8289')}</button></div></article>)}</div>}{!loading&&!library.length&&<section className="lf-paper"><h3>{comicUiTextV1(getLang(), 'msg_1fb7743d44')}</h3><p>{comicUiTextV1(getLang(), 'msg_513358b3e0')}</p></section>}</section>:current==='settings'?<Suspense fallback={<p>{comicUiTextV1(getLang(), 'msg_1e7f7ca1dd')}</p>}><Settings project={project??undefined} onOpenDataManagement={()=>void go(path('versions'))}/></Suspense>:scope?<Suspense fallback={<p>{comicUiTextV1(getLang(), 'msg_05035c75a4')}</p>}><Studio key={scope.workId} scope={scope} page={current}/>{current==='versions'&&project&&<details className="lf-paper"><summary>{comicUiTextV1(getLang(), 'msg_5f920858b8')}</summary><Data project={project}/></details>}</Suspense>:<section className="lf-paper cp-empty"><h3>{pages.find(([id])=>id===current)?.[1]}</h3><p>{descriptions[current]}</p><p>{comicUiTextV1(getLang(), 'msg_c456796383')}</p><button className="lf-action" onClick={()=>setCreating(true)}>{comicUiTextV1(getLang(), 'msg_2038745f92')}</button></section>}
 {current==='library'&&<ExampleLibrary kind="comic"/>}
 </div></div></section></div>
}
