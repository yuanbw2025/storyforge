import { ProjectCopyText } from '../../i18n/project-copy-value'
import { preserveProjectUiMessage, renderProjectUiMessage } from '../../i18n/project-message-state'
import { getLang, useTranslation } from '../../i18n'
import { detailUiTranslator, DetailUiErrorV1 } from '../../i18n/detail-ui-source'
import { detailEmotionLabel, detailUiFailureText, detailUiToastFailure, detailUiText, type DetailUiFailure } from '../../i18n/detail-ui'
import MasterFailure from '../agent/MasterFailure'
import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { Plus, Sparkles, Wand2, AlertTriangle } from 'lucide-react'
import { useOutlineStore } from '../../stores/outline'
import { useDetailedOutlineStore } from '../../stores/detailed-outline'
import { useCharacterStore } from '../../stores/character'
import { useForeshadowStore } from '../../stores/foreshadow'
import { normalizeParsedScenes, parseEnhancedDetailResult } from '../../lib/ai/adapters/detail-scene-adapter'
import { batchGenerateDetails, type BatchProgress } from '../../lib/ai/batch-detail-runner'
import AIStreamOutput from '../shared/AIStreamOutput'
import { nanoid } from '../../lib/utils/id'
import type { Project, DetailedOutline, DetailedScene, EmotionArc, WorkspaceScope } from '../../lib/types'
import { detailedOutlineSummaryStatus } from '../../lib/types/detailed-outline'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { db } from '../../lib/db/schema'
import { liveQuery } from 'dexie'
import { resolveScopeLike } from '../../lib/workspace/scope'
import {
  hashDetailedOutlineSourceSummaryV1,
  readPendingDetailedOutlineNodeIdsV1,
  type DetailedOutlineGenerationOperationV1,
} from '../../lib/agent/run/detailed-outline-generation-durable'
import {
  commitDetailedOutlineBatchCandidateV1,
  detailedOutlineBatchStepIdV1,
  pauseDetailedOutlineBatchRunV1,
  readLatestDetailedOutlineBatchCandidatesV1,
  readLatestRecoverableDetailedOutlineBatchCandidateV1,
  rejectDetailedOutlineBatchCandidateV1,
  verifyDetailedOutlineBatchRunV1,
  type DetailedOutlineBatchCandidateV1,
} from '../../lib/agent/run/detailed-outline-batch-durable'
import { useToast } from '../shared/Toast'
import DetailedOutlineSidebar from './DetailedOutlineSidebar'
import DetailedSceneCard from './DetailedSceneCard'
import { useAuthorRecordSavesV1 } from '../shared/AuthorRecordSaveScope'
import type { LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'
import { useDetailedOutlineGenerationController } from './useDetailedOutlineGenerationController'
import CreativeArtifactSummary from '../agent/CreativeArtifactSummary'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'

interface Props {
  project: Project
  /** 外部影响交接指定的章纲节点；仍通过既有细纲面板处理。 */
  initialNodeId?: number | null
  onOpenChapter?: (nodeId: number) => void
  onOpenOutline?: (nodeId: number) => void
}

export function filterExistingIds(ids: number[], validIds: Set<number>): number[] {
  return [...new Set(ids.filter(id => validIds.has(id)))]
}

/** v3 §2.1 — 创作区.细纲（场景拆分 + AI） */
export default function DetailedOutlinePanel(props: Props) {
  return <ScopedDetailedOutlinePanel key={`${props.project.id}:${props.project.activeWorldId}:${props.project.activeWorkId}`} {...props} />
}

function ScopedDetailedOutlinePanel({ project, initialNodeId, onOpenChapter, onOpenOutline }: Props) {
  const { lang } = useTranslation(), u = detailUiTranslator(lang)
  const toast = useToast()
  const scope = useMemo<WorkspaceScope>(() => ({ projectId: project.id!, worldId: project.activeWorldId!, workId: project.activeWorkId! }), [project.id, project.activeWorldId, project.activeWorkId])
  const { nodes: cachedNodes, loadAll: loadOutline } = useOutlineStore()
  const nodes = cachedNodes.filter(node => node.projectId === scope.projectId && node.workId === scope.workId)
  const { detailedOutlines: cachedDetails, loadAll: loadDetailed, getOrCreate, acknowledgeSummary, editScene } = useDetailedOutlineStore()
  const detailedOutlines = cachedDetails.filter(detail => detail.projectId === scope.projectId && detail.workId === scope.workId)
  const { characters, loadAll: loadCharacters } = useCharacterStore()
  const { foreshadows, loadAll: loadForeshadows } = useForeshadowStore()
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(initialNodeId ?? null)
  const [pendingBatchCandidate, setPendingBatchCandidate] = useState<DetailedOutlineBatchCandidateV1 | null>(null)
  const [ready, setReady] = useState(false)
  const [loadFailure, setLoadFailure] = useState<DetailUiFailure | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [pendingNodeIds, setPendingNodeIds] = useState<ReadonlySet<number>>(new Set())
  const [pendingReadFailure, setPendingReadFailure] = useState<DetailUiFailure | null>(null)
  const batchDecisionRef = useRef<((decision: 'adopt' | 'reject' | 'pause') => void) | null>(null)

  useEffect(() => {
    let active = true
    setReady(false); setLoadFailure(null)
    void Promise.all([loadOutline(scope), loadDetailed(scope), loadForeshadows(scope), loadCharacters(scope)]).then(() => {
      const outlineState = useOutlineStore.getState(), detailState = useDetailedOutlineStore.getState(), characterState = useCharacterStore.getState()
      if (outlineState.loadError) throw outlineState.loadErrorCause ?? new Error(outlineState.loadError)
      if (detailState.loadError) throw detailState.loadFailure ?? new Error(detailState.loadError)
      if (characterState.loadError) throw characterState.loadFailure?.cause ?? new Error(characterState.loadError)
      if (active) setReady(true)
    }).catch(error => { if (active) setLoadFailure({ cause: error, fallback: 'errorLoadDetails' }) })
    return () => { active = false }
  }, [scope, loadOutline, loadDetailed, loadForeshadows, loadCharacters, loadAttempt])

  useEffect(() => {
    const subscription = liveQuery(() => readPendingDetailedOutlineNodeIdsV1(scope)).subscribe({
      next: ids => { setPendingNodeIds(ids); setPendingReadFailure(null) },
      error: error => setPendingReadFailure({ cause: error, fallback: 'errorPendingRead' }),
    })
    return () => subscription.unsubscribe()
  }, [scope])

  // 章节节点列表（按 order 排序）
  const chapterNodes = useMemo(() =>
    nodes.filter(n => n.type === 'chapter').sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [nodes],
  )

  useEffect(() => {
    if (initialNodeId != null) setSelectedNodeId(initialNodeId)
  }, [initialNodeId])

  // 当前选中章节的细纲
  const currentChapter = chapterNodes.find(n => n.id === selectedNodeId)
  const currentDetailed = detailedOutlines.find(d => d.outlineNodeId === selectedNodeId)
  const currentBatchCandidate = pendingBatchCandidate?.outlineNodeId === selectedNodeId ? pendingBatchCandidate : null
  useInitialRecordTarget(initialNodeId, currentChapter?.id === initialNodeId)
  const validCharacterIds = useMemo(
    () => new Set(characters.map(c => c.id).filter((id): id is number => id != null)),
    [characters],
  )
  const validForeshadowIds = useMemo(
    () => new Set(foreshadows.map(f => f.id).filter((id): id is number => id != null)),
    [foreshadows],
  )
  const reloadDetailed = useCallback(async () => {
    await loadDetailed(scope)
    const failure = useDetailedOutlineStore.getState().loadError
    if (failure) throw useDetailedOutlineStore.getState().loadFailure ?? new Error(failure)
  }, [loadDetailed, scope])
  const detailGeneration = useDetailedOutlineGenerationController({
    projectId: project.id!,
    outlineNodeId: selectedNodeId,
    worldGroupId: currentChapter?.worldGroupId ?? null,
    chapterTitle: currentChapter?.title ?? '',
    chapterSummary: currentChapter?.summary ?? '',
    currentDetailed,
    validCharacterIds,
    validForeshadowIds,
    reloadDetailed,
    suspendRecovery: !!pendingBatchCandidate,
  })
  const {
    ai,
    enhanceAI,
    isRecovering,
    finalizingOperation,
    pendingCandidate: pendingDetailedCandidate,
    adoptDetailedPatch,
    generateScenes,
    generateEnhanced,
    acceptCandidate,
    dismissCandidate,
    clearPendingCandidate,
    restoreEnhanced,
  } = detailGeneration
  // Batch candidates belong to their frozen chapter, independent of the stream session selected before generation.
  const enhancedOutput = pendingBatchCandidate ? currentBatchCandidate?.output ?? '' : enhanceAI.output

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const candidate = await readLatestRecoverableDetailedOutlineBatchCandidateV1({ scope: await resolveScopeLike(scope) })
        if (!active || !candidate) return
        clearPendingCandidate()
        setPendingBatchCandidate(candidate)
        setSelectedNodeId(candidate.outlineNodeId)
        restoreEnhanced({
          output: candidate.output,
          operation: `batch-durable:${candidate.runId}:${candidate.outlineNodeId}`,
        })
      } catch (error) {
        console.error('[DetailedOutline] batch candidate recovery failed', error)
      }
    })()
    return () => { active = false }
  }, [clearPendingCandidate, scope, restoreEnhanced])

  const ensureDetailed = async () => {
    if (!ready || !currentChapter) throw new DetailUiErrorV1('errorChapterNotReady')
    return await getOrCreate(scope, currentChapter.id!)
  }

  const addScene = async () => {
    await flushPendingEditsV1()
    const dt = await ensureDetailed()
    if (!dt) return
    const newScene: DetailedScene = {
      sceneId: nanoid(),
      title: u('newScene'), summary: '',
      characterIds: [], location: '', conflict: '',
      pace: 'medium', estimatedWords: 0, notes: '',
    }
    await editScene(dt.id!, { kind: 'add', scene: newScene }, scope, currentChapter!.summary)
  }

  const localSave = useAuthorRecordSavesV1('detailedOutlines', currentDetailed)
  const updateScene = async (sceneId: string, patch: Partial<DetailedScene>, expected?: Partial<DetailedScene>, confirmation?: LocalSaveIntentV1) => {
    if (!ready || !currentDetailed || !currentChapter) throw new DetailUiErrorV1('errorDetailNotReady')
    return confirmation ? editScene(currentDetailed.id!, { kind: 'patch', sceneId, patch, expected }, scope, currentChapter.summary, confirmation)
      : editScene(currentDetailed.id!, { kind: 'patch', sceneId, patch, expected }, scope, currentChapter.summary)
  }

  const deleteScene = async (sceneId: string) => {
    if (!ready || !currentDetailed || !currentChapter) throw new DetailUiErrorV1('errorDetailNotReady')
    await editScene(currentDetailed.id!, { kind: 'remove', sceneId }, scope, currentChapter.summary)
  }

  const handleAIGenerate = async () => {
    if (!currentChapter) return
    try {
      await generateScenes()
    } catch (error) {
      toast.error(detailUiToastFailure(error, 'errorGenerateScenes'))
    }
  }

  // D2: 完善细纲
  const handleEnhancedGenerate = async () => {
    if (!currentChapter) return
    try {
      await generateEnhanced()
    } catch (error) {
      toast.error(detailUiToastFailure(error, 'errorGenerateEnhanced'))
    }
  }

  const handleAcceptDetailed = useCallback(async (
    operation: DetailedOutlineGenerationOperationV1,
    text: string,
  ) => {
    const pauseReason = detailUiTranslator(lang)('batchRecoveredPause')
    const batchPending = pendingBatchCandidate
    if (batchPending) {
      if (operation !== 'enhanced' || !currentChapter?.id || batchPending.outlineNodeId !== currentChapter.id || batchPending.output !== text) {
        toast.error(detailUiToastFailure(new DetailUiErrorV1('errorBatchChanged')))
        return
      }
      const decide = batchDecisionRef.current
      if (decide) {
        batchDecisionRef.current = null
        setPendingBatchCandidate(null)
        enhanceAI.reset()
        decide('adopt')
        return
      }
      const parsed = parseEnhancedDetailResult(text)
      if (!parsed?.scenes?.length) {
        toast.error(detailUiToastFailure(new DetailUiErrorV1('errorBatchParse')))
        return
      }
      const patch: Partial<DetailedOutline> = {
        openingHook: parsed.openingHook?.trim() || '',
        endingCliffhanger: parsed.endingCliffhanger?.trim() || '',
        sceneLocation: parsed.sceneLocation?.trim() || '',
        emotionArc: parsed.emotionArc as EmotionArc | undefined,
        appearingCharacterIds: filterExistingIds(parsed.appearingCharacterIds ?? [], validCharacterIds),
        foreshadowIds: filterExistingIds(parsed.foreshadowIds ?? [], validForeshadowIds),
        scenes: normalizeParsedScenes(parsed.scenes, ids => filterExistingIds(ids, validCharacterIds)),
        lastUsedSummary: currentChapter.summary || '',
      }
      try {
        const scope = await resolveScopeLike(project.id!)
        const committed = await commitDetailedOutlineBatchCandidateV1({
          scope,
          runId: batchPending.runId,
          candidate: batchPending,
          output: text,
          currentSourceSummaryHash: () => hashDetailedOutlineSourceSummaryV1(currentChapter.summary || ''),
          adopt: async () => {
            const result = await adoptDetailedPatch(currentChapter.id!, patch, scope)
            if (!result.written.length || result.typeErrors.length || result.fkErrors.length || result.skipped.length) {
              throw new DetailUiErrorV1('errorRecoveredWrite')
            }
          },
          postState: async () => {
            const row = await db.detailedOutlines.where('outlineNodeId').equals(currentChapter.id!).first()
            return row ?? null
          },
        })
        const expectedIds = committed.contract.scope.outlineNodeIds ?? []
        const allSucceeded = expectedIds.every(outlineNodeId => (
          committed.projection.steps[detailedOutlineBatchStepIdV1(outlineNodeId)]?.status === 'succeeded'
        ))
        if (allSucceeded) {
          const candidates = await readLatestDetailedOutlineBatchCandidatesV1({
            scope,
            runId: committed.run.id,
            includeSucceeded: true,
          })
          const postStates = await Promise.all(expectedIds.map(async outlineNodeId => (
            db.detailedOutlines.where('outlineNodeId').equals(outlineNodeId).first()
          )))
          await verifyDetailedOutlineBatchRunV1({
            scope,
            runId: committed.run.id,
            candidates,
            postStates,
          })
        } else {
          await pauseDetailedOutlineBatchRunV1({
            scope,
            snapshot: committed,
            reason: pauseReason,
          })
        }
        setPendingBatchCandidate(null)
        enhanceAI.reset()
        await loadDetailed(project.id!)
        toast.success({ render: detailUiText('adoptRecoveredSuccess') })
      } catch (error) {
        toast.error(detailUiToastFailure(error, 'errorAdoptBatch'))
      }
      return
    }
    try {
      const accepted = await acceptCandidate(operation, text)
      if (accepted) toast.success({ render: detailUiText(operation === 'scenes' ? 'adoptScenesSuccess' : 'adoptEnhancedSuccess') })
    } catch (error) {
      toast.error(detailUiToastFailure(error, 'errorAdoptDetails'))
    }
  }, [acceptCandidate, adoptDetailedPatch, currentChapter, enhanceAI, loadDetailed, pendingBatchCandidate, project.id, toast, validCharacterIds, validForeshadowIds, lang])

  const handleDismissDetailed = useCallback(async (operation: DetailedOutlineGenerationOperationV1) => {
    try {
      const batchPending = pendingBatchCandidate
      if (batchPending) {
        if (operation !== 'enhanced') return
        const decide = batchDecisionRef.current
        if (decide) {
          batchDecisionRef.current = null
          setPendingBatchCandidate(null)
          enhanceAI.reset()
          decide('reject')
          return
        }
        const scope = await resolveScopeLike(project.id!)
        await rejectDetailedOutlineBatchCandidateV1({
          scope,
          runId: batchPending.runId,
          candidate: batchPending,
        })
        setPendingBatchCandidate(null)
        enhanceAI.reset()
        return
      }
      await dismissCandidate(operation)
    } catch (error) {
      toast.error(detailUiToastFailure(error, 'errorReject'))
    }
  }, [dismissCandidate, enhanceAI, pendingBatchCandidate, project.id, toast])

  const totalWords = currentDetailed?.scenes.reduce((s, sc) => s + (sc.estimatedWords || 0), 0) ?? 0

  const summaryStatus = detailedOutlineSummaryStatus(currentDetailed, currentChapter?.summary || '')

  const markSynced = useCallback(async () => {
    if (!currentDetailed?.id || currentDetailed.lastUsedSummary === undefined || !currentChapter?.id) return
    try {
      await acknowledgeSummary(scope, {
        detailId: currentDetailed.id, outlineNodeId: currentChapter.id,
        previousSummary: currentDetailed.lastUsedSummary, summary: currentChapter.summary || '',
      })
    } catch (error) {
      toast.error({ render: renderProjectUiMessage(preserveProjectUiMessage(error, error instanceof Error ? error.message : new ProjectCopyText('/source_8de8e6bf35170723cdc6a09c', '细纲复核未保存，请重新核对。'))) })
    }
  }, [currentDetailed, currentChapter, acknowledgeSummary, scope, toast])

  // Phase 30.1: 批量生成细纲
  const [batchProgress, setBatchProgress] = useState<BatchProgress | null>(null)
  const batchAbortRef = useRef<AbortController | null>(null)

  useEffect(() => () => {
    batchAbortRef.current?.abort()
    const decide = batchDecisionRef.current
    if (decide) {
      batchDecisionRef.current = null
      decide('pause')
    }
  }, [])

  const handleBatchDetail = useCallback(async () => {
    const instructionLocale = getLang()
    if (batchProgress) return // 已在运行
    const readFailure = loadFailure?.cause ?? useDetailedOutlineStore.getState().loadFailure ?? useDetailedOutlineStore.getState().loadError
    if (!ready || loadFailure || useDetailedOutlineStore.getState().loadError) { toast.error(detailUiToastFailure(readFailure, 'errorBatchNotReady')); return }
    const ac = new AbortController()
    batchAbortRef.current = ac

    try {
      await flushPendingEditsV1()
      const frozenScope = await resolveScopeLike(scope)
      const result = await batchGenerateDetails({
        locale: instructionLocale,
        chapters: chapterNodes,
        existingDetails: detailedOutlines,
        scope: frozenScope,
        onCandidate: ({ chapter, candidate }) => new Promise(resolve => {
          setSelectedNodeId(chapter.id!)
          clearPendingCandidate()
          setPendingBatchCandidate(candidate)
          restoreEnhanced({
            output: candidate.output,
            operation: `batch-durable:${candidate.runId}:${candidate.outlineNodeId}`,
          })
          batchDecisionRef.current = resolve
        }),
        onSave: async (outlineNodeId, data) => {
          const adoption = await adoptDetailedPatch(outlineNodeId, data, scope)
          if (!adoption.written.length || adoption.typeErrors.length || adoption.fkErrors.length || adoption.skipped.length) {
            throw new DetailUiErrorV1('errorBatchWrite')
          }
        },
        onPostState: async outlineNodeId => {
          const row = await db.detailedOutlines.where('outlineNodeId').equals(outlineNodeId).first()
          return row ?? null
        },
        onProgress: setBatchProgress,
        signal: ac.signal,
      })

      if (!result.cancelled) {
        // 刷新列表
        await loadDetailed(scope)
      }
    } finally {
      batchAbortRef.current = null
      batchDecisionRef.current = null
      // 3 秒后清除进度信息
      setTimeout(() => setBatchProgress(null), 3000)
    }
  }, [adoptDetailedPatch, batchProgress, chapterNodes, clearPendingCandidate, detailedOutlines, loadDetailed, scope, restoreEnhanced, ready, loadFailure, toast])

  const handleBatchStop = useCallback(() => {
    batchAbortRef.current?.abort()
    const decide = batchDecisionRef.current
    if (decide) {
      batchDecisionRef.current = null
      decide('pause')
    }
  }, [])

  return (
    <div className="h-full flex flex-col md:flex-row">
      <DetailedOutlineSidebar
        chapters={chapterNodes}
        detailedOutlines={detailedOutlines}
        selectedNodeId={selectedNodeId}
        batchProgress={batchProgress}
        onSelect={nodeId => { void flushPendingEditsV1().then(() => setSelectedNodeId(nodeId)).catch(error => toast.error(detailUiToastFailure(error, 'errorSaveSelect'))) }}
        pendingNodeIds={new Set([...pendingNodeIds, ...[pendingDetailedCandidate?.candidate.outlineNodeId, pendingBatchCandidate?.outlineNodeId].filter((id): id is number => id != null)])}
        pendingStateUnknown={pendingReadFailure != null}
        onBatchStart={() => { void handleBatchDetail().catch(error => toast.error(detailUiToastFailure(error))) }}
        onBatchStop={handleBatchStop}
      />

      {/* 右侧：细纲编辑 */}
      <div
        {...initialRecordTargetAttributes(currentChapter?.id === initialNodeId, currentChapter?.id)}
        className={`flex-1 min-w-0 overflow-y-auto p-3 md:p-6 ${
          currentChapter?.id === initialNodeId ? INITIAL_RECORD_TARGET_CLASS : ''
        }`}
      >
        {pendingReadFailure && <MasterFailure className="mb-3 text-xs text-error" cause={pendingReadFailure.cause} message={detailUiFailureText(lang, pendingReadFailure.cause, pendingReadFailure.fallback)} />}
        {loadFailure ? <MasterFailure className="text-error" cause={loadFailure.cause} message={detailUiFailureText(lang, loadFailure.cause, loadFailure.fallback)}><button type="button" className="ml-2 underline" onClick={() => setLoadAttempt(value => value + 1)}>{u('retryDetails')}</button></MasterFailure> : !ready ? <p role="status">{u('loadingDetails')}</p> : !currentChapter ? (
          <div className="h-full flex items-center justify-center text-text-muted text-sm">
            {u('chooseChapter')}
          </div>
        ) : (
          <>
            {/* 章节头 */}
            <div className="mb-4">
              <h2 className="text-xl font-bold text-text-primary mb-1">📝 {currentChapter.title}</h2>
              <p className="text-sm text-text-muted">
                {currentChapter.summary || u('noChapterSummary')}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {onOpenOutline && <button type="button" className="text-xs text-accent" onClick={() => onOpenOutline(currentChapter.id!)}>{u('viewOutline')}</button>}
                {onOpenChapter && <button type="button" className="text-xs text-accent" onClick={() => onOpenChapter(currentChapter.id!)}>{u('writeChapter')}</button>}
              </div>
              {currentDetailed && currentDetailed.scenes.length > 0 && (
                <p className="text-xs text-text-muted mt-1">
                  {u('sceneCount', { count: currentDetailed.scenes.length })}{u('separator')}{u('lengthEstimated', { count: totalWords })}
                </p>
              )}
            </div>

            {/* Phase 30.3: 大纲变更警告 */}
            {summaryStatus === 'outdated' && (
              <div className="mb-3 flex items-start gap-2 bg-warning/10 border border-warning/30 rounded-lg px-3 py-2">
                <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-warning">{u('staleTitle')}</p>
                  <p className="text-[11px] text-text-muted mt-0.5">
                    {u('staleHelp')}
                  </p>
                </div>
                <button
                  onClick={() => { void markSynced().catch(error => toast.error(detailUiToastFailure(error))) }}
                  className="flex-shrink-0 text-[11px] px-2 py-0.5 rounded bg-warning/20 text-warning hover:bg-warning/30"
                >
                  {u('reviewed')}
                </button>
              </div>
            )}

            {/* 操作栏 */}
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <button
                onClick={() => { void addScene().catch(error => toast.error(detailUiToastFailure(error, 'errorAdd'))) }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-accent text-white text-sm rounded hover:bg-accent-hover"
              >
                <Plus className="w-4 h-4" /> {u('addScene')}
              </button>
              <button
                onClick={handleAIGenerate}
                disabled={isRecovering || !!finalizingOperation || ai.isStreaming || enhanceAI.isStreaming || !!pendingDetailedCandidate || !!pendingBatchCandidate}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-accent/10 text-accent text-sm rounded hover:bg-accent/20 disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" /> {u('generateScenes')}
              </button>
              <button
                onClick={handleEnhancedGenerate}
                disabled={isRecovering || !!finalizingOperation || ai.isStreaming || enhanceAI.isStreaming || !!pendingDetailedCandidate || !!pendingBatchCandidate}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-success/10 text-success text-sm rounded hover:bg-success/20 disabled:opacity-50"
              >
                <Wand2 className="w-4 h-4" /> {u('enhance')}
              </button>
            </div>

            {/* AI 输出 */}
            {(ai.output || ai.isStreaming || ai.error) && (
              <div className="mb-4">
                <AIStreamOutput
                  output={ai.output} isStreaming={ai.isStreaming} isFinalizing={finalizingOperation === 'scenes' && !ai.isStreaming} error={ai.error} tokenUsage={ai.tokenUsage}
                  editable={pendingDetailedCandidate?.candidate.operation === 'scenes'}
                  onStop={ai.stop}
                  onAccept={pendingDetailedCandidate?.candidate.operation === 'scenes'
                    ? text => handleAcceptDetailed('scenes', text)
                    : undefined}
                  onDismiss={pendingDetailedCandidate?.candidate.operation === 'scenes'
                    ? () => { void handleDismissDetailed('scenes') }
                    : undefined}
                  onRetry={handleAIGenerate}
                />
                {pendingDetailedCandidate?.candidate.operation === 'scenes'
                  && pendingDetailedCandidate.candidate.creativeArtifact && (
                  <CreativeArtifactSummary
                    artifact={pendingDetailedCandidate.candidate.creativeArtifact}
                    narrativeBrief={pendingDetailedCandidate.candidate.narrativeBrief}
                  />
                )}
              </div>
            )}

            {/* 完善细纲 AI 输出 */}
            {(enhancedOutput || enhanceAI.isStreaming || enhanceAI.error) && (
              <div className="mb-4">
                <AIStreamOutput
                  output={enhancedOutput} isStreaming={enhanceAI.isStreaming} isFinalizing={finalizingOperation === 'enhanced' && !enhanceAI.isStreaming} error={enhanceAI.error} tokenUsage={enhanceAI.tokenUsage}
                  editable={pendingDetailedCandidate?.candidate.operation === 'enhanced'}
                  onStop={enhanceAI.stop}
                  onAccept={currentBatchCandidate || pendingDetailedCandidate?.candidate.operation === 'enhanced'
                    ? text => handleAcceptDetailed('enhanced', text)
                    : undefined}
                  onDismiss={currentBatchCandidate || pendingDetailedCandidate?.candidate.operation === 'enhanced'
                    ? () => { void handleDismissDetailed('enhanced') }
                    : undefined}
                  onRetry={pendingBatchCandidate ? undefined : handleEnhancedGenerate}
                />
                {pendingDetailedCandidate?.candidate.operation === 'enhanced'
                  && pendingDetailedCandidate.candidate.creativeArtifact && (
                  <CreativeArtifactSummary
                    artifact={pendingDetailedCandidate.candidate.creativeArtifact}
                    narrativeBrief={pendingDetailedCandidate.candidate.narrativeBrief}
                  />
                )}
              </div>
            )}

            {/* D2: 增强字段展示 */}
            {currentDetailed && (
              currentDetailed.openingHook
              || currentDetailed.endingCliffhanger
              || currentDetailed.emotionArc
              || currentDetailed.prohibitions?.length
            ) && (
              <div className="mb-4 bg-bg-surface border border-border rounded-xl p-3 space-y-2">
                <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wide">{u('enhancedInfo')}</h3>
                {currentDetailed.openingHook && (
                  <div>
                    <span className="text-[10px] text-text-muted">{u('openingHook')}</span>
                    <p className="text-xs text-text-primary mt-0.5">{currentDetailed.openingHook}</p>
                  </div>
                )}
                {currentDetailed.endingCliffhanger && (
                  <div>
                    <span className="text-[10px] text-text-muted">{u('endingCliffhanger')}</span>
                    <p className="text-xs text-text-primary mt-0.5">{currentDetailed.endingCliffhanger}</p>
                  </div>
                )}
                <div className="flex items-center gap-4 text-xs">
                  {currentDetailed.sceneLocation && (
                    <span className="text-text-secondary">📍 {currentDetailed.sceneLocation}</span>
                  )}
                  {currentDetailed.emotionArc && (
                    <span className="text-text-secondary">{detailEmotionLabel(lang, currentDetailed.emotionArc)}</span>
                  )}
                  {currentDetailed.appearingCharacterIds && currentDetailed.appearingCharacterIds.length > 0 && (
                    <span className="text-text-secondary">
                      {u('characterCount', { count: currentDetailed.appearingCharacterIds.length })}
                    </span>
                  )}
                  {currentDetailed.foreshadowIds && currentDetailed.foreshadowIds.length > 0 && (
                    <span className="text-text-secondary">
                      {u('foreshadowCount', { count: currentDetailed.foreshadowIds.length })}
                    </span>
                  )}
                </div>
                {currentDetailed.prohibitions && currentDetailed.prohibitions.length > 0 && (
                  <div className="border-t border-border pt-2">
                    <span className="text-[10px] text-warning">{u('prohibitions')}</span>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-text-secondary">
                      {currentDetailed.prohibitions.map((item, index) => (
                        <li key={`${item}-${index}`}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* 场景列表 */}
            {!currentDetailed || currentDetailed.scenes.length === 0 ? (
              <div className="text-center py-12 text-text-muted text-sm">
                {u('emptyFull')}
              </div>
            ) : (
              <div className="space-y-3">
                {currentDetailed.scenes.map((s, idx) => (
                  <DetailedSceneCard
                    key={s.sceneId}
                    scene={s}
                    index={idx}
                    localSave={localSave}
                    onUpdate={(patch, expected, confirmation) => updateScene(s.sceneId, patch, expected, confirmation)}
                    onDelete={() => deleteScene(s.sceneId)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
