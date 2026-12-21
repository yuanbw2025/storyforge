import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError2 } from "../../i18n/project-copy-value"
import { productionCommandError } from '../../i18n/production-command'
import { projectCapabilityIssueCopyV1 } from '../../i18n/capability-readiness-copy'
import { ProjectCopyDiagnosticError, ProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { parseProductInstructionLocaleV1, productProductionMessage as notice, ProductProductionUiError } from '../../i18n/product-production'
export { productStartingPointContentV1 } from './consultation'
import { revalidateWorldSourcePurposeV1 } from '../world-engine/source-purpose-actions'
import type { SaltRidgeInstallPermit } from '../salt-ridge/install-admission'
import { canonicalProductProductionJsonV2 } from './hash'
import { deriveAvgAssemblyRecoveryBaseV1 } from '../avg/assembly-recovery'
import { AVG_VISUAL_TEXT_CAPABILITY_V4 } from '../avg/visual-planning-roles'
import { isTtrpgCompatibleOpeningTextFreeProfileV1 } from '../ttrpg/open-compatible-opening-contract'
import { db } from '../db/schema'
import type {ChatMediaProductionDecisionV1} from '../character-interaction/media-selection'
import { readAgentRunV1 } from '../agent/run/event-store'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import type {
  ProductBuildRecordV1,
  ProductMediaKind,
  ProductBuildArtifactKindV1,
  ProductEvolutionAffectedLaneV1,
  ProductEvolutionBaseV1,
  ProductProductionBriefV3,
  ProductProductionRecordV1,
  ProductionProductKindV1,
  TextOpenWorldCreatorProductionPreflightConfirmationV1,
  TextOpenWorldCreatorProductionPreflightV1,
  TextOpenWorldCreatorSourceLocatorV1,
  TextOpenWorldSourceRightsBasisV1,
  WorkspaceScope,
  WorldReferenceCatalogEntry,
} from '../types'
import { assertRecordInScope, resolveScope, scopeTransactionTables } from '../workspace/scope'
import { listWorldReferenceCatalogV1 } from '../product/source'
import { listWorldReferenceCatalog } from '../world-engine/world-reference-v2'
import { prepareProductProductionAdoption, publishProductProductionBuild } from './adoption'
import {
  canReviseTextAdventureContentBeforeMediaV1,
  canReviseTextAdventureRuntimeCopyFromRecoveryV1,
  canReviseTextAdventureVisualContractFromRecoveryV1,
  canUpgradeTextAdventureExecutionPlanV1,
  executeProductProductionCommand,
  hasPassedTextAdventureQualityReviewForExecutionPlanUpgradeV1,
  isLegacyOversizedTextAdventureQualityReviewPlanV1,
  isRepairRetryableFailedProductBuildV1,
  isTextAdventureBuildLifetimeBudgetExhaustedV1,
  type ApprovedProductPausedBuildV1,
  type ProductBriefCommitV1,
  type ProductProductionCommandReceiptV1,
} from './commands'
import {
  inspectProductProductionBuildRecoveryPolicyV1,
  readProductProductionRecoveryTaskKeyV1,
} from './recovery-policy'
import { draftProductProductionBriefV3, suggestProductStartingPoints } from './consultation'
import { parseProductProductionBriefV3 } from './contracts'
import { readProductProductionDetailsV1, type ProductProductionDetailsV1 } from './read-details'
import { parseProductProductionSourcePlanV1 } from './source-contracts'
import {
  inspectConfiguredTextCapabilityV1,
  resolveConfiguredTextCapabilityV1,
  type ConfiguredTextCapabilityReadinessV1,
} from './capabilities'
import {
  createBuiltInProductionCapabilityBindingV1,
  createConfiguredProductProductionExecutorV1,
} from './production-executor'
import { createTextOpenWorldProductionExecutorV1 } from '../open-world/production-executor'
import {
  createTextOpenWorldCreatorStartPreparationV1,
  type TextOpenWorldCreatorStartPreparationV1,
} from '../open-world/creator-production-start'
import { verifyTextOpenWorldCreatorProductionPreflightConfirmationV1 } from '../open-world/creator-production-preflight'
import {
  abandonTextOpenWorldCreatorArtifactEditUnknownModelOutcomeV1 as abandonTextOpenWorldCreatorArtifactEditUnknownModelOutcomeCoreV1,
  cancelTextOpenWorldCreatorArtifactEditIntakeV1 as cancelTextOpenWorldCreatorArtifactEditIntakeCoreV1,
  confirmTextOpenWorldCreatorArtifactEditIntentV1 as confirmTextOpenWorldCreatorArtifactEditIntentCoreV1,
  generateTextOpenWorldCreatorArtifactEditCandidateV1 as generateTextOpenWorldCreatorArtifactEditCandidateCoreV1,
  prepareTextOpenWorldCreatorArtifactEditV1 as prepareTextOpenWorldCreatorArtifactEditCoreV1,
  readLatestTextOpenWorldCreatorArtifactEditStateV1 as readLatestTextOpenWorldCreatorArtifactEditStateCoreV1,
  rejectTextOpenWorldCreatorArtifactEditCandidateV1 as rejectTextOpenWorldCreatorArtifactEditCandidateCoreV1,
  resumeTextOpenWorldCreatorArtifactEditIntakeV1 as resumeTextOpenWorldCreatorArtifactEditIntakeCoreV1,
  reviseTextOpenWorldCreatorArtifactEditCandidateV1 as reviseTextOpenWorldCreatorArtifactEditCandidateCoreV1,
  type TextOpenWorldCreatorArtifactEditGenerationInputV1,
  type TextOpenWorldCreatorArtifactEditConfirmationInputV1,
  type TextOpenWorldCreatorArtifactEditIntakeResumeInputV1,
  type TextOpenWorldCreatorArtifactEditRevisionInputV1,
  type TextOpenWorldCreatorArtifactEditSelectionV1,
} from '../open-world/creator-artifact-edit'
import type { TextOpenWorldCreatorEditPatchOperationV1 } from '../open-world/creator-artifact-edit-contract'
import { prepareTextOpenWorldCreatorArtifactRepairV1 as prepareTextOpenWorldCreatorArtifactRepairCoreV1 } from '../open-world/creator-artifact-repair'
import { readTextOpenWorldCreatorDerivedBuildAuthorityV1 } from '../open-world/creator-derived-authority'
import {
  inspectTextOpenWorldCreatorMediaWorkspaceV1 as inspectTextOpenWorldCreatorMediaWorkspaceCoreV1,
  prepareTextOpenWorldCreatorMediaV1 as prepareTextOpenWorldCreatorMediaCoreV1,
  type TextOpenWorldCreatorMediaImportInputV1,
  type TextOpenWorldCreatorMediaPreparationV1,
} from '../open-world/creator-media'
import type {
  TextOpenWorldCreatorMediaModeV1,
} from '../open-world/creator-media-contract'
import { detectProductImageDimensionsV1, detectProductMediaMimeTypeV1 } from './media-adapters'
import { useAIConfigStore } from '../../stores/ai-config'
import {
  assertProductProductionBudgetLedgerV1,
  productProductionFailureNeedsProviderAccountingV1,
  prepareLegacyPausedProductBuildV1,
  projectProductProductionSchedulerV1,
  recoverImportedProductProductionProofsV1 as recoverImportedProductProductionProofsCoreV1,
  runProductProductionSchedulerCycleV1,
  runProductProductionUntilBlockedV1,
  type ProductProductionCapabilityBindingV1,
  type ProductProductionSchedulerProjectionV1,
  type ProductProductionTaskUsageV1,
} from './scheduler'
import { createProductRuntimeInstanceFromSource } from '../product/runtime-instances'
import { avgSoundProductionExecutionReadyV1 } from '../avg/sound-production-brief'
import { avgAudioProcessingExecutionReadyV1 } from '../avg/audio-production-brief'
import {
  listProductMediaProviderCapabilitiesV1,
  type ProductMediaProviderCapabilityV1,
} from './media-adapters'
import {
  configuredAuthoredImagePackUrlV1,
  configuredMediaRelayUrlV1,
  inspectAuthoredImagePackConfigurationV1,
  inspectConfiguredAgnesImageCapabilityV1,
  inspectTrustedRelayMediaConfigurationV1,
  resolveAuthoredImagePackCapabilityV1,
  resolveConfiguredAgnesImageCapabilityV1,
  resolveTrustedRelayMediaCapabilityV1,
  type ConfiguredAgnesImageReadinessV1,
  type ResolvedProductMediaCapabilityV1,
} from './media-transport'
import { readAcceptedBuildArtifacts } from './artifact-store'
import { PRODUCT_MEDIA_OBJECT_MAXIMUM_BYTES, putMediaBlobObject, readMediaBlobObjectData } from './media-blob-store'
import { assertTextOpenWorldProductionNewWorkV1 } from '../open-world/source-admission'
import { readTextOpenWorldCreatorBuildNewWorkAuthorityV1 } from '../open-world/creator-derived-authority'
import { minimumTextAdventureCommercialImageCountV1 } from '../adventure/production-brief'
import { parseProductProductionPlanV3, textAdventureProductionBudgetFloorV1 } from './plan'

export { readProductProductionDetailsV1, type ProductProductionDetailsV1 }

export type ProductProductionProgressV1 = ProductProductionSchedulerProjectionV1

/**
 * Creator editing facade. Direct field edits are credential-free; Agent edits
 * reuse the existing global/task-routed configuration without copying a secret
 * into ProductProduction or its durable Run.
 */
export function prepareTextOpenWorldCreatorArtifactEditV1(
  selection: TextOpenWorldCreatorArtifactEditSelectionV1,
) {
  return prepareTextOpenWorldCreatorArtifactEditCoreV1(selection)
}

async function resolveTextOpenWorldCreatorMediaProviderV1(input: {
  scope: WorkspaceScope
  buildId: number
  now?: number
}): Promise<ResolvedProductMediaCapabilityV1> {
  input = { ...input, scope: structuredClone(input.scope) }
  const authority = await readTextOpenWorldCreatorBuildNewWorkAuthorityV1({
    scope: input.scope,
    buildId: input.buildId,
    operation: '规划新媒资 Provider',
  })
  const visualTask = authority.productionPlan.tasks.find(task => task.taskKey === 'media.visual')
  const requirementKey = visualTask?.capabilityRequirementKeys[0]
  const requirement = authority.contracts.executionBrief.capabilityRequirements.find(item => (
    item.requirementKey === requirementKey && item.mediaClass === 'image'
  ))
  if (!visualTask || !requirement) {
    throw new SfProjectCopyError("/source_5a52936de6d630748444fee0", '[product-production-service] 当前 Creator Build 缺少图片生产能力合同')
  }
  const agnes = inspectConfiguredAgnesImageCapabilityV1({ projectId: input.scope.projectId })
  if (agnes.ready) {
    return resolveConfiguredAgnesImageCapabilityV1({
      projectId: input.scope.projectId,
      requirement,
      now: input.now,
    })
  }
  const relayUrl = configuredMediaRelayUrlV1()
  if (relayUrl) {
    return resolveTrustedRelayMediaCapabilityV1({ requirement, relayUrl, now: input.now })
  }
  throw ((sfErrorP012) => new SfProjectCopyError("/source_a4490b41f50cb5bcf04433cd", `[product-production-service] capability-unbound: ${sfErrorP012}`, {p0: sfErrorP012}))(projectCapabilityIssueCopyV1(agnes.issue || '没有可用的图片 Provider 或可信 Relay。'))
}

type TextOpenWorldCreatorImageInfo = {
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp'
  width: number
  height: number
}

/** Store one author-selected image in the product-owned content-addressed Blob
 * store. The returned id is a local locator only and never enters the durable
 * command/result contract. */
export async function importTextOpenWorldCreatorMediaBlobV1(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  data: ArrayBuffer
}, assertCommitAuthority?: () => Promise<void>): Promise<TextOpenWorldCreatorImageInfo & {
  blobObjectId: number
  contentHash: string
  byteSize: number
}> {
  input = { ...input, scope: structuredClone(input.scope), data: input.data.slice(0) }
  const scope = await resolveScope({ scope: { ...input.scope } })
  const authority = await readTextOpenWorldCreatorBuildNewWorkAuthorityV1({ scope, buildId: input.buildId, operation: '导入新的作者媒资' })
  if (authority.production.id !== input.productionId
    || authority.production.currentBuildNumber !== authority.build.buildNumber
    || authority.production.currentBriefRevision !== authority.build.briefRevision
    || authority.production.controlEpoch !== authority.build.controlEpoch
    || !['producing', 'preview-ready'].includes(authority.production.status)
    || !['authorized', 'building', 'preview-ready', 'release-ready'].includes(authority.build.status)) {
    throw new SfProjectCopyError("/source_c809dc102757ffe322bfa033", '[product-production-service] 媒资导入必须绑定当前仍有效的制作与 Build。')
  }
  const expected = canonicalProductProductionJsonV2([authority.production, authority.build, authority.briefRow])
  const image = inspectTextOpenWorldCreatorAuthorMediaV1(input.data)
  const { mimeType } = image
  const row = await putMediaBlobObject({ scope, data: input.data, mimeType, commitGuard: {
    transactionTables: scopeTransactionTables(db.productProductions, db.productBuilds, db.productProductionBriefs),
    assertCurrentInTransaction: async () => {
      if (assertCommitAuthority) await assertCommitAuthority()
      const [production, build, brief] = await Promise.all([
        db.productProductions.get(authority.production.id), db.productBuilds.get(authority.build.id),
        db.productProductionBriefs.get(authority.briefRow.id),
      ])
      if (!production || !build || !brief
        || canonicalProductProductionJsonV2([production, build, brief]) !== expected) {
        throw new SfProjectCopyError("/source_c401cbb33e0b38f8df18ab09", '[product-production-service] 媒资写入前制作来源或 Build 已变化，请重新检查。')
      }
      assertTextOpenWorldProductionNewWorkV1(production, brief, '导入新的作者媒资')
    },
  } })
  if (row.id == null) throw new SfProjectCopyError("/source_e60d949aa8704596ad039f6c", '[product-production-service] 导入图片没有形成持久 Blob')
  return {
    blobObjectId: row.id,
    contentHash: row.contentHash,
    mimeType,
    byteSize: row.byteSize,
    width: image.width,
    height: image.height,
  }
}

export function inspectTextOpenWorldCreatorAuthorMediaV1(data: ArrayBuffer): TextOpenWorldCreatorImageInfo {
  const mimeType = detectProductMediaMimeTypeV1(data)
  const dimensions = detectProductImageDimensionsV1(data)
  if ((mimeType !== 'image/png' && mimeType !== 'image/jpeg' && mimeType !== 'image/webp') || !dimensions) {
    throw new SfProjectCopyError('/source_90f977477e77f1e624e1bea2', '[product-production-service] 只允许导入可验证的 PNG、JPEG 或 WebP 图片')
  }
  return { mimeType, width: dimensions.width, height: dimensions.height }
}

export function inspectTextOpenWorldCreatorMediaWorkspaceV1(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
}) {
  return inspectTextOpenWorldCreatorMediaWorkspaceCoreV1(input)
}

