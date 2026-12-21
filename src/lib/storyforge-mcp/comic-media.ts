import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie, { type Transaction } from 'dexie'
import { useAIConfigStore } from '../../stores/ai-config'
import { useBackupStore } from '../../stores/backup'
import { commitUploadedComicAssetV1, generateComicPanelCandidatesV1, generateComicSubjectCandidatesV1,
  listComicMediaAssets, previewComicImageGenerationV1, removeComicMediaAssetV1, selectComicMediaAssetV1 } from '../comic/media-service'
import { comicPanelDraftKeyV1, comicVisualSubjectDraftKeyV1, comicVisualSubjectDraftV1, readComicAuthorDraft } from '../comic/authoring'
import { comicMediaRemovalTransactionTablesV1, inspectComicMediaRemovalV1 } from '../comic/media-lifecycle'
import { listComicPages, listComicVisualSubjects } from '../comic/service'
import { canonicalStringify, hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { prepareMediaBlobV1, readVerifiedMediaBlobV1 } from '../media/blob-store'
import { imageBindingFromAIConfigV1 } from '../media/capability'
import { MAX_RASTER_IMAGE_BYTES_V1 } from '../media/raster-image'
import type { ComicMediaAsset, ComicPanel, ComicTargetSpecV1, ComicVisualSubject, MediaRightsV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { readMcpAdaptationRoot } from './adaptation'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_comic_media_generate']
type Upload = McpToolArguments['storyforge_comic_media_upload']
type Select = McpToolArguments['storyforge_comic_media_select']
type Remove = McpToolArguments['storyforge_comic_media_remove']
type AssetRef = Pick<McpToolArguments['storyforge_comic_media_read'], 'assetKey' | 'contentHash'>
type Target = Upload['target']

async function mediaRoot(owner: Owner, editing = false, transaction?: Transaction) {
  const root = await readMcpAdaptationRoot(owner, transaction)
  if (root.medium !== 'comic') throw mcpUnavailable()
  if (editing && root.status === 'complete') throw new McpActionError('conflict', new ProjectCopyText('/source_2963773a4382adf1ebb6af27', 'Reopen the native comic review before changing its media.'))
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
    throw new McpActionError('conflict', new ProjectCopyText('/source_2f5a799e24f65c1a432f9ed7', 'Read the current unlocked comic target and its exact revision.'))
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
  if (original.contentHash !== args.contentHash) throw new McpActionError('conflict', new ProjectCopyText('/source_0027c64dba005819739d4201', 'Read the current native media content hash.'))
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
  catch { throw new McpActionError('conflict', new ProjectCopyText('/source_31fd57e8330863ee2d39e13f', 'The currently configured StoryForge provider has no native comic image connection.')) }
  const modelHash = await hashCanonicalValue(binding)
  const rights: MediaRightsV1 = { ...args.rights, source: 'provider-generated', version: 1, declaredAt: Date.now() }
  const common = { scope: owner.scope, aiConfig, imageModel: binding.model, rights,
    count: (root.targetSpec as ComicTargetSpecV1).renderCandidatesPerPanel, allowLimitedConsistency: args.allowLimitedConsistency,
    regenerateNonce: args.regenerate ? operationId : undefined, bindRightsToRequest: true }
  const input: Parameters<typeof previewComicImageGenerationV1>[0] = args.target.kind === 'panel'
    ? { ...common, panelId: args.target.id, expectedPanelRevision: args.target.revision }
    : { ...common, subjectId: args.target.id, expectedSubjectRevision: args.target.revision }
  const preview = await previewComicImageGenerationV1(input).catch(() => {
    throw new McpActionError('conflict', new ProjectCopyText('/source_4e527d2daea39bcbf59d10dc', 'Check the native image target, frozen source, confirmed visual bible and image provider capabilities. Reference images, seed and inpainting depend on the registered provider.'))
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
      throw new McpActionError('conflict', new ProjectCopyText('/source_c7be168517c7c31d2ea451f3', 'The approved image target, prompt or provider connection changed.'))
    }
    return current.input
  }
  const input = { ...await assertCurrentRequest(owner), signal: auth.signal, expectedRequestHash: approvedRequestHash,
    assertMayDispatch: async () => { await assertCurrentRequest(await readAuthorizedWorkspace(auth)) },
    assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }
  const native = 'panelId' in input ? await generateComicPanelCandidatesV1(input) : await generateComicSubjectCandidatesV1(input)
  const saved = await readMcpComicGeneratedImages(owner, native.requestHash, input.count)
  if (!saved) throw new ProjectCopyError('/source_a2b21a1a136c5ed11a20771d', 'The original native image candidates could not be read back.')
  return saved
}

export async function prepareMcpComicMediaFile(owner: Owner, args: Upload, file: File) {
  await requireMcpComicMediaTarget(owner, args.target)
  if (!file.size || file.size > MAX_RASTER_IMAGE_BYTES_V1) throw new McpActionError('invalid_input', new ProjectCopyText('/source_5101367a96f300b7d676f754', 'Select a supported raster image within the native size limit.'))
  const data = await file.arrayBuffer()
  const image = await prepareMediaBlobV1(data).catch(() => { throw new McpActionError('invalid_input', new ProjectCopyText('/source_bfa130801834bcd96dd2fdd8', 'The image cannot be decoded by StoryForge.')) })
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
  const snapshotId = await snapshotMediaAction(owner, auth, getProjectCopy().text('/source_d563bec8669e3a61580f98b4'))
  await commitUploadedComicAssetV1({ scope: owner.scope, ...targetId(args.target), expectedRevision: args.target.revision, data: file.data,
    rights: { ...args.rights, source: 'author-upload', version: 1, declaredAt: Date.now() },
    recordAsset: async (asset, contentHash) => {
      if (file.digest !== contentHash) throw new ProjectCopyError('/source_962fc5cba83ed7d1a474cd01', 'The original comic image no longer matches the author’s selection.')
      await recordMediaAction(owner, auth, snapshotId, operationId, 'upload', args.target, asset, contentHash)
    },
  })
  const proof = await recoverMcpComicMedia(owner, operationId)
  if (!proof || proof.snapshotId !== snapshotId) throw new ProjectCopyError('/source_78909c7450c1b77f12beb198', 'The image import was not verifiable.')
  await comicAsset(owner, proof)
  return proof
}

export async function selectMcpComicMedia(owner: Owner, auth: McpAuthorization, operationId: string, args: Select) {
  const before = await previewMcpComicMediaSelection(owner, args)
  const snapshotId = await snapshotMediaAction(owner, auth, getProjectCopy().text('/source_d78cba03d4be8568d38336f3'))
  await selectComicMediaAssetV1({ scope: owner.scope, ...targetId(args.target), assetKey: args.assetKey, expectedRevision: args.target.revision, expectedContentHash: args.contentHash,
    recordSelection: async (next, asset) => {
      if (asset.id !== before.asset.id || asset.blobObjectId !== before.asset.blobObjectId
        || next.selectedMediaAssetKey !== args.assetKey || next.revision !== args.target.revision + 1) throw new ProjectCopyError('/source_f6ecfa4342387f3504dc2c35', 'The selected comic image changed.')
      await recordMediaAction(owner, auth, snapshotId, operationId, 'select', { ...args.target, revision: next.revision }, asset, args.contentHash)
    },
  })
  const proof = await recoverMcpComicMedia(owner, operationId)
  if (!proof || proof.snapshotId !== snapshotId) throw new ProjectCopyError('/source_e2ebd010a9f5b65c58871409', 'The comic image selection was not verifiable.')
  return proof
}

function mediaRemovalTables() {
  return scopeTransactionTables(...comicMediaRemovalTransactionTablesV1(), db.agentConversations, db.agentEvents, db.snapshots)
}

function matchesComicDraft(saved: string | null, official: unknown) {
  if (saved == null) return true
  try { return canonicalStringify(JSON.parse(saved)) === canonicalStringify(official) }
  catch { return false }
}

async function readMcpComicMediaRemoval(owner: Owner, args: Remove, transaction: Transaction) {
  const root = await mediaRoot(owner, true, transaction)
  if (root.revision !== args.adaptationRevision || root.activeSourceManifestHash !== args.manifestHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a96083f7856b5f193fb77148', 'Read the current comic production revision and frozen source before removing media.'))
  }
  const { scope } = owner
  const current = await transaction.table<ComicMediaAsset, number>(db.comicMediaAssets.name).where('[workId+stableKey]')
    .equals([scope.workId, args.assetKey]).first()
  if (current?.adaptationProjectId !== root.id || current.projectId !== scope.projectId || current.workId !== scope.workId
    || current.disposition !== 'available') throw mcpUnavailable()
  const impact = await inspectComicMediaRemovalV1({ scope, adaptationProjectId: root.id, assetKeys: [args.assetKey] }, transaction)
  const [original] = impact.originals
  if (!original || original.contentHash !== args.contentHash) throw new McpActionError('conflict', new ProjectCopyText('/source_0027c64dba005819739d4201', 'Read the current native media content hash.'))
  if (impact.locked) throw new McpActionError('conflict', new ProjectCopyText('/source_7a9c3ef2ccbf429c0107be39', 'Unlock the affected panel, page or visual subject before removing its image.'))
  if (impact.panels.length + impact.subjects.length + impact.references.length > 0 && !args.clearReferences) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_58a2bdb19229bd92ab93e963', 'Explicitly approve clearing existing uses of this native image before asking the author to remove it.'))
  }
  for (const panel of impact.panels) {
    if (!matchesComicDraft(await readComicAuthorDraft(scope, comicPanelDraftKeyV1(panel), transaction), panel)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_deff79eeffc868fdcddf18d1', 'Save the current panel draft before removing its selected image.'))
    }
  }
  for (const subject of impact.subjects) {
    const saved = await readComicAuthorDraft(scope, comicVisualSubjectDraftKeyV1(subject), transaction)
    if (!matchesComicDraft(saved, comicVisualSubjectDraftV1(subject))) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_c23fca13dda919be1f8a9e6b', 'Save the current visual subject draft before removing its selected image.'))
    }
  }
  const review = { asset: current, original, selectedPanels: impact.panels, selectedSubjects: impact.subjects, references: impact.references }
  return { root, review, reviewHash: hashCanonicalValueInTransactionV1({ revision: root.revision, clearReferences: args.clearReferences === true, review }) }
}

