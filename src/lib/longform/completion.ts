import type { LangCode } from '../../i18n/catalog'
import { getLang } from '../../i18n'
import { projectCopyTranslator, prepareProjectCopyLocale } from '../../i18n/project-copy'
import { ProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Table, type Transaction } from 'dexie'
import { readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { recordLongformWorkCompletionV1 } from '../workspace/works'
import { db } from '../db/schema'
import { downloadJSON, exportProjectJSON } from '../export/json-export'
import type { Chapter, OutlineNode, Work, WorkspaceScope } from '../types'
import { walkOutlineChaptersInCanonicalOrder } from '../outline/canonical-outline-walk'
import { buildBestChapterByOutlineMap } from '../chapters/selectors'
import { countWords, htmlToPlainText } from '../utils/html'
import { hashCanonicalValue } from '../agent/run/hash'
import { readAgentRunV1 } from '../agent/run/event-store'

/** Deterministic coverage evidence, separate from the author's literary acceptance. */
export async function readLongformCompletionV1(scope: WorkspaceScope) {
  const [work, nodes, chapters, runs] = await Promise.all([
    db.works.get(scope.workId),
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
    readOwnedRows<{ id?: number; status: string }>(scope, 'agentRuns', { owner: 'work' }),
  ])
  if (!work || work.projectId !== scope.projectId || work.worldId !== scope.worldId) throw new SfProjectCopyError("/source_d11fc18d1e4b490fd333f020", '作品归属已变化。')
  const canonical = walkOutlineChaptersInCanonicalOrder(nodes)
  const chapterByOutline = buildBestChapterByOutlineMap(chapters)
  const missing = canonical.chapters.filter(row => !htmlToPlainText(chapterByOutline.get(row.outlineNode.id!)?.content ?? '').trim()).map(row => row.outlineNode.title)
  let unfinishedRuns = 0
  for (const run of runs) {
    if (run.status === 'cancelled' && run.id != null) {
      try { await readAgentRunV1(scope, run.id) }
      catch { unfinishedRuns++ }
      continue
    }
    if (!['running', 'awaiting_confirmation', 'paused', 'recovery_required'].includes(run.status)) continue
    if (['paused', 'running'].includes(run.status) && run.id != null) {
      try {
        const snapshot = await readAgentRunV1(scope, run.id)
        const steps = Object.values(snapshot.projection.steps)
        // Older rejections leave an active ledger. Declining a candidate (or
        // optional post-adoption authorization) must not require accepting it
        // to finish a manuscript. Any unresolved candidate/error still blocks.
        if (steps.some(step => step.confirmation === 'reject') && steps.every(step => (
          step.status === 'scheduled' || step.status === 'succeeded'
          || (step.status === 'failed' && step.confirmation === 'reject')
        ))) continue
      } catch {
        // Unverifiable evidence remains unresolved, never silently complete.
      }
    }
    unfinishedRuns++
  }
  const words = canonical.chapters.reduce((sum, row) => sum + countWords(htmlToPlainText(chapterByOutline.get(row.outlineNode.id!)?.content ?? '')), 0)
  const notices = [
    ...(!canonical.chapters.length ? [new ProjectCopyText('/source_d86ce82baf758fbf21d44d9d', '还没有正式章纲。')] : []),
    ...missing.map(title => new ProjectCopyText('/source_5fbbd306d4c33e81e59585ad', `《${title}》还没有正文。`, { p0: title })),
    ...canonical.anomalies.map(row => new ProjectCopyText('/source_7cd533a98a1adb6fa5dab832', `大纲结构需要检查：${row.detail}`, { p0: row.detail })),
    ...(unfinishedRuns ? [new ProjectCopyText('/source_2be44a4cd6847bf7a644fcba', `还有 ${unfinishedRuns} 个创作或章后运行等待处理。`, { p0: unfinishedRuns })] : []),
  ]
  const problems = notices.map(notice => notice.original)
  const contentHash = await Dexie.waitFor(hashCanonicalValue({ work, nodes, chapters }))
  return { work, chapterCount: canonical.chapters.length, words, missing, unfinishedRuns, problems, notices, contentHash, ready: problems.length === 0 }
}

export class LongformCompletionConflict extends SfProjectCopyError {}

function assertReviewedCompletion(report: Awaited<ReturnType<typeof readLongformCompletionV1>>, expectedContentHash: string) {
  if (!report.ready || report.contentHash !== expectedContentHash) {
    throw new LongformCompletionConflict('/source_98e5354ff94b7fbac232fa2a', '作品或运行状态已变化，请重新检查并确认。')
  }
}

interface CompletionEvidence {
  tables: Table[]
  record(work: Work, transaction: Transaction): Promise<void>
}

type CompletionAuthority = (transaction?: Transaction) => Promise<void>

export async function commitLongformCompletionV1(scope: WorkspaceScope, expectedContentHash: string,
  options?: { authorize?: CompletionAuthority; evidence?: CompletionEvidence }): Promise<void> {
  await db.transaction('rw', scopeTransactionTables(db.outlineNodes, db.chapters, db.agentRuns, db.agentRunEvents,
    ...(options?.evidence?.tables ?? [])), async transaction => {
    await options?.authorize?.(transaction)
    const report = await readLongformCompletionV1(scope)
    assertReviewedCompletion(report, expectedContentHash)
    await recordLongformWorkCompletionV1(scope)
    if (options?.evidence) {
      const completed = await db.works.get(scope.workId)
      if (completed?.status !== 'completed') throw new SfProjectCopyError('/source_c404ada9f98c7f12dbfcbd86', '未能核对作品完稿记录。')
      await options.evidence.record(completed, transaction)
    }
  })
}

export async function downloadAndCommitLongformCompletionV1(scope: WorkspaceScope, expectedContentHash: string,
  options?: { locale?: LangCode; authorize?: CompletionAuthority; prepareEvidence?(blob: Blob, filename: string): Promise<CompletionEvidence> }) {
  const locale = options?.locale ?? getLang()
  await prepareProjectCopyLocale(locale)
  const report = await readLongformCompletionV1(scope)
  assertReviewedCompletion(report, expectedContentHash)
  const backup = await exportProjectJSON(scope.projectId)
  const activeWork = backup.works.find(work => work._exportId === backup.ownership.workExportId)
  if (activeWork?.code !== report.work.code) throw new LongformCompletionConflict('/source_1f235ac283563dd649b76bd6', '完稿备份的作品归属已变化。')
  let evidence: CompletionEvidence | undefined
  const filename = projectCopyTranslator(locale).text('/source_5c253d8972a60bf244ed4107', { p0: report.work.title })
  await downloadJSON(backup, filename, async blob => {
    evidence = await options?.prepareEvidence?.(blob, filename)
    await options?.authorize?.()
  })
  await commitLongformCompletionV1(scope, expectedContentHash, { authorize: options?.authorize, evidence })
}
