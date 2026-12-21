import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import { clearAIUsageEntries, readAIUsageRecordKeys, type AIUsageClearReceiptV1, type AIUsageClearTarget } from '../ai/usage-log'
import { hashCanonicalValue } from '../agent/run/hash'
import { isBuiltinWorkspace } from '../workspace/builtin-identity'
import { db } from '../db/schema'
import { isWorkspaceUid } from '../memory/identity'
import { assertMcpAuthorization, guardMcpTransaction, McpActionError, mcpUnavailable, readMcpAccount, type McpAuthorization } from './authorization'

const usageTables = [db.projects, db.worlds, db.works, db.aiUsageLog]

function assertUsageClearGrant(auth: McpAuthorization) {
  assertMcpAuthorization(auth)
  if (auth.capability !== 'device-usage-maintenance') throw mcpUnavailable()
}

async function captureUsageClear(auth: McpAuthorization, request: AIUsageClearTarget) {
  assertUsageClearGrant(auth)
  const projectId = request.kind === 'project' ? request.projectId : undefined
  let target: AIUsageClearReceiptV1['target'] = { kind: 'device' }
  let title: string | undefined
  if (projectId !== undefined) {
    const project = await db.projects.get(projectId)
    if (!project || !isWorkspaceUid(project.workspaceUid) || isBuiltinWorkspace(project.workspaceUid)) throw mcpUnavailable()
    target = { kind: 'project', projectId, workspaceUid: project.workspaceUid }
    if (project.workspacePurpose === 'world-engine' && project.activeWorldId != null) {
      const world = await db.worlds.get(project.activeWorldId)
      if (world?.projectId === projectId) title = world.name
    } else if (project.workspacePurpose === 'independent-work' && project.activeWorkId != null) {
      const work = await db.works.get(project.activeWorkId)
      if (work?.projectId === projectId && work.worldId === project.activeWorldId) title = work.title
    }
  }
  const keys = await readAIUsageRecordKeys(projectId)
  const revision = await Dexie.waitFor(hashCanonicalValue({ target, title, usageRecordKeys: keys }))
  assertUsageClearGrant(auth)
  return { target, title, recordCount: keys.length, revision }
}

function staleUsageClear() {
  return new McpActionError('conflict', new ProjectCopyText('/source_e2deb32a588d51cf1924e42f', 'The selected usage records changed. Inspect the current scope before requesting a clear.'))
}

export async function inspectMcpUsageClear(auth: McpAuthorization, target: AIUsageClearTarget, expectedRevision?: string) {
  const review = await db.transaction('r', usageTables, () => captureUsageClear(auth, target))
  if (expectedRevision !== undefined && review.revision !== expectedRevision) throw staleUsageClear()
  return review
}

export type McpUsageClearReview = Awaited<ReturnType<typeof inspectMcpUsageClear>>

async function usageClearActor(auth: McpAuthorization) {
  assertUsageClearGrant(auth)
  const actorKey = await hashCanonicalValue({ domain: 'usage-clear', actor: readMcpAccount().id })
  assertUsageClearGrant(auth)
  return actorKey
}

function usageClearResult(receipt: AIUsageClearReceiptV1) {
  if (receipt.target.kind === 'project' && isBuiltinWorkspace(receipt.target.workspaceUid)) throw mcpUnavailable()
  return { target: receipt.target, clearedEntries: receipt.clearedEntries, clearedAt: receipt.clearedAt, remainingAtCommit: 0 }
}

export async function findMcpUsageClear(auth: McpAuthorization, operationId: string) {
  const actorKey = await usageClearActor(auth)
  const receipt = await db.usageClearReceipts.get(operationId)
  assertUsageClearGrant(auth)
  return receipt?.actorKey === actorKey && receipt.expiresAt > Date.now() ? usageClearResult(receipt) : undefined
}

export async function commitMcpUsageClear(auth: McpAuthorization, review: McpUsageClearReview, operation: { id: string; expiresAt: number }) {
  const actorKey = await usageClearActor(auth)
  const receipt = await db.transaction('rw', [...usageTables, db.usageClearReceipts], async transaction => {
    guardMcpTransaction(auth, transaction)
    const existing = await db.usageClearReceipts.get(operation.id)
    if (existing) {
      if (existing.actorKey !== actorKey || existing.expiresAt <= Date.now()) throw mcpUnavailable()
      if (existing.revision !== review.revision) throw staleUsageClear()
      assertUsageClearGrant(auth)
      return existing
    }
    if (operation.expiresAt <= Date.now()) throw mcpUnavailable()
    const actual = await captureUsageClear(auth, review.target)
    if (actual.revision !== review.revision) throw staleUsageClear()
    const projectId = actual.target.kind === 'project' ? actual.target.projectId : undefined
    const clearedEntries = await clearAIUsageEntries(projectId)
    if (clearedEntries !== actual.recordCount || (await readAIUsageRecordKeys(projectId)).length) {
      throw new ProjectCopyError('/source_b260ef5e51570a57162f0db8', 'The native usage clear could not be verified.')
    }
    const clearedAt = Date.now()
    const stored = { operationId: operation.id, expiresAt: operation.expiresAt, actorKey,
      target: actual.target, revision: actual.revision, clearedEntries, clearedAt }
    await db.usageClearReceipts.where('expiresAt').belowOrEqual(clearedAt).delete()
    assertUsageClearGrant(auth)
    await db.usageClearReceipts.add(stored)
    assertUsageClearGrant(auth)
    return stored
  })
  return usageClearResult(receipt)
}
