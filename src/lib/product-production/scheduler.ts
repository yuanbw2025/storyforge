import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import { prepareProjectCopyLocale } from '../../i18n/project-copy'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import { admitsSaltRidgeInstall, type SaltRidgeInstallPermit } from '../salt-ridge/install-admission'
import { parseProductRuntimePackage } from './runtime-package'
import { assertCurrentProductEntryV1, productCatalogIdForProductionV1 } from '../product/product-catalog'
import { avgMediaProductionEnabledV2, avgVoiceProductionEnabledV3 } from '../avg/assembly-contract'
import { createProductBuildPreviewManifestV2 } from './preview-manifest'
import { readProductProductionBuildWorldScopeV1 } from './world-binding'
import { createProductBuildRootBudgetEvidenceV1 } from './root-budget-evidence'
import { verifyStoredProductBuildRootBudgetEvidenceV1 } from './root-budget-evidence-store'
import { isTextRevisionRetainedVisualTaskV1, textRevisionRecoveryPreservesVisualContractV1, validateTextContentRevisionAuthorityV1, verifiedTextRevisionVisualCarryTaskKeysV1 } from './text-content-revision-authority'
import { ttrpgOpenEvolutionReuseEnvelopeV1, ttrpgOpenEvolutionTaskLaneV1 } from '../ttrpg/open-production-plan'
import { isTtrpgOpenProductionTaskV2, isTtrpgOpenProductionTaskV3, isTtrpgOpenEmptyMediaTaskV3 } from '../ttrpg/open-production-bindings'
import { ttrpgOpenProductionSystemPromptV2, ttrpgOpenProductionSystemPromptV3 } from '../ttrpg/open-production-prompts'
import { estimateTtrpgOpenProductionTextV3, estimateTtrpgOpenProductionWireV3,
  TTRPG_OPEN_WIRE_ESTIMATION_V3, TTRPG_OPEN_WIRE_OVERHEAD_RESERVE_V3 } from '../ttrpg/open-production-wire-budget'
import { renderTtrpgOpenProductionWorldReadsV2 } from '../ttrpg/open-world-reads'
import { estimateTokens } from '../ai/context-budget'
import Dexie from 'dexie'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { verifiedHumanImportCarryProofsV1 } from './text-adventure-artifact-store'
import { isTextAdventureClockCapacityRevisionV1 } from './clock-capacity-revision'
import { db } from '../db/schema'
import { assertTextOpenWorldBuildNewWorkV1, assertTextOpenWorldProductionNewWorkV1 } from '../open-world/source-admission'
import { createAgentSkillExecutionBindingV1 } from '../agent/execution-binding'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { classifyHarnessFailureV1 } from '../agent/run/harness-failure'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import {
  agentRunScopeTransactionTablesV1,
  appendAgentRunEventWithSettlementInTransactionV1,
  appendAgentRunEventV1,
  createAgentRunV1,
  readAgentRunV1,
  readVerifiedAgentRunInTransactionV1,
  withAgentRunMutationLockV1,
  type AgentRunSnapshotV1,
} from '../agent/run/event-store'
import { parseAgentRunEventV1 } from '../agent/run/event-schema'
import {
  createContextManifestFromAssemblyV1,
  createContextManifestV2FromV1,
} from '../agent/run/context-manifest'
import {
  finalizeContextGatewayAttemptEvidenceV1,
  recordContextGatewayPreflightEvidenceV1,
  type ContextGatewayPreflightEvidenceV1,
} from '../context-gateway/attempt-evidence'
import type { ContextGatewayExecutionV1 } from '../context-gateway/execution'
import { assembleContext } from '../registry/assemble-context'
import { ContextSourceBudgetErrorV1, type AssembleContextResult } from '../registry/types'
import type {
  AgentRunEventPayloadByTypeV1,
  AgentRunEventTypeV1,
  AgentRunStepState,
  ContextManifestV2,
  ProductBuildArtifactKindV1,
  ProductBuildArtifactRecordV1,
  ProductBuildRecordV1,
  ProductProductionBlockerResolutionV1,
  ProductProductionBriefV3,
  ProductProductionPlanTaskV3,
  ProductProductionPlanV3,
  ProductTaskBudgetReservationV1,
  TextOpenWorldSourcePinBundleV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope, resolveScope, scopeTransactionTables } from '../workspace/scope'
import {
  acceptProductBuildArtifact,
  assertProductBuildArtifactContentHashV1,
  acceptTextOpenWorldSourcePinBundleArtifactsV1,
  carryForwardProductBuildArtifactsAcrossBuildsV1,
  carryForwardProductBuildArtifactsToEpochV1,
  verifyImportedHistoricalProductProductionTaskV1,
  prepareTextOpenWorldProductBuildEpochCarryV1,
  verifyImportedTextOpenWorldHistoricalTasksV1,
} from './artifact-store'
import { hashProductProductionCarriedReceiptV1 } from './task-evidence'
import { isRepairRetryableFailedProductBuildV1, isTextOpenWorldEpochReusableDeterministicTaskV1, resolveProductProductionTaskRecoveryPolicyV1 } from './recovery-policy'
import { parseProductBuildQualityReportV1 } from './adoption'
import { avgRuntimeStage } from '../avg/executable-module'
import { createProductBuildCompatibilityReportV1 } from './compatibility'
import { resolveProductBuildCompatibilityPackageV1 } from './compatibility-baseline'
import { parseProductProductionBriefV3, productProductionTaskUsageBudgetViolationsV1 } from './contracts'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, hashProductProductionTaskInputV1, isSha256Hash } from './hash'
import {
  createProductProductionPlanV3,
  parseProductProductionPlanV3,
  textAdventureQualityReviewBatchArtifactKeyV1,
  textAdventureQualityReviewBatchTaskKeysV1,
  textAdventureQualityReviewScopeFromTaskKeyV1,
} from './plan'
import { createProductBuildPreviewManifestV1, verifyRestoredProductBuildPreviewManifestV1 } from './preview-manifest'
import { createProductBuildRootTerminalReceiptV1 } from './receipts'
import { verifyImportedPublishedRootOriginV1 } from './published-root-origin'
import { readMediaBlobObjectData } from './media-blob-store'
import {
  productProductionTerminalArtifactKeysV1,
} from './runtime-package'
import { parseTextOpenWorldModulesV1 } from '../open-world/modules'
import {
  executeProductProductionWorldGatewayV1,
  productProductionTaskOwnsWorldGatewayV1,
  productProductionTaskUsesWorldGatewayV1,
  parseConfirmedProductBriefV1,
  parseProductProductionSourcePlanV1,
} from './source-contracts'
import { assertFormalProductProductionStartV1 } from '../product/source-contracts'
import { preserveProductProductionContextV1, ProductProductionContextBudgetErrorV1, validateProductProductionRecoveryDirectiveV1 } from './context'
import { readAgentRunArtifactExactV1, recordAgentRunArtifactV1 } from '../memory/artifact-store'
import {CHAT_OPENING_REPAIR_GATE_V1} from '../character-interaction/opening-repair'
import {CHAT_OPENING_REPAIR_GATE_V2} from '../character-interaction/opening-repair-patch'
import { assertExactRunArtifactBodySafeV1 } from '../memory/evidence-policy'
import {
  parseTextAdventureQualityReviewArtifactV1,
  parseTextAdventureQualityReviewBatchArtifactV1,
  TEXT_ADVENTURE_QUALITY_REVIEW_SCOPES_V1,
  type TextAdventureQualityReviewScopeV1,
} from '../adventure/production-artifacts'
import {
  textAdventureQualityArcRepairTaskKeysV1,
  textAdventureQualityChoiceCopyOnlyRepairV1,
  textAdventureQualityIssueOwnerArtifactKeyV1,
  textAdventureQualityIssueSupersededByCompiledEchoV1,
  textAdventureQualityIssueFrozenBeatContradictionV1,
  textAdventureQualityBeatFactsV1,
  normalizeTextAdventureQualityStableReferenceV1,
  textAdventureQualityReviewAuthorityViolationsV1,
  textAdventureQualityReviewBatchCoverageViolationsV1,
  textAdventureQualityReviewFactualContradictionV1,
  textAdventureQualityReviewReferenceViolationsV1,
  textAdventureQualityReviewScopeViolationsV1,
  textAdventurePlayerPerspectiveIssuesV1,
  textAdventureUnauthorizedKinshipIssuesV1,
  textAdventureDialogueAttributionIssuesV1,
  textAdventureSceneSpeakerAuthorityIssuesV1,
  textAdventureQuestLocationAuthorityIssuesV1,
  isTextAdventureRecomputedQualityIssueV1,
  type TextAdventureQualityReferenceIndexV1,
  type TextAdventureQualityReviewBatchCoverageV1,
} from './text-adventure-quality'
import { assertTextOpenWorldCreatorDraftForNewWorkV1, readTextOpenWorldCreatorDerivedBuildAuthorityV1 } from '../open-world/creator-derived-authority'
import {
  resolveTextOpenWorldCreatorRepairTaskResultV1,
  type TextOpenWorldCreatorRepairExecutionAuthorityV1,
} from '../open-world/creator-artifact-repair-authority'
import {
  resolveTextOpenWorldCreatorImportedMediaTaskResultV1,
  readTextOpenWorldCreatorMediaTaskBudgetV1,
  type TextOpenWorldCreatorMediaExecutionAuthorityV1,
} from '../open-world/creator-media-authority'

const ROOT_TASK_KEY = '$root'
const ROOT_STEP_ID = '$join'
const CLAIM_TTL_MS = 15_000
const ABANDONED_TASK_GRACE_MS = 5_000

/**
 * The frozen Plan declares an upper bound. A provider adapter may impose a
 * narrower effective bound when its service tier cannot safely sustain
 * parallel long-context generations. Agnes free-tier requests have shown
 * head-of-line stalls when two 15k+ context calls are opened together, so
 * serialize only the configured text lane while preserving media concurrency.
 */
export function effectiveTextProviderConcurrencyV1(
  planned: number,
  bindings: readonly ProductProductionCapabilityBindingV1[],
): number {
  const usesAgnesText = bindings.some(binding => (
    binding.adapterId === 'configured-text.v1' && binding.provider === 'agnes'
  ))
  return usesAgnesText ? Math.min(planned, 1) : planned
}
const DETERMINISTIC_WORLD_TOOL = 'product-production-deterministic-world-integrator'
const LOCAL_PROCEDURAL_MEDIA_TOOL = 'product-production-local-procedural-media'
// This is intentionally process-local. A surviving scheduler invocation owns
// its claimed child Run until the promise settles; a browser reload/HMR creates
// a new module instance and therefore cannot accidentally treat the abandoned
// provider request as still in flight. It is only a local fast-path; durable
// event age below prevents another tab/worker from being declared abandoned.
const ACTIVE_TASK_RUN_IDS = new Set<number>()

type ProductBuildCompatibilityBaselineCandidateV1 = Pick<
  ProductBuildRecordV1,
  'id' | 'buildNumber' | 'controlEpoch' | 'packageHash'
>

/**
 * A Build's direct parent is lineage evidence, not necessarily a playable
 * compatibility baseline. An unfinished parent may not have a frozen package; a stopped or
 * archived Build may retain its original package and Manifest. Compare saves with the nearest earlier terminal package; if no
 * such package exists, the current Build is the first playable session.
 */
export function selectProductBuildCompatibilityBaselineV1(input: {
  currentBuildNumber: number
  parentBuildNumber: number | null
  priorBuilds: readonly ProductBuildCompatibilityBaselineCandidateV1[]
}): ProductBuildCompatibilityBaselineCandidateV1 | null {
  if (input.parentBuildNumber == null) return null
  if (input.parentBuildNumber >= input.currentBuildNumber
    || !input.priorBuilds.some(row => row.buildNumber === input.parentBuildNumber)) {
    throw new SfProjectCopyError("/source_a77b83820b936dc9bff35395", '[product-production-scheduler] compatibility lineage parent Build 缺失')
  }
  return input.priorBuilds
    .filter(row => row.buildNumber < input.currentBuildNumber && row.packageHash.trim().length > 0)
    .sort((a, b) => b.buildNumber - a.buildNumber)[0] ?? null
}

export interface ProductProductionCapabilityBindingV1 {
  requirementKey: string
  bindingHash: string
  adapterId: string
  /**
   * Non-secret provider identity for capabilities whose output semantics can
   * change when the configured model changes.  Media/built-in bindings may
   * omit these fields; the text vision preflight requires both.
   */
  provider?: string
  model?: string
}

export interface ProductProductionTaskArtifactV1 {
  artifactKey: string
  requirementKey?: string | null
  kind: ProductBuildArtifactKindV1
  mediaKind?: ProductBuildArtifactRecordV1['mediaKind']
  payload: unknown
  metadata?: unknown
  quality?: unknown
  rights?: unknown
  contentHash?: string
  blobObjectId?: number | null
  mimeType?: string | null
  byteSize?: number
}

export interface ProductProductionTaskUsageV1 {
  modelCalls: number
  inputTokens: number
  outputTokens: number
  mediaCalls: number
  costUsd: number | null
  durationMs: number
  storageBytes: number
}

export interface ProductProductionTaskExecutionResultV1 {
  artifacts: ProductProductionTaskArtifactV1[]
  passedGateIds: string[]
  usage: ProductProductionTaskUsageV1
}

/** A received draft failed validation; repeating the same request is not a repair. */
export class ProductProductionDraftRejectedErrorV1 extends SfNativeDiagnosticError {
  // The existing executor-error usage contract also survives module reloads
  // or realm boundaries where instanceof cannot identify this constructor.
  declare readonly productProductionUsage: ProductProductionTaskUsageV1

  constructor(message: string | SfNativeDiagnosticFragment, readonly usage: ProductProductionTaskUsageV1) {
    super(message)
    this.name = 'ProductProductionDraftRejectedErrorV1'
    Object.defineProperty(this, 'productProductionUsage', { value: usage, enumerable: false })
  }
}

/** A safely repeatable executor failure with fully observed paid usage. */
export class ProductProductionRetryableExecutionErrorV1 extends SfNativeDiagnosticError {
  // The existing executor-error usage contract also survives module reloads
  // or realm boundaries where instanceof cannot identify this constructor.
  declare readonly productProductionUsage: ProductProductionTaskUsageV1

  constructor(message: string | SfNativeDiagnosticFragment, readonly usage: ProductProductionTaskUsageV1) {
    super(message)
    this.name = 'ProductProductionRetryableExecutionErrorV1'
    Object.defineProperty(this, 'productProductionUsage', { value: usage, enumerable: false })
  }
}

/** The provider request crossed dispatch without a definitive response. */
export class ProductProductionResultUnknownErrorV1 extends SfNativeDiagnosticError {
  readonly requestDispatched = true
  readonly reservationDisposition = 'retain' as const

  constructor() {
    super(new SfProjectCopyText('/source_d2222943e809ca5193713592', '[product-production-model] 请求结果未知；为避免重复生成或计费，必须由作者确认后再处理。'))
    this.name = 'ProductProductionResultUnknownErrorV1'
  }
}

export interface ProductProductionTaskExecutionInputV1 {
  /** Language captured in the authorized Brief, never the current UI setting. */
  instructionLocale?: import('../../i18n/catalog').LangCode
  scope: WorkspaceScope
  productionId: number
  buildId: number
  buildNumber: number
  controlEpoch: number
  planHash: string
  task: ProductProductionPlanTaskV3
  /** Conservative remaining reservation visible to bounded multi-call executors. */
  attemptBudgetReservation?: ProductTaskBudgetReservationV1
  attempt: number
  idempotencyKey: string
  /** Durable child Run owning this execution attempt. */
  taskRunId?: number
  contextText: string
  inputArtifacts: ProductBuildArtifactRecordV1[]
  capabilityBindings: ProductProductionCapabilityBindingV1[]
  authorResolution: ProductProductionAuthorResolutionEvidenceV1 | null
  signal: AbortSignal
  /** Persist the received model text before parsing, including rejected drafts. */
  onModelOutput?: (output: string) => Promise<void | 'discarded-stale'>
  /** Exact bounded provider response evidence, before media parsing. It uses
   * the registered raw-response store, never prompt/context or a second call. */
  onMediaOutput?: (output: string) => Promise<void | 'discarded-stale'>
  /** Re-fence a bounded protocol before every paid call after the first. */
  beforeAdditionalModelRequest?: () => Promise<void | 'discarded-stale'>
  authorDraftJson?: string
  /** Registered repair evidence kept separate from the atomic task payload. */
  repairFeedbackText?: string
}

export interface ProductProductionAuthorResolutionEvidenceV1 {
  originalResponseSource?: { sourceHash: string; rawResponseHash: string; captureReceiptHash: string }
  commandId: string
  blockerKey: string
  resolution: ProductProductionBlockerResolutionV1
  resolvedAt: number
}

export type ProductProductionTaskExecutorV1 = (
  input: ProductProductionTaskExecutionInputV1,
) => Promise<ProductProductionTaskExecutionResultV1>

export type ProductProductionSchedulerBoundaryV1 =
  | 'task.claimed'
  | 'provider.requested'
  | 'provider.responded'
  | 'candidate.checkpoint'
  | 'artifact.accepted'
  | 'root.completed'

interface LedgerTaskV1 {
  runId: number
  attempt: number
  status: 'claimed' | 'settled' | 'failed'
  idempotencyKey: string
  candidateHash: string | null
  terminalReceiptHash: string | null
  passedGateIds: string[]
  usage: ProductProductionTaskUsageV1 | null
  errorCode: string | null
}

interface LedgerAttemptV2 {
  controlEpoch: number
  taskKey: string
  runId: number
  attempt: number
  idempotencyKey: string
  outcome: 'settled' | 'failed'
  usage: ProductProductionTaskUsageV1 | null
  usageKnown: boolean
  errorCode: string | null
  resolution?:
    | 'author-confirmed-not-charged'
    | 'author-charged-reservation-upper-bound'
    | 'system-released-before-dispatch'
    | 'system-released-no-usage-reported'
}

interface SchedulerLedgerV2 {
  schema: 'storyforge.product-production-budget-ledger'
  version: 2
  rootRunId: number | null
  rootClaim: { owner: string; expiresAt: number } | null
  tasks: Record<string, LedgerTaskV1>
  attempts: LedgerAttemptV2[]
}

/** Read-only compatibility projection for pauses written before durable holds.
 * The resume command checks the read evidence again inside its transaction. Never infer that
 * a dispatched request was free from a cancelled Run or a missing response.
 */
export async function prepareLegacyPausedProductBuildV1<T extends ProductBuildRecordV1>(
  scope: WorkspaceScope, build: T,
  onVerifiedRun?: (run: AgentRunSnapshotV1['run']) => void,
): Promise<T> {
  if (build.status !== 'paused') return build
  const failure = parsedObject(build.failureJson)
  if (failure.code !== 'user-paused') return build
  const ledger = parseLedger(build.budgetLedgerJson)
  const claimed = Object.entries(ledger.tasks).filter(([, task]) => task.status === 'claimed')
  for (const [taskKey, entry] of claimed) {
    if (ledger.attempts.some(attempt => attempt.runId === entry.runId && attempt.attempt === entry.attempt)) continue
    const snapshot = await readAgentRunV1(scope, entry.runId)
    const binding = snapshot.contract.scope.productProduction
    const plan = parseProductProductionPlanV3(build.planJson)
    const task = plan.tasks.find(value => value.taskKey === taskKey)
    // Run contracts require positive envelope limits, even for deterministic
    // tasks. Compare the same floor used by taskContract; accounting stays
    // anchored to the original reservation (including its zero model calls).
    if (!task || !binding || snapshot.run.productBuildId !== build.id
      || binding.productBuildId !== build.id || binding.buildNumber !== build.buildNumber
      || binding.taskKey !== taskKey || binding.controlEpoch !== failure.pausedFromControlEpoch
      || binding.planHash !== build.planHash || plan.controlEpoch !== binding.controlEpoch
      || await hashProductProductionValueV2(plan) !== build.planHash
      || snapshot.run.parentRunId !== ledger.rootRunId
      || requireFixedBudgetValueV1(snapshot.contract.budget.maxInputTokens) !== (isTtrpgOpenEmptyMediaTaskV3(task) ? 0 : Math.max(1, task.budgetReservation.inputTokens))
      || requireFixedBudgetValueV1(snapshot.contract.budget.maxOutputTokens) !== (isTtrpgOpenEmptyMediaTaskV3(task) ? 0 : Math.max(1, task.budgetReservation.outputTokens))
      || requireFixedBudgetValueV1(snapshot.contract.budget.maxModelCalls) !== (isTtrpgOpenEmptyMediaTaskV3(task) ? 0 : Math.max(1, task.budgetReservation.modelCalls))) {
      throw new SfProjectCopyError("/source_51f35a7d4b4c259c54b9d336", '[product-production-scheduler] 旧暂停 Run 与冻结 Plan/预算不一致，不能恢复')
    }
    // A complete task candidate deserves its original settlement path.
    // Bounded protocol fragments are retained evidence, not a settled task;
    // they must not hide an unresolved later dispatch during pause recovery.
    if (snapshot.projection.state === 'completed' || snapshot.run.terminalReceiptHash
      || snapshot.events.some(event => event.type === 'candidate.persisted' && event.payload.stepId === taskKey)) {
      throw new SfProjectCopyError("/source_0e2e037957bae607d90834f7", '[product-production-scheduler] 旧暂停 Run 存在未结算候选，需先恢复原回执')
    }
    // A sibling can pause after step.started but before preflight updates
    // the claim's attempt=0. Recover the actual attempt from the verified
    // Run, never fabricate an attempt-zero settlement. A genuinely unstarted
    // claim needs no settlement; the command guards its exact Run sequence.
    const actualAttempt = entry.attempt || snapshot.projection.steps[taskKey]?.attempt || 0
    if (actualAttempt === 0) {
      if (snapshot.events.some(event => event.type === 'model.requested' || event.type === 'tool.called')) {
        throw new SfProjectCopyError("/source_0f149b720879b82f6edbad70", '[product-production-scheduler] 未启动 claim 与实际执行证据不一致，不能恢复')
      }
      onVerifiedRun?.(snapshot.run)
      continue
    }
    ledger.tasks[taskKey] = { ...entry, attempt: actualAttempt }
    if (ledger.attempts.some(attempt => attempt.runId === entry.runId && attempt.attempt === actualAttempt)) {
      onVerifiedRun?.(snapshot.run)
      continue
    }
    const requested = snapshot.events.some(event => (
      (event.type === 'model.requested' || event.type === 'tool.called')
      && event.payload.stepId === taskKey && event.payload.attempt === actualAttempt
    ))
    if (task.executionMode !== 'model' && task.executionMode !== 'deterministic') {
      throw new SfProjectCopyError("/source_dcb933d0ab053f03800ecfa8", '[product-production-scheduler] 旧媒资暂停需独立核对 provider 证据')
    }
    const observed = observedTaskClaimUsageV1(entry) ?? await readObservedTaskUsageV1({ scope, snapshot, taskKey, attempt: actualAttempt,
      controlEpoch: binding.controlEpoch, idempotencyKey: entry.idempotencyKey })
    ledger.attempts.push({
      taskKey, runId: entry.runId, attempt: actualAttempt,
      controlEpoch: binding.controlEpoch, idempotencyKey: entry.idempotencyKey,
      outcome: 'failed', usage: observed ?? (requested ? reservationUsage(task.budgetReservation) : zeroUsage()),
      usageKnown: observed != null || !requested, errorCode: observed != null ? 'task-stopped-before-admission'
        : requested ? 'provider-result-unknown' : 'author-paused-before-dispatch',
      ...(!requested && observed == null ? { resolution: 'system-released-before-dispatch' as const } : {}),
    })
    onVerifiedRun?.(snapshot.run)
  }
  const reservations = ledger.attempts.filter(attempt => !attempt.usageKnown && attempt.usage
    && (attempt.usage.modelCalls > 0 || attempt.usage.mediaCalls > 0))
    .map(({ taskKey, runId, attempt, controlEpoch }) => ({ taskKey, runId, attempt, controlEpoch }))
  if (claimed.length === 0 && reservations.length === 0) return build
  return {
    ...build,
    budgetLedgerJson: canonicalProductProductionJsonV2(ledger),
    failureJson: reservations.length ? canonicalProductProductionJsonV2({
      ...failure,
      code: 'pause-provider-result-unknown',
      detail: getProjectCopy().text('/source_033fae851185b6bc4231ea1f'),
      pausedProviderReservations: reservations,
      legacyPauseReceipt: failure,
    }) : build.failureJson,
  }
}

interface ResumeCandidateV1 {
  schema: 'storyforge.product-production-task-candidate'
  version: 1
  taskKey: string
  attempt: number
  controlEpoch: number
  inputHash: string
  candidateHash: string
  result: ProductProductionTaskExecutionResultV1
}

export interface ProductProductionTaskProjectionV1 {
  taskKey: string
  lane: ProductProductionPlanTaskV3['lane']
  status: 'waiting' | 'ready' | 'running' | 'retry-ready' | 'completed' | 'blocked' | 'stale' | 'verification-required'
  runId: number | null
  attempt: number
  terminalReceiptHash: string | null
  blocker: string | null
  /** Durable instant when another scheduler may safely classify an abandoned running attempt. */
  recoveryCheckAt: number | null
  latestDurableBoundary: ProductProductionDurableBoundaryProjectionV1 | null
  checkpoint: ProductProductionCheckpointProjectionV1 | null
  steps: ProductProductionStepProjectionV1[]
}

export interface ProductProductionDurableBoundaryProjectionV1 {
  eventType: AgentRunEventTypeV1
  sequence: number
  createdAt: number
  stepId: string | null
  attempt: number | null
}

export interface ProductProductionAttemptProjectionV1 {
  attempt: number
  status: AgentRunStepState
  startedAt: number | null
  finishedAt: number | null
  failureCode: string | null
  latestDurableBoundary: ProductProductionDurableBoundaryProjectionV1 | null
}

export interface ProductProductionStepProjectionV1 {
  stepId: string
  status: AgentRunStepState
  currentAttempt: number
  candidateHash: string | null
  outputHash: string | null
  failureCode: string | null
  attempts: ProductProductionAttemptProjectionV1[]
}

export interface ProductProductionCheckpointProjectionV1 {
  status: 'verified' | 'invalid'
  checkpointHash: string | null
  throughSequence: number | null
  createdAt: number | null
  resumeKind: 'task-candidate' | 'other' | 'invalid'
  candidateHash: string | null
  attempt: number | null
}

export interface ProductProductionSchedulerProjectionV1 {
  productionId: number
  buildId: number
  buildNumber: number
  buildStatus: string
  controlEpoch: number
  planHash: string
  rootRunId: number | null
  terminal: boolean
  /** Imported child receipts must be rebound before an unfinished Build resumes. */
  importedProofRecoveryRequired?: boolean
  budget: {
    usage: ProductProductionTaskUsageV1
    limits: ProductProductionBriefV3['productionBudget']
  }
  tasks: ProductProductionTaskProjectionV1[]
}

function emptyLedger(attempts: LedgerAttemptV2[] = []): SchedulerLedgerV2 {
  return {
    schema: 'storyforge.product-production-budget-ledger',
    version: 2,
    rootRunId: null,
    rootClaim: null,
    tasks: {},
    attempts,
  }
}

function ledgerRecord(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw ((sfErrorP040) => new SfProjectCopyError("/source_c2b6488e637bad5e36f707ac", `[product-production-scheduler] ${sfErrorP040} 必须是对象`, {p0: sfErrorP040}))(sfCopyParameter(label))
  }
  return value as Record<string, unknown>
}

function exactLedgerKeys(row: Record<string, unknown>, keys: string[], label: string | SfProjectCopyFragment): void {
  const expected = new Set(keys)
  if (Object.keys(row).some(key => !expected.has(key)) || keys.some(key => !(key in row))) {
    throw ((sfErrorP039) => new SfProjectCopyError("/source_5af676f31b8ffa8929a5e558", `[product-production-scheduler] ${sfErrorP039} 字段不精确`, {p0: sfErrorP039}))(sfCopyParameter(label))
  }
}

function ledgerInteger(value: unknown, label: string | SfProjectCopyFragment, minimum = 0): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum) {
    throw ((sfErrorP038) => new SfProjectCopyError("/source_f448045eee1c7b7e5f516647", `[product-production-scheduler] ${sfErrorP038} 整数无效`, {p0: sfErrorP038}))(sfCopyParameter(label))
  }
  return value
}

function ledgerHash(value: unknown, label: string | SfProjectCopyFragment, allowEmpty = false): string {
  if (typeof value !== 'string' || (!isSha256Hash(value) && !(allowEmpty && value === ''))) {
    throw ((sfErrorP037) => new SfProjectCopyError("/source_5f6a3f3137c4495dd6838de2", `[product-production-scheduler] ${sfErrorP037} hash 无效`, {p0: sfErrorP037}))(sfCopyParameter(label))
  }
  return value
}

function parseLedgerUsage(value: unknown, label: string | SfProjectCopyFragment): ProductProductionTaskUsageV1 {
  const row = ledgerRecord(value, label)
  exactLedgerKeys(row, [
    'modelCalls', 'inputTokens', 'outputTokens', 'mediaCalls', 'costUsd', 'durationMs', 'storageBytes',
  ], label)
  const costUsd = row.costUsd === null ? null : row.costUsd
  if (costUsd !== null && (typeof costUsd !== 'number' || !Number.isFinite(costUsd) || costUsd < 0)) {
    throw ((sfErrorP036) => new SfProjectCopyError("/source_3d3ee2e281e3ceda421c93f3", `[product-production-scheduler] ${sfErrorP036}.costUsd 无效`, {p0: sfErrorP036}))(sfCopyParameter(label))
  }
  return {
    modelCalls: ledgerInteger(row.modelCalls, sfCopyPath(["",".modelCalls"],[sfCopyParameter(label)])),
    inputTokens: ledgerInteger(row.inputTokens, sfCopyPath(["",".inputTokens"],[sfCopyParameter(label)])),
    outputTokens: ledgerInteger(row.outputTokens, sfCopyPath(["",".outputTokens"],[sfCopyParameter(label)])),
    mediaCalls: ledgerInteger(row.mediaCalls, sfCopyPath(["",".mediaCalls"],[sfCopyParameter(label)])),
    costUsd,
    durationMs: ledgerInteger(row.durationMs, sfCopyPath(["",".durationMs"],[sfCopyParameter(label)])),
    storageBytes: ledgerInteger(row.storageBytes, sfCopyPath(["",".storageBytes"],[sfCopyParameter(label)])),
  }
}

function parseLedger(value: string): SchedulerLedgerV2 {
  if (value === '{}' || !value.trim()) return emptyLedger()
  let candidate: unknown
  try { candidate = JSON.parse(value) } catch { throw new SfProjectCopyError("/source_2d6f04bb297bb808032ddd49", '[product-production-scheduler] budget ledger JSON 损坏') }
  const row = ledgerRecord(candidate, new SfProjectCopyText("/source_0e674b633b7df7f8d472e5e2",'budget ledger'))
  const legacy = row.version === 1
  exactLedgerKeys(row, [
    'schema', 'version', 'rootRunId', 'rootClaim', 'tasks', ...(legacy ? [] : ['attempts']),
  ], new SfProjectCopyText("/source_0e674b633b7df7f8d472e5e2",'budget ledger'))
  if (row.schema !== 'storyforge.product-production-budget-ledger' || ![1, 2].includes(Number(row.version))
    || !row.tasks || typeof row.tasks !== 'object' || Array.isArray(row.tasks)) {
    throw new SfProjectCopyError("/source_668569aba54039f8e3b2af09", '[product-production-scheduler] budget ledger 基础字段无效')
  }
  const rootRunId = row.rootRunId === null ? null : ledgerInteger(row.rootRunId, 'rootRunId', 1)
  let rootClaim: SchedulerLedgerV2['rootClaim'] = null
  if (row.rootClaim !== null) {
    const claim = ledgerRecord(row.rootClaim, 'rootClaim')
    exactLedgerKeys(claim, ['owner', 'expiresAt'], 'rootClaim')
    if (typeof claim.owner !== 'string' || !claim.owner || claim.owner.length > 300) {
      throw new SfProjectCopyError("/source_9f209cb29378ec04306dc2ec", '[product-production-scheduler] rootClaim.owner 无效')
    }
    rootClaim = { owner: claim.owner, expiresAt: ledgerInteger(claim.expiresAt, 'rootClaim.expiresAt') }
  }
  const tasks: Record<string, LedgerTaskV1> = {}
  for (const [taskKey, rawTask] of Object.entries(row.tasks as Record<string, unknown>)) {
    if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(taskKey)) {
      throw new SfProjectCopyError("/source_0575289cba2af5e51221a2a2", '[product-production-scheduler] ledger taskKey 无效')
    }
    const task = ledgerRecord(rawTask, `tasks.${taskKey}`)
    exactLedgerKeys(task, [
      'runId', 'attempt', 'status', 'idempotencyKey', 'candidateHash', 'terminalReceiptHash',
      'passedGateIds', 'usage', 'errorCode',
    ], `tasks.${taskKey}`)
    if (!['claimed', 'settled', 'failed'].includes(String(task.status))) {
      throw ((sfErrorP035) => new SfProjectCopyError("/source_92ae03b2cf0492f0860ac1ae", `[product-production-scheduler] tasks.${sfErrorP035}.status 无效`, {p0: sfErrorP035}))(`${(taskKey)}`)
    }
    if (!Array.isArray(task.passedGateIds) || task.passedGateIds.length > 100
      || task.passedGateIds.some(gate => typeof gate !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(gate))
      || new Set(task.passedGateIds).size !== task.passedGateIds.length) {
      throw ((sfErrorP034) => new SfProjectCopyError("/source_0d3db25d32f79aadadaca874", `[product-production-scheduler] tasks.${sfErrorP034}.passedGateIds 无效`, {p0: sfErrorP034}))(`${(taskKey)}`)
    }
    const errorCode = task.errorCode === null ? null : task.errorCode
    if (errorCode !== null && (typeof errorCode !== 'string' || !errorCode || errorCode.length > 300)) {
      throw ((sfErrorP033) => new SfProjectCopyError("/source_a1847d6a7412315a40414adf", `[product-production-scheduler] tasks.${sfErrorP033}.errorCode 无效`, {p0: sfErrorP033}))(`${(taskKey)}`)
    }
    tasks[taskKey] = {
      runId: ledgerInteger(task.runId, `tasks.${taskKey}.runId`, 1),
      attempt: ledgerInteger(task.attempt, `tasks.${taskKey}.attempt`),
      status: task.status as LedgerTaskV1['status'],
      idempotencyKey: ledgerHash(task.idempotencyKey, `tasks.${taskKey}.idempotencyKey`, true),
      candidateHash: task.candidateHash === null ? null : ledgerHash(task.candidateHash, `tasks.${taskKey}.candidateHash`),
      terminalReceiptHash: task.terminalReceiptHash === null
        ? null : ledgerHash(task.terminalReceiptHash, `tasks.${taskKey}.terminalReceiptHash`),
      passedGateIds: [...task.passedGateIds] as string[],
      usage: task.usage === null ? null : parseLedgerUsage(task.usage, `tasks.${taskKey}.usage`),
      errorCode,
    }
  }
  const rawAttempts = legacy
    ? Object.entries(tasks).flatMap(([taskKey, task]) => task.status === 'claimed' ? [] : [{
        controlEpoch: 0,
        taskKey,
        runId: task.runId,
        attempt: task.attempt,
        idempotencyKey: task.idempotencyKey,
        outcome: task.status,
        usage: task.usage,
        usageKnown: task.usage !== null,
        errorCode: task.errorCode,
      }])
    : Array.isArray(row.attempts) ? row.attempts : (() => {
        throw new SfProjectCopyError("/source_23b00df8a677113b65d44ac3", '[product-production-scheduler] budget ledger attempts 无效')
      })()
  if (rawAttempts.length > 20_000) throw new SfProjectCopyError("/source_0a0f95611783a4e835fcd59e", '[product-production-scheduler] budget ledger attempts 超限')
  const attempts = rawAttempts.map((rawAttempt, index): LedgerAttemptV2 => {
    const attempt = ledgerRecord(rawAttempt, `attempts[${index}]`)
    exactLedgerKeys(attempt, [
      'controlEpoch', 'taskKey', 'runId', 'attempt', 'idempotencyKey',
      'outcome', 'usage', 'usageKnown', 'errorCode',
      ...('resolution' in attempt ? ['resolution'] : []),
    ], `attempts[${index}]`)
    if (typeof attempt.taskKey !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(attempt.taskKey)) {
      throw ((sfErrorP032) => new SfProjectCopyError("/source_def77b8e87ed3f74e358ad14", `[product-production-scheduler] attempts[${sfErrorP032}].taskKey 无效`, {p0: sfErrorP032}))(`${(index)}`)
    }
    if (!['settled', 'failed'].includes(String(attempt.outcome)) || typeof attempt.usageKnown !== 'boolean') {
      throw ((sfErrorP031) => new SfProjectCopyError("/source_30bd2c86d8cc23364490fa27", `[product-production-scheduler] attempts[${sfErrorP031}] 终态无效`, {p0: sfErrorP031}))(`${(index)}`)
    }
    const usage = attempt.usage === null ? null : parseLedgerUsage(attempt.usage, `attempts[${index}].usage`)
    if (attempt.usageKnown && usage === null) {
      throw ((sfErrorP030) => new SfProjectCopyError("/source_12972ed813564016f76842f5", `[product-production-scheduler] attempts[${sfErrorP030}].usageKnown 缺少已知 usage`, {p0: sfErrorP030}))(`${(index)}`)
    }
    const errorCode = attempt.errorCode === null ? null : attempt.errorCode
    if (errorCode !== null && (typeof errorCode !== 'string' || !errorCode || errorCode.length > 300)) {
      throw ((sfErrorP029) => new SfProjectCopyError("/source_c0bbba320fcf9cdfc1092b6c", `[product-production-scheduler] attempts[${sfErrorP029}].errorCode 无效`, {p0: sfErrorP029}))(`${(index)}`)
    }
    const resolution = attempt.resolution
    if (resolution !== undefined && ![
      'author-confirmed-not-charged',
      'author-charged-reservation-upper-bound',
      'system-released-before-dispatch',
      'system-released-no-usage-reported',
    ].includes(String(resolution))) {
      throw ((sfErrorP028) => new SfProjectCopyError("/source_c7c61fbc7b886681cc6ea585", `[product-production-scheduler] attempts[${sfErrorP028}].resolution 无效`, {p0: sfErrorP028}))(`${(index)}`)
    }
    return {
      controlEpoch: ledgerInteger(attempt.controlEpoch, `attempts[${index}].controlEpoch`),
      taskKey: attempt.taskKey,
      runId: ledgerInteger(attempt.runId, `attempts[${index}].runId`, 1),
      attempt: ledgerInteger(attempt.attempt, `attempts[${index}].attempt`, 1),
      idempotencyKey: ledgerHash(attempt.idempotencyKey, `attempts[${index}].idempotencyKey`, true),
      outcome: attempt.outcome as LedgerAttemptV2['outcome'],
      usage,
      usageKnown: attempt.usageKnown,
      errorCode,
      ...(resolution === undefined ? {} : { resolution: resolution as LedgerAttemptV2['resolution'] }),
    }
  })
  const identities = attempts.map(attempt => `${attempt.controlEpoch}:${attempt.runId}:${attempt.attempt}`)
  if (new Set(identities).size !== identities.length) {
    throw new SfProjectCopyError("/source_83e2958cded173ce8c5cab9e", '[product-production-scheduler] budget ledger attempts 身份重复')
  }
  return {
    schema: 'storyforge.product-production-budget-ledger', version: 2,
    rootRunId, rootClaim, tasks, attempts,
  }
}

/** Public deterministic contract guard for diagnostics, import and regression tests. */
export function assertProductProductionBudgetLedgerV1(value: string): void {
  parseLedger(value)
}

/** Recorded Build-lifetime usage, independent of the active Brief pointer.
 * This pure read grants no execution, retry, adoption or billing settlement.
 * Failed and held attempts keep the scheduler's existing accounting meaning. */
export function projectProductProductionRecordedUsageV1(value:string):ProductProductionTaskUsageV1{
  return sumTaskUsage(parseLedger(value).attempts.flatMap(entry=>entry.usage?[entry.usage]:[]))
}

/** Workbench, service and command share this accounting classification.
 * Scheduler's internal failure names do not bypass explicit provider booking.
 * Legacy timeouts need booking while the original ledger still holds usage. */
export function productProductionFailureNeedsProviderAccountingV1(
  build: Pick<ProductBuildRecordV1, 'failureJson' | 'budgetLedgerJson'>,
): boolean {
  try {
    const failure = JSON.parse(build.failureJson) as Record<string, unknown>
    if (!failure || typeof failure !== 'object' || Array.isArray(failure)) return true
    if (['unknown-result', 'provider-response-uncheckpointed', 'task-result-unknown', 'provider-result-unknown']
      .includes(String(failure.code))) return true
    if (failure.code !== 'task-timeout') return false
    return parseLedger(build.budgetLedgerJson).attempts.some(entry => entry.taskKey === failure.taskKey
      && !entry.usageKnown && (entry.usage == null
        || entry.usage.modelCalls > 0 || entry.usage.mediaCalls > 0 || (entry.usage.costUsd ?? 0) > 0))
  } catch { return true }
}

/** Observation only: unknown holds and author-charged upper bounds are not
 * measured calls. Multi-call attempts expose only their mean duration, so
 * weighted percentiles below describe attempt means, not request telemetry. */
export function projectProductProductionObservedTextLatencyV1(value: string): {
  modelCalls: number
  averageCallDurationMs: number
  p95CallDurationMs: number
  maximumCallDurationMs: number
} {
  const samples = parseLedger(value).attempts.flatMap(entry => (
    entry.usageKnown && entry.resolution !== 'author-charged-reservation-upper-bound'
      && entry.usage && entry.usage.modelCalls > 0
      ? [{ calls: entry.usage.modelCalls, durationMs: entry.usage.durationMs,
          meanMs: Math.round(entry.usage.durationMs / entry.usage.modelCalls) }]
      : []
  )).sort((left, right) => left.meanMs - right.meanMs)
  const modelCalls = samples.reduce((sum, sample) => sum + sample.calls, 0)
  const durationMs = samples.reduce((sum, sample) => sum + sample.durationMs, 0)
  if (!Number.isSafeInteger(modelCalls) || !Number.isSafeInteger(durationMs)) {
    throw new SfProjectCopyError("/source_334dd15625f3b23de82ec0cc", '[product-production-scheduler] observed text latency 总量无效')
  }
  let cumulative = 0
  const p95 = samples.find(sample => {
    cumulative += sample.calls
    return cumulative >= Math.ceil(modelCalls * 0.95)
  })
  return {
    modelCalls,
    averageCallDurationMs: modelCalls ? Math.round(durationMs / modelCalls) : 0,
    p95CallDurationMs: p95?.meanMs ?? 0,
    maximumCallDurationMs: samples[samples.length - 1]?.meanMs ?? 0,
  }
}

/**
 * Close one conservatively held result-unknown attempt without changing the
 * mainline append-only attempt ledger. The unknown attempt already stores its
 * task reservation as usage with `usageKnown=false`; author resolution turns
 * that hold into either a zero-charge tombstone or an upper-bound charge.
 */
export function resolveProductProductionUnknownResultReservationLedgerV2(input: {
  budgetLedgerJson: string
  taskKey: string
  runId: number
  attempt: number
  controlEpoch: number
  disposition: 'confirmed-not-charged' | 'charge-reservation-upper-bound'
}): {
  budgetLedgerJson: string
  chargedUsage: ProductProductionTaskUsageV1 | null
  accounting: {
    requestedDisposition: 'confirmed-not-charged' | 'charge-reservation-upper-bound'
    effectiveDisposition:
      | 'provider-actual-charge'
      | 'author-confirmed-not-charged'
      | 'author-charged-reservation-upper-bound'
      | 'system-released-before-dispatch'
      | 'system-released-no-usage-reported'
    usage: ProductProductionTaskUsageV1
  }
} {
  const ledger = parseLedger(input.budgetLedgerJson)
  const entry = ledger.attempts.find(attempt => (
    attempt.taskKey === input.taskKey
    && attempt.runId === input.runId
    && attempt.attempt === input.attempt
    && attempt.controlEpoch === input.controlEpoch
  ))
  if (!entry) {
    throw new SfProjectCopyError("/source_185e5289de07845b7e0b37cc", '[product-production-scheduler] unknown-result attempt 与失败证据不一致')
  }
  if (entry.usageKnown) {
    const usage = entry.usage ?? zeroUsage()
    const effectiveDisposition = entry.resolution ?? 'provider-actual-charge'
    const expectedResolution = input.disposition === 'confirmed-not-charged'
      ? 'author-confirmed-not-charged'
      : 'author-charged-reservation-upper-bound'
    if (entry.resolution && entry.resolution !== expectedResolution) {
      throw new SfProjectCopyError("/source_85289d9e8a1b98df94bce325", '[product-production-scheduler] unknown-result attempt 已由另一项作者处置关闭')
    }
    return {
      budgetLedgerJson: canonicalProductProductionJsonV2(ledger),
      chargedUsage: effectiveDisposition === 'author-confirmed-not-charged'
        || effectiveDisposition === 'system-released-before-dispatch'
        || effectiveDisposition === 'system-released-no-usage-reported'
        ? null : structuredClone(usage),
      accounting: {
        requestedDisposition: input.disposition,
        effectiveDisposition,
        usage: structuredClone(usage),
      },
    }
  }
  const heldUsage = entry.usage
  if (!heldUsage) {
    throw new SfProjectCopyError("/source_54272833e1d1454f1599ea21", '[product-production-scheduler] unknown-result attempt 缺少预算预留')
  }
  const effectiveDisposition = input.disposition === 'confirmed-not-charged'
    ? 'author-confirmed-not-charged' as const
    : 'author-charged-reservation-upper-bound' as const
  const accountingUsage = input.disposition === 'confirmed-not-charged'
    ? zeroUsage()
    : structuredClone(heldUsage)
  entry.usage = accountingUsage
  entry.usageKnown = true
  entry.resolution = effectiveDisposition
  return {
    budgetLedgerJson: canonicalProductProductionJsonV2(ledger),
    chargedUsage: input.disposition === 'confirmed-not-charged' ? null : structuredClone(accountingUsage),
    accounting: {
      requestedDisposition: input.disposition,
      effectiveDisposition,
      usage: structuredClone(accountingUsage),
    },
  }
}

function zeroUsage(): ProductProductionTaskUsageV1 {
  return { modelCalls: 0, inputTokens: 0, outputTokens: 0, mediaCalls: 0, costUsd: 0, durationMs: 0, storageBytes: 0 }
}

function reservationUsage(reservation: ProductTaskBudgetReservationV1): ProductProductionTaskUsageV1 {
  return {
    modelCalls: reservation.modelCalls,
    inputTokens: reservation.inputTokens,
    outputTokens: reservation.outputTokens,
    mediaCalls: reservation.mediaCalls,
    costUsd: reservation.maximumCostUsd,
    durationMs: reservation.durationMs,
    storageBytes: reservation.storageBytes,
  }
}

function safeExecutorError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  const redacted = message
    .replace(/\bBearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/\b(?:sk|ak)-[A-Za-z0-9_-]{8,}\b/g, '[redacted-credential]')
    .replace(/(?:authorization|api[-_ ]?key)\s*[:=]\s*\S+/gi, 'credential=[redacted]')
  const bounded = redacted.length <= 1_000
    ? redacted
  // Parser/coverage failures often enumerate one violation near the start and
  // another at the end. Preserve both causal edges within the same bounded,
  // redacted envelope; head-only truncation makes the next repair oscillate.
    : `${redacted.slice(0, 500)}…${redacted.slice(-499)}`
  try {
    assertExactRunArtifactBodySafeV1({ artifactKind: 'tool-result', body: bounded })
    return bounded
  } catch {
    return getProjectCopy().text('/source_c1d81effa75d9fabdb39799e')
  }
}

function paidUsageFromExecutorError(error: unknown): ProductProductionTaskUsageV1 | null {
  if (!error || typeof error !== 'object' || !('productProductionUsage' in error)) return null
  try {
    return parseLedgerUsage(
      (error as { productProductionUsage?: unknown }).productProductionUsage,
      'executorError.productProductionUsage',
    )
  } catch {
    // A malformed usage attachment is not accepted as evidence. The caller
    // records an unknown paid attempt, which the next budget preflight must
    // hold conservatively.
    return null
  }
}

function isProviderTransportResultUnknown(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  const message = error.message.trim()
  return (error.name === 'TypeError' && message === 'Failed to fetch')
    || /^(?:NetworkError|Load failed)(?::|$)/i.test(message)
}

const NON_AUTOMATIC_RETRY_FAILURE_CODES = new Set([
  // A paid timeout can leave remote work or usage unknown. Historical timeout
  // rows must also wait for explicit disposition rather than reopening a call.
  'task-timeout',
  'provider-safety-refusal',
  'provider-result-unknown',
  'task-preflight-failed',
  'task-result-unknown',
  'task-finalization-failed',
  'task-budget-exceeded',
])

function permitsAutomaticTaskRetry(failureCode: string | undefined): boolean {
  return !failureCode || !NON_AUTOMATIC_RETRY_FAILURE_CODES.has(failureCode)
}

function boundedUsage(usage: ProductProductionTaskUsageV1, reservation: ProductTaskBudgetReservationV1): void {
  const violations = productProductionTaskUsageBudgetViolationsV1(usage, reservation)
  if (violations.length > 0) {
    throw ((sfErrorP027) => new SfProjectCopyError("/source_ad519013ed4516f9e1b5f6d8", `[product-production-scheduler] task usage 超出 Plan 预算预留:${sfErrorP027}`, {p0: sfErrorP027}))(`${(violations.join(','))}`)
  }
}

function sumTaskUsage(usages: readonly ProductProductionTaskUsageV1[]): ProductProductionTaskUsageV1 {
  const knownCosts = usages.map(usage => usage.costUsd)
  return {
    modelCalls: usages.reduce((sum, usage) => sum + usage.modelCalls, 0),
    inputTokens: usages.reduce((sum, usage) => sum + usage.inputTokens, 0),
    outputTokens: usages.reduce((sum, usage) => sum + usage.outputTokens, 0),
    mediaCalls: usages.reduce((sum, usage) => sum + usage.mediaCalls, 0),
    costUsd: knownCosts.some(value => value == null)
      ? null : knownCosts.reduce<number>((sum, value) => sum + (value ?? 0), 0),
    durationMs: usages.reduce((sum, usage) => sum + usage.durationMs, 0),
    storageBytes: usages.reduce((sum, usage) => sum + usage.storageBytes, 0),
  }
}

function proportionalTaskCostUpperBoundV1(
  reservation: ProductTaskBudgetReservationV1,
  usage: ProductProductionTaskUsageV1,
): number | null {
  if (usage.costUsd != null) return usage.costUsd
  if (reservation.maximumCostUsd == null) return null
  const reservedCalls = reservation.modelCalls + reservation.mediaCalls
  const actualCalls = usage.modelCalls + usage.mediaCalls
  if (reservedCalls === 0) return actualCalls === 0 ? 0 : reservation.maximumCostUsd
  return reservation.maximumCostUsd * Math.min(1, actualCalls / reservedCalls)
}

export function remainingTaskAttemptBudgetV1(input: {
  task: Pick<ProductProductionPlanTaskV3, 'taskKey' | 'skillId' | 'budgetReservation'>
  ledger: Pick<SchedulerLedgerV2, 'attempts'>
  controlEpoch: number
}): ProductTaskBudgetReservationV1 {
  // The current text-adventure production plan budgets specialist retries as
  // distinct attempts and reserves retry headroom at the Build level. Keep
  // that shipped contract intact while bounded multi-call tasks consume one
  // task-lifetime reservation. P1/P9 keep that reservation across recovery
  // epochs as well: changing control authority does not replenish paid calls.
  if (input.task.skillId?.startsWith('text-adventure.') === true) {
    return structuredClone(input.task.budgetReservation)
  }
  const boundedAcrossEpochs = input.task.skillId === 'text-open-world.production.source-curation.v1'
    || input.task.skillId === 'text-open-world.production.scene-scripts.v1'
  const prior = sumTaskUsage(input.ledger.attempts
    .filter(entry => (boundedAcrossEpochs
      ? entry.controlEpoch <= input.controlEpoch : entry.controlEpoch === input.controlEpoch)
      && entry.taskKey === input.task.taskKey && entry.usage != null
      && (boundedAcrossEpochs || entry.usageKnown))
    .map(entry => ({
      ...entry.usage!,
      costUsd: proportionalTaskCostUpperBoundV1(input.task.budgetReservation, entry.usage!),
    })))
  const reservation = input.task.budgetReservation
  return {
    modelCalls: Math.max(0, reservation.modelCalls - prior.modelCalls),
    inputTokens: Math.max(0, reservation.inputTokens - prior.inputTokens),
    outputTokens: Math.max(0, reservation.outputTokens - prior.outputTokens),
    mediaCalls: Math.max(0, reservation.mediaCalls - prior.mediaCalls),
    maximumCostUsd: reservation.maximumCostUsd == null
      ? null
      : Math.max(0, reservation.maximumCostUsd - (prior.costUsd ?? 0)),
    durationMs: Math.max(0, reservation.durationMs - prior.durationMs),
    storageBytes: Math.max(0, reservation.storageBytes - prior.storageBytes),
  }
}

async function assertBuildLifetimeBudgetCapacity(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  controlEpoch: number
  executingAttempt: {
    taskKey: string
    runId: number
    attempt: number
    idempotencyKey: string
    reservation: ProductTaskBudgetReservationV1
  }
  measuredUsage?: ProductProductionTaskUsageV1
}): Promise<void> {
  const current = await currentProductionBuild(input.scope, input.productionId)
  if (current.build.id !== input.buildId || current.build.controlEpoch !== input.controlEpoch) {
    throw new SfProjectCopyError("/source_3250b9247e5ce827a233eb99", '[product-production-scheduler] Build lifetime budget 复验 epoch 已过期')
  }
  const plan = parseProductProductionPlanV3(
    current.build.planJson, current.brief, current.briefRow.briefHash,
  )
  const check = (build: ProductBuildRecordV1) => {
    const ledger = parseLedger(build.budgetLedgerJson)
    const executing = ledger.tasks[input.executingAttempt.taskKey]
    if (executing?.status !== 'claimed' || executing.runId !== input.executingAttempt.runId
      || executing.attempt !== input.executingAttempt.attempt
      || executing.idempotencyKey !== input.executingAttempt.idempotencyKey) {
      throw new SfProjectCopyError("/source_0540278453652de371003dbe", '[product-production-scheduler] Build lifetime budget 执行 attempt 已过期')
    }
    const exceeded = buildLifetimeBudgetExceededFieldsV1({ ledger, plan, brief: current.brief,
      controlEpoch: build.controlEpoch, currentClaim: input.executingAttempt })
    return { ledger, executing, exceeded }
  }
  const measured = input.measuredUsage
  const exceeded = measured == null ? check(current.build).exceeded
    : await db.transaction('rw', db.productBuilds, db.productProductions, async () => {
      const build = await db.productBuilds.get(input.buildId)
      const production = await db.productProductions.get(input.productionId)
      if (!build || build.controlEpoch !== input.controlEpoch || build.planHash !== current.build.planHash
        || build.briefHash !== current.build.briefHash || build.status !== 'building'
        || build.productionId !== input.productionId || production?.controlEpoch !== input.controlEpoch
        || production.status !== 'producing') {
        throw new SfProjectCopyError("/source_83b1d5c8d4fbf046e4825c37", '[product-production-scheduler] Build lifetime budget 复验授权已停止')
      }
      const checked = check(build)
      const usage = parseLedgerUsage(measured, 'measured-output-claim')
      const previous = observedTaskClaimUsageV1(checked.executing)
      if (previous && canonicalProductProductionJsonV2(previous) !== canonicalProductProductionJsonV2(usage)) {
        throw new SfProjectCopyError("/source_c518231e18bccac5e01ab5ee", '[product-production-scheduler] Build lifetime budget 不可覆写原 attempt 计量')
      }
      // Publish this measurement before a sibling can check the same space.
      // A rejected response is still billed. Final disposition moves this one
      // attempt to history without charging the claimed usage twice.
      if (!previous || checked.exceeded.length > 0) {
        checked.ledger.tasks[input.executingAttempt.taskKey] = { ...checked.executing, usage }
        const updatedAt = Date.now()
        const task = plan.tasks.find(value => value.taskKey === input.executingAttempt.taskKey)
        if (!task) throw new SfProjectCopyError("/source_341c4801a6cadb97bb50bd31", '[product-production-scheduler] 计量缺少原 Plan task')
        const failedStatus = task.failurePolicy === 'fail-build' ? 'failed' : 'recovery-required'
        const over = checked.exceeded.length > 0
        await db.productBuilds.update(input.buildId, {
          budgetLedgerJson: canonicalProductProductionJsonV2(checked.ledger), updatedAt,
          // Revoke admission in this same write. A sibling that has received
          // its response but has not committed an Artifact cannot slip in
          // while the over-budget callback is still writing its Run events.
          ...(over ? { status: failedStatus, failureJson: canonicalProductProductionJsonV2(taskFailureEnvelope(build.failureJson, {
            taskKey: task.taskKey, attempt: input.executingAttempt.attempt, code: 'task-budget-exceeded',
            detail: getProjectCopy().text('/source_1c7be8e0cd83698599b0d783', { p0: String(checked.exceeded.join(',')) }),
            failureProvenance: { runId: input.executingAttempt.runId, rootRunId: checked.ledger.rootRunId,
              planHash: build.planHash, controlEpoch: input.controlEpoch, attempt: input.executingAttempt.attempt },
          })) } : {}),
        })
        if (over && failedStatus === 'failed') await db.productProductions.update(input.productionId, {
          status: 'failed', stateRevision: production.stateRevision + 1, updatedAt,
        })
      }
      return checked.exceeded
    })
  if (exceeded.length > 0) {
    throw ((sfErrorP026) => new SfProjectCopyError("/source_1c7be8e0cd83698599b0d783", `[product-production-scheduler] Build lifetime budget 不足:${sfErrorP026}`, {p0: sfErrorP026}))(`${(exceeded.join(','))}`)
  }
}

function observedTaskClaimUsageV1(entry: LedgerTaskV1 | undefined): ProductProductionTaskUsageV1 | null {
  // The unreturned claim has zero usage. A positive claimed output is a
  // measurement awaiting admission or cancellation, not a second attempt.
  return entry?.status === 'claimed' && (entry.usage?.outputTokens ?? 0) > 0 ? entry.usage : null
}

function normalizedBindings(
  task: ProductProductionPlanTaskV3,
  bindings: readonly ProductProductionCapabilityBindingV1[],
): ProductProductionCapabilityBindingV1[] {
  const byKey = new Map(bindings.map(binding => [binding.requirementKey, binding]))
  return task.capabilityRequirementKeys.map(requirementKey => {
    const binding = byKey.get(requirementKey)
    if (!binding || !isSha256Hash(binding.bindingHash) || !binding.adapterId.trim()) {
      throw ((sfErrorP025) => new SfProjectCopyError("/source_65ef669199a7cfa7b0ea71b6", `[product-production-scheduler] 缺少非密钥 capability binding:${sfErrorP025}`, {p0: sfErrorP025}))(`${(requirementKey)}`)
    }
    const provider = binding.provider?.trim()
    const model = binding.model?.trim()
    if ((provider && !model) || (!provider && model)) {
      throw ((sfErrorP024) => new SfProjectCopyError("/source_76353326ea57f32e9ef770c5", `[product-production-scheduler] capability provider/model 必须成对冻结:${sfErrorP024}`, {p0: sfErrorP024}))(`${(requirementKey)}`)
    }
    return {
      requirementKey,
      bindingHash: binding.bindingHash,
      adapterId: binding.adapterId.trim(),
      ...(provider && model ? { provider, model } : {}),
    }
  })
}

/** A zero-cost Creator media lane is authorized to execute locally only. Its
 * durable tool marker must remain distinguishable from a remote provider
 * dispatch so a process crash can be retried without an unknown-charge hold. */
function isLocalProceduralMediaTaskV1(
  task: ProductProductionPlanTaskV3,
  bindings: readonly ProductProductionCapabilityBindingV1[],
  authorizedCreatorImportAdapter: string | null = null,
): boolean {
  if (task.executionMode !== 'media-provider'
    || !['media.visual', 'media.audio'].includes(task.taskKey)
    || task.budgetReservation.maximumCostUsd !== 0) return false
  const expectedAdapter = task.taskKey === 'media.visual'
    ? authorizedCreatorImportAdapter ?? 'storyforge.procedural-svg.v1'
    : 'storyforge.procedural-audio.v1'
  if (task.capabilityRequirementKeys.length === 0) {
    throw ((sfErrorP023) => new SfProjectCopyError("/source_b7f6bd4a94c269f91af1ab5f", `[product-production-scheduler] ${sfErrorP023} 零费用程序化任务缺少 capability 绑定`, {p0: sfErrorP023}))(`${(task.taskKey)}`)
  }
  for (const requirementKey of task.capabilityRequirementKeys) {
    const binding = bindings.find(item => item.requirementKey === requirementKey)
    if (!binding || binding.adapterId !== expectedAdapter || !isSha256Hash(binding.bindingHash)) {
      throw ((sfErrorP022) => new SfProjectCopyError("/source_f680cd8858c59e3da1a18536", `[product-production-scheduler] ${sfErrorP022} 未获匹配的本地程序化或Creator导入授权`, {p0: sfErrorP022}))(`${(task.taskKey)}`)
    }
  }
  return true
}

class ProductProductionDurableBoundaryInterruptionV1 extends Error {
  constructor(error: unknown) {
    super(error instanceof Error ? error.message : String(error))
    ;(this as Error & { cause?: unknown }).cause = error
    this.name = 'ProductProductionDurableBoundaryInterruptionV1'
  }
}

function artifactWriteTargets(task: ProductProductionPlanTaskV3) {
  if (task.skillId) {
    const skill = getAgentSkillV1(task.skillId)
    return skill.writeTargets.map(target => ({
      table: target.table,
      fields: [...target.fields],
      mode: 'candidate-only' as const,
      ...(target.adoptionExtension ? { adoptionExtension: target.adoptionExtension } : {}),
    }))
  }
  return [{
    table: 'productBuildArtifacts', fields: [], mode: 'candidate-only' as const,
    adoptionExtension: 'product-production-artifacts',
  }]
}

function taskContextSourceKeys(
  task: ProductProductionPlanTaskV3,
  excludeRepairFeedback = false,
): string[] {
  if (task.contextProfile === 'avg-task-v1') return ['product-production.avg-task-inputs']
  if (task.contextProfile === 'avg-visual-planning-v4') return ['product-production.avg-visual-planning-inputs']
  if (task.contextProfile === 'avg-visual-planning-v5') return ['product-production.avg-visual-planning-inputs-v5']
  if (task.contextProfile === 'avg-sound-planning-v1') return ['product-production.avg-sound-planning-inputs']
  if (isTtrpgOpenEmptyMediaTaskV3(task)) return []
  // The deterministic runtime compiler receives immutable artifact rows via
  // inputArtifacts and binds their hashes in structuralInput. Re-serializing
  // the same full payload into a model-style context duplicates tens of
  // thousands of tokens without adding authority or compiler input.
  if (task.executionMode === 'deterministic' && task.kind === 'runtime-package') {
    return ['product-production.brief']
  }
  if (task.skillId) {
    const skill = getAgentSkillV1(task.skillId)
    return [
      ...skill.contextSourceKeys,
      ...skill.optionalContextSourceKeys.filter(key => (
        (key !== 'product-production.artifact-inputs' || task.inputArtifactKeys.length > 0)
        && (key !== 'product-production.repair-feedback' || !excludeRepairFeedback)
      )),
    ]
  }
  return ['product-production.brief', ...(task.inputArtifactKeys.length > 0 ? ['product-production.artifact-inputs'] : [])]
}

function taskRequiredContextSourceKeys(task: ProductProductionPlanTaskV3): string[] {
  if (task.contextProfile === 'avg-task-v1') return ['product-production.avg-task-inputs']
  if (task.contextProfile === 'avg-visual-planning-v4') return ['product-production.avg-visual-planning-inputs']
  if (task.contextProfile === 'avg-visual-planning-v5') return ['product-production.avg-visual-planning-inputs-v5']
  if (task.contextProfile === 'avg-sound-planning-v1') return ['product-production.avg-sound-planning-inputs']
  if (isTtrpgOpenEmptyMediaTaskV3(task)) return []
  if (task.executionMode === 'deterministic' && task.kind === 'runtime-package') {
    return ['product-production.brief']
  }
  if (task.skillId) {
    const skill = getAgentSkillV1(task.skillId)
    return [...new Set([
      ...skill.contextSourceKeys,
      ...(task.inputArtifactKeys.length > 0 && taskContextSourceKeys(task).includes('product-production.artifact-inputs')
        ? ['product-production.artifact-inputs'] : []),
    ])]
  }
  return ['product-production.brief', ...(task.inputArtifactKeys.length > 0 ? ['product-production.artifact-inputs'] : [])]
}

function taskContractContextSourceKeys(task: ProductProductionPlanTaskV3): string[] {
  const normal = taskContextSourceKeys(task)
  const skill = task.skillId ? getAgentSkillV1(task.skillId) : null
  return [...new Set([
    ...normal,
    ...(skill?.contextGateway?.providerSourceKeys ?? []),
    ...(productProductionTaskUsesWorldGatewayV1(task) ? ['worldRelease'] : []),
  ])]
}

function combineRegisteredContextAssembliesV1(input: {
  primary: AssembleContextResult
  supplemental: AssembleContextResult
  inputBudget: number
}): AssembleContextResult {
  const totalInputTokens = input.primary.totalInputTokens + input.supplemental.totalInputTokens
  return {
    text: `${input.primary.text}\n\n${input.supplemental.text}`,
    segments: [...input.primary.segments, ...input.supplemental.segments],
    included: [...new Set([...input.primary.included, ...input.supplemental.included])],
    omitted: [...new Set([...input.primary.omitted, ...input.supplemental.omitted])],
    trimmed: [...new Set([...input.primary.trimmed, ...input.supplemental.trimmed])],
    sourceEvidence: [...(input.primary.sourceEvidence ?? []), ...(input.supplemental.sourceEvidence ?? [])],
    sourceSnapshots: [...(input.primary.sourceSnapshots ?? []), ...(input.supplemental.sourceSnapshots ?? [])],
    totalInputTokens,
    inputBudget: Math.max(1, input.inputBudget, totalInputTokens),
    overBudgetBeforeTrim: input.primary.overBudgetBeforeTrim || input.supplemental.overBudgetBeforeTrim
      || false,
    overBudgetAfterTrim: input.primary.overBudgetAfterTrim || input.supplemental.overBudgetAfterTrim
      || false,
  }
}

export function combineProductProductionContextV1(input: {
  instructionLocale?: import('../../i18n/catalog').LangCode
  assembled: AssembleContextResult
  worldContent: string
  worldContentHash: string
  worldTokens: number
  inputBudget: number
}): AssembleContextResult {
  const separator = input.assembled.text.trim() && input.worldContent.trim() ? '\n\n' : ''
  const text = `${input.assembled.text}${separator}${input.worldContent}`
  const included = [...new Set([...input.assembled.included, 'worldRelease'])]
  const totalInputTokens = input.assembled.totalInputTokens + input.worldTokens
  return {
    ...input.assembled,
    text,
    segments: [
      ...input.assembled.segments,
      {
        label: formatProjectCopyText(input.instructionLocale, '/source_751121e4cd0311014915e05d', '冻结世界版本按需读取'), layer: 'L0', content: input.worldContent,
        tokens: input.worldTokens, trimmable: false,
      },
    ],
    included,
    omitted: input.assembled.omitted.filter(key => key !== 'worldRelease'),
    trimmed: input.assembled.trimmed.filter(key => key !== 'worldRelease'),
    sourceEvidence: [
      ...(input.assembled.sourceEvidence ?? []),
      {
        key: 'worldRelease', status: 'included', delivery: 'full',
        sourceHash: input.worldContentHash,
        originalCharacters: input.worldContent.length,
        inputCharacters: input.worldContent.length,
        originalTokens: input.worldTokens,
        inputTokens: input.worldTokens,
      },
    ],
    totalInputTokens,
    inputBudget: Math.max(1, input.inputBudget, totalInputTokens),
    overBudgetBeforeTrim: false,
    overBudgetAfterTrim: false,
  }
}

async function rootContract(scope: WorkspaceScope, build: { id: number; buildNumber: number; controlEpoch: number; planHash: string }) {
  const runtimeBindingHash = await hashProductProductionValueV2({
    schema: 'storyforge.product-production-root-runtime',
    version: 1,
    executor: 'product-production-scheduler',
    planHash: build.planHash,
  })
  return {
    version: 1 as const,
    objective: `负责 ProductBuild ${build.buildNumber} 的有界 DAG 所有权、预算与 terminal join`,
    workflowKind: 'long-running-resumable' as const,
    scope: {
      projectId: scope.projectId,
      worldGroupId: null,
      productProduction: {
        productBuildId: build.id,
        buildNumber: build.buildNumber,
        controlEpoch: build.controlEpoch,
        planHash: build.planHash,
        taskKey: ROOT_TASK_KEY,
      },
    },
    permissions: {
      contextSourceKeys: ['product-production.brief'],
      writeTargets: [{
        table: 'productBuilds', fields: [], mode: 'candidate-only' as const,
        adoptionExtension: 'product-production-builds',
      }],
    },
    runtimeBindingHash,
    dependencyReceiptPolicy: { requiredForJoin: true as const, verifierSetVersion: 'product-production-root-v1' },
    budget: {
      maxModelCalls: 1, maxToolCalls: 0, maxInputTokens: 1, maxOutputTokens: 1,
      maxAttemptsPerStep: 1,
    },
    acceptance: [
      { id: 'product-production.children', kind: 'deterministic-check' as const, required: true },
      { id: 'product-production.package', kind: 'gate-passed' as const, required: true },
    ],
    verificationPlan: [{
      id: 'product-production.root-terminal', kind: 'terminal' as const,
      verifier: 'product-production-root-v1',
      criterionIds: ['product-production.children', 'product-production.package'],
    }],
    failurePolicy: {
      onProtocolError: 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

async function taskContract(input: {
  scope: WorkspaceScope
  rootRunId: number
  build: { id: number; buildNumber: number; controlEpoch: number; planHash: string }
  task: ProductProductionPlanTaskV3
  capabilityBindingHash?: string
}) {
  const zeroMedia = isTtrpgOpenEmptyMediaTaskV3(input.task)
  const sourceKeys = taskContractContextSourceKeys(input.task)
  const skill = input.task.skillId ? getAgentSkillV1(input.task.skillId) : null
  const executionIdentityHash = await productProductionTaskExecutionIdentityHashV1(input.task)
  const runtimeBindingHash = await hashProductProductionValueV2({
    schema: 'storyforge.product-production-task-runtime',
    version: 1,
    executor: 'product-production-scheduler',
    planHash: input.build.planHash,
    taskKey: input.task.taskKey,
    taskKind: input.task.kind,
    executionMode: input.task.executionMode,
    skillId: input.task.skillId ?? null,
    executionIdentityHash,
    capabilityBindingHash: input.capabilityBindingHash ?? null,
  })
  return {
    version: 1 as const,
    objective: `执行 ProductBuild ${input.build.buildNumber} 的任务 ${input.task.taskKey}`,
    workflowKind: 'long-running-resumable' as const,
    ownership: { parentRunId: input.rootRunId, relation: `task:${input.task.taskKey}` },
    scope: {
      projectId: input.scope.projectId,
      worldGroupId: null,
      productProduction: {
        productBuildId: input.build.id,
        buildNumber: input.build.buildNumber,
        controlEpoch: input.build.controlEpoch,
        planHash: input.build.planHash,
        taskKey: input.task.taskKey,
      },
    },
    permissions: { contextSourceKeys: sourceKeys, writeTargets: zeroMedia ? [] : artifactWriteTargets(input.task) },
    runtimeBindingHash,
    ...(skill ? { executionBindings: [{ stepId: input.task.taskKey, ...createAgentSkillExecutionBindingV1(skill) }] } : {}),
    dependencyReceiptPolicy: { requiredForJoin: true as const, verifierSetVersion: 'product-production-task-v1' },
    budget: {
      maxModelCalls: zeroMedia ? 0 : Math.max(1, input.task.budgetReservation.modelCalls),
      // The existing tool-only contract requires a minimum capacity of one;
      // this pure kernel does not call a tool and settles zero actual usage.
      maxToolCalls: zeroMedia ? 1 : input.task.budgetReservation.mediaCalls,
      maxInputTokens: zeroMedia ? 0 : Math.max(1, input.task.budgetReservation.inputTokens),
      maxOutputTokens: zeroMedia ? 0 : Math.max(1, input.task.budgetReservation.outputTokens),
      maxAttemptsPerStep: input.task.maxAttempts,
    },
    acceptance: [
      { id: `${input.task.taskKey}.output`, kind: 'output-present' as const, required: true },
      { id: `${input.task.taskKey}.gates`, kind: 'gate-passed' as const, required: true },
    ],
    verificationPlan: [{
      id: `${input.task.taskKey}.terminal`, kind: 'terminal' as const,
      verifier: 'product-production-task-v1',
      criterionIds: [`${input.task.taskKey}.output`, `${input.task.taskKey}.gates`],
    }],
    failurePolicy: {
      onProtocolError: input.task.maxAttempts > 1 ? 'retry' as const : 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

function productProductionTaskExecutionIdentityPayloadV1(
  task: ProductProductionPlanTaskV3,
  frozenBindings?: AgentRunSnapshotV1['contract']['executionBindings'],
) {
  const executionBindings = frozenBindings ?? (task.skillId
    ? [{ stepId: task.taskKey, ...createAgentSkillExecutionBindingV1(getAgentSkillV1(task.skillId)) }]
    : [])
  return {
    schema: 'storyforge.product-production-task-execution-identity',
    version: 1,
    taskKey: task.taskKey,
    taskKind: task.kind,
    executionMode: task.executionMode,
    executionBindings,
    ...(task.contextProfile ? { contextProfile: task.contextProfile } : {}),
  }
}

/**
 * Stable identity of the executable semantics currently registered for a Plan
 * task. In particular this binds Skill promptVersion/tool schema rather than
 * treating a stable skillId as proof that an older model artifact is fresh.
 */
export async function productProductionTaskExecutionIdentityHashV1(
  task: ProductProductionPlanTaskV3,
): Promise<string> {
  return hashProductProductionValueV2(productProductionTaskExecutionIdentityPayloadV1(task))
}

export async function frozenProductProductionTaskExecutionIdentityHashV1(
  task: ProductProductionPlanTaskV3,
  snapshot: Pick<AgentRunSnapshotV1, 'contract'>,
): Promise<string> {
  return hashProductProductionValueV2(productProductionTaskExecutionIdentityPayloadV1(
    task,
    snapshot.contract.executionBindings ?? [],
  ))
}

async function append<T extends AgentRunEventTypeV1>(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: T,
  payload: AgentRunEventPayloadByTypeV1[T],
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope, runId: snapshot.run.id, type, payload,
    expectedLastSequence: snapshot.projection.lastSequence,
  })
}

async function cancelNonTerminalBuildRunsAfterStopV1(input: {
  scope: WorkspaceScope
  buildId: number
  controlEpoch: number
}): Promise<boolean> {
  const before = await db.productBuilds.get(input.buildId)
  if (before && Number(parsedObject(before.planJson).controlEpoch) <= input.controlEpoch) {
    const prepared = await prepareStoppedClaimAccountingV1(input.scope, before)
    if (prepared.ledger.attempts.length > parseLedger(before.budgetLedgerJson).attempts.length) {
      const committed = await db.transaction('rw', db.productBuilds, db.agentRuns, async () => {
        const current = await db.productBuilds.get(input.buildId)
        if (!current || current.controlEpoch !== before.controlEpoch || current.planHash !== before.planHash
          || current.budgetLedgerJson !== before.budgetLedgerJson
          || !await stoppedClaimWitnessesCurrentV1(prepared.witnesses)) return false
        await db.productBuilds.update(input.buildId, {
          budgetLedgerJson: canonicalProductProductionJsonV2(prepared.ledger), updatedAt: Date.now(),
        })
        return true
      })
      // A concurrent provider settlement or Run advance won the read set.
      // Leave its Run intact; a later cycle can retry cleanup without a call.
      if (!committed) return false
    }
  }
  const rows = await db.agentRuns.where('productBuildId').equals(input.buildId).toArray()
  let retiredRun = false
  for (const row of rows) {
    if (row.id == null) continue
    let latest = await readAgentRunV1(input.scope, row.id)
    const productionScope = latest.contract.scope.productProduction
    if (!productionScope
      || productionScope.controlEpoch > input.controlEpoch
      || (latest.projection.state !== 'planned' && latest.projection.state !== 'running')) continue
    retiredRun = true
    try {
      await append(input.scope, latest, 'run.cancelled', {
        reason: 'scheduler-cycle-ended-after-build-stop',
      })
    } catch (error) {
      // Another callback may settle between the read and append. Re-read once:
      // a terminal winner is safe; a still-live child means cleanup genuinely
      // failed and must not be hidden.
      latest = await readAgentRunV1(input.scope, row.id)
      if (latest.projection.state === 'planned' || latest.projection.state === 'running') throw error
    }
  }
  return retiredRun
}

async function currentProductionBuild(scope: WorkspaceScope, productionId: number) {
  const production = await db.productProductions.get(productionId)
  if (!production || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })
    || production.currentBuildNumber == null || production.currentBriefRevision == null) {
    throw new SfProjectCopyError("/source_0e23610968b9961d63d3e3a0", '[product-production-scheduler] Production/当前 Build 不存在')
  }
  const [build, briefRow] = await Promise.all([
    db.productBuilds.where('[productionId+buildNumber]').equals([production.id!, production.currentBuildNumber]).first(),
    db.productProductionBriefs.where('[productionId+revision]').equals([production.id!, production.currentBriefRevision]).first(),
  ])
  if (!build || !briefRow || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })
    || briefRow.status !== 'authorized' || build.briefHash !== briefRow.briefHash) {
    throw new SfProjectCopyError("/source_2b6255b6a438d6558b16ea8c", '[product-production-scheduler] Build/Brief 不满足调度条件')
  }
  const creatorAuthority = briefRow.briefKind === 'text-open-world-creator-v1'
    ? await readTextOpenWorldCreatorDerivedBuildAuthorityV1({ scope, buildId: build.id! })
    : null
  const brief = creatorAuthority?.contracts.executionBrief
    ?? parseProductProductionBriefV3(briefRow.briefJson)
  if (!creatorAuthority && await hashProductProductionValueV2(brief) !== briefRow.briefHash) {
    throw new SfProjectCopyError("/source_0ad2bd77f78e1d636480ccd5", '[product-production-scheduler] Brief hash 校验失败')
  }
  return {
    production,
    build,
    briefRow,
    brief,
    creatorContracts: creatorAuthority?.contracts ?? null,
    creatorAuthority,
    repairAuthority: creatorAuthority?.repair ?? null,
    mediaAuthority: creatorAuthority?.media ?? null,
  }
}

/** Called only by new scheduling writes, never by historical proof replay or
 * paid-attempt settlement. The caller includes these existing authority rows
 * in the same native transaction as its Build claim/plan write. */
async function assertOpenWorldSchedulingSourceInTransactionV1(build: ProductBuildRecordV1): Promise<void> {
  const production = await db.productProductions.get(build.productionId)
  if (production?.productType !== 'text-open-world') return
  const brief = await db.productProductionBriefs.where('[productionId+revision]')
    .equals([build.productionId, build.briefRevision]).first()
  if (!brief || brief.status !== 'authorized' || !['producing', 'preview-ready'].includes(production.status)
    || production.projectId !== build.projectId || production.worldId !== build.worldId
    || production.workId !== build.workId || brief.projectId !== build.projectId
    || brief.worldId !== build.worldId || brief.workId !== build.workId
    || brief.briefHash !== build.briefHash || production.currentBriefRevision !== build.briefRevision
    || production.currentBuildNumber !== build.buildNumber || production.controlEpoch !== build.controlEpoch) {
    throw new SfProjectCopyError("/source_9ee4ca2b761a82a17b4933e4", '[product-production-scheduler] 新调度的来源/Build 身份已变化')
  }
  assertTextOpenWorldProductionNewWorkV1(production, brief, '领取新制作任务')
}

export function productProductionEvolutionTaskLaneV1(
  taskKey: string,
): 'content' | 'product' | 'visual' | 'audio' | null {
  const openLane = ttrpgOpenEvolutionTaskLaneV1(taskKey)
  if (openLane) return openLane
  if (taskKey.startsWith('content.scene-script.act-')
    || taskKey.startsWith('content.dialogue-pass.act-')
    || taskKey === 'production.supervision'
    || taskKey === 'content.source-sufficiency'
    || taskKey === 'content.design'
    || taskKey === 'content.story-bible'
    || taskKey === 'content.cast-bible'
    || taskKey === 'content.narrative'
    || taskKey === 'content.adventure-architecture'
    || taskKey === 'content.narrative-arc-scenes'
    || taskKey === 'content.narrative-decision-plan'
    || taskKey === 'content.narrative-arc-plan'
    || taskKey === 'content.ending-route-plan'
    || taskKey === 'content.main-quest-plan'
    || taskKey === 'content.quest-script'
    || taskKey.startsWith('content.quest-script.main.act-')
    || taskKey === 'content.quest-script.supplemental'
    || taskKey === 'content.adventure-side-quests'
    || taskKey === 'content.adventure-ambient-events'
    || textAdventureQualityReviewScopeFromTaskKeyV1(taskKey) != null
    || taskKey === 'content.adventure-quality-review') return 'content'
  if (taskKey === 'content.product-module') return 'product'
  if (taskKey === 'media.requirements' || taskKey === 'media.visual-bible.compile'
    || taskKey === 'media.vision-preflight' || taskKey === 'media.anchor-author-gate'
    || /^media\.visual-quality-review\.batch-\d+$/.test(taskKey)
    || taskKey === 'media.visual'
    || taskKey.startsWith('media.visual.')) return 'visual'
  if (taskKey === 'media.audio' || taskKey.startsWith('media.audio.')) return 'audio'
  return null
}

/**
 * A public quality scorecard is only a deterministic projection of the four
 * independently receipted review batches. If that public evidence is invalid
 * or cannot identify a repair owner, carrying the private batches and merely
 * re-running the assembler would reproduce the same result forever.
 */
export function textAdventureQualityReviewRerunTaskKeysV1(
  plan: Pick<ProductProductionPlanV3, 'tasks'>,
): Set<string> {
  const plannedTaskKeys = new Set(plan.tasks.map(task => task.taskKey))
  return new Set([
    ...textAdventureQualityReviewBatchTaskKeysV1()
      .filter(taskKey => plannedTaskKeys.has(taskKey)),
    'content.adventure-quality-review',
  ])
}

function textAdventureQualityRollbackInvalidatedTaskKeysV1(
  plan: Pick<ProductProductionPlanV3, 'tasks'>,
): Set<string> {
  const invalidated = textAdventureQualityReviewRerunTaskKeysV1(plan)
  let expanded = true
  while (expanded) {
    expanded = false
    for (const task of plan.tasks) {
      if (invalidated.has(task.taskKey)
        || !task.dependsOn.some(dependency => invalidated.has(dependency))) continue
      invalidated.add(task.taskKey)
      expanded = true
    }
  }
  return invalidated
}

export interface TextAdventureInvalidQualityRollbackSourceV1 {
  originControlEpoch: number
  invalidReviewContentHash: string
}

export function textAdventureRecoveryUsesQualityRollbackV1(
  affectedLanes: readonly string[] | undefined,
): boolean {
  return !(affectedLanes?.length === 1
    && (affectedLanes[0] === 'production-budget' || affectedLanes[0] === 'runtime'))
}

/**
 * Resolves a semantically invalid review to its one cryptographically signed
 * origin row. Cross-Build recovery must carry from this exact epoch or not
 * reuse at all; it must never substitute a nearer historical Artifact.
 */
export async function textAdventureInvalidQualityRollbackSourceV1(input: {
  buildId: number
  declaredControlEpoch: number
}): Promise<TextAdventureInvalidQualityRollbackSourceV1 | null> {
  if (!Number.isInteger(input.declaredControlEpoch) || input.declaredControlEpoch < 0) {
    throw new SfProjectCopyError("/source_019fe0f5997cc78de3270895", '[product-production-scheduler] 无效审查回滚基线 epoch 无效')
  }
  const originControlEpoch = await invalidTextAdventureQualityReviewRollbackEpochV1({
    buildId: input.buildId,
    beforeControlEpoch: input.declaredControlEpoch + 1,
  })
  if (originControlEpoch == null) return null
  const build = await db.productBuilds.get(input.buildId)
  if (build?.controlEpoch === input.declaredControlEpoch && build.worldId != null && build.workId != null
    && isSha256Hash(build.planHash)) {
    let plan: ProductProductionPlanV3 | null = null
    try { plan = parseProductProductionPlanV3(build.planJson) } catch { /* Legacy rows may not have a Plan; they cannot prove a newer prefix. */ }
    if (plan && await hashProductProductionValueV2(plan) === build.planHash
      && await productProductionRecoveryHasNewerCompatibleRootV1({
        scope: { projectId: build.projectId, worldId: build.worldId, workId: build.workId },
        buildId: input.buildId, plan, originControlEpoch,
        currentControlEpoch: input.declaredControlEpoch,
      })) return null
  }
  const candidates = (await db.productBuildArtifacts.where('buildId').equals(input.buildId).toArray())
    .filter(row => row.artifactKey === 'quality.adventure-review'
      && row.controlEpoch === originControlEpoch
      && isSha256Hash(row.contentHash)
      && isSha256Hash(row.producerReceiptHash ?? ''))
  const verified: ProductBuildArtifactRecordV1[] = []
  for (const row of candidates) {
    const payload = parsedObject(row.payloadJson)
    if (payload.passed === false
      && await hashProductProductionValueV2(payload) === row.contentHash) verified.push(row)
  }
  if (verified.length !== 1) {
    throw new SfProjectCopyError("/source_699cd5f6a9fdfb2858c0d72f", '[product-production-scheduler] 无效审查原产 row 缺失或不唯一')
  }
  return {
    originControlEpoch,
    invalidReviewContentHash: verified[0].contentHash,
  }
}

interface TextAdventureParentQualityRollbackContextV1 {
  sourceBuildId: number
  sourceBuildNumber: number
  sourceArtifacts: ProductBuildArtifactRecordV1[]
  recoverySource: {
    briefHash: string
    planHash: string
    controlEpoch: number
    qualityRollback: TextAdventureInvalidQualityRollbackSourceV1
  }
}

/**
 * Re-opens only the direct recovery lineage frozen into the authorized Brief.
 * This is intentionally stricter than ordinary evolution reuse because it is
 * also used to repair a child Build that an older scheduler already populated
 * from a semantically invalid parent epoch.
 */
async function textAdventureParentQualityRollbackContextV1(input: {
  scope: WorkspaceScope
  build: {
    id?: number
    productionId: number
    parentBuildNumber: number | null
  }
  brief: ProductProductionBriefV3
}): Promise<TextAdventureParentQualityRollbackContextV1 | null> {
  const base = input.brief.evolution?.base
  const usesQualityRollback = textAdventureRecoveryUsesQualityRollbackV1(
    input.brief.evolution?.affectedLanes,
  )
  if (base?.kind !== 'recovery-build' || input.build.id == null
    || input.build.parentBuildNumber !== base.buildNumber || !usesQualityRollback) return null
  const parentBuild = await db.productBuilds
    .where('[productionId+buildNumber]').equals([input.build.productionId, base.buildNumber]).first()
  const rejectedVisualRecovery = parentBuild?.status === 'cancelled'
    && input.brief.evolution?.affectedLanes.length === 1
    && input.brief.evolution.affectedLanes[0] === 'visual'
  if (rejectedVisualRecovery) return null
  if (!parentBuild || parentBuild.id == null
    || !await assertRecordInScope(input.scope, 'productBuilds', parentBuild, { owner: 'work' })
    || parentBuild.productionId !== input.build.productionId
    || parentBuild.status !== 'recovery-required'
    || parentBuild.briefHash !== base.briefHash
    || parentBuild.planHash !== base.planHash
    || parentBuild.controlEpoch !== base.controlEpoch) {
    throw new SfProjectCopyError("/source_bf7075cd5afd6013370f5b39", '[product-production-scheduler] 子 Build 的恢复父链已变化')
  }
  const qualityRollback = await textAdventureInvalidQualityRollbackSourceV1({
    buildId: parentBuild.id,
    declaredControlEpoch: base.controlEpoch,
  })
  if (!qualityRollback) return null
  const sourceArtifacts = (await db.productBuildArtifacts.where('buildId').equals(parentBuild.id).toArray())
    .filter(row => row.controlEpoch === qualityRollback.originControlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward' || row.status === 'invalid')
      && isSha256Hash(row.contentHash)
      && isSha256Hash(row.producerReceiptHash ?? ''))
  return {
    sourceBuildId: parentBuild.id,
    sourceBuildNumber: parentBuild.buildNumber,
    sourceArtifacts,
    recoverySource: {
      briefHash: base.briefHash,
      planHash: base.planHash,
      controlEpoch: base.controlEpoch,
      qualityRollback,
    },
  }
}

/**
 * When a child was already initialized by an older scheduler, only tasks that
 * its frozen Plan explicitly marked as cross-Build reuse may be rebound. Every
 * source output must exist exactly once at the coherent parent epoch; missing
 * outputs make that task and its downstream closure run again.
 */
function textAdventureParentRollbackReusableArtifactKeysV1(input: {
  plan: Pick<ProductProductionPlanV3, 'tasks'>
  previousPlan: Pick<ProductProductionPlanV3, 'tasks'>
  sourceBuildNumber: number
  sourceArtifacts: ProductBuildArtifactRecordV1[]
  invalidatedTaskKeys: ReadonlySet<string>
}): string[] {
  const previousTasks = new Map(input.previousPlan.tasks.map(task => [task.taskKey, task]))
  const sourceRowsByKey = new Map<string, ProductBuildArtifactRecordV1[]>()
  for (const artifact of input.sourceArtifacts) {
    const rows = sourceRowsByKey.get(artifact.artifactKey) ?? []
    rows.push(artifact)
    sourceRowsByKey.set(artifact.artifactKey, rows)
  }
  const coherentTasks = new Set<string>()
  const artifactKeys: string[] = []
  for (const task of input.plan.tasks) {
    const previous = previousTasks.get(task.taskKey)
    if (!previous || input.invalidatedTaskKeys.has(task.taskKey)
      || !productProductionTaskReuseSemanticsEqualV1(previous, task)
      || !task.dependsOn.every(dependency => coherentTasks.has(dependency))) continue
    if (task.executionMode === 'deterministic') {
      coherentTasks.add(task.taskKey)
      continue
    }
    if (previous.reuse?.sourceBuildNumber !== input.sourceBuildNumber
      || !task.outputArtifactKeys.every(key => sourceRowsByKey.get(key)?.length === 1)) continue
    coherentTasks.add(task.taskKey)
    artifactKeys.push(...task.outputArtifactKeys)
  }
  return artifactKeys
}

export async function applyCrossBuildEvolutionReuseV1(input: {
  scope: WorkspaceScope
  build: {
    id?: number
    productionId: number
    buildNumber: number
    parentBuildNumber: number | null
    controlEpoch: number
  }
  brief: ProductProductionBriefV3
  plan: ProductProductionPlanV3
}): Promise<{
  plan: ProductProductionPlanV3
  reusableArtifactKeys: string[]
  sourceBuildId: number | null
  qualityRollback: TextAdventureInvalidQualityRollbackSourceV1 | null
}> {
  const evolution = input.brief.evolution
  if (!evolution || input.build.id == null || input.build.parentBuildNumber == null) {
    return { plan: input.plan, reusableArtifactKeys: [], sourceBuildId: null, qualityRollback: null }
  }
  const parentBuild = await db.productBuilds
    .where('[productionId+buildNumber]').equals([input.build.productionId, input.build.parentBuildNumber]).first()
  if (!parentBuild || parentBuild.id == null
    || !await assertRecordInScope(input.scope, 'productBuilds', parentBuild, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_b991d9f0be9a9c45c3b69d4c", '[product-production-scheduler] 演化 parent Build 缺失或跨 Work')
  }
  if ((evolution.base.kind === 'build' || evolution.base.kind === 'recovery-build')
    && evolution.base.buildNumber !== parentBuild.buildNumber) {
    throw new SfProjectCopyError("/source_b0d61f61dc18b296f7ee228a", '[product-production-scheduler] 演化 impact 与 parent Build 不一致')
  }
  const parentFrozenPlanEpoch = evolution.base.kind === 'recovery-build'
    ? (() => {
        try { return parseProductProductionPlanV3(parentBuild.planJson).controlEpoch } catch { return null }
      })()
    : null
  if (evolution.base.kind === 'recovery-build'
    && (evolution.base.briefHash !== parentBuild.briefHash
      || evolution.base.planHash !== parentBuild.planHash
      || (evolution.base.controlEpoch !== parentBuild.controlEpoch
        && evolution.base.controlEpoch !== parentFrozenPlanEpoch))) {
    throw new SfProjectCopyError("/source_4b818f4e646c05be6e5cba32", '[product-production-scheduler] 恢复 Build 的 Brief/Plan/epoch 已变化')
  }
  const parentBriefRow = await db.productProductionBriefs
    .where('[productionId+revision]').equals([input.build.productionId, parentBuild.briefRevision]).first()
  if (!parentBriefRow) throw new SfProjectCopyError("/source_b5903822270262bf1c0e8a5b", '[product-production-scheduler] 演化 parent Brief 缺失')
  const parentBrief = parseProductProductionBriefV3(parentBriefRow.briefJson)
  const immutableEnvelope = (brief: ProductProductionBriefV3) => brief.ttrpgOpen ? ttrpgOpenEvolutionReuseEnvelopeV1(brief) : ({
    sourceWorldContentHash: brief.source.worldContentHash,
    productType: brief.intent.productType,
    scale: brief.scale,
    media: brief.media,
    qualityProfile: brief.qualityProfile,
    capabilityRequirements: brief.capabilityRequirements,
    externalDataPolicy: brief.externalDataPolicy,
    fallbackPolicy: brief.fallbackPolicy,
    completionContract: brief.completionContract,
  })
  if (canonicalProductProductionJsonV2(immutableEnvelope(parentBrief))
    !== canonicalProductProductionJsonV2(immutableEnvelope(input.brief))) {
    return { plan: input.plan, reusableArtifactKeys: [], sourceBuildId: parentBuild.id, qualityRollback: null }
  }
  let parentPlan: ProductProductionPlanV3
  try { parentPlan = parseProductProductionPlanV3(parentBuild.planJson, parentBrief, parentBriefRow.briefHash) } catch {
    return { plan: input.plan, reusableArtifactKeys: [], sourceBuildId: parentBuild.id, qualityRollback: null }
  }
  const parentTasks = new Map(parentPlan.tasks.map(task => [task.taskKey, task]))
  // A production-budget child exists only to reset the per-Build lifetime
  // ledger after proven exhaustion. It must continue from the parent's
  // declared current epoch. Replaying an older failed quality review here
  // silently discards later, already-signed repair artifacts and can rebuild
  // a stale narrative closure. Execution-plan/content repair retains the
  // exact-origin rollback path below.
  const qualityRollback = evolution.base.kind === 'recovery-build'
    && textAdventureRecoveryUsesQualityRollbackV1(evolution.affectedLanes)
    ? await textAdventureInvalidQualityRollbackSourceV1({
        buildId: parentBuild.id,
        declaredControlEpoch: evolution.base.controlEpoch,
      })
    : null
  const sourceControlEpoch = qualityRollback?.originControlEpoch
    ?? (evolution.base.kind === 'recovery-build'
      ? evolution.base.controlEpoch : parentBuild.controlEpoch)
  const parentArtifacts = (await db.productBuildArtifacts.where('buildId').equals(parentBuild.id).toArray())
    .filter(row => row.controlEpoch === sourceControlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward'
        || (qualityRollback != null && row.status === 'invalid')))
  const artifactByKey = new Map(parentArtifacts.map(row => [row.artifactKey, row]))
  const affected = new Set(evolution.affectedLanes)
  const staleOpenTasks = input.brief.ttrpgOpen ? await executionBindingDriftInvalidatedTaskKeysV1({ scope: input.scope,
    buildId: parentBuild.id,previousControlEpoch: sourceControlEpoch,plan: input.plan,allowHistoricalProducerFallback: true }) : new Set<string>()
  const rollbackInvalidatedTaskKeys = qualityRollback == null
    ? new Set<string>() : textAdventureQualityRollbackInvalidatedTaskKeysV1(input.plan)
  const reusableTasks = new Set<string>()
  const tasks: ProductProductionPlanV3['tasks'] = []
  const reusableArtifactKeys: string[] = []
  for (const task of input.plan.tasks) {
    const parentTask = parentTasks.get(task.taskKey)
    const lane = productProductionEvolutionTaskLaneV1(task.taskKey)
    const requirementsUnchanged = parentTask && canonicalProductProductionJsonV2(
      parentTask.capabilityRequirementKeys.map(key => parentBrief.capabilityRequirements.find(item => item.requirementKey === key)),
    ) === canonicalProductProductionJsonV2(
      task.capabilityRequirementKeys.map(key => input.brief.capabilityRequirements.find(item => item.requirementKey === key)),
    )
    const outputs = task.outputArtifactKeys.map(key => artifactByKey.get(key))
    if (task.taskKey === 'source.author-gate' && !affected.has('content') && !affected.has('world-source')
      && !!parentTask && task.dependsOn.every(dependency => reusableTasks.has(dependency))
      && outputs.every(Boolean)) {
      // An author decision may cross Builds only when the frozen source
      // envelope and all content dependencies are proven unchanged. The copy
      // is still a Build-local carried-forward Artifact with explicit lineage.
      const artifacts = outputs as Array<NonNullable<(typeof outputs)[number]>>
      const reuseKey = await hashProductProductionValueV2({
        schema: 'storyforge.product-production-cross-build-reuse', version: 1,
        sourceBuildNumber: parentBuild.buildNumber, targetBuildNumber: input.build.buildNumber,
        sourceControlEpoch,
        invalidQualityReviewContentHash: qualityRollback?.invalidReviewContentHash ?? null,
        taskKey: task.taskKey, userImpact: evolution.affectedLanes,
        artifacts: artifacts.map(row => ({ artifactKey: row.artifactKey, contentHash: row.contentHash })),
      })
      reusableTasks.add(task.taskKey)
      reusableArtifactKeys.push(...task.outputArtifactKeys)
      tasks.push({
        ...task,
        reuse: {
          sourceBuildNumber: parentBuild.buildNumber,
          sourceArtifactKey: artifacts[0].artifactKey,
          sourceContentHash: artifacts[0].contentHash,
          reuseKey,
          requiresRevalidation: true,
          reason: '作者 impact 未包含 content/world-source，来源审计与私域补充决策闭包未变化',
        },
      })
      continue
    }
    if (task.taskKey === 'integration.narrative' && !affected.has('content') && !affected.has('world-source')
      && !!parentTask && task.dependsOn.every(dependency => reusableTasks.has(dependency))) {
      // The deterministic narrative assembler still runs in the new Build,
      // but its stable upstream closure allows the accepted model review and
      // media plan downstream to be carried once this fresh receipt exists.
      reusableTasks.add(task.taskKey)
      tasks.push(task)
      continue
    }
    if (task.taskKey === 'content.adventure-quality-review'
      && !affected.has('content') && !affected.has('world-source')
      && !!parentTask && task.dependsOn.every(dependency => reusableTasks.has(dependency))) {
      // The four model scorecards are immutable carried evidence. Re-run the
      // cheap deterministic public aggregate in this Build, while marking its
      // closure reusable so unchanged media planning can also be carried.
      reusableTasks.add(task.taskKey)
      tasks.push(task)
      continue
    }
    if (task.taskKey === 'content.narrative-arc-plan'
      && !affected.has('content') && !affected.has('world-source')
      && !!parentTask && task.dependsOn.every(dependency => reusableTasks.has(dependency))) {
      // The narrative department emits two bounded model artifacts and this
      // task deterministically assembles their public arc contract. Re-run the
      // cheap assembler, while preserving the proven unchanged content closure
      // so downstream specialists can be carried into a runtime-only Build.
      reusableTasks.add(task.taskKey)
      tasks.push(task)
      continue
    }
    if (task.taskKey === 'content.quest-script'
      && !affected.has('content') && !affected.has('product') && !affected.has('world-source')
      && !!parentTask && task.dependsOn.every(dependency => reusableTasks.has(dependency))) {
      // Four bounded Quest Scripter Runs are carried when their inputs are
      // unchanged; re-run only the deterministic completeness assembler so
      // downstream scene/runtime proof remains Build-local.
      reusableTasks.add(task.taskKey)
      tasks.push(task)
      continue
    }
    if (/^content\.scene-script\.act-[1-3]$/.test(task.taskKey)
      && !affected.has('content') && !affected.has('world-source')
      && !!parentTask && task.dependsOn.every(dependency => reusableTasks.has(dependency))) {
      // Scene packets carry across unchanged content Builds, while the cheap
      // act assembler runs again to prove packet completeness in this Build.
      reusableTasks.add(task.taskKey)
      tasks.push(task)
      continue
    }
    if (task.taskKey === 'media.visual-bible.compile' && !affected.has('visual')
      && !affected.has('content') && !affected.has('world-source')
      && !!parentTask && task.dependsOn.every(dependency => reusableTasks.has(dependency))) {
      // The compiler is deterministic and cheap. Re-run it in the target Build
      // so the visual Bible is proven against this Build's carried inputs.
      reusableTasks.add(task.taskKey)
      tasks.push(task)
      continue
    }
    if (task.taskKey === 'media.anchor-author-gate' && !affected.has('visual')
      && !affected.has('content') && !affected.has('world-source')
      && !!parentTask && productProductionTaskReuseSemanticsEqualV1(parentTask, task)
      && task.dependsOn.every(dependency => reusableTasks.has(dependency))
      && outputs.every(Boolean)) {
      const artifacts = outputs as Array<NonNullable<(typeof outputs)[number]>>
      const reuseKey = await hashProductProductionValueV2({
        schema: 'storyforge.product-production-cross-build-reuse', version: 1,
        sourceBuildNumber: parentBuild.buildNumber, targetBuildNumber: input.build.buildNumber,
        sourceControlEpoch,
        invalidQualityReviewContentHash: qualityRollback?.invalidReviewContentHash ?? null,
        taskKey: task.taskKey, userImpact: evolution.affectedLanes,
        artifacts: artifacts.map(row => ({ artifactKey: row.artifactKey, contentHash: row.contentHash })),
      })
      reusableTasks.add(task.taskKey)
      reusableArtifactKeys.push(...task.outputArtifactKeys)
      tasks.push({
        ...task,
        reuse: {
          sourceBuildNumber: parentBuild.buildNumber,
          sourceArtifactKey: artifacts[0].artifactKey,
          sourceContentHash: artifacts[0].contentHash,
          reuseKey,
          requiresRevalidation: true,
          reason: '作者 impact 未包含 visual/content/world-source，角色锚点及其视觉圣经依赖闭包未变化',
        },
      })
      continue
    }
    const canReuse = !rollbackInvalidatedTaskKeys.has(task.taskKey) && !staleOpenTasks.has(task.taskKey)
      && task.executionMode !== 'deterministic' && lane != null && !affected.has(lane)
      && !(['media.requirements','ttrpg.open.media-plan'].includes(task.taskKey) && affected.has('audio'))
      && !!parentTask && requirementsUnchanged
      && (!input.brief.ttrpgOpen || productProductionTaskReuseSemanticsEqualV1(parentTask, task))
      && canonicalProductProductionJsonV2(parentTask.outputArtifactKeys) === canonicalProductProductionJsonV2(task.outputArtifactKeys)
      && task.dependsOn.every(dependency => reusableTasks.has(dependency))
      && outputs.every(Boolean)
    if (!canReuse) {
      tasks.push(task)
      continue
    }
    const artifacts = outputs as Array<NonNullable<(typeof outputs)[number]>>
    const reuseKey = await hashProductProductionValueV2({
      schema: 'storyforge.product-production-cross-build-reuse', version: 1,
      sourceBuildNumber: parentBuild.buildNumber, targetBuildNumber: input.build.buildNumber,
      sourceControlEpoch,
      invalidQualityReviewContentHash: qualityRollback?.invalidReviewContentHash ?? null,
      taskKey: task.taskKey, userImpact: evolution.affectedLanes,
      artifacts: artifacts.map(row => ({ artifactKey: row.artifactKey, contentHash: row.contentHash })),
    })
    reusableTasks.add(task.taskKey)
    reusableArtifactKeys.push(...task.outputArtifactKeys)
    tasks.push({
      ...task,
      reuse: {
        sourceBuildNumber: parentBuild.buildNumber,
        sourceArtifactKey: artifacts[0].artifactKey,
        sourceContentHash: artifacts[0].contentHash,
        reuseKey, requiresRevalidation: true,
        reason: `作者 impact 未包含 ${lane}，且依赖闭包/能力包络未变化`,
      },
    })
  }
  const plan = parseProductProductionPlanV3({ ...input.plan, tasks }, input.brief, input.plan.briefHash)
  return { plan, reusableArtifactKeys, sourceBuildId: parentBuild.id, qualityRollback }
}

export function productProductionTaskReuseSemanticsEqualV1(
  previous: ProductProductionPlanTaskV3,
  next: ProductProductionPlanTaskV3,
): boolean {
  const signature = (task: ProductProductionPlanTaskV3) => ({
    kind: task.kind, skillId: task.skillId, executionMode: task.executionMode,
    executionIdentity: productProductionTaskExecutionIdentityPayloadV1(task),
    dependsOn: task.dependsOn, inputArtifactKeys: task.inputArtifactKeys,
    outputArtifactKeys: task.outputArtifactKeys, requirementKeys: task.requirementKeys,
    capabilityRequirementKeys: task.capabilityRequirementKeys,
    acceptanceGateIds: task.acceptanceGateIds,
  })
  return canonicalProductProductionJsonV2(signature(previous))
    === canonicalProductProductionJsonV2(signature(next))
}

export function expandProductProductionInvalidatedTaskClosureV1(
  plan: Pick<ProductProductionPlanV3, 'tasks'>,
  seeds: Iterable<string>,
): Set<string> {
  const invalidated = new Set(seeds)
  let expanded = true
  while (expanded) {
    expanded = false
    for (const task of plan.tasks) {
      if (invalidated.has(task.taskKey) || !task.dependsOn.some(key => invalidated.has(key))) continue
      invalidated.add(task.taskKey)
      expanded = true
    }
  }
  return invalidated
}

/**
 * Cross-Build execution-plan reuse is allowed to carry an already-observed
 * vision probe, its author anchor decision and the paid image closure.  That
 * shortcut is valid only while the *currently configured* text
 * provider/model/capability binding is byte-for-byte the one proven by the
 * probe.  Planning cannot know the live binding, so the scheduler performs
 * this check before it creates any carried child Run.  A stale probe and all
 * descendants are invalidated in the child Build; the probe then executes as
 * an ordinary zero-media-call model task before any image task can be ready.
 */
export async function invalidateStaleCarriedTextAdventureVisionClosureV1(input: {
  scope: WorkspaceScope
  buildId: number
  buildNumber: number
  controlEpoch: number
  plan: ProductProductionPlanV3
  capabilityBindings: ProductProductionCapabilityBindingV1[]
}): Promise<boolean> {
  if (input.plan.productType !== 'text-adventure') return false
  const preflightTask = input.plan.tasks.find(task => task.taskKey === 'media.vision-preflight')
  if (!preflightTask) return false
  const rows = (await db.productBuildArtifacts
    .where('[buildId+artifactKey]').equals([input.buildId, 'media.vision-preflight']).toArray())
    .filter(row => row.controlEpoch === input.controlEpoch && row.status === 'carried-forward')
  if (rows.length === 0) return false
  let valid = rows.length === 1
  const binding = (() => {
    try { return normalizedBindings(preflightTask, input.capabilityBindings)[0] ?? null } catch { return null }
  })()
  if (!binding?.provider || !binding.model) valid = false
  const row = rows[0]
  let payload: Record<string, unknown> = {}
  try { payload = JSON.parse(row?.payloadJson ?? '{}') as Record<string, unknown> } catch { valid = false }
  const observedQuadrants = Array.isArray(payload.observedQuadrants)
    ? payload.observedQuadrants : []
  const allowedQuadrants = new Set([
    'black', 'blue', 'cyan', 'green', 'magenta', 'red', 'white', 'yellow',
  ])
  const expectedKeys = [
    'buildNumber', 'capabilityHash', 'imageContentHash', 'model', 'observedQuadrants',
    'passed', 'provider', 'schema', 'textCapabilityBindingHash', 'version',
  ]
  const expectedBindingHash = binding?.provider && binding.model
    ? await hashProductProductionValueV2({
        schema: 'storyforge.text-adventure-vision-preflight-binding', version: 1,
        capabilityHash: binding.bindingHash, provider: binding.provider, model: binding.model,
      })
    : null
  if (!row || row.carriedFrom == null
    || await hashProductProductionValueV2(payload) !== row.contentHash
    || payload.schema !== 'storyforge.text-adventure-vision-capability-preflight'
    || payload.version !== 2 || !Number.isSafeInteger(payload.buildNumber)
    || Number(payload.buildNumber) < 1 || Number(payload.buildNumber) > input.buildNumber
    || Object.keys(payload).sort().join(',') !== expectedKeys.join(',')
    || !isSha256Hash(String(payload.imageContentHash ?? ''))
    || observedQuadrants.length !== 4 || new Set(observedQuadrants).size !== 4
    || observedQuadrants.some(value => typeof value !== 'string' || !allowedQuadrants.has(value))
    || payload.capabilityHash !== binding?.bindingHash
    || payload.provider !== binding?.provider || payload.model !== binding?.model
    || payload.textCapabilityBindingHash !== expectedBindingHash || payload.passed !== true) {
    valid = false
  }
  if (valid) return false

  const invalidatedTasks = expandProductProductionInvalidatedTaskClosureV1(
    input.plan, ['media.vision-preflight'],
  )
  const invalidatedArtifactKeys = new Set(input.plan.tasks
    .filter(task => invalidatedTasks.has(task.taskKey))
    .flatMap(task => task.outputArtifactKeys))
  await db.transaction('rw', scopeTransactionTables(db.productBuilds, db.productBuildArtifacts), async () => {
    const build = await db.productBuilds.get(input.buildId)
    if (!build || build.buildNumber !== input.buildNumber || build.controlEpoch !== input.controlEpoch
      || !await assertRecordInScope(input.scope, 'productBuilds', build, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_ebd7b98ee9312c37e717f3c3", '[product-production-scheduler] vision preflight 失效处理时 Build CAS 已过期')
    }
    await db.productBuildArtifacts.where('buildId').equals(input.buildId).and(artifact => (
      artifact.controlEpoch === input.controlEpoch && artifact.status === 'carried-forward'
        && invalidatedArtifactKeys.has(artifact.artifactKey)
    )).modify({ status: 'invalid', updatedAt: Date.now() })
  })
  return true
}

/**
 * Recovery may only reuse a provider-owned Artifact when its frozen Skill
 * binding still equals the current registry. Prefer the immediately preceding
 * epoch's completed child Run. A pause can, however, interrupt synthetic carry
 * settlement after the immutable Artifact rows have already been rebound. In
 * that case the carried rows retain the original producer Run/receipt and that
 * provenance is the authority; requiring a not-yet-created synthetic Run would
 * turn a second pause into a paid provider retry. Missing, ambiguous or
 * unverifiable provenance still fails closed and invalidates the downstream
 * dependency closure.
 */
export async function executionBindingDriftInvalidatedTaskKeysV1(input: {
  scope: WorkspaceScope
  buildId: number
  previousControlEpoch: number
  plan: Pick<ProductProductionPlanV3, 'tasks'>
  allowHistoricalProducerFallback?: boolean
}): Promise<Set<string>> {
  const providerTasks = input.plan.tasks.filter(task => task.skillId != null)
  if (providerTasks.length === 0) return new Set()
  const rows = await db.agentRuns.where('productBuildId').equals(input.buildId).toArray()
  const sourceArtifactRows = await db.productBuildArtifacts.where('buildId').equals(input.buildId).toArray()
  const currentBuild = await db.productBuilds.get(input.buildId)
  const lineageBuilds = currentBuild == null ? [] : (await db.productBuilds
    .where('productionId').equals(currentBuild.productionId).toArray())
    .filter(build => build.projectId === currentBuild.projectId
      && build.worldId === currentBuild.worldId && build.workId === currentBuild.workId)
  const lineageRows = (await Promise.all(lineageBuilds.map(build => (
    db.productBuildArtifacts.where('buildId').equals(build.id!).toArray()
  )))).flat()
  const lineageBuildByNumber = new Map(lineageBuilds.map(build => [build.buildNumber, build]))
  const originProducerArtifact = (
    artifact: ProductBuildArtifactRecordV1,
  ): ProductBuildArtifactRecordV1 | null => {
    let cursor = artifact
    const visited = new Set<number>()
    for (let depth = 0; depth <= lineageBuilds.length + sourceArtifactRows.length; depth += 1) {
      if (cursor.id == null || visited.has(cursor.id)) return null
      visited.add(cursor.id)
      if (cursor.producerRunId != null && isSha256Hash(cursor.producerReceiptHash ?? '')) return cursor
      const carried = cursor.carriedFrom
      if (!carried || cursor.parentArtifactHash !== carried.contentHash
        || cursor.artifactKey !== carried.artifactKey
        || cursor.contentHash !== carried.contentHash
        || !isSha256Hash(cursor.producerReceiptHash ?? '')) return null
      const sourceBuild = lineageBuildByNumber.get(carried.buildNumber)
      if (!sourceBuild?.id) return null
      const matches = lineageRows.filter(row => row.buildId === sourceBuild.id
        && row.artifactKey === carried.artifactKey
        && row.version === carried.version
        && row.contentHash === carried.contentHash
        && row.producerReceiptHash === cursor.producerReceiptHash
        && (row.status === 'accepted' || row.status === 'carried-forward' || row.status === 'invalid'))
      if (matches.length !== 1) return null
      cursor = matches[0]
    }
    return null
  }
  const sourceArtifactsForTask = (task: ProductProductionPlanTaskV3) => task.outputArtifactKeys.map(artifactKey => {
    const immediate = sourceArtifactRows.filter(row => row.artifactKey === artifactKey
      && row.controlEpoch === input.previousControlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward'))
    if (immediate.length > 0 || input.allowHistoricalProducerFallback !== true) return immediate
    const historical = sourceArtifactRows.filter(row => row.artifactKey === artifactKey
      && row.controlEpoch <= input.previousControlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward' || row.status === 'invalid'))
      .sort((left, right) => right.controlEpoch - left.controlEpoch || right.version - left.version)
    const latestEpoch = historical[0]?.controlEpoch
    // A review missing from the immediately preceding epoch may have been
    // deliberately invalidated by a manuscript edit. Its old signed producer
    // proves who reviewed it, not that it reviewed the current manuscript.
    if (task.kind === 'text-adventure-quality-review-batch') return []
    return latestEpoch == null ? [] : historical.filter(row => row.controlEpoch === latestEpoch)
  })
  const importProofs = await verifiedHumanImportCarryProofsV1({
    scope: input.scope, buildId: input.buildId, fromControlEpoch: input.previousControlEpoch,
    artifactKeys: providerTasks.flatMap(task => task.outputArtifactKeys),
  })
  const seeds = new Set<string>()
  for (const task of providerTasks) {
    // Explicit imported bytes do not acquire an AI producer when copied into
    // a later media plan. Their signed zero-provider carry is the authority.
    if (task.kind === 'image-asset' && task.outputArtifactKeys.every(key => sourceArtifactRows.some(row =>
      row.artifactKey === key && row.id != null && importProofs.get(row.id) === canonicalProductProductionJsonV2(row)))) continue

    const candidates = rows.filter(row => {
      if (row.parentRunId == null || row.parentRelation !== `task:${task.taskKey}`
        || !isSha256Hash(row.terminalReceiptHash ?? '')) return false
      try {
        const contract = JSON.parse(row.contractJson) as {
          scope?: { productProduction?: { controlEpoch?: unknown; taskKey?: unknown } }
        }
        return contract.scope?.productProduction?.controlEpoch === input.previousControlEpoch
          && contract.scope.productProduction.taskKey === task.taskKey
      } catch {
        return false
      }
    })
    if (candidates.length > 1) {
      seeds.add(task.taskKey)
      continue
    }
    const currentIdentity = await productProductionTaskExecutionIdentityHashV1(task)
    if (candidates.length === 0) {
      const outputs = sourceArtifactsForTask(task)
      if (outputs.length === 0 || outputs.some(matches => matches.length !== 1)) {
        seeds.add(task.taskKey)
        continue
      }
      let provenanceValid = true
      for (const artifact of outputs.map(matches => matches[0])) {
        const origin = originProducerArtifact(artifact)
        if (origin?.producerRunId == null || !isSha256Hash(origin.producerReceiptHash ?? '')) {
          provenanceValid = false
          break
        }
        try {
          const snapshot = await readAgentRunV1(input.scope, origin.producerRunId)
          if (snapshot.projection.state !== 'completed'
            || snapshot.projection.terminalReceiptHash !== origin.producerReceiptHash
            || snapshot.contract.scope.productProduction?.taskKey !== task.taskKey
            || currentIdentity !== await frozenProductProductionTaskExecutionIdentityHashV1(task, snapshot)) {
            provenanceValid = false
            break
          }
        } catch {
          provenanceValid = false
          break
        }
      }
      if (!provenanceValid) seeds.add(task.taskKey)
      continue
    }
    if (candidates[0].id == null) {
      seeds.add(task.taskKey)
      continue
    }
    try {
      const snapshot = await readAgentRunV1(input.scope, candidates[0].id)
      const frozenIdentity = await frozenProductProductionTaskExecutionIdentityHashV1(task, snapshot)
      if (currentIdentity !== frozenIdentity) seeds.add(task.taskKey)
    } catch {
      seeds.add(task.taskKey)
    }
  }
  return expandProductProductionInvalidatedTaskClosureV1(input.plan, seeds)
}

/**
 * A Creator repair/media command persists the exact cross-Build reuse plan
 * before the scheduler starts. Re-entry must materialize those immutable
 * carries from that persisted authority; otherwise deterministic ancestors
 * such as P0 would be dispatched again instead of receiving a zero-call
 * revalidation receipt.
 */
async function ensureCrossBuildCarryForPersistedPlanV1(input: {
  scope: WorkspaceScope
  build: { id: number; productionId: number; controlEpoch: number }
  plan: ProductProductionPlanV3
}): Promise<void> {
  const reusableTasks = input.plan.tasks.filter(task => task.reuse != null)
  const sourceBuildNumbers = [...new Set(reusableTasks.map(task => task.reuse!.sourceBuildNumber))]
  for (const sourceBuildNumber of sourceBuildNumbers) {
    const sourceBuild = await db.productBuilds.where('[productionId+buildNumber]')
      .equals([input.build.productionId, sourceBuildNumber]).first()
    if (!sourceBuild?.id) {
      throw ((sfErrorP021) => new SfProjectCopyError("/source_446b446e8804b9f3d97da05a", `[product-production-scheduler] persisted reuse 来源 Build 缺失:${sfErrorP021}`, {p0: sfErrorP021}))(`${(sourceBuildNumber)}`)
    }
    const artifactKeys = reusableTasks
      .filter(task => task.reuse!.sourceBuildNumber === sourceBuildNumber)
      .flatMap(task => task.outputArtifactKeys)
    if (artifactKeys.length > 0) {
      await carryForwardProductBuildArtifactsAcrossBuildsV1({
        scope: input.scope,
        sourceBuildId: sourceBuild.id,
        targetBuildId: input.build.id,
        targetControlEpoch: input.build.controlEpoch,
        artifactKeys,
      })
    }
  }
}

async function creatorSourceLockNeedsEpochCarryV1(input: {
  scope: WorkspaceScope
  build: ProductBuildRecordV1
  task: ProductProductionPlanTaskV3
}): Promise<boolean> {
  const ledger = parseLedger(input.build.budgetLedgerJson)
  if (ledger.tasks[input.task.taskKey]?.status === 'settled'
    || ledger.attempts.some(attempt => attempt.taskKey === input.task.taskKey && attempt.outcome === 'settled')) return true
  const [artifacts, runs] = await Promise.all([
    db.productBuildArtifacts.where('buildId').equals(input.build.id!)
      .filter(row => input.task.outputArtifactKeys.includes(row.artifactKey)).toArray(),
    db.agentRuns.where('productBuildId').equals(input.build.id!)
      .filter(row => row.parentRelation === `task:${input.task.taskKey}`).toArray(),
  ])
  // Even a partial source bundle must reach the strict carry verifier. Missing
  // outputs after a signed result must not be mistaken for an unstarted P0.
  if (artifacts.length > 0) return true
  for (const run of runs) {
    const snapshot = await readAgentRunV1(input.scope, run.id!)
    if (snapshot.projection.state === 'completed' || snapshot.run.terminalReceiptHash
      || snapshot.events.some(event => event.type === 'candidate.persisted')) return true
  }
  return false
}

async function ensurePlan(input: {
  scope: WorkspaceScope
  productionId: number
  suppliedPlan?: ProductProductionPlanV3
}) {
  let state = await currentProductionBuild(input.scope, input.productionId)
  if (['paused', 'cancelled', 'failed', 'recovery-required', 'archived', 'released'].includes(state.build.status)) {
    throw ((sfErrorP020) => new SfProjectCopyError("/source_daf1f7b5766ffa9b79690fac", `[product-production-scheduler] Build 状态 ${sfErrorP020} 不允许调度`, {p0: sfErrorP020}))(`${(state.build.status)}`)
  }
  if (state.creatorContracts) assertTextOpenWorldCreatorDraftForNewWorkV1(state.creatorContracts.creatorBrief.draft)
  let currentPlan: ProductProductionPlanV3 | null = null
  try {
    currentPlan = parseProductProductionPlanV3(state.build.planJson, state.brief, state.briefRow.briefHash)
  } catch { currentPlan = null }
  if (currentPlan && currentPlan.controlEpoch === state.build.controlEpoch && state.build.planHash === await hashProductProductionValueV2(currentPlan)) {
    if (state.build.status === 'authorized') {
      const updatedAt = Date.now()
      await db.transaction('rw', scopeTransactionTables(db.productBuilds, db.productProductions, db.productProductionBriefs), async () => {
        const build = await db.productBuilds.get(state.build.id!)
        if (!build || build.status !== 'authorized'
          || build.controlEpoch !== state.build.controlEpoch
          || build.planHash !== state.build.planHash
          || build.stateRevision !== state.build.stateRevision) {
          throw new SfProjectCopyError("/source_b3481278367ff94c12100e02", '[product-production-scheduler] Build 启动 CAS 已过期')
        }
        await assertOpenWorldSchedulingSourceInTransactionV1(build)
        await db.productBuilds.update(build.id!, {
          status: 'building',
          stateRevision: build.stateRevision + 1,
          startedAt: build.startedAt ?? updatedAt,
          updatedAt,
        })
      })
      state = await currentProductionBuild(input.scope, input.productionId)
    }
    if (state.creatorContracts) {
      await ensureCrossBuildCarryForPersistedPlanV1({
        scope: input.scope,
        build: {
          id: state.build.id!,
          productionId: state.build.productionId,
          controlEpoch: state.build.controlEpoch,
        },
        plan: currentPlan,
      })
    }
    return { ...state, plan: currentPlan }
  }
  const currentMediaRevisionPlan = currentPlan && currentPlan.tasks.some(task => (
    task.taskKey === 'media.repair-feedback'
      || task.reuse?.reason.startsWith('媒资修订 ') === true
      || task.authorRevision != null
      || task.reuse?.reason.startsWith('文字修订：') === true
  )) ? currentPlan : null
  let plan: ProductProductionPlanV3
  if (state.creatorContracts || (state.brief.ttrpgOpen && state.build.planRevision > 0)) {
    const frozenPlanOwner = state.creatorContracts ? new SfProjectCopyText('/source_88447b83090cded58b10214c', 'Creator') : new SfProjectCopyText('/source_9b449afabcfb3ef6138b5ba0', '开放跑团')
    if (!currentPlan || await hashProductProductionValueV2(currentPlan) !== state.build.planHash) {
      throw ((sfErrorP019) => new SfProjectCopyError("/source_f9a4226328fddd1686ba7358", `[product-production-scheduler] ${sfErrorP019} Build 的冻结 Plan 缺失或损坏，不能恢复`, {p0: sfErrorP019}))(frozenPlanOwner)
    }
    if (currentPlan.controlEpoch > state.build.controlEpoch) {
      throw ((sfErrorP018) => new SfProjectCopyError("/source_6d2ef0f4b1648c9a5719c778", `[product-production-scheduler] ${sfErrorP018} Build 的 Plan epoch 超前，不能恢复`, {p0: sfErrorP018}))(frozenPlanOwner)
    }
    if (input.suppliedPlan) {
      throw ((sfErrorP017) => new SfProjectCopyError("/source_f88a56658807959bdf015588", `[product-production-scheduler] ${sfErrorP017} Build 不接受外部 Plan 替换`, {p0: sfErrorP017}))(frozenPlanOwner)
    }
    plan = parseProductProductionPlanV3({
      ...currentPlan,
      controlEpoch: state.build.controlEpoch,
      // Every Creator child owns its completed proof after first adoption.
      // Later epochs recover that proof instead of reapplying parent reuse.
      tasks: currentPlan.tasks.map(task => ({ ...task, reuse: null })),
    }, state.brief, state.briefRow.briefHash)
  } else if (input.suppliedPlan) {
    plan = parseProductProductionPlanV3(input.suppliedPlan, state.brief, state.briefRow.briefHash)
  } else {
    const freshBasePlan = await createProductProductionPlanV3({
      brief: state.brief,
      briefHash: state.briefRow.briefHash,
      buildNumber: state.build.buildNumber,
      controlEpoch: state.build.controlEpoch,
    })
    const refreshedBaseTaskByKey = new Map(freshBasePlan.tasks.map(task => [task.taskKey, task]))
    plan = currentMediaRevisionPlan
      ? parseProductProductionPlanV3({
          ...currentMediaRevisionPlan,
          controlEpoch: state.build.controlEpoch,
          tasks: currentMediaRevisionPlan.tasks.map(task => {
            const refreshed = refreshedBaseTaskByKey.get(task.taskKey)
            return refreshed && task.executionMode !== 'human-import' ? {
              ...task,
              budgetReservation: refreshed.budgetReservation,
              maxAttempts: refreshed.maxAttempts,
              timeoutMs: refreshed.timeoutMs,
              failurePolicy: refreshed.failurePolicy,
            } : task
          }),
        }, state.brief, state.briefRow.briefHash)
      : freshBasePlan
  }
  // Cross-Build reuse belongs only to the child's initial Plan. A later
  // recovery epoch must derive reuse from the immediately preceding epoch so
  // that a deterministic failure can invalidate a carried parent artifact.
  // Re-applying parent reuse here would resurrect the exact stale artifact
  // that the recovery closure just proved unsuitable.
  if (!state.creatorContracts && !state.brief.avgAssembly && !state.brief.avgSoundPlanning && !input.suppliedPlan && !currentMediaRevisionPlan
    && currentPlan == null && state.build.planRevision === 0) {
    const reuse = await applyCrossBuildEvolutionReuseV1({
      scope: input.scope, build: state.build, brief: state.brief, plan,
    })
    plan = reuse.plan
    if (reuse.sourceBuildId != null && reuse.reusableArtifactKeys.length > 0) {
      await carryForwardProductBuildArtifactsAcrossBuildsV1({
        scope: input.scope, sourceBuildId: reuse.sourceBuildId, targetBuildId: state.build.id!,
        targetControlEpoch: state.build.controlEpoch, artifactKeys: reuse.reusableArtifactKeys,
        ...(state.brief.ttrpgOpen ? { pendingPlan: { plan, planHash: await hashProductProductionValueV2(plan) } } : {}),
        recoverySource: state.brief.evolution?.base.kind === 'recovery-build'
          ? {
              briefHash: state.brief.evolution.base.briefHash,
              planHash: state.brief.evolution.base.planHash,
              controlEpoch: state.brief.evolution.base.controlEpoch,
              ...(reuse.qualityRollback
                ? { qualityRollback: reuse.qualityRollback }
                : {}),
            }
          : undefined,
      })
    }
  }
  if (plan.controlEpoch !== state.build.controlEpoch || plan.buildNumber !== state.build.buildNumber) {
    throw new SfProjectCopyError("/source_a8e0a06c8295ab838034d12c", '[product-production-scheduler] Plan 与 Build epoch/number 不一致')
  }
  const planHash = await hashProductProductionValueV2(plan)
  let commitEpochCarry: Awaited<ReturnType<typeof prepareTextOpenWorldProductBuildEpochCarryV1>> | null = null
  if (currentPlan && currentPlan.controlEpoch < plan.controlEpoch
    && currentPlan.briefHash === plan.briefHash && currentPlan.buildNumber === plan.buildNumber) {
    // A provider review that violates the registered reviewer boundary is not
    // evidence against any authored Artifact. If a prior software version
    // already started a broad repair from that bad review, reuse the coherent
    // epoch that produced it and discard the accidental intermediate rewrite.
    const declaredParentBuildNumber = state.brief.evolution?.base.kind === 'recovery-build'
      ? state.brief.evolution.base.buildNumber : null
    const parentQualityRollback = declaredParentBuildNumber != null
      && currentPlan.tasks.some(task => task.reuse?.sourceBuildNumber === declaredParentBuildNumber)
      ? await textAdventureParentQualityRollbackContextV1({
          scope: input.scope, build: state.build, brief: state.brief,
        })
      : null
    // Prefer the frozen direct-parent lineage. An old child epoch may contain a
    // copied review, but its authored ancestors can already be the broad parent
    // rewrite caused by that review; rolling back inside the child is too late.
    const historicalReviewRollbackControlEpoch = parentQualityRollback == null
      ? await invalidTextAdventureQualityReviewRollbackEpochV1({
          buildId: state.build.id!, beforeControlEpoch: plan.controlEpoch,
        })
      : null
    const hasNewerCompatibleRoot = historicalReviewRollbackControlEpoch != null
      && await productProductionRecoveryHasNewerCompatibleRootV1({
        scope: input.scope, buildId: state.build.id!, plan,
        originControlEpoch: historicalReviewRollbackControlEpoch,
        currentControlEpoch: currentPlan.controlEpoch,
      })
    const detectedReviewRollbackControlEpoch = hasNewerCompatibleRoot
      ? null : historicalReviewRollbackControlEpoch
    const reviewRollbackControlEpoch = detectedReviewRollbackControlEpoch != null
      && await textAdventureQualityRollbackAlreadyAppliedV1({
        buildId: state.build.id!,
        currentControlEpoch: currentPlan.controlEpoch,
        originControlEpoch: detectedReviewRollbackControlEpoch,
      })
      ? null
      : detectedReviewRollbackControlEpoch
    const currentEpochHasPassedQuality = await passedTextAdventureQualityReviewAtEpochV1({
      buildId: state.build.id!, controlEpoch: currentPlan.controlEpoch,
    })
    const revisedNarrativeReviewRetry = await revisedNarrativeQualityRetryTaskV1({
      buildId: state.build.id!, controlEpoch: currentPlan.controlEpoch,
      failureJson: state.build.failureJson,
    })
    const activeQualityRepairCause = currentEpochHasPassedQuality || revisedNarrativeReviewRetry != null
      ? null : activeTextAdventureQualityRepairCauseV1(state.build.failureJson)
    const regressedQualityPassEpoch = parentQualityRollback == null
      && reviewRollbackControlEpoch == null
      && !hasNewerCompatibleRoot
      && activeQualityRepairCause != null
      ? await regressedTextAdventureQualityPassEpochV1({
          buildId: state.build.id!,
          failedControlEpoch: currentPlan.controlEpoch,
        })
      : null
    const qualityRepairSourceEpoch = parentQualityRollback == null
      && reviewRollbackControlEpoch == null
      && !hasNewerCompatibleRoot
      && regressedQualityPassEpoch == null
      && (activeQualityRepairCause != null
        || legacyPausedTextAdventureQualityRecoveryV1(state.build.failureJson))
      ? (await latestFailedTextAdventureQualityReviewV1(
          state.build.id!, plan.controlEpoch,
        ))?.controlEpoch ?? null
      : null
    const confirmedAnchorRecoveryEpoch = parentQualityRollback == null
      && reviewRollbackControlEpoch == null
      && regressedQualityPassEpoch == null
      && qualityRepairSourceEpoch == null
      ? await latestConfirmedTextAdventureAnchorRecoveryEpochV1({
          buildId: state.build.id!,
          beforeControlEpoch: plan.controlEpoch,
          failureJson: state.build.failureJson,
        })
      : null
    const recoveryArtifactSourceEpoch = reviewRollbackControlEpoch
      ?? regressedQualityPassEpoch
      ?? qualityRepairSourceEpoch
      ?? confirmedAnchorRecoveryEpoch
      ?? currentPlan.controlEpoch
    const pauseResumeRecovery = (() => {
      const failure = parsedObject(state.build.failureJson)
      return failure.code === 'user-paused' || failure.code === 'user-resumed'
        || failure.code === 'user-pause-resolved' || failure.code === 'author-revised-content'
    })()
    if (plan.productType === 'text-open-world' && parsedObject(state.build.failureJson).code === 'author-revised-content') {
      await validateProductProductionRecoveryDirectiveV1({ scope: input.scope, productProductionId: input.productionId,
        productBuildId: state.build.id!, productProductionTaskKey: String(parsedObject(state.build.failureJson).blockerKey), expectedState: 'resolved' })
    }
    const invalidatedTaskKeys = parentQualityRollback != null || reviewRollbackControlEpoch != null
      ? textAdventureQualityRollbackInvalidatedTaskKeysV1(plan)
      : regressedQualityPassEpoch != null
        ? expandProductProductionInvalidatedTaskClosureV1(plan, ['media.anchor-author-gate'])
        : confirmedAnchorRecoveryEpoch != null
          // The author decision and the passed quality evidence already form a
          // complete signed prefix. Missing or interrupted image Runs are
          // invalidated below by execution-binding verification; append-only
          // diagnostic taskFailures must not rewind prose on pause/resume.
          ? new Set<string>()
        : await recoveryInvalidatedTaskKeys({
            buildId: state.build.id!, failureJson: state.build.failureJson,
            previousControlEpoch: currentPlan.controlEpoch, plan,
          })
    const textRevisionReviewRecovery = plan.tasks.some(task => task.authorRevision)
      && await textRevisionRecoveryPreservesVisualContractV1({ scope: input.scope, buildId: state.build.id!,
        previousControlEpoch: recoveryArtifactSourceEpoch, failureJson: state.build.failureJson })
    const retainedVisualTasks = pauseResumeRecovery || textRevisionReviewRecovery
      ? await verifiedTextRevisionVisualCarryTaskKeysV1({ scope: input.scope, buildId: state.build.id!,
          previousControlEpoch: recoveryArtifactSourceEpoch, tasks: plan.tasks })
      : new Set<string>()
    if (textRevisionReviewRecovery) {
      for (const key of retainedVisualTasks) invalidatedTaskKeys.delete(key)
    }
    // Parent quality rollback has its own frozen cross-Build lineage verifier
    // and deliberately bypasses the polluted child epoch. Same-Build recovery,
    // however, must prove the immediately preceding child Run binding.
    if (parentQualityRollback == null) {
      const executionBindingInvalidatedTaskKeys = await executionBindingDriftInvalidatedTaskKeysV1({
        scope: input.scope,
        buildId: state.build.id!,
        previousControlEpoch: recoveryArtifactSourceEpoch,
        plan,
        allowHistoricalProducerFallback: pauseResumeRecovery,
      })
      // Incomplete authored text must resume; it cannot silently revoke the
      // separate, hash-bound instruction to keep the parent's visual design.
      // Explicit failures from recoveryInvalidatedTaskKeys remain invalid.
      for (const taskKey of executionBindingInvalidatedTaskKeys) {
        if (!retainedVisualTasks.has(taskKey)) invalidatedTaskKeys.add(taskKey)
      }
    }
    if (state.production.productType === 'ttrpg') {
      const failure = parsedObject(state.build.failureJson)
      if (failure.code === 'author-revised-content') {
        const command = (await import('./contracts')).parseProductProductionCommandV1(failure.revisionCommand)
        if (command.type !== 'resume' || !command.ttrpgContentRevision) throw new SfProjectCopyError("/source_5d7041e5f76b8c28982c1713", '[ttrpg-content-impact] 缺少原返修授权')
        const revision = command.ttrpgContentRevision
        const { inspectTtrpgOpenContentRevisionImpactV1, assertTtrpgOpenContentRevisionImpactV1 } = await import('../ttrpg/open-production-content-revision-impact')
        const impact = await inspectTtrpgOpenContentRevisionImpactV1({ scope: input.scope, buildId: state.build.id!, plan,
          fromControlEpoch: currentPlan.controlEpoch, sourcePlanHash: revision.expectedPlanHash, artifactKey: revision.artifactKey })
        assertTtrpgOpenContentRevisionImpactV1(impact, revision.expectedImpactHash)
        if (canonicalProductProductionJsonV2(impact.tasks.map(task => task.taskKey).sort())
          !== canonicalProductProductionJsonV2([...invalidatedTaskKeys].sort())) {
          throw new SfProjectCopyError("/source_ab3d171d63c5343efd191917", '[ttrpg-content-impact] 调度影响与已核对的影响不一致，拒绝开始')
        }
        await impact.assertCurrent()
      }
    }
    if (parentQualityRollback) {
      const reusableArtifactKeys = textAdventureParentRollbackReusableArtifactKeysV1({
        plan, previousPlan: currentPlan,
        sourceBuildNumber: parentQualityRollback.sourceBuildNumber,
        sourceArtifacts: parentQualityRollback.sourceArtifacts,
        invalidatedTaskKeys,
      })
      if (reusableArtifactKeys.length > 0) {
        await carryForwardProductBuildArtifactsAcrossBuildsV1({
          scope: input.scope,
          sourceBuildId: parentQualityRollback.sourceBuildId,
          targetBuildId: state.build.id!,
          targetControlEpoch: plan.controlEpoch,
          artifactKeys: reusableArtifactKeys,
          recoverySource: parentQualityRollback.recoverySource,
        })
      }
    } else {
      const previousTasks = new Map(currentPlan.tasks.map(task => [task.taskKey, task]))
      const coherentTasks = new Set<string>()
      const reusableArtifactKeys: string[] = []
      for (const task of plan.tasks) {
        const previous = previousTasks.get(task.taskKey)
        const carriesExplicitAuthorDecision = task.taskKey === 'source.author-gate'
          || task.taskKey === 'media.anchor-author-gate'
          || task.taskKey === 'content.chat-author-gate' || task.taskKey === 'media.chat-author-gate'
        const clockCapacityRevision = task.taskKey === 'content.product-module'
          && parsedObject(state.build.failureJson).code === 'author-revised-content'
          && parsedObject(state.build.failureJson).blockerKey === task.taskKey
          && invalidatedTaskKeys.has(task.taskKey)
          && !invalidatedTaskKeys.has('content.narrative-arc-scenes')
        // The verified capacity-only change cannot stale prose, art or authored costs.
        // Re-execute the systems parser and runtime assembly while preserving their other inputs.
        if (clockCapacityRevision && previous && productProductionTaskReuseSemanticsEqualV1(previous, task)
          && task.dependsOn.every(dependency => coherentTasks.has(dependency))) {
          coherentTasks.add(task.taskKey)
          continue
        }
        const coherent = !invalidatedTaskKeys.has(task.taskKey) && previous != null
          && productProductionTaskReuseSemanticsEqualV1(previous, task)
          && (retainedVisualTasks.has(task.taskKey) || task.dependsOn.every(dependency => coherentTasks.has(dependency)))
        if (!coherent) continue
        const carriesFrozenSource = state.creatorContracts != null && task.taskKey === 'p0.source-lock'
          && task.kind === 'text-open-world.p0.source-lock'
        // A passed V1 is the hash-bound input of both paid V2 reviews. When
        // its complete upstream and execution identity remain coherent,
        // re-running it solely for a new timestamp would stale those reviews.
        const carriesFrozenPreflight = state.creatorContracts != null
          && task.taskKey === 'v1.deterministic-preflight'
          && isTextOpenWorldEpochReusableDeterministicTaskV1(task)
        if (carriesFrozenSource && !await creatorSourceLockNeedsEpochCarryV1({
          scope: input.scope, build: state.build, task,
        })) continue
        coherentTasks.add(task.taskKey)
        if ((task.executionMode !== 'deterministic' || carriesExplicitAuthorDecision || carriesFrozenSource
          || carriesFrozenPreflight || retainedVisualTasks.has(task.taskKey))
          && canonicalProductProductionJsonV2(previous.outputArtifactKeys)
            === canonicalProductProductionJsonV2(task.outputArtifactKeys)) {
          reusableArtifactKeys.push(...task.outputArtifactKeys)
        }
      }
      // These outputs have independent hash-bound author authorization. The
      // parent copy also preserves imports before their first zero-call Run.
      const retainedKeys = plan.tasks.filter(task => retainedVisualTasks.has(task.taskKey) && coherentTasks.has(task.taskKey))
        .flatMap(task => task.outputArtifactKeys)
      if (retainedKeys.length > 0) {
        const parent = await db.productBuilds.where('[productionId+buildNumber]')
          .equals([state.build.productionId, state.build.parentBuildNumber!]).first()
        if (!parent?.id) throw new SfProjectCopyError("/source_c4ab582ed6b6255c5e6db5e0", '[text-content-revision] 原视觉合同的父 Build 已丢失')
        await carryForwardProductBuildArtifactsAcrossBuildsV1({ scope: input.scope, sourceBuildId: parent.id,
          targetBuildId: state.build.id!, targetControlEpoch: plan.controlEpoch, artifactKeys: retainedKeys,
          // The verified author command may retain art from a narrative-rejected
          // parent. Keep the exact recovery identity through child pause/repair.
          ...(parent.status === 'recovery-required' ? { recoverySource: {
            briefHash: parent.briefHash, planHash: parent.planHash, controlEpoch: parent.controlEpoch,
          } } : {}),
        })
      }
      const epochCarryKeys = reusableArtifactKeys.filter(key => !retainedKeys.includes(key))
      if (epochCarryKeys.length > 0) {
        const carryInput = {
          scope: input.scope, buildId: state.build.id!,
          fromControlEpoch: recoveryArtifactSourceEpoch,
          toControlEpoch: plan.controlEpoch, artifactKeys: epochCarryKeys,
          allowInvalidSourceAtFromEpoch: reviewRollbackControlEpoch != null
            || regressedQualityPassEpoch != null
            || qualityRepairSourceEpoch != null
            || confirmedAnchorRecoveryEpoch != null,
          allowHistoricalInvalidSourceBeforeEpoch: pauseResumeRecovery,
        }
        if (state.creatorContracts) {
          // Reject missing or corrupt carried inputs before changing any Run.
          // This preparation is read-only; its CAS still protects the final commit.
          const preparedCarry = await prepareTextOpenWorldProductBuildEpochCarryV1({ ...carryInput, targetPlan: plan })
          // An explicit recovery already moved Build authority to a newer
          // epoch. Retire only the superseded Runs before hashing their root
          // witnesses; later stop cleanup must not change a frozen carry proof.
          // Completed producers and all historical usage remain untouched.
          const retiredRun = await cancelNonTerminalBuildRunsAfterStopV1({ scope: input.scope,
            buildId: state.build.id!, controlEpoch: currentPlan.controlEpoch })
          // Refresh witnesses only if retirement changed them. The carried
          // outputs and exact epoch-rebound Plan still commit atomically.
          commitEpochCarry = retiredRun
            ? await prepareTextOpenWorldProductBuildEpochCarryV1({ ...carryInput, targetPlan: plan })
            : preparedCarry
        } else if (state.production.productType === 'ttrpg') {
          commitEpochCarry = await prepareTextOpenWorldProductBuildEpochCarryV1({ ...carryInput, pendingPlan: { plan, planHash } })
        } else {
          await carryForwardProductBuildArtifactsToEpochV1(carryInput)
        }
      }
    }
  }
  const outgoing = await db.productBuilds.get(state.build.id!)
  if (!outgoing) throw new SfProjectCopyError("/source_6121b86ffb7ffad7442d478a", '[product-production-scheduler] Plan 提交前 Build 不存在')
  const claimAccounting = await prepareStoppedClaimAccountingV1(input.scope, outgoing)
  const commitPlan = () => db.transaction('rw', scopeTransactionTables(db.productBuilds, db.productBuildArtifacts, db.productProductions, db.productProductionBriefs, db.agentRuns), async () => {
    const build = await db.productBuilds.get(state.build.id!)
    if (!build || build.controlEpoch !== state.build.controlEpoch || build.stateRevision !== state.build.stateRevision
      || build.planHash !== outgoing.planHash || build.budgetLedgerJson !== outgoing.budgetLedgerJson
      || !await stoppedClaimWitnessesCurrentV1(claimAccounting.witnesses)) {
      throw new SfProjectCopyError("/source_2243de207dd70ac4b318ef0f", '[product-production-scheduler] Plan CAS 已过期')
    }
    await assertOpenWorldSchedulingSourceInTransactionV1(build)
    await db.productBuildArtifacts.where('buildId').equals(build.id!).filter(row => (
      row.controlEpoch !== build.controlEpoch && (row.status === 'accepted' || row.status === 'carried-forward')
    )).modify({ status: 'invalid', updatedAt: Date.now() })
    await db.productBuilds.update(build.id!, {
      status: 'building', planRevision: build.planRevision + 1,
      planJson: canonicalProductProductionJsonV2(plan), planHash,
      // A recovery epoch owns a fresh root/task projection, but paid attempts
      // remain append-only for the entire Build lifetime.
      budgetLedgerJson: canonicalProductProductionJsonV2(emptyLedger(claimAccounting.ledger.attempts)),
      stateRevision: build.stateRevision + 1, startedAt: build.startedAt ?? Date.now(), updatedAt: Date.now(),
    })
  })
  if (commitEpochCarry) await commitEpochCarry(commitPlan)
  else await commitPlan()
  state = await currentProductionBuild(input.scope, input.productionId)
  return { ...state, plan }
}

function parsedObject(value: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(value)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown> : {}
  } catch { return {} }
}

function authorResolutionEvidence(
  failureJson: string,
  taskKey: string,
): ProductProductionAuthorResolutionEvidenceV1 | null {
  const row = parsedObject(failureJson)
  const resolution = row.resolution
  if (row.blockerKey !== taskKey || typeof row.commandId !== 'string'
    || !resolution || typeof resolution !== 'object' || Array.isArray(resolution)
    || typeof row.resolvedAt !== 'number' || !Number.isFinite(row.resolvedAt)) return null
  const candidate = resolution as Record<string, unknown>
  const actions: ProductProductionBlockerResolutionV1['action'][] = [
    'retry', 'author-edit', 'fallback', 'waive-soft-gate', 'change-capability',
    'accept-product-private-expansion', 'confirm-character-anchors', 'confirm-chat-situation', 'confirm-chat-media', 'cancel',
  ]
  if (typeof candidate.action !== 'string'
    || !actions.includes(candidate.action as ProductProductionBlockerResolutionV1['action'])
    || typeof candidate.note !== 'string' || !candidate.note.trim()) return null
  return {
    commandId: row.commandId,
    blockerKey: row.blockerKey,
    resolution: {
      action: candidate.action as ProductProductionBlockerResolutionV1['action'],
      note: candidate.note,
      ...(candidate.action === 'confirm-chat-situation' ? {chatSituation: structuredClone(candidate.chatSituation) as ProductProductionBlockerResolutionV1['chatSituation']} : {}),
      ...(candidate.action === 'confirm-chat-media' ? {chatMedia: structuredClone(candidate.chatMedia) as ProductProductionBlockerResolutionV1['chatMedia']} : {}),
    },
    resolvedAt: row.resolvedAt,
  }
}

function textAdventureQualityRepairCause(value: string | Record<string, unknown>): Record<string, unknown> | null {
  const pending: Record<string, unknown>[] = [typeof value === 'string' ? parsedObject(value) : value]
  const visited = new Set<Record<string, unknown>>()
  for (let inspected = 0; inspected < 64 && pending.length > 0; inspected += 1) {
    const current = pending.shift()!
    if (visited.has(current)) continue
    visited.add(current)
    if (current.taskKey === 'integration.package'
      && typeof current.detail === 'string'
      && current.detail.includes('文字冒险叙事质量审查未通过')) return current
    for (const key of ['repairCause', 'previousFailure']) {
      const nested = current[key]
      if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
        pending.unshift(nested as Record<string, unknown>)
      }
    }
  }
  return null
}

function directTextAdventureQualityRepairCauseV1(
  value: Record<string, unknown>,
): Record<string, unknown> | null {
  if (value.taskKey === 'integration.package'
    && typeof value.detail === 'string'
    && value.detail.includes('文字冒险叙事质量审查未通过')) return value
  if (typeof value.taskKey !== 'string'
    || !/^content\.adventure-quality-review(?:\.|$)/.test(value.taskKey)) return null
  const repairCause = value.repairCause
  if (!repairCause || typeof repairCause !== 'object' || Array.isArray(repairCause)) return null
  const cause = repairCause as Record<string, unknown>
  return cause.taskKey === 'integration.package'
    && typeof cause.detail === 'string'
    && cause.detail.includes('文字冒险叙事质量审查未通过')
    ? cause : null
}

/**
 * Resolves only the currently active narrative-quality recovery cause.
 *
 * Recovery envelopes intentionally retain append-only `repairCause` and
 * `taskFailures` diagnostics. A generic recursive search therefore cannot be
 * used to choose the source epoch: an unrelated later blocker (for example,
 * the character-anchor author gate) may still contain an old quality failure
 * for audit purposes. Only the direct failure, an interrupted quality-review
 * task, or a pause/resume wrapper around either is allowed to reactivate that
 * failed quality lineage.
 */
export function activeTextAdventureQualityRepairCauseV1(
  value: string | Record<string, unknown>,
): Record<string, unknown> | null {
  let current = typeof value === 'string' ? parsedObject(value) : value
  const visited = new Set<Record<string, unknown>>()
  for (let depth = 0; depth < 16; depth += 1) {
    if (visited.has(current)) return null
    visited.add(current)
    const code = typeof current.code === 'string' ? current.code : null
    const previousFailure = current.previousFailure
    const previous = previousFailure && typeof previousFailure === 'object'
      && !Array.isArray(previousFailure)
      ? previousFailure as Record<string, unknown> : null

    if (code === 'user-paused' || code === 'user-resumed' || code === 'user-pause-resolved') {
      if (!previous) return null
      current = previous
      continue
    }

    if (typeof current.blockerKey === 'string') {
      const qualityBlocker = current.blockerKey === 'integration.package'
        || /^content\.adventure-quality-review(?:\.|$)/.test(current.blockerKey)
      // A resolved author/media/source blocker owns the current transition.
      // Historical quality causes inside its compact evidence stay diagnostic.
      if (!qualityBlocker) return null
      return previous
        ? directTextAdventureQualityRepairCauseV1(previous)
        : directTextAdventureQualityRepairCauseV1(current)
    }

    return directTextAdventureQualityRepairCauseV1(current)
  }
  return null
}

function legacyPausedTextAdventureQualityRecoveryV1(
  value: string | Record<string, unknown>,
): boolean {
  let current = typeof value === 'string' ? parsedObject(value) : value
  const visited = new Set<Record<string, unknown>>()
  for (let depth = 0; depth < 16; depth += 1) {
    if (visited.has(current)) return false
    visited.add(current)
    if (current.code !== 'user-paused' && current.code !== 'user-resumed') return false
    const previousFailure = current.previousFailure
    if (!previousFailure || typeof previousFailure !== 'object' || Array.isArray(previousFailure)) {
      // Compatibility for Builds paused by versions that did not preserve the
      // causal failure. The latest frozen failed review remains the only
      // recoverable evidence in that legacy shape.
      return true
    }
    current = previousFailure as Record<string, unknown>
  }
  return false
}

export function textAdventureTaskFailures(value: string | Record<string, unknown>): Map<string, Record<string, unknown>> {
  const result = new Map<string, Record<string, unknown>>()
  const pending: Record<string, unknown>[] = [typeof value === 'string' ? parsedObject(value) : value]
  const visited = new Set<Record<string, unknown>>()
  for (let inspected = 0; inspected < 128 && pending.length > 0; inspected += 1) {
    const current = pending.shift()!
    if (visited.has(current)) continue
    visited.add(current)
    if (typeof current.taskKey === 'string'
      && (current.taskKey.startsWith('content.') || current.taskKey === 'integration.narrative')
      && typeof current.detail === 'string' && current.detail.trim()
      && !result.has(current.taskKey)) {
      // Direct/current causal evidence is queued first. Preserve it when the
      // same task also appears in an older nested recovery envelope.
      result.set(current.taskKey, current)
    }
    for (const key of ['repairCause', 'previousFailure']) {
      const nested = current[key]
      if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
        pending.unshift(nested as Record<string, unknown>)
      }
    }
    const taskFailures = current.taskFailures
    if (taskFailures && typeof taskFailures === 'object' && !Array.isArray(taskFailures)) {
      for (const nested of Object.values(taskFailures)) {
        if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
          pending.push(nested as Record<string, unknown>)
        }
      }
    }
  }
  return result
}

function taskFailureEnvelope(
  existingFailureJson: string,
  failure: Record<string, unknown>,
  options: { preservePrimary?: boolean } = {},
): Record<string, unknown> {
  const existing = parsedObject(existingFailureJson)
  const taskKey = typeof failure.taskKey === 'string' ? failure.taskKey : 'unknown'
  const taskFailures = textAdventureTaskFailures(existingFailureJson)
  if (typeof existing.taskKey === 'string'
    && typeof existing.detail === 'string' && existing.detail.trim()) {
    taskFailures.set(existing.taskKey, {
      taskKey: existing.taskKey,
      ...(typeof existing.code === 'string' ? { code: existing.code } : {}),
      ...(typeof existing.attempt === 'number' ? { attempt: existing.attempt } : {}),
      detail: existing.detail,
    })
  }
  taskFailures.set(taskKey, failure)
  const repairCause = textAdventureQualityRepairCause(existingFailureJson)
  const primary = options.preservePrimary && Object.keys(existing).length > 0
    ? existing : failure
  return {
    ...primary,
    taskFailures: Object.fromEntries([...taskFailures.entries()].sort(([left], [right]) => left.localeCompare(right))),
    ...(repairCause ? { repairCause } : {}),
  }
}

export function textAdventureNarrativeRepairPreservesFrozenMediaV1(issues: unknown): boolean {
  if (!Array.isArray(issues)) return false
  const blocking = issues.flatMap(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const row = value as Record<string, unknown>
    return row.severity === 'blocking' ? [row] : []
  })
  if (!blocking.length) return false
  return blocking.every(issue => {
    if (typeof issue.detail !== 'string' || typeof issue.recommendation !== 'string') return false
    const evidence = `${issue.detail}\n${issue.recommendation}`
    const visualImpact = /视觉|美术|插图|媒资|图片|画面|角色身份|服饰|道具|色板|构图|\b(?:asset|image|media|visual)\b/i.test(evidence)
    if (visualImpact) return false
    const artifactKey = textAdventureQualityIssueOwnerArtifactKeyV1(issue)
    if (artifactKey === 'content.narrative') {
      return /choice\.|scene\.|locationOrdinal|targetNodeKey|openingBeat|选择文案|选择标签|目标节点|地点错位|场景衔接|未本地化|外语单词/.test(evidence)
    }
    if (artifactKey === 'content.narrative-arc-plan') {
      // Decision topology and missing incoming/outgoing choice edges do not
      // alter any frozen visual requirement.  Keep approved media immutable
      // while the owning narrative specialists repair graph semantics.  A
      // visual term above, or a request to move/change a location/scene card,
      // still forces media planning to run again.
      const changesVisualSceneIdentity = /(?:修改|改写|重写|调整|移动|重设|修正|变更)[^\n]{0,100}(?:locationOrdinal|sceneCards?|场景卡|地点|区域)|(?:locationOrdinal|sceneCards?|场景卡|地点|区域)[^\n]{0,100}(?:修改|改写|重写|调整|移动|重设|修正|变更)/i.test(issue.recommendation)
      return !changesVisualSceneIdentity
        && /decision\.|option\.|echoSceneKeys|choice\.|scene\.|入边|出边|incoming|outgoing|选择|分支|回响|因果/.test(evidence)
    }
    if (artifactKey === 'content.ending-route-plan') {
      return /ending\.|结局|route|路线|requiredEffectKeys|persistentEffectKey|行动链|条件/i.test(evidence)
    }
    if (/^content\.dialogue-pass\.act-[1-3]$/.test(artifactKey)) {
      return /choice\.|dialogue|对白|文案|措辞|描述|未本地化|外语单词/.test(evidence)
    }
    if (/^content\.scene-script\.act-[1-3]$/.test(artifactKey)) {
      return /scene\.|beat|正文|叙述|开场|衔接|未本地化|外语单词/.test(evidence)
    }
    if (artifactKey === 'content.adventure-side-quests'
      || artifactKey === 'content.adventure-ambient-events') {
      return /locationOrdinal|地点错位|发生地|绑定地点|未本地化|外语单词/.test(evidence)
    }
    if (artifactKey === 'content.quest-script') {
      return /未本地化|外语单词|结算文案|玩家可见字段/.test(evidence)
    }
    return false
  })
}

const TEXT_ADVENTURE_QUALITY_BATCH_ARTIFACT_KEYS_V1 = [
  'quality.adventure-review.structure',
  'quality.adventure-review.act-1',
  'quality.adventure-review.act-2',
  'quality.adventure-review.act-3',
] as const

async function passedTextAdventureQualityReviewAtEpochV1(input: {
  buildId: number
  controlEpoch: number
}): Promise<boolean> {
  const rows = (await db.productBuildArtifacts
    .where('[buildId+artifactKey]').equals([input.buildId, 'quality.adventure-review']).toArray())
    .filter(row => row.controlEpoch === input.controlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward'))
  if (rows.length !== 1 || !isSha256Hash(rows[0].contentHash)
    || !isSha256Hash(rows[0].producerReceiptHash ?? '')) return false
  const payload = parsedObject(rows[0].payloadJson)
  return payload.passed === true
    && await hashProductProductionValueV2(payload) === rows[0].contentHash
}

function wrappedTextAdventureFailureTaskKeyV1(
  value: string | Record<string, unknown>,
): string | null {
  let current = typeof value === 'string' ? parsedObject(value) : value
  const visited = new Set<Record<string, unknown>>()
  for (let depth = 0; depth < 16; depth += 1) {
    if (visited.has(current)) return null
    visited.add(current)
    if (current.code === 'user-paused' || current.code === 'user-resumed') {
      const previous = current.previousFailure
      if (!previous || typeof previous !== 'object' || Array.isArray(previous)) return null
      current = previous as Record<string, unknown>
      continue
    }
    return typeof current.taskKey === 'string' ? current.taskKey : null
  }
  return null
}

async function textAdventureAnchorDecisionMatchesBibleV1(input: {
  confirmationRequired?: boolean
  anchor: ProductBuildArtifactRecordV1
  visualBible: ProductBuildArtifactRecordV1
}): Promise<boolean> {
  let bible: unknown
  let decision: Record<string, unknown>
  try {
    bible = JSON.parse(input.visualBible.payloadJson)
    decision = JSON.parse(input.anchor.payloadJson) as Record<string, unknown>
  } catch { return false }
  if (await hashProductProductionValueV2(bible) !== input.visualBible.contentHash
    || await hashProductProductionValueV2(decision) !== input.anchor.contentHash) return false
  const expectedHash = await hashProductProductionValueV2({
    schema: 'storyforge.text-adventure-visual-anchor-confirmation', version: 1,
    visualBible: bible,
  })
  return decision.schema === 'storyforge.text-adventure-media-anchor-decision-artifact'
    && decision.version === 1
    && decision.visualBibleHash === expectedHash
    && (decision.decision === 'confirm-character-anchors'
      || (input.confirmationRequired === false && decision.decision === 'not-required-noncommercial'
        && Array.isArray(decision.confirmedCharacterKeys) && decision.confirmedCharacterKeys.length === 0
        && decision.authorCommandId === null && decision.authorNote === null))
}

/**
 * Pause/resume does not create Artifact copies for its empty control epoch.
 * When it occurs after a signed character-anchor decision, the immediately
 * preceding Plan may therefore be only a partial replay whose source rows were
 * mechanically marked invalid. Recover the latest cryptographically complete
 * anchor prefix rather than interpreting append-only historical taskFailures
 * as fresh reasons to regenerate prose.
 */
export async function latestConfirmedTextAdventureAnchorRecoveryEpochV1(input: {
  buildId: number
  beforeControlEpoch: number
  failureJson: string | Record<string, unknown>
}): Promise<number | null> {
  if (wrappedTextAdventureFailureTaskKeyV1(input.failureJson) !== 'media.anchor-author-gate') {
    return null
  }
  const rows = await db.productBuildArtifacts.where('buildId').equals(input.buildId).toArray()
  const allowedStatuses = new Set<ProductBuildArtifactRecordV1['status']>([
    'accepted', 'carried-forward', 'invalid',
  ])
  const candidateEpochs = [...new Set(rows
    .filter(row => row.controlEpoch < input.beforeControlEpoch
      && row.artifactKey === 'media.anchor-decision'
      && allowedStatuses.has(row.status))
    .map(row => row.controlEpoch))]
    .sort((left, right) => right - left)
  const verifiedPayload = async (row: ProductBuildArtifactRecordV1 | undefined) => {
    if (!row || !isSha256Hash(row.contentHash)
      || !isSha256Hash(row.producerReceiptHash ?? '')) return null
    const payload = parsedObject(row.payloadJson)
    return await hashProductProductionValueV2(payload) === row.contentHash ? payload : null
  }
  const uniqueRow = (epoch: number, artifactKey: string) => {
    const matches = rows.filter(row => row.controlEpoch === epoch
      && row.artifactKey === artifactKey && allowedStatuses.has(row.status))
    return matches.length === 1 ? matches[0] : undefined
  }
  for (const controlEpoch of candidateEpochs) {
    const anchor = uniqueRow(controlEpoch, 'media.anchor-decision')
    const visualBible = uniqueRow(controlEpoch, 'media.visual-bible')
    const requirements = uniqueRow(controlEpoch, 'media.requirements')
    const preflight = uniqueRow(controlEpoch, 'media.vision-preflight')
    const quality = uniqueRow(controlEpoch, 'quality.adventure-review')
    if (!anchor || !visualBible || await verifiedPayload(requirements) == null
      || (await verifiedPayload(preflight))?.passed !== true
      || (await verifiedPayload(quality))?.passed !== true
      || !await textAdventureAnchorDecisionMatchesBibleV1({ anchor, visualBible })) continue
    let completeBatches = true
    for (const artifactKey of TEXT_ADVENTURE_QUALITY_BATCH_ARTIFACT_KEYS_V1) {
      if (await verifiedPayload(uniqueRow(controlEpoch, artifactKey)) == null) {
        completeBatches = false
        break
      }
    }
    if (completeBatches) return controlEpoch
  }
  return null
}

/**
 * Detects a recovery regression in which every current review batch was
 * carried from an older failed epoch even though a newer, fully signed review
 * had already passed. This is deliberately stricter than choosing the nearest
 * passed scorecard: the four current batch lineages, the intervening passed
 * aggregate, and its four same-epoch batches must all be unique and hash
 * valid. Ambiguous evidence fails closed and ordinary narrative repair keeps
 * using the current failed review.
 */
export async function regressedTextAdventureQualityPassEpochV1(input: {
  buildId: number
  failedControlEpoch: number
}): Promise<number | null> {
  if (!Number.isInteger(input.failedControlEpoch) || input.failedControlEpoch < 1) return null
  const allRows = await db.productBuildArtifacts.where('buildId').equals(input.buildId).toArray()
  const verifiedPayload = async (row: ProductBuildArtifactRecordV1): Promise<Record<string, unknown> | null> => {
    if (!isSha256Hash(row.contentHash) || !isSha256Hash(row.producerReceiptHash ?? '')) return null
    const payload = parsedObject(row.payloadJson)
    return await hashProductProductionValueV2(payload) === row.contentHash ? payload : null
  }
  const failedAggregates = allRows.filter(row => (
    row.artifactKey === 'quality.adventure-review'
    && row.controlEpoch === input.failedControlEpoch
    && (row.status === 'accepted' || row.status === 'carried-forward')
  ))
  if (failedAggregates.length !== 1
    || (await verifiedPayload(failedAggregates[0]))?.passed !== false) return null

  const originEpochs: number[] = []
  for (const artifactKey of TEXT_ADVENTURE_QUALITY_BATCH_ARTIFACT_KEYS_V1) {
    const currentRows = allRows.filter(row => (
      row.artifactKey === artifactKey
      && row.controlEpoch === input.failedControlEpoch
      && row.status === 'carried-forward'
      && row.carriedFrom != null
    ))
    if (currentRows.length !== 1 || await verifiedPayload(currentRows[0]) == null) return null
    let cursor = currentRows[0]
    const visited = new Set<number>()
    while (cursor.carriedFrom != null) {
      if (cursor.id == null || visited.has(cursor.id)) return null
      visited.add(cursor.id)
      const source = cursor.carriedFrom
      const parents = allRows.filter(row => (
        row.artifactKey === source.artifactKey
        && row.version === source.version
        && row.contentHash === source.contentHash
        && row.controlEpoch < cursor.controlEpoch
      ))
      if (parents.length !== 1 || await verifiedPayload(parents[0]) == null) return null
      cursor = parents[0]
    }
    originEpochs.push(cursor.controlEpoch)
  }

  const newestRegressedOrigin = Math.max(...originEpochs)
  const passedAggregates = allRows.filter(row => (
    row.artifactKey === 'quality.adventure-review'
    && row.controlEpoch > newestRegressedOrigin
    && row.controlEpoch < input.failedControlEpoch
  )).sort((left, right) => right.controlEpoch - left.controlEpoch || right.version - left.version)
  for (const aggregate of passedAggregates) {
    if ((await verifiedPayload(aggregate))?.passed !== true) continue
    let completeBatchSet = true
    for (const artifactKey of TEXT_ADVENTURE_QUALITY_BATCH_ARTIFACT_KEYS_V1) {
      const candidates = allRows.filter(row => (
        row.artifactKey === artifactKey && row.controlEpoch === aggregate.controlEpoch
      ))
      if (candidates.length !== 1 || await verifiedPayload(candidates[0]) == null) {
        completeBatchSet = false
        break
      }
    }
    if (completeBatchSet) return aggregate.controlEpoch
  }
  return null
}

async function latestFailedTextAdventureQualityReviewV1(
  buildId: number,
  beforeControlEpoch: number,
): Promise<{ payload: Record<string, unknown>; controlEpoch: number } | null> {
  const rows = (await db.productBuildArtifacts.where('buildId').equals(buildId).toArray())
    .filter(row => row.artifactKey === 'quality.adventure-review'
      && row.controlEpoch < beforeControlEpoch && isSha256Hash(row.contentHash))
    .sort((left, right) => right.controlEpoch - left.controlEpoch || right.version - left.version)
  for (const row of rows) {
    const payload = parsedObject(row.payloadJson)
    if (payload.passed === false && await hashProductProductionValueV2(payload) === row.contentHash) {
      return { payload, controlEpoch: row.controlEpoch }
    }
  }
  return null
}

/** A failed reviewer request is not a new rejection of a revised manuscript. */
export async function revisedNarrativeQualityRetryTaskV1(input: {
  buildId: number
  controlEpoch: number
  failureJson: string
}): Promise<string | null> {
  const envelope = parsedObject(input.failureJson)
  const failure = envelope.previousFailure && typeof envelope.previousFailure === 'object'
    && !Array.isArray(envelope.previousFailure)
    ? envelope.previousFailure as Record<string, unknown> : envelope
  const taskKey = failure.taskKey
  if (typeof taskKey !== 'string'
    || !/^content\.adventure-quality-review\.(?:structure|act-[1-3])$/.test(taskKey)) return null
  const review = await latestFailedTextAdventureQualityReviewV1(input.buildId, input.controlEpoch + 1)
  if (!review || review.controlEpoch >= input.controlEpoch) return null
  const rows = await db.productBuildArtifacts.where('buildId').equals(input.buildId).toArray()
  let current = rows.filter(row => row.artifactKey === 'content.narrative'
    && row.controlEpoch === input.controlEpoch
    && (row.status === 'accepted' || row.status === 'carried-forward'))
  // A pause can interrupt carry settlement before integration.narrative has a
  // row in the new epoch. Its previous row is already marked invalid by the
  // epoch rebind, but a failed reviewer still names the exact revised epoch.
  // Recover only that latest manuscript and verify both immutable Runs; an
  // arbitrary old failure or an unsigned historical row cannot select it.
  if (current.length === 0 && ['user-paused', 'user-resumed', 'user-pause-resolved'].includes(String(envelope.code))) {
    const provenance = failure.failureProvenance as Record<string, unknown> | undefined
    const sourceEpoch = provenance?.controlEpoch
    const historical = rows.filter(row => row.artifactKey === 'content.narrative'
      && row.controlEpoch <= input.controlEpoch)
    const latestEpoch = Math.max(-1, ...historical.map(row => row.controlEpoch))
    const candidates = historical.filter(row => row.controlEpoch === sourceEpoch)
    if (typeof sourceEpoch === 'number' && Number.isSafeInteger(sourceEpoch)
      && sourceEpoch > review.controlEpoch && sourceEpoch < input.controlEpoch
      && latestEpoch === sourceEpoch && candidates.length === 1
      && ['accepted', 'carried-forward', 'invalid'].includes(candidates[0].status)
      && candidates[0].producerRunId != null && isSha256Hash(candidates[0].producerReceiptHash ?? '')
      && typeof provenance?.runId === 'number') {
      const build = await db.productBuilds.get(input.buildId)
      if (build) {
        try {
          const scope = { projectId: build.projectId, worldId: build.worldId, workId: build.workId }
          const reviewer = await readAgentRunV1(scope, provenance.runId)
          const producer = await readAgentRunV1(scope, candidates[0].producerRunId)
          const boundary = reviewer.contract.scope.productProduction
          const producerBoundary = producer.contract.scope.productProduction
          if (reviewer.projection.state === 'failed' && reviewer.run.productBuildId === input.buildId
            && reviewer.run.parentRunId === provenance.rootRunId
            && boundary?.taskKey === taskKey && boundary.controlEpoch === sourceEpoch
            && boundary.planHash === provenance.planHash
            && reviewer.projection.steps[taskKey]?.attempt === provenance.attempt
            && producer.projection.state === 'completed' && producer.run.productBuildId === input.buildId
            && producer.run.parentRunId === reviewer.run.parentRunId
            && producerBoundary?.taskKey === 'integration.narrative'
            && producerBoundary.controlEpoch === sourceEpoch
            && producerBoundary.planHash === boundary.planHash
            && producer.projection.terminalReceiptHash === candidates[0].producerReceiptHash) current = candidates
        } catch { /* Missing or corrupt durable evidence does not authorize reuse. */ }
      }
    }
  }
  const reviewed = rows.filter(row => row.artifactKey === 'content.narrative'
    && row.controlEpoch === review.controlEpoch)
  if (current.length !== 1 || reviewed.length !== 1
    || current[0].contentHash === reviewed[0].contentHash) return null
  for (const row of [current[0], reviewed[0]]) {
    if (!isSha256Hash(row.contentHash)
      || await hashProductProductionValueV2(parsedObject(row.payloadJson)) !== row.contentHash) return null
  }
  return taskKey
}

function qualityEvidenceRecords(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.flatMap(item => (
    item && typeof item === 'object' && !Array.isArray(item)
      ? [item as Record<string, unknown>] : []
  )) : []
}

function qualityEvidenceStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string')) return null
  const result = value as string[]
  return new Set(result).size === result.length ? result : null
}

function qualityReferenceEvidenceFromFrozenSourcesV1(
  sourcePayloadByKey: ReadonlyMap<string, Record<string, unknown>>,
): { index: TextAdventureQualityReferenceIndexV1; maximumLocationOrdinal: number } | null {
  const arc = sourcePayloadByKey.get('content.narrative-arc-plan')
  const narrative = sourcePayloadByKey.get('content.narrative')
  const mainQuest = sourcePayloadByKey.get('content.main-quest-plan')
  const architecture = sourcePayloadByKey.get('content.adventure-architecture')
  if (!arc || !narrative || !mainQuest || !architecture) return null
  const acts = qualityEvidenceRecords(arc.acts)
  const sceneRows = acts.flatMap(act => qualityEvidenceRecords(act.sceneCards))
  const decisionRows = qualityEvidenceRecords(arc.decisions)
  const endingRows = qualityEvidenceRecords(arc.endings)
  const choiceRows = qualityEvidenceRecords(narrative.choices)
  const entryNodeKey = typeof narrative.entryNodeKey === 'string' ? narrative.entryNodeKey : null
  const incomingChoiceKeysByNodeKey: Record<string, string[]> = {}
  const outgoingChoiceKeysByNodeKey: Record<string, string[]> = {}
  const choiceTargetByKey = new Map<string, string>()
  choiceRows.forEach(choice => {
    if (typeof choice.choiceKey !== 'string' || typeof choice.sourceNodeKey !== 'string'
      || typeof choice.targetNodeKey !== 'string') return
    ;(outgoingChoiceKeysByNodeKey[choice.sourceNodeKey] ??= []).push(choice.choiceKey)
    ;(incomingChoiceKeysByNodeKey[choice.targetNodeKey] ??= []).push(choice.choiceKey)
    choiceTargetByKey.set(choice.choiceKey, choice.targetNodeKey)
  })
  const reachableNodeKeys = new Set<string>()
  const pendingNodeKeys = entryNodeKey ? [entryNodeKey] : []
  while (pendingNodeKeys.length > 0) {
    const current = pendingNodeKeys.shift()!
    if (reachableNodeKeys.has(current)) continue
    reachableNodeKeys.add(current)
    for (const choiceKey of outgoingChoiceKeysByNodeKey[current] ?? []) {
      const target = choiceTargetByKey.get(choiceKey)
      if (target && !reachableNodeKeys.has(target)) pendingNodeKeys.push(target)
    }
  }
  const objectiveRows = qualityEvidenceRecords(mainQuest.quests)
    .flatMap(quest => qualityEvidenceRecords(quest.objectives))
  const locationCount = qualityEvidenceRecords(architecture.regions)
    .flatMap(region => qualityEvidenceRecords(region.areas))
    .flatMap(area => qualityEvidenceRecords(area.locations)).length
  const sceneKeys = sceneRows.flatMap(scene => typeof scene.key === 'string' ? [scene.key] : [])
  if (sceneKeys.length === 0 || new Set(sceneKeys).size !== sceneKeys.length) return null
  return {
    index: {
      decisionSceneByKey: Object.fromEntries(decisionRows.flatMap(decision => (
        typeof decision.key === 'string' && typeof decision.sceneKey === 'string'
          ? [[decision.key, decision.sceneKey]] : []
      ))),
      decisionOptionKeysByKey: Object.fromEntries(decisionRows.flatMap(decision => (
        typeof decision.key === 'string'
          ? [[decision.key, qualityEvidenceRecords(decision.options)
              .flatMap(option => typeof option.key === 'string' ? [option.key] : [])]]
          : []
      ))),
      optionKeys: decisionRows.flatMap(decision => qualityEvidenceRecords(decision.options))
        .flatMap(option => typeof option.key === 'string' ? [option.key] : []),
      choiceEdgeByKey: Object.fromEntries(choiceRows.flatMap(choice => (
        typeof choice.choiceKey === 'string' && typeof choice.sourceNodeKey === 'string'
          && typeof choice.targetNodeKey === 'string'
          ? [[choice.choiceKey, {
              sourceNodeKey: choice.sourceNodeKey,
              targetNodeKey: choice.targetNodeKey,
            }]] : []
      ))),
      sceneKeys,
      endingKeys: endingRows.flatMap(ending => (
        typeof ending.endingKey === 'string' ? [ending.endingKey] : []
      )),
      objectiveSceneByKey: Object.fromEntries(objectiveRows.flatMap(objective => (
        typeof objective.key === 'string' && Array.isArray(objective.sceneKeys)
          && typeof objective.sceneKeys[0] === 'string'
          ? [[objective.key, objective.sceneKeys[0]]] : []
      ))),
      objectiveAlternativeKeysByKey: Object.fromEntries(objectiveRows.flatMap(objective => (
        typeof objective.key === 'string'
          ? [[objective.key, qualityEvidenceRecords(objective.alternatives)
              .flatMap(alternative => typeof alternative.key === 'string' ? [alternative.key] : [])]]
          : []
      ))),
      alternativeKeys: objectiveRows.flatMap(objective => qualityEvidenceRecords(objective.alternatives))
        .flatMap(alternative => typeof alternative.key === 'string' ? [alternative.key] : []),
      entryNodeKey,
      incomingChoiceKeysByNodeKey,
      outgoingChoiceKeysByNodeKey,
      reachableNodeKeys: [...reachableNodeKeys],
      decisionOptionFactsByKey: Object.fromEntries(decisionRows.flatMap(decision => (
        typeof decision.key === 'string'
          ? [[decision.key, qualityEvidenceRecords(decision.options).flatMap(option => (
              typeof option.key === 'string' && typeof option.cost === 'string'
                && typeof option.persistentEffectKey === 'string'
                ? [{
                    optionKey: option.key,
                    choiceKey: outgoingChoiceKeysByNodeKey[
                      typeof decision.sceneKey === 'string' ? decision.sceneKey : ''
                    ]?.[qualityEvidenceRecords(decision.options).indexOf(option)] ?? null,
                    cost: option.cost,
                    persistentEffectKey: option.persistentEffectKey,
                    echoSceneKeys: qualityEvidenceStringArray(option.echoSceneKeys) ?? [],
                  }]
                : []
            ))]]
          : []
      ))),
      beatFactsByKey: textAdventureQualityBeatFactsV1(narrative),
    },
    maximumLocationOrdinal: locationCount,
  }
}

function qualityBatchCoverageFromFrozenSourcesV1(input: {
  scope: TextAdventureQualityReviewScopeV1
  frozenSceneKeys: readonly string[]
  sourcePayloadByKey: ReadonlyMap<string, Record<string, unknown>>
}): TextAdventureQualityReviewBatchCoverageV1 | null {
  const arc = input.sourcePayloadByKey.get('content.narrative-arc-plan')
  const narrative = input.sourcePayloadByKey.get('content.narrative')
  const mainQuest = input.sourcePayloadByKey.get('content.main-quest-plan')
  if (!arc || !narrative || !mainQuest) return null
  const acts = qualityEvidenceRecords(arc.acts)
  const actIndex = input.scope === 'structure' ? null : Number(input.scope.slice('act-'.length)) - 1
  const allSceneKeys = acts.flatMap(act => qualityEvidenceRecords(act.sceneCards))
    .flatMap(scene => typeof scene.key === 'string' ? [scene.key] : [])
  const expectedSceneKeys = (actIndex == null ? acts : acts[actIndex] ? [acts[actIndex]] : [])
    .flatMap(act => qualityEvidenceRecords(act.sceneCards))
    .flatMap(scene => typeof scene.key === 'string' ? [scene.key] : [])
  if (expectedSceneKeys.length !== input.frozenSceneKeys.length
    || expectedSceneKeys.some((key, index) => key !== input.frozenSceneKeys[index])) return null
  const ownedSceneKeys = new Set(input.frozenSceneKeys)
  const endingKeys = qualityEvidenceRecords(arc.endings)
    .flatMap(ending => typeof ending.endingKey === 'string' ? [ending.endingKey] : [])
  const decisionRows = qualityEvidenceRecords(arc.decisions)
  const ownedDecisionRows = input.scope === 'structure' ? decisionRows : decisionRows.filter(decision => (
    typeof decision.sceneKey === 'string' && ownedSceneKeys.has(decision.sceneKey)
  ))
  const decisionEchoSceneKeysByKey = Object.fromEntries(decisionRows.flatMap(decision => (
    typeof decision.key === 'string'
      ? [[decision.key, qualityEvidenceRecords(decision.options).flatMap(option => (
          qualityEvidenceStringArray(option.echoSceneKeys) ?? []
        ))]] : []
  )))
  const optionRows = decisionRows.flatMap(decision => qualityEvidenceRecords(decision.options))
  const optionEchoSceneKeysByKey = Object.fromEntries(optionRows.flatMap(option => (
    typeof option.key === 'string'
      ? [[option.key, qualityEvidenceStringArray(option.echoSceneKeys) ?? []]] : []
  )))
  const ownedOptionKeys = ownedDecisionRows.flatMap(decision => qualityEvidenceRecords(decision.options))
    .flatMap(option => typeof option.key === 'string' ? [option.key] : [])
  const choiceRows = qualityEvidenceRecords(narrative.choices)
  const choiceTargetByKey = Object.fromEntries(choiceRows.flatMap(choice => (
    typeof choice.choiceKey === 'string' && typeof choice.targetNodeKey === 'string'
      ? [[choice.choiceKey, choice.targetNodeKey]] : []
  )))
  const ownedChoiceKeys = choiceRows.filter(choice => (
    input.scope === 'structure'
      || (typeof choice.sourceNodeKey === 'string' && ownedSceneKeys.has(choice.sourceNodeKey))
  )).flatMap(choice => typeof choice.choiceKey === 'string' ? [choice.choiceKey] : [])
  const objectiveRows = qualityEvidenceRecords(mainQuest.quests)
    .flatMap(quest => qualityEvidenceRecords(quest.objectives))
  const ownedObjectiveRows = input.scope === 'structure' ? objectiveRows : objectiveRows.filter(objective => (
    (qualityEvidenceStringArray(objective.sceneKeys) ?? []).some(sceneKey => ownedSceneKeys.has(sceneKey))
  ))
  const objectiveKeys = objectiveRows.flatMap(objective => (
    typeof objective.key === 'string' ? [objective.key] : []
  ))
  const alternativeKeys = objectiveRows.flatMap(objective => qualityEvidenceRecords(objective.alternatives))
    .flatMap(alternative => typeof alternative.key === 'string' ? [alternative.key] : [])
  const ownedAlternativeKeys = ownedObjectiveRows
    .flatMap(objective => qualityEvidenceRecords(objective.alternatives))
    .flatMap(alternative => typeof alternative.key === 'string' ? [alternative.key] : [])
  const supplementalCoverage = (artifactKey: string) => {
    const bundle = input.sourcePayloadByKey.get(artifactKey)
    const entries = bundle ? qualityEvidenceRecords(bundle.entries) : []
    const ownedEntries = actIndex == null
      ? entries : entries.filter((_, index) => index % 3 === actIndex)
    const entryKeys = (values: readonly Record<string, unknown>[]) => values.flatMap(entry => (
      typeof entry.key === 'string' ? [entry.key] : []
    ))
    const stageKeys = (values: readonly Record<string, unknown>[]) => values
      .flatMap(entry => qualityEvidenceRecords(entry.stages))
      .flatMap(stage => typeof stage.key === 'string' ? [stage.key] : [])
    return {
      allEntryKeys: entryKeys(entries),
      ownedEntryKeys: entryKeys(ownedEntries),
      allStageKeys: stageKeys(entries),
      ownedStageKeys: stageKeys(ownedEntries),
    }
  }
  const sideQuests = supplementalCoverage('content.adventure-side-quests')
  const ambientEvents = supplementalCoverage('content.adventure-ambient-events')
  return {
    scope: input.scope,
    supplementalAssignmentRule: 'bundle-entry-index-modulo-three',
    allSceneKeys,
    sceneKeys: [...input.frozenSceneKeys],
    allEndingKeys: endingKeys,
    endingKeys: input.scope === 'structure' || actIndex === 2 ? endingKeys : [],
    ownedChoiceKeys,
    choiceTargetByKey,
    ownedDecisionKeys: ownedDecisionRows.flatMap(decision => (
      typeof decision.key === 'string' ? [decision.key] : []
    )),
    decisionEchoSceneKeysByKey,
    ownedOptionKeys,
    optionEchoSceneKeysByKey,
    objectiveKeys,
    ownedObjectiveKeys: ownedObjectiveRows.flatMap(objective => (
      typeof objective.key === 'string' ? [objective.key] : []
    )),
    alternativeKeys,
    ownedAlternativeKeys,
    allSupplementalEntryKeys: [...sideQuests.allEntryKeys, ...ambientEvents.allEntryKeys],
    ownedSupplementalEntryKeys: [...sideQuests.ownedEntryKeys, ...ambientEvents.ownedEntryKeys],
    allSupplementalStageKeys: [...sideQuests.allStageKeys, ...ambientEvents.allStageKeys],
    ownedSupplementalStageKeys: [...sideQuests.ownedStageKeys, ...ambientEvents.ownedStageKeys],
  }
}

async function frozenTextAdventureQualityReviewEvidenceV1(input: {
  allRows: readonly ProductBuildArtifactRecordV1[]
  reviewControlEpoch: number
}): Promise<{
  reference: { index: TextAdventureQualityReferenceIndexV1; maximumLocationOrdinal: number }
  batches: Array<{
    issues: unknown
    coverage: TextAdventureQualityReviewBatchCoverageV1
  }>
} | null> {
  const sourceHashes = new Map<string, string>()
  let frozenSourceSignature: string | null = null
  const batches: Array<{
    scope: TextAdventureQualityReviewScopeV1
    issues: unknown
    frozenSceneKeys: string[]
  }> = []
  for (const scope of TEXT_ADVENTURE_QUALITY_REVIEW_SCOPES_V1) {
    const artifactKey = textAdventureQualityReviewBatchArtifactKeyV1(scope)
    const candidates = input.allRows.filter(row => (
      row.artifactKey === artifactKey && row.controlEpoch === input.reviewControlEpoch
        && isSha256Hash(row.contentHash)
    ))
    const verified: Array<{ row: ProductBuildArtifactRecordV1; payload: Record<string, unknown> }> = []
    for (const row of candidates) {
      const payload = parsedObject(row.payloadJson)
      if (await hashProductProductionValueV2(payload) === row.contentHash) verified.push({ row, payload })
    }
    if (verified.length !== 1) return null
    let parsedBatch
    try { parsedBatch = parseTextAdventureQualityReviewBatchArtifactV1(verified[0].payload, scope) } catch { return null }
    const quality = parsedObject(verified[0].row.qualityJson)
    const coverage = quality.coverage && typeof quality.coverage === 'object'
      && !Array.isArray(quality.coverage) ? quality.coverage as Record<string, unknown> : null
    if (!coverage || coverage.scope !== scope) return null
    const frozenSceneKeys = qualityEvidenceStringArray(coverage.sceneKeys)
    const frozenSources = qualityEvidenceRecords(coverage.sourceHashes)
    if (!frozenSceneKeys || frozenSources.length === 0) return null
    const seenInBatch = new Set<string>()
    const batchSources: Array<{ artifactKey: string; contentHash: string }> = []
    for (const source of frozenSources) {
      if (typeof source.artifactKey !== 'string' || !isSha256Hash(source.contentHash)
        || seenInBatch.has(source.artifactKey)) return null
      seenInBatch.add(source.artifactKey)
      batchSources.push({ artifactKey: source.artifactKey, contentHash: source.contentHash })
      const priorHash = sourceHashes.get(source.artifactKey)
      if (priorHash != null && priorHash !== source.contentHash) return null
      sourceHashes.set(source.artifactKey, source.contentHash)
    }
    const signature = canonicalProductProductionJsonV2(
      batchSources.sort((left, right) => left.artifactKey.localeCompare(right.artifactKey)),
    )
    if (frozenSourceSignature != null && signature !== frozenSourceSignature) return null
    frozenSourceSignature = signature
    batches.push({ scope, issues: parsedBatch.issues, frozenSceneKeys })
  }
  const sourcePayloadByKey = new Map<string, Record<string, unknown>>()
  for (const [artifactKey, contentHash] of sourceHashes) {
    const candidates = input.allRows.filter(row => (
      row.artifactKey === artifactKey && row.controlEpoch === input.reviewControlEpoch
        && row.contentHash === contentHash
    ))
    const verified: Record<string, unknown>[] = []
    for (const row of candidates) {
      const payload = parsedObject(row.payloadJson)
      if (await hashProductProductionValueV2(payload) === row.contentHash) verified.push(payload)
    }
    // Frozen coverage is an exact review input manifest. Missing or ambiguous
    // rows must stop recovery rather than inviting a nearest-epoch guess.
    if (verified.length !== 1) return null
    sourcePayloadByKey.set(artifactKey, verified[0])
  }
  const reference = qualityReferenceEvidenceFromFrozenSourcesV1(sourcePayloadByKey)
  if (!reference) return null
  const reconstructedBatches = batches.flatMap(batch => {
    const coverage = qualityBatchCoverageFromFrozenSourcesV1({
      scope: batch.scope,
      frozenSceneKeys: batch.frozenSceneKeys,
      sourcePayloadByKey,
    })
    return coverage ? [{ issues: batch.issues, coverage }] : []
  })
  return reconstructedBatches.length === batches.length
    ? { reference, batches: reconstructedBatches } : null
}

export async function invalidTextAdventureQualityReviewRollbackEpochV1(input: {
  buildId: number
  beforeControlEpoch: number
}): Promise<number | null> {
  const allRows = await db.productBuildArtifacts.where('buildId').equals(input.buildId).toArray()
  const rows = allRows.filter(row => row.artifactKey === 'quality.adventure-review'
      && row.controlEpoch < input.beforeControlEpoch && isSha256Hash(row.contentHash))
    .sort((left, right) => right.controlEpoch - left.controlEpoch || right.version - left.version)
  // The recovery transition intentionally invalidates old versions. That must
  // not erase evidence that the transition itself was founded on an invalid
  // reviewer response. A later cryptographically valid review supersedes it.
  for (const row of rows) {
    const payload = parsedObject(row.payloadJson)
    if (await hashProductProductionValueV2(payload) !== row.contentHash) continue
    if (payload.passed !== false) return null
    // A bad review can itself be carried through one or more recovery epochs.
    // The carrying epoch may already contain an accidental mix of regenerated
    // ancestors and old descendants, so follow the immutable provenance chain
    // back to the review's original production epoch.
    let origin = row
    const visited = new Set<string>()
    while (origin.carriedFrom) {
      const identity = `${origin.version}:${origin.contentHash}`
      if (visited.has(identity)) return null
      visited.add(identity)
      const parents = rows.filter(candidate => (
        candidate.version === origin.carriedFrom!.version
        && candidate.artifactKey === origin.carriedFrom!.artifactKey
        && candidate.contentHash === origin.carriedFrom!.contentHash
        && candidate.controlEpoch < origin.controlEpoch
      ))
      if (parents.length !== 1) return null
      const parentPayload = parsedObject(parents[0].payloadJson)
      if (await hashProductProductionValueV2(parentPayload) !== parents[0].contentHash) return null
      origin = parents[0]
    }
    const originPayload = parsedObject(origin.payloadJson)
    const frozenEvidence = await frozenTextAdventureQualityReviewEvidenceV1({
      allRows,
      reviewControlEpoch: origin.controlEpoch,
    })
    const authorityInvalid = textAdventureQualityReviewAuthorityViolationsV1(
      originPayload.issues,
      frozenEvidence?.reference.maximumLocationOrdinal,
    ).length > 0
    const scopeInvalid = textAdventureQualityReviewScopeViolationsV1(originPayload.issues).length > 0
    const referenceInvalid = frozenEvidence != null
      && textAdventureQualityReviewReferenceViolationsV1(
        originPayload.issues,
        frozenEvidence.reference.index,
      ).length > 0
    const batchCoverageInvalid = frozenEvidence != null && frozenEvidence.batches.some(batch => (
      textAdventureQualityReviewBatchCoverageViolationsV1(batch.issues, batch.coverage).length > 0
    ))
    const factualInvalid = frozenEvidence != null && Array.isArray(originPayload.issues)
      && originPayload.issues.some(value => (
        value && typeof value === 'object' && !Array.isArray(value)
          && textAdventureQualityReviewFactualContradictionV1(
            value as Record<string, unknown>, frozenEvidence.reference.index,
          ) != null
      ))
    if (!authorityInvalid && !scopeInvalid && !referenceInvalid && !batchCoverageInvalid
      && !factualInvalid) return null
    return origin.controlEpoch
  }
  return null
}

/**
 * Proves that the current epoch was already materialized from an invalid
 * review's exact origin. Without this guard, a later provider interruption
 * would rediscover the same historical review and rewind the Build again.
 */
export async function textAdventureQualityRollbackAlreadyAppliedV1(input: {
  buildId: number
  currentControlEpoch: number
  originControlEpoch: number
}): Promise<boolean> {
  if (!Number.isInteger(input.currentControlEpoch)
    || !Number.isInteger(input.originControlEpoch)
    || input.originControlEpoch < 0
    || input.currentControlEpoch <= input.originControlEpoch) return false
  const rows = await db.productBuildArtifacts.where('buildId').equals(input.buildId).toArray()
  const currentCarries = rows.filter(row => (
    row.controlEpoch === input.currentControlEpoch
    && row.status === 'carried-forward'
    && row.carriedFrom != null
    && !row.artifactKey.startsWith('quality.adventure-review')
    && isSha256Hash(row.contentHash)
  ))
  return currentCarries.some(current => {
    let cursor = current
    const visited = new Set<number>()
    while (cursor.controlEpoch > input.originControlEpoch) {
      if (cursor.id == null || visited.has(cursor.id) || cursor.carriedFrom == null) return false
      visited.add(cursor.id)
      const parents = rows.filter(parent => (
        parent.artifactKey === cursor.artifactKey
        && parent.version === cursor.carriedFrom!.version
        && parent.contentHash === cursor.carriedFrom!.contentHash
        && parent.controlEpoch < cursor.controlEpoch
        && isSha256Hash(parent.contentHash)
      ))
      if (parents.length !== 1) return false
      cursor = parents[0]
    }
    return cursor.controlEpoch === input.originControlEpoch
      && cursor.contentHash === current.contentHash
  })
}

/**
 * An old invalid review cannot rewind a prefix rebuilt under a newer Skill or
 * tool contract. Its original root would fail execution-binding validation and
 * invalidate the entire DAG again, discarding every newly completed task at
 * each author gate. Keep the newer signed root; ordinary per-task recovery still
 * verifies all descendants and invalidates any incompatible or failed output.
 */
export async function productProductionRecoveryHasNewerCompatibleRootV1(input: {
  scope: WorkspaceScope
  buildId: number
  plan: Pick<ProductProductionPlanV3, 'tasks'>
  originControlEpoch: number
  currentControlEpoch: number
}): Promise<boolean> {
  if (input.currentControlEpoch <= input.originControlEpoch) return false
  const roots = input.plan.tasks.filter(task => task.skillId != null && task.dependsOn.length === 0)
  if (roots.length === 0) return false
  const rootPlan = { tasks: roots }
  const [originDrift, currentDrift] = await Promise.all([
    executionBindingDriftInvalidatedTaskKeysV1({
      scope: input.scope, buildId: input.buildId, plan: rootPlan,
      previousControlEpoch: input.originControlEpoch,
      allowHistoricalProducerFallback: true,
    }),
    executionBindingDriftInvalidatedTaskKeysV1({
      scope: input.scope, buildId: input.buildId, plan: rootPlan,
      previousControlEpoch: input.currentControlEpoch,
      allowHistoricalProducerFallback: true,
    }),
  ])
  return roots.some(task => originDrift.has(task.taskKey) && !currentDrift.has(task.taskKey))
}

/**
 * A deterministic integration blocker can prove that an accepted model
 * artifact is unsuitable. Recovery must invalidate that artifact and every
 * non-deterministic descendant, otherwise a new epoch would faithfully carry
 * the failed evidence forward and reproduce the same blocker forever.
 */
export async function recoveryInvalidatedTaskKeys(input: {
  buildId: number
  failureJson: string
  previousControlEpoch: number
  plan: ProductProductionPlanV3
}): Promise<Set<string>> {
  if (input.plan.productType === 'ttrpg') {
    const failure = parsedObject(input.failureJson)
    if (failure.code !== 'author-revised-content') return new Set()
    const build = await db.productBuilds.get(input.buildId)
    if (!build || build.failureJson !== input.failureJson || typeof failure.blockerKey !== 'string') {
      throw new SfProjectCopyError("/source_ba8c1a311dbccb6c6043b6b6", '[ttrpg-content-revision] 修订与当前制作状态不一致')
    }
    await validateProductProductionRecoveryDirectiveV1({
      scope: { projectId: build.projectId, worldId: build.worldId, workId: build.workId },
      productProductionId: build.productionId, productBuildId: input.buildId,
      productProductionTaskKey: failure.blockerKey, expectedState: 'resolved',
    })
    return expandProductProductionInvalidatedTaskClosureV1(input.plan, [failure.blockerKey])
  }
  if (input.plan.productType === 'text-open-world') {
    const recovery = parsedObject(input.failureJson)
    if (recovery.code !== 'author-revised-content') return new Set()
    const task = input.plan.tasks.find(row => row.taskKey === recovery.blockerKey)
    if (!task || !resolveProductProductionTaskRecoveryPolicyV1({ productType: input.plan.productType, task }).authorDraftAllowed) {
      throw new SfProjectCopyError("/source_715d88d26ee99c92af63be32", '开放世界修订未命中登记的文本岗位')
    }
    return expandProductProductionInvalidatedTaskClosureV1(input.plan, [task.taskKey])
  }
  if (input.plan.productType !== 'text-adventure') return new Set()
  const revisedNarrativeReviewRetry = await revisedNarrativeQualityRetryTaskV1({
    buildId: input.buildId, controlEpoch: input.previousControlEpoch,
    failureJson: input.failureJson,
  })
  if (revisedNarrativeReviewRetry != null) {
    return expandProductProductionInvalidatedTaskClosureV1(input.plan, [revisedNarrativeReviewRetry])
  }
  const recovery = parsedObject(input.failureJson)
  const recoveryResolution = recovery.resolution && typeof recovery.resolution === 'object'
    && !Array.isArray(recovery.resolution)
    ? recovery.resolution as Record<string, unknown> : null
  if (recovery.code === 'author-revised-content' && typeof recovery.blockerKey === 'string'
    && ['content.product-module', 'content.story-bible', 'content.cast-bible', 'content.adventure-architecture', 'content.narrative-arc-scenes', 'content.narrative-decision-plan', 'content.ending-route-plan', 'content.main-quest-plan', 'content.adventure-side-quests', 'content.adventure-ambient-events', 'content.scene-script.act-1.part-1', 'content.scene-script.act-1.part-2', 'content.scene-script.act-2.part-1', 'content.scene-script.act-2.part-2', 'content.scene-script.act-3.part-1', 'content.scene-script.act-3.part-2', 'content.dialogue-pass.act-1', 'content.dialogue-pass.act-2', 'content.dialogue-pass.act-3', 'content.quest-script.main.act-1.single', 'content.quest-script.main.act-1.multi', 'content.quest-script.main.act-2.single', 'content.quest-script.main.act-2.multi', 'content.quest-script.main.act-3.single', 'content.quest-script.main.act-3.multi', 'content.quest-script.supplemental'].includes(recovery.blockerKey)
    && recoveryResolution?.action === 'author-edit') {
    if (recovery.blockerKey === 'content.product-module') {
      const source = recovery.revisionSource as { version?: number; contentHash?: string } | undefined
      const baseline = (await db.productBuildArtifacts.where('buildId').equals(input.buildId).toArray())
        .find(row => row.artifactKey === recovery.blockerKey && row.version === source?.version && row.contentHash === source?.contentHash)
      if (!baseline || !isTextAdventureClockCapacityRevisionV1(JSON.parse(baseline.payloadJson),
        JSON.parse(String(recoveryResolution.authorDraftJson)))) throw new SfProjectCopyError("/source_5ce97c25a3d5d11d4f03be23", '时间上限修订证据无效')
      return new Set([recovery.blockerKey, ...expandProductProductionInvalidatedTaskClosureV1(input.plan, ['integration.package'])])
    }
    return expandProductProductionInvalidatedTaskClosureV1(input.plan, [recovery.blockerKey])
  }
  const previousFailure = recovery.previousFailure && typeof recovery.previousFailure === 'object'
    && !Array.isArray(recovery.previousFailure)
    ? recovery.previousFailure as Record<string, unknown> : null
  if (recovery.blockerKey === 'media.anchor-author-gate'
    && recoveryResolution?.action === 'confirm-character-anchors') {
    // Re-run the gate itself so the new author resolution, rather than a
    // carried historical decision, binds the current confirmation hash.
    // Downstream images remain reusable and append-only narrative repair
    // history must not become an unrelated invalidation root.
    return new Set(['media.anchor-author-gate'])
  }
  if (previousFailure
    && typeof previousFailure.taskKey === 'string'
    && (/^media\.visual\.\d{3}$/.test(previousFailure.taskKey)
      || previousFailure.taskKey === 'integration.package')
    && typeof previousFailure.detail === 'string'
    && previousFailure.detail.includes('mediaAnchorDecision schema/version/hash 无效')) {
    // A carried author decision cannot authorize a changed visual bible. Go
    // back only to the deterministic confirmation gate; do not regenerate
    // prose or images until a fresh decision binds the current hash.
    return new Set(['media.anchor-author-gate'])
  }
  if (recovery.blockerKey === 'content.source-sufficiency'
    && recoveryResolution?.action === 'retry'
    && previousFailure?.taskKey === 'source.author-gate') {
    // The author is challenging the model review, not accepting its proposed
    // source additions. Re-run the source editor and invalidate every
    // descendant; never carry the disputed audit into the new epoch.
    const invalidated = new Set<string>(['content.source-sufficiency'])
    let expanded = true
    while (expanded) {
      expanded = false
      for (const task of input.plan.tasks) {
        if (invalidated.has(task.taskKey) || !task.dependsOn.some(key => invalidated.has(key))) continue
        invalidated.add(task.taskKey)
        expanded = true
      }
    }
    return invalidated
  }
  const recordedFailureDetails = [recovery, previousFailure]
    .flatMap(value => value && typeof value.detail === 'string' ? [value.detail] : [])
  if (recovery.blockerKey === 'content.quest-script.supplemental'
    && recordedFailureDetails.some(detail => detail.includes('abilityKey 未闭合系统与任务设计'))) {
    // The strict Quest Scripter parser has proven that accepted side/ambient
    // plans referenced abilities outside the frozen systems registry. Repair
    // must return to both owning specialist tasks; changing the downstream
    // script would otherwise hide a broken upstream contract.
    const invalidated = new Set<string>([
      'content.adventure-side-quests', 'content.adventure-ambient-events',
    ])
    let expanded = true
    while (expanded) {
      expanded = false
      for (const task of input.plan.tasks) {
        if (invalidated.has(task.taskKey) || !task.dependsOn.some(key => invalidated.has(key))) continue
        invalidated.add(task.taskKey)
        expanded = true
      }
    }
    return invalidated
  }
  const acceptedArtifactKeys = new Set((await db.productBuildArtifacts.where('buildId').equals(input.buildId).toArray())
    .filter(row => row.controlEpoch === input.previousControlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward'))
    .map(row => row.artifactKey))
  const currentEpochHasPassedQuality = await passedTextAdventureQualityReviewAtEpochV1({
    buildId: input.buildId, controlEpoch: input.previousControlEpoch,
  })
  const activeQualityRepairCause = currentEpochHasPassedQuality
    ? null : activeTextAdventureQualityRepairCauseV1(input.failureJson)
  const qualityRepairRecovery = activeQualityRepairCause
    ?? (!currentEpochHasPassedQuality
      && legacyPausedTextAdventureQualityRecoveryV1(input.failureJson) ? recovery : null)
  const failedQualityReview = qualityRepairRecovery
    ? await latestFailedTextAdventureQualityReviewV1(input.buildId, input.plan.controlEpoch)
    : null
  const preserveFrozenMedia = textAdventureNarrativeRepairPreservesFrozenMediaV1(
    failedQualityReview?.payload.issues,
  )
  const sceneScriptPartKeys = (taskKey: string) => {
    const match = /^content\.scene-script\.act-([1-3])$/.exec(taskKey)
    if (!match) return [taskKey]
    return input.plan.tasks
      .filter(task => task.taskKey.startsWith(`content.scene-script.act-${match[1]}.part-`))
      .map(task => task.taskKey)
      .concat(taskKey)
  }
  const narrativeIntegrationOwnerTaskKeys = input.plan.tasks
    .filter(task => /^content\.(?:scene-script\.act-[1-3](?:\.part-\d+)?|dialogue-pass\.act-[1-3])$/.test(task.taskKey))
    .map(task => task.taskKey)
  const dialoguePassTaskKeys = [
    'content.dialogue-pass.act-1', 'content.dialogue-pass.act-2', 'content.dialogue-pass.act-3',
  ]
  const mainQuestScriptPartTaskKeys = input.plan.tasks
    .filter(task => /^content\.quest-script\.main\.act-[1-3]\.(?:single|multi)$/.test(task.taskKey))
    .map(task => task.taskKey)
  const supplementalQuestScriptTaskKey = input.plan.tasks.some(task => (
    task.taskKey === 'content.quest-script.supplemental'
  )) ? 'content.quest-script.supplemental' : null
  const visualReviewBatchTaskKeys = input.plan.tasks
    .filter(task => /^media\.visual-quality-review\.batch-\d+$/.test(task.taskKey))
    .map(task => task.taskKey)
  const directlyResolvedFailureDetail = previousFailure && typeof previousFailure.detail === 'string'
    ? previousFailure.detail : ''
  const exactFailedDialoguePassTaskKey = directlyResolvedFailureDetail
    .match(/content\.dialogue-pass\.act-[1-3]/)?.[0] ?? null
  const failedMediaArtifactTaskKeys = [...new Set(
    directlyResolvedFailureDetail.match(/media\.visual\.\d{3}/g) ?? [],
  )].filter(taskKey => input.plan.tasks.some(task => task.taskKey === taskKey))
  const mediaAuditFailureSegments = directlyResolvedFailureDetail.includes('需求—图片 Artifact 审计失败:')
    ? directlyResolvedFailureDetail.slice(
        directlyResolvedFailureDetail.indexOf('需求—图片 Artifact 审计失败:')
          + '需求—图片 Artifact 审计失败:'.length,
      ).split(';')
    : []
  const mediaAuditRequiresRevalidationOnly = mediaAuditFailureSegments.length > 0
    && mediaAuditFailureSegments.every(segment => /^media\.visual\.\d{3}:request$/.test(segment.trim()))
  const narrativeArcFailureOwnerTaskKeys = () => {
    const owners: string[] = []
    if (/sceneCards|acts|locationOrdinal|冻结地点|场景/.test(directlyResolvedFailureDetail)) {
      owners.push('content.narrative-arc-scenes')
    }
    if (/decisions|decision\.|选择计划/.test(directlyResolvedFailureDetail)) {
      owners.push('content.narrative-decision-plan')
    }
    return owners.length > 0
      ? owners
      : ['content.narrative-arc-scenes', 'content.narrative-decision-plan']
  }
  const questScriptFailureOwnerTaskKeys = () => {
    // The deterministic assembler proves that one of its model-owned parts is
    // stale against a newly regenerated quest plan. Re-running only the
    // assembler would carry the same obsolete part forever.
    if (/questScript\.(?:sideQuestScripts|ambientEventScripts)|未知任务条目|未知阶段|未精确覆盖任务(?:条目|阶段)|补充任务/i.test(
      directlyResolvedFailureDetail,
    )) {
      return supplementalQuestScriptTaskKey ? [supplementalQuestScriptTaskKey] : []
    }
    if (/mainObjectiveScripts|未知目标|未精确覆盖(?:主线目标|目标解法)|主线(?:目标|解法)|objectiveKey|alternativeKey/i.test(
      directlyResolvedFailureDetail,
    )) {
      return mainQuestScriptPartTaskKeys
    }
    return [
      ...mainQuestScriptPartTaskKeys,
      ...(supplementalQuestScriptTaskKey ? [supplementalQuestScriptTaskKey] : []),
    ]
  }
  const expandFailureOwnerTaskKeys = (taskKey: string) => (
    taskKey === 'integration.package' && directlyResolvedFailureDetail.includes('独立图片审查未通过')
      ? ['media.visual-quality-review', 'integration.package']
      : taskKey === 'integration.narrative'
      ? exactFailedDialoguePassTaskKey
        ? [exactFailedDialoguePassTaskKey]
        : narrativeIntegrationOwnerTaskKeys
      : taskKey === 'content.narrative-arc-plan'
        ? narrativeArcFailureOwnerTaskKeys()
      : taskKey === 'content.quest-script'
        ? questScriptFailureOwnerTaskKeys()
      : /^content\.scene-script\.act-[1-3]$/.test(taskKey)
        && directlyResolvedFailureDetail.includes('跨场景 beatKey 重复')
        ? [taskKey]
      : taskKey === 'media.audit'
        ? mediaAuditRequiresRevalidationOnly
          ? ['media.audit']
          : failedMediaArtifactTaskKeys.length > 0
          ? failedMediaArtifactTaskKeys
          : input.plan.tasks
            .filter(task => /^media\.visual\.\d{3}$/.test(task.taskKey))
            .map(task => task.taskKey)
      : taskKey === 'media.visual-quality-review'
        ? visualReviewBatchTaskKeys
      : taskKey === 'content.adventure-quality-review'
        ? [...textAdventureQualityReviewRerunTaskKeysV1(input.plan)]
      : sceneScriptPartKeys(taskKey)
  )
  const directlyResolvedFailureTaskKey = previousFailure
    && typeof previousFailure.taskKey === 'string'
    && (previousFailure.taskKey.startsWith('content.')
      || previousFailure.taskKey === 'integration.narrative'
      || previousFailure.taskKey === 'integration.package'
      || previousFailure.taskKey === 'media.requirements'
      || previousFailure.taskKey === 'media.audit'
      || previousFailure.taskKey.startsWith('media.visual-quality-review'))
    ? previousFailure.taskKey : null
  // A resolve-blocker envelope names the current failure in previousFailure.
  // Prefer that root over append-only diagnostic history; otherwise an older,
  // already repaired failure can rewind unrelated acts in every later epoch.
  const siblingActAssemblyFailureTaskKeys = directlyResolvedFailureTaskKey
    && /^content\.scene-script\.act-[1-3]$/.test(directlyResolvedFailureTaskKey)
    ? [...textAdventureTaskFailures(input.failureJson).keys()].filter(taskKey => (
        /^content\.scene-script\.act-[1-3]$/.test(taskKey)
      ))
    : []
  const unresolvedFailureTaskKeys = (directlyResolvedFailureTaskKey
    ? [...new Set([directlyResolvedFailureTaskKey, ...siblingActAssemblyFailureTaskKeys])]
    : [...textAdventureTaskFailures(input.failureJson).keys()])
    .filter(taskKey => {
      // `integration.package` is the deterministic messenger for a failed
      // narrative review.  When the signed review is available, route repair
      // from its issue ownership instead of treating package assembly as an
      // opaque integration failure and rewinding every narrative specialist.
      if (taskKey === 'integration.package' && qualityRepairRecovery && failedQualityReview) return false
      // A later review-batch protocol failure (including an unknown provider
      // result after browser/HMR interruption) does not supersede the signed,
      // substantive quality report that authorized this repair epoch. Route
      // from the frozen blocking issues first; otherwise the scheduler merely
      // re-runs reviewers against unchanged prose forever.
      if (qualityRepairRecovery && failedQualityReview
        && /^content\.adventure-quality-review(?:\.|$)/.test(taskKey)) return false
      // A blocker the author just resolved is the authoritative current
      // failure even when an older artifact with the same output key was
      // carried into the previous epoch. Historical acceptance cannot prove
      // that the current deterministic revalidation succeeded.
      if (taskKey === directlyResolvedFailureTaskKey) return true
      if (taskKey === 'integration.narrative') return true
      const task = input.plan.tasks.find(candidate => candidate.taskKey === taskKey)
      return task && !task.outputArtifactKeys.every(artifactKey => acceptedArtifactKeys.has(artifactKey))
    })
  if (unresolvedFailureTaskKeys.length > 0) {
    // Integration and act-level assembly failures prove that one or more
    // upstream specialist artifacts are stale. Rewind to the owning scene and
    // dialogue tasks before walking descendants; invalidating only the
    // deterministic integration task would carry the same bad inputs forever.
    const invalidated = new Set(unresolvedFailureTaskKeys.flatMap(expandFailureOwnerTaskKeys))
    let expanded = true
    while (expanded) {
      expanded = false
      for (const task of input.plan.tasks) {
        if (invalidated.has(task.taskKey) || !task.dependsOn.some(key => invalidated.has(key))) continue
        if (preserveFrozenMedia && task.taskKey === 'media.requirements') continue
        invalidated.add(task.taskKey)
        expanded = true
      }
    }
    return invalidated
  }
  if (!qualityRepairRecovery || !failedQualityReview) return new Set()
  const reviewPayload = failedQualityReview.payload
  const taskByArtifactKey = new Map(input.plan.tasks.flatMap(task => (
    task.outputArtifactKeys.map(artifactKey => [artifactKey, task.taskKey] as const)
  )))
  const reviewEvidenceInvalid = textAdventureQualityReviewAuthorityViolationsV1(
    reviewPayload.issues,
  ).length > 0 || textAdventureQualityReviewScopeViolationsV1(reviewPayload.issues).length > 0
  const reviewedEpochRows = await db.productBuildArtifacts.where('buildId').equals(input.buildId).toArray()
  const reviewedEvidenceRows = reviewedEpochRows
    .filter(row => (row.artifactKey === 'content.narrative-arc-plan'
      || row.artifactKey === 'content.narrative'
      || row.artifactKey === 'content.cast-bible'
      || row.artifactKey === 'content.adventure-architecture')
      && row.controlEpoch <= failedQualityReview.controlEpoch
      && isSha256Hash(row.contentHash))
    .sort((left, right) => right.controlEpoch - left.controlEpoch || right.version - left.version)
  const reviewedEvidence = (artifactKey: string) => reviewedEvidenceRows
    .find(row => row.artifactKey === artifactKey)
  const reviewedArcPlanRow = reviewedEvidence('content.narrative-arc-plan')
  const reviewedNarrativeRow = reviewedEvidence('content.narrative')
  const reviewedCastRow = reviewedEvidence('content.cast-bible')
  const reviewedArchitectureRow = reviewedEvidence('content.adventure-architecture')
  const reviewedArcPlan = reviewedArcPlanRow ? parsedObject(reviewedArcPlanRow.payloadJson) : null
  const reviewedNarrative = reviewedNarrativeRow ? parsedObject(reviewedNarrativeRow.payloadJson) : null
  const reviewedCast = reviewedCastRow ? parsedObject(reviewedCastRow.payloadJson) : null
  const reviewedArchitecture = reviewedArchitectureRow
    ? parsedObject(reviewedArchitectureRow.payloadJson) : null
  // A location finding in the aggregate must be recomputed from the inputs it
  // actually reviewed. An older quest/map, an unaccepted row or a damaged
  // payload cannot turn a known conflict into a review-only retry.
  const recordedQuestLocationIssues = Array.isArray(reviewPayload.issues)
    ? reviewPayload.issues.filter(issue => issue?.severity === 'blocking'
        && issue.artifactKey === 'content.main-quest-plan'
        && typeof issue.detail === 'string' && issue.detail.includes('冻结地点为「'))
    : []
  const build = recordedQuestLocationIssues.length > 0 ? await db.productBuilds.get(input.buildId) : null
  const readQuestLocationEvidence = async (artifactKey: string) => {
    const rows = reviewedEpochRows.filter(row => row.artifactKey === artifactKey
      && row.controlEpoch === failedQualityReview.controlEpoch)
    const row = rows.length === 1 ? rows[0] : null
    if (!row || !build || row.projectId !== build.projectId || row.worldId !== build.worldId
      || row.workId !== build.workId
      || !['accepted', 'carried-forward', 'invalid'].includes(row.status)
      || !isSha256Hash(row.producerReceiptHash ?? '') || !isSha256Hash(row.contentHash)) {
      throw ((sfErrorP016) => new SfProjectCopyError("/source_d602608f01b7b52c99cfa88f", `文字冒险主线地点返修证据缺失或无效:${sfErrorP016}`, {p0: sfErrorP016}))(`${(artifactKey)}`)
    }
    const payload = parsedObject(row.payloadJson)
    if (await hashProductProductionValueV2(payload) !== row.contentHash) {
      throw ((sfErrorP015) => new SfProjectCopyError("/source_7d68a603a478525efd15f872", `文字冒险主线地点返修工件哈希不符:${sfErrorP015}`, {p0: sfErrorP015}))(`${(artifactKey)}`)
    }
    return payload
  }
  const [reviewedMainQuestPlan, questLocationArchitecture] = recordedQuestLocationIssues.length > 0
    ? await Promise.all([
        readQuestLocationEvidence('content.main-quest-plan'),
        readQuestLocationEvidence('content.adventure-architecture'),
      ])
    : [null, null]
  const reviewedLocationTitles = (Array.isArray(questLocationArchitecture?.regions)
    ? questLocationArchitecture.regions : []).flatMap(regionValue => {
    if (!regionValue || typeof regionValue !== 'object' || Array.isArray(regionValue)) return []
    const region = regionValue as Record<string, unknown>
    return (Array.isArray(region.areas) ? region.areas : []).flatMap(areaValue => {
      if (!areaValue || typeof areaValue !== 'object' || Array.isArray(areaValue)) return []
      const area = areaValue as Record<string, unknown>
      return (Array.isArray(area.locations) ? area.locations : []).flatMap(locationValue => {
        if (!locationValue || typeof locationValue !== 'object' || Array.isArray(locationValue)) return []
        const title = (locationValue as Record<string, unknown>).title
        return typeof title === 'string' ? [title] : []
      })
    })
  })
  const questLocationIssues = textAdventureQuestLocationAuthorityIssuesV1(
    reviewedMainQuestPlan, reviewedLocationTitles,
  )
  if (recordedQuestLocationIssues.some(recorded => !questLocationIssues.some(issue => issue.detail === recorded.detail))) {
    throw new SfProjectCopyError("/source_df0f5ebdc7faccf4056932dc", '文字冒险主线地点返修证据无法重现已签收的冲突')
  }
  const providerBlockingIssues = !reviewEvidenceInvalid && Array.isArray(reviewPayload.issues)
    ? reviewPayload.issues.flatMap(value => {
        const issue = value && typeof value === 'object' && !Array.isArray(value)
          ? value as Record<string, unknown> : {}
        return issue.severity === 'blocking'
          && typeof issue.artifactKey === 'string'
          && !isTextAdventureRecomputedQualityIssueV1(issue)
          && !textAdventureQualityIssueSupersededByCompiledEchoV1(issue, reviewedArcPlan)
          && textAdventureQualityIssueFrozenBeatContradictionV1(issue, reviewedNarrative) == null
          ? [issue] : []
      })
    : []
  const blockingIssues = [...new Map([
    ...providerBlockingIssues,
    ...textAdventurePlayerPerspectiveIssuesV1(
      reviewedNarrative,
      reviewedCast,
      reviewedArchitecture,
    ),
    ...textAdventureUnauthorizedKinshipIssuesV1(reviewedNarrative, reviewedCast),
    ...textAdventureDialogueAttributionIssuesV1(reviewedNarrative, reviewedCast),
    ...textAdventureSceneSpeakerAuthorityIssuesV1(reviewedNarrative, reviewedArcPlan, reviewedCast),
    ...questLocationIssues,
  ].map(issue => [
    `${issue.artifactKey}\n${issue.detail}\n${issue.recommendation}`, issue,
  ] as const)).values()]
  const sceneScriptTaskKeys = [
    'content.scene-script.act-1', 'content.scene-script.act-2', 'content.scene-script.act-3',
  ]
  const questScriptTaskKeys = input.plan.tasks
    .filter(task => /^content\.quest-script\.(?:main\.act-[1-3]\.(?:single|multi)|supplemental)$/.test(task.taskKey))
    .map(task => task.taskKey)
  const scenePartTaskKeys = input.plan.tasks
    .map(task => task.taskKey)
    .filter(taskKey => /^content\.scene-script\.act-[1-3]\.part-\d+$/.test(taskKey))
  const repairPartTaskKeys = new Set([...scenePartTaskKeys, ...questScriptTaskKeys])
  const repairArtifactRows = (await db.productBuildArtifacts.where('buildId').equals(input.buildId).toArray())
    .filter(row => repairPartTaskKeys.has(row.artifactKey)
      && row.controlEpoch <= input.previousControlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward'
        // Later recovery epochs invalidate the source rows, but the signed
        // failed review still proves the exact epoch and hashes it inspected.
        // Re-open only that one review epoch for stable-key owner routing;
        // never select a nearest arbitrary invalid version.
        || (row.status === 'invalid'
          && row.controlEpoch === failedQualityReview.controlEpoch))
      && isSha256Hash(row.contentHash))
    .sort((left, right) => right.controlEpoch - left.controlEpoch || right.version - left.version)
  const latestRepairPartPayloads = new Map<string, Record<string, unknown>>()
  for (const row of repairArtifactRows) {
    if (!latestRepairPartPayloads.has(row.artifactKey)) {
      latestRepairPartPayloads.set(row.artifactKey, parsedObject(row.payloadJson))
    }
  }
  const knownScenePartChoiceKeys = new Set([...latestRepairPartPayloads].flatMap(([taskKey, payload]) => (
    scenePartTaskKeys.includes(taskKey) && Array.isArray(payload.choices)
      ? payload.choices.flatMap(value => {
          if (!value || typeof value !== 'object' || Array.isArray(value)) return []
          const choiceKey = (value as Record<string, unknown>).choiceKey
          return typeof choiceKey === 'string' ? [choiceKey] : []
        }) : []
  )))
  const knownScenePartSceneKeys = new Set([...latestRepairPartPayloads].flatMap(([taskKey, payload]) => (
    scenePartTaskKeys.includes(taskKey) && Array.isArray(payload.scenes)
      ? payload.scenes.flatMap(value => {
          if (!value || typeof value !== 'object' || Array.isArray(value)) return []
          const sceneKey = (value as Record<string, unknown>).sceneKey
          return typeof sceneKey === 'string' ? [sceneKey] : []
      }) : []
  )))
  const knownScenePartEndingKeys = new Set([...latestRepairPartPayloads].flatMap(([taskKey, payload]) => (
    scenePartTaskKeys.includes(taskKey) && Array.isArray(payload.endings)
      ? payload.endings.flatMap(value => {
          if (!value || typeof value !== 'object' || Array.isArray(value)) return []
          const endingKey = (value as Record<string, unknown>).endingKey
          return typeof endingKey === 'string' ? [endingKey] : []
        }) : []
  )))
  const knownQuestScriptStableKeys = new Set([...latestRepairPartPayloads].flatMap(([taskKey, payload]) => (
    questScriptTaskKeys.includes(taskKey)
      ? [...JSON.stringify(payload).matchAll(
          /"(?:objectiveKey|alternativeKey|entryKey|stageKey)":"((?:objective|alternative|entry|stage)\.[A-Za-z0-9._:-]+)"/g,
        )].map(match => match[1])
      : []
  )))
  const resolvedStableKeys = (
    evidence: string,
    pattern: RegExp,
    known: ReadonlySet<string>,
  ): Set<string> => {
    const knownByLength = [...known].sort((left, right) => right.length - left.length)
    return new Set((evidence.match(pattern) ?? []).flatMap(raw => {
      const normalized = normalizeTextAdventureQualityStableReferenceV1(raw, known)
      if (known.has(normalized)) return [normalized]
      const owner = knownByLength.find(key => normalized.startsWith(`${key}.`))
      return owner ? [owner] : []
    }))
  }
  const scenePartOwnersForIssue = (issue: Record<string, unknown>): string[] => {
    const evidence = `${typeof issue.detail === 'string' ? issue.detail : ''}\n${typeof issue.recommendation === 'string' ? issue.recommendation : ''}`
    const choiceKeys = resolvedStableKeys(
      evidence, /choice\.[A-Za-z0-9._:-]+/g, knownScenePartChoiceKeys,
    )
    const sourceSceneKeys = resolvedStableKeys([...evidence.matchAll(
      /sourceNodeKey\s*(?:=|:)?\s*["']?(scene\.[A-Za-z0-9._:-]+)/g,
    )].map(match => match[1]).join(' '), /scene\.[A-Za-z0-9._:-]+/g, knownScenePartSceneKeys)
    const namedSceneKeys = resolvedStableKeys(
      evidence, /scene\.[A-Za-z0-9._:-]+/g, knownScenePartSceneKeys,
    )
    const endingKeys = resolvedStableKeys(
      evidence, /ending\.[A-Za-z0-9._:-]+/g, knownScenePartEndingKeys,
    )
    const hasChoiceOrEndingIdentity = choiceKeys.size > 0
      || sourceSceneKeys.size > 0 || endingKeys.size > 0
    return [...latestRepairPartPayloads].flatMap(([taskKey, payload]) => {
      if (!scenePartTaskKeys.includes(taskKey)) return []
      const ownsChoice = Array.isArray(payload.choices) && payload.choices.some(value => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return false
        const choice = value as Record<string, unknown>
        return (typeof choice.choiceKey === 'string' && choiceKeys.has(choice.choiceKey))
          || (typeof choice.sourceNodeKey === 'string' && sourceSceneKeys.has(choice.sourceNodeKey))
      })
      const ownsScene = Array.isArray(payload.scenes) && payload.scenes.some(value => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return false
        const scene = value as Record<string, unknown>
        return typeof scene.sceneKey === 'string' && namedSceneKeys.has(scene.sceneKey)
      })
      const ownsEnding = Array.isArray(payload.endings) && payload.endings.some(value => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return false
        const ending = value as Record<string, unknown>
        return typeof ending.endingKey === 'string' && endingKeys.has(ending.endingKey)
      })
      return (hasChoiceOrEndingIdentity ? (ownsChoice || ownsEnding) : ownsScene)
        ? [taskKey] : []
    })
  }
  const questScriptPartOwnersForIssue = (issue: Record<string, unknown>): string[] => {
    const evidence = `${typeof issue.detail === 'string' ? issue.detail : ''}\n${typeof issue.recommendation === 'string' ? issue.recommendation : ''}`
    const stableKeys = resolvedStableKeys(
      evidence,
      /(?:objective|alternative|entry|stage)\.[A-Za-z0-9._:-]+/g,
      knownQuestScriptStableKeys,
    )
    if (stableKeys.size === 0) return []
    return [...latestRepairPartPayloads].flatMap(([taskKey, payload]) => {
      if (!questScriptTaskKeys.includes(taskKey)) return []
      const serialized = JSON.stringify(payload)
      return [...stableKeys].some(key => serialized.includes(`"${key}"`)) ? [taskKey] : []
    })
  }
  const narrativeBlockingIssues = blockingIssues.filter(issue => (
    textAdventureQualityIssueOwnerArtifactKeyV1(issue) === 'content.narrative'
  ))
  const targetedNarrativeTaskKeys = new Set<string>()
  let narrativeIssueWithoutResolvedOwner = false
  let invalidReviewReference = false
  if (narrativeBlockingIssues.length > 0) {
    for (const issue of narrativeBlockingIssues) {
      const partOwners = scenePartOwnersForIssue(issue)
      for (const taskKey of partOwners) {
        if (textAdventureQualityChoiceCopyOnlyRepairV1(issue)) {
          const actMatch = /^content\.scene-script\.act-([1-3])\.part-\d+$/.exec(taskKey)
          if (actMatch) targetedNarrativeTaskKeys.add(`content.dialogue-pass.act-${actMatch[1]}`)
        } else {
          targetedNarrativeTaskKeys.add(taskKey)
        }
      }
      if (partOwners.length === 0) {
        const evidence = `${typeof issue.detail === 'string' ? issue.detail : ''}\n${typeof issue.recommendation === 'string' ? issue.recommendation : ''}`
        const namesStableIdentity = /(?:^|[^\w])choice\.[A-Za-z0-9._:-]+|sourceNodeKey\s*(?:=|:)|(?:^|[^\w])scene\.[A-Za-z0-9._:-]+/i.test(evidence)
        if (namesStableIdentity) invalidReviewReference = true
        else narrativeIssueWithoutResolvedOwner = true
      }
    }
  }
  if (invalidReviewReference) {
    return textAdventureQualityReviewRerunTaskKeysV1(input.plan)
  }
  const narrativeRepairTaskKeys = [...new Set([
    ...(narrativeIssueWithoutResolvedOwner ? sceneScriptTaskKeys.flatMap(sceneScriptPartKeys) : []),
    ...targetedNarrativeTaskKeys,
  ])]
  const invalidated = new Set<string>(unresolvedFailureTaskKeys.length > 0
    ? unresolvedFailureTaskKeys.flatMap(taskKey => (
        taskKey === 'integration.narrative'
          ? exactFailedDialoguePassTaskKey
            ? [exactFailedDialoguePassTaskKey]
            : [...sceneScriptTaskKeys.flatMap(sceneScriptPartKeys), ...dialoguePassTaskKeys]
          : sceneScriptPartKeys(taskKey)
      ))
    : blockingIssues.flatMap(issue => {
        const artifactKey = textAdventureQualityIssueOwnerArtifactKeyV1(issue)
        if (artifactKey === 'content.narrative-arc-plan') {
          return textAdventureQualityArcRepairTaskKeysV1(issue)
        }
        if (artifactKey === 'content.narrative') {
          return narrativeRepairTaskKeys
        }
        if (artifactKey === 'content.quest-script') {
          const exactOwners = questScriptPartOwnersForIssue(issue)
          return exactOwners.length > 0 ? exactOwners : questScriptTaskKeys
        }
        if (/^content\.scene-script\.act-[1-3]$/.test(artifactKey)) {
          const exactOwners = scenePartOwnersForIssue(issue)
            .filter(taskKey => taskKey.startsWith(`${artifactKey}.part-`))
          return exactOwners.length > 0 ? exactOwners : sceneScriptPartKeys(artifactKey)
        }
        const taskKey = taskByArtifactKey.get(artifactKey)
        return taskKey ? sceneScriptPartKeys(taskKey) : []
      }))
  if (questLocationIssues.length > 0 && !invalidated.has('content.main-quest-plan')) {
    throw new SfProjectCopyError("/source_b666be8654ea947ef2264c2f", '文字冒险主线地点返修缺少已登记的主线任务')
  }
  // The recomputed fix changes objective copy while keeping the frozen
  // locations and scene keys. Keep the existing visual plan when no other
  // blocking issue requires media to be rebuilt.
  const preserveQuestLocationMedia = questLocationIssues.length > 0
    && !reviewEvidenceInvalid
    && blockingIssues.every(issue => questLocationIssues.some(locationIssue => locationIssue === issue)
      || textAdventureNarrativeRepairPreservesFrozenMediaV1([issue]))
  if (invalidated.size === 0) {
    for (const taskKey of textAdventureQualityReviewRerunTaskKeysV1(input.plan)) {
      invalidated.add(taskKey)
    }
  }
  let expanded = true
  while (expanded) {
    expanded = false
    for (const task of input.plan.tasks) {
      if (invalidated.has(task.taskKey) || !task.dependsOn.some(key => invalidated.has(key))) continue
      if ((preserveFrozenMedia || preserveQuestLocationMedia) && task.taskKey === 'media.requirements') continue
      invalidated.add(task.taskKey)
      expanded = true
    }
  }
  return invalidated
}

async function ensureRootRun(input: {
  scope: WorkspaceScope
  productionId: number
  suppliedPlan?: ProductProductionPlanV3
}) {
  const state = await ensurePlan(input)
  let ledger = parseLedger(state.build.budgetLedgerJson)
  if (ledger.rootRunId != null) {
    const root = await readAgentRunV1(input.scope, ledger.rootRunId)
    if (root.run.productBuildId !== state.build.id
      || root.contract.scope.productProduction?.taskKey !== ROOT_TASK_KEY
      || root.contract.scope.productProduction.controlEpoch !== state.build.controlEpoch
      || root.contract.scope.productProduction.planHash !== state.build.planHash) {
      throw new SfProjectCopyError("/source_3e9c79517bffb7331efcd959", '[product-production-scheduler] root Run 与 Build 不一致')
    }
    return { ...state, root, ledger }
  }

  const claimOwner = `scheduler:${crypto.randomUUID()}`
  await db.transaction('rw', [db.productBuilds, db.productProductions, db.productProductionBriefs], async () => {
    const current = await db.productBuilds.get(state.build.id!)
    if (!current || current.controlEpoch !== state.build.controlEpoch || current.planHash !== state.build.planHash) {
      throw new SfProjectCopyError("/source_0907b20486de9ece97f2facf", '[product-production-scheduler] root claim 已过期')
    }
    await assertOpenWorldSchedulingSourceInTransactionV1(current)
    const next = parseLedger(current.budgetLedgerJson)
    if (next.rootRunId != null) return
    if (next.rootClaim && next.rootClaim.owner !== claimOwner && next.rootClaim.expiresAt > Date.now()) {
      throw new SfProjectCopyError("/source_fbedd501fc69586c2179a394", '[product-production-scheduler] root Run 正由其他调度器创建')
    }
    next.rootClaim = { owner: claimOwner, expiresAt: Date.now() + CLAIM_TTL_MS }
    await db.productBuilds.update(current.id!, { budgetLedgerJson: canonicalProductProductionJsonV2(next), updatedAt: Date.now() })
  })
  const refreshed = await db.productBuilds.get(state.build.id!)
  ledger = parseLedger(refreshed!.budgetLedgerJson)
  if (ledger.rootRunId != null) {
    return { ...state, build: refreshed!, root: await readAgentRunV1(input.scope, ledger.rootRunId), ledger }
  }
  if (ledger.rootClaim?.owner !== claimOwner) throw new SfProjectCopyError("/source_75b91a3ad2f26d19075bcf43", '[product-production-scheduler] root claim 丢失')
  if (state.production.productType === 'text-open-world') await assertTextOpenWorldBuildNewWorkV1({
    scope: input.scope, productionId: input.productionId, buildId: state.build.id!, operation: '建立制作 Root Run',
  })
  let root = await createAgentRunV1({
    scope: input.scope, productBuildId: state.build.id!,
    contract: await rootContract(input.scope, {
      id: state.build.id!, buildNumber: state.build.buildNumber,
      controlEpoch: state.build.controlEpoch, planHash: state.build.planHash,
    }),
  })
  root = await append(input.scope, root, 'step.scheduled', { stepId: ROOT_STEP_ID })
  root = await append(input.scope, root, 'step.started', { stepId: ROOT_STEP_ID, attempt: 1 })
  await db.transaction('rw', [db.productBuilds, db.productProductions, db.productProductionBriefs], async () => {
    const current = await db.productBuilds.get(state.build.id!)
    if (!current) throw new SfProjectCopyError("/source_138d2bb02cf04230c2a2931d", '[product-production-scheduler] Build 在 root 提交前消失')
    await assertOpenWorldSchedulingSourceInTransactionV1(current)
    const next = parseLedger(current.budgetLedgerJson)
    if (next.rootRunId != null && next.rootRunId !== root.run.id) {
      throw new SfProjectCopyError("/source_02b5fb1a769cc7054a5a15dd", '[product-production-scheduler] 检测到并发 root Run')
    }
    if (next.rootClaim?.owner !== claimOwner) throw new SfProjectCopyError("/source_b7e041fbdd537c239be12da9", '[product-production-scheduler] root claim 已被替换')
    next.rootRunId = root.run.id
    next.rootClaim = null
    await db.productBuilds.update(current.id!, { budgetLedgerJson: canonicalProductProductionJsonV2(next), updatedAt: Date.now() })
  })
  const build = (await db.productBuilds.get(state.build.id!))!
  return { ...state, build, root, ledger: parseLedger(build.budgetLedgerJson) }
}

async function childSnapshots(scope: WorkspaceScope, buildId: number, rootRunId: number) {
  const rows = await db.agentRuns.where('productBuildId').equals(buildId).toArray()
  const children = rows.filter(row => row.parentRunId === rootRunId && row.id != null)
  const snapshots = await Promise.all(children.map(row => readAgentRunV1(scope, row.id!)))
  return new Map(snapshots.map(snapshot => [snapshot.contract.scope.productProduction!.taskKey, snapshot]))
}

async function settleCarriedTask(input: {
  productType: ProductProductionPlanV3['productType']
  scope: WorkspaceScope
  buildId: number
  controlEpoch: number
  task: ProductProductionPlanTaskV3
  snapshot: AgentRunSnapshotV1
  inputHash: string
  candidateHash: string
}): Promise<void> {
  const receiptHash = input.snapshot.projection.terminalReceiptHash
  if (!receiptHash) throw new SfProjectCopyError("/source_b9e9be4fc06edc0aec1cddaa", '[product-production-scheduler] carried task 缺少 terminal receipt')
  await db.transaction('rw', scopeTransactionTables(db.productBuilds, db.productBuildArtifacts), async () => {
    const build = await db.productBuilds.get(input.buildId)
    if (!build || build.controlEpoch !== input.controlEpoch) {
      throw new SfProjectCopyError("/source_ce06024069024a28f39a2524", '[product-production-scheduler] carried task settlement epoch 已过期')
    }
    const artifacts = (await db.productBuildArtifacts.where('buildId').equals(build.id!).toArray())
      .filter(row => row.controlEpoch === input.controlEpoch
        && (row.status === 'carried-forward'
          || (input.task.executionMode === 'human-import' && row.status === 'accepted'))
        && input.task.outputArtifactKeys.includes(row.artifactKey))
    if (artifacts.length !== input.task.outputArtifactKeys.length) {
      throw ((sfErrorP014) => new SfProjectCopyError("/source_cc4df423bc6acb59e251a3e8", `[product-production-scheduler] carried task 输出不完整:${sfErrorP014}`, {p0: sfErrorP014}))(`${(input.task.taskKey)}`)
    }
    const now = Date.now()
    // Open-world seals bind this zero-call carry Run and follow carriedFrom
    // back to the immutable original producer. Other products keep their
    // original-producer projection; neither path claims new model output.
    if (input.productType === 'text-open-world') {
      for (const artifact of artifacts) await db.productBuildArtifacts.update(artifact.id!, {
        producerRunId: input.snapshot.run.id, producerReceiptHash: receiptHash, inputHash: input.inputHash,
        updatedAt: now,
      })
    }
    const ledger = parseLedger(build.budgetLedgerJson)
    recordLedgerEntryV2(ledger, input.controlEpoch, input.task.taskKey, {
      runId: input.snapshot.run.id, attempt: 1, status: 'settled', idempotencyKey: input.inputHash,
      candidateHash: input.candidateHash, terminalReceiptHash: receiptHash,
      passedGateIds: [...input.task.acceptanceGateIds], usage: zeroUsage(), errorCode: null,
    })
    await db.productBuilds.update(build.id!, {
      budgetLedgerJson: canonicalProductProductionJsonV2(ledger), updatedAt: now,
    })
  })
}

async function invalidateCarriedTaskClosureV1(input: {
  scope: WorkspaceScope
  buildId: number
  buildNumber: number
  controlEpoch: number
  plan: ProductProductionPlanV3
  seedTaskKey: string
}): Promise<void> {
  const invalidatedTasks = expandProductProductionInvalidatedTaskClosureV1(
    input.plan, [input.seedTaskKey],
  )
  const artifactKeys = new Set(input.plan.tasks
    .filter(task => invalidatedTasks.has(task.taskKey))
    .flatMap(task => task.outputArtifactKeys))
  await db.transaction('rw', scopeTransactionTables(db.productBuilds, db.productBuildArtifacts), async () => {
    const build = await db.productBuilds.get(input.buildId)
    if (!build || build.buildNumber !== input.buildNumber || build.controlEpoch !== input.controlEpoch
      || !await assertRecordInScope(input.scope, 'productBuilds', build, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_7a5233be81fcf4fd6ec76f9d", '[product-production-scheduler] carried closure 失效处理时 Build CAS 已过期')
    }
    await db.productBuildArtifacts.where('buildId').equals(input.buildId).and(row => (
      row.controlEpoch === input.controlEpoch && row.status === 'carried-forward'
        && artifactKeys.has(row.artifactKey)
    )).modify({ status: 'invalid', updatedAt: Date.now() })
  })
}

async function carriedTextAdventureAnchorMatchesCurrentBibleV1(input: {
  qualityProfile: ProductProductionBriefV3['qualityProfile']
  anchor: ProductBuildArtifactRecordV1
  visualBible: ProductBuildArtifactRecordV1 | undefined
}): Promise<boolean> {
  if (!input.visualBible || input.anchor.carriedFrom == null) return false
  return textAdventureAnchorDecisionMatchesBibleV1({
    confirmationRequired: input.qualityProfile === 'commercial-candidate',
    anchor: input.anchor,
    visualBible: input.visualBible,
  })
}

/**
 * An accepted artifact is not automatically a carried input. Most accepted
 * rows were produced by a normal task Run in the current epoch and already
 * own an immutable ledger settlement. Governed `human-import` commands (for
 * example an author-locked/replaced image or frozen repair feedback) create
 * the accepted Artifact before the scheduler signs its zero-provider Run;
 * those rows are therefore eligible only while they still have no producer
 * Run. Explicit cross-epoch copies use `carried-forward` instead.
 */
export function productProductionArtifactEligibleForSyntheticCarryV1(input: {
  taskKey: string
  executionMode: ProductProductionPlanTaskV3['executionMode']
  artifactStatus: ProductBuildArtifactRecordV1['status']
  producerRunId: number | null
}): boolean {
  if (input.artifactStatus === 'carried-forward') return true
  return input.executionMode === 'human-import'
    && input.artifactStatus === 'accepted'
    && input.producerRunId == null
}

async function ensureCarriedForwardTaskRuns(input: {
  scope: WorkspaceScope
  qualityProfile: ProductProductionBriefV3['qualityProfile']
  build: { id: number; buildNumber: number; controlEpoch: number; planHash: string }
  root: AgentRunSnapshotV1
  plan: ProductProductionPlanV3
  capabilityBindings: ProductProductionCapabilityBindingV1[]
  onDurableBoundary?: (boundary: ProductProductionSchedulerBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<void> {
  let progressed = true
  while (progressed) {
    progressed = false
    const children = await childSnapshots(input.scope, input.build.id, input.root.run.id)
    const completed = new Map([...children].flatMap(([taskKey, snapshot]) => (
      snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash
        ? [[taskKey, snapshot.projection.terminalReceiptHash] as const] : []
    )))
    const artifacts = (await db.productBuildArtifacts.where('buildId').equals(input.build.id).toArray())
      .filter(row => row.controlEpoch === input.build.controlEpoch
        && (row.status === 'carried-forward' || row.status === 'accepted'))
    for (const task of input.plan.tasks) {
      const carriesExplicitAuthorDecision = task.taskKey === 'source.author-gate'
        || task.taskKey === 'media.anchor-author-gate'
        || task.taskKey === 'content.chat-author-gate' || task.taskKey === 'media.chat-author-gate'
      const carriesFrozenSystemArtifact = input.plan.productType === 'text-open-world'
        && isTextOpenWorldEpochReusableDeterministicTaskV1(task)
      if (task.executionMode === 'deterministic' && task.reuse == null
        && !carriesExplicitAuthorDecision && !carriesFrozenSystemArtifact) continue
      const outputs = artifacts.filter(row => task.outputArtifactKeys.includes(row.artifactKey)
        && productProductionArtifactEligibleForSyntheticCarryV1({
          taskKey: task.taskKey,
          executionMode: task.executionMode,
          artifactStatus: row.status,
          producerRunId: row.producerRunId,
        }))
      if (outputs.length !== task.outputArtifactKeys.length
        || task.dependsOn.some(dependency => !completed.has(dependency))) continue
      if (task.taskKey === 'media.anchor-author-gate'
        && !await carriedTextAdventureAnchorMatchesCurrentBibleV1({
          qualityProfile: input.qualityProfile,
          anchor: outputs[0],
          visualBible: artifacts.find(row => row.artifactKey === 'media.visual-bible'),
        })) {
        await invalidateCarriedTaskClosureV1({
          scope: input.scope,
          buildId: input.build.id,
          buildNumber: input.build.buildNumber,
          controlEpoch: input.build.controlEpoch,
          plan: input.plan,
          seedTaskKey: task.taskKey,
        })
        progressed = true
        break
      }
      const dependencies = task.dependsOn.map(taskKey => ({ taskKey, receiptHash: completed.get(taskKey)! }))
      const candidateHash = await hashProductProductionValueV2(outputs.map(row => ({
        artifactKey: row.artifactKey, contentHash: row.contentHash,
        carriedFrom: row.carriedFrom, parentArtifactHash: row.parentArtifactHash,
      })).sort((left, right) => left.artifactKey.localeCompare(right.artifactKey)))
      const bindings = normalizedBindings(task, input.capabilityBindings)
      const executionIdentityHash = await productProductionTaskExecutionIdentityHashV1(task)
      const inputHash = await hashProductProductionValueV2({
        schema: 'storyforge.product-production-carried-task-input', version: 1,
        planHash: input.build.planHash, taskKey: task.taskKey,
        controlEpoch: input.build.controlEpoch, dependencies, candidateHash,
        executionIdentityHash, capabilityBindings: bindings,
      })
      const existing = children.get(task.taskKey)
      if (existing) {
        if (existing.projection.state !== 'completed') continue
        const receiptHash = existing.projection.terminalReceiptHash!
        const build = await db.productBuilds.get(input.build.id)
        const ledgerTask = build ? parseLedger(build.budgetLedgerJson).tasks[task.taskKey] : null
        const alreadySettled = ledgerTask?.status === 'settled'
          && ledgerTask.runId === existing.run.id
          && ledgerTask.terminalReceiptHash === receiptHash
          && ledgerTask.idempotencyKey === inputHash
        if (!alreadySettled) {
          await settleCarriedTask({
            productType: input.plan.productType,
            scope: input.scope, buildId: input.build.id, controlEpoch: input.build.controlEpoch,
            task, snapshot: existing, inputHash, candidateHash,
          })
          progressed = true
        }
        completed.set(task.taskKey, existing.projection.terminalReceiptHash!)
        continue
      }
      const capabilityBindingHash = bindings.length > 0 ? await hashProductProductionValueV2(bindings) : undefined
      let snapshot: AgentRunSnapshotV1
      try {
        if (input.plan.productType === 'text-open-world') {
          const build = await db.productBuilds.get(input.build.id)
          if (!build) throw new SfProjectCopyError("/source_060f5598b8564b3b6cb7186c", '[product-production-scheduler] carry Build 已不存在')
          await assertTextOpenWorldBuildNewWorkV1({ scope: input.scope, productionId: build.productionId,
            buildId: build.id!, operation: '建立制作 carry Run' })
        }
        snapshot = await createAgentRunV1({
          scope: input.scope, productBuildId: input.build.id,
          contract: await taskContract({
            scope: input.scope, rootRunId: input.root.run.id, build: input.build,
            task, capabilityBindingHash,
          }),
        })
      } catch (error) {
        if (!(error instanceof Error) || !/duplicate_child|已经存在子运行/.test(error.message)) throw error
        progressed = true
        break
      }
      snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: task.taskKey })
      snapshot = await append(input.scope, snapshot, 'step.started', { stepId: task.taskKey, attempt: 1 })
      snapshot = await append(input.scope, snapshot, 'budget.reserved', {
        stepId: task.taskKey, modelCalls: task.budgetReservation.modelCalls,
        toolCalls: task.budgetReservation.mediaCalls,
        tokens: task.budgetReservation.inputTokens + task.budgetReservation.outputTokens,
      })
      snapshot = await append(input.scope, snapshot, 'budget.settled', {
        stepId: task.taskKey, modelCalls: 0, toolCalls: 0, tokens: 0,
      })
      snapshot = await append(input.scope, snapshot, 'step.succeeded', {
        stepId: task.taskKey, attempt: 1, outputHash: candidateHash,
      })
      snapshot = await append(input.scope, snapshot, 'verification.started', {
        verifierSetVersion: 'product-production-carried-task-v1',
      })
      const receiptInput = {
        taskKey: task.taskKey, inputHash, candidateHash, dependencies,
        passedGateIds: task.acceptanceGateIds, controlEpoch: input.build.controlEpoch,
      }
      const receiptHash = input.plan.productType === 'text-open-world'
        ? await hashProductProductionCarriedReceiptV1(receiptInput)
        : await hashProductProductionValueV2({
            schema: 'storyforge.product-production-carried-task-receipt', version: 1,
            ...receiptInput, executionIdentityHash,
          })
      snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash })
      await settleCarriedTask({
        productType: input.plan.productType,
        scope: input.scope, buildId: input.build.id, controlEpoch: input.build.controlEpoch,
        task, snapshot, inputHash, candidateHash,
      })
      await input.onDurableBoundary?.('artifact.accepted', snapshot)
      progressed = true
    }
  }
}

async function acceptedInputs(buildId: number, controlEpoch: number, keys: string[]) {
  if (keys.length === 0) return []
  const wanted = new Set(keys)
  const rows = (await db.productBuildArtifacts.where('buildId').equals(buildId).toArray())
    .filter(row => wanted.has(row.artifactKey) && row.controlEpoch === controlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward'))
  if (rows.length !== wanted.size || new Set(rows.map(row => row.artifactKey)).size !== wanted.size) {
    throw new SfProjectCopyError("/source_3272cfb6558be136485b89ac", '[product-production-scheduler] task 输入 Artifact 缺失、重复或 epoch 过期')
  }
  return rows.sort((a, b) => a.artifactKey.localeCompare(b.artifactKey))
}

function validateExecutionResult(
  task: ProductProductionPlanTaskV3,
  result: ProductProductionTaskExecutionResultV1,
  budget = task.budgetReservation,
): void {
  if (!result || !Array.isArray(result.artifacts) || !Array.isArray(result.passedGateIds)) {
    throw new SfProjectCopyError("/source_340a50320cefc0a420e071d0", '[product-production-scheduler] executor 返回合同无效')
  }
  const expected = [...task.outputArtifactKeys].sort()
  const actual = result.artifacts.map(row => row.artifactKey).sort()
  if (expected.length !== actual.length || expected.some((key, index) => key !== actual[index])
    || new Set(result.passedGateIds).size !== result.passedGateIds.length
    || task.acceptanceGateIds.some(gate => !result.passedGateIds.includes(gate))) {
    throw ((sfErrorP013) => new SfProjectCopyError("/source_4aa559376fe8e65931e24a8e", `[product-production-scheduler] ${sfErrorP013} 输出或 acceptance gates 不完整`, {p0: sfErrorP013}))(`${(task.taskKey)}`)
  }
  boundedUsage(result.usage, budget)
}

function parseResumeCandidate(
  value: unknown, task: ProductProductionPlanTaskV3, epoch: number, budget = task.budgetReservation,
): ResumeCandidateV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_03185578e2d9572471cc34f4", '[product-production-scheduler] checkpoint candidate 缺失')
  const candidate = value as ResumeCandidateV1
  if (candidate.schema !== 'storyforge.product-production-task-candidate' || candidate.version !== 1
    || candidate.taskKey !== task.taskKey || candidate.controlEpoch !== epoch
    || !isSha256Hash(candidate.inputHash) || !isSha256Hash(candidate.candidateHash)) {
    throw new SfProjectCopyError("/source_18d1934efdc8610dfb8ec3a6", '[product-production-scheduler] checkpoint candidate 无效或过期')
  }
  validateExecutionResult(task, candidate.result, budget)
  return candidate
}

function recordLedgerEntryV2(
  ledger: SchedulerLedgerV2,
  controlEpoch: number,
  taskKey: string,
  entry: LedgerTaskV1,
  unknownUsageHold: ProductProductionTaskUsageV1 | null = null,
  updateTaskProjection = true,
): void {
  if (entry.status === 'claimed') {
    if (updateTaskProjection) ledger.tasks[taskKey] = entry
    return
  }
  const identity = `${controlEpoch}:${entry.runId}:${entry.attempt}`
  const existing = ledger.attempts.find(attempt => (
    `${attempt.controlEpoch}:${attempt.runId}:${attempt.attempt}` === identity
  ))
  const attempt: LedgerAttemptV2 = {
    controlEpoch,
    taskKey,
    runId: entry.runId,
    attempt: entry.attempt,
    idempotencyKey: entry.idempotencyKey,
    outcome: entry.status,
    usage: entry.usage == null
      ? (unknownUsageHold == null ? null : structuredClone(unknownUsageHold))
      : structuredClone(entry.usage),
    usageKnown: entry.usage != null,
    errorCode: entry.errorCode,
  }
  if (existing) {
    const sameFailedAttempt = entry.status === 'failed' && existing.outcome === 'failed'
      && existing.taskKey === taskKey && existing.idempotencyKey === entry.idempotencyKey
    // Stopping an in-flight Run conservatively freezes its original hold.
    // A received result may resolve only that same unknown attempt; it cannot
    // replace known charges, author dispositions or another epoch's task.
    const lateLocalMeasurement = existing.errorCode === 'task-stopped-before-dispatch' && existing.usage != null
      && canonicalProductProductionJsonV2(existing.usage) === canonicalProductProductionJsonV2(zeroUsage())
      && entry.usage?.modelCalls === 0 && entry.usage.mediaCalls === 0 && entry.usage.costUsd === 0
      && entry.usage.inputTokens === 0 && entry.usage.outputTokens === 0
    if (!existing.resolution && (!existing.usageKnown || lateLocalMeasurement) && entry.usage != null && sameFailedAttempt) {
      existing.usage = structuredClone(entry.usage)
      existing.usageKnown = true
      if (updateTaskProjection) ledger.tasks[taskKey] = { ...entry, errorCode: existing.errorCode }
      return
    }
    // A later callback without measured usage cannot weaken an existing hold
    // or charge. The same exact measurement is also an idempotent replay.
    if (sameFailedAttempt && (entry.usage == null || existing.usageKnown
      && canonicalProductProductionJsonV2(entry.usage) === canonicalProductProductionJsonV2(existing.usage))) return
    if (canonicalProductProductionJsonV2(existing) !== canonicalProductProductionJsonV2(attempt)) {
      const mismatch = existing.idempotencyKey !== attempt.idempotencyKey ? 'idempotency-key-mismatch' : 'receipt-mismatch'
      throw new SfProjectCopyError('/source_33e6dae6246d97bc09eb0d02',
        `[product-production-scheduler] budget ledger attempt 不可覆写:${identity}:` +
        `${existing.taskKey}/${existing.outcome}->${attempt.taskKey}/${attempt.outcome}:${mismatch}`,
        { p0: identity, p1: existing.taskKey, p2: existing.outcome, p3: attempt.taskKey, p4: attempt.outcome, p5: mismatch },
      )
    }
    if (updateTaskProjection) ledger.tasks[taskKey] = entry
    return
  }
  ledger.attempts.push(attempt)
  if (updateTaskProjection) ledger.tasks[taskKey] = entry
}

async function settleLedger(input: {
  buildId: number
  controlEpoch: number
  taskKey: string
  entry: LedgerTaskV1
  unknownUsageHold?: ProductProductionTaskUsageV1 | null
  requireOriginalAttempt?: boolean
}): Promise<void> {
  await db.transaction('rw', db.productBuilds, async () => {
    const build = await db.productBuilds.get(input.buildId)
    if (!build || build.controlEpoch < input.controlEpoch) throw new SfProjectCopyError("/source_12ae2c1acb128e39749a44fe", '[product-production-scheduler] ledger epoch 已过期')
    const ledger = parseLedger(build.budgetLedgerJson)
    const historical = build.controlEpoch !== input.controlEpoch
    const originalClaim = ledger.tasks[input.taskKey]
    const retainsOriginalClaim = originalClaim?.status === 'claimed' && originalClaim.runId === input.entry.runId
      && originalClaim.attempt === input.entry.attempt && originalClaim.idempotencyKey === input.entry.idempotencyKey
      && (!historical || parsedObject(build.planJson).controlEpoch === input.controlEpoch)
    const originalAttempt = ledger.attempts.find(attempt => (
      attempt.controlEpoch === input.controlEpoch && attempt.taskKey === input.taskKey
      && attempt.runId === input.entry.runId && attempt.attempt === input.entry.attempt
      && attempt.idempotencyKey === input.entry.idempotencyKey
    ))
    if (historical && (input.entry.status !== 'failed' || !retainsOriginalClaim && !originalAttempt)) {
      throw new SfProjectCopyError("/source_322697f9e4b909f9a5efb349", '[product-production-scheduler] historical ledger 缺少原 attempt 封账')
    }
    if (input.requireOriginalAttempt && !retainsOriginalClaim && !originalAttempt) {
      throw new SfProjectCopyError("/source_d5324e5694bd6500aa88d8f1", '[product-production-scheduler] late ledger 缺少匹配的原 attempt')
    }
    if (input.entry.status === 'failed' && build.rootTerminalReceiptHash
      && ['preview-ready', 'release-ready', 'released', 'archived'].includes(build.status)) {
      // A terminal receipt already binds the original charge or conservative
      // hold. A late callback cannot mutate those published receipt bytes.
      if (!originalAttempt) throw new SfProjectCopyError("/source_8af57f92953c71b57ea15bf4", '[product-production-scheduler] sealed ledger 缺少原 attempt 封账')
      return
    }
    const laterClaim = input.entry.status === 'failed' && originalClaim != null
      && (originalClaim.runId !== input.entry.runId || originalClaim.attempt > input.entry.attempt)
    recordLedgerEntryV2(
      ledger, input.controlEpoch, input.taskKey, input.entry, input.unknownUsageHold ?? null, !historical && !laterClaim,
    )
    const budgetLedgerJson = canonicalProductProductionJsonV2(ledger)
    if (budgetLedgerJson !== build.budgetLedgerJson) {
      await db.productBuilds.update(build.id!, { budgetLedgerJson, updatedAt: Date.now() })
    }
  })
}

const OBSERVED_TASK_USAGE_SCHEMA = 'storyforge.product-production-observed-task-usage'

async function readObservedTaskUsageV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  taskKey: string
  attempt: number
  controlEpoch: number
  idempotencyKey: string
}): Promise<ProductProductionTaskUsageV1 | null> {
  for (const event of [...input.snapshot.events].reverse()) {
    if (event.type !== 'evidence.artifact.recorded' || event.payload.artifactKind !== 'tool-result'
      || event.payload.stepId !== input.taskKey || event.payload.attempt !== input.attempt) continue
    const evidence = parsedObject(await readAgentRunArtifactExactV1({
      projectId: input.scope.projectId, artifactKind: 'tool-result', contentHash: event.payload.contentHash,
    }))
    if (evidence.schema !== OBSERVED_TASK_USAGE_SCHEMA) continue
    exactLedgerKeys(evidence, ['schema', 'version', 'taskKey', 'attempt', 'controlEpoch', 'idempotencyKey', 'usage'], 'observed-task-usage')
    if (evidence.version !== 1 || evidence.taskKey !== input.taskKey || evidence.attempt !== input.attempt
      || evidence.controlEpoch !== input.controlEpoch || evidence.idempotencyKey !== input.idempotencyKey) {
      throw new SfProjectCopyError("/source_e6f85e605da1189888378d2b", '[product-production-scheduler] observed usage 与原 attempt 不一致')
    }
    return parseLedgerUsage(evidence.usage, 'observed-task-usage')
  }
  return null
}

/** Close started claims against the exact outgoing Plan/Run before clearing
 * their task projection. A verified measured response wins over a hold;
 * dispatch without measurement keeps the original conservative reservation. */
async function prepareStoppedClaimAccountingV1(scope: WorkspaceScope, build: ProductBuildRecordV1) {
  const ledger = parseLedger(build.budgetLedgerJson)
  const claims = Object.entries(ledger.tasks).filter(([, entry]) => entry.status === 'claimed')
  const witnesses: AgentRunSnapshotV1['run'][] = []
  if (claims.length === 0) return { ledger, witnesses }
  const plan = parseProductProductionPlanV3(build.planJson)
  if (await hashProductProductionValueV2(plan) !== build.planHash) {
    throw new SfProjectCopyError("/source_009ac56f3faff9230258acb4", '[product-production-scheduler] 停止任务的原 Plan 预算 hash 不一致')
  }
  for (const [taskKey, entry] of claims) {
    if (ledger.attempts.some(row => row.controlEpoch === plan.controlEpoch && row.taskKey === taskKey
      && row.runId === entry.runId && row.attempt === entry.attempt && row.idempotencyKey === entry.idempotencyKey)) continue
    const task = plan.tasks.find(value => value.taskKey === taskKey)
    const snapshot = await readAgentRunV1(scope, entry.runId)
    const boundary = snapshot.contract.scope.productProduction
    if (!task || !boundary || boundary.taskKey !== taskKey || boundary.productBuildId !== build.id
      || boundary.buildNumber !== build.buildNumber || boundary.planHash !== build.planHash
      || boundary.controlEpoch !== plan.controlEpoch || snapshot.run.productBuildId !== build.id
      || snapshot.run.parentRunId !== ledger.rootRunId) {
      throw new SfProjectCopyError("/source_7e5d83fe9660c72e8eb5e919", '[product-production-scheduler] 停止任务的 claim 与原 Run/Plan 不一致')
    }
    witnesses.push(snapshot.run)
    const attempt = snapshot.projection.steps[taskKey]?.attempt ?? 0
    if (entry.attempt !== 0 && entry.attempt !== attempt) {
      throw new SfProjectCopyError("/source_424f1f4a625e1a840cddf5c9", '[product-production-scheduler] 停止任务的 claim attempt 不一致')
    }
    if (attempt === 0) continue
    const start = snapshot.events.find(event => event.type === 'step.started'
      && event.payload.stepId === taskKey && event.payload.attempt === attempt)
    if (!start) throw new SfProjectCopyError("/source_5b296630ca1c7f8dabce1d0e", '[product-production-scheduler] 停止任务缺少原 attempt 开始证据')
    const dispatched = costBearing(task) && snapshot.events.some(event => event.sequence > start.sequence
      && (event.type === 'model.requested' || event.type === 'tool.called' && event.payload.toolName === 'game-media-provider'))
    const measured = observedTaskClaimUsageV1(entry) ?? await readObservedTaskUsageV1({ scope, snapshot, taskKey, attempt,
      controlEpoch: plan.controlEpoch, idempotencyKey: entry.idempotencyKey })
    const checkpoint = measured == null ? await readLatestVerifiedAgentRunCheckpointV1(scope, entry.runId) : null
    const payload = checkpoint?.resumePayload as Partial<ResumeCandidateV1> | undefined
    const retained = payload?.schema !== 'storyforge.product-production-task-candidate' ? null
      : parseResumeCandidate(payload, task, plan.controlEpoch)
    const observed = measured ?? (retained?.attempt === attempt && retained.inputHash === entry.idempotencyKey
      ? retained.result.usage : null)
    const usage = observed ?? (dispatched ? null : zeroUsage())
    recordLedgerEntryV2(ledger, plan.controlEpoch, taskKey, {
      ...entry, attempt, status: 'failed', usage, errorCode: observed != null
        ? 'task-stopped-before-admission' : dispatched ? 'provider-result-unknown' : 'task-stopped-before-dispatch',
    }, usage == null ? reservationUsage(remainingTaskAttemptBudgetV1({
      task, ledger, controlEpoch: plan.controlEpoch,
    })) : null)
  }
  return { ledger, witnesses }
}

async function stoppedClaimWitnessesCurrentV1(witnesses: AgentRunSnapshotV1['run'][]): Promise<boolean> {
  for (const expected of witnesses) {
    const current = await db.agentRuns.get(expected.id!)
    if (current?.lastSequence !== expected.lastSequence || current.contractHash !== expected.contractHash
      || current.productBuildId !== expected.productBuildId) return false
  }
  return true
}

async function acceptCandidate(input: {
  scope: WorkspaceScope
  buildId: number
  controlEpoch: number
  task: ProductProductionPlanTaskV3
  snapshot: AgentRunSnapshotV1
  candidate: ResumeCandidateV1
}): Promise<void> {
  const receiptHash = input.snapshot.projection.terminalReceiptHash
  if (!receiptHash) throw new SfProjectCopyError("/source_6e4f594690a9b1f4c850dc05", '[product-production-scheduler] task Run 尚无 terminal receipt')
  if (input.task.taskKey === 'p0.source-lock') {
    const pinArtifact = input.candidate.result.artifacts.find(artifact => (
      artifact.artifactKey === 'text-open-world.source-pin'
        && artifact.kind === 'text-open-world.source-pin'
    ))
    if (!pinArtifact) {
      throw new SfProjectCopyError("/source_69ab7bdd0f0c74907efc53a1", '[product-production-scheduler] P0 candidate 缺少 SourcePin closure marker')
    }
    const unitArtifacts = input.candidate.result.artifacts.filter(artifact => (
      artifact.kind === 'text-open-world.source-pin-unit'
    ))
    const bundle: TextOpenWorldSourcePinBundleV1 = {
      pin: pinArtifact.payload as TextOpenWorldSourcePinBundleV1['pin'],
      units: unitArtifacts.map(artifact => ({
        payload: artifact.payload as TextOpenWorldSourcePinBundleV1['units'][number]['payload'],
        artifactContentHash: artifact.contentHash ?? '',
      })),
    }
    await settleLedger({
      buildId: input.buildId,
      controlEpoch: input.controlEpoch,
      taskKey: input.task.taskKey,
      entry: {
        runId: input.snapshot.run.id,
        attempt: input.candidate.attempt,
        status: 'settled',
        idempotencyKey: input.candidate.inputHash,
        candidateHash: input.candidate.candidateHash,
        terminalReceiptHash: receiptHash,
        passedGateIds: input.candidate.result.passedGateIds,
        usage: input.candidate.result.usage,
        errorCode: null,
      },
    })
    await acceptTextOpenWorldSourcePinBundleArtifactsV1({
      scope: input.scope,
      buildId: input.buildId,
      controlEpoch: input.controlEpoch,
      bundle,
      producer: {
        runId: input.snapshot.run.id,
        receiptHash,
        inputHash: input.candidate.inputHash,
      },
    })
    return
  }
  for (const artifact of input.candidate.result.artifacts) {
    await acceptProductBuildArtifact({
      scope: input.scope, buildId: input.buildId, controlEpoch: input.controlEpoch,
      artifactKey: artifact.artifactKey, requirementKey: artifact.requirementKey,
      kind: artifact.kind, mediaKind: artifact.mediaKind, payload: artifact.payload,
      metadata: artifact.metadata, quality: artifact.quality, rights: artifact.rights,
      contentHash: artifact.contentHash, blobObjectId: artifact.blobObjectId,
      mimeType: artifact.mimeType, byteSize: artifact.byteSize,
      producerRunId: input.snapshot.run.id, producerReceiptHash: receiptHash,
      inputHash: input.candidate.inputHash,
    })
  }
  await settleLedger({
    buildId: input.buildId, controlEpoch: input.controlEpoch, taskKey: input.task.taskKey,
    entry: {
      runId: input.snapshot.run.id, attempt: input.candidate.attempt, status: 'settled',
      idempotencyKey: input.candidate.inputHash, candidateHash: input.candidate.candidateHash,
      terminalReceiptHash: receiptHash, passedGateIds: input.candidate.result.passedGateIds,
      usage: input.candidate.result.usage, errorCode: null,
    },
  })
}

async function finishCandidateRun(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  task: ProductProductionPlanTaskV3
  candidate: ResumeCandidateV1
}): Promise<AgentRunSnapshotV1> {
  let snapshot = input.snapshot
  if (snapshot.projection.state === 'completed') return snapshot
  snapshot = await append(input.scope, snapshot, 'budget.settled', {
    stepId: input.task.taskKey,
    modelCalls: input.candidate.result.usage.modelCalls,
    toolCalls: input.candidate.result.usage.mediaCalls,
    tokens: input.candidate.result.usage.inputTokens + input.candidate.result.usage.outputTokens,
  })
  snapshot = await append(input.scope, snapshot, 'step.succeeded', {
    stepId: input.task.taskKey, attempt: input.candidate.attempt,
    outputHash: input.candidate.candidateHash,
  })
  snapshot = await append(input.scope, snapshot, 'verification.started', { verifierSetVersion: 'product-production-task-v1' })
  const receiptHash = await hashProductProductionValueV2({
    schema: 'storyforge.product-production-task-receipt', version: 1,
    taskKey: input.task.taskKey, attempt: input.candidate.attempt,
    inputHash: input.candidate.inputHash, candidateHash: input.candidate.candidateHash,
    passedGateIds: input.candidate.result.passedGateIds,
    usage: input.candidate.result.usage,
    controlEpoch: input.candidate.controlEpoch,
  })
  return append(input.scope, snapshot, 'verification.accepted', { receiptHash })
}

async function recoverCompletedOrCheckpointed(input: {
  scope: WorkspaceScope
  buildId: number
  controlEpoch: number
  task: ProductProductionPlanTaskV3
  snapshot: AgentRunSnapshotV1
}): Promise<boolean> {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.snapshot.run.id)
  if (!checkpoint?.resumePayload) return false
  const budget = await readTextOpenWorldCreatorMediaTaskBudgetV1(input)
  const candidate = parseResumeCandidate(checkpoint.resumePayload, input.task, input.controlEpoch, budget)
  let snapshot = input.snapshot
  if (snapshot.projection.state !== 'completed') {
    const step = snapshot.projection.steps[input.task.taskKey]
    if (!step || step.candidateHash !== candidate.candidateHash || step.status !== 'running') return false
    snapshot = await finishCandidateRun({ scope: input.scope, snapshot, task: input.task, candidate })
  }
  await acceptCandidate({ ...input, snapshot, candidate })
  return true
}

async function runClaimedTaskCore(input: {
  instructionLocale?: import('../../i18n/catalog').LangCode
  saltRidgeInstall?: SaltRidgeInstallPermit
  scope: WorkspaceScope
  productionId: number
  build: { id: number; buildNumber: number; controlEpoch: number; planHash: string; failureJson: string }
  task: ProductProductionPlanTaskV3
  snapshot: AgentRunSnapshotV1
  executor: ProductProductionTaskExecutorV1
  repairAuthority: TextOpenWorldCreatorRepairExecutionAuthorityV1 | null
  mediaAuthority: TextOpenWorldCreatorMediaExecutionAuthorityV1 | null
  capabilityBindings: ProductProductionCapabilityBindingV1[]
  signal: AbortSignal
  onDurableBoundary?: (boundary: ProductProductionSchedulerBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<void> {
  let snapshot = input.snapshot
  const sourceProduction = await db.productProductions.get(input.productionId)
  if (sourceProduction?.productType === 'text-open-world') await assertTextOpenWorldBuildNewWorkV1({
    scope: input.scope, productionId: input.productionId, buildId: input.build.id, operation: '开始制作 attempt',
  })
  if (input.instructionLocale !== undefined) await prepareProjectCopyLocale(input.instructionLocale)
  const previous = snapshot.projection.steps[input.task.taskKey]
  const attempt = previous?.status === 'failed' ? previous.attempt + 1 : 1
  if (!previous) snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: input.task.taskKey })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: input.task.taskKey, attempt })
  // Keep the optional author recovery service outside the scheduler's static cycle.
  const originalAuthorSource = await (await import('./original-response-author-source')).readProductProductionOriginalAuthorSourceForExecutionV1({
    scope: input.scope, productionId: input.productionId, build: input.build, taskKey: input.task.taskKey,
  })
  if (originalAuthorSource) {
    for (const content of [originalAuthorSource.evidenceJson, originalAuthorSource.authorDraftJson]) {
      snapshot = (await recordAgentRunArtifactV1({ scope: input.scope, runId: snapshot.run.id,
        stepId: input.task.taskKey, attempt, artifactKind: 'source-snapshot', content,
        expectedLastSequence: snapshot.projection.lastSequence })).snapshot
    }
  }
  const attemptStartedSequence = snapshot.projection.lastSequence
  // A missing retained visual output is a recovery failure, never permission
  // to generate a replacement design or spend on replacement images.
  if (isTextRevisionRetainedVisualTaskV1(input.task) && input.task.reuse?.reason.startsWith('文字修订：')) {
    throw new SfProjectCopyError("/source_3a5df38cd85936956c074ea2", '[text-content-revision] 已授权保留的视觉合同缺失；请恢复原合同，不能隐式重新生成')
  }
  const artifacts = await acceptedInputs(input.build.id, input.build.controlEpoch, input.task.inputArtifactKeys)
  const authorizedRepair = input.repairAuthority == null
    ? null
    : await resolveTextOpenWorldCreatorRepairTaskResultV1({
        authority: input.repairAuthority,
        taskKey: input.task.taskKey,
        inputArtifacts: artifacts,
      })
  const authorizedMediaImport = input.mediaAuthority == null
    ? null
    : await resolveTextOpenWorldCreatorImportedMediaTaskResultV1({
        authority: input.mediaAuthority,
        taskKey: input.task.taskKey,
      })
  const authorizedDirectResult = authorizedRepair ?? authorizedMediaImport
  const authorRevisionAuthority = await validateTextContentRevisionAuthorityV1(input.scope, input.build, input.task)
  const frozenAuthorRevision = authorRevisionAuthority?.revision
  const repair = parsedObject(input.build.failureJson)
  const resolution = parsedObject(JSON.stringify(repair.resolution ?? {}))
  let authorDraftJson = frozenAuthorRevision?.authorDraftJson
  if (repair.blockerKey === input.task.taskKey && resolution.action === 'author-edit') {
    const { production } = await currentProductionBuild(input.scope, input.productionId)
    if (!resolveProductProductionTaskRecoveryPolicyV1({
      productType: production.productType, task: input.task,
    }).authorDraftAllowed) {
      throw new SfProjectCopyError("/source_4e411ea65c131c3f114b2107", '[product-production-scheduler] 当前任务不支持作者修订')
    }
    const verified = await validateProductProductionRecoveryDirectiveV1({
      scope: input.scope, productProductionId: input.productionId, productBuildId: input.build.id,
      productProductionTaskKey: input.task.taskKey, expectedState: 'resolved',
    })
    if (typeof verified.resolution?.authorDraftJson !== 'string'
      || !verified.resolution.authorDraftJson.trim()) {
      throw new SfProjectCopyError("/source_be9cb2f553dce1d1b3466d51", '[product-production-scheduler] 作者修订缺少完整 JSON 草稿')
    }
    authorDraftJson = verified.resolution.authorDraftJson
  }
  const openAuthorDraft = isTtrpgOpenProductionTaskV3(input.task) && typeof authorDraftJson === 'string' && authorDraftJson.trim().length > 0
  if (openAuthorDraft) {
    // Only an exact durable author command can replace this attempt's provider
    // reservation. Historical usage and other in-flight claims remain charged.
    await (await import('../ttrpg/open-author-draft-budget')).assertTtrpgOpenAuthorDraftBudgetAuthorityV1({
      scope: input.scope, productionId: input.productionId, buildId: input.build.id, controlEpoch: input.build.controlEpoch,
      taskKey: input.task.taskKey, failureJson: input.build.failureJson })
  }
  const attemptBudgetReservation = authorizedDirectResult == null && authorDraftJson == null
      ? remainingTaskAttemptBudgetV1({
        task: input.task,
        ledger: parseLedger((await db.productBuilds.get(input.build.id))!.budgetLedgerJson),
        controlEpoch: input.build.controlEpoch,
      })
    : {
        modelCalls: 0,
        inputTokens: 0,
        outputTokens: 0,
        mediaCalls: 0,
        maximumCostUsd: 0,
        durationMs: input.task.budgetReservation.durationMs,
        storageBytes: authorizedMediaImport?.authorizedStorageBytes ?? input.task.budgetReservation.storageBytes,
      }
  const bindings = normalizedBindings(input.task, input.capabilityBindings)
  const localProceduralMedia = isLocalProceduralMediaTaskV1(
    input.task,
    bindings,
    input.mediaAuthority?.authorization.plan.mode === 'author-import'
      ? input.mediaAuthority.authorization.plan.capability.adapterId
      : null,
  )
  const authorResolution = authorResolutionEvidence(input.build.failureJson, input.task.taskKey)
    ?? (frozenAuthorRevision ? { commandId: frozenAuthorRevision.commandId, blockerKey: input.task.taskKey,
      resolution: { action: 'author-edit' as const, note: frozenAuthorRevision.note }, resolvedAt: authorRevisionAuthority!.authorizedAt } : null)
  if (originalAuthorSource) {
    if (!authorResolution || authorResolution.resolution.action !== 'author-edit') throw new SfProjectCopyError("/source_128613904829ee470f40e65c", '[original-response-author-source] 缺少明确作者修订')
    authorResolution.originalResponseSource = { sourceHash: originalAuthorSource.sourceHash,
      rawResponseHash: originalAuthorSource.source.captured.rawResponseHash, captureReceiptHash: originalAuthorSource.source.captured.receiptHash }
  }
  const dependencyRuns = await Promise.all(input.task.dependsOn.map(async taskKey => {
    const row = await db.agentRuns.where('[parentRunId+parentRelation]')
      .equals([snapshot.run.parentRunId!, `task:${taskKey}`]).first()
    if (!row?.terminalReceiptHash) throw ((sfErrorP012) => new SfProjectCopyError("/source_347882a449022358dd14f4fb", `[product-production-scheduler] dependency receipt 缺失:${sfErrorP012}`, {p0: sfErrorP012}))(`${(taskKey)}`)
    return { taskKey, receiptHash: row.terminalReceiptHash }
  }))
  const [executionIdentityHash, frozenExecutionIdentityHash] = await Promise.all([
    productProductionTaskExecutionIdentityHashV1(input.task),
    frozenProductProductionTaskExecutionIdentityHashV1(input.task, snapshot),
  ])
  if (executionIdentityHash !== frozenExecutionIdentityHash) {
    throw ((sfErrorP011) => new SfProjectCopyError("/source_950ad7f31b0ff00ab8437ba6", `[product-production-scheduler] Run Skill execution binding 已过期:${sfErrorP011}`, {p0: sfErrorP011}))(`${(input.task.taskKey)}`)
  }
  const structuralInput = {
    planHash: input.build.planHash, taskKey: input.task.taskKey, controlEpoch: input.build.controlEpoch,
    dependencies: dependencyRuns, artifacts: artifacts.map(row => ({ artifactKey: row.artifactKey, contentHash: row.contentHash })),
    executionIdentityHash,
    capabilityBindings: bindings,
    authorResolution,
  }
  const normalSourceKeys = taskContextSourceKeys(
    input.task,
    input.task.skillId?.startsWith('text-open-world.') === true,
  )
  const requiredNormalSourceKeys = new Set(taskRequiredContextSourceKeys(input.task))
  const contractSourceKeys = taskContractContextSourceKeys(input.task)
  const openV3 = isTtrpgOpenProductionTaskV3(input.task)
  const openSystem = isTtrpgOpenProductionTaskV3(input.task)
    ? ttrpgOpenProductionSystemPromptV3(input.task.taskKey, input.instructionLocale)
    : isTtrpgOpenProductionTaskV2(input.task) ? ttrpgOpenProductionSystemPromptV2(input.task.taskKey, input.instructionLocale) : null
  const openSystemTokens = openSystem ? openV3 ? estimateTtrpgOpenProductionTextV3(openSystem) : estimateTokens(openSystem) : 0
  const openMaximumOutputTokens = openSystem ? Math.min(input.task.budgetReservation.outputTokens,
    requireFixedBudgetValueV1(getAgentSkillV1(input.task.skillId!).maxOutputTokens), attemptBudgetReservation.outputTokens) : null
  // This generation owns one task-lifetime budget. Previous paid attempts do
  // not grant another full input envelope. Human revisions remain zero-call.
  const openPaidAttempt = openSystem !== null && authorizedDirectResult == null
    && frozenAuthorRevision == null && authorResolution?.resolution.action !== 'author-edit'
  const totalInputBudget = openPaidAttempt
    ? Math.min(input.task.budgetReservation.inputTokens, attemptBudgetReservation.inputTokens)
    : Math.max(1, input.task.budgetReservation.inputTokens)
  const contextInputBudget = totalInputBudget - openSystemTokens - (openV3 ? TTRPG_OPEN_WIRE_OVERHEAD_RESERVE_V3 : 0)
  const separateRepairFeedback = input.task.skillId?.startsWith('text-open-world.') === true
    && authorResolution != null
    && ['retry', 'change-capability'].includes(authorResolution.resolution.action)
    && resolveProductProductionTaskRecoveryPolicyV1({ productType: 'text-open-world', task: input.task })
      .repairFeedbackContextAllowed
  const worldGatewayUsed = productProductionTaskUsesWorldGatewayV1(input.task)
  const executorOwnsWorldGateway = productProductionTaskOwnsWorldGatewayV1(input.task)
  const worldGatewayRequired = worldGatewayUsed && !executorOwnsWorldGateway
  const requiresExactContext = worldGatewayUsed || input.task.executionMode === 'model'
    || normalSourceKeys.includes('product-production.avg-task-inputs') || normalSourceKeys.includes('product-production.avg-visual-planning-inputs')
    || normalSourceKeys.includes('product-production.avg-sound-planning-inputs')
    || (input.task.executionMode === 'media-provider' && input.task.skillId === 'product-production.media-request.v1'
      && input.task.inputArtifactKeys.includes('ttrpg.open.situation-layer'))
  // The gateway below receives the declared budget minus the context actually
  // assembled here. A fixed percentage cap would reject a valid, exact Brief
  // and artifact set before the remaining world budget can even be measured.
  const normalInputBudget = Math.max(1, contextInputBudget)
  let normalAssembled: AssembleContextResult
  let repairAssembled: AssembleContextResult | null = null
  try {
    if (openSystem && contextInputBudget < 1) throw new ProductProductionContextBudgetErrorV1(
      ((sfContextP0,sfContextP1) => new SfProjectCopyText("/source_203ed315fcaffc9c68c1b6ee", `[ttrpg-open-production] 完整格式说明已超过原任务剩余输入预算（system=${sfContextP0}, budget=${sfContextP1}）；未调用模型`, {p0:sfContextP0,p1:sfContextP1}))(sfCopyParameter(openSystemTokens),sfCopyParameter(totalInputBudget)),
    )
    if (openPaidAttempt && (openMaximumOutputTokens! < 1 || attemptBudgetReservation.modelCalls < 1)) {
      throw new ProductProductionContextBudgetErrorV1(new SfProjectCopyText("/source_793e556091114723ba7f64ea", '[ttrpg-open-production] 原任务剩余调用/输出预算不足；未调用模型'))
    }
    // assembleContext([]) intentionally means all sources. A new zero-model
    // kernel task declares no model context, so never call that default path.
    normalAssembled = isTtrpgOpenEmptyMediaTaskV3(input.task) ? {
      text: '', segments: [], included: [], omitted: [], trimmed: [], sourceEvidence: [], sourceSnapshots: [],
      totalInputTokens: 0, inputBudget: 1, overBudgetBeforeTrim: false, overBudgetAfterTrim: false,
    } : await assembleContext({
      projectId: input.scope.projectId, scope: input.scope, sourceKeys: normalSourceKeys,
      locale: input.instructionLocale ?? 'zh-CN',
      productProductionId: input.productionId, productBuildId: input.build.id,
      productArtifactKeys: input.task.inputArtifactKeys,
      productProductionTaskKey: input.task.taskKey,
      // The frozen Plan is the formal per-task contract. Passing it merely as
      // a maximum would silently clamp provider-agnostic durable Runs to the
      // generic 48k fallback even when an authorized long-context task (for
      // example visual direction) owns a larger exact source packet.
      inputBudgetTokens: normalInputBudget,
    ...(requiresExactContext ? { sourceTransformer: preserveProductProductionContextV1 } : {}),
    })
    if (requiresExactContext && (normalAssembled.overBudgetAfterTrim || !normalAssembled.sourceEvidence || normalAssembled.sourceEvidence.some(source => (
      (requiredNormalSourceKeys.has(source.key) || source.originalTokens > 0)
        && (source.status !== 'included' || source.delivery !== 'full')
    )))) {
      const incompleteSources = normalAssembled.sourceEvidence
        ?.filter(source => (
          (requiredNormalSourceKeys.has(source.key) || source.originalTokens > 0)
            && (source.status !== 'included' || source.delivery !== 'full')
        ))
        .map(source => source.key)
        .join(',') || 'unknown'
      throw new ProductProductionContextBudgetErrorV1(
        ((sfContextP0,sfContextP1,sfContextP2) => new SfProjectCopyText("/source_aa15a4f45227d50d0dc6a6f0", `[product-production-context] 制作合同或依赖产物未完整进入任务预算`
        + `（required=${sfContextP0}, budget=${sfContextP1}, sources=${sfContextP2}）`
        + '；未调用模型，请缩小制作范围。', {p0:sfContextP0,p1:sfContextP1,p2:sfContextP2}))(sfCopyParameter(normalAssembled.totalInputTokens),sfCopyParameter(normalAssembled.inputBudget),sfCopyParameter(incompleteSources)),
      )
    }
    if (separateRepairFeedback) {
      // Keep the governed stage JSON byte-for-byte intact. Repair evidence
      // uses only the remaining budget and is delivered as untrusted data.
      const repairBudget = totalInputBudget - normalAssembled.totalInputTokens
      if (repairBudget < 1) {
        throw new ProductProductionContextBudgetErrorV1(new SfProjectCopyText("/source_6988c14542bde92764166ac1", '[product-production-context] 权威任务上下文已用完Plan预算，无法交付修复证据；未调用模型。'))
      }
      repairAssembled = await assembleContext({
        projectId: input.scope.projectId, scope: input.scope,
        locale: input.instructionLocale ?? 'zh-CN',
        sourceKeys: ['product-production.repair-feedback'],
        productProductionId: input.productionId, productBuildId: input.build.id,
        productProductionTaskKey: input.task.taskKey,
        inputBudgetTokens: repairBudget,
        sourceTransformer: preserveProductProductionContextV1,
      })
      if (!repairAssembled.text.trim() || repairAssembled.overBudgetAfterTrim
        || !repairAssembled.sourceEvidence?.some(source => source.key === 'product-production.repair-feedback'
          && source.status === 'included' && source.delivery === 'full')
) {
        throw new ProductProductionContextBudgetErrorV1(new SfProjectCopyText("/source_3eba4df31259839e329b8ad4", '[product-production-context] 修复证据未完整进入剩余Plan预算；未调用模型。'))
      }
    }
  } catch (error) {
    if (!(error instanceof ProductProductionContextBudgetErrorV1)
      && !(error instanceof ContextSourceBudgetErrorV1)) throw error
    const code = 'task-context-budget-exceeded'
    snapshot = await append(input.scope, snapshot, 'step.failed', {
      stepId: input.task.taskKey, attempt, code, retryable: false, category: 'deterministic', action: 'fail',
    })
    snapshot = await append(input.scope, snapshot, 'run.failed', { code, retryable: false })
    await settleLedger({
      buildId: input.build.id, controlEpoch: input.build.controlEpoch, taskKey: input.task.taskKey,
      entry: { runId: snapshot.run.id, attempt, status: 'failed', idempotencyKey: '',
        candidateHash: null, terminalReceiptHash: null, passedGateIds: [], usage: zeroUsage(), errorCode: code },
    })
    await db.transaction('rw', scopeTransactionTables(db.productBuilds), async () => {
      const build = await db.productBuilds.get(input.build.id)
      if (!build || build.controlEpoch !== input.build.controlEpoch) return
      await db.productBuilds.update(input.build.id, {
        status: 'recovery-required', updatedAt: Date.now(),
        failureJson: canonicalProductProductionJsonV2({ taskKey: input.task.taskKey, code, attempt, detail: error.message }),
      })
    })
    return
  }
  let assembled = repairAssembled
    ? combineRegisteredContextAssembliesV1({ primary: normalAssembled, supplemental: repairAssembled, inputBudget: totalInputBudget })
    : normalAssembled
  let gatewayExecution: ContextGatewayExecutionV1 | null = null
  let gatewayBaseManifest: ContextManifestV2 | null = null
  let gatewayPreflight: ContextGatewayPreflightEvidenceV1 | null = null
  let sourcePlanHash: string | null = null
  let confirmedBriefHash: string | null = null
  let openRequestHash: string | null = null
  if (worldGatewayUsed) {
    const production = await db.productProductions.get(input.productionId)
    if (!production?.id || production.currentBriefRevision == null) {
      throw new SfProjectCopyError("/source_f2ba01c6bfcb45fb71fef2dc", '[product-production-scheduler] 模型任务缺少当前 Production/Brief')
    }
    const briefRow = await db.productProductionBriefs
      .where('[productionId+revision]').equals([production.id, production.currentBriefRevision]).first()
    if (!briefRow || briefRow.status !== 'authorized') {
      throw new SfProjectCopyError("/source_0f746059c2237b9f268051c3", '[product-production-scheduler] 模型任务缺少已授权 Brief')
    }
    if (briefRow.briefKind === 'text-open-world-creator-v1') {
      const build = await db.productBuilds.get(input.build.id)
      if (!build || build.productionId !== input.productionId) {
        throw new SfProjectCopyError("/source_bff5fdb50cec85bfe02ccafa", '[product-production-scheduler] Creator 模型任务缺少当前 Build')
      }
      const creator = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({
        scope: input.scope,
        buildId: build.id!,
      })
      sourcePlanHash = creator.contracts.sourcePlan.planHash
      confirmedBriefHash = creator.contracts.start.startHash
      if (worldGatewayRequired) {
        throw new SfProjectCopyError("/source_3f1de8a8ce0fa1deb1ecc09b", '[product-production-scheduler] Creator SourcePlan 尚未声明共享 World Gateway 适配器')
      }
    } else {
      const brief = parseProductProductionBriefV3(briefRow.briefJson)
      if (openSystem && !brief.ttrpgOpen) throw new SfProjectCopyError("/source_616361af4d7c9fb00772b1e9", '[ttrpg-open-production] 新版本任务缺少原 open Brief；未调用模型')
      const sourcePlan = await parseProductProductionSourcePlanV1(briefRow)
      const confirmedBrief = await parseConfirmedProductBriefV1({ row: briefRow, sourcePlan })
      await assertFormalProductProductionStartV1({
        sourcePlan,
        confirmedBrief,
        authorStartRevision: confirmedBrief.authorStartRevision,
      })
      sourcePlanHash = sourcePlan.planHash
      confirmedBriefHash = confirmedBrief.confirmationHash
      if (worldGatewayRequired) {
        const worldBudget = Math.max(1, contextInputBudget - normalAssembled.totalInputTokens)
        gatewayExecution = await executeProductProductionWorldGatewayV1({
          scope: input.scope,
          sourcePlan,
          brief,
          task: input.task,
          budgetTokens: worldBudget,
          requireCompilationResources: input.task.executionMode === 'deterministic'
            && input.task.kind === 'runtime-package',
          signal: input.signal,
        })
        // Only the explicitly versioned TTRPG model contracts use this view.
        // Keep the original packet/trace/snapshots for freshness and evidence.
        const worldContent = openSystem
          ? await renderTtrpgOpenProductionWorldReadsV2(gatewayExecution)
          : gatewayExecution.contextPacket.content
        const worldContentHash = openSystem
          ? await sha256Text(worldContent) : gatewayExecution.contextPacket.contentHash
        assembled = combineProductProductionContextV1({
          assembled: normalAssembled, worldContent, worldContentHash, instructionLocale: input.instructionLocale,
          worldTokens: openSystem ? estimateTokens(worldContent) : gatewayExecution.contextPacket.tokenCount,
          inputBudget: contextInputBudget,
        })
        // Manifest totals are the checked sum of per-source evidence. Measure
        // the complete actual wire independently so labels/separators and the
        // static nested format cannot escape the original input ceiling.
        const requestInputTokenEstimate = openV3 && openSystem
          ? estimateTtrpgOpenProductionWireV3(openSystem, assembled.text)
          : openSystem ? Math.max(assembled.totalInputTokens, estimateTokens(assembled.text)) + openSystemTokens
          : assembled.totalInputTokens
        if (assembled.overBudgetAfterTrim) {
          throw new SfProjectCopyError('/source_d1e5a7549df46cad4193d74c',
            '[product-production-scheduler] Brief/Artifact 与冻结世界事实合并后超过任务输入预算'
              + `（required=${requestInputTokenEstimate}, budget=${totalInputBudget}）`,
            { p0: requestInputTokenEstimate, p1: totalInputBudget })
        }
        if (openSystem) openRequestHash = await hashProductProductionValueV2({ system: openSystem,
          contextText: assembled.text, maximumOutputTokens: openMaximumOutputTokens })
        const manifestV1 = await createContextManifestFromAssemblyV1({
          runId: snapshot.run.id, stepId: input.task.taskKey, attempt,
          projectId: input.scope.projectId, worldGroupId: null,
          declaredSourceKeys: contractSourceKeys, assembled,
          readerVersion: openV3 ? 'ttrpg-open-task-brief-v3-world-reads-v2' : openSystem ? 'ttrpg-open-production-world-reads-v2' : 'product-production-world-gateway-v1',
        })
        gatewayBaseManifest = await createContextManifestV2FromV1({ manifest: manifestV1, scope: input.scope })
        const recorded = await recordContextGatewayPreflightEvidenceV1({
          scope: input.scope,
          runId: snapshot.run.id,
          stepId: input.task.taskKey,
          attempt,
          contextPacket: gatewayExecution.contextPacket,
          selector: gatewayExecution.selector,
          renderedRequest: {
            schema: openSystem ? 'storyforge.ttrpg-open-production-task-request' : 'storyforge.product-production-task-request',
            version: openV3 ? 3 : openSystem ? 2 : 1,
            ...(openV3 ? { inputEstimationMethod: TTRPG_OPEN_WIRE_ESTIMATION_V3, overheadReserveTokens: TTRPG_OPEN_WIRE_OVERHEAD_RESERVE_V3 } : {}),
            ...(openSystem ? { system: openSystem, systemTokens: openSystemTokens, requestInputTokenEstimate,
              maximumOutputTokens: openMaximumOutputTokens, worldContentHash, requestHash: openRequestHash,
              retrievalTrace: gatewayExecution.retrievalTrace } : {}),
            taskKey: input.task.taskKey, planHash: input.build.planHash,
            executionMode: input.task.executionMode,
            contextText: assembled.text,
            inputArtifacts: artifacts.map(row => ({ artifactKey: row.artifactKey, contentHash: row.contentHash })),
          },
          sourceSnapshots: [
            ...(normalAssembled.sourceSnapshots ?? []).map(source => ({
              sourceKey: source.key,
              sourceRefs: [],
              content: source.content,
            })),
            ...gatewayExecution.sourceSnapshots,
          ],
          toolTranscript: gatewayExecution.toolTranscript,
          expectedLastSequence: snapshot.projection.lastSequence,
        })
        snapshot = recorded.snapshot
        gatewayPreflight = recorded.evidence
      }
    }
  } else if (isTtrpgOpenEmptyMediaTaskV3(input.task)) {
    // This kernel has no model context. Preserve exact structural dependencies
    // instead of fabricating a nonempty Context Manifest or widening its schema.
    snapshot = (await recordAgentRunArtifactV1({ scope: input.scope, runId: snapshot.run.id,
      stepId: input.task.taskKey, attempt, artifactKind: 'source-snapshot',
      content: canonicalProductProductionJsonV2({ schema: 'storyforge.ttrpg-open-empty-media-kernel-input',
        version: 1, planHash: input.build.planHash, structuralInput, modelContext: null }),
      expectedLastSequence: snapshot.projection.lastSequence })).snapshot
  } else {
    // The new media planner reads only registered adopted product material.
    // It must still freeze the complete actual wire without inventing a
    // World Gateway read or claiming its parent artifacts were fully sent.
    if (openV3 && openSystem) {
      const requestInputTokenEstimate = estimateTtrpgOpenProductionWireV3(openSystem, assembled.text)
      openRequestHash = await hashProductProductionValueV2({ system: openSystem,
        contextText: assembled.text, maximumOutputTokens: openMaximumOutputTokens })
      snapshot = (await recordAgentRunArtifactV1({ scope: input.scope, runId: snapshot.run.id,
        stepId: input.task.taskKey, attempt, artifactKind: 'rendered-request',
        content: canonicalProductProductionJsonV2({ schema: 'storyforge.ttrpg-open-production-task-request', version: 3,
          taskKey: input.task.taskKey, planHash: input.build.planHash, executionMode: input.task.executionMode,
          system: openSystem, systemTokens: openSystemTokens, contextText: assembled.text,
          maximumOutputTokens: openMaximumOutputTokens, requestInputTokenEstimate, requestHash: openRequestHash,
          inputEstimationMethod: TTRPG_OPEN_WIRE_ESTIMATION_V3, overheadReserveTokens: TTRPG_OPEN_WIRE_OVERHEAD_RESERVE_V3,
          inputArtifacts: artifacts.map(row => ({ artifactKey: row.artifactKey, contentHash: row.contentHash })) }),
        expectedLastSequence: snapshot.projection.lastSequence })).snapshot
    }
    const manifest = await createContextManifestFromAssemblyV1({
      runId: snapshot.run.id, stepId: input.task.taskKey, attempt,
      projectId: input.scope.projectId, worldGroupId: null,
      declaredSourceKeys: repairAssembled ? [...normalSourceKeys, 'product-production.repair-feedback'] : normalSourceKeys,
      assembled,
      readerVersion: openV3 ? 'ttrpg-open-adopted-media-inputs-v3' : 'product-production-context-v1',
    })
    snapshot = await append(input.scope, snapshot, 'context.assembled', {
      stepId: input.task.taskKey, attempt, manifestHash: manifest.manifestHash,
    })
  }
  if (repairAssembled) {
    const recorded = await recordAgentRunArtifactV1({
      scope: input.scope, runId: snapshot.run.id, stepId: input.task.taskKey, attempt,
      artifactKind: 'source-snapshot', content: repairAssembled.text,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = recorded.snapshot
  }
  const inputHash = await hashProductProductionTaskInputV1({
    structuralInput,
    sourcePlanHash,
    confirmedBriefHash,
    contextPacketHash: gatewayExecution?.contextPacket.packetHash ?? null,
    ttrpgOpenRequestHash: openRequestHash,
    creatorDerivedAuthorizationHash: authorizedDirectResult == null
      ? null
      : input.repairAuthority?.authorization.authorizationHash
        ?? input.mediaAuthority?.authorization.authorizationHash
        ?? null,
  })
  snapshot = await append(input.scope, snapshot, 'budget.reserved', {
    stepId: input.task.taskKey,
    modelCalls: attemptBudgetReservation.modelCalls,
    toolCalls: attemptBudgetReservation.mediaCalls,
    tokens: attemptBudgetReservation.inputTokens + attemptBudgetReservation.outputTokens,
  })
  if (repair.code === 'author-revised-content' && repair.blockerKey === input.task.taskKey) {
    await validateProductProductionRecoveryDirectiveV1({
      scope: input.scope, productProductionId: input.productionId, productBuildId: input.build.id,
      productProductionTaskKey: input.task.taskKey, expectedState: 'resolved',
    })
  }
  if ((authorDraftJson && !originalAuthorSource) || authorizedDirectResult) {
    const recorded = await recordAgentRunArtifactV1({
      scope: input.scope, runId: snapshot.run.id, stepId: input.task.taskKey, attempt,
      artifactKind: 'source-snapshot', content: authorDraftJson ?? authorizedDirectResult!.evidenceJson,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = recorded.snapshot
  }
  await settleLedger({
    buildId: input.build.id,
    controlEpoch: input.build.controlEpoch,
    taskKey: input.task.taskKey,
    entry: {
      runId: snapshot.run.id,
      attempt,
      status: 'claimed',
      idempotencyKey: inputHash,
      candidateHash: null,
      terminalReceiptHash: null,
      passedGateIds: [],
      usage: zeroUsage(),
      errorCode: null,
    },
  })
  await assertBuildLifetimeBudgetCapacity({
    scope: input.scope,
    productionId: input.productionId,
    buildId: input.build.id,
    controlEpoch: input.build.controlEpoch,
    executingAttempt: {
      taskKey: input.task.taskKey, runId: snapshot.run.id, attempt, idempotencyKey: inputHash,
      reservation: attemptBudgetReservation,
    },
  })
  const boundedTextTask = input.task.skillId === 'text-open-world.production.source-curation.v1'
    || input.task.skillId === 'text-open-world.production.scene-scripts.v1'
  if (boundedTextTask && input.task.executionMode === 'model'
    && authorizedDirectResult == null && authorDraftJson == null
    && attemptBudgetReservation.modelCalls === 0) {
    throw ((sfErrorP010) => new SfProjectCopyError("/source_1b54bb7382c0ca13b6254671", `[product-production-scheduler] Build lifetime budget 不足:task=${sfErrorP010},remainingModelCalls=0`, {p0: sfErrorP010}))(`${(input.task.taskKey)}`)
  }
  // This is derived from verified durable evidence, never a caller bypass flag.
  const installBrief = input.saltRidgeInstall && sourceProduction?.currentBriefRevision != null
    ? await db.productProductionBriefs.where('[productionId+revision]').equals([input.productionId, sourceProduction.currentBriefRevision]).first()
    : null
  const assertAttemptCatalogAdmission = () => {
    if (originalAuthorSource) return
    try {
      if (!sourceProduction) throw new SfProjectCopyError("/source_4f61b350445937a9e3d2e2b8", '[product-catalog] Production 不存在')
      if (input.task.executionMode === 'deterministic' && (input.task.kind === 'runtime-package' || input.task.kind === 'quality-report')
        && admitsSaltRidgeInstall(input.saltRidgeInstall, sourceProduction.productType, input.scope, installBrief?.sourceWorldReleaseId ?? null,
          { contentHash: installBrief?.sourceWorldContentHash ?? undefined })) return
      assertCurrentProductEntryV1(productCatalogIdForProductionV1(sourceProduction.productType))
    } catch (error) {
      throw new ProductProductionDraftRejectedErrorV1(safeExecutorError(error), zeroUsage())
    }
  }
  assertAttemptCatalogAdmission()
  const bindingHash = frozenExecutionIdentityHash
  if (authorizedDirectResult) {
    snapshot = await append(input.scope, snapshot, 'tool.called', {
      stepId: input.task.taskKey,
      attempt,
      toolName: authorizedRepair
        ? 'text-open-world-creator-repair-adoption'
        : 'text-open-world-creator-media-import-adoption',
      callHash: inputHash,
    })
  } else if (input.task.executionMode === 'model' && !authorDraftJson && !executorOwnsWorldGateway) {
    snapshot = await append(input.scope, snapshot, 'model.requested', { stepId: input.task.taskKey, attempt, bindingHash })
  } else if (input.task.executionMode === 'media-provider') {
    snapshot = await append(input.scope, snapshot, 'tool.called', {
      stepId: input.task.taskKey, attempt,
      toolName: localProceduralMedia ? LOCAL_PROCEDURAL_MEDIA_TOOL : 'game-media-provider',
      callHash: inputHash,
    })
  } else if (worldGatewayRequired) {
    snapshot = await append(input.scope, snapshot, 'tool.called', {
      stepId: input.task.taskKey, attempt, toolName: DETERMINISTIC_WORLD_TOOL, callHash: inputHash,
    })
  }
  try {
    await input.onDurableBoundary?.('provider.requested', snapshot)
  } catch (error) {
    // Test/dev crash injection represents process loss at an exact durable
    // boundary. Do not reinterpret it as a normal executor failure.
    throw new ProductProductionDurableBoundaryInterruptionV1(error)
  }
  let result: ProductProductionTaskExecutionResultV1 | undefined
  let timedOut = false
  const taskRunId = snapshot.run.id
  const settleDiscardedUsage = (usage: ProductProductionTaskUsageV1, errorCode: string) => settleLedger({
    buildId: input.build.id, controlEpoch: input.build.controlEpoch, taskKey: input.task.taskKey, requireOriginalAttempt: true,
    entry: { runId: taskRunId, attempt, status: 'failed', idempotencyKey: inputHash,
      candidateHash: null, terminalReceiptHash: null, passedGateIds: [], usage, errorCode },
  })
  let closeAttempt!: () => void
  const attemptClosed = new Promise<void>(resolve => { closeAttempt = resolve })
  const retainTimedOutUsage = async (reported: unknown): Promise<void> => {
    if (!timedOut || reported == null) return
    // The original scheduler first seals the unknown reservation. A late
    // transport receipt can then reconcile that attempt without reviving its
    // Run or writing any of its candidate content.
    try {
      const usage = parseLedgerUsage(reported, 'late-timeout-usage')
      await attemptClosed
      await settleDiscardedUsage(usage, 'task-result-unknown')
    } catch (error) {
      // The conservative hold remains durable if the late receipt cannot be
      // matched. Do not retry the provider or alter a sealed Build.
      console.error('[product-production-scheduler] late timeout accounting:', safeExecutorError(error))
    }
  }
  const refreshExecutionAttemptAuthority = async (boundary: 'executor' | 'provider'): Promise<boolean> => {
    snapshot = await readAgentRunV1(input.scope, snapshot.run.id)
    const step = snapshot.projection.steps[input.task.taskKey]
    if (snapshot.projection.state !== 'running'
      || step?.status !== 'running'
      || step.attempt !== attempt) return false
    const [currentBuild, currentProduction] = await Promise.all([
      db.productBuilds.get(input.build.id),
      db.productProductions.get(input.productionId),
    ])
    if (!currentBuild || !currentProduction
      || currentBuild.controlEpoch !== input.build.controlEpoch
      || currentProduction.controlEpoch !== input.build.controlEpoch) return false
    // A plain resume rebinds the frozen Plan and carries over the authored bytes.
    // The preview stays available while the new epoch rebuilds its local proofs.
    if (boundary === 'executor' && currentProduction.productType === 'ttrpg'
      && currentProduction.status === 'preview-ready' && currentBuild.status === 'building'
      && currentBuild.rootTerminalReceiptHash && currentBuild.releasedProductReleaseId === null
      && currentBuild.planHash === input.build.planHash && input.task.executionMode === 'deterministic'
      && ['ttrpg.open.media-plan', 'ttrpg.open.integration', 'ttrpg.open.quality'].includes(input.task.taskKey)
      && input.task.budgetReservation.modelCalls === 0 && input.task.budgetReservation.mediaCalls === 0
      && input.task.budgetReservation.maximumCostUsd === 0) {
      const resume = parsedObject(currentBuild.failureJson)
      const pause = resume.pauseReceipt
      return resume.code === 'user-resumed' && resume.resumedFromControlEpoch === currentBuild.controlEpoch - 1
        && !!pause && typeof pause === 'object' && 'code' in pause && pause.code === 'user-paused'
        && 'pausedFromControlEpoch' in pause && pause.pausedFromControlEpoch === currentBuild.controlEpoch - 2
    }
    return (currentBuild.status === 'building'
        // Confirmed AVG author inputs advance the two zero-provider assembly
        // tasks to integrating before dispatch; this is still active execution.
        || currentBuild.status === 'integrating' && currentProduction.productType === 'avg'
          && input.task.executionMode === 'deterministic'
          && ['avg.assembly.integrate', 'avg.assembly.verify'].includes(input.task.taskKey))
      && currentProduction.status === 'producing'
  }
  const executionController = new AbortController()
  const abortFromParent = () => executionController.abort(input.signal.reason)
  if (input.signal.aborted) abortFromParent()
  else input.signal.addEventListener('abort', abortFromParent, { once: true })
  let timeoutHandle: ReturnType<typeof globalThis.setTimeout> | null = null
  const recordRawOutput = async (output: string): Promise<void | 'discarded-stale'> => {
    if (!await refreshExecutionAttemptAuthority('provider')) return 'discarded-stale'
    const recorded = await recordAgentRunArtifactV1({
      scope: input.scope, runId: snapshot.run.id, stepId: input.task.taskKey, attempt,
      artifactKind: 'raw-response', content: output,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = recorded.snapshot
  }
  const startTimeout = () => new Promise<never>((_resolve, reject) => {
    timeoutHandle = globalThis.setTimeout(() => {
      timedOut = true
      const timeoutError = ((sfErrorP09, sfErrorP1) => new SfProjectCopyError("/source_3ad78805efb445557351c009", `[product-production-scheduler] ${sfErrorP09} 超过任务合同 ${sfErrorP1}ms`, {p0: sfErrorP09, p1: sfErrorP1}))(`${(input.task.taskKey)}`, `${(input.task.timeoutMs)}`)
      timeoutError.name = 'TimeoutError'
      executionController.abort(timeoutError)
      // Provider adapters are required to observe AbortSignal, but Scheduler
      // correctness cannot depend on that courtesy. The race releases the
      // durable task even when a transport ignores cancellation.
      reject(timeoutError)
    }, input.task.acceptanceGateIds.some(id => [CHAT_OPENING_REPAIR_GATE_V1, CHAT_OPENING_REPAIR_GATE_V2].includes(id))
      ? Math.min(input.task.timeoutMs, attemptBudgetReservation.durationMs) : input.task.timeoutMs)
  })
  try {
    if (!authorizedDirectResult && (!await refreshExecutionAttemptAuthority('executor') || executionController.signal.aborted)) {
      // A stop can win after the durable request boundary but before the
      // executor is entered. No provider was invoked by this callback.
      throw Object.assign(new ProjectCopyAbortError(new SfProjectCopyText('/source_c336c98fb1166be3e98ce295', '原执行授权已停止')), { productProductionUsage: zeroUsage() })
    }
    // Verified recovery of an already received answer remains zero-call. Every
    // fresh execution, including deterministic authoring, needs catalog admission.
    assertAttemptCatalogAdmission()
    result = authorizedDirectResult?.result ?? await Promise.race([
      input.executor({
        instructionLocale: input.instructionLocale,
        scope: input.scope, productionId: input.productionId, buildId: input.build.id,
        buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
        planHash: input.build.planHash, task: input.task,
        attemptBudgetReservation,
        attempt, taskRunId: snapshot.run.id,
        idempotencyKey: inputHash,
        contextText: repairAssembled ? normalAssembled.text : assembled.text,
        repairFeedbackText: repairAssembled?.text,
        authorDraftJson,
        inputArtifacts: artifacts, capabilityBindings: bindings, authorResolution,
        signal: executionController.signal,
        beforeAdditionalModelRequest: async () => {
          if (!await refreshExecutionAttemptAuthority('provider')) return 'discarded-stale'
          if (!sourceProduction) throw new SfProjectCopyError("/source_4f61b350445937a9e3d2e2b8", '[product-catalog] Production 不存在')
          assertCurrentProductEntryV1(productCatalogIdForProductionV1(sourceProduction.productType))
        },
        onModelOutput: recordRawOutput,
        ...(input.task.executionMode === 'media-provider' ? { onMediaOutput: recordRawOutput } : {}),
      }).then(async response => {
        await retainTimedOutUsage(response?.usage)
        return response
      }, async error => {
        await retainTimedOutUsage(paidUsageFromExecutorError(error))
        throw error
      }),
      startTimeout(),
    ])
    validateExecutionResult(input.task, result, attemptBudgetReservation)
    if (result.usage.outputTokens > attemptBudgetReservation.outputTokens) {
      // The task's billing delta is not a new Build authorization. Before
      // using this candidate, recheck the hard cap with its measured output
      // and the still-live reservations of any siblings.
      await assertBuildLifetimeBudgetCapacity({
        scope: input.scope, productionId: input.productionId, buildId: input.build.id,
        controlEpoch: input.build.controlEpoch, executingAttempt: {
          taskKey: input.task.taskKey, runId: snapshot.run.id, attempt, idempotencyKey: inputHash,
          reservation: { ...attemptBudgetReservation, outputTokens: result.usage.outputTokens },
        },
        measuredUsage: result.usage,
      })
    }

  } catch (error) {
    // Dedicated executors such as P1/P9 persist nested durable child-step
    // evidence on this same Run. Rebase the outer snapshot before writing the
    // failure envelope so their legitimate sequence advancement is preserved.
    snapshot = await readAgentRunV1(input.scope, snapshot.run.id)
    const classifiedFailure = await classifyHarnessFailureV1(error)
    const paidUsage = result?.usage
      ?? (error instanceof ProductProductionDraftRejectedErrorV1
        || error instanceof ProductProductionRetryableExecutionErrorV1
        ? error.usage : paidUsageFromExecutorError(error))
      ?? (['content.chat-author-gate', 'media.chat-author-gate'].includes(input.task.taskKey)
        && input.task.executionMode === 'deterministic' && !costBearing(input.task) ? zeroUsage() : null)
    let paidUsageBudgetExceeded = false
    if (paidUsage != null) {
      try {
        boundedUsage(paidUsage, attemptBudgetReservation)
      } catch (usageError) {
        if (usageError instanceof Error
          && usageError.message.includes('task usage 超出 Plan 预算预留')) {
          paidUsageBudgetExceeded = true
        } else {
          throw usageError
        }
      }
    }
    const providerTransportResultUnknown = costBearing(input.task)
      && paidUsage == null
      && isProviderTransportResultUnknown(error)
    const timeoutFailure = timedOut || (error instanceof Error && error.name === 'TimeoutError')
    // The scheduler's timer can win the race before an adapter reports its
    // transport outcome. Cancellation does not prove that a dispatched call
    // failed remotely; retain its reservation and stop automatic retries.
    // Include nested P1/P9 request boundaries, but never an earlier attempt.
    const dispatchedTimeoutResultUnknown = timeoutFailure && costBearing(input.task) && paidUsage == null
      && snapshot.events.some(event => event.sequence > attemptStartedSequence
        && (event.type === 'model.requested'
          || event.type === 'tool.called' && event.payload.toolName === 'game-media-provider'))
    const code = providerTransportResultUnknown || dispatchedTimeoutResultUnknown ? 'task-result-unknown'
      : timeoutFailure ? 'task-timeout'
      : error instanceof Error && error.name === 'AbortError' ? 'task-aborted'
      : error instanceof ProductProductionDraftRejectedErrorV1 ? 'task-draft-rejected'
      : error instanceof ProductProductionResultUnknownErrorV1 ? 'task-result-unknown'
      : error instanceof Error && error.message.includes('provider-safety-refusal')
        ? 'provider-safety-refusal'
        : paidUsageBudgetExceeded
          || (error instanceof Error && (error.message.includes('task usage 超出 Plan 预算预留')
            || error.message.includes('Build lifetime budget')))
          ? 'task-budget-exceeded'
          : !classifiedFailure.retryable ? 'task-executor-nonretryable' : 'task-executor-failed'
    const retryable = permitsAutomaticTaskRetry(code)
      && (!input.task.acceptanceGateIds.some(id => [CHAT_OPENING_REPAIR_GATE_V1, CHAT_OPENING_REPAIR_GATE_V2].includes(id))
        || error instanceof ProductProductionRetryableExecutionErrorV1)
      && !['task-aborted', 'task-draft-rejected', 'task-executor-nonretryable'].includes(code)
      && classifiedFailure.retryable
      && attempt < input.task.maxAttempts
    const failure = {
      taskKey: input.task.taskKey, code, attempt, detail: safeExecutorError(error),
      failureProvenance: {
        runId: snapshot.run.id,
        rootRunId: snapshot.run.parentRunId,
        controlEpoch: input.build.controlEpoch,
        planHash: input.build.planHash,
        attempt,
      },
    }
    const cancellationReason = (reason: string) => (
      `${reason};code=${code};detail=${failure.detail}`.slice(0, 1_000)
    )
    // Financial settlement must survive even when the old Run is already
    // cancelled. Record it before mutating the Run or its Build disposition.
    await settleLedger({
      buildId: input.build.id, controlEpoch: input.build.controlEpoch, taskKey: input.task.taskKey,
      unknownUsageHold: paidUsage == null && costBearing(input.task)
        ? reservationUsage(attemptBudgetReservation) : null,
      entry: {
        runId: snapshot.run.id, attempt, status: 'failed', idempotencyKey: inputHash,
        candidateHash: null, terminalReceiptHash: null, passedGateIds: [],
        usage: paidUsage, errorCode: code,
      },
    })
    try {
      snapshot = await readAgentRunV1(input.scope, snapshot.run.id)
      if (snapshot.projection.state !== 'running') return
      snapshot = (await recordAgentRunArtifactV1({
        scope: input.scope, runId: snapshot.run.id, stepId: input.task.taskKey, attempt,
        artifactKind: 'tool-result',
        content: canonicalProductProductionJsonV2({
          schema: 'storyforge.product-task-failure', version: 1,
          taskKey: input.task.taskKey, detail: safeExecutorError(error),
        }),
        expectedLastSequence: snapshot.projection.lastSequence,
      })).snapshot
      snapshot = await append(input.scope, snapshot, 'step.failed', {
        stepId: input.task.taskKey, attempt, code, retryable,
        category: code === 'task-aborted' ? 'cancelled'
          : code === 'task-timeout' ? 'transient'
          : code === 'provider-safety-refusal' || code === 'task-budget-exceeded' ? 'deterministic' : 'unknown',
        action: retryable ? 'retry' : 'fail',
      })
    } catch (runError) {
      snapshot = await readAgentRunV1(input.scope, snapshot.run.id)
      if (snapshot.projection.state !== 'running') return
      throw runError
    }

    const disposition = await db.transaction(
      'rw', scopeTransactionTables(db.productBuilds, db.productProductions), async () => {
        const build = await db.productBuilds.get(input.build.id)
        const production = await db.productProductions.get(input.productionId)
        if (!build || !production || build.controlEpoch !== input.build.controlEpoch) return 'stale' as const
        const alreadyStopped = ['paused', 'cancelled', 'failed', 'recovery-required', 'archived', 'released']
          .includes(build.status)
        const status = input.task.failurePolicy === 'fail-build' ? 'failed' : 'recovery-required'
        const updatedAt = Date.now()
        await db.productBuilds.update(input.build.id, {
          ...(!retryable && !alreadyStopped ? { status } : {}),
          failureJson: canonicalProductProductionJsonV2(taskFailureEnvelope(
            build.failureJson,
            failure,
            { preservePrimary: alreadyStopped },
          )),
          updatedAt,
        })
        if (!retryable && !alreadyStopped && status === 'failed') {
          await db.productProductions.update(input.productionId, {
            status: 'failed', stateRevision: production.stateRevision + 1, updatedAt,
          })
        }
        return alreadyStopped ? 'sibling-stopped' as const
          : retryable ? 'retry' as const : 'terminal' as const
      },
    )
    if (disposition === 'stale') {
      await append(input.scope, snapshot, 'run.cancelled', {
        reason: cancellationReason('task-failed-after-control-epoch-change'),
      })
      return
    }
    if (disposition === 'sibling-stopped') {
      await append(input.scope, snapshot, 'run.cancelled', {
        reason: cancellationReason('task-failed-after-sibling-build-stop'),
      })
      return
    }
    if (disposition === 'terminal') {
      if (code === 'task-aborted') {
        await append(input.scope, snapshot, 'run.cancelled', { reason: 'task-executor-aborted' })
      } else {
        await append(input.scope, snapshot, 'run.failed', { code, retryable: false })
      }
    }
    return
  } finally {
    if (timeoutHandle != null) globalThis.clearTimeout(timeoutHandle)
    input.signal.removeEventListener('abort', abortFromParent)
    closeAttempt()
  }
  if (!result) throw new SfProjectCopyError("/source_16c5834f3d9c38de4d76869b", '[product-production-scheduler] executor 未返回结果')
  const paidUsage = result.usage
  const discardStoppedResult = async (): Promise<boolean> => {
    if (await refreshExecutionAttemptAuthority('executor')) return false
    const current = await db.productBuilds.get(input.build.id)
    if (!current) return true
    // Book first: cancellation and candidate authority are independent from
    // the cost of this exact, already dispatched attempt.
    await settleDiscardedUsage(paidUsage, 'late-result-after-build-stop')
    snapshot = await readAgentRunV1(input.scope, snapshot.run.id)
    if (snapshot.projection.state === 'running') {
      snapshot = await append(input.scope, snapshot, 'budget.settled', {
        stepId: input.task.taskKey, modelCalls: paidUsage.modelCalls, toolCalls: paidUsage.mediaCalls,
        tokens: paidUsage.inputTokens + paidUsage.outputTokens,
      })
      await append(input.scope, snapshot, 'run.cancelled', { reason: 'late-result-after-control-epoch-change' })
    }
    return true
  }
  // The executor may own nested model/tool boundaries on the same durable
  // Run. Always append the outer response/candidate from the latest sequence.
  snapshot = await readAgentRunV1(input.scope, snapshot.run.id)
  if (await discardStoppedResult()) return
  if (costBearing(input.task)) {
    try {
      snapshot = (await recordAgentRunArtifactV1({
        scope: input.scope, runId: snapshot.run.id, stepId: input.task.taskKey, attempt,
        artifactKind: 'tool-result', expectedLastSequence: snapshot.projection.lastSequence,
        content: canonicalProductProductionJsonV2({
          schema: OBSERVED_TASK_USAGE_SCHEMA, version: 1, taskKey: input.task.taskKey, attempt,
          controlEpoch: input.build.controlEpoch, idempotencyKey: inputHash, usage: paidUsage,
        }),
      })).snapshot
    } catch (error) {
      snapshot = await readAgentRunV1(input.scope, snapshot.run.id)
      if (await discardStoppedResult()) return
      throw error
    }
  }
  const candidateHash = await hashProductProductionValueV2(result)
  if (authorizedDirectResult) {
    snapshot = await append(input.scope, snapshot, 'tool.returned', {
      stepId: input.task.taskKey,
      attempt,
      toolName: authorizedRepair
        ? 'text-open-world-creator-repair-adoption'
        : 'text-open-world-creator-media-import-adoption',
      resultHash: candidateHash,
    })
  } else if (input.task.executionMode === 'model' && !authorDraftJson && !executorOwnsWorldGateway) {
    snapshot = await append(input.scope, snapshot, 'model.responded', {
      stepId: input.task.taskKey, attempt, outputHash: candidateHash,
    })
  } else if (input.task.executionMode === 'media-provider') {
    snapshot = await append(input.scope, snapshot, 'tool.returned', {
      stepId: input.task.taskKey, attempt,
      toolName: localProceduralMedia ? LOCAL_PROCEDURAL_MEDIA_TOOL : 'game-media-provider',
      resultHash: candidateHash,
    })
  } else if (worldGatewayRequired) {
    snapshot = await append(input.scope, snapshot, 'tool.returned', {
      stepId: input.task.taskKey, attempt, toolName: DETERMINISTIC_WORLD_TOOL, resultHash: candidateHash,
    })
  }
  if (worldGatewayRequired) {
    if (!gatewayExecution || !gatewayBaseManifest || !gatewayPreflight) {
      throw new SfProjectCopyError("/source_573b91046d39a2420b0b3e31", '[product-production-scheduler] 世界来源任务缺少冻结 Gateway 证据')
    }
    const finalized = await finalizeContextGatewayAttemptEvidenceV1({
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: input.task.taskKey,
      attempt,
      baseManifest: gatewayBaseManifest,
      preflight: gatewayPreflight,
      selector: gatewayExecution.selector,
      sufficiency: gatewayExecution.sufficiency,
      retrievalTrace: gatewayExecution.retrievalTrace,
      gatewayVersionHash: gatewayExecution.contextPacket.gatewayVersionHash,
      policyHash: gatewayExecution.contextPacket.policyHash,
      rawResponse: result,
      candidateHash,
      executionBoundary: input.task.executionMode === 'model' && !authorDraftJson
        ? { kind: 'model' }
        : { kind: 'tool', toolName: DETERMINISTIC_WORLD_TOOL },
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = finalized.snapshot
  }
  try {
    await input.onDurableBoundary?.('provider.responded', snapshot)
  } catch (error) {
    throw new ProductProductionDurableBoundaryInterruptionV1(error)
  }
  if (await discardStoppedResult()) return
  snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
    stepId: input.task.taskKey, attempt, candidateHash, requiresConfirmation: false,
  })
  const resumePayload: ResumeCandidateV1 = {
    schema: 'storyforge.product-production-task-candidate', version: 1,
    taskKey: input.task.taskKey, attempt, controlEpoch: input.build.controlEpoch,
    inputHash, candidateHash, result,
  }
  const checkpointed = await createAgentRunCheckpointV1({
    scope: input.scope, runId: snapshot.run.id,
    expectedLastSequence: snapshot.projection.lastSequence, resumePayload,
  })
  snapshot = checkpointed.snapshot
  await input.onDurableBoundary?.('candidate.checkpoint', snapshot)
  snapshot = await finishCandidateRun({ scope: input.scope, snapshot, task: input.task, candidate: resumePayload })
  await acceptCandidate({
    scope: input.scope, buildId: input.build.id, controlEpoch: input.build.controlEpoch,
    task: input.task, snapshot, candidate: resumePayload,
  })
  await input.onDurableBoundary?.('artifact.accepted', snapshot)
}

/**
 * A claimed child Run must never be left in `running` merely because setup or
 * post-provider evidence handling threw outside the executor timeout boundary.
 *
 * Preflight failures are deterministic until an author/developer changes the
 * inputs, while failures after a durable provider-request event are
 * deliberately classified as result-unknown. Neither is retried implicitly:
 * the former would repeat the same invalid input and the latter could bill the
 * provider twice. A verified candidate checkpoint remains recoverable by the
 * normal checkpoint path and is therefore not rewritten here.
 */
async function settleEscapedClaimedTaskFailure(input: {
  scope: WorkspaceScope
  productionId: number
  build: { id: number; controlEpoch: number; failureJson: string }
  task: ProductProductionPlanTaskV3
  snapshot: AgentRunSnapshotV1
}, error: unknown): Promise<void> {
  let snapshot = await readAgentRunV1(input.scope, input.snapshot.run.id)
  const step = snapshot.projection.steps[input.task.taskKey]
  if (!step || step.status !== 'running') throw error

  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, snapshot.run.id)
  if (checkpoint?.resumePayload || step.candidateHash) throw error

  const current = await db.productBuilds.get(input.build.id)
  const ledger = current == null ? null : parseLedger(current.budgetLedgerJson)
  const claimed = ledger?.tasks[input.task.taskKey]
  const attempt = Math.max(1, step.attempt)
  const previous = ledger?.attempts.find(entry => entry.controlEpoch === input.build.controlEpoch
    && entry.taskKey === input.task.taskKey && entry.runId === snapshot.run.id && entry.attempt === attempt)
  const idempotencyKey = previous?.idempotencyKey
    ?? (claimed?.runId === snapshot.run.id && claimed.attempt === attempt ? claimed.idempotencyKey : '')
  const measured = (claimed?.runId === snapshot.run.id && claimed.attempt === attempt
    ? observedTaskClaimUsageV1(claimed) : null) ?? await readObservedTaskUsageV1({ scope: input.scope, snapshot, taskKey: input.task.taskKey,
    attempt, controlEpoch: input.build.controlEpoch, idempotencyKey })
  if (!current || current.controlEpoch !== input.build.controlEpoch
    || ['paused', 'cancelled', 'failed', 'recovery-required', 'archived', 'released'].includes(current.status)) {
    if (current && measured != null) await settleLedger({
      buildId: input.build.id, controlEpoch: input.build.controlEpoch, taskKey: input.task.taskKey,
      entry: { runId: snapshot.run.id, attempt, status: 'failed', idempotencyKey,
        candidateHash: null, terminalReceiptHash: null, passedGateIds: [], usage: measured,
        errorCode: 'task-finalization-failed' },
    })
    if (snapshot.projection.state === 'running') {
      await append(input.scope, snapshot, 'run.cancelled', { reason: 'task-error-after-control-epoch-change' })
    }
    return
  }

  const providerRequested = snapshot.events.some(event => (
    event.type === 'model.requested' || event.type === 'tool.called'
  ))
  const providerResponded = snapshot.events.some(event => (
    event.type === 'model.responded' || event.type === 'tool.returned'
  ))
  const budgetPreflightFailed = error instanceof Error
    && error.message.includes('Build lifetime budget')
  const code = budgetPreflightFailed
    ? 'task-budget-exceeded'
    : providerResponded
      ? 'task-finalization-failed'
      : providerRequested ? 'task-result-unknown' : 'task-preflight-failed'
  const failure = {
    taskKey: input.task.taskKey,
    code,
    attempt: Math.max(1, step.attempt),
    detail: safeExecutorError(error),
    failureProvenance: {
      runId: snapshot.run.id,
      rootRunId: snapshot.run.parentRunId,
      controlEpoch: input.build.controlEpoch,
      planHash: snapshot.contract.scope.productProduction?.planHash,
      attempt: Math.max(1, step.attempt),
    },
  }
  await settleLedger({
    buildId: input.build.id,
    controlEpoch: input.build.controlEpoch,
    taskKey: input.task.taskKey,
    unknownUsageHold: providerRequested && measured == null ? reservationUsage(input.task.budgetReservation) : null,
    entry: {
      runId: snapshot.run.id,
      attempt: failure.attempt,
      status: 'failed',
      idempotencyKey,
      candidateHash: null,
      terminalReceiptHash: null,
      passedGateIds: [],
      usage: measured ?? (providerRequested ? null : zeroUsage()),
      errorCode: code,
    },
  })
  snapshot = await append(input.scope, snapshot, 'step.failed', {
    stepId: input.task.taskKey,
    attempt: failure.attempt,
    code,
    retryable: false,
    category: providerRequested ? 'unknown' : 'deterministic',
    action: 'fail',
  })
  await append(input.scope, snapshot, 'run.failed', { code, retryable: false })
  await db.transaction('rw', scopeTransactionTables(db.productBuilds, db.productProductions), async () => {
    const build = await db.productBuilds.get(input.build.id)
    const production = await db.productProductions.get(input.productionId)
    if (!build || !production || build.controlEpoch !== input.build.controlEpoch) return
    const status = input.task.failurePolicy === 'fail-build' ? 'failed' : 'recovery-required'
    const updatedAt = Date.now()
    await db.productBuilds.update(input.build.id, {
      status,
      failureJson: canonicalProductProductionJsonV2(taskFailureEnvelope(build.failureJson, failure)),
      updatedAt,
    })
    if (status === 'failed') {
      await db.productProductions.update(input.productionId, {
        status: 'failed',
        stateRevision: production.stateRevision + 1,
        updatedAt,
      })
    }
  })
}

async function runClaimedTask(input: Parameters<typeof runClaimedTaskCore>[0]): Promise<void> {
  try {
    await runClaimedTaskCore(input)
  } catch (error) {
    if (error instanceof ProductProductionDurableBoundaryInterruptionV1) throw error
    await settleEscapedClaimedTaskFailure(input, error)
  }
}

function taskFailureProvenanceV1(snapshot: AgentRunSnapshotV1, taskKey: string) {
  const boundary = snapshot.contract.scope.productProduction
  const step = snapshot.projection.steps[taskKey]
  if (!boundary || boundary.taskKey !== taskKey || snapshot.run.parentRunId == null || !step) {
    throw new SfProjectCopyError("/source_b5ac469c0262a873ebd747c6", '[product-production-scheduler] 失败任务缺少真实 Run/Plan/attempt 归属')
  }
  return { runId: snapshot.run.id, rootRunId: snapshot.run.parentRunId,
    controlEpoch: boundary.controlEpoch, planHash: boundary.planHash, attempt: step.attempt }
}

/**
 * A browser refresh/HMR discards the promise that owned an in-flight child
 * Run, but its append-only events remain. Re-entry must classify those events
 * before they consume concurrency forever or dispatch the provider twice.
 *
 * - no external provider boundary: fail the abandoned attempt with zero usage
 *   and let the frozen maxAttempts contract decide whether it can be reclaimed;
 * - provider requested without a verified candidate checkpoint: preserve an
 *   unknown-usage hold and stop at an explicit author recovery boundary;
 * - provider responded/candidate hash without a checkpoint payload: the bytes
 *   cannot be reconstructed, so finalization also requires author recovery.
 */
async function reconcileAbandonedTaskRunsV1(input: {
  scope: WorkspaceScope
  build: { id: number; controlEpoch: number; failureJson: string }
  plan: ProductProductionPlanV3
  children: Map<string, AgentRunSnapshotV1>
}): Promise<{ blocked: boolean; reclaimableRunIds: Set<number> }> {
  const reclaimableRunIds = new Set<number>()
  const blockers: Array<Record<string, unknown>> = []

  for (const task of input.plan.tasks) {
    let snapshot = input.children.get(task.taskKey)
    if (!snapshot || !['planned', 'running'].includes(snapshot.projection.state)) continue
    const failedStep = snapshot.projection.steps[task.taskKey]
    if (failedStep?.status === 'failed' && !permitsAutomaticTaskRetry(failedStep.failureCode)) {
      // An older scheduler may have left a retryable timeout step in a running
      // Run. Its paid attempt is already settled/held: do not wait another
      // deadline, replay it, or settle a second reservation on re-entry.
      const previous = textAdventureTaskFailures(input.build.failureJson).get(task.taskKey)
      snapshot = await append(input.scope, snapshot, 'run.failed', {
        code: failedStep.failureCode ?? 'task-executor-failed', retryable: false,
      })
      blockers.push({ ...(previous ?? {}), failureProvenance: taskFailureProvenanceV1(snapshot, task.taskKey), taskKey: task.taskKey,
        code: failedStep.failureCode, attempt: failedStep.attempt,
        detail: typeof previous?.detail === 'string' ? previous.detail
          : getProjectCopy().text('/source_1d4564af65dcde3b7ba0fa3b') })
      continue
    }
    const lastDurableEventAt = snapshot.events[snapshot.events.length - 1]?.createdAt
      ?? snapshot.run.updatedAt
    const localProceduralBoundary = snapshot.events.some(event => (
      event.type === 'tool.called'
      && event.payload.toolName === LOCAL_PROCEDURAL_MEDIA_TOOL
    ))
    const recoveryGraceMs = localProceduralBoundary ? 0 : ABANDONED_TASK_GRACE_MS
    const deadlineExpired = Date.now() - lastDurableEventAt > task.timeoutMs + recoveryGraceMs
    if (!deadlineExpired) {
      // Process-local ownership cannot see a legitimate request in another
      // browser tab/worker. A recent durable heartbeat/boundary therefore
      // remains running until its frozen task timeout plus grace has elapsed.
      continue
    }
    // An in-memory owner is not authority beyond the frozen deadline. Browser
    // background throttling, lock-screen suspension or HMR can preserve a
    // stale module-local Set while delaying/lossing the timeout callback. A
    // second scheduler cycle must still enforce the durable absolute deadline
    // and classify any post-provider attempt as result-unknown rather than
    // leaving the Build permanently `building`.
    const step = snapshot.projection.steps[task.taskKey]
    if (!step) {
      // The process stopped after the child contract was claimed but before
      // step.started/provider dispatch. The same immutable Run can be resumed.
      reclaimableRunIds.add(snapshot.run.id)
      continue
    }
    if (step.status !== 'running') continue

    const attempt = Math.max(1, step.attempt)
    const failureProvenance = {
      runId: snapshot.run.id,
      rootRunId: snapshot.run.parentRunId,
      controlEpoch: input.build.controlEpoch,
      planHash: snapshot.contract.scope.productProduction?.planHash,
      attempt,
    }
    // P1/P9 have independently numbered nested steps in this same child Run.
    // The outer start sequence, not a nested attempt number, delimits the
    // current billable attempt. Earlier paid attempts remain history.
    const starts = snapshot.events.filter(event => event.type === 'step.started'
      && event.payload.stepId === task.taskKey && event.payload.attempt === attempt)
    const attemptBoundaryKnown = starts.length === 1
    const attemptEvents = attemptBoundaryKnown
      ? snapshot.events.filter(event => event.sequence > starts[0].sequence)
      : snapshot.events
    const requests = attemptEvents.filter((event): event is Extract<typeof event,
      { type: 'model.requested' | 'tool.called' }> => event.type === 'model.requested'
        || event.type === 'tool.called' && event.payload.toolName === 'game-media-provider')
    const responses = attemptEvents.filter((event): event is Extract<typeof event,
      { type: 'model.responded' | 'tool.returned' }> => event.type === 'model.responded'
        || event.type === 'tool.returned' && event.payload.toolName === 'game-media-provider')
    const providerRequested = requests.length > 0
    const providerResponded = responses.length > 0
    // One earlier batch response cannot settle a later batch's pending call.
    const pendingProviderRequest = requests.some(request => !responses.some(response =>
      response.sequence > request.sequence
      && response.payload.stepId === request.payload.stepId
      && response.payload.attempt === request.payload.attempt
      && (request.type === 'model.requested' ? response.type === 'model.responded' : response.type === 'tool.returned')))
    const candidatePersisted = attemptEvents.some(event => event.type === 'candidate.persisted')
      || step.candidateHash != null
    const ledger = parseLedger((await db.productBuilds.get(input.build.id))!.budgetLedgerJson)
    const claimed = ledger.tasks[task.taskKey]
    const idempotencyKey = claimed?.runId === snapshot.run.id
      && claimed.attempt === attempt ? claimed.idempotencyKey : ''
    const measured = (claimed?.runId === snapshot.run.id && claimed.attempt === attempt
      ? observedTaskClaimUsageV1(claimed) : null) ?? await readObservedTaskUsageV1({ scope: input.scope, snapshot, taskKey: task.taskKey,
      attempt, controlEpoch: input.build.controlEpoch, idempotencyKey })

    if (measured == null && attemptBoundaryKnown && !providerRequested && !providerResponded && !candidatePersisted) {
      const code = 'task-timeout-before-dispatch'
      const retryable = attempt < task.maxAttempts
      snapshot = await append(input.scope, snapshot, 'step.failed', {
        stepId: task.taskKey, attempt, code, retryable,
        category: 'transient', action: retryable ? 'retry' : 'fail',
      })
      if (!retryable) {
        snapshot = await append(input.scope, snapshot, 'run.failed', { code, retryable: false })
      }
      await settleLedger({
        buildId: input.build.id, controlEpoch: input.build.controlEpoch, taskKey: task.taskKey,
        entry: {
          runId: snapshot.run.id, attempt, status: 'failed', idempotencyKey,
          candidateHash: null, terminalReceiptHash: null, passedGateIds: [],
          usage: zeroUsage(), errorCode: code,
        },
      })
      if (!retryable) blockers.push({
        taskKey: task.taskKey, code, attempt, failureProvenance,
        detail: getProjectCopy().text('/source_ec6478c8a50bcd4fe56145cb'),
      })
      continue
    }

    const code = measured == null && pendingProviderRequest
      ? 'provider-result-unknown' : 'task-finalization-failed'
    const detail = code === 'provider-result-unknown'
      ? getProjectCopy().text('/source_28c6c8e6cb0f71678e4e5ac2')
      : getProjectCopy().text('/source_824644200945eb06009884f3')
    await settleLedger({
      buildId: input.build.id, controlEpoch: input.build.controlEpoch, taskKey: task.taskKey,
      unknownUsageHold: measured == null && costBearing(task) ? reservationUsage(task.budgetReservation) : null,
      entry: {
        runId: snapshot.run.id, attempt, status: 'failed', idempotencyKey,
        candidateHash: null, terminalReceiptHash: null, passedGateIds: [],
        usage: measured, errorCode: code,
      },
    })
    snapshot = await append(input.scope, snapshot, 'step.failed', {
      stepId: task.taskKey, attempt, code, retryable: false,
      category: 'unknown', action: 'fail',
    })
    await append(input.scope, snapshot, 'run.failed', { code, retryable: false })
    blockers.push({ taskKey: task.taskKey, code, attempt, detail, failureProvenance })
  }

  if (blockers.length > 0) {
    await db.transaction('rw', db.productBuilds, async () => {
      const build = await db.productBuilds.get(input.build.id)
      if (!build || build.controlEpoch !== input.build.controlEpoch) return
      let failureJson = build.failureJson
      blockers.forEach((failure, index) => {
        failureJson = canonicalProductProductionJsonV2(taskFailureEnvelope(
          failureJson, failure, { preservePrimary: index > 0 },
        ))
      })
      await db.productBuilds.update(build.id!, {
        status: 'recovery-required', failureJson, updatedAt: Date.now(),
      })
    })
  }
  return { blocked: blockers.length > 0, reclaimableRunIds }
}

async function compileTerminalBuild(input: {
  assertCommitAuthority?: () => Promise<void>
  scope: WorkspaceScope
  productionId: number
  buildId: number
  root: AgentRunSnapshotV1
  plan: ProductProductionPlanV3
  brief: ProductProductionBriefV3
  restoreImportedProofs?: boolean
}): Promise<string> {
  const build = await db.productBuilds.get(input.buildId)
  const production = await db.productProductions.get(input.productionId)
  if (!build || !production || build.controlEpoch !== input.plan.controlEpoch) {
    throw new SfProjectCopyError("/source_3a28b379fd8f998c81d1cbf6", '[product-production-scheduler] terminal join Build 已过期')
  }
  const artifacts = (await db.productBuildArtifacts.where('buildId').equals(build.id!).toArray())
    .filter(row => row.controlEpoch === build.controlEpoch && (row.status === 'accepted' || row.status === 'carried-forward'))
    .sort((a, b) => a.artifactKey.localeCompare(b.artifactKey) || a.version - b.version)
  if (new Set(artifacts.map(row => row.artifactKey)).size !== artifacts.length) {
    throw new SfProjectCopyError("/source_4e99c5634ec1a961854925c4", '[product-production-scheduler] terminal Artifact key 不唯一')
  }
  const terminalArtifactKeys = productProductionTerminalArtifactKeysV1(input.plan.productType)
  const packageArtifact = artifacts.find(row => row.artifactKey === terminalArtifactKeys.runtimePackage)
  const qualityArtifact = artifacts.find(row => row.artifactKey === terminalArtifactKeys.qualityReport)
  if (!packageArtifact || !qualityArtifact) throw new SfProjectCopyError("/source_08b6fbe06bea4b8640a80ae4", '[product-production-scheduler] terminal package/quality Artifact 缺失')
  const runtimePackage = parseProductRuntimePackage(packageArtifact.payloadJson, { ttrpgProtocol: 2 })
  if (runtimePackage.version === 2 && !input.brief.avgAssembly&&!input.brief.avgVisualPlanning&&!input.brief.avgSoundPlanning) throw new SfProjectCopyError("/source_eaca4c06e8e037afcc1d4287", '[avg] 原生终态必须来自冻结的 AVG 组装计划')
  if (runtimePackage.version === 1 && input.brief.intent.productType === 'ttrpg'
    && (runtimePackage.ttrpg?.campaign.version === 2) !== Boolean(input.brief.ttrpgOpen)) {
    throw new SfProjectCopyError("/source_6c89861e0ee08de43972a673", '[product-production-scheduler] terminal 跑团协议与冻结制作格式不一致')
  }
  const packageHash = await hashProductProductionValueV2(runtimePackage)
  if (packageArtifact.contentHash !== packageHash) throw new SfProjectCopyError("/source_44e27e75ba79549eade3a4f3", '[product-production-scheduler] package Artifact hash 不一致')
  let previousPackage: Parameters<typeof createProductBuildCompatibilityReportV1>[0]['previous'] = null
  let compatibilityReadSet: {
    priorBuilds: ProductBuildRecordV1[]
    baselineBuildId: number | null
    artifactKeys: string[]
    artifacts: ProductBuildArtifactRecordV1[]
  } | null = null
  if (build.parentBuildNumber != null) {
    const priorBuilds = (await db.productBuilds.where('productionId').equals(build.productionId).toArray())
      .filter(row => row.buildNumber < build.buildNumber)
      .sort((left, right) => left.id! - right.id!)
    for (const priorBuild of priorBuilds) {
      if (!await assertRecordInScope(input.scope, 'productBuilds', priorBuild, { owner: 'work' })) {
        throw new SfProjectCopyError("/source_20f4df205f424e2e052f0c06", '[product-production-scheduler] compatibility lineage Build owner 不一致')
      }
    }
    const selected = selectProductBuildCompatibilityBaselineV1({
      currentBuildNumber: build.buildNumber,
      parentBuildNumber: build.parentBuildNumber,
      priorBuilds,
    })
    compatibilityReadSet = { priorBuilds, baselineBuildId: null, artifactKeys: [], artifacts: [] }
    if (selected?.id != null) {
      const baseline = priorBuilds.find(row => row.id === selected.id)!
      const artifactKeys = [...new Set([terminalArtifactKeys.runtimePackage,
        ...(input.plan.productType === 'text-open-world' ? ['runtime.package'] : [])])]
      const parentArtifacts: ProductBuildArtifactRecordV1[] = []
      for (const artifactKey of artifactKeys) parentArtifacts.push(...await db.productBuildArtifacts
        .where('[buildId+artifactKey]').equals([baseline.id!, artifactKey]).toArray())
      parentArtifacts.sort((left, right) => left.id! - right.id!)
      for (const artifact of parentArtifacts) {
        if (!await assertRecordInScope(input.scope, 'productBuildArtifacts', artifact, { owner: 'work' })) {
          throw new SfProjectCopyError("/source_e9a821f1dc6dac8c663a9a33", '[product-production-scheduler] compatibility package Artifact owner 不一致')
        }
      }
      previousPackage = await resolveProductBuildCompatibilityPackageV1({
        production, build: baseline, artifacts: parentArtifacts,
      })
      compatibilityReadSet = { priorBuilds, baselineBuildId: baseline.id!, artifactKeys,
        artifacts: parentArtifacts }
    }
  }
  const avgAssembly=input.brief.avgAssembly??input.brief.avgVisualPlanning?.assembly??input.brief.avgSoundPlanning?.assembly
  if (avgAssembly && avgAssembly.basePackageHash !== (previousPackage?.packageHash ?? null)) throw new SfProjectCopyError("/source_2c391d4616756a459054c095", '[avg] 组装修订基线与实际 Build 谱系不一致')
  const compatibility = await createProductBuildCompatibilityReportV1({
    previous: previousPackage,
    current: { buildNumber: build.buildNumber, packageHash, runtimePackage },
  })
  const quality = parseProductBuildQualityReportV1(qualityArtifact.payloadJson)
  const qualityReportHash = await hashProductProductionValueV2(quality)
  if (qualityArtifact.contentHash !== qualityReportHash || quality.packageHash !== packageHash) {
    throw new SfProjectCopyError("/source_e636a694c77681f952d9eb14", '[product-production-scheduler] quality Artifact/package hash 不一致')
  }
  const ledger = parseLedger(build.budgetLedgerJson)
  if (!input.restoreImportedProofs) {
    const exceeded = buildLifetimeBudgetExceededFieldsV1({ ledger, plan: input.plan,
      brief: input.brief, controlEpoch: build.controlEpoch })
    if (exceeded.length > 0) throw ((sfErrorP08) => new SfProjectCopyError("/source_1c7be8e0cd83698599b0d783", `[product-production-scheduler] Build lifetime budget 不足:${sfErrorP08}`, {p0: sfErrorP08}))(`${(exceeded.join(','))}`)
  }
  const children = await childSnapshots(input.scope, build.id!, input.root.run.id)
  const taskReceipts = input.plan.tasks.map(task => {
    const child = children.get(task.taskKey)
    const entry = ledger.tasks[task.taskKey]
    if (!child?.projection.terminalReceiptHash || entry?.status !== 'settled'
      || entry.terminalReceiptHash !== child.projection.terminalReceiptHash) {
      throw ((sfErrorP07) => new SfProjectCopyError("/source_3f242a21124e3da2877a6f61", `[product-production-scheduler] terminal child receipt 未结算:${sfErrorP07}`, {p0: sfErrorP07}))(`${(task.taskKey)}`)
    }
    return { taskKey: task.taskKey, receiptHash: child.projection.terminalReceiptHash }
  })
  const completedGateIds = [...new Set(Object.values(ledger.tasks).flatMap(entry => entry.passedGateIds))].sort()
  const artifactReceipts = artifacts.map(row => ({
    artifactKey: row.artifactKey, version: row.version, contentHash: row.contentHash,
    producerReceiptHash: row.producerReceiptHash,
  }))
  const fallbackSummary = runtimePackage.version !== 1 || runtimePackage.textOpenWorldVNext == null
    ? []
    : parseTextOpenWorldModulesV1(runtimePackage.textOpenWorldVNext).presentation.mediaSlots
      .filter(slot => slot.assetKey == null)
      .map(slot => `媒资槽 ${slot.key} 使用${slot.kind}降级表现`)
      .sort()
  const manifest = {
    schema: 'storyforge.product-build-manifest' as const, version: 1 as const,
    productionKey: production.productionKey, buildNumber: build.buildNumber,
    briefRevision: build.briefRevision, briefHash: build.briefHash, planHash: build.planHash,
    controlEpoch: build.controlEpoch, runtimePackageHash: packageHash,
    artifactReceipts, completedGateIds, fallbackSummary,
  }
  const manifestHash = await hashProductProductionValueV2(manifest)
  const mediaBindings = (avgRuntimeStage(runtimePackage)?.assets ?? []).map(asset => {
    const artifact = artifacts.find(row => row.blobObjectId != null && row.contentHash === asset.blobContentHash
      && (runtimePackage.version === 1 || canonicalProductProductionJsonV2(JSON.parse(row.metadataJson)) === canonicalProductProductionJsonV2(asset)))
    if (!artifact || artifact.mimeType !== asset.mimeType || artifact.byteSize !== asset.byteSize) {
      throw ((sfErrorP06) => new SfProjectCopyError("/source_b2445f94c59968b8f8395a8c", `[product-production-scheduler] RuntimePackage 媒资未绑定 accepted Artifact:${sfErrorP06}`, {p0: sfErrorP06}))(`${(asset.assetKey)}`)
    }
    return { assetKey: asset.assetKey, artifactKey: artifact.artifactKey, blobContentHash: asset.blobContentHash }
  })
  const previewInput = {
    productionKey: production.productionKey, buildNumber: build.buildNumber,
    buildManifestHash: manifestHash, mediaBindings, fallbackSummary,
  }
  const preview = runtimePackage.version === 1
    ? input.restoreImportedProofs
      ? await verifyRestoredProductBuildPreviewManifestV1(build.previewManifestJson, { ...previewInput, runtimePackage }, { ttrpgProtocol: 2 })
      : await createProductBuildPreviewManifestV1({ ...previewInput, runtimePackage }, { ttrpgProtocol: 2 })
    : await createProductBuildPreviewManifestV2({ ...previewInput, runtimePackage })
  if (input.restoreImportedProofs && (manifestHash !== build.manifestHash
    || packageHash !== build.packageHash || preview.previewHash !== build.previewHash
    || qualityReportHash !== build.qualityReportHash)) {
    throw new SfProjectCopyError("/source_c5c9b6639ce4341fa788f029", '[product-production-scheduler] 导入复验不得改变已封存 Build 内容或清单')
  }
  const rootReceiptInput = {
    planHash: build.planHash, manifestHash, packageHash, qualityReportHash,
    controlEpoch: build.controlEpoch, budgetLedgerJson: build.budgetLedgerJson, artifacts,
  }
  const preserveImportedRoot = input.restoreImportedProofs === true && !!build.rootBudgetEvidenceJson
  let rootTerminalReceiptHash = await createProductBuildRootTerminalReceiptV1(rootReceiptInput)
  if (preserveImportedRoot) {
    await verifyStoredProductBuildRootBudgetEvidenceV1({ scope: input.scope, build, artifacts })
    rootTerminalReceiptHash = build.rootTerminalReceiptHash!
  }
  const importedPublishedOrigin = input.restoreImportedProofs && build.status === 'released' && production.productType === 'ttrpg'
    && await verifyImportedPublishedRootOriginV1({ scope: input.scope, production, build: { ...build, id: build.id! }, root: input.root, receiptInput: rootReceiptInput })
  if (importedPublishedOrigin) rootTerminalReceiptHash = build.rootTerminalReceiptHash!
  const rootBudgetEvidenceJson = preserveImportedRoot ? build.rootBudgetEvidenceJson
    : input.plan.productType === 'text-open-world'
      ? await createProductBuildRootBudgetEvidenceV1({ ...rootReceiptInput, expectedReceiptHash: rootTerminalReceiptHash })
      : undefined
  const importedRootReceipt = importedScopeReboundReceiptV1(input.root)
  const rootStepOutputHash = !importedRootReceipt && input.root.projection.state !== 'completed'
    ? await hashProductProductionValueV2({ manifestHash, taskReceipts }) : null
  const finishRoot = async (initial: AgentRunSnapshotV1, appendEvent: typeof append) => {
    let root = initial
    if (importedPublishedOrigin && root.projection.state === 'verifying') {
      // An interrupted import may have already committed its verification start.
      root = await appendEvent(input.scope, root, 'verification.accepted', { receiptHash: rootTerminalReceiptHash })
    } else if (importedRootReceipt) {
      const rootStep = root.projection.steps[ROOT_STEP_ID]
      if (rootStep?.status !== 'succeeded' || importedRootReceipt !== build.rootTerminalReceiptHash) {
        throw new SfProjectCopyError("/source_d40dda385fdb15fafc1fd852", '[product-production-scheduler] 导入 root 完成证据无法在新 scope 复验')
      }
      root = await appendEvent(input.scope, root, 'verification.started', {
        verifierSetVersion: importedPublishedOrigin ? 'product-production-root-published-origin-rebind-v1' : 'product-production-root-import-rebind-v1',
      })
      root = await appendEvent(input.scope, root, 'verification.accepted', { receiptHash: rootTerminalReceiptHash })
    } else if (root.projection.state !== 'completed') {
      root = await appendEvent(input.scope, root, 'step.succeeded', { stepId: ROOT_STEP_ID, attempt: 1, outputHash: rootStepOutputHash! })
      root = await appendEvent(input.scope, root, 'verification.started', { verifierSetVersion: 'product-production-root-v1' })
      root = await appendEvent(input.scope, root, 'verification.accepted', { receiptHash: rootTerminalReceiptHash })
    } else if (root.projection.terminalReceiptHash !== rootTerminalReceiptHash) {
      throw new SfProjectCopyError("/source_bb3f823f8da7a6e1bf7a8a67", '[product-production-scheduler] root Run terminal receipt 与 Build join 不一致')
    }
    return root
  }
  // Rebinding an existing imported seal retains its recoverable verification
  // checkpoints and original receipt. Only a new seal joins mutable fees.
  if (input.restoreImportedProofs) {
    await input.assertCommitAuthority?.()
    await finishRoot(input.root, append)
  }
  const commit = () => db.transaction('rw', input.restoreImportedProofs
    ? scopeTransactionTables(db.productBuilds, db.productProductions, db.productBuildArtifacts)
    : agentRunScopeTransactionTablesV1(input.root.run.id, db.productBuilds, db.productProductions, db.productBuildArtifacts,
        db.agentRuns, db.agentRunEvents, db.worlds, db.works), async () => {
    await input.assertCommitAuthority?.()
    const current = await db.productBuilds.get(build.id!)
    const currentProduction = await db.productProductions.get(production.id!)
    if (!current || !currentProduction || current.controlEpoch !== build.controlEpoch || current.planHash !== build.planHash
      || current.budgetLedgerJson !== build.budgetLedgerJson) {
      throw new SfProjectCopyError("/source_7f1274a1b948bfa27647fceb", '[product-production-scheduler] terminal commit CAS 已过期')
    }
    // The comparison was read outside this transaction. A stopped/changed
    // baseline or a concurrently replaced package must not freeze an obsolete
    // compatibility report; retain the exact selection and payload read set.
    if (compatibilityReadSet) {
      const currentPriorBuilds = (await db.productBuilds.where('productionId').equals(build.productionId).toArray())
        .filter(row => row.buildNumber < build.buildNumber)
        .sort((left, right) => left.id! - right.id!)
      const currentBaselineArtifacts: ProductBuildArtifactRecordV1[] = []
      if (compatibilityReadSet.baselineBuildId != null) {
        for (const artifactKey of compatibilityReadSet.artifactKeys) {
          currentBaselineArtifacts.push(...await db.productBuildArtifacts.where('[buildId+artifactKey]')
            .equals([compatibilityReadSet.baselineBuildId, artifactKey]).toArray())
        }
        currentBaselineArtifacts.sort((left, right) => left.id! - right.id!)
      }
      if (canonicalProductProductionJsonV2(currentPriorBuilds)
          !== canonicalProductProductionJsonV2(compatibilityReadSet.priorBuilds)
        || canonicalProductProductionJsonV2(currentBaselineArtifacts)
          !== canonicalProductProductionJsonV2(compatibilityReadSet.artifacts)) {
        throw new SfProjectCopyError("/source_1c76777a60b0d5e22c5791b3", '[product-production-scheduler] compatibility baseline CAS 已过期')
      }
    }
    const currentArtifacts = (await db.productBuildArtifacts.where('buildId').equals(build.id!).toArray())
      .filter(row => row.controlEpoch === build.controlEpoch && (row.status === 'accepted' || row.status === 'carried-forward'))
    if (currentArtifacts.length !== artifacts.length) throw new SfProjectCopyError("/source_1df22a52f932b6cc8e83e6ba", '[product-production-scheduler] terminal commit Artifact 集合变化')
    if (!input.restoreImportedProofs) {
      // The new root events and Build seal share one IndexedDB transaction.
      // A late charge that invalidates this read set commits neither half.
      const root = await Dexie.Promise.resolve(readVerifiedAgentRunInTransactionV1(input.scope, input.root.run.id))
      if (root.projection.lastSequence !== input.root.projection.lastSequence
        || root.run.contractHash !== input.root.run.contractHash || root.run.productBuildId !== build.id) {
        throw new SfProjectCopyError("/source_e6daa822937444ed22af94d5", '[product-production-scheduler] terminal root Run CAS 已过期')
      }
      const appendAtomic: typeof append = (scope, snapshot, type, payload) => (
        Dexie.Promise.resolve(appendAgentRunEventWithSettlementInTransactionV1({
          scope, snapshot, workspaceDirty: true,
          event: parseAgentRunEventV1({
            version: 1, runId: snapshot.run.id, sequence: snapshot.projection.lastSequence + 1,
            generation: snapshot.projection.generation, projectId: snapshot.run.projectId,
            worldGroupId: snapshot.run.worldGroupId ?? null, contractHash: snapshot.run.contractHash,
            type, payload, createdAt: Date.now(),
          }),
        }))
      )
      await Dexie.Promise.resolve(finishRoot(root, appendAtomic))
    }
    // TTRPG preserves its published Build envelope during proof recovery.
    // Other products retain their existing receipt-rebinding lifecycle.
    if (current.status === 'released' && production.productType === 'ttrpg') {
      if (canonicalProductProductionJsonV2(current) !== canonicalProductProductionJsonV2(build)
        || current.manifestHash !== manifestHash || current.packageHash !== packageHash || current.previewHash !== preview.previewHash
        || current.qualityReportHash !== qualityReportHash || current.rootTerminalReceiptHash !== rootTerminalReceiptHash
        || current.manifestJson !== canonicalProductProductionJsonV2(manifest)
        || current.previewManifestJson !== canonicalProductProductionJsonV2(preview)
        || current.qualityReportJson !== canonicalProductProductionJsonV2(quality)
        || current.compatibilityJson !== canonicalProductProductionJsonV2(compatibility)
        || canonicalProductProductionJsonV2([...currentArtifacts].sort((a,b) => a.artifactKey.localeCompare(b.artifactKey) || a.version-b.version)) !== canonicalProductProductionJsonV2(artifacts)) {
        throw new SfProjectCopyError("/source_0a5beaf47d95fa899b662920", '[product-production-scheduler] 已发布 Build 的封存内容不一致，只读复验不得改写')
      }
      return // Reconfirm imported Run evidence while preserving every published Build/Production byte.
    }
    const packageQualityReady = quality.playable && quality.releaseReady
      && quality.hardGateResults.every(gate => gate.passed)
    // A commercial Build is playable after package QA, but it is not release
    // ready until the latest real-browser performance receipt passes. The
    // receipt service performs that later, evidence-bound promotion.
    const releaseReady = packageQualityReady && input.brief.qualityProfile !== 'commercial-candidate'
    await db.productBuilds.update(build.id!, {
      status: input.restoreImportedProofs ? current.status : releaseReady ? 'release-ready' : 'preview-ready',
      // A proof-only local rebind must not invalidate frozen child authorization.
      stateRevision: preserveImportedRoot ? current.stateRevision : current.stateRevision + 1,
      manifestJson: canonicalProductProductionJsonV2(manifest), manifestHash, packageHash,
      previewManifestJson: canonicalProductProductionJsonV2(preview), previewHash: preview.previewHash,
      qualityReportJson: canonicalProductProductionJsonV2(quality), qualityReportHash,
      compatibilityJson: canonicalProductProductionJsonV2(compatibility),
      rootTerminalReceiptHash,
      ...(rootBudgetEvidenceJson === undefined ? {} : { rootBudgetEvidenceJson }),
      completedAt: input.restoreImportedProofs ? current.completedAt : Date.now(),
      updatedAt: Date.now(),
    })
    await db.productProductions.update(production.id!, {
      status: input.restoreImportedProofs ? currentProduction.status : 'preview-ready',
      stateRevision: currentProduction.stateRevision + 1, updatedAt: Date.now(),
    })
  })
  if (input.restoreImportedProofs) await commit()
  else await withAgentRunMutationLockV1(input.root.run.id, commit)
  return rootTerminalReceiptHash
}

export async function projectProductProductionSchedulerV1(input: {
  scope: WorkspaceScope
  productionId: number
  suppliedPlan?: ProductProductionPlanV3
}): Promise<ProductProductionSchedulerProjectionV1> {
  const scope = await resolveScope({ scope: input.scope })
  const current = await currentProductionBuild(scope, input.productionId)
  let plan: ProductProductionPlanV3 | null = null
  try {
    plan = input.suppliedPlan
      ? parseProductProductionPlanV3(input.suppliedPlan, current.brief, current.briefRow.briefHash)
      : parseProductProductionPlanV3(current.build.planJson, current.brief, current.briefRow.briefHash)
  } catch { plan = null }
  const build = current.build
  const ledger = parseLedger(build.budgetLedgerJson)
  const rootRunId = ledger.rootRunId
  const root: AgentRunSnapshotV1 | null = rootRunId == null ? null : await readAgentRunV1(scope, rootRunId)
  const children = root ? await childSnapshots(scope, build.id!, root.run.id) : new Map<string, AgentRunSnapshotV1>()
  const completed = new Map<string, string>()
  for (const [taskKey, child] of children) {
    if (child.projection.state === 'completed' && child.projection.terminalReceiptHash) {
      completed.set(taskKey, child.projection.terminalReceiptHash)
    }
  }
  const recordedTaskFailures = textAdventureTaskFailures(build.failureJson)
  const tasks = await Promise.all((plan?.tasks ?? []).map(async task => {
    const child = children.get(task.taskKey)
    const recordedFailure = recordedTaskFailures.get(task.taskKey)
    const failureDetail = typeof recordedFailure?.detail === 'string'
      ? recordedFailure.detail.slice(0, 500) : null
    const dependenciesReady = task.requiredReceipts.every(edge => {
      const receipt = completed.get(edge.taskKey)
      return !!receipt && (edge.receiptHash == null || edge.receiptHash === receipt)
    })
    let status: ProductProductionTaskProjectionV1['status'] = dependenciesReady ? 'ready' : 'waiting'
    let blocker: string | null = null
    let recoveryCheckAt: number | null = null
    if (child) {
      const step = child.projection.steps[task.taskKey]
      if (child.contract.scope.productProduction?.controlEpoch !== build.controlEpoch) status = 'stale'
      else if (child.projection.state === 'completed') status = 'completed'
      else if (importedScopeReboundReceiptV1(child)) {
        status = 'verification-required'
        blocker = getProjectCopy().text('/source_dda329f0097d0e493dd2e0a4')
      }
      else if (['failed', 'cancelled', 'recovery_required', 'paused'].includes(child.projection.state)) {
        status = 'blocked'
        blocker = failureDetail ?? step?.failureCode ?? `run-${child.projection.state}`
      } else if (step?.status === 'failed' && !permitsAutomaticTaskRetry(step.failureCode)) {
        status = 'blocked'
        blocker = failureDetail ?? step.failureCode ?? 'task-executor-failed'
      } else if (step?.status === 'failed' && permitsAutomaticTaskRetry(step.failureCode)
        && step.attempt < task.maxAttempts) {
        status = 'retry-ready'
        blocker = failureDetail ?? step.failureCode ?? 'task-executor-failed'
      } else {
        status = 'running'
        const lastDurableEventAt = child.events[child.events.length - 1]?.createdAt
          ?? child.run.updatedAt
        recoveryCheckAt = lastDurableEventAt + task.timeoutMs + ABANDONED_TASK_GRACE_MS
      }
    }
    const latestEvent = child?.events[child.events.length - 1]
    return {
      taskKey: task.taskKey, lane: task.lane, status,
      runId: child?.run.id ?? null, attempt: child?.projection.steps[task.taskKey]?.attempt ?? 0,
      terminalReceiptHash: child?.projection.terminalReceiptHash ?? null, blocker, recoveryCheckAt,
      latestDurableBoundary: latestEvent ? durableBoundaryFromEventV1(latestEvent) : null,
      checkpoint: child ? await projectTaskCheckpointV1(scope, child) : null,
      steps: child ? projectTaskStepsV1(child) : [],
    }
  }))
  // Build-lifetime accounting includes every terminal attempt, including
  // failed retries and previous recovery epochs. Current task projection is
  // intentionally not a source of budget truth.
  const usage = projectProductProductionRecordedUsageV1(build.budgetLedgerJson)
  return {
    productionId: input.productionId, buildId: build.id!, buildNumber: build.buildNumber,
    buildStatus: build.status, controlEpoch: build.controlEpoch, planHash: build.planHash,
    rootRunId: root?.run.id ?? null, terminal: root?.projection.state === 'completed',
    importedProofRecoveryRequired: [...children.values()].some(child => importedScopeReboundReceiptV1(child) != null),
    budget: { usage, limits: structuredClone(current.brief.productionBudget) }, tasks,
  }
}

function importedScopeReboundReceiptV1(snapshot: AgentRunSnapshotV1): string | null {
  const last = snapshot.events[snapshot.events.length - 1]
  if (snapshot.projection.state !== 'running'
    || last?.type !== 'verification.staled'
    || last.payload.reason !== 'project-import-scope-rebound'
    || !isSha256Hash(last.payload.previousReceiptHash)
    || Object.values(snapshot.projection.steps).some(step => step.status !== 'succeeded')) {
    return null
  }
  return last.payload.previousReceiptHash
}

async function revalidateImportedCheckpointedTaskV1(input: {
  scope: WorkspaceScope
  buildId: number
  controlEpoch: number
  expectedBuildControlEpoch: number
  task: ProductProductionPlanTaskV3
  snapshot: AgentRunSnapshotV1
  candidate: ResumeCandidateV1
  historicalOrigin?: boolean
}): Promise<AgentRunSnapshotV1 | null> {
  const previousReceiptHash = importedScopeReboundReceiptV1(input.snapshot)
  if (!previousReceiptHash) return null
  const candidateHash = await hashProductProductionValueV2(input.candidate.result)
  const receiptHash = await hashProductProductionValueV2({
    schema: 'storyforge.product-production-task-receipt', version: 1,
    taskKey: input.task.taskKey, attempt: input.candidate.attempt,
    inputHash: input.candidate.inputHash, candidateHash,
    passedGateIds: input.candidate.result.passedGateIds,
    usage: input.candidate.result.usage,
    controlEpoch: input.controlEpoch,
  })
  const build = await db.productBuilds.get(input.buildId)
  const parsedLedger = build == null ? null : parseLedger(build.budgetLedgerJson)
  const ledger = parsedLedger?.tasks[input.task.taskKey]
  const originAttempt = input.historicalOrigin ? parsedLedger?.attempts.find(a => a.controlEpoch === input.controlEpoch
    && a.runId === input.snapshot.run.id && a.taskKey === input.task.taskKey && a.attempt === input.candidate.attempt) : null
  const rows = build == null ? [] : (await db.productBuildArtifacts
    .where('buildId').equals(input.buildId).toArray())
    .filter(row => row.controlEpoch === input.controlEpoch
      && (input.historicalOrigin ? row.status === 'invalid' && row.carriedFrom === null : row.status === 'accepted')
      && input.task.outputArtifactKeys.includes(row.artifactKey))
  const expectedKeys = [...input.task.outputArtifactKeys].sort()
  const actualKeys = rows.map(row => row.artifactKey).sort()
  // A matching producer/receipt cannot bless an edited Artifact envelope.
  // Compare the restored rows with the exact checkpoint that was signed.
  const expectedArtifacts = new Map(await Promise.all(input.candidate.result.artifacts.map(async artifact => [
    artifact.artifactKey,
    {
      kind: artifact.kind, requirementKey: artifact.requirementKey ?? null,
      mediaKind: artifact.mediaKind ?? null,
      payloadJson: canonicalProductProductionJsonV2(artifact.payload),
      metadataJson: canonicalProductProductionJsonV2(artifact.metadata ?? {}),
      qualityJson: canonicalProductProductionJsonV2(artifact.quality ?? {}),
      rightsJson: canonicalProductProductionJsonV2(artifact.rights ?? {}),
      contentHash: artifact.contentHash ?? await hashProductProductionValueV2(artifact.payload),
      // Import remaps the Blob's local ID. Its bytes were independently
      // verified above; identity is the hash/MIME/size, not that old locator.
      mimeType: artifact.mimeType ?? null,
      byteSize: artifact.byteSize ?? new TextEncoder().encode(canonicalProductProductionJsonV2(artifact.payload)).byteLength,
    },
  ] as const)))
  const boundary = input.snapshot.contract.scope.productProduction
  const ledgerMatches = input.historicalOrigin ? originAttempt?.outcome === 'settled' && originAttempt.usageKnown
    && originAttempt.idempotencyKey === input.candidate.inputHash && originAttempt.errorCode === null
    && canonicalProductProductionJsonV2(originAttempt.usage) === canonicalProductProductionJsonV2(input.candidate.result.usage)
    : ledger?.status === 'settled' && ledger.runId === input.snapshot.run.id && ledger.attempt === input.candidate.attempt
      && ledger.idempotencyKey === input.candidate.inputHash && ledger.candidateHash === candidateHash
      && ledger.terminalReceiptHash === receiptHash && ledger.errorCode === null
      && canonicalProductProductionJsonV2(ledger.passedGateIds) === canonicalProductProductionJsonV2(input.candidate.result.passedGateIds)
      && canonicalProductProductionJsonV2(ledger.usage) === canonicalProductProductionJsonV2(input.candidate.result.usage)
  if (!build || build.controlEpoch !== input.expectedBuildControlEpoch
    || !input.historicalOrigin && parseProductProductionPlanV3(build.planJson).controlEpoch !== input.controlEpoch
    || input.snapshot.run.productBuildId !== input.buildId || boundary?.productBuildId !== input.buildId
    || boundary.controlEpoch !== input.controlEpoch || boundary.taskKey !== input.task.taskKey
    || input.snapshot.run.parentRelation !== `task:${input.task.taskKey}`
    || candidateHash !== input.candidate.candidateHash
    || receiptHash !== previousReceiptHash
    || !ledgerMatches
    || rows.length !== expectedKeys.length
    || expectedKeys.some((key, index) => key !== actualKeys[index])
    || rows.some(row => row.producerRunId !== input.snapshot.run.id
      || row.producerReceiptHash !== receiptHash
      || row.inputHash !== input.candidate.inputHash
      || (row.blobObjectId != null) !== (input.candidate.result.artifacts
        .find(artifact => artifact.artifactKey === row.artifactKey)?.blobObjectId != null)
      || Object.entries(expectedArtifacts.get(row.artifactKey) ?? {}).some(([key, value]) => (
        row[key as keyof ProductBuildArtifactRecordV1] !== value
      )))) {
    throw ((sfErrorP05) => new SfProjectCopyError("/source_6937e7946588f061425745b4", `[product-production-scheduler] 导入 task 完成证据无法在新 scope 复验:${sfErrorP05}`, {p0: sfErrorP05}))(`${(input.task.taskKey)}`)
  }
  let snapshot = await append(input.scope, input.snapshot, 'verification.started', {
    verifierSetVersion: 'product-production-task-import-rebind-v1',
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash })
  return snapshot
}

async function revalidateImportedCarriedTaskV1(input: {
  productType: ProductProductionPlanV3['productType']
  scope: WorkspaceScope
  buildId: number
  controlEpoch: number
  expectedBuildControlEpoch: number
  task: ProductProductionPlanTaskV3
  snapshot: AgentRunSnapshotV1
  dependencies: Array<{ taskKey: string; receiptHash: string }>
  candidateHash: string
  outputs: ProductBuildArtifactRecordV1[]
}): Promise<AgentRunSnapshotV1 | null> {
  const previousReceiptHash = importedScopeReboundReceiptV1(input.snapshot)
  if (!previousReceiptHash) return null
  const build = await db.productBuilds.get(input.buildId)
  const preserveOrigin = build != null && (await db.productProductions.get(build.productionId))?.productType === 'ttrpg'
  const ledger = build == null ? null : parseLedger(build.budgetLedgerJson).tasks[input.task.taskKey]
  // Import restores the sealed execution, not a new run of today's Skill.
  const executionIdentityHash = await frozenProductProductionTaskExecutionIdentityHashV1(
    input.task, input.snapshot,
  )
  const receiptInput = {
    taskKey: input.task.taskKey, inputHash: ledger?.idempotencyKey ?? '',
    candidateHash: input.candidateHash, dependencies: input.dependencies,
    passedGateIds: input.task.acceptanceGateIds,
    controlEpoch: input.controlEpoch,
  }
  const receiptHash = ledger == null ? '' : input.productType === 'text-open-world'
    ? await hashProductProductionCarriedReceiptV1(receiptInput)
    : await hashProductProductionValueV2({
        schema: 'storyforge.product-production-carried-task-receipt', version: 1,
        ...receiptInput, executionIdentityHash,
      })
  const step = input.snapshot.projection.steps[input.task.taskKey]
  if (!build || build.controlEpoch !== input.expectedBuildControlEpoch
    || parseProductProductionPlanV3(build.planJson).controlEpoch !== input.controlEpoch
    || receiptHash !== previousReceiptHash
    || ledger?.status !== 'settled'
    || ledger.runId !== input.snapshot.run.id
    || ledger.attempt !== 1
    || ledger.candidateHash !== input.candidateHash
    || ledger.terminalReceiptHash !== receiptHash
    || ledger.errorCode !== null
    || canonicalProductProductionJsonV2(ledger.passedGateIds)
      !== canonicalProductProductionJsonV2(input.task.acceptanceGateIds)
    || canonicalProductProductionJsonV2(ledger.usage) !== canonicalProductProductionJsonV2(zeroUsage())
    || step?.status !== 'succeeded' || step.attempt !== 1
    || step.candidateHash != null || step.outputHash !== input.candidateHash
    || input.outputs.length !== input.task.outputArtifactKeys.length
    || new Set(input.outputs.map(row => row.artifactKey)).size !== input.outputs.length
    || input.outputs.some(row => !input.task.outputArtifactKeys.includes(row.artifactKey)
      || preserveOrigin && (row.carriedFrom == null || !isSha256Hash(row.producerReceiptHash ?? '')))) {
    throw ((sfErrorP04) => new SfProjectCopyError("/source_3440891b1eb666ca7834455b", `[product-production-scheduler] 导入 carried task 完成证据无法在新 scope 复验:${sfErrorP04}`, {p0: sfErrorP04}))(`${(input.task.taskKey)}`)
  }
  let snapshot = await append(input.scope, input.snapshot, 'verification.started', {
    verifierSetVersion: 'product-production-carried-task-import-rebind-v1',
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash })
  return snapshot
}

async function revalidateImportedProductionTasksV1(input: {
  assertCommitAuthority?: () => Promise<void>
  scope: WorkspaceScope
  current: Awaited<ReturnType<typeof currentProductionBuild>>
  plan: ProductProductionPlanV3
  children: Map<string, AgentRunSnapshotV1>
  importedOnly: boolean
  requiredTaskKeys?: ReadonlySet<string>
}): Promise<void> {
  const importedOnly = input.importedOnly
  const {scope, current, plan, children} = input
  const proofControlEpoch = plan.controlEpoch
  const artifacts = (await db.productBuildArtifacts.where('buildId').equals(current.build.id!).toArray())
    .filter(row => row.controlEpoch === proofControlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward'))
  // A candidate hash binds declared content hashes; independently verify the
  // restored content and physical media before signing any recovered child.
  for (const row of artifacts) {
    if (!await assertRecordInScope(scope, 'productBuildArtifacts', row, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_05ffcf984c4e70ec21b9714e", '[product-production-scheduler] 导入 Artifact 跨 Work')
    }
    if (row.blobObjectId != null) {
      if (!row.mimeType) throw new SfProjectCopyError("/source_bfd042e462baeb489b18f3da", '[product-production-scheduler] 导入媒资缺少 MIME')
      await readMediaBlobObjectData({
        scope, blobObjectId: row.blobObjectId,
        expected: { contentHash: row.contentHash, mimeType: row.mimeType, byteSize: row.byteSize },
      })
    } else {
      await assertProductBuildArtifactContentHashV1(row)
    }
  }
  if (current.production.productType === 'ttrpg') await recoverImportedTtrpgOriginProducersV1({ assertCommitAuthority: input.assertCommitAuthority, scope,buildId: current.build.id!,controlEpoch: current.build.controlEpoch,plan })
  let progressed = true
  while (progressed) {
    progressed = false
    const completed = new Map([...children].flatMap(([taskKey, snapshot]) => (
      snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash
        ? [[taskKey, snapshot.projection.terminalReceiptHash] as const] : []
    )))
    for (const task of plan.tasks) {
      if (input.requiredTaskKeys && !input.requiredTaskKeys.has(task.taskKey)) continue
      const snapshot = children.get(task.taskKey)
      if (!snapshot || snapshot.projection.state === 'completed'
        || (importedOnly && !importedScopeReboundReceiptV1(snapshot))
        || task.dependsOn.some(dependency => !completed.has(dependency))) continue
      await input.assertCommitAuthority?.()
      const outputs = (await db.productBuildArtifacts
        .where('buildId').equals(current.build.id!).toArray())
        .filter(row => row.controlEpoch === proofControlEpoch
          && task.outputArtifactKeys.includes(row.artifactKey)
          && (row.status === 'accepted' || row.status === 'carried-forward'))
      // Reuse and author-import Runs sign the candidate in the ledger while
      // preserving the Artifact's original producer/input provenance. Their
      // accepted outputs need not have a model checkpoint, either.
      const syntheticCarry = snapshot.events.some(event => event.type === 'verification.started'
        && event.payload.verifierSetVersion === 'product-production-carried-task-v1')
      let recovered: AgentRunSnapshotV1 | null = null
      if (!syntheticCarry && outputs.every(row => row.status === 'accepted')) {
        const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, snapshot.run.id)
        if (!checkpoint?.resumePayload) {
          throw ((sfErrorP03) => new SfProjectCopyError("/source_9e37447647f88a377192de74", `[product-production-scheduler] 导入 task 缺少可复验 checkpoint:${sfErrorP03}`, {p0: sfErrorP03}))(`${(task.taskKey)}`)
        }
        recovered = await revalidateImportedCheckpointedTaskV1({
          scope,
          buildId: current.build.id!,
          controlEpoch: proofControlEpoch,
          expectedBuildControlEpoch: current.build.controlEpoch,
          task,
          snapshot,
          candidate: parseResumeCandidate(
            checkpoint.resumePayload,
            task,
            proofControlEpoch,
            await readTextOpenWorldCreatorMediaTaskBudgetV1({ scope, buildId: current.build.id!, task }),
          ),
        })
      } else if (syntheticCarry) {
        const candidateHash = await hashProductProductionValueV2(outputs.map(row => ({
          artifactKey: row.artifactKey,
          contentHash: row.contentHash,
          carriedFrom: row.carriedFrom,
          parentArtifactHash: row.parentArtifactHash,
        })).sort((left, right) => left.artifactKey.localeCompare(right.artifactKey)))
        recovered = await revalidateImportedCarriedTaskV1({
          productType: plan.productType,
          scope,
          buildId: current.build.id!,
          controlEpoch: proofControlEpoch,
          expectedBuildControlEpoch: current.build.controlEpoch,
          task,
          snapshot,
          dependencies: task.dependsOn.map(taskKey => ({
            taskKey,
            receiptHash: completed.get(taskKey)!,
          })),
          candidateHash,
          outputs,
        })
      }
      if (!recovered) {
        throw ((sfErrorP02) => new SfProjectCopyError("/source_0bfb20ba014c672944237d8d", `[product-production-scheduler] 导入 task 不是单一可复验完成证据:${sfErrorP02}`, {p0: sfErrorP02}))(`${(task.taskKey)}`)
      }
      children.set(task.taskKey, recovered)
      progressed = true
    }
  }
  if ([...children].some(([key, child]) => (!input.requiredTaskKeys || input.requiredTaskKeys.has(key))
    && (importedOnly ? importedScopeReboundReceiptV1(child) != null
      : child.projection.state !== 'completed' || !child.projection.terminalReceiptHash))) {
    throw new SfProjectCopyError("/source_611174f343c0e609699367be", '[product-production-scheduler] 导入 task 依赖闭包无法完成本地复验')
  }
}


/** Restore only already-completed imported chat tasks before an author command
 * advances the epoch. Never complete the root, retry a failed task, or invoke a
 * provider. The normal execution-binding check still decides later reuse. */
export async function recoverImportedChatProductionPrefixV1(input: {
  scope: WorkspaceScope
  productionId: number
  expectedStateRevision: number
}): Promise<void> {
  const production = await db.productProductions.get(input.productionId)
  if (!production || production.productType !== 'character-interaction') return
  const current = await currentProductionBuild(input.scope, input.productionId)
  if (current.brief.characterChat?.version !== 3) return
  if (current.production.stateRevision !== input.expectedStateRevision) {
    throw new SfProjectCopyError("/source_41f89a5cfbcba8a9b1446153", '[product-production-scheduler] 导入复验的作者命令已过期')
  }
  const ledger = parseLedger(current.build.budgetLedgerJson)
  if (ledger.rootRunId == null) return
  const children = await childSnapshots(input.scope, current.build.id!, ledger.rootRunId)
  if (![...children.values()].some(snapshot => importedScopeReboundReceiptV1(snapshot))) return
  const plan = parseProductProductionPlanV3(current.build.planJson, current.brief, current.briefRow.briefHash)
  if (plan.controlEpoch !== current.build.controlEpoch
    || await hashProductProductionValueV2(plan) !== current.build.planHash) {
    throw new SfProjectCopyError("/source_bdf8c453837556c6470283f0", '[product-production-scheduler] 导入复验的 Plan/epoch 不一致')
  }
  await readProductProductionBuildWorldScopeV1({ ...input, buildId: current.build.id!, brief: current.brief })
  await revalidateImportedChatHistoricalProducersV1({scope: input.scope, current, plan, ledger})
  await revalidateImportedProductionTasksV1({scope: input.scope, current, plan, children, importedOnly: true})
}

async function revalidateImportedChatHistoricalProducersV1(input: {
  assertCommitAuthority?: () => Promise<void>
  scope: WorkspaceScope
  current: Awaited<ReturnType<typeof currentProductionBuild>>
  plan: ProductProductionPlanV3
  ledger: SchedulerLedgerV2
}): Promise<void> {
  const {scope, current, plan, ledger} = input
  const build = {...current.build, id: current.build.id!}
  const allBuildRows = await db.productBuildArtifacts.where('buildId').equals(build.id).toArray()
  const origins = new Map(allBuildRows.filter(row => row.controlEpoch < build.controlEpoch
    && row.status === 'invalid' && row.carriedFrom === null && row.producerRunId != null)
    .map(row => [row.producerRunId!, row]))
  const verified: Array<{snapshot: AgentRunSnapshotV1; receiptHash: string}> = []
  // Verify every historical witness before adding any recovery event. A
  // missing paid attempt or edited old candidate must never be bypassed by
  // re-signing only today's synthetic carry runs.
  for (const [runId, anchor] of origins) {
    const snapshot = await readAgentRunV1(scope, runId)
    const receiptHash = importedScopeReboundReceiptV1(snapshot)
    if (!receiptHash) continue
    const task = plan.tasks.find(task => snapshot.run.parentRelation === `task:${task.taskKey}`)
    if (!task) throw new SfProjectCopyError("/source_1e7cce347eb2f0d4ef0d5ea3", '[product-production-scheduler] 导入历史 producer 缺少 task')
    const proof = await verifyImportedHistoricalProductProductionTaskV1({scope, build, task, anchor, allBuildRows})
    const attempts = ledger.attempts.filter(attempt => attempt.runId === runId && attempt.attempt === proof.attempt)
    if (attempts.length !== 1 || attempts[0].controlEpoch !== anchor.controlEpoch
      || attempts[0].taskKey !== task.taskKey || attempts[0].attempt !== proof.attempt
      || attempts[0].idempotencyKey !== proof.inputHash || attempts[0].outcome !== 'settled'
      || !attempts[0].usageKnown || attempts[0].errorCode !== null
      || canonicalProductProductionJsonV2(attempts[0].usage) !== canonicalProductProductionJsonV2(proof.usage)
      || proof.receiptHash !== receiptHash) {
      throw ((sfErrorP0) => new SfProjectCopyError("/source_8c22e3cd366bd7aeabef125d", `[product-production-scheduler] 导入历史 producer 结算证据不闭合:${sfErrorP0}`, {p0: sfErrorP0}))(`${(task.taskKey)}`)
    }
    verified.push({snapshot, receiptHash})
  }
  for (const proof of verified) {
    await input.assertCommitAuthority?.()
    const snapshot = await append(scope, proof.snapshot, 'verification.started', {
      verifierSetVersion: 'product-production-task-import-rebind-v1',
    })
    await append(scope, snapshot, 'verification.accepted', {receiptHash: proof.receiptHash})
  }
}

async function verifiedLegacyChatAuthorGateNoChargeV1(input: {
  scope: WorkspaceScope
  build: ProductBuildRecordV1
  plan: ProductProductionPlanV3
  attempt: LedgerAttemptV2
}): Promise<boolean> {
  const {attempt, build, scope} = input
  const task = input.plan.tasks.find(task => task.taskKey === attempt.taskKey)
  if (attempt.taskKey !== 'content.chat-author-gate' || attempt.outcome !== 'failed'
    || attempt.usage !== null || attempt.errorCode !== 'task-executor-failed'
    || !task || task.executionMode !== 'deterministic' || costBearing(task)
    || attempt.controlEpoch >= build.controlEpoch) return false
  const snapshot = await readAgentRunV1(scope, attempt.runId)
  const boundary = snapshot.contract.scope.productProduction
  const step = snapshot.projection.steps[attempt.taskKey]
  return snapshot.run.productBuildId === build.id && snapshot.run.parentRunId != null
    && snapshot.run.parentRelation === `task:${attempt.taskKey}`
    && boundary != null && boundary.productBuildId === build.id && boundary.buildNumber === build.buildNumber
    && boundary.controlEpoch === attempt.controlEpoch && boundary.taskKey === attempt.taskKey
    && snapshot.run.status === 'failed' && snapshot.projection.state === 'failed'
    && step?.status === 'failed' && step.attempt === attempt.attempt
    && snapshot.events.some(event => event.type === 'step.failed'
      && event.payload.stepId === attempt.taskKey && event.payload.attempt === attempt.attempt
      && event.payload.code === attempt.errorCode)
    && !snapshot.events.some(event => ['model.requested', 'model.responded', 'tool.called', 'tool.returned',
      'candidate.persisted', 'verification.accepted'].includes(event.type))
}

async function recoverImportedChatProductionProofsV1(input: {
  assertCommitAuthority?: () => Promise<void>
  scope: WorkspaceScope
  productionId: number
}): Promise<ProductProductionSchedulerProjectionV1> {
  const scope = await resolveScope({ scope: input.scope })
  const current = await currentProductionBuild(scope, input.productionId)
  const chatV3 = current.brief.intent.productType === 'character-interaction'
    && current.brief.characterChat?.version === 3
  if (!chatV3 && !['text-adventure', 'text-open-world'].includes(current.brief.intent.productType)) {
    throw new SfProjectCopyError("/source_acfe8ba3a63c3f86371c0173", '[product-production-scheduler] 当前产品不支持导入生产证明复验')
  }
  if (!['preview-ready', 'release-ready', 'released'].includes(current.build.status)) {
    throw new SfProjectCopyError("/source_f5e211e7261a6f1413272766", '[product-production-scheduler] 只有已封存的导入 Build 可以执行本地证明复验')
  }
  const plan = parseProductProductionPlanV3(
    current.build.planJson,
    current.brief,
    current.briefRow.briefHash,
  )
  const ledger = parseLedger(current.build.budgetLedgerJson)
  if (ledger.rootRunId == null) {
    throw new SfProjectCopyError("/source_713285fb3378b490cfcd9a23", '[product-production-scheduler] 导入 Build 缺少已结算 root/预算证明')
  }
  for (const attempt of ledger.attempts.filter(attempt => !attempt.usageKnown && attempt.resolution == null)) {
    // Older chat Builds recorded the deterministic author-choice pause with
    // null usage. Prove that exact failed gate never dispatched anything; keep
    // the original ledger and failure intact. Paid unknown requests still block.
    if (!chatV3 || !await verifiedLegacyChatAuthorGateNoChargeV1({scope, build: current.build, plan, attempt})) {
      throw new SfProjectCopyError("/source_713285fb3378b490cfcd9a23", '[product-production-scheduler] 导入 Build 缺少已结算 root/预算证明')
    }
  }
  let root = await readAgentRunV1(scope, ledger.rootRunId)
  if (root.projection.state !== 'completed' && !importedScopeReboundReceiptV1(root)) {
    throw new SfProjectCopyError("/source_0e51fe3d97b6c6d6eedb6467", '[product-production-scheduler] root 不是可复验的导入完成态')
  }
  const children = await childSnapshots(scope, current.build.id!, root.run.id)
  if (children.size !== plan.tasks.length) {
    throw new SfProjectCopyError("/source_21ef780ee0cc68b2e3d05c88", '[product-production-scheduler] 导入 Build 的 task Run 集合不完整')
  }
  if (chatV3) {
    if (plan.controlEpoch !== current.build.controlEpoch
      || await hashProductProductionValueV2(plan) !== current.build.planHash) {
      throw new SfProjectCopyError("/source_bdf8c453837556c6470283f0", '[product-production-scheduler] 导入复验的 Plan/epoch 不一致')
    }
    await readProductProductionBuildWorldScopeV1({...input, scope, buildId: current.build.id!, brief: current.brief})
    await revalidateImportedChatHistoricalProducersV1({scope, current, plan, ledger, assertCommitAuthority: input.assertCommitAuthority})
  }
  await revalidateImportedProductionTasksV1({scope, current, plan, children, importedOnly: false, assertCommitAuthority: input.assertCommitAuthority})
  root = await readAgentRunV1(scope, root.run.id)
  await compileTerminalBuild({
    scope,
    productionId: input.productionId,
    buildId: current.build.id!,
    root,
    plan,
    brief: current.brief,
    restoreImportedProofs: true, assertCommitAuthority: input.assertCommitAuthority,
  })
  return projectProductProductionSchedulerV1({ scope, productionId: input.productionId })
}


/** Reconfirm the actual historical byte producer before the imported current reuse Run. */
async function recoverImportedTtrpgOriginProducersV1(input: {
  assertCommitAuthority?: () => Promise<void>
  scope: WorkspaceScope; buildId: number; controlEpoch: number; plan: ProductProductionPlanV3
}): Promise<void> {
  const rows = await db.productBuildArtifacts.where('buildId').equals(input.buildId).toArray()
  const origins = new Set(rows.filter(r => r.controlEpoch === input.controlEpoch && r.status === 'carried-forward')
    .map(r => r.producerRunId).filter((id): id is number => id != null))
  for (const runId of origins) {
    const snapshot = await readAgentRunV1(input.scope,runId)
    if (!importedScopeReboundReceiptV1(snapshot)) continue
    const boundary = snapshot.contract.scope.productProduction
    const task = input.plan.tasks.find(t => t.taskKey === boundary?.taskKey)
    const originRows = rows.filter(r => r.producerRunId === runId && r.controlEpoch === boundary?.controlEpoch && r.status === 'invalid' && r.carriedFrom === null)
    if (!task || !boundary || boundary.productBuildId !== input.buildId || boundary.controlEpoch >= input.controlEpoch
      || originRows.length !== task.outputArtifactKeys.length) throw new SfProjectCopyError("/source_d68719ffb950762701552fe8", '[product-production-scheduler] 导入跑团原始生产来源不完整，保留备份等待复核')
    const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope,runId)
    if (!checkpoint?.resumePayload) throw new SfProjectCopyError("/source_83399220963ec819972e850d", '[product-production-scheduler] 导入跑团原始生产候选缺失，不能重造来源')
    await input.assertCommitAuthority?.()
    await revalidateImportedCheckpointedTaskV1({ ...input,expectedBuildControlEpoch: input.controlEpoch,controlEpoch: boundary.controlEpoch,task,snapshot,
      candidate: parseResumeCandidate(checkpoint.resumePayload,task,boundary.controlEpoch),historicalOrigin: true })
  }
}

/**
 * Complete project backup import deliberately invalidates cloned Harness
 * receipts after local IDs are rebound. Sealed Builds restore their root seal;
 * an unfinished open-world Build restores only previously signed child proofs.
 * Neither path executes pending tasks or changes their budget reservations.
 */
export async function recoverImportedProductProductionProofsV1(input: {
  assertCommitAuthority?: () => Promise<void>
  scope: WorkspaceScope
  productionId: number
}): Promise<ProductProductionSchedulerProjectionV1> {
  const scope = await resolveScope({ scope: input.scope })
  const current = await currentProductionBuild(scope, input.productionId)
  if (current.brief.intent.productType === 'character-interaction'
    && current.brief.characterChat?.version === 3) {
    return recoverImportedChatProductionProofsV1({ ...input, scope })
  }
  return recoverImportedProductProductionBuildProofsV1({ ...input, scope }, current)
}

async function recoverImportedProductProductionBuildProofsV1(
  input: { scope: WorkspaceScope; productionId: number; assertCommitAuthority?: () => Promise<void> },
  current: Awaited<ReturnType<typeof currentProductionBuild>>,
): Promise<ProductProductionSchedulerProjectionV1> {
  const { scope } = input
  if (current.creatorAuthority?.origin === 'creator-budget-recovery-v1') {
    const source = current.creatorAuthority.budgetRecovery.source
    const ledger = parseLedger(source.build.budgetLedgerJson)
    const signedRuns = Object.values(ledger.tasks).filter(task => task.status === 'settled').map(task => task.runId)
    let parentNeedsRevalidation = false
    for (const runId of signedRuns) {
      if (importedScopeReboundReceiptV1(await readAgentRunV1(scope, runId))) parentNeedsRevalidation = true
    }
    if (parentNeedsRevalidation) {
      // The direct parent is an authorized incomplete prefix, not a sealed
      // Release. Revalidate its original completed Runs first without changing
      // Production.currentBuild or either Build's ledger, blocker or epoch.
      await recoverImportedProductProductionBuildProofsV1(input, {
        production: source.production, build: source.build, briefRow: source.briefRow,
        brief: source.contracts.executionBrief, creatorContracts: source.contracts,
        creatorAuthority: source, repairAuthority: source.repair, mediaAuthority: source.media,
      })
    }
  }
  const avgVisual=current.brief.intent.productType==='avg'&&!!current.brief.avgVisualPlanning
  const avgSound=current.brief.intent.productType==='avg'&&!!current.brief.avgSoundPlanning
  if (!['text-adventure', 'text-open-world', 'ttrpg'].includes(current.brief.intent.productType) && !avgVisual && !avgSound) {
    throw new SfProjectCopyError("/source_acfe8ba3a63c3f86371c0173", '[product-production-scheduler] 当前产品不支持导入生产证明复验')
  }
  const sealed = ['preview-ready', 'release-ready', 'released'].includes(current.build.status)
  const partial = current.brief.intent.productType === 'text-open-world'
    && (['building', 'paused', 'recovery-required'].includes(current.build.status)
      || isRepairRetryableFailedProductBuildV1(current.build))
  if (!sealed && !partial) {
    throw new SfProjectCopyError("/source_f5e211e7261a6f1413272766", '[product-production-scheduler] 只有已封存的导入 Build 可以执行本地证明复验')
  }
  const plan = parseProductProductionPlanV3(
    current.build.planJson,
    current.brief,
    current.briefRow.briefHash,
  )
  // A pause/retry command can precede the scheduler's atomic epoch rebind.
  // Restore only the still-persisted Plan's signed proofs; do not move Build
  // authority backwards or sign unfinished work in the newer epoch.
  const proofControlEpoch = plan.controlEpoch
  if (proofControlEpoch !== current.build.controlEpoch
    && (!partial || !current.creatorAuthority || proofControlEpoch > current.build.controlEpoch)) {
    throw new SfProjectCopyError("/source_c7292151d6707ca7f4f4d5e5", '[product-production-scheduler] 导入 Plan 不是当前执行或待恢复的冻结轮次')
  }
  const ledger = parseLedger(current.build.budgetLedgerJson)
  if (ledger.rootRunId == null) {
    throw new SfProjectCopyError("/source_713285fb3378b490cfcd9a23", '[product-production-scheduler] 导入 Build 缺少已结算 root/预算证明')
  }
  if (sealed) for (const attempt of ledger.attempts.filter(row => !row.usageKnown && row.resolution == null)) {
    // Older local V3 failures recorded null usage, even though the frozen
    // deterministic executor has no provider capability. Verify the original
    // Run rather than resolving or rewriting its historical ledger entry.
    const task = plan.tasks.find(row => row.taskKey === attempt.taskKey)
    if (plan.productType !== 'text-open-world' || task?.taskKey !== 'v3.runtime-package'
      || task.kind !== 'text-open-world.v3.runtime-package' || task.executionMode !== 'deterministic'
      || task.skillId !== null || costBearing(task) || task.capabilityRequirementKeys.length !== 0
      || task.budgetReservation.inputTokens !== 0 || task.budgetReservation.outputTokens !== 0
      || attempt.outcome !== 'failed' || attempt.usage !== null
      || !['task-executor-failed', 'task-timeout', 'task-executor-nonretryable'].includes(attempt.errorCode ?? '')) {
      throw new SfProjectCopyError("/source_d73e44ee342ecab6abba3d22", '[product-production-scheduler] 导入 Build 有未解决的供应商用量')
    }
    const failed = await readAgentRunV1(scope, attempt.runId)
    const boundary = failed.contract.scope.productProduction
    if (!boundary || boundary.productBuildId !== current.build.id
      || boundary.buildNumber !== current.build.buildNumber || boundary.controlEpoch !== attempt.controlEpoch
      || boundary.taskKey !== task.taskKey || failed.run.productBuildId !== current.build.id
      || (failed.contract.executionBindings?.length ?? 0) !== 0
      || failed.events.some(event => event.type === 'model.requested' || event.type === 'tool.called')
      || !failed.events.some(event => event.type === 'step.failed'
        && event.payload.stepId === task.taskKey && event.payload.attempt === attempt.attempt
        && event.payload.code === attempt.errorCode)
      || failed.contract.runtimeBindingHash !== await hashProductProductionValueV2({
        schema: 'storyforge.product-production-task-runtime', version: 1,
        executor: 'product-production-scheduler', planHash: boundary.planHash,
        taskKey: task.taskKey, taskKind: task.kind, executionMode: task.executionMode, skillId: null,
        executionIdentityHash: await productProductionTaskExecutionIdentityHashV1(task), capabilityBindingHash: null,
      })) {
      throw new SfProjectCopyError("/source_2a9afa5968dd08b0a0bfcd48", '[product-production-scheduler] 导入 V3 零供应商历史证明不闭合')
    }
  }
  let root = await readAgentRunV1(scope, ledger.rootRunId)
  if (root.run.productBuildId !== current.build.id
    || root.contract.scope.productProduction?.taskKey !== ROOT_TASK_KEY
    || root.contract.scope.productProduction.controlEpoch !== proofControlEpoch
    || root.contract.scope.productProduction.planHash !== current.build.planHash) {
    throw new SfProjectCopyError("/source_7d161e98c638bf06d960591a", '[product-production-scheduler] 导入 root Run 与 Build 不一致')
  }
  let resumingPublishedRoot = false
  if (root.projection.state === 'verifying' && current.production.productType === 'ttrpg'
    && current.build.status === 'released') {
    const resumeArtifacts = (await db.productBuildArtifacts.where('buildId').equals(current.build.id!).toArray())
      .filter(row => row.controlEpoch === current.build.controlEpoch
        && (row.status === 'accepted' || row.status === 'carried-forward'))
    resumingPublishedRoot = await verifyImportedPublishedRootOriginV1({
      scope, production: current.production, build: { ...current.build, id: current.build.id! }, root,
      receiptInput: {
        planHash: current.build.planHash, manifestHash: current.build.manifestHash,
        packageHash: current.build.packageHash, qualityReportHash: current.build.qualityReportHash,
        controlEpoch: current.build.controlEpoch, budgetLedgerJson: current.build.budgetLedgerJson,
        artifacts: resumeArtifacts,
      },
    })
  }
  if (sealed && root.projection.state !== 'completed' && !importedScopeReboundReceiptV1(root) && !resumingPublishedRoot) {
    throw new SfProjectCopyError("/source_0e51fe3d97b6c6d6eedb6467", '[product-production-scheduler] root 不是可复验的导入完成态')
  }
  const children = await childSnapshots(scope, current.build.id!, root.run.id)
  const signedTaskKeys = new Set(Object.entries(ledger.tasks)
    .filter(([, task]) => task.status === 'settled' && task.terminalReceiptHash != null && task.errorCode === null)
    .map(([taskKey]) => taskKey))
  // A blocked root may already be failed; its completed children remain
  // reusable evidence. Restoring them must not change that root outcome.
  if (partial && (root.projection.state === 'completed' || importedScopeReboundReceiptV1(root)
    || ![...children.values()].some(child => importedScopeReboundReceiptV1(child) != null))) {
    throw new SfProjectCopyError("/source_7ad9e4247aeb9feef21b6609", '[product-production-scheduler] 当前 Build 没有待复验的导入任务证明')
  }
  if ([...children.keys()].some(key => !plan.tasks.some(task => task.taskKey === key))
    || [...signedTaskKeys].some(key => !children.has(key))
    || partial && [...children].some(([key, child]) => importedScopeReboundReceiptV1(child) != null
      && !signedTaskKeys.has(key))
    || sealed && children.size !== plan.tasks.length) {
    throw new SfProjectCopyError("/source_21ef780ee0cc68b2e3d05c88", '[product-production-scheduler] 导入 Build 的 task Run 集合不完整')
  }
  if (plan.productType === 'text-open-world') {
    const rows = await db.productBuildArtifacts.where('buildId').equals(current.build.id!).toArray()
    const ancestors = new Map<number, ProductBuildArtifactRecordV1>()
    const collectAncestors = (row: ProductBuildArtifactRecordV1) => {
      const visited = new Set<number>()
      let cursor = row
      while (cursor.carriedFrom?.buildNumber === current.build.buildNumber) {
        if (cursor.id == null || visited.has(cursor.id)) throw new SfProjectCopyError("/source_bad9ccfabc03f7c331d17da6", '[product-production-scheduler] imported carry cycle')
        visited.add(cursor.id)
        const ref = cursor.carriedFrom
        const parents = rows.filter(parent => parent.artifactKey === ref.artifactKey
          && parent.version === ref.version && parent.contentHash === ref.contentHash)
        if (parents.length !== 1 || parents[0].producerRunId == null
          || parents[0].controlEpoch >= cursor.controlEpoch || parents[0].status !== 'invalid') {
          throw new SfProjectCopyError("/source_7e8545b84cc911df205a5eb6", '[product-production-scheduler] imported carry ancestor 不闭合')
        }
        cursor = parents[0]
        ancestors.set(cursor.producerRunId!, cursor)
      }
    }
    rows.filter(row => row.controlEpoch === proofControlEpoch && row.status === 'carried-forward')
      .forEach(collectAncestors)
    // Restore oldest proofs first so each later carry can verify its complete
    // original producer chain. No provider call or Artifact rewrite is used.
    const runIds = [...ancestors].sort((left, right) => left[1].controlEpoch - right[1].controlEpoch)
      .map(([runId]) => runId)
    for await (const verified of verifyImportedTextOpenWorldHistoricalTasksV1({ scope, buildId: current.build.id!, runIds })) {
      if (!verified) continue
      await input.assertCommitAuthority?.()
      const verifying = await append(scope, verified.snapshot, 'verification.started', {
        verifierSetVersion: verified.carried
          ? 'product-production-carried-task-import-rebind-v1' : 'product-production-task-import-rebind-v1',
      })
      await append(scope, verifying, 'verification.accepted', { receiptHash: verified.receiptHash })
    }
  }
  // Revalidate AVG author proposals before any imported child is re-signed.
  // The shared recovery helper below owns the common media/checkpoint closure.
  if (avgVisual || avgSound) {
    const artifacts = (await db.productBuildArtifacts.where('buildId').equals(current.build.id!).toArray())
      .filter(row => row.controlEpoch === proofControlEpoch
        && (row.status === 'accepted' || row.status === 'carried-forward'))
    for (const row of artifacts) {
      if (avgVisual && row.artifactKey.startsWith('avg.proposal.')) {
        if (!await assertRecordInScope(scope, 'productBuildArtifacts', row, { owner: 'work' })) {
          throw new SfProjectCopyError("/source_05ffcf984c4e70ec21b9714e", '[product-production-scheduler] 导入 Artifact 跨 Work')
        }
        const { readAvgVisualProposalEvidence } = await import('../avg/visual-planning-evidence')
        await readAvgVisualProposalEvidence(scope, row)
      }
      if (avgSound && row.artifactKey === 'avg.proposal.sound-plan') {
        if (!await assertRecordInScope(scope, 'productBuildArtifacts', row, { owner: 'work' })) {
          throw new SfProjectCopyError("/source_05ffcf984c4e70ec21b9714e", '[product-production-scheduler] 导入 Artifact 跨 Work')
        }
        const { readAvgSoundProposalEvidenceV1 } = await import('../avg/sound-planning-evidence')
        await readAvgSoundProposalEvidenceV1(scope, row)
      }
    }
  }
  await revalidateImportedProductionTasksV1({
    scope, current, plan, children, importedOnly: false, assertCommitAuthority: input.assertCommitAuthority,
    ...(partial ? { requiredTaskKeys: signedTaskKeys } : {}),
  })
  // Only completed imported prefixes were revalidated above. Check the full
  // V4 author/compiler/original-byte closure before re-sealing its root; no
  // executor, current provider capability or author adoption is invoked.
  if(avgVisual || avgSound){
    const {verifyProductBuildTerminalArtifactSetV1}=await import('./artifact-store')
    await verifyProductBuildTerminalArtifactSetV1({scope,productionId:input.productionId,buildId:current.build.id!,
      expectedControlEpoch:current.build.controlEpoch,expectedPlanHash:current.build.planHash})
  }
  if (partial) {
    // A successful child proof is not a completed Build. Keep the original
    // blocker, root, epoch and all known/unknown usage exactly as imported.
    return projectProductProductionSchedulerV1({ scope, productionId: input.productionId })
  }
  root = await readAgentRunV1(scope, root.run.id)
  await compileTerminalBuild({
    scope,
    productionId: input.productionId,
    buildId: current.build.id!,
    root,
    plan,
    brief: current.brief,
    restoreImportedProofs: true, assertCommitAuthority: input.assertCommitAuthority,
  })
  return projectProductProductionSchedulerV1({ scope, productionId: input.productionId })
}

function durableBoundaryFromEventV1(
  event: AgentRunSnapshotV1['events'][number],
): ProductProductionDurableBoundaryProjectionV1 {
  const payload = event.payload as { stepId?: unknown; attempt?: unknown }
  return {
    eventType: event.type,
    sequence: event.sequence,
    createdAt: event.createdAt,
    stepId: typeof payload.stepId === 'string' ? payload.stepId : null,
    attempt: Number.isInteger(payload.attempt) ? Number(payload.attempt) : null,
  }
}

async function projectTaskCheckpointV1(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
): Promise<ProductProductionCheckpointProjectionV1 | null> {
  const storedRows = await db.agentRunCheckpoints.where('runId').equals(snapshot.run.id).sortBy('throughSequence')
  const stored = storedRows[storedRows.length - 1]
  if (!stored) return null
  try {
    const verified = await readLatestVerifiedAgentRunCheckpointV1(scope, snapshot.run.id)
    if (!verified) return null
    const payload = verified.resumePayload as Partial<ResumeCandidateV1> | null
    const taskCandidate = payload?.schema === 'storyforge.product-production-task-candidate'
      && payload.version === 1
      && typeof payload.taskKey === 'string'
      && Number.isInteger(payload.attempt)
      && typeof payload.candidateHash === 'string'
      && isSha256Hash(payload.candidateHash)
    return {
      status: 'verified',
      checkpointHash: verified.checkpoint.checkpointHash,
      throughSequence: verified.checkpoint.throughSequence,
      createdAt: verified.checkpoint.createdAt,
      resumeKind: taskCandidate ? 'task-candidate' : 'other',
      candidateHash: taskCandidate ? payload!.candidateHash! : null,
      attempt: taskCandidate ? Number(payload!.attempt) : null,
    }
  } catch {
    return {
      status: 'invalid',
      checkpointHash: isSha256Hash(stored.checkpointHash) ? stored.checkpointHash : null,
      throughSequence: Number.isInteger(stored.throughSequence) ? stored.throughSequence : null,
      createdAt: Number.isFinite(stored.createdAt) ? stored.createdAt : null,
      resumeKind: 'invalid',
      candidateHash: null,
      attempt: null,
    }
  }
}

function projectTaskStepsV1(snapshot: AgentRunSnapshotV1): ProductProductionStepProjectionV1[] {
  interface MutableAttemptProjection extends ProductProductionAttemptProjectionV1 {
    order: number
  }
  const attemptsByStep = new Map<string, Map<number, MutableAttemptProjection>>()
  const stepOrder = new Map<string, number>()
  for (const event of snapshot.events) {
    const boundary = durableBoundaryFromEventV1(event)
    if (boundary.stepId == null || boundary.attempt == null || boundary.attempt < 1) continue
    if (!stepOrder.has(boundary.stepId)) stepOrder.set(boundary.stepId, event.sequence)
    const attempts = attemptsByStep.get(boundary.stepId) ?? new Map<number, MutableAttemptProjection>()
    attemptsByStep.set(boundary.stepId, attempts)
    const attempt = attempts.get(boundary.attempt) ?? {
      attempt: boundary.attempt,
      status: 'running' as const,
      startedAt: null,
      finishedAt: null,
      failureCode: null,
      latestDurableBoundary: null,
      order: event.sequence,
    }
    attempt.latestDurableBoundary = boundary
    if (event.type === 'step.started') {
      attempt.status = 'running'
      attempt.startedAt = event.createdAt
    } else if (event.type === 'candidate.persisted' && event.payload.requiresConfirmation) {
      attempt.status = 'awaiting_confirmation'
    } else if (event.type === 'step.succeeded') {
      attempt.status = 'succeeded'
      attempt.finishedAt = event.createdAt
    } else if (event.type === 'step.failed') {
      attempt.status = 'failed'
      attempt.finishedAt = event.createdAt
      attempt.failureCode = event.payload.code
    }
    attempts.set(boundary.attempt, attempt)
  }
  return Object.values(snapshot.projection.steps)
    .sort((left, right) => (
      (stepOrder.get(left.stepId) ?? Number.MAX_SAFE_INTEGER)
      - (stepOrder.get(right.stepId) ?? Number.MAX_SAFE_INTEGER)
      || left.stepId.localeCompare(right.stepId)
    ))
    .map(step => {
      const attempts = [...(attemptsByStep.get(step.stepId)?.values() ?? [])]
        .sort((left, right) => left.attempt - right.attempt)
        .map(attempt => ({
          attempt: attempt.attempt,
          status: attempt.status,
          startedAt: attempt.startedAt,
          finishedAt: attempt.finishedAt,
          failureCode: attempt.failureCode,
          latestDurableBoundary: attempt.latestDurableBoundary,
        }))
      const current = attempts.find(attempt => attempt.attempt === step.attempt)
      if (current) {
        current.status = step.status
        current.failureCode = step.failureCode ?? current.failureCode
      }
      return {
        stepId: step.stepId,
        status: step.status,
        currentAttempt: step.attempt,
        candidateHash: step.candidateHash ?? null,
        outputHash: step.outputHash ?? null,
        failureCode: step.failureCode ?? null,
        attempts,
      }
    })
}

function costBearing(task: ProductProductionPlanTaskV3): boolean {
  return task.budgetReservation.modelCalls > 0 || task.budgetReservation.mediaCalls > 0
    || (task.budgetReservation.maximumCostUsd ?? 0) > 0
}

async function pauseBeforeMediaForFailedTextAdventureReviewV1(input: {
  buildId: number
  controlEpoch: number
  failureJson: string
  plan: ProductProductionPlanV3
  completedTaskKeys: ReadonlySet<string>
}): Promise<boolean> {
  if (input.plan.productType !== 'text-adventure'
    || !input.completedTaskKeys.has('content.adventure-quality-review')) return false
  const rows = (await db.productBuildArtifacts
    .where('[buildId+artifactKey]').equals([input.buildId, 'quality.adventure-review']).toArray())
    .filter(row => row.controlEpoch === input.controlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward'))
  if (rows.length !== 1) {
    throw new SfProjectCopyError("/source_3780d554a58bf3f7c3f791c3", '[product-production-scheduler] 当前 epoch 的叙事质量审查 Artifact 不唯一')
  }
  const review = parseTextAdventureQualityReviewArtifactV1(JSON.parse(rows[0].payloadJson))
  if (review.passed) return false
  const failure = {
    taskKey: 'integration.package',
    code: 'task-executor-failed',
    attempt: 1,
    detail: getProjectCopy().text('/source_c61ffd8533fb4b93c8153b07'),
  }
  await db.transaction('rw', db.productBuilds, async () => {
    const current = await db.productBuilds.get(input.buildId)
    if (!current || current.controlEpoch !== input.controlEpoch
      || ['recovery-required', 'failed', 'cancelled', 'archived', 'released'].includes(current.status)) return
    await db.productBuilds.update(input.buildId, {
      status: 'recovery-required',
      failureJson: canonicalProductProductionJsonV2(taskFailureEnvelope(input.failureJson, failure)),
      updatedAt: Date.now(),
    })
  })
  return true
}

export async function runProductProductionSchedulerCycleV1(input: {
  saltRidgeInstall?: SaltRidgeInstallPermit
  scope: WorkspaceScope
  productionId: number
  executor: ProductProductionTaskExecutorV1
  suppliedPlan?: ProductProductionPlanV3
  capabilityBindings?: ProductProductionCapabilityBindingV1[]
  signal?: AbortSignal
  onDurableBoundary?: (boundary: ProductProductionSchedulerBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<ProductProductionSchedulerProjectionV1> {
  input = { ...input, scope: structuredClone(input.scope),
    ...(input.suppliedPlan === undefined ? {} : { suppliedPlan: structuredClone(input.suppliedPlan) }),
    ...(input.capabilityBindings === undefined ? {} : { capabilityBindings: structuredClone(input.capabilityBindings) }),
  }
  const scope = await resolveScope({ scope: input.scope })
  const current = await currentProductionBuild(scope, input.productionId)
  if (current.brief.avgSoundPlanning && ['preview-ready', 'release-ready', 'released'].includes(current.build.status)) {
    if (input.suppliedPlan && canonicalProductProductionJsonV2(input.suppliedPlan) !== current.build.planJson) throw new SfProjectCopyError("/source_789bdb3a0c192dd24a115f4a", '[avg-sound] 已封存版本不能接受不同Plan')
    const { verifyProductBuildTerminalArtifactSetV1 } = await import('./artifact-store')
    await verifyProductBuildTerminalArtifactSetV1({ scope, productionId: input.productionId, buildId: current.build.id!,
      expectedControlEpoch: current.build.controlEpoch, expectedPlanHash: current.build.planHash })
    return projectProductProductionSchedulerV1({ scope, productionId: input.productionId })
  }
  if (['paused', 'cancelled', 'failed', 'recovery-required', 'archived', 'released'].includes(current.build.status)) {
    await cancelNonTerminalBuildRunsAfterStopV1({
      scope, buildId: current.build.id!, controlEpoch: current.build.controlEpoch,
    })
    return projectProductProductionSchedulerV1({ scope, productionId: input.productionId })
  }
  assertTextOpenWorldProductionNewWorkV1(current.production, current.briefRow, '继续制作调度')
  if (current.production.productType === 'text-open-world') await assertTextOpenWorldBuildNewWorkV1({
    scope, productionId: input.productionId, buildId: current.build.id!, operation: '开始制作调度',
  })
  const state = await ensureRootRun({ scope, productionId: input.productionId, suppliedPlan: input.suppliedPlan })
  await invalidateStaleCarriedTextAdventureVisionClosureV1({
    scope,
    buildId: state.build.id!,
    buildNumber: state.build.buildNumber,
    controlEpoch: state.build.controlEpoch,
    plan: state.plan,
    capabilityBindings: input.capabilityBindings ?? [],
  })
  let children = await childSnapshots(scope, state.build.id!, state.root.run.id)
  for (const task of state.plan.tasks) {
    const child = children.get(task.taskKey)
    if (child && (child.projection.state === 'completed'
      || child.projection.steps[task.taskKey]?.candidateHash)) {
      await recoverCompletedOrCheckpointed({
        scope, buildId: state.build.id!, controlEpoch: state.build.controlEpoch, task, snapshot: child,
      })
    }
  }
  const pendingAvgHumanTasks = new Set<string>()
  if (state.brief.avgAssembly || state.brief.avgVisualPlanning || state.brief.avgSoundPlanning) {
    const authorTasks = state.plan.tasks.filter(task => task.executionMode === 'human-import')
    const artifacts = await db.productBuildArtifacts.where('buildId').equals(state.build.id!).toArray()
    const accepted = (task: ProductProductionPlanTaskV3) => task.outputArtifactKeys.every(key => artifacts.filter(row => row.artifactKey === key
      && row.status === 'accepted' && row.controlEpoch === state.build.controlEpoch).length === 1)
    const ready = authorTasks.every(accepted)
    if (!ready && (state.brief.avgAssembly?.version === 1 || authorTasks.filter(task => !['avg-author-media-choice', 'avg-author-stage','avg-author-visual-review','avg-author-voice-review','avg-author-voice-choice',
      ...(state.brief.avgVisualPlanning ? ['avg-author-visual-bible', 'avg-author-media-brief'] : []),
      ...(state.brief.avgSoundPlanning ? ['avg-author-sound-plan', 'avg-author-sound-review', 'avg-author-sound-choice'] : [])].includes(task.kind)).some(task => !accepted(task)))) {
      return projectProductProductionSchedulerV1({ scope, productionId: input.productionId })
    }
    for (const task of authorTasks) if (!accepted(task)) pendingAvgHumanTasks.add(task.taskKey)
    if (ready && state.build.status !== 'integrating') {
      await db.transaction('rw', scopeTransactionTables(db.productBuilds, db.productBuildArtifacts, db.productProductions), async () => {
        const current = await db.productBuilds.get(state.build.id!)
        const production = await db.productProductions.get(input.productionId)
        const rows = await db.productBuildArtifacts.where('buildId').equals(state.build.id!).toArray()
        if (!current || !production || production.status !== 'producing' || production.currentBuildNumber !== current.buildNumber
          || current.stateRevision !== state.build.stateRevision || current.controlEpoch !== state.build.controlEpoch
          || canonicalProductProductionJsonV2(rows) !== canonicalProductProductionJsonV2(artifacts)) throw new SfProjectCopyError("/source_a6099c33d4c1d7f02e0ee6f0", '[avg] 组装输入已变化，请刷新后重新开始')
        await db.productBuilds.update(current.id!, { status: 'integrating', stateRevision: current.stateRevision + 1, updatedAt: Date.now() })
      })
    }
  }
  await ensureCarriedForwardTaskRuns({
    qualityProfile: state.brief.qualityProfile,
    scope, build: {
      id: state.build.id!, buildNumber: state.build.buildNumber,
      controlEpoch: state.build.controlEpoch, planHash: state.build.planHash,
    },
    root: state.root, plan: state.plan, capabilityBindings: input.capabilityBindings ?? [],
    onDurableBoundary: input.onDurableBoundary,
  })
  children = await childSnapshots(scope, state.build.id!, state.root.run.id)
  const abandoned = await reconcileAbandonedTaskRunsV1({
    scope,
    build: {
      id: state.build.id!,
      controlEpoch: state.build.controlEpoch,
      failureJson: state.build.failureJson,
    },
    plan: state.plan,
    children,
  })
  if (abandoned.blocked) {
    await cancelNonTerminalBuildRunsAfterStopV1({
      scope, buildId: state.build.id!, controlEpoch: state.build.controlEpoch,
    })
    return projectProductProductionSchedulerV1({ scope, productionId: input.productionId })
  }
  children = await childSnapshots(scope, state.build.id!, state.root.run.id)
  const completed = new Map([...children].flatMap(([key, child]) => (
    child.projection.state === 'completed' && child.projection.terminalReceiptHash
      ? [[key, child.projection.terminalReceiptHash] as const] : []
  )))
  if (await pauseBeforeMediaForFailedTextAdventureReviewV1({
    buildId: state.build.id!, controlEpoch: state.build.controlEpoch,
    failureJson: state.build.failureJson, plan: state.plan,
    completedTaskKeys: new Set(completed.keys()),
  })) {
    await cancelNonTerminalBuildRunsAfterStopV1({
      scope, buildId: state.build.id!, controlEpoch: state.build.controlEpoch,
    })
    return projectProductProductionSchedulerV1({ scope, productionId: input.productionId })
  }
  if (completed.size === state.plan.tasks.length) {
    await compileTerminalBuild({
      scope, productionId: input.productionId, buildId: state.build.id!, root: state.root,
      plan: state.plan, brief: state.brief,
    })
    await input.onDurableBoundary?.('root.completed', await readAgentRunV1(scope, state.root.run.id))
    return projectProductProductionSchedulerV1({ scope, productionId: input.productionId })
  }
  const activeTasks = state.plan.tasks.filter(task => {
    const child = children.get(task.taskKey)
    return !!child && child.projection.state === 'running'
      && child.projection.steps[task.taskKey]?.status === 'running'
      && !abandoned.reclaimableRunIds.has(child.run.id)
  })
  let costSlots = Math.max(0, state.plan.concurrency.maximumCostBearingTasks - activeTasks.filter(costBearing).length)
  const effectiveTextLimit = effectiveTextProviderConcurrencyV1(
    state.plan.concurrency.maximumTextProviderTasks,
    input.capabilityBindings ?? [],
  )
  let textSlots = Math.max(0, effectiveTextLimit
    - activeTasks.filter(task => task.concurrencyGroup === 'text-provider').length)
  let mediaSlots = Math.max(0, state.plan.concurrency.maximumMediaProviderTasks
    - activeTasks.filter(task => task.concurrencyGroup === 'media-provider').length)
  const locked = new Set(activeTasks.flatMap(task => task.subjectLockKeys))
  const ready = state.plan.tasks
    .filter(task => {
      if (pendingAvgHumanTasks.has(task.taskKey)) return false
      if (state.brief.avgAssembly?.version === 3 && task.kind === 'avg-media-voice-generate'
        && (!avgMediaProductionEnabledV2() || !avgVoiceProductionEnabledV3())) return false
      if (state.brief.avgAssembly?.version === 2 && task.kind === 'avg-media-image-generate' && !avgMediaProductionEnabledV2()) return false
      const child = children.get(task.taskKey)
      if (child && ['failed', 'cancelled', 'recovery_required', 'paused'].includes(child.projection.state)) return false
      const retryReady = child?.projection.steps[task.taskKey]?.status === 'failed'
        && permitsAutomaticTaskRetry(child.projection.steps[task.taskKey]?.failureCode)
        && (child.projection.steps[task.taskKey]?.attempt ?? 0) < task.maxAttempts
      const interruptedBeforeStep = !!child && abandoned.reclaimableRunIds.has(child.run.id)
      if (child && !retryReady && !interruptedBeforeStep) return false
      return task.requiredReceipts.every(edge => {
        const receipt = completed.get(edge.taskKey)
        return !!receipt && (edge.receiptHash == null || edge.receiptHash === receipt)
      })
    })
    .sort((a, b) => b.priority - a.priority || a.taskKey.localeCompare(b.taskKey))
  const selected: ProductProductionPlanTaskV3[] = []
  for (const task of ready) {
    if (task.subjectLockKeys.some(key => locked.has(key))) continue
    if (costBearing(task) && costSlots < 1) continue
    if (task.concurrencyGroup === 'text-provider' && textSlots < 1) continue
    if (task.concurrencyGroup === 'media-provider' && mediaSlots < 1) continue
    selected.push(task)
    task.subjectLockKeys.forEach(key => locked.add(key))
    if (costBearing(task)) costSlots--
    if (task.concurrencyGroup === 'text-provider') textSlots--
    if (task.concurrencyGroup === 'media-provider') mediaSlots--
  }
  const claimed: Array<{ task: ProductProductionPlanTaskV3; snapshot: AgentRunSnapshotV1 }> = []
  const ownedRunIds = new Set<number>()
  try {
    for (const task of selected) {
      if (state.production.productType === 'text-open-world') await assertTextOpenWorldBuildNewWorkV1({
        scope, productionId: input.productionId, buildId: state.build.id!, operation: '领取制作子任务',
      })
      const existing = children.get(task.taskKey)
      if (existing) {
        claimed.push({ task, snapshot: existing })
        ownedRunIds.add(existing.run.id)
        ACTIVE_TASK_RUN_IDS.add(existing.run.id)
        continue
      }
      const bindings = normalizedBindings(task, input.capabilityBindings ?? [])
      const capabilityBindingHash = bindings.length > 0 ? await hashProductProductionValueV2(bindings) : undefined
      try {
        const snapshot = await createAgentRunV1({
          scope, productBuildId: state.build.id!,
          contract: await taskContract({
            scope, rootRunId: state.root.run.id,
            build: {
              id: state.build.id!, buildNumber: state.build.buildNumber,
              controlEpoch: state.build.controlEpoch, planHash: state.build.planHash,
            },
            task, capabilityBindingHash,
          }),
        })
        claimed.push({ task, snapshot })
        ownedRunIds.add(snapshot.run.id)
        ACTIVE_TASK_RUN_IDS.add(snapshot.run.id)
        await settleLedger({
          buildId: state.build.id!, controlEpoch: state.build.controlEpoch, taskKey: task.taskKey,
          entry: {
            runId: snapshot.run.id, attempt: 0, status: 'claimed', idempotencyKey: '',
            candidateHash: null, terminalReceiptHash: null, passedGateIds: [], usage: zeroUsage(), errorCode: null,
          },
        })
        await input.onDurableBoundary?.('task.claimed', snapshot)
      } catch (error) {
        if (!(error instanceof Error) || !/duplicate_child|已经存在子运行/.test(error.message)) throw error
      }
    }
    const controller = new AbortController()
    const abort = () => controller.abort(input.signal?.reason)
    if (input.signal?.aborted) abort()
    else input.signal?.addEventListener('abort', abort, { once: true })
    try {
      await Promise.all(claimed.map(({ task, snapshot }) => runClaimedTask({
        instructionLocale: state.brief.instructionLocale,
        saltRidgeInstall: input.saltRidgeInstall,
        scope, productionId: input.productionId,
        build: {
          id: state.build.id!, buildNumber: state.build.buildNumber,
          controlEpoch: state.build.controlEpoch, planHash: state.build.planHash,
          failureJson: state.build.failureJson,
        },
        task, snapshot, executor: input.executor,
        repairAuthority: state.repairAuthority,
        mediaAuthority: state.mediaAuthority,
        capabilityBindings: input.capabilityBindings ?? [], signal: controller.signal,
        onDurableBoundary: input.onDurableBoundary,
      })))
    } finally {
      input.signal?.removeEventListener('abort', abort)
    }
  } finally {
    const currentBuild = await db.productBuilds.get(state.build.id!)
    if (currentBuild?.controlEpoch === state.build.controlEpoch
      && ['paused', 'cancelled', 'failed', 'recovery-required', 'archived', 'released']
        .includes(currentBuild.status)) {
      await cancelNonTerminalBuildRunsAfterStopV1({
        scope, buildId: state.build.id!, controlEpoch: state.build.controlEpoch,
      })
    }
    ownedRunIds.forEach(runId => ACTIVE_TASK_RUN_IDS.delete(runId))
  }
  return projectProductProductionSchedulerV1({ scope, productionId: input.productionId })
}

export async function runProductProductionUntilBlockedV1(input: {
  saltRidgeInstall?: SaltRidgeInstallPermit
  scope: WorkspaceScope
  productionId: number
  executor: ProductProductionTaskExecutorV1
  suppliedPlan?: ProductProductionPlanV3
  capabilityBindings?: ProductProductionCapabilityBindingV1[]
  signal?: AbortSignal
  maximumCycles?: number
  onDurableBoundary?: (boundary: ProductProductionSchedulerBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<ProductProductionSchedulerProjectionV1> {
  input = { ...input, scope: structuredClone(input.scope),
    ...(input.suppliedPlan === undefined ? {} : { suppliedPlan: structuredClone(input.suppliedPlan) }),
    ...(input.capabilityBindings === undefined ? {} : { capabilityBindings: structuredClone(input.capabilityBindings) }),
  }
  const maximumCycles = input.maximumCycles ?? 100
  let previousSignature = ''
  let projection!: ProductProductionSchedulerProjectionV1
  for (let cycle = 0; cycle < maximumCycles; cycle++) {
    projection = await runProductProductionSchedulerCycleV1(input)
    if (projection.terminal || ['paused', 'failed', 'cancelled', 'archived', 'released', 'preview-ready', 'release-ready'].includes(projection.buildStatus)) {
      return projection
    }
    const signature = canonicalProductProductionJsonV2(projection.tasks.map(task => ({
      taskKey: task.taskKey, status: task.status, attempt: task.attempt, receipt: task.terminalReceiptHash,
    })))
    const allTasksCompleted = projection.tasks.every(task => task.status === 'completed')
    if (!allTasksCompleted && (signature === previousSignature
      || !projection.tasks.some(task => task.status === 'ready' || task.status === 'retry-ready'))) {
      return projection
    }
    previousSignature = signature
  }
  throw new SfProjectCopyError("/source_2363f844762e1079f54cb6d4", '[product-production-scheduler] 超出最大调度 cycle，拒绝隐藏循环')
}

function buildLifetimeBudgetExceededFieldsV1(input: { ledger: SchedulerLedgerV2; plan: ProductProductionPlanV3; brief: ProductProductionBriefV3; controlEpoch: number
  currentClaim?: { taskKey: string; runId: number; attempt: number; idempotencyKey: string; reservation: ProductTaskBudgetReservationV1 }
}): string[] {
  const { ledger, plan } = input
  const planTaskByKey = new Map(plan.tasks.map(task => [task.taskKey, task]))
  const charged = ledger.attempts.flatMap(attempt => {
    if (!attempt.usage) return []
    const task = planTaskByKey.get(attempt.taskKey)
    return [{
      ...attempt.usage,
      costUsd: task
        ? proportionalTaskCostUpperBoundV1(task.budgetReservation, attempt.usage)
        : attempt.usage.costUsd,
    }]
  })
  const inFlight = Object.entries(ledger.tasks).flatMap(([taskKey, entry]) => {
    if (entry.status !== 'claimed') return []
    const task = planTaskByKey.get(taskKey)
    // Only this exact claim can substitute a verified reservation or measured
    // output; every sibling still occupies its conservative allowance.
    const claim = input.currentClaim
    if (claim && claim.taskKey === taskKey && entry.runId === claim.runId && entry.attempt === claim.attempt
      && entry.idempotencyKey === claim.idempotencyKey) return [reservationUsage(claim.reservation)]
    if (!task) return []
    const reserved = reservationUsage(remainingTaskAttemptBudgetV1({
      task,
      ledger,
      controlEpoch: input.controlEpoch,
    }))
    return [{ ...reserved, outputTokens: Math.max(reserved.outputTokens, observedTaskClaimUsageV1(entry)?.outputTokens ?? 0) }]
  })
  const usage = sumTaskUsage([...charged, ...inFlight])
  const limits = input.brief.productionBudget
  const exceeded = [
    ['modelCalls', usage.modelCalls, limits.maximumModelCalls],
    ['mediaCalls', usage.mediaCalls, limits.maximumMediaCalls],
    ['durationMs', usage.durationMs, limits.maximumDurationMs],
    ['storageBytes', usage.storageBytes, limits.maximumStorageBytes],
  ].filter(([, actual, maximum]) => actual > maximum)
    .map(([field, actual, maximum]) => `${field}=${actual}/${maximum}`)
  if (limits.maximumCostUsd != null
    && (usage.costUsd == null || usage.costUsd > limits.maximumCostUsd)) {
    exceeded.push(`costUsd=${usage.costUsd ?? 'unknown'}/${limits.maximumCostUsd}`)
  }
  return exceeded
}

/** Pure accounting only. Caller must first verify the original capture owner and receipt. */
export function bookProductProductionOriginalUsageLedgerV1(input: {
  budgetLedgerJson: string; taskKey: string; runId: number; attempt: number; controlEpoch: number
  disposition: 'use-native-token-usage' | 'charge-reservation-upper-bound'
  nativeUsage: { inputTokens: number; outputTokens: number } | null
  observedDurationMs: number
}) {
  const ledger = parseLedger(input.budgetLedgerJson)
  const entry = ledger.attempts.find(row => row.taskKey === input.taskKey && row.runId === input.runId
    && row.attempt === input.attempt && row.controlEpoch === input.controlEpoch)
  const current = ledger.tasks[input.taskKey]
  if (!entry || entry.outcome !== 'failed' || !current || current.runId !== input.runId || current.attempt !== input.attempt || current.status !== 'failed'
    || entry.idempotencyKey !== current.idempotencyKey) throw new SfProjectCopyError("/source_320c0da7b08257a667ffe294", '[original-response-booking] 原失败尝试归属不一致')
  if (entry.usageKnown && !entry.resolution && (!entry.usage || entry.usage.modelCalls !== 1
    || (input.nativeUsage && (entry.usage.inputTokens !== input.nativeUsage.inputTokens
      || entry.usage.outputTokens !== input.nativeUsage.outputTokens)))) {
    throw new SfProjectCopyError("/source_5b3704bc25f68ad84ac3935f", '[original-response-booking] 原已知用量与准确原请求/回执冲突')
  }
  if (input.disposition === 'charge-reservation-upper-bound') {
    const resolved = resolveProductProductionUnknownResultReservationLedgerV2({ ...input,
      disposition: 'charge-reservation-upper-bound' })
    return { budgetLedgerJson: resolved.budgetLedgerJson, usage: resolved.accounting.usage,
      effectiveDisposition: resolved.accounting.effectiveDisposition, observedPhysicalRequests: 1 as const }
  }
  const native = input.nativeUsage
  if (!native || !Number.isSafeInteger(native.inputTokens) || !Number.isSafeInteger(native.outputTokens)
    || native.inputTokens <= 0 || native.outputTokens <= 0) throw new SfProjectCopyError("/source_eaf1e6c889f7086f4371262a", '[original-response-booking] 完整回执没有可靠的 token 用量；需要明确按原预留上限暂记')
  if (entry.resolution) throw new SfProjectCopyError("/source_1532c1c286d468f76a103f17", '[original-response-booking] 原尝试已有明确处置，不能追写为另一项费用结论')
  if (entry.usageKnown) {
    if (!entry.usage || entry.usage.modelCalls !== 1 || entry.usage.inputTokens !== native.inputTokens
      || entry.usage.outputTokens !== native.outputTokens) throw new SfProjectCopyError("/source_81e2789c75d8cbec045508c1", '[original-response-booking] 原已知用量与保留回执冲突')
  } else {
    entry.usage = parseLedgerUsage({ modelCalls: 1, inputTokens: native.inputTokens, outputTokens: native.outputTokens,
      mediaCalls: 0, costUsd: null, durationMs: input.observedDurationMs, storageBytes: 0 }, new SfProjectCopyText("/source_15871b47e6b23e57e7782856",'verified original native usage'))
    entry.usageKnown = true
  }
  return { budgetLedgerJson: canonicalProductProductionJsonV2(ledger), usage: entry.usage!,
    effectiveDisposition: 'provider-actual-charge' as const, observedPhysicalRequests: 1 as const }
}

/** Strict projection of legacy failed attempts without a usage report. */
export function readProductProductionUnreportedFailedAttemptsV1(budgetLedgerJson: string) {
  return parseLedger(budgetLedgerJson).attempts.filter(entry => entry.outcome === 'failed'
    && !entry.usageKnown && entry.usage === null && entry.resolution === undefined).map(entry => structuredClone(entry))
}

/** Pure settlement; only the separately verified no-dispatch command may use it.
 * Original entries are retained in that command's stable receipt projection. */
export function bookProductProductionVerifiedNoDispatchLedgerV1(input: {
  budgetLedgerJson: string
  verified: Array<{ original: LedgerAttemptV2; durationMs: number }>
}) {
  const ledger = parseLedger(input.budgetLedgerJson)
  if (!input.verified.length || input.verified.length > 16) throw new SfProjectCopyError("/source_52981e3423376be94e6a82e5", '[local-no-dispatch] 必须明确核对有界原尝试')
  const seen = new Set<string>()
  for (const { original, durationMs } of input.verified) {
    const key = `${original.controlEpoch}:${original.runId}:${original.attempt}`
    if (seen.has(key) || !Number.isSafeInteger(durationMs) || durationMs < 0) throw new SfProjectCopyError("/source_1d8446f1c477debda6aef018", '[local-no-dispatch] 原尝试重复或时长无效')
    seen.add(key)
    const matches = ledger.attempts.filter(entry => `${entry.controlEpoch}:${entry.runId}:${entry.attempt}` === key)
    const entry = matches[0]
    if (matches.length !== 1 || canonicalProductProductionJsonV2(entry) !== canonicalProductProductionJsonV2(original)
      || entry.usageKnown || entry.usage !== null || entry.resolution !== undefined || entry.outcome !== 'failed') {
      throw new SfProjectCopyError("/source_b81a692c37292592ca4a1144", '[local-no-dispatch] 原未知记录已变化，不能覆盖旧用量或处置')
    }
    entry.usage = { ...zeroUsage(), durationMs }
    entry.usageKnown = true
    entry.resolution = 'system-released-before-dispatch'
    const current = ledger.tasks[entry.taskKey]
    if (current?.runId === entry.runId && current.attempt === entry.attempt) {
      if (current.status !== 'failed' || current.usage !== null) throw new SfProjectCopyError("/source_85f09ac8d8cd37491969d1d0", '[local-no-dispatch] 当前任务账本与旧未知记录冲突')
      current.usage = structuredClone(entry.usage)
    }
  }
  return canonicalProductProductionJsonV2(ledger)
}

/** Same ceilings and cost policy as normal execution; never widen a frozen Plan. */
export function inspectProductProductionOriginalBookingBudgetV1(input: {
  budgetLedgerJson: string; brief: ProductProductionBriefV3; plan: ProductProductionPlanV3
  taskKey: string; controlEpoch: number
}) {
  const ledger = parseLedger(input.budgetLedgerJson), task = input.plan.tasks.find(row => row.taskKey === input.taskKey)
  if (!task) throw new SfProjectCopyError("/source_cd9b8f8632b741bb9ec14674", '[original-response-booking] 原 Plan 没有该任务')
  const blockers: string[] = []
  const usage = sumTaskUsage(ledger.attempts.filter(row => row.taskKey === input.taskKey
    && row.controlEpoch === input.controlEpoch && row.usage != null).map(row => row.usage!))
  try { boundedUsage(usage, task.budgetReservation) } catch (error) { blockers.push(error instanceof Error ? error.message : String(error)) }
  blockers.push(...buildLifetimeBudgetExceededFieldsV1({ ledger, plan: input.plan, brief: input.brief,
    controlEpoch: input.controlEpoch }).map(detail => 'Build:' + detail))
  if (ledger.attempts.some(row => row.taskKey === input.taskKey && row.controlEpoch === input.controlEpoch && !row.usageKnown)) {
    blockers.push(getProjectCopy().text('/source_e9bd9f304ebb3dfb60b06d20'))
  }
  return { blocked: blockers.length > 0, blockers }
}
