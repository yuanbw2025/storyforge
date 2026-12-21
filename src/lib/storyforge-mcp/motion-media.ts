import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie, { type Transaction } from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { adaptationBriefTransactionTablesV1, inspectAdaptationFreshness } from '../adaptation/source-manifest'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { MAX_MEDIA_AUDIO_BYTES_V1, prepareAudioBlobV1, prepareMediaBlobV1, readVerifiedMediaObjectV1 } from '../media/blob-store'
import { MAX_RASTER_IMAGE_BYTES_V1 } from '../media/raster-image'
import { commitMotionDramaAssetReferenceV1, commitMotionDramaShotReferenceV1, inspectMotionMaterialRemovalV1, motionDramaDraftTransactionTablesV1,
  removeMotionMaterialSubject, requireMotionDramaRootsV1, selectMotionFrameReference, selectMotionMaterialReference } from '../motion-drama/service'
import type { MediaBlobObjectRecordV1, MediaRightsV1, MotionDramaAssetSubjectV1, MotionDramaAssetVersionV1, MotionDramaShotReferenceV1, MotionDramaShotV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpMotionRevision } from './motion'

type Owner = WorkspaceOwnershipResolution
type List = McpToolArguments['storyforge_motion_media_list']
type Read = McpToolArguments['storyforge_motion_media_read']
type Upload = McpToolArguments['storyforge_motion_media_upload']
type Select = McpToolArguments['storyforge_motion_media_select']
type Remove = McpToolArguments['storyforge_motion_material_remove']
type Target = Read['target']
type MediaChange = { action: 'upload'; args: Upload } | { action: 'select'; args: Select } | { action: 'remove'; args: Remove }

const PAGE_SIZE = 8
const suffixes: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'audio/wav': 'wav',
  'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a' }
const conflict = (message: string | ProjectCopyFragment) => new McpActionError('conflict', message)

function mediaTables() {
  return scopeTransactionTables(...motionDramaDraftTransactionTablesV1(), ...adaptationBriefTransactionTablesV1(),
    db.motionDramaAssetBindings, db.mediaBlobObjects, db.snapshots)
}

function verifyWork(owner: Owner, row: { id?: number; projectId: number; workId: number }) {
  if (!row.id || row.projectId !== owner.scope.projectId || row.workId !== owner.scope.workId) throw mcpUnavailable()
}

async function readTarget(owner: Owner, target: Target, transaction: Transaction) {
  const roots = await requireMotionDramaRootsV1(owner.scope, false, transaction)
  const adaptationId = roots.adaptation.id
  if (target.kind === 'material') {
    const [material, versions] = await Promise.all([
      transaction.table<MotionDramaAssetSubjectV1, number>(db.motionDramaAssetSubjects.name).where('adaptationProjectId').equals(adaptationId)
        .filter(row => row.stableKey === target.subjectKey).first(),
      transaction.table<MotionDramaAssetVersionV1, number>(db.motionDramaAssetVersions.name).where('adaptationProjectId').equals(adaptationId)
        .filter(row => row.subjectKey === target.subjectKey).sortBy('version'),
    ])
    for (const row of versions) verifyWork(owner, row)
    if (material) verifyWork(owner, material)
    return { roots, record: material, references: versions, selectedKey: material?.selectedVersionKey ?? null,
      audio: material?.kind === 'sound' || material?.kind === 'voice', label: material?.label, episodeNumber: null }
  }
  const [shot, frames] = await Promise.all([
    transaction.table<MotionDramaShotV1, number>(db.motionDramaShots.name).where('adaptationProjectId').equals(adaptationId)
      .filter(row => row.stableKey === target.shotKey && row.episodeNumber === roots.production.currentEpisodeNumber).first(),
    transaction.table<MotionDramaShotReferenceV1, number>(db.motionDramaShotReferences.name).where('adaptationProjectId').equals(adaptationId)
      .filter(row => row.shotKey === target.shotKey && row.role === target.role).sortBy('createdAt'),
  ])
  for (const row of frames) verifyWork(owner, row)
  if (shot) verifyWork(owner, shot)
  return { roots, record: shot, references: frames, selectedKey: frames.find(row => row.selected)?.stableKey ?? null,
    audio: false, label: target.shotKey + ' / ' + target.role, episodeNumber: shot?.episodeNumber ?? null }
}

