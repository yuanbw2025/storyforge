/**
 * WorldMapVoronoi — Voronoi 地图引擎 Canvas 组件
 * 调用 generateMap + renderMap，支持缩放/拖拽 + 渲染配置
 */

import { useRef, useEffect, useLayoutEffect, useState, useCallback, useMemo } from 'react'
import { Loader2, RefreshCw, Download, Info, Settings2, Map } from 'lucide-react'
import { generateMap, renderMap, STYLE_PRESET_LABELS } from '../../lib/world-map/engine'
import { BIOMES } from '../../lib/world-map/engine/climate'
import { createVoronoiPng, DEFAULT_VORONOI_MAP_LAYERS } from '../../lib/world-map/png-export'
import type { WorldMapConfigurationChange } from '../../lib/world-map/authoring-commands'
import type { RegisterMapRenderer, VoronoiRenderSummary } from '../../lib/world-map/mounted-map-view'
import type {
  MapGenConfig, VoronoiMapData, MapStylePreset, LayerVisibility,
} from '../../lib/world-map/engine'

interface Props {
  config?: Partial<MapGenConfig>
  onMapGenerated?: (data: VoronoiMapData) => void
  onConfigChange?: (change: WorldMapConfigurationChange) => void | Promise<void>
  readOnly?: boolean
  registerRenderer?: RegisterMapRenderer
}

// ── 图层名称 ──
const LAYER_LABELS: Record<keyof LayerVisibility, string> = {
  terrain: '地形',
  coastlines: '海岸线',
  rivers: '河流',
  borders: '国界',
  provinces: '省界',
  roads: '道路',
  stateLabels: '国名',
  burgIcons: '城镇',
  burgLabels: '地名',
  scaleBar: '比例尺',
  vignette: '暗角',
}

