import Dexie, { type Transaction } from 'dexie'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { createProjectJSONBlob } from '../export/json-file'
import { deriveStrictExportProjectSnapshotInCurrentTransaction } from '../export/registry-export'
import { transactionTablesFor, type WorkspaceDeletionBoundaryV1 } from '../registry/lifecycle'
import { decideBackupBefore } from '../safety/require-backup-before'
import type { Project, WorkspaceDeletionBackupV1, WorkspaceDeletionReceiptV1, WorkspaceDeletionTargetV1 } from '../types/project'
import { deleteWork, deleteWorkspace } from '../workspace/lifecycle'
import { resolveHistoryWorkAuthorScopeV1 } from '../workspace/ownership'
import { hashMcpFile } from './attachments'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, readMcpAccount, type McpAuthorization } from './authorization'

const independentWorkDeletionKinds = new Set(['novel', 'screenplay', 'comic', 'motion-drama', 'avg', 'ttrpg'])
const stale = () => new McpActionError('conflict', 'The workspace changed since the deletion preview. Review its current state again.')

async function captureDeletion(auth: McpAuthorization, target: WorkspaceDeletionTargetV1, transaction: Transaction) {
  assertMcpAuthorization(auth)
  const bound = auth.workspace
  if (auth.capability !== 'workspace-lifecycle' || !bound) throw mcpUnavailable()
  const project = await transaction.table<Project, number>(db.projects.name).get(bound.projectId)
  if (project?.workspaceUid !== bound.workspaceUid || project.activeWorldId == null || project.activeWorkId == null) throw mcpUnavailable()
  const scope = { projectId: bound.projectId, worldId: project.activeWorldId, workId: project.activeWorkId }
  await resolveHistoryWorkAuthorScopeV1(scope, transaction).catch(() => { throw mcpUnavailable() })
  const works = await db.works.where('projectId').equals(bound.projectId).toArray()
  const world = await db.worlds.get(scope.worldId)
  if (!world) throw mcpUnavailable()
  const work = target.kind === 'work' ? works.find(candidate => candidate.id === target.workId) : undefined
  if (target.kind === 'work') {
    if (!work?.id || (project.workspacePurpose === 'world-engine' ? work.worldId !== scope.worldId : !independentWorkDeletionKinds.has(work.kind))) {
      throw mcpUnavailable()
    }
    await resolveHistoryWorkAuthorScopeV1({ ...scope, workId: work.id, worldId: work.worldId }, transaction).catch(() => { throw mcpUnavailable() })
    if (project.workspacePurpose === 'world-engine' && works.filter(item => item.worldId === scope.worldId).length <= 1) {
      throw new McpActionError('conflict', 'The world must retain one work. The world workspace can be reviewed separately for deletion.')
    }
  }
  const deleted = target.kind === 'workspace' || (project.workspacePurpose === 'independent-work' && work?.kind === 'novel' && works.length === 1)
    ? 'workspace' : 'work'
  const affectedWorlds = deleted === 'workspace' ? await db.worlds.where('projectId').equals(bound.projectId).count() : 0
  const affectedWorks = deleted === 'workspace' ? works.length : 1
  const title = work?.title ?? (project.workspacePurpose === 'world-engine' ? world.name : project.name)
  const backupRequired = deleted === 'workspace' || (project.workspacePurpose === 'independent-work' && work?.kind === 'novel')
  const { data } = await deriveStrictExportProjectSnapshotInCurrentTransaction(bound.projectId, scope)
  const revision = await Dexie.waitFor(Dexie.ignoreTransaction(() => hashMcpFile(createProjectJSONBlob({
    ...data, exportedAt: undefined, deletionTarget: target, deletionEffect: deleted,
  }), auth.signal)))
  assertMcpAuthorization(auth)
  return {
    target, deleted, title, workCode: work?.code, workspaceUid: bound.workspaceUid,
    affectedWorlds, affectedWorks, backupRequired, revision,
  } as const
}

export async function inspectMcpWorkspaceDeletion(auth: McpAuthorization, target: WorkspaceDeletionTargetV1, expectedRevision?: string) {
  const review = await db.transaction('r', transactionTablesFor('deleteProject'), transaction => captureDeletion(auth, target, transaction))
  if (expectedRevision !== undefined && review.revision !== expectedRevision) throw stale()
  return review
}

