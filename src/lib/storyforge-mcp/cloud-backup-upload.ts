import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { getLang } from '../../i18n'
import { finishPendingGistUpload, readGistConnection, readPendingGistUpload, recordPendingGistUpload,
  useGistStore, withWorkspaceGistBackupLock, type PendingGistUpload } from '../../stores/gist'
import { hashCanonicalValue } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { exportToGist, findCreatedGist, GistUploadRejected, listGistRevisions, prepareGistUpload,
  readGistBackupHead, readGistUploadEvidence } from '../export/gist-export'
import { exportProjectJSON } from '../export/json-export'
import { readProjectJSONFile } from '../export/json-file'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_0dcfabadf7588a23ef8bedfd', 'The GitHub connection or bound backup changed. Review the new destination in StoryForge.'))

function readUploadDestination(owner: Owner) {
  const connection = readGistConnection()
  if (!connection) throw mcpUnavailable()
  return { ...connection, gistId: useGistStore.getState().projBackup(owner.scope.projectId)?.gistId }
}

type Destination = ReturnType<typeof readUploadDestination>

async function assertDestination(owner: Owner, auth: McpAuthorization, destination: Destination) {
  await assertWorkspaceCommitAuthority(auth)
  const actual = readUploadDestination(owner)
  if (actual.pat !== destination.pat || actual.username !== destination.username || actual.gistId !== destination.gistId) throw changed()
}

function requireNoPendingUpload(owner: Owner) {
  if (readPendingGistUpload(owner.scope.projectId)?.workspaceUid === owner.project.workspaceUid) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_8ced16939e5b8d688800bc44', 'The previous GitHub upload needs verification. Check its operation before approving another upload.'))
  }
}

export async function prepareMcpCloudBackupUpload(owner: Owner, auth: McpAuthorization) {
  requireNoPendingUpload(owner)
  const destination = readUploadDestination(owner)
  let previousRevision: string | undefined
  let existingFilename: string | undefined
  if (destination.gistId) {
    const head = await readGistBackupHead(destination.gistId, destination.pat, { privateOwner: destination.username, signal: auth.signal })
      .catch(() => { throw changed() })
    const data = await readProjectJSONFile(head.file).catch(() => { throw changed() })
    if (!head.revision || (data as { project?: { workspaceUid?: string } } | null)?.project?.workspaceUid !== owner.project.workspaceUid) throw changed()
    previousRevision = head.revision
    existingFilename = head.file.name
  }
  await flushPendingEditsV1()
  const data = await exportProjectJSON(owner.scope.projectId)
  if (data.project.workspaceUid !== owner.project.workspaceUid) throw mcpUnavailable()
  const backup = prepareGistUpload(data, existingFilename)
  const blob = new Blob([backup.content], { type: 'application/json' })
  const sourceSha256 = await hashMcpFile(blob, auth.signal)
  await assertDestination(owner, auth, destination)
  return { backup, destination, previousRevision, review: { filename: backup.filename, size: blob.size, sourceSha256,
    projectName: backup.name, account: destination.username, previousRevision, capturedAt: data.exportedAt } }
}

export type PreparedMcpCloudBackupUpload = Awaited<ReturnType<typeof prepareMcpCloudBackupUpload>>

async function readVerifiedUpload(owner: Owner, auth: McpAuthorization, destination: Destination,
  pending: PendingGistUpload, gistId: string, revisionHint?: string) {
  const remote = await readGistUploadEvidence(gistId, destination.pat, pending.evidence, {
    signal: auth.signal, privateOwner: destination.username, previousRevision: pending.previousRevision, revisionHint,
  })
  if (!remote || await hashMcpFile(remote.file, auth.signal) !== pending.evidence.sourceSha256) return
  await assertDestination(owner, auth, destination)
  const { revision, uploadedAt } = remote
  if (!finishPendingGistUpload(owner.scope.projectId, pending.evidence.reference, { gistId, revision, uploadedAt })) throw changed()
  return { workspaceUid: owner.project.workspaceUid, revision, uploadedAt, sourceSha256: pending.evidence.sourceSha256 }
}

const uploadReference = (operationId: string) => hashCanonicalValue({ gistUploadOperationId: operationId })

