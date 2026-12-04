import { ProjectCopyMessage as SfProjectMessage } from "../i18n/project-copy-react"
import { useTranslation } from '../i18n'
import { shortNovelTranslatorV1, shortNovelOwnedLabelV1, shortNovelFailureTextV1, ShortNovelMessageErrorV1 } from '../i18n/short-novel'
import { getLang } from '../i18n'
import { displayBackupSafety } from '../i18n/backup-safety'
import BrandIcon from '../components/shared/BrandIcon'
import ExampleLibrary from '../components/examples/ExampleLibrary'
import { ensureShortNovelProductionV1, reopenShortNovelProductionV1 } from '../lib/short-novel/service'
import { useAutoBackup } from '../hooks/useAutoBackup'
import { useGistAutoBackup } from '../hooks/useGistAutoBackup'
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { liveQuery } from 'dexie'
import { BookOpen } from 'lucide-react'
import { db } from '../lib/db/schema'
import type { Project, Work } from '../lib/types'
import { createWorkspace } from '../lib/workspace/create-workspace'
import { effectiveNovelProfile, effectiveWorkKind } from '../lib/workspace/work-kind'
import { deleteWork } from '../lib/workspace/lifecycle'
import { requireBackupBefore } from '../lib/safety/require-backup-before'
import { switchActiveWork, switchNovelProfile } from '../lib/workspace/works'
import { useProjectStore } from '../stores/project'
import { useDialog } from '../components/shared/Dialog'
import { useProductNavigation } from '../components/navigation/product-navigation'
import { flushPendingEditsV1 } from '../lib/authoring/pending-edit-coordinator'
import { downloadJSON, exportProjectJSON } from '../lib/export/json-export'
import type { Stage } from '../components/short-novel/ShortNovelStudio'
import '../components/longform/longform.css'
import '../components/short-novel/shortform.css'

