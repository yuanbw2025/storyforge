import { productionCommandError } from '../../i18n/production-command'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertAvgPendingVisualParentV1,avgPendingVisualWorldSourceV4 } from './visual-pending-source'
import type { ProductProductionBriefV3, WorkspaceScope } from '../types'
import { db } from '../db/schema'
import { readProductProductionDetailsV1 } from '../product-production/service'
import { executeProductProductionCommand } from '../product-production/commands'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { avgVisualPlanningExecutionReadyV4,parseAvgVisualPlanningBriefV4 } from './visual-planning-brief'
import { avgVisualPlanningExecutionReadyV5,parseAvgVisualPlanningBriefV5 } from './visual-planning-brief-v5'
import { readAvgDraftV1 } from './draft-service'
import { parseAvgAuthorWorkspaceV1 } from './author-workspace-contract'
import { assertAvgVisualPlanningDraftMatchesV4,assertAvgVisualPlanningDraftMatchesV5 } from './visual-planning-workspace'
import { assertAvgVisualPlanningRestartKnownV4 } from './visual-planning-restart'
import { parseAvgImageProcessingPlan,compileAvgImageProcessingRequirementDeclarations,type AvgImageProcessingPlan } from './image-processing-contract'
import { avgVisualPlanningBudgetV4,avgVisualPlanningGateIdsV4 } from './visual-planning-policy'
import { avgVisualPlanningBudgetV5,avgVisualPlanningGateIdsV5 } from './visual-planning-policy-v5'

const same=(a:unknown,b:unknown)=>canonicalProductProductionJsonV2(a)===canonicalProductProductionJsonV2(b)

type VisualProcessingInput = {
  scope: WorkspaceScope; productionId: number; expectedBriefHash: string; expectedDraftRevision: number
  expectedBuild: { id: number; revision: number } | null; plan: AvgImageProcessingPlan | null
}
type VisualProcessingAuthority = { operationId: string; expectedResultHash: string; assertMayCommit: () => Promise<void> }

/** Explicit recipe for an unstarted actual V4 Brief. No mirrored legacy
 * media batch, provider resolution, Run, processing or author adoption. */
export async function prepareAvgVisualImageProcessingV4(input: VisualProcessingInput, authority?: VisualProcessingAuthority){
  return prepareVisualProcessing(input,4,authority)
}
export function prepareAvgVisualImageProcessingV5(input: VisualProcessingInput, authority?: VisualProcessingAuthority){
  return prepareVisualProcessing(input,5,authority)
}

export async function previewAvgVisualImageProcessingV1(input: VisualProcessingInput, version?: 4 | 5) {
  const details=await readProductProductionDetailsV1(input.scope,input.productionId,['avg']),build=details.build
  const brief=details.brief?parseProductProductionBriefV3(details.brief.briefJson):null,draft=await readAvgDraftV1(input.scope)
  version ??= brief?.avgVisualPlanning?.version
  if (version == null) throw new SfProjectCopyError('/source_4bd12529dd0ea8ee10192d95', '[avg-process] 当前方案没有专业图片规划')
  if(!(version===5?avgVisualPlanningExecutionReadyV5():avgVisualPlanningExecutionReadyV4())||brief?.avgVisualPlanning?.version!==version||details.production.status!=='brief-ready'
    ||details.brief!.briefHash!==input.expectedBriefHash||draft.revision!==input.expectedDraftRevision||draft.productionId!==input.productionId
    ||(build?(!input.expectedBuild||build.id!==input.expectedBuild.id||build.stateRevision!==input.expectedBuild.revision
      ||details.brief!.revision<=build.briefRevision):input.expectedBuild!==null))throw new SfProjectCopyError("/source_95982aeb5e6bf2e7a6bde3ce", '[avg-process] 尚未开始的专业方案、父版本或草稿已变化')
  const workspace=parseAvgAuthorWorkspaceV1(draft.editorJson)
  await assertAvgPendingVisualParentV1({build,parentRecord:details.briefHistory.find(r=>r.revision===build?.briefRevision&&r.briefHash===build.briefHash),brief,workspace})
  if(build)await assertAvgVisualPlanningRestartKnownV4(input.scope,build)
  await (version===5?assertAvgVisualPlanningDraftMatchesV5:assertAvgVisualPlanningDraftMatchesV4)(input.scope,workspace,brief)
  const parsed = withAvgVisualImageProcessingV1({ ...brief, source: avgPendingVisualWorldSourceV4(brief, details.brief!, draft.worldReleaseId) }, input.plan)
  return { details, draft, brief, parsed }
}

