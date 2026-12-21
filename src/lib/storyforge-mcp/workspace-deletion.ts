import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { createProjectJSONBlob } from '../export/json-file'
import { deriveStrictExportProjectSnapshotInCurrentTransaction } from '../export/registry-export'
import { transactionTablesFor, type WorkspaceDeletionBoundaryV1 } from '../registry/lifecycle'
import { decideBackupBefore } from '../safety/require-backup-before'
import type { AdaptationProject, Work } from '../types'
import type { Project, WorkspaceDeletionBackupV1, WorkspaceDeletionReceiptV1, WorkspaceDeletionTargetV1 } from '../types/project'
import { isBuiltinWorkspace } from '../workspace/builtin-identity'
import { deleteWork, deleteWorkspace } from '../workspace/lifecycle'
import { resolveHistoryWorkAuthorScopeV1 } from '../workspace/ownership'
import { hashMcpFile } from './attachments'
import { assertMcpAuthorization, guardMcpTransaction, isMcpProjectWork, McpActionError, mcpUnavailable, readMcpAccount, type McpAuthorization } from './authorization'

const stale = () => new McpActionError('conflict', new ProjectCopyText('/source_c01c6418c42fc57a3efd3d37', 'The workspace changed since the deletion preview. Review its current state again.'))

async function readLinkedAdaptations(source: Work & { id: number }, works: Work[], transaction: Transaction) {
  const roots = await transaction.table<AdaptationProject, number>(db.adaptationProjects.name)
    .where('sourceWorkId').equals(source.id).sortBy('id')
  return roots.map(root => {
    const target = works.find(work => work.id === root.workId)
    if (!root.id || !target?.id || root.lineageMode !== 'linked' || target.id === source.id
      || root.projectId !== source.projectId || root.worldId !== source.worldId
      || target.worldId !== source.worldId || target.kind !== root.medium || !isMcpProjectWork(target)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_d3497c4c46dca1d42b96d9c4', 'A source reference has an invalid owner. Review the linked works in StoryForge.'))
    }
    return {
      adaptationId: root.id, workId: target.id, code: target.code, title: target.title,
      manifestVersion: root.activeSourceManifestVersion, manifestHash: root.activeSourceManifestHash,
    }
  })
}

async function captureDeletion(auth: McpAuthorization, target: WorkspaceDeletionTargetV1, transaction: Transaction) {
  assertMcpAuthorization(auth)
  const bound = auth.workspace
  if (auth.capability !== 'workspace-lifecycle' || !bound) throw mcpUnavailable()
  const project = await transaction.table<Project, number>(db.projects.name).get(bound.projectId)
  if (project?.workspaceUid !== bound.workspaceUid || project.activeWorldId == null || project.activeWorkId == null) throw mcpUnavailable()
  const scope = { projectId: bound.projectId, worldId: project.activeWorldId, workId: project.activeWorkId }
  await resolveHistoryWorkAuthorScopeV1(scope, transaction).catch(() => { throw mcpUnavailable() })
  const works = await db.works.where('projectId').equals(bound.projectId).toArray()
  const active = works.find(candidate => candidate.id === scope.workId)
  if (!active || !isMcpProjectWork(active)) throw mcpUnavailable()
  const world = await db.worlds.get(scope.worldId)
  if (!world) throw mcpUnavailable()
  const work = target.kind === 'work' ? works.find(candidate => candidate.id === target.workId) : undefined
  if (target.kind === 'work') {
    if (!work?.id || !isMcpProjectWork(work) || (project.workspacePurpose === 'world-engine' && work.worldId !== scope.worldId)) {
      throw mcpUnavailable()
    }
    await resolveHistoryWorkAuthorScopeV1({ ...scope, workId: work.id, worldId: work.worldId }, transaction).catch(() => { throw mcpUnavailable() })
    if (project.workspacePurpose === 'world-engine' && works.filter(item => item.worldId === scope.worldId).length <= 1) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_cfdae6f5677da2dfb7d713f7', 'The world must retain one work. The world workspace can be reviewed separately for deletion.'))
    }
  }
  const deleted = target.kind === 'workspace' || (project.workspacePurpose === 'independent-work' && work?.kind === 'novel' && works.length === 1)
    ? 'workspace' : 'work'
  if (deleted === 'workspace' && works.some(candidate => !isMcpProjectWork(candidate))) throw mcpUnavailable()
  const affectedWorlds = deleted === 'workspace' ? await db.worlds.where('projectId').equals(bound.projectId).count() : 0
  const affectedWorks = deleted === 'workspace' ? works.length : 1
  const title = work?.title ?? (project.workspacePurpose === 'world-engine' ? world.name : project.name)
  const backupRequired = deleted === 'workspace' || (project.workspacePurpose === 'independent-work' && work?.kind === 'novel')
  const linkedAdaptations = deleted === 'work' && work?.id !== undefined
    ? await readLinkedAdaptations({ ...work, id: work.id }, works, transaction) : []
  const { data } = await deriveStrictExportProjectSnapshotInCurrentTransaction(bound.projectId, scope)
  const revision = await Dexie.waitFor(Dexie.ignoreTransaction(() => hashMcpFile(createProjectJSONBlob({
    ...data, exportedAt: undefined, deletionTarget: target, deletionEffect: deleted,
    ...(linkedAdaptations.length && { linkedAdaptations }),
  }), auth.signal)))
  assertMcpAuthorization(auth)
  return {
    target, deleted, title, workCode: work?.code, workspaceUid: bound.workspaceUid,
    affectedWorlds, affectedWorks, backupRequired, revision, linkedAdaptations,
  } as const
}

