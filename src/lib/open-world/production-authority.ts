import { ProjectCopyError as SfProjectCopyError, ProjectCopyText as SfProjectCopyText, ProjectCopyFragment, ProjectCopyDiagnosticError, projectCopyErrorMessage, projectCopyParts } from "../../i18n/project-copy-value"
import { creatorAuthorityRecord, creatorAuthorityDiagnostic } from '../../i18n/creator-artifact-messages'
import type {
  ProductBuildRecordV1,
  ProductProductionBriefRecordV1,
  ProductProductionCommandRecordV1,
  ProductProductionPlanTaskV3,
  ProductProductionPlanV3,
  ProductProductionRecordV1,
  TextOpenWorldProductionTaskContractV1,
  WorkspaceScope,
} from '../types'
import { db } from '../db/schema'
import {
  canonicalProductProductionJsonV2,
  hashProductProductionValueV2,
  isSha256Hash,
} from '../product-production/hash'
import { parseProductProductionPlanV3 } from '../product-production/plan'
import { assertRecordInScope } from '../workspace/scope'
import {
  TEXT_OPEN_WORLD_PRODUCTION_SOURCE_LIMITS_V1,
  TEXT_OPEN_WORLD_PRODUCTION_TASK_CONTRACTS_V1,
  createTextOpenWorldProductionPlanV1,
  textOpenWorldProductionTaskContractsForBudgetV1,
} from './production-contract'
import { textOpenWorldProductionEstimateProfileV1 } from './production-budget'
import { readTextOpenWorldCreatorExecutionBriefV1 } from './creator-production-start'

const STABLE_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const MAX_PRODUCTION_AUTHORITY_COMMAND_ROWS = 65_536

export interface TextOpenWorldProductionTaskAuthorityV1 {
  taskKey: string
  valid: boolean
  validatorId: string | null
  diagnostic: string | null
}

export interface TextOpenWorldProductionPlanAuthorityV1 {
  valid: boolean
  diagnostic: string | null
  origin: 'structural-only' | 'creator-start-v1' | 'creator-repair-v1' | 'creator-media-v1' | 'creator-budget-recovery-v1' | 'invalid'
  authorityReceiptHash: string | null
  tasks: ReadonlyMap<string, TextOpenWorldProductionTaskAuthorityV1>
}

function sameStrings(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index])
}

function validReceipts(task: ProductProductionPlanTaskV3): boolean {
  return task.requiredReceipts.length === task.dependsOn.length
    && task.requiredReceipts.every((receipt, index) => (
      receipt.taskKey === task.dependsOn[index]
      && (receipt.receiptHash === null || isSha256Hash(receipt.receiptHash))
    ))
}

function commonTaskError(
  task: ProductProductionPlanTaskV3,
  contract: TextOpenWorldProductionTaskContractV1,
  expectedPriority: number,
): string | ProjectCopyFragment | null {
  if (task.lane !== contract.lane || task.kind !== `text-open-world.${contract.taskKey}`
    || task.skillId !== contract.skillId || task.executionMode !== contract.executionMode) {
    return new SfProjectCopyText("/source_e92c2b01a68da082084fcb84", 'lane/kind/Skill/executionMode 与官方任务合同不一致')
  }
  if (!validReceipts(task) || !sameStrings(task.subjectLockKeys, task.outputArtifactKeys)
    || task.priority !== expectedPriority || task.maxAttempts !== contract.retryPolicy.maxAttempts
    || task.failurePolicy !== contract.failurePolicy || task.fallbackTaskKey !== null
    || task.reuse !== null) {
    return new SfProjectCopyText("/source_c78fc37b26daa70a2c868baa", 'receipt/subject lock/priority/retry/failure/reuse 与官方任务合同不一致')
  }
  if (task.timeoutMs !== Math.max(1, Math.min(contract.timeoutMs, task.budgetReservation.durationMs))) {
    return new SfProjectCopyText("/source_38defc5325a602d27584eb99", 'timeout 未闭合到官方任务合同与冻结预算')
  }
  if (new Set(task.acceptanceGateIds).size !== task.acceptanceGateIds.length
    || contract.completion.requiredGateIds.some(gate => !task.acceptanceGateIds.includes(gate))) {
    return new SfProjectCopyText("/source_4a356d4e5c836a2bc6745815", '缺少官方必需 completion gate 或 gate 重复')
  }
  if (task.executionMode === 'model') {
    if (task.concurrencyGroup !== 'text-provider'
      || task.budgetReservation.modelCalls !== contract.recommendedModelCalls
      || task.budgetReservation.inputTokens < 1 || task.budgetReservation.outputTokens < 1
      || task.budgetReservation.mediaCalls !== 0
      || task.capabilityRequirementKeys.some(key => !STABLE_KEY.test(key))) {
      return new SfProjectCopyText("/source_59359f7113b2f0465fcc3179", '模型并发组、调用/token预算或能力绑定不符合官方合同')
    }
  } else if (task.concurrencyGroup !== 'deterministic'
    || task.budgetReservation.modelCalls !== 0
    || task.budgetReservation.inputTokens !== 0 || task.budgetReservation.outputTokens !== 0
    || task.budgetReservation.mediaCalls !== 0
    || task.capabilityRequirementKeys.length !== 0) {
    return new SfProjectCopyText("/source_59be6075efd6c216b20070fd", '确定性任务携带了非官方模型、媒资或能力预算')
  }
  return null
}

