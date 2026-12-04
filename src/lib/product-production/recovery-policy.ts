import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  ProductBuildRecordV1,
  ProductProductionCommandV1,
  ProductProductionPlanTaskV3,
  ProductionProductKindV1,
} from '../types'
import { parseProductProductionPlanV3 } from './plan'
import { isTtrpgOpenProductionTaskV2, isTtrpgOpenProductionTaskV3 } from '../ttrpg/open-production-bindings'

/** These signed, input-bound system artifacts must retain their hash when
 * all upstream tasks and execution contracts survive an epoch recovery. */
export function isTextOpenWorldEpochReusableDeterministicTaskV1(
  task: Pick<ProductProductionPlanTaskV3, 'taskKey' | 'kind' | 'executionMode'>,
): boolean {
  return task.executionMode === 'deterministic'
    && (task.taskKey === 'p0.source-lock' || task.taskKey === 'v1.deterministic-preflight')
    && task.kind === `text-open-world.${task.taskKey}`
}

/** Compatibility path for Builds made before deterministic assembly failures became recoverable blockers. */
export function isRepairRetryableFailedProductBuildV1(
  build: Pick<ProductBuildRecordV1, 'status' | 'failureJson'>
    & Partial<Pick<ProductBuildRecordV1, 'planJson' | 'releasedProductReleaseId'>>,
): boolean {
  if (build.status !== 'failed') return false
  try {
    const failure = JSON.parse(build.failureJson) as {
      taskKey?: unknown; code?: unknown; detail?: unknown; failureProvenance?: unknown
    }
    if (failure.taskKey === 'v3.runtime-package') {
      const importedMediaReceiptFailure = failure.code === 'task-executor-nonretryable'
        && typeof failure.detail === 'string'
        && failure.detail.startsWith('[text-open-world-media-quality] 导入媒资来源、权利声明或物理校验回执不闭合:')
      if (!build.planJson || build.releasedProductReleaseId !== null || !failure.failureProvenance
        || (!['task-executor-failed', 'task-timeout'].includes(String(failure.code))
          && !importedMediaReceiptFailure)) return false
      const plan = parseProductProductionPlanV3(build.planJson)
      const task = plan.tasks.find(candidate => candidate.taskKey === failure.taskKey)
      return plan.productType === 'text-open-world' && task?.executionMode === 'deterministic'
        && task.skillId === null && task.outputArtifactKeys.length === 2
        && (!importedMediaReceiptFailure || task.kind === 'text-open-world.v3.runtime-package'
          && task.capabilityRequirementKeys.length === 0 && task.budgetReservation.modelCalls === 0
          && task.budgetReservation.mediaCalls === 0 && task.budgetReservation.inputTokens === 0
          && task.budgetReservation.outputTokens === 0)
        && task.outputArtifactKeys.includes('text-open-world.runtime-package')
        && task.outputArtifactKeys.includes('text-open-world.integration-report')
    }
    return (failure.taskKey === 'integration.package' || failure.taskKey === 'qa.release')
      && (failure.code === 'task-executor-failed' || failure.code === 'task-timeout')
  } catch { return false }
}

