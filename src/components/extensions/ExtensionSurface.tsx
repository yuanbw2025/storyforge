import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import {useProjectCopy} from '../../i18n/project-copy-react'
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { liveQuery } from 'dexie'
import { db } from '../../lib/db/schema'
import { extensionScope } from '../../lib/extensions/store'
import { safeStartup, startExtensions, type ExtensionSession } from '../../lib/extensions/runtime'
import type { ExtensionReviewRequest, RegisteredView } from '../../lib/extensions/types'
import './extensions.css'
import type { Project } from '../../lib/types'
import { recordRuntimeDiagnosticError } from '../../lib/diagnostics/runtime-errors'
const PluginTools = lazy(() => import('./PluginTools'))
const PluginPublicationReview = lazy(() => import('./PluginPublicationReview'))
const PluginAITasks = lazy(() => import('./PluginAITasks'))
const HistoryPanel = lazy(() => import('../history/HistoryPanel'))
const StoryTimelinePanel = lazy(() => import('../timeline/StoryTimelinePanel'))
class PluginBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error) { recordRuntimeDiagnosticError(error, 'react') }
  render() { return this.state.failed ? <section className="sf-extension-error" role="alert"><p><SfProjectMessage id="/source_d6f3fced657e6ff27ef87fcb" /></p>{this.props.fallback}</section> : this.props.children }
}
export default function ExtensionSurface({ projectId, owner, workId, target = 'workbench', children }: { projectId: number; owner: 'world' | 'work'; workId?: number; target?: string; children?: ReactNode }) {
  // Refresh contributed titles without reopening the session or its views.
  const copy=useProjectCopy()
  const navigate = useNavigate()
  const [flowBusy, setFlowBusy] = useState(false)
  const [signature, setSignature] = useState<string | null>(null), [session, setSession] = useState<ExtensionSession | null>(null), [error, setError] = useSfProjectMessageState(''), [selected, setSelected] = useState(''), [review, setReview] = useState<ExtensionReviewRequest | null>(null), [project, setProject] = useState<Project>()
  useEffect(() => {
    const sub = liveQuery(async () => ({ profiles: await db.extensionProfiles.where('projectId').equals(projectId).toArray(), project: await db.projects.get(projectId) })).subscribe({ next: value => { setProject(value.project); setSignature(JSON.stringify(value.profiles.map(row => [row.id, row.revision]))) }, error: e => setError(preserveSfProjectMessage(e, String(e), "string")) })
    return () => sub.unsubscribe()
  }, [projectId, setError])
  useEffect(() => {
    const controller = new AbortController(); let active: ExtensionSession | undefined
    setSession(null); setError(''); setReview(null)
    if (signature !== null && !safeStartup()) void extensionScope(projectId, owner, workId).then(scope => startExtensions(scope, setReview, controller.signal)).then(value => { active = value; if (controller.signal.aborted) void value.dispose(); else setSession(value) }).catch(e => { if (!controller.signal.aborted) setError(preserveSfProjectMessage(e, String(e), "string")) })
    return () => { controller.abort(); void active?.dispose() }
  }, [projectId, owner, workId, signature, setError])
  const addons = session?.views.filter(view => view.mode === 'add' && (view.target === 'workbench' || view.target === target)) ?? []
  const replacement = session?.views.find(view => view.target === target && view.mode === 'replace')
  const view = addons.find(item => `${item.pluginId}/${item.id}` === selected)
  function renderView(item: RegisteredView, fallback: ReactNode) { const View = item.component; return <PluginBoundary key={`${signature}/${item.pluginId}/${item.id}`} fallback={fallback}><div className="sf-extension-surface"><View/></div></PluginBoundary> }
  return <>
    {(addons.length > 0 || replacement || target === 'workbench') && <div className="sf-extension-toolbar"><Link to={`/workshop/installed?project=${projectId}&owner=${owner}${workId ? `&work=${workId}` : ''}`}><SfProjectMessage id="/source_209c75f43eeb7c22405b6226" /></Link>{addons.map(item => <button key={`${item.pluginId}/${item.id}`} aria-pressed={selected === `${item.pluginId}/${item.id}`} onClick={() => setSelected(selected === `${item.pluginId}/${item.id}` ? '' : `${item.pluginId}/${item.id}`)}>{item.title}</button>)}{replacement && <span><SfProjectMessage id="/source_81ac8c25c84d253d03ca9285" params={{p0: (replacement.title)}} /></span>}</div>}
    {(error || session?.errors.length) ? <div className="sf-extension-error" role="alert">{error || session?.errors.join('；')} <Link to={`/workshop/installed?project=${projectId}`}><SfProjectMessage id="/source_d52093880e1c83d5a8dc1019" /></Link></div> : null}
    {view && renderView(view, null)}
    {replacement ? renderView(replacement, children) : children}
    {target === 'workbench' && !addons.length && !error && <p><SfProjectMessage id="/source_1f9eebea48b6b5c5776a924a" /></p>}
    {review && project && ((review.scope.workId != null && review.scope.workId !== project.activeWorkId) || (review.scope.worldId != null && review.scope.worldId !== project.activeWorldId) ? <p role="alert"><SfProjectMessage id="/source_a4c4937e2fa5e347540fa2ee" /></p> : <section className="sf-extension-review"><header className="sf-extension-actions"><h3><SfProjectMessage id="/source_3c172e919146650d67662260" /></h3><button onClick={() => setReview(null)}><SfProjectMessage id="/source_61213f9bf3ddd912772c56d3" /></button></header><p>{review.kind==='rule-pack'?copy.text('/source_4a924bfa282cb4ec9154f6f6'):review.kind==='world-semantics'?copy.text('/source_eaba5bb918f78201073102d6'):review.kind==='tool'?copy.text('/source_25a6c0071b698353e21f9cc2'):review.instruction}</p><small><SfProjectMessage id="/source_bfcf641149ffdaa2c5ade1dc" params={{p0: (review.pluginId)}} /></small><Suspense fallback={<p><SfProjectMessage id="/source_48e378806bb4b559f679ab01" /></p>}>{review.kind === 'tool' ? <PluginTools projectId={projectId} workId={workId} request={review}/> : review.kind === 'world-semantics' || review.kind === 'rule-pack' ? <PluginPublicationReview request={review}/> : review.kind === 'task' ? <PluginAITasks projectId={projectId} workId={workId} request={review}/> : review.kind === 'workflow' ? <section><p><SfProjectMessage id="/source_9461055b309f4a1473ca6975" /></p><button disabled={flowBusy} onClick={() => { setFlowBusy(true); void import('../../lib/extensions/flows').then(module => module.createExtensionFlow(review)).then(() => { setReview(null); navigate(`/workspace/${projectId}?module=visual-workflows&mode=nodes`) }).catch(e => setError(preserveSfProjectMessage(e, String(e), "string"))).finally(() => setFlowBusy(false)) }}><SfProjectMessage id="/source_8d1010ea408864b509dd5173" /></button></section> : review.kind === 'history' ? <HistoryPanel project={project}/> : <StoryTimelinePanel project={project}/>}</Suspense></section>)}
  </>
}