function consecutiveKeys(prefix: string, width: number, values: readonly string[]): boolean {
  return values.length > 0 && values.every((value, index) => (
    value === `${prefix}.${String(index + 1).padStart(width, '0')}`
  ))
}

function mediaTaskError(
  task: ProductProductionPlanTaskV3,
  media: 'visual' | 'audio',
): string | ProjectCopyFragment | null {
  const visual = media === 'visual'
  const expectedOutputs = task.outputArtifactKeys
  const expectedPrefix = visual ? 'text-open-world.media.visual' : 'text-open-world.media.audio'
  if (task.taskKey !== `media.${media}` || task.lane !== media
    || task.kind !== `text-open-world.${visual ? 'image' : 'audio'}-bundle`
    || task.skillId !== 'product-production.media-request.v1'
    || task.executionMode !== 'media-provider'
    || !sameStrings(task.dependsOn, ['p10.system-finalize'])
    || !sameStrings(task.inputArtifactKeys, ['text-open-world.media-requirements'])
    || !consecutiveKeys(expectedPrefix, 3, expectedOutputs)
    || !sameStrings(task.subjectLockKeys, expectedOutputs)
    || !validReceipts(task) || task.concurrencyGroup !== 'media-provider'
    || task.priority !== 50 || task.maxAttempts !== 2
    || task.timeoutMs !== Math.max(1, Math.min(600_000, task.budgetReservation.durationMs))
    || task.failurePolicy !== 'pause' || task.fallbackTaskKey !== null
    || !sameStrings(task.acceptanceGateIds, ['media.integrity', 'media.rights'])
    || task.reuse !== null || task.budgetReservation.modelCalls !== 0
    || task.budgetReservation.inputTokens !== 0 || task.budgetReservation.outputTokens !== 0
    || task.budgetReservation.mediaCalls !== expectedOutputs.length
    || task.requirementKeys.some(key => typeof key !== 'string' || !key.trim())
    || task.capabilityRequirementKeys.some(key => !STABLE_KEY.test(key))) {
    return new SfProjectCopyText("/source_cf7f1c9a2e313b4f97162dc1", '媒资任务未闭合到官方 provider、输出、预算、gate 或依赖合同')
  }
  return null
}

/**
 * Recognizes the exact product-owned P0→QA plan shape. This deliberately does
 * not accept an arbitrary self-declared Plan/gate set as product authority.
 * Narrative taste remains a later playtest concern; this contract only proves
 * that accepted output came through the registered production topology.
 */
