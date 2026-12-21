import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import {
  AtlasViewCacheChanged, atlasViewOwnerKey, clearDamagedAtlasView, inspectAtlasViewCache, readAtlasCacheRepairReceipt,
} from '../authoring/atlas-view-cache'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpAtlas } from './atlas'
import { mcpPaintTarget } from './atlas-paint'
import { assertMcpAuthorization, McpActionError, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { ensureMapRevision, readMcpMapNode } from './world-map'

type Owner = WorkspaceOwnershipResolution
type AtlasView = McpToolArguments['storyforge_world_map_paint_cache_status']
type CacheClear = McpToolArguments['storyforge_world_map_paint_cache_clear']
const cacheChanged = () => new McpActionError('conflict', new ProjectCopyText('/source_a84fb7e789d18930ad8e0b44', 'The damaged cache changed or could not be verified. Read the current atlas cache status.'))

async function readAtlasCache(owner: Owner, target: AtlasView) {
  const view = await readMcpAtlas(owner, target)
  const cache = await inspectAtlasViewCache(view.ownerKey, target.style, target.symbols, view)
  await ensureMapRevision(await readMcpMapNode(owner, target.worldNodeId), target.expectedRevision)
  return { view, cache }
}

export async function describeMcpAtlasCache(owner: Owner, target: AtlasView) {
  const { view, cache } = await readAtlasCache(owner, target)
  return { ...mcpPaintTarget(target), terrainHash: view.terrainHash, path: view.path, cache }
}

export async function prepareMcpAtlasCacheClear(owner: Owner, target: CacheClear) {
  const { view, cache } = await readAtlasCache(owner, target)
  if (cache.state !== 'damaged' || cache.revision !== target.expectedCacheRevision) throw cacheChanged()
  return { view, cache }
}

export async function recoverMcpAtlasCacheClear(owner: Owner, target: AtlasView, operationId: string) {
  const node = await readMcpMapNode(owner, target.worldNodeId)
  const ownerKey = atlasViewOwnerKey(owner.project.workspaceUid, node.id)
  const receipt = await readAtlasCacheRepairReceipt(ownerKey, target.style, target.symbols, operationId)
  return receipt && { ...mcpPaintTarget(target), cacheCleared: true, clearedCacheRevision: receipt.clearedRevision }
}

export async function applyMcpAtlasCacheClear(owner: Owner, auth: McpAuthorization, target: CacheClear, operationId: string) {
  const { view, cache } = await prepareMcpAtlasCacheClear(owner, target)
  const current = await readAuthorizedWorkspace(auth)
  await ensureMapRevision(await readMcpMapNode(current, target.worldNodeId), target.expectedRevision)
  try {
    await clearDamagedAtlasView(view.ownerKey, target.style, target.symbols, cache.revision, {
      operationId, assertCurrent: () => assertMcpAuthorization(auth),
    })
  } catch (error) {
    if (error instanceof AtlasViewCacheChanged) throw cacheChanged()
    throw error
  }
  const result = await recoverMcpAtlasCacheClear(await readAuthorizedWorkspace(auth), target, operationId)
  if (!result || result.clearedCacheRevision !== cache.revision) throw new ProjectCopyError('/source_a9ae65aebdfdcba706a7cce2', 'The native atlas cache clearing receipt could not be verified.')
  return result
}
