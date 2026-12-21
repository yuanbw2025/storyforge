import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { publishChapterReconciliationReviewV1 } from '../../stores/chapter-reconciliation'
import { persistForeshadowCreationV1, publishForeshadowCreationV1 } from '../../stores/foreshadow'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { chapterReconciliationForeshadowDraftV1, isPlanReconciliationCurrent, isPlanReconciliationReviewCurrent,
  loadChapterPlanSnapshot, saveChapterPlanReconciliationReview } from '../ai/chapter-memory/plan-reconciliation'
import { getChapterDerivedMemoryStatus } from '../ai/chapter-memory/text-normalization'
import { db } from '../db/schema'
import type { ChapterPlanReconciliation, Foreshadow } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { mcpChapterEditorPath } from './chapters'
import { chapterFor } from './prose'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_work_memory_read']
type Review = McpToolArguments['storyforge_work_memory_review']
type ForeshadowRequest = McpToolArguments['storyforge_work_memory_foreshadow']
type Selection = Omit<Review['selections'][number], 'action'> & { action: Review['selections'][number]['action'] | 'foreshadow' }
export type ChapterMemoryConsent = { title: string; hasSummary: boolean; hasHandoff: boolean; hasReconciliation: boolean;
  outlineSummary?: string; selections?: Array<Selection & { text: string }>; existingForeshadow?: boolean }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_48db07c45943edc3ae5efab2', 'The chapter memory or native reconciliation changed. Read the current revision.'))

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
    path: mcpChapterEditorPath(owner, outline.id) }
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

export async function previewMcpChapterReconciliation(owner: Owner, args: Omit<Review, 'selections'> & { selections: Selection[] }) {
  const current = await previewMcpChapterMemory(owner, args)
  const report = current.artifact.planReconciliation
  if (!current.summary.reviewCurrent || !report) throw changed()
  const previous = flattenActions(report.actions)
  const entries = new Map(previous)
  const selected = new Set<string>()
  const selections = args.selections.map(selection => {
    const key = `${selection.section}:${selection.index}`
    const item = report[selection.section]?.[selection.index]
    if (selected.has(key) || !item) throw new McpActionError('invalid_input', new ProjectCopyText('/source_f03e6d4db3322dcc8cde30dc', 'Each selected row must occur once in the native chapter reconciliation.'))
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
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_5304a2d025d422b277fe3d6a'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const saved = await saveChapterPlanReconciliationReview({ scope: owner.scope, expected: current.report,
    outline: current.outline, actions: current.actions, authority: {
      assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
      record: async ({ chapter, outline, outlineChanged }, transaction) => {
        const report = chapter.planReconciliation
        if (!report || canonicalStringify(report.actions) !== canonicalStringify(current.actions)) throw new ProjectCopyError('/source_6054b18b853b848e4a5c10a1', 'The native reconciliation write could not be verified.')
        const reviewedReportHash = await Dexie.waitFor(hashCanonicalValue(report))
        const postStateHash = await Dexie.waitFor(hashCanonicalValue({ reviewedReportHash, outline: outline.summary }))
        await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash,
          changedRecords: outlineChanged ? 2 : 1, changeCount: args.selections.length, chapterReconciliationReview: { chapterId: args.chapterId,
            outlineNodeId: outline.id!, outlineChanged, reviewStatus: report.reviewStatus, reviewedReportHash } }, transaction)
      },
    } })
  const result = await recoverMcpChapterReconciliation(await readAuthorizedWorkspace(auth), operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_9ae684158fb34d475bac7971', 'The original native reconciliation receipt could not be verified.')
  publishChapterReconciliationReviewV1(owner.scope, saved)
  return result
}

async function matchingReconciliationForeshadow(owner: Owner, draft: ReturnType<typeof chapterReconciliationForeshadowDraftV1>) {
  const rows = await readOwnedRows<Foreshadow>(owner.scope, 'foreshadows', { owner: 'work' })
  const matches = rows.filter(row => row.plantChapterId === draft.plantChapterId && row.notes === draft.notes && row.description === draft.description)
  if (matches.length > 1 || (matches.length === 1 && matches[0].id == null)) throw changed()
  return matches[0] ? { ...matches[0], id: matches[0].id! } : undefined
}

export async function previewMcpChapterReconciliationForeshadow(owner: Owner, args: ForeshadowRequest) {
  const current = await previewMcpChapterReconciliation(owner, { ...args, selections: [{ section: args.section, index: args.index, action: 'foreshadow' }] })
  const item = current.report[args.section]![args.index]
  const draft = chapterReconciliationForeshadowDraftV1(owner.scope.projectId, args.chapterId, { ...args, text: item.text })
  const existing = await matchingReconciliationForeshadow(owner, draft)
  if (current.unchanged && !existing) throw changed()
  const approvalHash = await hashCanonicalValue({ revision: current.summary.expectedRevision, existing, draft })
  return { ...current, draft, existing, approvalHash, review: { ...current.review, existingForeshadow: Boolean(existing) } }
}

export async function saveMcpChapterReconciliationForeshadow(owner: Owner, auth: McpAuthorization, args: ForeshadowRequest, operationId: string, approvalHash?: string) {
  const current = await previewMcpChapterReconciliationForeshadow(owner, args)
  if (current.approvalHash !== approvalHash) throw changed()
  if (current.unchanged && current.existing) return { ...current.summary, changed: false, foreshadowId: current.existing.id }
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_aa1b9ce184974c112a55bbfe'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  let committedRow: (Foreshadow & { id: number }) | undefined
  const saved = await saveChapterPlanReconciliationReview({ scope: owner.scope, expected: current.report,
    outline: current.outline, actions: current.actions, authority: { tables: [db.foreshadows], assertCommitAuthority,
      record: async ({ chapter, outline, outlineChanged }, transaction) => {
        const existing = await Dexie.Promise.resolve(matchingReconciliationForeshadow(owner, current.draft))
        if (canonicalStringify(existing ?? null) !== canonicalStringify(current.existing ?? null)) throw changed()
        const row = existing ?? await Dexie.Promise.resolve(persistForeshadowCreationV1(owner.scope, current.draft, transaction))
        const report = chapter.planReconciliation
        const recorded = report?.actions?.[`${args.section}:foreshadow`]
        if (!report || recorded?.action !== 'foreshadow' || !recorded.indices.includes(args.index)) throw new ProjectCopyError('/source_5a9e4372717b297d648dd2c7', 'The original reconciliation decision did not persist.')
        const reviewedReportHash = await Dexie.waitFor(hashCanonicalValue(report))
        const postStateHash = await Dexie.waitFor(hashCanonicalValue({ reviewedReportHash, outline: outline.summary, row }))
        await Dexie.Promise.resolve(writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash,
          changedRecords: (existing ? 1 : 2) + Number(outlineChanged), changeCount: 1,
          chapterReconciliationReview: { chapterId: args.chapterId, outlineNodeId: outline.id!, outlineChanged, reviewStatus: report.reviewStatus,
            reviewedReportHash, foreshadowId: row.id, foreshadowCreated: !existing },
        }, transaction))
        committedRow = row
      },
    },
  })
  const result = await recoverMcpChapterReconciliation(await readAuthorizedWorkspace(auth), operationId)
  if (!committedRow || !result || result.snapshotId !== snapshotId || result.foreshadowId !== committedRow.id) throw new ProjectCopyError('/source_bb52a96d7ad24ef8c086c0e0', 'The original reconciliation foreshadowing receipt could not be verified.')
  publishForeshadowCreationV1(owner.scope, committedRow)
  publishChapterReconciliationReviewV1(owner.scope, saved)
  return result
}