export function inspectTextOpenWorldProductionPlanAuthorityV1(
  plan: ProductProductionPlanV3,
): TextOpenWorldProductionPlanAuthorityV1 {
  const result = new Map<string, TextOpenWorldProductionTaskAuthorityV1>()
  const repairContracts = textOpenWorldProductionTaskContractsForBudgetV1('bounded-repair-v1')
  // Recognize one complete official profile, never a task-by-task mixture.
  // Durable authority below still rebuilds it from the signed Start estimate.
  const contracts = repairContracts.filter(task => task.executionMode === 'model').every(contract => (
    plan.tasks.find(task => task.taskKey === contract.taskKey)?.budgetReservation.modelCalls
      === contract.recommendedModelCalls
  )) ? repairContracts : TEXT_OPEN_WORLD_PRODUCTION_TASK_CONTRACTS_V1
  const contractByKey = new Map(contracts.map(contract => [contract.taskKey, contract]))
  const taskByKey = new Map(plan.tasks.map(task => [task.taskKey, task]))
  const extras = plan.tasks.filter(task => !contractByKey.has(task.taskKey))
  let planError: string | ProjectCopyFragment | null = null
  if (plan.schema !== 'storyforge.product-production-plan' || plan.version !== 3
    || plan.productType !== 'text-open-world' || plan.terminalTaskKey !== 'qa.release'
    || plan.concurrency.maximumCostBearingTasks !== 3
    || plan.concurrency.maximumTextProviderTasks !== 2
    || plan.concurrency.maximumMediaProviderTasks !== 1
    || taskByKey.size !== plan.tasks.length
    || contracts.some(contract => !taskByKey.has(contract.taskKey))
    || extras.some(task => !['media.visual', 'media.audio'].includes(task.taskKey))
    || extras.length > 2) {
    planError = new SfProjectCopyText("/source_1f33009fa384f5a0727891d7", 'Plan 不是完整且唯一的官方 P0→QA 拓扑')
  }

  const p0 = taskByKey.get('p0.source-lock')
  const sourceUnitKeys = p0?.outputArtifactKeys.slice(1) ?? []
  if (!p0 || p0.outputArtifactKeys[0] !== 'text-open-world.source-pin'
    || sourceUnitKeys.length < 1
    || sourceUnitKeys.length > TEXT_OPEN_WORLD_PRODUCTION_SOURCE_LIMITS_V1.maximumUnits
    || !sourceUnitKeys.every((key, index) => key === (index === 0
      ? 'text-open-world.source-pin-unit'
      : `text-open-world.source-pin-unit.${String(index + 1).padStart(5, '0')}`))) {
    planError ??= new SfProjectCopyText("/source_2dfd17f78cdbfb214290243f", 'P0 SourcePin 输出不是官方连续有界闭包')
  }
  const p1 = taskByKey.get('p1.source-curation')
  if (!p1 || !sameStrings(p1.inputArtifactKeys, ['text-open-world.source-pin', ...sourceUnitKeys])) {
    planError ??= new SfProjectCopyText("/source_8ada6e52b35fefd5601dfdc7", 'P1 未精确读取 P0 的完整来源单元集合')
  }

  const mediaTasks = (['media.visual', 'media.audio'] as const)
    .flatMap(key => taskByKey.get(key) ?? [])
  const mediaOutputs = mediaTasks.flatMap(task => task.outputArtifactKeys)
  const v3 = taskByKey.get('v3.runtime-package')
  const v3Contract = contractByKey.get('v3.runtime-package')!
  if (!v3 || !sameStrings(v3.dependsOn, [...v3Contract.dependsOn, ...mediaTasks.map(task => task.taskKey)])
    || !sameStrings(v3.inputArtifactKeys, [...v3Contract.inputArtifactKeys, ...mediaOutputs])) {
    planError ??= new SfProjectCopyText("/source_8540520add84ad0e1278b04b", 'V3 未精确汇合官方内容与媒资任务')
  }

  for (const [index, contract] of contracts.entries()) {
    const task = taskByKey.get(contract.taskKey)
    let error = task ? commonTaskError(task, contract, 1_000 - index * 10) : new SfProjectCopyText("/source_1e699500d3f60b8394a80466", '任务缺失')
    if (!error && task) {
      const expectedDepends = contract.taskKey === 'v3.runtime-package'
        ? [...contract.dependsOn, ...mediaTasks.map(item => item.taskKey)] : contract.dependsOn
      const expectedInputs = contract.taskKey === 'p1.source-curation'
        ? ['text-open-world.source-pin', ...sourceUnitKeys]
        : contract.taskKey === 'v3.runtime-package'
          ? [...contract.inputArtifactKeys, ...mediaOutputs] : contract.inputArtifactKeys
      const expectedOutputs = contract.taskKey === 'p0.source-lock'
        ? ['text-open-world.source-pin', ...sourceUnitKeys] : contract.outputArtifactKeys
      if (!sameStrings(task.dependsOn, expectedDepends)
        || !sameStrings(task.inputArtifactKeys, expectedInputs)
        || !sameStrings(task.outputArtifactKeys, expectedOutputs)
        || task.requirementKeys.length !== 0
        || (contract.taskKey !== 'qa.release'
          && !sameStrings(task.acceptanceGateIds, contract.completion.requiredGateIds))) {
        error = new SfProjectCopyText("/source_20a3e81e8c6f512c7f55f28f", '依赖、输入、输出、requirements 或 gate 与官方任务合同不一致')
      }
    }
    if (error) planError ??= projectCopyParts([contract.taskKey, ': ', error])
    result.set(contract.taskKey, creatorAuthorityRecord({
      taskKey: contract.taskKey,
      valid: error == null,
      validatorId: error == null ? `text-open-world.${contract.taskKey}.production-contract.v1` : null,
      diagnostic: error,
    }))
  }
  for (const media of ['visual', 'audio'] as const) {
    const task = taskByKey.get(`media.${media}`)
    if (!task) continue
    const error = mediaTaskError(task, media)
    if (error) planError ??= projectCopyParts([task.taskKey, ': ', error])
    result.set(task.taskKey, creatorAuthorityRecord({
      taskKey: task.taskKey,
      valid: error == null,
      validatorId: error == null ? `text-open-world.${task.taskKey}.production-contract.v1` : null,
      diagnostic: error,
    }))
  }
  if (planError) {
    for (const [key, task] of result) result.set(key, creatorAuthorityRecord({
      ...task,
      valid: false,
      validatorId: null,
      diagnostic: creatorAuthorityDiagnostic(task) ?? planError,
    }))
  }
  return creatorAuthorityRecord({
    valid: planError == null,
    diagnostic: planError,
    origin: 'structural-only',
    authorityReceiptHash: null,
    tasks: result,
  })
}

