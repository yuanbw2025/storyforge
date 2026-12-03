import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { executeImpactAuthorReviewV1, readBoundImpactAuthorReviewV1, readChapterImpactPlanV1, readCompletedImpactAuthorDecisionV1,
  type FrozenImpactAuthorReviewV1, type ImpactReviewDecisionV1 } from '../agent/run/impact-review-durable'
import { hashCanonicalValue } from '../agent/run/hash'
import type { ImpactRemediationItemV1 } from '../consistency/impact-remediation-plan'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { resolveCanonicalOutlineAncestry } from '../outline/canonical-outline-walk'
import type { OutlineNode } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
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
}

const changed = () => new McpActionError('conflict', 'The native chapter impact plan or author reviews changed. Read their current revision.')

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
  if (!item) throw new McpActionError('invalid_input', 'Select an author review item from the original impact plan.')
  const previous = state.reviews.find(candidate => candidate.output.itemId === args.itemId)
  const reused = previous?.output.decision === args.decision ? previous
    : await readCompletedImpactAuthorDecisionV1(owner.scope, state.plan, item.id, args.decision)
  if (reused && reused.output.note !== args.note)
    throw new McpActionError('conflict', 'StoryForge already recorded that decision with a different author note.')
  if (reused && previous?.runId !== reused.runId)
    throw new McpActionError('conflict', 'That review is historical. Read the current native review before submitting another decision.')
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
