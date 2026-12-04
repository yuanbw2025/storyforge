import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useCharacterStore } from '../../stores/character'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { previewCharacterRemovalReferencesV1 } from '../registry/character-references'
import { transactionTablesFor } from '../registry/lifecycle'
import type { Character, SnapshotAuthorEditReceiptV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, type McpAuthorization } from './authorization'
import { readMcpCharacter, recoverMcpCharacterChange, type CharacterReview } from './characters'

type Owner = WorkspaceOwnershipResolution
type Input = McpToolArguments['storyforge_character_remove']
type Removal = Extract<NonNullable<SnapshotAuthorEditReceiptV1['characterChange']>, { action: 'remove' }>
const conflict = () => new McpActionError('conflict', 'The character or its original references changed. Review the current removal.')

async function readRemovalReferences(owner: Owner, row: Character & { id: number }) {
  const references = await previewCharacterRemovalReferencesV1({ projectId: owner.scope.projectId, fromCharacterId: row.id, fromName: row.name })
  for (const { table, row } of references) {
    if (!await assertRecordInScope(owner.scope, table, row)) {
      throw new McpActionError('conflict', 'This deletion requires local review because its effects exceed the current authorization.')
    }
  }
  return references
}

export async function prepareMcpCharacterRemoval(owner: Owner, input: Input) {
  const { row, references } = await db.transaction('r', transactionTablesFor('importProject'), async () => {
    const row = await readMcpCharacter(owner, input)
    return { row, references: await readRemovalReferences(owner, row) }
  })
  const review: CharacterReview = { label: row.name, before: { roleWeight: row.roleWeight },
    affected: references.map(({ table, row, action, fields }) => ({
      table, id: row.id as number, title: String(row.title ?? row.name ?? row.label ?? row.entityName ?? row.itemName ?? row.subjectName ?? ''),
      action, fields,
    })) }
  return { row, references, review, approvalHash: await hashCanonicalValue({ row, references }) }
}

export async function removeMcpCharacter(owner: Owner, auth: McpAuthorization, input: Input, operationId: string, approvalHash: string) {
  const preview = await prepareMcpCharacterRemoval(owner, input)
  if (preview.approvalHash !== approvalHash) throw conflict()
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, '删除角色前', 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await useCharacterStore.getState().deleteCharacter(input.characterId, {
    scope: owner.scope,
    async assertCurrent(row, transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      const references = await readRemovalReferences(owner, { ...row, id: input.characterId })
      if (await Dexie.waitFor(hashCanonicalValue({ row, references })) !== approvalHash) throw conflict()
    },
    async record(transaction) {
      if (await transaction.table(db.characters.name).get(input.characterId)) throw Error('The native character still exists.')
      const affected: Removal['affected'] = []
      const observed = []
      for (const { table, row, action, fields } of preview.references) {
        const id = row.id as number
        const actual = await transaction.table(table).get(id) as Record<string, unknown> | undefined
        const changed = actual ? fields.filter(field => canonicalStringify(actual[field]) !== canonicalStringify(row[field])) : []
        if (action === 'delete' ? actual !== undefined : !actual || !changed.length || !await assertRecordInScope(owner.scope, table, actual)) {
          throw Error('The original character reference removal could not be verified.')
        }
        affected.push({ table, id, action, fields: changed })
        observed.push({ table, id, actual: actual ?? null })
      }
      const postStateHash = await Dexie.waitFor(hashCanonicalValue({ removedCharacterId: input.characterId, observed }))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1 + affected.length, changeCount: 1,
        postStateHash, characterChange: { characterId: input.characterId, action: 'remove', roleWeight: preview.row.roleWeight, affected } }, transaction)
    },
  })
  const saved = await recoverMcpCharacterChange(owner, operationId)
  if (saved?.action !== 'remove' || saved.snapshotId !== snapshotId) throw conflict()
  return saved
}
