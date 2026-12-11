import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useProjectStore } from '../../stores/project'
import { useWorldGroupStore, type WorldStructureWriteAuthority } from '../../stores/world-group'
import { canonicalStringify, hashCanonicalValue, hashCanonicalValueInTransactionV1 as hashTransaction } from '../agent/run/hash'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { previewWorldGroupDeletionV1, projectScopedTables, worldScopedTables, type WorldGroupDeletionRecordV1 } from '../registry/lifecycle'
import type { WorldGroup, WorldGroupLink } from '../types/world-group'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMountedProjectSection } from '../workspace/mounted-project-section'
import { hasMountedWorldGroupPicker } from '../workspace/mounted-world-group-picker'
import { assertLifecycleRecordInTransactionV1, assertRecordInScope, readOwnedRows, readWorkContentRevisionRowsInTransactionV1, scopeTransactionTables } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpOriginalAppendOwner } from './original-import'
import { describeMcpRegisteredCascade, verifyMcpRegisteredCascade, type McpCascadeReview } from './registered-cascade'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_world_structure_read']
type Change = McpToolArguments['storyforge_world_structure_change']
type SelectGroup = McpToolArguments['storyforge_world_structure_select_group']
type Kind = Read['kind']
type Group = WorldGroup & { id: number }
type Link = WorldGroupLink & { id: number }
type RecordRow = Group | Link
const hasId = <T extends { id?: number }>(row: T): row is T & { id: number } => row.id !== undefined
const byId = (left: RecordRow, right: RecordRow) => left.id - right.id
const isGroup = (row: RecordRow): row is Group => 'type' in row
const summarizeGroup = ({ id, name, type, order }: Group) => ({ id, name, type, order })
const path = (owner: Owner) => workPath(owner, 'world-overview')
const invalid = (message: string) => new McpActionError('invalid_input', message)
const conflict = () => new McpActionError('conflict', 'The original World structure or its references changed. Read and review the current state.')
const hashRevision = (value: unknown) => Dexie.currentTransaction ? Dexie.waitFor(hashCanonicalValue(value)) : hashCanonicalValue(value)

export type WorldStructureReview = {
  action: 'read' | 'select-group' | Change['change']['action']
  title: string
  before?: object
  after?: object
  endpoints?: ReturnType<typeof summarizeGroup>[]
  migration?: { table: string; count: number }[]
  workspaceWorkCount?: number
  affected?: McpCascadeReview
}

async function readStructure(owner: Owner, transaction?: Transaction) {
  if (owner.project.workspacePurpose !== 'world-engine') assertMcpOriginalAppendOwner(owner)
  const { scope } = owner
  const read = <T>(name: string) => transaction ? readWorkContentRevisionRowsInTransactionV1<T>(transaction, scope, name, { owner: 'world' })
    : readOwnedRows<T>(scope, name, { owner: 'world' })
  const projectTable: typeof db.projects = transaction?.table(db.projects.name) ?? db.projects
  const [project, groups, links] = await Dexie.Promise.all([
    projectTable.get(scope.projectId), read<WorldGroup>('worldGroups'), read<WorldGroupLink>('worldGroupLinks'),
  ])
  if (!project) throw mcpUnavailable()
  return { enabled: !!project.enableMultiWorld, groups: groups.filter(hasId).sort(byId), links: links.filter(hasId).sort(byId) }
}

type Structure = Awaited<ReturnType<typeof readStructure>>

function windowSelection(owner: Owner, structure: Structure, rosterRevision: string) {
  const { scope } = owner
  const sectionId = readMountedProjectSection(scope)
  const store = useWorldGroupStore.getState()
  const loaded = store.loadedScope
  if (!structure.enabled || !sectionId || store.loading || !hasMountedWorldGroupPicker(scope)
    || loaded?.projectId !== scope.projectId || loaded.worldId !== scope.worldId || loaded.workId !== scope.workId) return null
  const active = structure.groups.find(group => group.id === store.activeGroupId)
  if (!active || !store.groups.some(group => group.id === active.id && group.name === active.name)) return null
  return { sectionId, group: summarizeGroup(active), expectedRevision: hashTransaction({
    scope, sectionId, rosterRevision, activeGroupId: active.id, windowPath: location.pathname + location.search,
  }) }
}

