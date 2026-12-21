import { ProjectCopyText } from '../../i18n/project-copy-value'
import { flushSync } from 'react-dom'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { ATLAS_LAYER_LABELS } from '../world-map/atlas/layers'
import { STYLE_PRESET_LABELS } from '../world-map/engine/style-presets'
import { findMountedMapView, type MapRenderView, type MapViewChange, type MapViewLayer } from '../world-map/mounted-map-view'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import type { McpResult } from './receipts'
import { mapMcpRevision, readMcpMapNode } from './world-map'

type Change = McpToolArguments['storyforge_world_map_view_change']
type ExportRequest = McpToolArguments['storyforge_world_map_view_export_png']
type PlacementRequest = McpToolArguments['storyforge_world_map_view_offshore_read']
type Owner = WorkspaceOwnershipResolution
const instances = new WeakMap<object, string>()

function instanceKey(instance: object | undefined) {
  if (!instance) return null
  let key = instances.get(instance)
  if (!key) { key = crypto.randomUUID(); instances.set(instance, key) }
  return key
}

function changedView() {
  return new McpActionError('conflict', new ProjectCopyText('/source_a5b081e690868ce9736b4a3b', 'The visible map changed. Read the current map view before requesting this action again.'))
}

function viewControls(render: MapRenderView | null) {
  if (!render) return null
  const { x, y, zoom } = render.viewport
  return { kind: render.kind, style: render.style, layers: render.layers, panels: render.panels, viewport: { x, y, zoom },
    ...(render.kind === 'atlas' ? { geometry: render.geometry, symbols: render.symbols, textScale: render.textScale }
      : { phase: render.phase, renderAttempt: render.renderAttempt }) }
}

async function captureView(auth: McpAuthorization, owner: Owner) {
  assertMcpAuthorization(auth)
  const original = findMountedMapView(owner.scope)
  const opened = original?.read()
  if (!original || !opened) throw mcpUnavailable()
  const node = await readMcpMapNode(owner, opened.nodeId)
  const panel = findMountedMapView(owner.scope), current = panel?.read()
  assertMcpAuthorization(auth)
  if (!panel || !current || panel.identity !== original.identity || current.nodeId !== node.id
    || current.mapRevision !== mapMcpRevision(node)) throw changedView()
  const { renderer } = current
  const render = renderer?.read() ?? null
  const status = { worldNodeId: node.id, worldGroupId: node.worldGroupId ?? null, name: node.name,
    mapRevision: current.mapRevision, mode: current.mode }
  const renderedRevision = hashCanonicalValueInTransactionV1({ ...status, controls: viewControls(render), panel: instanceKey(panel.identity),
    renderer: instanceKey(renderer?.identity) })
  const size = render && { width: render.viewport.width, height: render.viewport.height }
  const viewRevision = hashCanonicalValueInTransactionV1({ renderedRevision, size })
  const exportRevision = render?.ready
    ? hashCanonicalValueInTransactionV1({ viewRevision: renderedRevision, source: instanceKey(renderer?.source) }) : null
  const locations = render?.kind === 'atlas' ? renderer?.readOffshoreLocations?.() : undefined
  const offshore = render?.kind === 'atlas' && locations ? {
    geometry: render.geometry, locations,
    revision: hashCanonicalValueInTransactionV1({ ...status, geometry: render.geometry, locations, renderer: instanceKey(renderer?.identity) }),
  } : null
  return { panel, renderer, offshore, status: { ...status, render, viewRevision, exportRevision,
    offshore: offshore && { count: offshore.locations.length, revision: offshore.revision } } }
}

export async function readMcpMapView(auth: McpAuthorization, owner: Owner) {
  return (await captureView(auth, owner)).status
}

async function checkedView(auth: McpAuthorization, owner: Owner, input: Change) {
  const opened = await captureView(auth, owner)
  if (opened.status.worldNodeId !== input.worldNodeId || opened.status.viewRevision !== input.expectedViewRevision) throw changedView()
  return opened
}

