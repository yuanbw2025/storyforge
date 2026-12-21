import type { LangCode } from '../../../i18n/catalog'
import { generateMap, type MapGenConfig } from '../engine'
import { drawEnhancedAtlas } from './enhance'
import { geometryFromMap, parseAtlasReference, type AtlasGeometry } from './geometry'
import type { AtlasLayers } from './layers'
import { drawTerrain } from './paint'
import type { AtlasViewStyle } from './view-style'

export function resolveAtlasViewGeometry(config: MapGenConfig, useSavedReference: boolean, locale?: LangCode) {
  const saved = (useSavedReference && config.atlasReference) || config.atlasDraft
  return saved ? parseAtlasReference(saved) : geometryFromMap(generateMap(config, locale))
}

export function renderAtlasViewTerrain(input: {
  locale?: LangCode
  geometry: AtlasGeometry
  seed: string
  style: AtlasViewStyle
  layers: AtlasLayers
  symbols?: HTMLImageElement
  artwork?: { image: HTMLImageElement; version?: number }
}) {
  const { geometry, seed, style, layers, symbols, artwork } = input
  return artwork?.version === 2
    ? drawEnhancedAtlas(geometry, seed, artwork.image, style, layers, symbols, input.locale)
    : drawTerrain(geometry, seed, symbols, layers, artwork?.image, style, true, input.locale)
}