function invalidateOriginAuthorityV1(
  structural: TextOpenWorldProductionPlanAuthorityV1,
  diagnostic: string | ProjectCopyFragment,
): TextOpenWorldProductionPlanAuthorityV1 {
  return creatorAuthorityRecord({
    valid: false,
    diagnostic,
    origin: 'invalid',
    authorityReceiptHash: null,
    tasks: new Map([...structural.tasks].map(([taskKey, task]) => [taskKey, creatorAuthorityRecord({
      ...task,
      valid: false,
      validatorId: null,
      diagnostic: creatorAuthorityDiagnostic(task) ?? diagnostic,
    })])),
  })
}

function exactCreatorStartResultV1(value: string): Record<string, unknown> | null {
  try {
    const row = JSON.parse(value) as unknown
    if (!row || typeof row !== 'object' || Array.isArray(row)) return null
    const result = row as Record<string, unknown>
    const keys = ['buildId', 'buildNumber', 'briefRevision', 'briefHash', 'sourcePlanHash', 'planHash', 'startHash']
    if (Object.prototype.hasOwnProperty.call(result, 'parentBuildNumber')) keys.push('parentBuildNumber', 'parentBriefHash')
    if (Object.keys(result).length !== keys.length
      || keys.some(key => !Object.prototype.hasOwnProperty.call(result, key))
      || canonicalProductProductionJsonV2(result) !== value) return null
    return result
  } catch {
    return null
  }
}

/**
 * Upgrades a structurally official-looking Plan to production authority only
 * when it can be rebuilt from the frozen Creator Brief/SourcePlan/Start chain
 * and matched to the one successful durable start-command receipt.
 */
