import { HistoryGuardErrorV1 } from './guard-errors'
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
    if (project?.enableMultiWorld && worldGroupId === null) throw new HistoryGuardErrorV1('generationPartitionRequired')
    if (!project || project.workspacePurpose === 'world-engine' || project.activeWorldId !== scope.worldId || project.activeWorkId !== scope.workId
      || work?.kind !== 'novel' || work.novelProfile !== 'long' || work.projectId !== scope.projectId || work.worldId !== scope.worldId) throw new HistoryGuardErrorV1('generationOriginalWorkRequired')
  })
}

/** Author history uses its actual World or longform Work. */
export function assertHistoryDraftScopeV1(scope: WorldOwnerScope & { workId?: number }, worldGroupId: number | null, transaction?: Transaction) {
  if (scope.workId !== undefined) return assertLongformHistoryScopeV1({ ...scope, workId: scope.workId }, worldGroupId, transaction)
  return resolveWorldAuthoringOwnershipV1({ projectId: scope.projectId, worldId: scope.worldId }, transaction).then(({ project }) => {
    if (project.enableMultiWorld && worldGroupId === null) throw new HistoryGuardErrorV1('draftSpecificPartitionRequired')
    if (worldGroupId == null) return
    return (transaction ? transaction.table(db.worldGroups.name) : db.worldGroups).get(worldGroupId).then(group =>
      assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' }).then(valid => {
        if (!valid) throw new HistoryGuardErrorV1('draftPartitionForeign')
      }))
  })
}

export const assertHistoryAuthorScopeV1 = assertHistoryDraftScopeV1
