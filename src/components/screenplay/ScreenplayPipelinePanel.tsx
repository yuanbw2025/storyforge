import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { screenplayConfigNoticeV1, screenplayReviewLabelV1 } from '../../i18n/screenplay-ui'
import { screenplayDialogNoticeV1 } from '../../i18n/screenplay-ui'
import { getLang, useTranslation } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { screenplayUiTextV1, screenplayFailureTextV1, screenplayUiNoticeV1 } from '../../i18n/screenplay-ui'
import ScreenplayFields from './ScreenplayFields'
import { useDialog } from '../shared/Dialog'
import { readScreenplayAuthorDraft, saveScreenplayAuthorDraft } from '../../lib/screenplay/author-drafts'
import { queueCandidateDraftV1, flushCandidateDraftsV1 } from '../../lib/agent/candidate-draft-coordinator'
import { registerPendingDraftFlusherV1, flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { listScreenplayTasksV1, closeScreenplayTaskV1 } from '../../lib/screenplay/durable-production'
import { downloadJSON, exportProjectJSON } from '../../lib/export/json-export'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Play, RefreshCw, Sparkles, X } from 'lucide-react'
import type { AdaptationProject, AdaptationSourceUnit, ScreenplayReviewIssueV1, ScreenplayScene, WorkspaceScope } from '../../lib/types'
import { listAdaptationAnalysisV1 } from '../../lib/adaptation/analysis'
import {
  adoptScreenplayProfessionalCandidateV1,
  generateScreenplayProfessionalCandidateV1,
  readPendingScreenplayProfessionalCandidateV1,
  rejectScreenplayProfessionalCandidateV1,
  type ScreenplayProfessionalPayloadV1,
  type ScreenplayProfessionalStageV1,
} from '../../lib/screenplay/durable-production'
import { adoptScreenplayReviewIssuesV1, listScreenplayProductionV1, startScreenplayProductionV1, updateScreenplayReviewIssueStatusV1 } from '../../lib/screenplay/production'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import { useAIConfigStore } from '../../stores/ai-config'
import { screenplaySourceAnalysisUnitLabelV1, screenplaySourceAnalysisUnitsV1 } from '../../lib/screenplay/source-analysis-units'

interface Props {
  scope: WorkspaceScope
  adaptation: AdaptationProject
  sourceUnits: AdaptationSourceUnit[]
  scenes: ScreenplayScene[]
  onChanged: () => Promise<void>
  allowedStages?: ScreenplayProfessionalStageV1[]
  beforeAction?: () => void
}

const STAGE_LABELS = (ownedLocale: LangCode): Record<ScreenplayProfessionalStageV1, string> => ({
  'source-analysis': screenplayUiTextV1(ownedLocale, 'msg_56c494267e'), 'causal-graph': screenplayUiTextV1(ownedLocale, 'msg_8fcf84eee9'), 'adaptation-brief': screenplayUiTextV1(ownedLocale, 'msg_8933e146e5'),
  'decision-pass': screenplayUiTextV1(ownedLocale, 'msg_b1eeb4a6a6'), 'beat-sheet': screenplayUiTextV1(ownedLocale, 'stageBeatSheet'), 'scene-card': screenplayUiTextV1(ownedLocale, 'stageSceneCards'),
  'scene-draft': screenplayUiTextV1(ownedLocale, 'msg_5a7bb387c9'), 'grounding-review': screenplayUiTextV1(ownedLocale, 'msg_05ffc96711'), 'dramaturgy-review': screenplayUiTextV1(ownedLocale, 'msg_d5dca57894'),
  'targeted-rewrite': screenplayUiTextV1(ownedLocale, 'msg_9759a17c09'),
})

function payloadKeys(payload: unknown): string[] {
  return Array.isArray(payload) ? payload.flatMap(item => item && typeof item === 'object' && typeof item.stableKey === 'string' ? [item.stableKey] : []) : []
}

