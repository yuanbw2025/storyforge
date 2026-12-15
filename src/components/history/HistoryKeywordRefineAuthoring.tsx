import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Project } from '../../lib/types'
import { HISTORY_KEYWORD_CONTENT_FIELDS_V1, type HistoryKeywordContentFieldV1 } from '../../lib/history/keyword-content'
import { parseHistoryKeywordRefineCandidateV1, parseHistoryKeywordRefineSnapshotV1, type HistoryKeywordRefineCandidateV1, type HistoryKeywordRefineRequestV1 } from '../../lib/history/keyword-refine'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useMasterCopilot } from '../agent/useMasterCopilot'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import PromptRunPanel from '../shared/PromptRunPanel'
import { CTextarea } from '../shared/CompositionInput'
import HistoryCandidateDialog from './HistoryCandidateDialog'
import WorldviewTextDiff from '../worldview/WorldviewTextDiff'
import { getLang, useTranslation } from '../../i18n'
import { historyContentFieldLabel, historyUITranslator } from '../../i18n/history-ui'
import type { HistoryUIFailure } from '../../i18n/history-ui-failure'
import HistoryFailure from './HistoryFailure'

const Context = createContext<((id: number) => void) | null>(null)
export function HistoryKeywordRefineButtonV1({ id, title }: { id: number; title: string }) {
  const { lang } = useTranslation(), t = historyUITranslator(lang)
  const open = useContext(Context)
  return open ? <button type="button" className="text-xs text-accent" aria-label={t('refineKeywordAria', { title })} onClick={() => open(id)}>{t('refineKeywordAI')}</button> : null
}
export default function HistoryKeywordRefineAuthoring({ project, worldGroupId, onAdopted, children }: {
  project: Project; worldGroupId: number | null; onAdopted: () => Promise<unknown>; children: ReactNode
}) {
  const { lang } = useTranslation(), t = historyUITranslator(lang)
  const copilot = useMasterCopilot({ project, worldGroupId, historyAuthoring: true })
  const [id, setId] = useState<number | null>(null), [fields, setFields] = useState<HistoryKeywordContentFieldV1[]>(['description'])
  const [mode, setMode] = useState<HistoryKeywordRefineRequestV1['mode']>('expand'), [hint, setHint] = useState(''), [failure, setFailure] = useState<HistoryUIFailure | null>(null)
  const report = (cause: unknown) => setFailure({ cause, fallback: 'operationFailed' })
  const [parameterValues, setParameterValues] = useState<Record<string, unknown>>({}), [systemOverride, setSystemOverride] = useState<string | null>(null), [userOverride, setUserOverride] = useState<string | null>(null)
  const pending = copilot.pendingCandidates.filter(row => row.payload.skillId === 'world-origin.history-keyword-refine')
  const candidate = pending.find(row => row.payload.historyKeywordRefineRequest?.keywordId === id)
  let snapshot: ReturnType<typeof parseHistoryKeywordRefineSnapshotV1> | null = null, data: HistoryKeywordRefineCandidateV1 | null = null, parseFailure: HistoryUIFailure | null = null
  if (candidate) try {
    snapshot = parseHistoryKeywordRefineSnapshotV1(candidate.payload.baseSnapshot)
    data = parseHistoryKeywordRefineCandidateV1(candidate.event.content, snapshot.request)
  } catch (cause) { parseFailure = { cause, fallback: 'candidateParseFailed' } }
  const guarded = async (action: () => void | Promise<unknown>) => {
    setFailure(null)
    try { await flushPendingEditsV1(); await action() } catch (cause) { report(cause) }
  }
  const open = (id: number) => { void guarded(() => { setId(id); setFields(['description']); setParameterValues({}); setSystemOverride(null); setUserOverride(null); setHint('') }) }
  const edit = (change: (data: HistoryKeywordRefineCandidateV1) => HistoryKeywordRefineCandidateV1) => {
    if (!candidate || !snapshot) return
    try {
      const current = parseHistoryKeywordRefineCandidateV1(copilot.readVisibleCandidateDraft(candidate.event.id!)?.rawValue ?? candidate.event.content, snapshot.request)
      void copilot.updateCandidate(candidate.event.id!, JSON.stringify(change(current))).catch(report)
    } catch (cause) { report(cause) }
  }
  const blocked = copilot.busy || copilot.loading, otherPending = copilot.pendingCandidates.some(row => row !== candidate)
  const generate = async () => {
    if (id === null) return
    setFailure(null)
    try {
      const text = historyUITranslator(getLang())
      const submit = copilot.prepareTargetedRequest(text('requestKeywordRefine'), {
            id: `history-keyword-refine-${crypto.randomUUID()}`, agentId: 'world-origin', skillId: 'world-origin.history-keyword-refine', instruction: hint || text('keywordRefineDefault'),
            historyKeywordRefineRequest: { keywordId: id, fields, mode }, promptExecution: { version: 1, moduleKey: 'history.keyword-refine', parameterValues, ...(systemOverride === null ? {} : { systemOverride }), ...(userOverride === null ? {} : { userOverride }) },
          })
      await flushPendingEditsV1()
      await submit()
    } catch (cause) { report(cause) }
  }
  const shownFailure = failure ?? (copilot.error ? { cause: copilot.errorCause ?? copilot.error, fallback: 'operationFailed' as const } : null) ?? parseFailure
  return <Context.Provider value={open}>
    {!!pending.length && <div role="status" className="mb-3 flex flex-wrap gap-2 text-xs">{t('pendingKeywords')}{pending.map(row => <button key={row.event.id} className="text-accent underline" onClick={() => open(row.payload.historyKeywordRefineRequest!.keywordId)}>{t('continueEditing', { label: t('refineExistingKeyword') })}</button>)}</div>}
    {shownFailure && id === null && <HistoryFailure failure={shownFailure} />}
    {children}
    {id !== null && <HistoryCandidateDialog label={t('refineKeywordDialog')} onClose={() => { void guarded(() => setId(null)) }}>
      <div className="mb-3 flex justify-between gap-3"><h3 className="text-sm font-semibold">{t('keywordFieldDraftHeading', { keyword: snapshot?.baseline.keyword ?? t('originalKeyword') })}</h3><button type="button" aria-label={t('closeKeywordRefine')} onClick={() => { void guarded(() => setId(null)) }}>{t('closeDialog')}</button></div>
      {shownFailure && <HistoryFailure failure={shownFailure} className="mb-2 text-xs text-error" />}
      {!candidate ? <>
        <fieldset disabled={blocked} className="space-y-3 text-xs">
          <div className="flex flex-wrap gap-3">{Object.keys(HISTORY_KEYWORD_CONTENT_FIELDS_V1).map(key => key as HistoryKeywordContentFieldV1).map(field => <label key={field}><input type="checkbox" aria-label={t('refineFieldAria', { label: historyContentFieldLabel(lang, field) })} checked={fields.includes(field as HistoryKeywordContentFieldV1)} onChange={event => setFields(current => event.target.checked ? [...current, field as HistoryKeywordContentFieldV1] : current.filter(value => value !== field))}/>{historyContentFieldLabel(lang, field)}</label>)}</div>
          <label>{t('methodLabel')}<select aria-label={t('keywordRefineMode')} value={mode} onChange={event => setMode(event.target.value as HistoryKeywordRefineRequestV1['mode'])}><option value="expand">{t('mode_expand')}</option><option value="rewrite">{t('mode_rewrite')}</option><option value="polish">{t('mode_polish')}</option></select></label>
          <CTextarea aria-label={t('keywordRefineHint')} value={hint} onChange={event => setHint(event.target.value)} rows={2} className="w-full" placeholder={t('extraRequirements')}/>
        </fieldset>
        <PromptRunPanel moduleKey="history.keyword-refine" parameterValues={parameterValues} onParamChange={setParameterValues} systemOverride={systemOverride} onSystemOverrideChange={setSystemOverride} userOverride={userOverride} onUserOverrideChange={setUserOverride}/>
        {otherPending && <p className="mt-2 text-xs text-text-muted">{t('otherCandidatesFirst')}</p>}
        <div className="mt-3 flex justify-end gap-3">{copilot.busy && <button onClick={copilot.stop}>{t('stopGeneration')}</button>}{copilot.recoveryAvailable && <button disabled={copilot.busy} onClick={() => { void guarded(copilot.resume) }}>{t('resumeGeneration')}</button>}
          <button disabled={blocked || otherPending || !fields.length} className="rounded bg-accent px-4 py-2 text-sm text-white disabled:opacity-40" onClick={() => { void generate() }}>{t('generateFieldCandidates')}</button>
        </div>
      </> : data && snapshot ? <>
        <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope} draftState={copilot.readCandidateLocalDraftState?.(candidate.event.id!)} busy={copilot.busy} onRetry={() => copilot.flushCandidateDraft(candidate.event.id!)}>
          {Object.keys(data.values).map(key => {
            const field = key as HistoryKeywordContentFieldV1, label = historyContentFieldLabel(lang, field)
            return <fieldset key={field} disabled={copilot.busy} className="mb-4 text-xs">
              <label><input type="checkbox" aria-label={t('adoptKeywordField', { label })} checked={!!data!.selectedFields?.includes(field)} onChange={event => { const selected = event.target.checked; edit(current => ({ ...current, selectedFields: selected ? [...current.selectedFields ?? [], field] : (current.selectedFields ?? []).filter(value => value !== field) })) }}/>{t('fieldPending', { label })}</label>
              <CTextarea aria-label={t('keywordFieldCandidate', { label })} value={data!.values[field] ?? ''} rows={5} className="mt-2 w-full" onChange={event => { const value = event.target.value; edit(current => ({ ...current, values: { ...current.values, [field]: value } })) }}/>
              <details className="mt-2"><summary>{t('compareChanges')}</summary><WorldviewTextDiff left={snapshot!.baseline[field] ?? ''} right={data!.values[field] ?? ''} identityKey={`history-keyword:${candidate.event.id}:${field}`} baselineHash={snapshot!.baselineHash} rightRevision={candidate.event.createdAt} sourceKind="field-value"
                comparison={{ scope: candidate.payload.workspaceScope, eventId: candidate.event.id, kind: 'history-keyword', label }}/></details>
            </fieldset>
          })}
        </CandidateSaveFeedback>
        <div className="flex justify-end gap-3"><button disabled={copilot.busy} onClick={() => { void guarded(() => copilot.rejectCandidate(candidate)) }}>{t('rejectCandidate')}</button><button disabled={copilot.busy || !data.selectedFields?.length} className="rounded bg-accent px-4 py-2 text-sm text-white disabled:opacity-40" onClick={() => { void guarded(async () => { if (await copilot.adoptCandidate(candidate)) { await onAdopted(); setId(null) } }) }}>{t('adoptKeywordFields')}</button></div>
      </> : <p className="text-xs">{t('invalidKeywordCandidateHelp')}</p>}
    </HistoryCandidateDialog>}
  </Context.Provider>
}
