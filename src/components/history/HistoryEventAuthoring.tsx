import HistoryCandidateDialog from './HistoryCandidateDialog'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { Sparkles, X } from 'lucide-react'
import type { Project, HistoricalTimelineEvent } from '../../lib/types'
import { HISTORY_EVENT_CREATION_FIELDS_V1, allocateHistoryEventDraftIdsV1, assertSelectedHistoryEventsCompleteV1, parseHistoryEventCandidatesV1, type HistoryEventCandidatesV1, type HistoryEventDraftV1, type HistoryEventCreationRequestV1, type HistoryEventEditableFieldV1 } from '../../lib/history/event-creation-contract'
import { parseHistoryEventCreationSnapshotV1 } from '../../lib/history/event-creation-adoption'
import { useMasterCopilot } from '../agent/useMasterCopilot'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import PromptRunPanel from '../shared/PromptRunPanel'
import { CInput, CTextarea } from '../shared/CompositionInput'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { getLang, useTranslation } from '../../i18n'
import { historyEventFieldLabel, historyUITranslator } from '../../i18n/history-ui'
import { formatNumber } from '../../i18n/format'
import type { HistoryUIFailure } from '../../i18n/history-ui-failure'
import { HistoryUIGuardErrorV1 } from '../../lib/history/ui-errors'
import HistoryFailure from './HistoryFailure'

