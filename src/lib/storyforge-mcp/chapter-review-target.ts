import { db } from '../db/schema'
import { resolveCanonicalOutlineAncestry } from '../outline/canonical-outline-walk'
import type { OutlineNode } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { mcpUnavailable } from './authorization'
import { chapterFor } from './prose'

export async function readMcpChapterReviewTarget(owner: WorkspaceOwnershipResolution, chapterId: number) {
  const chapter = await chapterFor(owner, chapterId)
  const nodes = await readOwnedRows<OutlineNode>(owner.scope, 'outlineNodes', { owner: 'work' })
  const lookup = new Map(nodes.flatMap(row => row.id == null ? [] : [[row.id, row] as const]))
  let ancestry: ReturnType<typeof resolveCanonicalOutlineAncestry>
  try { ancestry = resolveCanonicalOutlineAncestry(chapter.outlineNodeId, lookup) }
  catch { throw mcpUnavailable() }
  if (ancestry.path[0]?.type !== 'chapter') throw mcpUnavailable()
  const worldGroupId = owner.project.enableMultiWorld ? ancestry.worldGroupId : null
  const group = worldGroupId == null ? undefined : await db.worldGroups.get(worldGroupId)
  if (worldGroupId != null && !await assertRecordInScope(owner.scope, 'worldGroups', group, { owner: 'world' })) throw mcpUnavailable()
  return { chapter, worldGroupId, worldGroup: group?.name }
}
