import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useGeographyStore } from '../../stores/project-singletons'
import { hashCanonicalValue } from '../agent/run/hash'
import { readGeographyFormV1, type GeographyFormRecordV1, type GeographyFormWriteAuthorityV1 } from '../authoring/geography-local-save-evidence'
import { createGeographyLocationDraftV1, geographySubtreeIdsV1, parseGeographyLocationsV1,
  removeLocationSubtree, updateGeographyLocationV1 } from '../authoring/geography-tree'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import type { Geography, Location, Project, WorldGroup } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type Get = McpToolArguments['storyforge_geography_get']
type Read = McpToolArguments['storyforge_geography_read']
type Change = McpToolArguments['storyforge_geography_change']
type GeographyScope = { worldId: number; worldGroupId: number | null; groupName: string | null }

const stale = () => new McpActionError('conflict', new ProjectCopyText('/source_a4ce298bb0dda6fa75bde5dd', 'The saved geography changed. Review its current revision again.'))
const geographyPath = (owner: Owner) => workPath(owner, 'geography')

function revisionOf(scope: GeographyScope, row: GeographyFormRecordV1 | null) {
  return hashCanonicalValue({ ...scope, id: row?.id ?? null, uid: row?.ragDocumentId ?? null,
    overview: row?.overview ?? null, locations: row?.locations ?? null })
}

export async function readGeographySource(owner: Owner, worldGroupId: number | null) {
  const world = owner.project.workspacePurpose === 'world-engine'
  if (!world) assertMcpOriginalAppendOwner(owner)
  if (Boolean(owner.project.enableMultiWorld) !== (worldGroupId != null)) throw mcpUnavailable()
  const group = worldGroupId == null ? null : await db.worldGroups.get(worldGroupId)
  if (worldGroupId != null && (!group || !await assertRecordInScope(owner.scope, 'worldGroups', group, { owner: 'world' }))) throw mcpUnavailable()
  const target = { worldId: owner.scope.worldId, worldGroupId, groupName: group?.name ?? null }
  const row = await readGeographyFormV1(owner.scope, worldGroupId)
  return { target, row, title: world ? owner.world.name : owner.work.title, revision: await revisionOf(target, row) }
}

function readTree(row: GeographyFormRecordV1 | null) {
  if (!row) return []
  return parseGeographyLocationsV1(row.locations)
}

export async function getMcpGeography(owner: Owner, input: Get) {
  const source = await readGeographySource(owner, input.worldGroupId ?? null)
  if (input.expectedRevision != null && source.revision !== input.expectedRevision) throw stale()
  if (input.afterNodeId && !input.expectedRevision) throw new McpActionError('invalid_input', new ProjectCopyText('/source_0e2d220436c016d4e94d6bef', 'Supply the geography revision when opening a later page.'))
  const state = { ...source.target, recordId: source.row?.id ?? null, expectedRevision: source.revision, path: geographyPath(owner),
    overviewLength: source.row?.overview?.length ?? 0 }
  let nodes: Location[]
  try { nodes = readTree(source.row) }
  catch { return { ...state, needsRepair: true, locationCount: null, nodes: [], nextAfterNodeId: null } }
  const offset = input.afterNodeId === undefined ? 0 : nodes.findIndex(node => node.id === input.afterNodeId) + 1
  if (input.afterNodeId !== undefined && offset === 0) throw mcpUnavailable()
  const page = nodes.slice(offset, offset + 50)
  return { ...state, needsRepair: false, locationCount: nodes.length,
    nodes: page.map(({ id, name, type, parentId, order }) => ({ id, name, type, parentId, order })),
    nextAfterNodeId: offset + page.length < nodes.length ? page[page.length - 1].id : null }
}

export type McpGeographyReview = { title: string; groupName: string | null; action: 'read' | Change['change']['action'];
  original?: string; revised?: string; parent?: string; removed?: { id: string; name: string }[]; overviewLength?: number; treeLength?: number }

export async function readMcpGeography(owner: Owner, input: Read) {
  const source = await readGeographySource(owner, input.worldGroupId ?? null)
  if (source.revision !== input.expectedRevision) throw stale()
  const { row } = source
  if (!row?.id) throw mcpUnavailable()
  const review: McpGeographyReview = { title: source.title, groupName: source.target.groupName, action: 'read',
    overviewLength: row.overview?.length ?? 0, treeLength: row.locations?.length ?? 0 }
  return { source, review, original: { recordId: row.id, resourceId: row.ragDocumentId,
    ...source.target, overview: row.overview, locations: row.locations } }
}

