import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { prepareAvgAssemblyBriefV1, previewAvgVisualRestartV1, previewAvgVisualStageContinuationV1,
  restartAvgVisualPlanningFromDraftV4, restartAvgVisualPlanningFromDraftV5 } from '../avg/assembly-service'
import { parseAvgImageProcessingPlan } from '../avg/image-processing-contract'
import { prepareAvgVisualImageProcessingV4, prepareAvgVisualImageProcessingV5, previewAvgVisualImageProcessingV1 } from '../avg/visual-processing-workspace'
import { db } from '../db/schema'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import { hashProductProductionValueV2 } from '../product-production/hash'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { recoverMcpAvgAssemblyPreparation } from './avg-assembly'
import { describeMcpAvgRetainedStageImages, readMcpAvgDraft } from './avg-authoring'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Processing = McpToolArguments['storyforge_avg_authoring_visual_processing_save']
type Restart = McpToolArguments['storyforge_avg_authoring_visual_restart_prepare']
type Retain = McpToolArguments['storyforge_avg_authoring_visual_retain']

export type AvgVisualPreparationReview = {
  kind: 'processing' | 'restart'
  sourceBriefHash: string
  sourceBuildId?: number
  version: 4 | 5
  plan: ReturnType<typeof parseAvgImageProcessingPlan> | null
  requirements?: { key: string; label: string }[]
  budget?: ReturnType<typeof parseProductProductionBriefV3>['productionBudget']
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_8cce320c13952f359163c0e8', 'Review the current native AVG visual source, draft and outstanding requests.'))

export async function previewMcpAvgVisualProcessing(owner: Owner, input: Processing) {
  const current = await readMcpAvgDraft(owner, input)
  if (current.draft.productionId !== input.productionId) throw mcpUnavailable()
  let plan: AvgVisualPreparationReview['plan']
  try { plan = input.plan === null ? null : parseAvgImageProcessingPlan(input.plan) }
  catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_87704990e02ecd1ee04f44da', 'Provide the native AVG image processing plan or null to clear it.')) }
  const nativeInput = { scope: owner.scope, productionId: input.productionId,
    expectedBriefHash: input.briefHash, expectedDraftRevision: current.draft.revision, expectedBuild: input.parentBuild, plan }
  const { details, parsed } = await previewAvgVisualImageProcessingV1(nativeInput).catch(() => { throw changed() })
  const planning = parsed.avgVisualPlanning!
  const visualPreparation: AvgVisualPreparationReview = { kind: 'processing', sourceBriefHash: input.briefHash,
    sourceBuildId: input.parentBuild?.id, version: planning.version, plan: planning.imageProcessing ?? null, budget: parsed.productionBudget }
  return { nativeInput, review: { ...current.review, visualPreparation }, expectedHash: await hashProductProductionValueV2(parsed),
    version: planning.version, sourceBrief: details.brief! }
}

export async function previewMcpAvgVisualRestart(owner: Owner, input: Restart) {
  const current = await readMcpAvgDraft(owner, input)
  if (current.draft.productionId !== input.productionId) throw mcpUnavailable()
  const nativeInput = { scope: owner.scope, productionId: input.productionId, expectedBuildId: input.buildId,
    expectedBuildRevision: input.buildRevision, expectedDraftRevision: current.draft.revision }
  const { planning, expectedRestartHash, visualRestart } = await previewAvgVisualRestartV1(nativeInput).catch(() => { throw changed() })
  const visualPreparation: AvgVisualPreparationReview = { kind: 'restart', sourceBriefHash: visualRestart.briefHash,
    sourceBuildId: input.buildId, version: planning.version, plan: planning.imageProcessing ?? null,
    requirements: planning.scope.templates.map(row => ({ key: row.parameters.requirementKey, label: row.parameters.name })) }
  return { nativeInput, review: { ...current.review, visualPreparation }, expectedHash: expectedRestartHash, version: planning.version }
}

export async function recoverMcpAvgVisualPreparation(owner: Owner, operationId: string) {
  const receipt = await recoverMcpAvgAssemblyPreparation(owner, operationId)
  if (!receipt) return undefined
  const row = await db.productProductionBriefs.where('[productionId+revision]').equals([receipt.productionId, receipt.briefRevision]).first()
  if (!row || row.briefHash !== receipt.briefHash) return undefined
  const brief = parseProductProductionBriefV3(row.briefJson)
  const planning = brief.avgVisualPlanning
  if (!planning || await hashProductProductionValueV2(brief) !== receipt.briefHash) return undefined
  return { ...receipt, version: planning.version, imageProcessing: planning.imageProcessing ?? null, budget: brief.productionBudget }
}

export async function saveMcpAvgVisualPreparation(owner: Owner, auth: McpAuthorization, input: Processing | Restart, operationId: string, expectedHash: string) {
  const authority = { operationId, assertMayCommit: () => assertWorkspaceCommitAuthority(auth) }
  if ('plan' in input) {
    const review = await previewMcpAvgVisualProcessing(owner, input)
    if (review.expectedHash !== expectedHash) throw changed()
    const prepare = review.version === 5 ? prepareAvgVisualImageProcessingV5 : prepareAvgVisualImageProcessingV4
    const native = await prepare(review.nativeInput, { ...authority, expectedResultHash: expectedHash })
    if (native.brief?.briefHash === review.sourceBrief.briefHash && native.brief.sourcePlanHash === review.sourceBrief.sourcePlanHash) {
      return { state: 'completed' as const, result: { productionId: input.productionId, briefHash: native.brief.briefHash,
        briefRevision: native.brief.revision, sourcePlanHash: native.brief.sourcePlanHash, version: review.version,
        imageProcessing: review.review.visualPreparation.plan, budget: review.review.visualPreparation.budget } }
    }
  } else {
    const review = await previewMcpAvgVisualRestart(owner, input)
    if (review.expectedHash !== expectedHash) throw changed()
    const restart = review.version === 5 ? restartAvgVisualPlanningFromDraftV5 : restartAvgVisualPlanningFromDraftV4
    await restart(review.nativeInput, { ...authority, expectedRestartHash: expectedHash })
  }
  const receipt = await recoverMcpAvgVisualPreparation(await readAuthorizedWorkspace(auth), operationId)
  if (!receipt || receipt.productionId !== input.productionId) throw new ProjectCopyError('/source_2a266e960a5c46c97cacdedf', 'The original AVG visual Brief could not be verified.')
  return { state: 'committed' as const, result: receipt }
}

export async function previewMcpAvgVisualRetention(owner: Owner, input: Retain) {
  const current = await readMcpAvgDraft(owner, input)
  if (current.draft.productionId !== input.productionId) throw mcpUnavailable()
  const nativeInput = { scope: owner.scope, productionId: input.productionId, expectedDraftRevision: current.draft.revision,
    expectedBuildId: input.buildId, expectedBuildRevision: input.buildRevision }
  const { build, inherited, expectedWorkspaceHash } = await previewAvgVisualStageContinuationV1(nativeInput).catch(() => { throw changed() })
  if ((build.previewHash || null) !== input.previewHash) throw changed()
  const retainedStageImages = describeMcpAvgRetainedStageImages(inherited, build.buildNumber, true)
  return { nativeInput, expectedHash: expectedWorkspaceHash, review: { ...current.review, retainedStageImages } }
}

export async function recoverMcpAvgVisualRetention(owner: Owner, operationId: string) {
  const receipt = await recoverMcpAvgAssemblyPreparation(owner, operationId)
  if (!receipt) return undefined
  const row = await db.productProductionBriefs.where('[productionId+revision]').equals([receipt.productionId, receipt.briefRevision]).first()
  if (!row || row.briefHash !== receipt.briefHash) return undefined
  const brief = parseProductProductionBriefV3(row.briefJson)
  if (brief.avgAssembly?.version !== 1 || brief.productionBudget.maximumMediaCalls !== 0 || brief.productionBudget.maximumModelCalls !== 0
    || await hashProductProductionValueV2(brief) !== receipt.briefHash) return undefined
  return { ...receipt, stageAssetKeys: brief.avgAssembly.mediaAssetKeys, budget: brief.productionBudget }
}

export async function retainMcpAvgVisualStage(owner: Owner, auth: McpAuthorization, input: Retain, operationId: string, expectedHash: string) {
  const { nativeInput, expectedHash: verifiedHash } = await previewMcpAvgVisualRetention(owner, input)
  if (verifiedHash !== expectedHash) throw changed()
  const { scope, expectedDraftRevision, expectedBuildId, expectedBuildRevision } = nativeInput
  const result = await prepareAvgAssemblyBriefV1({ scope, expectedDraftRevision,
    visualStageContinuation: { expectedBuildId, expectedBuildRevision, expectedWorkspaceHash: expectedHash } },
  { operationId, assertMayCommit: () => assertWorkspaceCommitAuthority(auth) })
  const receipt = await recoverMcpAvgVisualRetention(await readAuthorizedWorkspace(auth), operationId)
  if (!receipt || receipt.productionId !== input.productionId || receipt.briefHash !== result.brief?.briefHash)
    throw new ProjectCopyError('/source_0199b72deb0f44319ed87e84', 'The original AVG visual inheritance Brief could not be verified.')
  return receipt
}
