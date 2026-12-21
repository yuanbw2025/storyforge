import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import {
  finalizeTextOpenWorldCreatorQualityV1,
  portableTextOpenWorldCreatorIssueJsonV1,
  previewTextOpenWorldCreatorCalibrationV1,
  recordTextOpenWorldCreatorCalibrationV1,
  recordTextOpenWorldCreatorFullPlaytestV1,
  recordTextOpenWorldCreatorGrayboxV1,
  recordTextOpenWorldCreatorIssueV1,
  recordTextOpenWorldCreatorUpdateVerificationV1,
  waiveTextOpenWorldCreatorAdvisoryIssueV1,
} from '../open-world/creator-quality'
import { TEXT_OPEN_WORLD_CREATOR_CALIBRATION_CATEGORY_V1 } from '../open-world/creator-quality-calibration'
import {
  TEXT_OPEN_WORLD_CREATOR_CALIBRATION_GATE_ID_V1,
  TEXT_OPEN_WORLD_CREATOR_ISSUE_GATE_PREFIX_V1,
  TEXT_OPEN_WORLD_CREATOR_ISSUE_WAIVER_GATE_PREFIX_V1,
  TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_GATE_ID_V1,
  TEXT_OPEN_WORLD_CREATOR_GRAYBOX_GATE_ID_V1,
  TEXT_OPEN_WORLD_CREATOR_RELEASE_QUALITY_GATE_ID_V1,
  TEXT_OPEN_WORLD_CREATOR_UPDATE_VERIFICATION_GATE_ID_V1,
  type TextOpenWorldCreatorHumanQualityChecksV1,
} from '../open-world/creator-quality-contract'
import { captureTextOpenWorldCreatorBrowserEnvironment } from '../open-world/creator-quality-environment'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { verifyProductQualityGateReceiptRecordV1 } from '../product-production/quality-receipts'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { requireOwnedCreatorBuild } from './open-world-creator-build'
import { creatorQualityChecksComplete, type McpCreatorQualityChecks } from './open-world-creator-quality-checks'
import { readMcpOpenWorldCreatorQuality } from './open-world-creator-release'

type Owner = WorkspaceOwnershipResolution
type Input = McpToolArguments['storyforge_open_world_creator_quality_change']

export type McpCreatorQualityReview = Input['change'] & { reviewedIssue?: string; sessionTitle?: string;
  calibration?: Awaited<ReturnType<typeof previewTextOpenWorldCreatorCalibrationV1>>;
  update?: { sourceReleaseVersion: number | null; targetReleaseVersion: number | null; sourceSessionTitle: string; migratedSessionTitle?: string };
  reviewedRoutes?: Array<{ sessionId: number; title: string; endingKey: string | null; eventCount: number }> }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_b6f4ff840a7e0c8064d36b7e', 'Review the current Creator quality evidence before recording this decision.'))

export async function readMcpCreatorIssueExport(owner: Owner, input: McpToolArguments['storyforge_open_world_creator_issue_export'], signal: AbortSignal) {
  const { workspace, summary } = await readMcpOpenWorldCreatorQuality(owner, input, signal)
  const issue = workspace.issues.find(item => item.receipt.receiptHash === input.issueReceiptHash)
  if (!issue) throw mcpUnavailable()
  const evidence = issue.receipt.evidence
  const filename = `text-open-world-${evidence.issueKey}.json`
  const blob = new Blob([portableTextOpenWorldCreatorIssueJsonV1(issue)], { type: 'application/json;charset=utf-8' })
  return { blob, filename, label: evidence.summary, buildNumber: summary.buildNumber, issueReceiptHash: issue.receipt.receiptHash,
    waiverReceiptHash: issue.waiver?.receiptHash ?? null, contentHash: await hashMcpFile(blob, signal) }
}

export async function readMcpCreatorCalibrationPreview(owner: Owner, input: { productionId: number; buildId: number }) {
  await requireOwnedCreatorBuild(owner, input)
  const preview = await previewTextOpenWorldCreatorCalibrationV1({ scope: owner.scope,
    productionId: input.productionId, buildId: input.buildId }).catch(() => { throw changed() })
  return { ...preview, snapshotHash: await hashProductProductionValueV2(preview) }
}