export async function inspectMcpWorkspaceDeletion(auth: McpAuthorization, target: WorkspaceDeletionTargetV1, expectedRevision?: string) {
  const review = await db.transaction('r', transactionTablesFor('deleteProject'), transaction => captureDeletion(auth, target, transaction))
  if (expectedRevision !== undefined && review.revision !== expectedRevision) throw stale()
  return review
}

export type McpWorkspaceDeletionReview = Awaited<ReturnType<typeof inspectMcpWorkspaceDeletion>>

export function describeMcpWorkspaceDeletion({ linkedAdaptations, ...review }: McpWorkspaceDeletionReview) {
  return { ...review, ...(linkedAdaptations.length && { linkedAdaptationCount: linkedAdaptations.length }) }
}

async function deletionActorKey(auth: McpAuthorization) {
  assertMcpAuthorization(auth)
  const actorKey = await hashCanonicalValue({ domain: 'workspace-deletion', actor: readMcpAccount().id })
  assertMcpAuthorization(auth)
  return actorKey
}

export async function findMcpWorkspaceDeletion(auth: McpAuthorization, operationId: string) {
  if (auth.capability !== 'workspace-lifecycle' && auth.capability !== 'library') throw mcpUnavailable()
  const actorKey = await deletionActorKey(auth)
  const receipt = await db.workspaceDeletionReceipts.where('operationId').equals(operationId).first()
  assertMcpAuthorization(auth)
  if (!receipt || receipt.actorKey !== actorKey || receipt.expiresAt <= Date.now() || isBuiltinWorkspace(receipt.workspaceUid)) return undefined
  if (auth.capability === 'workspace-lifecycle' && (receipt.workspaceUid !== auth.workspace?.workspaceUid
    || receipt.projectId !== auth.workspace?.projectId)) return undefined
  const { id: _id, actorKey: _actorKey, expiresAt: _expiresAt, operationId: _operationId, ...result } = receipt
  return result
}

