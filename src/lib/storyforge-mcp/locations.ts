import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useLocationStore, type LocationWriteAuthority } from '../../stores/location'
import { hashCanonicalValue } from '../agent/run/hash'
import { workPath } from '../home/catalog'
import { collectLocationSubtreeV1, locationDescendantsV1, projectLocationForestV1 } from '../location/hierarchy'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import { RegisteredTreeRelationError } from '../registry/tree-relations'
import type { ImportantLocation } from '../types'
import { LocationTagsParseError, parseLocationTagsV1 } from '../types/location'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type Write = McpToolArguments['storyforge_location_write']
type Read = McpToolArguments['storyforge_location_read']
type Location = ImportantLocation & { id: number }
type LocationInput = Extract<Write['change'], { type: 'edit' }>['fields']

function assertLocationOwner(owner: Owner) {
  if (owner.project.workspacePurpose !== 'world-engine') assertMcpOriginalAppendOwner(owner)
}

async function readLocations(owner: Owner) {
  assertLocationOwner(owner)
  return (await readOwnedRows<ImportantLocation>(owner.scope, 'importantLocations', { owner: 'world' }))
    .filter((row): row is Location => row.id !== undefined).sort((a, b) => a.id - b.id)
}

export async function listMcpLocations(owner: Owner, afterLocationId?: number) {
  const rows = await readLocations(owner)
  if (afterLocationId !== undefined && !rows.some(row => row.id === afterLocationId)) throw mcpUnavailable()
  const forest = projectLocationForestV1(rows)
  const issues = new Map<number, string>()
  const pending = [...forest]
  while (pending.length) {
    const node = pending.pop()!
    if (node.hierarchyIssue) issues.set(node.id!, node.hierarchyIssue)
    for (const child of node.children) pending.push(child)
  }
  const matching = rows.filter(row => afterLocationId === undefined || row.id > afterLocationId)
  const current = matching.slice(0, 50)
  return { expectedRevision: await hashCanonicalValue(rows), locations: current.map(row => ({
    locationId: row.id, name: row.name, parentId: row.parentId, sortOrder: row.sortOrder, hierarchyIssue: issues.get(row.id),
  })), nextAfterLocationId: matching.length > current.length ? current[current.length - 1].id : null,
  path: workPath(owner, 'locations') }
}

export async function readMcpLocation(owner: Owner, args: Read) {
  const rows = await readLocations(owner)
  const row = rows.find(row => row.id === args.locationId)
  if (!row) throw mcpUnavailable()
  if (args.expectedRevision !== await hashCanonicalValue(rows)) throw new McpActionError('conflict', new ProjectCopyText('/source_fa7865582a4738b1c3f588b0', 'Read the current native location revision.'))
  return { row, review: { action: 'read' as const, name: row.name, before: reviewedFields(row) } }
}

function storageFields({ tags, ...fields }: LocationInput): Partial<Pick<Location, 'name' | 'tags' | 'description' | 'significance'>> {
  if (tags === undefined) return fields
  try { return { ...fields, tags: JSON.stringify(parseLocationTagsV1(tags)) } }
  catch (error) {
    if (error instanceof LocationTagsParseError) throw new McpActionError('invalid_input', error.message)
    throw error
  }
}

function reviewedFields(row: ImportantLocation) {
  return { name: row.name, tags: row.tags, description: row.description, significance: row.significance }
}

export type LocationReview = {
  action: 'read' | Write['change']['type']; name: string; parent?: string; root?: boolean;
  before?: ReturnType<typeof reviewedFields>; after?: ReturnType<typeof storageFields>;
  removedLocations?: { id: number; name: string }[]; links?: { table: string; recordId: number; locationId: number; name: string }[]
}

async function readDirectLinks(owner: Owner, ids: ReadonlySet<number>) {
  const targets = REGISTRY_BY_NAME.get('importantLocations')!.refs ?? []
  const links: { table: string; recordId: number; locationId: number; name: string }[] = []
  for (const ref of targets) {
    if (ref.kind !== 'simple' || ref.onDelete !== 'setNull') continue
    const [, table, field] = /^([^[]+)\[([^\]]+)\]$/.exec(ref.target) ?? []
    const spec = REGISTRY_BY_NAME.get(table)
    if (!spec || !field) throw new ProjectCopyError('/source_2b0e5e67b75d800aa19a111a', 'A native location reference declaration is invalid.')
    const records = await spec.table.filter(row => ids.has(row[field])).toArray() as Record<string, unknown>[]
    for (const row of records) {
      if (!await assertRecordInScope(owner.scope, table, row)) throw new McpActionError('conflict', new ProjectCopyText('/source_106a456690254e2aa0f45399', 'A native location reference has an inconsistent owner.'))
      links.push({ table, recordId: Number(row.id), locationId: Number(row[field]), name: String(row.name ?? row.title ?? '') })
    }
  }
  return links.sort((a, b) => a.table.localeCompare(b.table) || a.recordId - b.recordId)
}

