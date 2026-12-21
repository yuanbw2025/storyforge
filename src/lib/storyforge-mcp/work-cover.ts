import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { useBackupStore } from '../../stores/backup'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { db } from '../db/schema'
import { prepareManualWorkCover, readManualWorkCoverBytes } from '../work-cover/manual-image'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { updateWorkCover } from '../workspace/works'
import { hashMcpFile } from './attachments'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace,
  type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
export type PreparedMcpWorkCover = Awaited<ReturnType<typeof prepareMcpWorkCover>>

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_505175e8bdae8d1fe1743662', 'The native Work or its saved cover changed. Review the current cover.'))

export function checkMcpWorkCover(owner: Owner, expectedUpdatedAt?: number) {
  if (owner.project.workspacePurpose !== 'independent-work') throw mcpUnavailable()
  const { coverImage, updatedAt, title } = owner.work
  if (expectedUpdatedAt !== undefined && updatedAt !== expectedUpdatedAt) throw changed()
  let blob
  if (coverImage) {
    try { blob = readManualWorkCoverBytes(coverImage) }
    catch { throw new McpActionError('conflict', new ProjectCopyText('/source_fe45778d235967d0dfa1f9fd', 'The saved cover could not be read as a native image.')) }
  }
  return { title, updatedAt, blob }
}

export async function describeMcpWorkCover(owner: Owner, auth: McpAuthorization) {
  const { updatedAt, blob } = checkMcpWorkCover(owner)
  const cover = blob ? { mimeType: blob.type, size: blob.size, hash: await hashMcpFile(blob, auth.signal) } : null
  assertMcpAuthorization(auth)
  return { workId: owner.scope.workId, updatedAt, cover }
}

export async function readMcpWorkCover(owner: Owner, auth: McpAuthorization, input: { expectedUpdatedAt: number; coverHash: string }) {
  const { blob } = checkMcpWorkCover(owner, input.expectedUpdatedAt)
  if (!blob) throw mcpUnavailable()
  if (await hashMcpFile(blob, auth.signal) !== input.coverHash) throw changed()
  return { blob, filename: `storyforge-work-${owner.scope.workId}-cover.${blob.type.split('/')[1]}` }
}

export async function prepareMcpWorkCover(owner: Owner, auth: McpAuthorization, expectedUpdatedAt: number, file: File) {
  checkMcpWorkCover(owner, expectedUpdatedAt)
  const { image, width, height } = await prepareManualWorkCover(file).catch(() => {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_be7845e587093335a851d100', 'Choose a decodable PNG, JPEG or WebP within the native Work cover limits.'))
  })
  return { kind: 'work-cover' as const, fileName: file.name, byteSize: file.size, digest: await hashMcpFile(file, auth.signal), image,
    preview: { width, height, mimeType: file.type } }
}

export async function recoverMcpWorkCoverChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (proof) return { workId: owner.scope.workId, snapshotId: proof.snapshotId, changed: true,
    coverHash: proof.receipt.postStateHash === await sha256Text('') ? null : proof.receipt.postStateHash }
}

export async function saveMcpWorkCover(owner: Owner, auth: McpAuthorization, expectedUpdatedAt: number, operationId: string,
  file?: PreparedMcpWorkCover) {
  checkMcpWorkCover(owner, expectedUpdatedAt)
  const image = file?.image ?? ''
  if (image === (owner.work.coverImage ?? '')) return { ...await describeMcpWorkCover(owner, auth), changed: false }
  const postStateHash = file ? await hashMcpFile(readManualWorkCoverBytes(image), auth.signal) : await sha256Text('')
  if (file && file.digest !== postStateHash) throw changed()
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_9fdc6ae433540aa234b99fbe'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const updatedAt = await db.transaction('rw', db.projects, db.worlds, db.works, db.snapshots, async tx => {
    await assertWorkspaceCommitAuthority(auth, tx)
    const saved = await updateWorkCover(owner.scope, image, expectedUpdatedAt, tx)
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash, changeCount: 1, changedRecords: 1 }, tx)
    return saved
  })
  const actualOwner = await readAuthorizedWorkspace(auth)
  const actual = await describeMcpWorkCover(actualOwner, auth)
  const receipt = await recoverMcpWorkCoverChange(actualOwner, operationId)
  if (!receipt || actual.updatedAt !== updatedAt || (actual.cover?.hash ?? null) !== receipt.coverHash) {
    throw new ProjectCopyError('/source_c994b732995239a4790a162f', 'The native cover change could not be read back.')
  }
  return { ...actual, ...receipt }
}
