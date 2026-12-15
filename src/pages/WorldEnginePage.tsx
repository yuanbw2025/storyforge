import { getLang, useTranslation } from '../i18n'
import { worldEngineTranslator, displayWorldEngine, formatWorldEngineDate, type WorldEngineFailure } from '../i18n/world-engine'
import { getWorldNavigation } from '../components/world-engine/world-engine-presentation'
import WorldEngineIssueMessage from '../components/world-engine/WorldEngineIssueMessage'
import { canonicalPowerModule } from '../lib/workspace/module-alias'
import BrandIcon from '../components/shared/BrandIcon'
import WorldDraftSummary from '../components/world-engine/WorldDraftSummary'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { liveQuery } from 'dexie'
import { ArrowRight, BookOpen, CheckCircle2, Database, Globe2, Layers, Map, ScrollText, Sparkles, Users, Waypoints } from 'lucide-react'
import { db } from '../lib/db/schema'
import { matchesLocalWorldLibrary } from '../lib/home/catalog'
import type { Project, World, Work, ProductProductionHandoffV1 } from '../lib/types'
import { isShareableWorld } from '../lib/world-engine/world-identity'
import { createWorkspace } from '../lib/workspace/create-workspace'
import { updateWorldDraftMetadata } from '../lib/world-engine/draft'
import { worldProductionHandoffPathV1 } from '../lib/product-production/handoff'
import { useWorldGroupStore } from '../stores/world-group'
import { useProjectStore } from '../stores/project'
import { flushPendingEditsV1 } from '../lib/authoring/pending-edit-coordinator'
import { useDialog } from '../components/shared/Dialog'
import { worldPrimaryPage, worldModulePath, worldPagePath } from '../components/world-engine/navigation'
import { useMountedProjectSection } from '../lib/workspace/mounted-project-section'
import { useProductNavigation } from '../components/navigation/product-navigation'
import WorldWorkManager from '../components/world-engine/WorldWorkManager'
import { useAutoBackup } from '../hooks/useAutoBackup'
import { useGistAutoBackup } from '../hooks/useGistAutoBackup'
import '../components/longform/longform.css'
import '../components/world-engine/panels.css'
import '../components/world-engine/world-engine.css'