async function checkedExportView(auth: McpAuthorization, owner: Owner, input: ExportRequest) {
  const opened = await captureView(auth, owner)
  if (!opened.status.exportRevision) throw mcpUnavailable()
  if (opened.status.worldNodeId !== input.worldNodeId || opened.status.exportRevision !== input.expectedExportRevision) throw changedView()
  return opened
}

type PreparedViewChange = Awaited<ReturnType<typeof checkedView>> & {
  apply: () => void | Promise<boolean>
  proposed: string
}

async function prepareChange(auth: McpAuthorization, owner: Owner, input: Change): Promise<PreparedViewChange> {
  const opened = await checkedView(auth, owner, input)
  const { change } = input
  if (change.action === 'select-node') {
    const target = await readMcpMapNode(owner, change.targetNodeId)
    const current = await checkedView(auth, owner, input)
    if (!current.panel.canSelect(target.id)) throw mcpUnavailable()
    if (mapMcpRevision(target) !== change.expectedTargetRevision) throw changedView()
    return { ...current, apply: () => current.panel.selectNode(target.id), proposed: '打开地图 · ' + target.name }
  }
  if (change.action === 'mode') {
    return { ...opened, apply: () => opened.panel.selectMode(change.mode), proposed: '切换地图视图 · ' + modeLabel(change.mode) }
  }
  const apply = opened.renderer?.prepare(change)
  if (!apply) throw new McpActionError('invalid_input', new ProjectCopyText('/source_a25f55884201b7c790e1db30', 'The current map renderer does not have this view control available.'))
  return { ...opened, apply, proposed: describeChange(change) }
}

const ATLAS_STYLE_LABELS = { sketch: '简笔地图', illustrated: '绘本地图', painted: '连续绘画' }
const STYLE_LABELS = { ...STYLE_PRESET_LABELS, ...ATLAS_STYLE_LABELS }
const PANEL_LABELS = { settings: '渲染设置', legend: '图例', layers: '图层筛选', expanded: '全屏地图' }
const anchorPercent = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 2 })
const modeLabel = (mode: 'atlas' | 'voronoi') => mode === 'atlas' ? '地图图集' : '奇幻地图'

function describeChange(change: Exclude<MapViewChange, { action: 'mode' | 'select-node' }>) {
  switch (change.action) {
    case 'style': return '切换画风 · ' + STYLE_LABELS[change.style]
    case 'layer': return (change.visible ? '显示图层 · ' : '隐藏图层 · ') + ATLAS_LAYER_LABELS[change.layer]
    case 'panel': return (change.open ? '展开 · ' : '收起 · ') + PANEL_LABELS[change.panel]
    case 'zoom': return change.direction === 'in' ? '放大地图' : '缩小地图'
    case 'zoom-at': return `${change.direction === 'in' ? '放大' : '缩小'}地图 · 以画布左起 ${anchorPercent.format(change.anchorX)}、上起 ${anchorPercent.format(change.anchorY)} 处为中心`
    case 'pan': return `平移地图 · 横向 ${change.x} px，纵向 ${change.y} px`
    case 'fit': return '返回全图'
    case 'retry-render': return '用原保存配置重试渲染'
    case 'atlas-geometry': return change.geometry === 'automatic' ? '查看纯自动结果' : '查看作者参考布局'
    case 'atlas-symbols': return change.symbols === 'ink' ? '使用中式插画' : '使用欧式插画'
    case 'atlas-text-scale': return `地图文字大小 · ${Math.round(change.scale * 100)}%`
  }
}

