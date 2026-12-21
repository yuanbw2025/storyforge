import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { assertCharacterRelationAuthorFieldsV1, useCharacterRelationStore, type RelationWriteAuthority } from '../../stores/character-relation'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { previewNarrativeReferenceRemovalV1 } from '../narrative-domain/lifecycle'
import { registeredArrayReferencesTo } from '../registry/array-references'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import { buildRelationshipGraphV1, relationshipGraphLegendV1, selectRelationshipGraphRowsV1 } from '../relations/relationship-graph'
import type { Character, CharacterRelation, WorldGroup } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertCharacterOwner, type CharacterReview } from './characters'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_character_relation_read']
type Create = McpToolArguments['storyforge_character_relation_create']
type Update = McpToolArguments['storyforge_character_relation_update']
type Saved = CharacterRelation & { id: number }

export async function readMcpRelationWorldGroup(owner: Owner, requested?: number) {
  assertCharacterOwner(owner)
  const groups = owner.project.enableMultiWorld
    ? (await readOwnedRows<WorldGroup>(owner.scope, 'worldGroups', { owner: 'world' })).map(({ id, name }) => ({ id, name })) : []
  const group = groups.find(row => row.id === requested)
  if (requested !== undefined && !group) throw mcpUnavailable()
  const worldGroupId = group?.id ?? null
  return { groups, group, worldGroupId, requiresGroup: Boolean(owner.project.enableMultiWorld) && worldGroupId === null }
}

async function projectMcpRelationshipGraph(owner: Owner, requested?: number) {
  const group = await readMcpRelationWorldGroup(owner, requested)
  if (group.requiresGroup) return { ...group, expectedRevision: null, projection: null }
  const [characters, rows] = await Promise.all([readOwnedRows<Character>(owner.scope, 'characters', { owner: 'world' }), relations(owner)])
  const visible = selectRelationshipGraphRowsV1(owner.scope.projectId, group.worldGroupId, characters, rows)
  const projection = { worldGroupId: group.worldGroupId, legend: relationshipGraphLegendV1, ...buildRelationshipGraphV1(visible.characters, visible.relations) }
  return { ...group, expectedRevision: await hashCanonicalValue(projection), projection }
}

export async function describeMcpRelationshipGraph(owner: Owner, worldGroupId?: number) {
  const { projection, ...source } = await projectMcpRelationshipGraph(owner, worldGroupId)
  return { ...source, nodeCount: projection?.nodes.length ?? null, linkCount: projection?.links.length ?? null }
}

