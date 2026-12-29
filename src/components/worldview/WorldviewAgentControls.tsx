import { useWorldSettingsLayout } from '../longform/WorldSettingsLayout'
import { displayAuthorLength } from '../../i18n/author-length'
import { CandidateDraftSyncErrorV1 } from '../../lib/agent/candidate-draft-coordinator'
import AuthorLengthControl, { AuthorLengthProgress } from '../shared/AuthorLengthControl'
import { getLang, useTranslation } from '../../i18n'
import { formatNumber } from '../../i18n/format'
import { worldFieldUiTranslator, worldFieldSavedExplanationV1 } from '../../i18n/world-field-ui'
import { masterCandidateLabelV1 } from '../../i18n/master-candidate-label'
import MasterFailure from '../agent/MasterFailure'
import { AUTOMATIC_AUTHOR_LENGTH_V1, resolveAuthorLengthIntentV1, authorLengthInstructionNoticeKeyV1,
  type AuthorLengthControlValueV1 } from '../../lib/ai/author-length-intent'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { WorldviewReceivedContentV2 } from '../../lib/agent/run/master-worldview-v2'
import { Check, Loader2, Sparkles, Trash2 } from 'lucide-react'
import type { PendingMasterCandidate } from '../agent/useMasterCopilot'
import { useMasterCopilot } from '../agent/useMasterCopilot'
import AIFieldModeTabs from '../shared/AIFieldModeTabs'
import PromptRunPanel from '../shared/PromptRunPanel'
import {
  formatWorldviewFieldGenerationRequestV2,
  type WorldviewAgentField,
} from '../../lib/agent/worldview-field-copilot'
import type { FieldGenerationMode } from '../../lib/ai/field-generation-context'
import type { Project } from '../../lib/types'
import HarnessEvidencePanel from '../agent/HarnessEvidencePanel'
import WorldviewFieldCandidateReview, { worldviewEditDiagnostic, isWorldviewReviewViewV1, worldviewReviewSessionKeyV1, worldviewEditorSessionKeyV1, readWorldviewEditorSessionKeyV1, type WorldviewReviewViewV1, type WorldviewEditorCompositionV1 } from './WorldviewFieldCandidateReview'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import { db } from '../../lib/db/schema'
import { assertRecordInScope } from '../../lib/workspace/scope'
import CopilotGenerationStatus from '../agent/CopilotGenerationStatus'

/** Parent invocation fence; caller ownership was verified independently above. */
export function acceptWorldviewEditorCompositionV1(value: unknown, live: WorldviewReviewViewV1, current: {viewKey:string;epoch:number}|null) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== 5
    || Object.keys(value).some(key => !['version','sessionKey','candidateEventId','compositionActive','tailPending'].includes(key))) return null
  const state = value as WorldviewEditorCompositionV1, editor = readWorldviewEditorSessionKeyV1(state.sessionKey)
  if (!editor || live.status !== 'verified' || state.version !== 1 || editor.viewKey !== live.sessionKey
    || current?.viewKey === live.sessionKey && editor.epoch < current.epoch || state.candidateEventId !== live.eventId
    || typeof state.compositionActive !== 'boolean' || typeof state.tailPending !== 'boolean') return null
  return {state,editor}
}