async function verifyTextOpenWorldProductionPlanAuthorityV1(input: {
  production: ProductProductionRecordV1 & { id: number }
  build: ProductBuildRecordV1 & { id: number }
  briefRow: (ProductProductionBriefRecordV1 & { id: number }) | null
  startCommand: (ProductProductionCommandRecordV1 & { id: number }) | null
  plan: ProductProductionPlanV3
  restartParent: (ProductBuildRecordV1 & { id: number }) | null
}): Promise<TextOpenWorldProductionPlanAuthorityV1> {
  const structural = inspectTextOpenWorldProductionPlanAuthorityV1(input.plan)
  if (!structural.valid) return structural
  try {
    const { production, build, briefRow, startCommand, plan } = input
    if (!briefRow || !startCommand
      || (production.currentBuildNumber ?? 0) < build.buildNumber
      || (production.currentBriefRevision ?? 0) < build.briefRevision
      || build.productionId !== production.id
      || briefRow.productionId !== production.id
      || briefRow.revision !== build.briefRevision
      || briefRow.briefHash !== build.briefHash
      || briefRow.briefKind !== 'text-open-world-creator-v1'
      || briefRow.status !== 'authorized'
      || briefRow.authorizedAt == null
      || startCommand.productionId !== production.id
      || startCommand.projectId !== production.projectId
      || startCommand.worldId !== production.worldId
      || startCommand.workId !== production.workId
      || startCommand.type !== 'authorize-text-open-world-creator-start'
      || startCommand.status !== 'succeeded'
      || startCommand.errorCode !== null
      || startCommand.expectedStateRevision == null
      || startCommand.completedAt == null
      || startCommand.createdAt > startCommand.completedAt
      || !isSha256Hash(startCommand.payloadHash)) {
      throw new SfProjectCopyError("/source_b7c7b84235831d6fbcb4c190", 'Creator Brief、Build 或成功启动命令身份不闭合')
    }
    const contracts = await readTextOpenWorldCreatorExecutionBriefV1({
      briefRow,
      planJson: build.planJson,
    })
    const expectedInitialPlan = await createTextOpenWorldProductionPlanV1({
      budgetProfile: textOpenWorldProductionEstimateProfileV1(contracts.start.preflight.estimate),
      buildNumber: build.buildNumber,
      controlEpoch: contracts.start.productionPlanControlEpoch,
      brief: contracts.executionBrief,
      briefHash: contracts.start.executionBriefHash,
      authoritativeBriefHash: contracts.creatorBrief.briefHash,
      sourceUnitArtifactKeys: contracts.sourcePlan.sourceUnitArtifactKeys,
      sourceTotalChars: contracts.sourcePlan.sourceKind === 'world-release'
        ? 0 : TEXT_OPEN_WORLD_PRODUCTION_SOURCE_LIMITS_V1.maximumTotalChars,
      mediaCostAuthorized: false,
    })
    const expectedInitialHash = await hashProductProductionValueV2(expectedInitialPlan)
    const expectedCurrentPlan = {
      ...expectedInitialPlan,
      // Reading the frozen Start is also needed between a recovery command
      // advancing the Build epoch and the scheduler's atomic Plan/carry commit.
      // Current execution authority separately requires Plan/Build epoch equality.
      controlEpoch: plan.controlEpoch,
    }
    if (expectedInitialHash !== contracts.start.productionPlanHash
      || plan.controlEpoch > build.controlEpoch
      || canonicalProductProductionJsonV2(expectedCurrentPlan) !== canonicalProductProductionJsonV2(plan)
      || canonicalProductProductionJsonV2(plan) !== build.planJson
      || await hashProductProductionValueV2(plan) !== build.planHash
      || build.authorizedAt !== contracts.start.authorizedAt
      || briefRow.authorizedAt !== contracts.start.authorizedAt
      || startCommand.expectedStateRevision !== contracts.start.authorStartRevision) {
      throw new SfProjectCopyError("/source_1a6134e241e41cd9433fdf17", '当前 Plan 不能由作者冻结输入和官方编译器逐字节重建')
    }
    const commandResult = exactCreatorStartResultV1(startCommand.resultJson)
    if (!commandResult
      || !Number.isSafeInteger(commandResult.buildId)
      || commandResult.buildId !== build.id
      || commandResult.buildNumber !== build.buildNumber
      || commandResult.briefRevision !== briefRow.revision
      || commandResult.briefHash !== contracts.creatorBrief.briefHash
      || commandResult.sourcePlanHash !== contracts.sourcePlan.planHash
      || commandResult.planHash !== contracts.start.productionPlanHash
      || commandResult.startHash !== contracts.start.startHash) {
      throw new SfProjectCopyError("/source_9ad4c9545bf2782efa13c43f", '成功启动命令回执与 Creator 冻结链不一致')
    }
    if (build.parentBuildNumber != null) {
      const parent = input.restartParent
      if (!parent || parent.buildNumber !== build.parentBuildNumber
        || parent.status !== 'cancelled' || parent.releasedProductReleaseId != null
        || build.sourceProductReleaseId != null || parent.buildNumber >= build.buildNumber
        || parent.briefRevision >= build.briefRevision
        || commandResult.parentBuildNumber !== parent.buildNumber
        || commandResult.parentBriefHash !== parent.briefHash) {
        throw new SfProjectCopyError("/source_ec807ec6500f90675aa5f512", '后继制作的已取消父 Build 与重新授权回执不闭合')
      }
    } else if ('parentBuildNumber' in commandResult || 'parentBriefHash' in commandResult) {
      throw new SfProjectCopyError("/source_6b923594f0eebc17795f4ad2", '初始制作不能声明不存在的父 Build')
    }
    const authorityReceiptHash = await hashProductProductionValueV2({
      schema: 'storyforge.text-open-world-production-plan-authority-receipt',
      version: 1,
      productionId: production.id,
      productionKey: production.productionKey,
      buildId: build.id,
      buildNumber: build.buildNumber,
      controlEpoch: build.controlEpoch,
      briefRevision: briefRow.revision,
      creatorBriefHash: contracts.creatorBrief.briefHash,
      sourcePlanHash: contracts.sourcePlan.planHash,
      startHash: contracts.start.startHash,
      initialPlanHash: expectedInitialHash,
      currentPlanHash: build.planHash,
      startCommand: { ...startCommand, id: startCommand.id },
    })
    const authority: TextOpenWorldProductionPlanAuthorityV1 = {
      ...structural,
      origin: 'creator-start-v1',
      authorityReceiptHash,
    }
    return authority
  } catch (cause) {
    return invalidateOriginAuthorityV1(
      structural,
      projectCopyErrorMessage(cause) ?? (cause instanceof Error ? cause.message : new SfProjectCopyText("/source_7bca0c48aa06c97c44da6c5e", 'Creator 生产来源权威无法验证')),
    )
  }
}