export async function prepareMcpGeographyChange(owner: Owner, input: Change) {
  const source = await readGeographySource(owner, input.worldGroupId ?? null)
  if (source.revision !== input.expectedRevision) throw stale()
  let locations: Location[]
  try { locations = readTree(source.row) }
  catch { throw new McpActionError('conflict', new ProjectCopyText('/source_0a18b59605462f531a73093c', 'The saved location tree cannot be edited until its original data is repaired.')) }
  const { change } = input
  const review: McpGeographyReview = { title: source.title, groupName: source.target.groupName, action: change.action }
  const patch: Partial<Pick<Geography, 'overview' | 'locations'>> = {}
  let nodeId: string | null = null
  let removedNodeIds: string[] = []
  if (change.action === 'overview') {
    review.original = source.row?.overview ?? ''
    if (change.overview === review.original) throw new McpActionError('invalid_input', new ProjectCopyText('/source_8e9a587594bccd5844193b9f', 'The overview text is unchanged.'))
    review.revised = patch.overview = change.overview
  } else {
    const parentId = 'parentId' in change ? change.parentId : undefined
    const parent = parentId != null ? locations.find(node => node.id === parentId) : null
    if (parentId != null && !parent) throw mcpUnavailable()
    if (parent) review.parent = parent.name
    if (change.action === 'add') {
      const node = createGeographyLocationDraftV1(locations, change.fields, change.parentId)
      nodeId = node.id
      review.revised = JSON.stringify(node, null, 2)
      locations = [...locations, node]
    } else {
      const node = locations.find(node => node.id === change.nodeId)
      if (!node) throw mcpUnavailable()
      nodeId = node.id
      review.original = JSON.stringify(node, null, 2)
      if (change.action === 'remove') {
        const removed = geographySubtreeIdsV1(locations, node.id)
        review.removed = locations.filter(item => removed.has(item.id)).map(({ id, name }) => ({ id, name }))
        removedNodeIds = review.removed.map(item => item.id)
        locations = removeLocationSubtree(locations, node.id)
      } else {
        try {
          locations = updateGeographyLocationV1(locations, node.id, change.action === 'move' ? { parentId: change.parentId } : change.fields)
        } catch { throw new McpActionError('conflict', new ProjectCopyText('/source_bcbc76ded104992ee1d61670', 'Select a new parent outside the location subtree.')) }
        review.revised = JSON.stringify(locations.find(item => item.id === node.id), null, 2)
        if (review.original === review.revised) throw new McpActionError('invalid_input', new ProjectCopyText('/source_a5de679fa99b4a84de1c20b6', 'The location tree node is unchanged.'))
      }
    }
    patch.locations = JSON.stringify(locations)
  }
  return { source, patch, review, nodeId, removedNodeIds, locationCount: locations.length }
}

export type McpGeographyPreparation = Awaited<ReturnType<typeof prepareMcpGeographyChange>>

export async function recoverMcpGeographyChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (!proof?.receipt.geographyChange) return undefined
  return { ...proof.receipt.geographyChange, snapshotId: proof.snapshotId, expectedRevision: proof.receipt.postStateHash, path: geographyPath(owner) }
}

export async function writeMcpGeography(owner: Owner, auth: McpAuthorization, prepared: McpGeographyPreparation, operationId: string) {
  const { target } = prepared.source
  if ((await readGeographySource(owner, target.worldGroupId)).revision !== prepared.source.revision) throw stale()
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_974e89aef3feef3f2426d30f'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const authority: GeographyFormWriteAuthorityV1 = {
    async assertMayCommit(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      const project = await transaction.table<Project, number>(db.projects.name).get(owner.scope.projectId)
      if (Boolean(project?.enableMultiWorld) !== (target.worldGroupId != null)) throw stale()
      if (target.worldGroupId != null) {
        const group = await transaction.table<WorldGroup, number>(db.worldGroups.name).get(target.worldGroupId)
        if (!group || group.name !== target.groupName || !await assertRecordInScope(owner.scope, 'worldGroups', group, { owner: 'world' })) throw stale()
      }
    },
    async record(written, transaction) {
      const geographyChange = { recordId: written.id!, worldGroupId: target.worldGroupId, nodeId: prepared.nodeId,
        removedNodeIds: prepared.removedNodeIds, locationCount: prepared.locationCount }
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, geographyChange, changedRecords: 1,
        changeCount: Math.max(1, prepared.removedNodeIds.length), postStateHash: await Dexie.waitFor(revisionOf(target, written)) }, transaction)
    },
  }
  await useGeographyStore.getState().save({ projectId: owner.scope.projectId, worldGroupId: target.worldGroupId, ...prepared.patch }, owner.scope,
    { kind: 'geography-form-save-v1', expected: prepared.source.row, authority })
  const receipt = await recoverMcpGeographyChange(owner, operationId)
  if (receipt?.snapshotId !== snapshotId) throw new ProjectCopyError('/source_24f829eecfe619e877c2c466', 'The native geography operation receipt is unavailable.')
  return receipt
}
