import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../i18n/project-copy-react"
import { evaluateCurrentProductEntryV1 } from '../lib/product/product-catalog'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { liveQuery } from 'dexie'
import ProductFrame from '../components/navigation/ProductFrame'
import { db } from '../lib/db/schema'
import type { Project, Work, WorkspaceScope } from '../lib/types'
import type { OnlineRoomJoinHandoffV1 } from '../lib/online/http-transport'
import { createProductRuntimeInstance } from '../lib/product/runtime-instances'
import { useWorldGroupStore } from '../stores/world-group'
const MarketplacePanel = lazy(() => import('../components/community/MarketplacePanel'))

export default function CommunityPage() {
  const sfProjectCopy = useSfProjectCopy()

  const catalogEntry = evaluateCurrentProductEntryV1('platform.marketplace')
  const [params] = useSearchParams(), navigate = useNavigate()
  const [rows, setRows] = useState<{ project: Project; work: Work }[]>([])
  const [error, setError] = useSfProjectMessageState('')
  const activeWorldGroupId = useWorldGroupStore(state => state.activeGroupId)
  useEffect(() => {
    const sub = liveQuery(async () => {
      const [projects, works] = await Promise.all([db.projects.toArray(), db.works.toArray()])
      return works.flatMap(work => { const project = projects.find(p => p.id === work.projectId); return project ? [{project, work}] : [] })
    }).subscribe({ next: setRows, error: cause => setError(preserveSfProjectMessage(cause, String(cause), "string")) })
    return () => sub.unsubscribe()
  }, [setError])
  const selected = rows.find(row => row.project.id === Number(params.get('project')) && (params.has('work') ? row.work.id === Number(params.get('work')) : row.work.id === row.project.activeWorkId))
  const projectId = selected?.project.id, workId = selected?.work.id, worldId = selected?.work.worldId
  const scope = useMemo<WorkspaceScope | undefined>(() => projectId != null && workId != null && worldId != null ? {projectId, workId, worldId} : undefined, [projectId, workId, worldId])
  const join = async (handoff: OnlineRoomJoinHandoffV1) => {
    if (!scope || !selected) throw new SfProjectCopyError("/source_ebd422371d803d1666ce068c", '请先选择拥有该跑团发行版本的作品。')
    const releases = await db.productReleases.where('workId').equals(scope.workId).toArray()
    const release = releases.find(row => row.contentHash === handoff.releaseHash && row.projectId === scope.projectId && row.worldId === scope.worldId && row.productType === 'ttrpg')
    if (!release?.id) throw new SfProjectCopyError("/source_317ee782a290578c6d953862", '这部作品中没有该跑团发行版本，请先领取或导入，再进入在线房间。')
    const worldGroupId = selected.project.enableMultiWorld ? activeWorldGroupId : null
    const sessions = await db.productRuntimeSessions.where('projectId').equals(scope.projectId).toArray()
    const session = sessions.find(row => row.kind === 'ttrpg' && row.productReleaseId === release.id && row.workId === scope.workId && row.worldId === scope.worldId && (row.worldGroupId ?? null) === worldGroupId)
      ?? await createProductRuntimeInstance({scope, kind:'ttrpg', title:`${release.label} · 在线战役`, productSource:{kind:'release', productReleaseId:release.id}, worldGroupId})
    navigate(`/ttrpg/room?project=${scope.projectId}&work=${scope.workId}&session=${session.id}`, {state:{onlineHandoff:handoff}})
  }
  return <ProductFrame product="community" title={sfProjectCopy.text("/source_ee82eca57a98435ceef60e8d")} page={sfProjectCopy.text("/source_80fffcfb010fe4af820375fa")} navigation={[{label:sfProjectCopy.text("/source_80fffcfb010fe4af820375fa"),path:'/community/market',active:true},{label:sfProjectCopy.text("/source_49ec20b7a7f814b811ebc4cd"),path:'/home/library'},{label:sfProjectCopy.text("/source_581bc0c0e98540e978d81978"),path:'/home/settings'}]}>
    {!catalogEntry.enterable && <p role="status" className="lf-paper"><SfProjectMessage id="/source_50d6f27fda5ce7ea23e5741d" /></p>}
    <section className="lf-paper"><h3><SfProjectMessage id="/source_18f604187db7670383c0410e" /></h3><p><SfProjectMessage id="/source_8794fe6c3243a5447fe9a081" /></p><label><SfProjectMessage id="/source_8ba70a699c97d0b8c5662094" params={{p0: (<select aria-label={sfProjectCopy.text("/source_47a1805628399eb3948a4e18")} value={selected?.work.id ?? ''} onChange={event => {const row=rows.find(r=>r.work.id===Number(event.target.value)); navigate(row?`/community/market?project=${row.project.id}&work=${row.work.id}`:'/community/market')}}><option value=""><SfProjectMessage id="/source_549171bc0b49be1bb3d148bf" /></option>{rows.map(row=><option key={row.work.id} value={row.work.id}>{row.work.title}</option>)}</select>)}} /></label></section>
    {error&&<p role="alert">{error}</p>}<section className="lf-paper"><Suspense fallback={<p><SfProjectMessage id="/source_47f081d56a49159629dcdbb8" /></p>}><MarketplacePanel scope={scope} onRoomHandoff={join}/></Suspense></section>
  </ProductFrame>
}
