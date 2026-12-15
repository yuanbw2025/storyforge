import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import type {
  ProductBuildArtifactRecordV1,
  ProductBuildRecordV1,
  ProductProductionBriefRecordV1,
  ProductProductionCommandRecordV1,
  ProductProductionPlanV3,
  ProductProductionRecordV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope, resolveScope } from '../workspace/scope'
import {
  canonicalProductProductionJsonV2,
  hashProductProductionValueV2,
  isSha256Hash,
} from '../product-production/hash'
import { parseProductProductionPlanV3 } from '../product-production/plan'
import {
  parseTextOpenWorldCreatorRepairAuthorizationV1,
  type TextOpenWorldCreatorRepairAuthorizationV1,
} from './creator-artifact-repair-contract'
import type {
  ProductProductionBriefV3,
  TextOpenWorldCreatorBriefV1,
  TextOpenWorldCreatorProductionStartV1,
  TextOpenWorldCreatorProductionSourcePlanV1,
} from '../types'
import type {
  ProductProductionTaskExecutionResultV1,
} from '../product-production/scheduler'

const MAXIMUM_REPAIR_COMMANDS = 128

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_2b1f636bd893aad086beab79", `[text-open-world-creator-repair-authority] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function sameJson(left: unknown, right: unknown): boolean {
  return canonicalProductProductionJsonV2(left) === canonicalProductProductionJsonV2(right)
}

function activeArtifacts(
  build: ProductBuildRecordV1 & { id: number },
  rows: ProductBuildArtifactRecordV1[],
): ProductBuildArtifactRecordV1[] {
  return rows.filter(row => row.controlEpoch === build.controlEpoch
    && (row.status === 'accepted' || row.status === 'carried-forward'))
}

function stripReuse(plan: ProductProductionPlanV3): ProductProductionPlanV3 {
  return {
    ...plan,
    tasks: plan.tasks.map(task => ({
      ...task,
      requiredReceipts: task.requiredReceipts.map(receipt => ({ ...receipt, receiptHash: null })),
      reuse: null,
    })),
  }
}