export default function ScreenplayPipelinePanel({ scope, adaptation, sourceUnits, scenes, onChanged, allowedStages, beforeAction }: Props) {
  useTranslation()

  const dialog = useDialog()
  const [instruction,setInstruction] = useState('')
  const [instructionLoaded,setInstructionLoaded] = useState(false)
  const [excludedIssues,setExcludedIssues] = useState<Set<string>>(new Set())
  const [tasks,setTasks] = useState<Awaited<ReturnType<typeof listScreenplayTasksV1>>>([])
  const draftPrefix = `screenplay:${scope.workId}:candidate:`
  useEffect(()=>registerPendingDraftFlusherV1(()=>flushCandidateDraftsV1(draftPrefix)),[draftPrefix])
  useEffect(()=>{let cancelled=false;void readScreenplayAuthorDraft(scope,'instruction').then(text=>{if(!cancelled){setInstruction(text??'');setInstructionLoaded(true)}}).catch(c=>setError(c));return()=>{cancelled=true}},[scope])
  useEffect(()=>{if(instructionLoaded)queueCandidateDraftV1({key:draftPrefix+'instruction',draft:instruction,debounceMs:250,persist:text=>saveScreenplayAuthorDraft(scope,'instruction',text),onError:c=>setError(c)})},[instruction,instructionLoaded,draftPrefix,scope])
  const [counts, setCounts] = useState({ facts: 0, edges: 0, decisions: 0, beats: 0, cards: 0, issues: 0 })
  const [coveredSourceKeys, setCoveredSourceKeys] = useState<string[]>([])
  const [cards, setCards] = useState<Array<{ stableKey: string; purpose: string }>>([])
  const [issues, setIssues] = useState<ScreenplayReviewIssueV1[]>([])
  const [sourceUnitKey, setSourceUnitKey] = useState('')
  const [targetSceneKey, setTargetSceneKey] = useState('')
  const [candidate, setCandidate] = useState<{ runId: number; stage: ScreenplayProfessionalStageV1; text: string; draftKey: string; recovering?: boolean } | null>(null)
  const [acceptedKeys, setAcceptedKeys] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [failure, setError] = useState<unknown>('')
  const error = screenplayFailureTextV1(getLang(), failure)
  const activeGeneration = useRef<AbortController | null>(null)
  const aiConfig = useAIConfigStore(state => state.config)
  const sourceAnalysisUnits = useMemo(() => screenplaySourceAnalysisUnitsV1(sourceUnits), [sourceUnits])
  const sourceAnalysisComplete = sourceAnalysisUnits.length > 0 && sourceAnalysisUnits.every(unit => coveredSourceKeys.includes(unit.sourceUnitKey))

  const reload = useCallback(async () => {
    setTasks(await listScreenplayTasksV1(scope))
    const [analysis, production] = await Promise.all([
      listAdaptationAnalysisV1({ scope, adaptationProjectId: adaptation.id!, manifestVersion: adaptation.activeSourceManifestVersion }),
      listScreenplayProductionV1(scope),
    ])
    const confirmedFacts = analysis.facts.filter(row => row.authorStatus === 'confirmed')
    setCounts({ facts: confirmedFacts.length, edges: analysis.edges.filter(row => row.authorStatus === 'confirmed').length, decisions: analysis.decisions.filter(row => row.authorStatus === 'confirmed').length, beats: production.beats.length, cards: production.sceneCards.length, issues: production.reviewIssues.filter(row => row.status === 'open').length })
    setCoveredSourceKeys([...new Set(confirmedFacts.flatMap(row => row.sourceUnitKeys))])
    setCards(production.sceneCards.map(card => ({ stableKey: card.stableKey, purpose: card.purpose })))
    setIssues(production.reviewIssues)
  }, [adaptation.activeSourceManifestVersion, adaptation.id, scope])

  useEffect(() => { void reload().catch(cause => setError(cause instanceof Error ? cause : screenplayUiNoticeV1('msg_70cfde4bda'))) }, [reload, adaptation.revision])
  useEffect(() => {
    setSourceUnitKey(current => {
      const currentIsUncovered = sourceAnalysisUnits.some(unit => unit.sourceUnitKey === current) && !coveredSourceKeys.includes(current)
      return currentIsUncovered ? current : sourceAnalysisUnits.find(unit => !coveredSourceKeys.includes(unit.sourceUnitKey))?.sourceUnitKey ?? sourceAnalysisUnits[0]?.sourceUnitKey ?? ''
    })
  }, [coveredSourceKeys, sourceAnalysisUnits])
  useEffect(() => {
    const available = [...new Set([...cards.map(card => card.stableKey), ...scenes.map(scene => scene.stableKey)])]
    setTargetSceneKey(current => current && available.includes(current) ? current : available[0] ?? '')
  }, [cards, scenes])
  useEffect(() => {
    let cancelled = false
    void readPendingScreenplayProfessionalCandidateV1(scope).then(async pending => {
      if (!pending || cancelled) return
      const draftKey=`candidate:${pending.candidate.stage}:${pending.candidate.modelOutputHash}:${pending.candidate.adaptationRevision}`
      const savedText = pending.recovering ? null : await readScreenplayAuthorDraft(scope, draftKey)
      if(cancelled)return
      const saved = savedText ? JSON.parse(savedText) : null
      const text = saved?.text ?? JSON.stringify(pending.authorPayload ?? pending.candidate.payload, null, 2)
      setCandidate({ runId: pending.snapshot.run.id, stage: pending.candidate.stage, text, draftKey, recovering: pending.recovering })
      setAcceptedKeys(new Set(saved?.keys ?? payloadKeys(pending.authorPayload ?? pending.candidate.payload)))
    }).catch(() => undefined)
    return () => { cancelled = true; activeGeneration.current?.abort() }
  }, [scope])

  useEffect(()=>{
    if(candidate && !candidate.recovering)queueCandidateDraftV1({key:draftPrefix+candidate.draftKey,draft:JSON.stringify({text:candidate.text,keys:[...acceptedKeys]}),debounceMs:250,persist:content=>saveScreenplayAuthorDraft(scope,candidate.draftKey,content),onError:c=>setError(c)})
  },[candidate,acceptedKeys,draftPrefix,scope])

  const openIssuesForTarget = useMemo(() => issues.filter(issue => issue.status === 'open' && issue.sceneKey === targetSceneKey), [issues, targetSceneKey])
  const candidateItems = useMemo(() => {
    if (!candidate) return []
    try { const value = JSON.parse(candidate.text); return Array.isArray(value) ? value : [] } catch { return [] }
  }, [candidate])

  const runStage = async (stage: ScreenplayProfessionalStageV1) => {
    const ownedRequestLocale = getLang()
    if (busy || candidate) return
    if (!isAIConfigReady(aiConfig)) { setError(screenplayConfigNoticeV1(aiConfig)); return }
    if (stage === 'source-analysis' && !sourceUnitKey) { setError(screenplayUiNoticeV1('msg_680a5d82c5')); return }
    if (['scene-draft', 'grounding-review', 'dramaturgy-review', 'targeted-rewrite'].includes(stage) && !targetSceneKey) { setError(screenplayUiNoticeV1('msg_61fff82b51')); return }
    if (stage === 'targeted-rewrite' && !openIssuesForTarget.some(issue=>!excludedIssues.has(issue.stableKey))) { setError(screenplayUiNoticeV1('msg_b19c7c7563')); return }
    const controller = new AbortController()
    let timedOut = false
    const timeoutId = window.setTimeout(() => { timedOut = true; controller.abort() }, 90_000)
    activeGeneration.current = controller
    setBusy(true); setGenerating(true); setError('')
    try {
      beforeAction?.(); await flushPendingEditsV1()
      const generated = await generateScreenplayProfessionalCandidateV1({
        locale: ownedRequestLocale,
        scope, adaptationProjectId: adaptation.id!, stage, aiConfig, authorInstruction: instruction,
        sourceUnitKeys: stage === 'source-analysis' ? [sourceUnitKey] : undefined,
        targetSceneKeys: ['scene-draft', 'grounding-review', 'dramaturgy-review', 'targeted-rewrite'].includes(stage) ? [targetSceneKey] : undefined,
        targetIssueKeys: stage === 'targeted-rewrite' ? openIssuesForTarget.filter(issue=>!excludedIssues.has(issue.stableKey)).map(issue => issue.stableKey) : undefined,
        signal: controller.signal,
      })
      setCandidate({ runId: generated.snapshot.run.id, stage, draftKey:`candidate:${stage}:${generated.candidate.modelOutputHash}:${generated.candidate.adaptationRevision}`, text: JSON.stringify(generated.candidate.payload, null, 2) })
      setAcceptedKeys(new Set(payloadKeys(generated.candidate.payload)))
    } catch (cause) {
      if (controller.signal.aborted) setError(timedOut ? screenplayUiNoticeV1('msg_417c560fa6') : screenplayUiNoticeV1('msg_41a7402579'))
      else setError(cause instanceof Error ? cause : screenplayUiNoticeV1('msg_0e5277b276'))
    } finally {
      window.clearTimeout(timeoutId)
      if (activeGeneration.current === controller) activeGeneration.current = null
      setGenerating(false); setBusy(false); await reload()
    }
  }

  const accept = async () => {
 const ownedRequestLocale = getLang()

    if (!candidate || busy) return
    setBusy(true); setError('')
    try {
      beforeAction?.(); await flushPendingEditsV1()
      const parsed = JSON.parse(candidate.text) as ScreenplayProfessionalPayloadV1
      const authorPayload = Array.isArray(parsed) ? parsed.filter(item => item && typeof item === 'object' && acceptedKeys.has((item as { stableKey: string }).stableKey)) : parsed
      if(!candidate.recovering&&candidate.stage==='source-analysis'&&(counts.edges||counts.decisions)){
        if(!await dialog.confirm({title:screenplayDialogNoticeV1('msg_03273ef74a'),message:screenplayDialogNoticeV1('msg_4892158052'),confirmText:screenplayDialogNoticeV1('msg_dae7465520')}))return
        await downloadJSON(await exportProjectJSON(scope.projectId),screenplayUiTextV1(ownedRequestLocale, 'msg_815dd66dba'))
      }
      let allowReplaceDownstream = false
      if (!candidate.recovering && ['beat-sheet','scene-card'].includes(candidate.stage) && (counts.cards || scenes.length)) {
        if (!await dialog.confirm({title:screenplayDialogNoticeV1('msg_3e4ccda7fe'),message:screenplayDialogNoticeV1('msg_23cecd583a'),confirmText:screenplayDialogNoticeV1('msg_d4798d10d4')}))return
        await downloadJSON(await exportProjectJSON(scope.projectId),screenplayUiTextV1(ownedRequestLocale, 'msg_fc5ed66612'));allowReplaceDownstream=true
      }
      await adoptScreenplayProfessionalCandidateV1({ scope, runId: candidate.runId, allowReplaceDownstream, authorPayload: candidate.recovering ? undefined : authorPayload as ScreenplayProfessionalPayloadV1 })
      setCandidate(null); setAcceptedKeys(new Set()); await reload(); await onChanged()
    } catch (cause) { setError(cause instanceof Error ? cause : screenplayUiNoticeV1('msg_6f6098f697')) } finally { setBusy(false) }
  }

  const reject = async () => {
    if (!candidate || busy) return
    setBusy(true); setError('')
    try { await rejectScreenplayProfessionalCandidateV1(scope, candidate.runId); setCandidate(null); setAcceptedKeys(new Set()) }
    catch (cause) { setError(cause instanceof Error ? cause : screenplayUiNoticeV1('msg_88a4bab2a0')) } finally { setBusy(false) }
  }

  const confirmNoIssues = async (category: 'grounding' | 'dramaturgy') => {
    if (busy || candidate) return
    const scene = scenes.find(item => item.stableKey === targetSceneKey)
    if (!scene) { setError(screenplayUiNoticeV1('msg_a825a503d2')); return }
    setBusy(true); setError('')
    try {
      beforeAction?.(); await flushPendingEditsV1()
      await adoptScreenplayReviewIssuesV1({
        scope,
        expectedAdaptationRevision: adaptation.revision,
        sourceManifestVersion: adaptation.activeSourceManifestVersion,
        category,
        targetSceneKeys: [scene.stableKey],
        expectedSceneRevisions: { [scene.stableKey]: scene.revision },
        candidates: [],
      })
      await reload(); await onChanged()
    } catch (cause) { setError(cause instanceof Error ? cause : screenplayUiNoticeV1('msg_c152925e8e')) } finally { setBusy(false) }
  }

  const stageButtons: Array<{ stage: ScreenplayProfessionalStageV1; ready: boolean; detail: string }> = [
    { stage: 'source-analysis', ready: sourceAnalysisUnits.length > 0, detail: screenplayUiTextV1(getLang(), 'msg_61d7e8df8e', { p0: String(sourceAnalysisUnits.filter(unit => coveredSourceKeys.includes(unit.sourceUnitKey)).length), p1: String(sourceAnalysisUnits.length), p2: String(counts.facts) }) },
    { stage: 'causal-graph', ready: sourceAnalysisComplete && counts.facts > 0, detail: sourceAnalysisComplete ? screenplayUiTextV1(getLang(), 'msg_e109ca76bb', { p0: String(counts.edges) }) : screenplayUiTextV1(getLang(), 'msg_f27f589364') },
    { stage: 'adaptation-brief', ready: counts.edges > 0, detail: adaptation.briefSourceManifestVersion === adaptation.activeSourceManifestVersion ? screenplayUiTextV1(getLang(), 'msg_d56a511f49') : screenplayUiTextV1(getLang(), 'msg_a8b0bd9c65') },
    { stage: 'decision-pass', ready: adaptation.briefSourceManifestVersion === adaptation.activeSourceManifestVersion, detail: screenplayUiTextV1(getLang(), 'msg_6a3962374b', { p0: String(counts.decisions) }) },
    { stage: 'beat-sheet', ready: counts.decisions > 0, detail: screenplayUiTextV1(getLang(), 'beatCount', { p0: counts.beats }) },
    { stage: 'scene-card', ready: counts.beats > 0, detail: screenplayUiTextV1(getLang(), 'sceneCardCount', { p0: counts.cards }) },
    { stage: 'scene-draft', ready: counts.cards > 0 && ['producing', 'review'].includes(adaptation.status), detail: screenplayUiTextV1(getLang(), 'msg_af7209f9d6', { p0: String(scenes.length), p1: String(counts.cards) }) },
    { stage: 'grounding-review', ready: scenes.length > 0, detail: screenplayUiTextV1(getLang(), 'msg_4d6884d97f') },
    { stage: 'dramaturgy-review', ready: scenes.length > 0, detail: screenplayUiTextV1(getLang(), 'msg_2b0632273d') },
    { stage: 'targeted-rewrite', ready: openIssuesForTarget.length > 0, detail: screenplayUiTextV1(getLang(), 'msg_c2700ebc3e', { p0: String(counts.issues) }) },
  ]

  return <section className="screenplay-pipeline">
    <header><div><h3>{allowedStages?screenplayUiTextV1(getLang(), 'msg_2324999da0'):screenplayUiTextV1(getLang(), 'msg_ae6ba1c513')}</h3></div><strong><SfProjectMessage id="/source_01340aefab7cf308a8e77810" params={{p0: (adaptation.activeSourceManifestVersion)}} /></strong></header>
    <p>{screenplayUiTextV1(getLang(), 'msg_0dec976154')}</p>
    <label className="sp-instruction">{screenplayUiTextV1(getLang(), 'msg_38344a4485')}<textarea disabled={!instructionLoaded} value={instruction} onChange={e=>setInstruction(e.target.value)} placeholder={screenplayUiTextV1(getLang(), 'msg_c3d7e63918')}/></label>
    {tasks.length>0&&<details className="sp-tasks"><summary>{screenplayUiTextV1(getLang(), 'msg_d2f734e859', { p0: String(tasks.length) })}</summary>{tasks.map(task=><div key={task.id}><span>{screenplayUiTextV1(getLang(), 'msg_74daa753e2', { p0: String(task.id), p1: String(task.intent?screenplayUiTextV1(getLang(), 'msg_7b921ba399'):task.status==='paused'?screenplayUiTextV1(getLang(), 'msg_65762335bd'):task.status==='awaiting_confirmation'?screenplayUiTextV1(getLang(), 'msg_7ad469c9bb'):screenplayUiTextV1(getLang(), 'msg_694b71bc80')) })}</span><button disabled={busy} onClick={()=>void(async()=>{
setBusy(true);try{beforeAction?.();await flushPendingEditsV1();if(task.intent){await adoptScreenplayProfessionalCandidateV1({scope,runId:task.id});if(candidate?.runId===task.id){setCandidate(null);setAcceptedKeys(new Set())}}else {if(!await dialog.confirm({title:screenplayDialogNoticeV1('msg_f93b694bad'),message:screenplayDialogNoticeV1('msg_87b707439c'),confirmText:screenplayDialogNoticeV1('msg_c417bdd441')}))return;await closeScreenplayTaskV1(scope,task.id);if(candidate?.runId===task.id)setCandidate(null)}await reload();await onChanged()}catch(c){setError(c)}finally{setBusy(false)}})()}>{task.intent?screenplayUiTextV1(getLang(), 'msg_c164f62ab2'):screenplayUiTextV1(getLang(), 'msg_c417bdd441')}</button></div>)}</details>}
    {generating && <div className="screenplay-generation-status"><span>{screenplayUiTextV1(getLang(), 'msg_dab43e537d')}</span><button onClick={() => activeGeneration.current?.abort()}><X className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_209a1193a1')}</button></div>}
    <div className="screenplay-pipeline-targets">
      <label>{screenplayUiTextV1(getLang(), 'msg_15263f3b15')}<select value={sourceUnitKey} onChange={event => setSourceUnitKey(event.target.value)}>{sourceAnalysisUnits.map(unit => <option key={unit.sourceUnitKey} value={unit.sourceUnitKey}>{coveredSourceKeys.includes(unit.sourceUnitKey) ? '✓ ' : ''}{screenplaySourceAnalysisUnitLabelV1(unit, getLang())}</option>)}</select></label>
      <label>{screenplayUiTextV1(getLang(), 'msg_083d554ae3')}<select value={targetSceneKey} onChange={event => setTargetSceneKey(event.target.value)}>{[...cards, ...scenes.filter(scene => !cards.some(card => card.stableKey === scene.stableKey)).map(scene => ({ stableKey: scene.stableKey, purpose: scene.summary }))].map(item => <option key={item.stableKey} value={item.stableKey}>{scenes.some(scene => scene.stableKey === item.stableKey) ? '✓ ' : ''}{item.purpose}</option>)}</select></label>
      {counts.cards > 0 && !['producing', 'review', 'complete'].includes(adaptation.status) && <button className="primary" onClick={() => void (async () => { setBusy(true); setError(''); try { await startScreenplayProductionV1({ scope, expectedAdaptationRevision: adaptation.revision }); await onChanged() } catch (cause) { setError(cause instanceof Error ? cause : screenplayUiNoticeV1('msg_d61e34c081')) } finally { setBusy(false) } })()} disabled={busy}><Play className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_312db51389')}</button>}
    </div>
    <div className="screenplay-pipeline-steps">{stageButtons.filter(item=>!allowedStages||allowedStages.includes(item.stage)).map(item => <button key={item.stage} onClick={() => void runStage(item.stage)} disabled={busy || !!candidate || !item.ready || adaptation.status === 'complete'}><Sparkles className="h-4 w-4" /><span><strong>{STAGE_LABELS(getLang())[item.stage]}</strong><small>{item.detail}</small></span></button>)}</div>
    {(!allowedStages||allowedStages.some(stage=>stage.endsWith('-review'))) && targetSceneKey && scenes.some(scene => scene.stableKey === targetSceneKey) && adaptation.status !== 'complete' && <div className="screenplay-author-review-actions">
      <button hidden={!!allowedStages&&!allowedStages.includes('grounding-review')} onClick={() => void confirmNoIssues('grounding')} disabled={busy || !!candidate}><Check className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_f178e2240d')}</button>
      <button hidden={!!allowedStages&&!allowedStages.includes('dramaturgy-review')} onClick={() => void confirmNoIssues('dramaturgy')} disabled={busy || !!candidate}><Check className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_532aaee40e')}</button>
    </div>}
    {candidate && <div className="screenplay-professional-candidate"><header><strong>{STAGE_LABELS(getLang())[candidate.stage]}{candidate.recovering ? screenplayUiTextV1(getLang(), 'msg_90de6ec0e2') : screenplayUiTextV1(getLang(), 'msg_3575916deb')}</strong><span>{candidate.recovering ? screenplayUiTextV1(getLang(), 'msg_d6e598d725') : screenplayUiTextV1(getLang(), 'msg_044d723214')}</span></header>
      {candidateItems.length > 0 && <div className="screenplay-candidate-items">{candidateItems.map((item: any, index) => <label key={item.stableKey ?? index}><input type="checkbox" disabled={candidate.recovering || busy} checked={acceptedKeys.has(item.stableKey)} onChange={event => setAcceptedKeys(current => { const next = new Set(current); if (event.target.checked) next.add(item.stableKey); else next.delete(item.stableKey); return next })} /><span><strong>{item.stableKey}</strong><small>{item.statement ?? item.rationale ?? item.objective ?? item.purpose ?? item.problem ?? ''}</small></span></label>)}</div>}
      {['targeted-rewrite','scene-draft'].includes(candidate.stage)&&scenes.find(scene=>scene.stableKey===targetSceneKey)&&<details open><summary>{screenplayUiTextV1(getLang(), 'msg_a40481d319')}</summary><pre>{scenes.find(scene=>scene.stableKey===targetSceneKey)?.blocks.map(block=>block.type==='character'?block.name:block.text).join('\n\n')}</pre></details>}
      <fieldset disabled={candidate.recovering || busy}><ScreenplayFields value={JSON.parse(candidate.text)} onChange={value=>setCandidate({...candidate,text:JSON.stringify(value,null,2)})}/></fieldset>
      <details><summary>{screenplayUiTextV1(getLang(), 'msg_ffe90ec8b3')}</summary><pre>{candidate.text}</pre></details>
      <footer><button onClick={() => void reject()} disabled={busy || candidate.recovering}><X className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_e7f51b070e')}</button><button className="primary" onClick={() => void accept()} disabled={busy}><Check className="h-4 w-4" />{candidate.recovering ? screenplayUiTextV1(getLang(), 'msg_130a1589f3') : screenplayUiTextV1(getLang(), 'msg_57013f77cc')}</button></footer>
    </div>}
    {issues.length > 0 && <details className="screenplay-review-list"><summary>{screenplayUiTextV1(getLang(), 'msg_d93766e75f', { p0: String(issues.filter(issue => issue.status === 'open').length) })}</summary>{issues.filter(issue=>!allowedStages||(allowedStages.includes('grounding-review')?['grounding','continuity','format'].includes(issue.category):issue.category==='dramaturgy')).map(issue => <article key={issue.id} className={issue.status}><div><strong>{screenplayReviewLabelV1(getLang(), issue.category)} · {screenplayReviewLabelV1(getLang(), issue.severity)} · {issue.sceneKey}</strong><small>{issue.blockId ? screenplayUiTextV1(getLang(), 'reviewBlock', { p0: issue.blockId }) : screenplayUiTextV1(getLang(), 'msg_54d07b62f7')}</small></div><p>{issue.problem}</p><blockquote>{issue.evidence}</blockquote>{issue.status === 'open' && <footer><label><input type="checkbox" aria-label={screenplayUiTextV1(getLang(), 'msg_8f73b454e3', { p0: String(issue.stableKey) })} disabled={issue.sceneKey!==targetSceneKey} checked={issue.sceneKey===targetSceneKey&&!excludedIssues.has(issue.stableKey)} onChange={e=>setExcludedIssues(current=>{const next=new Set(current);if(e.target.checked)next.delete(issue.stableKey);else next.add(issue.stableKey);return next})}/>{screenplayUiTextV1(getLang(), 'msg_1ac44bd3d3')}</label><button onClick={() => void (async () => {
 try { beforeAction?.(); const reason=await dialog.prompt({title:screenplayDialogNoticeV1('msg_0a5008e8e3'),message:screenplayDialogNoticeV1('msg_07e602412e'),confirmText:screenplayDialogNoticeV1('msg_6ee3a11210')}); if(!reason?.trim())return; await saveScreenplayAuthorDraft(scope,`issue:${issue.stableKey}:dismissal`,reason); await updateScreenplayReviewIssueStatusV1({ scope, issueId: issue.id!, status: 'dismissed' }); await reload(); await onChanged() } catch(c) { setError(c) } })()}>{screenplayUiTextV1(getLang(), 'msg_16fd7271a1')}</button></footer>}</article>)}</details>}
    {error && <p className="screenplay-pipeline-error" role="alert"><RefreshCw className="h-4 w-4" />{error}</p>}
  </section>
}
