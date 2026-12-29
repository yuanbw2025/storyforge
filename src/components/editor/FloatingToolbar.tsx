/** Selection-only durable editing. Display language never replaces a frozen request. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Check, Expand, Loader2, Minimize2, RefreshCw, Search, Wand2, X } from 'lucide-react'
import type { AIConfig, WorkspaceScope } from '../../lib/types'
import type { SelectionEditActionV1 } from '../../lib/ai/adapters/selection-edit-adapter'
import { sha256Text } from '../../lib/ai/chapter-memory/text-normalization'
import { useTranslation } from '../../i18n'
import { displaySelectionEdit, type SelectionEditKey } from '../../i18n/selection-edit'
import { SelectionEditError } from '../../i18n/selection-edit-error'
import { useCloseAndroidTools } from './AndroidManuscript'
import { AndroidReview, useReviewLabels } from './AndroidReview'
import SelectionEditFailure from './SelectionEditFailure'
import {
  abandonSelectionEditRunV1,
  acknowledgeSelectionCheckReportV1,
  adoptSelectionEditCandidateV1,
  generateSelectionEditCandidateV1,
  readPendingSelectionEditCandidateV1,
  readRecoverableSelectionEditRunV1,
  rejectSelectionEditCandidateV1,
  type SelectionEditCandidateV1,
  type SelectionSnapshotV1,
} from '../../lib/agent/run/selection-edit-durable'

export interface AndroidSelectionRequest {
  chapterId: number
  action: 'polish' | 'expand'
  snapshot: SelectionSnapshotV1 | null
  instruction: string
  markdown: boolean
}

interface Props {
  request?: AndroidSelectionRequest | null
  onCloseRequest?: () => void
  scope: WorkspaceScope
  projectId: number
  chapterId: number
  worldGroupId: number | null
  aiConfig: AIConfig
  getSelectionSnapshot: () => SelectionSnapshotV1 | null
  getSelectionRect: () => DOMRect | null
  getCurrentHtml: () => string
  previewRangeReplacement: (from: number, to: number, text: string) => string | null
  persistBeforeGenerate: () => Promise<{ html: string } | null>
  onContentAdopted: (html: string, demotedFacts: number) => void
  disabled?: boolean
}
const ACTIONS = [
  { type: 'polish', icon: Wand2 }, { type: 'expand', icon: Expand },
  { type: 'condense', icon: Minimize2 }, { type: 'rewrite', icon: RefreshCw }, { type: 'check', icon: Search },
] as const satisfies readonly { type: SelectionEditActionV1; icon: typeof Wand2 }[]

export default function FloatingToolbar({
  request, onCloseRequest, scope: requestedScope, projectId, chapterId, worldGroupId, aiConfig, getSelectionSnapshot,
  getSelectionRect, getCurrentHtml, previewRangeReplacement, persistBeforeGenerate, onContentAdopted, disabled,
}: Props) {
  const { lang, t } = useTranslation()
  const labels = useReviewLabels()
  const st = (key: SelectionEditKey) => displaySelectionEdit(lang, key)
  const scope = useMemo(() => ({ projectId: requestedScope.projectId, worldId: requestedScope.worldId, workId: requestedScope.workId }), [requestedScope.projectId, requestedScope.worldId, requestedScope.workId])
  const owner = `${scope.projectId}:${scope.worldId}:${scope.workId}:${chapterId}:${worldGroupId}`
  const currentOwner = useRef(owner); currentOwner.current = owner
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const live = () => mounted.current && currentOwner.current === owner
  const [visible, setVisible] = useState(false)
  const [viewOwner, setViewOwner] = useState(owner)
  const [position, setPosition] = useState({ top: 0, left: 0 })
  const [layout, setLayout] = useState(position)
  const [selection, setSelection] = useState<SelectionSnapshotV1 | null>(null)
  const selectionRef = useRef<SelectionSnapshotV1 | null>(null)
  const [candidate, setCandidate] = useState<SelectionEditCandidateV1 | null>(null)
  const [runId, setRunId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [restoring, setRestoring] = useState(true)
  const [restorationFailed, setRestorationFailed] = useState(false)
  const [reload, setReload] = useState(0)
  const [unsafeRunId, setUnsafeRunId] = useState<number | null>(null)
  const [failure, setFailure] = useState<unknown>()
  const [recoveryFailure, setRecoveryFailure] = useState<unknown>()
  const toolbarRef = useRef<HTMLDivElement>(null)
  const hideTimerRef = useRef<number | null>(null)
  const cancelPendingHide = useCallback(() => {
    if (hideTimerRef.current == null) return
    window.clearTimeout(hideTimerRef.current); hideTimerRef.current = null
  }, [])

  useEffect(() => {
    let cancelled = false
    setViewOwner(owner); selectionRef.current = null
    setCandidate(null); setRunId(null); setUnsafeRunId(null); setSelection(null)
    setFailure(undefined); setRecoveryFailure(undefined); setBusy(false); setVisible(reload > 0)
    setRestoring(true); setRestorationFailed(false)
    void (async () => {
      try {
        const pending = await readPendingSelectionEditCandidateV1({ scope, chapterId, worldGroupId })
        if (cancelled) return
        if (pending) {
          setCandidate(pending.candidate); setRunId(pending.snapshot.run.id); setVisible(true)
          setPosition({ top: 72, left: window.innerWidth / 2 }); return
        }
        const recoverable = await readRecoverableSelectionEditRunV1({ scope, chapterId, worldGroupId })
        if (!cancelled && recoverable && !recoverable.safeToResume) {
          setUnsafeRunId(recoverable.snapshot.run.id); setVisible(true)
          setPosition({ top: 72, left: window.innerWidth / 2 })
          setFailure(new SelectionEditError('unknownOutcome'))
        }
      } catch (cause) {
        if (!cancelled) {
          setFailure(cause); setRestorationFailed(true); setVisible(true)
          setPosition({ top: 72, left: window.innerWidth / 2 })
        }
      } finally { if (!cancelled) setRestoring(false) }
    })()
    return () => { cancelled = true }
  }, [chapterId, scope, worldGroupId, reload, owner])

  const handleSelectionChange = useCallback(() => {
    if (disabled || busy || restoring || restorationFailed || candidate || unsafeRunId) return
    const current = getSelectionSnapshot()
    if (current && current.text.length > 5 && current.text.length < 5_000) {
      cancelPendingHide()
      const rect = getSelectionRect()
      if (rect) {
        const previous = selectionRef.current
        const changed = !previous || previous.from !== current.from || previous.to !== current.to || previous.text !== current.text
        selectionRef.current = { ...current }
        setPosition({ top: rect.top - 45, left: rect.left + rect.width / 2 })
        setSelection({ ...current }); setVisible(true)
        if (changed) setFailure(undefined)
      }
    } else {
      cancelPendingHide()
      hideTimerRef.current = window.setTimeout(() => {
        hideTimerRef.current = null
        if (!busy && !candidate && !unsafeRunId) setVisible(false)
      }, 200)
    }
  }, [busy, cancelPendingHide, candidate, disabled, getSelectionRect, getSelectionSnapshot, restoring, restorationFailed, unsafeRunId])
  useEffect(() => {
    document.addEventListener('selectionchange', handleSelectionChange)
    handleSelectionChange()
    return () => { document.removeEventListener('selectionchange', handleSelectionChange); cancelPendingHide() }
  }, [cancelPendingHide, handleSelectionChange])

  useLayoutEffect(() => {
    const element = toolbarRef.current
    if (!element) return
    const place = () => {
      const rect = element.getBoundingClientRect()
      const left = Math.max(8 + rect.width / 2, Math.min(position.left, window.innerWidth - 8 - rect.width / 2))
      const top = Math.max(8, Math.min(position.top, window.innerHeight - 8 - rect.height))
      setLayout(previous => previous.left === left && previous.top === top ? previous : { left, top })
    }
    place()
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(place)
    observer?.observe(element); window.addEventListener('resize', place)
    return () => { observer?.disconnect(); window.removeEventListener('resize', place) }
  }, [position, lang, visible, busy, restoring, candidate, failure, recoveryFailure])

  const handleAction = async (action: SelectionEditActionV1, frozen = selection, instruction?: string) => {
    if (!frozen || busy || restoring || restorationFailed || disabled || candidate || unsafeRunId) return
    // Capture the one application language before saving can await or the display can change.
    const locale = lang
    cancelPendingHide(); setBusy(true); setFailure(undefined); setRecoveryFailure(undefined)
    try {
      const saved = await persistBeforeGenerate()
      if (!live()) return
      if (!saved) throw new SelectionEditError('saveFailed')
      if (saved.html !== frozen.sourceHtml) throw new SelectionEditError('sourceStale')
      const generated = await generateSelectionEditCandidateV1({
        scope, worldGroupId, chapterId, action, selection: frozen, locale, ...(instruction ? { instruction } : {}),
        previewReplacement: ({ selection: target, outputText }) => {
          if (!live()) throw new SelectionEditError('previewUnavailable')
          const html = previewRangeReplacement(target.from, target.to, outputText)
          if (!html) throw new SelectionEditError('previewUnavailable')
          return html
        }, aiConfig,
      })
      if (!live()) return
      setCandidate(generated.candidate); setRunId(generated.snapshot.run.id); setSelection(frozen)
    } catch (cause) {
      if (!live()) return
      setFailure(cause)
      try {
        const recoverable = await readRecoverableSelectionEditRunV1({ scope, chapterId, worldGroupId })
        if (live() && recoverable && !recoverable.safeToResume) setUnsafeRunId(recoverable.snapshot.run.id)
      } catch (readCause) {
        if (live()) { setRecoveryFailure(readCause); setRestorationFailed(true) }
      }
    } finally { if (live()) setBusy(false) }
  }
  const handleAccept = async () => {
    if (!candidate || candidate.mode !== 'edit' || runId == null || busy) return
    setBusy(true); setFailure(undefined)
    try {
      const currentHash = await sha256Text(getCurrentHtml())
      if (!live()) return
      if (currentHash !== candidate.sourceContentHash) throw new SelectionEditError('editorSourceStale')
      const adopted = await adoptSelectionEditCandidateV1({ scope, runId })
      if (!live()) return
      onContentAdopted(adopted.candidate.expectedContentHtml!, adopted.demotedFacts)
      setCandidate(null); setRunId(null); setSelection(null); setVisible(false)
    } catch (cause) { if (live()) setFailure(cause) }
    finally { if (live()) setBusy(false) }
  }
  const handleDismiss = async () => {
    if (busy) return
    setBusy(true); setFailure(undefined)
    try {
      if (candidate && runId != null) {
        if (candidate.mode === 'edit') await rejectSelectionEditCandidateV1({ scope, runId })
        else {
          const currentHash = await sha256Text(getCurrentHtml())
          if (!live()) return
          if (currentHash !== candidate.sourceContentHash) throw new SelectionEditError('editorReportStale')
          await acknowledgeSelectionCheckReportV1({ scope, runId })
        }
      }
      if (!live()) return
      setCandidate(null); setRunId(null); setSelection(null); setVisible(false)
    } catch (cause) { if (live()) setFailure(cause) }
    finally { if (live()) setBusy(false) }
  }
  const handleAbandon = async () => {
    if (unsafeRunId == null || busy) return
    setBusy(true); setFailure(undefined)
    try {
      await abandonSelectionEditRunV1({ scope, runId: unsafeRunId })
      if (live()) { setUnsafeRunId(null); setVisible(false) }
    } catch (cause) { if (live()) setFailure(cause) }
    finally { if (live()) setBusy(false) }
  }
  useCloseAndroidTools(Boolean(onCloseRequest && (busy || candidate)))
  const preview = request && onCloseRequest && request.chapterId === chapterId && viewOwner === owner
  const blocked = !!candidate || !!unsafeRunId || restorationFailed || busy
  useEffect(() => {
    if (preview && blocked) { setVisible(true); onCloseRequest?.() }
  }, [preview, blocked, onCloseRequest])
  if (preview && !blocked) {
    const { action, snapshot, instruction, markdown } = request
    const valid = !!snapshot && snapshot.text.trim().length >= 6 && snapshot.text.trim().length < 5000
    const dismiss = () => { setVisible(false); onCloseRequest() }
    return <AndroidReview title={labels.range} onBack={dismiss}>
      <header><strong>{labels.range}</strong></header>
      <div className="an-review-fields">
        {snapshot && <p className="whitespace-pre-wrap">{snapshot.text}</p>}
        {!snapshot ? <p role="alert">{markdown ? labels.select : labels.paragraph}</p>
          : !valid && <SelectionEditFailure cause={new SelectionEditError('selectionLength')} />}
        {instruction && <blockquote>{instruction}</blockquote>}
      </div>
      <footer>
        <button type="button" onClick={dismiss}>{labels.cancel}</button>
        <button type="button" className="primary" disabled={restoring || disabled || !valid} onClick={() => {
          setPosition({ top: 64, left: window.innerWidth / 2 })
          setVisible(true)
          onCloseRequest()
          void handleAction(action, snapshot, instruction)
        }}>{t(`selectionEdit.actions.${action}`)}</button>
      </footer>
    </AndroidReview>
  }
  if (viewOwner !== owner || (!visible && !busy)) return null
  return <div ref={toolbarRef} data-an-selection={onCloseRequest ? (blocked || failure ? 'result' : 'actions') : undefined} className="fixed z-50 w-max -translate-x-1/2 transform max-w-[calc(100vw-16px)] overflow-y-auto"
    style={{ top: layout.top, left: layout.left, maxHeight: 'calc(100vh - 16px)' }} data-project-id={projectId}>
    {!candidate && !busy && !restoring && !restorationFailed && !unsafeRunId && <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-border bg-bg-elevated px-1 py-0.5 shadow-lg">
      {ACTIONS.map(({ type, icon: Icon }) => <button key={type} type="button" onClick={() => { void handleAction(type) }} className="flex items-center gap-1 rounded px-2 py-1.5 text-xs text-text-secondary transition-colors hover:bg-accent/10 hover:text-accent" title={t(`selectionEdit.actions.${type}`)}><Icon className="h-3 w-3 shrink-0" />{t(`selectionEdit.actions.${type}`)}</button>)}
      <button type="button" onClick={() => { setVisible(false); setFailure(undefined) }} className="rounded p-1.5 text-text-muted hover:text-text-primary" aria-label={st('toolbarClose')}><X className="h-3 w-3" /></button>
    </div>}
    {(busy || restoring) && <div role="status" className="min-w-[220px] rounded-lg border border-accent/30 bg-bg-elevated px-3 py-2 shadow-lg"><div className="flex items-center gap-2 text-xs text-accent"><Loader2 className="h-3 w-3 shrink-0 animate-spin" />{busy ? st('recordingRun') : t('common.loading')}</div></div>}
    {(candidate || unsafeRunId || failure !== undefined || restorationFailed) && !busy && !restoring && <div className="max-w-md rounded-lg border border-border bg-bg-elevated p-3 shadow-lg">
      {candidate && <><p className="mb-1 text-[10px] text-warning">{st(candidate.mode === 'edit' ? 'candidateNotApplied' : 'readOnlyReport')}</p>
        {onCloseRequest && candidate.mode === 'edit' && <details className="an-source">
          <summary>{labels.range}</summary>
          <p className="whitespace-pre-wrap">{candidate.selectedText}</p>
        </details>}
        <p data-i18n-original-text="selection-candidate" className="mb-2 max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-xs text-text-primary">{candidate.outputText}</p></>}
      {restorationFailed && <p className="mb-2 text-xs text-warning">{st('recoveryReadFailed')}</p>}
      {failure !== undefined && <SelectionEditFailure cause={failure} />}
      {recoveryFailure !== undefined && <SelectionEditFailure cause={recoveryFailure} />}
      <div className="flex flex-wrap items-center gap-2">
        {restorationFailed ? <button type="button" onClick={() => setReload(value => value + 1)} className="rounded px-2 py-1 text-xs text-accent hover:bg-accent/10">{t('common.retry')}</button> : <>
          {candidate?.mode === 'edit' && <button type="button" onClick={() => { void handleAccept() }} className="flex max-w-full items-center gap-1 rounded bg-accent px-2 py-1 text-xs text-white hover:bg-accent-hover"><Check className="h-3 w-3 shrink-0" />{st('confirmReplace')}</button>}
          {unsafeRunId != null ? <button type="button" onClick={() => { void handleAbandon() }} className="max-w-full rounded px-2 py-1 text-xs text-error hover:bg-error/10">{st('abandonUnknown')}</button>
            : <button type="button" onClick={() => { void handleDismiss() }} className="flex items-center gap-1 rounded px-2 py-1 text-xs text-text-muted hover:bg-bg-hover hover:text-text-primary"><X className="h-3 w-3 shrink-0" />{candidate?.mode === 'check' ? st('close') : st('discard')}</button>}
        </>}
      </div>
    </div>}
  </div>
}