export interface TextOpenWorldProductionPlanAuthoritySnapshotV1 {
  authority: TextOpenWorldProductionPlanAuthorityV1
  evidenceHash: string
  production: ProductProductionRecordV1 & { id: number }
  build: ProductBuildRecordV1 & { id: number }
  plan: ProductProductionPlanV3
}

/**
 * The only public upgrade path from structural inspection to Creator production
 * authority. Every authority-bearing value is reconstructed from rows read from
 * IndexedDB here; callers cannot submit a self-consistent in-memory row set.
 */
export async function readTextOpenWorldProductionPlanAuthorityV1(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  /** Read the frozen origin of a paused, unfinished Build for author revision.
   * This does not grant current-epoch task execution authority. */
  purpose?: 'paused-content-revision'
}): Promise<TextOpenWorldProductionPlanAuthoritySnapshotV1> {
  const { scope } = input
  const [productionValue, buildValue] = await Promise.all([
    db.productProductions.get(input.productionId),
    db.productBuilds.get(input.buildId),
  ])
  if (!productionValue?.id || !buildValue?.id
    || !await assertRecordInScope(scope, 'productProductions', productionValue, { owner: 'work' })
    || !await assertRecordInScope(scope, 'productBuilds', buildValue, { owner: 'work' })
    || productionValue.productType !== 'text-open-world'
    || buildValue.productionId !== productionValue.id
    || productionValue.currentBuildNumber !== buildValue.buildNumber) {
    throw new SfProjectCopyError("/source_843d1cbfe7213a9a9682e088", '[text-open-world-production-authority] 当前 Production/Build 不存在或作用域不闭合')
  }
  const production = productionValue as ProductProductionRecordV1 & { id: number }
  const build = buildValue as ProductBuildRecordV1 & { id: number }
  const plan = parseProductProductionPlanV3(build.planJson, undefined, build.briefHash)
  const pausedRevision = input.purpose === 'paused-content-revision'
  if (pausedRevision && (production.status !== 'paused' || build.status !== 'paused'
    || !['building', 'recovery-required'].includes(build.resumeState ?? '')
    || production.controlEpoch !== build.controlEpoch
    || build.releasedProductReleaseId != null || build.rootTerminalReceiptHash != null)) {
    throw new SfProjectCopyError("/source_5a2a4d35d969266e2e189922", '[text-open-world-production-authority] 只有未完成 Preview 的暂停 Build 可读取修订权威')
  }
  if (plan.buildNumber !== build.buildNumber
    || (pausedRevision ? plan.controlEpoch > build.controlEpoch : plan.controlEpoch !== build.controlEpoch)
    || build.planHash !== await hashProductProductionValueV2(plan)) {
    throw new SfProjectCopyError("/source_3964ce25c76128efc7372d50", '[text-open-world-production-authority] 当前 Build Plan 身份不闭合')
  }
  if (build.parentBuildNumber != null) {
    try {
      const { readTextOpenWorldCreatorDerivedBuildAuthorityV1 } = await import(
        './creator-derived-authority'
      )
      const derived = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({
        scope,
        buildId: build.id,
      })
      const structuralPlan = {
        ...derived.productionPlan,
        tasks: derived.productionPlan.tasks.map(task => ({ ...task, reuse: null })),
      }
      const structural = inspectTextOpenWorldProductionPlanAuthorityV1(structuralPlan)
      if (!structural.valid) throw new ProjectCopyDiagnosticError(creatorAuthorityDiagnostic(structural) ?? new SfProjectCopyText("/source_63ef5244d25c4f435c11c299", '派生 Creator Plan 结构不合法'))
      const authorityReceiptHash = await hashProductProductionValueV2({
        schema: 'storyforge.text-open-world-production-derived-authority-receipt',
        version: 1,
        origin: derived.origin,
        authorizationHash: derived.authorizationHash,
        commandChain: derived.commandChain.map(command => ({
          commandId: command.commandId,
          payloadHash: command.payloadHash,
          expectedStateRevision: command.expectedStateRevision,
          completedAt: command.completedAt,
        })),
        targetBuildNumber: derived.build.buildNumber,
        targetPlanHash: derived.build.planHash,
      })
      return {
        authority: {
          ...structural,
          origin: derived.origin,
          authorityReceiptHash,
        },
        evidenceHash: await hashProductProductionValueV2({
          schema: 'storyforge.text-open-world-governance-production-derived-authority-evidence',
          version: 1,
          origin: derived.origin,
          production: { ...derived.production, id: derived.production.id },
          targetBuild: { ...derived.build, id: derived.build.id },
          brief: { ...derived.briefRow, id: derived.briefRow.id },
          commandChain: derived.commandChain.map(command => ({ ...command, id: command.id })),
          authorizationHash: derived.authorizationHash,
          authorization: derived.repair?.authorization ?? derived.media?.authorization
            ?? (derived.origin === 'creator-budget-recovery-v1' ? derived.budgetRecovery.authorization : null),
        }),
        production: derived.production,
        build: derived.build,
        plan: derived.productionPlan,
      }
    } catch (cause) {
      return {
        authority: invalidateOriginAuthorityV1(
          inspectTextOpenWorldProductionPlanAuthorityV1({
            ...plan,
            tasks: plan.tasks.map(task => ({ ...task, reuse: null })),
          }),
          projectCopyErrorMessage(cause) ?? (cause instanceof Error ? cause.message : new SfProjectCopyText("/source_06fb24337b11df7436857451", 'Creator 派生 Build 权威无法验证')),
        ),
        evidenceHash: await hashProductProductionValueV2({
          schema: 'storyforge.text-open-world-governance-production-derived-authority-invalid',
          version: 1,
          productionId: production.id,
          buildId: build.id,
          planHash: build.planHash,
        }),
        production,
        build,
        plan,
      }
    }
  }
  return readCreatorStartSnapshotV1({ scope, production, build, plan })
}