const Workspace=lazy(()=>import('./WorkspacePage'))
const Versions=lazy(()=>import('../components/world-engine/WorldNarrativeReleasePanel'))
const Sharing=lazy(()=>import('../components/product/WorldSharingPanel'))
const Outlet=lazy(()=>import('../components/world-engine/WorldResourceBrowser'))
const Settings=lazy(()=>import('../components/settings/SettingsPage'))
type Row={project:Project;world:World;work:Work}
const contentIcons=[Sparkles,Map,Layers,Users,ScrollText,BookOpen,Waypoints,Globe2]
export default function WorldEnginePage(){
  const { lang } = useTranslation(), t = worldEngineTranslator(lang)
  const { pages, contentPages, primaryPages } = getWorldNavigation(lang)
  const { navigation: productNavigation, t: navigationText } = useProductNavigation()
 const [toolsTarget,setToolsTarget]=useState<HTMLDivElement|null>(null)
 const contentRef=useRef<HTMLDivElement>(null)
 const contentNavRef=useRef<HTMLElement>(null)
 const {pageId='worlds'}=useParams();const definition=pages.find(p=>p.id===pageId)??pages[0]
 const [params]=useSearchParams();const navigate=useNavigate();const dialog=useDialog()
 const projectId=Number(params.get('project'))||null
 const module=definition.modules?.find(([id])=>id===canonicalPowerModule(params.get('module')))?.[0]??definition.modules?.[0]?.[0]
 const [rows,setRows]=useState<Row[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState<WorldEngineFailure|null>(null),[busy,setBusy]=useState(false),[choosing,setChoosing]=useState(params.has('create')),[menu,setMenu]=useState(false),[title,setTitle]=useState(''),[description,setDescription]=useState(''),[search,setSearch]=useState(''),[revision,setRevision]=useState(0)
 const [contentMenu,setContentMenu]=useState(false)
 const visibleRows=rows.filter(r=>matchesLocalWorldLibrary(r.world,search))
 const row=rows.find(r=>r.project.id===projectId)
 useMountedProjectSection(!loading && row && projectId != null && row.world.id != null && row.work.id != null
   ? { projectId, worldId: row.world.id, workId: row.work.id } : null, definition.id === 'worlds' ? null : module ?? definition.id)
 useEffect(()=>{contentRef.current?.scrollTo(0,0)},[definition.id,module,projectId])
 useAutoBackup(row?.project.id??null);useGistAutoBackup(row?.project.id??null)
 useEffect(()=>{const sub=liveQuery(async()=>{
  const [projects,worlds,works]=await Promise.all([db.projects.toArray(),db.worlds.toArray(),db.works.toArray()])
  return projects.flatMap(project=>{
   const world=worlds.find(w=>w.id===project.activeWorldId&&w.projectId===project.id&&isShareableWorld(w))
   const work=works.find(w=>w.id===project.activeWorkId&&w.projectId===project.id&&w.worldId===world?.id)
   return world&&work?[{project,world,work}]:[]
  })
 }).subscribe({next:value=>{setRows(value);setLoading(false)},error:c=>{setError({cause:c,fallback:'loadFailed'});setLoading(false)}});return()=>sub.unsubscribe()},[])
 const path = (id: string, pid = projectId) => worldPagePath(id, pid)
 const go=async(url:string)=>{try{await flushPendingEditsV1();setChoosing(false);setMenu(false);setContentMenu(false);setError(null);navigate(url)}catch(c){setError({cause:c,fallback:'operationFailed'})}}
 const refresh=async()=>{await useProjectStore.getState().loadProjects();setRevision(value=>value+1)}
 const create=async()=>{if(busy||!title.trim())return;setBusy(true);setError(null);try{
  await flushPendingEditsV1()
  const created=await createWorkspace({name:title.trim(),description:description.trim(),genres:[],status:'drafting',targetWordCount:300000},{purpose:'world-engine',kind:'novel',novelProfile:'long'})
  await refresh();setTitle('');setDescription('');await go(path(definition.id==='worlds'?'basics':definition.id,created.project.id!))
 }catch(c){setError({cause:c,fallback:'operationFailed'})}finally{setBusy(false)}}
 const editMetadata=async(target:Row)=>{try{
  const name=await dialog.prompt({title:()=>displayWorldEngine(getLang(),'worldName'),defaultValue:target.world.name});if(name===null)return
  const description=await dialog.prompt({title:()=>displayWorldEngine(getLang(),'worldDescription'),defaultValue:target.world.description});if(description===null)return
  await updateWorldDraftMetadata({projectId:target.project.id!,worldId:target.world.id!,workId:target.work.id!},{name,description},target.world.updatedAt)
 }catch(c){setError({cause:c,fallback:'operationFailed'})}}
 const enableMultiWorld=async()=>{if(!row||busy)return;setBusy(true);try{await flushPendingEditsV1();if(await useWorldGroupStore.getState().enableMultiWorld(row.project.id!)){await refresh()}}catch(c){setError({cause:c,fallback:'operationFailed'})}finally{setBusy(false)}}
 const remove=async(target:Row)=>{try{await flushPendingEditsV1();await useProjectStore.getState().deleteProject(target.project.id!);if(projectId===target.project.id&&!(await db.projects.get(projectId!)))await go('/world/worlds')}catch(c){setError({cause:c,fallback:'operationFailed'})}}
 const handoff=(value:ProductProductionHandoffV1)=>{void go(worldProductionHandoffPathV1(value))}
 const modules=definition.modules??[]
 const primaryId=worldPrimaryPage(definition.id)
 const isWorldbuilding=primaryId==='worldbuilding'
 const hasContentNav=isWorldbuilding||modules.length>1
 useEffect(()=>{contentNavRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({block:'nearest'})},[definition.id,module,contentMenu])
 return <div className={`longform-app world-engine-app ${menu?'lf-navigation-open':''} ${contentMenu?'lf-step-menu-open':''}`} data-testid="world-engine-page">
  <header className="lf-top"><button className="lf-brand" aria-label={navigationText('nav.returnHome')} onClick={()=>void go('/')}><BrandIcon/><span><strong>StoryForge</strong><small>{navigationText('nav.brandTagline')}</small></span></button><nav aria-label={navigationText('nav.productNavigation')}>{productNavigation.map(item=><Link key={item.id} to={item.path} aria-current={item.id==='world'?'page':undefined} onClick={e=>{e.preventDefault();void go(item.path)}}>{item.label}</Link>)}</nav></header>
  <aside className="lf-sidebar"><h1>{t('engine')}</h1><button className="lf-current" onClick={()=>setChoosing(!choosing)}><Globe2/><span>{row?.world.name??t('chooseWorld')}</span></button><nav aria-label={t('pageNavigation')}>{primaryPages.map(p=><button key={p.id} aria-current={p.id===primaryId?'page':undefined} onClick={()=>void go(path(p.id))}>{p.label}</button>)}</nav></aside>
  <section className="lf-main"><header className="lf-heading"><small>{t('engine')} › {isWorldbuilding&&definition.id!=='worldbuilding'?t('page_worldbuilding')+' › ':''}{definition.label}{row?` · ${row.world.code}`:''}</small><h2>{isWorldbuilding?t('page_worldbuilding'):definition.label}</h2>{row&&definition.id==='story'&&<small>{t('currentNarrative',{title:row.work.title})}</small>}<div className="we-editor-tools" ref={setToolsTarget}/><div className="lf-mobile-controls"><button aria-expanded={menu} onClick={()=>{setMenu(!menu);setContentMenu(false)}}>{t('worldMenu')}</button>{hasContentNav&&<button aria-expanded={contentMenu} onClick={()=>{setContentMenu(!contentMenu);setMenu(false)}}>{isWorldbuilding?t('settingMenu'):t('contentMenu')}</button>}</div></header>
  <div className={`lf-body ${hasContentNav?'lf-with-steps':''}`}>
   {hasContentNav&&<aside ref={contentNavRef} className="lf-steps we-content-sidebar"><h3>{isWorldbuilding?t('settingCategories'):definition.label}</h3><nav aria-label={t('contentNavigation')}>{isWorldbuilding?<>
    <button aria-current={definition.id==='worldbuilding'?'page':undefined} onClick={()=>void go(path('worldbuilding'))}>{t('settingOverview')}</button>
    {contentPages.map(group=><div className="we-content-group" key={group.id}>
     <button className="we-content-family" aria-expanded={definition.id===group.id} onClick={()=>void go(path(group.id))}>{group.label}</button>
     {definition.id===group.id&&<div className="we-content-modules">{group.modules?.map(([id,label])=><button key={id} aria-current={id===module?'page':undefined} onClick={()=>void go(projectId?worldModulePath(projectId,id):`/world/${group.id}?module=${id}`)}>{label}</button>)}</div>}
    </div>)}
   </>:modules.map(([id,label])=><button key={id} aria-current={id===module?'page':undefined} onClick={()=>void go(projectId?worldModulePath(projectId,id):`/world/${definition.id}?module=${id}`)}>{label}</button>)}</nav></aside>}
   <div ref={contentRef} className="lf-content">
    {error&&<div className="we-error" role="alert"><WorldEngineIssueMessage failure={error}/></div>}
    {choosing&&<section className="lf-paper"><h3>{t('chooseWorld')}</h3><p>{t('selectionHelp')}</p><div className="we-actions">{rows.map(r=><button className="lf-action" key={r.world.id} onClick={()=>void go(path(definition.id,r.project.id!))}>{r.world.name} · {r.world.code}</button>)}</div><form onSubmit={e=>{e.preventDefault();void create()}}><fieldset disabled={busy}><label>{t('worldName')}<input aria-label={t('newWorldName')} value={title} maxLength={200} onChange={e=>setTitle(e.target.value)}/></label><label>{t('worldDescription')}<textarea aria-label={t('newWorldDescription')} value={description} maxLength={20000} onChange={e=>setDescription(e.target.value)}/></label><div className="we-actions"><button className="lf-action lf-action-primary" disabled={!title.trim()}>{busy?t('creatingWorld'):t('createWorld')}</button><button className="lf-action" type="button" onClick={()=>setChoosing(false)}>{t('continueBrowsing')}</button></div></fieldset></form></section>}
    {loading?<p role="status">{t('loadingWorlds')}</p>:definition.id==='worlds'?<>
     <section className="we-library-tools"><div className="we-actions"><button className="lf-action lf-action-primary" onClick={()=>setChoosing(true)}>{t('newWorld')}</button><button className="lf-action" onClick={()=>void go(path('sharing'))}>{t('importWorld')}</button><input aria-label={t('searchWorlds')} placeholder={t('searchPlaceholder')} value={search} onChange={e=>setSearch(e.target.value)}/></div><p>{t('localWorldsHelp')}</p></section>
     <div className="lf-library-grid">{visibleRows.map(r=><article className="lf-paper" key={r.world.id}><small>{r.world.code} · {r.world.currentVersion?t('publishedVersion',{version:String(r.world.currentVersion)}):t('unpublished')}</small><h3>{r.world.name}</h3><p>{r.world.description||t('missingDescription')}</p><div className="we-actions"><button className="lf-action lf-action-primary" onClick={()=>void go(path('basics',r.project.id!))}>{t('editWorld')}</button><button className="lf-action" onClick={()=>void go(path('versions',r.project.id!))}>{t('page_versions')}</button><button onClick={()=>void editMetadata(r)}>{t('editMetadata')}</button><button onClick={()=>void remove(r)}>{t('deleteWorld')}</button></div></article>)}</div>{!rows.length?<p className="we-library-empty">{t('noWorlds')}</p>:!visibleRows.length&&<p className="we-library-empty" role="status">{t('noMatches')}</p>}
    </>:definition.id==='worldbuilding'?<div className="we-overview-layout">
     <section className="lf-paper we-setting-overview"><h3>{row?.world.name??t('worldTakingShape')}</h3><p>{row?.world.description||definition.description}</p><div className="we-setting-grid">{contentPages.map((group,index)=>{const Icon=contentIcons[index];return <button key={group.id} className="we-setting-card" onClick={()=>void go(path(group.id))}><span className="we-setting-icon"><Icon size={22}/></span><span><strong>{group.label}</strong><small>{group.description}</small></span><ArrowRight size={17}/></button>})}</div></section>
     <aside className="we-overview-context" aria-label={t('statusAndOutlet')}>
      {row&&<details className="lf-paper"><summary>{t('draftOverview')}</summary><WorldDraftSummary project={row.project}/></details>}
      <section className="lf-paper we-world-status"><h3><CheckCircle2 size={21}/>{t('worldStatus')}</h3>{row?<><dl><div><dt>{t('currentWorld')}</dt><dd>{row.world.name}</dd></div><div><dt>{t('editing')}</dt><dd>{t('worldDraft')}</dd></div><div><dt>{t('frozenVersion')}</dt><dd>{row.world.currentVersion?`v${row.world.currentVersion}`:t('notFrozen')}</dd></div><div><dt>{t('metadataUpdated')}</dt><dd>{formatWorldEngineDate(lang,row.world.updatedAt)}</dd></div></dl><p>{t('refreezeHelp')}</p></>:<p>{t('browseHelp')}</p>}<button className="lf-action lf-action-primary" onClick={()=>row?void go(path('versions')):setChoosing(true)}>{row?t('checkAndFreeze'):t('chooseWorld')}</button></section>
      <section className="lf-paper we-world-outlet"><h3><Database size={21}/>{t('page_outlet')}</h3><p>{t('outletHelp')}</p><button className="lf-action" onClick={()=>void go(path('outlet'))}>{t('viewOutlet')}<ArrowRight size={16}/></button></section>
     </aside>
    </div>:<Suspense fallback={<p role="status">{t('openingFeature')}</p>}>
     {['sharing','community'].includes(definition.id)?<>{definition.id==='community'&&<section className="lf-paper"><h3>{t('sharingPreparation')}</h3><p>{t('sharingHelp')}</p><button className="lf-action" onClick={()=>void go(path('versions'))}>{t('manageVersions')}</button></section>}<Sharing key={projectId??'empty'} project={row?.project} worldReleaseRevision={revision} onImported={async id=>{await refresh();await go(path('basics',id))}}/></>:definition.id==='settings'&&!row?<Settings/>:!row?<section className="lf-paper"><h3>{module?modules.find(([id])=>id===module)?.[1]:definition.label}</h3>{!isWorldbuilding&&<p>{definition.description}</p>}<p>{projectId?t('worldUnavailable'):t('noSelection')}</p><button className="lf-action lf-action-primary" onClick={()=>setChoosing(true)}>{t('chooseWorld')}</button></section>:<>
      {definition.id==='versions'?<Versions key={`${projectId}:${row.work.id}`} projectId={projectId!} activeWorkId={row.work.id} onChanged={refresh} onOpenProductProduction={handoff}/>:definition.id==='outlet'?<Outlet key={`${projectId}:${revision}`} projectId={projectId!} worldId={row.world.id!} initialReleaseId={Number(params.get('release'))||undefined} onEdit={()=>void go(path('basics'))} onVersions={()=>void go(path('versions'))}/>:module?<>
       {definition.id==='story'&&module==='info'&&<section className="lf-paper"><p>{t('narrativeHelp')}</p><WorldWorkManager scope={{projectId:projectId!,worldId:row.world.id!,workId:row.work.id!}} onChanged={refresh}/></section>}
       {definition.id==='multiverse'&&!row.project.enableMultiWorld?<section className="lf-paper"><h3>{t('enableMultiHeading')}</h3><p>{t('enableMultiHelp')}</p><button className="lf-action lf-action-primary" disabled={busy} onClick={()=>void enableMultiWorld()}>{t('enableMulti')}</button></section>:<div className={`we-editor we-module-${module} ${definition.id==='map'?'we-map-editor':''}`}><Workspace key={`${projectId}:${row.work.id}`} embeddedProjectId={projectId!} embeddedModule={module} embeddedToolsTarget={toolsTarget}/></div>}
      </>:null}
     </>}
    </Suspense>}
   </div>
  </div></section>
 </div>
}
