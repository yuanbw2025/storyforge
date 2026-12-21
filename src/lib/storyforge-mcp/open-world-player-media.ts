import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { projectTextOpenWorldActorsV1 } from '../open-world/actors'
import { parseTextOpenWorldModulesV1 } from '../open-world/modules'
import { projectTextOpenWorldPlayerEndingV1 } from '../open-world/player-ending'
import { projectTextOpenWorldPlayerHudV1 } from '../open-world/player-hud'
import { projectTextOpenWorldPlayerMediaV1, type TextOpenWorldPlayerMediaVisualV1 } from '../open-world/player-media'
import { productRuntimeSourceForSessionV1, resolveProductRuntimeSource } from '../product-production/preview-source'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { productMediaFilename } from './attachments'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readOpenWorldSession } from './open-world-player'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_open_world_player_media_read']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_6ee2e0c514152fd8ae7e8314', 'Refresh the visible images for the exact native open world save.'))

async function readPlayerMedia(owner: Owner, sessionId: number) {
  const { session, projection, binding, runtime } = await readOpenWorldSession(owner, sessionId)
  if (projection?.runtimePackage.sourceManifest.kind !== 'world-release' ||
    binding?.formal.runtimePackage.version !== 1) throw mcpUnavailable()
  const assets = binding.formal.runtimePackage.presentation?.assets ?? []
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  const location = projectTextOpenWorldPlayerHudV1(projection).location.title
  const media = projectTextOpenWorldPlayerMediaV1({ modules, assets, urls: {},
    currentLocationKey: projection.state.map.currentLocationKey })
  const actors = projectTextOpenWorldActorsV1({ runtimePackage: projection.runtimePackage, parsedModules: modules, state: projection.state })
  const toVisual = (visual: TextOpenWorldPlayerMediaVisualV1, kind: 'background' | 'portrait', subject: string) => {
    const asset = assets.find(row => row.assetKey === visual.assetKey)
    return { slotKey: visual.slotKey, kind, subject, altText: visual.altText, fallbackText: visual.fallbackText,
      asset: asset ? { assetKey: asset.assetKey, name: asset.name, assetHash: asset.blobContentHash,
        mimeType: asset.mimeType, byteSize: asset.byteSize } : null }
  }
  const visuals = actors.flatMap(actor => {
    const visual = media.portraitByActorKey[actor.key]
    return visual ? [toVisual(visual, 'portrait', actor.name)] : []
  })
  if (media.currentLocationBackground &&
    projectTextOpenWorldPlayerEndingV1({ projection, sessionStatus: session.status }).phase === 'in-progress') {
    visuals.unshift(toVisual(media.currentLocationBackground, 'background', location))
  }
  return { session, runtime, location, visuals }
}

export async function listMcpOpenWorldPlayerMedia(owner: Owner, sessionId: number) {
  const { runtime, location, visuals } = await readPlayerMedia(owner, sessionId)
  return { ...runtime, location, visuals }
}

export async function previewMcpOpenWorldPlayerMedia(owner: Owner, input: Read) {
  const { runtime, session, location, visuals } = await readPlayerMedia(owner, input.sessionId)
  if (input.runtimeSourceHash !== runtime.runtimeSourceHash || input.baseSequence !== runtime.baseSequence ||
    input.baseStateHash !== runtime.baseStateHash) throw changed()
  const visual = visuals.find(row => row.slotKey === input.slotKey)
  if (!visual?.asset) throw mcpUnavailable()
  const { asset } = visual
  if (asset.assetHash !== input.assetHash) throw changed()
  const review = { location, label: asset.name, description: visual.altText, subject: visual.subject,
    baseSequence: runtime.baseSequence, media: asset }
  return { session, runtime, asset, review }
}

export async function readMcpOpenWorldPlayerMedia(owner: Owner, auth: McpAuthorization, input: Read) {
  const { session, runtime, asset } = await previewMcpOpenWorldPlayerMedia(owner, input)
  const source = await productRuntimeSourceForSessionV1(session)
  const resolved = await resolveProductRuntimeSource({ scope: owner.scope, source })
  try {
    if (resolved.runtimeSourceHash !== input.runtimeSourceHash) throw changed()
    const blob = await resolved.mediaResolver.read(asset.assetKey).catch(() => { throw mcpUnavailable() })
    if (blob.size !== asset.byteSize || blob.type !== asset.mimeType) throw changed()
    await previewMcpOpenWorldPlayerMedia(await readAuthorizedWorkspace(auth), input)
    return { blob, runtime, asset, filename: productMediaFilename(asset.assetKey, asset.mimeType) }
  } finally { resolved.mediaResolver.dispose() }
}
