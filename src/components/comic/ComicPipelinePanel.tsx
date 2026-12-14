import { comicChoiceTextV1 } from '../../i18n/comic-choice-labels'
import { comicOwnedDiagnosticTextV1 } from '../../i18n/comic-diagnostics'
import { comicDialogNoticeV1 } from '../../i18n/comic-ui'
import { getLang, useTranslation } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { comicUiTextV1, comicFailureTextV1, comicUiNoticeV1, ComicUiErrorV1 } from '../../i18n/comic-ui'
import { liveQuery } from 'dexie'
import {useDialog} from '../shared/Dialog'
import {downloadJSON,exportProjectJSON} from '../../lib/export/json-export'
import ComicFields from './ComicFields'
import {readComicAuthorDraft,saveComicAuthorDraft} from '../../lib/comic/authoring'
import {queueCandidateDraftV1,flushCandidateDraftsV1} from '../../lib/agent/candidate-draft-coordinator'
import {registerPendingDraftFlusherV1,flushPendingEditsV1} from '../../lib/authoring/pending-edit-coordinator'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Play, RefreshCw, Sparkles, X } from 'lucide-react'
import type { AdaptationProject, AdaptationSourceUnit, ComicPage, ComicPanel, ComicReviewIssueV1, WorkspaceScope } from '../../lib/types'
import { listAdaptationAnalysisV1 } from '../../lib/adaptation/analysis'
import { getAIConfigRequiredError, isAIConfigReady } from '../../lib/ai/config-readiness'
import {
  adoptComicProfessionalCandidateV1,
  generateComicProfessionalCandidateV1,
  readPendingComicProfessionalCandidateV1,
  listComicProfessionalTasksV1,
  readComicProfessionalTaskV1,
  stopWaitingComicProfessionalTaskV1,
  recoverComicProfessionalCandidateV1,
  type ComicProfessionalTaskV1,
  rejectComicProfessionalCandidateV1,
  type ComicProfessionalPayloadV1,
  type ComicProfessionalStageV1,
} from '../../lib/comic/durable-production'
import { adoptComicReviewIssuesV1, createComicPanelScaffoldFromConfirmedPlanV1, listComicProductionV1, startComicProductionV1, updateComicReviewIssueStatusV1 } from '../../lib/comic/production'
import { useAIConfigStore } from '../../stores/ai-config'

interface Props { stages?: ComicProfessionalStageV1[]; scope: WorkspaceScope; adaptation: AdaptationProject; sourceUnits: AdaptationSourceUnit[]; pages: ComicPage[]; panels: ComicPanel[]; subjectCount: number; onChanged: () => Promise<void> }
const LABELS = (ownedLocale: LangCode): Record<ComicProfessionalStageV1, string> => ({
  'source-analysis': comicUiTextV1(ownedLocale, 'msg_56c494267e'), 'causal-graph': comicUiTextV1(ownedLocale, 'msg_8fcf84eee9'), 'adaptation-brief': comicUiTextV1(ownedLocale, 'msg_8933e146e5'), 'decision-pass': comicUiTextV1(ownedLocale, 'msg_b1eeb4a6a6'),
  'script-adaptation': comicUiTextV1(ownedLocale, 'msg_4789229c71'), 'page-rhythm': comicUiTextV1(ownedLocale, 'msg_ed99a6b470'), 'panel-plan': comicUiTextV1(ownedLocale, 'msg_b762d18424'), 'visual-bible': comicUiTextV1(ownedLocale, 'msg_724ada244f'),
  'image-request': comicUiTextV1(ownedLocale, 'msg_560c698bd0'), 'visual-continuity-review': comicUiTextV1(ownedLocale, 'msg_80ac0aa75a'), 'targeted-repair': comicUiTextV1(ownedLocale, 'msg_c5cbe9d5c6'), 'page-review': comicUiTextV1(ownedLocale, 'msg_3365f762eb'),
})
function comicTaskStatus(task: ComicProfessionalTaskV1): string {
  if (!task.verified) return comicUiTextV1(getLang(), 'msg_f6a9ee6b72')
  if (task.resuming) return comicUiTextV1(getLang(), 'msg_8c84d69fa8')
  if (!task.controlVerified || task.candidateState === 'unverified') return comicUiTextV1(getLang(), 'msg_3a3abcef73')
  if (task.canRecoverCandidate) return comicUiTextV1(getLang(), 'msg_d02a928644')
  if (task.hasUnresolvedRequest) return comicUiTextV1(getLang(), 'msg_fa17da6ed0')
  if (task.status === 'running' && task.diagnostics.length) return task.requestedAttempts === 0 ? comicUiTextV1(getLang(), 'msg_ba8c8d397e') : comicUiTextV1(getLang(), 'msg_0fb4597abf')
  if (task.status === 'awaiting_confirmation') return task.stoppedWaiting ? comicUiTextV1(getLang(), 'msg_07c67d0d51') : comicUiTextV1(getLang(), 'msg_9095d4d282')
  return ({ completed: comicUiTextV1(getLang(), 'msg_f28461bb49'), failed: comicUiTextV1(getLang(), 'msg_7e53786684'), cancelled: comicUiTextV1(getLang(), 'msg_dfc15f22f0'), paused: comicUiTextV1(getLang(), 'msg_5af9648afd'), planned: comicUiTextV1(getLang(), 'msg_b53be09930'), running: comicUiTextV1(getLang(), 'msg_694b71bc80'), verifying: comicUiTextV1(getLang(), 'msg_8166208078'), recovering: comicUiTextV1(getLang(), 'msg_21de2814fb'), recovery_required: comicUiTextV1(getLang(), 'msg_708e0ac42e') } as Record<string, string>)[task.status] ?? task.status
}
function payloadKeys(payload: unknown): string[] { return Array.isArray(payload) ? payload.flatMap(item => item && typeof item === 'object' && typeof item.stableKey === 'string' ? [item.stableKey] : []) : [] }

