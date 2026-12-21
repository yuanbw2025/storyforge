import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useProjectStore } from '../../stores/project'
import { readMultiWorldEnablePlanV1, useWorldGroupStore, type MultiWorldEnablePlanV1, type WorldStructureWriteAuthority } from '../../stores/world-group'
import { canonicalStringify, hashCanonicalValue, hashCanonicalValueInTransactionV1 as hashTransaction } from '../agent/run/hash'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { previewWorldGroupDeletionV1, projectScopedTables, transactionTablesFor, type WorldGroupDeletionRecordV1 } from '../registry/lifecycle'
import type { WorldGroup, WorldGroupLink } from '../types/world-group'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMountedProjectSection } from '../workspace/mounted-project-section'
import { hasMountedWorldGroupPicker } from '../workspace/mounted-world-group-picker'
import { assertLifecycleRecordInTransactionV1, assertRecordInScope, readOwnedRows, readWorkContentRevisionRowsInTransactionV1, scopeTransactionTables } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, isMcpProjectWork, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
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
const invalid = (message: string | ProjectCopyFragment) => new McpActionError('invalid_input', message)
const conflict = () => new McpActionError('conflict', new ProjectCopyText('/source_c87d06e580a7d3cc13ccbf3b', 'The original World structure or its references changed. Read and review the current state.'))
const hashRevision = (value: unknown) => Dexie.currentTransaction ? Dexie.waitFor(hashCanonicalValue(value)) : hashCanonicalValue(value)

