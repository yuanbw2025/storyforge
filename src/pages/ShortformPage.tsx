import { AndroidNovelChrome, AndroidShelfBar } from '../components/editor/AndroidNovelChrome'
import { rememberPage, resumePath, writingOwner } from '../lib/workspace/android-writing-place'
import { androidBuild, useNovelViewport, useNovelBack } from '../components/editor/AndroidManuscript'
import { getProjectCopy as getSfPanelCopy } from "../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage } from "../i18n/project-copy-react"
import { useTranslation } from '../i18n'
import { type ShortNovelMessageKey, shortNovelTranslatorV1, shortNovelFailureTextV1, ShortNovelMessageErrorV1 } from '../i18n/short-novel'
import { getLang } from '../i18n'
import { displayBackupSafety } from '../i18n/backup-safety'
import BrandIcon from '../components/shared/BrandIcon'
import ExampleLibrary from '../components/examples/ExampleLibrary'
import { ensureShortNovelProductionV1, reopenShortNovelProductionV1 } from '../lib/short-novel/service'
import { useAutoBackup } from '../hooks/useAutoBackup'
import { useGistAutoBackup } from '../hooks/useGistAutoBackup'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { liveQuery } from 'dexie'
import { BookOpen, MoreHorizontal } from 'lucide-react'
import { db } from '../lib/db/schema'
import type { Project, Work } from '../lib/types'
import { createWorkspace } from '../lib/workspace/create-workspace'
import { effectiveNovelProfile, effectiveWorkKind } from '../lib/workspace/work-kind'
import { deleteWork } from '../lib/workspace/lifecycle'
import { requireBackupBefore } from '../lib/safety/require-backup-before'
import { readCanonicalWorkManuscriptWordCount, switchActiveWork } from '../lib/workspace/works'
import { downloadAndExpandShortNovelV1 } from '../lib/short-novel/expansion'
import { useProjectStore } from '../stores/project'
import { useDialog } from '../components/shared/Dialog'
import { useProductNavigation } from '../components/navigation/product-navigation'
import { shortformPagePath } from '../components/short-novel/navigation'
import { useMountedProjectSection } from '../lib/workspace/mounted-project-section'
import { flushPendingEditsV1 } from '../lib/authoring/pending-edit-coordinator'
import type { Stage } from '../components/short-novel/ShortNovelStudio'
import '../components/longform/longform.css'
import '../components/short-novel/shortform.css'

const Studio = lazy(() => import('../components/short-novel/ShortNovelStudio'))
const Worlds = lazy(() => import('../components/longform/LongformWorlds'))
const DataManagement = lazy(() => import('../components/data/DataManagementPanel'))
const Settings = lazy(() => import('../components/settings/SettingsPage'))
const stages: Record<string,Stage> = {intent:'brief',story:'design',chapters:'plan',editor:'draft',review:'review',versions:'release'}
const PAGE_DESCRIPTIONS: Record<string,string> = {
  get intent() { return getSfPanelCopy().text("/source_1186a874e6a2c74379976e7f") },
  get story() { return getSfPanelCopy().text("/source_b681f74e445377de4c1b5cfd") },
  get chapters() { return getSfPanelCopy().text("/source_3fd651991ec70daf6496947a") },
  get editor() { return getSfPanelCopy().text("/source_9e55651756546b82a1e46a9f") },
  get review() { return getSfPanelCopy().text("/source_771b149573891aa9c7f4c775") },
  get versions() { return getSfPanelCopy().text("/source_adba9dd4fe8ca27fb8851a9b") },
  get derive() { return getSfPanelCopy().text("/source_31010557a47b4e1c1388d24b") },
  get community() { return getSfPanelCopy().text("/source_d0b369e95a5722263ff52f72") },
}
const dialogLabel = (key: ShortNovelMessageKey) => () => shortNovelTranslatorV1(getLang())(key)
// Count visible Android cards from the saved manuscript, without writing Work
// metadata or loading every novel when the shelf opens.
function AndroidSavedCount({ work }: { work: Work }) {
  const [count, setCount] = useState<number | null>(null)
  const ref = useRef<HTMLSpanElement>(null)
  const { projectId, worldId, id } = work
  useEffect(() => {
    if (!id || !ref.current) return
    const subscribe = () => liveQuery(() =>
      readCanonicalWorkManuscriptWordCount({ projectId, worldId, workId: id })
    ).subscribe({ next: setCount, error: () => setCount(null) })
    let sub: ReturnType<typeof subscribe> | undefined
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) sub ??= subscribe()
      else { sub?.unsubscribe(); sub = undefined }
    }, { rootMargin: '160px' })
    observer.observe(ref.current)
    return () => { observer.disconnect(); sub?.unsubscribe() }
  }, [projectId, worldId, id])
  return <span ref={ref}>{count?.toLocaleString(getLang()) ?? '—'}</span>
}