/** Reads frozen start authority, including historical starts and an older Plan
 * awaiting recovery. This does not grant current-epoch execution authority. */
export async function readTextOpenWorldCreatorStartPlanAuthorityV1(input: {
  scope: WorkspaceScope
  buildId: number
}): Promise<TextOpenWorldProductionPlanAuthoritySnapshotV1 & {
  startCommand: (ProductProductionCommandRecordV1 & { id: number }) | null
}> {
  const { scope } = input
  const build = await db.productBuilds.get(input.buildId)
  const production = build ? await db.productProductions.get(build.productionId) : null
  if (!build?.id || !production?.id || production.productType !== 'text-open-world'
    || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })
    || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_65f9b18f93774739fcdb6f05", '[text-open-world-production-authority] Creator Start Build 不存在或越界')
  }
  const plan = parseProductProductionPlanV3(build.planJson, undefined, build.briefHash)
  if (plan.buildNumber !== build.buildNumber || plan.controlEpoch > build.controlEpoch
    || await hashProductProductionValueV2(plan) !== build.planHash) {
    throw new SfProjectCopyError("/source_25f90e5332a2e6457b3fa379", '[text-open-world-production-authority] Creator Start Plan 身份不闭合')
  }
  return readCreatorStartSnapshotV1({
    scope, production: production as ProductProductionRecordV1 & { id: number },
    build: build as ProductBuildRecordV1 & { id: number }, plan,
  })
}