async function planGroupSelection(owner: Owner, input: SelectGroup) {
  const structure = await readStructure(owner)
  const target = getGroup(structure.groups, input.groupId)
  const rosterRevision = await hashCanonicalValue(structure)
  const selection = windowSelection(owner, structure, rosterRevision)
  if (!selection) throw mcpUnavailable()
  if (selection.expectedRevision !== input.expectedSelectionRevision) throw conflict()
  if (!useWorldGroupStore.getState().groups.some(group => group.id === target.id && group.name === target.name)) throw mcpUnavailable()
  return { selection, target, structure, rosterRevision }
}

export async function previewMcpWorldGroupSelection(owner: Owner, input: SelectGroup): Promise<WorldStructureReview> {
  const { selection, target } = await planGroupSelection(owner, input)
  return { action: 'select-group', title: target.name, before: selection.group, after: summarizeGroup(target) }
}

export async function selectMcpWorldGroup(owner: Owner, auth: McpAuthorization, input: SelectGroup) {
  const { selection, target, structure, rosterRevision } = await planGroupSelection(owner, input)
  await assertWorkspaceCommitAuthority(auth)
  if (windowSelection(owner, structure, rosterRevision)?.expectedRevision !== input.expectedSelectionRevision) throw conflict()
  const store = useWorldGroupStore.getState()
  if (!store.groups.some(group => group.id === target.id && group.name === target.name)) throw mcpUnavailable()
  const changed = target.id !== selection.group.id
  if (changed) store.setActiveGroup(target.id)
  const actual = windowSelection(owner, structure, rosterRevision)
  if (actual?.group.id !== target.id) throw conflict()
  return { changed, previousGroupId: selection.group.id, windowSelection: actual }
}

function getGroup(groups: Group[], id: number) {
  const group = groups.find(item => item.id === id)
  if (!group) throw mcpUnavailable()
  return group
}

function getRecord(structure: Awaited<ReturnType<typeof readStructure>>, kind: Kind, id: number) {
  const row = (kind === 'group' ? structure.groups : structure.links).find(item => item.id === id)
  if (!row) throw mcpUnavailable()
  return row
}

function titleFor(row: RecordRow) {
  return isGroup(row) ? row.name : row.name || '#' + row.id
}

export async function listMcpWorldStructure(owner: Owner, { kind, afterItemId }: McpToolArguments['storyforge_world_structure_list']) {
  const structure = await readStructure(owner)
  const rows = kind === 'group' ? structure.groups : structure.links
  if (afterItemId !== undefined) getRecord(structure, kind, afterItemId)
  const remaining = rows.filter(row => afterItemId === undefined || row.id > afterItemId)
  const page = remaining.slice(0, 40)
  const expectedRevision = await hashCanonicalValue(structure)
  return { kind, enabled: structure.enabled, expectedRevision, path: path(owner),
    windowSelection: windowSelection(owner, structure, expectedRevision),
    nextAfterItemId: remaining.length > page.length ? page[page.length - 1].id : null,
    items: await Promise.all(page.map(async row => ({ itemId: row.id, name: titleFor(row),
      ...(isGroup(row) ? { type: row.type, order: row.order } : { type: row.linkType, fromGroupId: row.fromGroupId,
        toGroupId: row.toGroupId, bidirectional: row.bidirectional }),
      expectedRevision: await hashCanonicalValue(row) }))) }
}

export async function readMcpWorldStructureRecord(owner: Owner, input: Read) {
  const structure = await readStructure(owner)
  const row = getRecord(structure, input.kind, input.itemId)
  if (await hashCanonicalValue(row) !== input.expectedRevision) throw conflict()
  const endpoints = isGroup(row) ? undefined : [row.fromGroupId, row.toGroupId].map(id => getGroup(structure.groups, id)).map(summarizeGroup)
  const review: WorldStructureReview = { action: 'read', title: titleFor(row), endpoints }
  return { row, review, path: path(owner) }
}