export default function ShortformPage() {
  const { lang } = useTranslation(), t = shortNovelTranslatorV1(lang)
const PAGE_LABELS = [['library',getSfPanelCopy().text("/source_2c365332399254610edfa825")],['intent',getSfPanelCopy().text("/source_57e500d6b6ec7d52c5e70cee")],['story',getSfPanelCopy().text("/source_a4b297949d88da35cc5df7a5")],['chapters',getSfPanelCopy().text("/source_2f5d8988a80f67e54204b14b")],['editor',getSfPanelCopy().text("/source_7e2474c0a253d41e8bafb560")],['review',getSfPanelCopy().text("/source_4920b795793added40d785eb")],['versions',getSfPanelCopy().text("/source_2caa932a21ab2adc452c1818")],['derive',getSfPanelCopy().text("/source_310dc97b342c1ec7e67b32f7")],['community',getSfPanelCopy().text("/source_ee82eca57a98435ceef60e8d")],['settings',getSfPanelCopy().text("/source_bc9dc0b7a613a2eb8ecf0efb")]] as const
  const pages = PAGE_LABELS
  const descriptions = PAGE_DESCRIPTIONS
  const { navigation: productNavigation, t: navigationText } = useProductNavigation()
  const { pageId = 'library' } = useParams()
  const current = pages.some(([id])=>id===pageId) ? pageId : 'library'
  const [params] = useSearchParams()
  const projectId = Number(params.get('project')) || null
  const workParam = Number(params.get('work'))
  const requestedWorkId = Number.isSafeInteger(workParam) && workParam > 0 ? workParam : null
  const chapterParam = Number(params.get('chapter'))
  const initialOutlineNodeId = current === 'editor' && Number.isSafeInteger(chapterParam) && chapterParam > 0 ? chapterParam : null
  const navigate = useNavigate()
  const dialog = useDialog()
  const [rows,setRows] = useState<{project:Project;work:Work}[]>([])
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState<unknown>('')
  const errorText = shortNovelFailureTextV1(lang, error)
  const [busy,setBusy] = useState(false)
  const [metadataRevision,setMetadataRevision] = useState(0)
  const [choosing,setChoosing] = useState(false)
  const [menu,setMenu] = useState(false)
  useNovelViewport()
  useNovelBack(menu, () => setMenu(false))
  const [title,setTitle] = useState('')
  const [target,setTarget] = useState(8000)
  const [count,setCount] = useState(4)
  const [search,setSearch] = useState('')
  const [selected,setSelected] = useState('')
  const row = rows.find(item=>item.project.id===projectId && (requestedWorkId===null || item.work.id===requestedWorkId))
  const [readyWorkId,setReadyWorkId] = useState<number|null>(null)
  useAutoBackup(row?.project.id ?? null)
  useGistAutoBackup(row?.project.id ?? null)
  const selectedWorkId = row?.work.id
  const selectedWorldId = row?.work.worldId
  const writingKey = writingOwner(row?.work)
  useEffect(() => {
    if (writingKey && !loading && selectedWorkId === readyWorkId && current !== 'editor') rememberPage(writingKey, current)
  }, [writingKey, loading, current, selectedWorkId, readyWorkId])
  const scope = useMemo(()=>projectId && selectedWorkId && selectedWorldId ? {projectId,workId:selectedWorkId,worldId:selectedWorldId} : null,[projectId,selectedWorkId,selectedWorldId])
  useMountedProjectSection(!loading && readyWorkId === selectedWorkId ? scope : null, current === 'library' ? null : current)
  useEffect(()=>{
    const subscription = liveQuery(async()=>{
      const projects = await db.projects.toArray()
      const works = await db.works.toArray()
      return projects.flatMap(project=>{
        const work=works.find(item=>item.projectId===project.id&&effectiveWorkKind(item)==='novel'&&effectiveNovelProfile(item)==='short'
          && (project.id!==projectId || requestedWorkId===null || item.id===requestedWorkId))
        return project.workspacePurpose==='independent-work'&&work&&effectiveWorkKind(work)==='novel'&&effectiveNovelProfile(work)==='short' ? [{project,work}] : []
      }).sort((a,b)=>b.work.updatedAt-a.work.updatedAt)
    }).subscribe({next:value=>{setRows(value);setLoading(false)},error:cause=>{setError(cause);setLoading(false)}})
    return ()=>subscription.unsubscribe()
  },[projectId,requestedWorkId])
  useEffect(()=>{
    let cancelled=false
    if(projectId&&selectedWorkId)void switchActiveWork(projectId,selectedWorkId).then(()=>{if(!cancelled)setReadyWorkId(selectedWorkId)}).catch(cause=>{if(!cancelled)setError(cause)})
    else setReadyWorkId(null)
    return ()=>{cancelled=true}
  },[projectId,selectedWorkId])
  const go = useCallback(async(path:string)=>{
    try { await flushPendingEditsV1();setChoosing(false);setMenu(false);setError('');navigate(path) }
    catch(cause){setError(cause)}
  },[navigate])
  const pagePath = (id: string, targetProject = projectId) =>
    shortformPagePath(id, targetProject, targetProject === projectId ? requestedWorkId : null)
  const onStageChange = useCallback((stage: Stage) => {
    const id = Object.keys(stages).find(key => stages[key] === stage)!
    navigate(shortformPagePath(id, projectId, requestedWorkId))
  }, [navigate, projectId, requestedWorkId])
  const create = async()=>{
    const locale = getLang()
    if(busy||!title.trim())return
    setBusy(true);setError('')
    try {
      if(!Number.isInteger(count)||count<3||count>8)throw new ShortNovelMessageErrorV1('chapterCountRange')
      const result=await createWorkspace({name:title.trim(),description:'',genres:[],targetWordCount:target,status:'drafting'},{locale,purpose:'independent-work',kind:'novel',novelProfile:'short',preferredChapterCount:count})
      await useProjectStore.getState().loadProjects()
      await go(pagePath(current==='library'?'intent':current,result.project.id!))
    }catch(cause){setError(cause)}finally{setBusy(false)}
  }
  const openDraft = async(project:Project,work:Work)=>{
    await switchActiveWork(project.id!,work.id!)
    const targetScope={projectId:project.id!,workId:work.id!,worldId:work.worldId}
    const production=await ensureShortNovelProductionV1(targetScope, getLang())
    if(production.phase==='complete')await reopenShortNovelProductionV1({scope:targetScope,expectedRevision:production.revision})
  }
  const rename = async(project:Project,work:Work)=>{
    const value=await dialog.prompt({title:dialogLabel('renameShort'),defaultValue:work.title,confirmText:dialogLabel('saveName')})
    if(value?.trim())try{await flushPendingEditsV1();await openDraft(project,work);await useProjectStore.getState().updateActiveWork(project.id!,{title:value.trim()});setMetadataRevision(value=>value+1)}catch(cause){setError(cause)}
  }
  const describe = async(project:Project,work:Work)=>{
    const value=await dialog.prompt({title:dialogLabel('editDescription'),message:dialogLabel('descriptionHelp'),defaultValue:work.description,confirmText:dialogLabel('saveDescription')})
    if(value!==null)try{await flushPendingEditsV1();await openDraft(project,work);await useProjectStore.getState().updateActiveWork(project.id!,{description:value.trim()});setMetadataRevision(value=>value+1)}catch(cause){setError(cause)}
  }
  const remove = async(project:Project,work:Work)=>{try{
    if(await db.works.where('projectId').equals(project.id!).count()===1)await useProjectStore.getState().deleteProject(project.id!)
    else if(await requireBackupBefore({operation:() => displayBackupSafety(getLang(), 'deleteShortform'),projectId:project.id!,details:() => displayBackupSafety(getLang(), 'deleteShortformDetails')})){await deleteWork(work.id!);await useProjectStore.getState().loadProjects()}
  }catch(cause){setError(cause)}}
  const expand = async()=>{
    if(!row||busy)return
    if(!await dialog.confirm({title:dialogLabel('expandConfirmTitle'),message:dialogLabel('expandConfirmBody'),confirmText:dialogLabel('backupAndExpand')}))return
    setBusy(true);setError('')
    try{
      await flushPendingEditsV1()
      await downloadAndExpandShortNovelV1({ projectId: row.project.id!, worldId: row.work.worldId, workId: row.work.id! })
      await useProjectStore.getState().loadProjects()
      navigate(`/workspace/${row.project.id}?module=info`)
    }catch(cause){setError(cause)}finally{setBusy(false)}
  }
  return <div data-android-novel={androidBuild ? 'short' : undefined} className={`longform-app shortform-app ${menu?'lf-navigation-open':''}`}>
    <header className="lf-top"><button className="lf-brand" aria-label={navigationText('nav.returnHome')} onClick={()=>void go('/')}><BrandIcon/><span><strong>StoryForge</strong><small>{navigationText('nav.brandTagline')}</small></span></button><nav aria-label={navigationText('nav.productNavigation')}>{productNavigation.map(item=><Link key={item.id} to={item.path} aria-current={item.id==='short'?'page':undefined} onClick={event=>{event.preventDefault();void go(item.path)}}>{item.label}</Link>)}</nav></header>
    <aside className="lf-sidebar"><small><SfProjectMessage id="/source_22e61a19a38e103ce4dc9b8b" /></small><h1>{t("shortWriting")}</h1><p>{t("shortTagline")}</p>{row&&<button className="lf-current" onClick={()=>setChoosing(true)}><BookOpen/><span>{row.work.title}</span></button>}<nav aria-label={t("pageNavigation")}>{pages.map(([id,label])=><button key={id} aria-current={id===current?'page':undefined} onClick={()=>void go(pagePath(id))}>{label}</button>)}</nav></aside>
    <section className="lf-main">
      {androidBuild && current === 'library' && <AndroidShelfBar product="short" title={t("myShortStories")} go={go}
        sections={pages.map(([id, label]) => <button key={id} aria-current={id === current ? 'page' : undefined}
          onClick={() => void go(pagePath(id))}>{label}</button>)} />}
      {androidBuild && row && current !== 'library' && <AndroidNovelChrome
        title={row.work.title} current={pages.find(([id]) => id === current)?.[1] ?? ''}
        homeLabel={navigationText('nav.returnHome')} onHome={() => void go('/')}
        shelfLabel={pages[0][1]} onShelf={() => void go('/short/library')}
        onWrite={current === 'editor' ? undefined : () => void go(pagePath('editor'))}
        steps={pages.filter(([id]) => stages[id] && id !== 'versions').map(([id,label]) =>
          <button key={id} aria-current={id === current ? 'page' : undefined} onClick={() => void go(pagePath(id))}>{label}</button>)}
        management={<>
          <button onClick={() => void rename(row.project, row.work)}>{t('changeWorkName')}</button>
          <button onClick={() => void describe(row.project, row.work)}>{t('editWorkDescription')}</button>
          {pages.filter(([id]) => id !== 'library' && (!stages[id] || id === 'versions')).map(([id,label]) =>
            <button key={id} aria-current={id === current ? 'page' : undefined} onClick={() => void go(pagePath(id))}>{label}</button>)}
        </>} />}
      <header className="lf-heading"><h2>{pages.find(([id])=>id===current)?.[1]}</h2>{row&&<div className="short-work-tools" aria-label={t("currentWork")}><span title={row.work.description||row.work.title}>{row.work.title}</span><button className="lf-action" onClick={()=>void rename(row.project,row.work)}>{t("changeWorkName")}</button><button className="lf-action" onClick={()=>void describe(row.project,row.work)}>{t("editWorkDescription")}</button></div>}<div className="lf-mobile-controls"><button onClick={()=>setMenu(!menu)}>{t("shortNavigation")}</button></div></header><div className="lf-body"><div className="lf-content">
      {errorText&&<p className="short-error" role="alert">{errorText}</p>}
      {choosing&&<section className="lf-paper" aria-label={t("chooseOrCreate")}><h3>{t("needsWork")}</h3>{rows.length>0&&<div className="short-choose"><select aria-label={t("chooseWork")} value={selected} onChange={event=>setSelected(event.target.value)}><option value="">{t("selectWork")}</option>{rows.map(item=><option key={item.project.id} value={item.project.id}>{item.work.title}</option>)}</select><button className="lf-action" disabled={!rows.some(item=>String(item.project.id)===selected)} onClick={()=>void go(pagePath(current==='library'?'intent':current,Number(selected)))}>{t("useWork")}</button></div>}<form onSubmit={event=>{event.preventDefault();void create()}}><div className="short-fields"><label>{t("workName")}<input aria-label={t("newWorkName")} value={title} onChange={event=>setTitle(event.target.value)} maxLength={200}/></label><label>{t("pageTargetLength")}<input aria-label={t("newTargetLength")} type="number" value={target} onChange={event=>setTarget(Number(event.target.value))}/></label><label>{t("pageChapterCount")}<input aria-label={t("newChapterCount")} type="number" value={count} onChange={event=>setCount(Number(event.target.value))}/></label></div><button className="lf-action lf-action-primary" disabled={busy||!title.trim()}>{busy?t("creating"):t("createAndOpen")}</button><button type="button" className="lf-action" onClick={()=>setChoosing(false)}>{t("keepBrowsing")}</button></form></section>}
      {(loading||(current!=='library'&&row&&readyWorkId!==row.work.id))?<p role="status">{t("loadingWorks")}</p>:current==='library'?<><section className="lf-paper"><div className="short-between"><h3>{t("myShortStories")}</h3><button className="lf-action lf-action-primary" onClick={()=>setChoosing(true)}>{t("newShortStory")}</button></div><input aria-label={t("searchShortStories")} placeholder={t("searchTitleDescription")} value={search} onChange={event=>setSearch(event.target.value)}/></section><div className="lf-library-grid">{rows.filter(item=>`${item.work.title} ${item.work.description}`.includes(search)).map(item=><article className="lf-paper" key={item.work.id}><h3>{item.work.title}</h3><p>{item.work.description||t("descriptionMissing")}</p><p>{androidBuild ? <AndroidSavedCount work={item.work}/> : item.work.currentWordCount} {t("charactersSeparator")}{item.work.status==='completed'?t("completed"):t("writing")}</p><button className="lf-action lf-action-primary" onClick={()=>void go(resumePath(item.work, pagePath('intent',item.project.id!)))}>{t("continueWriting")}</button>{androidBuild ? <details className="an-more">
        <summary><SfProjectMessage id="/source_7afd030678a407d5dde37278" params={{p0: (<MoreHorizontal size={17} aria-hidden="true"/>)}} /></summary>
        <div className="short-row-actions" onClick={e => { if (e.target instanceof Element && e.target.closest('button')) e.currentTarget.closest('details')!.open = false }}>
          <button onClick={()=>void rename(item.project,item.work)}>{t("rename")}</button>
          <button onClick={()=>void go(pagePath('versions',item.project.id!))}>{t("versionsBackup")}</button>
          <button onClick={()=>void remove(item.project,item.work)}>{t("deleteWork")}</button>
        </div>
      </details> : <div className="short-row-actions"><button onClick={()=>void rename(item.project,item.work)}>{t("rename")}</button><button onClick={()=>void go(pagePath('versions',item.project.id!))}>{t("versionsBackup")}</button><button onClick={()=>void remove(item.project,item.work)}>{t("deleteWork")}</button></div>}</article>)}</div>{rows.length===0&&<section className="lf-paper"><h3>{t("beginWithIdea")}</h3><p>{t("browseBeforeCreate")}</p></section>}<ExampleLibrary kind="short"/></>:current==='settings'?<Suspense fallback={<p>{t("loadingSettings")}</p>}><div className="short-settings"><Settings project={row?.project}/></div></Suspense>:!row||!scope?<section className="lf-paper" aria-label={t("unselectedPage")}><h3>{pages.find(([id])=>id===current)?.[1]}</h3><p>{descriptions[current]}</p><p>{projectId?t("workNotFound"):t("browseWithoutWork")}</p><button className="lf-action lf-action-primary" onClick={()=>setChoosing(true)}>{t("chooseOrCreate")}</button></section>:<Suspense fallback={<p role="status">{t("openingFeature")}</p>}>

        {stages[current]&&<Studio key={`${scope.workId}:${metadataRevision}:${initialOutlineNodeId??''}`} project={row.project} scope={scope} activeStage={stages[current]} onStageChange={onStageChange} initialOutlineNodeId={initialOutlineNodeId} structured/>}
        {current==='versions'&&<details className="lf-paper"><summary>{t("fullBackupRestore")}</summary><DataManagement project={row.project} onImported={async id=>{const imported=await db.projects.get(id);const work=imported?.activeWorkId?await db.works.get(imported.activeWorkId):null;navigate(work&&effectiveWorkKind(work)==='novel'&&effectiveNovelProfile(work)==='short'?`/short/intent?project=${id}`:`/workspace/${id}`)}} onOpenStorageSettings={()=>void go(pagePath('settings'))}/></details>}
        {(current==='derive'||current==='community')&&<>{current==='derive'&&<section className="lf-paper"><h3>{t("expandToNovel")}</h3><p>{t("expandHelp")}</p><button className="lf-action lf-action-primary" disabled={busy} onClick={()=>void expand()}>{t("expandToNovel")}</button></section>}<Worlds project={row.project} community={current==='community'} onOpen={id=>navigate(`/workspace/${id}`)}/></>}
      </Suspense>}
    </div></div></section>
  </div>
}
