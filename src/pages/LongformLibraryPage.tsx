import { isFSASupported } from '../lib/storage/folder-backup'
import { useNovelLabels } from '../components/editor/AndroidNovelChrome'
import { resumePath } from '../lib/workspace/android-writing-place'
import { ProjectCopyText as SfFeedbackText } from "../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback, projectUiMessageParameter as sfFeedbackParameter } from "../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage5 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../i18n/project-copy-react"
import { projectUiFailure, useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy3 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../i18n/project-copy-react"
import { getLang, useTranslation } from '../i18n'
import { displayBackupSafety } from '../i18n/backup-safety'
import { canonicalPowerModule } from '../lib/workspace/module-alias'
import ProjectStorageFolderField from '../components/shared/ProjectStorageFolderField'
import { bindCreatedProjectStorageWorkspace } from '../lib/storage/project-storage-workspace'
import ExampleLibrary from '../components/examples/ExampleLibrary'
import { useDialog } from '../components/shared/Dialog'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, BookOpen, MoreHorizontal, Plus, Search } from 'lucide-react'
import { liveQuery } from 'dexie'
import { useNavigate, useSearchParams } from 'react-router'
import { db } from '../lib/db/schema'
import type { Project, Work } from '../lib/types'
import { readWorkLibraryProjectionV1, switchActiveWork } from '../lib/workspace/works'
import { deleteWork } from '../lib/workspace/lifecycle'
import { requireBackupBefore } from '../lib/safety/require-backup-before'
import { createWorkspace } from '../lib/workspace/create-workspace'
import { effectiveNovelProfile, effectiveWorkKind } from '../lib/workspace/work-kind'
import { useProjectStore } from '../stores/project'
import { LONGFORM_SECTIONS, LONGFORM_STEPS, sectionForModule, type LongformSection, type LongformMode } from '../components/longform/navigation'
import type { SidebarModule } from '../components/layout/sidebar-tree'
import LongformBrowsePage from '../components/longform/LongformBrowsePage'
import WorkCoverCard from '../components/longform/WorkCoverCard'
import LongformLayout from '../components/longform/LongformLayout'
import { useBeforeUnload } from '../hooks/useBeforeUnload'
import type { WorkspaceScope } from '../lib/types'
import '../components/longform/longform-library.css'