export type WorldStructureReview = {
  action: 'read' | 'select-group' | Change['change']['action']
  title: string
  before?: object
  after?: object
  endpoints?: ReturnType<typeof summarizeGroup>[]
  migration?: { table: string; count: number }[]
  workspaceWorkCount?: number
  migrationWorlds?: { worldId: number; name: string; works: string[]; primaryName: string; createPrimary: boolean; records: number }[]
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

async function workspaceModeBasis(owner: Owner, transaction?: Transaction) {
  const projectTable: typeof db.projects = transaction?.table(db.projects.name) ?? db.projects
  const worksTable: typeof db.works = transaction?.table(db.works.name) ?? db.works
  const [project, works] = await Dexie.Promise.all([
    projectTable.get(owner.scope.projectId), worksTable.where('projectId').equals(owner.scope.projectId).toArray(),
  ])
  if (!project || project.workspaceUid !== owner.project.workspaceUid) throw mcpUnavailable()
  return { projectUpdatedAt: project.updatedAt,
    works: works.map(({ id, worldId, kind, novelProfile }) => ({ id: id!, worldId, kind, novelProfile }))
      .sort((left, right) => left.id - right.id) }
}

async function previewEnablePlan(owner: Owner, transaction: Transaction, captured?: MultiWorldEnablePlanV1) {
  const works = captured?.works ?? (await workspaceModeBasis(owner, transaction)).works
  if (works.some(work => !isMcpProjectWork(work))) {
    throw new McpActionError('not_available', new ProjectCopyText('/source_4ea48ad3724bd19a2d2b13f7', 'This workspace-wide operation requires a workspace containing only StoryForge creation projects.'))
  }
  return captured ?? readMultiWorldEnablePlanV1(owner.scope, transaction)
}

function describeEnablePlan(plan: MultiWorldEnablePlanV1) {
  const counts = new Map<number, number>()
  for (const { rows } of plan.assignments) {
    for (const { worldId } of rows) counts.set(worldId, (counts.get(worldId) ?? 0) + 1)
  }
  return plan.worlds.map(world => ({
    worldId: world.id, name: world.name, works: plan.works.filter(work => work.worldId === world.id).map(work => work.title),
    primaryName: world.primary?.name ?? getProjectCopy().text('/source_7c6b6e9124bfc132929988bf'), createPrimary: world.primary == null, records: counts.get(world.id) ?? 0,
  }))
}

function beforeFields(row: RecordRow, fields: object) {
  return Object.fromEntries(Object.keys(fields).map(field => [field, Reflect.get(row, field)]))
}

async function reviewPlan(owner: Owner, input: Change, transaction?: Transaction, capturedEnablePlan?: MultiWorldEnablePlanV1) {
  const structure = await readStructure(owner, transaction)
  const { change } = input
  const { action } = change
  const kind: Kind = action.endsWith('-link') ? 'link' : 'group'
  const previous = 'itemId' in change ? getRecord(structure, kind, change.itemId) : undefined
  const hash = transaction ? hashTransaction : hashRevision
  if (await hash(previous ?? structure) !== input.expectedRevision) throw conflict()
  if (action !== 'enable' && action !== 'disable' && !structure.enabled) throw invalid(new ProjectCopyText('/source_72abf6cf3b5aa42469175707', 'Enable multi-world mode before editing groups or connections.'))
  if (action === 'edit-group' && previous && isGroup(previous) && previous.type === 'primary' && change.fields.type !== undefined) {
    throw invalid(new ProjectCopyText('/source_fa12fa2fab9a79b2dd00393e', 'The primary group identity is fixed.'))
  }
  let deletion: WorldGroupDeletionRecordV1[] | undefined
  if (action === 'remove-group') {
    if (!previous || !isGroup(previous) || previous.type === 'primary') throw invalid(new ProjectCopyText('/source_db2d57d22d98fd9dacc02cf3', 'The native primary World group cannot be removed.'))
    deletion = await previewWorldGroupDeletionV1(owner.scope.projectId, change.itemId, transaction)
    for (const { table, row } of deletion) {
      const owned = transaction ? assertLifecycleRecordInTransactionV1(transaction, owner.scope, table, row) : assertRecordInScope(owner.scope, table, row)
      if (!await owned) throw new McpActionError('conflict', new ProjectCopyText('/source_31c95cd9faba7dbc14cd2ab0', 'This World group change would affect a record outside the authorized Work and World.'))
    }
  }
  if (action === 'reorder-groups' && (change.groupIds.length !== structure.groups.length ||
    structure.groups.some(group => !change.groupIds.includes(group.id)))) throw invalid(new ProjectCopyText('/source_e17e140473f41ca39576231d', 'Submit every group in this World once in the desired order.'))
  const oldLink = previous && !isGroup(previous) ? previous : undefined
  const newLink = action === 'create-link' || action === 'edit-link' ? change.fields : undefined
  const from = newLink?.fromGroupId ?? oldLink?.fromGroupId
  const to = newLink?.toGroupId ?? oldLink?.toGroupId
  if (newLink && from === to) throw invalid(new ProjectCopyText('/source_0126e432eb7f738f8f2ca002', 'A connection requires two different World groups.'))
  const endpointRows = [...new Set([oldLink?.fromGroupId, oldLink?.toGroupId, from, to])].flatMap(id =>
    id === undefined ? [] : [getGroup(structure.groups, id)])
  const willEnable = action === 'enable' && !structure.enabled
  if (willEnable && !transaction) throw conflict()
  const migration = willEnable ? await previewEnablePlan(owner, transaction!, capturedEnablePlan) : undefined
  const modeBasis = action === 'disable' ? await workspaceModeBasis(owner, transaction) : undefined
  const fields = 'fields' in change ? change.fields : undefined
  const newOrder = action === 'create-group' ? structure.groups.reduce((order, group) => Math.max(order, group.order + 1), 0) : undefined
  if (newOrder !== undefined && !Number.isSafeInteger(newOrder)) throw invalid(new ProjectCopyText('/source_ffa4c65e95b4135a107d4da7', 'Reorder the existing World groups before adding a new group.'))
  const alreadyOrdered = action === 'reorder-groups' && change.groupIds.every((id, order) => getGroup(structure.groups, id).order === order)
  const changed = action === 'enable' ? !structure.enabled : action === 'disable' ? structure.enabled : !alreadyOrdered &&
    (!previous || !fields || Object.entries(fields).some(([field, value]) => Reflect.get(previous, field) !== value))
  const review: WorldStructureReview = { action,
    title: modeBasis || migration ? (owner.project.workspacePurpose === 'world-engine' ? owner.world.name : owner.work.title)
      : (fields && 'name' in fields && fields.name) || (previous && titleFor(previous)) || '',
    before: modeBasis || migration ? { enabled: structure.enabled } : previous && (fields ? beforeFields(previous, fields) : previous),
    after: modeBasis || migration ? { enabled: Boolean(migration) }
      : action === 'reorder-groups' ? change.groupIds.map((id, order) => ({ ...summarizeGroup(getGroup(structure.groups, id)), order }))
      : newOrder === undefined ? fields : { ...fields, order: newOrder },
    endpoints: endpointRows.map(summarizeGroup),
    ...(deletion && { affected: describeMcpRegisteredCascade(deletion) }),
    ...(modeBasis && { workspaceWorkCount: modeBasis.works.length }),
    ...(migration && { workspaceWorkCount: migration.works.length, migration: migration.assignments.filter(table => table.rows.length > 0)
      .map(table => ({ table: table.table, count: table.rows.length })), migrationWorlds: describeEnablePlan(migration) }),
  }
  return { kind, structure, previous, changed, review, migration, newOrder, deletion,
    approvalHash: await hash({ revision: input.expectedRevision, enabled: structure.enabled, endpointRows, migration,
      ...(deletion && { deletion }), ...(modeBasis && { modeBasis }) }) }
}

function planForReview(owner: Owner, input: Change) {
  if (input.change.action !== 'enable') return reviewPlan(owner, input)
  return db.transaction('r', transactionTablesFor('assignPrimaryWorld'), transaction => reviewPlan(owner, input, transaction))
}

export async function previewMcpWorldStructure(owner: Owner, input: Change) {
  const { review, approvalHash } = await planForReview(owner, input)
  return { review, approvalHash }
}

export async function recoverMcpWorldStructure(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const change = proof?.receipt.worldStructureChange
  if (!change || !proof) return undefined
  return { ...change, changed: true, snapshotId: proof.snapshotId, expectedRevision: proof.receipt.postStateHash, path: path(owner) }
}

async function verifyWorldMigration(plan: MultiWorldEnablePlanV1, owner: Owner, activePrimaryId: number | undefined, transaction: Transaction) {
  const groups = await transaction.table<WorldGroup, number>(db.worldGroups.name)
    .where('projectId').equals(owner.scope.projectId).filter(group => group.type === 'primary').toArray()
  const ids = new Map<number, number>()
  for (const world of plan.worlds) {
    const matched = groups.filter(group => group.worldId === world.id)
    const primary = matched[0]
    if (matched.length !== 1 || primary.id == null
      || (world.primary && canonicalStringify(primary) !== canonicalStringify(world.primary))) {
      throw new ProjectCopyError('/source_2221952355413b900a4cef70', 'The original World primary group could not be verified.')
    }
    ids.set(world.id, primary.id)
  }
  if (activePrimaryId == null || ids.get(owner.scope.worldId) !== activePrimaryId) throw conflict()
  let records = 0
  for (const { table, field, rows } of plan.assignments) {
    if (!rows.length) continue
    const persisted = await transaction.table(table).bulkGet(rows.map(({ row }) => row.id))
    if (persisted.some((actual, index) => {
      const { worldId, row } = rows[index]
      return !actual || canonicalStringify(actual) !== canonicalStringify({ ...row, [field]: ids.get(worldId) })
    })) throw new ProjectCopyError('/source_b50e821bbe0ae342d69c628d', 'The reviewed native migration could not be verified.')
    records += rows.length
  }
  return { records, worlds: ids.size, createdPrimaries: plan.worlds.filter(world => !world.primary).length }
}

export async function applyMcpWorldStructure(owner: Owner, auth: McpAuthorization, input: Change, operationId: string, approvalHash: string) {
  const plan = await planForReview(owner, input)
  if (plan.approvalHash !== approvalHash) throw conflict()
  const { scope } = owner
  const { change } = input
  const { action } = change
  if (!plan.changed) return { action, changed: false, expectedRevision: input.expectedRevision, path: path(owner),
    ...(action === 'disable' && { modeEnabled: false }) }
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotLabel = action === 'remove-group' ? getProjectCopy().text('/source_187a10170db71fdebd59dc30') : action === 'disable' ? getProjectCopy().text('/source_0e2034e65c212162b939a790') : getProjectCopy().text('/source_91a99d811f776c52dfbd7916')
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
    if (!outcome || outcome.snapshotId !== snapshotId) throw new ProjectCopyError('/source_5ed4d85d1a3c214d2b5ebe0c', 'The original World group deletion receipt could not be verified.')
    return outcome
  }
  const authority: WorldStructureWriteAuthority = {
    assertCurrent: async (transaction, enablePlan) => {
      if (transaction) guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      const current = await reviewPlan(owner, input, transaction, enablePlan)
      if (current.approvalHash !== approvalHash) throw conflict()
    },
    record: async (ids, transaction) => {
      const structure = await readStructure(owner, transaction)
      if (structure.enabled !== (action !== 'disable')) throw new ProjectCopyError('/source_e90e073449c9393c859389b6', 'The native multi-world switch could not be verified.')
      let postState: object = structure
      let migration: Awaited<ReturnType<typeof verifyWorldMigration>> | undefined
      if (action === 'disable') {
        if (canonicalStringify(structure) !== canonicalStringify({ ...plan.structure, enabled: false })) {
          throw new ProjectCopyError('/source_94ef86584a5b850c2ab90dad', 'Disabling multi-world mode changed the saved World structure.')
        }
      } else if (action === 'enable') {
        if (!plan.migration || !transaction || ids.length !== 1) throw conflict()
        migration = await verifyWorldMigration(plan.migration, owner, ids[0], transaction)
      } else if (action === 'reorder-groups') {
        if (ids.some((id, order) => getGroup(structure.groups, id).order !== order)) throw new ProjectCopyError('/source_10b3d4a7a494c36086bf71e0', 'The new native World group order could not be verified.')
      } else if (action === 'remove-link') {
        if (structure.links.some(link => link.id === change.itemId)) throw new ProjectCopyError('/source_269ca8878c1bd056bde787b3', 'The native connection was not removed.')
      } else {
        const row = ids.length === 1 && getRecord(structure, plan.kind, ids[0])
        if (!row || !row.ragDocumentId || (plan.previous && row.ragDocumentId !== plan.previous.ragDocumentId) ||
          (isGroup(row) && plan.newOrder !== undefined && row.order !== plan.newOrder) ||
          Object.entries(change.fields).some(([field, value]) => Reflect.get(row, field) !== value)) throw new ProjectCopyError('/source_e31c7c1cd626bbed6d45d536', 'The original World structure record could not be verified.')
        postState = row
      }
      const changedRecords = migration ? 1 + migration.createdPrimaries + migration.records : action === 'disable' ? 1 : ids.length
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords, changeCount: 1,
        postStateHash: transaction ? hashTransaction(postState) : await Dexie.waitFor(hashCanonicalValue(postState)),
        worldStructureChange: { action, itemIds: ids, ...(action === 'disable' && { modeEnabled: false }),
          ...(migration && { modeEnabled: true, migratedWorldCount: migration.worlds, migratedRecordCount: migration.records }) } }, transaction)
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
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_27a6f9d26a44d5b2bf527c70', 'The original World structure receipt could not be verified.')
  if (action === 'enable' || action === 'disable') await useProjectStore.getState().loadProjects()
  return result
}
