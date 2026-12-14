import { avgCompiledImageInstructionsV1 } from './media-instructions'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import { readAvgCompiledImageAuthority } from './visual-image-authority'
import type { ProductProductionBriefV3, WorkspaceScope } from '../types'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { verifyAcceptedProductBuildArtifactV1 } from '../product-production/artifact-store'
import { readAvgConfirmedVisualArtifactsV5, readAvgSystemPlanForCompilationV1, readAvgFrozenVisualSourceInputsV4 } from './author-artifacts'
import { assertAvgVisualPlanningProposalV2 } from './media-source-v2'
import { readAvgRegionRecipeReferenceV1 } from './image-region-composite-binding'
import { readAvgRegionCompositeBaseV1 } from './image-region-composite-source'
import { AVG_VISUAL_REQUIREMENTS_ARTIFACT_V4 } from './visual-planning-plan'
import { verifyAvgReferenceBytesV1 } from './media-reference-contract'
import { readAvgDraftReferenceBytesV2 } from './editor-service'
import { prepareAvgRawImageRequestFromBatchV2 } from './media-request-v2'

/** V5 requests come from an actual accepted compiler artifact. This is a
 * read-only current-Build authority check, never a synthesized older Brief or
 * permission to resume imported history. Callers retain the original Brief. */
export async function readAvgCompiledImageDefinitionV5(input: {
  scope: WorkspaceScope; buildId: number; expectedBuildRevision: number; controlEpoch: number
  expectedBrief?: ProductProductionBriefV3
  purpose?: 'assembly' | 'frozen-verification'
}) {
  const {scope,build,production,briefRow,brief,planning,capability,plan,compiler,frozen,same}=await readAvgCompiledImageAuthority(input,5)
  const rows = await db.productBuildArtifacts.where('[buildId+artifactKey]').equals([build.id, AVG_VISUAL_REQUIREMENTS_ARTIFACT_V4])
    .filter(r => r.status === 'accepted' && r.controlEpoch === build.controlEpoch).toArray()
  if (rows.length !== 1) throw new SfProjectCopyError("/source_c3b2ff17c6cf50f2e70d7888", '[avg-visual-image] 图片需求尚未准确编译/接收')
  const compilation = await verifyAcceptedProductBuildArtifactV1({ scope, buildId: build.id, artifactKey: rows[0].artifactKey,
    version: rows[0].version, contentHash: rows[0].contentHash })
  const boundary={scope,buildId:build.id,expectedBuildRevision:build.stateRevision,controlEpoch:build.controlEpoch}
  const source = frozen?await readAvgFrozenVisualSourceInputsV4(boundary):await readAvgSystemPlanForCompilationV1({...boundary,includeSceneScripts:true})
  const visualKeys = compiler.inputArtifactKeys.filter(k => k === 'avg.media.visual-bible' || /^avg\.media\.(character|environment|prop)-brief\./.test(k))
  const visual = await readAvgConfirmedVisualArtifactsV5({ scope, buildId: build.id, expectedBuildRevision: build.stateRevision,
    controlEpoch: build.controlEpoch, artifactKeys: visualKeys },frozen)
  const visualBible = visual.find(r => r.payload.schema === 'storyforge.avg.visual-bible')?.payload
  const mediaBriefs = visual.filter(r => r.payload.schema === 'storyforge.avg.media-brief').map(r => r.payload)
  const proposal = await assertAvgVisualPlanningProposalV2(compilation.payloadJson, { scope: planning.scope, visualBible, mediaBriefs,
    source: { systemPlan: source.plan, scripts: source.scripts.map(s => s.payload), presentation: { aspectRatio: planning.scope.aspectRatio } } })
  const available = [source.artifact, ...source.scripts.map(s => s.artifact), ...visual.map(v => v.artifact)]
  const inputs = compiler.inputArtifactKeys.map(key => available.find(r => r.artifactKey === key))
  if (available.length !== inputs.length || new Set(available.map(r => r.artifactKey)).size !== inputs.length || inputs.some(r => !r)
    || !same(JSON.parse(compilation.qualityJson), { schema: 'storyforge.avg.visual-compilation-evidence', version: 2,
      scopeHash: await hashProductProductionValueV2(planning.scope), inputs })) throw new SfProjectCopyError("/source_8c5210156e78dd78f81a3b39", '[avg-visual-image] 需求工件未绑定准确已采用输入')
  for (const requirement of proposal.batch.requirements) {
    const recipe=planning.imageProcessing?.entries.find(e=>e.requirementKey===requirement.requirementKey)?.recipe
    if(recipe?.version===3){readAvgRegionRecipeReferenceV1(recipe,requirement);await readAvgRegionCompositeBaseV1(scope,recipe,requirement)}
    for (const reference of requirement.references) await verifyAvgReferenceBytesV1(reference, await readAvgDraftReferenceBytesV2(scope, reference,requirement.family))
  }
  const current = await db.productBuilds.get(build.id)
  if (!same(current, build) || !same(await db.productProductions.get(production.id!), production)
    || !same(await db.productProductionBriefs.get(briefRow.id!), briefRow)
    || !same(await db.productBuildArtifacts.get(compilation.id!), compilation)) throw new SfProjectCopyError("/source_76cd5079972cc08668592ba9", '[avg-visual-image] 编译来源在读取期间变化')
  return { brief, planning, build, production, plan, compiler, compilation, proposal, source, visual, capability,
    definition: { schema: 'storyforge.avg.compiled-image-definition' as const, version: 5 as const,
      ...avgCompiledImageInstructionsV1(brief.instructionLocale, visualBible, mediaBriefs),
      assembly: planning.assembly, mediaBatch: proposal.batch, imageBinding: planning.imageBinding,
      ...(planning.imageProcessing?{imageProcessing:planning.imageProcessing}:{}),
      compilation: { artifactKey: compilation.artifactKey, version: compilation.version, contentHash: compilation.contentHash } } }
}

export async function prepareAvgCompiledImageRequestV5(input: Parameters<typeof readAvgCompiledImageDefinitionV5>[0] & {
  requirementKey: string; idempotencyKey: string
}) {
  if(input.purpose)throw new SfProjectCopyError("/source_a6b0db82776c593609f432fe", '[avg-visual-image] 组装或冻结只读证明不能授予图片请求权')
  const resolved = await readAvgCompiledImageDefinitionV5(input)
  const frozen = await prepareAvgRawImageRequestFromBatchV2({ batch: resolved.definition.mediaBatch, capability: resolved.capability,
    instructions: resolved.definition.instructions,
    qualityProfile: resolved.brief.qualityProfile, requirementKey: input.requirementKey, idempotencyKey: input.idempotencyKey,adapterId:resolved.definition.imageBinding.adapterId })
  return { resolved, frozen }
}
