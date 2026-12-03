import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useBackupStore } from '../../stores/backup'
import { commitUploadedComicAssetV1, generateComicPanelCandidatesV1, generateComicSubjectCandidatesV1,
  listComicMediaAssets, previewComicImageGenerationV1, selectComicMediaAssetV1 } from '../comic/media-service'
import { listComicPages, listComicVisualSubjects } from '../comic/service'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { prepareMediaBlobV1, readVerifiedMediaBlobV1 } from '../media/blob-store'
import { imageBindingFromAIConfigV1 } from '../media/capability'
import { MAX_RASTER_IMAGE_BYTES_V1 } from '../media/raster-image'
import type { ComicMediaAsset, ComicTargetSpecV1, MediaRightsV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpAdaptationRoot } from './adaptation'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_comic_media_generate']
type Upload = McpToolArguments['storyforge_comic_media_upload']
type Select = McpToolArguments['storyforge_comic_media_select']
type AssetRef = Pick<McpToolArguments['storyforge_comic_media_read'], 'assetKey' | 'contentHash'>
type Target = Upload['target']

async function mediaRoot(owner: Owner, editing = false) {
  const root = await readMcpAdaptationRoot(owner)
  if (root.medium !== 'comic') throw mcpUnavailable()
  if (editing && root.status === 'complete') throw new McpActionError('conflict', 'Reopen the native comic review before changing its media.')
  return root
}

function targetId(target: Target) {
  return target.kind === 'panel' ? { panelId: target.id } : { subjectId: target.id }
}

export async function requireMcpComicMediaTarget(owner: Owner, target: Target) {
  const root = await mediaRoot(owner, true)
  const row = target.kind === 'panel'
    ? (await listComicPages(owner.scope)).flatMap(page => page.panels).find(panel => panel.id === target.id)
    : (await listComicVisualSubjects(owner.scope)).find(subject => subject.id === target.id)
  if (!row) throw mcpUnavailable()
  if (row.revision !== target.revision || row.status === 'locked') {
    throw new McpActionError('conflict', 'Read the current unlocked comic target and its exact revision.')
  }
  return { adaptationId: root.id, key: row.stableKey, revision: row.revision }
}

export async function listMcpComicMedia(owner: Owner) {
  const root = await mediaRoot(owner)
  const [assets, pages, subjects] = await Promise.all([listComicMediaAssets(owner.scope), listComicPages(owner.scope), listComicVisualSubjects(owner.scope)])
  const panels = pages.flatMap(page => page.panels)
  const entries = await Promise.all(assets.filter(asset => asset.adaptationProjectId === root.id && asset.disposition === 'available').map(async asset => {
    const blob = await db.mediaBlobObjects.get(asset.blobObjectId)
    if (!blob || blob.disposition !== 'available') return undefined
    const panel = panels.find(row => row.id === asset.panelId)
    const subject = subjects.find(row => row.stableKey === asset.subjectKey)
    const target = panel ?? subject
    if (!target?.id) return undefined
    return { assetKey: asset.stableKey, contentHash: blob.contentHash, mimeType: blob.mimeType, width: blob.width, height: blob.height,
      role: asset.role, origin: asset.origin, selected: target.selectedMediaAssetKey === asset.stableKey,
      target: { kind: panel ? 'panel' : 'subject', id: target.id, key: target.stableKey, revision: target.revision } }
  }))
  return { assets: entries.filter(entry => entry !== undefined),
    subjects: subjects.map(subject => ({ kind: 'subject', id: subject.id, key: subject.stableKey, revision: subject.revision, label: subject.label })) }
}

async function comicAsset(owner: Owner, args: AssetRef) {
  const root = await mediaRoot(owner)
  const asset = (await listComicMediaAssets(owner.scope)).find(row => row.stableKey === args.assetKey && row.adaptationProjectId === root.id)
  if (!asset || asset.disposition !== 'available') throw mcpUnavailable()
  const original = await readVerifiedMediaBlobV1({ scope: owner.scope, blobObjectId: asset.blobObjectId }).catch(() => { throw mcpUnavailable() })
  if (original.contentHash !== args.contentHash) throw new McpActionError('conflict', 'Read the current native media content hash.')
  if (original.width !== asset.quality.width || original.height !== asset.quality.height || original.mimeType !== asset.quality.mimeType) throw mcpUnavailable()
  return { asset, original }
}

