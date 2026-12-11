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
    throw new Error('世界名称需为 1～200 字，简介不得超过 20,000 字')
  }
  const patch = {
    ...(name !== undefined && { name }),
    ...(input.description !== undefined && { description: input.description.trim() }),
  }
  if (!Object.keys(patch).length) throw new Error('请选择需要修改的世界信息')
  await db.transaction('rw', scopeTransactionTables(...(evidence?.tables ?? [])), async transaction => {
    await resolveScopeLike(scope)
    const world = await db.worlds.get(scope.worldId)
    if (!world || !isShareableWorld(world)) throw new Error('请选择可编辑的世界草稿')
    await assertCommitAuthority?.(world, transaction)
    if (world.updatedAt !== expectedUpdatedAt) throw new Error('世界信息已变化，请重新打开后修改')
    const updatedAt = Math.max(Date.now(), world.updatedAt + 1)
    if (await db.worlds.update(scope.worldId, { ...patch, updatedAt }) !== 1) throw new Error('原世界信息未保存')
    await evidence?.record(transaction)
  })
}