const Context = createContext<((targetId?: number) => void) | null>(null)
export function HistoryEventAIButtonV1() {
  const { lang } = useTranslation(), t = historyUITranslator(lang)
  const open = useContext(Context)
  return open ? <button type="button" onClick={() => open()} className="inline-flex items-center gap-1 text-xs text-accent"><Sparkles className="h-3 w-3"/>{t('generateEventsAI')}</button> : null
}
export function HistoryEventRefineButtonV1({ id, title }: { id: number; title: string }) {
  const { lang } = useTranslation(), t = historyUITranslator(lang)
  const open = useContext(Context)
  return open ? <button type="button" aria-label={t('refineEventAria', { title })} onClick={() => open(id)} className="text-xs text-accent">{t('refineEventAI')}</button> : null
}
export default function HistoryEventAuthoringV1({ project, worldGroupId, hasEvents, events = [], onAdopted, children }: {
  project: Project; worldGroupId: number | null; hasEvents: boolean; events?: HistoricalTimelineEvent[]; onAdopted: () => Promise<unknown>; children: ReactNode
}) {
  const { lang } = useTranslation(), t = historyUITranslator(lang)
  const copilot = useMasterCopilot({ project, worldGroupId, historyAuthoring: true })
  const [open, setOpen] = useState(false), [hint, setHint] = useState(''), [count, setCount] = useState(6), [failure, setFailure] = useState<HistoryUIFailure | null>(null)
  const report = (cause: unknown) => setFailure({ cause, fallback: 'operationFailed' })
  const [mode, setMode] = useState<'from-empty' | 'supplement' | 'bridge' | 'refine'>(hasEvents ? 'supplement' : 'from-empty')
  const [parameterValues, setParameterValues] = useState<Record<string, unknown>>({}), [systemOverride, setSystemOverride] = useState<string | null>(null), [userOverride, setUserOverride] = useState<string | null>(null)
  const [anchorIds, setAnchorIds] = useState<[number, number]>([0, 0])
  const [targetId, setTargetId] = useState(0), [fields, setFields] = useState<HistoryEventEditableFieldV1[]>(['description', 'impact'])
  const effectiveMode = hasEvents && mode === 'from-empty' ? 'supplement' : mode
  const candidate = copilot.pendingCandidates.find(item => ['world-origin.history-events', 'world-origin.history-event-refine'].includes(item.payload.skillId ?? ''))
  let frozenRequest: HistoryEventCreationRequestV1 | undefined, original: Record<string, unknown> | undefined
  let data: HistoryEventCandidatesV1 | null = null, parseFailure: HistoryUIFailure | null = null, ready = false
  if (candidate) {
    try {
      const snapshot = parseHistoryEventCreationSnapshotV1(candidate.payload.baseSnapshot)
      frozenRequest = snapshot.request; original = snapshot.baseline.events.find(row => row.id === snapshot.request.targetId)
      data = parseHistoryEventCandidatesV1(candidate.event.content, snapshot.request)
      try { assertSelectedHistoryEventsCompleteV1(data, snapshot.request); ready = true } catch { /* Author can keep incomplete or unselected drafts. */ }
    } catch (cause) { parseFailure = { cause, fallback: 'candidateParseFailed' } }
  }
  const refiningCandidate = frozenRequest?.mode === 'refine'
  const editable = (field: HistoryEventEditableFieldV1) => !refiningCandidate || frozenRequest!.fields!.includes(field)
  const shown = (row: HistoryEventDraftV1, field: HistoryEventEditableFieldV1) => editable(field) ? row[field] : String(original?.[field] ?? '')
  const guarded = async (action: () => void | Promise<unknown>) => {
    setFailure(null)
    try { await flushPendingEditsV1(); await action() } catch (cause) { report(cause) }
  }
  const update = (change: (current: HistoryEventCandidatesV1) => HistoryEventCandidatesV1) => {
    if (!candidate) return
    try {
      const snapshot = parseHistoryEventCreationSnapshotV1(candidate.payload.baseSnapshot)
      const current = parseHistoryEventCandidatesV1(copilot.readVisibleCandidateDraft(candidate.event.id!)?.rawValue ?? candidate.event.content, snapshot.request)
      void copilot.updateCandidate(candidate.event.id!, JSON.stringify(change(current))).catch(report)
    } catch (cause) { report(cause) }
  }
  const edit = (draftId: string, patch: Partial<HistoryEventDraftV1>) => update(current => ({ ...current, events: current.events.map(row => row.draftId === draftId ? { ...row, ...patch } : row) }))
  const run = async () => {
    setFailure(null)
    try {
      const text = historyUITranslator(getLang())
      const submit = copilot.prepareTargetedRequest(text('requestEventsDraft'), {
    id: `history-events-${crypto.randomUUID()}`, agentId: 'world-origin', skillId: effectiveMode === 'refine' ? 'world-origin.history-event-refine' : 'world-origin.history-events',
    instruction: text('eventInstruction', { guidance: text(effectiveMode === 'refine' ? 'eventRefineGuidance' : hasEvents ? 'eventSupplementGuidance' : 'eventEmptyGuidance'), hint: hint || text('eventDefaultGuidance') }),
    historyEventRequest: { mode: effectiveMode, draftIds: allocateHistoryEventDraftIdsV1(effectiveMode === 'refine' ? 1 : count), ...(effectiveMode === 'bridge' ? { anchorIds } : {}), ...(effectiveMode === 'refine' ? { targetId, fields } : {}) },
    promptExecution: { version: 1, moduleKey: effectiveMode === 'refine' ? 'history.event-refine' : 'history.timeline', parameterValues,
      ...(systemOverride === null ? {} : { systemOverride }), ...(userOverride === null ? {} : { userOverride }) },
  })
      await flushPendingEditsV1()
      await submit()
    } catch (cause) { report(cause) }
  }
  const otherPending = copilot.pendingCandidates.some(item => item !== candidate)
  const shownFailure = failure ?? (copilot.error ? { cause: copilot.errorCause ?? copilot.error, fallback: 'operationFailed' as const } : null) ?? parseFailure
  return <Context.Provider value={requestedId => { void guarded(() => { if (requestedId !== undefined) { if (!events.some(row => row.id === requestedId)) throw new HistoryUIGuardErrorV1('eventOutsideScope'); setMode('refine'); setTargetId(requestedId) } setOpen(true) }) }}>
    {candidate && <div role="status" className="mb-3 flex flex-wrap items-center gap-2 text-xs">{t('pendingEvents')}<button className="text-accent underline" onClick={() => { void guarded(() => setOpen(true)) }}>{t('continueEditing', { label: t(candidate.payload.skillId === 'world-origin.history-event-refine' ? 'refineExistingEvent' : 'eventCandidates') })}</button></div>}
    {failure && !open && <HistoryFailure failure={failure} />}
    {children}
    {open && <HistoryCandidateDialog label={t('eventCandidates')} onClose={() => { void guarded(() => setOpen(false)) }}>
      <div className="mb-3 flex items-center justify-between"><h2>{t('eventCandidates')}</h2><button aria-label={t('closeEventCandidates')} onClick={() => { void guarded(() => setOpen(false)) }}><X className="h-4 w-4"/></button></div>
      <p className="mb-3 text-xs text-text-muted">{t(refiningCandidate ? 'eventRefineHelp' : 'eventCreateHelp')}{' '}{t('eventDateHelp')}</p>
      {shownFailure && <HistoryFailure failure={shownFailure} className="mb-3 text-xs text-error" />}
      {!candidate ? <div className="space-y-3">
        <div className="flex flex-wrap gap-3"><label className="text-xs">{t('methodLabel')} <select aria-label={t('eventMethodAria')} value={effectiveMode} onChange={event => setMode(event.target.value as typeof mode)} className="rounded border border-border bg-bg-base p-1"><option value="from-empty" disabled={hasEvents}>{t('eventModeEmpty')}</option><option value="supplement">{t('eventModeSupplement')}</option><option value="bridge" disabled={events.length < 2}>{t('eventModeBridge')}</option><option value="refine" disabled={!events.length}>{t('eventModeRefine')}</option></select></label>
          <label className="text-xs">{t('maxEventsBatch')} <input aria-label={t('maxEventsBatch')} type="number" disabled={effectiveMode === 'refine'} min={1} max={1000} step={1} value={effectiveMode === 'refine' ? 1 : count} onChange={event => setCount(Number(event.target.value))} className="w-20 rounded border border-border bg-bg-base p-1"/></label></div>
        {effectiveMode === 'bridge' && <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">{([0, 1] as const).map(index => <label key={index} className="block min-w-0 text-xs">{t(index === 0 ? 'bridgeStart' : 'bridgeEnd')}<select aria-label={t(index === 0 ? 'bridgeStartAria' : 'bridgeEndAria')} value={anchorIds[index]} onChange={event => setAnchorIds(previous => index === 0 ? [Number(event.target.value), previous[1]] : [previous[0], Number(event.target.value)])} className="mt-1 block w-full min-w-0 rounded border border-border bg-bg-base p-1"><option value={0}>{t('chooseOption')}</option>{events.filter(row => row.id != null).map(row => <option key={row.id} value={row.id}>{row.date || t('eventDatePending')} · {row.title}</option>)}</select></label>)}</div>}
        {effectiveMode === 'refine' && <div className="space-y-2 text-xs"><label className="block min-w-0">{t('originalEvent')}<select aria-label={t('refineOriginalEventAria')} value={targetId} onChange={event => setTargetId(Number(event.target.value))} className="mt-1 block w-full min-w-0 rounded border border-border bg-bg-base p-1"><option value={0}>{t('chooseOption')}</option>{events.map(row => <option key={row.id} value={row.id}>{row.date || t('eventDatePending')} · {row.title}</option>)}</select></label><div className="flex flex-wrap gap-3">{HISTORY_EVENT_CREATION_FIELDS_V1.map(field => <label key={field}><input type="checkbox" aria-label={t('refineFieldAria', { label: historyEventFieldLabel(lang, field) })} checked={fields.includes(field as HistoryEventEditableFieldV1)} onChange={event => setFields(previous => event.target.checked ? [...previous,field as HistoryEventEditableFieldV1] : previous.filter(item => item !== field))}/>{historyEventFieldLabel(lang, field)}</label>)}</div><p className="text-text-muted">{t('eventSelectedFieldsHelp')}</p></div>}
        <label className="block text-xs">{t('extraRequirements')}<CTextarea value={hint} onChange={event => setHint(event.target.value)} rows={3} className="mt-1 w-full"/></label>
        <PromptRunPanel moduleKey={effectiveMode === 'refine' ? 'history.event-refine' : 'history.timeline'} parameterValues={parameterValues} onParamChange={setParameterValues} systemOverride={systemOverride} onSystemOverrideChange={setSystemOverride} userOverride={userOverride} onUserOverrideChange={setUserOverride}/>
        {otherPending && <p className="text-xs text-text-muted">{t('otherCandidatesFirst')}</p>}
        <div className="flex justify-end gap-3">{copilot.busy && <button onClick={copilot.stop} className="text-xs">{t('stopGeneration')}</button>}{copilot.recoveryAvailable && <button disabled={copilot.busy} onClick={() => { void guarded(copilot.resume) }} className="text-xs text-accent">{t('resumeGeneration')}</button>}
          <button disabled={copilot.busy || copilot.loading || otherPending || effectiveMode === 'refine' && (!fields.length || !events.some(row => row.id === targetId)) || effectiveMode === 'bridge' && (!anchorIds[0] || !anchorIds[1] || anchorIds[0] === anchorIds[1])} onClick={() => { void run() }} className="rounded bg-accent px-4 py-2 text-sm text-white disabled:opacity-40">{t(copilot.busy ? 'generating' : 'generateEventCandidates')}</button></div>
      </div> : <>
        <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope} draftState={copilot.readCandidateLocalDraftState?.(candidate.event.id!)} busy={copilot.busy} onRetry={() => copilot.flushCandidateDraft(candidate.event.id!)}>
          {data ? <div className="space-y-3">{data.events.map((row, index) => <fieldset key={row.draftId} disabled={copilot.busy} className="rounded border border-border p-3">
            <label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" aria-label={t(refiningCandidate ? 'selectRefinedEventAria' : 'selectNewEventAria', { title: shown(row, 'title') || t('unnamed') })} checked={!!data!.selectedIds?.includes(row.draftId)} onChange={event => { const checked = event.target.checked; update(current => ({ ...current, selectedIds: checked ? [...current.selectedIds ?? [], row.draftId] : (current.selectedIds ?? []).filter(id => id !== row.draftId) })) }}/>{shown(row, 'title') || t('unnamedEvent')}</label>
            <div className="grid gap-2 md:grid-cols-3"><label className="text-xs">{t('eventNameLabel')}<CInput aria-label={t('eventNameAria', { index: formatNumber(lang, index + 1) })} value={shown(row, 'title')} disabled={!editable('title')} onChange={event => edit(row.draftId, { title: event.target.value })} className="mt-1 w-full"/></label><label className="text-xs">{t('eventField_era')}<CInput aria-label={t('eventEraAria', { index: formatNumber(lang, index + 1) })} value={shown(row, 'era')} disabled={!editable('era')} onChange={event => edit(row.draftId, { era: event.target.value })} className="mt-1 w-full"/></label><label className="text-xs">{t('eventTimeLabel')}<CInput aria-label={t('eventTimeAria', { index: formatNumber(lang, index + 1) })} value={shown(row, 'date')} disabled={!editable('date')} onChange={event => edit(row.draftId, { date: event.target.value })} className="mt-1 w-full"/></label></div>
            <label className="mt-2 block text-xs">{t('eventProcessLabel')}<CTextarea aria-label={t('eventProcessAria', { index: formatNumber(lang, index + 1) })} value={shown(row, 'description')} disabled={!editable('description')} onChange={event => edit(row.draftId, { description: event.target.value })} rows={4} className="mt-1 w-full"/></label>
            <label className="mt-2 block text-xs">{t('eventField_impact')}<CTextarea aria-label={t('eventImpactAria', { index: formatNumber(lang, index + 1) })} value={shown(row, 'impact')} disabled={!editable('impact')} onChange={event => edit(row.draftId, { impact: event.target.value })} rows={2} className="mt-1 w-full"/></label>
          </fieldset>)}</div> : <CTextarea aria-label={t('eventRawCandidate')} value={candidate.event.content} onChange={event => { void copilot.updateCandidate(candidate.event.id!, event.target.value).catch(report) }} rows={10} className="w-full"/>}
        </CandidateSaveFeedback>
        <div className="mt-4 flex justify-end gap-3"><button disabled={copilot.busy} onClick={() => { void guarded(() => copilot.rejectCandidate(candidate)) }} className="text-xs">{t('rejectCandidateBatch')}</button><button disabled={copilot.busy || !ready} onClick={() => { void guarded(async () => { if (await copilot.adoptCandidate(candidate)) { await onAdopted(); setOpen(false) } }) }} className="rounded bg-accent px-4 py-2 text-sm text-white disabled:opacity-40">{refiningCandidate ? t('adoptEventRefinements') : t('addSelectedEvents', { count: formatNumber(lang, data?.selectedIds?.length ?? 0) })}</button></div>
      </>}
    </HistoryCandidateDialog>}
  </Context.Provider>
}