type ReferenceRow = Awaited<ReturnType<typeof readTarget>>['references'][number]

async function referenceMetadata(owner: Owner, row: ReferenceRow, selectedKey: string | null, transaction: Transaction) {
  if (row.blobObjectId == null) return undefined
  const blob = await transaction.table<MediaBlobObjectRecordV1, number>(db.mediaBlobObjects.name).get(row.blobObjectId)
  if (blob) verifyWork(owner, blob)
  const available = !!blob?.data && blob.storageState === 'ready' && blob.disposition !== 'pending-delete'
    && !!suffixes[blob.mimeType] && (!('contentHash' in row) || row.contentHash === blob.contentHash)
  return { referenceKey: row.stableKey, selected: selectedKey === row.stableKey, available,
    contentHash: available ? blob.contentHash : null, mimeType: available ? blob.mimeType : null,
    byteSize: available ? blob.byteSize : null, blobObjectId: row.blobObjectId }
}

export async function listMcpMotionMedia(owner: Owner, { target, offset = 0 }: List) {
  return db.transaction('r', mediaTables(), transaction => Dexie.waitFor((async () => {
    const view = await readTarget(owner, target, transaction)
    if (!view.record) throw mcpUnavailable()
    const originals = view.references.filter(row => row.blobObjectId != null)
    const versions = []
    for (const row of originals.slice(offset, offset + PAGE_SIZE)) {
      const metadata = await referenceMetadata(owner, row, view.selectedKey, transaction)
      if (metadata) {
        const { blobObjectId: _blobId, ...visible } = metadata
        versions.push(visible)
      }
    }
    return { target, label: view.label, episodeNumber: view.episodeNumber, selectedKey: view.selectedKey, mediaKind: view.audio ? 'audio' : 'image',
      productionRevision: view.roots.production.revision, versions, nextOffset: offset + PAGE_SIZE < originals.length ? offset + PAGE_SIZE : null }
  })()))
}

async function inspectOriginal(owner: Owner, view: Awaited<ReturnType<typeof readTarget>>, reference: Read['reference'], transaction: Transaction) {
  if (!view.record) throw mcpUnavailable()
  const row = view.references.find(candidate => candidate.stableKey === reference.referenceKey)
  if (!row) throw mcpUnavailable()
  const metadata = await referenceMetadata(owner, row, view.selectedKey, transaction)
  if (!metadata?.available || !metadata.mimeType || !metadata.contentHash) throw mcpUnavailable()
  if (metadata.contentHash !== reference.contentHash) throw conflict(new ProjectCopyText('/source_6642244808c34507ce2a1b70', 'Read the current verified media checksum for this reference.'))
  return { row, metadata }
}

export async function readMcpMotionMedia(owner: Owner, { target, reference }: Read) {
  const { row, metadata } = await db.transaction('r', mediaTables(), transaction => Dexie.waitFor((async () =>
    inspectOriginal(owner, await readTarget(owner, target, transaction), reference, transaction))()))
  const original = await readVerifiedMediaObjectV1({ scope: owner.scope, blobObjectId: metadata.blobObjectId }).catch(() => { throw mcpUnavailable() })
  if (original.contentHash !== reference.contentHash || original.mimeType !== metadata.mimeType) throw mcpUnavailable()
  return { blob: new Blob([original.data], { type: original.mimeType }), fileName: `motion-reference-${original.id}.${suffixes[original.mimeType]}`,
    metadata: { ...reference, target, mimeType: original.mimeType, selected: metadata.selected, rights: row.rights,
      note: 'referenceNotes' in row ? row.referenceNotes : row.note } }
}

