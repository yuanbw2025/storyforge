import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { atlasViewOwnerKey, readAtlasView } from '../authoring/atlas-view-cache'
import { DEFAULT_ATLAS_LAYERS } from '../world-map/atlas/layers'
import { atlasTerrainHash, createAtlasPaintPackageDownload } from '../world-map/atlas/paint-package'
import { readAtlasPaintFile } from '../world-map/atlas/paint-preview'
import { loadAtlasSymbols } from '../world-map/atlas/symbols'
import { renderAtlasViewTerrain, resolveAtlasViewGeometry } from '../world-map/atlas/view-render'
import type { MapGenConfig } from '../world-map/engine'
import { createAtlasPng } from '../world-map/png-export'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { ensureMapRevision, readMcpMapNode, worldMapMcpPath } from './world-map'

type AtlasView = McpToolArguments['storyforge_world_map_atlas_describe']
type AtlasPng = McpToolArguments['storyforge_world_map_atlas_png']
type AtlasBasemap = McpToolArguments['storyforge_world_map_basemap_export']

export async function readMcpAtlas(owner: WorkspaceOwnershipResolution, input: AtlasView) {
  const node = await readMcpMapNode(owner, input.worldNodeId)
  await ensureMapRevision(node, input.expectedRevision)
  if (!node.mapConfigJSON) throw mcpUnavailable()
  const config = JSON.parse(node.mapConfigJSON) as MapGenConfig
  const useSavedReference = input.geometry === 'saved-reference'
  if (useSavedReference && !config.atlasReference) throw mcpUnavailable()
  const geometry = resolveAtlasViewGeometry(config, useSavedReference)
  const seed = config.seed || 'atlas'
  const terrainHash = await atlasTerrainHash(geometry, seed)
  return {
    config, geometry, seed, terrainHash,
    ownerKey: atlasViewOwnerKey(owner.project.workspaceUid, node.id),
    path: worldMapMcpPath(owner),
  }
}

async function readAtlasArtwork(view: Awaited<ReturnType<typeof readMcpAtlas>>, input: AtlasView) {
  const stored = await readAtlasView(view.ownerKey, input.style, input.symbols, { persistedOnly: true })
  if (!stored || stored.error) return { state: 'unavailable' as const }
  if (stored.art.geometryHash !== view.terrainHash) return { state: 'stale' as const }
  return { state: 'adopted' as const, art: stored.art, artHash: await hashCanonicalValue(stored.art) }
}

async function assertAtlasArtwork(view: Awaited<ReturnType<typeof readMcpAtlas>>, input: AtlasView, artHash: string) {
  const artwork = await readAtlasArtwork(view, input)
  if (artwork.state !== 'adopted' || artwork.artHash !== artHash) {
    throw new McpActionError('conflict', 'The requested artwork is unavailable or changed. Read the atlas again before exporting.')
  }
  return artwork.art
}

export async function describeMcpAtlas(owner: WorkspaceOwnershipResolution, input: AtlasView) {
  const view = await readMcpAtlas(owner, input)
  const artwork = await readAtlasArtwork(view, input)
  await ensureMapRevision(await readMcpMapNode(owner, input.worldNodeId), input.expectedRevision)
  return {
    worldNodeId: input.worldNodeId, path: view.path, revision: input.expectedRevision, terrainHash: view.terrainHash,
    style: input.style, symbols: input.symbols, geometry: input.geometry ?? 'automatic',
    hasSavedReference: Boolean(view.config.atlasReference), width: view.geometry.width, height: view.geometry.height,
    artwork: artwork.state === 'adopted'
      ? { state: artwork.state, artHash: artwork.artHash, source: artwork.art.source }
      : { state: artwork.state },
  }
}

export async function checkMcpAtlasArtifact(owner: WorkspaceOwnershipResolution, input: AtlasPng | AtlasBasemap) {
  const view = await readMcpAtlas(owner, input)
  const art = input.artHash ? await assertAtlasArtwork(view, input, input.artHash) : undefined
  return { view, art }
}

export async function exportMcpAtlas(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization,
  command: { format: 'png'; input: AtlasPng } | { format: 'basemap-json'; input: AtlasBasemap },
) {
  const { input, format } = command
  const { view, art } = await checkMcpAtlasArtifact(owner, input)
  const basemap = art && createAtlasPaintPackageDownload(art)
  if (basemap) {
    const { blob, filename } = basemap
    await readAtlasPaintFile(new File([blob], filename), '', view.geometry, {
      terrainHash: view.terrainHash, style: input.style, symbols: input.symbols,
    })
  }
  const output = format === 'png' ? await renderMcpAtlasPng(view, command.input, art?.image) : basemap
  if (!output) throw mcpUnavailable()
  const currentOwner = await readAuthorizedWorkspace(auth)
  await ensureMapRevision(await readMcpMapNode(currentOwner, input.worldNodeId), input.expectedRevision)
  if (input.artHash) await assertAtlasArtwork(view, input, input.artHash)
  return {
    ...output, format, path: view.path, revision: input.expectedRevision, terrainHash: view.terrainHash,
    geometry: input.geometry ?? 'automatic', style: input.style, symbols: input.symbols, artHash: input.artHash ?? null,
  }
}

async function renderMcpAtlasPng(view: Awaited<ReturnType<typeof readMcpAtlas>>, input: AtlasPng, dataUrl?: string) {
  const { config, geometry, seed } = view
  const { style, symbols, textScale = 1 } = input
  const layers = { ...DEFAULT_ATLAS_LAYERS, ...input.layers }
  const sheet = style === 'sketch' ? undefined : await loadAtlasSymbols(symbols).catch(() => undefined)
  let artwork: { image: HTMLImageElement; version: number } | undefined
  if (dataUrl) {
    const image = new Image()
    image.src = dataUrl
    await image.decode()
    artwork = { image, version: 2 }
  }
  const terrain = renderAtlasViewTerrain({ geometry, seed, style, layers, symbols: sheet, artwork })
  const output = await createAtlasPng({
    terrain, geometry, style, layers, textScale, sheet, symbols: style === 'painted' && !artwork ? undefined : sheet,
    kmPerPixel: config.kmPerPixel ?? (config.mapWidthKm ? config.mapWidthKm / geometry.width : undefined),
    mapName: config.mapName,
  })
  return { ...output, layers, textScale, bundledSymbolsLoaded: Boolean(sheet) }
}