export default function ComicPipelinePanel({ scope, adaptation, sourceUnits, pages, panels, subjectCount, onChanged, stages }: Props) {
  useTranslation()

  const scopeKey = `${scope.projectId}:${scope.worldId}:${scope.workId}`
  const taskScope = useMemo(() => ({ projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId }), [scope.projectId, scope.worldId, scope.workId])
  const alive = useRef(true)
  const visibleScope = useRef(scopeKey); visibleScope.current = scopeKey
  const selectionSerial = useRef(0)
  const inspectionSerial = useRef(0)
  const activeGeneration = useRef<{ key: string; scope: WorkspaceScope; runId: number | null; stopped: boolean } | null>(null)
  const isCurrentScope = useCallback((key: string) => alive.current && visibleScope.current === key, [])
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const [taskState, setTaskState] = useState<{ key: string; rows: ComicProfessionalTaskV1[] }>({ key: scopeKey, rows: [] })
  const tasks = useMemo(() => taskState.key === scopeKey ? taskState.rows : [], [scopeKey, taskState])
  const [taskBusy, setTaskBusy] = useState<number | null>(null)
  const [generating, setGenerating] = useState(false)
  const [activeRunId, setActiveRunId] = useState<number | null>(null)
  const [inspection, setInspection] = useState<{ key: string; runId: number; detail?: Awaited<ReturnType<typeof readComicProfessionalTaskV1>>; error?: unknown } | null>(null)
  const [counts, setCounts] = useState({ facts: 0, edges: 0, decisions: 0, beats: 0, plans: 0, issues: 0 })
  const [covered, setCovered] = useState<string[]>([]); const [issues, setIssues] = useState<ComicReviewIssueV1[]>([])
  const [sourceKey, setSourceKey] = useState(''); const [pageKey, setPageKey] = useState(''); const [panelKey, setPanelKey] = useState('')
  const [candidateState, setCandidate] = useState<{ scopeKey: string; runId: number; stage: ComicProfessionalStageV1; text: string; recovering?: boolean } | null>(null); const [accepted, setAccepted] = useState<Set<string>>(new Set()); const [authorVisualInspectionConfirmed, setAuthorVisualInspectionConfirmed] = useState(false); const [busy, setBusy] = useState(false); const [failure, setError] = useState<unknown>('')
  const error = comicFailureTextV1(getLang(), failure)
  const candidate = candidateState?.scopeKey === scopeKey ? candidateState : null
  const [expanded, setExpanded] = useState(!['producing', 'review', 'complete'].includes(adaptation.status))
  const dialog=useDialog()
  const [instruction,setInstruction]=useState('')
  const draftPrefix=`comic:${scope.workId}:candidate:`
  useEffect(()=>registerPendingDraftFlusherV1(()=>flushCandidateDraftsV1(draftPrefix)),[draftPrefix])
  const aiConfig = useAIConfigStore(state => state.config)
  const reload = useCallback(async () => {
    const key = scopeKey
    if (adaptation.projectId !== taskScope.projectId || adaptation.worldId !== taskScope.worldId || adaptation.workId !== taskScope.workId) return
    const [analysis, production] = await Promise.all([
      listAdaptationAnalysisV1({ scope: taskScope, adaptationProjectId: adaptation.id!, manifestVersion: adaptation.activeSourceManifestVersion }),
      listComicProductionV1(taskScope),
    ])
    if (!isCurrentScope(key)) return
    const facts = analysis.facts.filter(row => row.authorStatus === 'confirmed')
    setCounts({ facts: facts.length, edges: analysis.edges.filter(row => row.authorStatus === 'confirmed').length, decisions: analysis.decisions.filter(row => row.authorStatus === 'confirmed').length, beats: production.scriptBeats.length, plans: production.pagePlans.length, issues: production.reviewIssues.filter(row => row.status === 'open').length })
    setCovered([...new Set(facts.flatMap(row => row.sourceUnitKeys))]); setIssues(production.reviewIssues)
  }, [adaptation.activeSourceManifestVersion, adaptation.id, adaptation.projectId, adaptation.worldId, adaptation.workId, isCurrentScope, scopeKey, taskScope])

  useEffect(() => { const key = scopeKey; void reload().catch(cause => { if (isCurrentScope(key)) setError(cause) }) }, [reload, adaptation.revision, isCurrentScope, scopeKey])
  useEffect(() => { const usable = sourceUnits.filter(row => row.sourceKind !== 'work'); setSourceKey(current => current && usable.some(row => row.sourceUnitKey === current) ? current : usable.find(row => !covered.includes(row.sourceUnitKey))?.sourceUnitKey ?? usable[0]?.sourceUnitKey ?? '') }, [covered, sourceUnits])
  useEffect(() => { setPageKey(current => current && pages.some(row => row.stableKey === current) ? current : pages[0]?.stableKey ?? '') }, [pages])
  useEffect(() => { const page = pages.find(row => row.stableKey === pageKey); const rows = panels.filter(row => row.pageId === page?.id); setPanelKey(current => current && rows.some(row => row.stableKey === current) ? current : rows[0]?.stableKey ?? '') }, [pageKey, pages, panels])
  const showTaskCandidate = useCallback(async (runId: number, key: string, serial: number) => {
    const detail = await readComicProfessionalTaskV1(taskScope, runId)
    if (!detail.candidate || (!detail.task.resuming && detail.task.status !== 'awaiting_confirmation')) throw new ComicUiErrorV1('msg_e07db11d34')
    const saved = detail.task.resuming ? null : await readComicAuthorDraft(taskScope, `candidate:${runId}`,getLang())
    let draft: { text?: string; accepted?: string[]; visualConfirmed?: boolean } | null = null
    try { const parsed = saved ? JSON.parse(saved) : null; if (parsed?.comicAuthorCandidate === 1) draft = parsed } catch { /* Existing raw author drafts remain readable. */ }
    if (!isCurrentScope(key) || selectionSerial.current !== serial) return
    setCandidate({ scopeKey: key, runId, stage: detail.candidate.stage, recovering: detail.task.resuming,
      text: draft?.text ?? saved ?? JSON.stringify(detail.authorPayload ?? detail.candidate.payload, null, 2) })
    setAccepted(new Set(draft?.accepted ?? payloadKeys(detail.candidate.payload)))
    setAuthorVisualInspectionConfirmed(draft?.visualConfirmed === true)
    setExpanded(true)
  }, [isCurrentScope, taskScope])
  useEffect(() => {
    let active = true
    const key = scopeKey
    selectionSerial.current += 1
    const serial = selectionSerial.current
    setCandidate(null); setAccepted(new Set()); setAuthorVisualInspectionConfirmed(false)
    setError(''); setBusy(false); setGenerating(false); setActiveRunId(null); setTaskBusy(null); setInspection(null)
    setTaskState({ key, rows: [] })
    const subscription = liveQuery(async () => await listComicProfessionalTasksV1(taskScope)).subscribe({
      next: rows => { if (active && isCurrentScope(key)) setTaskState({ key, rows }) },
      error: cause => { if (active && isCurrentScope(key)) setError(cause) },
    })
    void readPendingComicProfessionalCandidateV1(taskScope).then(async pending => {
      if (pending && active && isCurrentScope(key) && selectionSerial.current === serial) await showTaskCandidate(pending.snapshot.run.id, key, serial)
    }).catch(cause => { if (active && isCurrentScope(key)) setError(cause) })
    return () => { active = false; subscription.unsubscribe() }
  }, [isCurrentScope, scopeKey, showTaskCandidate, taskScope])
  useEffect(() => {
    const operation = activeGeneration.current
    if (!operation || operation.key !== scopeKey || operation.runId == null || operation.stopped) return
    const task = tasks.find(row => row.id === operation.runId)
    if (task?.stoppedWaiting) { operation.stopped = true; setGenerating(false); setBusy(false) }
  }, [scopeKey, tasks])
  const inspectTask = async (runId: number) => {

    const key = scopeKey; const serial = ++inspectionSerial.current
    try {
      const detail = await readComicProfessionalTaskV1(taskScope, runId)
      if (isCurrentScope(key) && inspectionSerial.current === serial) setInspection({ key, runId, detail })
    } catch (cause) {
      if (isCurrentScope(key) && inspectionSerial.current === serial) setInspection({ key, runId, error: cause instanceof Error ? cause : comicUiNoticeV1('msg_308f038965') })
    }
  }
  const stopTaskWaiting = async (runId: number) => { const locale=getLang();
    const key = scopeKey
    setTaskBusy(runId)
    try {
      const detail = await readComicProfessionalTaskV1(taskScope, runId)
      await stopWaitingComicProfessionalTaskV1(taskScope, runId, { generation: detail.task.generation, lastSequence: detail.task.lastSequence },locale)
      const operation = activeGeneration.current
      if (operation?.key === key && operation.runId === runId) operation.stopped = true
      if (isCurrentScope(key)) {
        if (operation?.key === key && operation.runId === runId) { setBusy(false); setGenerating(false) }
      }
    } catch (cause) { if (isCurrentScope(key)) setError(cause) }
    finally { if (isCurrentScope(key)) setTaskBusy(null) }
  }
  const recoverTaskCandidate = async (runId: number) => {
    const key = scopeKey; const serial = ++selectionSerial.current
    setTaskBusy(runId)
    try {
      await flushPendingEditsV1()
      const detail = await readComicProfessionalTaskV1(taskScope, runId)
      if (!detail.candidate) throw new ComicUiErrorV1('msg_c547d95375')
      await recoverComicProfessionalCandidateV1(taskScope, runId, { generation: detail.task.generation, lastSequence: detail.task.lastSequence, candidateHash: detail.candidate.candidateHash })
      await showTaskCandidate(runId, key, serial)
    } catch (cause) { if (isCurrentScope(key)) setError(cause) }
    finally { if (isCurrentScope(key)) setTaskBusy(null) }
  }
  const openTaskCandidate = async (runId: number) => {
    const key = scopeKey; const serial = ++selectionSerial.current
    setTaskBusy(runId)
    try { await flushPendingEditsV1(); await showTaskCandidate(runId, key, serial) }
    catch (cause) { if (isCurrentScope(key)) setError(cause) }
    finally { if (isCurrentScope(key)) setTaskBusy(null) }
  }

  const openIssues = useMemo(() => issues.filter(row => row.status === 'open' && (!row.panelKey || row.panelKey === panelKey) && row.pageKey === pageKey), [issues, pageKey, panelKey])
  const candidateRows = useMemo(() => { if (!candidate) return []; try { const parsed = JSON.parse(candidate.text); return Array.isArray(parsed) ? parsed : [] } catch { return [] } }, [candidate])
  const persistCandidateState=(text:string,selected:Set<string>,visualConfirmed:boolean)=>{if(!candidate||candidate.recovering)return;queueCandidateDraftV1({key:draftPrefix+candidate.runId,draft:JSON.stringify({comicAuthorCandidate:1,text,accepted:[...selected],visualConfirmed}),debounceMs:200,persist:body=>saveComicAuthorDraft({ ...taskScope },`candidate:${candidate.runId}`,body,getLang()),onError:c=>{if(isCurrentScope(scopeKey))setError(c)}})}
  const editCandidate=(text:string)=>{if(!candidate||candidate.recovering)return;setCandidate({...candidate,text});let next=accepted;try{const old=payloadKeys(JSON.parse(candidate.text));next=new Set(payloadKeys(JSON.parse(text)).filter(k=>accepted.has(k)||!old.includes(k)));setAccepted(next)}catch{/* keep incomplete draft */}persistCandidateState(text,next,authorVisualInspectionConfirmed)}
  const run = async (stage: ComicProfessionalStageV1) => {
const ownedRequestLocale=getLang()

    if (busy || candidate || (activeGeneration.current?.key === scopeKey && !activeGeneration.current.stopped)) return
    const config = { ...aiConfig }
    if (!isAIConfigReady(config)) return setError(getAIConfigRequiredError(config))
    const operation = { key: scopeKey, scope: { ...taskScope }, runId: null as number | null, stopped: false }
    activeGeneration.current = operation
    selectionSerial.current += 1
    setBusy(true); setGenerating(true); setActiveRunId(null); setError(''); setExpanded(true)
    try {
      const currentTasks = await listComicProfessionalTasksV1(operation.scope)
      if (!isCurrentScope(operation.key) || activeGeneration.current !== operation || operation.stopped) return
      const unknown = currentTasks.filter(task => task.hasUnresolvedRequest && task.stage === stage)
      if (unknown.length && !await dialog.confirm({ title: comicDialogNoticeV1('msg_cdcacbe1c8'), message: comicDialogNoticeV1('msg_0dc89e7551', { p0: String(unknown.map(task => `#${task.id}`).join('、')) }), confirmText: comicDialogNoticeV1('msg_8f270dc4b8') })) return
      if (!isCurrentScope(operation.key) || activeGeneration.current !== operation || operation.stopped) return
      const generated = await generateComicProfessionalCandidateV1({locale:ownedRequestLocale, scope: operation.scope, adaptationProjectId: adaptation.id!, stage, aiConfig: config,
        authorInstruction: instruction, sourceUnitKeys: stage === 'source-analysis' ? [sourceKey] : undefined,
        targetPageKeys: ['visual-continuity-review', 'page-review'].includes(stage) ? [pageKey] : undefined,
        targetPanelKeys: ['image-request', 'targeted-repair'].includes(stage) ? [panelKey] : undefined,
        targetIssueKeys: stage === 'targeted-repair' ? openIssues.map(row => row.stableKey) : undefined,
        onTaskCreated: task => { operation.runId = task.runId; if (isCurrentScope(operation.key) && activeGeneration.current === operation) setActiveRunId(task.runId) },
      })
      if (isCurrentScope(operation.key) && activeGeneration.current === operation && !operation.stopped) {
        setCandidate({ scopeKey: operation.key, runId: generated.snapshot.run.id, stage, text: JSON.stringify(generated.candidate.payload, null, 2) })
        setAccepted(new Set(payloadKeys(generated.candidate.payload))); setAuthorVisualInspectionConfirmed(false)
      }
    } catch (cause) {
      if (isCurrentScope(operation.key) && activeGeneration.current === operation && !operation.stopped) setError(cause)
    } finally {
      if (activeGeneration.current === operation) {
        activeGeneration.current = null
        if (isCurrentScope(operation.key) && !operation.stopped) { setBusy(false); setGenerating(false); setActiveRunId(null) }
      }
    }
  }

  const accept = async () => {
const ownedRequestLocale=getLang()

    if (!candidate || busy) return
    const key = scopeKey; const selected = candidate; const capturedScope = { ...taskScope }
    setBusy(true); setError('')
    try {
      await flushPendingEditsV1()
      let allowReplaceDownstream = false
      if (!selected.recovering && ['script-adaptation', 'page-rhythm', 'panel-plan', 'visual-bible'].includes(selected.stage) && (pages.length || subjectCount)) {
        if (!await dialog.confirm({ title: comicDialogNoticeV1('msg_11479448a8'), message: comicDialogNoticeV1('msg_0f02f9a20b'), confirmText: comicDialogNoticeV1('msg_dae7465520') })) return
        if (!isCurrentScope(key)) return
        await downloadJSON(await exportProjectJSON(capturedScope.projectId), comicUiTextV1(ownedRequestLocale, 'msg_9052bbc80c')); allowReplaceDownstream = true
      }
      if (!isCurrentScope(key)) return
      const parsed = JSON.parse(selected.text) as ComicProfessionalPayloadV1
      const authorPayload = Array.isArray(parsed) ? parsed.filter(item => item && typeof item === 'object' && accepted.has((item as { stableKey: string }).stableKey)) : parsed
      await adoptComicProfessionalCandidateV1({ scope: capturedScope, runId: selected.runId, allowReplaceDownstream, authorPayload: selected.recovering ? undefined : authorPayload as ComicProfessionalPayloadV1, authorVisualInspectionConfirmed })
      if (isCurrentScope(key)) { setCandidate(null); setAccepted(new Set()); setAuthorVisualInspectionConfirmed(false); await reload(); if (isCurrentScope(key)) await onChanged() }
    } catch (cause) {
      const pending = await readPendingComicProfessionalCandidateV1(capturedScope).catch(() => null)
      if (isCurrentScope(key)) {
        if (!pending || pending.snapshot.run.id !== selected.runId) { setCandidate(null); setAccepted(new Set()); setAuthorVisualInspectionConfirmed(false); await reload(); if (isCurrentScope(key)) await onChanged() }
        if (isCurrentScope(key)) setError(cause)
      }
    } finally { if (isCurrentScope(key)) setBusy(false) }
  }
  const reject = async () => {
    if (!candidate || busy) return
    const key = scopeKey; const selected = candidate; const capturedScope = { ...taskScope }
    setBusy(true); setError('')
    try {
      await rejectComicProfessionalCandidateV1(capturedScope, selected.runId)
      if (isCurrentScope(key)) { setCandidate(null); setAccepted(new Set()); setAuthorVisualInspectionConfirmed(false) }
    } catch (cause) { if (isCurrentScope(key)) setError(cause) }
    finally { if (isCurrentScope(key)) setBusy(false) }
  }

  const createPanelScaffold = async () => { const locale=getLang(); if (busy || candidate || pages.length) return; setBusy(true); setError(''); try { await createComicPanelScaffoldFromConfirmedPlanV1({ locale, scope, expectedAdaptationRevision: adaptation.revision, sourceManifestVersion: adaptation.activeSourceManifestVersion }); await reload(); await onChanged() } catch (cause) { setError(cause) } finally { setBusy(false) } }
  const confirmPageNarrative = async () => { if (busy || candidate || !pageKey) return; const page = pages.find(row => row.stableKey === pageKey); const targetPanels = panels.filter(row => row.pageId === page?.id); if (!page || !targetPanels.length) return setError(comicUiNoticeV1('msg_9c70d5b4f2')); setBusy(true); setError(''); try { await adoptComicReviewIssuesV1({ scope, expectedAdaptationRevision: adaptation.revision, sourceManifestVersion: adaptation.activeSourceManifestVersion, reviewKind: 'page', targetPageKeys: [page.stableKey], expectedPanelRevisions: Object.fromEntries(targetPanels.map(row => [row.stableKey, row.revision])), candidates: [] }); await reload(); await onChanged() } catch (cause) { setError(cause) } finally { setBusy(false) } }
  const readyBrief = adaptation.briefSourceManifestVersion === adaptation.activeSourceManifestVersion
  const buttons: Array<{ stage: ComicProfessionalStageV1; ready: boolean; detail: string }> = [
    { stage: 'source-analysis', ready: Boolean(sourceKey), detail: comicUiTextV1(getLang(), 'msg_bde8837015', { p0: String(covered.length), p1: String(sourceUnits.filter(row => row.sourceKind !== 'work').length), p2: String(counts.facts) }) }, { stage: 'causal-graph', ready: counts.facts > 0, detail: comicUiTextV1(getLang(), 'msg_e109ca76bb', { p0: String(counts.edges) }) }, { stage: 'adaptation-brief', ready: counts.edges > 0, detail: readyBrief ? comicUiTextV1(getLang(), 'msg_d56a511f49') : comicUiTextV1(getLang(), 'msg_a8b0bd9c65') }, { stage: 'decision-pass', ready: readyBrief, detail: comicUiTextV1(getLang(), 'msg_6a3962374b', { p0: String(counts.decisions) }) },
    { stage: 'script-adaptation', ready: counts.decisions > 0, detail: comicUiTextV1(getLang(), 'msg_1a5f73741f', { p0: String(counts.beats) }) }, { stage: 'page-rhythm', ready: counts.beats > 0, detail: comicUiTextV1(getLang(), 'msg_ef39c14cfc', { p0: String(counts.plans), p1: String(adaptation.targetSpec.format === 'page-comic' ? adaptation.targetSpec.chapterCount * adaptation.targetSpec.targetPagesPerChapter : 0) }) }, { stage: 'panel-plan', ready: counts.plans > 0, detail: comicUiTextV1(getLang(), 'msg_97bfd7161e', { p0: String(pages.length), p1: String(panels.length) }) }, { stage: 'visual-bible', ready: counts.plans > 0 && pages.length > 0, detail: `${comicUiTextV1(getLang(), 'msg_029d9ed1aa')} · ${subjectCount.toLocaleString(getLang())}` },
    { stage: 'image-request', ready: Boolean(panelKey && subjectCount), detail: panelKey || comicUiTextV1(getLang(), 'msg_8b6712c029') }, { stage: 'visual-continuity-review', ready: Boolean(pageKey && subjectCount), detail: comicUiTextV1(getLang(), 'msg_3b7369a5f5') }, { stage: 'targeted-repair', ready: Boolean(panelKey && openIssues.length), detail: comicUiTextV1(getLang(), 'msg_f3275169da', { p0: String(openIssues.length) }) }, { stage: 'page-review', ready: Boolean(pageKey), detail: comicUiTextV1(getLang(), 'msg_82b5f37368') },
  ]
  const completionFlags = [covered.length >= sourceUnits.filter(row => row.sourceKind !== 'work').length && counts.facts > 0, counts.edges > 0, readyBrief, counts.decisions > 0, counts.beats > 0, counts.plans > 0, pages.length > 0, subjectCount > 0, panels.length > 0 && panels.every(row => !!row.visualPrompt), panels.length > 0 && panels.every(row => row.visualReviewRevision === row.revision), counts.issues === 0 && panels.length > 0 && panels.every(row => row.visualReviewRevision === row.revision), pages.length > 0 && pages.every(page => page.status === 'reviewed' || page.status === 'locked')]
  const completed = completionFlags.filter(Boolean).length
  if (adaptation.projectId !== scope.projectId || adaptation.worldId !== scope.worldId || adaptation.workId !== scope.workId) return <p>{comicUiTextV1(getLang(), 'msg_0376e33b33')}</p>
  return <section className={`comic-pipeline ${expanded ? 'expanded' : 'collapsed'}`}><header><div><span>{comicUiTextV1(getLang(), 'msg_cd30b9b6c1')}{adaptation.activeSourceManifestVersion}</span><h3>{stages ? comicUiTextV1(getLang(), 'msg_ad4a50a050') : comicUiTextV1(getLang(), 'msg_80007a2d12')}</h3><p>{comicUiTextV1(getLang(), 'msg_c12d520d13', { p0: String(completed), p1: String(counts.issues) })}</p></div><button className="comic-pipeline-toggle" onClick={() => setExpanded(current => !current)} aria-expanded={expanded}><span>{expanded ? comicUiTextV1(getLang(), 'msg_43408e75c8') : comicUiTextV1(getLang(), 'msg_c4f7def0a1')}</span><ChevronDown /></button></header>
    {(tasks.length > 0 || generating) && <section className="comic-professional-candidate" aria-label={comicUiTextV1(getLang(), 'msg_6b5cd087c5')} data-testid="comic-task-history">
      <header><strong>{comicUiTextV1(getLang(), 'msg_c542f21d8c')}</strong><span>{comicUiTextV1(getLang(), 'msg_7354806da9')}</span></header>
      {generating && <p role="status">{comicUiTextV1(getLang(), 'msg_c89ae12ac7', { p0: String(activeRunId ? ` #${activeRunId}` : comicUiTextV1(getLang(), 'msg_8302c618cd')) })}</p>}
      {tasks.map(task => <article key={task.id} data-testid={`comic-task-${task.id}`}>
        <strong>#{task.id} · {task.stage ? LABELS(getLang())[task.stage] : comicUiTextV1(getLang(), 'msg_ae815af3d9')} · {comicTaskStatus(task)}</strong>
        {task.verified && <p>{comicUiTextV1(getLang(), 'msg_cd88e1ba92', { p0: String(task.requestedAttempts), p1: String(task.respondedAttempts), p2: String(task.hasUnresolvedRequest ? comicUiTextV1(getLang(), 'msg_c583703306') : '') })}</p>}
        {task.stoppedWaiting && <p>{comicUiTextV1(getLang(), 'msg_870cdcf49e')}</p>}
        {task.diagnostics.map((rawMessage, index) => { const message=comicOwnedDiagnosticTextV1(getLang(),rawMessage); return <p key={index}>{message.length > 600 ? comicUiTextV1(getLang(), 'msg_6ba7773383', { p0: String(message.slice(0, 600)) }) : message}</p>})}
        <div><button onClick={() => void inspectTask(task.id)}>{comicUiTextV1(getLang(), 'msg_c51dd203e3')}</button>
          {task.canStopWaiting && <button onClick={() => void stopTaskWaiting(task.id)} disabled={taskBusy !== null || (busy && !generating)}>{comicUiTextV1(getLang(), 'msg_4622e3526b')}</button>}
          {task.canRecoverCandidate && <button onClick={() => void recoverTaskCandidate(task.id)} disabled={taskBusy !== null || busy}>{comicUiTextV1(getLang(), 'msg_483e8e141c')}</button>}
          {(task.resuming || (task.candidateState === 'available' && task.status === 'awaiting_confirmation')) && <button onClick={() => void openTaskCandidate(task.id)} disabled={taskBusy !== null || busy}>{task.resuming ? comicUiTextV1(getLang(), 'msg_83508e0d22') : task.stoppedWaiting ? comicUiTextV1(getLang(), 'msg_4fc2e56a4e') : comicUiTextV1(getLang(), 'msg_8ec46db6d6')}</button>}
        </div>
      </article>)}
      {inspection?.key === scopeKey && <details open><summary>{comicUiTextV1(getLang(), 'msg_fb3c5fc9ac', { p0: String(inspection.runId) })}</summary>
        {inspection.error ? <p role="alert">{comicFailureTextV1(getLang(),inspection.error)}</p> : inspection.detail && <>
          <p>{inspection.detail.task.rawResponseReferences.length ? comicUiTextV1(getLang(), 'msg_a56f8fe0e6') : comicUiTextV1(getLang(), 'msg_28acff9189')}</p>
          <pre>{JSON.stringify({ task: inspection.detail.task, events: inspection.detail.snapshot.events, candidate: inspection.detail.candidate, authorPayload: inspection.detail.authorPayload }, null, 2)}</pre>
        </>}
      </details>}
    </section>}
    {expanded && <div className="comic-pipeline-body"><p className="comic-pipeline-note">{comicUiTextV1(getLang(), 'msg_afee4e2e76')}</p>
    <div className="comic-pipeline-targets"><label>{comicUiTextV1(getLang(), 'msg_15263f3b15')}<select value={sourceKey} onChange={event => setSourceKey(event.target.value)}>{sourceUnits.filter(row => row.sourceKind !== 'work').map(row => <option key={row.sourceUnitKey} value={row.sourceUnitKey}>{comicUiTextV1(getLang(), 'msg_5243d44fea', { p0: String(covered.includes(row.sourceUnitKey) ? '✓ ' : ''), p1: String(row.label), p2: String(row.wordCount) })}</option>)}</select></label><label>{comicUiTextV1(getLang(), 'msg_b4b1c8f92c')}<select value={pageKey} onChange={event => setPageKey(event.target.value)}>{pages.map(row => <option key={row.stableKey} value={row.stableKey}>{row.stableKey} · {row.summary}</option>)}</select></label><label>{comicUiTextV1(getLang(), 'msg_ce65857b70')}<select value={panelKey} onChange={event => setPanelKey(event.target.value)}>{panels.filter(row => row.pageId === pages.find(page => page.stableKey === pageKey)?.id).map(row => <option key={row.stableKey} value={row.stableKey}>{row.stableKey} · {row.moment ?? row.action}</option>)}</select></label>{counts.plans > 0 && pages.length === 0 && <button onClick={() => void createPanelScaffold()} disabled={busy || !!candidate}><Play />{comicUiTextV1(getLang(), 'msg_de554c0866')}</button>}{pageKey && <button onClick={() => void confirmPageNarrative()} disabled={busy || !!candidate || adaptation.status === 'complete'}><Check />{comicUiTextV1(getLang(), 'msg_310834c81b')}</button>}{pages.length > 0 && subjectCount > 0 && !['producing', 'review', 'complete'].includes(adaptation.status) && <button className="primary" onClick={() => void (async () => { setBusy(true); setError(''); try { await startComicProductionV1({ scope, expectedAdaptationRevision: adaptation.revision }); await onChanged() } catch (cause) { setError(cause) } finally { setBusy(false) } })()} disabled={busy}><Play />{comicUiTextV1(getLang(), 'msg_bca0c12034')}</button>}</div>
    <label className="comic-field">{comicUiTextV1(getLang(), 'msg_38344a4485')}<textarea value={instruction} onChange={e=>setInstruction(e.target.value)} placeholder={comicUiTextV1(getLang(), 'msg_e6c3176a26')}/></label><div className="comic-pipeline-steps">{buttons.map((item, index) => (!stages || stages.includes(item.stage)) && <button key={item.stage} className={completionFlags[index] ? 'complete' : ''} onClick={() => void run(item.stage)} disabled={busy || !!candidate || !item.ready || adaptation.status === 'complete'}><b>{index + 1}</b><span><strong>{LABELS(getLang())[item.stage].replace(/^\d+\s*/, '')}</strong><small>{item.detail}</small></span><Sparkles /></button>)}</div>
    {candidate && <div className="comic-professional-candidate"><header><strong>{LABELS(getLang())[candidate.stage]}{candidate.recovering ? comicUiTextV1(getLang(), 'msg_538a826f0c') : comicUiTextV1(getLang(), 'msg_3575916deb')}</strong><span>{candidate.recovering ? comicUiTextV1(getLang(), 'msg_903d61a9f0') : comicUiTextV1(getLang(), 'msg_044d723214')}</span></header>{candidateRows.length > 0 && <div className="comic-candidate-items">{candidateRows.map((item: any, index) => <label key={item.stableKey ?? index}><input type="checkbox" disabled={busy || candidate.recovering} checked={accepted.has(item.stableKey)} onChange={event => setAccepted(current => { const next = new Set(current); if (event.target.checked) next.add(item.stableKey); else next.delete(item.stableKey); persistCandidateState(candidate.text,next,authorVisualInspectionConfirmed); return next })} /><span><strong>{item.stableKey}</strong><small>{item.statement ?? item.rationale ?? item.visualAction ?? item.goal ?? item.moment ?? item.problem ?? ''}</small></span></label>)}</div>}<fieldset disabled={candidate.recovering||busy}>{(()=>{try{return <ComicFields value={JSON.parse(candidate.text)} onChange={value=>editCandidate(JSON.stringify(value,null,2))}/>}catch{return <p>{comicUiTextV1(getLang(), 'msg_a351e9d04f')}</p>}})()}</fieldset><details><summary>{comicUiTextV1(getLang(), 'msg_29610c1057')}</summary><textarea disabled={candidate.recovering} value={candidate.text} onChange={e=>editCandidate(e.target.value)} spellCheck={false}/></details>{candidate.stage === 'visual-continuity-review' && <label className="comic-visual-confirm"><input type="checkbox" disabled={busy || candidate.recovering} checked={authorVisualInspectionConfirmed} onChange={event => {setAuthorVisualInspectionConfirmed(event.target.checked);persistCandidateState(candidate.text,accepted,event.target.checked)}} /><span>{comicUiTextV1(getLang(), 'msg_9aa4283e37')}</span></label>}<footer><button onClick={() => void reject()} disabled={busy || candidate.recovering}><X />{comicUiTextV1(getLang(), 'msg_e7f51b070e')}</button><button className="primary" onClick={() => void accept()} disabled={busy || (!candidate.recovering && candidate.stage === 'visual-continuity-review' && !authorVisualInspectionConfirmed)}><Check />{candidate.recovering ? comicUiTextV1(getLang(), 'msg_130a1589f3') : comicUiTextV1(getLang(), 'msg_57013f77cc')}</button></footer></div>}
    {issues.length > 0 && <details className="comic-review-list"><summary>{comicUiTextV1(getLang(), 'msg_d93766e75f', { p0: String(counts.issues) })}</summary>{issues.map(issue => <article key={issue.id} className={issue.status}><strong>{comicChoiceTextV1(getLang(),issue.category)} · {comicChoiceTextV1(getLang(),issue.severity)} · {issue.pageKey}{issue.panelKey ? ` / ${issue.panelKey}` : ''}</strong><p>{issue.problem}</p><blockquote>{issue.evidence}</blockquote>{issue.status === 'open' && <button onClick={() => void (async () => { await updateComicReviewIssueStatusV1({ scope, issueId: issue.id!, status: 'dismissed' }); await reload(); await onChanged() })()}>{comicUiTextV1(getLang(), 'msg_16fd7271a1')}</button>}</article>)}</details>}
    </div>}
    {error && <p className="comic-pipeline-error" role="alert"><RefreshCw />{error}</p>}
  </section>
}