async function inspectChange(owner: Owner, change: MediaChange, transaction: Transaction) {
  const target: Target = change.action === 'remove' ? { kind: 'material', subjectKey: change.args.subjectKey } : change.args.target
  const view = await readTarget(owner, target, transaction)
  if (!view.record) throw mcpUnavailable()
  assertMcpMotionRevision(view.roots, change.args)
  if (change.action === 'remove' && (await inspectMotionMaterialRemovalV1(owner.scope, change.args.subjectKey, transaction)).referenced) {
    throw conflict(new ProjectCopyText('/source_a91b6806c2d8772391063a2f', 'The material is still referenced by the native script, shots or frame bindings.'))
  }
  const chosen = change.action === 'select' && change.args.reference
    ? (await inspectOriginal(owner, view, change.args.reference, transaction)).metadata : null
  const packs = await transaction.table<{ id?: number; episodeNumber: number; contentHash: string }, number>(db.motionDramaPromptPacks.name)
    .where('adaptationProjectId').equals(view.roots.adaptation.id).filter(row => view.episodeNumber == null || row.episodeNumber === view.episodeNumber).toArray()
  const reviewHash = hashCanonicalValueInTransactionV1({ change, target: view.record, references: view.references, chosen,
    packs: packs.map(row => ({ id: row.id, contentHash: row.contentHash })) })
  return { view, target, reviewHash, chosen, summary: { label: view.label, currentReference: view.selectedKey,
    requestedReference: chosen?.referenceKey ?? null, contentHash: chosen?.contentHash ?? null, affectedPacks: packs.length,
    ...(change.action === 'remove' && { removedDraftVersions: view.references.length }) } }
}

export async function prepareMcpMotionMediaChange(owner: Owner, change: MediaChange) {
  await flushPendingEditsV1()
  return db.transaction('r', mediaTables(), transaction => Dexie.waitFor(inspectChange(owner, change, transaction)))
}

export async function prepareMcpMotionMediaFile(owner: Owner, args: Upload, file: File) {
  const { view } = await prepareMcpMotionMediaChange(owner, { action: 'upload', args })
  const limit = view.audio ? MAX_MEDIA_AUDIO_BYTES_V1 : MAX_RASTER_IMAGE_BYTES_V1
  if (file.size < 1 || file.size > limit) throw new McpActionError('invalid_input', new ProjectCopyText('/source_fa6514fe4bbd8645bab089b9', 'Choose a reference within StoryForge’s native file size limit.'))
  const data = await file.arrayBuffer()
  try {
    const prepared = view.audio ? await prepareAudioBlobV1(data) : await prepareMediaBlobV1(data)
    return { kind: 'motion-media' as const, data, fileName: file.name, byteSize: data.byteLength, digest: prepared.contentHash,
      preview: { mimeType: prepared.mimeType, ...('width' in prepared && { width: prepared.width, height: prepared.height }) } }
  } catch { throw new McpActionError('invalid_input', view.audio ? new ProjectCopyText('/source_f489783231bae5b7e2eab346', 'Choose a supported original audio reference.') : new ProjectCopyText('/source_9bbdf0593536ca092a3bdd93', 'Choose a decodable original raster image.')) }
}

export type PreparedMcpMotionMedia = Awaited<ReturnType<typeof prepareMcpMotionMediaFile>>

