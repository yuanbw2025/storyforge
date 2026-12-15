import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Globe2, Loader2 } from 'lucide-react'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import {
  deriveTextOpenWorldNovelWorldDraftV1,
  previewTextOpenWorldNovelWorldDraftV1,
  type TextOpenWorldNovelWorldDraftPreviewV1,
} from '../../lib/open-world/novel-world-derivation'
import type { WorkspaceScope } from '../../lib/types'

export default function TextOpenWorldNovelWorldDraft({ sourceScope }: { sourceScope: WorkspaceScope | null }) {
  const projectId = sourceScope?.projectId ?? null
  const worldId = sourceScope?.worldId ?? null
  const workId = sourceScope?.workId ?? null
  const scope = useMemo(() => projectId != null && worldId != null && workId != null
    ? { projectId, worldId, workId } : null, [projectId, worldId, workId])
  const [preview, setPreview] = useState<TextOpenWorldNovelWorldDraftPreviewV1 | null>(null)
  const [acknowledged, setAcknowledged] = useState(false)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  const [refresh, setRefresh] = useState(0)
  const [derivedProjectId, setDerivedProjectId] = useState<number | null>(null)
  const generation = useRef(0)
  const pending = useRef<number | null>(null)

  useEffect(() => {
    const current = ++generation.current
    pending.current = null
    setPreview(null); setAcknowledged(false); setError(''); setBusy(false); setDerivedProjectId(null)
    if (!scope) { setLoading(false); return }
    setLoading(true)
    void previewTextOpenWorldNovelWorldDraftV1(scope).then(next => {
      if (generation.current === current) setPreview(next)
    }).catch(cause => {
      if (generation.current === current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_6a8ab1ad03441a7c362a5c1d", '无法检查小说来源。')))
    }).finally(() => {
      if (generation.current === current) setLoading(false)
    })
    return () => { generation.current += 1 }
  }, [scope, refresh, setError])

  const derive = async () => {
    if (!preview || !acknowledged || busy || pending.current != null) return
    const current = ++generation.current
    pending.current = current
    setBusy(true); setError('')
    try {
      await flushPendingEditsV1()
      if (generation.current !== current) return
      const result = await deriveTextOpenWorldNovelWorldDraftV1(preview)
      if (generation.current !== current) return
      setDerivedProjectId(result.targetProjectId)
      setAcknowledged(false)
    } catch (cause) {
      if (generation.current === current) {
        setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_bcb4f8edd6ac80c79e1b3990", '派生世界草稿失败。')))
        setAcknowledged(false)
      }
    } finally {
      if (generation.current === current) { pending.current = null; setBusy(false) }
    }
  }

  return <article className="space-y-4 rounded-xl border border-border bg-bg-elevated p-5" data-testid="creator-novel-world-draft" aria-busy={loading || busy || undefined}>
    <header><small className="text-xs text-text-muted"><SfProjectMessage id="/source_51998d821a1d0f45dc321576" /></small><h2 className="mt-1 flex items-center gap-2 text-base font-semibold"><SfProjectMessage id="/source_1108f1b5a5feb5bb27185d6e" params={{p0: (<BookOpen className="h-4 w-4" />)}} /></h2></header>
    <p className="text-xs leading-6 text-text-muted"><SfProjectMessage id="/source_a633c7d33c7f4134889ec1bc" /></p>
    <p className="rounded-lg bg-bg-base p-3 text-xs leading-6"><SfProjectMessage id="/source_50b347e0ee994bdf834cc59e" params={{p0: (<strong><SfProjectMessage id="/source_fc948ac3974510b5ed97e424" /></strong>)}} /></p>
    {!scope && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_ece4e3c59324510c4d939875" /></p>}
    {loading && <p role="status" className="text-xs text-text-muted"><SfProjectMessage id="/source_86b44c6148a28d0561f73c05" params={{p0: (<Loader2 className="mr-2 inline h-4 w-4 animate-spin" />)}} /></p>}
    {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    {preview && <div className="space-y-3">
      <p className="text-sm"><SfProjectMessage id="/source_efe197af865c45360f4b9a62" params={{p0: (<strong>{preview.workTitle}</strong>)}} /></p>
      <details className="text-xs text-text-muted"><summary className="cursor-pointer"><SfProjectMessage id="/source_b7310d1b4239e26b35a262d7" /></summary><code className="mt-2 block break-all">{preview.sourceRevision.vectorHash}</code></details>
      {derivedProjectId == null && <>
        <label className="flex items-start gap-2 text-xs leading-6"><input type="checkbox" className="mt-1" checked={acknowledged} disabled={busy} onChange={event => setAcknowledged(event.target.checked)} /><span><SfProjectMessage id="/source_712b1e5d4beb61e99d91759d" /></span></label>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!acknowledged || busy} onClick={() => void derive()} className="rounded-lg bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><Globe2 className="mr-2 inline h-4 w-4" />{busy ? <SfProjectMessage2 id="/source_b6de34cc0b96a3876ec9e364" /> : <SfProjectMessage2 id="/source_de563e761edb93ebf6f1042b" />}</button>
          <button type="button" disabled={busy} onClick={() => setAcknowledged(false)} className="rounded-lg border border-border px-3 py-2 text-xs"><SfProjectMessage id="/source_8742139a6450f72782858844" /></button>
        </div>
      </>}
    </div>}
    {derivedProjectId != null && <div role="status" className="space-y-2 rounded-lg border border-success/30 bg-success/5 p-4 text-xs leading-6">
      <p><SfProjectMessage id="/source_55225ee3ae6992873960d9ad" /></p>
      <a href={`/world/basics?project=${derivedProjectId}`} className="inline-block font-medium text-accent underline"><SfProjectMessage id="/source_c11eb0c11c2be96389493abe" /></a>
      <p><SfProjectMessage id="/source_722d961aacd72e496c842854" /></p>
    </div>}
    {scope && derivedProjectId == null && <button type="button" disabled={busy || loading} onClick={() => setRefresh(value => value + 1)} className="text-xs text-accent underline disabled:opacity-40"><SfProjectMessage id="/source_e056974601bd4d05779334ed" /></button>}
  </article>
}
