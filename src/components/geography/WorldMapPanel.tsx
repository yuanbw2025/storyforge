import { useNullableProjectMessageState, preserveProjectUiMessage } from '../../i18n/project-message-state'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
/**
 * WorldMapPanel — 世界地图主面板
 * 顶层容器：世界树导航 + AI 生成按钮 + Voronoi/2D/3D 切换 + Canvas + 属性编辑器
 */

import { useState, useMemo, useEffect, useLayoutEffect, useCallback, useRef, lazy, Suspense } from 'react'
import { Check, Sparkles, Loader2, RefreshCw, Map, Box, Globe, X } from 'lucide-react'
import { useWorldNodeStore } from '../../stores/world-node'
import { useWorldGroupStore } from '../../stores/world-group'
import { useAIConfigStore } from '../../stores/ai-config'
import WorldGroupSwitcher from '../world-group/WorldGroupSwitcher'
import {
  abandonWorldMapConfigRunV1,
  adoptWorldMapConfigCandidateV1,
  generateWorldMapConfigCandidateV1,
  readPendingWorldMapConfigCandidateV1,
  readRecoverableWorldMapConfigRunV1,
  rejectWorldMapConfigCandidateV1,
  type WorldMapConfigCandidateV1,
} from '../../lib/agent/run/world-map-config-durable'
import { resolveScopeLike } from '../../lib/workspace/scope'
import { atlasViewOwnerKey } from '../../lib/authoring/atlas-view-cache'
import type { Project, WorkspaceScope } from '../../lib/types'
import { applyWorldNodeChange, readWorldMapConfiguration, worldMapRevision, type WorldMapConfigurationChange } from '../../lib/world-map/authoring-commands'
import type { MapGenConfig } from '../../lib/world-map/engine'
import { indicateMapChanged, WORLD_MAP_CHANGED } from '../../lib/world-map/update-events'
import { registerMountedMapView, type MapViewMode, type MountedMapRenderer, type RegisterMapRenderer } from '../../lib/world-map/mounted-map-view'
import WorldTreeSidebar from './WorldTreeSidebar'

// Voronoi 地图引擎组件懒加载
const WorldMapVoronoi = lazy(() => import('./WorldMapVoronoi'))

interface Props {
  project: Project
}

const WorldAtlasPreview = lazy(() => import('./WorldAtlasPreview'))
type ViewMode = MapViewMode | 'saved'

