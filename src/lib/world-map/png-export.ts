import { getLang } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError } from '../../i18n/project-copy-value'
import { generateMap, renderMap, type LayerVisibility, type MapGenConfig, type MapStylePreset, type VoronoiMapData } from './engine'
import { parseAtlasReference, type AtlasGeometry } from './atlas/geometry'
import { DEFAULT_ATLAS_LAYERS, type AtlasLayers } from './atlas/layers'
import { drawLabels, drawTerrain } from './atlas/paint'
import type { AtlasViewStyle } from './atlas/view-style'

export const DEFAULT_VORONOI_MAP_LAYERS: LayerVisibility = {
  terrain: true, coastlines: true, rivers: true, borders: true, provinces: false,
  roads: true, stateLabels: true, burgIcons: true, burgLabels: true, scaleBar: true, vignette: true,
}

function pngFromCanvas(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new ProjectCopyError('/source_5254841ddcdfcfd2f251e8bf', '无法生成地图 PNG。')), 'image/png')
  })
}

export async function createVoronoiPng(data: VoronoiMapData, options: {
  kmPerPixel: number
  stylePreset: MapStylePreset
  layers: LayerVisibility
}) {
  const canvas = document.createElement('canvas')
  const scale = 5
  renderMap(canvas, data, { ...options, scale })
  return { blob: await pngFromCanvas(canvas), filename: (data.name || 'map') + '_' + data.width * scale + 'x' + data.height * scale + '.png' }
}

export async function createAtlasPng(input: {
  terrain: HTMLCanvasElement
  geometry: AtlasGeometry
  style: AtlasViewStyle
  layers: AtlasLayers
  kmPerPixel?: number
  textScale: number
  sheet?: HTMLImageElement
  symbols?: HTMLImageElement
  mapName?: string
}) {
  const { terrain, geometry, style, layers, kmPerPixel, textScale, sheet, symbols } = input
  const canvas = document.createElement('canvas')
  canvas.width = terrain.width
  canvas.height = terrain.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new ProjectCopyError('/source_2c5d26698f1cae5c8a976ba7', '无法初始化地图 PNG。')
  ctx.drawImage(terrain, 0, 0)
  ctx.scale(canvas.width / geometry.width, canvas.height / geometry.height)
  drawLabels(ctx, geometry, 1, Boolean(sheet), {
    locale: getLang(),
    layers, sheet: symbols, kmPerPixel, fullDetail: true, screenScale: 1, textScale,
    style: style === 'sketch' ? 'sketch' : 'illustrated',
  })
  const labels = { sketch: '简笔地图', illustrated: '绘本地图', painted: '连续绘画' }
  return { blob: await pngFromCanvas(canvas), filename: (input.mapName || getProjectCopy().text('/source_924a5634fba4c68fd3077293')) + '-' + labels[style] + '.png' }
}

/** Native deterministic export for the saved project, using its default view. */
export function createSavedMapPng(config: MapGenConfig) {
  const savedAtlas = config.atlasDraft ?? config.atlasReference
  if (savedAtlas) {
    const geometry = parseAtlasReference(savedAtlas)
    const layers = DEFAULT_ATLAS_LAYERS
    const terrain = drawTerrain(geometry, config.seed || 'atlas', undefined, layers, undefined, 'sketch', true, getLang())
    return createAtlasPng({
      terrain, geometry, style: 'sketch', layers, textScale: 1, mapName: config.mapName,
      kmPerPixel: config.kmPerPixel ?? (config.mapWidthKm ? config.mapWidthKm / geometry.width : undefined),
    })
  }
  const map = generateMap({ width: 1200, height: 800, ...config }, getLang())
  return createVoronoiPng(map, {
    kmPerPixel: map.scaleResolution?.kmPerPixel ?? config.kmPerPixel ?? 1,
    stylePreset: config.stylePreset ?? 'topographic',
    layers: DEFAULT_VORONOI_MAP_LAYERS,
  })
}
