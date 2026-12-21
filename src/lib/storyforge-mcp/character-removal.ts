import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useCharacterStore } from '../../stores/character'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import { previewCharacterRemovalReferencesV1, type CharacterRemovalReferenceV1 } from '../registry/character-references'
import { transactionTablesFor } from '../registry/lifecycle'
import type { Character, SnapshotAuthorEditReceiptV1, Work } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertLifecycleRecordInTransactionV1 } from '../workspace/scope'
import { listWorldWorks } from '../workspace/works'
import { writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, isMcpProjectWork, McpActionError, type McpAuthorization } from './authorization'
import { readMcpCharacter, recoverMcpCharacterChange, type CharacterReview } from './characters'

type Owner = WorkspaceOwnershipResolution
type Input = McpToolArguments['storyforge_character_remove']
type Removal = Extract<NonNullable<SnapshotAuthorEditReceiptV1['characterChange']>, { action: 'remove' }>
type OtherWork = Pick<Work, 'code' | 'title'> & { id: number }
type ReviewedReference = CharacterRemovalReferenceV1 & { otherWork?: OtherWork }
const conflict = () => new McpActionError('conflict', new ProjectCopyText('/source_54e2e873b942c1f95b57b3bb', 'The character or its original references changed. Review the current removal.'))

async function readRemovalReferences(owner: Owner, character: Character & { id: number }, transaction: Transaction): Promise<ReviewedReference[]> {
  const { scope } = owner
  const references = await previewCharacterRemovalReferencesV1({ projectId: scope.projectId, fromCharacterId: character.id, fromName: character.name })
  const currentWorkMatches = await Dexie.Promise.all(references.map(({ table, row }) =>
    assertLifecycleRecordInTransactionV1(transaction, scope, table, row)))
  if (currentWorkMatches.every(Boolean)) return references

  const works = (await listWorldWorks(scope.projectId, scope.worldId, transaction))
    .filter((work): work is Work & { id: number } => work.id != null && work.id !== scope.workId && isMcpProjectWork(work))
  return Dexie.Promise.all(references.map(async (reference, index) => {
    if (currentWorkMatches[index]) return reference
    for (const { id, code, title } of works) {
      if (await assertLifecycleRecordInTransactionV1(transaction, { ...scope, workId: id }, reference.table, reference.row)) {
        return { ...reference, otherWork: { id, code, title } }
      }
    }
    throw new McpActionError('conflict', new ProjectCopyText('/source_80ed4f874cd16917ceac32ed', 'A reference is outside the editable works of this World. Review the removal in StoryForge.'))
  }))
}

export async function prepareMcpCharacterRemoval(owner: Owner, input: Input) {
  const { row, references } = await db.transaction('r', transactionTablesFor('importProject'), async transaction => {
    const row = await readMcpCharacter(owner, input)
    return { row, references: await readRemovalReferences(owner, row, transaction) }
  })
  const affected: NonNullable<CharacterReview['affected']> = []
  const otherWorkReferences = new Map<number, NonNullable<CharacterReview['otherWorkReferences']>[number]>()
  for (const { table, row, action, fields, otherWork } of references) {
    const item = { table, id: Number(row.id),
      title: String(row.title ?? row.name ?? row.label ?? row.entityName ?? row.itemName ?? row.subjectName ?? ''), action, fields }
    if (!otherWork) {
      affected.push(item)
    } else {
      const group = otherWorkReferences.get(otherWork.id) ?? { workId: otherWork.id, title: otherWork.title, affected: [] }
      group.affected.push(item)
      otherWorkReferences.set(otherWork.id, group)
    }
  }
  const review: CharacterReview = { label: row.name, before: { roleWeight: row.roleWeight }, affected,
    ...(otherWorkReferences.size > 0 && { otherWorkReferences: [...otherWorkReferences.values()] }) }
  return { row, references, review, approvalHash: hashCanonicalValueInTransactionV1({ row, references }) }
}

export async function removeMcpCharacter(owner: Owner, auth: McpAuthorization, input: Input, operationId: string, approvalHash: string) {
  const preview = await prepareMcpCharacterRemoval(owner, input)
  if (preview.approvalHash !== approvalHash) throw conflict()
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_7c1b136a81dd08785e320ab6'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await useCharacterStore.getState().deleteCharacter(input.characterId, {
    scope: owner.scope,
    async assertCurrent(row, transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      const references = await readRemovalReferences(owner, { ...row, id: input.characterId }, transaction)
      if (hashCanonicalValueInTransactionV1({ row, references }) !== approvalHash) throw conflict()
    },
    async record(transaction) {
      if (await transaction.table(db.characters.name).get(input.characterId)) throw new ProjectCopyError('/source_fc9cd93a18b00bf390eff4b3', 'The native character still exists.')
      const affected: Removal['affected'] = []
      const otherWorkIds = new Set<number>()
      let deletedRecords = 0
      let detachedRecords = 0
      const observed = []
      for (const { table, row, action, fields, otherWork } of preview.references) {
        const id = Number(row.id)
        const actual = await transaction.table(table).get(id) as Record<string, unknown> | undefined
        const changed = actual ? fields.filter(field => canonicalStringify(actual[field]) !== canonicalStringify(row[field])) : []
        const scope = otherWork ? { ...owner.scope, workId: otherWork.id } : owner.scope
        if (action === 'delete' ? actual !== undefined : !actual || !changed.length
          || !await assertLifecycleRecordInTransactionV1(transaction, scope, table, actual)) {
          throw new ProjectCopyError('/source_7b1662365ac41a867a9c779b', 'The original character reference removal could not be verified.')
        }
        if (otherWork) {
          otherWorkIds.add(otherWork.id)
          if (action === 'delete') deletedRecords++
          else detachedRecords++
        } else {
          affected.push({ table, id, action, fields: changed })
        }
        observed.push({ table, id, workId: otherWork?.id, actual: actual ?? null })
      }
      const postStateHash = hashCanonicalValueInTransactionV1({ removedCharacterId: input.characterId, observed })
      const characterChange: Removal = { characterId: input.characterId, action: 'remove', roleWeight: preview.row.roleWeight, affected,
        ...(otherWorkIds.size > 0 && { otherWorks: { workCount: otherWorkIds.size, deletedRecords, detachedRecords } }) }
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1 + observed.length, changeCount: 1,
        postStateHash, characterChange }, transaction)
    },
  })
  const saved = await recoverMcpCharacterChange(owner, operationId)
  if (saved?.action !== 'remove' || saved.snapshotId !== snapshotId) throw conflict()
  return saved
}
