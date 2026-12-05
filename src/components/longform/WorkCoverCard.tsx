import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { liveQuery } from 'dexie'
import { BookOpen, ImagePlus, Loader2, Sparkles } from 'lucide-react'
import { Link } from 'react-router'
import type { Work, WorkspaceScope } from '../../lib/types'
import { useAIConfigStore } from '../../stores/ai-config'
import { saveWorkCoverDraftV1 } from '../../lib/work-cover/drafts'
import { adoptWorkCoverV1, prepareWorkCoverAdoptionV1 } from '../../lib/work-cover/adoption'
import { canAdoptWorkCoverImageV1, readWorkCoverCardStateV1, readWorkCoverPreviewBlobV1 } from '../../lib/work-cover/card-state'
import { readWorkCoverConnectionV1, workCoverConnectionLabelV1 } from '../../lib/work-cover/connection'
import './work-cover-card.css'

type Snapshot = Awaited<ReturnType<typeof readWorkCoverCardStateV1>>
const message = (error: unknown) => error instanceof Error ? error.message : String(error)
function savedFailure(code: string | null) {
  if (code === 'image-http-401' || code === 'image-http-403') return getSfHelperCopy().text("/source_8438ed6d19ad25a84389bfa9")
  if (code === 'image-http-402') return getSfHelperCopy().text("/source_dfc6c07bf07a28dfdf7af3e4")
  if (code === 'image-response-rejected') return getSfHelperCopy().text("/source_46bde9841738d76a8a7fa8fe")
  if (code === 'image-not-dispatched') return getSfHelperCopy().text("/source_cfa6436df4c2ae720e567329")
  return getSfHelperCopy().text("/source_a0b932eacac4b84cc89768f8")
}