function describeView(view: { name: string; mode: 'atlas' | 'voronoi'; render: MapRenderView | null }) {
  const { name, mode, render } = view
  if (!render?.ready) {
    const status = render?.kind === 'voronoi' && render.phase === 'failed' ? '地图渲染失败' : '地图尚未就绪'
    return `${name} · ${modeLabel(mode)} · ${status}`
  }
  const enabledLayers = (Object.entries(render.layers) as [MapViewLayer, boolean][])
    .filter(([key, visible]) => visible && (render.kind === 'voronoi' || render.availableLayers.includes(key)))
    .map(([key]) => ATLAS_LAYER_LABELS[key])
  const atlas = render.kind === 'atlas' ? [
    render.geometry === 'automatic' ? '设定自动布局' : '作者参考布局', render.artworkVisible ? '含当前绘画底图' : '程序渲染',
    render.symbolsLoaded ? (render.symbols === 'ink' ? '中式插画' : '欧式插画') : '程序符号',
    `文字 ${Math.round(render.textScale * 100)}%`,
  ] : []
  return [`${name} · ${modeLabel(render.kind)} · ${STYLE_LABELS[render.style]}`, ...atlas, '可见图层 · ' + enabledLayers.join('、')].join('\n')
}

export async function reviewMcpMapViewChange(auth: McpAuthorization, owner: Owner, input: Change) {
  const { status, proposed } = await prepareChange(auth, owner, input)
  return { label: '当前地图视图', value: describeView(status), proposed }
}

function matchesRenderedChange(before: MapRenderView | null, after: MapRenderView | null,
  change: Exclude<MapViewChange, { action: 'mode' | 'select-node' }>) {
  if (!before || !after || before.kind !== after.kind) return false
  if (change.action === 'retry-render') return before.kind === 'voronoi' && after.kind === 'voronoi'
    && before.phase === 'failed' && after.renderAttempt === before.renderAttempt + 1
    && (after.phase === 'ready' || after.phase === 'failed')
  if (!after.ready) return false
  switch (change.action) {
    case 'style': return after.style === change.style
    case 'layer': return (after.layers as Partial<Record<MapViewLayer, boolean>>)[change.layer] === change.visible
    case 'panel': return change.panel in after.panels
      && (after.panels as Partial<Record<typeof change.panel, boolean>>)[change.panel] === change.open
    case 'atlas-geometry': return after.kind === 'atlas' && after.geometry === change.geometry
    case 'atlas-symbols': return after.kind === 'atlas' && after.symbols === change.symbols
    case 'atlas-text-scale': return after.kind === 'atlas' && after.textScale === change.scale
    case 'zoom': return (after.viewport.zoom - before.viewport.zoom) * (change.direction === 'in' ? 1 : -1) >= 0
    case 'zoom-at': {
      const from = before.viewport
      const to = after.viewport
      if (from.width !== to.width || from.height !== to.height
        || (to.zoom - from.zoom) * (change.direction === 'in' ? 1 : -1) < 0) return false
      if (after.kind === 'atlas' && to.zoom === 1) return to.x === 0 && to.y === 0
      const origin = after.kind === 'atlas' ? 0.5 : 0
      const anchorX = (change.anchorX - origin) * to.width
      const anchorY = (change.anchorY - origin) * to.height
      const ratio = to.zoom / from.zoom
      return Math.abs(to.x - (anchorX + (from.x - anchorX) * ratio)) < 0.01
        && Math.abs(to.y - (anchorY + (from.y - anchorY) * ratio)) < 0.01
    }
    case 'pan': return Math.abs(after.viewport.x - before.viewport.x - change.x) < 0.01
      && Math.abs(after.viewport.y - before.viewport.y - change.y) < 0.01
    case 'fit': return after.kind === 'voronoi' ? after.viewport.zoom <= 1
      : after.viewport.zoom === 1 && after.viewport.x === 0 && after.viewport.y === 0
  }
}