export async function previewMcpComicMediaSelection(owner: Owner, args: Select) {
  const target = await requireMcpComicMediaTarget(owner, args.target)
  const { asset } = await comicAsset(owner, args)
  if ((args.target.kind === 'panel' && asset.panelId !== args.target.id)
    || (args.target.kind === 'subject' && asset.subjectKey !== target.key)) throw mcpUnavailable()
  return { asset, target }
}

export async function readMcpComicMedia(owner: Owner, args: AssetRef) {
  const { asset, original } = await comicAsset(owner, args)
  const mimeType = original.mimeType
  const extension = mimeType === 'image/jpeg' ? 'jpg' : mimeType === 'image/webp' ? 'webp' : 'png'
  return { blob: new Blob([original.data], { type: mimeType }), fileName: asset.stableKey + '.' + extension,
    metadata: { assetKey: asset.stableKey, contentHash: original.contentHash, role: asset.role, origin: asset.origin,
      mimeType, width: original.width, height: original.height, rights: asset.rights, providerReceipt: asset.providerReceipt,
      referenceAssetKeys: asset.referenceAssetKeys } }
}

async function prepareComicImageCall(owner: Owner, args: Generate, operationId: string) {
  const root = await mediaRoot(owner, true)
  const aiConfig = useAIConfigStore.getState().config
  let binding
  try { binding = imageBindingFromAIConfigV1(aiConfig, args.imageModel) }
  catch { throw new McpActionError('conflict', 'The currently configured StoryForge provider has no native comic image connection.') }
  const modelHash = await hashCanonicalValue(binding)
  const rights: MediaRightsV1 = { ...args.rights, source: 'provider-generated', version: 1, declaredAt: Date.now() }
  const common = { scope: owner.scope, aiConfig, imageModel: binding.model, rights,
    count: (root.targetSpec as ComicTargetSpecV1).renderCandidatesPerPanel, allowLimitedConsistency: args.allowLimitedConsistency,
    regenerateNonce: args.regenerate ? operationId : undefined, bindRightsToRequest: true }
  const input: Parameters<typeof previewComicImageGenerationV1>[0] = args.target.kind === 'panel'
    ? { ...common, panelId: args.target.id, expectedPanelRevision: args.target.revision }
    : { ...common, subjectId: args.target.id, expectedSubjectRevision: args.target.revision }
  const preview = await previewComicImageGenerationV1(input).catch(() => {
    throw new McpActionError('conflict', 'Check the native image target, frozen source, confirmed visual bible and image provider capabilities. Reference images, seed and inpainting depend on the registered provider.')
  })
  const destination = new URL(binding.baseUrl).origin
  return { input, preview, modelHash, model: { model: binding.model, provider: binding.provider, destination } }
}

export async function previewMcpComicImageGeneration(owner: Owner, args: Generate, operationId: string) {
  const { preview, modelHash, model, input } = await prepareComicImageCall(owner, args, operationId)
  return { ...preview, modelHash, model, count: input.count }
}

export async function readMcpComicGeneratedImages(owner: Owner, requestHash: string, expectedCount: number) {
  const root = await mediaRoot(owner)
  const native = await db.comicMediaAssets.where('requestHash').equals(requestHash)
    .filter(asset => asset.workId === owner.scope.workId && asset.projectId === owner.scope.projectId
      && asset.adaptationProjectId === root.id && asset.origin === 'generated' && asset.disposition === 'available').sortBy('candidateIndex')
  if (native.length !== expectedCount) return undefined
  const assets = await Promise.all(native.map(async asset => {
    const original = await readVerifiedMediaBlobV1({ scope: owner.scope, blobObjectId: asset.blobObjectId })
    if (original.mimeType !== asset.quality.mimeType || original.width !== asset.quality.width || original.height !== asset.quality.height) throw mcpUnavailable()
    return { assetKey: asset.stableKey, contentHash: original.contentHash, role: asset.role, mimeType: original.mimeType,
      width: original.width, height: original.height, referenceAssetKeys: asset.referenceAssetKeys,
      provider: asset.providerReceipt?.provider, model: asset.providerReceipt?.model }
  }))
  return { requestHash, assets, capabilityWarnings: native[0].quality.continuityWarnings }
}