export function withAvgVisualImageProcessingV1(brief: ProductProductionBriefV3, plan: AvgImageProcessingPlan | null) {
  if (!brief.avgVisualPlanning) throw new SfProjectCopyError('/source_4bd12529dd0ea8ee10192d95', '[avg-process] 当前方案没有专业图片规划')
  const { imageProcessing: previous, ...planning } = brief.avgVisualPlanning
  const version = planning.version
  const nextPlan = plan === null ? null : parseAvgImageProcessingPlan(plan)
  const requirements=compileAvgImageProcessingRequirementDeclarations(planning.scope.templates.map(t=>({
    ...t.parameters,invariants:t.requiredDetails,forbiddenDepictions:t.forbiddenDepictions,
  })),nextPlan,previous)
  const templates=planning.scope.templates.map((template,index)=>({...template,
    requiredDetails:requirements[index].invariants,forbiddenDepictions:requirements[index].forbiddenDepictions}))
  const nextPlanning={...planning,scope:{...planning.scope,templates},...(nextPlan===null?{}:{imageProcessing:nextPlan})}
  const next={...brief,
    avgVisualPlanning:version===5?parseAvgVisualPlanningBriefV5(nextPlanning):parseAvgVisualPlanningBriefV4(nextPlanning)}
  next.productionBudget=(version===5?avgVisualPlanningBudgetV5:avgVisualPlanningBudgetV4)(next)
  next.capabilityRequirements=next.capabilityRequirements.map(c=>({...c,maximumTotalCost:next.productionBudget.maximumCostUsd}))
  next.completionContract={...next.completionContract,requiredGateIds:(version===5?avgVisualPlanningGateIdsV5:avgVisualPlanningGateIdsV4)(next)}
  return parseProductProductionBriefV3(next)
}

async function prepareVisualProcessing(input: VisualProcessingInput, version: 4 | 5, authority?: VisualProcessingAuthority) {
  const { details, draft, brief, parsed } = await previewAvgVisualImageProcessingV1(input, version)
  if (authority && await hashProductProductionValueV2(parsed) !== authority.expectedResultHash)
    throw new SfProjectCopyError('/source_1f311b7f709fe9cde9d2508d', '[avg-process] 已确认的图片加工方案发生变化')
  const { build } = details
  const latest=await readProductProductionDetailsV1(input.scope,input.productionId,['avg']),currentDraft=await readAvgDraftV1(input.scope)
  if(currentDraft.revision!==draft.revision||latest.production.stateRevision!==details.production.stateRevision
    ||latest.brief?.briefHash!==input.expectedBriefHash||!same(latest.build,build))throw new SfProjectCopyError("/source_b8fc9e2449d216e777b7a656", '[avg-process] 核对期间方案或草稿已变化')
  await authority?.assertMayCommit()
  if(same(parsed,brief))return latest
  const receipt=await executeProductProductionCommand({scope:input.scope,productionId:input.productionId,
    assertCommitAuthority: authority?.assertMayCommit,
    briefCommit: authority && { tables: [db.avgAuthoringDrafts], transactionOnly: true, finalize: async (_id, transaction) => {
      const current = await readAvgDraftV1(input.scope, transaction)
      const parent = build?.id ? await db.productBuilds.get(build.id) : null
      if (!same(current, draft) || !same(parent ?? null, build ?? null)) throw new SfProjectCopyError('/source_efbb1bd3cad9ee2a08ba739d', '[avg-process] 保存前原版本或草稿已变化')
    } },
    command:{type:'save-brief-revision', commandId: authority?.operationId ?? `avg.visual.process.${crypto.randomUUID()}`,
      expectedStateRevision:details.production.stateRevision,parentRevision:details.brief!.revision,brief:parsed}})
  if(!receipt.ok)throw productionCommandError(receipt)
  return readProductProductionDetailsV1(input.scope,input.productionId,['avg'])
}
