import { workshopAdoptionFailureCauseV1 } from '../../i18n/outline-workshop-ui'
import { useTranslation } from '../../i18n'
import { detailUiTranslator, DetailUiErrorV1 } from '../../i18n/detail-ui-source'
import { detailUiFailureText, detailUiToastFailure, detailUiText, type DetailUiFailure } from '../../i18n/detail-ui'
import MasterFailure from '../agent/MasterFailure'
/**
 * 场景拆分面板 — 从 DetailedOutlinePanel 提取，可嵌入章节编辑页
 *
 * 展示并编辑某章节的细纲场景列表，支持 AI 一键拆场景。
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Plus, Sparkles, ChevronDown, ChevronRight, Wand2 } from 'lucide-react'
import { useDetailedOutlineStore } from '../../stores/detailed-outline'
import { useOutlineStore } from '../../stores/outline'
import { useCharacterStore } from '../../stores/character'
import { useForeshadowStore } from '../../stores/foreshadow'
import AIStreamOutput from '../shared/AIStreamOutput'
import { nanoid } from '../../lib/utils/id'
import { useToast } from '../shared/Toast'
import type { DetailedScene, Project, WorkspaceScope } from '../../lib/types'
import ChapterOutlineWorkshop from './ChapterOutlineWorkshop'
import { adoptChapterOutlineWorkshopResult } from '../../lib/outline/adopt-workshop'
import { registerOutlineWorkshopView } from '../../lib/outline/mounted-outline-workshop'
import { useDetailedOutlineGenerationController } from './useDetailedOutlineGenerationController'
import CreativeArtifactSummary from '../agent/CreativeArtifactSummary'
import DetailedSceneCard from './DetailedSceneCard'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'

interface Props {
  project: Project
  outlineNodeId: number
  chapterTitle: string
  chapterSummary: string
}

export default function ScenePanel({ project, outlineNodeId, chapterTitle, chapterSummary }: Props) {
  const { lang } = useTranslation(), u = detailUiTranslator(lang)
  const projectId = project.id!
  const scope = useMemo<WorkspaceScope>(() => ({ projectId, worldId: project.activeWorldId!, workId: project.activeWorkId! }), [projectId, project.activeWorldId, project.activeWorkId])
  const { detailedOutlines, loadAll, getOrCreate, editScene } = useDetailedOutlineStore()
  const nodes = useOutlineStore(state => state.nodes)
  const { characters, loadAll: loadCharacters } = useCharacterStore()
  const { foreshadows, loadAll: loadForeshadows } = useForeshadowStore()
  const toast = useToast()
  const [expanded, setExpanded] = useState(false)
  const [showWorkshop, setShowWorkshop] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [loadFailure, setLoadFailure] = useState<DetailUiFailure | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoaded(false); setLoadFailure(null)
    void Promise.all([loadAll(scope), loadCharacters(scope), loadForeshadows(scope)]).then(() => {
      const detailState = useDetailedOutlineStore.getState(), characterState = useCharacterStore.getState()
      if (detailState.loadError) throw detailState.loadFailure ?? new Error(detailState.loadError)
      if (characterState.loadError) throw characterState.loadFailure?.cause ?? new Error(characterState.loadError)
      if (active) setLoaded(true)
    }).catch(error => { if (active) setLoadFailure({ cause: error, fallback: 'errorLoadScenes' }) })
    return () => { active = false }
  }, [loadAll, loadCharacters, loadForeshadows, scope, loadAttempt])
  useEffect(() => { setShowWorkshop(false) }, [outlineNodeId])

  const detailed = detailedOutlines.find(d => d.workId === scope.workId && d.projectId === scope.projectId && d.outlineNodeId === outlineNodeId)
  const scenes = detailed?.scenes || []
  const hasScenes = scenes.length > 0
  const chapterNode = nodes.find(node => node.id === outlineNodeId && node.type === 'chapter')
  const validCharacterIds = useMemo(
    () => new Set(characters.map(character => character.id).filter((id): id is number => id != null)),
    [characters],
  )
  const validForeshadowIds = useMemo(
    () => new Set(foreshadows.map(item => item.id).filter((id): id is number => id != null)),
    [foreshadows],
  )
  const reloadDetailed = useCallback(async () => {
    await loadAll(scope)
    const failure = useDetailedOutlineStore.getState().loadError
    if (failure) throw useDetailedOutlineStore.getState().loadFailure ?? new Error(failure)
  }, [loadAll, scope])
  const setWorkshopOpen = useCallback((open: boolean) => {
    if (open) setExpanded(true)
    setShowWorkshop(open)
  }, [])
  const workshopAvailable = loaded && !loadFailure && Boolean(chapterNode)
  useLayoutEffect(() => {
    if (!workshopAvailable) return
    return registerOutlineWorkshopView({ scope, nodeId: outlineNodeId, instanceId: nanoid(), setOpen: setWorkshopOpen,
      refresh: reloadDetailed })
  }, [workshopAvailable, scope, outlineNodeId, setWorkshopOpen, reloadDetailed])
  const {
    ai,
    enhanceAI,
    isRecovering,
    finalizingOperation,
    pendingCandidate,
    generateScenes,
    generateEnhanced,
    acceptCandidate,
    dismissCandidate,
  } = useDetailedOutlineGenerationController({
    projectId,
    outlineNodeId,
    worldGroupId: chapterNode?.worldGroupId ?? null,
    chapterTitle,
    chapterSummary,
    currentDetailed: detailed,
    validCharacterIds,
    validForeshadowIds,
    reloadDetailed,
  })

  const ensureDetailed = async () => {
    return await getOrCreate(scope, outlineNodeId)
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
    await editScene(dt.id!, { kind: 'add', scene: newScene }, scope, chapterSummary)
    setExpanded(true)
  }

  const updateScene = async (sceneId: string, patch: Partial<DetailedScene>, expected?: Partial<DetailedScene>) => {
    if (!detailed) throw new DetailUiErrorV1('errorSceneNotReady')
    await editScene(detailed.id!, { kind: 'patch', sceneId, patch, expected }, scope, chapterSummary)
  }

  const deleteScene = async (sceneId: string) => {
    if (!detailed) throw new DetailUiErrorV1('errorSceneNotReady')
    await editScene(detailed.id!, { kind: 'remove', sceneId }, scope, chapterSummary)
  }

  const handleAIGenerate = async () => {
    try {
      setExpanded(true)
      await generateScenes()
    } catch (error) {
      toast.error(detailUiToastFailure(error, 'errorGenerateScenes'))
    }
  }

  const handleEnhancedGenerate = async () => {
    try {
      setExpanded(true)
      await generateEnhanced()
    } catch (error) {
      toast.error(detailUiToastFailure(error, 'errorGenerateEnhanced'))
    }
  }

  const totalWords = scenes.reduce((s, sc) => s + (sc.estimatedWords || 0), 0)

  const handleAdoptWorkshop = async (raw: string): Promise<boolean> => {
    const result = await adoptChapterOutlineWorkshopResult({
      raw,
      projectId,
      scope,
      outlineNodeId,
      chapterSummary,
      validCharacterIds: new Set(
        characters.map(character => character.id).filter((id): id is number => id != null),
      ),
      validForeshadowIds: new Set(
        foreshadows.map(item => item.id).filter((id): id is number => id != null),
      ),
    })
    if (!result.ok) {
      toast.error(detailUiToastFailure(workshopAdoptionFailureCauseV1(result), 'errorWorkshopAdopt'))
      return false
    }
    await loadAll(projectId)
    toast.success({ render: detailUiText('adoptWorkshopSuccess', { scenes: result.sceneCount, prohibitions: result.prohibitionCount }) })
    return true
  }

  if (loadFailure) return <MasterFailure className="text-xs text-error" cause={loadFailure.cause} message={detailUiFailureText(lang, loadFailure.cause, loadFailure.fallback)}><button type="button" className="ml-2 underline" onClick={() => setLoadAttempt(value => value + 1)}>{u('retryScenes')}</button></MasterFailure>
  if (!loaded) return <p role="status" className="text-xs text-text-muted">{u('loadingScenes')}</p>
  return (
    <div className="border border-border rounded-lg overflow-hidden">
      {/* 折叠头 */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 px-3 py-2 bg-bg-elevated hover:bg-bg-hover transition-colors text-left"
      >
        {expanded ? <ChevronDown className="w-4 h-4 text-text-muted" /> : <ChevronRight className="w-4 h-4 text-text-muted" />}
        <span className="text-sm font-medium text-text-primary">{u('title')}</span>
        {hasScenes && (
          <span className="text-xs text-text-muted">
            {u('sceneCount', { count: scenes.length })}{u('separator')}{u('lengthApprox', { count: totalWords })}
          </span>
        )}
        <div className="flex-1" />
        <span onClick={e => { e.stopPropagation(); void addScene().catch(error => toast.error(detailUiToastFailure(error, 'errorAdd'))) }}
          className="p-1 text-text-muted hover:text-accent rounded" title={u('addScene')}>
          <Plus className="w-3.5 h-3.5" />
        </span>
        <span onClick={e => { e.stopPropagation(); handleAIGenerate() }}
          className={`p-1 text-text-muted hover:text-accent rounded ${isRecovering || finalizingOperation || ai.isStreaming || enhanceAI.isStreaming || pendingCandidate ? 'opacity-50 pointer-events-none' : ''}`}
          title={u('generateScenes')}>
          <Sparkles className="w-3.5 h-3.5" />
        </span>
        <span
          onClick={event => {
            event.stopPropagation()
            setWorkshopOpen(!showWorkshop)
          }}
          className="p-1 text-text-muted hover:text-purple-500 rounded"
          title={u('workshop')}
        >
          <Wand2 className="w-3.5 h-3.5" />
        </span>
      </button>

      {/* 展开内容 */}
      {expanded && (
        <div className="p-3 space-y-3 bg-bg-surface">
          {showWorkshop && chapterNode && (
            <ChapterOutlineWorkshop
              key={chapterNode.id}
              project={project}
              scope={scope}
              chapter={chapterNode}
              nodes={nodes}
              characters={characters}
              onAdopt={handleAdoptWorkshop}
              onClose={() => setWorkshopOpen(false)}
            />
          )}

          {detailed?.prohibitions && detailed.prohibitions.length > 0 && (
            <div className="rounded border border-warning/30 bg-warning/10 p-2 text-[11px] text-text-secondary">
              <span className="font-medium text-warning">{u('prohibitionsPrefix')}</span>
              {detailed.prohibitions.join(u('listSeparator'))}
            </div>
          )}
          {/* AI 输出 */}
          {(ai.output || ai.isStreaming || ai.error) && (
            <div>
              <AIStreamOutput
                output={ai.output} isStreaming={ai.isStreaming} isFinalizing={finalizingOperation === 'scenes' && !ai.isStreaming} error={ai.error} tokenUsage={ai.tokenUsage}
                editable={pendingCandidate?.candidate.operation === 'scenes'}
                onStop={ai.stop}
                onAccept={pendingCandidate?.candidate.operation === 'scenes' ? async (text) => {
                  try {
                    if (await acceptCandidate('scenes', text)) toast.success({ render: detailUiText('adoptScenesSuccess') })
                  } catch (err) {
                    console.error('[ScenePanel] 采纳失败:', err)
                    toast.error(detailUiToastFailure(err, 'errorAdoptScenes'))
                  }
                } : undefined}
                onDismiss={pendingCandidate?.candidate.operation === 'scenes'
                  ? () => { void dismissCandidate('scenes').catch(error => { toast.error(detailUiToastFailure(error, 'errorReject')) }) }
                  : undefined}
                onRetry={handleAIGenerate}
              />
              {pendingCandidate?.candidate.operation === 'scenes'
                && pendingCandidate.candidate.creativeArtifact && (
                <CreativeArtifactSummary
                  artifact={pendingCandidate.candidate.creativeArtifact}
                  narrativeBrief={pendingCandidate.candidate.narrativeBrief}
                />
              )}
            </div>
          )}

          {(enhanceAI.output || enhanceAI.isStreaming || enhanceAI.error) && (
            <div>
              <AIStreamOutput
                output={enhanceAI.output}
                isStreaming={enhanceAI.isStreaming}
                isFinalizing={finalizingOperation === 'enhanced' && !enhanceAI.isStreaming}
                error={enhanceAI.error}
                tokenUsage={enhanceAI.tokenUsage}
                editable={pendingCandidate?.candidate.operation === 'enhanced'}
                onStop={enhanceAI.stop}
                onAccept={pendingCandidate?.candidate.operation === 'enhanced' ? async text => {
                  try {
                    if (await acceptCandidate('enhanced', text)) toast.success({ render: detailUiText('adoptEnhancedSuccess') })
                  } catch (error) {
                    toast.error(detailUiToastFailure(error, 'errorAdoptEnhanced'))
                  }
                } : undefined}
                onDismiss={pendingCandidate?.candidate.operation === 'enhanced'
                  ? () => { void dismissCandidate('enhanced').catch(error => { toast.error(detailUiToastFailure(error, 'errorReject')) }) }
                  : undefined}
                onRetry={handleEnhancedGenerate}
              />
              {pendingCandidate?.candidate.operation === 'enhanced'
                && pendingCandidate.candidate.creativeArtifact && (
                <CreativeArtifactSummary
                  artifact={pendingCandidate.candidate.creativeArtifact}
                  narrativeBrief={pendingCandidate.candidate.narrativeBrief}
                />
              )}
            </div>
          )}

          {/* 场景列表 */}
          {scenes.length === 0 ? (
            <div className="text-center py-6 text-text-muted text-xs">
              {u('emptyQuick')}
            </div>
          ) : (
            scenes.map((scene, index) => (
              <DetailedSceneCard key={scene.sceneId} scene={scene} index={index}
                onUpdate={(patch, expected) => updateScene(scene.sceneId, patch, expected)}
                onDelete={() => deleteScene(scene.sceneId)} />
            ))
          )}
        </div>
      )}
    </div>
  )
}
