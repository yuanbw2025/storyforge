import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { publishChapterReconciliationReviewV1 } from '../../stores/chapter-reconciliation'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { isPlanReconciliationCurrent, isPlanReconciliationReviewCurrent, loadChapterPlanSnapshot, saveChapterPlanReconciliationReview } from '../ai/chapter-memory/plan-reconciliation'
import { getChapterDerivedMemoryStatus } from '../ai/chapter-memory/text-normalization'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import type { ChapterPlanReconciliation } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { chapterFor } from './prose'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_work_memory_read']
type Review = McpToolArguments['storyforge_work_memory_review']
type Selection = Review['selections'][number]
export type ChapterMemoryConsent = { title: string; hasSummary: boolean; hasHandoff: boolean; hasReconciliation: boolean;
  outlineSummary?: string; selections?: Array<Selection & { text: string }> }

const changed = () => new McpActionError('conflict', 'The chapter memory or native reconciliation changed. Read the current revision.')

export async function readMcpChapterMemory(owner: Owner, chapterId: number) {
  const chapter = await chapterFor(owner, chapterId)
  const outline = await db.outlineNodes.get(chapter.outlineNodeId)
  if (!outline?.id || !await assertRecordInScope(owner.scope, 'outlineNodes', outline, { owner: 'work' })) throw mcpUnavailable()
  const [status, plan, reviewCurrent, downstreamCurrent] = await Promise.all([
    getChapterDerivedMemoryStatus(chapter), loadChapterPlanSnapshot(owner.scope.projectId, chapterId, owner.scope),
    isPlanReconciliationReviewCurrent(owner.scope.projectId, chapter, owner.scope), isPlanReconciliationCurrent(owner.scope.projectId, chapter, owner.scope),
  ])
  const artifact = { summary: chapter.summary ?? null, summarySourceTextHash: chapter.summarySourceTextHash ?? null,
    summaryTextNormalizationVersion: chapter.summaryTextNormalizationVersion ?? null, continuityHandoff: chapter.continuityHandoff ?? null,
    planReconciliation: chapter.planReconciliation ?? null }
  const title = outline.title || chapter.title
  const expectedRevision = await hashCanonicalValue({ chapterId, scope: owner.scope, source: status.currentSourceTextHash,
    title, outline: { id: outline.id, summary: outline.summary, updatedAt: outline.updatedAt }, plan: plan.planSourceHash, artifact })
  const summary = { chapterId, title, outlineNodeId: outline.id, expectedRevision, summaryState: status.summary, handoffState: status.handoff,
    reviewState: artifact.planReconciliation?.reviewStatus ?? 'missing', reviewCurrent, downstreamCurrent,
    path: `${workPath(owner, 'chapters-list')}&chapter=${outline.id}` }
  const review: ChapterMemoryConsent = { title, hasSummary: Boolean(artifact.summary), hasHandoff: Boolean(artifact.continuityHandoff),
    hasReconciliation: Boolean(artifact.planReconciliation) }
  return { artifact, outline, summary, review }
}

export async function previewMcpChapterMemory(owner: Owner, args: Read) {
  const current = await readMcpChapterMemory(owner, args.chapterId)
  if (args.expectedRevision !== current.summary.expectedRevision) throw changed()
  if (!current.review.hasSummary && !current.review.hasHandoff && !current.review.hasReconciliation) throw mcpUnavailable()
  return current
}

function flattenActions(actions: ChapterPlanReconciliation['actions']) {
  const entries = new Map<string, { section: string; index: number; action: string }>()
  for (const [key, { action, indices }] of Object.entries(actions ?? {})) {
    const section = key.slice(0, key.lastIndexOf(':'))
    for (const index of indices) entries.set(`${section}:${index}`, { section, index, action })
  }
  return entries
}

export async function previewMcpChapterReconciliation(owner: Owner, args: Review) {
  const current = await previewMcpChapterMemory(owner, args)
  const report = current.artifact.planReconciliation
  if (!current.summary.reviewCurrent || !report) throw changed()
  const previous = flattenActions(report.actions)
  const entries = new Map(previous)
  const selected = new Set<string>()
  const selections = args.selections.map(selection => {
    const key = `${selection.section}:${selection.index}`
    const item = report[selection.section]?.[selection.index]
    if (selected.has(key) || !item) throw new McpActionError('invalid_input', 'Each selected row must occur once in the native chapter reconciliation.')
    selected.add(key)
    entries.set(key, selection)
    return { ...selection, text: item.text }
  })
  const actions: NonNullable<ChapterPlanReconciliation['actions']> = {}
  for (const { section, index, action } of entries.values()) {
    const key = `${section}:${action}`
    ;(actions[key] ??= { action, indices: [] }).indices.push(index)
  }
  for (const entry of Object.values(actions)) entry.indices.sort((a, b) => a - b)
  const review: ChapterMemoryConsent = { ...current.review, outlineSummary: current.outline.summary, selections }
  const unchanged = Boolean(report.outlineSync) && args.selections.every(({ section, index, action }) => previous.get(`${section}:${index}`)?.action === action)
  return { ...current, report, actions, review, unchanged }
}

export async function recoverMcpChapterReconciliation(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const result = proof?.receipt.chapterReconciliationReview
  return proof && result ? { ...result, changed: true, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash } : undefined
}

export async function saveMcpChapterReconciliation(owner: Owner, auth: McpAuthorization, args: Review, operationId: string) {
  const current = await previewMcpChapterReconciliation(owner, args)
  if (current.unchanged) return { ...current.summary, changed: false }
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, '保存计划正文对账前', 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const saved = await saveChapterPlanReconciliationReview({ scope: owner.scope, expected: current.report,
    outline: current.outline, actions: current.actions, authority: {
      assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
      record: async ({ chapter, outline, outlineChanged }) => {
        const report = chapter.planReconciliation
        if (!report || canonicalStringify(report.actions) !== canonicalStringify(current.actions)) throw Error('The native reconciliation write could not be verified.')
        const reviewedReportHash = await Dexie.waitFor(hashCanonicalValue(report))
        const postStateHash = await Dexie.waitFor(hashCanonicalValue({ reviewedReportHash, outline: outline.summary }))
        await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash,
          changedRecords: outlineChanged ? 2 : 1, changeCount: args.selections.length, chapterReconciliationReview: { chapterId: args.chapterId,
            outlineNodeId: outline.id!, outlineChanged, reviewStatus: report.reviewStatus, reviewedReportHash } })
      },
    } })
  const result = await recoverMcpChapterReconciliation(await readAuthorizedWorkspace(auth), operationId)
  if (!result || result.snapshotId !== snapshotId) throw Error('The original native reconciliation receipt could not be verified.')
  publishChapterReconciliationReviewV1(owner.scope, saved)
  return result
}