/** Project the existing resume evidence after the command has validated and settled its inputs. */
export function buildResumedFailureEvidenceV1(input: {
  command: Extract<ProductProductionCommandV1, { type: 'resume' }>
  restored: ProductBuildRecordV1['status']
  resumedFromControlEpoch: number
  pausedFailure: Record<string, unknown>
  previousFailure: Record<string, unknown>
  pausedReservationAccountings: readonly unknown[]
  preparedTtrpgContentRevision?: { sourceProofHash: string } | null
  now: number
}) {
  const { command, restored, resumedFromControlEpoch, pausedFailure, previousFailure,
    pausedReservationAccountings, preparedTtrpgContentRevision, now } = input
  const { openWorldContentRevision, ttrpgContentRevision, contentRevision } = command
  const revision = ttrpgContentRevision ?? contentRevision
  if (openWorldContentRevision) {
    return {
      code: 'author-revised-content', commandId: command.commandId, revisionCommand: command,
      blockerKey: openWorldContentRevision.taskKey,
      revisionSource: { planHash: openWorldContentRevision.expectedPlanHash,
        controlEpoch: openWorldContentRevision.expectedControlEpoch, artifacts: openWorldContentRevision.expectedArtifacts },
      resolution: { action: 'author-edit', note: openWorldContentRevision.note, authorDraftJson: openWorldContentRevision.authorDraftJson },
      resumedFromControlEpoch, pauseReceipt: pausedFailure, pausedReservationAccountings, resolvedAt: now,
    }
  }
  if (revision) {
    return {
      code: 'author-revised-content', commandId: command.commandId, revisionCommand: command,
      blockerKey: revision.artifactKey,
      revisionSource: {
        artifactKey: revision.artifactKey,
        version: revision.expectedArtifactVersion,
        contentHash: revision.expectedArtifactHash,
      },
      ...(ttrpgContentRevision ? { revisionSourceProofHash: preparedTtrpgContentRevision!.sourceProofHash } : {}),
      resolution: { action: 'author-edit', note: revision.note, authorDraftJson: revision.authorDraftJson },
      resumedFromControlEpoch,
      pauseReceipt: pausedFailure, pausedReservationAccountings, resolvedAt: now,
    }
  }
  if (restored === 'recovery-required' && typeof previousFailure.taskKey === 'string') {
    return {
      // Resuming a failed Build restores its blocker; it does not authorize
      // another provider call. Keep the original Run/epoch/attempt unchanged.
      // Recovery validates every intervening pause/resume receipt separately.
      ...previousFailure,
      resumedFromControlEpoch,
      pausedReservationAccountings,
    }
  }
  if (pausedReservationAccountings.length) {
    return {
      code: 'user-pause-resolved',
      previousFailureCode: 'pause-provider-result-unknown',
      resumedFromControlEpoch,
      pauseReceipt: pausedFailure,
      ...(Object.keys(previousFailure).length > 0 ? { previousFailure } : {}),
      pausedReservationAccountings,
      resolvedAt: now,
    }
  }
  return {
    code: 'user-resumed', resumedFromControlEpoch,
    pauseReceipt: {
      code: pausedFailure.code === 'user-paused' ? 'user-paused' : 'unknown-pause-receipt',
      ...(typeof pausedFailure.reason === 'string' ? { reason: pausedFailure.reason.slice(0, 500) } : {}),
      ...(Number.isSafeInteger(pausedFailure.pausedFromControlEpoch)
        ? { pausedFromControlEpoch: pausedFailure.pausedFromControlEpoch } : {}),
    },
    ...(Object.keys(previousFailure).length > 0 ? { previousFailure } : {}),
  }
}

const STABLE_TASK_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

const GENERIC_AUTHOR_REPAIR_TASKS = new Map<string, string>([
  ['content.design', 'product-production.content.v1'],
  ['content.narrative', 'product-production.content.v1'],
  ['content.product-module', 'product-production.content.v1'],
  ['media.requirements', 'product-production.media-requirements.v1'],
])

const TTRPG_OPEN_AUTHOR_REPAIR_TASKS = new Map<string, string>([
  ['ttrpg.open.source-facts', 'product-production.ttrpg-open-source-facts.v1'],
  ['ttrpg.open.rule-system', 'product-production.ttrpg-open-rule-system.v1'],
  ['ttrpg.open.situation-layer', 'product-production.ttrpg-open-situation-layer.v1'],
  ['ttrpg.open.media-plan', 'product-production.media-requirements.v1'],
])

