import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import type { WorkspaceScope, WorldOwnerScope } from '../types'
import { resolveWorldAuthoringOwnershipV1 } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'

/** Existing Work-owned Harness admission. Never borrow a Work for a World-only entry. */
export function assertLongformHistoryScopeV1(scope: WorkspaceScope, worldGroupId: number | null, transaction?: Transaction) {
  const projects = transaction ? transaction.table(db.projects.name) : db.projects
  const works = transaction ? transaction.table(db.works.name) : db.works
  return Dexie.Promise.all([projects.get(scope.projectId), works.get(scope.workId)]).then(([project, work]) => {
    if (project?.enableMultiWorld && worldGroupId === null) throw new Error('请选择具体历史分区后生成。')
    if (!project || project.workspacePurpose === 'world-engine' || project.activeWorldId !== scope.worldId || project.activeWorkId !== scope.workId
      || work?.kind !== 'novel' || work.novelProfile !== 'long' || work.projectId !== scope.projectId || work.worldId !== scope.worldId) throw new Error('请回到原长篇作品核对历史生成目标。')
  })
}

/** Author drafts use their actual World or longform Work; AI admission remains
 * on its existing, stricter Work path until World Run ownership is supported. */
export function assertHistoryDraftScopeV1(scope: WorldOwnerScope & { workId?: number }, worldGroupId: number | null, transaction?: Transaction) {
  if (scope.workId !== undefined) return assertLongformHistoryScopeV1({ ...scope, workId: scope.workId }, worldGroupId, transaction)
  return resolveWorldAuthoringOwnershipV1(scope, transaction).then(async ({ project }) => {
    if (project.enableMultiWorld && worldGroupId === null) throw new Error('请选择具体历史分区后整理草稿。')
    if (worldGroupId != null) {
      const group = await (transaction ? transaction.table(db.worldGroups.name) : db.worldGroups).get(worldGroupId)
      if (!group || !await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) throw new Error('关键词草稿分区不属于当前世界。')
    }
  })
}