export type McpWorkspaceDeletionReview = Awaited<ReturnType<typeof inspectMcpWorkspaceDeletion>>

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
  if (!receipt || receipt.actorKey !== actorKey || receipt.expiresAt <= Date.now()) return undefined
  if (auth.capability === 'workspace-lifecycle' && (receipt.workspaceUid !== auth.workspace?.workspaceUid
    || receipt.projectId !== auth.workspace?.projectId)) return undefined
  const { id: _id, actorKey: _actorKey, expiresAt: _expiresAt, operationId: _operationId, ...result } = receipt
  return result
}

function keepDeletionAuthority(transaction: Transaction, auth: McpAuthorization) {
  assertMcpAuthorization(auth)
  const abort = () => { if (transaction.active) transaction.abort() }
  const expiry = setTimeout(abort, auth.expiresAt - Date.now())
  const release = () => {
    auth.signal.removeEventListener('abort', abort)
    clearTimeout(expiry)
  }
  auth.signal.addEventListener('abort', abort, { once: true })
  transaction.on('complete', release)
  transaction.on('abort', release)
  transaction.on('error', release)
}

export async function runMcpWorkspaceDeletion(auth: McpAuthorization, review: McpWorkspaceDeletionReview, operation: { id: string; expiresAt: number }) {
  const bound = auth.workspace
  if (auth.capability !== 'workspace-lifecycle' || bound?.workspaceUid !== review.workspaceUid) throw mcpUnavailable()
  const actorKey = await deletionActorKey(auth)
  let downloaded: Extract<WorkspaceDeletionBackupV1, { decision: 'downloaded' }> | undefined
  const decision = await decideBackupBefore({
    operation: review.deleted === 'workspace' ? '删除项目' : '删除作品', projectId: bound.projectId,
    details: review.deleted === 'workspace'
      ? `「${review.title}」的整个工作区将被永久删除，包括作品、世界、本机快照和地图增强缓存。需要保留底图包时，请先另行导出。`
      : `将永久删除「${review.title}」及其正文、制作版本、媒资和存档。工作区和世界保留，引用此作品的改编可能失去原作来源。`,
    allowWithoutBackup: !review.backupRequired,
  }, async blob => {
    downloaded = { decision: 'downloaded', size: blob.size, sourceSha256: await hashMcpFile(blob, auth.signal) }
    assertMcpAuthorization(auth)
  })
  if (decision === 'cancel') return undefined
  assertMcpAuthorization(auth)
  const backup = decision === 'downloaded' ? downloaded : { decision }
  if (!backup) throw new Error('The native backup download has no matching file evidence.')
  const boundary: WorkspaceDeletionBoundaryV1 = {
    tables: [db.workspaceDeletionReceipts],
    assertBefore: async transaction => {
      keepDeletionAuthority(transaction, auth)
      const actual = await captureDeletion(auth, review.target, transaction)
      if (actual.revision !== review.revision) throw stale()
    },
    recordAfter: async transaction => {
      const project = await db.projects.get(bound.projectId)
      if (review.deleted === 'workspace' ? project !== undefined : project?.workspaceUid !== bound.workspaceUid
        || (review.target.kind === 'work' && await db.works.get(review.target.workId) !== undefined)) {
        throw new Error('The native deletion could not be verified.')
      }
      if (project?.activeWorkId != null) {
        const activeWork = await db.works.get(project.activeWorkId)
        if (activeWork?.projectId !== bound.projectId || activeWork.worldId !== project.activeWorldId) {
          throw new Error('The surviving work is outside the native workspace scope.')
        }
      }
      assertMcpAuthorization(auth)
      const receipts = transaction.table<WorkspaceDeletionReceiptV1, number>(db.workspaceDeletionReceipts.name)
      const committedAt = Date.now()
      await receipts.where('expiresAt').belowOrEqual(committedAt).delete()
      await receipts.add({ operationId: operation.id, actorKey, projectId: bound.projectId, workspaceUid: bound.workspaceUid,
        target: review.target, deleted: review.deleted, activeWorkId: project?.activeWorkId ?? null,
        reviewedRevision: review.revision, backup, committedAt, expiresAt: operation.expiresAt })
      assertMcpAuthorization(auth)
    },
  }
  if (review.deleted === 'workspace') await deleteWorkspace(bound.projectId, boundary)
  else if (review.target.kind === 'work') await deleteWork(review.target.workId, { boundary })
  else throw mcpUnavailable()
  const result = await findMcpWorkspaceDeletion(auth, operation.id)
  if (!result) throw new Error('The native deletion receipt could not be verified.')
  return result
}