export async function uploadMcpCloudBackup(owner: Owner, auth: McpAuthorization, operationId: string, prepared: PreparedMcpCloudBackupUpload) {
  const projectId = owner.scope.projectId
  const { destination, backup, review, previousRevision } = prepared
  const reference = await uploadReference(operationId)
  return withWorkspaceGistBackupLock(projectId, async () => {
    requireNoPendingUpload(owner)
    await assertDestination(owner, auth, destination)
    if (destination.gistId) {
      const history = await listGistRevisions(destination.gistId, destination.pat, { signal: auth.signal, privateOwner: destination.username })
        .catch(() => { throw changed() })
      if (history[0]?.version !== previousRevision) throw changed()
    }
    await assertDestination(owner, auth, destination)
    const evidence = { reference, sourceSha256: review.sourceSha256, filename: backup.filename }
    const pending: PendingGistUpload = { workspaceUid: owner.project.workspaceUid, account: destination.username, gistId: destination.gistId,
      previousRevision, evidence, dispatchedAt: Date.now() }
    recordPendingGistUpload(projectId, pending)
    const uploaded = await exportToGist(backup, { pat: destination.pat, gistId: destination.gistId, evidence, signal: auth.signal }, getLang())
      .catch(error => {
        if (!(error instanceof GistUploadRejected)) throw error
        finishPendingGistUpload(projectId, reference)
        throw new McpActionError('not_available', ((status: number) => new ProjectCopyText('/source_3f494ca528c8464fbb14da6d', `GitHub declined the cloud backup upload (${status}).`, { p0: status }))(error.status))
      })
    try {
      pending.remoteResult = { gistId: uploaded.gistId, revision: uploaded.revision }
      recordPendingGistUpload(projectId, pending)
      const result = await readVerifiedUpload(owner, auth, destination, pending, uploaded.gistId, uploaded.revision)
      if (result) return result
    } catch {
      // Dispatch may already have committed. Keep its original reference for readback.
    }
    throw new ProjectCopyError('/source_584ed389b85686c50d6b3b45', 'The GitHub backup was sent and its exact revision or bytes still need verification.')
  })
}

export async function recoverMcpCloudBackupUpload(owner: Owner, auth: McpAuthorization, operationId: string, sourceSha256: string) {
  const projectId = owner.scope.projectId
  const reference = await uploadReference(operationId)
  return withWorkspaceGistBackupLock(projectId, async () => {
    const destination = readUploadDestination(owner)
    await assertDestination(owner, auth, destination)
    const saved = useGistStore.getState().projBackup(projectId)?.verifiedUpload
    if (saved?.workspaceUid === owner.project.workspaceUid && saved.account === destination.username &&
      saved.evidence.reference === reference && saved.evidence.sourceSha256 === sourceSha256) {
      return { workspaceUid: saved.workspaceUid, revision: saved.revision, uploadedAt: saved.uploadedAt, sourceSha256 }
    }
    const pending = readPendingGistUpload(projectId)
    if (pending?.workspaceUid !== owner.project.workspaceUid || pending.account !== destination.username ||
      pending.gistId !== destination.gistId || pending.evidence.reference !== reference || pending.evidence.sourceSha256 !== sourceSha256) return
    const gistId = pending.remoteResult?.gistId ?? pending.gistId ??
      await findCreatedGist(destination.pat, destination.username, reference, auth.signal)
    if (gistId) return readVerifiedUpload(owner, auth, destination, pending, gistId, pending.remoteResult?.revision)
  })
}

export function reviewMcpCloudBackupEndWaiting(owner: Owner, reference: string) {
  const destination = readUploadDestination(owner)
  const pending = readPendingGistUpload(owner.scope.projectId)
  if (!pending || pending.workspaceUid !== owner.project.workspaceUid || pending.account !== destination.username ||
    pending.evidence.reference !== reference) throw mcpUnavailable()
  return { account: destination.username, sourceSha256: pending.evidence.sourceSha256, dispatchedAt: pending.dispatchedAt }
}

export async function endMcpCloudBackupWaiting(owner: Owner, auth: McpAuthorization, reference: string) {
  return withWorkspaceGistBackupLock(owner.scope.projectId, async () => {
    await assertWorkspaceCommitAuthority(auth)
    reviewMcpCloudBackupEndWaiting(owner, reference)
    if (!finishPendingGistUpload(owner.scope.projectId, reference)) throw mcpUnavailable()
    return { reference, cloudResult: 'unknown' as const, waitingEnded: true }
  })
}
