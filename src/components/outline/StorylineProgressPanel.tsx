import {getProjectCopy as getSfMappedCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import { useProjectMessageState, preserveProjectUiMessage, renderProjectUiMessage } from '../../i18n/project-message-state'
import { Check, Loader2, Network, RefreshCw, Sparkles, Trash2 } from 'lucide-react'
import { useStorylineProgressStore } from '../../stores/storyline-progress'
import { useMasterCopilot } from '../agent/useMasterCopilot'
import { CTextarea } from '../shared/CompositionInput'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import type { Chapter, StoryArc } from '../../lib/types'
import { parseStages } from '../../lib/types'
import { htmlToPlainText } from '../../lib/utils/html'
import { resolveCanonicalChapterSequence } from '../../lib/ai/chapter-memory/canonical-chapter-sequence'
import { readOwnedRows, resolveReadScopeLike } from '../../lib/workspace/scope'
import {
  validateCanonicalStorylineCandidateV1,
  type StorylineAnalysisCandidates,
} from '../../lib/storyline/storyline-progress'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'
import type { StoryArcInitialRecordTarget } from './StoryArcPanel'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'

const EMPTY: StorylineAnalysisCandidates = { progress: [], crossings: [], newArcs: [] }
const STATUS_LABELS = {
  get dormant() { return getSfMappedCopy().text("/source_905e31f73ef63f8087f8e2cb") },
  get active() { return getSfMappedCopy().text("/source_463763a1b33861e1404cb90c") },
  get climax() { return getSfMappedCopy().text("/source_a3dd2da9ba4c82368d19cbc4") },
  get resolved() { return getSfMappedCopy().text("/source_b7aae49b52a386dc3cf3e737") },
  get abandoned() { return getSfMappedCopy().text("/source_b6719689189554a458cc745a") },
} as const

export default function StorylineProgressPanel(props: {
  projectId: number
  arcs: StoryArc[]
  copilot: ReturnType<typeof useMasterCopilot>
  onArcsChanged: () => Promise<void>
  initialRecordTarget?: StoryArcInitialRecordTarget | null
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const { progress: loadedProgress, crossings: loadedCrossings, loading, loadError: projectionLoadError, loadAll } = useStorylineProgressStore()
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [chapterId, setChapterId] = useState<number | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [actionError, setActionError] = useProjectMessageState('')
  const [loadError, setLoadError] = useProjectMessageState('')
  const [readAttempt, setReadAttempt] = useState(0)
  const candidateComposingRef = useRef(false)
  const [candidateComposing, setCandidateComposing] = useState(false)
  useBeforeUnload(candidateComposing)
  const readError = loadError || projectionLoadError
  const arcVersion = props.arcs.map(arc => `${arc.id}:${arc.updatedAt}`).join('|')

  useEffect(() => {
    let active = true
    setLoadError('')
    setChapters([])
    void resolveReadScopeLike(props.projectId).then(async scope => {
      const [, chapterRows, outlineNodes] = await Promise.all([
        loadAll(scope),
        readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
        readOwnedRows<any>(scope, 'outlineNodes', { owner: 'work' }),
      ])
      if (!active) return
      const { sequence } = resolveCanonicalChapterSequence(outlineNodes, chapterRows)
      const written = sequence
        .map(entry => entry.chapter)
        .filter(row => htmlToPlainText(row.content || '').trim())
      setChapters(written)
      setChapterId(current => current != null && written.some(row => row.id === current)
        ? current
        : written[written.length - 1]?.id ?? null)
    }).catch(error => {
      if (!active) return
      setChapters([])
      setChapterId(null)
      setLoadError(preserveProjectUiMessage(error, error instanceof Error ? error.message : String(error)))
    })
    return () => { active = false }
  }, [props.projectId, loadAll, arcVersion, readAttempt, setLoadError])

  const selectedChapter = chapters.find(row => row.id === chapterId) ?? null
  const arcsById = useMemo(
    () => new Map(props.arcs.filter(arc => arc.id != null).map(arc => [arc.id!, arc])),
    [props.arcs],
  )
  const progress = useMemo(() => loadedProgress.filter(row => arcsById.has(row.arcId)), [loadedProgress, arcsById])
  const crossings = useMemo(() => loadedCrossings.filter(row => arcsById.has(row.arcIdA) && arcsById.has(row.arcIdB)), [loadedCrossings, arcsById])

  const pendingCandidate = props.copilot.pendingCandidates.find(candidate => (
    candidate.payload.skillId === 'outline.storyline-progress'
  )) ?? null
  const candidateId = pendingCandidate?.event.id
  useEffect(() => {
    candidateComposingRef.current = false
    setCandidateComposing(false)
    if (candidateId == null) return
    return registerPendingDraftFlusherV1(() => {
      if (candidateComposingRef.current) throw new SfProjectCopyError("/source_7b3bd778f6dbbe9955ef6959", '请先完成故事线进度候选的输入法输入。')
    })
  }, [candidateId])
  const candidateReview = useMemo(() => {
    if (!pendingCandidate) return { value: EMPTY, valid: false, error: '' }
    const targetChapter = chapters.find(row => row.id === pendingCandidate.payload.storylineProgressChapterId)
    if (!targetChapter) return { value: EMPTY, valid: false, error: loading ? '' : sfProjectCopy.text("/source_00e4d5824121dd19d6ada842") }
    try {
      const value = validateCanonicalStorylineCandidateV1({
        candidate: JSON.parse(pendingCandidate.event.content),
        chapterContent: htmlToPlainText(targetChapter.content || '').trim(),
        arcs: props.arcs,
      })
      return { value, valid: true, error: '' }
    } catch (error) {
      return { value: EMPTY, valid: false, error: renderProjectUiMessage(preserveProjectUiMessage(error, error instanceof Error ? error.message : sfProjectCopy.text("/source_6d0472c2f39b0dcd59d7a17d")))() }
    }
  }, [chapters, pendingCandidate, props.arcs, loading, sfProjectCopy])
  const candidates = candidateReview.value

  const analyze = async () => {
    if (!selectedChapter) return
    setActionError('')
    setAccepted(false)
    const requestCopy = getSfMappedCopy()
    await props.copilot.submitTargetedRequest(
      requestCopy.text('/source_3125f37ec0858b528c479810', { p0: `${selectedChapter.title}` }),
      {
        id: `storyline-progress-${selectedChapter.id}`,
        agentId: 'outline',
        skillId: 'outline.storyline-progress',
        instruction: requestCopy.text('/source_4de887da795151251cc40878', { p0: `${selectedChapter.id}`, p1: `${selectedChapter.title}` }),
        dependsOn: [],
        storylineProgressChapterId: selectedChapter.id!,
      },
    )
  }

  const acceptAll = async () => {
    if (!pendingCandidate || candidateComposingRef.current || !candidateReview.valid || loading || readError) return
    try {
      setActionError('')
      if (await props.copilot.adoptCandidate(pendingCandidate) !== true) return
      setAccepted(true)
      await loadAll(props.projectId)
      await props.onArcsChanged()
    } catch (error) {
      setActionError(preserveProjectUiMessage(error, error instanceof Error ? error.message : String(error)))
    }
  }

  const hasCandidates = candidates.progress.length + candidates.crossings.length + candidates.newArcs.length > 0
  const targetId = props.initialRecordTarget?.recordId ?? null
  const targetReady = props.initialRecordTarget?.table === 'storylineProgress'
    ? progress.some(row => row.id === targetId)
    : props.initialRecordTarget?.table === 'storylineCrossings'
      ? crossings.some(row => row.id === targetId)
      : false
  useInitialRecordTarget(targetId, targetReady)

  return (
    <section className="mt-6 space-y-4" aria-label={sfProjectCopy.text("/source_c98f80f326a6bc369ca0faa0")}>
      <div className="bg-bg-surface border border-border rounded-xl p-4">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2"><SfProjectMessage id="/source_73e6ec8e513cec18fed8fa77" params={{p0: (<Network className="w-4 h-4 text-accent" />)}} /></h3>
            <p className="text-xs text-text-muted mt-1"><SfProjectMessage id="/source_bd96daef902642c0da9ff0f6" /></p>
          </div>
          <span className="text-[11px] text-text-muted">{loading ? <SfProjectMessage2 id="/source_c167ac174ff3ad8f33012471" /> : readError ? <SfProjectMessage2 id="/source_eb787191930998da67623217" /> : <SfProjectMessage2 id="/source_ac9c3556f8d56062100e3a02" params={{p0: (`${(progress.length)}`), p1: (`${(crossings.length)}`)}} />}</span>
        </div>

        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <select
            aria-label={sfProjectCopy.text("/source_36d1c7ed0c1016f02da62a8c")}
            value={chapterId ?? ''}
            onChange={event => setChapterId(event.target.value ? Number(event.target.value) : null)}
            className="px-3 py-2 bg-bg-base border border-border rounded-lg text-sm text-text-primary"
          >
            <option value=""><SfProjectMessage id="/source_36d1c7ed0c1016f02da62a8c" /></option>
            {chapters.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
          </select>
          <button
            onClick={analyze}
            disabled={loading || Boolean(readError) || !selectedChapter || !props.arcs.length || props.copilot.busy || props.copilot.pendingCandidates.length > 0}
            className="flex items-center justify-center gap-1.5 px-4 py-2 bg-accent text-white rounded-lg text-sm disabled:opacity-50"
          ><SfProjectMessage id="/source_d0c2215f8f8afe5fd0bb2e8f" params={{p0: (props.copilot.busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />)}} /></button>
        </div>
        {!props.arcs.length && <p className="text-xs text-warning mt-2"><SfProjectMessage id="/source_9d72adfb5148e0700a673917" /></p>}
        {!chapters.length && <p className="text-xs text-text-muted mt-2"><SfProjectMessage id="/source_97890ad1de859c264b2c676f" /></p>}
        {(readError || props.copilot.error || actionError) && <p role="alert" className="text-xs text-error mt-2">{readError || actionError || props.copilot.error}</p>}
        {readError && <button type="button" disabled={loading} onClick={() => setReadAttempt(value => value + 1)} className="mt-2 text-xs text-accent disabled:opacity-50"><SfProjectMessage id="/source_e7a3f61239d11ddbc6f26854" /></button>}
      </div>

      {progress.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {progress.map(row => {
            const arc = arcsById.get(row.arcId)
            const stage = arc ? parseStages(arc.stages).find(item => item.id === row.currentStageId) : null
            return (
              <div
                key={row.id}
                {...initialRecordTargetAttributes(
                  props.initialRecordTarget?.table === 'storylineProgress' && row.id === targetId,
                  row.id,
                )}
                className={`bg-bg-surface border border-border rounded-lg p-3 ${
                  props.initialRecordTarget?.table === 'storylineProgress' && row.id === targetId
                    ? INITIAL_RECORD_TARGET_CLASS
                    : ''
                }`}
              >
                <div className="flex justify-between gap-2">
                  <strong className="text-sm text-text-primary">{arc?.name ?? <SfProjectMessage2 id="/source_565fccd703b4581743a1d0e9" params={{p0: (`${(row.arcId)}`)}} />}</strong>
                  <span className="text-xs text-accent">{STATUS_LABELS[row.status]}</span>
                </div>
                {stage && <p className="text-xs text-text-secondary mt-1"><SfProjectMessage id="/source_f9c53e0b725cd336cf642715" params={{p0: (stage.title)}} /></p>}
                <p className="text-xs text-text-muted mt-1">{row.progressNote}</p>
                {row.lastActiveChapterTitle && <p className="text-[11px] text-text-muted mt-2"><SfProjectMessage id="/source_9793c5dda812118fd091c510" params={{p0: (row.lastActiveChapterTitle)}} /></p>}
              </div>
            )
          })}
        </div>
      )}

      {crossings.length > 0 && (
        <div className="bg-bg-surface border border-border rounded-xl p-4">
          <h4 className="text-sm font-medium text-text-primary mb-3"><SfProjectMessage id="/source_77c2b22fdc573dffaaee25ad" /></h4>
          <div className="space-y-2">
            {crossings.slice(-12).reverse().map(row => (
              <div
                key={row.id}
                {...initialRecordTargetAttributes(
                  props.initialRecordTarget?.table === 'storylineCrossings' && row.id === targetId,
                  row.id,
                )}
                className={`flex items-start gap-2 text-xs rounded ${
                  props.initialRecordTarget?.table === 'storylineCrossings' && row.id === targetId
                    ? INITIAL_RECORD_TARGET_CLASS
                    : ''
                }`}
              >
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-accent/10 text-accent">
                  {arcsById.get(row.arcIdA)?.name ?? `#${row.arcIdA}`}
                  {' × '}
                  {arcsById.get(row.arcIdB)?.name ?? `#${row.arcIdB}`}
                </span>
                <p className="text-text-secondary">
                  {row.note}
                  {row.chapterTitle && <span className="text-text-muted"> · {row.chapterTitle}</span>}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {(hasCandidates || pendingCandidate) && (
        <div className="bg-bg-surface border border-border rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium text-text-primary"><SfProjectMessage id="/source_adf413eaaa7c738d73bc9a90" /></h4>
            <div className="flex items-center gap-2">
              {pendingCandidate && <button
                onClick={() => { void props.copilot.rejectCandidate(pendingCandidate); setAccepted(false) }}
                disabled={props.copilot.busy}
                className="text-xs text-text-muted flex items-center gap-1 disabled:opacity-50"
              ><SfProjectMessage id="/source_d8a2f54e2b38325e80e91713" params={{p0: (<Trash2 className="w-3 h-3" />)}} /></button>}
              {pendingCandidate && <button
                onClick={() => { void acceptAll() }}
                disabled={props.copilot.busy || accepted || loading || candidateComposing || Boolean(readError) || !candidateReview.valid}
                className="text-xs text-accent flex items-center gap-1 disabled:opacity-50"
              ><Check className="w-3 h-3" /> {accepted ? <SfProjectMessage3 id="/source_682f63b31ebf5287eab6f67f" /> : <SfProjectMessage2 id="/source_87cc1cd63b7abebec43bc7fb" />}</button>}
              <button
                onClick={() => { setAccepted(false); if (pendingCandidate) void props.copilot.rejectCandidate(pendingCandidate) }}
                disabled={props.copilot.busy}
                className="text-xs text-text-muted flex items-center gap-1 disabled:opacity-50"
              ><SfProjectMessage id="/source_209f7587cbc285a9e6a8176c" params={{p0: (<RefreshCw className="w-3 h-3" />)}} /></button>
            </div>
          </div>
          {pendingCandidate && <CandidateSaveFeedback event={pendingCandidate.event} scope={props.copilot.candidateLocalSaveScope}
            draftState={props.copilot.readCandidateLocalDraftState?.(pendingCandidate.event.id!)} busy={props.copilot.busy}
            onRetry={() => props.copilot.flushCandidateDraft(pendingCandidate.event.id!)}><CTextarea
            aria-label={sfProjectCopy.text("/source_24a23a7407cde5afc376c1a4")}
            value={pendingCandidate.event.content}
            disabled={props.copilot.busy || accepted}
            onCompositionStartCapture={() => { candidateComposingRef.current = true; setCandidateComposing(true) }}
            onCompositionEndCapture={() => { candidateComposingRef.current = false; setCandidateComposing(false) }}
            onChange={event => { void props.copilot.updateCandidate(pendingCandidate.event.id!, event.target.value) }}
            className="min-h-40 w-full resize-y font-mono text-xs leading-5"
          /></CandidateSaveFeedback>}
          {candidateReview.error && <p role="alert" className="text-xs text-error">{candidateReview.error}</p>}
          {!hasCandidates && !props.copilot.busy && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_63a58c15c10b4140b3440d4a" /></p>}
          {candidates.progress.map(item => (
            <CandidateCard
              key={`p:${item.arcId}`}
              title={sfProjectCopy2.text("/source_7334fe88b51956170aff1c44", {p0: (`${(arcsById.get(item.arcId)?.name ?? item.arcId)}`)})}
              text={`${STATUS_LABELS[item.status]} · ${item.progressNote}`}
              quote={item.evidenceQuote}
              accepted={accepted}
              onAccept={acceptAll}
              hideAction
            />
          ))}
          {candidates.crossings.map(item => (
            <CandidateCard
              key={`c:${item.arcIdA}:${item.arcIdB}`}
              title={sfProjectCopy2.text("/source_382e489fbab5ae5a7c546c92", {p0: (`${(arcsById.get(item.arcIdA)?.name)}`), p1: (`${(arcsById.get(item.arcIdB)?.name)}`)})}
              text={item.note}
              quote={item.evidenceQuote}
              accepted={accepted}
              onAccept={acceptAll}
              hideAction
            />
          ))}
          {candidates.newArcs.map(item => (
            <CandidateCard
              key={`n:${item.name}`}
              title={sfProjectCopy2.text("/source_09bffe77403b11bb5607e46f", {p0: (`${(item.name)}`)})}
              text={`${item.arcType === 'main' ? sfProjectCopy.text("/source_464b526c439120e1b00aa22a") : sfProjectCopy.text("/source_07266d3646791613dfcb268c")} · ${item.description}`}
              quote={item.evidenceQuote}
              accepted={accepted}
              onAccept={acceptAll}
              hideAction
            />
          ))}
        </div>
      )}
    </section>
  )
}

function CandidateCard(props: {
  title: string
  text: string
  quote: string
  accepted: boolean
  onAccept: () => void
  acceptLabel?: string
  hideAction?: boolean
}) {
  return (
    <div className="border border-border rounded-lg p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-text-primary">{props.title}</p>
          <p className="text-xs text-text-secondary mt-1">{props.text}</p>
          <p className="text-[11px] text-text-muted mt-2"><SfProjectMessage id="/source_86e0d03ef4afce4a5a0900d2" params={{p0: (props.quote)}} /></p>
        </div>
        {!props.hideAction && <button
          onClick={props.onAccept}
          disabled={props.accepted}
          className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 text-xs bg-accent/10 text-accent rounded disabled:opacity-60"
        >
          <Check className="w-3.5 h-3.5" /> {props.accepted ? <SfProjectMessage3 id="/source_682f63b31ebf5287eab6f67f" /> : props.acceptLabel ?? <SfProjectMessage4 id="/source_0560781d17d839464789ae80" />}
        </button>}
      </div>
    </div>
  )
}