export default function WorkCoverCard({ work, onManual, children }: { work: Work; onManual: () => void; children: ReactNode }) {
  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const scope = useMemo<WorkspaceScope>(() => ({ projectId: work.projectId, worldId: work.worldId, workId: work.id! }), [work.projectId, work.worldId, work.id])
  const [open, setOpen] = useState(false), [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [prompt, setPrompt] = useState(''), [error, setError] = useSfProjectMessageState(''), [notice, setNotice] = useSfProjectMessageState('')
  const [busy, setBusy] = useState<'generate' | 'adopt' | 'recover' | null>(null)
  const [preview, setPreview] = useState(''), [showCandidate, setShowCandidate] = useState(true), [refresh, setRefresh] = useState(0)
  const dirty = useRef(false), baseline = useRef<number | null>(null), seenRevision = useRef(0)
  const busyRef = useRef(false), mounted = useRef(true), controller = useRef<AbortController | null>(null)
  useAIConfigStore()
  let connectionLabel = '', connectionError = ''
  try { connectionLabel = workCoverConnectionLabelV1() } catch (cause) { connectionError = message(cause) }
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    const changed = () => setRefresh(value => value + 1)
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [])
  useEffect(() => {
    const subscription = liveQuery(() => readWorkCoverCardStateV1(scope, open || busy != null)).subscribe({
      next: next => {
        const revision = next.draft?.revision ?? 0
        if (revision < seenRevision.current) return
        seenRevision.current = revision
        setSnapshot(next)
        if (!dirty.current) { setPrompt(next.brief?.prompt ?? ''); baseline.current = next.draft?.revision ?? null }
      },
      error: cause => setError(message(cause)),
    })
    return () => subscription.unsubscribe()
  }, [scope, open, busy, refresh, setError])
  const asset = snapshot?.asset
  const candidate = asset && asset.id !== snapshot?.draft?.adoptedAssetId ? asset : null
  useEffect(() => {
    let current = true, url = ''
    setPreview('')
    if (candidate) void readWorkCoverPreviewBlobV1(scope, candidate).then(blob => {
      if (!current) return
      url = URL.createObjectURL(blob); setPreview(url)
    }).catch(cause => { if (current) setError(message(cause)) })
    return () => { current = false; if (url) URL.revokeObjectURL(url) }
  }, [scope, candidate, setError])
  const run = snapshot?.run, pending = run?.state === 'dispatch-intent'
  const recoverable = run && ['response-observed', 'materializing'].includes(run.state)
  const visiblePreview = Boolean(candidate && preview && showCandidate)
  const adoptable = Boolean(candidate && canAdoptWorkCoverImageV1(candidate))
  const sourceWork = snapshot?.work ?? work

  const generate = async () => {
    if (!snapshot || !prompt.trim() || busyRef.current || pending) return
    busyRef.current = true; setBusy('generate'); setError(''); setNotice('')
    const abort = new AbortController(); controller.current = abort
    try {
      const connection = readWorkCoverConnectionV1()
      const draft = await saveWorkCoverDraftV1({ scope, prompt, expectedRevision: baseline.current, expectedWorkUpdatedAt: snapshot.work.updatedAt })
      dirty.current = false; baseline.current = draft.revision; seenRevision.current = draft.revision
      const { prepareCoverRunV1, submitCoverImageOnceV1 } = await import('../../lib/work-cover/run')
      const authorization = await prepareCoverRunV1({ scope, draftId: draft.id, expectedDraftRevision: draft.revision,
        connection, currentConnection: readWorkCoverConnectionV1, signal: abort.signal })
      await submitCoverImageOnceV1(authorization, abort.signal)
      const { materializeCoverCandidateV1 } = await import('../../lib/work-cover/materialize')
      await materializeCoverCandidateV1({ scope, runId: authorization.runId })
      if (mounted.current) { setShowCandidate(true); setNotice(new SfProjectCopyText("/source_ac3d375187cfe01f45207606", '图片已保存，确认后可用作封面。')) }
    } catch (cause) { if (mounted.current) setError(message(cause)) }
    finally { busyRef.current = false; controller.current = null; if (mounted.current) { setBusy(null); setRefresh(value => value + 1) } }
  }
  const recover = async () => {
    if (!run || busyRef.current) return
    busyRef.current = true; setBusy('recover'); setError('')
    try {
      const { materializeCoverCandidateV1 } = await import('../../lib/work-cover/materialize')
      await materializeCoverCandidateV1({ scope, runId: run.runId })
      if (mounted.current) { setShowCandidate(true); setNotice(new SfProjectCopyText("/source_b4d4829a34acc949e2589e64", '已恢复原请求的图片，未重新生成。')) }
    } catch (cause) { if (mounted.current) setError(message(cause)) }
    finally { busyRef.current = false; if (mounted.current) { setBusy(null); setRefresh(value => value + 1) } }
  }
  const endWait = async () => {
    if (!run || busyRef.current) return
    busyRef.current = true; setBusy('recover'); setError('')
    try {
      const { acknowledgeExpiredCoverWaitV1 } = await import('../../lib/work-cover/run')
      await acknowledgeExpiredCoverWaitV1(scope, run.runId)
      if (mounted.current) setNotice(new SfProjectCopyText("/source_fae0d5164eed45dffa8ffc58", '已结束本机等待；原请求结果仍未知，未重新发送。'))
    } catch (cause) { if (mounted.current) setError(message(cause)) }
    finally { busyRef.current = false; if (mounted.current) { setBusy(null); setRefresh(value => value + 1) } }
  }
  const repairLocal = async () => {
    if (!snapshot?.draft || !run?.canRepairLocally || busyRef.current) return
    busyRef.current = true; setBusy('recover'); setError(''); setNotice('')
    try {
      const { repairSavedWorkCoverImageV1 } = await import('../../lib/work-cover/repair')
      await repairSavedWorkCoverImageV1({ scope, sourceRunId: run.runId, draftId: snapshot.draft.id!,
        expectedDraftRevision: snapshot.draft.revision, expectedWorkUpdatedAt: snapshot.work.updatedAt })
      if (mounted.current) { setShowCandidate(true); setNotice(new SfProjectCopyText("/source_22d21a3d1c85e7ab15770d8d", '已从保存原答恢复图片，未重新生成；确认后可用作封面。')) }
    } catch (cause) { if (mounted.current) setError(message(cause)) }
    finally { busyRef.current = false; if (mounted.current) { setBusy(null); setRefresh(value => value + 1) } }
  }
  const reviewReturned = async () => {
    if (!snapshot?.draft || !snapshot.returnedAsset?.id || busyRef.current) return
    busyRef.current = true; setBusy('recover'); setError('')
    try {
      const { selectReturnedWorkCoverCandidateV1 } = await import('../../lib/work-cover/select-candidate')
      await selectReturnedWorkCoverCandidateV1({ scope, draftId: snapshot.draft.id!, expectedDraftRevision: snapshot.draft.revision,
        expectedWorkUpdatedAt: snapshot.work.updatedAt, assetId: snapshot.returnedAsset.id })
      if (mounted.current) { setShowCandidate(true); setNotice(new SfProjectCopyText("/source_2cbffddd2792dae7629c6b7c", '已载入较早输入生成的图片供你查看；确认后才会用作封面。')) }
    } catch (cause) { if (mounted.current) setError(message(cause)) }
    finally { busyRef.current = false; if (mounted.current) { setBusy(null); setRefresh(value => value + 1) } }
  }
  const confirmCover = async () => {
    if (!snapshot?.draft || !candidate || !adoptable || !preview || busyRef.current) return
    busyRef.current = true; setBusy('adopt'); setError('')
    try {
      const draft = snapshot.draft
      const pendingIntent = draft.pendingAdoptionJson ? JSON.parse(draft.pendingAdoptionJson) as { operationKey?: unknown } : null
      const confirmation = typeof pendingIntent?.operationKey === 'string'
        ? { draftId: draft.id!, operationKey: pendingIntent.operationKey }
        : await prepareWorkCoverAdoptionV1({ scope, draftId: draft.id!, expectedDraftRevision: draft.revision,
          assetId: candidate.id!, expectedWorkUpdatedAt: snapshot.work.updatedAt })
      await adoptWorkCoverV1(scope, confirmation)
      if (mounted.current) setNotice(new SfProjectCopyText("/source_f61fae05bf37849b73aa88e6", '封面已保存。'))
    } catch (cause) { if (mounted.current) setError(message(cause)) }
    finally { busyRef.current = false; if (mounted.current) { setBusy(null); setRefresh(value => value + 1) } }
  }
  const reload = async () => {
    if (busyRef.current) return
    setError('')
    try {
      const current = await readWorkCoverCardStateV1(scope, true)
      const draft = current.draft && current.brief && current.draft.expectedWorkUpdatedAt !== current.work.updatedAt
        ? await saveWorkCoverDraftV1({ scope, prompt: current.brief.prompt, expectedRevision: current.draft.revision, expectedWorkUpdatedAt: current.work.updatedAt })
        : current.draft
      if (!mounted.current) return
      dirty.current = false; baseline.current = draft?.revision ?? null; seenRevision.current = draft?.revision ?? 0
      setPrompt(current.brief?.prompt ?? ''); setShowCandidate(true); setNotice(new SfProjectCopyText("/source_fd63f60a6dce5704302934e9", '已重新载入作品与提示词，请查看后再操作。')); setRefresh(value => value + 1)
    } catch (cause) { if (mounted.current) setError(message(cause)) }
  }

  return <div className="sf-cover-card">
    <div className="lf-library-book">
      <div className="sf-cover-column">
        <button type="button" className="lf-library-cover" aria-label={visiblePreview ? sfProjectCopy3.text("/source_ec08c0ef73f7ac3f571f4abb", {p0: (`${(work.title)}`)}) : sfProjectCopy3.text("/source_1a5d148fe0e4d71103f1537e", {p0: (`${(work.title)}`)})}
          onClick={() => { if (visiblePreview) setOpen(true); else onManual() }}>
          {visiblePreview ? <img src={preview} alt={sfProjectCopy2.text("/source_a8e58436561572dd79612a30", {p0: (`${(work.title)}`)})} loading="lazy"/> : sourceWork.coverImage ? <img src={sourceWork.coverImage} alt="" loading="lazy"/> : <span className="lf-library-cover-placeholder"><BookOpen size={28} aria-hidden="true"/><span><SfProjectMessage id="/source_a39342a1d751bbf11040c4eb" /></span></span>}
          {visiblePreview ? <span className="sf-cover-unadopted"><SfProjectMessage id="/source_646037fc1564b103ceaaa6ad" /></span> : <span className="lf-library-cover-action"><ImagePlus size={14} aria-hidden="true"/>{sourceWork.coverImage ? <SfProjectMessage2 id="/source_0349bb70dec1aaaec632af05" /> : <SfProjectMessage2 id="/source_3d1a8b4ad8e28e64d9691cb8" />}</span>}
        </button>
        <button type="button" className="sf-cover-toggle" aria-expanded={open} aria-controls={`cover-prompt-${scope.workId}`} onClick={() => setOpen(value => !value)}><Sparkles size={13} aria-hidden="true"/>{busy === 'generate' ? <SfProjectMessage3 id="/source_af40633a3e415f3494abef31" /> : <SfProjectMessage2 id="/source_396668aa67b41f760ad9d8e4" />}</button>
      </div>
      {children}
    </div>
    {open && <div className="sf-cover-prompt" id={`cover-prompt-${scope.workId}`}>
      <label className="sr-only" htmlFor={`cover-description-${scope.workId}`}><SfProjectMessage id="/source_93248e7bb97c73846e65fcd7" params={{p0: (work.title)}} /></label>
      <textarea id={`cover-description-${scope.workId}`} value={prompt} maxLength={8_000} rows={3} disabled={busy != null || pending}
        placeholder={sfProjectCopy.text("/source_ac33bf0e3f8349ff16f8abda")} onChange={event => { dirty.current = true; setPrompt(event.target.value) }}/>
      <div className="sf-cover-actions"><button type="button" className="lf-action lf-action-primary" disabled={!snapshot || !prompt.trim() || busy != null || pending || Boolean(connectionError)} onClick={() => void generate()}>
        {busy === 'generate' && <Loader2 size={14} className="animate-spin" aria-hidden="true"/>}{busy === 'generate' ? <SfProjectMessage3 id="/source_af40633a3e415f3494abef31" /> : run?.state === 'outcome-unknown' ? <SfProjectMessage2 id="/source_dbd6655fe3918c90f2e01b19" /> : <SfProjectMessage2 id="/source_1ad1463fe16fc2a6464a3a80" />}
      </button>{busy === 'generate' && <button type="button" className="sf-cover-link" onClick={() => controller.current?.abort()}><SfProjectMessage3 id="/source_a05d2ba20af6edb605b1b150" /></button>}
        {recoverable && <button type="button" className="sf-cover-link" disabled={busy != null} onClick={() => void recover()}><SfProjectMessage id="/source_a4bd168244a5a879e17771b3" /></button>}
        {run?.canRepairLocally && <button type="button" className="sf-cover-link" disabled={busy != null} onClick={() => void repairLocal()}><SfProjectMessage id="/source_0b3fde2e36678d394abab050" /></button>}
      </div>
      {connectionError ? <p className="sf-cover-note">{connectionError} <Link to="/home/settings"><SfProjectMessage id="/source_19e5834941dac4705f2cf069" /></Link></p> : <p className="sf-cover-note">{connectionLabel}</p>}
      <details className="sf-cover-disclosure"><summary><SfProjectMessage id="/source_d19731133467714c56e9396e" /></summary><p><SfProjectMessage id="/source_2684487795927d88dea1082a" /></p><pre>{JSON.stringify({ 作品名: sourceWork.title, 简介: sourceWork.description, 题材: sourceWork.genres, 提示词: prompt.trim() }, null, 2)}</pre></details>
      {pending && !busy && <p className="sf-cover-note"><SfProjectMessage id="/source_f499b30923a629412c20a42b" params={{p0: (<button type="button" className="sf-cover-link" onClick={() => void endWait()}><SfProjectMessage id="/source_42845f3003a1232727c1cee7" /></button>)}} /></p>}
      {run?.state === 'outcome-unknown' && <p className="sf-cover-note"><SfProjectMessage id="/source_ef682405952080e9bc24f855" /></p>}
      {run?.state === 'failed' && !error && <p className="sf-cover-note">{run.localRepair?.phase === 'candidate-ready'
        ? <SfProjectMessage2 id="/source_1f2c9e8b6ea8e57be276a1f7" /> : <SfProjectMessage2 id="/source_f2296d3955c64a998e954a36" params={{p0: (`${(savedFailure(run.errorCode))}`)}} />}</p>}
      {snapshot?.returnedAsset && <p className="sf-cover-note"><SfProjectMessage id="/source_a5f2fe5d45e2eb879a2e906e" params={{p0: (<button type="button" className="sf-cover-link" disabled={busy != null} onClick={() => void reviewReturned()}><SfProjectMessage id="/source_ed17e39dfbd710b9441334cb" /></button>)}} /></p>}
    </div>}
    {visiblePreview && <div className="sf-cover-candidate-actions">
      <button type="button" className="lf-action" disabled={!adoptable || busy != null} onClick={() => void confirmCover()}>{busy === 'adopt' ? <SfProjectMessage3 id="/source_996e0560b892f265c2024def" /> : <SfProjectMessage2 id="/source_57522fac92cfc90cc7031d5e" />}</button>
      <button type="button" className="sf-cover-link" disabled={busy != null} onClick={() => setShowCandidate(false)}><SfProjectMessage id="/source_05690ad3f08c64ac26e03641" /></button>
      {!adoptable && <p className="sf-cover-note"><SfProjectMessage id="/source_d0b9c7e7a0baa1c8e6e60763" /></p>}
    </div>}
    {(error || notice) && <p className="sf-cover-note" role={error ? 'alert' : 'status'}>{error || notice} {error && <button type="button" className="sf-cover-link" disabled={busy != null} onClick={() => void reload()}><SfProjectMessage id="/source_35588dcb9be3dc8eb1761b0a" /></button>}</p>}
  </div>
}