/** Frozen054 V1 binding only. No lookup or write authority is granted to the main V2 route. */
function useLegacyWorldviewReviewFence({field,project,activeGroupId,copilot,candidate,hasDraft}:{
  field:WorldviewAgentField;project:Project;activeGroupId:number|null;
  copilot:ReturnType<typeof useMasterCopilot>;candidate?:PendingMasterCandidate;hasDraft:boolean
}) {
  const candidateEventId=candidate?.event.id
  const visibleDraft=hasDraft
  // The child cannot certify its own current World/Work/group. Read only the
  // actual existing conversation, never getOrCreate or mutate an owner record.
  const viewIdentity = {
    projectId: project.id ?? 0, worldId: project.activeWorldId ?? 0, workId: project.activeWorkId ?? 0,
    worldGroupId: project.enableMultiWorld ? activeGroupId : null, field,
    eventId: candidateEventId ?? 0, conversationId: candidate?.event.conversationId ?? 0,
    taskId: candidate?.payload.taskId ?? '', runId: candidate?.payload.runId ?? 0,
    runStepId: candidate?.payload.runStepId ?? '', runGeneration: candidate?.payload.runGeneration ?? 0,
    skillId: candidate?.payload.skillId ?? '',
  }
  const viewKey = worldviewReviewSessionKeyV1(viewIdentity)
  const member = candidate && copilot.pendingCandidates.some(item => item.event.id === candidate.event.id
    && item.event.conversationId === candidate.event.conversationId && item.payload.taskId === candidate.payload.taskId
    && item.payload.runId === candidate.payload.runId && item.payload.runStepId === candidate.payload.runStepId
    && item.payload.runGeneration === candidate.payload.runGeneration)
  const shapeValid = !!candidate && !!member && (!project.enableMultiWorld || Number.isSafeInteger(activeGroupId) && Number(activeGroupId) > 0)
    && isWorldviewReviewViewV1(candidate, { ...viewIdentity, version: 'worldview-review-view-v1', status: 'verified', generation: 1, sessionKey: viewKey })
  const lookupGeneration = useRef(0)
  const [ownerProof, setOwnerProof] = useState<{ key: string; generation: number; verified: boolean }>({ key: '', generation: 0, verified: false })
  const viewBinding: WorldviewReviewViewV1 = { ...viewIdentity, version: 'worldview-review-view-v1', sessionKey: viewKey,
    status: shapeValid && ownerProof.key === viewKey && ownerProof.generation === lookupGeneration.current && ownerProof.verified ? 'verified' : 'unknown', generation: ownerProof.generation }
  const [compositionState, setCompositionState] = useState<WorldviewEditorCompositionV1 | null>(null)
  const compositionRef = useRef<WorldviewEditorCompositionV1 | null>(null)
  const editorEpoch = useRef<{ viewKey: string; epoch: number } | null>(null)
  if (editorEpoch.current?.viewKey !== viewKey) { compositionRef.current = null; editorEpoch.current = null }
  const liveView = useRef<{ binding: WorldviewReviewViewV1; busy: boolean; hasDraft: boolean; candidate?: PendingMasterCandidate } | null>(null)
  liveView.current = { binding: viewBinding, busy: copilot.busy, hasDraft: !!visibleDraft, candidate }
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    let active = true
    const generation = ++lookupGeneration.current
    if (liveView.current) liveView.current.binding.status = 'unknown'
    setOwnerProof({ key: viewKey, generation, verified: false })
    if (shapeValid) void (async () => {
      const row = await db.agentConversations.get(viewIdentity.conversationId)
      const scope = { projectId: viewIdentity.projectId, worldId: viewIdentity.worldId, workId: viewIdentity.workId }
      const verified = !!row && row.projectId === scope.projectId && row.workId === scope.workId
        && row.purpose === 'master-authoring' && row.status === 'active' && (row.worldGroupId ?? null) === viewIdentity.worldGroupId
        && await assertRecordInScope(scope, 'agentConversations', row, { owner: 'work' })
      if (active && lookupGeneration.current === generation && liveView.current?.binding.sessionKey === viewKey)
        setOwnerProof({ key: viewKey, generation, verified })
    })().catch(() => { if (active && lookupGeneration.current === generation) setOwnerProof({ key: viewKey, generation, verified: false }) })
    return () => { active = false }
  }, [viewKey, shapeValid, viewIdentity.conversationId, viewIdentity.projectId, viewIdentity.worldId, viewIdentity.workId, viewIdentity.worldGroupId])
  const onEditorCompositionStateChange = useCallback((state: WorldviewEditorCompositionV1) => {
    const live = liveView.current
    if (!mounted.current || !live) return
    const accepted = acceptWorldviewEditorCompositionV1(state, live.binding, editorEpoch.current)
    if (!accepted) return
    editorEpoch.current = accepted.editor
    compositionRef.current = accepted.state
    setCompositionState(accepted.state)
  }, [])
  const currentSession = (allowComposition = false, allowDraft = true) => {
    const live = liveView.current, composition = compositionRef.current
    return mounted.current && live?.binding.sessionKey === viewKey && live.binding.status === 'verified' && !!live.candidate && isWorldviewReviewViewV1(live.candidate, live.binding) && !live.busy
      && (allowDraft || !live.hasDraft) && (allowComposition || !composition || editorEpoch.current?.viewKey !== viewKey || !composition.compositionActive && !composition.tailPending)
  }
  const compositionLocked = editorEpoch.current?.viewKey === viewKey && compositionState?.sessionKey === worldviewEditorSessionKeyV1(viewKey, editorEpoch.current.epoch) && (compositionState.compositionActive || compositionState.tailPending)
  const candidateBlocked = copilot.busy || viewBinding.status !== 'verified' || compositionLocked
  return {viewBinding,onEditorCompositionStateChange,currentSession,candidateBlocked}
}