export async function generateMcpComicImages(
  owner: Owner, auth: McpAuthorization, args: Generate, operationId: string, approvedRequestHash: string, approvedModelHash: string,
) {
  const assertCurrentRequest = async (currentOwner: Owner) => {
    const current = await prepareComicImageCall(currentOwner, args, operationId)
    if (current.preview.requestHash !== approvedRequestHash || current.modelHash !== approvedModelHash) {
      throw new McpActionError('conflict', 'The approved image target, prompt or provider connection changed.')
    }
    return current.input
  }
  const input = { ...await assertCurrentRequest(owner), signal: auth.signal, expectedRequestHash: approvedRequestHash,
    assertMayDispatch: async () => { await assertCurrentRequest(await readAuthorizedWorkspace(auth)) },
    assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }
  const native = 'panelId' in input ? await generateComicPanelCandidatesV1(input) : await generateComicSubjectCandidatesV1(input)
  const saved = await readMcpComicGeneratedImages(owner, native.requestHash, input.count)
  if (!saved) throw Error('The original native image candidates could not be read back.')
  return saved
}

export async function prepareMcpComicMediaFile(owner: Owner, args: Upload, file: File) {
  await requireMcpComicMediaTarget(owner, args.target)
  if (!file.size || file.size > MAX_RASTER_IMAGE_BYTES_V1) throw new McpActionError('invalid_input', 'Select a supported raster image within the native size limit.')
  const data = await file.arrayBuffer()
  const image = await prepareMediaBlobV1(data).catch(() => { throw new McpActionError('invalid_input', 'The image cannot be decoded by StoryForge.') })
  return { kind: 'comic-media' as const, fileName: file.name, digest: image.contentHash, byteSize: data.byteLength, data,
    preview: { width: image.width, height: image.height, mimeType: image.mimeType } }
}

export type PreparedMcpComicMedia = Awaited<ReturnType<typeof prepareMcpComicMediaFile>>

export async function recoverMcpComicMedia(owner: Owner, operationId: string) {
  await mediaRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const recorded = proof?.receipt.comicMedia
  if (!proof || !recorded) return undefined
  return { ...recorded, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

async function snapshotMediaAction(owner: Owner, auth: McpAuthorization, label: string) {
  return useBackupStore.getState().createSnapshot(owner.scope.projectId, label, 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
}

function recordMediaAction(
  owner: Owner, auth: McpAuthorization, snapshotId: number, operationId: string, action: 'upload' | 'select',
  target: Target, asset: ComicMediaAsset, contentHash: string,
) {
  return writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
    operationId, changedRecords: 1, changeCount: 1, postStateHash: contentHash,
    comicMedia: { action, target, assetKey: asset.stableKey, contentHash },
  })
}

export async function uploadMcpComicMedia(owner: Owner, auth: McpAuthorization, operationId: string, args: Upload, file: PreparedMcpComicMedia) {
  await requireMcpComicMediaTarget(owner, args.target)
  const snapshotId = await snapshotMediaAction(owner, auth, '导入漫画原图前')
  await commitUploadedComicAssetV1({ scope: owner.scope, ...targetId(args.target), expectedRevision: args.target.revision, data: file.data,
    rights: { ...args.rights, source: 'author-upload', version: 1, declaredAt: Date.now() },
    recordAsset: async (asset, contentHash) => {
      if (file.digest !== contentHash) throw Error('The original comic image no longer matches the author’s selection.')
      await recordMediaAction(owner, auth, snapshotId, operationId, 'upload', args.target, asset, contentHash)
    },
  })
  const proof = await recoverMcpComicMedia(owner, operationId)
  if (!proof || proof.snapshotId !== snapshotId) throw Error('The image import was not verifiable.')
  await comicAsset(owner, proof)
  return proof
}

export async function selectMcpComicMedia(owner: Owner, auth: McpAuthorization, operationId: string, args: Select) {
  const before = await previewMcpComicMediaSelection(owner, args)
  const snapshotId = await snapshotMediaAction(owner, auth, '采用漫画图片前')
  await selectComicMediaAssetV1({ scope: owner.scope, ...targetId(args.target), assetKey: args.assetKey, expectedRevision: args.target.revision, expectedContentHash: args.contentHash,
    recordSelection: async (next, asset) => {
      if (asset.id !== before.asset.id || asset.blobObjectId !== before.asset.blobObjectId
        || next.selectedMediaAssetKey !== args.assetKey || next.revision !== args.target.revision + 1) throw Error('The selected comic image changed.')
      await recordMediaAction(owner, auth, snapshotId, operationId, 'select', { ...args.target, revision: next.revision }, asset, args.contentHash)
    },
  })
  const proof = await recoverMcpComicMedia(owner, operationId)
  if (!proof || proof.snapshotId !== snapshotId) throw Error('The comic image selection was not verifiable.')
  return proof
}