const Studio = lazy(() => import('../components/short-novel/ShortNovelStudio'))
const Worlds = lazy(() => import('../components/longform/LongformWorlds'))
const DataManagement = lazy(() => import('../components/data/DataManagementPanel'))
const Settings = lazy(() => import('../components/settings/SettingsPage'))
const PAGE_LABELS = [['library','作品库'],['intent','创作意图'],['story','故事设计'],['chapters','章节卡'],['editor','正文'],['review','全篇审校'],['versions','版本与导出'],['derive','扩展与派生'],['community','社区与发行'],['settings','通用设置']] as const
const stages: Record<string,Stage> = {intent:'brief',story:'design',chapters:'plan',editor:'draft',review:'review',versions:'release'}
const PAGE_DESCRIPTIONS: Record<string,string> = {
  intent:'填写故事前提、核心变化、主导情绪、读者与叙事承诺，确认这篇故事的创作方向。',
  story:'安排主人公的欲望、压力、升级、转折、高潮选择与结尾余韵。',
  chapters:'为 3～8 章安排叙事目标、开场压力、冲突、转折、离场状态与字数预算。',
  editor:'选择一章写作或生成候选。逐章确认，保留每次编辑与修改。',
  review:'通读全篇，依据原文证据处理问题；选择问题后可以生成整章重写候选。',
  versions:'检查完成条件，封存不可变版本，导出 Markdown、TXT、JSON，或备份整个作品。',
  derive:'将短篇扩写为长篇，或从已确认内容派生独立世界。',
  community:'管理这部作品派生的世界与本地分享包。',
}
export default function ShortformPage() {
  const { lang } = useTranslation(), t = shortNovelTranslatorV1(lang)
  const pages = PAGE_LABELS.map(([id, label]) => [id, shortNovelOwnedLabelV1(lang, label)] as const)
  const descriptions = Object.fromEntries(Object.entries(PAGE_DESCRIPTIONS).map(([id, value]) => [id, shortNovelOwnedLabelV1(lang, value)]))
  const { navigation: productNavigation, t: navigationText } = useProductNavigation()
  const { pageId = 'library' } = useParams()
  const current = pages.some(([id])=>id===pageId) ? pageId : 'library'
  const [params] = useSearchParams()
  const projectId = Number(params.get('project')) || null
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
  const [title,setTitle] = useState('')
  const [target,setTarget] = useState(8000)
  const [count,setCount] = useState(4)
  const [search,setSearch] = useState('')
  const [selected,setSelected] = useState('')
  const row = rows.find(item=>item.project.id===projectId)
  const [readyWorkId,setReadyWorkId] = useState<number|null>(null)
  useAutoBackup(row?.project.id ?? null)
  useGistAutoBackup(row?.project.id ?? null)
  const selectedWorkId = row?.work.id
  const selectedWorldId = row?.work.worldId
  const scope = useMemo(()=>projectId && selectedWorkId && selectedWorldId ? {projectId,workId:selectedWorkId,worldId:selectedWorldId} : null,[projectId,selectedWorkId,selectedWorldId])
  useEffect(()=>{
    const subscription = liveQuery(async()=>{
      const projects = await db.projects.toArray()
      const works = await db.works.toArray()
      return projects.flatMap(project=>{
        const work=works.find(item=>item.projectId===project.id&&effectiveWorkKind(item)==='novel'&&effectiveNovelProfile(item)==='short')
        return project.workspacePurpose==='independent-work'&&work&&effectiveWorkKind(work)==='novel'&&effectiveNovelProfile(work)==='short' ? [{project,work}] : []
      }).sort((a,b)=>b.work.updatedAt-a.work.updatedAt)
    }).subscribe({next:value=>{setRows(value);setLoading(false)},error:cause=>{setError(cause);setLoading(false)}})
    return ()=>subscription.unsubscribe()
  },[])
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
  const pagePath = (id:string, targetProject:number|null=projectId)=>`/short/${id}${targetProject?`?project=${targetProject}`:''}`
  const onStageChange = useCallback((stage:Stage)=>{ const id=Object.keys(stages).find(key=>stages[key]===stage)!;navigate(`/short/${id}?project=${projectId}`) },[navigate,projectId])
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
    const value=await dialog.prompt({title:t("renameShort"),defaultValue:work.title,confirmText:t("saveName")})
    if(value?.trim())try{await flushPendingEditsV1();await openDraft(project,work);await useProjectStore.getState().updateActiveWork(project.id!,{title:value.trim()});setMetadataRevision(value=>value+1)}catch(cause){setError(cause)}
  }
  const describe = async(project:Project,work:Work)=>{
    const value=await dialog.prompt({title:t("editDescription"),message:t("descriptionHelp"),defaultValue:work.description,confirmText:t("saveDescription")})
    if(value!==null)try{await flushPendingEditsV1();await openDraft(project,work);await useProjectStore.getState().updateActiveWork(project.id!,{description:value.trim()});setMetadataRevision(value=>value+1)}catch(cause){setError(cause)}
  }
  const remove = async(project:Project,work:Work)=>{try{
    if(await db.works.where('projectId').equals(project.id!).count()===1)await useProjectStore.getState().deleteProject(project.id!)
    else if(await requireBackupBefore({operation:() => displayBackupSafety(getLang(), 'deleteShortform'),projectId:project.id!,details:() => displayBackupSafety(getLang(), 'deleteShortformDetails')})){await deleteWork(work.id!);await useProjectStore.getState().loadProjects()}
  }catch(cause){setError(cause)}}
  const expand = async()=>{
    if(!row||busy)return
    if(!await dialog.confirm({title:t("expandConfirmTitle"),message:t("expandConfirmBody"),confirmText:t("backupAndExpand")}))return
    setBusy(true);setError('')
    try{
      await flushPendingEditsV1()
      const backup=await exportProjectJSON(row.project.id!)
      await downloadJSON(backup,`${row.work.title}${t('conversionBackupSuffix')}`)
      await switchNovelProfile({projectId:row.project.id!,workId:row.work.id!,profile:'long',targetWordCount:Math.max(100000,row.work.targetWordCount)})
      await useProjectStore.getState().loadProjects()
      navigate(`/workspace/${row.project.id}?module=info`)
    }catch(cause){setError(cause)}finally{setBusy(false)}
  }
  return <div className={`longform-app shortform-app ${menu?'lf-navigation-open':''}`}>
    <header className="lf-top"><button className="lf-brand" aria-label={navigationText('nav.returnHome')} onClick={()=>void go('/')}><BrandIcon/><span><strong>StoryForge</strong><small>{navigationText('nav.brandTagline')}</small></span></button><nav aria-label={navigationText('nav.productNavigation')}>{productNavigation.map(item=><Link key={item.id} to={item.path} aria-current={item.id==='short'?'page':undefined} onClick={event=>{event.preventDefault();void go(item.path)}}>{item.label}</Link>)}</nav></header>
    <aside className="lf-sidebar"><small><SfProjectMessage id="/source_22e61a19a38e103ce4dc9b8b" /></small><h1>{t("shortWriting")}</h1><p>{t("shortTagline")}</p>{row&&<button className="lf-current" onClick={()=>setChoosing(true)}><BookOpen/><span>{row.work.title}</span></button>}<nav aria-label={t("pageNavigation")}>{pages.map(([id,label])=><button key={id} aria-current={id===current?'page':undefined} onClick={()=>void go(pagePath(id))}>{label}</button>)}</nav></aside>
    <section className="lf-main"><header className="lf-heading"><h2>{pages.find(([id])=>id===current)?.[1]}</h2>{row&&<div className="short-work-tools" aria-label={t("currentWork")}><span title={row.work.description||row.work.title}>{row.work.title}</span><button className="lf-action" onClick={()=>void rename(row.project,row.work)}>{t("changeWorkName")}</button><button className="lf-action" onClick={()=>void describe(row.project,row.work)}>{t("editWorkDescription")}</button></div>}<div className="lf-mobile-controls"><button onClick={()=>setMenu(!menu)}>{t("shortNavigation")}</button></div></header><div className="lf-body"><div className="lf-content">
      {errorText&&<p className="short-error" role="alert">{errorText}</p>}
      {choosing&&<section className="lf-paper" aria-label={t("chooseOrCreate")}><h3>{t("needsWork")}</h3>{rows.length>0&&<div className="short-choose"><select aria-label={t("chooseWork")} value={selected} onChange={event=>setSelected(event.target.value)}><option value="">{t("selectWork")}</option>{rows.map(item=><option key={item.project.id} value={item.project.id}>{item.work.title}</option>)}</select><button className="lf-action" disabled={!rows.some(item=>String(item.project.id)===selected)} onClick={()=>void go(pagePath(current==='library'?'intent':current,Number(selected)))}>{t("useWork")}</button></div>}<form onSubmit={event=>{event.preventDefault();void create()}}><div className="short-fields"><label>{t("workName")}<input aria-label={t("newWorkName")} value={title} onChange={event=>setTitle(event.target.value)} maxLength={200}/></label><label>{t("pageTargetLength")}<input aria-label={t("newTargetLength")} type="number" value={target} onChange={event=>setTarget(Number(event.target.value))}/></label><label>{t("pageChapterCount")}<input aria-label={t("newChapterCount")} type="number" value={count} onChange={event=>setCount(Number(event.target.value))}/></label></div><button className="lf-action lf-action-primary" disabled={busy||!title.trim()}>{busy?t("creating"):t("createAndOpen")}</button><button type="button" className="lf-action" onClick={()=>setChoosing(false)}>{t("keepBrowsing")}</button></form></section>}
      {(loading||(current!=='library'&&row&&readyWorkId!==row.work.id))?<p role="status">{t("loadingWorks")}</p>:current==='library'?<><section className="lf-paper"><div className="short-between"><h3>{t("myShortStories")}</h3><button className="lf-action lf-action-primary" onClick={()=>setChoosing(true)}>{t("newShortStory")}</button></div><input aria-label={t("searchShortStories")} placeholder={t("searchTitleDescription")} value={search} onChange={event=>setSearch(event.target.value)}/></section><div className="lf-library-grid">{rows.filter(item=>`${item.work.title} ${item.work.description}`.includes(search)).map(item=><article className="lf-paper" key={item.work.id}><h3>{item.work.title}</h3><p>{item.work.description||t("descriptionMissing")}</p><p>{item.work.currentWordCount} {t("charactersSeparator")}{item.work.status==='completed'?t("completed"):t("writing")}</p><button className="lf-action lf-action-primary" onClick={()=>void go(pagePath('intent',item.project.id!))}>{t("continueWriting")}</button><div className="short-row-actions"><button onClick={()=>void rename(item.project,item.work)}>{t("rename")}</button><button onClick={()=>void go(pagePath('versions',item.project.id!))}>{t("versionsBackup")}</button><button onClick={()=>void remove(item.project,item.work)}>{t("deleteWork")}</button></div></article>)}</div>{rows.length===0&&<section className="lf-paper"><h3>{t("beginWithIdea")}</h3><p>{t("browseBeforeCreate")}</p></section>}<ExampleLibrary kind="short"/></>:current==='settings'?<Suspense fallback={<p>{t("loadingSettings")}</p>}><div className="short-settings"><Settings project={row?.project}/></div></Suspense>:!row||!scope?<section className="lf-paper" aria-label={t("unselectedPage")}><h3>{pages.find(([id])=>id===current)?.[1]}</h3><p>{descriptions[current]}</p><p>{projectId?t("workNotFound"):t("browseWithoutWork")}</p><button className="lf-action lf-action-primary" onClick={()=>setChoosing(true)}>{t("chooseOrCreate")}</button></section>:<Suspense fallback={<p role="status">{t("openingFeature")}</p>}>

        {stages[current]&&<Studio key={`${scope.workId}:${metadataRevision}`} project={row.project} scope={scope} activeStage={stages[current]} onStageChange={onStageChange} structured/>}
        {current==='versions'&&<details className="lf-paper"><summary>{t("fullBackupRestore")}</summary><DataManagement project={row.project} onImported={async id=>{const imported=await db.projects.get(id);const work=imported?.activeWorkId?await db.works.get(imported.activeWorkId):null;navigate(work&&effectiveWorkKind(work)==='novel'&&effectiveNovelProfile(work)==='short'?`/short/intent?project=${id}`:`/workspace/${id}`)}} onOpenStorageSettings={()=>void go(pagePath('settings'))}/></details>}
        {(current==='derive'||current==='community')&&<>{current==='derive'&&<section className="lf-paper"><h3>{t("expandToNovel")}</h3><p>{t("expandHelp")}</p><button className="lf-action lf-action-primary" disabled={busy} onClick={()=>void expand()}>{t("expandToNovel")}</button></section>}<Worlds project={row.project} community={current==='community'} onOpen={id=>navigate(`/workspace/${id}`)}/></>}
      </Suspense>}
    </div></div></section>
  </div>
}
