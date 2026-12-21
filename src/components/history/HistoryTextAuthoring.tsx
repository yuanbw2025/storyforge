import HistoryCandidateDialog from './HistoryCandidateDialog'
import PromptRunPanel from '../shared/PromptRunPanel'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { Sparkles, X } from 'lucide-react'
import type { Project } from '../../lib/types'
import { historyTextLabelsV1, historyTextPromptModuleV1, parseHistoryTextCandidateV1, parseHistoryJointTextCandidateV1, parseHistoryTextSnapshotV1, type HistoryJointTextCandidateV1, type HistoryTextFieldV1, type HistoryTextRequestV1 } from '../../lib/agent/history-text-copilot'
import { useMasterCopilot } from '../agent/useMasterCopilot'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import WorldviewTextDiff from '../worldview/WorldviewTextDiff'
import { CTextarea } from '../shared/CompositionInput'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { getLang, useTranslation } from '../../i18n'
import { historyTextLabel, historyUITranslator } from '../../i18n/history-ui'
import type { HistoryUIFailure } from '../../i18n/history-ui-failure'
import HistoryFailure from './HistoryFailure'

const Context = createContext<((field: HistoryTextRequestV1['field']) => void) | null>(null)
export function HistoryTextAIButton({ field }: { field: HistoryTextFieldV1 }) {
  const { lang } = useTranslation(), t = historyUITranslator(lang)
  const open = useContext(Context)
  return open ? <button type="button" className="ml-2 inline-flex items-center gap-1 text-xs font-normal text-accent" aria-label={t('aiField', { label: historyTextLabel(lang, field) })} onClick={() => open(field)}><Sparkles className="h-3 w-3"/>{t('aiBadge')}</button> : null
}
/** Reuses the same author-confirmed history flow for World and longform Work. */
export default function HistoryTextAuthoring({ project, worldGroupId, onAdopted, children }: { project: Project; worldGroupId: number | null; onAdopted: () => Promise<unknown>; children: ReactNode }) {
  const { lang } = useTranslation(), t = historyUITranslator(lang)
  const copilot = useMasterCopilot({ project, worldGroupId, historyAuthoring: true })
  const [field, setField] = useState<HistoryTextRequestV1['field'] | null>(null), [hint, setHint] = useState(''), [mode, setMode] = useState<HistoryTextRequestV1['mode']>('expand'), [failure, setFailure] = useState<HistoryUIFailure | null>(null)
  const report = (cause: unknown) => setFailure({ cause, fallback: 'operationFailed' })
  const [parameterValues, setParameterValues] = useState<Record<string, unknown>>({}), [systemOverride, setSystemOverride] = useState<string | null>(null), [userOverride, setUserOverride] = useState<string | null>(null)
  const pending = copilot.pendingCandidates.filter(item => item.payload.skillId === 'world-origin.history-text')
  const candidate = pending.find(item => item.payload.historyTextRequest?.field === field)
  let parsed: { snapshot: ReturnType<typeof parseHistoryTextSnapshotV1>; value: string } | null = null
  let snapshot: ReturnType<typeof parseHistoryTextSnapshotV1> | null = null, parseFailure: HistoryUIFailure | null = null
  let joint: HistoryJointTextCandidateV1 | null = null
  if (candidate) {
    try { snapshot = parseHistoryTextSnapshotV1(candidate.payload.baseSnapshot); if (field === 'joint') joint = parseHistoryJointTextCandidateV1(candidate.event.content); else parsed = { snapshot, value: parseHistoryTextCandidateV1(candidate.event.content).value } }
    catch (cause) { parseFailure = { cause, fallback: 'candidateParseFailed' } }
  }
  const editJoint = (change: (current: HistoryJointTextCandidateV1) => HistoryJointTextCandidateV1) => {
    if (!candidate) return
    try { const current = parseHistoryJointTextCandidateV1(copilot.readVisibleCandidateDraft(candidate.event.id!)?.rawValue ?? candidate.event.content); void copilot.updateCandidate(candidate.event.id!, JSON.stringify(change(current))).catch(report) } catch (cause) { report(cause) }
  }
  const moduleKey = historyTextPromptModuleV1(field ?? 'overview')
  const guarded = async (action: () => void | Promise<unknown>) => {
    setFailure(null)
    try { await flushPendingEditsV1(); await action() } catch (cause) { report(cause) }
  }
  const open = (next: HistoryTextRequestV1['field']) => { void guarded(() => { setField(next); setHint(''); setParameterValues({}); setSystemOverride(null); setUserOverride(null) }) }
  const otherPending = copilot.pendingCandidates.some(item => item !== candidate)
  const generate = async () => {
    if (!field) return
    setFailure(null)
    try {
      const locale = getLang(), text = historyUITranslator(locale), label = historyTextLabel(locale, field)
      const submit = copilot.prepareTargetedRequest(text('requestTextDraft', { label, hint }), { id: `history-${crypto.randomUUID()}`, agentId: 'world-origin', skillId: 'world-origin.history-text', instruction: text('instructionTextDraft', { label, hint: hint || text('textDefaultGuidance') }), historyTextRequest: { field, mode }, promptExecution: { version: 1, moduleKey, parameterValues, ...(systemOverride === null ? {} : { systemOverride }), ...(userOverride === null ? {} : { userOverride }) } })
      await flushPendingEditsV1()
      await submit()
    } catch (cause) { report(cause) }
  }
  const shownFailure = failure ?? (copilot.error ? { cause: copilot.errorCause ?? copilot.error, fallback: 'operationFailed' as const } : null) ?? parseFailure
  return <Context.Provider value={open}>
    {!!pending.length && <div role="status" className="mb-3 flex flex-wrap items-center gap-2 text-xs">{t('pendingHistoryCandidates')}{pending.map(item => <button key={item.event.id} className="text-accent underline" onClick={() => item.payload.historyTextRequest && open(item.payload.historyTextRequest.field)}>{t('continueEditing', { label: item.payload.historyTextRequest ? historyTextLabel(lang, item.payload.historyTextRequest.field) : t('historyCandidate') })}</button>)}</div>}
    {failure && !field && <HistoryFailure failure={failure} />}
    <details className="mb-3 text-xs"><summary>{t('moreHistoryDrafting')}</summary><button className="mt-2 text-accent" onClick={() => open('joint')}>{t('openJointDraft')}</button></details>
    {children}
    {field && <HistoryCandidateDialog label={t('historyAIDialog', { label: historyTextLabel(lang, field) })} onClose={() => { void guarded(() => setField(null)) }}>
      <div className="mb-3 flex items-center justify-between"><h2>{t('candidateHeading', { label: historyTextLabel(lang, field) })}</h2><button aria-label={t('closeHistoryCandidate')} onClick={() => { void guarded(() => setField(null)) }}><X className="h-4 w-4"/></button></div>
      <p className="mb-3 text-xs text-text-muted">{t(field === 'joint' ? 'jointDraftHelp' : 'singleDraftHelp')}{' '}{t('calendarConversionHelp')}</p>
      {shownFailure && <HistoryFailure failure={shownFailure} className="mb-3 text-xs text-error" />}
      {!candidate ? <>
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={t('generationMode')}>{(['expand', 'rewrite', 'polish'] as const).map(key => <button key={key} aria-pressed={key === mode} className={`rounded px-3 py-1 text-xs ${key === mode ? 'bg-accent text-white' : 'bg-bg-base'}`} onClick={() => setMode(key)}>{t(`mode_${key}`)}</button>)}</div>
        <label className="text-xs">{t('extraRequirements')}<CTextarea value={hint} onChange={event => setHint(event.target.value)} rows={3} className="mt-1 w-full"/></label>
        <PromptRunPanel key={field} moduleKey={moduleKey} parameterValues={parameterValues} onParamChange={setParameterValues}
          systemOverride={systemOverride} onSystemOverrideChange={setSystemOverride} userOverride={userOverride} onUserOverrideChange={setUserOverride}/>
        {otherPending && <p className="mt-2 text-xs text-text-muted">{t('otherCandidatesFirst')}</p>}
        <div className="mt-4 flex justify-end gap-3">{copilot.busy && <button className="text-xs" onClick={copilot.stop}>{t('stopGeneration')}</button>}{copilot.recoveryAvailable && <button disabled={copilot.busy} className="text-xs text-accent" onClick={() => { void guarded(copilot.resume) }}>{t('resumeGeneration')}</button>}
          <button disabled={copilot.loading || copilot.busy || otherPending} className="rounded bg-accent px-4 py-2 text-sm text-white disabled:opacity-40" onClick={() => { void generate() }}>{t(copilot.busy ? 'generating' : 'generateCandidate')}</button></div>
      </> : <>
        <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope} draftState={copilot.readCandidateLocalDraftState?.(candidate.event.id!)} busy={copilot.busy} onRetry={() => copilot.flushCandidateDraft(candidate.event.id!)}>
          {joint ? <div className="space-y-4">{(['overview', 'eraSystem'] as const).map(target => <fieldset key={target} disabled={copilot.busy}>
            <label className="text-xs"><input type="checkbox" aria-label={t('adoptJointField', { label: historyTextLabel(lang, target) })} checked={!!joint.selectedFields?.includes(target)} onChange={event => { const checked = event.target.checked; editJoint(current => ({ ...current, selectedFields: checked ? [...current.selectedFields ?? [], target] : (current.selectedFields ?? []).filter(field => field !== target) })) }}/>{t('fieldPending', { label: historyTextLabel(lang, target) })}</label>
            <CTextarea aria-label={t('jointFieldCandidate', { label: historyTextLabel(lang, target) })} value={joint.values[target]} rows={6} className="mt-1 w-full" onChange={event => { const text = event.target.value; editJoint(current => ({ ...current, values: { ...current.values, [target]: text } })) }}/>
            <details className="mt-2 text-xs"><summary>{t('compareChanges')}</summary><WorldviewTextDiff left={snapshot!.baseline[target]} right={joint.values[target]} identityKey={`history:${candidate.event.id}:${target}`} baselineHash={snapshot!.baselineHash} rightRevision={candidate.event.createdAt} sourceKind="field-value"
              comparison={{ scope: candidate.payload.workspaceScope, eventId: candidate.event.id, kind: 'history-text', label: historyTextLabelsV1(lang)[target] }}/></details>
          </fieldset>)}</div> : <>
          <CTextarea aria-label={t(parsed ? 'historyFieldCandidate' : 'historyRawCandidate')} value={parsed ? parsed.value : candidate.event.content} disabled={copilot.busy} rows={8} className="w-full" onChange={event => { const raw = parsed ? JSON.stringify({ version: 1, value: event.target.value }) : event.target.value; void copilot.updateCandidate(candidate.event.id!, raw).catch(report) }}/>
          </>}
        </CandidateSaveFeedback>
        {field !== 'joint' && parsed && <details className="mt-3 text-xs"><summary>{t('compareChanges')}</summary><WorldviewTextDiff left={parsed.snapshot.baseline[field]} right={parsed.value} identityKey={`history:${candidate.event.id}:${field}`} baselineHash={parsed.snapshot.baselineHash} rightRevision={candidate.event.createdAt} sourceKind="field-value"
          comparison={{ scope: candidate.payload.workspaceScope, eventId: candidate.event.id, kind: 'history-text', label: historyTextLabelsV1(lang)[field] }}/></details>}
        <div className="mt-4 flex justify-end gap-3"><button disabled={copilot.busy} className="text-xs" onClick={() => { void guarded(() => copilot.rejectCandidate(candidate)) }}>{t('rejectCandidate')}</button><button disabled={copilot.busy || (field === 'joint' ? !joint?.selectedFields?.length : !parsed)} className="rounded bg-accent px-4 py-2 text-sm text-white disabled:opacity-40" onClick={() => { void guarded(async () => { if (await copilot.adoptCandidate(candidate)) { await onAdopted(); setField(null) } }) }}>{t('confirmAdopt')}</button></div>
      </>}
    </HistoryCandidateDialog>}
  </Context.Provider>
}
