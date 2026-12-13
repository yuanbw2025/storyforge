import type { WorkspaceScope } from '../types'
import type { AtlasLayers } from './atlas/layers'
import type { AtlasSymbolStyle } from './atlas/symbols'
import type { AtlasViewStyle } from './atlas/view-style'
import type { LayerVisibility, MapScaleResolution, MapStylePreset } from './engine'

export type MapViewMode = 'voronoi' | 'atlas'
export type MapViewLayer = keyof AtlasLayers
export type MapViewPanel = 'settings' | 'legend' | 'layers' | 'expanded'
export type MapViewGeometry = 'automatic' | 'saved-reference'

export type MapRenderChange =
  | { action: 'style'; style: MapStylePreset | AtlasViewStyle }
  | { action: 'layer'; layer: MapViewLayer; visible: boolean }
  | { action: 'panel'; panel: MapViewPanel; open: boolean }
  | { action: 'zoom'; direction: 'in' | 'out' }
  | { action: 'zoom-at'; direction: 'in' | 'out'; anchorX: number; anchorY: number }
  | { action: 'pan'; x: number; y: number }
  | { action: 'fit' }
  | { action: 'retry-render' }
  | { action: 'atlas-geometry'; geometry: MapViewGeometry }
  | { action: 'atlas-symbols'; symbols: AtlasSymbolStyle }
  | { action: 'atlas-text-scale'; scale: number }

export type MapViewChange = MapRenderChange
  | { action: 'mode'; mode: MapViewMode }
  | { action: 'select-node'; targetNodeId: number; expectedTargetRevision: string }

interface RendererView {
  ready: boolean
  viewport: { zoom: number; x: number; y: number; width: number; height: number }
}

export interface VoronoiRenderSummary {
  mapName: string
  stateCount: number
  settlementCount: number
  riverCount: number
  roadCount: number
  scaleResolution: MapScaleResolution | null
  spatialIssueCount: number
}

export type MapRenderView = RendererView & (
  | { kind: 'voronoi'; style: MapStylePreset; layers: LayerVisibility; panels: { settings: boolean; legend: boolean };
    phase: 'empty' | 'rendering' | 'failed' | 'ready'; renderAttempt: number; summary: VoronoiRenderSummary | null }
  | { kind: 'atlas'; style: AtlasViewStyle; layers: AtlasLayers; availableLayers: MapViewLayer[];
    panels: { layers: boolean; expanded: boolean }; geometry: MapViewGeometry; hasReference: boolean;
    symbols: AtlasSymbolStyle; symbolsLoaded: boolean; artworkVisible: boolean; textScale: number }
)

export interface MountedMapRenderer {
  identity: object
  source: object | undefined
  read(): MapRenderView
  prepare(change: MapRenderChange): (() => void | Promise<boolean>) | undefined
  exportPng(): Promise<{ blob: Blob; filename: string }> | undefined
  readOffshoreLocations?(): readonly string[] | undefined
}

export type RegisterMapRenderer = (renderer: MountedMapRenderer) => () => void

export interface MountedMapView {
  identity: object
  scope: WorkspaceScope
  read(): { nodeId: number; mapRevision: string; mode: MapViewMode; renderer?: MountedMapRenderer } | undefined
  canSelect(nodeId: number): boolean
  selectNode(nodeId: number): void
  selectMode(mode: MapViewMode): void
}

const mountedViews = new Set<MountedMapView>()

export function registerMountedMapView(view: MountedMapView) {
  mountedViews.add(view)
  return () => { mountedViews.delete(view) }
}

export function findMountedMapView(scope: WorkspaceScope) {
  const matches = [...mountedViews].filter(view => view.scope.projectId === scope.projectId
    && view.scope.worldId === scope.worldId && view.scope.workId === scope.workId)
  return matches.length === 1 ? matches[0] : undefined
}