async function readCreatorStartSnapshotV1(input: {
  scope: WorkspaceScope
  production: ProductProductionRecordV1 & { id: number }
  build: ProductBuildRecordV1 & { id: number }
  plan: ProductProductionPlanV3
}): Promise<TextOpenWorldProductionPlanAuthoritySnapshotV1 & {
  startCommand: (ProductProductionCommandRecordV1 & { id: number }) | null
}> {
  const { scope, production, build, plan } = input
  const parent = build.parentBuildNumber == null ? null : await db.productBuilds
    .where('[productionId+buildNumber]').equals([production.id, build.parentBuildNumber]).first()
  if (parent && !await assertRecordInScope(scope, 'productBuilds', parent, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_a25ec1305b04583fa6c5db1a", '[text-open-world-production-authority] Creator Start 父 Build 越界')
  }
  const brief = await db.productProductionBriefs
    .where('[productionId+revision]')
    .equals([production.id, build.briefRevision])
    .first()
  if (brief && (!await assertRecordInScope(
    scope, 'productProductionBriefs', brief, { owner: 'work' },
  ) || brief.productionId !== production.id)) {
    throw new SfProjectCopyError("/source_db447cf1613a404096a87110", '[text-open-world-production-authority] Creator Brief 作用域完整性错误')
  }
  const commandRows = await db.productProductionCommands
    .where('[productionId+status]')
    .equals([production.id, 'succeeded'])
    .filter(row => row.type === 'authorize-text-open-world-creator-start')
    .limit(MAX_PRODUCTION_AUTHORITY_COMMAND_ROWS + 1)
    .toArray()
  if (commandRows.length > MAX_PRODUCTION_AUTHORITY_COMMAND_ROWS) {
    throw new SfProjectCopyError("/source_8bb75076e8b9a9cec3f229bc", '[text-open-world-production-authority] Creator Start 命令历史超过安全上限')
  }
  for (const command of commandRows) {
    if (!await assertRecordInScope(
      scope, 'productProductionCommands', command, { owner: 'work' },
    ) || command.productionId !== production.id) {
      throw new SfProjectCopyError("/source_0e06c8cc3d2c49328b68aa48", '[text-open-world-production-authority] Creator Start 命令作用域完整性错误')
    }
  }
  const briefRow = brief?.id == null
    ? null : brief as ProductProductionBriefRecordV1 & { id: number }
  const matchingCommands = briefRow == null ? [] : commandRows.filter(command => {
    try {
      const result = JSON.parse(command.resultJson) as Record<string, unknown>
      return result.buildId === build.id
        && result.buildNumber === build.buildNumber
        && result.briefRevision === build.briefRevision
        && result.briefHash === build.briefHash
        && result.sourcePlanHash === briefRow.sourcePlanHash
        && result.startHash === briefRow.confirmedBriefHash
    } catch {
      return false
    }
  })
  const startCommand = matchingCommands.length === 1 && matchingCommands[0].id != null
    ? matchingCommands[0] as ProductProductionCommandRecordV1 & { id: number }
    : null
  const authority = await verifyTextOpenWorldProductionPlanAuthorityV1({
    production,
    build,
    briefRow,
    startCommand,
    plan,
    restartParent: parent?.id == null ? null : parent as ProductBuildRecordV1 & { id: number },
  })
  return {
    authority,
    startCommand,
    evidenceHash: await hashProductProductionValueV2({
      schema: 'storyforge.text-open-world-governance-production-authority-evidence',
      version: 1,
      production: { ...production, id: production.id },
      build: { ...build, id: build.id },
      brief: briefRow == null ? null : { ...briefRow, id: briefRow.id },
      restartParent: parent ?? null,
      commands: commandRows.map(row => ({ ...row, id: row.id ?? null }))
        .sort((left, right) => (left.id ?? -1) - (right.id ?? -1)),
    }),
    production,
    build,
    plan,
  }
}
