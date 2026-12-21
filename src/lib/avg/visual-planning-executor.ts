import { ProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import { projectCopyErrorMessage } from '../../i18n/project-copy-value'
import { productProductionText, type ProductProductionKey } from '../../i18n/product-production'
import type { MessageParams } from '../../i18n/types'
import type { ProductProductionBriefV3 } from '../types'
import type { ProductionTextRunnerV1 } from '../product-production/production-executor'
import { ProductProductionDraftRejectedErrorV1, type ProductProductionTaskExecutionInputV1, type ProductProductionTaskExecutorV1, type ProductProductionTaskUsageV1 } from '../product-production/scheduler'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { recordAgentRunArtifactV1 } from '../memory/artifact-store'
import { readAgentRunV1 } from '../agent/run/event-store'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { estimateTokens } from '../ai/context-budget'
import { avgVisualPlanningExecutionReadyV4 } from './visual-planning-brief'
import { avgVisualPlanningMethodV1, AVG_VISUAL_PLANNING_ROLES_V1, AVG_VISUAL_TEXT_CAPABILITY_V4 } from './visual-planning-roles'
import { readAvgVisualPlanningExecutionSourcesV4 } from './visual-planning-task-source'
import { avgVisualRoleTargetV4, prepareAvgVisualRoleProposalV4, validateAvgVisualSemanticV4, isAvgVisualReuseTaskV4 } from './visual-role-proposal'
import { readAvgVisualReuseHistoryV4, assertAvgVisualReuseSemanticInputV4 } from './visual-planning-reuse'
import { parseProductionModelJsonObjectV1 } from '../product-production/model-json-object'
import { hashAvgVisualExactTextV1 } from './visual-planning-evidence'
import { compileAvgVisualPlanningProposalV1 } from './media-source'
import { AVG_VISUAL_REQUIREMENTS_ARTIFACT_V4 } from './visual-planning-plan'
import type { ResolvedProductMediaCapabilityV1 } from '../product-production/media-transport'

/** Same shared Harness, raw-response store and configured model runner as the
 * existing product executor. This factory never silently calls the old AVG
 * generator or treats a received semantic proposal as author adoption. */
export function createAvgVisualPlanningExecutorV4(options: { brief: ProductProductionBriefV3; runText: ProductionTextRunnerV1;
  mediaCapabilities?: ReadonlyMap<string, ResolvedProductMediaCapabilityV1>; imageEndpointRouteHash?: string }): ProductProductionTaskExecutorV1 {
  const brief = structuredClone(options.brief)
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(brief.instructionLocale ?? 'zh-CN', key, params)
  if(brief.avgVisualPlanning?.version!==4)throw new Error(pt('avgPlanning42'))
  return async input => {
    const started = Date.now(), zero = (): ProductProductionTaskUsageV1 => ({ modelCalls: 0, inputTokens: 0, outputTokens: 0,
      mediaCalls: 0, costUsd: 0, durationMs: Date.now() - started, storageBytes: 0 })
    let source: Awaited<ReturnType<typeof readAvgVisualPlanningExecutionSourcesV4>>
    try {
      if (!avgVisualPlanningExecutionReadyV4()) throw new Error(pt('avgPlanning43'))
      if (input.signal.aborted) throw new ProjectCopyAbortError(new ProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
      if(input.task.kind==='avg-media-image-reuse'){
        const {executeAvgVisualRawReuseTaskV4}=await import('./visual-image-revalidation')
        return executeAvgVisualRawReuseTaskV4(input,brief)
      }
      if(input.task.kind==='avg-media-image-process'){
        const {executeAvgVisualImageProcessingTaskV4}=await import('./visual-image-processing')
        return executeAvgVisualImageProcessingTaskV4(input,brief)
      }
      if (input.task.kind === 'avg-media-image-generate') {
        const { executeAvgMediaImageTaskV2 } = await import('./media-production-executor')
        return executeAvgMediaImageTaskV2(input, { brief, mediaCapabilities: options.mediaCapabilities ?? new Map(), imageEndpointRouteHash: options.imageEndpointRouteHash })
      }
      if(['avg-assembly-integrate','avg-assembly-verify'].includes(input.task.kind)){
        const {db}=await import('../db/schema'),{createAvgAssemblyExecutorV1}=await import('./assembly-executor')
        const build=await db.productBuilds.get(input.buildId),production=build?await db.productProductions.get(build.productionId):null
        if(!production||build!.productionId!==input.productionId)throw new Error(pt('avgPlanning44'))
        return createAvgAssemblyExecutorV1({brief,production})(input)
      }
      if (input.task.executionMode !== 'model' && input.task.kind !== 'avg-v4-visual-requirements-compile'&&!isAvgVisualReuseTaskV4(input.task)) throw new Error(pt('avgPlanning45'))
      source = await readAvgVisualPlanningExecutionSourcesV4(input, brief)
    } catch (error) { throw new ProductProductionDraftRejectedErrorV1(error instanceof Error ? (projectCopyErrorMessage(error) ?? error.message) : pt('avgPlanning46'), zero()) }
    if (input.task.kind === 'avg-v4-visual-requirements-compile') return compileTask(input, source, started)
    if(isAvgVisualReuseTaskV4(input.task)){
      try{return await reuseTask(input,source,brief,started)}catch(error){throw new ProductProductionDraftRejectedErrorV1(error instanceof Error?(projectCopyErrorMessage(error) ?? error.message):pt('avgPlanning47'),zero())}
    }
    const role = AVG_VISUAL_PLANNING_ROLES_V1.find(r => r.skillId === input.task.skillId)!
    const binding = input.capabilityBindings[0], targetArtifactKey = avgVisualRoleTargetV4(input.task, source.planning.scope)
    const system = avgVisualPlanningMethodV1(role.subjectKind, brief.instructionLocale), skill = getAgentSkillV1(input.task.skillId!)
    const inputTokens = estimateTokens(system + input.contextText)
    let inputBytes = 0
    try {
      if (!binding || input.capabilityBindings.length !== 1 || binding.requirementKey !== AVG_VISUAL_TEXT_CAPABILITY_V4
        || input.task.capabilityRequirementKeys.length !== 1 || input.task.capabilityRequirementKeys[0] !== binding.requirementKey
        || input.task.budgetReservation.modelCalls !== 1 || input.task.budgetReservation.mediaCalls !== 0 || input.attempt !== 1 || input.task.maxAttempts !== 1
        || input.authorDraftJson || !input.onModelOutput
        || input.task.budgetReservation.maximumCostUsd !== null) throw new Error(pt('avgPlanning48'))
      const current = await readAgentRunV1(input.scope, input.taskRunId!)
      const snapshot = canonicalProductProductionJsonV2({ schema: 'storyforge.avg.visual-model-input', version: 1,
        taskKey: input.task.taskKey, targetArtifactKey, scopeHash: await hashProductProductionValueV2(source.planning.scope),
        sourceInputHash: source.planning.scope.sourceInputHash, systemPrompt: system, contextText: input.contextText,
        category: 'product-production', maximumOutputTokens: input.task.budgetReservation.outputTokens, binding, promptVersion: skill.promptVersion })
      inputBytes = new TextEncoder().encode(snapshot).byteLength
      await recordAgentRunArtifactV1({ scope: input.scope, runId: input.taskRunId!, stepId: input.task.taskKey, attempt: 1,
        artifactKind: 'source-snapshot', content: snapshot, expectedLastSequence: current.projection.lastSequence })
      // A source/command change during snapshot persistence must stop before
      // the single external request, while retaining the actual input proof.
      await readAvgVisualPlanningExecutionSourcesV4(input, brief)
    } catch (error) { throw new ProductProductionDraftRejectedErrorV1(error instanceof Error ? (projectCopyErrorMessage(error) ?? error.message) : pt('avgPlanning49'), zero()) }
    // Transport failures retain the established scheduler's authorization,
    // nonretryable-4xx and result-unknown classification. No local retry.
    const response = await options.runText({ ...(brief.instructionLocale ? { instructionLocale: brief.instructionLocale } : {}), projectId: input.scope.projectId, requirementKey: binding.requirementKey,
      category: 'product-production', expectedCapabilityHash: binding.bindingHash, system, contextText: input.contextText,
      maximumOutputTokens: input.task.budgetReservation.outputTokens, signal: input.signal })
    const usage: ProductProductionTaskUsageV1 = { modelCalls: 1, inputTokens: response.usage?.inputTokens ?? inputTokens,
      outputTokens: response.usage?.outputTokens ?? estimateTokens(response.output), mediaCalls: 0, costUsd: null,
      durationMs: Date.now() - started, storageBytes: inputBytes + new TextEncoder().encode(response.output).byteLength }
    try {
      if (await input.onModelOutput!(response.output) === 'discarded-stale') throw new Error(pt('avgPlanning50'))
      if (response.bindingReceipt.capabilityHash !== binding.bindingHash) throw new Error(pt('avgPlanning51'))
      const proposal = await prepareAvgVisualRoleProposalV4(response.output, input.task, source.planning.scope)
      const run = await readAgentRunV1(input.scope, input.taskRunId!)
      const events = run.events.filter(e => e.type === 'evidence.artifact.recorded' && e.payload.artifactKind === 'source-snapshot'
        && e.payload.stepId === input.task.taskKey && e.payload.attempt === 1)
      if (events.length !== 1 || events[0].type !== 'evidence.artifact.recorded') throw new Error(pt('avgPlanning52'))
      const artifact = { artifactKey: input.task.outputArtifactKeys[0], kind: 'narrative' as const, payload: proposal, metadata: {},
        quality: { schema: 'storyforge.avg.visual-proposal-evidence', version: 1, requestSnapshotHash: events[0].payload.contentHash,
          rawResponseHash: await hashAvgVisualExactTextV1(response.output), scopeHash: proposal.scopeHash, capabilityBindingHash: binding.bindingHash },
        rights: { origin: 'model-proposal', commercialUse: null } }
      usage.storageBytes += new TextEncoder().encode(canonicalProductProductionJsonV2(artifact)).byteLength
      usage.durationMs = Date.now() - started
      return { artifacts: [artifact], passedGateIds: [...input.task.acceptanceGateIds], usage }
    } catch (error) { throw new ProductProductionDraftRejectedErrorV1(error instanceof Error ? (projectCopyErrorMessage(error) ?? error.message) : pt('avgPlanning53'), usage) }
  }
}

async function reuseTask(input:ProductProductionTaskExecutionInputV1,source:Awaited<ReturnType<typeof readAvgVisualPlanningExecutionSourcesV4>>,brief:ProductProductionBriefV3,started:number){
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(brief.instructionLocale ?? 'zh-CN', key, params)

  const targetArtifactKey=avgVisualRoleTargetV4(input.task,source.planning.scope)
  const selected=source.planning.proposalReuse?.find(r=>r.artifact.artifactKey===targetArtifactKey)
  if(!selected||input.capabilityBindings.length||input.attempt!==1||input.authorDraftJson)throw new Error(pt('avgPlanning54'))
  const history=await readAvgVisualReuseHistoryV4({scope:input.scope,build:source.build,brief,task:input.task,source:selected})
  assertAvgVisualReuseSemanticInputV4(input.contextText,history,selected)
  const scopeHash=await hashProductProductionValueV2(source.planning.scope)
  const snapshot=canonicalProductProductionJsonV2({schema:'storyforge.avg.visual-reuse-input',version:1,taskKey:input.task.taskKey,
    targetArtifactKey,scopeHash,sourceInputHash:source.planning.scope.sourceInputHash,contextText:input.contextText,source:selected,
    originalRequestHash:await hashAvgVisualExactTextV1(history.original.modelRequestText),rawResponseHash:selected.rawResponseHash})
  const current=await readAgentRunV1(input.scope,input.taskRunId!)
  await recordAgentRunArtifactV1({scope:input.scope,runId:input.taskRunId!,stepId:input.task.taskKey,attempt:1,
    artifactKind:'source-snapshot',content:snapshot,expectedLastSequence:current.projection.lastSequence})
  await readAvgVisualPlanningExecutionSourcesV4(input,brief)
  await readAvgVisualReuseHistoryV4({scope:input.scope,build:source.build,brief,task:input.task,source:selected})
  const payload={schema:'storyforge.avg.visual-role-proposal',version:2,targetArtifactKey,scopeHash,payload:history.payload,
    modelPayload:validateAvgVisualSemanticV4(parseProductionModelJsonObjectV1(history.original.rawText,input.task.taskKey),source.planning.scope,targetArtifactKey)}
  const artifact={artifactKey:input.task.outputArtifactKeys[0],kind:'narrative' as const,payload,metadata:{},
    quality:{schema:'storyforge.avg.visual-proposal-reuse-evidence',version:1,requestSnapshotHash:await hashAvgVisualExactTextV1(snapshot),
      rawResponseHash:selected.rawResponseHash,scopeHash,capabilityBindingHash:history.original.binding.bindingHash,source:selected},
    rights:{origin:'history-reuse',commercialUse:null}}
  return {artifacts:[artifact],passedGateIds:[...input.task.acceptanceGateIds],usage:{modelCalls:0,inputTokens:0,outputTokens:0,mediaCalls:0,costUsd:0,
    durationMs:Date.now()-started,storageBytes:new TextEncoder().encode(snapshot+canonicalProductProductionJsonV2(artifact)).byteLength}}
}

async function compileTask(input: ProductProductionTaskExecutionInputV1, source: Awaited<ReturnType<typeof readAvgVisualPlanningExecutionSourcesV4>>, started: number) {
  const visualBible = source.visual.find(p => p.schema === 'storyforge.avg.visual-bible')
  const mediaBriefs = source.visual.filter(p => p.schema === 'storyforge.avg.media-brief')
  const payload = await compileAvgVisualPlanningProposalV1({ scope: source.planning.scope, source: source.source, visualBible, mediaBriefs })
  const artifact = { artifactKey: AVG_VISUAL_REQUIREMENTS_ARTIFACT_V4, kind: 'asset-manifest' as const, payload, metadata: {},
    quality: { schema: 'storyforge.avg.visual-compilation-evidence', version: 1, scopeHash: await hashProductProductionValueV2(source.planning.scope), inputs: source.refs },
    rights: { origin: 'deterministic-visual-compilation' } }
  return { artifacts: [artifact], passedGateIds: [...input.task.acceptanceGateIds], usage: { modelCalls: 0, inputTokens: 0, outputTokens: 0,
    mediaCalls: 0, costUsd: 0, durationMs: Date.now() - started, storageBytes: new TextEncoder().encode(canonicalProductProductionJsonV2(artifact)).byteLength } }
}