export default function WorldMapPanel({ project }: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const { nodes, activeWorldId, loadNodes, ensureRootWorld } = useWorldNodeStore()
  const activeGroupId = useWorldGroupStore(s => s.activeGroupId)
  const aiConfig = useAIConfigStore(state => state.config)

  const atlasPreferred = new URLSearchParams(window.location.search).has('atlas')
  const [requestedView, setViewMode] = useState<ViewMode>('saved')

  // 当前活跃世界的 Voronoi 配置
  const activeNode = nodes.find(node => node.id === activeWorldId && node.projectId === project.id)
  const voronoiConfig = useMemo(() => activeNode ? readWorldMapConfiguration(activeNode) : undefined, [activeNode])
  const savedAtlas = Boolean(voronoiConfig?.atlasDraft || voronoiConfig?.atlasReference)
  const viewMode = requestedView === 'saved' ? (atlasPreferred || savedAtlas ? 'atlas' : 'voronoi') : requestedView
  const [scope, setScope] = useState<WorkspaceScope | null>(null)
  const [candidate, setCandidate] = useState<WorldMapConfigCandidateV1 | null>(null)
  const [runId, setRunId] = useState<number | null>(null)
  const [unsafeRunId, setUnsafeRunId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useNullableProjectMessageState(null)
  const [refreshCount, setRefreshCount] = useState(0)
  const modelInFlightNodeId = useRef<number | null>(null)
  const viewIdentity = useRef({})
  const rendererRef = useRef<MountedMapRenderer | undefined>(undefined)
  const registerRenderer = useCallback<RegisterMapRenderer>(renderer => {
    rendererRef.current = renderer
    return () => { if (rendererRef.current === renderer) rendererRef.current = undefined }
  }, [])

  // 多世界模式下世界树按世界组隔离；单世界传 null 走原逻辑
  const scopedGroupId = project.enableMultiWorld ? activeGroupId : null
  const activeNodeId = activeNode?.id
  const targetGroupId = activeNode?.worldGroupId ?? null
  const isCurrentTarget = (worldNodeId: number, worldGroupId: number | null) => {
    const current = useWorldNodeStore.getState()
    const node = current.nodes.find(item => item.id === worldNodeId)
    return current.activeWorldId === worldNodeId && node != null && (node.worldGroupId ?? null) === worldGroupId
      && (!project.enableMultiWorld || (useWorldGroupStore.getState().activeGroupId ?? null) === worldGroupId)
  }
  useLayoutEffect(() => {
    if (!scope || scope.projectId !== project.id || scope.worldId !== project.activeWorldId || scope.workId !== project.activeWorkId) return
    const inCurrentGroup = (nodeId: number) => useWorldNodeStore.getState().nodes.some(node => node.id === nodeId
      && node.projectId === scope.projectId && (!project.enableMultiWorld
        || (node.worldGroupId ?? null) === (useWorldGroupStore.getState().activeGroupId ?? null)))
    return registerMountedMapView({
      identity: viewIdentity.current,
      scope,
      read() {
        const current = useWorldNodeStore.getState()
        const node = current.nodes.find(item => item.id === current.activeWorldId)
        if (!activeNode?.id || !node?.id || node !== activeNode || !inCurrentGroup(node.id)) return undefined
        return { nodeId: node.id, mapRevision: worldMapRevision({ ...node, id: node.id }), mode: viewMode,
          renderer: rendererRef.current }
      },
      canSelect: inCurrentGroup,
      selectNode: id => useWorldNodeStore.getState().setActiveWorld(id),
      selectMode: setViewMode,
    })
  }, [scope, project.id, project.activeWorldId, project.activeWorkId, project.enableMultiWorld, activeNode, viewMode])

  // ── 初始化世界树（按世界组作用域） ──
  useEffect(() => {
    if (!project.id) return
    let cancelled = false
    void resolveScopeLike(project.id).then(async resolved => {
      await ensureRootWorld(resolved, scopedGroupId)
      await loadNodes(resolved, scopedGroupId)
      if (!cancelled) setScope(resolved)
    }).catch(reason => {
      if (!cancelled) setError(preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason)))
    })
    return () => { cancelled = true }
  }, [project.id, project.activeWorldId, project.activeWorkId, scopedGroupId, ensureRootWorld, loadNodes, setError])

  useEffect(() => {
    if (!scope) return
    const refresh = (event: Event) => {
      if ((event as CustomEvent<{ projectId: number }>).detail?.projectId !== scope.projectId) return
      void loadNodes(scope, scopedGroupId).then(() => setRefreshCount(count => count + 1))
        .catch(reason => setError(preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason))))
    }
    window.addEventListener(WORLD_MAP_CHANGED, refresh)
    return () => window.removeEventListener(WORLD_MAP_CHANGED, refresh)
  }, [scope, scopedGroupId, loadNodes, setError])

  useEffect(() => {
    setCandidate(null)
    setRunId(null)
    setUnsafeRunId(null)
    setError(null)
    if (!scope || !activeNodeId) return
    let cancelled = false
    void (async () => {
      try {
        const pending = await readPendingWorldMapConfigCandidateV1({
          scope,
          worldGroupId: targetGroupId,
          worldNodeId: activeNodeId,
        })
        if (cancelled) return
        if (pending) {
          setCandidate(pending.candidate)
          setRunId(pending.snapshot.run.id)
          return
        }
        if (modelInFlightNodeId.current === activeNodeId) return
        const recoverable = await readRecoverableWorldMapConfigRunV1({
          scope,
          worldGroupId: targetGroupId,
          worldNodeId: activeNodeId,
        })
        if (!cancelled && recoverable && !recoverable.safeToResume) {
          setUnsafeRunId(recoverable.snapshot.run.id)
          setError(new ProjectCopyText('/source_04d599eb8a95ed6819e3597a', '上次地图运行停在模型结果不可判定窗口，系统不会自动重试。请放弃后重新生成。'))
        }
      } catch (reason) {
        if (!cancelled) setError(preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason)))
      }
    })()
    return () => { cancelled = true }
  }, [activeNodeId, scope, targetGroupId, refreshCount, setError])

  // ── AI 生成地图 ─────────────────────────────────────────
  const handleGenerate = async () => {
    if (!scope || !activeNodeId || busy || candidate || unsafeRunId) return
    const targetWorldNodeId = activeNodeId
    const targetWorldGroupId = targetGroupId
    modelInFlightNodeId.current = targetWorldNodeId
    setBusy(true)
    setError(null)
    try {
      const generated = await generateWorldMapConfigCandidateV1({
        scope,
        worldGroupId: targetWorldGroupId,
        worldNodeId: targetWorldNodeId,
        aiConfig,
        atlasDraft: viewMode === 'atlas',
      })
      if (isCurrentTarget(targetWorldNodeId, targetWorldGroupId)) {
        setCandidate(generated.candidate)
        setRunId(generated.snapshot.run.id)
      }
    } catch (reason) {
      const recoverable = await readRecoverableWorldMapConfigRunV1({
        scope,
        worldGroupId: targetWorldGroupId,
        worldNodeId: targetWorldNodeId,
      }).catch(() => null)
      if (isCurrentTarget(targetWorldNodeId, targetWorldGroupId)) {
        setError(preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason)))
        if (recoverable && !recoverable.safeToResume) setUnsafeRunId(recoverable.snapshot.run.id)
      }
    } finally {
      if (modelInFlightNodeId.current === targetWorldNodeId) modelInFlightNodeId.current = null
      setBusy(false)
    }
  }

  const handleAcceptCandidate = async () => {
    if (!scope || runId == null || !candidate || busy) return
    const targetWorldNodeId = candidate.worldNodeId
    const targetWorldGroupId = candidate.worldGroupId
    setBusy(true)
    setError(null)
    try {
      const adopted = await adoptWorldMapConfigCandidateV1({
        scope,
        worldGroupId: targetWorldGroupId,
        runId,
      })
      useWorldNodeStore.setState(state => ({
        nodes: state.nodes.map(node => node.id === targetWorldNodeId
          ? { ...node, mapConfigJSON: adopted.candidate.mapConfigJSON }
          : node),
      }))
      if (isCurrentTarget(targetWorldNodeId, targetWorldGroupId)) {
        setCandidate(null)
        setRunId(null)
      }
    } catch (reason) {
      if (isCurrentTarget(targetWorldNodeId, targetWorldGroupId)) {
        setError(preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason)))
      }
    } finally {
      setBusy(false)
    }
  }

  const handleRejectCandidate = async () => {
    if (!scope || runId == null || busy) return
    const targetWorldNodeId = candidate?.worldNodeId ?? activeWorldId
    const targetWorldGroupId = candidate?.worldGroupId ?? targetGroupId
    if (targetWorldNodeId == null) return
    setBusy(true)
    setError(null)
    try {
      await rejectWorldMapConfigCandidateV1({ scope, worldGroupId: targetWorldGroupId, runId })
      if (isCurrentTarget(targetWorldNodeId, targetWorldGroupId)) {
        setCandidate(null)
        setRunId(null)
      }
    } catch (reason) {
      if (isCurrentTarget(targetWorldNodeId, targetWorldGroupId)) {
        setError(preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason)))
      }
    } finally {
      setBusy(false)
    }
  }

  const handleAbandonUnsafeRun = async () => {
    if (!scope || unsafeRunId == null || busy || activeWorldId == null) return
    const targetWorldNodeId = activeWorldId
    const targetWorldGroupId = targetGroupId
    setBusy(true)
    try {
      await abandonWorldMapConfigRunV1({ scope, runId: unsafeRunId })
      if (isCurrentTarget(targetWorldNodeId, targetWorldGroupId)) {
        setUnsafeRunId(null)
        setError(null)
      }
    } catch (reason) {
      if (isCurrentTarget(targetWorldNodeId, targetWorldGroupId)) {
        setError(preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason)))
      }
    } finally {
      setBusy(false)
    }
  }

  const handleMapConfigChange = useCallback(async (change: WorldMapConfigurationChange) => {
    if (!scope || !activeWorldId) throw new SfProjectCopyError("/source_87df88ab3f974ffcdbbd8571", '请先选择地图所属世界')
    if (!await applyWorldNodeChange(scope, { kind: 'config', id: activeWorldId, change })) {
      throw new SfProjectCopyError('/source_b5639e1b3b3f751de4604a46', '选中的地图已改变，请重新打开核对。')
    }
    indicateMapChanged(scope.projectId)
  }, [activeWorldId, scope])

  const saveReference = async (atlasReference: NonNullable<MapGenConfig['atlasReference']>) => {
    if (!scope || !activeNode?.id || !activeNode.mapConfigJSON) throw new SfProjectCopyError("/source_24406cb5ab81593003b42ee9", '地图配置尚未就绪。')
    const { saveAtlasReferenceV1 } = await import('../../lib/world-map/atlas/reference')
    if (!await saveAtlasReferenceV1(scope, { id: activeNode.id, mapConfigJSON: activeNode.mapConfigJSON }, atlasReference)) {
      throw new SfProjectCopyError("/source_92e8df45b30c915370a45898", '地图已改变或保存失败，请重新打开核对。')
    }
    if (isCurrentTarget(activeNode.id, targetGroupId)) await loadNodes(scope, scopedGroupId)
  }

  // ── 渲染 ─────────────────────────────────────────────────
  const generateButtonLabel = voronoiConfig ? getSfHelperCopy().text("/source_98138173d82f2428a7d53b98") : getSfHelperCopy().text("/source_03b8b1e08ec8833233ef85df")

  return (
    <div className="h-full flex flex-col">
      {/* 工具栏 */}
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <h2 className="text-xl font-bold text-text-primary flex items-center gap-2"><SfProjectMessage id="/source_4ba4924a07f093d3b801343b" params={{p0: (<Map className="w-5 h-5" />), p1: (activeNode && (
            <span className="text-sm font-normal text-text-muted ml-1">
              — {activeNode.icon} {activeNode.name}
            </span>
          ))}} /></h2>
        <div className="flex items-center gap-2">
          {/* 多世界：世界组切换（切换后整套世界树+地图跟随） */}
          {project.enableMultiWorld && <WorldGroupSwitcher />}
          {/* 视图切换 */}
          <div className="flex bg-bg-elevated rounded-lg p-0.5 border border-border">
            <button
              onClick={() => setViewMode('voronoi')}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded transition-colors ${
                viewMode === 'voronoi'
                  ? 'bg-accent text-white'
                  : 'text-text-muted hover:text-text-primary'
              }`}
            ><SfProjectMessage id="/source_0aa99498c39bcf6ee6628a6b" params={{p0: (<Globe className="w-3 h-3" />)}} /></button>
            <button type="button" aria-pressed={viewMode === 'atlas'} onClick={() => setViewMode('atlas')}
              className="px-2.5 py-1 text-xs rounded"><SfProjectMessage id="/source_1c973ec8e483d2ef6b419808" /></button>
            <button
              type="button"
              disabled
              title={sfProjectCopy.text("/source_522b7036d53e6be93158059a")}
              className="flex items-center gap-1 px-2.5 py-1 text-xs rounded transition-colors text-text-muted/50 cursor-not-allowed"
            ><SfProjectMessage id="/source_57955b778e45dc4909cdee17" params={{p0: (<Box className="w-3 h-3" />)}} /></button>
          </div>

          <button
            onClick={handleGenerate}
            disabled={busy || !scope || !activeWorldId || !!candidate || unsafeRunId != null}
            className="flex items-center gap-1.5 px-4 py-2 bg-accent text-white text-sm rounded-lg hover:bg-accent-hover disabled:opacity-50 transition-colors"
          >
            {busy ? (
              <><SfProjectMessage id="/source_2ab28917cfaccdbf7bdab910" params={{p0: (<Loader2 className="w-4 h-4 animate-spin" />)}} /></>
            ) : voronoiConfig ? (
              <>
                <RefreshCw className="w-4 h-4" />
                {generateButtonLabel}
              </>
            ) : (
              <><SfProjectMessage id="/source_2bd52a25fbab151b8e933aec" params={{p0: (<Sparkles className="w-4 h-4" />)}} /></>
            )}
          </button>
        </div>
      </div>

      {/* AI 错误提示 */}
      {error && (
        <div className="mb-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-400">
          {error}
          {unsafeRunId != null && (
            <button type="button" onClick={() => { void handleAbandonUnsafeRun() }} disabled={busy}
              className="ml-3 rounded px-2 py-1 text-xs text-red-300 hover:bg-red-400/10 disabled:opacity-50">
              <SfProjectMessage3 id="/source_e3c8d0fe0cc8188641a28039" /></button>
          )}
        </div>
      )}

      {candidate && voronoiConfig?.atlasReference && <p><SfProjectMessage id="/source_acab0adb5dea41f257b7e3ba" /></p>}
      {candidate && (
        <div className="mb-3 p-3 bg-accent/10 border border-accent/20 rounded-lg">
          <div className="text-xs text-amber-400 mb-1"><SfProjectMessage id="/source_fb67d28995aa546e76ffb6f6" /></div>
          <div className="text-sm text-text-primary mb-1">
            {candidate.mapConfig.mapName} · {candidate.mapConfig.atlasDraft ? <SfProjectMessage2 id="/source_32008837ad9e35078f3adc71" /> : sfProjectCopy.text('/source_b6f6af472720fc954755ffe8', { p0: candidate.mapConfig.stateCount ?? 0, p1: String(candidate.mapConfig.heightmapTemplate) })}
          </div>
          <div className="text-xs text-text-muted mb-2"><SfProjectMessage id="/source_bf63251494d35c911a57f17b" params={{p0: (candidate.mapConfig.spatialEntities?.length ?? 0), p1: (candidate.mapConfig.spatialRelations?.length ?? 0)}} /></div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => { void handleAcceptCandidate() }} disabled={busy}
              className="flex items-center gap-1 rounded bg-accent px-2 py-1 text-xs text-white hover:bg-accent-hover disabled:opacity-50"><SfProjectMessage id="/source_a0cced55f3a4112ae71b5cfa" params={{p0: (<Check className="h-3 w-3" />)}} /></button>
            <button type="button" onClick={() => { void handleRejectCandidate() }} disabled={busy}
              className="flex items-center gap-1 rounded px-2 py-1 text-xs text-text-muted hover:bg-bg-hover hover:text-text-primary disabled:opacity-50"><SfProjectMessage id="/source_56a551fa4d01de4bf7836a6e" params={{p0: (<X className="h-3 w-3" />)}} /></button>
          </div>
          <details className="mt-3"><summary><SfProjectMessage id="/source_cd6f96812fab125610e1641e" /></summary>
            <div className="h-[420px] mt-3"><Suspense fallback={<p><SfProjectMessage id="/source_7332477b2b9a091e1ebf3ab6" /></p>}>{candidate.mapConfig.atlasDraft ? <WorldAtlasPreview config={candidate.mapConfig}/> : <WorldMapVoronoi config={candidate.mapConfig} readOnly />}</Suspense></div>
            <pre className="text-xs whitespace-pre-wrap overflow-auto max-h-64">{JSON.stringify(candidate.mapConfig,null,2)}</pre>
          </details>
        </div>
      )}

      {/* 主内容区域：世界树 + 地图 */}
      <div className="flex-1 flex min-h-0 rounded-lg overflow-hidden border border-border">
        {/* 世界树侧边栏 */}
        <WorldTreeSidebar projectId={project.id!} />

        {/* 地图区域 — 奇幻 Voronoi 地图 */}
        <div className="flex-1 min-w-0">
          <Suspense fallback={
            <div className="w-full h-full flex items-center justify-center bg-[#1a1f2e]">
              <div className="text-center text-text-muted">
                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-accent" />
                <p className="text-sm"><SfProjectMessage id="/source_db1ac3a5dcb60ec5ea53d35e" /></p>
              </div>
            </div>
          }>
            {viewMode === 'atlas' && voronoiConfig
              ? <WorldAtlasPreview key={activeWorldId} config={voronoiConfig} onReference={saveReference} registerRenderer={registerRenderer}
                  paintNode={project.workspaceUid && activeNode?.id != null ? {
                    ownerKey: atlasViewOwnerKey(project.workspaceUid, activeNode.id),
                    worldNodeId: activeNode.id, expectedRevision: worldMapRevision({ ...activeNode, id: activeNode.id }),
                  } : undefined}
                  navigation={<select aria-label={sfProjectCopy.text("/source_7a134f96ddf4bf4ad661dcaf")} value={activeWorldId ?? ''}
                    className="bg-bg-base border border-border rounded px-2 py-1 max-w-64"
                    onChange={event => useWorldNodeStore.getState().setActiveWorld(Number(event.target.value))}>
                    {nodes.map(node => <option key={node.id} value={node.id}>{node.name}</option>)}
                  </select>}/>
              : <WorldMapVoronoi
              key={activeWorldId ?? 'default'}
              config={voronoiConfig}
              onConfigChange={handleMapConfigChange}
              registerRenderer={registerRenderer}
            />}
          </Suspense>
        </div>
      </div>
    </div>
  )
}