export async function previewTextOpenWorldCreatorMediaV1(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  mode: TextOpenWorldCreatorMediaModeV1
  maximumCostUsd?: number
  imports?: TextOpenWorldCreatorMediaImportInputV1[]
  now?: number
}): Promise<TextOpenWorldCreatorMediaPreparationV1> {
  const provider = input.mode === 'provider-generate'
    ? await resolveTextOpenWorldCreatorMediaProviderV1({
        scope: input.scope,
        buildId: input.buildId,
        now: input.now,
      })
    : null
  return prepareTextOpenWorldCreatorMediaCoreV1({
    scope: input.scope,
    productionId: input.productionId,
    buildId: input.buildId,
    mode: input.mode,
    maximumCostUsd: input.maximumCostUsd,
    provider,
    imports: input.imports,
  })
}

export async function authorizeTextOpenWorldCreatorMediaV1(input: {
  prepared: TextOpenWorldCreatorMediaPreparationV1
  acknowledgement: {
    completeBundle: boolean
    rightsAndProvenance: boolean
    costAndProvider: boolean
    oldBuildImmutable: boolean
  }
  authorizationNonce?: string
  authorizedAt?: number
  commandId?: string
  assertCommitAuthority?: () => Promise<void>
}): Promise<ProductProductionCommandReceiptV1> {
  const ack = input.acknowledgement
  if (!(ack.completeBundle === true && ack.rightsAndProvenance === true && ack.costAndProvider === true && ack.oldBuildImmutable === true)) {
    throw new SfProjectCopyError("/source_9c3c66d8ee580556a15b5378", '[product-production-service] 创建媒资 Build 前必须完成四项显式确认')
  }
  const plan = input.prepared.mediaPlan
  return executeProductProductionCommand({
    scope: input.prepared.scope,
    productionId: input.prepared.production.id,
    preparedCreatorMedia: input.prepared,
    assertCommitAuthority: input.assertCommitAuthority,
    command: {
      type: 'authorize-text-open-world-creator-media',
      commandId: input.commandId ?? `tow-creator-media:${crypto.randomUUID()}`,
      expectedStateRevision: input.prepared.production.stateRevision,
      baseBuildNumber: plan.baseBuild.buildNumber,
      expectedBasePlanHash: plan.baseBuild.planHash,
      expectedMediaPlanHash: plan.planHash,
      expectedTargetPlanHash: input.prepared.targetPlanHash,
      mode: plan.mode,
      acknowledgement: {
        completeBundle: true,
        rightsAndProvenance: true,
        costAndProvider: true,
        oldBuildImmutable: true,
      },
      authorizationNonce: input.authorizationNonce ?? crypto.randomUUID(),
      authorizedAt: input.authorizedAt ?? Date.now(),
    },
  })
}

/** Read-only preparation; the subsequent command rechecks this exact prefix. */
export async function previewTextOpenWorldCreatorBudgetRecoveryV1(input: {
  scope: WorkspaceScope; productionId: number; buildId: number
}) {
  const { prepareTextOpenWorldBudgetRecoveryV1 } = await import('../open-world/creator-budget-recovery')
  return prepareTextOpenWorldBudgetRecoveryV1(input)
}

export async function authorizeTextOpenWorldCreatorBudgetRecoveryV1(input: {
  prepared: Awaited<ReturnType<typeof previewTextOpenWorldCreatorBudgetRecoveryV1>>
  commandId?: string
  authorizationNonce?: string
  assertCommitAuthority?: () => Promise<void>
}): Promise<ProductProductionCommandReceiptV1> {
  const { prepared } = input
  return executeProductProductionCommand({
    scope: prepared.scope, productionId: prepared.source.production.id,
    assertCommitAuthority: input.assertCommitAuthority,
    command: {
      type: 'authorize-text-open-world-creator-budget-recovery',
      commandId: input.commandId ?? `tow-creator-budget:${crypto.randomUUID()}`,
      expectedStateRevision: prepared.source.production.stateRevision,
      baseBuildNumber: prepared.source.build.buildNumber,
      expectedBasePlanHash: prepared.source.build.planHash,
      expectedPrefixHash: prepared.prefix.prefixHash,
      expectedTargetPlanHash: prepared.targetPlanHash,
      authorizationNonce: input.authorizationNonce ?? crypto.randomUUID(), authorizedAt: Date.now(),
    },
  })
}

export async function previewTextOpenWorldCreatorArtifactRepairV1(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
}) {
  const prepared = await prepareTextOpenWorldCreatorArtifactRepairCoreV1(input)
  return {
    productionId: prepared.production.id,
    productionStateRevision: prepared.production.stateRevision,
    baseBuildId: prepared.baseBuild.id,
    baseBuildNumber: prepared.baseBuild.buildNumber,
    basePlanHash: prepared.baseBuild.planHash,
    targetPlanHash: prepared.targetPlanHash,
    impactPlan: prepared.impactPlan,
  }
}

export async function authorizeTextOpenWorldCreatorArtifactRepairV1(input: {
  scope: WorkspaceScope
  productionId: number
  expectedStateRevision: number
  baseBuildNumber: number
  expectedBasePlanHash: string
  expectedHandoffSetHash: string
  expectedImpactPlanHash: string
  expectedTargetPlanHash: string
  authorizationNonce?: string
  authorizedAt?: number
  commandId?: string
  assertCommitAuthority?: () => Promise<void>
}): Promise<ProductProductionCommandReceiptV1> {
  return executeProductProductionCommand({
    scope: input.scope,
    productionId: input.productionId,
    assertCommitAuthority: input.assertCommitAuthority,
    command: {
      type: 'authorize-text-open-world-creator-repair',
      commandId: input.commandId ?? `tow-creator-repair:${crypto.randomUUID()}`,
      expectedStateRevision: input.expectedStateRevision,
      baseBuildNumber: input.baseBuildNumber,
      expectedBasePlanHash: input.expectedBasePlanHash,
      expectedHandoffSetHash: input.expectedHandoffSetHash,
      expectedImpactPlanHash: input.expectedImpactPlanHash,
      expectedTargetPlanHash: input.expectedTargetPlanHash,
      authorizationNonce: input.authorizationNonce ?? crypto.randomUUID(),
      authorizedAt: input.authorizedAt ?? Date.now(),
    },
  })
}

export function generateTextOpenWorldCreatorArtifactEditCandidateV1(input: (
  | {
    selection: TextOpenWorldCreatorArtifactEditSelectionV1
    mode: 'direct'
    operations: readonly TextOpenWorldCreatorEditPatchOperationV1[]
    signal?: AbortSignal
  }
  | {
    selection: TextOpenWorldCreatorArtifactEditSelectionV1
    mode: 'agent'
    authorInstruction: string
    signal?: AbortSignal
  }) & Pick<TextOpenWorldCreatorArtifactEditGenerationInputV1, 'onDurableBoundary'>) {
  return input.mode === 'direct'
    ? generateTextOpenWorldCreatorArtifactEditCandidateCoreV1({
        selection: input.selection,
        mode: 'direct',
        operations: input.operations,
        signal: input.signal,
        onDurableBoundary: input.onDurableBoundary,
      })
    : generateTextOpenWorldCreatorArtifactEditCandidateCoreV1({
        selection: input.selection,
        mode: 'agent',
        authorInstruction: input.authorInstruction,
        signal: input.signal,
        onDurableBoundary: input.onDurableBoundary,
        aiConfig: useAIConfigStore.getState().config,
      })
}

export function readLatestTextOpenWorldCreatorArtifactEditStateV1(input: {
  selection: TextOpenWorldCreatorArtifactEditSelectionV1
}) {
  return readLatestTextOpenWorldCreatorArtifactEditStateCoreV1(input.selection)
}

export function resumeTextOpenWorldCreatorArtifactEditIntakeV1(input: Pick<TextOpenWorldCreatorArtifactEditIntakeResumeInputV1,
  'selection' | 'runId' | 'signal' | 'onDurableBoundary'>) {
  return resumeTextOpenWorldCreatorArtifactEditIntakeCoreV1({
    selection: input.selection,
    runId: input.runId,
    signal: input.signal,
    onDurableBoundary: input.onDurableBoundary,
    aiConfig: useAIConfigStore.getState().config,
  })
}

export function cancelTextOpenWorldCreatorArtifactEditIntakeV1(input: Parameters<typeof cancelTextOpenWorldCreatorArtifactEditIntakeCoreV1>[0]) {
  const { selection, runId, expectedSequence, assertCommitAuthority } = input
  return cancelTextOpenWorldCreatorArtifactEditIntakeCoreV1({ selection, runId,
    ...(expectedSequence !== undefined && { expectedSequence }), ...(assertCommitAuthority && { assertCommitAuthority }) })
}

export function reviseTextOpenWorldCreatorArtifactEditCandidateV1(input: TextOpenWorldCreatorArtifactEditRevisionInputV1) {
  if (!input.operations.length) {
    throw new SfProjectCopyError("/source_47a44ec3d3fcb88a61cb266e", '[product-production-service] 候选修订必须提供字段操作；Agent 不会隐式追加第二次模型调用')
  }
  return reviseTextOpenWorldCreatorArtifactEditCandidateCoreV1({
    selection: input.selection,
    runId: input.runId,
    operations: input.operations,
    expectedCandidateHash: input.expectedCandidateHash,
    onDurableBoundary: input.onDurableBoundary,
  })
}

export function abandonTextOpenWorldCreatorArtifactEditUnknownModelOutcomeV1(input: Parameters<typeof abandonTextOpenWorldCreatorArtifactEditUnknownModelOutcomeCoreV1>[0]) {
  return abandonTextOpenWorldCreatorArtifactEditUnknownModelOutcomeCoreV1(input)
}

export function rejectTextOpenWorldCreatorArtifactEditCandidateV1(input: {
  selection: TextOpenWorldCreatorArtifactEditSelectionV1
  runId: number
  expectedCandidateHash?: string
}) {
  return rejectTextOpenWorldCreatorArtifactEditCandidateCoreV1({
    selection: input.selection,
    runId: input.runId,
    expectedCandidateHash: input.expectedCandidateHash,
  })
}

export function confirmTextOpenWorldCreatorArtifactEditIntentV1(input: TextOpenWorldCreatorArtifactEditConfirmationInputV1) {
  return confirmTextOpenWorldCreatorArtifactEditIntentCoreV1({
    selection: input.selection,
    runId: input.runId,
    warningAcknowledgementCodes: input.warningAcknowledgementCodes,
    expectedCandidateHash: input.expectedCandidateHash,
    assertCommitAuthority: input.assertCommitAuthority,
    onDurableBoundary: input.onDurableBoundary,
  })
}

type ProductProductionTaskEvidenceInput = {
  scope: WorkspaceScope
  productionId: number
  taskKey: string
}

/** Author-only inspection of evidence already bound to the current Build task. */
export async function inspectProductProductionTaskEvidenceV1(input: ProductProductionTaskEvidenceInput & {
  expectedBuildId?: number; expectedRunId?: number; expectedAttempt?: number
}) {
  const scope = await resolveScope({ scope: input.scope })
  const progress = await projectProductProductionSchedulerV1({ scope, productionId: input.productionId })
  const task = progress.tasks.find(item => item.taskKey === input.taskKey)
  if ((input.expectedBuildId !== undefined && (progress.buildId !== input.expectedBuildId || !task))
    || (input.expectedRunId !== undefined && task?.runId !== input.expectedRunId)
    || (input.expectedAttempt !== undefined && task?.attempt !== input.expectedAttempt)) {
    throw new SfProjectCopyError('/source_8d6cddc43485e68682c0517a', '任务证据不再属于已核对的 Build、Run 或尝试')
  }
  const entries: Array<{ attempt: number; kind: string; content: string }> = []
  const result = { buildId: progress.buildId, buildNumber: progress.buildNumber, runId: task?.runId ?? null, runAttempt: task?.attempt ?? 0, entries }
  if (!task?.runId) return result
  const snapshot = await readAgentRunV1(scope, task.runId)
  const boundary = snapshot.contract.scope.productProduction
  if (snapshot.run.productBuildId !== progress.buildId
    || snapshot.run.parentRunId !== progress.rootRunId
    || snapshot.run.parentRelation !== `task:${input.taskKey}`
    || !boundary
    || boundary.productBuildId !== progress.buildId
    || boundary.planHash !== progress.planHash
    || boundary.taskKey !== input.taskKey) {
    throw new SfProjectCopyError("/source_e43621fb409780b65db0ac08", '任务证据不属于当前 Build/task Run')
  }
  const currentStep = snapshot.projection.steps[input.taskKey]
  if (input.expectedBuildId !== undefined && currentStep && currentStep.attempt !== task.attempt) throw new SfProjectCopyError('/source_788bb54ee2c2f51215e071dd', '任务证据尝试已变化')
  if (boundary.controlEpoch !== progress.controlEpoch) {
    const build = await db.productBuilds.get(progress.buildId)
    if (build?.status !== 'recovery-required') throw new SfProjectCopyError("/source_e43621fb409780b65db0ac08", '任务证据不属于当前 Build/task Run')
    const { validateProductProductionRecoveryDirectiveV1 } = await import('./context')
    const recovery = await validateProductProductionRecoveryDirectiveV1({ scope,
      productProductionId: input.productionId, productBuildId: progress.buildId,
      productProductionTaskKey: input.taskKey, expectedState: 'blocked' })
    if (recovery.snapshot?.run.id !== snapshot.run.id
      || recovery.snapshot.run.contractHash !== snapshot.run.contractHash) {
      throw new SfProjectCopyError("/source_d9c98391211ff182a152ff1a", '任务证据不属于当前失败 Run')
    }
  }
  // Older novel runs recorded one step per source batch as well. Verify
  // that the frozen source really is a novel before disclosing these events.
  let sourceBatchPrefix = 'p1.source-curation.world.source-curation.batch.'
  const novelPrefix = 'p1.source-curation.novel.source-curation.batch.'
  if (input.taskKey === 'p1.source-curation' && Object.keys(snapshot.projection.steps).some(key => key.startsWith(novelPrefix))) {
    const authority = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({ scope, buildId: progress.buildId })
    if (authority.production.id !== input.productionId || authority.contracts.sourcePlan.sourceKind !== 'novel'
      || authority.build.planHash !== progress.planHash) throw new SfProjectCopyError('/source_6022d1f972120215b9cd0b6b', '历史任务证据与冻结小说来源不一致')
    sourceBatchPrefix = novelPrefix
  }
  const isCurrentGovernedAttempt = (stepId: string | undefined, attempt: number | undefined) => {
    if (stepId == null || attempt == null) return false
    const step = snapshot.projection.steps[stepId]
    if (!step || step.attempt !== attempt) return false
    if (stepId === input.taskKey) return true
    return input.taskKey === 'p1.source-curation'
      && stepId.startsWith(sourceBatchPrefix)
      && ['succeeded', 'failed'].includes(step.status)
  }
  for (const event of snapshot.events) {
    if (event.type === 'evidence.artifact.recorded'
      && isCurrentGovernedAttempt(event.payload.stepId, event.payload.attempt)
      && ['raw-response', 'source-snapshot', 'tool-result'].includes(event.payload.artifactKind)) {
      const content = await readAgentRunArtifactExactV1({
        projectId: scope.projectId, artifactKind: event.payload.artifactKind,
        contentHash: event.payload.contentHash,
      })
      entries.push({ attempt: event.payload.attempt ?? 0, kind: event.payload.artifactKind, content })
    }
    if (event.type === 'step.failed'
      && isCurrentGovernedAttempt(event.payload.stepId, event.payload.attempt)) {
      entries.push({ attempt: event.payload.attempt, kind: 'failure', content: event.payload.code })
    }
  }
  return result
}

