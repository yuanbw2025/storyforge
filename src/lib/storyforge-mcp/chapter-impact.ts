import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { executeImpactAuthorReviewV1, readBoundImpactAuthorReviewV1, readChapterImpactPlanV1, readCompletedImpactAuthorDecisionV1,
  type FrozenImpactAuthorReviewV1, type ImpactReviewDecisionV1 } from '../agent/run/impact-review-durable'
import { hashCanonicalValue } from '../agent/run/hash'
import { propagateChapterEditStale, readInvalidatedChapterEvidenceV1 } from '../consistency/impact-analysis'
import type { ImpactRemediationItemV1 } from '../consistency/impact-remediation-plan'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { resolveCanonicalOutlineAncestry } from '../outline/canonical-outline-walk'
import type { OutlineNode } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { chapterFor } from './prose'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_work_impact_read']
type Review = McpToolArguments['storyforge_work_impact_review']
export type ChapterImpactReview = {
  title: string
  count: number
  item?: ImpactRemediationItemV1
  decision?: ImpactReviewDecisionV1
  note?: string
  previousNote?: string
  invalidatedFacts?: { factId: number; subject: string; predicate: string; quote: string }[]
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_7babede0e1410e9d9c26e468', 'The native chapter impact plan or author reviews changed. Read their current revision.'))

export async function readMcpChapterImpact(owner: Owner, chapterId: number) {
  const chapter = await chapterFor(owner, chapterId)
  if (!chapter.outlineNodeId) throw mcpUnavailable()
  const nodes = await readOwnedRows<OutlineNode>(owner.scope, 'outlineNodes', { owner: 'work' })
  const byId = new Map(nodes.flatMap(node => node.id == null ? [] : [[node.id, node] as const]))
  const outline = byId.get(chapter.outlineNodeId)
  if (!outline || outline.type !== 'chapter') throw mcpUnavailable()
  const worldGroupId = owner.project.enableMultiWorld ? resolveCanonicalOutlineAncestry(chapter.outlineNodeId, byId).worldGroupId : null
  if (worldGroupId != null && !await assertRecordInScope(owner.scope, 'worldGroups', await db.worldGroups.get(worldGroupId), { owner: 'world' }))
    throw mcpUnavailable()
  const title = outline.title || chapter.title
  const native = await readChapterImpactPlanV1({ scope: owner.scope, chapterId })
  const { graph, plan, reviews } = native
  const expectedRevision = await hashCanonicalValue({ title, worldGroupId, planHash: plan.planHash, reviews })
  return { ...native, summary: { chapterId, title, worldGroupId, graphHash: graph.graphHash, planHash: plan.planHash, expectedRevision,
    counts: plan.counts, downstreamChapters: graph.downstreamChapterIds.length, staleFacts: graph.staleFactIds.length,
    verifiedAuthorReviews: reviews.length, path: `${workPath(owner, 'chapters-list')}&chapter=${chapter.outlineNodeId}` } }
}

export async function previewMcpChapterImpact(owner: Owner, args: Read) {
  const state = await readMcpChapterImpact(owner, args.chapterId)
  if (args.expectedRevision !== state.summary.expectedRevision) throw changed()
  const review: ChapterImpactReview = { title: state.summary.title, count: state.plan.counts.total }
  return { ...state, review }
}

export async function previewMcpImpactReview(owner: Owner, args: Review) {
  const state = await previewMcpChapterImpact(owner, args)
  const item = state.plan.items.find(candidate => candidate.id === args.itemId && candidate.mode === 'author-confirmed')
  if (!item) throw new McpActionError('invalid_input', new ProjectCopyText('/source_946c772229f96d7c5d6e8a5a', 'Select an author review item from the original impact plan.'))
  const previous = state.reviews.find(candidate => candidate.output.itemId === args.itemId)
  const reused = previous?.output.decision === args.decision ? previous
    : await readCompletedImpactAuthorDecisionV1(owner.scope, state.plan, item.id, args.decision)
  if (reused && reused.output.note !== args.note)
    throw new McpActionError('conflict', new ProjectCopyText('/source_1f38d64315e834a7b6f7962b', 'StoryForge already recorded that decision with a different author note.'))
  if (reused && previous?.runId !== reused.runId)
    throw new McpActionError('conflict', new ProjectCopyText('/source_e5534fd0706332a08b70793e', 'That review is historical. Read the current native review before submitting another decision.'))
  const binding: FrozenImpactAuthorReviewV1 = { chapterId: args.chapterId, planHash: state.plan.planHash, graphHash: state.graph.graphHash,
    sourceTextHash: state.graph.source.sourceTextHash, itemId: item.id, decision: args.decision, noteHash: await hashCanonicalValue(args.note) }
  const review: ChapterImpactReview = { ...state.review, item, decision: args.decision, note: args.note, previousNote: previous?.output.note }
  return { ...state, review, binding }
}

export async function recoverMcpImpactReview(owner: Owner, runId: number, binding: FrozenImpactAuthorReviewV1) {
  const record = await readBoundImpactAuthorReviewV1(owner.scope, runId, binding)
  if (!record) return undefined
  return { chapterId: binding.chapterId, planHash: record.output.planHash, itemId: record.output.itemId, decision: record.output.decision,
    runId: record.runId, receiptHash: record.receiptHash, noteHash: binding.noteHash }
}

export async function recordMcpImpactReview(owner: Owner, auth: McpAuthorization, args: Review, onRunPrepared: (runId: number) => Promise<void>) {
  const current = await previewMcpImpactReview(owner, args)
  const result = await executeImpactAuthorReviewV1({ scope: owner.scope, worldGroupId: current.summary.worldGroupId, plan: current.plan,
    itemId: args.itemId, decision: args.decision, note: args.note, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth), onRunPrepared })
  const proof = await recoverMcpImpactReview(await readAuthorizedWorkspace(auth), result.snapshot.run.id, current.binding)
  if (!proof) throw changed()
  return proof
}