export default function LongformLibraryPage() {
  const { lang } = useTranslation()
  const labels = useNovelLabels()
  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const navigate = useNavigate()
  const dialog = useDialog()
  const [renameDraft, setRenameDraft] = useState<{ scope: WorkspaceScope; original: string; value: string } | null>(null)
  const [renaming, setRenaming] = useState(false)
  const [renameError, setRenameError] = useSfProjectMessageState('')
  const renameBusyRef = useRef(false)
  const renameComposingRef = useRef(false)
  useBeforeUnload(Boolean(renameDraft && (renaming || renameDraft.value !== renameDraft.original)))
  const [params, setParams] = useSearchParams()
  const requestedSection = params.get('section')
  const section: LongformSection = LONGFORM_SECTIONS.some(([id]) => id === requestedSection) ? requestedSection as LongformSection : 'library'
  const requestedModule = canonicalPowerModule(params.get('module'))
  const validModules = [...LONGFORM_STEPS.flatMap(step => step.modules.map(([id]) => id)), 'version-history', 'export', 'settings', 'usage-stats', 'import-doc', 'visual-workflows']
  const module = validModules.includes(requestedModule ?? '') ? requestedModule as SidebarModule : section === 'versions' ? 'version-history' : section === 'settings' ? 'settings' : section === 'import' ? 'import-doc' : 'info'
  const mode: LongformMode = params.get('mode') === 'agent' ? 'agent' : params.get('mode') === 'nodes' ? 'nodes' : 'steps'
  const [choosing, setChoosing] = useState(false)
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const chooserRef = useRef<HTMLElement>(null)
  const destination = (projectId: number) => section === 'library' ? `/workspace/${projectId}?module=info` : `/workspace/${projectId}?section=${section}&module=${module}&mode=${mode}${params.get('module') === 'power-system' || params.get('originField') === 'power' ? '&originField=power' : ''}`
  const browse = (nextSection: LongformSection, nextModule: SidebarModule = 'info', nextMode: LongformMode = 'steps') => {
    setChoosing(false); setCreating(false); setError('')
    setParams(nextSection === 'library' ? {} : { section: nextSection, module: nextModule, mode: nextMode })
  }
  const requireWork = () => { setChoosing(true); setError('') }
  useEffect(() => { if (choosing) chooserRef.current?.scrollIntoView({ block: 'nearest' }) }, [choosing])
  const [rows, setRows] = useState<{ project: Project; work: Work }[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [projectFolder, setProjectFolder] = useState<FileSystemDirectoryHandle | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  useEffect(() => {
    const sub = liveQuery(async () => {
      const projects = await db.projects.toArray()
      const result: { project: Project; work: Work }[] = []
      for (const project of projects) {
        if (project.workspacePurpose !== 'independent-work') continue
        const works = await db.works.where('projectId').equals(project.id!).toArray()
        for (const work of works) if (effectiveWorkKind(work) === 'novel' && effectiveNovelProfile(work) === 'long') result.push({ project, work: await readWorkLibraryProjectionV1(work) })
      }
      return result.sort((a, b) => b.work.updatedAt - a.work.updatedAt)
    }).subscribe({ next: value => { setRows(value); setLoading(false) }, error: cause => { setError(preserveSfProjectMessage(cause, String(cause), "string")); setLoading(false) } })
    return () => sub.unsubscribe()
  }, [setError])
  const create = async () => {
    if (!title.trim() || busy) return
    setBusy(true); setError('')
    try {
      const result = await createWorkspace({ name: title.trim(), genres: [], description: '', targetWordCount: 300000, status: 'drafting' }, { purpose: 'independent-work', kind: 'novel', novelProfile: 'long' })
      if (projectFolder) {
        try { await bindCreatedProjectStorageWorkspace(result.project.id!, projectFolder) }
        catch (cause) { await dialog.alert({title:renderSfFeedback(new SfFeedbackText("/source_1ed49b2e1450f8e0bc8ba521",'作品已创建，文件夹尚未绑定')),message:renderSfFeedback(((sfFeedbackP0)=>new SfFeedbackText("/source_850038b16bdb9bf08102b7ea",`${sfFeedbackP0}。可在通用设置中重新选择，作品内容已保存在浏览器。`,{p0:sfFeedbackP0}))(((sfFeedbackCause)=>sfFeedbackParameter(sfFeedbackCause,`${(String(sfFeedbackCause))}`,"string"))(cause)))}) }
      }
      await useProjectStore.getState().loadProjects()
      navigate(destination(result.project.id!))
    } catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally { setBusy(false) }
  }
  const rename = (project: Project, work: Work) => {
    setRenameError('')
    setRenameDraft({ scope: { projectId: project.id!, worldId: work.worldId, workId: work.id! }, original: work.title, value: work.title })
  }
  const saveRename = async () => {
    if (!renameDraft || !renameDraft.value.trim() || renameBusyRef.current || renameComposingRef.current) return
    const snapshot = renameDraft
    renameBusyRef.current = true
    setRenaming(true); setRenameError('')
    try {
      await useProjectStore.getState().updateActiveWork(snapshot.scope.projectId, { title: snapshot.value.trim() }, snapshot.scope)
      setRenameDraft(current => current === snapshot ? null : current)
    } catch (cause) { setRenameError(projectUiFailure(cause)) }
    finally { renameBusyRef.current = false; setRenaming(false) }
  }
  const open = async (project: Project, work: Work, path = destination(project.id!)) => {
    try { await switchActiveWork(project.id!, work.id!); navigate(path) }
    catch (cause) { setError(preserveSfProjectMessage(cause, String(cause), "string")) }
  }
  const remove = async (project: Project, work: Work) => {
    try {
      if (await db.works.where('projectId').equals(project.id!).count() === 1) await useProjectStore.getState().deleteProject(project.id!)
      else if (await requireBackupBefore({ operation: () => displayBackupSafety(getLang(), 'deleteLongform'), projectId: project.id!, details: () => displayBackupSafety(getLang(), 'deleteLongformDetails') })) { await deleteWork(work.id!); await useProjectStore.getState().loadProjects() }
    }
    catch (cause) { setError(preserveSfProjectMessage(cause, String(cause), "string")) }
  }
  const visibleRows = rows.filter(({ work }) => `${work.title} ${work.description}`.toLowerCase().includes(search.toLowerCase()))
  return <LongformLayout section={section} mode={mode} module={module} onHome={() => navigate('/')}
    onSection={next => browse(next, next === 'versions' ? 'version-history' : next === 'import' ? 'import-doc' : next === 'settings' ? 'settings' : 'info')}
    onMode={next => browse('workbench', next === 'nodes' ? 'visual-workflows' : 'info', next)}
    onModule={next => browse(sectionForModule(next), next)}>
    {renameDraft && <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/55 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="longform-rename-title" className="lf-paper w-full max-w-lg p-6">
        <h2 id="longform-rename-title"><SfProjectMessage id="/source_4898fc200ed1d13af47bfd74" /></h2>
        <form onSubmit={event => { event.preventDefault(); void saveRename() }} className="mt-4 space-y-4">
          <input aria-label={sfProjectCopy.text("/source_5b3486ed2f8ffb0d661dda6c")} autoFocus maxLength={200} value={renameDraft.value} disabled={renaming}
            onCompositionStart={() => { renameComposingRef.current = true }}
            onCompositionEnd={event => { const value = event.currentTarget.value; renameComposingRef.current = false; setRenameDraft(current => current ? { ...current, value } : current) }}
            onChange={event => { const value = event.target.value; setRenameDraft(current => current ? { ...current, value } : current) }}
            onKeyDown={event => { if (event.nativeEvent.isComposing || renameComposingRef.current) { if (event.key === 'Enter') event.preventDefault(); return } if (event.key === 'Escape' && !renameBusyRef.current) setRenameDraft(null) }} />
          {renameError && <p role="alert"><SfProjectMessage id="/source_4d229ffa19647475e3221ec7" params={{p0: (renameError)}} /></p>}
          {renaming && <p role="status"><SfProjectMessage id="/source_8a0aa44ff05c85f1f5159fab" /></p>}
          <div className="flex justify-end gap-2"><button type="button" className="lf-action" disabled={renaming} onClick={() => setRenameDraft(null)}><SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button>
            <button type="submit" className="lf-action lf-action-primary" disabled={renaming || !renameDraft.value.trim()}><SfProjectMessage3 id="/source_79b56102edc9b642df47745f" /></button></div>
        </form>
      </section>
    </div>}
    {section !== 'library' && choosing && <section ref={chooserRef} className="lf-paper" aria-label={sfProjectCopy.text("/source_4b468c92efa4080f5ebc1148")}>
      <h3><SfProjectMessage id="/source_7129f8f7c888a902b63fd499" /></h3><p role="status"><SfProjectMessage id="/source_0b8b426300b54c4ec3ca393f" /></p>
      {rows.length > 0 && <div className="flex flex-wrap gap-3 mb-4"><select aria-label={sfProjectCopy.text("/source_fa9d89d84d8e3e3a5757bb13")} value={selectedProjectId} onChange={event => setSelectedProjectId(event.target.value)}><option value=""><SfProjectMessage3 id="/source_1d528a195b4dfcc3e43adbf9" /></option>{rows.map(row => <option key={row.work.id} value={row.work.id}>{row.work.title}</option>)}</select><button className="lf-action lf-action-primary" disabled={!selectedProjectId || !rows.some(row => String(row.work.id) === selectedProjectId)} onClick={() => { const row = rows.find(item => String(item.work.id) === selectedProjectId); if (row) void open(row.project, row.work) }}><SfProjectMessage id="/source_644037f3db73dbbe158333ce" /></button></div>}
      <form onSubmit={event => { event.preventDefault(); void create() }} className="flex flex-wrap gap-3">{import.meta.env.MODE === 'android' && !isFSASupported() ? <p className="an-storage">{labels.local}</p> : <ProjectStorageFolderField value={projectFolder} onChange={setProjectFolder} disabled={busy}/>}<input aria-label={sfProjectCopy.text("/source_16d066e68d926b44e9cbf755")} value={title} onChange={event => setTitle(event.target.value)} placeholder={sfProjectCopy.text("/source_16d066e68d926b44e9cbf755")} maxLength={200}/><button className="lf-action lf-action-primary" disabled={busy || loading || !title.trim()}>{busy ? <SfProjectMessage3 id="/source_5e5ebdbbff2a1c619cde3730" /> : <SfProjectMessage3 id="/source_83ef3d49f8ed407c38b6f19a" />}</button><button className="lf-action" type="button" onClick={() => setChoosing(false)}><SfProjectMessage4 id="/source_3438e7ab3b8eb54da51baffe" /></button></form>
      {error && <p role="alert">{error}</p>}
    </section>}
    {section !== 'library' ? <LongformBrowsePage section={section} mode={mode} module={module} onModule={next => browse(section, next, mode)} onRequireWork={requireWork}/> : <div className="lf-library">
    <section className="lf-paper lf-library-tools" aria-label={sfProjectCopy.text("/source_5ee0b3a3ef2326f2c0d07224")}>
      <div className="lf-library-toolbar">
        <span className="lf-library-count">{loading ? <SfProjectMessage2 id="/source_903e49704d7c238822bdad2b" /> : <SfProjectMessage2 id="/source_181ac632f0ed6c10a9b001ad" params={{p0: (`${(rows.length)}`)}} />}</span>
        <label className="lf-library-search"><Search size={17} aria-hidden="true"/><input aria-label={sfProjectCopy.text("/source_429193368d17347b37068d0f")} value={search} onChange={event => setSearch(event.target.value)} placeholder={sfProjectCopy3.text("/source_cd3e186701beeea1ce16cbe6")}/></label>
        <button className="lf-action lf-action-primary" aria-expanded={creating} onClick={() => setCreating(value => !value)}><SfProjectMessage id="/source_12acf81bf581e41c2b0dc2cf" params={{p0: (<Plus size={17} aria-hidden="true"/>)}} /></button>
      </div>
      {creating && <form className="lf-library-create" onSubmit={event => { event.preventDefault(); void create() }}>
        <h3><SfProjectMessage id="/source_6c8262a05f98ce2a3aabc82f" /></h3>
        <input aria-label={sfProjectCopy.text("/source_16d066e68d926b44e9cbf755")} autoFocus value={title} onChange={event => setTitle(event.target.value)} placeholder={sfProjectCopy.text("/source_0496ac543169e3777066321a")} maxLength={200}/>
        {import.meta.env.MODE === 'android' && !isFSASupported() ? <p className="an-storage">{labels.local}</p> : <ProjectStorageFolderField value={projectFolder} onChange={setProjectFolder} disabled={busy}/>}
        <div className="lf-library-create-actions"><button type="button" className="lf-action" disabled={busy} onClick={() => setCreating(false)}><SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button><button className="lf-action lf-action-primary" disabled={busy || !title.trim()}>{busy ? <SfProjectMessage3 id="/source_5e5ebdbbff2a1c619cde3730" /> : <SfProjectMessage2 id="/source_62f7e52b190211ee00d391e9" />}</button></div>
      </form>}
      {error && <p role="alert">{error}</p>}
    </section>
    {loading ? <p role="status"><SfProjectMessage id="/source_7196e9e86420a27e8da56796" /></p> : !rows.length ? <section className="lf-paper lf-library-empty"><BookOpen size={30} aria-hidden="true"/><div><h3><SfProjectMessage id="/source_c7eac974408da5118cd7ba52" /></h3><p><SfProjectMessage id="/source_cb8111c74c7d4319c0841b50" /></p></div></section> : !visibleRows.length ? <section className="lf-paper lf-library-empty" role="status"><Search size={28} aria-hidden="true"/><div><h3><SfProjectMessage id="/source_53fd547431d2c745810d2841" /></h3><p><SfProjectMessage id="/source_4fe41c433759b7fa4ebb0bfc" /></p><button className="lf-action" onClick={() => setSearch('')}><SfProjectMessage id="/source_ee32f25f70508f9c7f88ddd9" /></button></div></section> : <div className="lf-library-books">{visibleRows.map(({ project, work }) => <article className="lf-paper lf-library-card" key={work.id} aria-label={work.title}>
      <WorkCoverCard work={work} onManual={() => void open(project, work, `/home/cover?work=${work.id}`)}>
        <div className="lf-library-book-info"><h3>{work.title}</h3><p className="lf-library-description">{work.description || <SfProjectMessage2 id="/source_e509b1d4e5bf269c673d962a" />}</p><div className="lf-library-meta"><span><SfProjectMessage5 id="/source_7dc3fb221de0ea16dbfbc59d" params={{p0: (work.currentWordCount.toLocaleString(lang))}} /></span><span><SfProjectMessage id="/source_af97034e747b7399f71a7df6" params={{p0: (<time dateTime={new Date(work.updatedAt).toJSON() ?? undefined}>{new Date(work.updatedAt).toLocaleDateString(getLang())}</time>)}} /></span></div></div>
      </WorkCoverCard>
      <div className="lf-library-card-actions">
        <button className="lf-action lf-action-primary" onClick={() => void open(project, work, resumePath(work, `/workspace/${project.id}?module=info`))}>{resumePath(work, '') ? <>{labels.resume}<ArrowRight size={16} aria-hidden="true"/></> : <SfProjectMessage id="/source_75e6dc84aabb58d9388fa187" params={{p0: (<ArrowRight size={16} aria-hidden="true"/>)}} />}</button>
        <details className="lf-library-more" onKeyDown={event => { if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus() } }}>
          <summary className="lf-action" aria-label={sfProjectCopy2.text("/source_c3fa4a8c4e857a5288bdf2bb", {p0: (`${(work.title)}`)})}><SfProjectMessage id="/source_7afd030678a407d5dde37278" params={{p0: (<MoreHorizontal size={17} aria-hidden="true"/>)}} /></summary>
          <div className="lf-library-menu">
            <button onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); rename(project, work) }}><SfProjectMessage3 id="/source_dcaee84de60cd9aab46e165a" /></button>
            <button onClick={() => void open(project, work, `/home/cover?work=${work.id}`)}><SfProjectMessage id="/source_2c2ed9e1321eaebb38ff9cd5" /></button>
            <button onClick={() => void open(project, work, `/workspace/${project.id}?module=export`)}><SfProjectMessage id="/source_e5627a760b0f1da180375ba2" /></button>
            <button className="lf-library-delete" onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); void remove(project, work) }}><SfProjectMessage4 id="/source_e4c4579b5219926300e4783b" /></button>
          </div>
        </details>
      </div>
    </article>)}</div>}
    <ExampleLibrary kind="long"/>
    </div> }
  </LongformLayout>
}
