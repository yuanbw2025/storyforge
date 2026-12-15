import { WorkspaceSafetyError } from '../../i18n/workspace-safety'
import type { Table, Transaction } from 'dexie'
import { db } from '../db/schema'
import { resolveScopeLike, scopeTransactionTables } from '../workspace/scope'
import type { World, WorkspaceScope } from '../types'
import { isShareableWorld } from './world-identity'

/** World identity metadata belongs to the World root, never its narrative Work. */
export async function updateWorldDraftMetadata(
  scope: WorkspaceScope, input: { name?: string; description?: string }, expectedUpdatedAt: number,
  assertCommitAuthority?: (world: World, transaction: Transaction) => Promise<void>,
  evidence?: { tables: Table[]; record: (transaction: Transaction) => Promise<void> },
): Promise<void> {
  const name = input.name?.trim()
  if ((name !== undefined && (!name || name.length > 200)) || (input.description?.length ?? 0) > 20_000) {
    throw new WorkspaceSafetyError('errorMetadataLength')
  }
  const patch = {
    ...(name !== undefined && { name }),
    ...(input.description !== undefined && { description: input.description.trim() }),
  }
  if (!Object.keys(patch).length) throw new WorkspaceSafetyError('errorSelectMetadata')
  await db.transaction('rw', scopeTransactionTables(...(evidence?.tables ?? [])), async transaction => {
    await resolveScopeLike(scope)
    const world = await db.worlds.get(scope.worldId)
    if (!world || !isShareableWorld(world)) throw new WorkspaceSafetyError('errorEditableWorld')
    await assertCommitAuthority?.(world, transaction)
    if (world.updatedAt !== expectedUpdatedAt) throw new WorkspaceSafetyError('errorMetadataStale')
    const updatedAt = Math.max(Date.now(), world.updatedAt + 1)
    if (await db.worlds.update(scope.worldId, { ...patch, updatedAt }) !== 1) throw new WorkspaceSafetyError('errorMetadataNotSaved')
    await evidence?.record(transaction)
  })
}