export async function readMcpRelationshipGraph(owner: Owner, input: McpToolArguments['storyforge_character_relation_graph_read']) {
  const { projection, expectedRevision, group } = await projectMcpRelationshipGraph(owner, input.worldGroupId)
  if (!projection || expectedRevision !== input.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_dba4ceccad282eaa6959a1ff', 'Read the current relationship graph revision for the selected World group.'))
  const review: CharacterReview = { label: group?.name ?? owner.work.title, before: { nodes: projection.nodes.length, links: projection.links.length } }
  return { projection, review, expectedRevision }
}

async function relations(owner: Owner) {
  assertCharacterOwner(owner)
  return (await readOwnedRows<CharacterRelation>(owner.scope, 'characterRelations', { owner: 'world' }))
    .filter((row): row is Saved => row.id !== undefined).sort((left, right) => left.id - right.id)
}

export async function listMcpCharacterRelations(owner: Owner, afterRelationId?: number) {
  const rows = await relations(owner)
  if (afterRelationId !== undefined && !rows.some(row => row.id === afterRelationId)) throw mcpUnavailable()
  const remaining = rows.filter(row => afterRelationId === undefined || row.id > afterRelationId)
  const page = remaining.slice(0, 40)
  return { expectedRevision: await hashCanonicalValue(rows), nextAfterRelationId: remaining.length > page.length ? page[page.length - 1].id : null,
    relations: await Promise.all(page.map(async row => ({ relationId: row.id, fromCharacterId: row.fromCharacterId, toCharacterId: row.toCharacterId,
      relationType: row.relationType, label: row.label, isBidirectional: row.isBidirectional, expectedRevision: await hashCanonicalValue(row) }))) }
}

export async function readMcpCharacterRelation(owner: Owner, input: Read) {
  assertCharacterOwner(owner)
  const row = await db.characterRelations.get(input.relationId) as Saved | undefined
  if (!row || !await assertRecordInScope(owner.scope, 'characterRelations', row, { owner: 'world' })) throw mcpUnavailable()
  if (await hashCanonicalValue(row) !== input.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_fc7d198316109c33d79d175c', 'Read the latest native relationship revision.'))
  return row
}

async function endpoints(owner: Owner, fields: Pick<CharacterRelation, 'fromCharacterId' | 'toCharacterId'>, proposed: boolean) {
  const ids = [fields.fromCharacterId, fields.toCharacterId]
  const links: NonNullable<CharacterReview['links']> = []
  const characters = await db.characters.bulkGet(ids)
  for (const [i, character] of characters.entries()) {
    const owned = character && await assertRecordInScope(owner.scope, 'characters', character, { owner: 'world' })
    if (proposed && !owned) throw mcpUnavailable()
    const field = (i === 0 ? 'fromCharacterId' : 'toCharacterId') + (proposed ? '' : ' (saved)')
    links.push({ field, id: ids[i], title: owned ? character.name : '' })
  }
  return links
}

export async function previewMcpRelationChange(owner: Owner, input: Create | Update) {
  const old = 'relationId' in input ? await readMcpCharacterRelation(owner, input) : undefined
  if (!old && await hashCanonicalValue(await relations(owner)) !== input.expectedRevision) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_d62057c6ffa9daa44709ba41', 'Read the latest native relationship roster revision.'))
  }
  try { assertCharacterRelationAuthorFieldsV1(input.fields) }
  catch (error) { throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_85165bc5e3686b8b927037b8', 'Invalid relationship fields.')) }
  const proposed = { ...old, ...input.fields }
  const { fromCharacterId, toCharacterId } = proposed
  if (fromCharacterId === undefined || toCharacterId === undefined) throw new McpActionError('invalid_input', new ProjectCopyText('/source_303f64b531cb3d79249cff9d', 'Select both native character endpoints.'))
  const target = { fromCharacterId, toCharacterId }
  const links = [...(old ? await endpoints(owner, old, false) : []), ...await endpoints(owner, target, true)]
  const review: CharacterReview = { label: proposed.label ?? '',
    before: old && Object.fromEntries(Object.keys(input.fields).map(field => [field, Reflect.get(old, field)])), after: input.fields, links }
  const changed = !old || Object.entries(input.fields).some(([key, value]) => Reflect.get(old, key) !== value)
  return { old, target, review, changed, approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, links }) }
}

export async function recoverMcpRelationChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const change = proof?.receipt.characterRelationChange
  if (!proof || !change) return undefined
  return { ...change, expectedRevision: proof.receipt.postStateHash, changed: true, snapshotId: proof.snapshotId, path: workPath(owner, 'relations') }
}

export async function writeMcpCharacterRelation(owner: Owner, auth: McpAuthorization, input: Create | Update, operationId: string, approvalHash: string) {
  const preview = await previewMcpRelationChange(owner, input)
  const conflict = () => new McpActionError('conflict', new ProjectCopyText('/source_f2e98f2ff58d907033af8cb7', 'The original relationship or characters changed after review.'))
  if (preview.approvalHash !== approvalHash) throw conflict()
  if (!preview.changed) return { changed: false, relationId: preview.old?.id, expectedRevision: input.expectedRevision }
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_c331d5062e8685dc7c105a32'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const authority: RelationWriteAuthority = {
    assertCurrent: async () => {
      await assertCommitAuthority()
      const current = preview.old ? await db.characterRelations.get(preview.old.id) : await relations(owner)
      const revision = await Dexie.waitFor(hashCanonicalValue(current))
      const links = [...(preview.old ? await endpoints(owner, preview.old, false) : []), ...await endpoints(owner, preview.target, true)]
      if (await Dexie.waitFor(hashCanonicalValue({ revision, links })) !== approvalHash) throw conflict()
    },
    record: async saved => {
      if (saved.id === undefined) throw new ProjectCopyError('/source_66aeebba2b5983570aea4c68', 'The original relationship identity could not be verified.')
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1,
        postStateHash: await Dexie.waitFor(hashCanonicalValue(saved)),
        characterRelationChange: { relationId: saved.id, action: preview.old ? 'update' : 'create' } })
    },
  }
  const store = useCharacterRelationStore.getState()
  if ('relationId' in input) await store.updateRelation(input.relationId, input.fields, { scope: owner.scope, expected: preview.old, authority })
  else await store.addRelation({ ...input.fields, projectId: owner.scope.projectId }, owner.scope, authority)
  const saved = await recoverMcpRelationChange(owner, operationId)
  if (!saved || saved.snapshotId !== snapshotId) throw new ProjectCopyError('/source_54fa92ed25718ae084602603', 'The original relationship result could not be verified.')
  return saved
}

