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

const Context = createContext<((id: number) => void) | null>(null)
export function HistoryKeywordRefineButtonV1({ id, title }: { id: number; title: string }) {
  const open = useContext(Context)
  return open ? <button type="button" className="text-xs text-accent" aria-label={`AI 完善关键词：${title}`} onClick={() => open(id)}>AI 完善所选字段</button> : null
}
export default function HistoryKeywordRefineAuthoring({ project, worldGroupId, onAdopted, children }: {
  project: Project; worldGroupId: number | null; onAdopted: () => Promise<unknown>; children: ReactNode
}) {
  const copilot = useMasterCopilot({ project, worldGroupId, historyAuthoring: true })
  const [id, setId] = useState<number | null>(null), [fields, setFields] = useState<HistoryKeywordContentFieldV1[]>(['description'])
  const [mode, setMode] = useState<HistoryKeywordRefineRequestV1['mode']>('expand'), [hint, setHint] = useState(''), [error, setError] = useState('')
  const [parameterValues, setParameterValues] = useState<Record<string, unknown>>({}), [systemOverride, setSystemOverride] = useState<string | null>(null), [userOverride, setUserOverride] = useState<string | null>(null)
  const pending = copilot.pendingCandidates.filter(row => row.payload.skillId === 'world-origin.history-keyword-refine')
  const candidate = pending.find(row => row.payload.historyKeywordRefineRequest?.keywordId === id)
  let snapshot: ReturnType<typeof parseHistoryKeywordRefineSnapshotV1> | null = null, data: HistoryKeywordRefineCandidateV1 | null = null, parseError = ''
  if (candidate) try {
    snapshot = parseHistoryKeywordRefineSnapshotV1(candidate.payload.baseSnapshot)
    data = parseHistoryKeywordRefineCandidateV1(candidate.event.content, snapshot.request)
  } catch (cause) { parseError = String(cause) }
  const guarded = async (action: () => void | Promise<unknown>) => {
    setError('')
    try { await flushPendingEditsV1(); await action() } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)) }
  }
  const open = (id: number) => { void guarded(() => { setId(id); setFields(['description']); setParameterValues({}); setSystemOverride(null); setUserOverride(null); setHint('') }) }
  const edit = (change: (data: HistoryKeywordRefineCandidateV1) => HistoryKeywordRefineCandidateV1) => {
    if (!candidate || !snapshot) return
    try {
      const current = parseHistoryKeywordRefineCandidateV1(copilot.readVisibleCandidateDraft(candidate.event.id!)?.rawValue ?? candidate.event.content, snapshot.request)
      void copilot.updateCandidate(candidate.event.id!, JSON.stringify(change(current))).catch(cause => setError(String(cause)))
    } catch (cause) { setError(String(cause)) }
  }
  const blocked = copilot.busy || copilot.loading, otherPending = copilot.pendingCandidates.some(row => row !== candidate)
  const generate = async () => {
    if (id === null) return
    setError('')
    try {
      const submit = copilot.prepareTargetedRequest('完善原历史关键词所选字段，等待作者确认。', {
            id: `history-keyword-refine-${crypto.randomUUID()}`, agentId: 'world-origin', skillId: 'world-origin.history-keyword-refine', instruction: hint || '保留已确认约束，只完善本次原条目的所选字段。',
            historyKeywordRefineRequest: { keywordId: id, fields, mode }, promptExecution: { version: 1, moduleKey: 'history.keyword-refine', parameterValues, ...(systemOverride === null ? {} : { systemOverride }), ...(userOverride === null ? {} : { userOverride }) },
          })
      await flushPendingEditsV1()
      await submit()
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)) }
  }
  return <Context.Provider value={open}>
    {!!pending.length && <div role="status" className="mb-3 flex flex-wrap gap-2 text-xs">正式关键词有待确认候选。{pending.map(row => <button key={row.event.id} className="text-accent underline" onClick={() => open(row.payload.historyKeywordRefineRequest!.keywordId)}>继续编辑：{row.payload.label}</button>)}</div>}
    {(error || copilot.error) && id === null && <p role="alert" className="text-xs text-error">{error || copilot.error}</p>}
    {children}
    {id !== null && <HistoryCandidateDialog label="完善历史关键词" onClose={() => { void guarded(() => setId(null)) }}>
      <div className="mb-3 flex justify-between gap-3"><h3 className="text-sm font-semibold">{snapshot?.baseline.keyword ?? '原历史关键词'} · 按字段生成候选</h3><button type="button" aria-label="关闭关键词完善候选" onClick={() => { void guarded(() => setId(null)) }}>关闭</button></div>
      {(error || copilot.error || parseError) && <p role="alert" className="mb-2 text-xs text-error">{error || copilot.error || parseError}</p>}
      {!candidate ? <>
        <fieldset disabled={blocked} className="space-y-3 text-xs">
          <div className="flex flex-wrap gap-3">{Object.entries(HISTORY_KEYWORD_CONTENT_FIELDS_V1).map(([field, label]) => <label key={field}><input type="checkbox" aria-label={`完善字段：${label}`} checked={fields.includes(field as HistoryKeywordContentFieldV1)} onChange={event => setFields(current => event.target.checked ? [...current, field as HistoryKeywordContentFieldV1] : current.filter(value => value !== field))}/>{label}</label>)}</div>
          <label>生成方式<select aria-label="关键词完善方式" value={mode} onChange={event => setMode(event.target.value as HistoryKeywordRefineRequestV1['mode'])}><option value="expand">扩写</option><option value="rewrite">重写</option><option value="polish">润色</option></select></label>
          <CTextarea aria-label="关键词完善补充要求" value={hint} onChange={event => setHint(event.target.value)} rows={2} className="w-full" placeholder="补充要求（可选）"/>
        </fieldset>
        <PromptRunPanel moduleKey="history.keyword-refine" parameterValues={parameterValues} onParamChange={setParameterValues} systemOverride={systemOverride} onSystemOverrideChange={setSystemOverride} userOverride={userOverride} onUserOverrideChange={setUserOverride}/>
        {otherPending && <p className="mt-2 text-xs text-text-muted">还有其他待确认候选，请先处理后再生成。</p>}
        <div className="mt-3 flex justify-end gap-3">{copilot.busy && <button onClick={copilot.stop}>停止生成</button>}{copilot.recoveryAvailable && <button disabled={copilot.busy} onClick={() => { void guarded(copilot.resume) }}>恢复原生成</button>}
          <button disabled={blocked || otherPending || !fields.length} className="rounded bg-accent px-4 py-2 text-sm text-white disabled:opacity-40" onClick={() => { void generate() }}>生成字段候选</button>
        </div>
      </> : data && snapshot ? <>
        <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope} draftState={copilot.readCandidateLocalDraftState?.(candidate.event.id!)} busy={copilot.busy} onRetry={() => copilot.flushCandidateDraft(candidate.event.id!)}>
          {Object.keys(data.values).map(key => {
            const field = key as HistoryKeywordContentFieldV1, label = HISTORY_KEYWORD_CONTENT_FIELDS_V1[field]
            return <fieldset key={field} disabled={copilot.busy} className="mb-4 text-xs">
              <label><input type="checkbox" aria-label={`采用关键词字段：${label}`} checked={!!data!.selectedFields?.includes(field)} onChange={event => { const selected = event.target.checked; edit(current => ({ ...current, selectedFields: selected ? [...current.selectedFields ?? [], field] : (current.selectedFields ?? []).filter(value => value !== field) })) }}/>{label} · 待确认</label>
              <CTextarea aria-label={`关键词候选：${label}`} value={data!.values[field] ?? ''} rows={5} className="mt-2 w-full" onChange={event => { const value = event.target.value; edit(current => ({ ...current, values: { ...current.values, [field]: value } })) }}/>
              <details className="mt-2"><summary>查看修改前后</summary><WorldviewTextDiff left={snapshot!.baseline[field] ?? ''} right={data!.values[field] ?? ''} identityKey={`history-keyword:${candidate.event.id}:${field}`} baselineHash={snapshot!.baselineHash} rightRevision={candidate.event.createdAt} sourceKind="field-value"/></details>
            </fieldset>
          })}
        </CandidateSaveFeedback>
        <div className="flex justify-end gap-3"><button disabled={copilot.busy} onClick={() => { void guarded(() => copilot.rejectCandidate(candidate)) }}>拒绝候选</button><button disabled={copilot.busy || !data.selectedFields?.length} className="rounded bg-accent px-4 py-2 text-sm text-white disabled:opacity-40" onClick={() => { void guarded(async () => { if (await copilot.adoptCandidate(candidate)) { await onAdopted(); setId(null) } }) }}>采用所选关键词字段</button></div>
      </> : <p className="text-xs">候选格式无效，原响应保留，请到主 Agent 查看或拒绝。</p>}
    </HistoryCandidateDialog>}
  </Context.Provider>
}