export async function prepareMcpComicMediaRemoval(owner: Owner, args: Remove) {
  await flushPendingEditsV1()
  return db.transaction('r', mediaRemovalTables(), transaction => Dexie.waitFor(readMcpComicMediaRemoval(owner, args, transaction)))
}

export async function recoverMcpComicMediaRemoval(owner: Owner, operationId: string) {
  const root = await mediaRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const saved = proof?.receipt.comicMediaRemoval
  if (!proof || saved?.adaptationId !== root.id) return undefined
  return { ...saved, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function removeMcpComicMedia(owner: Owner, auth: McpAuthorization, operationId: string, args: Remove, reviewHash: string) {
  const stale = () => new McpActionError('conflict', new ProjectCopyText('/source_c028ded0d726e9d4ab21b463', 'The selected comic image or its current references changed during approval.'))
  const before = await prepareMcpComicMediaRemoval(owner, args)
  if (before.reviewHash !== reviewHash) throw stale()
  const snapshotId = await snapshotMediaAction(owner, auth, getProjectCopy().text('/source_adb42ea8b12c0de199c993e8'))
  const assertBeforeChange = async (transaction: Transaction) => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    if ((await readMcpComicMediaRemoval(owner, args, transaction)).reviewHash !== reviewHash) throw stale()
  }
  const saveReceipt = async (transaction: Transaction) => {
    const root = await mediaRoot(owner, true, transaction)
    const { asset, original, selectedPanels, selectedSubjects, references } = before.review
    if (root.id !== before.root.id || root.revision !== before.root.revision) throw stale()
    const media = transaction.table<ComicMediaAsset, number>(db.comicMediaAssets.name)
    if (await media.get(asset.id!)) throw new ProjectCopyError('/source_67480f5cb3d1d78680999072', 'The original native asset still exists in this comic draft.')
    const panels = await transaction.table<ComicPanel, number>(db.comicPanels.name).bulkGet(selectedPanels.map(row => row.id!))
    const subjects = await transaction.table<ComicVisualSubject, number>(db.comicVisualSubjects.name).bulkGet(selectedSubjects.map(row => row.id!))
    const remaining = await media.bulkGet(references.map(row => row.id!))
    if (panels.some((row, index) => !row || row.selectedMediaAssetKey !== null || row.revision !== selectedPanels[index].revision + 1)
      || subjects.some((row, index) => !row || row.selectedMediaAssetKey !== null || row.revision !== selectedSubjects[index].revision + 1)
      || remaining.some(row => !row || row.referenceAssetKeys.includes(args.assetKey))) throw new ProjectCopyError('/source_f1df9c63d3ef37eeeb89c417', 'The native comic image references could not be verified.')
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId,
      changedRecords: 1 + panels.length + subjects.length + remaining.length, changeCount: 1,
      postStateHash: hashCanonicalValueInTransactionV1({ root, removed: original, panels, subjects, remaining }),
      comicMediaRemoval: { adaptationId: root.id, assetKey: args.assetKey, contentHash: original.contentHash, blobObjectId: original.blobObjectId,
        clearedPanelIds: panels.map(row => row!.id!), clearedSubjectIds: subjects.map(row => row!.id!), clearedReferenceKeys: remaining.map(row => row!.stableKey) },
    }, transaction)
  }
  await removeComicMediaAssetV1({ scope: owner.scope, assetKey: args.assetKey, clearReferences: args.clearReferences }, {
    commitTables: mediaRemovalTables(), assertBeforeChange: transaction => Dexie.waitFor(assertBeforeChange(transaction)),
    assertCommitAuthority: (transaction: Transaction) => Dexie.waitFor(saveReceipt(transaction)),
  })
  const result = await recoverMcpComicMediaRemoval(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_c368ac0f98c40d1180321d96', 'The native image removal receipt could not be verified.')
  return result
}
