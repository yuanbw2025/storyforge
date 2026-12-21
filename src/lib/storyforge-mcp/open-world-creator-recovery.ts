import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import {
  authorizeTextOpenWorldCreatorArtifactRepairV1, authorizeTextOpenWorldCreatorBudgetRecoveryV1,
  previewTextOpenWorldCreatorArtifactRepairV1, previewTextOpenWorldCreatorBudgetRecoveryV1,
} from '../product-production/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readOwnedCreatorBuild, requireOwnedCreatorBuild } from './open-world-creator-build'

type Owner = WorkspaceOwnershipResolution
type Preview = McpToolArguments['storyforge_open_world_creator_rebuild_preview']
type Start = McpToolArguments['storyforge_open_world_creator_rebuild']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_ddc39b002d5bad75201bb600', 'Review the current authorized Creator source Build and the exact native rebuild evidence.'))

async function prepareCreatorRebuild(owner: Owner, input: Preview) {
  await requireOwnedCreatorBuild(owner, input)
  const native = { scope: owner.scope, productionId: input.productionId, buildId: input.buildId }
  if (input.kind === 'budget-recovery') {
    const prepared = await previewTextOpenWorldCreatorBudgetRecoveryV1(native).catch(() => { throw changed() })
    const remaining = prepared.targetPlan.tasks.filter(task => !task.reuse)
    const maximumCalls = remaining.reduce((sum, task) => sum + task.budgetReservation.modelCalls, 0)
    const maximumCost = remaining.some(task => task.budgetReservation.maximumCostUsd === null) ? null
      : remaining.reduce((sum, task) => sum + (task.budgetReservation.maximumCostUsd ?? 0), 0)
    return { kind: 'budget-recovery' as const, prepared, summary: { ...input, expectedStateRevision: prepared.source.production.stateRevision,
      baseBuildNumber: prepared.source.build.buildNumber, basePlanHash: prepared.source.build.planHash, targetPlanHash: prepared.targetPlanHash,
      evidenceHash: prepared.prefix.prefixHash, reusedTasks: prepared.reuseTaskKeys, remainingTasks: remaining.map(task => task.taskKey),
      estimatedRerunBudget: { modelCalls: maximumCalls, maximumCostUsd: maximumCost } } }
  }
  const prepared = await previewTextOpenWorldCreatorArtifactRepairV1(native).catch(() => { throw changed() })
  const impact = prepared.impactPlan
  return { kind: 'artifact-repair' as const, prepared, summary: { ...input, expectedStateRevision: prepared.productionStateRevision,
    baseBuildNumber: prepared.baseBuildNumber, basePlanHash: prepared.basePlanHash, targetPlanHash: prepared.targetPlanHash,
    evidenceHash: impact.impactPlanHash, targetBuildNumber: impact.targetBuildNumber, handoffSetHash: impact.handoffSetHash,
    reusedTasks: impact.reuseTaskKeys, remainingTasks: impact.staleTaskKeys, targetTasks: impact.targetTaskKeys,
    estimatedRerunBudget: impact.estimatedRerunBudget } }
}

export async function previewMcpCreatorRebuild(owner: Owner, input: Preview) {
  return (await prepareCreatorRebuild(owner, input)).summary
}

export async function checkMcpCreatorRebuild(owner: Owner, input: Start) {
  const native = await prepareCreatorRebuild(owner, { productionId: input.productionId, buildId: input.buildId, kind: input.kind })
  const { summary } = native
  if (summary.expectedStateRevision !== input.expectedStateRevision || summary.basePlanHash !== input.basePlanHash
    || summary.targetPlanHash !== input.targetPlanHash || summary.evidenceHash !== input.evidenceHash) throw changed()
  return native
}

export async function recoverMcpCreatorRebuild(owner: Owner, input: Pick<Preview, 'productionId' | 'buildId'>, operationId: string) {
  const base = await requireOwnedCreatorBuild(owner, input)
  const command = await db.productProductionCommands.where('[productionId+commandId]').equals([input.productionId, operationId]).first()
  if (!command || (command.type !== 'authorize-text-open-world-creator-budget-recovery' && command.type !== 'authorize-text-open-world-creator-repair')
    || command.status !== 'succeeded' || !await assertRecordInScope(owner.scope, 'productProductionCommands', command, { owner: 'work' })) return undefined
  const budgetRecovery = command.type === 'authorize-text-open-world-creator-budget-recovery'
  const result = JSON.parse(command.resultJson)
  const targetBuildNumber = budgetRecovery ? result.targetBuildNumber : result.impactPlan?.targetBuildNumber
  if (!Number.isSafeInteger(targetBuildNumber)) return undefined
  const build = await db.productBuilds.where('[productionId+buildNumber]').equals([input.productionId, targetBuildNumber]).first()
  if (!build?.id || build.parentBuildNumber !== base.buildNumber) return undefined
  const target = await readOwnedCreatorBuild(owner, { productionId: input.productionId, buildId: build.id })
  if (target.origin !== (budgetRecovery ? 'creator-budget-recovery-v1' : 'creator-repair-v1')
    || target.authorizationHash !== result.authorizationHash || !target.commandChain.some(entry => entry.commandId === operationId)) return undefined
  return { productionId: input.productionId, sourceBuildId: input.buildId, buildId: target.build.id, buildNumber: target.build.buildNumber,
    kind: budgetRecovery ? 'budget-recovery' : 'artifact-repair', evidenceHash: budgetRecovery ? result.prefixHash : result.impactPlanHash,
    targetPlanHash: target.build.planHash, authorizationHash: target.authorizationHash }
}

export async function authorizeMcpCreatorRebuild(owner: Owner, auth: McpAuthorization, input: Start, operationId: string, repairAcknowledged = false) {
  if (input.kind === 'artifact-repair' && !repairAcknowledged) throw mcpUnavailable()
  const native = await checkMcpCreatorRebuild(owner, input)
  const authority = { commandId: operationId, authorizationNonce: operationId, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }
  const receipt = native.kind === 'budget-recovery'
    ? await authorizeTextOpenWorldCreatorBudgetRecoveryV1({ prepared: native.prepared, ...authority })
    : await authorizeTextOpenWorldCreatorArtifactRepairV1({ scope: owner.scope, productionId: input.productionId,
        expectedStateRevision: input.expectedStateRevision, baseBuildNumber: native.prepared.baseBuildNumber,
        expectedBasePlanHash: input.basePlanHash, expectedHandoffSetHash: native.prepared.impactPlan.handoffSetHash,
        expectedImpactPlanHash: input.evidenceHash, expectedTargetPlanHash: input.targetPlanHash, ...authority })
  if (!receipt.ok) throw changed()
  const actual = await recoverMcpCreatorRebuild(await readAuthorizedWorkspace(auth), input, operationId)
  if (!actual || actual.evidenceHash !== input.evidenceHash || actual.targetPlanHash !== input.targetPlanHash) throw changed()
  return actual
}