export async function checkMcpCreatorQualityChange(owner: Owner, input: Input, signal: AbortSignal) {
  await requireOwnedCreatorBuild(owner, input)
  const { change } = input
  if (change.kind === 'calibrate') {
    const summary = await readMcpCreatorCalibrationPreview(owner, input)
    if (input.snapshotHash !== summary.snapshotHash || (change.reuseReceiptHash !== undefined
      ? summary.latest?.version !== 1 || change.reuseReceiptHash !== summary.latest.receiptHash : !summary.ready)) throw changed()
    const review: McpCreatorQualityReview = { ...change, calibration: summary }
    return { summary, review, expectedRuntimeWitness: undefined, expectedRouteWitnesses: undefined }
  }
  const { workspace, summary } = await readMcpOpenWorldCreatorQuality(owner, input, signal)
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
  const routeIds = change.kind === 'graybox' ? change.sessionIds : change.kind === 'full-playtest' ? change.routes.map(route => route.sessionId) : undefined
  const selected = routeIds ? workspace.grayboxCandidates.filter(candidate => routeIds.includes(candidate.sessionId)) : undefined
  if (routeIds && selected?.length !== routeIds.length) throw changed()
  let update: McpCreatorQualityReview['update']
  if (change.kind === 'verify-update') {
    const readiness = workspace.updateVerificationReadiness
    const source = readiness.sourceSessionCandidates.find(item => item.sessionId === change.sourceSessionId)
    const save = change.save
    const migrated = save.mode === 'explicit-migration-child' ? readiness.migratedSessionCandidates
      .find(item => item.sessionId === save.migratedSessionId && item.parentSessionId === change.sourceSessionId) : undefined
    if (workspace.updateVerificationReceipt || !readiness.ready || !source || (save.mode === 'explicit-migration-child' && !migrated)) throw changed()
    update = { sourceReleaseVersion: readiness.sourceReleaseVersion, targetReleaseVersion: readiness.targetReleaseVersion,
      sourceSessionTitle: source.title, ...(migrated && { migratedSessionTitle: migrated.title }) }
  }
  const review: McpCreatorQualityReview = { ...change, ...(session && { sessionTitle: session.title }),
    ...(issue && { reviewedIssue: issue.receipt.evidence.summary }), ...(update && { update }), ...(selected && { reviewedRoutes:
      selected.map(({ sessionId, title, endingKey, eventCount }) => ({ sessionId, title, endingKey, eventCount })),
    }) }
  const expectedRouteWitnesses = selected?.map(({ sessionId, witness }) => ({ sessionId,
    eventStreamHash: witness.eventStreamHash, currentStateHash: witness.currentStateHash }))
  return { summary, review, expectedRuntimeWitness: session?.witness, expectedRouteWitnesses }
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
      || [TEXT_OPEN_WORLD_CREATOR_RELEASE_QUALITY_GATE_ID_V1, TEXT_OPEN_WORLD_CREATOR_GRAYBOX_GATE_ID_V1,
        TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_GATE_ID_V1, TEXT_OPEN_WORLD_CREATOR_CALIBRATION_GATE_ID_V1,
        TEXT_OPEN_WORLD_CREATOR_UPDATE_VERIFICATION_GATE_ID_V1].includes(row.gateId))) return undefined
  const receipt = await verifyProductQualityGateReceiptRecordV1(row)
  if (!receipt.inputHashes.includes(build.packageHash)) return undefined
  return summarizeReceipt({ productionId, buildId }, receipt)
}

export async function applyMcpCreatorQualityChange(owner: Owner, auth: McpAuthorization, input: Input, operationId: string, checks: McpCreatorQualityChecks,
  model?: Awaited<ReturnType<typeof captureMcpModel>>) {
  const { change } = input
  if (!creatorQualityChecksComplete(change.kind, checks)) throw mcpUnavailable()
  await requireOwnedCreatorBuild(owner, input)
  const snapshot = await receiptSnapshot(input.buildId)
  const { expectedRuntimeWitness, expectedRouteWitnesses } = await checkMcpCreatorQualityChange(owner, input, auth.signal)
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
    case 'calibrate': {
      const receipt = await recordTextOpenWorldCreatorCalibrationV1({ ...scope, reuseReceiptHash: change.reuseReceiptHash, signal: auth.signal }, {
        commit,
        assertMayUseReviewConfig: async config => {
          await readAuthorizedWorkspace(auth)
          if (model?.category !== TEXT_OPEN_WORLD_CREATOR_CALIBRATION_CATEGORY_V1 || model.projectId !== owner.scope.projectId
            || model.hash !== await hashMcpModelConfig(config) || await receiptSnapshot(input.buildId) !== snapshot) throw changed()
          await assertMcpModelUnchanged(model)
        },
      })
      return summarizeReceipt(scope, receipt)
    }
    case 'graybox': {
      const receipt = await recordTextOpenWorldCreatorGrayboxV1({ ...scope, sessionIds: change.sessionIds, authorNote: change.authorNote,
        expectedRouteWitnesses, environment: captureTextOpenWorldCreatorBrowserEnvironment(), humanChecks: {
          refreshedAndRecovered: true, guidanceWasUnderstandable: true, narrativeExperienceReviewed: true,
          mediaAndFallbacksReviewed: true, allObservedProblemsReported: true,
        } }, commit)
      return summarizeReceipt(scope, receipt)
    }
    case 'full-playtest': {
      const receipt = await recordTextOpenWorldCreatorFullPlaytestV1({ ...scope, routes: change.routes, authorNote: change.authorNote,
        expectedRouteWitnesses, environment: captureTextOpenWorldCreatorBrowserEnvironment(), assessments: change.assessments,
        costObservation: change.costObservation, humanChecks: { personallyPlayedAllRoutes: true, noAutomationOrModelProxy: true,
          freeInputActuallyTested: true, allObservedProblemsReported: true,
        } }, commit)
      return summarizeReceipt(scope, receipt)
    }
    case 'verify-update': {
      const migrated = change.save.mode === 'explicit-migration-child' ? change.save : null
      const receipt = await recordTextOpenWorldCreatorUpdateVerificationV1({ ...scope, sourceSessionId: change.sourceSessionId,
        saveMode: change.save.mode, migratedSessionId: migrated?.migratedSessionId,
        expectedSaveStateHashes: { source: change.sourceStateHash, migrated: migrated?.migratedStateHash ?? null },
        issueResolutions: change.issueResolutions, lowScoreResolutions: change.lowScoreResolutions, authorNote: change.authorNote,
        humanChecks: { repairedBehaviorRetested: true, oldVersionStillAvailable: true, savePolicyActuallyVerified: true, noAutomationOrModelProxy: true },
      }, commit)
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
