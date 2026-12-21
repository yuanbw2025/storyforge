import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readGistConnection, readGistConnectionPreferences, useGistStore } from '../../stores/gist'
import { hashCanonicalValue } from '../agent/run/hash'
import { listGistRevisions, listStoryforgeGistPage } from '../export/gist-export'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { gistRevisionPattern, prepareMcpGistRestore, restoreMcpGistBackup, type PreparedMcpCloudBackupRestore } from './cloud-backup'

type Connection = NonNullable<ReturnType<typeof readGistConnection>>
type Control = McpToolArguments['storyforge_device_cloud_backup_control']
export type McpGitHubConnectionDraft = { token: string; rememberOnDevice: boolean }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_d266be3935d397891b9322a1', 'The StoryForge GitHub connection or backup settings changed. Review the current settings.'))

function assertDeviceCloudBackup(auth: McpAuthorization) {
  assertMcpAuthorization(auth)
  if (auth.capability !== 'device-cloud-backup') throw mcpUnavailable()
}

function hasSameConnection(left: Connection | null, right: Connection | null) {
  return left?.pat === right?.pat && left?.username === right?.username
}

function assertGistConnection(auth: McpAuthorization, connection: Connection) {
  assertDeviceCloudBackup(auth)
  if (!hasSameConnection(readGistConnection(), connection)) throw changed()
}

function requireGistConnection(auth: McpAuthorization) {
  assertDeviceCloudBackup(auth)
  const connection = readGistConnection()
  if (!connection) throw mcpUnavailable()
  return connection
}

function readCloudSettingsSnapshot() {
  const connection = readGistConnection()
  const { rememberPat, autoBackup } = readGistConnectionPreferences()
  return { connection, rememberPat, autoBackup }
}

type SettingsSnapshot = ReturnType<typeof readCloudSettingsSnapshot>

function describeCloudSettings({ connection, rememberPat, autoBackup }: SettingsSnapshot) {
  return { connected: Boolean(connection),
    credentialStorage: connection ? (rememberPat ? 'device' as const : 'browser-session' as const) : null,
    automaticBackupEnabled: Boolean(connection && autoBackup) }
}

const settingsRevision = ({ connection, rememberPat, autoBackup }: SettingsSnapshot) =>
  hashCanonicalValue({ account: connection?.username ?? null, rememberPat, autoBackup })

export async function readMcpDeviceCloudBackupSettings(auth: McpAuthorization) {
  assertDeviceCloudBackup(auth)
  const snapshot = readCloudSettingsSnapshot()
  const revision = await settingsRevision(snapshot)
  assertDeviceCloudBackup(auth)
  return { ...describeCloudSettings(snapshot), revision }
}

async function readAccountBackupPage(auth: McpAuthorization, connection: Connection, page: number) {
  const result = await listStoryforgeGistPage(connection.pat, page, { owner: connection.username, signal: auth.signal })
    .catch(() => { throw new McpActionError('not_available', new ProjectCopyText('/source_261082a56212799567d17e84', 'StoryForge could not read the connected GitHub account’s backup list.')) })
  assertGistConnection(auth, connection)
  return result
}

const backupReference = (username: string, gistId: string) => hashCanonicalValue({ githubAccount: username.toLowerCase(), gistId })

export async function listMcpAccountCloudBackups(auth: McpAuthorization, page = 1) {
  const connection = requireGistConnection(auth)
  const result = await readAccountBackupPage(auth, connection, page)
  const backups = await Promise.all(result.backups.map(async ({ gistId, filename, description, updatedAt, public: isPublic }) => ({
    backupRef: await backupReference(connection.username, gistId), filename, description, updatedAt, public: isPublic,
  })))
  assertGistConnection(auth, connection)
  return { backups, nextPage: result.nextPage }
}

async function resolveAccountBackup(auth: McpAuthorization, backupRef: string) {
  const connection = requireGistConnection(auth)
  for (let page: number | null = 1; page !== null;) {
    const result: Awaited<ReturnType<typeof readAccountBackupPage>> = await readAccountBackupPage(auth, connection, page)
    const references = await Promise.all(result.backups.map(backup => backupReference(connection.username, backup.gistId)))
    const index = references.indexOf(backupRef)
    if (index >= 0) {
      assertGistConnection(auth, connection)
      return { ...connection, gistId: result.backups[index].gistId }
    }
    page = result.nextPage
  }
  throw mcpUnavailable()
}

export async function listMcpAccountCloudBackupRevisions(auth: McpAuthorization, backupRef: string) {
  const source = await resolveAccountBackup(auth, backupRef)
  const revisions = await listGistRevisions(source.gistId, source.pat, { owner: source.username, signal: auth.signal })
    .catch(() => { throw new McpActionError('not_available', new ProjectCopyText('/source_5012042c77786b677aa5ce01', 'StoryForge could not verify the selected GitHub backup history.')) })
  assertGistConnection(auth, source)
  return { backupRef, revisions: revisions.filter(entry => gistRevisionPattern.test(entry.version)) }
}

export async function prepareMcpAccountCloudBackupRestore(auth: McpAuthorization, backupRef: string, revision?: string) {
  const source = await resolveAccountBackup(auth, backupRef)
  const prepared = await prepareMcpGistRestore(source, auth, revision, 'account')
  assertGistConnection(auth, source)
  return prepared
}

export function restoreMcpAccountCloudBackup(auth: McpAuthorization, prepared: PreparedMcpCloudBackupRestore, destination: string) {
  return restoreMcpGistBackup(auth, prepared, destination, async () => { assertGistConnection(auth, prepared.source) })
}

export async function reviewMcpDeviceCloudBackupControl(auth: McpAuthorization, args: Control) {
  assertDeviceCloudBackup(auth)
  const snapshot = readCloudSettingsSnapshot()
  const { change, expectedRevision } = args
  if (await settingsRevision(snapshot) !== expectedRevision) throw changed()
  assertDeviceCloudBackup(auth)
  if ((change.kind === 'connect') === Boolean(snapshot.connection)) throw changed()
  return { snapshot, review: { ...describeCloudSettings(snapshot), account: snapshot.connection?.username ?? null, change } }
}

export type PreparedMcpDeviceCloudBackupControl = Awaited<ReturnType<typeof reviewMcpDeviceCloudBackupControl>>

export async function controlMcpDeviceCloudBackup(auth: McpAuthorization, prepared: PreparedMcpDeviceCloudBackupControl,
  draft?: McpGitHubConnectionDraft) {
  const { snapshot, review: { change } } = prepared
  const assertCurrent = () => {
    assertDeviceCloudBackup(auth)
    const current = readCloudSettingsSnapshot()
    if (!hasSameConnection(current.connection, snapshot.connection) || current.rememberPat !== snapshot.rememberPat || current.autoBackup !== snapshot.autoBackup) {
      throw changed()
    }
  }
  assertCurrent()
  const store = useGistStore.getState()
  if (change.kind === 'connect') {
    if (!draft?.token.trim()) throw new McpActionError('invalid_input', new ProjectCopyText('/source_d3659c69cce276d7cd6a5548', 'Enter the GitHub token in StoryForge.'))
    if (!await store.connect(draft.token, draft.rememberOnDevice, { signal: auth.signal, assertCurrent })) {
      assertCurrent()
      throw new McpActionError('not_available', new ProjectCopyText('/source_d836ceefd8d12bc082af1c7e', 'GitHub did not verify the connection entered in StoryForge.'))
    }
  } else if (change.kind === 'disconnect') store.disconnect()
  else store.setAutoBackup(change.enabled)
  return readMcpDeviceCloudBackupSettings(auth)
}