async function relationRemovalReferences(owner: Owner, relationId: number) {
  const registry = REGISTRY_BY_NAME.get('characterRelations')!
  if (registry.refs?.some(ref => ref.kind === 'simple' && ref.onDelete !== 'keep') || registeredArrayReferencesTo(registry.name).length) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_7739f095b6366d9de524a08e', 'Review the full native relationship removal in StoryForge.'))
  }
  const changes = await previewNarrativeReferenceRemovalV1({ table: registry.name, fromId: relationId })
  for (const change of changes) {
    if (typeof change.row.id !== 'number' || !await assertRecordInScope(owner.scope, change.table, change.row)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_c6870206bef64cf5d5546721', 'An affected reference is outside this authorized World or Work.'))
    }
  }
  return changes
}

export async function previewMcpRelationRemoval(owner: Owner, input: Read) {
  const row = await readMcpCharacterRelation(owner, input)
  const changes = await relationRemovalReferences(owner, row.id)
  const links = await endpoints(owner, row, false)
  const review: CharacterReview = { label: row.label, links, before: { relationType: row.relationType, description: row.description },
    affected: changes.map(({ table, row }) => ({ table, id: row.id as number, title: String(row.title ?? row.name ?? row.label ?? '') })) }
  return { review, changes, links, approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, changes, links }) }
}

export async function removeMcpCharacterRelation(owner: Owner, auth: McpAuthorization, input: Read, operationId: string, approvalHash: string) {
  const preview = await previewMcpRelationRemoval(owner, input)
  const conflict = () => new McpActionError('conflict', new ProjectCopyText('/source_bd00f330582c47b02bc77e0d', 'The original relationship or its references changed after review.'))
  if (preview.approvalHash !== approvalHash) throw conflict()
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_ab6ff59b37584f5a618ec3cd'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const authority: RelationWriteAuthority = {
    assertCurrent: async () => {
      await assertCommitAuthority()
      const row = await db.characterRelations.get(input.relationId)
      if (!row || !await assertRecordInScope(owner.scope, 'characterRelations', row, { owner: 'world' })) throw conflict()
      const revision = await Dexie.waitFor(hashCanonicalValue(row))
      const changes = await relationRemovalReferences(owner, input.relationId)
      const links = await endpoints(owner, row, false)
      if (await Dexie.waitFor(hashCanonicalValue({ revision, changes, links })) !== approvalHash) throw conflict()
    },
    record: async () => {
      const updated = []
      for (const { table, row, patch } of preview.changes) {
        const actual = await REGISTRY_BY_NAME.get(table)!.table.get(row.id as number)
        if (!actual || Object.entries(patch).some(([field, value]) => canonicalStringify(actual[field]) !== canonicalStringify(value))) {
          throw new ProjectCopyError('/source_48420dc393af44300a87fa67', 'The original relationship reference removal could not be verified.')
        }
        updated.push({ table, row: actual })
      }
      const postStateHash = await Dexie.waitFor(hashCanonicalValue({ removedRelationId: input.relationId, updated }))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1 + updated.length, changeCount: 1,
        postStateHash, characterRelationChange: { relationId: input.relationId, action: 'remove' } })
    },
  }
  await useCharacterRelationStore.getState().deleteRelation(input.relationId, { scope: owner.scope, authority })
  const saved = await recoverMcpRelationChange(owner, operationId)
  if (!saved || saved.snapshotId !== snapshotId) throw new ProjectCopyError('/source_765d660de1d7ffb26ffe4de3', 'The original relationship removal could not be verified.')
  return saved
}