async function migrationPlan(owner: Owner) {
  const { scope } = owner
  const works = await db.works.where('projectId').equals(scope.projectId).toArray()
  // The native switch operates on every Work in the workspace. This connection is bound to one Work.
  if (works.length !== 1 || works[0].id !== scope.workId || works[0].worldId !== scope.worldId) {
    throw new McpActionError('not_available', 'Enable multi-world mode in StoryForge when the workspace contains multiple Works.')
  }
  return Promise.all(worldScopedTables().map(async spec => {
    const field = spec.worldGroupField ?? 'worldGroupId'
    const unassigned = (await spec.table.where('projectId').equals(scope.projectId).toArray())
      .filter(row => row[field] == null).sort((left, right) => left.id - right.id)
    for (const row of unassigned) {
      if (!await assertRecordInScope(scope, spec.name, row)) throw mcpUnavailable()
    }
    return { table: spec.name, field, unassigned }
  }))
}

async function workspaceModeBasis(owner: Owner, transaction?: Transaction) {
  const projectTable: typeof db.projects = transaction?.table(db.projects.name) ?? db.projects
  const worksTable: typeof db.works = transaction?.table(db.works.name) ?? db.works
  const [project, works] = await Dexie.Promise.all([
    projectTable.get(owner.scope.projectId), worksTable.where('projectId').equals(owner.scope.projectId).toArray(),
  ])
  if (!project || project.workspaceUid !== owner.project.workspaceUid) throw mcpUnavailable()
  return { projectUpdatedAt: project.updatedAt,
    works: works.map(work => ({ id: work.id!, worldId: work.worldId })).sort((left, right) => left.id - right.id) }
}

function beforeFields(row: RecordRow, fields: object) {
  return Object.fromEntries(Object.keys(fields).map(field => [field, Reflect.get(row, field)]))
}

async function reviewPlan(owner: Owner, input: Change, transaction?: Transaction) {
  const structure = await readStructure(owner, transaction)
  const { change } = input
  const { action } = change
  const kind: Kind = action.endsWith('-link') ? 'link' : 'group'
  const previous = 'itemId' in change ? getRecord(structure, kind, change.itemId) : undefined
  const hash = transaction ? hashTransaction : hashRevision
  if (await hash(previous ?? structure) !== input.expectedRevision) throw conflict()
  if (action !== 'enable' && action !== 'disable' && !structure.enabled) throw invalid('Enable multi-world mode before editing groups or connections.')
  if (action === 'edit-group' && previous && isGroup(previous) && previous.type === 'primary' && change.fields.type !== undefined) {
    throw invalid('The primary group identity is fixed.')
  }
  let deletion: WorldGroupDeletionRecordV1[] | undefined
  if (action === 'remove-group') {
    if (!previous || !isGroup(previous) || previous.type === 'primary') throw invalid('The native primary World group cannot be removed.')
    deletion = await previewWorldGroupDeletionV1(owner.scope.projectId, change.itemId, transaction)
    for (const { table, row } of deletion) {
      const owned = transaction ? assertLifecycleRecordInTransactionV1(transaction, owner.scope, table, row) : assertRecordInScope(owner.scope, table, row)
      if (!await owned) throw new McpActionError('conflict', 'This World group change would affect a record outside the authorized Work and World.')
    }
  }
  if (action === 'reorder-groups' && (change.groupIds.length !== structure.groups.length ||
    structure.groups.some(group => !change.groupIds.includes(group.id)))) throw invalid('Submit every group in this World once in the desired order.')
  const oldLink = previous && !isGroup(previous) ? previous : undefined
  const newLink = action === 'create-link' || action === 'edit-link' ? change.fields : undefined
  const from = newLink?.fromGroupId ?? oldLink?.fromGroupId
  const to = newLink?.toGroupId ?? oldLink?.toGroupId
  if (newLink && from === to) throw invalid('A connection requires two different World groups.')
  const endpointRows = [...new Set([oldLink?.fromGroupId, oldLink?.toGroupId, from, to])].flatMap(id =>
    id === undefined ? [] : [getGroup(structure.groups, id)])
  const migration = action === 'enable' && !structure.enabled ? await migrationPlan(owner) : []
  const modeBasis = action === 'disable' ? await workspaceModeBasis(owner, transaction) : undefined
  const fields = 'fields' in change ? change.fields : undefined
  const newOrder = action === 'create-group' ? structure.groups.reduce((order, group) => Math.max(order, group.order + 1), 0) : undefined
  if (newOrder !== undefined && !Number.isSafeInteger(newOrder)) throw invalid('Reorder the existing World groups before adding a new group.')
  const alreadyOrdered = action === 'reorder-groups' && change.groupIds.every((id, order) => getGroup(structure.groups, id).order === order)
  const changed = action === 'enable' ? !structure.enabled : action === 'disable' ? structure.enabled : !alreadyOrdered &&
    (!previous || !fields || Object.entries(fields).some(([field, value]) => Reflect.get(previous, field) !== value))
  const review: WorldStructureReview = { action,
    title: modeBasis ? (owner.project.workspacePurpose === 'world-engine' ? owner.world.name : owner.work.title)
      : (fields && 'name' in fields && fields.name) || (previous && titleFor(previous)) || '',
    before: modeBasis ? { enabled: structure.enabled } : previous && (fields ? beforeFields(previous, fields) : previous),
    after: modeBasis ? { enabled: false }
      : action === 'reorder-groups' ? change.groupIds.map((id, order) => ({ ...summarizeGroup(getGroup(structure.groups, id)), order }))
      : newOrder === undefined ? fields : { ...fields, order: newOrder },
    endpoints: endpointRows.map(summarizeGroup),
    ...(deletion && { affected: describeMcpRegisteredCascade(deletion) }),
    ...(modeBasis && { workspaceWorkCount: modeBasis.works.length }),
    ...(action === 'enable' && { migration: migration.filter(row => row.unassigned.length > 0)
      .map(row => ({ table: row.table, count: row.unassigned.length })) }),
  }
  return { kind, structure, previous, changed, review, migration, newOrder, deletion,
    approvalHash: await hash({ revision: input.expectedRevision, enabled: structure.enabled, endpointRows, migration,
      ...(deletion && { deletion }), ...(modeBasis && { modeBasis }) }) }
}