export async function runMcpWorkspaceDeletion(auth: McpAuthorization, review: McpWorkspaceDeletionReview, operation: { id: string; expiresAt: number }) {
  const bound = auth.workspace
  if (auth.capability !== 'workspace-lifecycle' || bound?.workspaceUid !== review.workspaceUid) throw mcpUnavailable()
  const actorKey = await deletionActorKey(auth)
  let downloaded: Extract<WorkspaceDeletionBackupV1, { decision: 'downloaded' }> | undefined
  const decision = await decideBackupBefore({
    operation: () => review.deleted === 'workspace' ? getProjectCopy().text('/source_d966ca09291e7e7280e4b108') : getProjectCopy().text('/source_f2c7c8a2c6b628df67dd5713'), projectId: bound.projectId,
    details: () => review.deleted === 'workspace'
      ? getProjectCopy().text('/source_442a9453d7cf11883672b4eb', { p0: review.title })
      : getProjectCopy().text('/source_0c7e98be6ca7643eb10b7abf', { p0: review.title }),
    allowWithoutBackup: !review.backupRequired,
  }, async blob => {
    downloaded = { decision: 'downloaded', size: blob.size, sourceSha256: await hashMcpFile(blob, auth.signal) }
    assertMcpAuthorization(auth)
  })
  if (decision === 'cancel') return undefined
  assertMcpAuthorization(auth)
  const backup = decision === 'downloaded' ? downloaded : { decision }
  if (!backup) throw new ProjectCopyError('/source_6a70aed3203af1763ce23cfe', 'The native backup download has no matching file evidence.')
  const boundary: WorkspaceDeletionBoundaryV1 = {
    tables: [db.workspaceDeletionReceipts],
    assertBefore: async transaction => {
      guardMcpTransaction(auth, transaction)
      const actual = await captureDeletion(auth, review.target, transaction)
      if (actual.revision !== review.revision) throw stale()
    },
    recordAfter: async transaction => {
      const project = await db.projects.get(bound.projectId)
      if (review.deleted === 'workspace' ? project !== undefined : project?.workspaceUid !== bound.workspaceUid
        || (review.target.kind === 'work' && await db.works.get(review.target.workId) !== undefined)) {
        throw new ProjectCopyError('/source_d85b48e03cb1f993008474f8', 'The native deletion could not be verified.')
      }
      if (project?.activeWorkId != null) {
        const activeWork = await db.works.get(project.activeWorkId)
        if (activeWork?.projectId !== bound.projectId || activeWork.worldId !== project.activeWorldId) {
          throw new ProjectCopyError('/source_34f046534b3ccd7ad694b2e0', 'The surviving work is outside the native workspace scope.')
        }
      }
      for (const retained of review.linkedAdaptations) {
        const [work, root] = await Promise.all([
          db.works.get(retained.workId), db.adaptationProjects.get(retained.adaptationId),
        ])
        if (!work || work.projectId !== bound.projectId || work.code !== retained.code
          || !root || root.projectId !== bound.projectId || root.worldId !== work.worldId || root.workId !== work.id
          || root.sourceWorkId !== null || root.activeSourceManifestVersion !== retained.manifestVersion
          || root.activeSourceManifestHash !== retained.manifestHash) {
          throw new ProjectCopyError('/source_938ecf47e4248ca5d914a3d9', 'The original adaptation and its detached source reference could not be verified.')
        }
      }
      assertMcpAuthorization(auth)
      const receipts = transaction.table<WorkspaceDeletionReceiptV1, number>(db.workspaceDeletionReceipts.name)
      const committedAt = Date.now()
      await receipts.where('expiresAt').belowOrEqual(committedAt).delete()
      await receipts.add({ operationId: operation.id, actorKey, projectId: bound.projectId, workspaceUid: bound.workspaceUid,
        target: review.target, deleted: review.deleted, activeWorkId: project?.activeWorkId ?? null,
        ...(review.linkedAdaptations.length && { detachedAdaptationCount: review.linkedAdaptations.length }),
        reviewedRevision: review.revision, backup, committedAt, expiresAt: operation.expiresAt })
      assertMcpAuthorization(auth)
    },
  }
  if (review.deleted === 'workspace') await deleteWorkspace(bound.projectId, boundary)
  else if (review.target.kind === 'work') await deleteWork(review.target.workId, { boundary })
  else throw mcpUnavailable()
  const result = await findMcpWorkspaceDeletion(auth, operation.id)
  if (!result) throw new ProjectCopyError('/source_cb5da995c568dfa68edcfe22', 'The native deletion receipt could not be verified.')
  return result
}
