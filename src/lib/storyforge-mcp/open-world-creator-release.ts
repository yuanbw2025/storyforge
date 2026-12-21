import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readTextOpenWorldCreatorQualityWorkspaceV1 } from '../open-world/creator-quality'
import {
  prepareTextOpenWorldCreatorReleaseV1,
  publishTextOpenWorldCreatorReleaseV1,
  type TextOpenWorldCreatorPublicationAcknowledgementV1,
} from '../open-world/creator-release'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, McpActionError, type McpAuthorization } from './authorization'
import { creatorReviewConflict, requireOwnedCreatorBuild, requireReadableCreatorBuild } from './open-world-creator-build'
import { recoverMcpProductPublication } from './production'

type Owner = WorkspaceOwnershipResolution
type Build = McpToolArguments['storyforge_open_world_creator_quality']
type Publish = McpToolArguments['storyforge_open_world_creator_publish']

export async function readMcpOpenWorldCreatorQuality(owner: Owner, input: Build & { snapshotHash?: string }, signal: AbortSignal) {
  await requireReadableCreatorBuild(owner, input)
  const workspace = await readTextOpenWorldCreatorQualityWorkspaceV1({ scope: owner.scope,
    productionId: input.productionId, expectedBuildId: input.buildId })
    .catch(() => creatorReviewConflict(owner, input,
      new McpActionError('conflict', new ProjectCopyText('/source_0d3bcba9dd3eb44d6a582627', 'The current Creator Build has no verified assembly for quality review.'))))
  const blob = new Blob([JSON.stringify(workspace)], { type: 'application/json' })
  const snapshotHash = await hashMcpFile(blob, signal)
  if (input.snapshotHash !== undefined && input.snapshotHash !== snapshotHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_780cff95241308a587b179d4', 'Read the current Creator quality snapshot before disclosing it.'))
  }
  const summary = {
    productionId: input.productionId, buildId: input.buildId, snapshotHash,
    buildNumber: workspace.build.buildNumber, buildStatus: workspace.buildStatus,
    governanceSnapshotHash: workspace.governanceSnapshotHash, hardGatesPassed: workspace.hardGatesPassed,
    gateBlockerCount: workspace.blockers.length, modelFindingCount: workspace.modelFindings.length, issueCount: workspace.issues.length,
    grayboxCandidateCount: workspace.grayboxCandidates.length, calibrationReceiptHash: workspace.calibrationReceipt?.receiptHash ?? null,
    calibration: { ready: workspace.calibrationReadiness.ready, grader: workspace.calibrationReadiness.grader,
      generator: workspace.calibrationReadiness.generator },
    grayboxReceiptHash: workspace.grayboxReceipt?.receiptHash ?? null, fullPlaytestReceiptHash: workspace.fullPlaytestReceipt?.receiptHash ?? null,
    updateVerificationReceiptHash: workspace.updateVerificationReceipt?.receiptHash ?? null,
    releaseQualityReady: workspace.releaseQualityReady, releaseQualityReceiptHash: workspace.releaseQualityReceipt?.receiptHash ?? null,
  }
  return { workspace, blob, summary }
}

async function prepareMcpCreatorPublication(owner: Owner, input: Build) {
  await requireOwnedCreatorBuild(owner, input)
  const prepared = await prepareTextOpenWorldCreatorReleaseV1({ scope: owner.scope,
    productionId: input.productionId, expectedBuildId: input.buildId })
    .catch(() => {
      throw new McpActionError('conflict', new ProjectCopyText('/source_9c28f5dbaf7b7efe342cb7a4', 'StoryForge could not verify publication readiness for this Build. '
        + 'Check storyforge_open_world_creator_quality first. To review blockers, request storyforge_open_world_creator_quality_read '
        + 'with the current snapshotHash and author approval.'))
    })
  const { title, releaseVersion, adoptionIntentHash, intent, creatorRelease, mediaAssetKeys } = prepared
  const preview = { productionId: input.productionId, buildId: intent.buildId, title, releaseVersion, adoptionIntentHash,
    buildNumber: intent.buildNumber, packageHash: intent.packageHash, manifestHash: intent.manifestHash,
    ...creatorRelease, mediaAssetCount: mediaAssetKeys.length }
  return { prepared, preview }
}

export async function previewMcpCreatorPublication(owner: Owner, input: Build) {
  return (await prepareMcpCreatorPublication(owner, input)).preview
}

export async function checkMcpCreatorPublication(owner: Owner, input: Publish) {
  const current = await prepareMcpCreatorPublication(owner, input)
  const { preview } = current
  if (preview.sourceKind !== 'world-release' || preview.adoptionIntentHash !== input.adoptionIntentHash || preview.packageHash !== input.expectedPackageHash
    || preview.releaseQualityReceiptHash !== input.qualityReceiptHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_75e4b36cb96585fe0105c951', 'Review the current native release intent, package and quality receipt before publishing.'))
  }
  return current
}

export async function publishMcpCreatorRelease(owner: Owner, auth: McpAuthorization, input: Publish, operationId: string,
  acknowledgement: TextOpenWorldCreatorPublicationAcknowledgementV1) {
  const { prepared } = await checkMcpCreatorPublication(owner, input)
  await publishTextOpenWorldCreatorReleaseV1({ scope: owner.scope, productionId: input.productionId, prepared,
    releaseLabel: input.label, acknowledgement, authorizationNonce: operationId, commandId: operationId,
    assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const result = await recoverMcpProductPublication(owner, input.productionId, operationId, input.buildId)
  if (!result?.result.releaseAuthorizationHash || result.result.qualityReceiptHash !== input.qualityReceiptHash
    || result.result.adoptionIntentHash !== input.adoptionIntentHash) {
    throw new ProjectCopyError('/source_147ad3d9ab07cddbfe0a1a7e', 'The immutable native Creator release could not be verified.')
  }
  return result
}
