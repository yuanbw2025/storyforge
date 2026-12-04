import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import {
  finalizeTextOpenWorldCreatorQualityV1,
  recordTextOpenWorldCreatorIssueV1,
  waiveTextOpenWorldCreatorAdvisoryIssueV1,
} from '../open-world/creator-quality'
import {
  TEXT_OPEN_WORLD_CREATOR_ISSUE_GATE_PREFIX_V1,
  TEXT_OPEN_WORLD_CREATOR_ISSUE_WAIVER_GATE_PREFIX_V1,
  TEXT_OPEN_WORLD_CREATOR_RELEASE_QUALITY_GATE_ID_V1,
  type TextOpenWorldCreatorHumanQualityChecksV1,
} from '../open-world/creator-quality-contract'
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import { verifyProductQualityGateReceiptRecordV1 } from '../product-production/quality-receipts'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { requireOwnedCreatorBuild } from './open-world-creator-build'
import { creatorQualityChecksComplete, type McpCreatorQualityChecks } from './open-world-creator-quality-checks'
import { readMcpOpenWorldCreatorQuality } from './open-world-creator-release'

type Owner = WorkspaceOwnershipResolution
type Input = McpToolArguments['storyforge_open_world_creator_quality_change']

export type McpCreatorQualityReview = Input['change'] & { reviewedIssue?: string; sessionTitle?: string }

const changed = () => new McpActionError('conflict', 'Review the current Creator quality evidence before recording this decision.')

export async function checkMcpCreatorQualityChange(owner: Owner, input: Input, signal: AbortSignal) {
  const { workspace, summary } = await readMcpOpenWorldCreatorQuality(owner, input, signal)
  const { change } = input
  const session = change.kind === 'report-issue' && change.sessionId !== undefined
    ? workspace.grayboxCandidates.find(candidate => candidate.sessionId === change.sessionId) : undefined
  if (change.kind === 'report-issue' && change.sessionId !== undefined && !session) throw changed()
  const issue = change.kind === 'waive-advisory' ? workspace.issues.find(item => item.receipt.receiptHash === change.issueReceiptHash) : undefined
  if (change.kind === 'waive-advisory' && issue?.receipt.evidence.severity !== 'advisory') throw changed()
  if (change.kind === 'finalize') {
    const reasons = new Map(change.semanticWaivers.map(waiver => [waiver.findingKey, waiver.reason]))
    if (!workspace.hardGatesPassed || reasons.size !== change.semanticWaivers.length || reasons.size !== workspace.modelFindings.length
      || workspace.modelFindings.some(finding => !reasons.has(finding.findingKey))) throw changed()
  }
  const review: McpCreatorQualityReview = { ...change, ...(session && { sessionTitle: session.title }), ...(issue && { reviewedIssue: issue.receipt.evidence.summary }) }
  return { summary, review, expectedRuntimeWitness: session?.witness }
}

async function receiptSnapshot(buildId: number) {
  const rows = await db.productQualityGateReceipts.where('buildId').equals(buildId).sortBy('id')
  return canonicalProductProductionJsonV2(rows)
}

function summarizeReceipt(input: { productionId: number; buildId: number }, receipt: { gateId: string; receiptHash: string; status: string }) {
  return { productionId: input.productionId, buildId: input.buildId,
    gateId: receipt.gateId, receiptHash: receipt.receiptHash, status: receipt.status }
}

export async function recoverMcpCreatorQualityChange(owner: Owner, productionId: number, buildId: number, operationId: string) {
  const build = await requireOwnedCreatorBuild(owner, { productionId, buildId })
  const receipts = await db.productQualityGateReceipts.where('buildId').equals(buildId).filter(row => row.authorOperationId === operationId).toArray()
  if (receipts.length !== 1) return undefined
  const row = receipts[0]!
  if (!await assertRecordInScope(owner.scope, 'productQualityGateReceipts', row, { owner: 'work' })
    || !(row.gateId.startsWith(TEXT_OPEN_WORLD_CREATOR_ISSUE_GATE_PREFIX_V1) || row.gateId.startsWith(TEXT_OPEN_WORLD_CREATOR_ISSUE_WAIVER_GATE_PREFIX_V1)
      || row.gateId === TEXT_OPEN_WORLD_CREATOR_RELEASE_QUALITY_GATE_ID_V1)) return undefined
  const receipt = await verifyProductQualityGateReceiptRecordV1(row)
  if (!receipt.inputHashes.includes(build.packageHash)) return undefined
  return summarizeReceipt({ productionId, buildId }, receipt)
}

export async function applyMcpCreatorQualityChange(owner: Owner, auth: McpAuthorization, input: Input, operationId: string, checks: McpCreatorQualityChecks) {
  const { change } = input
  if (!creatorQualityChecksComplete(change.kind, checks)) throw mcpUnavailable()
  await requireOwnedCreatorBuild(owner, input)
  const snapshot = await receiptSnapshot(input.buildId)
  const { expectedRuntimeWitness } = await checkMcpCreatorQualityChange(owner, input, auth.signal)
  let commitChecked = false
  const commit = {
    operationId,
    assertMayCommit: async () => {
      await assertWorkspaceCommitAuthority(auth)
      if (!commitChecked && await receiptSnapshot(input.buildId) !== snapshot) throw changed()
      commitChecked = true
    },
  }
  const scope = { scope: owner.scope, productionId: input.productionId, buildId: input.buildId }
  switch (change.kind) {
    case 'report-issue': {
      const result = await recordTextOpenWorldCreatorIssueV1({ ...scope, ...change, expectedRuntimeWitness, sourceTextExcluded: true }, commit)
      return summarizeReceipt(scope, result.receipt)
    }
    case 'waive-advisory': {
      const receipt = await waiveTextOpenWorldCreatorAdvisoryIssueV1({ ...scope, issueReceiptHash: change.issueReceiptHash,
        reason: change.reason, confirmation: 'author-accepts-advisory-risk' }, commit)
      return summarizeReceipt(scope, receipt)
    }
    case 'finalize': {
      const humanChecks: TextOpenWorldCreatorHumanQualityChecksV1 = {
        narrativeAndGuidanceReviewed: true, regionalAndQuestVarietyReviewed: true, dialogueAndKnowledgeReviewed: true,
        mediaAndAccessibilityReviewed: true, issueListComplete: true,
      }
      const workspace = await finalizeTextOpenWorldCreatorQualityV1({ ...scope,
        semanticWaivers: change.semanticWaivers, authorNote: change.authorNote, humanChecks }, commit)
      if (!workspace.releaseQualityReceipt) throw changed()
      return summarizeReceipt(scope, workspace.releaseQualityReceipt)
    }
  }
}