const TEXT_ADVENTURE_AUTHOR_REPAIR_TASKS = new Map<string, string>([
  ['content.story-bible', 'text-adventure.story-bible.v1'],
  ['content.cast-bible', 'text-adventure.cast-bible.v1'],
  ['content.adventure-architecture', 'text-adventure.production-architecture.v1'],
  ['content.narrative-arc-scenes', 'text-adventure.narrative-design.v1'],
  ['content.narrative-decision-plan', 'text-adventure.narrative-design.v1'],
  ['content.ending-route-plan', 'text-adventure.ending-route-plan.v1'],
  ['content.main-quest-plan', 'text-adventure.production-mainline.v1'],
  ['content.design', 'text-adventure.creative-direction.v1'],
  ['content.product-module', 'text-adventure.production-systems.v1'],
  ['content.adventure-side-quests', 'text-adventure.production-side-quests.v1'],
  ['content.adventure-ambient-events', 'text-adventure.production-ambient-events.v1'],
  ['content.quest-script.main.act-1.single', 'text-adventure.quest-script.v1'],
  ['content.quest-script.main.act-1.multi', 'text-adventure.quest-script.v1'],
  ['content.quest-script.main.act-2.single', 'text-adventure.quest-script.v1'],
  ['content.quest-script.main.act-2.multi', 'text-adventure.quest-script.v1'],
  ['content.quest-script.main.act-3.single', 'text-adventure.quest-script.v1'],
  ['content.quest-script.main.act-3.multi', 'text-adventure.quest-script.v1'],
  ['content.quest-script.supplemental', 'text-adventure.quest-script.v1'],
  ['content.scene-script.act-1.part-1', 'text-adventure.scene-script.v1'],
  ['content.scene-script.act-1.part-2', 'text-adventure.scene-script.v1'],
  ['content.scene-script.act-2.part-1', 'text-adventure.scene-script.v1'],
  ['content.scene-script.act-2.part-2', 'text-adventure.scene-script.v1'],
  ['content.scene-script.act-3.part-1', 'text-adventure.scene-script.v1'],
  ['content.scene-script.act-3.part-2', 'text-adventure.scene-script.v1'],
  ['content.dialogue-pass.act-1', 'text-adventure.dialogue-pass.v1'],
  ['content.dialogue-pass.act-2', 'text-adventure.dialogue-pass.v1'],
  ['content.dialogue-pass.act-3', 'text-adventure.dialogue-pass.v1'],
  ['media.requirements', 'text-adventure.visual-direction.v1'],
])

/**
 * Exact product contract for the single-call P2-P10 authoring tasks that can
 * consume an author's repair note or complete JSON revision. Keep task and
 * Skill identities paired: stage-shaped names alone are not authorization.
 * The open-world dispatcher is compile-time checked against this map.
 */
export const TEXT_OPEN_WORLD_AUTHOR_REPAIR_TASK_SKILL_IDS_V1 = {
  'p2.experience-design': 'text-open-world.production.experience-design.v1',
  'p2.gameplay-ruleset': 'text-open-world.production.gameplay-ruleset.v1',
  'p2.presentation-profile': 'text-open-world.production.presentation-profile.v1',
  'p3.story-architecture': 'text-open-world.production.story-architecture.v1',
  'p4.region-skeleton': 'text-open-world.production.region-skeleton.v1',
  'p4.player-build': 'text-open-world.production.player-build.v1',
  'p5.mainline': 'text-open-world.production.mainline.v1',
  'p6.significant-threads': 'text-open-world.production.significant-threads.v1',
  'p7.region-narrative-packs': 'text-open-world.production.region-narrative-packs.v1',
  'p8.quest-skeletons': 'text-open-world.production.quest-skeletons.v1',
  'p8.catalog.progression': 'text-open-world.production.progression-catalogs.v1',
  'p8.catalog.encounters': 'text-open-world.production.encounter-catalog.v1',
  'p8.catalog.items-rewards': 'text-open-world.production.item-reward-catalog.v1',
  'p8.catalog.crafting-economy': 'text-open-world.production.crafting-economy-catalog.v1',
  'p8.catalog.npc-runtime': 'text-open-world.production.npc-runtime-catalog.v1',
  'p8.catalog.map-interactions': 'text-open-world.production.map-interaction-catalog.v1',
  'p8f.quest-finalize': 'text-open-world.production.quest-finalize.v1',
  'p9.scene-scripts': 'text-open-world.production.scene-scripts.v1',
  'p10.system-finalize': 'text-open-world.production.system-finalize.v1',
} as const

export type TextOpenWorldAuthorRepairTaskKeyV1 =
  keyof typeof TEXT_OPEN_WORLD_AUTHOR_REPAIR_TASK_SKILL_IDS_V1

export interface ProductProductionTaskRecoveryPolicyV1 {
  taskKey: string
  retryAllowed: true
  repairNoteAllowed: boolean
  authorDraftAllowed: boolean
  repairFeedbackContextAllowed: boolean
  reason: 'author-repair-supported' | 'task-does-not-support-author-repair'
}

