import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { avgCueTimeline } from '../avg/cue-timeline'
import { avgRuntimeStage } from '../avg/executable-module'
import { applyAvgCue } from '../avg/runtime'
import { selectAvgSceneMediaWindowV1 } from '../avg/scene-media-window'
import { resolveProductRuntimeSource } from '../product-production/preview-source'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { productMediaFilename } from './attachments'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readBoundAvgPlayer } from './avg-player'

type Listing = McpToolArguments['storyforge_avg_player_media_list']
type Read = McpToolArguments['storyforge_avg_player_media_read']
type Owner = WorkspaceOwnershipResolution
type Player = Awaited<ReturnType<typeof readBoundAvgPlayer>>

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_6fab64f77be44e255d858b85', 'The selected AVG save or frozen media identity changed.'))

function selectMedia({ source, state, view, inventory }: Player, historyIndex?: number) {
  const { runtimePackage } = source
  const available = avgRuntimeStage(runtimePackage)?.assets ?? []
  const history = historyIndex === undefined ? undefined : state.avgReading?.history.find(entry => entry.index === historyIndex)
  if (historyIndex !== undefined && !history) throw mcpUnavailable()
  const { stage, cues, assets, snapshots } = state.presentation ?? {}
  let visibleStage = stage ?? null
  if (!history && visibleStage && view.beat) {
    const entries = avgCueTimeline(cues?.filter(cue => cue.beatKey === view.beat?.key) ?? [], false).entries
    visibleStage = entries.reduce((current, entry) => applyAvgCue(current, entry.cue, assets ?? [], snapshots ?? {}), visibleStage)
  }
  const keys = new Set(selectAvgSceneMediaWindowV1({ runtimePackage, sceneKey: view.scene?.key ?? null,
    currentLineKey: history ? null : view.beat?.key ?? null, stage: history ? null : visibleStage, images: true, audio: true,
    inventoryEntries: history ? [] : inventory.entries, historyAssetKey: history?.kind === 'line' ? history.voiceAssetKey : null, preloadScene: false }))
  return available.filter(asset => keys.has(asset.assetKey)).map(asset => ({ assetKey: asset.assetKey, kind: asset.kind, name: asset.name,
    mimeType: asset.mimeType, byteSize: asset.byteSize, assetHash: asset.blobContentHash ?? asset.contentHash }))
}

export async function listMcpAvgMedia(owner: Owner, input: Listing) {
  const native = await readBoundAvgPlayer(owner, input.sessionId)
  const { runtimeSourceHash, baseSequence, baseStateHash } = native.view
  return { sessionId: input.sessionId, runtimeSourceHash, baseSequence, baseStateHash, assets: selectMedia(native, input.historyIndex) }
}

export async function previewMcpAvgMedia(owner: Owner, input: Read) {
  const native = await readBoundAvgPlayer(owner, input.sessionId)
  const { runtimeSourceHash, baseSequence, baseStateHash, scene, title } = native.view
  if (input.runtimeSourceHash !== runtimeSourceHash || input.baseSequence !== baseSequence || input.baseStateHash !== baseStateHash) throw changed()
  const asset = selectMedia(native, input.historyIndex).find(row => row.assetKey === input.assetKey)
  if (!asset) throw mcpUnavailable()
  if (asset.assetHash !== input.assetHash) throw changed()
  return { native, asset, title, review: { scene: scene?.title, baseSequence, text: asset.name } }
}

export async function readMcpAvgMedia(owner: Owner, auth: McpAuthorization, input: Read) {
  const { native, asset } = await previewMcpAvgMedia(owner, input)
  const resolved = await resolveProductRuntimeSource({ scope: owner.scope, source: native.source.source })
  try {
    if (resolved.runtimeSourceHash !== input.runtimeSourceHash) throw changed()
    const blob = await resolved.mediaResolver.read(asset.assetKey)
    if (blob.size !== asset.byteSize || blob.type !== asset.mimeType) throw changed()
    await previewMcpAvgMedia(await readAuthorizedWorkspace(auth), input)
    return { blob, asset, filename: productMediaFilename(asset.assetKey, asset.mimeType) }
  } finally { resolved.mediaResolver.dispose() }
}