export async function applyMcpMapViewChange(auth: McpAuthorization, owner: Owner, input: Change): Promise<McpResult> {
  const before = await prepareChange(auth, owner, input)
  assertMcpAuthorization(auth)
  const settlement = flushSync(before.apply)
  if (settlement) {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const finished = await Promise.race([settlement,
        new Promise<'timeout'>(resolve => { timer = setTimeout(() => resolve('timeout'), 12_000) })])
      if (finished === 'timeout') return { state: 'needs_verification', message: 'The native renderer is still busy. Read the map view for its current status.' }
      if (!finished) throw changedView()
    } finally { clearTimeout(timer) }
  }
  const currentOwner = await readAuthorizedWorkspace(auth)
  const after = await captureView(auth, currentOwner).catch(error => {
    if (error instanceof McpActionError) return undefined
    throw error
  })
  assertMcpAuthorization(auth)
  const { change } = input
  const result = after?.status
  if (!result || after?.panel.identity !== before.panel.identity
    || (change.action === 'select-node' ? result.worldNodeId !== change.targetNodeId || result.mapRevision !== change.expectedTargetRevision
      : result.worldNodeId !== input.worldNodeId || result.mapRevision !== before.status.mapRevision)
    || ((change.action === 'retry-render' || change.action === 'zoom-at') && after?.renderer?.identity !== before.renderer?.identity)
    || (change.action === 'mode' ? result.mode !== change.mode : change.action !== 'select-node'
      && !matchesRenderedChange(before.status.render, result.render, change))) {
    return { state: 'needs_verification', message: 'Read the current map view before retrying the original action.' }
  }
  const receipt = { ...result, windowLocal: true, changed: result.viewRevision !== before.status.viewRevision }
  if (change.action === 'retry-render' && result.render?.kind === 'voronoi' && result.render.phase === 'failed') {
    return { state: 'failed', message: 'The native renderer still reports a failure for this saved map.', result: receipt }
  }
  return { state: 'completed', result: receipt }
}

export async function reviewMcpMapViewExport(auth: McpAuthorization, owner: Owner, input: ExportRequest) {
  const { status } = await checkedExportView(auth, owner, input)
  return { label: '将导出的地图视图', value: describeView(status), proposed: '按当前画风和可见图层分享原生全图 PNG' }
}

export async function exportMcpMapView(auth: McpAuthorization, owner: Owner, input: ExportRequest) {
  const { renderer, status } = await checkedExportView(auth, owner, input)
  const result = renderer?.exportPng()
  if (!result) throw mcpUnavailable()
  const assertCurrent = async () => { await checkedExportView(auth, await readAuthorizedWorkspace(auth), input) }
  const exported = await result
  await assertCurrent()
  return { ...exported, assertCurrent, view: status }
}

async function checkedOffshoreLocations(auth: McpAuthorization, owner: Owner, input: PlacementRequest) {
  const { status, offshore } = await captureView(auth, owner)
  if (status.worldNodeId !== input.worldNodeId) throw mcpUnavailable()
  if (!offshore || offshore.revision !== input.expectedOffshoreRevision) throw changedView()
  return { status, offshore }
}

export async function reviewMcpMapOffshoreLocations(auth: McpAuthorization, owner: Owner, input: PlacementRequest) {
  const { status, offshore } = await checkedOffshoreLocations(auth, owner, input)
  const layout = offshore.geometry === 'automatic' ? '设定自动布局' : '作者参考布局'
  const names = offshore.locations.length ? offshore.locations.join('、') : '没有离岸地点'
  return { label: '核对离岸地点', value: `${status.name} · ${layout}\n${names}`,
    proposed: '将这份离岸地点清单分享给当前连接' }
}

export async function readMcpMapOffshoreLocations(auth: McpAuthorization, owner: Owner, input: PlacementRequest) {
  const { status, offshore } = await checkedOffshoreLocations(auth, owner, input)
  const { worldNodeId, mapRevision } = status
  const summary = { worldNodeId, mapRevision, geometry: offshore.geometry, count: offshore.locations.length }
  const blob = new Blob([JSON.stringify({ ...summary, locations: offshore.locations }, null, 2)], { type: 'application/json' })
  return { summary, blob, filename: `atlas-offshore-${worldNodeId}.json`,
    assertCurrent: async () => { await checkedOffshoreLocations(auth, await readAuthorizedWorkspace(auth), input) } }
}
