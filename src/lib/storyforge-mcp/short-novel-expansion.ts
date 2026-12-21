import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { downloadAndExpandShortNovelV1, previewShortNovelExpansionV1, ShortNovelExpansionConflict } from '../short-novel/expansion'
import type { Snapshot } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
const changed = (message: string | ProjectCopyFragment = new ProjectCopyText('/source_e550acfeb3f09b3f2669bfbb', 'The short novel changed. Inspect its current expansion plan again.')) => new McpActionError('conflict', message)
const pathFor = (owner: Owner) => `/workspace/${owner.scope.projectId}?module=info`

export type McpShortNovelExpansionReview = Awaited<ReturnType<typeof inspectMcpShortNovelExpansion>>

export async function inspectMcpShortNovelExpansion(owner: Owner, expectedRevision?: string) {
  if (owner.project.workspacePurpose !== 'independent-work' || owner.work.kind !== 'novel' || owner.work.novelProfile !== 'short') throw mcpUnavailable()
  const plan = await previewShortNovelExpansionV1(owner.scope).catch(error => {
    if (error instanceof ShortNovelExpansionConflict) throw changed(error.message)
    throw error
  })
  if (expectedRevision !== undefined && plan.revision !== expectedRevision) throw changed()
  return plan
}

export async function recoverMcpShortNovelExpansion(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (!proof?.receipt.shortNovelExpansion) return undefined
  return { workId: owner.scope.workId, profile: 'long', path: pathFor(owner), snapshotId: proof.snapshotId,
    ...proof.receipt.shortNovelExpansion, postStateHash: proof.receipt.postStateHash }
}

export async function expandMcpShortNovel(owner: Owner, auth: McpAuthorization, expectedRevision: string, operationId: string) {
  await inspectMcpShortNovelExpansion(owner, expectedRevision)
  const converted = await downloadAndExpandShortNovelV1(owner.scope, {
    expectedRevision,
    assertCommitAuthority: transaction => assertWorkspaceCommitAuthority(auth, transaction),
    prepareEvidence: async (backup, plan) => {
      const [data, backupSha256] = await Promise.all([backup.text(), hashMcpFile(backup, auth.signal)])
      return {
        tables: [db.snapshots],
        record: async (work, production, transaction) => {
          const proof = { previousTargetWordCount: plan.previousTargetWordCount, targetWordCount: work.targetWordCount,
            workUpdatedAt: work.updatedAt, chapterCount: plan.chapters, manuscriptHash: plan.manuscriptHash,
            productionId: production?.id ?? null, productionRevision: production?.revision ?? null,
            sourceReleaseId: production?.currentReleaseId ?? null, backupSha256 }
          if (proof.productionId !== plan.productionId || proof.productionRevision !== plan.productionRevision || proof.sourceReleaseId !== plan.releaseId ||
            (production && production.expandedFromShort?.convertedAt !== work.updatedAt)) {
            throw changed(new ProjectCopyText('/source_fa0a5ad496c2cd0f88ab5acb', 'The converted work does not match the reviewed short-novel production lineage.'))
          }
          const snapshotId = await transaction.table<Snapshot, number>(db.snapshots.name).add({
            projectId: owner.scope.projectId, label: getProjectCopy().text('/source_7484c384e1b2609277225017'), type: 'manual', data, size: backup.size, createdAt: work.updatedAt,
          })
          const postStateHash = await Dexie.waitFor(hashCanonicalValue({ workId: work.id, workCode: work.code, profile: work.novelProfile,
            targetWordCount: work.targetWordCount, updatedAt: work.updatedAt, lineage: production?.expandedFromShort ?? null }))
          await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: production ? 2 : 1, changeCount: 1,
            postStateHash, shortNovelExpansion: proof }, transaction)
        },
      }
    },
  }).catch(error => {
    if (error instanceof ShortNovelExpansionConflict) throw changed(error.message)
    throw error
  })
  const current = await readAuthorizedWorkspace(auth, 'short-novel-expansion-receipt')
  const receipt = await recoverMcpShortNovelExpansion(current, operationId)
  if (!receipt || current.work.novelProfile !== 'long' || current.work.updatedAt !== converted.updatedAt || receipt.workUpdatedAt !== converted.updatedAt) {
    throw new ProjectCopyError('/source_fc9c8f36ebae6d8b91e81195', 'The native short-novel expansion could not be verified.')
  }
  return receipt
}
