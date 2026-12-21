import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { assertCharacterAuthorFieldsV1, useCharacterStore, type CharacterWriteAuthority } from '../../stores/character'
import { hashCanonicalValue } from '../agent/run/hash'
import { workPath } from '../home/catalog'
import { FIELD_BY_TARGET } from '../registry/field-registry'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import type { Character } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_character_read']
type Create = McpToolArguments['storyforge_character_create']
type Update = McpToolArguments['storyforge_character_update']
type Saved = Character & { id: number }
const fields = FIELD_BY_TARGET.get('characters') ?? []
const refFields = new Set(['homeWorldGroupId', 'importantLocationId', 'firstAppearChapterId', 'exitChapterId', 'powerSystemId', 'cultivationSystemId'])
const records = REGISTRY_BY_NAME.get('characters')!
const refs = (records.exportRemap ?? []).filter(ref => refFields.has(ref.field)).map(ref => ({ field: ref.field, spec: REGISTRY_BY_NAME.get(ref.remapVia)! }))
const references = new Map(refs.map(({ field, spec }) => [field, spec]))
const allowedFields = fields.filter(spec => !spec.adoptionPolicy && !spec.field.startsWith('status') && spec.field !== 'narrativeStatus'
  && (['boolean', 'enum', 'longtext', 'string'].includes(spec.type) && spec.field !== 'cultivationStageId' || references.has(spec.field)))
const allowedNames = new Set(allowedFields.map(spec => spec.field))
const roleModule: Record<Character['roleWeight'], string> = {
  main: 'characters-main', secondary: 'characters-minor', npc: 'characters-npc', extra: 'characters-extra',
}

type CharacterReferenceReview = { table: string; id: number; title: string; action?: 'delete' | 'detach'; fields?: string[] }

export type CharacterReview = {
  label: string; before?: Record<string, unknown>; after?: Record<string, unknown>;
  originalText?: string
  links?: { field: string; id: number; title: string }[]
  affected?: CharacterReferenceReview[]
  otherWorkReferences?: { workId: number; title: string; affected: CharacterReferenceReview[] }[]
}

export function assertCharacterOwner(owner: Owner) {
  if (owner.project.workspacePurpose !== 'world-engine') assertMcpOriginalAppendOwner(owner)
}

async function readCharacters(owner: Owner) {
  assertCharacterOwner(owner)
  return (await readOwnedRows<Character>(owner.scope, 'characters', { owner: 'world' }))
    .filter((row): row is Saved => row.id != null).sort((a, b) => a.id - b.id)
}

export async function listMcpCharacters(owner: Owner, afterCharacterId?: number) {
  const rows = await readCharacters(owner)
  if (afterCharacterId !== undefined && !rows.some(row => row.id === afterCharacterId)) throw mcpUnavailable()
  const matching = rows.filter(row => afterCharacterId === undefined || row.id > afterCharacterId)
  const current = matching.slice(0, 40)
  return { expectedRevision: await hashCanonicalValue(rows), nextAfterCharacterId: matching.length > current.length ? current[current.length - 1].id : null,
    fields: allowedFields.map(({ field, type, enums, labels }) => ({ field, type, values: enums, label: labels?.[0] ?? field, reference: references.get(field)?.name })),
    characters: await Promise.all(current.map(async row => ({ characterId: row.id, name: row.name, roleWeight: row.roleWeight,
      moralAxis: row.moralAxis, orderAxis: row.orderAxis, worldGroupId: row.homeWorldGroupId, isCrossWorld: row.isCrossWorld,
      expectedRevision: await hashCanonicalValue(row) }))) }
}

