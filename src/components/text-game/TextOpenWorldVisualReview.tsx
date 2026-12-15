import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import { createLatestSnapshotReadQueue } from './latest-snapshot-read'
import type { WorkspaceScope } from '../../lib/types'
import { readMediaBlobObjectData } from '../../lib/product-production/media-blob-store'
import { readTextOpenWorldVisualReviewWorkspaceV1, recordTextOpenWorldVisualReviewV1 } from '../../lib/open-world/creator-quality'
import type { TextOpenWorldVisualDecisionV1 } from '../../lib/open-world/creator-visual-review-contract'

type Workspace = Awaited<ReturnType<typeof readTextOpenWorldVisualReviewWorkspaceV1>>
type Asset = Workspace['assets'][number]

function ReviewImage(props: { scope: WorkspaceScope; asset: Asset; onViewed: (key: string) => void }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useSfProjectMessageState('')
  const { projectId, worldId, workId } = props.scope
  const { blobObjectId, contentHash, mimeType, byteSize } = props.asset
  useEffect(() => {
    let active = true
    let created = ''
    setUrl(''); setError('')
    void readMediaBlobObjectData({
      scope: { projectId, worldId, workId }, blobObjectId, expected: { contentHash, mimeType, byteSize },
    }).then(bytes => {
      if (!active) return
      created = URL.createObjectURL(new Blob([bytes], { type: mimeType }))
      setUrl(created)
    }).catch(() => { if (active) setError(new SfForwardedCopy('/source_432885befbd0a6b2524ccb0d', '图片字节校验失败，请返修')) })
    return () => { active = false; if (created) URL.revokeObjectURL(created) }
  }, [projectId, worldId, workId, blobObjectId, contentHash, mimeType, byteSize, setError])
  if (error) return <p role="alert">{error}</p>
  if (!url) return <p><SfProjectMessage2 id="/source_79d8f147a7f30794ea76fda7" /></p>
  return <img src={url} alt={props.asset.alt} className="max-h-80 w-full object-contain"
    onLoad={() => props.onViewed(props.asset.artifactKey)} onError={() => setError(new SfForwardedCopy('/source_40e09359ad12b7a844a99ec8', '图片无法解码，请返修'))} />
}