export async function previewMcpWorldStructure(owner: Owner, input: Change) {
  const { review, approvalHash } = await reviewPlan(owner, input)
  return { review, approvalHash }
}

export async function recoverMcpWorldStructure(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const change = proof?.receipt.worldStructureChange
  if (!change || !proof) return undefined
  return { ...change, changed: true, snapshotId: proof.snapshotId, expectedRevision: proof.receipt.postStateHash, path: path(owner) }
}

export async function applyMcpWorldStructure(owner: Owner, auth: McpAuthorization, input: Change, operationId: string, approvalHash: string) {
  const plan = await reviewPlan(owner, input)
  if (plan.approvalHash !== approvalHash) throw conflict()
  const { scope } = owner
  const { change } = input
  const { action } = change
  if (!plan.changed) return { action, changed: false, expectedRevision: input.expectedRevision, path: path(owner),
    ...(action === 'disable' && { modeEnabled: false }) }
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotLabel = action === 'remove-group' ? '删除世界分组前' : action === 'disable' ? '关闭多世界模式前' : '更新世界分组或通道前'
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, snapshotLabel, 'manual',
    owner.project.workspaceUid, { assertCommitAuthority })
  const store = useWorldGroupStore.getState()
  if (action === 'remove-group') {
    if (!plan.deletion) throw conflict()
    const deletion = plan.deletion
    await store.deleteGroup(change.itemId, { scope, boundary: {
      tables: scopeTransactionTables(...projectScopedTables().map(spec => spec.table)),
      async assertCurrent(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
        if ((await reviewPlan(owner, input, transaction)).approvalHash !== approvalHash) throw conflict()
      },
      async recordAfter(transaction) {
        await verifyMcpRegisteredCascade(deletion, transaction)
        const structure = await readStructure(owner, transaction)
        if (!structure.enabled || structure.groups.some(group => group.id === change.itemId)
          || structure.links.some(link => link.fromGroupId === change.itemId || link.toGroupId === change.itemId)) throw conflict()
        await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: deletion.length, changeCount: 1,
          postStateHash: hashTransaction(structure), worldStructureChange: { action, itemIds: [change.itemId],
            affected: deletion.map(({ table, key, action }) => ({ table, id: key, action })) } }, transaction)
      },
    } })
    const outcome = await recoverMcpWorldStructure(owner, operationId)
    if (!outcome || outcome.snapshotId !== snapshotId) throw Error('The original World group deletion receipt could not be verified.')
    return outcome
  }
  const authority: WorldStructureWriteAuthority = {
    assertCurrent: async transaction => {
      if (transaction) guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      const current = await reviewPlan(owner, input, transaction)
      if (current.approvalHash !== approvalHash) throw conflict()
    },
    record: async (ids, transaction) => {
      const structure = await readStructure(owner, transaction)
      if (structure.enabled !== (action !== 'disable')) throw Error('The native multi-world switch could not be verified.')
      let postState: object = structure
      if (action === 'disable') {
        if (canonicalStringify(structure) !== canonicalStringify({ ...plan.structure, enabled: false })) {
          throw Error('Disabling multi-world mode changed the saved World structure.')
        }
      } else if (action === 'enable') {
        const primary = ids.length === 1 ? getGroup(structure.groups, ids[0]) : undefined
        if (primary?.type !== 'primary') throw Error('The native primary group could not be verified.')
        for (const { table, field, unassigned } of plan.migration) {
          if (!unassigned.length) continue
          const rows = await db.table(table).bulkGet(unassigned.map(row => row.id))
          if (rows.some((row, index) => !row || canonicalStringify(row) !== canonicalStringify({ ...unassigned[index], [field]: primary.id }))) {
            throw Error('The reviewed native migration could not be verified.')
          }
        }
      } else if (action === 'reorder-groups') {
        if (ids.some((id, order) => getGroup(structure.groups, id).order !== order)) throw Error('The new native World group order could not be verified.')
      } else if (action === 'remove-link') {
        if (structure.links.some(link => link.id === change.itemId)) throw Error('The native connection was not removed.')
      } else {
        const row = ids.length === 1 && getRecord(structure, plan.kind, ids[0])
        if (!row || !row.ragDocumentId || (plan.previous && row.ragDocumentId !== plan.previous.ragDocumentId) ||
          (isGroup(row) && plan.newOrder !== undefined && row.order !== plan.newOrder) ||
          Object.entries(change.fields).some(([field, value]) => Reflect.get(row, field) !== value)) throw Error('The original World structure record could not be verified.')
        postState = row
      }
      const changedRecords = action === 'enable' ? 1 + Number(!plan.structure.groups.some(group => group.type === 'primary'))
        + plan.migration.reduce((count, row) => count + row.unassigned.length, 0) : action === 'disable' ? 1 : ids.length
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords, changeCount: 1,
        postStateHash: transaction ? hashTransaction(postState) : await Dexie.waitFor(hashCanonicalValue(postState)),
        worldStructureChange: { action, itemIds: ids, ...(action === 'disable' && { modeEnabled: false }) } }, transaction)
    },
  }
  if (action === 'enable') await store.enableMultiWorld(scope, authority)
  if (action === 'disable') await store.disableMultiWorld(scope, authority)
  if (action === 'create-group' && plan.newOrder !== undefined) {
    await store.createGroup({ ...change.fields, order: plan.newOrder, projectId: scope.projectId }, scope, authority)
  }
  if (action === 'edit-group') await store.updateGroup(change.itemId, change.fields, { scope, expected: plan.previous as Group, authority })
  if (action === 'reorder-groups') await store.reorderGroups(scope, change.groupIds, authority)
  if (action === 'create-link') await store.createLink({ ...change.fields, projectId: scope.projectId }, scope, authority)
  if (action === 'edit-link') await store.updateLink(change.itemId, change.fields, { scope, expected: plan.previous as Link, authority })
  if (action === 'remove-link') await store.deleteLink(change.itemId, scope, authority)
  const result = await recoverMcpWorldStructure(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw Error('The original World structure receipt could not be verified.')
  if (action === 'enable' || action === 'disable') await useProjectStore.getState().loadProjects()
  return result
}
