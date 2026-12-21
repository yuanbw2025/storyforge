import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { chatMediaFrameV1 } from '../character-interaction/media-contract'
import { readChatVisualPausedV1 } from '../character-interaction/runtime-visual-preferences'
import { readChatCurrentVisualJobsV1 } from '../character-interaction/runtime-visuals'
import { db } from '../db/schema'
import { readProductMediaBlobData } from '../product-production/media-blob-store'
import { productRuntimeSourceForSessionV1, resolveProductRuntimeSource } from '../product-production/preview-source'
import type { ProductMediaAsset } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { productMediaFilename } from './attachments'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { checkMcpChatSaveHead, type ChatPlayerReview } from './chat-player'

type Owner = WorkspaceOwnershipResolution
type List = McpToolArguments['storyforge_chat_player_media_list']
type Read = McpToolArguments['storyforge_chat_player_media_read']
type Native = Awaited<ReturnType<typeof checkMcpChatSaveHead>>
type Resolved = Awaited<ReturnType<typeof resolveProductRuntimeSource>>
type Placement = 'background' | 'avatar' | 'portrait' | 'illustration'
type ChatFrameImage = {
  assetKey: string; name: string; mimeType: string; byteSize: number; assetHash: string; altText: string
  usage: Placement; participantKey?: string; runtimeAsset?: ProductMediaAsset
}
const moved = () => new McpActionError('conflict', new ProjectCopyText('/source_e95c0539a3dcee11148b91b2', 'The current chat frame or its original image changed.'))

async function frameImages(owner: Owner, { interaction, view, messages }: Native, { runtimePackage: pkg }: Resolved) {
  if (pkg.version !== 1) throw mcpUnavailable()
  const images: ChatFrameImage[] = []
  const bindings = pkg.interaction?.chatMedia
  if (!bindings) return { images, current: undefined }
  const assets = new Map(pkg.presentation?.assets.map(asset => [asset.assetKey, asset]))
  const frame = chatMediaFrameV1(pkg, interaction)
  const addFrozen = (key: string | null, usage: Placement, participantKey?: string) => {
    const asset = key ? assets.get(key) : undefined
    if (asset) images.push({ assetKey: asset.assetKey, name: asset.name, mimeType: asset.mimeType, byteSize: asset.byteSize,
      assetHash: asset.blobContentHash, altText: asset.altText, usage, participantKey })
  }
  const visibleSpeakers = new Set(messages.filter(message => message.role === 'character').map(message => message.speakerKey))
  const present = new Set(view.participants.map(item => item.key))
  addFrozen(frame.backgroundAssetKey, 'background')
  for (const role of bindings.participants) if (present.has(role.participantKey) || visibleSpeakers.has(role.participantKey)) {
    addFrozen(role.avatarAssetKey, 'avatar', role.participantKey)
  }
  for (const role of frame.participants) addFrozen(role.portraitAssetKey, 'portrait', role.participantKey)
  const design = pkg.interaction?.chatVisualDesign
  if (!design?.runtime.enabled) return { images, current: undefined }
  const jobs = await readChatCurrentVisualJobsV1(owner.scope, view.sessionId, design, interaction)
  for (const { request, job } of jobs.entries) {
    const usage = request.kind === 'background' ? 'background' : request.kind === 'cg' ? 'illustration' : 'portrait'
    const participantKey = request.participantKey ?? undefined
    const existing = images.findIndex(image => image.usage === usage && image.participantKey === participantKey)
    if (usage === 'background' && existing >= 0) images.splice(existing, 1)
    if (job?.status !== 'available' || !job.asset || usage === 'portrait' && existing < 0) continue
    if (usage === 'portrait') images.splice(existing, 1)
    const asset = job.asset
    images.push({ assetKey: asset.assetKey, name: asset.name, mimeType: asset.mimeType, byteSize: asset.byteSize,
      assetHash: asset.contentHash, altText: asset.altText, usage, participantKey, runtimeAsset: asset })
  }
  const current = { frameKey: jobs.frameKey, paused: readChatVisualPausedV1(view.sessionId), requested: jobs.count, maxImages: design.runtime.maximumImages,
    slots: jobs.entries.map(({ request, job, canRetry }) => ({ kind: request.kind, participantKey: request.participantKey,
      status: job?.status ?? 'available_to_generate', canRetry })) }
  return { images, current }
}

async function withFrame<T>(owner: Owner, input: List, read: (frame: Awaited<ReturnType<typeof frameImages>>, native: Native, resolved: Resolved) => Promise<T>) {
  const native = await checkMcpChatSaveHead(owner, input)
  const resolved = await resolveProductRuntimeSource({ scope: owner.scope, source: await productRuntimeSourceForSessionV1(native.session) })
  try {
    if (resolved.runtimeSourceHash !== native.view.runtimeSourceHash || resolved.runtimePackage.productType !== 'character-interaction') throw mcpUnavailable()
    const frame = await frameImages(owner, native, resolved)
    return await read(frame, native, resolved)
  } finally { resolved.mediaResolver.dispose() }
}

export function listMcpChatMedia(owner: Owner, input: List) {
  return withFrame(owner, input, async ({ images, current }, { view }) => ({ sessionId: view.sessionId,
    runtimeSourceHash: view.runtimeSourceHash, baseSequence: view.baseSequence, baseStateHash: view.baseStateHash,
    assets: images.map(({ runtimeAsset, ...row }) => ({ ...row, source: runtimeAsset ? 'runtime' : 'frozen' })), runtime: current }))
}

function selectedImage(images: ChatFrameImage[], input: Read) {
  const asset = images.find(item => item.assetKey === input.assetKey)
  if (!asset) throw mcpUnavailable()
  if (asset.assetHash !== input.assetHash) throw moved()
  return asset
}

export function prepareMcpChatMediaRead(owner: Owner, input: Read) {
  return withFrame(owner, input, async ({ images }, { view }) => {
    const asset = selectedImage(images, input)
    const review: ChatPlayerReview = { action: 'media-read', scene: view.scene?.title, baseSequence: view.baseSequence,
      media: { name: asset.name, mimeType: asset.mimeType, byteSize: asset.byteSize, assetHash: asset.assetHash } }
    return { view, review }
  })
}

export async function readMcpChatMedia(owner: Owner, auth: McpAuthorization, input: Read) {
  return withFrame(owner, input, async ({ images }, { view }, resolved) => {
    const asset = selectedImage(images, input)
    let blob: Blob
    if (asset.runtimeAsset) {
      const verified = asset.runtimeAsset
      const records = await db.productMediaBlobs.where('mediaAssetId').equals(verified.id!).toArray()
      if (records.length !== 1) throw mcpUnavailable()
      const bytes = await readProductMediaBlobData({ scope: owner.scope, blob: records[0], expected: verified })
      blob = new Blob([bytes], { type: asset.mimeType })
    } else blob = await resolved.mediaResolver.read(asset.assetKey)
    if (blob.size !== asset.byteSize || blob.type !== asset.mimeType) throw moved()
    await prepareMcpChatMediaRead(await readAuthorizedWorkspace(auth), input)
    return { blob, name: asset.name, filename: productMediaFilename(asset.assetKey, asset.mimeType), assetHash: asset.assetHash,
      sessionId: view.sessionId, baseSequence: view.baseSequence, runtimeSourceHash: view.runtimeSourceHash }
  })
}