function supportsGenericAuthorRepair(
  productType: ProductionProductKindV1,
  task: ProductProductionPlanTaskV3,
): boolean {
  if (productType === 'text-open-world' || task.executionMode !== 'model' || task.failurePolicy !== 'pause') return false
  return GENERIC_AUTHOR_REPAIR_TASKS.get(task.taskKey) === task.skillId
    || (productType === 'ttrpg' && (TTRPG_OPEN_AUTHOR_REPAIR_TASKS.get(task.taskKey) === task.skillId
      || isTtrpgOpenProductionTaskV2(task) || isTtrpgOpenProductionTaskV3(task)))
    || (productType === 'text-adventure'
      && TEXT_ADVENTURE_AUTHOR_REPAIR_TASKS.get(task.taskKey) === task.skillId)
}

function supportsTextOpenWorldAuthorRepair(
  productType: ProductionProductKindV1,
  task: ProductProductionPlanTaskV3,
): boolean {
  const taskKey = task.taskKey as TextOpenWorldAuthorRepairTaskKeyV1
  const expectedSkillId = Object.prototype.hasOwnProperty.call(
    TEXT_OPEN_WORLD_AUTHOR_REPAIR_TASK_SKILL_IDS_V1,
    taskKey,
  )
    ? TEXT_OPEN_WORLD_AUTHOR_REPAIR_TASK_SKILL_IDS_V1[taskKey]
    : null
  return productType === 'text-open-world'
    && task.executionMode === 'model'
    && task.failurePolicy === 'pause'
    && expectedSkillId !== null
    && task.skillId === expectedSkillId
}

/**
 * Single recovery-capability policy for an already parsed Plan task.
 * P1 owns a bounded multi-call protocol, V2 is review-only, and provider or
 * deterministic tasks cannot safely consume an author-authored JSON payload.
 */
export function resolveProductProductionTaskRecoveryPolicyV1(input: {
  productType: ProductionProductKindV1
  task: ProductProductionPlanTaskV3
}): ProductProductionTaskRecoveryPolicyV1 {
  const authorRepairSupported = supportsGenericAuthorRepair(input.productType, input.task)
    || supportsTextOpenWorldAuthorRepair(input.productType, input.task)
  return {
    taskKey: input.task.taskKey,
    retryAllowed: true,
    repairNoteAllowed: authorRepairSupported,
    authorDraftAllowed: authorRepairSupported,
    repairFeedbackContextAllowed: authorRepairSupported,
    reason: authorRepairSupported ? 'author-repair-supported' : 'task-does-not-support-author-repair',
  }
}

/** Strictly parse the frozen Build Plan and inspect one exact task. */
export function inspectProductProductionBuildRecoveryPolicyV1(input: {
  productType: ProductionProductKindV1
  planJson: string
  taskKey: string
}): ProductProductionTaskRecoveryPolicyV1 {
  if (!STABLE_TASK_KEY.test(input.taskKey)) {
    throw new SfProjectCopyError("/source_055d8bdda9c45c1d29cfbe86", '[product-production-recovery] blocker taskKey 无效')
  }
  const plan = parseProductProductionPlanV3(input.planJson)
  if (plan.productType !== input.productType) {
    throw new SfProjectCopyError("/source_03bf9b2e3dec6fdd1ab4dd6b", '[product-production-recovery] Plan 与 Production 产品类型不一致')
  }
  const task = plan.tasks.find(candidate => candidate.taskKey === input.taskKey)
  if (!task) throw new SfProjectCopyError("/source_4b2da9644c888ab05ad382bc", '[product-production-recovery] blocker 任务不属于当前 Build Plan')
  return resolveProductProductionTaskRecoveryPolicyV1({ productType: input.productType, task })
}

/** Read only the stable task identity from a scheduler failure payload. */
export function readProductProductionRecoveryTaskKeyV1(failureJson: string): string | null {
  try {
    const failure = JSON.parse(failureJson) as { taskKey?: unknown }
    return typeof failure.taskKey === 'string' && STABLE_TASK_KEY.test(failure.taskKey)
      ? failure.taskKey : null
  } catch {
    return null
  }
}
