import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ProductBuildRecordV1, ProductProductionBriefV3, ProductEvolutionBaseV1, WorkspaceScope } from '../types'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import { parseProductProductionPlanV3 } from '../product-production/plan'
import { assertAvgVisualPlanningRestartKnownV4 } from './visual-planning-restart'

/** A failed/stopped native assembly remains evidence. Recovery creates a child
 * Build with a fresh start/author confirmation, without rewriting that evidence. */
export async function deriveAvgAssemblyRecoveryBaseV1(build: ProductBuildRecordV1, value: ProductProductionBriefV3, scope: WorkspaceScope): Promise<ProductEvolutionBaseV1> {
  const brief=parseProductProductionBriefV3(value)
  if((!brief.avgAssembly&&!brief.avgVisualPlanning)||brief.intent.productType!=='avg'||!['cancelled','failed','recovery-required'].includes(build.status)
    ||build.previewHash||build.packageHash||build.manifestJson!=='{}'||build.manifestHash!==await hashProductProductionValueV2({})||build.releasedProductReleaseId!=null
    ||await hashProductProductionValueV2(brief)!==build.briefHash)throw new SfProjectCopyError("/source_d92c45eb3449aac5255674e2", '[avg] 当前记录不能作为作者组装恢复基线')
  let controlEpoch=build.controlEpoch
  if(build.planRevision===0){
    if(build.planJson!=='{}'||build.planHash!==await hashProductProductionValueV2({}))throw new SfProjectCopyError("/source_b01ef46a896be68fe6ed5a84", '[avg] 尚未执行的恢复基线 Plan 不一致')
  }else{
    const plan=parseProductProductionPlanV3(build.planJson,brief,build.briefHash)
    if(await hashProductProductionValueV2(plan)!==build.planHash||plan.controlEpoch>build.controlEpoch)throw new SfProjectCopyError("/source_8655f9eecc37b8c13515b672", '[avg] 恢复基线的冻结 Plan/hash 不一致')
    controlEpoch=plan.controlEpoch
  }
  // A professional batch may already own paid requests. The current frozen
  // Plan alone cannot authorize a fresh recovery: prove the original Run,
  // ledger and every ancestor without settling a hold or replaying a request.
  if(brief.avgVisualPlanning)await assertAvgVisualPlanningRestartKnownV4(scope,build)
  return {kind:'recovery-build',buildNumber:build.buildNumber,briefHash:build.briefHash,planHash:build.planHash,controlEpoch}
}
