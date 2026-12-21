import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import { worldModulePath } from '../../components/world-engine/navigation'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import type { WorldWorkSelectionReceiptV1 } from '../types/project'
import type { Work } from '../types/world-ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { listWorldWorks, selectWorldWork, type WorldWorkSelectionV1 } from '../workspace/works'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, guardMcpTransaction, isMcpProjectWork,
  McpActionError, mcpUnavailable, readMcpAccount, type McpAuthorization } from './authorization'

function requireWorldGrant(auth: McpAuthorization) {
  assertMcpAuthorization(auth)
  if ((auth.capability !== 'workspace-read' && auth.capability !== 'workspace-author') || auth.product !== 'world-engine'
    || !auth.workspace) throw mcpUnavailable()
  return auth.workspace
}

function projectWork(work: Work): WorldWorkSelectionReceiptV1['work'] {
  if (!work.id) throw mcpUnavailable()
  return { id: work.id, code: work.code, title: work.title, kind: work.kind, status: work.status, updatedAt: work.updatedAt }
}

async function captureWorldWorks(auth: McpAuthorization, transaction: Transaction) {
  const { projectId, worldId, workId } = requireWorldGrant(auth)
  await assertWorkspaceCommitAuthority(auth, transaction)
  const [project, world, active] = await Promise.all([db.projects.get(projectId), db.worlds.get(worldId), db.works.get(workId)])
  if (project?.workspacePurpose !== 'world-engine' || world?.projectId !== projectId || world.identityKind !== 'world-draft'
    || active?.projectId !== projectId || active.worldId !== worldId || !isMcpProjectWork(active)) throw mcpUnavailable()
  const works = (await listWorldWorks(projectId, worldId)).filter(isMcpProjectWork).map(projectWork)
  const state = { projectId, workspaceUid: project.workspaceUid, worldId, worldCode: world.code, worldName: world.name,
    activeWorkId: workId, works }
  const revision = await Dexie.waitFor(hashCanonicalValue({ state, projectUpdatedAt: project.updatedAt,
    defaults: { genres: active.genres, targetWordCount: active.targetWordCount, writingStyleId: active.writingStyleId,
      methodologyId: active.methodologyId, includeCultivationProgressInAI: active.includeCultivationProgressInAI } }))
  assertMcpAuthorization(auth)
  return { ...state, revision }
}

export async function listMcpWorldWorks(auth: McpAuthorization, offset: number) {
  const { works, ...state } = await db.transaction('r', scopeTransactionTables(), transaction => captureWorldWorks(auth, transaction))
  const page = works.slice(offset, offset + 25)
  return { ...state, works: page, total: works.length, nextOffset: offset + page.length < works.length ? offset + page.length : null }
}

export async function prepareMcpWorldWorkSelection(auth: McpAuthorization, selection: WorldWorkSelectionV1, expectedRevision: string) {
  if (auth.capability !== 'workspace-author') throw mcpUnavailable()
  const state = await db.transaction('r', scopeTransactionTables(), transaction => captureWorldWorks(auth, transaction))
  const active = state.works.find(work => work.id === state.activeWorkId)
  if (!active) throw mcpUnavailable()
  let targetTitle: string
  if (selection.kind === 'activate') {
    const target = state.works.find(work => work.id === selection.workId)
    if (!target) throw mcpUnavailable()
    if (target.id === active.id) throw new McpActionError('conflict', new ProjectCopyText('/source_6d3d569ccfb8fd0fbf75f74b', 'This work is already active.'))
    targetTitle = target.title
  } else {
    targetTitle = selection.title
  }
  if (state.revision !== expectedRevision) throw staleSelection()
  return { selection, revision: state.revision, worldName: state.worldName, worldCode: state.worldCode,
    previousWorkTitle: active.title, targetTitle }
}

export type McpWorldWorkSelectionReview = Awaited<ReturnType<typeof prepareMcpWorldWorkSelection>>

function staleSelection() {
  return new McpActionError('conflict', new ProjectCopyText('/source_3075f4bdb6bbd54f43a8e340', 'The world or its works changed. Read the current list before requesting a change.'))
}

async function worldWorkActorKey(auth: McpAuthorization) {
  assertMcpAuthorization(auth)
  const actorKey = await hashCanonicalValue({ domain: 'world-work-selection', actor: readMcpAccount().id })
  assertMcpAuthorization(auth)
  return actorKey
}

export async function readMcpWorldWorkSelection(auth: McpAuthorization, operationId: string, priorWorkOnly = false) {
  const { projectId, workspaceUid, worldId, workId } = requireWorldGrant(auth)
  const actorKey = await worldWorkActorKey(auth)
  const [receipt, project, world] = await Promise.all([
    db.worldWorkSelectionReceipts.where('operationId').equals(operationId).first(), db.projects.get(projectId), db.worlds.get(worldId),
  ])
  assertMcpAuthorization(auth)
  if (!receipt || receipt.action === 'library-open' || receipt.expiresAt <= Date.now() || receipt.actorKey !== actorKey || receipt.projectId !== projectId
    || receipt.workspaceUid !== workspaceUid || receipt.worldId !== worldId || (priorWorkOnly && receipt.previousWorkId !== workId)
    || project?.workspaceUid !== workspaceUid || project.activeWorldId !== worldId || world?.projectId !== projectId
    || world.code !== receipt.worldCode) return undefined
  const { action, previousWorkId, work, committedAt } = receipt
  return { action, projectId, workspaceUid, worldId, previousWorkId, work, committedAt, path: worldModulePath(projectId, 'info') }
}

export async function commitMcpWorldWorkSelection(
  auth: McpAuthorization, review: McpWorldWorkSelectionReview, operation: { id: string; expiresAt: number },
) {
  if (auth.capability !== 'workspace-author') throw mcpUnavailable()
  const { projectId, workspaceUid, worldId, workId } = requireWorldGrant(auth)
  const actorKey = await worldWorkActorKey(auth)
  await selectWorldWork({ projectId, worldId, workId }, review.selection, {
    tables: [db.worldWorkSelectionReceipts],
    assertBefore: async transaction => {
      guardMcpTransaction(auth, transaction)
      const current = await captureWorldWorks(auth, transaction)
      if (current.revision !== review.revision) throw staleSelection()
    },
    recordAfter: async (selected, transaction) => {
      const project = await db.projects.get(projectId)
      if (project?.activeWorldId !== worldId || project.activeWorkId !== selected.id) {
        throw new ProjectCopyError('/source_359e0839c7bffb866da1d8bb', 'The native world work selection could not be verified.')
      }
      const receipts = transaction.table<WorldWorkSelectionReceiptV1, number>(db.worldWorkSelectionReceipts.name)
      const committedAt = Date.now()
      assertMcpAuthorization(auth)
      await receipts.where('expiresAt').belowOrEqual(committedAt).delete()
      await receipts.add({ operationId: operation.id, actorKey, projectId, workspaceUid, worldId, worldCode: review.worldCode,
        previousWorkId: workId, action: review.selection.kind, work: projectWork(selected), committedAt, expiresAt: operation.expiresAt })
      assertMcpAuthorization(auth)
    },
  })
  const result = await readMcpWorldWorkSelection(auth, operation.id, true)
  if (!result) throw new ProjectCopyError('/source_086b67354c9fa774064ec47e', 'The native world work selection receipt could not be verified.')
  return result
}