export default function TextOpenWorldVisualReview(props: {
  scope: WorkspaceScope; productionId: number; buildId: number; disabled?: boolean
  onChanged?: () => void | Promise<void>
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const { projectId, worldId, workId } = props.scope
  const scope = useMemo(() => ({ projectId, worldId, workId }), [projectId, worldId, workId])
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [decisions, setDecisions] = useState<Record<string, TextOpenWorldVisualDecisionV1>>({})
  const [viewed, setViewed] = useState<Set<string>>(new Set())
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  const [revision, setRevision] = useState(0)
  const request = useRef({ generation: 0 })
  const readQueue = useRef(createLatestSnapshotReadQueue())
  useEffect(() => {
    let active = true
    const token = request.current
    const queue = readQueue.current
    token.generation++; setBusy(false)
    setWorkspace(null); setError(''); setDecisions({}); setViewed(new Set()); setConfirmed(false)
    void queue.enqueue(async isCurrent => {
      try {
        const value = await readTextOpenWorldVisualReviewWorkspaceV1({
          scope, productionId: props.productionId, buildId: props.buildId,
        })
        if (active && isCurrent()) setWorkspace(value)
      } catch (cause) {
        if (active && isCurrent()) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_df8f27b8545ee57b3aa750a3", '图片审查暂不可用')))
      }
    })
    return () => { active = false; token.generation++; queue.invalidate() }
  }, [scope, props.productionId, props.buildId, revision, setError])
  const complete = workspace && workspace.assets.length > 0 && workspace.assets.every(asset => viewed.has(asset.artifactKey)
    && decisions[asset.artifactKey] && (decisions[asset.artifactKey].decision !== 'rejected'
      || decisions[asset.artifactKey].note.trim().length >= 5))
  const save = async () => {
    if (!workspace || !complete || !confirmed) return
    const id = request.current.generation
    setBusy(true); setError('')
    try {
      const result = await recordTextOpenWorldVisualReviewV1({
        scope, productionId: props.productionId, buildId: props.buildId,
        expectedAssetsHash: workspace.consistency.assetsHash,
        decisions: Object.values(decisions), characterConsistencyConfirmed: true,
        imagesActuallyViewed: true, noAutomationProxy: true,
      })
      if (request.current.generation !== id) return
      setWorkspace(result)
      await props.onChanged?.()
    } catch (cause) { if (request.current.generation === id) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfForwardedCopy("/source_decb832b01b1850e3de6a8b8",'保存失败'))) }
    finally { if (request.current.generation === id) setBusy(false) }
  }
  return <section aria-label={sfProjectCopy.text("/source_84360581f83cd45378714ed8")} className="mt-5 rounded border border-border bg-bg-elevated p-4">
    <h2 className="text-sm font-semibold"><SfProjectMessage id="/source_84360581f83cd45378714ed8" /></h2>
    <p className="mt-2 text-xs leading-5 text-text-muted"><SfProjectMessage id="/source_3d02c80cb318ecf56787e760" /></p>
    {error && <p role="alert" className="mt-3 break-words text-xs text-error">{error}
      <button type="button" onClick={() => setRevision(value => value + 1)} className="ml-2 underline"><SfProjectMessage id="/source_1f0cbd97c555da46b282fa26" /></button></p>}
    {!workspace && !error && <p role="status" className="mt-3 text-xs"><SfProjectMessage id="/source_b2a9e5cc05c2e1dd95d44aca" /></p>}
    {workspace && <>
      {workspace.assets.length === 0 && <p className="mt-3"><SfProjectMessage id="/source_29776333105890c7855dfd95" /></p>}
      {workspace.consistency.issues.map(issue => <p className="mt-2 text-xs text-error" key={issue}>{issue}</p>)}
      <details className="mt-3 text-xs"><summary className="cursor-pointer"><SfProjectMessage id="/source_c374d7a9796b5654cc5bca9d" /></summary>
        {workspace.consistency.characterGroups.map(group => <p key={group.characterKey} className="mt-2 break-all">
          {group.characterKey}：{group.artifactKeys.join('、')}
        </p>)}
        <p className="mt-2 text-text-muted"><SfProjectMessage id="/source_3c28d78e5618e4f22ade3005" /></p>
      </details>
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{workspace.assets.map(asset => <article
        key={asset.artifactKey} className="min-w-0 rounded border border-border bg-bg-base p-3 text-xs">
        <ReviewImage scope={scope} asset={asset} onViewed={key => setViewed(current => (
          current.has(key) ? current : new Set([...current, key])
        ))} />
        <strong className="mt-2 block break-all">{asset.alt}</strong>
        <p>{asset.width}×{asset.height} · {asset.mimeType}</p>
        <p className="break-all">{asset.source} · {asset.license}</p>
        <code className="block break-all text-[10px]">{asset.artifactKey} · {asset.contentHash.slice(0, 12)}</code>
        {!workspace.immutableRelease && <>
          <label className="mt-2 block"><SfProjectMessage id="/source_cbd6f8cc945454035d8564a3" params={{p0: (<select aria-label={sfProjectCopy2.text("/source_d091fdc2157713eb9d8b2b22", {p0: (`${(asset.artifactKey)}`)})} disabled={!viewed.has(asset.artifactKey) || busy || props.disabled}
              value={decisions[asset.artifactKey]?.decision ?? ''}
              onChange={event => setDecisions(current => ({ ...current, [asset.artifactKey]: {
                artifactKey: asset.artifactKey, decision: event.target.value as TextOpenWorldVisualDecisionV1['decision'],
                note: current[asset.artifactKey]?.note ?? '',
              } }))} className="ml-2 rounded border border-border bg-bg-base p-2">
              <option value="" disabled><SfProjectMessage3 id="/source_fee1e44469747a3414d3adcc" /></option><option value="approved"><SfProjectMessage3 id="/source_4a1be00a50b7bae8f03e96c8" /></option><option value="rejected"><SfProjectMessage id="/source_e608dd8385577de81f9f381d" /></option>
            </select>)}} /></label>
          <textarea aria-label={sfProjectCopy2.text("/source_ba98fd90840cdefc71d388ad", {p0: (`${(asset.artifactKey)}`)})} maxLength={2000}
            value={decisions[asset.artifactKey]?.note ?? ''} disabled={!decisions[asset.artifactKey] || busy}
            onChange={event => setDecisions(current => ({ ...current, [asset.artifactKey]: {
              ...current[asset.artifactKey], note: event.target.value,
            } }))} placeholder={sfProjectCopy.text("/source_017e82ce4c789beb9975eb38")} className="mt-2 w-full rounded border border-border bg-bg-base p-2" />
        </>}
      </article>)}</div>
      {workspace.receipt && <p role="status" className="mt-3 break-all text-xs"><SfProjectMessage id="/source_c148fd3a8b36690bac522b89" params={{p0: (workspace.receipt.status === 'passed' ? getSfHelperCopy().text("/source_638479b29b6a297beaedb4fd") : getSfHelperCopy().text("/source_10ea0cbbdc41499d0302ee35")), p1: (workspace.receipt.receiptHash)}} /></p>}
      {!workspace.immutableRelease && <><label className="mt-3 flex items-start gap-2 text-xs leading-5"><SfProjectMessage id="/source_6d64d21f375c34dae8554b52" params={{p0: (<input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />)}} /></label>
        <button type="button" disabled={!complete || !confirmed || busy || props.disabled || workspace.consistency.issues.length > 0}
          onClick={() => void save()} className="mt-3 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40">
          <SfProjectMessage id="/source_082c2c4cb7c05b559aef2e70" /></button></>}
    </>}
  </section>
}