export default function WorldMapVoronoi({ config, onMapGenerated, onConfigChange, readOnly = false, registerRenderer }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const offscreenRef = useRef<HTMLCanvasElement | null>(null)
  const viewIdentity = useRef({})
  const renderedConfig = useRef<MapGenConfig | undefined>(undefined)

  const [mapData, setMapData] = useState<VoronoiMapData | null>(null)
  const mapDataRef = useRef<VoronoiMapData | null>(null)
  const mapSummary = useMemo<VoronoiRenderSummary | null>(() => mapData && {
    mapName: mapData.name,
    stateCount: mapData.states.filter(state => state.i > 0).length,
    settlementCount: mapData.burgs.filter(burg => burg.i > 0).length,
    riverCount: mapData.rivers.length,
    roadCount: mapData.roads.length,
    scaleResolution: mapData.scaleResolution ?? null,
    spatialIssueCount: mapData.spatialDiagnostics?.violations.length ?? 0,
  }, [mapData])
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const regenerate = async () => {
    if (!onConfigChange || saving || generating) return
    setSaving(true); setError(null)
    try {
      // Persist the exact random seed before rendering it, so refresh reproduces
      // the author's confirmed map. Failed writes keep the previous map visible.
      await onConfigChange({ action: 'regenerate' })
    } catch (cause) { setError(`保存地图失败：${cause instanceof Error ? cause.message : String(cause)}`) }
    finally { setSaving(false) }
  }

  const vpRef = useRef({ scale: 1, offsetX: 0, offsetY: 0 })
  const [scalePercent, setScalePercent] = useState(100)

  const [kmPerPixel, setKmPerPixel] = useState(1)
  const kmPerPixelRef = useRef(1)

  const [showLegend, setShowLegend] = useState(false)
  const [showSettings, setShowSettings] = useState(false)

  // ── 渲染配置（不影响生成，只影响画面） ──
  const [stylePreset, setStylePreset] = useState<MapStylePreset>(config?.stylePreset || 'topographic')
  const [layers, setLayers] = useState<LayerVisibility>({
    ...DEFAULT_VORONOI_MAP_LAYERS,
  })

  const stylePresetRef = useRef(stylePreset)
  const layersRef = useRef(layers)
  stylePresetRef.current = stylePreset
  layersRef.current = layers

  // 生成配置（heightmapTemplate / namingStyle 由 AI 决定，从 config prop 传入）
  const configKey = useMemo(() => JSON.stringify(config || {}), [config])
  const mergedConfig = useMemo<MapGenConfig>(
    () => ({ width: 1200, height: 800, ...config }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configKey],
  )

  const renderAttempt = useRef(0)
  const scheduledRender = useRef<{ frame?: number; timer?: number } | undefined>(undefined)
  const retrySettlement = useRef<((applied: boolean) => void) | undefined>(undefined)
  const settleRetry = useCallback((applied: boolean) => {
    const resolve = retrySettlement.current
    retrySettlement.current = undefined
    resolve?.(applied)
  }, [])
  const cancelScheduledRender = useCallback(() => {
    const scheduled = scheduledRender.current
    scheduledRender.current = undefined
    if (scheduled?.frame !== undefined) cancelAnimationFrame(scheduled.frame)
    if (scheduled?.timer !== undefined) clearTimeout(scheduled.timer)
  }, [])
  useLayoutEffect(() => () => {
    cancelScheduledRender()
    settleRetry(false)
  }, [cancelScheduledRender, settleRetry, mergedConfig, registerRenderer])

  // ── 生成地图 ──
  const doGenerate = useCallback(
    (cfg: MapGenConfig) => {
      cancelScheduledRender()
      setGenerating(true)
      setError(null)
      const scheduled: { frame?: number; timer?: number } = {}
      scheduledRender.current = scheduled
      const render = () => {
        scheduledRender.current = undefined
        renderAttempt.current++
        try {
          const t0 = performance.now()
          const data = generateMap(cfg)
          console.log(`[WorldMapVoronoi] Generated in ${Math.round(performance.now() - t0)}ms (${data.cells.length} cells)`)
          const resolvedKmPerPixel = data.scaleResolution?.kmPerPixel ?? cfg.kmPerPixel ?? 1
          kmPerPixelRef.current = resolvedKmPerPixel
          setKmPerPixel(resolvedKmPerPixel)

          const dpr = window.devicePixelRatio || 1
          const renderScale = Math.min(dpr, 3)
          const offscreen = document.createElement('canvas')
          renderMap(offscreen, data, {
            scale: renderScale,
            kmPerPixel: kmPerPixelRef.current,
            stylePreset: stylePresetRef.current,
            layers: layersRef.current,
          })
          offscreenRef.current = offscreen
          renderedConfig.current = cfg
          mapDataRef.current = data
          setMapData(data)
          setGenerating(false)
          onMapGenerated?.(data)
        } catch (e) {
          console.error('[WorldMapVoronoi] Generation failed:', e)
          setError(e instanceof Error ? e.message : String(e))
          setGenerating(false)
        }
      }
      scheduled.frame = requestAnimationFrame(() => { scheduled.timer = window.setTimeout(render, 50) })
    },
    [onMapGenerated, cancelScheduledRender],
  )
  const retryRender = useCallback(() => {
    if (!scheduledRender.current) doGenerate(mergedConfig)
  }, [doGenerate, mergedConfig])

  // 仅在有 AI 生成的配置时才自动生成地图
  // 没有配置（首次打开、尚未点 AI 生成）时显示空状态
  useEffect(() => {
    if (config && Object.keys(config).length > 0) {
      doGenerate(mergedConfig)
    } else {
      setGenerating(false)
    }
  }, [configKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── 绘制到显示 canvas ──
  const paint = useCallback(() => {
    const canvas = canvasRef.current
    const offscreen = offscreenRef.current
    const container = containerRef.current
    if (!canvas || !offscreen || !container) return

    const dpr = window.devicePixelRatio || 1
    const cw = container.clientWidth, ch = container.clientHeight
    if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
      canvas.width = cw * dpr; canvas.height = ch * dpr
      canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px'
    }

    const ctx = canvas.getContext('2d')!
    const vp = vpRef.current
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#1a1f2e'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.scale(dpr, dpr)
    ctx.scale(vp.scale, vp.scale)
    ctx.translate(-vp.offsetX, -vp.offsetY)

    const md = mapDataRef.current
    const mapW = md?.width || offscreen.width
    const mapH = md?.height || offscreen.height
    ctx.drawImage(offscreen, 0, 0, offscreen.width, offscreen.height, 0, 0, mapW, mapH)
  }, [])

  // ── 重新渲染（不重新生成） ──
  const rerender = useCallback(() => {
    const md = mapDataRef.current
    if (!md) return
    const dpr = window.devicePixelRatio || 1
    const offscreen = document.createElement('canvas')
    renderMap(offscreen, md, {
      scale: Math.min(dpr, 3),
      kmPerPixel: kmPerPixelRef.current,
      stylePreset: stylePresetRef.current,
      layers: layersRef.current,
    })
    offscreenRef.current = offscreen
    paint()
  }, [paint])

  useLayoutEffect(() => {
    if (!mapData) return
    const container = containerRef.current
    if (!container) return
    const cw = container.clientWidth, ch = container.clientHeight
    const fitScale = Math.min(cw / mapData.width, ch / mapData.height, 1)
    vpRef.current = { scale: fitScale, offsetX: -(cw / fitScale - mapData.width) / 2, offsetY: -(ch / fitScale - mapData.height) / 2 }
    setScalePercent(Math.round(fitScale * 100))
    paint()
  }, [mapData, paint])

  useEffect(() => {
    const onResize = () => paint()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [paint])

  const panBy = useCallback((x: number, y: number) => {
    const view = vpRef.current
    view.offsetX -= x / view.scale
    view.offsetY -= y / view.scale
    paint()
  }, [paint])

  const zoomAt = useCallback((factor: number, x: number, y: number) => {
    const view = vpRef.current
    const worldX = view.offsetX + x / view.scale
    const worldY = view.offsetY + y / view.scale
    const scale = Math.max(0.2, Math.min(8, view.scale * factor))
    view.scale = scale
    view.offsetX = worldX - x / scale
    view.offsetY = worldY - y / scale
    setScalePercent(Math.round(scale * 100))
    paint()
  }, [paint])
  const wheelZoomAt = useCallback((direction: 'in' | 'out', x: number, y: number) => {
    zoomAt(direction === 'in' ? 1.15 : 1 / 1.15, x, y)
  }, [zoomAt])

  // ── 交互 ──
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let dragging = false, lastX = 0, lastY = 0

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = canvas.getBoundingClientRect()
      wheelZoomAt(e.deltaY < 0 ? 'in' : 'out', e.clientX - rect.left, e.clientY - rect.top)
    }
    const onDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId) }
    const onMove = (e: PointerEvent) => {
      if (!dragging) return
      panBy(e.clientX - lastX, e.clientY - lastY)
      lastX = e.clientX; lastY = e.clientY
    }
    const onUp = () => { dragging = false }

    canvas.addEventListener('wheel', onWheel, { passive: false })
    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)
    return () => {
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
    }
  }, [panBy, wheelZoomAt])

  const handleZoom = useCallback((delta: number) => {
    const container = containerRef.current
    if (!container) return
    zoomAt(delta > 0 ? 1.3 : 1 / 1.3, container.clientWidth / 2, container.clientHeight / 2)
  }, [zoomAt])

  const handleFitView = useCallback(() => {
    if (!mapData) return
    const container = containerRef.current; if (!container) return
    const cw = container.clientWidth, ch = container.clientHeight
    const fitScale = Math.min(cw / mapData.width, ch / mapData.height, 1)
    vpRef.current = { scale: fitScale, offsetX: -(cw / fitScale - mapData.width) / 2, offsetY: -(ch / fitScale - mapData.height) / 2 }
    setScalePercent(Math.round(fitScale * 100)); paint()
  }, [mapData, paint])

  const handleKmPerPixelChange = useCallback(async (newVal: number) => {
    if (saving || generating) return
    setSaving(true)
    try {
    await onConfigChange?.({ action: 'scale', kmPerPixel: newVal })
    kmPerPixelRef.current = newVal
    setKmPerPixel(newVal)
    const current = mapDataRef.current
    if (current) {
      const next: VoronoiMapData = {
        ...current,
        scaleResolution: {
          kmPerPixel: newVal,
          source: 'manual',
          travelEstimate: false,
          anchorCount: 1,
        },
      }
      mapDataRef.current = next
      setMapData(next)
    }
    rerender()
    } catch (cause) {setError(`保存比例尺失败：${cause instanceof Error ? cause.message : String(cause)}`)}
    finally {setSaving(false)}
  }, [onConfigChange, rerender, saving, generating])

  const changeLayer = useCallback((key: keyof LayerVisibility, visible: boolean) => {
    setLayers(prev => {
      const next = { ...prev, [key]: visible }
      layersRef.current = next
      requestAnimationFrame(() => rerender())
      return next
    })
  }, [rerender])

  const handleStyleChange = useCallback((preset: MapStylePreset) => {
    setStylePreset(preset); stylePresetRef.current = preset
    requestAnimationFrame(() => rerender())
  }, [rerender])

  // ── 导出 ──
  const exportPng = useCallback(() => {
    const data = mapDataRef.current
    if (!data) return undefined
    return createVoronoiPng(data, { kmPerPixel: kmPerPixelRef.current, stylePreset: stylePresetRef.current, layers: layersRef.current })
  }, [])

  const [exporting, setExporting] = useState(false)
  const handleExportHD = useCallback(() => {
    if (!mapData || exporting) return
    setExporting(true)
    requestAnimationFrame(() => setTimeout(() => {
      void Promise.resolve().then(exportPng).then(result => {
          if (!result) throw new Error('地图尚未生成。')
          const { blob, filename } = result
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = filename
          a.click()
          window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        }).catch(() => setError('无法导出地图 PNG。')).finally(() => setExporting(false))
    }, 50))
  }, [mapData, exporting, exportPng])

  useLayoutEffect(() => {
    if (!registerRenderer) return
    const ready = Boolean(mapData && !generating && !saving && !error && renderedConfig.current === mergedConfig)
    const phase = generating ? 'rendering' : error ? 'failed' : ready ? 'ready' : 'empty'
    const attempt = renderAttempt.current
    const unregister = registerRenderer({
      identity: viewIdentity.current,
      source: mapData ?? undefined,
      read() {
        const { scale, offsetX, offsetY } = vpRef.current
        const bounds = canvasRef.current?.getBoundingClientRect()
        return { kind: 'voronoi', ready, phase, renderAttempt: attempt, style: stylePreset, layers, summary: ready ? mapSummary : null,
          panels: { settings: showSettings, legend: showLegend },
          viewport: { zoom: scale, x: -offsetX * scale, y: -offsetY * scale,
            width: bounds?.width ?? 0, height: bounds?.height ?? 0 } }
      },
      prepare(change) {
        if (change.action === 'retry-render') {
          if (phase !== 'failed') return
          return () => {
            if (renderAttempt.current !== attempt || scheduledRender.current || retrySettlement.current) return Promise.resolve(false)
            return new Promise<boolean>(resolve => {
              retrySettlement.current = resolve
              retryRender()
            })
          }
        }
        if (!ready) return
        switch (change.action) {
          case 'zoom': return () => handleZoom(change.direction === 'in' ? 1 : -1)
          case 'zoom-at': {
            const bounds = canvasRef.current?.getBoundingClientRect()
            if (!bounds?.width || !bounds.height) return
            return () => wheelZoomAt(change.direction, change.anchorX * bounds.width, change.anchorY * bounds.height)
          }
          case 'pan': return () => panBy(change.x, change.y)
          case 'fit': return handleFitView
          case 'style': return Object.prototype.hasOwnProperty.call(STYLE_PRESET_LABELS, change.style)
            ? () => handleStyleChange(change.style as MapStylePreset) : undefined
          case 'layer': return Object.prototype.hasOwnProperty.call(LAYER_LABELS, change.layer)
            ? () => changeLayer(change.layer as keyof LayerVisibility, change.visible) : undefined
          case 'panel':
            if (change.panel === 'settings') return () => setShowSettings(change.open)
            if (change.panel === 'legend') return () => setShowLegend(change.open)
        }
      },
      exportPng: () => ready ? exportPng() : undefined,
    })
    if (!generating) settleRetry(true)
    return unregister
  }, [registerRenderer, mapData, mapSummary, generating, saving, error, mergedConfig, stylePreset, layers, showSettings, showLegend,
    exportPng, handleZoom, wheelZoomAt, panBy, handleFitView, handleStyleChange, changeLayer, retryRender, settleRetry])

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[400px] bg-[#1a1f2e] overflow-hidden">
      {/* 空状态：尚未生成地图 */}
      {!mapData && !generating && !error && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#1a1f2e]">
          <div className="text-center max-w-sm text-text-muted">
            <Map className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-sm mb-1">还没有地图数据</p>
            <p className="text-xs opacity-60">
              点击右上角「AI 生成地图」，系统会根据世界观设定自动生成。
              <br />先在「世界起源」「自然环境」中填写内容，效果更好。
            </p>
          </div>
        </div>
      )}

      {generating && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#1a1f2e]">
          <div className="text-center text-text-muted">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 text-accent" />
            <p className="text-sm">正在生成地图...</p>
          </div>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#1a1f2e]">
          <div className="text-center text-red-400 max-w-sm">
            <p className="text-sm mb-3">生成失败</p>
            <p className="text-xs text-text-muted mb-4">{error}</p>
            <button onClick={retryRender} className="px-4 py-2 bg-accent text-white text-sm rounded-lg hover:bg-accent-hover">重试</button>
          </div>
        </div>
      )}

      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* 信息栏 */}
      {mapSummary && !generating && (
        <div role="region" aria-label="地图渲染信息" className="absolute top-3 left-3 text-xs bg-[#1e2230] text-gray-300 rounded-lg px-2.5 py-1.5 shadow-lg border border-gray-700/50 space-y-0.5">
          <div className="font-medium text-white">{mapSummary.mapName}</div>
          <div className="text-gray-400">
            {mapSummary.stateCount} 国 ·{' '}
            {mapSummary.settlementCount} 城 ·{' '}
            {mapSummary.riverCount} 河 ·{' '}
            {mapSummary.roadCount} 路
          </div>
          {mapSummary.scaleResolution && (
            <div className="text-gray-500">
              比例尺：{scaleSourceLabel(mapSummary.scaleResolution.source)}
              {mapSummary.scaleResolution.travelEstimate ? '（旅行里程估算）' : ''}
            </div>
          )}
          {mapSummary.spatialIssueCount > 0 && (
            <div className="text-amber-400">
              {mapSummary.spatialIssueCount} 条空间关系存在冲突
            </div>
          )}
        </div>
      )}

      {/* 右上角按钮 */}
      {mapData && !generating && (
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <button
            aria-expanded={showSettings}
            onClick={() => setShowSettings(v => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg shadow-lg border transition-colors ${
              showSettings
                ? 'bg-accent text-white border-accent'
                : 'bg-[#1e2230] text-gray-300 border-gray-700/50 hover:text-white hover:border-gray-600'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            设置
          </button>
          <button
            onClick={handleExportHD}
            disabled={exporting}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1e2230] text-gray-300 hover:text-white text-xs rounded-lg shadow-lg border border-gray-700/50 hover:border-gray-600 transition-colors disabled:opacity-50"
          >
            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            {exporting ? '导出中...' : '导出高清'}
          </button>
          {!readOnly && <button
            onClick={() => void regenerate()}
            disabled={saving || generating || !onConfigChange}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1e2230] text-gray-300 hover:text-white text-xs rounded-lg shadow-lg border border-gray-700/50 hover:border-gray-600 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {saving ? '正在保存…' : '重新生成'}
          </button>}
        </div>
      )}

      {/* 设置面板 — 只有渲染选项 */}
      {mapData && !generating && showSettings && (
        <div className="absolute top-12 right-3 bg-[#1e2230] rounded-lg shadow-xl border border-gray-700/50 p-3 w-52 max-h-[75vh] overflow-y-auto z-20">
          <h4 className="text-[11px] font-medium text-white mb-3">渲染设置</h4>

          {/* 渲染风格 */}
          <div className="mb-3">
            <label className="text-[10px] text-gray-400 block mb-1.5">渲染风格</label>
            <div className="grid grid-cols-2 gap-1">
              {(Object.entries(STYLE_PRESET_LABELS) as [MapStylePreset, string][]).map(([k, v]) => (
                <button
                  key={k}
                  aria-pressed={stylePreset === k}
                  onClick={() => handleStyleChange(k)}
                  className={`text-[10px] px-2 py-1 rounded border transition-colors ${
                    stylePreset === k
                      ? 'bg-accent/20 text-accent border-accent/40'
                      : 'bg-[#252a3a] text-gray-400 border-gray-700/50 hover:text-gray-200 hover:border-gray-600'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {/* 图层开关 */}
          <div>
            <label className="text-[10px] text-gray-400 block mb-1.5">图层显隐</label>
            <div className="space-y-0.5">
              {(Object.entries(LAYER_LABELS) as [keyof LayerVisibility, string][]).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 cursor-pointer py-0.5 group">
                  <input
                    type="checkbox"
                    checked={layers[key] ?? true}
                    onChange={event => changeLayer(key, event.target.checked)}
                    className="accent-accent w-3 h-3"
                  />
                  <span className="text-[10px] text-gray-400 group-hover:text-gray-200">{label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 缩放 */}
      {mapData && !generating && (
        <div className="absolute bottom-3 right-3 flex items-center gap-1 bg-[#1e2230] rounded-lg border border-gray-700/50 px-1.5 py-1 shadow-lg">
          <button onClick={() => handleZoom(-1)} className="w-6 h-6 flex items-center justify-center text-gray-400 hover:text-white text-sm rounded hover:bg-[#252a3a]">−</button>
          <button onClick={handleFitView} className="px-1.5 text-[10px] text-gray-400 hover:text-white rounded hover:bg-[#252a3a] min-w-[36px] text-center">{scalePercent}%</button>
          <button onClick={() => handleZoom(1)} className="w-6 h-6 flex items-center justify-center text-gray-400 hover:text-white text-sm rounded hover:bg-[#252a3a]">+</button>
        </div>
      )}

      {/* 底部 */}
      {mapData && !generating && (
        <div className="absolute bottom-3 left-3 flex items-end gap-2">
          <div className="flex flex-col gap-1.5">
            <button
              aria-expanded={showLegend}
              onClick={() => setShowLegend(v => !v)}
              className={`flex items-center gap-1 px-2 py-1 text-[10px] rounded-lg border shadow-lg transition-colors ${
                showLegend
                  ? 'bg-accent/20 text-accent border-accent/40'
                  : 'bg-[#1e2230] text-gray-400 border-gray-700/50 hover:text-white'
              }`}
            >
              <Info className="w-3 h-3" />
              图例
            </button>
            <div className="flex gap-2 text-[10px] text-gray-500 bg-[#1e2230] rounded-lg px-2 py-1 border border-gray-700/50 shadow-lg">
              <span>滚轮缩放</span>
              <span>拖拽平移</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 bg-[#1e2230] rounded-lg border border-gray-700/50 px-2 py-1 shadow-lg">
            <span className="text-[10px] text-gray-400 whitespace-nowrap">比例尺</span>
            <select
              value={kmPerPixel}
              disabled={saving}
              onChange={e => void handleKmPerPixelChange(Number(e.target.value))}
              className="bg-transparent text-[10px] text-gray-200 outline-none cursor-pointer"
            >
              {!STANDARD_KM_PER_PIXEL.includes(kmPerPixel) && (
                <option value={kmPerPixel}>1px = {formatKm(kmPerPixel)}</option>
              )}
              <option value={0.1}>1px = 100m</option>
              <option value={0.5}>1px = 500m</option>
              <option value={1}>1px = 1km</option>
              <option value={2}>1px = 2km</option>
              <option value={5}>1px = 5km</option>
              <option value={10}>1px = 10km</option>
              <option value={50}>1px = 50km</option>
            </select>
          </div>
        </div>
      )}

      {mapData && !generating && showLegend && <MapLegend />}
    </div>
  )
}

const STANDARD_KM_PER_PIXEL = [0.1, 0.5, 1, 2, 5, 10, 50]

function scaleSourceLabel(source: NonNullable<VoronoiMapData['scaleResolution']>['source']): string {
  switch (source) {
    case 'manual': return '手动设定'
    case 'map-width': return '用户疆域尺寸'
    case 'explicit-distance': return '用户明确距离'
    case 'estimated': return '系统估算'
  }
}

function formatKm(value: number): string {
  if (value < 1) return `${Math.round(value * 1000)}m`
  return `${Math.round(value * 100) / 100}km`
}

// ── 图例 ──

function MapLegend() {
  return (
    <div className="absolute bottom-14 left-3 bg-[#1e2230] rounded-lg shadow-xl border border-gray-700/50 p-3 max-h-[60vh] overflow-y-auto w-40 z-20">
      <h4 className="text-[11px] font-medium text-white mb-2">地图图例</h4>

      <LegendSection title="水域">
        <LegendColor color="#2b6da8" label="深海" />
        <LegendColor color="#6baed6" label="浅海" />
        <LegendColor color="#b3d7ea" label="近岸" />
        <LegendLine color="#4a96d0" label="河流" />
      </LegendSection>

      <LegendSection title="生态群落">
        {BIOMES.filter(b => b.id > 0).map(b => (
          <LegendColor key={b.id} color={b.color} label={b.name} />
        ))}
      </LegendSection>

      <LegendSection title="海拔">
        <LegendColor color="rgb(160,130,80)" label="丘陵" />
        <LegendColor color="rgb(190,160,120)" label="山地" />
        <LegendColor color="rgb(220,200,160)" label="高山" />
        <LegendColor color="rgb(240,220,180)" label="雪线" />
      </LegendSection>

      <LegendSection title="标记" noBorder>
        <LegendIcon type="capital" label="首都" />
        <LegendIcon type="town" label="城镇" />
        <LegendLine color="rgba(120,80,40,0.6)" label="主干道" />
        <LegendLine color="rgba(140,110,70,0.4)" label="支路" dashed />
        <LegendLine color="rgba(100,100,100,0.3)" label="省界" dashed />
      </LegendSection>
    </div>
  )
}

function LegendSection({ title, children, noBorder }: { title: string; children: React.ReactNode; noBorder?: boolean }) {
  return (
    <div className={noBorder ? '' : 'mb-2'}>
      <p className="text-[9px] text-gray-500 mb-1 uppercase tracking-wider">{title}</p>
      {children}
    </div>
  )
}

function LegendColor({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5 py-0.5">
      <div className="w-3 h-3 rounded-sm border border-white/10" style={{ backgroundColor: color }} />
      <span className="text-[10px] text-gray-400">{label}</span>
    </div>
  )
}

function LegendLine({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <div className="flex items-center gap-1.5 py-0.5">
      <div className={`w-4 h-0 border-t ${dashed ? 'border-dashed' : ''}`} style={{ borderColor: color }} />
      <span className="text-[10px] text-gray-400">{label}</span>
    </div>
  )
}

function LegendIcon({ type, label }: { type: 'capital' | 'town'; label: string }) {
  return (
    <div className="flex items-center gap-1.5 py-0.5">
      {type === 'capital' ? (
        <div className="w-3.5 h-3.5 rounded-full border-2 border-gray-400 bg-white flex items-center justify-center">
          <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
        </div>
      ) : (
        <div className="w-3 h-3 rounded-full border border-gray-500 bg-white flex items-center justify-center">
          <div className="w-1 h-1 rounded-full bg-gray-500" />
        </div>
      )}
      <span className="text-[10px] text-gray-400">{label}</span>
    </div>
  )
}