function invalidationRevision(impact: Awaited<ReturnType<typeof readInvalidatedChapterEvidenceV1>>) {
  return Dexie.waitFor(hashCanonicalValue({ chapter: impact.chapter, facts: impact.facts }))
}

export async function getMcpImpactStalePreview(owner: Owner, chapterId: number) {
  await chapterFor(owner, chapterId)
  const impact = await readInvalidatedChapterEvidenceV1(owner.scope, chapterId)
  const { chapter, facts } = impact
  const expectedRevision = await invalidationRevision(impact)
  return { facts, summary: { chapterId, title: chapter.title, expectedRevision, affectedFactIds: facts.map(fact => fact.id),
    path: `${workPath(owner, 'chapters-list')}&chapter=${chapter.outlineNodeId}` } }
}

export async function previewMcpImpactStaleApply(owner: Owner, args: Read) {
  const current = await getMcpImpactStalePreview(owner, args.chapterId)
  if (current.summary.expectedRevision !== args.expectedRevision || current.facts.length === 0) throw changed()
  const review: ChapterImpactReview = { title: current.summary.title, count: current.facts.length, invalidatedFacts: current.facts.map(fact => ({
    factId: fact.id, subject: fact.subjectName, predicate: fact.predicate, quote: fact.sourceQuote!,
  })) }
  return { ...current, review }
}

export async function recoverMcpImpactStale(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const change = proof?.receipt.impactStaleChange
  return proof && change ? { ...change, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash } : undefined
}

export async function applyMcpImpactStale(owner: Owner, auth: McpAuthorization, args: Read, operationId: string) {
  await previewMcpImpactStaleApply(owner, args)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_44b23c9beaa4a1236598bf31'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await propagateChapterEditStale(owner.scope, args.chapterId, {
    assertCurrent: async impact => {
      await assertWorkspaceCommitAuthority(auth)
      if (await invalidationRevision(impact) !== args.expectedRevision) throw changed()
    },
    record: async affectedFactIds => {
      const facts = await db.temporalFacts.bulkGet(affectedFactIds)
      if (facts.some(fact => fact?.status !== 'stale')) throw new ProjectCopyError('/source_6fafaf57bdc009940903e0a7', 'The original facts could not be verified after marking them for review.')
      const postStateHash = await Dexie.waitFor(hashCanonicalValue(facts))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash, changedRecords: facts.length, changeCount: facts.length,
        impactStaleChange: { chapterId: args.chapterId, affectedFactIds } })
    },
  })
  const result = await recoverMcpImpactStale(await readAuthorizedWorkspace(auth), operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_9510f60a4e79b3c3f78096ba', 'The original fact invalidation receipt could not be verified.')
  return result
}
