import type { AgentRunOwnerScopeV1 } from '../../lib/agent/run/owner-scope'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { AgentEvent } from '../../lib/types'
import { readCandidateLocalSaveWitnessV1, type CandidateLocalDraftStateV1, type CandidateLocalSaveWitnessV1 } from '../../lib/authoring/candidate-local-save-evidence'
import { flushPendingEditsV1, registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { useTranslation } from '../../i18n'
import { displayLocalSave } from '../../i18n/local-save'
import { authorSaveFailureText, authorSaveOriginalDiagnostic } from '../../i18n/author-save'
import { AuthorSaveGuardErrorV1 } from '../../lib/authoring/save-errors'

/** Observes the original candidate queue and DB. It never writes a candidate. */
export default function CandidateSaveFeedback({ event, scope, draftState, busy, onRetry, children }: {
  event: AgentEvent
  scope?: AgentRunOwnerScopeV1
  draftState?: CandidateLocalDraftStateV1
  busy: boolean
  onRetry: () => Promise<void>
  children: ReactNode
}) {
  const { lang } = useTranslation(), t = (key: Parameters<typeof displayLocalSave>[1]) => displayLocalSave(lang, key)
  const revision = draftState?.revision ?? 0, state = draftState?.status ?? 'idle'
  const scopeKey = scope ? `${scope.projectId}:${scope.worldId}:${scope.workId}` : ''
  const identity = `${scopeKey}:${event.conversationId}:${event.id}`
  const [confirmed, setConfirmed] = useState<{ event: AgentEvent; identity: string; witness: CandidateLocalSaveWitnessV1 } | null>(null)
  const [requested, setRequested] = useState({ identity, revision: 0 })
  const [composing, setComposing] = useState(false)
  const composingRef = useRef(false)
  const explicitRetry = useRef(false), flushCurrent = useRef(onRetry), currentDraft = useRef(draftState)
  flushCurrent.current = onRetry; currentDraft.current = draftState
  const [retrying, setRetrying] = useState(false), [retryFailure, setRetryFailure] = useState<{ cause: unknown } | null>(null), [readVersion, setReadVersion] = useState(0)
  const current = useRef(identity); current.current = identity
  const unsubmitted = requested.identity === identity && requested.revision > revision
  useBeforeUnload(composing || unsubmitted || ['failed', 'blocked', 'saving', 'discarding'].includes(state))
  useEffect(() => registerPendingDraftFlusherV1(async () => {
    if (composingRef.current) throw new AuthorSaveGuardErrorV1('candidateComposing')
    if (explicitRetry.current) return
    if (currentDraft.current?.status === 'failed' || currentDraft.current?.status === 'blocked')
      throw new AuthorSaveGuardErrorV1('candidateUnsaved', currentDraft.current.error)
    if (currentDraft.current?.status === 'saving') await flushCurrent.current()
  }), [])
  const projectId = scope?.projectId, worldId = scope?.worldId, workId = scope?.workId
  useEffect(() => { setRequested({ identity, revision: 0 }); composingRef.current = false; setComposing(false); setRetrying(false); setRetryFailure(null) }, [identity])
  useEffect(() => {
    let active = true
    setConfirmed(null)
    if (projectId != null && worldId != null && state === 'idle' && !unsubmitted && !composing && !retrying) {
      void readCandidateLocalSaveWitnessV1({ projectId, worldId, ...(workId === undefined ? {} : { workId }) }, event).then(witness => {
        if (active && witness) setConfirmed({ event, identity, witness })
      }).catch(() => { /* Missing or stale durable proof grants no success label. */ })
    }
    return () => { active = false }
  }, [projectId, worldId, workId, state, revision, unsubmitted, composing, retrying, event, identity, readVersion])
  const status = retrying ? 'saving' : state === 'failed' || retryFailure ? 'failed'
    : state === 'blocked' || unsubmitted || composing ? 'dirty'
      : state === 'saving' || state === 'discarding' ? 'saving'
        : confirmed?.event === event && confirmed.identity === identity ? 'saved' : 'unconfirmed'
  const retry = async () => {
    const owner = identity
    explicitRetry.current = true
    setRetryFailure(null); setRetrying(true)
    try { await flushPendingEditsV1(); await onRetry() }
    catch (cause) { if (current.current === owner) setRetryFailure({ cause }) }
    finally { explicitRetry.current = false; if (current.current === owner) { setRetrying(false); setReadVersion(value => value + 1) } }
  }
  const diagnostic = retryFailure ? authorSaveOriginalDiagnostic(retryFailure.cause) : undefined
  return <div onInputCapture={() => { setRetryFailure(null); setRequested({ identity, revision: revision + 1 }) }}
    onCompositionStartCapture={() => { composingRef.current = true; setComposing(true) }} onCompositionEndCapture={() => { composingRef.current = false; setComposing(false) }}>
    {children}
    <p role="status" data-candidate-local-save-status={status} className="mt-1 min-h-4 text-[10px] text-text-muted"
      title={t('candidateHelp')}>
      {t(status === 'saved' ? 'candidateSaved' : status === 'saving' ? 'candidateSaving'
        : status === 'failed' ? 'candidateFailed' : status === 'dirty' ? 'candidateDirty' : 'candidateUnconfirmed')}
      {(status === 'failed' || status === 'unconfirmed') && <button type="button" disabled={busy || composing} className="ml-2 underline disabled:opacity-50"
        onClick={() => { void retry() }}>{t('candidateRetry')}</button>}
    </p>
    {retryFailure && <p role="alert" className="text-xs text-error">{authorSaveFailureText(lang, retryFailure.cause)}</p>}
    {diagnostic !== undefined && <details className="text-xs text-text-muted"><summary>{t('originalDiagnostic')}</summary><pre data-i18n-original-diagnostic="author-save">{diagnostic}</pre></details>}
  </div>
}
