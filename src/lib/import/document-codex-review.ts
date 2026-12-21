import { getLang } from '../../i18n'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie, { type Table, type Transaction } from 'dexie'
import {
  ImportSessionAuthorityError, ImportSessionUnavailableError, readImportSessionAuthorityInTransactionV1,
  verifyImportProjectTargetGroupV1,
} from '../../stores/import-session'
import { db } from '../db/schema'
import type { CodexEntry, CodexImportCandidate, ImportSession, Project, WorldGroup } from '../types'
import { assertWorkContentRevisionRowInTransactionV1, scopeTransactionTables } from '../workspace/scope'
import { applyCodexImportCandidates } from './codex-classification'

type ReviewInput = { projectId: number; sessionId: number; expectedUpdatedAt: number; worldGroupId?: number }
type Review = Awaited<ReturnType<typeof readDocumentCodexReviewV1>>
type RecordedReview = {
  adoption: NonNullable<ImportSession['codexAdoption']>
  updatedAt: number
  written: CodexEntry[]
}

export function documentCodexReviewTablesV1(...extra: Table[]) {
  return scopeTransactionTables(db.importSessions, db.worldGroups, db.codexCategories, db.codexEntries, ...extra)
}

/** The document report can adopt only from the original confirmed session. */
export async function readDocumentCodexReviewV1(input: ReviewInput, transaction: Transaction, previous?: ImportSession) {
  const session = await Dexie.waitFor(readImportSessionAuthorityInTransactionV1(input.sessionId, input.projectId, previous))
  if (session.updatedAt !== input.expectedUpdatedAt) throw new ImportSessionAuthorityError(new ProjectCopyText('/source_296cbdd17d5cd7945b7988ab', '导入报告已更新，请重新打开词条审查。'))
  const candidates = session.merged?.codexCandidates
  if (!candidates?.length || session.codexAdoption || session.status !== 'done' || !session.chunks.length ||
    !session.chunks.every(chunk => chunk.status === 'done' && chunk.durableParse?.confirmation)) {
    throw new ImportSessionAuthorityError(new ProjectCopyText('/source_28402c7feca2dbd4a70611e7', '只有已完成逐块确认并等待审查的导入报告可以采纳词条。'))
  }
  const project = await transaction.table<Project, number>(db.projects.name).get(input.projectId)
  if (!project) throw new ImportSessionUnavailableError()
  const worldGroupId = session.importTarget === 'project'
    ? session.targetWorldGroupId ?? null : (project.enableMultiWorld ? input.worldGroupId ?? null : null)
  if (input.worldGroupId !== undefined && input.worldGroupId !== worldGroupId) {
    throw new ImportSessionAuthorityError(new ProjectCopyText('/source_4b9a40f0a783ff1b60618888', '目标世界组与已确认的导入目标不一致。'))
  }
  await Dexie.waitFor(verifyImportProjectTargetGroupV1(session.targetScope, worldGroupId))
  const worldGroup = worldGroupId === null ? undefined : await transaction.table<WorldGroup, number>(db.worldGroups.name).get(worldGroupId)
  return { session, candidates, worldGroupId, worldGroupName: worldGroup?.name }
}

/** The report and the actual World entries commit together, including any caller's native receipt. */
export async function applyDocumentCodexReviewV1(input: ReviewInput, candidates: readonly CodexImportCandidate[],
  approval?: {
    tables: Table[]
    assertCurrent(review: Review, transaction: Transaction): Promise<void>
    record(review: RecordedReview, transaction: Transaction): Promise<void>
  }) {
  if (!candidates.length) throw new ImportSessionAuthorityError(new ProjectCopyText('/source_3ffff4adaf75b835b7af2677', '请选择要采纳的词条候选。'))
  const planned = await db.transaction('r', documentCodexReviewTablesV1(),
    transaction => readDocumentCodexReviewV1(input, transaction))
  const { session, worldGroupId } = planned
  const result = await applyCodexImportCandidates({
    locale: getLang(),
    projectId: input.projectId, scope: session.targetScope, worldGroupId, candidates,
  }, {
    tables: documentCodexReviewTablesV1(...(approval?.tables ?? [])),
    async assertCurrent(transaction) {
      const live = await readDocumentCodexReviewV1(input, transaction, session)
      if (live.worldGroupId !== worldGroupId) throw new ImportSessionAuthorityError(new ProjectCopyText('/source_c9e7a7bf4034a3841ccaa944', '目标世界组已更新，请重新打开词条审查。'))
      if (approval) await Dexie.waitFor(approval.assertCurrent(live, transaction))
    },
    async record({ imported, updated, skipped }, writtenIds, transaction) {
      const sessions = transaction.table<ImportSession, number>(db.importSessions.name)
      const updatedAt = Math.max(Date.now(), session.updatedAt + 1)
      const codexAdoption = { adoptedAt: updatedAt, imported, updated, skipped }
      if (!await sessions.update(input.sessionId, { codexAdoption, updatedAt })) throw new ImportSessionUnavailableError()
      if (!approval) return
      const actual = await sessions.get(input.sessionId)
      if (!actual?.codexAdoption) throw new ProjectCopyError('/source_3552316354211d2f7ccef9f1', '已保存的词条采纳结果校验失败。')
      const entries = await transaction.table<CodexEntry, number>(db.codexEntries.name).bulkGet([...writtenIds])
      const written: CodexEntry[] = []
      for (const entry of entries) {
        if (!entry || (entry.worldGroupId ?? null) !== worldGroupId ||
          !await assertWorkContentRevisionRowInTransactionV1(transaction, session.targetScope, 'codexEntries', entry, { owner: 'world' })) {
          throw new ProjectCopyError('/source_3552316354211d2f7ccef9f1', '已保存的词条采纳结果校验失败。')
        }
        written.push(entry)
      }
      await approval.record({ adoption: actual.codexAdoption, updatedAt: actual.updatedAt, written }, transaction)
    },
  })
  return result
}
