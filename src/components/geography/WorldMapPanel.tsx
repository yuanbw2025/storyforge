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

import { useState, useMemo, useEffect, useCallback, useRef, lazy, Suspense } from 'react'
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
import type { Project, WorkspaceScope } from '../../lib/types'
import type { MapGenConfig } from '../../lib/world-map/engine'
import WorldTreeSidebar from './WorldTreeSidebar'

// Voronoi 地图引擎组件懒加载
const WorldMapVoronoi = lazy(() => import('./WorldMapVoronoi'))

interface Props {
  project: Project
}

const WorldAtlasPreview = lazy(() => import('./WorldAtlasPreview'))
type ViewMode = 'atlas' | 'voronoi' | 'saved'

export default function WorldMapPanel({ project }: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const { nodes, activeWorldId, loadNodes, ensureRootWorld, updateNode } = useWorldNodeStore()
  const activeGroupId = useWorldGroupStore(s => s.activeGroupId)
  const aiConfig = useAIConfigStore(state => state.config)

  const atlasPreferred = new URLSearchParams(window.location.search).has('atlas')
  const [requestedView, setViewMode] = useState<ViewMode>('saved')

  // 当前活跃世界的 Voronoi 配置
  const activeNode = nodes.find(node => node.id === activeWorldId)
  const configJSON = activeNode?.mapConfigJSON
  const voronoiConfig = useMemo<MapGenConfig | undefined>(() => {
    if (!configJSON) return undefined
    try { return JSON.parse(configJSON) } catch { return undefined }
  }, [configJSON])
  const savedAtlas = Boolean(voronoiConfig?.atlasDraft || voronoiConfig?.atlasReference)
  const viewMode = requestedView === 'saved' ? (atlasPreferred || savedAtlas ? 'atlas' : 'voronoi') : requestedView
  const [scope, setScope] = useState<WorkspaceScope | null>(null)
  const [candidate, setCandidate] = useState<WorldMapConfigCandidateV1 | null>(null)
  const [runId, setRunId] = useState<number | null>(null)
  const [unsafeRunId, setUnsafeRunId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useNullableProjectMessageState(null)
  const modelInFlightNodeId = useRef<number | null>(null)

  // 多世界模式下世界树按世界组隔离；单世界传 null 走原逻辑
  const scopedGroupId = project.enableMultiWorld ? activeGroupId : null
  const isCurrentTarget = (worldNodeId: number, worldGroupId: number | null) => (
    useWorldNodeStore.getState().activeWorldId === worldNodeId
    && (!project.enableMultiWorld
      || (useWorldGroupStore.getState().activeGroupId ?? null) === worldGroupId)
  )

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
  }, [project.id, scopedGroupId, ensureRootWorld, loadNodes, setError])

  useEffect(() => {
    setCandidate(null)
    setRunId(null)
    setUnsafeRunId(null)
    setError(null)
    if (!scope || !activeWorldId) return
    let cancelled = false
    void (async () => {
      try {
        const pending = await readPendingWorldMapConfigCandidateV1({
          scope,
          worldGroupId: scopedGroupId,
          worldNodeId: activeWorldId,
        })
        if (cancelled) return
        if (pending) {
          setCandidate(pending.candidate)
          setRunId(pending.snapshot.run.id)
          return
        }
        if (modelInFlightNodeId.current === activeWorldId) return
        const recoverable = await readRecoverableWorldMapConfigRunV1({
          scope,
          worldGroupId: scopedGroupId,
          worldNodeId: activeWorldId,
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
  }, [activeWorldId, scope, scopedGroupId, setError])

  // ── AI 生成地图 ─────────────────────────────────────────
  const handleGenerate = async () => {
    if (!scope || !activeWorldId || busy || candidate || unsafeRunId) return
    const targetWorldNodeId = activeWorldId
    const targetWorldGroupId = scopedGroupId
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
        worldGroupId: scopedGroupId,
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
    const targetWorldGroupId = candidate?.worldGroupId ?? scopedGroupId
    if (targetWorldNodeId == null) return
    setBusy(true)
    setError(null)
    try {
      await rejectWorldMapConfigCandidateV1({ scope, worldGroupId: scopedGroupId, runId })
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
    const targetWorldGroupId = scopedGroupId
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

  const handleMapConfigChange = useCallback(async (patch: Partial<MapGenConfig>) => {
    const nextConfig = { ...(voronoiConfig ?? {}), ...patch }
    if (!activeWorldId) throw new SfProjectCopyError("/source_87df88ab3f974ffcdbbd8571", '请先选择地图所属世界')
    await updateNode(activeWorldId, { mapConfigJSON: JSON.stringify(nextConfig) })
    // The scoped node store drives the active-node effect; do not apply a late
    // completion to another world selected while this write was in flight.
  }, [activeWorldId, updateNode, voronoiConfig])

  const saveReference = async (atlasReference: NonNullable<MapGenConfig['atlasReference']>) => {
    if (!scope || !activeNode?.id || !activeNode.mapConfigJSON) throw new SfProjectCopyError("/source_24406cb5ab81593003b42ee9", '地图配置尚未就绪。')
    const { adopt, hashAdoptFieldValueV1 } = await import('../../lib/registry/adopt')
    const mapConfigJSON = JSON.stringify({ ...JSON.parse(activeNode.mapConfigJSON), atlasReference })
    const result = await adopt({
      projectId: scope.projectId, scope, target: 'worldNodes', recordId: activeNode.id, mode: 'replace',
      data: { mapConfigJSON },
      compareAndSet: {
        kind: 'record-field-value-hash', field: 'mapConfigJSON',
        expectedHash: await hashAdoptFieldValueV1(activeNode.mapConfigJSON),
      },
    })
    if (!result.written.some(row => row.id === activeNode.id && row.fields.includes('mapConfigJSON'))) {
      throw new SfProjectCopyError("/source_92e8df45b30c915370a45898", '地图已改变或保存失败，请重新打开核对。')
    }
    if (isCurrentTarget(activeNode.id, scopedGroupId)) await loadNodes(scope, scopedGroupId)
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
              ? <WorldAtlasPreview key={activeWorldId} config={voronoiConfig} onReference={saveReference}
                  ownerKey={project.workspaceUid && activeWorldId != null ? project.workspaceUid + ':map:' + activeWorldId : undefined}
                  navigation={<select aria-label={sfProjectCopy.text("/source_7a134f96ddf4bf4ad661dcaf")} value={activeWorldId ?? ''}
                    className="bg-bg-base border border-border rounded px-2 py-1 max-w-64"
                    onChange={event => useWorldNodeStore.getState().setActiveWorld(Number(event.target.value))}>
                    {nodes.map(node => <option key={node.id} value={node.id}>{node.name}</option>)}
                  </select>}/>
              : <WorldMapVoronoi
              key={activeWorldId ?? 'default'}
              config={voronoiConfig}
              onConfigChange={handleMapConfigChange}
            />}
          </Suspense>
        </div>
      </div>
    </div>
  )
}