async function validateRepairPlanV1(input: {
  authorization: TextOpenWorldCreatorRepairAuthorizationV1
  sourceBuild: ProductBuildRecordV1 & { id: number }
  targetBuild: ProductBuildRecordV1 & { id: number }
  sourcePlan: ProductProductionPlanV3
  targetPlan: ProductProductionPlanV3
  sourceArtifacts: ProductBuildArtifactRecordV1[]
}): Promise<ProductProductionPlanV3> {
  const { authorization, sourceBuild, targetBuild, sourcePlan, targetPlan } = input
  const impact = authorization.impactPlan
  const normalizedTarget = stripReuse({
    ...targetPlan,
    buildNumber: sourcePlan.buildNumber,
    controlEpoch: sourcePlan.controlEpoch,
  })
  if (!sameJson(normalizedTarget, stripReuse(sourcePlan))) {
    fail(new SfProjectCopyText("/source_851347ea195b83289af9fd58",'repair Plan 改动了冻结 DAG、预算、能力或验收门'))
  }
  const contracts = sourcePlan.tasks.map(task => ({ taskKey: task.taskKey, dependsOn: task.dependsOn }))
  const { textOpenWorldProductionTaskDescendantsV1 } = await import('./production-contract')
  const expectedStale = new Set(impact.targetTaskKeys.flatMap(taskKey => (
    textOpenWorldProductionTaskDescendantsV1(taskKey, contracts)
  )))
  const expectedStaleKeys = sourcePlan.tasks.filter(task => expectedStale.has(task.taskKey)).map(task => task.taskKey)
  const expectedReuseKeys = sourcePlan.tasks.filter(task => !expectedStale.has(task.taskKey)).map(task => task.taskKey)
  if (!sameJson(expectedStaleKeys, impact.staleTaskKeys)
    || !sameJson(expectedReuseKeys, impact.reuseTaskKeys)) {
    fail(new SfProjectCopyText("/source_65a0b8b1e0481fa0a66c9354",'repair authorization 的 stale/reuse 闭包不能由冻结 DAG 重建'))
  }
  const handoffByTask = new Map(impact.handoffs.map(handoff => [handoff.ownerTaskKey, handoff]))
  const sourceByKey = new Map(activeArtifacts(sourceBuild, input.sourceArtifacts)
    .map(row => [row.artifactKey, row]))
  const initialTasks = []
  for (const sourceTask of sourcePlan.tasks) {
    const task = stripReuse({ ...sourcePlan, tasks: [sourceTask] }).tasks[0]!
    const handoff = handoffByTask.get(task.taskKey)
    if (handoff && (!sameJson(handoff.artifacts.map(row => row.artifactKey), task.outputArtifactKeys)
      || task.reuse !== null)) {
      fail(((sfDetailP0)=>new SfProjectCopyText("/source_b6871526a8f76cb8406d6108",`repair target 没有精确覆盖完整 sibling group:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(task.taskKey)))
    }
    if (handoff && handoff.artifacts.some(delta => {
      const source = sourceByKey.get(delta.artifactKey)
      return !source || source.contentHash !== delta.baseContentHash
    })) {
      fail(((sfDetailP02)=>new SfProjectCopyText("/source_643944336f3ce8cac146c732",`repair target 的 base sibling 已偏离授权来源:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(task.taskKey)))
    }
    if (expectedStale.has(task.taskKey)) {
      initialTasks.push(task)
      continue
    }
    const sources = task.outputArtifactKeys.map(key => sourceByKey.get(key))
    if (sources.some(row => row == null)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_7175afbcc59471c65df65bf0",`reuse task 来源 sibling 不完整:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(task.taskKey)))
    const rows = sources as ProductBuildArtifactRecordV1[]
    const representative = rows[0]
    const expectedReuseKey = await hashProductProductionValueV2({
      schema: 'storyforge.product-production-cross-build-reuse',
      version: 1,
      sourceBuildNumber: sourceBuild.buildNumber,
      targetBuildNumber: targetBuild.buildNumber,
      taskKey: task.taskKey,
      userImpact: impact.targetTaskKeys,
      artifacts: rows.map(row => ({ artifactKey: row.artifactKey, contentHash: row.contentHash })),
    })
    initialTasks.push({ ...task, reuse: {
      sourceBuildNumber: sourceBuild.buildNumber,
      sourceArtifactKey: representative.artifactKey,
      sourceContentHash: representative.contentHash,
      reuseKey: expectedReuseKey,
      requiresRevalidation: true as const,
      reason: `Creator 修改未影响 ${task.taskKey}，依赖闭包与完整 sibling group 保持不变`,
    } })
  }
  const initialPlan = parseProductProductionPlanV3({ ...sourcePlan,
    buildNumber: targetBuild.buildNumber, controlEpoch: sourceBuild.controlEpoch, tasks: initialTasks })
  if (await hashProductProductionValueV2(initialPlan) !== authorization.targetPlanHash) {
    fail(new SfProjectCopyText("/source_ff68f264deaddec52e905c79",'repair 原始 Plan 不能由封存来源与授权重建'))
  }
  // A recovery command advances Build first; only the scheduler may atomically
  // rebind its Plan and verified child outputs. Never revive parent reuse.
  if (targetPlan.controlEpoch < initialPlan.controlEpoch || targetPlan.controlEpoch > targetBuild.controlEpoch) {
    fail(new SfProjectCopyText("/source_7b829c616d59e409e7b67cb0",'repair Plan 恢复轮次越界'))
  }
  const expectedPlan = targetPlan.controlEpoch === initialPlan.controlEpoch ? initialPlan : {
    ...initialPlan, controlEpoch: targetPlan.controlEpoch,
    tasks: initialPlan.tasks.map(task => ({ ...task, reuse: null })),
  }
  if (!sameJson(expectedPlan, targetPlan)) {
    fail(new SfProjectCopyText("/source_9fe2ac8afe1e5269b5728352",'repair Plan 不是原始授权或精确恢复 Plan'))
  }
  return initialPlan
}

export interface TextOpenWorldCreatorRepairExecutionAuthorityV1 {
  production: ProductProductionRecordV1 & { id: number }
  sourceBuild: ProductBuildRecordV1 & { id: number }
  targetBuild: ProductBuildRecordV1 & { id: number }
  briefRow: ProductProductionBriefRecordV1 & { id: number }
  command: ProductProductionCommandRecordV1 & { id: number }
  /** Oldest-to-newest repair authorization chain required by this Build. */
  commandChain: Array<ProductProductionCommandRecordV1 & { id: number }>
  creatorBrief: TextOpenWorldCreatorBriefV1
  sourcePlan: TextOpenWorldCreatorProductionSourcePlanV1
  start: TextOpenWorldCreatorProductionStartV1
  executionBrief: ProductProductionBriefV3
  sourceProductionPlan: ProductProductionPlanV3
  targetProductionPlan: ProductProductionPlanV3
  authorizedProductionPlan: ProductProductionPlanV3
  authorization: TextOpenWorldCreatorRepairAuthorizationV1
}

/**
 * Upgrade a repair-looking Build to execution authority using only persisted
 * Creator start evidence plus one successful formal repair command receipt.
 */
export async function readTextOpenWorldCreatorRepairExecutionAuthorityV1(input: {
  scope: WorkspaceScope
  buildId: number
}): Promise<TextOpenWorldCreatorRepairExecutionAuthorityV1> {
  const scope = await resolveScope({ scope: input.scope })
  const targetValue = await db.productBuilds.get(input.buildId)
  if (!targetValue?.id
    || !await assertRecordInScope(scope, 'productBuilds', targetValue, { owner: 'work' })
    || targetValue.parentBuildNumber == null) fail(new SfProjectCopyText("/source_aa531ee36a1d5aa879cf3372",'目标不是当前 Work 内的 repair Build'))
  const targetBuild = targetValue as ProductBuildRecordV1 & { id: number }
  const sourceBuildNumber = targetBuild.parentBuildNumber as number
  const sourceValue = await db.productBuilds.where('[productionId+buildNumber]')
    .equals([targetBuild.productionId, sourceBuildNumber]).first()
  const [productionValue, briefValue, commandRows, sourceArtifactRows] = await Promise.all([
    db.productProductions.get(targetBuild.productionId),
    db.productProductionBriefs.where('[productionId+revision]')
      .equals([targetBuild.productionId, targetBuild.briefRevision]).first(),
    db.productProductionCommands.where('[productionId+status]')
      .equals([targetBuild.productionId, 'succeeded'])
      .filter(row => row.type === 'authorize-text-open-world-creator-repair')
      .limit(MAXIMUM_REPAIR_COMMANDS + 1)
      .toArray(),
    db.productBuildArtifacts.where('buildId').equals(sourceValue?.id ?? -1).toArray(),
  ])
  if (!productionValue?.id || !sourceValue?.id || !briefValue?.id
    || !await assertRecordInScope(scope, 'productProductions', productionValue, { owner: 'work' })
    || !await assertRecordInScope(scope, 'productBuilds', sourceValue, { owner: 'work' })
    || !await assertRecordInScope(scope, 'productProductionBriefs', briefValue, { owner: 'work' })
    || productionValue.productType !== 'text-open-world'
    || targetBuild.productionId !== productionValue.id
    || sourceValue.productionId !== productionValue.id
    || briefValue.productionId !== productionValue.id
    || briefValue.briefKind !== 'text-open-world-creator-v1'
    || briefValue.status !== 'authorized'
    || targetBuild.briefHash !== briefValue.briefHash
    || targetBuild.briefRevision !== briefValue.revision
    || targetBuild.parentBuildNumber !== sourceValue.buildNumber
    || targetBuild.buildNumber !== sourceValue.buildNumber + 1) {
    fail(new SfProjectCopyText("/source_5fd093aa34f2cbd13c44ab18",'repair Production/Build/Creator Brief 关系不闭合'))
  }
  if (commandRows.length > MAXIMUM_REPAIR_COMMANDS) fail(new SfProjectCopyText("/source_16b14c19105ded539b7e233b",'repair command 历史超过安全上限'))
  const production = productionValue as ProductProductionRecordV1 & { id: number }
  const sourceBuild = sourceValue as ProductBuildRecordV1 & { id: number }
  const briefRow = briefValue as ProductProductionBriefRecordV1 & { id: number }
  const matches: Array<{
    command: ProductProductionCommandRecordV1 & { id: number }
    authorization: TextOpenWorldCreatorRepairAuthorizationV1
  }> = []
  for (const row of commandRows) {
    if (!row.id || !await assertRecordInScope(scope, 'productProductionCommands', row, { owner: 'work' })
      || row.productionId !== production.id || row.errorCode !== null
      || row.completedAt == null || row.completedAt < row.createdAt
      || row.expectedStateRevision == null || !isSha256Hash(row.payloadHash)) continue
    try {
      const authorization = await parseTextOpenWorldCreatorRepairAuthorizationV1(row.resultJson)
      if (authorization.impactPlan.targetBuildNumber === targetBuild.buildNumber) {
        matches.push({
          command: row as ProductProductionCommandRecordV1 & { id: number },
          authorization,
        })
      }
    } catch {
      // A malformed historical receipt is not authority for this Build.
    }
  }
  if (matches.length !== 1) fail(new SfProjectCopyText("/source_c3aaa27a5b3fc7742a028ac9",'repair Build 缺少唯一成功授权命令回执'))
  const { command, authorization } = matches[0]
  const impact = authorization.impactPlan
  if (command.expectedStateRevision !== authorization.expectedStateRevision
    || impact.productionKey !== production.productionKey
    || impact.baseBuild.buildNumber !== sourceBuild.buildNumber
    || impact.baseBuild.stateRevision !== sourceBuild.stateRevision
    || impact.baseBuild.controlEpoch !== sourceBuild.controlEpoch
    || impact.baseBuild.briefRevision !== sourceBuild.briefRevision
    || impact.baseBuild.briefHash !== sourceBuild.briefHash
    || impact.baseBuild.planHash !== sourceBuild.planHash
    || impact.baseBuild.manifestHash !== sourceBuild.manifestHash
    || impact.baseBuild.rootTerminalReceiptHash !== sourceBuild.rootTerminalReceiptHash
    || targetBuild.authorizedAt !== authorization.authorizedAt
    || !['preview-ready', 'release-ready', 'released'].includes(sourceBuild.status)
    || !isSha256Hash(sourceBuild.rootTerminalReceiptHash)) {
    fail(new SfProjectCopyText("/source_9e9f1f56ca9a9a5bad283758",'repair authorization 与 sealed base Build 不闭合'))
  }
  const priorDerived = sourceBuild.parentBuildNumber == null
    ? null
    : await import('./creator-derived-authority').then(module => (
        module.readTextOpenWorldCreatorDerivedBuildAuthorityV1({ scope, buildId: sourceBuild.id })
      ))
  const { readTextOpenWorldCreatorExecutionBriefV1 } = await import('./creator-production-start')
  const contracts = priorDerived?.contracts ?? await readTextOpenWorldCreatorExecutionBriefV1({
    briefRow,
    planJson: sourceBuild.planJson,
  })
  const sourceProductionPlan = priorDerived?.productionPlan ?? parseProductProductionPlanV3(
    sourceBuild.planJson,
    contracts.executionBrief,
    briefRow.briefHash,
  )
  const targetProductionPlan = parseProductProductionPlanV3(
    targetBuild.planJson,
    contracts.executionBrief,
    briefRow.briefHash,
  )
  if (canonicalProductProductionJsonV2(targetProductionPlan) !== targetBuild.planJson
    || await hashProductProductionValueV2(targetProductionPlan) !== targetBuild.planHash) {
    fail(new SfProjectCopyText("/source_f29d441a50c445c139810c68",'repair target Plan Hash 不闭合'))
  }
  const authorizedProductionPlan = await validateRepairPlanV1({
    authorization,
    sourceBuild,
    targetBuild,
    sourcePlan: sourceProductionPlan,
    targetPlan: targetProductionPlan,
    sourceArtifacts: sourceArtifactRows,
  })
  return {
    production,
    sourceBuild,
    targetBuild,
    briefRow,
    command,
    commandChain: [
      ...(priorDerived?.commandChain ?? []),
      command,
    ],
    creatorBrief: contracts.creatorBrief,
    sourcePlan: contracts.sourcePlan,
    start: contracts.start,
    executionBrief: contracts.executionBrief,
    sourceProductionPlan,
    targetProductionPlan,
    authorizedProductionPlan,
    authorization,
  }
}

/**
 * Resolve an author-confirmed task sibling group from the candidate rows that
 * the formal repair command atomically staged in the new Build. This is a
 * zero-provider execution result; the scheduler still issues a new task Run,
 * candidate checkpoint, receipt and accepted Artifact versions for the target
 * Build.
 */
export async function resolveTextOpenWorldCreatorRepairTaskResultV1(input: {
  authority: TextOpenWorldCreatorRepairExecutionAuthorityV1
  taskKey: string
  inputArtifacts: ProductBuildArtifactRecordV1[]
}): Promise<{
  result: ProductProductionTaskExecutionResultV1
  evidenceJson: string
} | null> {
  const { authority } = input
  const handoff = authority.authorization.impactPlan.handoffs
    .find(row => row.ownerTaskKey === input.taskKey)
  if (!handoff) return null
  const task = authority.targetProductionPlan.tasks.find(row => row.taskKey === input.taskKey)
    ?? fail(((sfDetailP04)=>new SfProjectCopyText("/source_b9178073e4d77f0eae3f74dc",`repair target task 不属于 target Plan:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(input.taskKey)))
  if (task.reuse !== null
    || !sameJson(task.outputArtifactKeys, handoff.artifacts.map(row => row.artifactKey))) {
    fail(((sfDetailP05)=>new SfProjectCopyText("/source_3914bc187c483e8f8fc9aae1",`repair target task/sibling 授权不闭合:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(input.taskKey)))
  }
  const sourceRows = activeArtifacts(
    authority.sourceBuild,
    await db.productBuildArtifacts.where('buildId').equals(authority.sourceBuild.id).toArray(),
  )
  const sourceByKey = new Map(sourceRows.map(row => [row.artifactKey, row]))
  if (input.inputArtifacts.length !== task.inputArtifactKeys.length
    || task.inputArtifactKeys.some(key => {
      const current = input.inputArtifacts.find(row => row.artifactKey === key)
      const source = sourceByKey.get(key)
      return !current || !source || current.contentHash !== source.contentHash
    })) {
    fail(((sfDetailP06)=>new SfProjectCopyText("/source_4818c68f9dc264e60ba22ff9",`repair target 输入已偏离确认候选的 base Build:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(input.taskKey)))
  }
  const allTargetRows = await db.productBuildArtifacts
    .where('buildId').equals(authority.targetBuild.id).toArray()
  const candidates = allTargetRows.filter(row => row.controlEpoch === authority.sourceBuild.controlEpoch
    && row.status === 'candidate' && task.outputArtifactKeys.includes(row.artifactKey))
  if (candidates.length !== task.outputArtifactKeys.length
    || new Set(candidates.map(row => row.artifactKey)).size !== candidates.length) {
    fail(((sfDetailP07)=>new SfProjectCopyText("/source_9605fd6b02f73b2e74ea6966",`repair target 缺少唯一完整 staged candidate sibling:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(input.taskKey)))
  }
  const artifacts: ProductProductionTaskExecutionResultV1['artifacts'] = []
  let storageBytes = 0
  for (const artifactKey of task.outputArtifactKeys) {
    const row = candidates.find(candidate => candidate.artifactKey === artifactKey)!
    const delta = handoff.artifacts.find(candidate => candidate.artifactKey === artifactKey)!
    let payload: unknown
    let metadata: unknown
    let quality: unknown
    let rights: unknown
    try {
      payload = JSON.parse(row.payloadJson)
      metadata = JSON.parse(row.metadataJson)
      quality = JSON.parse(row.qualityJson)
      rights = JSON.parse(row.rightsJson)
    } catch {
      fail(((sfDetailP08)=>new SfProjectCopyText("/source_f502b69255c0fd0a6be05918",`repair staged candidate JSON 损坏:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(artifactKey)))
    }
    const payloadBytes = new TextEncoder().encode(row.payloadJson).byteLength
    if (row.inputHash !== handoff.impactHandoffHash
      || row.contentHash !== delta.contentHash
      || row.parentArtifactHash !== delta.baseContentHash
      || row.producerRunId == null
      || row.producerReceiptHash !== handoff.verificationReceiptHash
      || row.carriedFrom !== null
      || row.blobObjectId !== null || row.mediaKind !== null || row.mimeType !== null
      || row.byteSize !== payloadBytes
      || await hashProductProductionValueV2(payload) !== row.contentHash) {
      fail(((sfDetailP09)=>new SfProjectCopyText("/source_71ac0e5ba47dcf72a06952dd",`repair staged candidate 证据不闭合:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(artifactKey)))
    }
    storageBytes += row.byteSize
    artifacts.push({
      artifactKey: row.artifactKey,
      requirementKey: row.requirementKey,
      kind: row.kind,
      payload,
      metadata,
      quality,
      rights,
      contentHash: row.contentHash,
      byteSize: row.byteSize,
    })
  }
  return {
    result: {
      artifacts,
      passedGateIds: [...task.acceptanceGateIds],
      usage: {
        modelCalls: 0,
        inputTokens: 0,
        outputTokens: 0,
        mediaCalls: 0,
        costUsd: 0,
        durationMs: 0,
        storageBytes,
      },
    },
    evidenceJson: canonicalProductProductionJsonV2({
      schema: 'storyforge.text-open-world-creator-repair-task-source',
      version: 1,
      authorizationHash: authority.authorization.authorizationHash,
      impactPlanHash: authority.authorization.impactPlanHash,
      targetPlanHash: authority.authorization.targetPlanHash,
      ownerTaskKey: handoff.ownerTaskKey,
      impactHandoffHash: handoff.impactHandoffHash,
      candidateHash: handoff.candidateHash,
      verificationReceiptHash: handoff.verificationReceiptHash,
      artifacts: handoff.artifacts,
    }),
  }
}
