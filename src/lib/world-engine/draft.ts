import { WorkspaceSafetyError } from '../../i18n/workspace-safety'
import { db } from '../db/schema'
import { resolveScopeLike, scopeTransactionTables } from '../workspace/scope'
import type { WorkspaceScope } from '../types'
import { isShareableWorld } from './world-identity'

/** World identity metadata belongs to the World root, never its narrative Work. */
export async function updateWorldDraftMetadata(scope:WorkspaceScope, input:{name:string;description:string}, expectedUpdatedAt:number):Promise<void> {
  const name=input.name.trim()
  if (!name || name.length>200 || input.description.length>20000) throw new WorkspaceSafetyError('errorMetadataLength')
  await db.transaction('rw',scopeTransactionTables(),async()=>{
    await resolveScopeLike(scope)
    const world=await db.worlds.get(scope.worldId)
    if (!world || !isShareableWorld(world)) throw new WorkspaceSafetyError('errorEditableWorld')
    if (world.updatedAt!==expectedUpdatedAt) throw new WorkspaceSafetyError('errorMetadataStale')
    await db.worlds.update(world.id!,{name,description:input.description.trim(),updatedAt:Math.max(Date.now(),world.updatedAt+1)})
  })
}
