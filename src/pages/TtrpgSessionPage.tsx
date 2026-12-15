import {getLang as getSfDisplayLocale} from "../i18n"
import { projectUiFailure, useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../i18n/project-copy-react"
import ProductFrame from '../components/navigation/ProductFrame'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Settings } from 'lucide-react'
import { db } from '../lib/db/schema'
import type { ProductRuntimeCheckpoint, ProductRuntimeSession, ProductRuntimeState, WorkspaceScope } from '../lib/types'
import { branchProductRuntimeSession, verifyProductRuntimeCheckpoint, readProductRuntimeState, createProductRuntimeCheckpoint } from '../lib/ttrpg/runtime-api'
import { resolveScope } from '../lib/workspace/scope'
import TtrpgPlayTable from '../components/ttrpg/TtrpgPlayTable'
import { localTtrpgTablePath } from '../lib/ttrpg/local-table-navigation'
import './ttrpg-community.css'

export default function TtrpgSessionPage() {
  const sfAttributeCopy = useSfProjectCopy()

  const { sessionId } = useParams()
  // A route change must unmount the old table before any asynchronous reads.
  return <ProductFrame product="ttrpg" title={sfAttributeCopy.text("/source_0f6269e3d60e6a02069ccd86")} page={sfAttributeCopy.text("/source_239eb704663bbd6795cb1a7a")} navigation={[{label:sfAttributeCopy.text("/source_197e5c77e1772f15174523ba"),path:"/ttrpg/library"},{label:sfAttributeCopy.text("/source_d76bb5d96f507128202c36ea"),path:"/ttrpg/play",active:true},{label:sfAttributeCopy.text("/source_581bc0c0e98540e978d81978"),path:"/home/settings"}]}><TtrpgSessionView key={sessionId} sessionId={Number(sessionId)} embedded /></ProductFrame>
}

export function TtrpgSessionView({ sessionId, embedded = false }: { sessionId: number; embedded?: boolean }) {
  const sfProjectCopy = useSfProjectCopy()

  const navigate = useNavigate()
  const [checkpoints, setCheckpoints] = useState<ProductRuntimeCheckpoint[]>([])
  const [restoring, setRestoring] = useState(false), [playing, setPlaying] = useState(false)
  const [loaded, setLoaded] = useState<{ session: ProductRuntimeSession; state: ProductRuntimeState; scope: WorkspaceScope } | null>(null)
  const [loadError, setLoadError] = useSfProjectMessageState(''), [restoreError, setRestoreError] = useSfProjectMessageState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const request = useRef(0), mounted = useRef(true), restoringRef = useRef(false)
  const refresh = useCallback(async () => {
    const revision = ++request.current
    if (!Number.isSafeInteger(sessionId) || sessionId < 1) throw new SfProjectCopyError("/source_b674449c64bf2fb506d83b80", '存档地址无效')
    const session = await db.productRuntimeSessions.get(sessionId)
    if (!session || session.kind !== 'ttrpg' || session.worldId == null || session.workId == null) throw new SfProjectCopyError("/source_58c3bd6c1b0f78681d9e0500", '当前浏览器中没有这份跑团存档')
    const [scope, state, rows] = await Promise.all([
      resolveScope({ scope: { projectId: session.projectId, worldId: session.worldId, workId: session.workId } }),
      readProductRuntimeState(sessionId),
      db.productRuntimeCheckpoints.where('sessionId').equals(sessionId).toArray(),
    ])
    if (!mounted.current || revision !== request.current) return
    setLoaded({ session, scope, state })
    setCheckpoints(rows.sort((a, b) => b.createdAt - a.createdAt))
    setLoadError('')
  }, [sessionId, setLoadError])
  useEffect(() => {
    let stale = false
    mounted.current = true
    setLoadError('')
    void refresh().catch(cause => { if (!stale) setLoadError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    return () => { stale = true; mounted.current = false }
  }, [refresh, loadAttempt, setLoadError])
  const restore = async (checkpoint: ProductRuntimeCheckpoint) => {
    if (!loaded || restoringRef.current || playing) return
    restoringRef.current = true; setRestoring(true); setRestoreError('')
    try {
      if (!await verifyProductRuntimeCheckpoint(checkpoint.id!)) throw new SfProjectCopyError("/source_ce64d52fdeca7ae57a473dbe", '存档校验失败，无法读取')
      if (!mounted.current) return
      const child = await branchProductRuntimeSession({ parentSessionId: sessionId, throughSequence: checkpoint.throughSequence,
        title: `${loaded.session.title} · ${checkpoint.name}` })
      if (mounted.current) navigate(`/ttrpg/play?project=${child.projectId}&work=${child.workId}&session=${child.id}`)
    } catch (cause) {
      if (mounted.current) setRestoreError(projectUiFailure(cause))
    } finally {
      restoringRef.current = false
      if (mounted.current) setRestoring(false)
    }
  }
  return <div className={`sf-community sf-community-playing${embedded ? " sf-community-embedded" : ""}`}>
    <header className="sf-community-nav"><Link to="/ttrpg/library"><SfProjectMessage id="/source_ebdd7809934251547ab7127c" params={{p0: (<ArrowLeft size={16} />)}} /></Link><Link to={`/home/settings?returnTo=${encodeURIComponent(localTtrpgTablePath(sessionId))}`}><SfProjectMessage id="/source_d0025068b4f303a6e270e96b" params={{p0: (<Settings size={16} />)}} /></Link></header>
    <main className="sf-community-table">
      {loaded && checkpoints.length > 0 && <details className="sf-community-checkpoints"><summary><SfProjectMessage id="/source_041cdbf7e543bc91e9450139" params={{p0: (checkpoints.length)}} /></summary>
        <p><SfProjectMessage id="/source_3b6263118cd8ba36e976ec84" /></p>
        {playing && <p><SfProjectMessage id="/source_5e69b611f7b6d617bb8cf851" /></p>}
        {checkpoints.map(checkpoint => <button key={checkpoint.id} disabled={restoring || playing} onClick={() => void restore(checkpoint)}>
          {checkpoint.name} · {new Date(checkpoint.createdAt).toLocaleString(getSfDisplayLocale())}</button>)}
      </details>}
      {restoreError && <div className="sf-community-error" role="alert"><p>{restoreError}</p><p><SfProjectMessage id="/source_5f91ab02860200893e31c9c8" /></p><button onClick={() => setRestoreError('')}><SfProjectMessage id="/source_64eed5c5c2c2184af2f1dd7d" /></button></div>}
      {loadError && <div className="sf-community-error" role="alert"><p>{loadError}</p><button onClick={() => setLoadAttempt(attempt => attempt + 1)}><SfProjectMessage id="/source_06dc947683143ee11a326dfc" /></button></div>}
      {restoring && <p role="status"><SfProjectMessage id="/source_62e60dba985cd9b78f16ad9a" /></p>}
      {loaded ? <fieldset className="sf-community-table-controls" disabled={restoring} aria-label={sfProjectCopy.text("/source_40807a13475175b3f908b466")}>
        <TtrpgPlayTable {...loaded} onChanged={refresh} onBusyChange={setPlaying}
          onCheckpoint={async name => { await createProductRuntimeCheckpoint({ sessionId, name }); await refresh() }} />
      </fieldset> : !loadError && <p role="status"><SfProjectMessage id="/source_cf4e383a1f8c7ba4e79ba840" /></p>}
    </main>
  </div>
}