export async function readMcpCharacter(owner: Owner, args: Read) {
  assertCharacterOwner(owner)
  const row = await records.table.get(args.characterId) as Saved | undefined
  if (!row || !await assertRecordInScope(owner.scope, 'characters', row, { owner: 'world' })) throw mcpUnavailable()
  if (await Dexie.waitFor(hashCanonicalValue(row)) !== args.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_c53dd3351e9819661fb24674', 'Read the current native character revision.'))
  return row
}

async function readCharacterLinks(owner: Owner, proposed: Partial<Character>) {
  if (!owner.project.enableMultiWorld && (proposed.homeWorldGroupId != null || proposed.isCrossWorld)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_37bfd5afc795b971b4d612d8', 'This workspace uses a single World group.'))
  }
  const links: NonNullable<CharacterReview['links']> = []
  for (const [field, value] of Object.entries(proposed)) {
    const target = references.get(field)
    if (!target || value == null) continue
    if (!Number.isSafeInteger(value) || Number(value) < 1) throw new McpActionError('invalid_input', new ProjectCopyText('/source_29c6d96cd955ef699351a286', 'Select a valid native reference.'))
    const targetRow = await target.table.get(value as number) as Record<string, unknown> | undefined
    if (!targetRow || !await assertRecordInScope(owner.scope, target.name, targetRow)) throw mcpUnavailable()
    links.push({ field, id: value as number, title: String(targetRow.name ?? targetRow.title ?? '') })
  }
  return links
}

export async function previewMcpCharacterChange(owner: Owner, args: Create | Update) {
  const existing = 'characterId' in args ? await readMcpCharacter(owner, args) : undefined
  if (!existing && await hashCanonicalValue(await readCharacters(owner)) !== args.expectedRevision) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_e72ead6741dd341411e151cc', 'Read the current native character roster revision.'))
  }
  const input = args.fields ?? {}
  if (Object.keys(input).some(field => !allowedNames.has(field)) || ('name' in args && ['name', 'roleWeight', 'moralAxis', 'orderAxis'].some(key => key in input))) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_7431790c2190d60a4b6fb4fe', 'Choose a registered author field. Create requests set the name and axes explicitly.'))
  }
  const proposed: Partial<Character> = 'name' in args ? { ...input, ...args.axes, name: args.name } : input
  try { assertCharacterAuthorFieldsV1(proposed) }
  catch (error) { throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_1835a7f0d99723c9445010f5', 'Invalid character fields.')) }
  const links = await readCharacterLinks(owner, proposed)
  const changed = !existing || Object.entries(proposed).some(([field, value]) => Reflect.get(existing, field) !== value)
  const review: CharacterReview = { label: proposed.name ?? existing?.name ?? '',
    before: existing && Object.fromEntries(Object.keys(proposed).map(key => [key, Reflect.get(existing, key)])), after: proposed, links }
  return { existing, proposed, links, review, changed, approvalHash: await hashCanonicalValue({ revision: args.expectedRevision, links }) }
}

export async function recoverMcpCharacterChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const change = proof?.receipt.characterChange
  if (!proof || !change) return undefined
  if (change.action === 'remove') return { ...change, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash,
    changed: true, path: workPath(owner, roleModule[change.roleWeight]) }
  return { ...change, snapshotId: proof.snapshotId, expectedRevision: proof.receipt.postStateHash,
    changed: true, path: workPath(owner, roleModule[change.roleWeight]) }
}

export async function writeMcpCharacter(owner: Owner, auth: McpAuthorization, args: Create | Update, operationId: string, approvalHash: string) {
  const preview = await previewMcpCharacterChange(owner, args)
  if (preview.approvalHash !== approvalHash) throw new McpActionError('conflict', new ProjectCopyText('/source_a08eb989ac9b3f6493147153', 'The native character or references changed after review.'))
  if (!preview.changed) return { changed: false, characterId: preview.existing?.id, expectedRevision: args.expectedRevision }
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_290dbf24a0fc9d56128c7469'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority })
  const { existing, proposed } = preview
  const authority: CharacterWriteAuthority = {
    scope: owner.scope,
    referenceTables: refs.filter(({ field }) => Reflect.get(proposed, field) != null).map(({ spec }) => spec.table),
    assertCurrent: async () => {
      await assertCommitAuthority()
      const actual = existing ? await records.table.get(existing.id) : await readCharacters(owner)
      const revision = await Dexie.waitFor(hashCanonicalValue(actual))
      const links = await readCharacterLinks(owner, proposed)
      if (await Dexie.waitFor(hashCanonicalValue({ revision, links })) !== approvalHash) throw new McpActionError('conflict', new ProjectCopyText('/source_a08eb989ac9b3f6493147153', 'The native character or references changed after review.'))
    },
    record: async (saved) => {
      if (!await assertRecordInScope(owner.scope, 'characters', saved, { owner: 'world' })
        || Object.entries(proposed).some(([field, value]) => Reflect.get(saved, field) !== value)) throw new ProjectCopyError('/source_44daaaa819e9de1ce429e1af', 'The native character write could not be verified.')
      const revision = await Dexie.waitFor(hashCanonicalValue(saved))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1, postStateHash: revision,
        characterChange: { characterId: saved.id, action: existing ? 'update' : 'create', roleWeight: saved.roleWeight } })
    },
  }
  const store = useCharacterStore.getState()
  if ('name' in args) {
    await store.addCharacter({ projectId: owner.scope.projectId, homeWorldGroupId: null, isCrossWorld: false,
      shortDescription: '', appearance: '', personality: '', background: '', motivation: '', abilities: '', relationships: '', arc: '',
      ...proposed, name: args.name, ...args.axes }, { authority })
  } else {
    await store.updateCharacter(args.characterId, proposed, { scope: owner.scope, expected: existing, authority })
  }
  const saved = await recoverMcpCharacterChange(owner, operationId)
  if (!saved || saved.snapshotId !== snapshotId) throw new ProjectCopyError('/source_589c3b7b9d1bf8c5945f03ac', 'The original character result could not be verified.')
  return saved
}
