import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { formatSavedExtensionRecord, isCurrentSavedExtensionRecord, matchesExtensionScope } from '../extensions/store'
import type { ExtensionOwner, ExtensionRecord } from '../extensions/types'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { profileView, requireWorkshopWorkspace, resolveAuthorizedScope } from './workshop-scope'

type ListRequest = McpToolArguments['storyforge_extension_records']
type ReadRequest = McpToolArguments['storyforge_extension_record_read']

const recordTables = [db.projects, db.worlds, db.works, db.extensionProfiles, db.extensionRecords]
const pageSize = 25

async function authorizedProfile(auth: McpAuthorization, owner: ExtensionOwner, profileId: number, transaction: Transaction) {
  const grant = await resolveAuthorizedScope(auth, owner, transaction)
  const profile = await db.extensionProfiles.get(profileId)
  if (!profile || !matchesExtensionScope(grant.scope, profile)) throw mcpUnavailable()
  return { ...grant, profile }
}

function recordView(row: ExtensionRecord) {
  const { id, key, schemaId, schemaVersion, generation, revision, chapterId, historyEventId, updatedAt } = row
  if (id === undefined) throw mcpUnavailable()
  return { id, key, schemaId, schemaVersion, generation, revision, chapterId, historyEventId, updatedAt }
}

export async function listMcpExtensionRecords(auth: McpAuthorization, input: ListRequest) {
  return db.transaction('r', recordTables, async transaction => {
    const { scope, profile } = await authorizedProfile(auth, input.owner, input.profileId, transaction)
    const { afterRecordId } = input
    if (afterRecordId !== undefined) {
      const cursor = await db.extensionRecords.get(afterRecordId)
      if (!cursor || !isCurrentSavedExtensionRecord(profile, cursor)) throw mcpUnavailable()
    }
    const rows = await db.extensionRecords.where('profileId').equals(input.profileId)
      .and(row => isCurrentSavedExtensionRecord(profile, row) && (afterRecordId === undefined || row.id! > afterRecordId))
      .limit(pageSize + 1).toArray()
    const records = rows.slice(0, pageSize).map(recordView)
    requireWorkshopWorkspace(auth)
    return { scope, profile: profileView(profile), records, nextAfterRecordId: rows.length > pageSize ? records[pageSize - 1].id : null }
  })
}

function changedRecord() {
  return new McpActionError('conflict', new ProjectCopyText('/source_a8bc06367a04791bb57d19bd', 'The saved Workshop record or its plugin generation changed. List its current revision and request a new review.'))
}

async function readRecord(auth: McpAuthorization, input: ReadRequest) {
  requireWorkshopWorkspace(auth, true)
  const { scope, workspaceUid, title, profile, row } = await db.transaction('r', recordTables, async transaction => {
    const { scope, profile, workspaceUid } = await authorizedProfile(auth, input.owner, input.profileId, transaction)
    if (profile.generation !== input.expectedGeneration) throw changedRecord()
    const row = await db.extensionRecords.get(input.recordId)
    if (!row || !isCurrentSavedExtensionRecord(profile, row)) throw mcpUnavailable()
    if (row.revision !== input.expectedRevision) throw changedRecord()
    const source = input.owner === 'world' ? await db.worlds.get(scope.worldId!) : await db.works.get(scope.workId!)
    if (!source) throw mcpUnavailable()
    return { scope, workspaceUid, profile, row, title: 'title' in source ? source.title : source.name }
  })
  const json = formatSavedExtensionRecord(row)
  const blob = new Blob([json], { type: 'application/json' })
  const record = recordView(row)
  const plugin = profileView(profile)
  const sha256 = await hashMcpFile(blob, auth.signal)
  const fingerprint = await hashCanonicalValue({ scope, workspaceUid, plugin, record, sha256 })
  await assertWorkspaceCommitAuthority(auth)
  requireWorkshopWorkspace(auth, true)
  return { scope, plugin, title, record, json, blob, sha256, fingerprint }
}

export async function prepareMcpExtensionRecord(auth: McpAuthorization, input: ReadRequest) {
  const { title, plugin, record, json, blob, sha256, fingerprint } = await readRecord(auth, input)
  const previewLength = 2400
  return { fingerprint, review: { owner: input.owner, title, plugin, record, sha256, size: blob.size,
    preview: json.slice(0, previewLength), previewTruncated: json.length > previewLength } }
}

export type McpExtensionRecordPreparation = Awaited<ReturnType<typeof prepareMcpExtensionRecord>>

export async function readMcpExtensionRecord(auth: McpAuthorization, input: ReadRequest, approved: McpExtensionRecordPreparation) {
  const { scope, plugin, record, blob, sha256, fingerprint } = await readRecord(auth, input)
  if (fingerprint !== approved.fingerprint) throw changedRecord()
  return { scope, plugin, record, blob, sha256, filename: `storyforge-plugin-record-${record.id}.json` }
}