export async function previewMcpLocationChange(owner: Owner, input: Write) {
  const { change } = input
  const rows = await readLocations(owner)
  const current = change.type === 'add' ? undefined : rows.find(row => row.id === change.locationId)
  if (change.type !== 'add' && !current) throw mcpUnavailable()
  if (input.expectedRevision !== await hashCanonicalValue(rows)) throw new McpActionError('conflict', new ProjectCopyText('/source_fa7865582a4738b1c3f588b0', 'Read the current native location revision.'))
  const parent = 'parentId' in change && change.parentId !== null ? rows.find(row => row.id === change.parentId) : undefined
  if ('parentId' in change && change.parentId !== null && !parent) throw mcpUnavailable()
  if (parent && current && locationDescendantsV1(rows, current.id).has(parent.id)) throw new McpActionError('conflict', new ProjectCopyText('/source_81fa1a78c30429309c70bce5', 'Choose a parent outside the location subtree.'))
  const fields = 'fields' in change ? storageFields(change.fields) : undefined
  const removed = change.type === 'remove' ? collectLocationSubtreeV1(rows, change.locationId) : new Set<number>()
  const links = removed.size ? await readDirectLinks(owner, removed) : []
  const removedLocations = rows.filter(row => removed.has(row.id)).map(({ id, name }) => ({ id, name }))
  return { change, current, fields, rows, links, removed, review: {
    action: change.type, name: current?.name ?? fields?.name ?? '', parent: parent?.name,
    root: 'parentId' in change && change.parentId === null,
    before: current && reviewedFields(current), after: fields, removedLocations, links,
  }, approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, links }) }
}

export async function recoverMcpLocationChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const receipt = proof?.receipt.locationChange
  if (!proof || !receipt) return undefined
  return { ...receipt, snapshotId: proof.snapshotId, expectedRevision: proof.receipt.postStateHash, path: workPath(owner, 'locations') }
}

export async function writeMcpLocation(owner: Owner, auth: McpAuthorization, input: Write, operationId: string, approvalHash: string) {
  const preview = await previewMcpLocationChange(owner, input)
  if (preview.approvalHash !== approvalHash) throw new McpActionError('conflict', new ProjectCopyText('/source_df07a5f794c7dfaa49200991', 'The native location or references changed after review.'))
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_697a1b8613fdcab49cc664e0'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const authority: LocationWriteAuthority = {
    scope: owner.scope,
    assertCurrent: async () => {
      await assertCommitAuthority()
      const rows = await readLocations(owner)
      const links = preview.removed.size ? await readDirectLinks(owner, preview.removed) : []
      const revision = await Dexie.waitFor(hashCanonicalValue(rows))
      const hash = await Dexie.waitFor(hashCanonicalValue({ revision, links }))
      if (hash !== approvalHash) throw new McpActionError('conflict', new ProjectCopyText('/source_df07a5f794c7dfaa49200991', 'The native location or references changed after review.'))
    },
    record: async (locationChange) => {
      const rows = await readLocations(owner)
      const written = rows.find(row => row.id === locationChange.locationId)
      const deletion = preview.change.type === 'remove'
      const drift = deletion ? rows.some(row => preview.removed.has(row.id)) || (await readDirectLinks(owner, preview.removed)).length > 0
        : !written || Object.entries(preview.fields ?? {}).some(([key, value]) => Reflect.get(written, key) !== value)
          || ('parentId' in preview.change && written.parentId !== preview.change.parentId)
      if (drift) throw new ProjectCopyError('/source_7d154feb5a1b988fa7da12e8', 'The native location post-state could not be verified.')
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, locationChange,
        changedRecords: locationChange.removedLocationIds.length || 1, changeCount: 1,
        postStateHash: await Dexie.waitFor(hashCanonicalValue(rows)),
      })
    },
  }
  const store = useLocationStore.getState()
  const { change, fields } = preview
  try {
    switch (change.type) {
      case 'add':
        await store.addLocation({ tags: '[]', description: '', significance: '', ...fields, name: change.fields.name,
          projectId: owner.scope.projectId, parentId: change.parentId, sortOrder: preview.rows.length }, { authority })
        break
      case 'edit': await store.updateLocation(change.locationId, fields ?? {}, { authority }); break
      case 'move': await store.updateLocation(change.locationId, { parentId: change.parentId }, { authority }); break
      case 'remove': await store.deleteLocation(change.locationId, { authority }); break
    }
  } catch (error) {
    if (error instanceof RegisteredTreeRelationError) throw new McpActionError('conflict', error.message)
    throw error
  }
  const receipt = await recoverMcpLocationChange(owner, operationId)
  if (!receipt || receipt.snapshotId !== snapshotId) throw new McpActionError('conflict', new ProjectCopyText('/source_de30e8ea8c611e24887c60cd', 'The native location write could not be verified.'))
  return receipt
}
