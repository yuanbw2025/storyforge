import { ProjectCopyText } from '../../i18n/project-copy-value'
import { readGistConnection, readPendingGistUpload, useGistStore } from '../../stores/gist'
import { listGistRevisions, readGistBackupFile } from '../export/gist-export'
import { readProjectJSONFile } from '../export/json-file'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { importMcpBackup, prepareMcpBackup } from './backup'

type Owner = WorkspaceOwnershipResolution
export type McpCloudBackupSource = NonNullable<ReturnType<typeof readGistConnection>> & { gistId: string }
export const gistRevisionPattern = /^[a-f0-9]{40}$/i

function requireCloudBackup(owner: Owner) {
  const connection = readGistConnection()
  const binding = useGistStore.getState().projBackup(owner.scope.projectId)
  if (!connection || !binding?.gistId) throw mcpUnavailable()
  return { ...connection, gistId: binding.gistId }
}

function assertBoundCloudBackup(owner: Owner, source: ReturnType<typeof requireCloudBackup>) {
  const current = requireCloudBackup(owner)
  if (current.pat !== source.pat || current.username !== source.username || current.gistId !== source.gistId) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a7f75f23e7eb810f6489a447', 'The native GitHub connection or cloud backup binding changed before execution.'))
  }
}

function assertCloudBackupOwner(owner: Owner, data: unknown) {
  const actual = (data as { project?: { workspaceUid?: unknown } } | null)?.project?.workspaceUid
  if (actual !== owner.project.workspaceUid) throw mcpUnavailable()
}

export function readMcpCloudBackupStatus(owner: Owner) {
  const connection = readGistConnection()
  const store = useGistStore.getState()
  const binding = store.projBackup(owner.scope.projectId)
  const pending = readPendingGistUpload(owner.scope.projectId)
  const ownPending = pending?.workspaceUid === owner.project.workspaceUid && pending.account === connection?.username ? pending : null
  return { connected: Boolean(connection), bound: Boolean(connection && binding?.gistId),
    automaticBackupEnabled: Boolean(connection && store.autoBackup), lastBackupAt: connection ? binding?.lastBackupAt ?? null : null,
    pendingUpload: ownPending ? { reference: ownPending.evidence.reference, sourceSha256: ownPending.evidence.sourceSha256,
      dispatchedAt: ownPending.dispatchedAt } : null,
  }
}

export async function listMcpCloudBackupRevisions(owner: Owner, auth: McpAuthorization) {
  const source = requireCloudBackup(owner)
  const revisions = await listGistRevisions(source.gistId, source.pat, {
    signal: auth.signal, privateOwner: source.username,
    verifyBackup: async file => { assertCloudBackupOwner(owner, await readProjectJSONFile(file)) },
  }).catch(error => {
    if (error instanceof McpActionError) throw error
    throw new McpActionError('not_available', new ProjectCopyText('/source_723b01b8ce36c3c5b308c404', 'StoryForge could not verify the bound GitHub cloud backup history.'))
  })
  assertBoundCloudBackup(owner, source)
  await assertWorkspaceCommitAuthority(auth)
  return { revisions: revisions.filter(entry => gistRevisionPattern.test(entry.version)) }
}

export async function prepareMcpGistRestore(source: McpCloudBackupSource, auth: McpAuthorization, requestedRevision: string | undefined,
  access: 'workspace' | 'account') {
  const options = { signal: auth.signal, ...(access === 'workspace' ? { privateOwner: source.username } : { owner: source.username }) }
  const unusable = () => new McpActionError('not_available', new ProjectCopyText('/source_e60c29571968035c11609435', 'StoryForge could not verify that GitHub backup revision.'))
  const revision = requestedRevision ?? (await listGistRevisions(source.gistId, source.pat, options).catch(() => { throw unusable() }))[0]?.version
  if (!revision || !gistRevisionPattern.test(revision)) throw mcpUnavailable()
  const file = await readGistBackupFile(source.gistId, source.pat, revision, options).catch(() => { throw unusable() })
  const backup = await prepareMcpBackup(file).catch(error => {
    if (error instanceof McpActionError) throw error
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_22176a3b3fb1d8821c92ab6d', 'The selected GitHub revision is not a valid StoryForge workspace backup.'))
  })
  return { backup, source, review: { revision, sourceSha256: backup.digest, filename: backup.fileName,
    size: backup.byteSize, account: source.username, ...backup.preview } }
}

export type PreparedMcpCloudBackupRestore = Awaited<ReturnType<typeof prepareMcpGistRestore>>

export async function prepareMcpCloudBackupRestore(owner: Owner, auth: McpAuthorization, requestedRevision?: string) {
  const source = requireCloudBackup(owner)
  const prepared = await prepareMcpGistRestore(source, auth, requestedRevision, 'workspace')
  assertCloudBackupOwner(owner, prepared.backup.data)
  assertBoundCloudBackup(owner, source)
  await assertWorkspaceCommitAuthority(auth)
  return prepared
}

export async function restoreMcpGistBackup(auth: McpAuthorization, prepared: PreparedMcpCloudBackupRestore, destination: string,
  assertCurrent: () => Promise<void>) {
  await assertCurrent()
  const workspace = await importMcpBackup(auth, prepared.backup, destination, assertCurrent)
  return { workspace, revision: prepared.review.revision, sourceSha256: prepared.backup.digest, path: '/home/data?project=' + workspace.projectId }
}

export async function restoreMcpCloudBackup(owner: Owner, auth: McpAuthorization, prepared: PreparedMcpCloudBackupRestore, destination: string) {
  return restoreMcpGistBackup(auth, prepared, destination, async () => {
    await assertWorkspaceCommitAuthority(auth)
    assertBoundCloudBackup(owner, prepared.source)
    assertMcpAuthorization(auth)
  })
}
