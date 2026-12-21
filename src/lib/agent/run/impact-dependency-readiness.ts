import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import type { ImpactRemediationItemV1 } from '../../consistency/impact-remediation-plan'
import type { WorkspaceScope } from '../../types'
import { hashCanonicalValue } from './hash'
import {
  readCurrentImpactPostCorrectionReplanV1,
  type ImpactPostCorrectionReplanResultV1,
} from './impact-post-correction-replan-durable'
import { readImpactAuthorReviewsV1 } from './impact-review-durable'

export interface ImpactDependencyProofV1 {
  version: 1
  kind: 'impact-author-review-dependency'
  nodeId: string
  itemId: string
  reviewRunId: number
  reviewReceiptHash: string
  decision: 'acknowledged'
}

export interface ImpactTargetReadinessV1 {
  itemId: string
  ready: boolean
  proofs: ImpactDependencyProofV1[]
  blockers: string[]
  proofHash: string
}

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

function exactKeys(row: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(row)
  if (actual.length !== keys.length || actual.some(key => !keys.includes(key))) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_a6e54eb748fde1ce88ff6aa2", `${sfErrorP0}字段不在允许闭集。`, {p0: sfErrorP0}))(sfCopyParameter(label))
  }
}

export function assertImpactDependencyProofV1(value: unknown): asserts value is ImpactDependencyProofV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_c4dc4bad1a287bd30228bbaf", '影响目标依赖证明无效。')
  const row = value as Record<string, unknown>
  exactKeys(row, [
    'version', 'kind', 'nodeId', 'itemId', 'reviewRunId', 'reviewReceiptHash', 'decision',
  ], new SfProjectCopyText("/source_b09a52b1ec1b985ae09b4c47",'影响目标依赖证明 '))
  if (row.version !== 1 || row.kind !== 'impact-author-review-dependency'
    || typeof row.nodeId !== 'string' || typeof row.itemId !== 'string'
    || !Number.isInteger(row.reviewRunId) || (row.reviewRunId as number) < 1
    || !isHash(row.reviewReceiptHash) || row.decision !== 'acknowledged') {
    throw new SfProjectCopyError("/source_8009d3a3eaa585fc5058e3b6", '影响目标依赖证明不完整。')
  }
}

export async function assertExpectedImpactReplanCurrentV1(input: {
  scope: WorkspaceScope
  expectedReplan: ImpactPostCorrectionReplanResultV1
}): Promise<ImpactPostCorrectionReplanResultV1> {
  const { outputHash, ...body } = input.expectedReplan.output
  if (await hashCanonicalValue(body) !== outputHash) throw new SfProjectCopyError("/source_3cdf192ed3d149211b11e965", 'H57 重规划输出已损坏。')
  const current = await readCurrentImpactPostCorrectionReplanV1({
    scope: input.scope,
    chapterId: input.expectedReplan.output.sourceChapterId,
  })
  if (!current
    || current.snapshot.run.id !== input.expectedReplan.snapshot.run.id
    || current.receiptHash !== input.expectedReplan.receiptHash
    || current.output.outputHash !== input.expectedReplan.output.outputHash) {
    throw new SfProjectCopyError("/source_10931456576c03071125bca4", 'H57 重规划已过期，请先恢复当前影响计划。')
  }
  return current
}

export async function resolveImpactDependencyReadinessV1(input: {
  scope: WorkspaceScope
  replan: ImpactPostCorrectionReplanResultV1
  item: ImpactRemediationItemV1
}): Promise<ImpactTargetReadinessV1> {
  const reviews = await readImpactAuthorReviewsV1({
    scope: input.scope,
    plan: input.replan.output.plan,
  })
  const reviewByItem = new Map(reviews.map(review => [review.output.itemId, review]))
  const itemByNode = new Map(input.replan.output.plan.items.map(item => [item.nodeId, item]))
  const proofs: ImpactDependencyProofV1[] = []
  const blockers: string[] = []
  const targetReview = reviewByItem.get(input.item.id)
  if (targetReview?.output.decision === 'acknowledged') {
    blockers.push(getProjectCopy().text('/source_2c76664c86e6f5e69535af56', { p0: `${(input.item.id)}` }))
  } else if (targetReview?.output.decision === 'needs-manual-action') {
    blockers.push(getProjectCopy().text('/source_56262d17b2e1fe6df2de7e84', { p0: `${(input.item.id)}` }))
  }
  for (const nodeId of [...new Set(input.item.dependencyNodeIds)].sort()) {
    const dependency = itemByNode.get(nodeId)
    if (!dependency) {
      blockers.push(getProjectCopy().text('/source_578f9f63174e7b9f7443d30a', { p0: `${(nodeId)}` }))
      continue
    }
    if (dependency.mode !== 'author-confirmed') {
      blockers.push(getProjectCopy().text('/source_8b165c667da585c4a54525ef', { p0: `${(dependency.id)}` }))
      continue
    }
    const review = reviewByItem.get(dependency.id)
    if (!review) {
      blockers.push(getProjectCopy().text('/source_2d9c9d6ac46da49e7e2aa930', { p0: `${(dependency.id)}` }))
      continue
    }
    if (review.output.decision !== 'acknowledged') {
      blockers.push(getProjectCopy().text('/source_aed23fc0ff154ad5a0e8c10d', { p0: `${(dependency.id)}` }))
      continue
    }
    proofs.push({
      version: 1,
      kind: 'impact-author-review-dependency',
      nodeId,
      itemId: dependency.id,
      reviewRunId: review.runId,
      reviewReceiptHash: review.receiptHash,
      decision: 'acknowledged',
    })
  }
  return {
    itemId: input.item.id,
    ready: blockers.length === 0,
    proofs,
    blockers,
    proofHash: await hashCanonicalValue(proofs),
  }
}