export async function readProductProductionTaskEvidenceV1(input: ProductProductionTaskEvidenceInput) {
  return (await inspectProductProductionTaskEvidenceV1(input)).entries
}

export interface ProductProductionCapabilityReadinessV1 {
  text: ConfiguredTextCapabilityReadinessV1
  image: ConfiguredAgnesImageReadinessV1
  authoredImagePackConfigured: boolean
  authoredImagePackReady: boolean
  authoredImagePackManifestPath: string | null
  authoredImagePackIssue: string | null
  mediaRelayConfigured: boolean
  mediaRelayReady: boolean
  mediaRelayOrigin: string | null
  mediaRelayIssue: string | null
}

export interface ProductProductionAuthorizationReadinessV1 {
  ready: boolean
  blockerCode: 'capability-unbound' | null
  blockerMessages: string[]
  requiredMediaRequirementKeys: string[]
}

export interface ProductProductionReviewArtifactV1 {
  artifactKey: string
  kind: ProductBuildArtifactKindV1
  version: number
  status: 'accepted' | 'carried-forward'
  contentHash: string
  byteSize: number
  producerRunId: number | null
  payload: unknown
  quality: unknown
}

export interface TextAdventureMediaAssetV1 {
  assetKey: string
  artifactKey: string
  version: number
  status: 'accepted' | 'carried-forward'
  contentHash: string
  blobObjectId: number
  mediaKind: ProductMediaKind
  mimeType: string
  byteSize: number
  metadata: Record<string, unknown>
  quality: Record<string, unknown>
  rights: Record<string, unknown>
  locked: boolean
}

function productProductionFailureTaskKey(build: ProductBuildRecordV1 | null): string | null {
  if (!build) return null
  try {
    const failure = JSON.parse(build.failureJson) as { taskKey?: unknown }
    return typeof failure.taskKey === 'string' ? failure.taskKey : null
  } catch { return null }
}

export function isTextAdventureSourceDecisionBlockerV1(details: ProductProductionDetailsV1): boolean {
  return details.production.productType === 'text-adventure'
    && details.build?.status === 'recovery-required'
    && productProductionFailureTaskKey(details.build) === 'source.author-gate'
}

export function isTextAdventureMediaAnchorBlockerV1(details: ProductProductionDetailsV1): boolean {
  return details.production.productType === 'text-adventure'
    && details.build?.status === 'recovery-required'
    && productProductionFailureTaskKey(details.build) === 'media.anchor-author-gate'
}

export function canRetryProductProductionBlockerV1(details: ProductProductionDetailsV1): boolean {
  return (details.build?.status === 'recovery-required'
      && !isTextAdventureSourceDecisionBlockerV1(details)
      && !isChatSituationDecisionBlockerV1(details)
      && !isChatMediaDecisionBlockerV1(details)
      && !isTextAdventureMediaAnchorBlockerV1(details))
    || !!details.build && isRepairRetryableFailedProductBuildV1(details.build)
}

export function canRecoverTextAdventureProductionBudgetV1(details: ProductProductionDetailsV1): boolean {
  return details.production.productType === 'text-adventure'
    && details.production.status === 'producing'
    && !!details.build && isTextAdventureBuildLifetimeBudgetExhaustedV1(details.build)
}

export function canUpgradeTextAdventureProductionPlanV1(details: ProductProductionDetailsV1): boolean {
  return details.production.productType === 'text-adventure'
    && details.production.status === 'producing'
    && !!details.build
    && canUpgradeTextAdventureExecutionPlanV1(details.build)
}

export function canRepairTextAdventureVisualContractV1(details: ProductProductionDetailsV1): boolean {
  return details.production.productType === 'text-adventure'
    && !!details.build
    && (details.production.status === 'producing' || details.production.status === 'stopped')
    && canReviseTextAdventureVisualContractFromRecoveryV1(details.build)
}

export function canRepairTextAdventureRuntimeCopyV1(details: ProductProductionDetailsV1): boolean {
  return details.production.productType === 'text-adventure'
    && details.production.status === 'producing'
    && !!details.build
    && canReviseTextAdventureRuntimeCopyFromRecoveryV1(details.build)
}

const AUTHOR_REVIEW_ARTIFACT_KEYS = new Set([
  'content.chat-candidates', 'content.chat-selection', 'quality.chat-openings',
  'production.supervision',
  'design.game',
  'content.source-sufficiency',
  'content.source-decision',
  'content.story-bible',
  'content.cast-bible',
  'content.adventure-architecture',
  'content.narrative-arc-scenes',
  'content.narrative-decision-plan',
  'content.narrative-arc-plan',
  'content.ending-route-plan',
  'content.main-quest-plan',
  'content.quest-script.supplemental',
  'content.quest-script',
  'content.scene-script.act-1',
  'content.scene-script.act-2',
  'content.scene-script.act-3',
  'content.dialogue-pass.act-1',
  'content.dialogue-pass.act-2',
  'content.dialogue-pass.act-3',
  'content.narrative',
  'content.product-module',
  'content.adventure-side-quests',
  'content.adventure-ambient-events',
  'quality.adventure-review',
  'media.requirements',
  'media.visual-bible',
  'media.vision-preflight',
  'media.anchor-decision',
  'media.audit',
  'runtime.package',
  'quality.autoplay',
  'quality.visual-review',
  'media.repair-feedback',
  'quality.report',
  'quality.playtest-plan',
])

export async function listProductProductionReviewArtifactsV1(input: {
  scope: WorkspaceScope
  buildId: number
}): Promise<ProductProductionReviewArtifactV1[]> {
  const rows = await readAcceptedBuildArtifacts(input)
  return rows.filter(row => AUTHOR_REVIEW_ARTIFACT_KEYS.has(row.artifactKey)
    || /^content\.quest-script\.main\.act-[1-3]\.(single|multi)$/.test(row.artifactKey)
    || /^content\.scene-script\.act-[1-3]\.part-[1-2]$/.test(row.artifactKey)).map(row => ({
    artifactKey: row.artifactKey,
    kind: row.kind,
    version: row.version,
    status: row.status as 'accepted' | 'carried-forward',
    contentHash: row.contentHash,
    byteSize: row.byteSize,
    producerRunId: row.producerRunId,
    payload: JSON.parse(row.payloadJson) as unknown,
    quality: JSON.parse(row.qualityJson) as unknown,
  }))
}

export async function listTextAdventureMediaAssetsV1(input: {
  scope: WorkspaceScope
  buildId: number
}): Promise<TextAdventureMediaAssetV1[]> {
  const rows = await readAcceptedBuildArtifacts(input)
  return rows.filter(row => row.kind === 'image' && row.mediaKind != null
    && row.blobObjectId != null && row.mimeType != null && row.artifactKey.startsWith('media.visual.'))
    .map(row => {
      const metadata = JSON.parse(row.metadataJson) as Record<string, unknown>
      if (typeof metadata.assetKey !== 'string' || !metadata.assetKey.trim()) {
        throw ((sfErrorP011) => new SfProjectCopyError("/source_66ee74d806f65dfa87aaed06", `[product-production-service] 图片缺少稳定 assetKey:${sfErrorP011}`, {p0: sfErrorP011}))(`${(row.artifactKey)}`)
      }
      const revision = metadata.authorRevision
      return {
        assetKey: metadata.assetKey, artifactKey: row.artifactKey, version: row.version,
        status: row.status as 'accepted' | 'carried-forward', contentHash: row.contentHash,
        blobObjectId: row.blobObjectId!, mediaKind: row.mediaKind!, mimeType: row.mimeType!,
        byteSize: row.byteSize, metadata, quality: JSON.parse(row.qualityJson) as Record<string, unknown>,
        rights: JSON.parse(row.rightsJson) as Record<string, unknown>,
        locked: !!revision && typeof revision === 'object' && !Array.isArray(revision)
          && (revision as Record<string, unknown>).locked === true,
      }
    }).sort((left, right) => left.artifactKey.localeCompare(right.artifactKey))
}

export async function readTextAdventureMediaAssetBytesV1(input: {
  scope: WorkspaceScope
  asset: TextAdventureMediaAssetV1
}): Promise<ArrayBuffer> {
  return readMediaBlobObjectData({
    scope: input.scope, blobObjectId: input.asset.blobObjectId,
    expected: {
      contentHash: input.asset.contentHash,
      byteSize: input.asset.byteSize,
      mimeType: input.asset.mimeType,
    },
  })
}

async function decodeUploadedImageSize(file: File): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file)
    try { return { width: bitmap.width, height: bitmap.height } }
    finally { bitmap.close() }
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ width: image.naturalWidth, height: image.naturalHeight })
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new SfProjectCopyError("/source_9033c680e25d8b87cb93f86a", '[product-production-service] 无法解码作者上传的图片'))
    }
    image.src = url
  })
}

export async function inspectTextAdventureMediaReplacementV1(file: File) {
  if (!file.size || file.size > PRODUCT_MEDIA_OBJECT_MAXIMUM_BYTES) throw new SfProjectCopyError('/source_760321ffad8317ae953715e7', '[product-production-service] 图片超过媒资大小限制')
  const data = await file.arrayBuffer()
  const mimeType = detectProductMediaMimeTypeV1(data)
  if ((mimeType !== 'image/png' && mimeType !== 'image/jpeg' && mimeType !== 'image/webp')
    || (file.type && file.type.trim().toLowerCase() !== mimeType)) {
    throw new SfProjectCopyError2("/source_3a7659adfe6a59a47bab35b0", '[product-production-service] 只允许 PNG、JPEG 或 WebP 图片')
  }
  const { width, height } = await decodeUploadedImageSize(file)
  if (width < 1 || height < 1 || width > 10_000 || height > 10_000) throw new SfProjectCopyError('/source_4a1e5820068415066c86563f', '[product-production-service] 图片超出尺寸范围')
  return { data, mimeType, width, height } as const
}