export async function recoverMcpMotionMedia(owner: Owner, operationId: string) {
  const roots = await requireMotionDramaRootsV1(owner.scope)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const media = proof?.receipt.motionDramaMedia
  if (!proof || media?.productionId !== roots.production.id || media.adaptationId !== roots.adaptation.id) return undefined
  return { ...media, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function changeMcpMotionMedia(owner: Owner, auth: McpAuthorization, change: MediaChange, operationId: string,
  reviewHash: string, file?: PreparedMcpMotionMedia) {
  const before = await prepareMcpMotionMediaChange(owner, change)
  const stale = () => conflict(new ProjectCopyText('/source_073061037c20c76175a7ef42', 'The native motion-drama reference or frozen source changed during author approval.'))
  if (before.reviewHash !== reviewHash) throw stale()
  if (change.action === 'upload' && !file) throw mcpUnavailable()
  if (change.action === 'select' && change.args.reference) {
    await readMcpMotionMedia(owner, { target: before.target, reference: change.args.reference, requestKey: change.args.requestKey })
  }
  const { scope } = owner
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_dfebd7236f1c25c8fd94f3cf'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const check = async (transaction: Transaction) => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    if ((await inspectChange(owner, change, transaction)).reviewHash !== reviewHash
      || (await inspectAdaptationFreshness(before.view.roots.adaptation.id)).status !== 'unchanged') throw stale()
  }
  const record = async (transaction: Transaction) => {
    const view = await readTarget(owner, before.target, transaction)
    assertMcpMotionRevision(view.roots, { ...change.args, productionRevision: change.args.productionRevision + 1 })
    const selected = view.references.find(row => row.stableKey === view.selectedKey)
    const original = selected ? await referenceMetadata(owner, selected, view.selectedKey, transaction) : undefined
    const expectedHash = change.action === 'upload' ? file?.digest : before.chosen?.contentHash ?? null
    if (change.action === 'remove' ? view.record != null || view.references.length > 0
      : !view.record || (original?.contentHash ?? null) !== expectedHash) throw stale()
    if (change.action === 'select' && view.selectedKey !== (change.args.reference?.referenceKey ?? null)) throw stale()
    if (change.action === 'upload' && !selected) throw stale()
    const removedVersionIds = change.action === 'remove' ? before.view.references.flatMap(row => row.id == null ? [] : [row.id]) : []
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1 + removedVersionIds.length, changeCount: 1,
      postStateHash: hashCanonicalValueInTransactionV1({ target: view.record, references: view.references, original }),
      motionDramaMedia: { productionId: view.roots.production.id, adaptationId: view.roots.adaptation.id, productionRevision: view.roots.production.revision,
        target: before.target, action: change.action, selectedKey: view.selectedKey, contentHash: original?.contentHash ?? null, removedVersionIds },
    }, transaction)
  }
  const native = { scope, commitTables: mediaTables(), assertBeforeChange: (transaction: Transaction) => Dexie.waitFor(check(transaction)),
    assertCommitAuthority: (transaction: Transaction) => Dexie.waitFor(record(transaction)) }
  const { target } = before
  if (change.action === 'remove') {
    await removeMotionMaterialSubject({ ...native, subjectKey: change.args.subjectKey, expectedRevision: change.args.productionRevision })
  } else if (change.action === 'select') {
    const referenceKey = change.args.reference?.referenceKey ?? null
    const expectedRevision = change.args.productionRevision
    if (target.kind === 'material') await selectMotionMaterialReference({ ...native, subjectKey: target.subjectKey, versionKey: referenceKey, expectedRevision })
    else await selectMotionFrameReference({ ...native, shotKey: target.shotKey, role: target.role, referenceKey, expectedRevision })
  } else {
    const rights: MediaRightsV1 = { ...change.args.rights, source: 'author-upload', version: 1, declaredAt: Date.now() }
    const upload = { ...native, data: file!.data, rights, note: change.args.note }
    if (target.kind === 'material') await commitMotionDramaAssetReferenceV1({ ...upload, subjectKey: target.subjectKey })
    else await commitMotionDramaShotReferenceV1({ ...upload, shotKey: target.shotKey, role: target.role })
  }
  const outcome = await recoverMcpMotionMedia(owner, operationId)
  if (!outcome || outcome.snapshotId !== snapshotId) throw new ProjectCopyError('/source_c86743abfa547b3b9d4d679e', 'The native reference receipt could not be verified.')
  return outcome
}
