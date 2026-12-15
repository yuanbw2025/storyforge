import { useTranslation } from '../../i18n'
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { db } from '../../lib/db/schema'
import type { Project, WorldDerivationV1, WorldRelease } from '../../lib/types'
import { useActiveWork } from '../../hooks/useActiveWork'
import WorldDerivationActions from '../world-engine/WorldDerivationActions'
import WorldSharingPanel from '../product/WorldSharingPanel'
import { publishWorldRevision } from '../../lib/world-engine/releases'
import '../world-engine/panels.css'

export default function LongformWorlds({ project, community, onOpen }: { project: Project; community: boolean; onOpen: (id: number) => void }) {
  const { lang } = useTranslation()
  const work = useActiveWork(project)
  const [rows, setRows] = useState<{ lineage: WorldDerivationV1; project: Project; release?: WorldRelease }[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [error, setError] = useSfProjectMessageState('')
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!work) return
    const sub = liveQuery(async () => {
      const origins = await db.worldDerivations.filter(row => row.sourceWorkCode === work.code && row.sourceWorkspaceUid === project.workspaceUid).toArray()
      const result: { lineage: WorldDerivationV1; project: Project; release?: WorldRelease }[] = []
      for (const lineage of origins) {
        const target = await db.projects.get(lineage.projectId)
        if (target) result.push({ lineage, project: target, release: lineage.targetRevisionId ? await db.worldReleases.where('revisionId').equals(lineage.targetRevisionId).first() : undefined })
      }
      return result.sort((a, b) => b.lineage.createdAt - a.lineage.createdAt)
    }).subscribe({ next: setRows, error: cause => setError(preserveSfProjectMessage(cause, String(cause), "string")) })
    return () => sub.unsubscribe()
  }, [work?.code, project.workspaceUid, work, setError])
  const current = rows.find(row => row.project.id === selected) ?? rows[0]
  const seal = async () => {
    if (!current?.lineage.targetRevisionId || busy) return
    setBusy(true); setError('')
    try { await publishWorldRevision(current.lineage.targetRevisionId); setRevision(value => value + 1) }
    catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally { setBusy(false) }
  }
  return <div><section className="lf-paper"><h3>{community ? <SfProjectMessage2 id="/source_df1163c0720732d75af6a559" /> : <SfProjectMessage2 id="/source_a6c964f0b82688997f68796c" />}</h3><p><SfProjectMessage id="/source_5de79f975762633e96e660e4" /></p><WorldDerivationActions project={project} onDerived={id => setSelected(id)} /></section>
    {error && <p role="alert">{error}</p>}
    <section className="lf-paper"><h3><SfProjectMessage id="/source_325ed4699f8ac4cf7fe6e03a" /></h3>{!rows.length ? <p><SfProjectMessage id="/source_2469bc6e97b2ebef49fcf0bd" /></p> : <><label><SfProjectMessage id="/source_7f7e89a7c8e93ce0e4802daa" params={{p0: (<select value={current?.project.id ?? ''} onChange={event => setSelected(Number(event.target.value))}>{rows.map(row => <option key={row.project.id} value={row.project.id}>{row.project.name}</option>)}</select>)}} /></label><p>{current.release ? <SfProjectMessage2 id="/source_3abcff8615ace79daf9858ee" params={{p0: (`${(current.release.version)}`), p1: (`${(current.release.label)}`)}} /> : <SfProjectMessage2 id="/source_7e338f876ba64b5b52a1e761" />}</p><p><SfProjectMessage id="/source_87895cc1ca8151e351ee8458" params={{p0: (new Date(current.lineage.sourceWorkRevision).toLocaleString(lang)), p1: (<br/>), p2: (new Date(current.lineage.createdAt).toLocaleString(lang))}} /></p><div className="flex flex-wrap gap-3"><button className="lf-action" onClick={() => onOpen(current.project.id!)}><SfProjectMessage id="/source_278968b99a956e1c1b33eaa6" /></button><button className="lf-action" disabled={busy || !!current.release || !current.lineage.targetRevisionId} onClick={() => void seal()}>{busy ? <SfProjectMessage2 id="/source_afd19ccbf91a15bdabf0aa2f" /> : current.release ? <SfProjectMessage2 id="/source_1499cf5a6a808ff4e60e3640" /> : <SfProjectMessage2 id="/source_d3911e7665a9db57845b66f7" />}</button></div></>}</section>
    {community && current && <section className="lf-paper"><WorldSharingPanel key={current.project.id} project={current.project} worldReleaseRevision={revision} onImported={onOpen}/></section>}
    {community && <section className="lf-paper"><h3><SfProjectMessage id="/source_7911b546f2845ef9d4a1334b" /></h3><p><SfProjectMessage id="/source_7d61b3186c0f23ed792d2725" /></p></section>}
  </div>
}