export async function reviseTextAdventureContentV1(input: {
  scope: WorkspaceScope
  details: ProductProductionDetailsV1
  revisions: import('../types').TextAdventureContentRevisionV1[]
  assets: TextAdventureMediaAssetV1[]
  commandId?: string
  assertCommitAuthority?: () => Promise<void>
}): Promise<{ buildNumber: number }> {
  if (!input.details.build) throw new SfProjectCopyError("/source_6eb5b83c890c6cb55256f396", '[product-production-service] 缺少已完成的 Build')
  const receipt = await executeProductProductionCommand({
    scope: input.scope, productionId: input.details.production.id!,
    assertCommitAuthority: input.assertCommitAuthority,
    command: { type: 'revise-text-content', commandId: input.commandId ?? commandId('content-revision'),
      expectedStateRevision: input.details.production.stateRevision,
      buildNumber: input.details.build.buildNumber, revisions: input.revisions, preserveVisualContract: true,
      retainedImages: input.assets.map(asset => ({ artifactKey: asset.artifactKey, expectedArtifactHash: asset.contentHash })),
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_4a3a193ee6e3618a6dd3d349', '内容修订失败'))
  return { buildNumber: Number(receipt.result.buildNumber) }
}

export async function reviseTextAdventureMediaAssetV1(input: {
  scope: WorkspaceScope
  details: ProductProductionDetailsV1
  asset: TextAdventureMediaAssetV1
  action: 'upload-replacement' | 'regenerate' | 'lock' | 'unlock'
  commandId?: string
  assertCommitAuthority?: () => Promise<void>
  repairFeedback?: {
    sourceGateReceiptHash: string
    sourceEvidenceHash: string
    priorContentHash: string
    note: string
  }
  upload?: {
    file: File
    expectedContentHash?: string
    altText: string
    license: string
    commercialUse: boolean
    redistribution: boolean
    declaration: string
    attribution: string
  }
}): Promise<{ parentBuildNumber: number; buildNumber: number }> {
  const build = input.details.build
  if (!build || input.details.production.productType !== 'text-adventure') {
    throw new SfProjectCopyError("/source_da1bcdbd17135b97ea27cdb0", '[product-production-service] 缺少可修订的文字冒险 Build')
  }
  let uploadContract: Extract<import('../types').ProductProductionCommandV1, {
    type: 'revise-media-asset'
  }>['replacement'] = null
  if (input.action === 'upload-replacement') {
    if (!input.upload) throw new SfProjectCopyError("/source_709f494f9e094488f6e1579b", '[product-production-service] 上传替换缺少图片与权利声明')
    if (input.details.executionBrief?.qualityProfile === 'commercial-candidate' && (!input.upload.commercialUse || !input.upload.redistribution)) {
      throw new SfProjectCopyError("/source_22bd2244b18bc0bf14905dbe", '[product-production-service] 商业候选的作者图片必须确认商用与再分发权利')
    }
    const { data, mimeType, width, height } = await inspectTextAdventureMediaReplacementV1(input.upload.file)
    const blob = await putMediaBlobObject({ scope: input.scope, data, mimeType, expectedContentHash: input.upload.expectedContentHash,
      commitGuard: input.assertCommitAuthority ? {
        transactionTables: scopeTransactionTables(db.productProductions, db.productBuilds, db.productBuildArtifacts),
        assertCurrentInTransaction: async () => {
          await input.assertCommitAuthority!()
          const current = await db.productProductions.get(input.details.production.id!)
          const currentBuild = await db.productBuilds.get(build.id!)
          if (current?.currentBuildNumber !== build.buildNumber || current.stateRevision !== input.details.production.stateRevision
            || currentBuild?.controlEpoch !== build.controlEpoch || currentBuild.previewHash !== build.previewHash
            || currentBuild.status !== build.status || currentBuild.releasedProductReleaseId != null) {
            throw new SfProjectCopyError('/source_40fda4dd694143b65f311fca', '[product-production-service] 替换图片前现有 Build 已变化')
          }
        },
      } : undefined,
    })
    uploadContract = {
      blobObjectId: blob.id!, contentHash: blob.contentHash,
      mimeType, byteSize: blob.byteSize, width, height,
      altText: input.upload.altText.trim(), license: input.upload.license.trim(),
      commercialUse: input.upload.commercialUse, redistribution: input.upload.redistribution,
      declaration: input.upload.declaration.trim(), attribution: input.upload.attribution.trim() || getProjectCopy().text('/source_83deb82fa843953f0aaffbaa'),
    }
  } else if (input.upload) {
    throw new SfProjectCopyError("/source_f7869f4ecbae214bd6f5e460", '[product-production-service] 非上传操作不能携带图片')
  }
  const repairFeedback = input.repairFeedback ? {
    ...input.repairFeedback,
    note: input.repairFeedback.note.trim().normalize('NFC'),
  } : null
  if (input.action === 'regenerate' && (!repairFeedback
    || repairFeedback.priorContentHash !== input.asset.contentHash || !repairFeedback.note)) {
    throw new SfProjectCopyError("/source_38d1349d5f5cb14c0b7836e1", '[product-production-service] 重生成必须绑定当前图片的作者退回回执与非空修订意见')
  }
  if (input.action !== 'regenerate' && repairFeedback) {
    throw new SfProjectCopyError("/source_5361242ae9527d69e487338b", '[product-production-service] 只有重生成可以携带作者退回证据')
  }
  const receipt = await executeProductProductionCommand({
    scope: input.scope, productionId: input.details.production.id!,
    assertCommitAuthority: input.assertCommitAuthority,
    command: {
      type: 'revise-media-asset', commandId: input.commandId ?? commandId(`media-${input.action}`),
      expectedStateRevision: input.details.production.stateRevision,
      buildNumber: build.buildNumber, artifactKey: input.asset.artifactKey,
      expectedArtifactHash: input.asset.contentHash, action: input.action,
      repairFeedback,
      replacement: uploadContract,
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_80a38c67e02013bd0d619651', '媒资修订失败'))
  return {
    parentBuildNumber: Number(receipt.result.parentBuildNumber),
    buildNumber: Number(receipt.result.buildNumber),
  }
}

export async function regenerateTextAdventureMediaAssetsV1(input: {
  scope: WorkspaceScope
  details: ProductProductionDetailsV1
  assets: TextAdventureMediaAssetV1[]
  authorReview?: { sourceGateReceiptHash: string; sourceEvidenceHash: string }
}): Promise<{ parentBuildNumber: number; buildNumber: number; artifactKeys: string[] }> {
  const build = input.details.build
  if (!build || input.details.production.productType !== 'text-adventure') {
    throw new SfProjectCopyError("/source_5993d1a43bf5f26ca466584b", '[product-production-service] 缺少可批量修复的文字冒险 Build')
  }
  const targets = input.assets.map(asset => ({
    artifactKey: asset.artifactKey, expectedArtifactHash: asset.contentHash,
  }))
  if (!targets.length || new Set(targets.map(target => target.artifactKey)).size !== targets.length) {
    throw new SfProjectCopyError("/source_6657dd9b08e160f710e60467", '[product-production-service] 批量媒资修复目标为空或重复')
  }
  const receipt = await executeProductProductionCommand({
    scope: input.scope, productionId: input.details.production.id!,
    command: {
      type: 'revise-media-assets', commandId: commandId('media-batch-regenerate'),
      expectedStateRevision: input.details.production.stateRevision,
      buildNumber: build.buildNumber, action: 'regenerate', targets,
      ...(input.authorReview ? { authorReview: input.authorReview } : {}),
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_79ac04049f7b94dede298f1a', '批量媒资修复失败'))
  return {
    parentBuildNumber: Number(receipt.result.parentBuildNumber),
    buildNumber: Number(receipt.result.buildNumber),
    artifactKeys: Array.isArray(receipt.result.artifactKeys)
      ? receipt.result.artifactKeys.map(String) : targets.map(target => target.artifactKey),
  }
}

/** Safe preflight only; never returns a provider credential or performs a call. */
export function inspectProductProductionCapabilityReadinessV1(input: {
  projectId: number
}): ProductProductionCapabilityReadinessV1 {
  const relay = inspectTrustedRelayMediaConfigurationV1()
  const authoredPack = inspectAuthoredImagePackConfigurationV1()
  return {
    text: inspectConfiguredTextCapabilityV1({
      projectId: input.projectId,
      category: 'product-production',
    }),
    image: inspectConfiguredAgnesImageCapabilityV1({ projectId: input.projectId }),
    authoredImagePackConfigured: authoredPack.configured,
    authoredImagePackReady: authoredPack.ready,
    authoredImagePackManifestPath: authoredPack.manifestPath,
    authoredImagePackIssue: authoredPack.issue,
    mediaRelayConfigured: relay.configured,
    mediaRelayReady: relay.ready,
    mediaRelayOrigin: relay.relayOrigin,
    mediaRelayIssue: relay.issue,
  }
}

/**
 * Pure authorization gate shared by service and UI. A Brief may be drafted
 * while capabilities are unavailable, but no Build is created until every
 * capability required by that frozen Brief is bound.
 */
export function evaluateProductProductionAuthorizationReadinessV1(input: {
  brief: Pick<ProductProductionBriefV3, 'capabilityRequirements' | 'avgRevision' | 'avgAssembly' | 'avgVisualPlanning' | 'avgSoundPlanning' | 'avgAudioProcessing'> & Partial<Pick<ProductProductionBriefV3, 'qualityProfile' | 'intent' | 'ttrpgOpen' | 'media'>>
  readiness: ProductProductionCapabilityReadinessV1
}): ProductProductionAuthorizationReadinessV1 {
  const blockerMessages: string[] = []
  if (input.brief.avgAudioProcessing && !avgAudioProcessingExecutionReadyV1()) blockerMessages.push('本地声音加工链尚未就绪，原件和当前方案保留。')
  if (input.brief.avgSoundPlanning && !avgSoundProductionExecutionReadyV1()) blockerMessages.push('声音正式制作尚未开放，已保存需求与原有产物保留。')
  // The parsed V4 Brief derives this requirement from its unreused roles.
  // A missing text configuration must not block an entirely local role plan.
  const visualTextNotRequired = !!input.brief.avgVisualPlanning && input.brief.capabilityRequirements.some(requirement => (
    requirement.requirementKey === AVG_VISUAL_TEXT_CAPABILITY_V4 && requirement.mediaClass === 'text' && !requirement.required
  ))
  const authoredWithoutText = isTtrpgCompatibleOpeningTextFreeProfileV1(input.brief)
    && !input.brief.capabilityRequirements.some(r => r.required && r.mediaClass === 'text')
  if (!input.brief.avgRevision && !input.brief.avgAssembly && input.brief.avgSoundPlanning?.version !== 2 && !visualTextNotRequired && !authoredWithoutText && !input.readiness.text.ready) {
    blockerMessages.push(input.readiness.text.issue || '设置中的文本生成能力尚未就绪。')
  }
  const requiredMediaRequirementKeys = input.brief.capabilityRequirements
    .filter(requirement => requirement.required && ['image', 'music', 'sfx'].includes(requirement.mediaClass))
    .map(requirement => requirement.requirementKey)
  const image = input.brief.avgAssembly?.version === 3 ? input.brief.avgAssembly.image
    : input.brief.avgAssembly?.version === 2 ? input.brief.avgAssembly : null
  const retainedOnly = image?.imageRecovery?.rerunRequirementKeys.length === 0
  const requiresImage = !retainedOnly&&input.brief.capabilityRequirements
    .some(requirement => requirement.required && requirement.mediaClass === 'image')
  const requiresAudio = !input.brief.avgSoundPlanning && input.brief.capabilityRequirements
    .some(requirement => requirement.required && ['music', 'sfx'].includes(requirement.mediaClass))
  if (requiresImage && !input.readiness.image.ready && !input.readiness.mediaRelayReady) {
    blockerMessages.push(input.readiness.image.issue || '全局 Agnes 图片能力尚未就绪。')
  }
  if (requiresAudio && !input.readiness.mediaRelayReady) {
    blockerMessages.push(input.readiness.mediaRelayIssue || '商业音乐与音效可信中继尚未绑定。')
  }
  return {
    ready: blockerMessages.length === 0,
    blockerCode: blockerMessages.length === 0 ? null : 'capability-unbound',
    blockerMessages,
    requiredMediaRequirementKeys,
  }
}

/**
 * Read-only provider catalog for capability selection and blocker UI. Listing
 * it never resolves credentials or makes a provider request.
 */
export function listProductProductionMediaCapabilitiesV1(): ProductMediaProviderCapabilityV1[] {
  return listProductMediaProviderCapabilitiesV1()
}

function commandId(prefix: string): string {
  return `${prefix}.${crypto.randomUUID()}`
}

export interface TextOpenWorldCreatorStartInputV1 {
  instructionLocale?: import('../../i18n/catalog').LangCode
  scope: WorkspaceScope
  productionId: number
  briefRevision: number
  briefHash: string
  expectedStateRevision: number
  sourceLocator: TextOpenWorldCreatorSourceLocatorV1
  preflight: TextOpenWorldCreatorProductionPreflightV1
  confirmation: TextOpenWorldCreatorProductionPreflightConfirmationV1
  rightsBasis: TextOpenWorldSourceRightsBasisV1
  rightsNote: string
  authorizationNonce: string
  authorizedAt: number
}

/** Zero-write deterministic plan preview shown before the author starts. */
export async function previewTextOpenWorldCreatorProductionStartV1(
  input: TextOpenWorldCreatorStartInputV1,
): Promise<TextOpenWorldCreatorStartPreparationV1> {
  const state = useAIConfigStore.getState()
  return createTextOpenWorldCreatorStartPreparationV1({
    ...input,
    aiConfig: state.config,
    rememberApiKey: state.rememberApiKey,
  })
}

/** Repeats the full CAS and atomically freezes SourcePlan/Start/Plan/Build. */
export async function authorizeTextOpenWorldCreatorProductionStartV1(
  input: TextOpenWorldCreatorStartInputV1 & { expectedPlanHash: string },
  assertCommitAuthority?: () => Promise<void>,
): Promise<ProductProductionCommandReceiptV1> {
  const receipt = await executeProductProductionCommand({
    scope: input.scope,
    productionId: input.productionId,
    now: input.authorizedAt,
    assertCommitAuthority,
    command: {
      type: 'authorize-text-open-world-creator-start',
      ...(input.instructionLocale === undefined ? {} : { instructionLocale: input.instructionLocale }),
      commandId: 'text-open-world.start.' + input.confirmation.confirmationHash.slice(0, 16)
        + '.' + input.expectedPlanHash.slice(0, 12),
      expectedStateRevision: input.expectedStateRevision,
      briefRevision: input.briefRevision,
      briefHash: input.briefHash,
      sourceLocator: input.sourceLocator,
      preflight: input.preflight,
      confirmation: input.confirmation,
      rightsBasis: input.rightsBasis,
      rightsNote: input.rightsNote,
      authorizationNonce: input.authorizationNonce,
      expectedPlanHash: input.expectedPlanHash,
      authorizedAt: input.authorizedAt,
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_4cc48c93a5bd2237ed5317b4', '文字开放世界启动失败'))
  return receipt
}

export async function listProductProductionRecordsV1(
  scope: WorkspaceScope,
  allowedProducts: readonly ProductionProductKindV1[],
): Promise<ProductProductionRecordV1[]> {
  const owned = await resolveScope({ scope })
  const rows = await db.productProductions.where('workId').equals(owned.workId).toArray()
  const productions: ProductProductionRecordV1[] = []
  for (const row of rows) {
    if (allowedProducts.includes(row.productType)
      && await assertRecordInScope(owned, 'productProductions', row, { owner: 'work' })) productions.push(row)
  }
  return productions.sort((left, right) => right.updatedAt - left.updatedAt)
}

export async function listProductProductionWorkspaceV1(
  scopeInput: WorkspaceScope,
  allowedProducts: readonly ProductionProductKindV1[],
  option: { narrativePreview?: boolean } = {},
): Promise<{
  worldReleases: WorldReferenceCatalogEntry[]
  productions: ProductProductionRecordV1[]
}> {
  const scope = await resolveScope({ scope: scopeInput })
  const [worldReleases, productions] = await Promise.all([
    option.narrativePreview && allowedProducts.length === 1 && ['character-interaction', 'avg'].includes(allowedProducts[0])
      ? listWorldReferenceCatalog(scope) : listWorldReferenceCatalogV1(scope),
    listProductProductionRecordsV1(scope, allowedProducts),
  ])
  worldReleases.sort((left, right) => (
    right.reference.releaseVersion - left.reference.releaseVersion || right.createdAt - left.createdAt
  ))
  return { worldReleases, productions }
}

export async function consultProductProductionStartV1(input: {
  locale?: LangCode
  scope: WorkspaceScope
  worldReleaseId: number
  productType?: ProductionProductKindV1
}) {
  return suggestProductStartingPoints(input)
}

export async function compileProductProductionBriefV3(
  input: Parameters<typeof draftProductProductionBriefV3>[0],
) {
  return draftProductProductionBriefV3(input)
}

export async function createProductProductionWithBriefV1(input: {
  saltRidgeInstall?: SaltRidgeInstallPermit
  scope: WorkspaceScope
  worldReleaseId: number
  title: string
  brief: ProductProductionBriefV3
  authoringCommit?: { productionKey: string; commandId: string; assertCommitAuthority: () => Promise<void>; briefCommit: ProductBriefCommitV1 }
}): Promise<number> {
  const title = input.title.trim()
  if (!title) throw new SfProjectCopyError("/source_18bb3a98848f40a8da0bc8fe", '[product-production-service] 游戏标题不能为空')
  if (input.worldReleaseId !== input.brief.source.worldReleaseId) {
    throw new SfProjectCopyError("/source_8de0e2761eef79b5d0dfb31f", '[product-production-service] Brief 与所选冻结来源不一致')
  }
  await revalidateWorldSourcePurposeV1({
    worldReleaseId: input.worldReleaseId, expectedProjectId: input.scope.projectId, expectedWorldId: input.scope.worldId,
    purpose: input.brief.intent.productType, proof: input.brief.source.sourcePurpose,
  })
  const authority = input.authoringCommit
  const productionKey = authority?.productionKey ?? `productprod.${Date.now().toString(36)}.${crypto.randomUUID().slice(0, 8)}`
  const created = await executeProductProductionCommand({
    saltRidgeInstall: input.saltRidgeInstall,
    scope: input.scope,
    assertCommitAuthority: authority?.assertCommitAuthority,
    command: {
      type: 'create-intent', commandId: authority ? productionKey + '.intent' : commandId('intent'), productionKey,
      productType: input.brief.intent.productType,
      worldReleaseId: input.worldReleaseId, userText: title,
    },
  })
  const saved = await executeProductProductionCommand({
    saltRidgeInstall: input.saltRidgeInstall,
    scope: input.scope, productionId: created.productionId,
    assertCommitAuthority: authority?.assertCommitAuthority,
    briefCommit: authority?.briefCommit,
    command: {
      type: 'save-brief-revision', commandId: authority?.commandId ?? commandId('brief'), expectedStateRevision: 0,
      parentRevision: null, brief: input.brief,
    },
  })
  if (!saved.ok) throw productionCommandError(saved, new ProjectCopyText('/source_87aea4d510c3f6272013bea8', 'Brief 保存失败'))
  return created.productionId
}

/**
 * Builds a reviewable replacement for a legacy commercial text-adventure
 * Brief whose frozen image count predates the current recommendation floor.
 * This is deliberately pure: the author must save the revision and then
 * authorize a new Build in two separate commands.
 */
export function draftTextAdventureCommercialMediaRepairV1(
  details: ProductProductionDetailsV1,
): ProductProductionBriefV3 {
  if (details.production.productType !== 'text-adventure'
    || details.production.status !== 'stopped'
    || details.build?.status !== 'cancelled'
    || !details.brief) {
    throw new SfProjectCopyError("/source_439deb1659d704db52cf19d0", '[product-production-service] 只有已取消的文字冒险 Build 可以生成商业媒资修订 Brief')
  }
  const brief = parseProductProductionBriefV3(details.brief.briefJson)
  if (brief.qualityProfile !== 'commercial-candidate' || !brief.textAdventure) {
    throw new SfProjectCopyError("/source_21166380488c14487ab2355c", '[product-production-service] 当前 Brief 不是商业文字冒险')
  }
  const minimum = minimumTextAdventureCommercialImageCountV1(brief.textAdventure.media.mode)
  if (minimum === 0 || brief.media.imageCount >= minimum) {
    throw new SfProjectCopyError("/source_2dfb6566eae89722a6fa1cb7", '[product-production-service] 当前 Brief 已满足商业媒资底线，无需自动修订')
  }
  return parseProductProductionBriefV3({
    ...brief,
    media: { ...brief.media, imageCount: minimum },
    productionBudget: {
      ...brief.productionBudget,
      maximumMediaCalls: Math.max(
        brief.productionBudget.maximumMediaCalls,
        minimum + brief.media.musicTrackCount + brief.media.sfxCount,
      ),
    },
  })
}

/**
 * Upgrades a stopped legacy commercial candidate to the minimum envelope used
 * by the current one-hour flagship pipeline. This is a reviewable Brief only:
 * the cancelled Build and its paid-attempt evidence remain immutable, and a
 * new Build still requires the normal save + authorize commands.
 */
export function draftTextAdventureCommunityCandidateRepairV1(
  details: ProductProductionDetailsV1,
): ProductProductionBriefV3 {
  if (details.production.productType !== 'text-adventure'
    || details.production.status !== 'stopped'
    || details.build?.status !== 'cancelled'
    || !details.brief) {
    throw new SfProjectCopyError("/source_3a9f10fb84d27e3574d31173", '[product-production-service] 只有已取消的文字冒险 Build 可以生成社区候选修订 Brief')
  }
  const brief = parseProductProductionBriefV3(details.brief.briefJson)
  if (brief.qualityProfile !== 'commercial-candidate' || !brief.textAdventure) {
    throw new SfProjectCopyError("/source_21166380488c14487ab2355c", '[product-production-service] 当前 Brief 不是商业文字冒险')
  }
  const minimumImages = minimumTextAdventureCommercialImageCountV1(brief.textAdventure.media.mode)
  const targetEndingCount = Math.max(
    3, brief.scale.targetEndingCount, brief.textAdventure.narrative.targetEndingCount,
  )
  const repairedContent = parseProductProductionBriefV3({
    ...brief,
    scale: {
      ...brief.scale,
      scope: brief.scale.scope === 'scene' ? 'short-arc' : brief.scale.scope,
      targetPlayMinutes: Math.max(60, brief.scale.targetPlayMinutes),
      targetWordCount: Math.max(10_000, brief.scale.targetWordCount),
      targetEndingCount,
    },
    textAdventure: {
      ...brief.textAdventure,
      narrative: {
        ...brief.textAdventure.narrative,
        targetRegionCount: Math.max(2, brief.textAdventure.narrative.targetRegionCount),
        targetAreaCount: Math.max(4, brief.textAdventure.narrative.targetAreaCount),
        targetLocationCount: Math.max(8, brief.textAdventure.narrative.targetLocationCount),
        targetSceneCount: Math.max(12, brief.textAdventure.narrative.targetSceneCount),
        targetSideQuestCount: Math.max(3, brief.textAdventure.narrative.targetSideQuestCount),
        targetAmbientEventCount: Math.max(4, brief.textAdventure.narrative.targetAmbientEventCount),
        targetEndingCount,
        minimumDistinctRoutes: Math.max(2, brief.textAdventure.narrative.minimumDistinctRoutes),
      },
    },
    media: { ...brief.media, imageCount: Math.max(minimumImages, brief.media.imageCount) },
  })
  const floor = textAdventureProductionBudgetFloorV1(repairedContent)
  return parseProductProductionBriefV3({
    ...repairedContent,
    productionBudget: {
      ...repairedContent.productionBudget,
      maximumModelCalls: Math.max(
        repairedContent.productionBudget.maximumModelCalls,
        floor.minimumModelCalls,
      ),
      maximumInputTokens: Math.max(
        repairedContent.productionBudget.maximumInputTokens,
        floor.minimumInputTokens,
      ),
      maximumOutputTokens: Math.max(
        repairedContent.productionBudget.maximumOutputTokens,
        floor.minimumOutputTokens,
      ),
      maximumDurationMs: Math.max(
        repairedContent.productionBudget.maximumDurationMs,
        floor.minimumDurationMs,
      ),
      maximumMediaCalls: Math.max(
        repairedContent.productionBudget.maximumMediaCalls,
        repairedContent.media.imageCount
          + repairedContent.media.musicTrackCount + repairedContent.media.sfxCount,
      ),
    },
  })
}

export function isTextAdventureCommunityCandidateRepairRequiredV1(
  details: ProductProductionDetailsV1,
): boolean {
  try {
    const current = parseProductProductionBriefV3(details.brief?.briefJson ?? '')
    const repaired = draftTextAdventureCommunityCandidateRepairV1(details)
    return current.scale.targetPlayMinutes !== repaired.scale.targetPlayMinutes
      || current.scale.targetWordCount !== repaired.scale.targetWordCount
      || current.scale.targetEndingCount !== repaired.scale.targetEndingCount
      || current.media.imageCount !== repaired.media.imageCount
      || current.productionBudget.maximumModelCalls !== repaired.productionBudget.maximumModelCalls
      || current.productionBudget.maximumInputTokens !== repaired.productionBudget.maximumInputTokens
      || current.productionBudget.maximumOutputTokens !== repaired.productionBudget.maximumOutputTokens
      || current.productionBudget.maximumMediaCalls !== repaired.productionBudget.maximumMediaCalls
      || current.textAdventure?.narrative.targetSceneCount
        !== repaired.textAdventure?.narrative.targetSceneCount
  } catch {
    return false
  }
}

/** Saves a candidate revision on the same stopped Production lineage. */
export async function saveStoppedProductProductionBriefRevisionV1(input: {
  scope: WorkspaceScope
  details: ProductProductionDetailsV1
  brief: ProductProductionBriefV3
}): Promise<void> {
  if (input.details.production.status !== 'stopped'
    || input.details.build?.status !== 'cancelled'
    || !input.details.brief) {
    throw new SfProjectCopyError("/source_9b7797ae8a888670df762bfc", '[product-production-service] 当前 Production 没有可修订的已取消 Build')
  }
  if (input.brief.intent.productType !== input.details.production.productType
    || input.brief.source.worldReleaseId !== input.details.brief.sourceWorldReleaseId
    || input.brief.source.worldContentHash !== input.details.brief.sourceWorldContentHash) {
    throw new SfProjectCopyError("/source_568dbfeead6552b901b1fd0f", '[product-production-service] Brief 修订不得静默更换产品或冻结世界来源')
  }
  const receipt = await executeProductProductionCommand({
    scope: input.scope,
    productionId: input.details.production.id!,
    command: {
      type: 'save-brief-revision', commandId: commandId('brief-repair'),
      expectedStateRevision: input.details.production.stateRevision,
      parentRevision: input.details.brief.revision,
      brief: input.brief,
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_7aff2bff821e73e7dced5ee8', 'Brief 修订保存失败'))
}

export async function authorizeProductProductionStartV1(input: {
  scope: WorkspaceScope
  details: ProductProductionDetailsV1
  locale?: LangCode
  authority?: { commandId: string; assertMayCommit: () => Promise<void> }
}): Promise<void> {
  const locale = input.locale === undefined ? undefined : parseProductInstructionLocaleV1(input.locale)
  const brief = input.details.brief
  if (!brief) throw new SfProjectCopyError("/source_3e8d2add992edd929d3b4f97", '[product-production-service] 缺少当前 Brief')
  const parsedBrief = parseProductProductionBriefV3(brief.briefJson)
  const productionId = input.details.production.id!
  let expectedStateRevision = input.details.production.stateRevision
  let briefRevision = brief.revision
  let briefHash = brief.briefHash
  if (parsedBrief.avgSoundPlanning) {
    await (await import('../avg/sound-planning-workspace')).assertAvgSoundPreparationMatchesBriefV1({
      scope: input.scope, productionId: input.details.production.id!, brief: parsedBrief,
    })
  }
  const readiness = evaluateProductProductionAuthorizationReadinessV1({
    brief: parsedBrief,
    readiness: inspectProductProductionCapabilityReadinessV1({ projectId: input.scope.projectId }),
  })
  if (!readiness.ready) {
    throw ((sfErrorP010) => new SfProjectCopyError("/source_a4490b41f50cb5bcf04433cd", `[product-production-service] capability-unbound: ${sfErrorP010}`, {p0: sfErrorP010}))(`${(readiness.blockerMessages.join('；'))}`)
  }
  if (locale !== undefined && locale !== (parsedBrief.instructionLocale ?? 'zh-CN')) {
    const [currentProduction, currentBrief] = await Promise.all([
      db.productProductions.get(productionId),
      db.productProductionBriefs.where('[productionId+revision]').equals([productionId, briefRevision]).first(),
    ])
    if (!currentProduction || !currentBrief || currentProduction.status !== 'brief-ready'
      || currentProduction.stateRevision !== expectedStateRevision || currentProduction.currentBriefRevision !== briefRevision
      || currentBrief.status !== 'draft' || currentBrief.briefHash !== briefHash || currentBrief.briefJson !== brief.briefJson
      || !await assertRecordInScope(input.scope, 'productProductions', currentProduction, { owner: 'work' })
      || !await assertRecordInScope(input.scope, 'productProductionBriefs', currentBrief, { owner: 'work' })) {
      throw new ProductProductionUiError(notice('instructionStartChanged'))
    }
    // Explicit Start owns this technical revision. It preserves all authored
    // fields and freezes a new SourcePlan instead of modifying an old Brief.
    const { instructionLocale: _previousLocale, ...content } = parsedBrief
    const localizedBrief: ProductProductionBriefV3 = locale === 'zh-CN' ? content : { ...content, instructionLocale: locale }
    const saved = await executeProductProductionCommand({
      scope: input.scope, productionId,
      command: { type: 'save-brief-revision', commandId: commandId('brief-language'),
        expectedStateRevision, parentRevision: briefRevision, brief: localizedBrief },
    })
    if (!saved.ok) throw new ProductProductionUiError(notice('instructionStartPreparationFailed'), saved.result.message ?? saved.errorCode)
    const revision = saved.result.briefRevision, hash = saved.result.briefHash
    if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 1
      || typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) {
      throw new ProductProductionUiError(notice('instructionStartReceiptInvalid'))
    }
    expectedStateRevision = saved.stateRevision
    briefRevision = revision
    briefHash = hash
  }
  const receipt = await executeProductProductionCommand({
    scope: input.scope, productionId,
    assertCommitAuthority: input.authority?.assertMayCommit,
    command: {
      type: 'authorize-start', commandId: input.authority?.commandId ?? commandId('authorize'),
      expectedStateRevision,
      briefRevision, briefHash,
      authorizationNonce: `author.${crypto.randomUUID()}`,
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_d02e67e9a72ba5dadb4201f7', '授权失败'))
}

function readUnresolvedProductPauseReservationsV1(build: ProductBuildRecordV1) {
  let failure: Record<string, unknown>
  try {
    const parsed = JSON.parse(build.failureJson) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new SfProjectCopyError2("/source_f1234d75178d892a133a4103", 'invalid')
    failure = parsed as Record<string, unknown>
  } catch {
    throw new SfProjectCopyError('/source_a81003c738db4a44830ef0ad', '[product-production-service] 暂停恢复证据损坏')
  }
  if (failure.code !== 'pause-provider-result-unknown') return { requiresAccounting: false, reservations: [] }
  if (!Array.isArray(failure.pausedProviderReservations) || failure.pausedProviderReservations.length < 1) {
    throw new SfProjectCopyError('/source_5ea77f59af0a2dea78986ae7', '[product-production-service] 暂停 reservation 证据损坏')
  }
  assertProductProductionBudgetLedgerV1(build.budgetLedgerJson)
  const ledger = build.budgetLedgerJson === '{}' || !build.budgetLedgerJson.trim()
    ? { version: 2, attempts: [] }
    : JSON.parse(build.budgetLedgerJson) as {
        version: number
        attempts?: Array<Record<string, unknown> & { usage?: ProductProductionTaskUsageV1 | null }>
      }
  const currentAttempts = ledger.version === 2 && Array.isArray(ledger.attempts) ? ledger.attempts : []
  const reservations = (failure.pausedProviderReservations as unknown[]).flatMap((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw ((sfErrorP09) => new SfProjectCopyError2("/source_10e84d4ed66fd2842b596a79", `[product-production-service] 暂停 reservation #${sfErrorP09} 损坏`, {p0: sfErrorP09}))(`${(index + 1)}`)
    }
    const reservation = value as Record<string, unknown>
    if (typeof reservation.taskKey !== 'string'
      || !Number.isSafeInteger(reservation.runId) || Number(reservation.runId) < 1
      || !Number.isSafeInteger(reservation.attempt) || Number(reservation.attempt) < 1
      || !Number.isSafeInteger(reservation.controlEpoch) || Number(reservation.controlEpoch) < 0) {
      throw ((sfErrorP08) => new SfProjectCopyError2("/source_ae186c3c01180c556a25d0d7", `[product-production-service] 暂停 reservation #${sfErrorP08} 身份损坏`, {p0: sfErrorP08}))(`${(index + 1)}`)
    }
    const matchingAttempts = currentAttempts.filter(current => (
      current.runId === reservation.runId && current.attempt === reservation.attempt
    ))
    if (matchingAttempts.length > 1) {
      throw ((sfErrorP07) => new SfProjectCopyError2("/source_ddcde5735e588a15703c079d", `[product-production-service] 暂停 reservation #${sfErrorP07} 重复封账`, {p0: sfErrorP07}))(`${(index + 1)}`)
    }
    const current = matchingAttempts[0]
    if (!current) {
      throw ((sfErrorP06) => new SfProjectCopyError2("/source_8a9d5025dcc344fe88b7017c", `[product-production-service] 暂停 reservation #${sfErrorP06} 缺少精确封账证据`, {p0: sfErrorP06}))(`${(index + 1)}`)
    }
    if (current.taskKey !== reservation.taskKey
      || current.runId !== reservation.runId
      || current.attempt !== reservation.attempt
      || current.controlEpoch !== reservation.controlEpoch) {
      throw ((sfErrorP05) => new SfProjectCopyError2("/source_4d3693eceb45ed6fd0f3f6bd", `[product-production-service] 暂停 reservation #${sfErrorP05} 与当前账本不一致`, {p0: sfErrorP05}))(`${(index + 1)}`)
    }
    if (current.usageKnown !== true && current.usageKnown !== false) {
      throw ((sfErrorP04) => new SfProjectCopyError2("/source_632b13f67ebe05a21fc7ccf9", `[product-production-service] 暂停 reservation #${sfErrorP04} 当前账本损坏`, {p0: sfErrorP04}))(`${(index + 1)}`)
    }
    if (current.usageKnown) return []
    const upperBoundUsage = current.usage
    if (!upperBoundUsage || typeof upperBoundUsage !== 'object' || Array.isArray(upperBoundUsage)) {
      throw ((sfErrorP03) => new SfProjectCopyError2("/source_940a8c1c1daf7f6c2de497c3", `[product-production-service] 暂停 reservation #${sfErrorP03} 缺少冻结预留上限`, {p0: sfErrorP03}))(`${(index + 1)}`)
    }
    return [{
      taskKey: reservation.taskKey,
      runId: Number(reservation.runId),
      attempt: Number(reservation.attempt),
      controlEpoch: Number(reservation.controlEpoch),
      upperBoundUsage,
    }]
  })
  return { requiresAccounting: true, reservations }
}

/** The workbench and external author confirmation use the same legacy projection and ledger. */
export async function readProductProductionPausedResumeV1(scope: WorkspaceScope, before: ProductBuildRecordV1 & { id: number }) {
  const after = await prepareLegacyPausedProductBuildV1(scope, before)
  return { before, after, ...readUnresolvedProductPauseReservationsV1(after) }
}

export async function setProductProductionPausedV1(input: {
  scope: WorkspaceScope
  production: ProductProductionRecordV1
  build?: ProductBuildRecordV1 | null
  pausedReservationDisposition?: 'confirmed-not-charged' | 'charge-reservation-upper-bound'
  contentRevision?: import('../types').TextAdventureContentRevisionV1
  openWorldContentRevision?: import('../types').TextOpenWorldContentRevisionV1
}, authority?: {
  commandId: string
  assertCommitAuthority: () => Promise<void>
  approvedPausedBuild: ApprovedProductPausedBuildV1
}): Promise<'paused' | 'resumed'> {
  const build = authority?.approvedPausedBuild.after
    ?? (input.build ? await prepareLegacyPausedProductBuildV1(input.scope, input.build) : null)
  const paused = input.production.status === 'paused'
  if ((input.contentRevision || input.openWorldContentRevision) && !paused) throw new SfProjectCopyError("/source_b31212b04c6400651848bc4e", '[product-production-service] 请先暂停制作再修订内容')
  const openWorldContentRevision = input.openWorldContentRevision ?? (paused && build && input.production.productType === 'text-open-world'
    ? (await import('../open-world/production-content-revision')).pendingTextOpenWorldRevisionV1(build.failureJson) : undefined)
  let pausedReservationDispositions: Extract<
    import('../types').ProductProductionCommandV1,
    { type: 'resume' }
  >['pausedReservationDispositions']
  if (paused && build?.status === 'paused') {
    const { requiresAccounting, reservations } = readUnresolvedProductPauseReservationsV1(build)
    const disposition = input.pausedReservationDisposition
    if (!requiresAccounting && disposition) {
      throw new SfProjectCopyError('/source_a258a2a7869fef1b6ece87c8', '[product-production-service] 普通暂停没有待结算 provider reservation')
    }
    if (reservations.length && !disposition) {
      throw new SfProjectCopyError("/source_a288fd6a049d5b3bc249d8da", '[product-production-service] 恢复前请先结算暂停时仍在途的供应商请求')
    }
    if (reservations.length && disposition) {
      pausedReservationDispositions = reservations.map(({ taskKey, runId, attempt, controlEpoch }) => ({
        taskKey, runId, attempt, controlEpoch, disposition,
      }))
    }
  }
  const receipt = await executeProductProductionCommand({
    scope: input.scope, productionId: input.production.id!,
    assertCommitAuthority: authority?.assertCommitAuthority, approvedPausedBuild: authority?.approvedPausedBuild,
    command: paused
      ? {
          type: 'resume',
          commandId: authority?.commandId ?? commandId('resume'),
          expectedStateRevision: input.production.stateRevision,
          ...(pausedReservationDispositions ? { pausedReservationDispositions } : {}),
          ...(input.contentRevision ? { contentRevision: input.contentRevision } : {}),
          ...(openWorldContentRevision ? { openWorldContentRevision } : {}),
        }
      : {
          type: 'pause', commandId: commandId('pause'), expectedStateRevision: input.production.stateRevision,
          reason: getProjectCopy().text('/source_d95a4d1d0859e793cb3a82c0'),
        },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_f587eadb4692440d593998a0', '状态切换失败'))
  return paused ? 'resumed' : 'paused'
}

export async function stopProductProductionV1(input: {
  scope: WorkspaceScope
  production: ProductProductionRecordV1
}, authority?: { commandId: string; assertCommitAuthority: () => Promise<void> }): Promise<void> {
  const receipt = await executeProductProductionCommand({
    scope: input.scope, productionId: input.production.id!,
    assertCommitAuthority: authority?.assertCommitAuthority,
    command: {
      type: 'stop', commandId: authority?.commandId ?? commandId('stop'), expectedStateRevision: input.production.stateRevision,
      retention: 'keep-build',
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_166eff44414383e6d3499a57', '停止失败'))
}

export async function archiveProductProductionV1(input: {
  scope: WorkspaceScope
  production: ProductProductionRecordV1
}): Promise<void> {
  const receipt = await executeProductProductionCommand({
    scope: input.scope, productionId: input.production.id!,
    command: {
      type: 'archive', commandId: commandId('archive'),
      expectedStateRevision: input.production.stateRevision,
      reason: getProjectCopy().text('/source_46d09f41f6a76e9c94bb4083'),
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_793283cb8a0b06c5b5799020', '归档失败'))
}

export async function restoreArchivedProductProductionV1(input: {
  scope: WorkspaceScope
  production: ProductProductionRecordV1
}): Promise<void> {
  const receipt = await executeProductProductionCommand({
    scope: input.scope, productionId: input.production.id!,
    command: {
      type: 'restore', commandId: commandId('restore'),
      expectedStateRevision: input.production.stateRevision,
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_6129db8380456b0d167886ae', '恢复归档失败'))
}

type ProductProductionBlockerInput = {
  saltRidgeInstall?: SaltRidgeInstallPermit
  scope: WorkspaceScope
  details: ProductProductionDetailsV1
  afterCapabilityChange?: boolean
  repairNote?: string
  authorDraftJson?: string
  originalResponseSource?: import('../types').ProductProductionBlockerResolutionV1['originalResponseSource']
  unknownResultDisposition?: 'confirmed-not-charged' | 'charge-reservation-upper-bound'
}

export function prepareProductProductionBlockerResolutionV1(input: ProductProductionBlockerInput): {
  blockerKey: string; resolution: import('../types').ProductProductionBlockerResolutionV1
} {
  if (!input.details.build || !canRetryProductProductionBlockerV1(input.details)) {
    throw new SfProjectCopyError("/source_4bd8a08b62ac88ec6a539aa2", '[product-production-service] 当前 Build 没有可重试 blocker')
  }
  const taskKey = readProductProductionRecoveryTaskKeyV1(input.details.build.failureJson)
  const blockerKey = taskKey ?? 'build-recovery'
  const repairNote = input.repairNote?.trim() || undefined
  const authorDraftJson = input.authorDraftJson?.trim() || undefined
  if (input.originalResponseSource && (!authorDraftJson || input.details.production.productType !== 'ttrpg'
    || input.afterCapabilityChange || input.unknownResultDisposition)) throw new SfProjectCopyError("/source_b7ddbf7cf4d78573ef69fdeb", '[product-production-service] 原回答来源只用于已核对的明确作者修订，不能混用其他费用或能力处置')
  if (repairNote || authorDraftJson) {
    if (!taskKey) throw new SfProjectCopyError("/source_0f9c152ba77f5c75391e85f3", '[product-production-service] 当前 blocker 不支持作者引导修复')
    const policy = inspectProductProductionBuildRecoveryPolicyV1({
      productType: input.details.production.productType,
      planJson: input.details.build.planJson,
      taskKey,
    })
    if (repairNote && !policy.repairNoteAllowed) {
      throw new SfProjectCopyError("/source_d2b1ac655ec027f0d4e8a64d", '[product-production-service] 当前任务不支持作者修复要求')
    }
    if (authorDraftJson && !policy.authorDraftAllowed) {
      throw new SfProjectCopyError("/source_69d4fe1d5b59a9f8efec4068", '[product-production-service] 当前任务不支持作者完整 JSON 修订')
    }
  }
  let unknownResultReservation: {
    runId: number
    attempt: number
    controlEpoch: number
    disposition: 'confirmed-not-charged' | 'charge-reservation-upper-bound'
  } | undefined
  let failure: Record<string, unknown> = {}
  try {
    const parsed = JSON.parse(input.details.build.failureJson) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      failure = parsed as Record<string, unknown>
    }
  } catch { /* command boundary will reject corrupt failure evidence */ }
  const providerReservationFailure = productProductionFailureNeedsProviderAccountingV1(input.details.build)
  if (providerReservationFailure && !input.originalResponseSource) {
    if (!input.unknownResultDisposition) {
      throw failure.code === 'provider-response-uncheckpointed'
        ? new SfProjectCopyError('/source_fd07df2f45abd108caeed662', '[product-production-service] 已收到供应商响应证据；请按冻结预留上限封账后重试')
        : new SfProjectCopyError('/source_45268f2c193aead8ed793562', '[product-production-service] 结果未知；请先确认供应商是否计费')
    }
    if (failure.code === 'provider-response-uncheckpointed'
      && input.unknownResultDisposition !== 'charge-reservation-upper-bound') {
      throw new SfProjectCopyError("/source_bab86dd45bddc3452be69fc6", '[product-production-service] 已收到供应商响应证据，不能声明为未计费')
    }
    const provenance = failure.failureProvenance != null
      && typeof failure.failureProvenance === 'object'
      && !Array.isArray(failure.failureProvenance)
      ? failure.failureProvenance as Record<string, unknown>
      : null
    if (!provenance
      || !Number.isSafeInteger(provenance.runId) || Number(provenance.runId) < 1
      || !Number.isSafeInteger(provenance.attempt) || Number(provenance.attempt) < 1
      || !Number.isSafeInteger(provenance.controlEpoch) || Number(provenance.controlEpoch) < 0) {
      throw new SfProjectCopyError("/source_4fc5924dde223b20ef96fe00", '[product-production-service] unknown-result 缺少可核对的 Run/attempt/epoch')
    }
    unknownResultReservation = {
      runId: Number(provenance.runId),
      attempt: Number(provenance.attempt),
      controlEpoch: Number(provenance.controlEpoch),
      disposition: input.unknownResultDisposition,
    }
  } else if (input.unknownResultDisposition) {
    throw new SfProjectCopyError("/source_43b7ab2d675405b1ff721bae", '[product-production-service] 当前 blocker 不存在待结算 provider reservation')
  }
  return { blockerKey, resolution: {
    action: authorDraftJson ? 'author-edit' : input.afterCapabilityChange ? 'change-capability' : 'retry',
    ...(authorDraftJson ? { authorDraftJson } : {}),
    ...(input.originalResponseSource ? { originalResponseSource: input.originalResponseSource } : {}),
    ...(unknownResultReservation ? { unknownResultReservation } : {}),
    note: repairNote || (input.afterCapabilityChange ? getProjectCopy().text('/source_0c6154e55858c8451aefbe53') : getProjectCopy().text('/source_a4209dceb4d66b052aa361e8')),
  } }
}

type ApprovedProductionCommandV1 = {
  commandId: string
  assertCommitAuthority: () => Promise<void>
}

export async function retryProductProductionBlockerV1(input: ProductProductionBlockerInput, authority?: ApprovedProductionCommandV1): Promise<
  | 'provider-actual-charge'
  | 'author-confirmed-not-charged'
  | 'author-charged-reservation-upper-bound'
  | null
> {
  const change = prepareProductProductionBlockerResolutionV1(input)
  const receipt = await executeProductProductionCommand({
    saltRidgeInstall: input.saltRidgeInstall,
    scope: input.scope, productionId: input.details.production.id!,
    assertCommitAuthority: authority?.assertCommitAuthority,
    approvedBlockerBuild: authority ? input.details.build! : undefined,
    command: {
      type: 'resolve-blocker', commandId: authority?.commandId ?? commandId('resolve-blocker'),
      expectedStateRevision: input.details.production.stateRevision, ...change,
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_62357ba851ce093b7c56c35a', 'blocker 重试失败'))
  const accounting = receipt.result.unknownResultAccounting
  if (accounting == null) return null
  if (!accounting || typeof accounting !== 'object' || Array.isArray(accounting)) {
    throw new SfProjectCopyError("/source_4081e73b0fa7787c0aa33264", '[product-production-service] unknown-result 结算回执损坏')
  }
  const effectiveDisposition = (accounting as Record<string, unknown>).effectiveDisposition
  if (effectiveDisposition !== 'provider-actual-charge'
    && effectiveDisposition !== 'author-confirmed-not-charged'
    && effectiveDisposition !== 'author-charged-reservation-upper-bound') {
    throw new SfProjectCopyError("/source_b579fbacac19f370a1ff95c2", '[product-production-service] unknown-result 结算回执缺少有效处置')
  }
  return effectiveDisposition
}

export function isChatSituationDecisionBlockerV1(details: ProductProductionDetailsV1): boolean {
  return details.production.productType === 'character-interaction'
    && details.build?.status === 'recovery-required'
    && productProductionFailureTaskKey(details.build) === 'content.chat-author-gate'
}

interface ChatProductionConfirmationAuthorityV1 {
  commandId: string
  assertCommitAuthority: () => Promise<void>
}

export async function confirmChatSituationDecisionV1(input: {
  scope: WorkspaceScope; details: ProductProductionDetailsV1
  candidatesHash: string; sourceHash: string; selectedOptionKey: string
  authority?: ChatProductionConfirmationAuthorityV1
}) {
  if (!isChatSituationDecisionBlockerV1(input.details)) throw new SfProjectCopyError("/source_780db3f17eebed24f9e06cac", '当前制作没有待选择的初始情境')
  const receipt = await executeProductProductionCommand({scope: input.scope, productionId: input.details.production.id!,
    assertCommitAuthority: input.authority?.assertCommitAuthority, command: {
    type: 'resolve-blocker', commandId: input.authority?.commandId ?? commandId('chat-situation-selection'),
    expectedStateRevision: input.details.production.stateRevision, blockerKey: 'content.chat-author-gate',
    resolution: {action: 'confirm-chat-situation', note: getProjectCopy().text('/source_0efbc41dc53842bf9e93205a'),
      chatSituation: {candidatesHash: input.candidatesHash, sourceHash: input.sourceHash, selectedOptionKey: input.selectedOptionKey}},
  }})
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_8f73a519e8340b61f680681c', '初始情境选择失败'))
  return receipt
}

export function isChatMediaDecisionBlockerV1(details: ProductProductionDetailsV1): boolean {
  return details.production.productType === 'character-interaction'
    && details.build?.status === 'recovery-required'
    && productProductionFailureTaskKey(details.build) === 'media.chat-author-gate'
}

export async function confirmChatMediaDecisionV1(input: {
  scope: WorkspaceScope; details: ProductProductionDetailsV1; decision: ChatMediaProductionDecisionV1
  authority?: ChatProductionConfirmationAuthorityV1
}) {
  if (!isChatMediaDecisionBlockerV1(input.details)) throw new SfProjectCopyError("/source_fd97a0314b5296678c1c61d3", '当前制作没有待确认的图片')
  const receipt = await executeProductProductionCommand({scope: input.scope, productionId: input.details.production.id!,
    assertCommitAuthority: input.authority?.assertCommitAuthority, command: {
    type: 'resolve-blocker', commandId: input.authority?.commandId ?? commandId('chat-media-selection'), expectedStateRevision: input.details.production.stateRevision,
    blockerKey: 'media.chat-author-gate', resolution: {action: 'confirm-chat-media',
      note: getProjectCopy().text('/source_9b717971d6bebaa30f08d7e5'), chatMedia: input.decision},
  }})
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_8234889fb0dd34e3dd588f1a', '图片确认失败'))
  return receipt
}

export async function resolveTextAdventureSourceDecisionV1(input: {
  scope: WorkspaceScope
  details: ProductProductionDetailsV1
  action: 'accept-product-private-expansion' | 'cancel'
  note: string
}, authority?: ApprovedProductionCommandV1): Promise<void> {
  if (!input.details.build || !isTextAdventureSourceDecisionBlockerV1(input.details)) {
    throw new SfProjectCopyError("/source_42b6f5bf96dcd8fafb88d15c", '[product-production-service] 当前 Build 没有待作者处理的来源决策')
  }
  const receipt = await executeProductProductionCommand({
    scope: input.scope,
    productionId: input.details.production.id!,
    assertCommitAuthority: authority?.assertCommitAuthority,
    approvedBlockerBuild: authority ? input.details.build : undefined,
    command: {
      type: 'resolve-blocker', commandId: authority?.commandId ?? commandId('source-decision'),
      expectedStateRevision: input.details.production.stateRevision,
      blockerKey: 'source.author-gate',
      resolution: { action: input.action, note: input.note.trim() },
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_ae7a64d400973c3048dc715c', '来源决策失败'))
}

export async function retryTextAdventureSourceReviewV1(input: {
  scope: WorkspaceScope
  details: ProductProductionDetailsV1
}, authority?: ApprovedProductionCommandV1): Promise<void> {
  if (!input.details.build || !isTextAdventureSourceDecisionBlockerV1(input.details)) {
    throw new SfProjectCopyError("/source_75246aa3b1bfe6e578dc2583", '[product-production-service] 当前 Build 没有可重新审查的来源结论')
  }
  const receipt = await executeProductProductionCommand({
    scope: input.scope,
    productionId: input.details.production.id!,
    assertCommitAuthority: authority?.assertCommitAuthority,
    approvedBlockerBuild: authority ? input.details.build : undefined,
    command: {
      type: 'resolve-blocker', commandId: authority?.commandId ?? commandId('source-review-retry'),
      expectedStateRevision: input.details.production.stateRevision,
      blockerKey: 'content.source-sufficiency',
      resolution: {
        action: 'retry',
        note: getProjectCopy().text('/source_b13cf71b76acaa26517047af'),
      },
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_74c83b806e3df5de0e9eb379', '来源重新审查失败'))
}

export async function resolveTextAdventureMediaAnchorDecisionV1(input: {
  scope: WorkspaceScope
  details: ProductProductionDetailsV1
  action: 'confirm-character-anchors' | 'cancel'
  note: string
}, authority?: ApprovedProductionCommandV1): Promise<void> {
  if (!input.details.build || !isTextAdventureMediaAnchorBlockerV1(input.details)) {
    throw new SfProjectCopyError("/source_0c84131d5c8f5565e0553f9f", '[product-production-service] 当前 Build 没有待作者处理的角色视觉锚点')
  }
  const receipt = await executeProductProductionCommand({
    scope: input.scope,
    productionId: input.details.production.id!,
    assertCommitAuthority: authority?.assertCommitAuthority,
    approvedBlockerBuild: authority ? input.details.build : undefined,
    command: {
      type: 'resolve-blocker', commandId: authority?.commandId ?? commandId('media-anchor-decision'),
      expectedStateRevision: input.details.production.stateRevision,
      blockerKey: 'media.anchor-author-gate',
      resolution: { action: input.action, note: input.note.trim() },
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_cb9ba55e2f7790987302d90a', '角色视觉锚点决策失败'))
}

export async function readProductProductionProgressV1(input: {
  scope: WorkspaceScope
  productionId: number
}): Promise<ProductProductionSchedulerProjectionV1> {
  return projectProductProductionSchedulerV1(input)
}

/** Re-seal a terminal Build after a trusted project import remapped local IDs.
 * This path is deterministic and never resolves or calls an AI/media provider. */
export async function recoverImportedProductProductionProofsV1(input: {
  assertCommitAuthority?: () => Promise<void>
  scope: WorkspaceScope
  productionId: number
}): Promise<ProductProductionSchedulerProjectionV1> {
  return recoverImportedProductProductionProofsCoreV1(input)
}

/**
 * Formal production entry. It reuses the existing global/task-routed AI
 * configuration and only freezes non-secret provider identity in the Build.
 * No production-scoped API key form or secret copy is allowed here.
 */
export async function runAuthorizedProductProductionV1(input: {
  scope: WorkspaceScope
  productionId: number
  signal?: AbortSignal
  onProgress?: (projection: ProductProductionSchedulerProjectionV1) => void | Promise<void>
  assertMayRunTask?: () => Promise<void>
  execution?: 'next-ready' | 'until-blocked'
}): Promise<ProductProductionSchedulerProjectionV1> {
  input = { ...input, scope: structuredClone(input.scope) }
  const scope = await resolveScope({ scope: input.scope })
  await input.assertMayRunTask?.()
  const details = await readProductProductionDetailsV1(scope, input.productionId)
  if (!details.brief || !details.build) throw new SfProjectCopyError("/source_075c334814787b37a2cfb54b", '[product-production-service] Production 尚未授权 Build')
  if (details.executionBrief?.avgSoundPlanning) {
    return (await import('../avg/sound-production-service')).runAvgSoundProductionV1({
      ...input, scope, expectedBuildId: details.build.id!,
    })
  }
  if (!['producing', 'preview-ready'].includes(details.production.status)) {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_d373687db7b1e5ee56a0e193", `[product-production-service] Production 状态 ${sfErrorP02} 不允许自动制作`, {p0: sfErrorP02}))(`${(details.production.status)}`)
  }
  if (['preview-ready', 'release-ready', 'released'].includes(details.build.status)) {
    return projectProductProductionSchedulerV1({ scope, productionId: input.productionId })
  }
  if (details.production.productType === 'text-open-world') {
    assertTextOpenWorldProductionNewWorkV1(details.production, details.brief, '自动执行新的制作任务')
  }
  const creatorAuthority = details.brief.briefKind === 'text-open-world-creator-v1'
    ? await readTextOpenWorldCreatorDerivedBuildAuthorityV1({
        scope,
        buildId: details.build.id!,
      })
    : null
  const creatorContracts = creatorAuthority?.contracts ?? null
  if (creatorContracts) {
    // Creator authorization freezes the complete non-secret route identity,
    // pricing and generation settings. Re-prove it before every run/resume;
    // resolving a fresh capability receipt alone would otherwise silently
    // authorize whatever route happens to be configured now.
    const aiState = useAIConfigStore.getState()
    const confirmation = await verifyTextOpenWorldCreatorProductionPreflightConfirmationV1({
      brief: creatorContracts.creatorBrief,
      preflight: creatorContracts.start.preflight,
      confirmation: creatorContracts.start.confirmation,
      projectId: scope.projectId,
      aiConfig: aiState.config,
      rememberApiKey: aiState.rememberApiKey,
    })
    if (confirmation.confirmationHash !== creatorContracts.start.confirmation.confirmationHash) {
      throw new SfProjectCopyError("/source_122cc1b4c55c772198105dce", '[product-production-service] Creator 模型授权已变化，请重新检查并确认生产')
    }
  }
  const brief = creatorContracts?.executionBrief
    ?? parseProductProductionBriefV3(details.brief.briefJson)
  if (brief.avgSoundPlanning) throw new SfProjectCopyError("/source_6e5963fba49d23cb46cb019e", '[avg-sound] 声音实际生产、审听和采用闭环尚未接通，未解析凭据或创建调用')
  if (brief.avgRevision) return (await import('../avg/revision-production')).runAvgRevisionV1({ ...input, scope, details, brief })
  if (brief.avgAssembly) {
    const projection = await (await import('../avg/assembly-service')).runAvgAssemblyV1({ scope, productionId: input.productionId, signal: input.signal })
    if (input.onProgress) await input.onProgress(projection)
    return projection
  }
  const authoredWithoutText = isTtrpgCompatibleOpeningTextFreeProfileV1(brief) && !brief.capabilityRequirements.some(r => r.required && r.mediaClass === 'text')
  const textRequirements = brief.capabilityRequirements.filter(requirement => requirement.mediaClass === 'text')
  if (textRequirements.length !== 1) throw new SfProjectCopyError("/source_6db91b86d0bdf745d0086ed8", '[product-production-service] 正式制作需要唯一文本 capability requirement')
  const textCapability = authoredWithoutText ? null : await resolveConfiguredTextCapabilityV1({
    projectId: scope.projectId, category: 'product-production', requirementKey: textRequirements[0].requirementKey,
    ...(creatorContracts ? {
      expectedProviderIdentity: {
        provider: creatorContracts.start.preflight.providerBinding.provider,
        model: creatorContracts.start.preflight.providerBinding.model,
        endpointOrigin: creatorContracts.start.preflight.providerBinding.endpointOrigin,
        endpointRouteHash: creatorContracts.start.preflight.providerBinding.endpointRouteHash,
        temperature: creatorContracts.start.preflight.providerBinding.temperature,
        configuredMaxTokens: creatorContracts.start.preflight.providerBinding.maxTokens,
        contextWindow: creatorContracts.start.preflight.providerBinding.contextWindow,
      },
    } : {}),
  })
  const capabilityBindings: ProductProductionCapabilityBindingV1[] = textCapability ? [{
    requirementKey: textRequirements[0].requirementKey,
    adapterId: textCapability.receipt.adapterId,
    bindingHash: textCapability.receipt.capabilityHash,
    provider: textCapability.receipt.provider,
    model: textCapability.receipt.model,
  }] : []
  const mediaCapabilities = new Map<string, ResolvedProductMediaCapabilityV1>()
  const relayUrl = configuredMediaRelayUrlV1()
  const authoredImagePackUrl = configuredAuthoredImagePackUrlV1()
  const authoredImagePackReadiness = inspectAuthoredImagePackConfigurationV1({ manifestUrl: authoredImagePackUrl })
  const agnesImageReadiness = inspectConfiguredAgnesImageCapabilityV1({ projectId: scope.projectId })
  const creatorMediaPlan = creatorAuthority?.media?.authorization.plan ?? null
  const useExternalMedia = brief.qualityProfile !== 'prototype'
    || creatorMediaPlan?.mode === 'provider-generate'
  for (const requirement of brief.capabilityRequirements) {
    if (!['image', 'music', 'sfx'].includes(requirement.mediaClass)) continue
    // A chat preview is a real illustrated experience. Its quality profile
    // changes acceptance gates, never permission to substitute placeholder art.
    const requiresChatImageProvider = brief.intent.productType === 'character-interaction'
      && requirement.mediaClass === 'image'
    const useProviderForRequirement = useExternalMedia || requiresChatImageProvider
    if (requirement.mediaClass === 'image'
      && creatorMediaPlan?.mode === 'author-import'
      && creatorMediaPlan.capability.requirementKey === requirement.requirementKey) {
      capabilityBindings.push({
        requirementKey: creatorMediaPlan.capability.requirementKey,
        adapterId: creatorMediaPlan.capability.adapterId,
        bindingHash: creatorMediaPlan.capability.bindingHash,
      })
    } else if (requirement.mediaClass === 'image'
      && creatorMediaPlan?.mode === 'provider-generate'
      && creatorMediaPlan.capability.requirementKey === requirement.requirementKey) {
      const resolved = creatorMediaPlan.capability.adapterId === 'agnes.image-2.1-flash.v1'
        ? await resolveConfiguredAgnesImageCapabilityV1({ projectId: scope.projectId, requirement })
        : await resolveTrustedRelayMediaCapabilityV1({ requirement, relayUrl })
      if (resolved.binding.adapterId !== creatorMediaPlan.capability.adapterId
        || resolved.binding.bindingHash !== creatorMediaPlan.capability.bindingHash) {
        throw new SfProjectCopyError("/source_913abec6771a6405c5054218", '[product-production-service] Creator 图片 Provider 身份已变化，请重新预览并授权媒资 Build')
      }
      mediaCapabilities.set(requirement.requirementKey, resolved)
      capabilityBindings.push(resolved.binding)
    } else if (requirement.mediaClass === 'image'
      && brief.intent.productType === 'ai-town'
      && brief.qualityProfile === 'internal'
      && authoredImagePackUrl != null
      && authoredImagePackReadiness.ready) {
      const resolved = await resolveAuthoredImagePackCapabilityV1({ requirement, manifestUrl: authoredImagePackUrl })
      mediaCapabilities.set(requirement.requirementKey, resolved)
      capabilityBindings.push(resolved.binding)
    } else if (requirement.mediaClass === 'image' && useProviderForRequirement && agnesImageReadiness.ready) {
      const resolved = await resolveConfiguredAgnesImageCapabilityV1({ projectId: scope.projectId, requirement })
      mediaCapabilities.set(requirement.requirementKey, resolved)
      capabilityBindings.push(resolved.binding)
    } else if (useProviderForRequirement && relayUrl != null) {
      const resolved = await resolveTrustedRelayMediaCapabilityV1({ requirement, relayUrl })
      mediaCapabilities.set(requirement.requirementKey, resolved)
      capabilityBindings.push(resolved.binding)
    } else if (requiresChatImageProvider || brief.qualityProfile === 'commercial-candidate') {
      throw ((sfErrorP0) => new SfProjectCopyError("/source_a4490b41f50cb5bcf04433cd", `[product-production-service] capability-unbound: ${sfErrorP0}`, {p0: sfErrorP0}))(`${(requirement.mediaClass === 'image'
        ? agnesImageReadiness.issue || '全局 Agnes 图片能力尚未就绪。'
        : '商业音乐与音效可信中继尚未绑定。')}`)
    } else if (requirement.mediaClass === 'image') {
      capabilityBindings.push(await createBuiltInProductionCapabilityBindingV1({
        requirementKey: requirement.requirementKey, adapterId: 'storyforge.procedural-svg.v1',
      }))
    } else {
      capabilityBindings.push(await createBuiltInProductionCapabilityBindingV1({
        requirementKey: requirement.requirementKey, adapterId: 'storyforge.procedural-audio.v1',
      }))
    }
  }
  const executor = brief.intent.productType === 'text-open-world'
    ? createTextOpenWorldProductionExecutorV1({
      production: details.production, brief, mediaCapabilities,
      textCapabilityReceipt: textCapability!.receipt,
    })
    : createConfiguredProductProductionExecutorV1({
      production: details.production, brief, mediaCapabilities,
      ...(authoredWithoutText ? { runText: async () => { throw new SfProjectCopyError("/source_e26327ca63adf592c5db9355", '[product-production-service] 作者确认的兼容开局不允许文本模型调用，请保留当前制作证据') } } : {}),
      sourcePlan: await parseProductProductionSourcePlanV1(details.brief),
    })
  const assertMayRunTask = input.assertMayRunTask
  const runScheduler = input.execution === 'next-ready' ? runProductProductionSchedulerCycleV1 : runProductProductionUntilBlockedV1
  const projection = await runScheduler({
    scope, productionId: input.productionId, capabilityBindings, signal: input.signal,
    executor: assertMayRunTask ? async task => {
      try {
        await assertMayRunTask()
        task.signal.throwIfAborted()
      } catch {
        // No executor has run. The scheduler can settle this exact attempt as zero usage.
        const { ProductProductionDraftRejectedErrorV1 } = await import('./scheduler')
        throw new ProductProductionDraftRejectedErrorV1(new ProjectCopyText('/source_37ac4292b27b62cb8c760d17', '制作连接的授权或模型配置已变化，未发送此任务。'), {
          modelCalls: 0, inputTokens: 0, outputTokens: 0, mediaCalls: 0, costUsd: 0, durationMs: 0, storageBytes: 0,
        })
      }
      return executor({
        ...task,
        beforeAdditionalModelRequest: async () => {
          await assertMayRunTask()
          task.signal.throwIfAborted()
          return task.beforeAdditionalModelRequest?.()
        },
      })
    } : executor,
    async onDurableBoundary() {
      if (input.onProgress) await input.onProgress(await projectProductProductionSchedulerV1({
        scope, productionId: input.productionId,
      }))
    },
  })
  if (input.onProgress) await input.onProgress(projection)
  if (projection.buildStatus === 'failed' || projection.buildStatus === 'recovery-required') {
    const build = await db.productBuilds.get(projection.buildId)
    let detail = ''
    try {
      const failure = JSON.parse(build?.failureJson ?? '{}') as { detail?: unknown; taskKey?: unknown }
      detail = typeof failure.detail === 'string'
        ? `${typeof failure.taskKey === 'string' ? `${failure.taskKey}: ` : ''}${failure.detail}` : ''
    } catch { /* corrupted failureJson is reported by the status fallback */ }
    throw new ProjectCopyDiagnosticError(detail || new ProjectCopyText('/source_4bb4a0cffe572e53052e0d91', `自动制作停在 ${projection.buildStatus}，请查看任务阻塞信息。`, { p0: projection.buildStatus }))
  }
  return projection
}

export async function publishProductProductionV1(input: {
  expectedPackageHash?: string
  scope: WorkspaceScope
  productionId: number
}) {
  const prepared = await prepareProductProductionAdoption(input)
  if (input.expectedPackageHash != null && input.expectedPackageHash !== prepared.intent.packageHash) {
    throw new SfProjectCopyError("/source_ea2cc7979b6dc768ff2506be", '制作运行包与预期的冻结作品版本不一致')
  }
  if (prepared.creatorRelease) {
    throw new SfProjectCopyError("/source_330de5cb5e5a82a65db3704a", '文字开放世界 Creator Build 必须经过专属作者发布确认，不能调用通用发布入口。')
  }
  const receipt = await publishProductProductionBuild({
    ...input,
    command: {
      type: 'publish', commandId: commandId('publish'),
      expectedStateRevision: prepared.intent.expectedStateRevision,
      buildNumber: prepared.intent.buildNumber,
      expectedManifestHash: prepared.intent.manifestHash,
      adoptionIntentHash: prepared.adoptionIntentHash,
    },
  })
  return { prepared, receipt }
}

/**
 * Starts a real player session from the immutable Build Preview. The author
 * command proves that opening the preview was user-triggered; the session is
 * bound to the exact preview hash and never requires publishing first.
 */
export async function startProductProductionPreviewV1(input: {
  scope: WorkspaceScope
  productionId: number
  expectedBuildId?: number
  expectedPreviewHash?: string
  worldGroupId?: number | null
}, authority?: { commandId: string; seed: string; assertMayCommit: () => Promise<void> }): Promise<{
  sessionId: number; productType: ProductProductionBriefV3['intent']['productType']
}> {
  input = { ...input, scope: structuredClone(input.scope) }
  const details = await readProductProductionDetailsV1(input.scope, input.productionId)
  if (!details.brief || !details.build || !details.build.previewHash) {
    throw new SfProjectCopyError("/source_fe724144295ccb92345d55c8", '[product-production-service] 当前 Production 尚无可验证 Build Preview')
  }
  if ((input.expectedBuildId != null && input.expectedBuildId !== details.build.id)
    || (input.expectedPreviewHash != null && input.expectedPreviewHash !== details.build.previewHash)) {
    throw new SfProjectCopyError("/source_67d76e35b03313d0fa164ac9", '[product-production-service] 试玩版本已更新，请返回作品库重新选择')
  }
  if (details.production.productType === 'text-open-world') {
    assertTextOpenWorldProductionNewWorkV1(details.production, details.brief, '创建新的 Build 试玩 Session')
  }
  const receipt = await executeProductProductionCommand({
    scope: input.scope, productionId: details.production.id!, assertCommitAuthority: authority?.assertMayCommit,
    command: {
      type: 'request-preview', commandId: authority?.commandId ?? commandId('preview'),
      expectedStateRevision: details.production.stateRevision,
      buildNumber: details.build.buildNumber,
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_3386cf7e63333f7506fbc83e', 'Preview 请求失败'))
  const previewHash = typeof receipt.result.previewHash === 'string' ? receipt.result.previewHash : ''
  if (previewHash !== details.build.previewHash) {
    throw new SfProjectCopyError("/source_e03a6ea401341d36c94849d0", '[product-production-service] Preview command 返回的 hash 已过期')
  }
  const brief = details.executionBrief
  if (!brief) throw new SfProjectCopyError("/source_6aeacf903e780bd5f338588a", '[product-production-service] 当前 Build 缺少可验证执行 Brief')
  const session = await createProductRuntimeInstanceFromSource({
    scope: input.scope,
    source: { kind: 'build', productBuildId: details.build.id!, expectedPreviewHash: previewHash },
    title: getProjectCopy().text('/source_0730d3b51625441043aa13e8', { p0: `${(details.production.title)}`, p1: `${(details.build.buildNumber)}` }),
    worldGroupId: input.worldGroupId ?? null,
    seed: authority?.seed,
    initializeAiTownPreview: brief.intent.productType === 'ai-town',
  }, authority?.assertMayCommit)
  return { sessionId: session.id!, productType: brief.intent.productType }
}

/** Creates the next reviewable Brief from an explicit author evolution goal. */
export async function beginProductProductionEvolutionV1(input: {
  scope: WorkspaceScope
  productionId: number
  userText: string
  affectedLanes?: ProductEvolutionAffectedLaneV1[]
  expectedStateRevision?: number
  commandId?: string
  assertCommitAuthority?: () => Promise<void>
}): Promise<{ briefRevision: number }> {
  const userText = input.userText.trim()
  if (!userText) throw new SfProjectCopyError("/source_314a078d26167100d23a5e52", '[product-production-service] 请先填写本轮演化目标')
  const scope = await resolveScope({ scope: input.scope })
  const affectedLanes = [...new Set(input.affectedLanes ?? ['content', 'product', 'visual', 'audio'])]
  if (!affectedLanes.length) throw new SfProjectCopyError("/source_65ddf93920e539095028562f", '[product-production-service] 演化至少影响一个生产 lane')
  if (affectedLanes.includes('world-source')) {
    throw new SfProjectCopyError("/source_19dcfae1b5abc487bd57d970", '[product-production-service] 世界来源升级必须先选择并确认新的 WorldRelease，不能在普通演化中静默替换')
  }
  const details = await readProductProductionDetailsV1(scope, input.productionId)
  if (input.expectedStateRevision != null && details.production.stateRevision !== input.expectedStateRevision) throw new SfProjectCopyError("/source_6d66da1c0152149c18d6dd1a", '制作版本已变化，请重新读取')
  if (!details.build) throw new SfProjectCopyError("/source_53a7a4e3f7fd2130588e5b36", '[product-production-service] 演化需要一个可验证的 Preview 或 Release 基线')
  let base: ProductEvolutionBaseV1
  const budgetRecovery = affectedLanes.length === 1 && affectedLanes[0] === 'production-budget'
  const planUpgradeRecovery = affectedLanes.length === 1 && affectedLanes[0] === 'execution-plan'
  const currentTextAdventureRecovery = details.production.productType === 'text-adventure'
    && details.production.status === 'producing'
    && details.build.status === 'recovery-required'
  const visualLaneOnly = affectedLanes.length === 1 && affectedLanes[0] === 'visual'
  const rejectedAnchorRecoveryCandidate = visualLaneOnly
    && details.production.productType === 'text-adventure'
    && details.production.status === 'stopped'
    && details.build.status === 'cancelled'
    && canReviseTextAdventureVisualContractFromRecoveryV1(details.build)
  // `visual`, `content+visual`, and `runtime` are ordinary author evolution
  // lanes when the baseline is already preview-ready/released. They become
  // special recovery lanes only while the current text-adventure Build is at
  // its governed recovery boundary (or the author explicitly rejected a
  // character anchor). Classifying from the lane name alone made legitimate
  // cross-Build reassembly/evolution impossible for every product.
  const visualContractRecovery = visualLaneOnly
    && (currentTextAdventureRecovery || rejectedAnchorRecoveryCandidate)
  const preMediaContentRecovery = currentTextAdventureRecovery
    && affectedLanes.length === 2
    && affectedLanes.includes('content') && affectedLanes.includes('visual')
  const runtimeCopyRecovery = currentTextAdventureRecovery
    && affectedLanes.length === 1 && affectedLanes[0] === 'runtime'
  const nativeRecovery = (details.executionBrief?.avgAssembly || details.executionBrief?.avgVisualPlanning) && !details.build.previewHash
    && ['cancelled','failed','recovery-required'].includes(details.build.status)
    && canonicalProductProductionJsonV2([...affectedLanes].sort()) === canonicalProductProductionJsonV2(['audio','content','product','visual'])
  const recoveryEvolution = budgetRecovery || planUpgradeRecovery || visualContractRecovery
    || preMediaContentRecovery || runtimeCopyRecovery
  if (nativeRecovery) {
    base = await deriveAvgAssemblyRecoveryBaseV1(details.build,details.executionBrief!,scope)
  } else if (recoveryEvolution) {
    const rejectedAnchorRecovery = rejectedAnchorRecoveryCandidate
    if (details.production.productType !== 'text-adventure'
      || (!rejectedAnchorRecovery && (details.production.status !== 'producing'
        || details.build.status !== 'recovery-required'))
      || !details.build.briefHash || !details.build.planHash) {
      throw new SfProjectCopyError("/source_80e2c5f597f187864593ed2f", '[product-production-service] 当前状态不能创建文字冒险恢复 Build')
    }
    const brief = parseProductProductionBriefV3(details.brief?.briefJson ?? '')
    const floor = textAdventureProductionBudgetFloorV1(brief)
    if (budgetRecovery && !isTextAdventureBuildLifetimeBudgetExhaustedV1(details.build)
      && brief.productionBudget.maximumModelCalls >= floor.minimumModelCalls


      && brief.productionBudget.maximumDurationMs >= floor.minimumDurationMs) {
      throw new SfProjectCopyError("/source_efcf82d687d07d0ae5eea672", '[product-production-service] 当前 Brief 已满足专业生产预算底线，请检查实际 blocker 后重试')
    }
    if (planUpgradeRecovery && (!canUpgradeTextAdventureExecutionPlanV1(details.build)
      || (isLegacyOversizedTextAdventureQualityReviewPlanV1(details.build)
        && await hasPassedTextAdventureQualityReviewForExecutionPlanUpgradeV1(details.build)))) {
      throw new SfProjectCopyError("/source_8452542f7b777d9e7df40adb", '[product-production-service] 当前 Build 没有可验证的执行计划升级证据，或叙事质量审查已经通过')
    }
    if (visualContractRecovery && !canReviseTextAdventureVisualContractFromRecoveryV1(details.build)) {
      throw new SfProjectCopyError("/source_f10a798de91d6198c705380c", '[product-production-service] 当前 Build 没有可验证的视觉合同或媒资质量阻断')
    }
    if (runtimeCopyRecovery && !canReviseTextAdventureRuntimeCopyFromRecoveryV1(details.build)) {
      throw new SfProjectCopyError("/source_d63672f0358e299fc9ee23fa", '[product-production-service] 当前 Build 没有可验证的文字冒险公开文案质量阻断')
    }
    if (preMediaContentRecovery && !canReviseTextAdventureContentBeforeMediaV1(details.build)) {
      throw new SfProjectCopyError("/source_4e031d0e6ce17c1892e4381c", '[product-production-service] 当前 Build 不在可返修正文的生成图片前作者闸门')
    }
    const recoveryControlEpoch = rejectedAnchorRecovery
      ? parseProductProductionPlanV3(details.build.planJson).controlEpoch
      : details.build.controlEpoch
    base = {
      kind: 'recovery-build', buildNumber: details.build.buildNumber,
      briefHash: details.build.briefHash, planHash: details.build.planHash,
      controlEpoch: recoveryControlEpoch,
    }
  } else if (details.production.status === 'released' && details.production.currentProductReleaseId != null) {
    const release = await db.productReleases.get(details.production.currentProductReleaseId)
    if (!release || !await assertRecordInScope(scope, 'productReleases', release, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_25633da4472a8efdf61298ea", '[product-production-service] 当前 ProductRelease 基线缺失或跨 Work')
    }
    base = { kind: 'release', productReleaseId: release.id!, contentHash: release.contentHash }
  } else {
    if (!['preview-ready', 'release-ready', 'released'].includes(details.build.status) || !details.build.manifestHash) {
      throw new SfProjectCopyError("/source_1be10858dd13c61978161abe", '[product-production-service] 当前 Build 尚不能作为演化基线')
    }
    base = {
      kind: 'build', buildNumber: details.build.buildNumber, manifestHash: details.build.manifestHash,
    }
  }
  const receipt = await executeProductProductionCommand({
    scope, productionId: details.production.id!,
    assertCommitAuthority: input.assertCommitAuthority,
    command: {
      type: 'evolve', commandId: input.commandId ?? commandId('evolve'),
      expectedStateRevision: details.production.stateRevision, base, userText, affectedLanes,
    },
  })
  if (!receipt.ok) throw productionCommandError(receipt, new ProjectCopyText('/source_a11d203320f888ec96535042', '演化 Brief 创建失败'))
  const briefRevision = receipt.result.briefRevision
  if (typeof briefRevision !== 'number') throw new SfProjectCopyError("/source_cfadeb8295ba3e351995a453", '[product-production-service] 演化命令未返回 Brief revision')
  return { briefRevision }
}

/** Creates a reviewable Brief that upgrades a frozen execution plan without changing product content. */
export async function upgradeTextAdventureProductionPlanV1(input: {
  scope: WorkspaceScope
  productionId: number
}): Promise<{ briefRevision: number }> {
  const scope = await resolveScope({ scope: input.scope })
  const details = await readProductProductionDetailsV1(scope, input.productionId)
  if (!details.build?.id) {
    throw new SfProjectCopyError("/source_33643509d380ed29d38d376f", '[product-production-service] 执行计划升级缺少当前 Build')
  }
  const upgradeCommandId = [
    'execution-plan-upgrade', details.build.id, details.build.controlEpoch, details.build.planHash,
  ].join('.')
  const prior = await db.productProductionCommands
    .where('[productionId+commandId]').equals([input.productionId, upgradeCommandId]).first()
  if (prior?.status === 'succeeded') {
    const result = JSON.parse(prior.resultJson) as { briefRevision?: unknown }
    if (typeof result.briefRevision !== 'number') {
      throw new SfProjectCopyError("/source_6e59993a377b6528b27d3cd0", '[product-production-service] 已完成的执行计划升级回执缺少 Brief revision')
    }
    return { briefRevision: result.briefRevision }
  }
  return beginProductProductionEvolutionV1({
    scope, productionId: input.productionId, commandId: upgradeCommandId,
    userText: '依据当前 Build 的可验证失败回执升级执行计划：采用现行逐任务合同、实测时长与 token 预留、有界重试和持久化回执；继承所有可证明未变化且已签收的正文与媒资，不修改剧情、玩法、世界来源、图片内容或媒资范围。',
    affectedLanes: ['execution-plan'],
  })
}
