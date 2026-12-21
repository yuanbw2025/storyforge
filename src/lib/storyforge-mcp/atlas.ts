import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { atlasViewOwnerKey, readAtlasView } from '../authoring/atlas-view-cache'
import { describeTemporaryAtlasPaint, readTemporaryAtlasPaint } from '../authoring/atlas-paint-session'
import { DEFAULT_ATLAS_LAYERS } from '../world-map/atlas/layers'
import { atlasTerrainHash, createAtlasPaintPackageDownload, type AtlasPaintPackageV2 } from '../world-map/atlas/paint-package'
import { readAtlasPaintFile, type AtlasPaintPreview } from '../world-map/atlas/paint-preview'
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
type AtlasArtifact = { format: 'png'; input: AtlasPng } | { format: 'basemap-json'; input: AtlasBasemap }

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
    nodeName: node.name,
    path: worldMapMcpPath(owner),
  }
}

async function readAtlasArtwork(view: Awaited<ReturnType<typeof readMcpAtlas>>, input: AtlasView): Promise<
  { state: 'unavailable' } | { state: 'adopted' | 'stale'; art: AtlasPaintPackageV2; artHash: string }
> {
  const stored = await readAtlasView(view.ownerKey, input.style, input.symbols, { persistedOnly: true })
  if (!stored || stored.error) return { state: 'unavailable' }
  const state = stored.art.geometryHash === view.terrainHash ? 'adopted' : 'stale'
  return { state, art: stored.art, artHash: await hashCanonicalValue(stored.art) }
}

async function assertAtlasArtwork(view: Awaited<ReturnType<typeof readMcpAtlas>>, command: AtlasArtifact) {
  const { input } = command
  const selected = readTemporaryAtlasPaint(view.ownerKey, input)
  const expectedState = command.format === 'basemap-json' ? command.input.artworkState ?? 'adopted'
    : selected && input.artHash === selected.artHash ? 'temporary' : 'adopted'
  if (expectedState === 'temporary') {
    if (selected && selected.artHash === input.artHash) return { state: 'temporary' as const, art: selected.art }
  } else {
    const artwork = await readAtlasArtwork(view, input)
    if (artwork.state === expectedState && artwork.artHash === input.artHash) return artwork
  }
  throw new McpActionError('conflict', new ProjectCopyText('/source_241bd945c91e0b1f9883e772', 'The requested artwork is unavailable or changed. Read the atlas again before exporting.'))
}

export async function describeMcpAtlas(owner: WorkspaceOwnershipResolution, input: AtlasView) {
  const view = await readMcpAtlas(owner, input)
  const artwork = await readAtlasArtwork(view, input)
  await ensureMapRevision(await readMcpMapNode(owner, input.worldNodeId), input.expectedRevision)
  return {
    worldNodeId: input.worldNodeId, path: view.path, revision: input.expectedRevision, terrainHash: view.terrainHash,
    style: input.style, symbols: input.symbols, geometry: input.geometry ?? 'automatic',
    hasSavedReference: Boolean(view.config.atlasReference), width: view.geometry.width, height: view.geometry.height,
    temporaryArtwork: describeTemporaryAtlasPaint(readTemporaryAtlasPaint(view.ownerKey, input)),
    artwork: artwork.state === 'unavailable' ? { state: artwork.state } : {
      state: artwork.state, artHash: artwork.artHash, terrainHash: artwork.art.geometryHash, source: artwork.art.source,
    },
  }
}

export async function checkMcpAtlasArtifact(owner: WorkspaceOwnershipResolution, command: AtlasArtifact) {
  const view = await readMcpAtlas(owner, command.input)
  const artwork = command.input.artHash ? await assertAtlasArtwork(view, command) : undefined
  return { view, artwork }
}

export async function exportMcpAtlas(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization,
  command: AtlasArtifact,
) {
  const { input, format } = command
  const { view, artwork } = await checkMcpAtlasArtifact(owner, command)
  const basemap = artwork && createAtlasPaintPackageDownload(artwork.art)
  if (artwork?.state === 'adopted' && basemap) {
    await readAtlasPaintFile(new File([basemap.blob], basemap.filename), '', view.geometry, {
      terrainHash: view.terrainHash, style: input.style, symbols: input.symbols,
    })
  }
  const output = format === 'png' ? await renderMcpAtlasPng(view, command.input, artwork?.art) : basemap
  if (!output) throw mcpUnavailable()
  const assertCurrent = async () => {
    if (input.artHash) await assertAtlasArtwork(view, command)
    const currentOwner = await readAuthorizedWorkspace(auth)
    await ensureMapRevision(await readMcpMapNode(currentOwner, input.worldNodeId), input.expectedRevision)
  }
  return {
    ...output, assertCurrent, format, path: view.path, revision: input.expectedRevision, terrainHash: view.terrainHash,
    artworkState: artwork?.state ?? null, artworkTerrainHash: artwork?.art.geometryHash ?? null,
    geometry: input.geometry ?? 'automatic', style: input.style, symbols: input.symbols, artHash: input.artHash ?? null,
  }
}

async function renderMcpAtlasPng(view: Awaited<ReturnType<typeof readMcpAtlas>>, input: AtlasPng, art?: AtlasPaintPreview) {
  const { config, geometry, seed } = view
  const { style, symbols, textScale = 1 } = input
  const layers = { ...DEFAULT_ATLAS_LAYERS, ...input.layers }
  const sheet = style === 'sketch' ? undefined : await loadAtlasSymbols(symbols).catch(() => undefined)
  let artwork: { image: HTMLImageElement; version: number } | undefined
  if (art) {
    const image = new Image()
    image.src = art.image
    await image.decode()
    artwork = { image, version: art.version }
  }
  const terrain = renderAtlasViewTerrain({ geometry, seed, style, layers, symbols: sheet, artwork })
  const output = await createAtlasPng({
    terrain, geometry, style, layers, textScale, sheet, symbols: style === 'painted' && !artwork ? undefined : sheet,
    kmPerPixel: config.kmPerPixel ?? (config.mapWidthKm ? config.mapWidthKm / geometry.width : undefined),
    mapName: config.mapName,
  })
  return { ...output, layers, textScale, bundledSymbolsLoaded: Boolean(sheet) }
}