export default function WorldviewAgentControls({
  field,
  project,
  activeGroupId,
  copilot,
  candidate,
  otherPendingWorldviewLabel,
  hasOtherPendingCandidates,
  onRunningChange,
  onAdopted,
  buttonLabel,
  resizableInputs = false,
}: {
  field: WorldviewAgentField
  project: Project
  activeGroupId: number | null
  copilot: ReturnType<typeof useMasterCopilot>
  candidate?: PendingMasterCandidate
  otherPendingWorldviewLabel?: string
  hasOtherPendingCandidates: boolean
  onRunningChange: (running: boolean) => void
  onAdopted: (candidate: PendingMasterCandidate) => Promise<void>
  buttonLabel?: string
  resizableInputs?: boolean
}) {
  const { lang } = useTranslation(), t = worldFieldUiTranslator(lang)
  const longform = useWorldSettingsLayout()
  const [hint, setHint] = useState('')
  const [parameterValues, setParameterValues] = useState<Record<string, unknown>>({})
  const [systemOverride, setSystemOverride] = useState<string | null>(null)
  const [userOverride, setUserOverride] = useState<string | null>(null)
  const [mode, setMode] = useState<FieldGenerationMode>('expand')
  const [length, setLength] = useState<AuthorLengthControlValueV1>(AUTOMATIC_AUTHOR_LENGTH_V1)
  const [receivedContent, setReceivedContent] = useState<WorldviewReceivedContentV2 | null>(null)
  const [receivedError, setReceivedError] = useState<{ cause: unknown } | null>(null)
  const [readingReceived, setReadingReceived] = useState(false)
  const receivedReadOwner = useRef(0)
  const receivedRunId = copilot.receivedWorldviewRun?.field === field ? copilot.receivedWorldviewRun.runId : null
  useEffect(() => {
    receivedReadOwner.current += 1
    setReceivedContent(null); setReceivedError(null); setReadingReceived(false)
    return () => { receivedReadOwner.current += 1 }
  }, [receivedRunId, field, project.id, project.activeWorldId, project.activeWorkId, activeGroupId])
  const readReceived = async () => {
    const owner = ++receivedReadOwner.current
    setReadingReceived(true); setReceivedError(null)
    try {
      const content = await copilot.readReceivedWorldviewContent()
      if (receivedReadOwner.current === owner) setReceivedContent(content)
    } catch (error) {
      if (receivedReadOwner.current === owner) setReceivedError({cause:error})
    } finally {
      if (receivedReadOwner.current === owner) setReadingReceived(false)
    }
  }
  const otherFieldCandidate = copilot.pendingCandidates.find(item => ['world-origin.worldview-field','world-origin.worldview-field.v2'].includes(item.payload.skillId ?? '') && item.payload.worldviewField !== field)
  const pendingFieldLabel = otherFieldCandidate ? masterCandidateLabelV1(lang,otherFieldCandidate.payload) : otherPendingWorldviewLabel ?? ''
  const candidateEventId = candidate?.event.id
  const visibleDraft = copilot.readVisibleCandidateDraft(candidateEventId)
  const editIssue = visibleDraft?.status === 'blocked' && visibleDraft.error
    ? worldviewEditDiagnostic(visibleDraft.error) : undefined
  const failure = editIssue && copilot.errorCause instanceof CandidateDraftSyncErrorV1
    && copilot.errorCause.cause instanceof Error && copilot.errorCause.cause.message === editIssue.message
    ? new CandidateDraftSyncErrorV1(copilot.errorCause.key, editIssue)
    : editIssue && copilot.error === editIssue.message ? editIssue : copilot.errorCause
  const legacyReview = candidate?.payload.skillId === 'world-origin.worldview-field'
  const legacyFence = useLegacyWorldviewReviewFence({field,project,activeGroupId,copilot,candidate:legacyReview?candidate:undefined,hasDraft:!!visibleDraft})
  const candidateBlocked = legacyReview ? legacyFence.candidateBlocked : copilot.busy
  const currentSession = (allowComposition=false,allowDraft=true) => !legacyReview || legacyFence.currentSession(allowComposition,allowDraft)
  const basis = mode === 'expand' ? length.basis ?? 'additional-text' : 'final-text'
  const effectiveLength: AuthorLengthControlValueV1 = { ...length, basis }
  const changeMode = (next: FieldGenerationMode) => {
    setMode(next)
    setLength(current => ({ ...current, basis: next === 'expand' ? 'additional-text' : 'final-text' }))
  }
  let lengthError: { cause: unknown } | null = null
  try { resolveAuthorLengthIntentV1({control:effectiveLength,basis,instruction:hint}) }
  catch (error) { lengthError = {cause:error} }

  const handleGenerate = async () => {
    const locale = getLang()
    onRunningChange(true)
    try {
      const request = formatWorldviewFieldGenerationRequestV2({
        field,
        mode,
        hint,
        locale,
      })
      await copilot.submitTargetedRequest(request, {
        agentId: 'world-origin',
        skillId: 'world-origin.worldview-field.v2',
        targetField: field,
        authorLengthIntent: resolveAuthorLengthIntentV1({control:effectiveLength,basis,instruction:hint,
          explicitParameter:Object.prototype.hasOwnProperty.call(parameterValues,'wordCount') ? parameterValues.wordCount : undefined}),
        instruction: request,
        promptExecution: {
          version: 1,
          moduleKey: 'worldview.dimension',
          ...(Object.keys(parameterValues).length ? { parameterValues } : {}),
          ...(systemOverride === null ? {} : { systemOverride }),
          ...(userOverride === null ? {} : { userOverride }),
        },
      }, locale)
    } finally {
      onRunningChange(false)
    }
  }

  const blocked = copilot.loading
    || copilot.busy
    || copilot.pendingCandidates.length > 0
    || Boolean(lengthError)
    || (project.enableMultiWorld === true && activeGroupId == null)

  const preferences = <>
      <PromptRunPanel
        moduleKey="worldview.dimension"
        parameterValues={parameterValues}
        onParamChange={setParameterValues}
        systemOverride={systemOverride}
        onSystemOverrideChange={setSystemOverride}
        userOverride={userOverride}
        onUserOverrideChange={setUserOverride}
      />

      <AuthorLengthControl value={effectiveLength} onChange={setLength} disabled={copilot.busy}
        basis={basis} allowBasisChoice={mode === 'expand'} plan={copilot.activeTaskLengthPlan}
        noticeKey={authorLengthInstructionNoticeKeyV1(hint,basis)} />
  </>

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <AIFieldModeTabs value={mode} onChange={changeMode} />
        <input
          value={hint}
          onChange={event => setHint(event.target.value)}
          placeholder={t('hint')}
          className="min-w-0 flex-1 basis-40 px-2 py-1.5 bg-bg-base border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
        />
        <button
          type="button"
          onClick={handleGenerate}
          disabled={blocked}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded disabled:opacity-50 shrink-0 bg-accent/10 text-accent hover:bg-accent/20"
        >
          {copilot.busy
            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
            : <Sparkles className="w-3.5 h-3.5" />}
          {buttonLabel ?? t(field==='divineDesign'?'generateFaith':field==='naturalResources'?'generateResourceDetails':'generate')}
        </button>
      </div>

      {import.meta.env.MODE === 'android' && longform ? (
        <details className="an-ai-options" open={lengthError ? true : undefined}>
          <summary>{displayAuthorLength(lang, 'length')} · {({ 'zh-CN': '提示词模板', en: 'Prompt template', fr: 'Modèle de prompt', de: 'Promptvorlage', es: 'Plantilla', it: 'Modello di prompt' })[lang]}</summary>
          {preferences}
        </details>
      ) : preferences}
      {copilot.activeLengthProgress && <AuthorLengthProgress rounds={copilot.activeLengthProgress.rounds}
        count={copilot.activeLengthProgress.words} status={copilot.activeLengthProgress.status} />}

      {lengthError && (
        <MasterFailure cause={lengthError.cause} message={t('lengthInvalid')} className="rounded border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-warning" />
      )}

      {copilot.error && (
        <MasterFailure error={copilot.error} cause={failure} className="rounded border border-error/30 bg-error/5 px-3 py-2 text-xs text-error" />
      )}

      {!copilot.busy && copilot.endableWorldviewRun && !copilot.pendingCandidates.length && <div className="rounded border border-warning/30 bg-warning/5 px-3 py-2 text-xs">
        <p>{t('endUnfinishedNotice',{run:String(copilot.endableWorldviewRun.runId)})}</p>
        <button type="button" onClick={() => { void copilot.endInterruptedWorldviewRun() }} className="mt-1 text-accent">{t('endUnfinished')}</button>
      </div>}
      {receivedRunId != null && !copilot.busy && !copilot.pendingCandidates.length && <div className="rounded border border-border bg-bg-surface px-3 py-2 text-xs">
        <button type="button" disabled={readingReceived} onClick={() => { void readReceived() }} className="text-accent">
          {t(readingReceived ? 'readingReceived' : 'viewReceived')}
        </button>
        <p className="mt-1 text-text-secondary">{t('receivedNotice',{run:String(receivedRunId)})}</p>
        {receivedError && <MasterFailure cause={receivedError.cause} message={t('receivedReadFailed')} className="mt-1 text-error" />}
        {receivedContent && <div>
          {receivedContent.kind === 'prefix' || receivedContent.completion !== 'complete'
            ? <p role="status" className="mt-1 text-warning">{t('partialResponse')}</p>
            : <p className="mt-1 text-text-secondary">{t('invalidResponse')}</p>}
          {receivedContent.text
            ? <pre role="region" aria-label={t('receivedAria')} tabIndex={0} className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-2">{receivedContent.text}</pre>
            : <p className="mt-1 text-text-secondary">{t('noPublicContent')}</p>}
        </div>}
      </div>}
      <CopilotGenerationStatus busy={copilot.busy && !copilot.pendingCandidates.length} onStop={copilot.stop} />

      {hasOtherPendingCandidates && (
        <p className="rounded border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-text-secondary">
          {t('otherPending')}</p>
      )}

      {!candidate && otherPendingWorldviewLabel && (
        <p className="rounded border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-text-secondary">
          {t('otherFieldPending',{label:pendingFieldLabel})}
        </p>
      )}

      {candidate && (
        <section className="border border-accent/30 bg-bg-surface p-4 rounded-lg">
          <div className="mb-2 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-text-primary">{t('pendingHeading',{label:masterCandidateLabelV1(lang,candidate.payload)})}</h3>
              {candidate.payload.worldviewFieldOperation && (
                <p className="mt-0.5 text-[10px] text-text-muted">
                  {t('mode',{mode:t(('mode_'+candidate.payload.worldviewFieldOperation) as 'mode_create'|'mode_expand'|'mode_rewrite'|'mode_polish')})}
                  {candidate.payload.worldviewFieldOutputBudget
                    ? t('outputLimit',{tokens:formatNumber(lang,candidate.payload.worldviewFieldOutputBudget.effectiveMaxTokens)})
                    : ''}
                </p>
              )}
            </div>
            <span className="text-[11px] text-text-muted">
              {candidate.payload.contextEvidence
                ? t('estimatedSources',{tokens:formatNumber(lang,candidate.payload.contextEvidence.estimatedInputTokens)})
                : t('sourceCount',{count:candidate.payload.contextSources.length})}
            </span>
          </div>
          <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope}
            draftState={copilot.readCandidateLocalDraftState?.(candidate.event.id!)} busy={copilot.busy}
            onRetry={() => copilot.flushCandidateDraft(candidate.event.id!)}>
            <WorldviewFieldCandidateReview
              resizableInputs={resizableInputs}
              candidate={candidate}
              busy={copilot.busy || visibleDraft?.status === 'discarding'}
              visibleDraft={visibleDraft}
              viewBinding={legacyReview?legacyFence.viewBinding:undefined}
              onEditorCompositionStateChange={legacyReview?legacyFence.onEditorCompositionStateChange:undefined}
              onCommit={!legacyReview ? () => copilot.flushCandidateDraft(candidate.event.id!) : undefined}
              onUpdate={(content, rawValue) => {
                if (candidateEventId != null && currentSession(true)) void copilot.updateCandidate(candidateEventId, content, { rawValue })
              }}
              onInvalidEdit={(rawValue, error) => {
                if (candidateEventId != null && currentSession(true)) void copilot.updateCandidate(candidateEventId, rawValue, { rawValue, error })
              }}
            />
          </CandidateSaveFeedback>
          {visibleDraft && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              {visibleDraft.error
                ? <MasterFailure error={visibleDraft.error} cause={editIssue} message={editIssue ? undefined : t('candidateEditFailed')} className="text-error" />
                : <p role="status" className="text-text-muted">{t(visibleDraft.status === 'discarding' ? 'readingSaved' : 'savingEdits')}</p>}
              <button type="button" className="text-text-secondary underline disabled:opacity-50"
                disabled={candidateBlocked || visibleDraft.status === 'discarding'}
                onMouseDown={event => { if (event.button === 0) event.preventDefault() }}
                onClick={() => { if (candidateEventId != null && currentSession()) void copilot.discardVisibleCandidateDraft(candidateEventId) }}>
                {t('discardEdits')}</button>
            </div>
          )}
          {candidate.payload.worldviewFieldV2 && <div className="mb-2 text-xs text-text-secondary">
            <p role="status">{t('counted',{count:formatNumber(lang,candidate.payload.worldviewFieldV2.lengthObservation.measuredWords)})}
              {worldFieldSavedExplanationV1(lang,candidate.payload) ?? t(({ready:'outcome_ready','needs-attention':'outcome_needsAttention','author-edited':'outcome_authorEdited'} as const)[candidate.payload.worldviewFieldV2.disposition])}</p>
            <details><summary>{t('storedExplanation')}</summary><pre data-i18n-original-diagnostic="world-field-outcome" className="whitespace-pre-wrap break-words">{candidate.payload.worldviewFieldV2.reason}</pre></details>
          </div>}
          <HarnessEvidencePanel
            contextEvidence={candidate.payload.contextEvidence}
            lifecycle={candidate.lifecycle}
            promptExecutionEvidence={candidate.payload.promptExecutionEvidence}
          />
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              disabled={candidateBlocked}
              onMouseDown={event => { if (event.button === 0) event.preventDefault() }}
              onClick={() => { if (currentSession()) void copilot.rejectCandidate(candidate) }}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-text-muted hover:bg-bg-hover hover:text-text-primary rounded disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('reject')}</button>
            <button
              type="button"
              disabled={candidateBlocked || Boolean(visibleDraft)}
              onMouseDown={event => { if (event.button === 0) event.preventDefault() }}
              onClick={() => { if (currentSession(false, false)) void onAdopted(candidate) }}
              className="flex items-center gap-1 bg-accent px-3 py-1.5 text-xs text-white hover:opacity-90 rounded disabled:opacity-50"
            >
              {copilot.busy
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                : <Check className="h-3.5 w-3.5" />}
              {t('adopt')}</button>
          </div>
        </section>
      )}
    </div>
  )
}
