import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useNodeFlowStore } from '../../stores/node-flow'
import { usePromptStore } from '../../stores/prompt'
import { readOutlineCopilotTargetV1 } from '../agent/outline-copilot'
import { readProseCopilotTargetV1 } from '../agent/prose-copilot'
import { canonicalStringify, hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { readLatestWholeChapterQualityReviewV1, wholeChapterQualityReviewCategoryV1 } from '../agent/run/quality-review-durable'
import { resolveRequestConfig, type AICallMeta } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { estimateTokens } from '../ai/context-budget'
import { captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { hashChapterText, normalizeChapterText } from '../ai/chapter-memory/text-normalization'
import { db } from '../db/schema'
import { AuthoringFlowBusyError, authoringNodeRequiresModel, buildAuthoringExecutionPlan, characterProfileAuthoringNodeV1, characterSupplementAuthoringNodeV1, detailAuthoringNodeV1,
  draftAuthoringModelRouteV1, experimentalAuthoringNodeV1, factAuthoringNodeV1, fieldProducerNodeV1, organizationAuthoringNodeV1, outlineAuthoringNodeV1, parseAuthoringExecutionPlan,
  prepareAuthoringRerunV1, prepareAuthoringResumeV1, proseAuthoringNodeV1, recoverInterruptedAuthoringRun, requestedAIConfig, runAuthoringGraph,
  storyArcAuthoringNodeV1, supportsAuthoringModelApprovalV1 } from '../node-authoring/executor'
import { AUTHORING_NODE_BY_ID } from '../node-authoring/catalog'
import { chapterContinuityAuthoringModelRouteV1, characterProfileAuthoringModelRouteV1, characterRelationshipAuthoringConfigV1, characterSupplementAuthoringModelRouteV1,
  configuredChapterNodeTitleV1, readChapterContinuityTargetsV1,
  detailAuthoringModelRouteV1, outlineAuthoringModelRouteV1, outlineAuthoringRequestV1, proseAuthoringModelRouteV1, proseAuthoringRequestV1,
  readDetailAuthoringTargetsV1, storyArcAuthoringModelRouteV1 } from '../node-authoring/domain-execution'
import { authoringExecutionSubgraph, validateAuthoringGraph } from '../node-authoring/graph'
import { parseAuthoringGraph } from '../node-authoring/graph-codec'
import { safeAuthoringGraphJson, type AuthoringInputEnvelope, type AuthoringModelTargetV1, type AuthoringNodeGraph, type AuthoringNodeInstance } from '../node-authoring/contracts'
import { freezeQualityAuthoringRevisionV1, qualityAuthoringGenerationOverridesV1, qualityAuthoringModeV1,
  qualityAuthoringRequestV1, resolveQualityAuthoringChapterV1 } from '../node-authoring/quality-execution'
import type { AIConfig, NodeRunRecord } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { characterRelationModelCategory, describeMcpRelationExtractionSource } from './character-relation-extract'
import { hashMcpModelConfig } from './model'
import { describeMcpCharacterDimensionModelSource, describeMcpCharacterProfileModelSource } from './node-character'
import { readMcpNodeFlow, readMcpNodeRun, type NodeFlowReview } from './node-flows'
import { readMcpNodeQualityTarget } from './node-quality'
import { readMcpQualitySourceRevision } from './quality-review'
import type { McpResult } from './receipts'
import { getMcpStoryArcSource } from './story-arc-generation'

type Owner = WorkspaceOwnershipResolution
type Plan = McpToolArguments['storyforge_node_run_plan']
type Start = McpToolArguments['storyforge_node_run_start']
type Rerun = NonNullable<Plan['rerun']>
type Recover = McpToolArguments['storyforge_node_run_recover']
type ResumePlan = McpToolArguments['storyforge_node_run_resume_plan']
type Resume = McpToolArguments['storyforge_node_run_resume']
type QualitySource = McpToolArguments['storyforge_work_quality_source'] & { expectedRevision: string; title: string; sourceTextHash: string;
  report?: { runId: number; hash: string; issueIds: string[]; protectedQuotes: string[]; allowedText: string[] } }
type RelationshipSource = { worldGroupId: number | null; expectedRevision: string; groupName?: string; characters?: { id?: number; name: string }[] }
type CharacterDimensionSource = Awaited<ReturnType<typeof describeMcpCharacterDimensionModelSource>>
type CharacterProfileSource = Awaited<ReturnType<typeof describeMcpCharacterProfileModelSource>>
type StoryArcSource = { worldGroupId: number | null; expectedRevision: string }
type OutlineSource = Awaited<ReturnType<typeof describeNodeOutlineSource>>
type ProseSource = Awaited<ReturnType<typeof describeNodeProseSource>>
type DetailSource = Awaited<ReturnType<typeof describeNodeDetailSource>>
type SavedChapterSource = Awaited<ReturnType<typeof describeNodeSavedChapterSource>>
export type NodeModelApproval = { nodeId: string; node: string; hash: string; model: string; provider: string; destination: string;
  qualitySource?: QualitySource; relationshipSource?: RelationshipSource; characterDimensionSource?: CharacterDimensionSource;
  characterProfileSource?: CharacterProfileSource; storyArcSource?: StoryArcSource; outlineSource?: OutlineSource;
  proseSource?: ProseSource; detailSource?: DetailSource; savedChapterSource?: SavedChapterSource;
  draftSource?: { worldGroupId: number | null; expectedRevision: string }; callIndex?: number }

const usesWholeChapterReview = (node: AuthoringNodeInstance) => node.templateId === 'chapter.quality-review'
const usesQualityRevision = (node: AuthoringNodeInstance) => node.templateId === 'chapter.quality-revision'
const usesQualityService = (node: AuthoringNodeInstance) => usesWholeChapterReview(node) || usesQualityRevision(node)
const usesRelationshipService = (node: AuthoringNodeInstance) => node.templateId === 'character.relation'
const usesFreeDraft = (node: AuthoringNodeInstance) => node.templateId === 'processor.free-generation'
const usesDraftModel = (node: AuthoringNodeInstance) => usesFreeDraft(node) || experimentalAuthoringNodeV1(node)
const usesCapacityService = (node: AuthoringNodeInstance) => usesQualityService(node) || usesRelationshipService(node) || usesDraftModel(node)
  || characterSupplementAuthoringNodeV1(node) || characterProfileAuthoringNodeV1(node) || storyArcAuthoringNodeV1(node) || outlineAuthoringNodeV1(node)
  || proseAuthoringNodeV1(node) || detailAuthoringNodeV1(node) || factAuthoringNodeV1(node) || organizationAuthoringNodeV1(node)

async function describeNodeOutlineSource(owner: Owner, worldGroupId: number | null, node: AuthoringNodeInstance) {
  const target = await readOutlineCopilotTargetV1({ scope: owner.scope, project: owner.project, worldGroupId,
    ...outlineAuthoringRequestV1(node) }).catch(error => {
    throw new McpActionError('conflict', error instanceof Error ? error.message : new ProjectCopyText('/source_ab811b8f559dc4ffd4fe25f4', 'Select the original scoped outline target.'))
  })
  const revision = await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId: target.worldGroupId })
  return { worldGroupId: target.worldGroupId, mode: target.mode, parentVolumeId: target.parentVolumeId,
    parentVolumeTitle: target.targetVolume?.title ?? null, expectedRevision: await hashCanonicalValue({ revision: revision.vectorHash,
      outline: target.snapshot.serialized, parentVolumeId: target.parentVolumeId }) }
}

async function describeNodeProseSource(owner: Owner, worldGroupId: number | null, node: AuthoringNodeInstance) {
  const input = proseAuthoringRequestV1(node)
  const prepared = await readProseCopilotTargetV1({ ...input, scope: owner.scope, project: owner.project, worldGroupId }).catch(error => {
    throw new McpActionError('conflict', error instanceof Error ? error.message : new ProjectCopyText('/source_d828f206d4cfe0fd3253c273', 'Select the original chapter outline.'))
  })
  const { target, operation } = prepared
  const revision = await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId: prepared.worldGroupId })
  const template = usePromptStore.getState().getActive(operation === 'continue' ? 'chapter.continue' : 'chapter.content')
  return { worldGroupId: prepared.worldGroupId, operation, title: target.outline.title, outlineNodeId: target.outline.id!, chapterId: target.chapter?.id ?? null,
    expectedRevision: await hashCanonicalValue({ ...input, revision: revision.vectorHash, outline: target.outline, chapter: target.chapter, template }) }
}

async function describeNodeDetailSource(owner: Owner, worldGroupId: number | null, node: AuthoringNodeInstance) {
  if (owner.project.enableMultiWorld && worldGroupId == null) throw mcpUnavailable()
  const { targets, configuredTitle } = await readDetailAuthoringTargetsV1(owner.scope, worldGroupId, node)
  if (!targets.length || configuredTitle && targets.length !== 1) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_f982c77ed52e0036f12183bf', 'Select one existing native chapter outline for the detail node.'))
  }
  const revision = await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId })
  return { worldGroupId, targets: targets.map(row => ({ outlineNodeId: row.id!, title: row.title })),
    expectedRevision: await hashCanonicalValue({ revision: revision.vectorHash, targets }) }
}

async function describeNodeSavedChapterSource(owner: Owner, worldGroupId: number | null, node: AuthoringNodeInstance) {
  if (owner.project.enableMultiWorld && worldGroupId == null) throw mcpUnavailable()
  const title = configuredChapterNodeTitleV1(node)
  const candidates = await readChapterContinuityTargetsV1(owner.scope, worldGroupId, title)
  const targets = candidates.filter(({ chapter }) => normalizeChapterText(chapter.content ?? ''))
  if (!targets.length || title && candidates.length !== 1) throw new McpActionError('conflict', new ProjectCopyText('/source_a9ed400726f4ca9504bedb99', 'Select a unique saved chapter with native manuscript text.'))
  const [revision, chapters] = await Promise.all([captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId }),
    Promise.all(targets.map(async ({ chapter }) => ({ chapterId: chapter.id!, title: chapter.title,
      sourceTextHash: await hashChapterText(chapter.content ?? '') })))])
  return { worldGroupId, chapters, expectedRevision: await hashCanonicalValue({ revision: revision.vectorHash, chapters }) }
}

function describeRerun(choice: Rerun, result: Awaited<ReturnType<typeof prepareAuthoringRerunV1>>) {
  return { ...choice, requested: result.requested, reusedNodeIds: result.reusedNodeIds }
}

export async function getMcpNodeRunPlan(owner: Owner, input: Plan) {
  const flow = await readMcpNodeFlow(owner, input)
  let graph: AuthoringNodeGraph
  try { graph = parseAuthoringGraph(flow.graphJson) }
  catch { throw new McpActionError('conflict', new ProjectCopyText('/source_c6de5f91a9199c4311011b08', 'Open the original malformed graph in StoryForge.')) }
  if (input.targetNodeId !== undefined && !graph.nodes.some(node => node.id === input.targetNodeId)) throw mcpUnavailable()
  const branch = authoringExecutionSubgraph(graph, input.targetNodeId)
  const issues = validateAuthoringGraph(branch)
  if (!branch.nodes.length) issues.push({ code: 'empty', message: getProjectCopy().text('/source_1ff5e8ef4fdfe1b6a9ad957b') })
  let rerun: ReturnType<typeof describeRerun> | undefined
  let plan = issues.length ? undefined : buildAuthoringExecutionPlan({ graph, targetNodeId: input.targetNodeId })
  if (plan && input.rerun) {
    const choice = input.rerun
    if (choice.mode === 'target' && !input.targetNodeId) throw new McpActionError('invalid_input', new ProjectCopyText('/source_bb5ec0c1fceeb81f7b836ef9', 'Pick the target node for this rerun.'))
    const { row } = await readMcpNodeRun(owner, { ...choice, flowId: input.flowId })
    const prepared = await prepareAuthoringRerunV1({ scope: owner.scope, flow, base: row, graph, targetNodeId: input.targetNodeId,
      selection: choice.mode }).catch(error => {
      throw new McpActionError('conflict', error instanceof Error ? error.message : new ProjectCopyText('/source_d5eb4500e670479e5d28408d', 'The saved native run cannot be reused.'))
    })
    rerun = describeRerun(choice, prepared)
    plan = prepared.ordered.length ? prepared.plan : undefined
    if (!plan) issues.push({ code: 'empty', message: getProjectCopy().text('/source_85dfbe3c7031c66e449a75cc') })
  }
  const nodes = plan?.orderedNodeIds.map(id => graph.nodes.find(node => node.id === id)!) ?? []
  const modelNodes = nodes.filter(authoringNodeRequiresModel)
  const usesServiceCapacity = modelNodes.some(usesCapacityService)
  const detail = { flowId: input.flowId, expectedRevision: input.expectedRevision, targetNodeId: input.targetNodeId ?? null,
    nodes: nodes.map(node => ({ id: node.id, title: node.title, templateId: node.templateId,
      ...(experimentalAuthoringNodeV1(node) && { experimentalDraft: true }) })), issues, modelNodes: modelNodes.map(node => node.id),
    estimatedAiCalls: plan?.estimatedAiCalls ?? null, estimatedMaxAiCalls: plan?.estimatedMaxAiCalls ?? null,
    estimatedMaxOutputTokens: usesServiceCapacity ? null : plan?.estimatedMaxOutputTokens ?? null,
    ...(rerun && { rerun }),
    ...(usesServiceCapacity && { usesServiceCapacity }) }
  return { flow, plan, graph, nodes, detail: { ...detail, planHash: await hashCanonicalValue(detail), localExecution: !!plan && modelNodes.length === 0,
    fieldModelExecution: !!plan && modelNodes.length > 0 && modelNodes.every(fieldProducerNodeV1),
    authorizedModelExecution: !!plan && modelNodes.length > 0 && modelNodes.every(supportsAuthoringModelApprovalV1) } }
}

function plannedModelControls(graph: AuthoringNodeGraph, node: AuthoringNodeInstance): AuthoringInputEnvelope[] {
  const controls = usesCapacityService(node) ? ['control.ai-profile', 'control.temperature', 'control.max-tokens'] : ['control.ai-profile']
  const inputs: AuthoringInputEnvelope[] = []
  for (const edge of graph.edges.filter(edge => edge.targetNodeId === node.id)) {
    const source = graph.nodes.find(item => item.id === edge.sourceNodeId)
    const port = source?.outputs.find(port => port.id === edge.sourcePortId)
    if (!source || !port || !controls.includes(port.semantic)) continue
    if (source.templateId !== port.semantic || (source.binding?.mode === 'live' && source.binding.ref)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_b8b74bd153bffebf3b4c5510', 'Select fixed native controls before authorizing the branch model.'))
    }
    const content = String(source.config.value ?? source.config.presetId ?? '')
    inputs.push({ ...edge, cardinality: port.cardinality, semantic: port.semantic, state: port.state, content, tokens: estimateTokens(content) })
  }
  return inputs.sort((left, right) => right.tokens - left.tokens)
}

const modelConnectionHash = (config: AIConfig) => hashMcpModelConfig({ ...config, temperature: 0 })

async function planNodeModelApprovals(owner: Owner, worldGroupId: number | null, graph: AuthoringNodeGraph, nodes: AuthoringNodeInstance[]) {
  const approvals: NodeModelApproval[] = []
  for (const node of nodes.filter(authoringNodeRequiresModel)) {
    const controls = plannedModelControls(graph, node)
    const aiConfig = requestedAIConfig(node, controls)
    let qualitySource: QualitySource | undefined
    let relationshipSource: RelationshipSource | undefined
    const characterDimensionSource = characterSupplementAuthoringNodeV1(node)
      ? await describeMcpCharacterDimensionModelSource(owner.scope, worldGroupId, node) : undefined
    const characterProfileSource = characterProfileAuthoringNodeV1(node)
      ? await describeMcpCharacterProfileModelSource(owner.scope, worldGroupId) : undefined
    const outlineSource = outlineAuthoringNodeV1(node) ? await describeNodeOutlineSource(owner, worldGroupId, node) : undefined
    const proseSource = proseAuthoringNodeV1(node) ? await describeNodeProseSource(owner, worldGroupId, node) : undefined
    const detailSource = detailAuthoringNodeV1(node) ? await describeNodeDetailSource(owner, worldGroupId, node) : undefined
    const savedChapterSource = factAuthoringNodeV1(node) || organizationAuthoringNodeV1(node) ? await describeNodeSavedChapterSource(owner, worldGroupId, node) : undefined
    const draftSource = experimentalAuthoringNodeV1(node) ? { worldGroupId,
      expectedRevision: (await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId })).vectorHash } : undefined
    let storyArcSource: StoryArcSource | undefined
    if (storyArcAuthoringNodeV1(node)) {
      const source = await getMcpStoryArcSource(owner, worldGroupId ?? undefined)
      if (!source.sourceHash || source.requiresGroup) throw mcpUnavailable()
      storyArcSource = { worldGroupId, expectedRevision: source.sourceHash }
    }
    let roles: { category?: string; callIndex?: number; label?: string }[] = [{ category: AUTHORING_NODE_BY_ID.get(node.templateId)?.promptModuleKey }]
    if (usesQualityService(node)) {
      const mode = qualityAuthoringModeV1(node.config.mode)
      const target = { projectId: owner.scope.projectId, scope: owner.scope, worldGroupId, node }
      const { chapter } = await resolveQualityAuthoringChapterV1(target).catch(() => { throw mcpUnavailable() })
      const { expectedRevision, sourceTextHash, hasManuscript } = await readMcpQualitySourceRevision(owner, { chapterId: chapter.id!, mode })
      if (!hasManuscript) throw new McpActionError('invalid_input', new ProjectCopyText('/source_15f1207f87d0daa62643e888', 'Save the selected chapter before running its native review node.'))
      qualitySource = { chapterId: chapter.id!, mode, expectedRevision, title: chapter.title, sourceTextHash }
      roles = [{ category: wholeChapterQualityReviewCategoryV1(mode) }]
      if (usesQualityRevision(node)) {
        const { report } = await readMcpNodeQualityTarget(target)
        if (!report?.current || report.report.artifactHash !== node.config.reportHash) throw new McpActionError('conflict', new ProjectCopyText('/source_319ff5d2913b339a745c5cd3', 'Select the current native whole-chapter report before revision.'))
        const { plan } = await freezeQualityAuthoringRevisionV1({ ...target, chapter, report, authorRequest: qualityAuthoringRequestV1(node, []) }).catch(error => {
          throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_2828e35478d75e1b387cba60', 'Choose valid native revision issues.'))
        })
        qualitySource.report = { runId: report.runId, hash: report.report.artifactHash, issueIds: plan.issueIds,
          protectedQuotes: plan.protectedQuotes, allowedText: plan.allowedSpans.map(({ text }) => text) }
        roles = [{ category: 'review.revise', callIndex: 0, label: getProjectCopy().text('/source_71fa2ce89be16bee46b03e88') }, { category: 'review.quality', callIndex: 1, label: getProjectCopy().text('/source_4a0c2575242946b5247da790') }]
      }
    }
    if (usesRelationshipService(node)) {
      const source = await describeMcpRelationExtractionSource(owner, worldGroupId ?? undefined)
      if (!source.expectedRevision || (source.characterCount ?? 0) < 2) {
        throw new McpActionError('invalid_input', new ProjectCopyText('/source_dff8c258aa95978531ed2c0b', 'Select a native World group with at least two owned characters.'))
      }
      if (source.pendingRunId) throw new McpActionError('conflict', new ProjectCopyText('/source_ea833efac8f2bfba805bafb3', 'Review or resolve the current native relationship candidate first.'))
      relationshipSource = { worldGroupId, expectedRevision: source.expectedRevision, groupName: source.group?.name, characters: source.characters }
      roles = [{ category: characterRelationModelCategory }]
    }
    for (const { category, callIndex, label } of roles) {
      const configured = relationshipSource ? characterRelationshipAuthoringConfigV1(aiConfig, node, controls) : aiConfig
      const projectId = owner.scope.projectId
      let route: AICallMeta = { category, projectId }
      if (qualitySource) route.configOverrides = qualityAuthoringGenerationOverridesV1(node, controls)
      else if (usesDraftModel(node)) route = draftAuthoringModelRouteV1(projectId, node, controls, configured)
      else if (characterDimensionSource) route = characterSupplementAuthoringModelRouteV1(projectId, node, controls)
      else if (characterProfileSource) route = characterProfileAuthoringModelRouteV1(projectId, node, controls)
      else if (storyArcSource) route = storyArcAuthoringModelRouteV1(projectId, node, controls)
      else if (outlineSource) route = outlineAuthoringModelRouteV1(projectId, node, controls)
      else if (proseSource) route = proseAuthoringModelRouteV1(projectId, node, controls, proseSource.operation)
      else if (detailSource) route = detailAuthoringModelRouteV1(projectId, node, controls)
      else if (savedChapterSource) route = chapterContinuityAuthoringModelRouteV1(projectId, node, controls)
      const resolved = resolveRequestConfig(configured, route).config
      if (!isAIConfigReady(resolved)) throw new McpActionError('conflict', new ProjectCopyText('/source_54798a6286c4fe7c2825833e', 'Configure the native node model in StoryForge.'))
      let destination: string = resolved.provider
      try { destination = new URL(resolved.baseUrl).origin } catch { /* A native provider may use a local bridge. */ }
      approvals.push({ nodeId: node.id, node: label ? `${node.title} · ${label}` : node.title, provider: resolved.provider, model: resolved.model, destination,
        hash: await (usesCapacityService(node) ? hashMcpModelConfig(resolved) : modelConnectionHash(resolved)),
        ...(qualitySource && { qualitySource }), ...(relationshipSource && { relationshipSource }), ...(characterDimensionSource && { characterDimensionSource }),
        ...(characterProfileSource && { characterProfileSource }), ...(storyArcSource && { storyArcSource }), ...(outlineSource && { outlineSource }),
        ...(proseSource && { proseSource }), ...(detailSource && { detailSource }), ...(savedChapterSource && { savedChapterSource }),
        ...(draftSource && { draftSource }), ...(callIndex !== undefined && { callIndex }) })
    }
  }
  return approvals
}

function authorizeNodeDispatch(owner: Owner, auth: McpAuthorization, models: NodeModelApproval[], maxCalls: number) {
  const requests = new Set<string>()
  return async (node: AuthoringNodeInstance, config: AIConfig, index: number, target?: AuthoringModelTargetV1) => {
    await assertWorkspaceCommitAuthority(auth)
    const model = models.find(item => item.nodeId === node.id && (item.callIndex === undefined || item.callIndex === index))
    if (!model || await (usesCapacityService(node) ? hashMcpModelConfig(config) : modelConnectionHash(config)) !== model.hash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_cea402ec678ca17958892569', 'The frozen native request no longer matches the approved model.'))
    }
    if (model.qualitySource && (await readMcpQualitySourceRevision(owner, model.qualitySource)).expectedRevision !== model.qualitySource.expectedRevision) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_06256686c813f6deb5cd47b4', 'The original chapter or review sources changed before dispatch.'))
    }
    if (model.qualitySource?.report) {
      const latest = await readLatestWholeChapterQualityReviewV1({ scope: owner.scope, chapterId: model.qualitySource.chapterId, mode: model.qualitySource.mode })
      if (!latest?.current || latest.runId !== model.qualitySource.report.runId || latest.report.artifactHash !== model.qualitySource.report.hash) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_390f597f1e594e4d3057dcbd', 'The original scoped revision report changed before dispatch.'))
      }
    }
    if (model.relationshipSource) {
      const current = await describeMcpRelationExtractionSource(owner, model.relationshipSource.worldGroupId ?? undefined)
      if (current.expectedRevision !== model.relationshipSource.expectedRevision || current.pendingRunId) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_d418baccd47e96a2b652a9ae', 'The original World roster or relationship request changed before dispatch.'))
      }
    }
    if (model.characterDimensionSource) {
      const current = await describeMcpCharacterDimensionModelSource(owner.scope, model.characterDimensionSource.worldGroupId, node)
      if (current.expectedRevision !== model.characterDimensionSource.expectedRevision) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_96fc5e90f03311894812bc92', 'The bound character or formal sources changed before dispatch.'))
      }
    }
    if (model.characterProfileSource) {
      const current = await describeMcpCharacterProfileModelSource(owner.scope, model.characterProfileSource.worldGroupId)
      if (current.expectedRevision !== model.characterProfileSource.expectedRevision) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_69855b5c91feb63b6b00663c', 'The original character roster or formal sources changed before dispatch.'))
      }
    }
    if (model.storyArcSource) {
      const current = await getMcpStoryArcSource(owner, model.storyArcSource.worldGroupId ?? undefined)
      if (current.sourceHash !== model.storyArcSource.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_d697f0d9240f14ce9eaded50', 'The original story arc sources changed before dispatch.'))
    }
    if (model.outlineSource) {
      if (target?.kind !== 'outline' || target.mode !== model.outlineSource.mode || target.parentVolumeId !== model.outlineSource.parentVolumeId) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_c3fe17d6de445c5f251fe60a', 'The original outline target differs from the author-approved target.'))
      }
      const current = await describeNodeOutlineSource(owner, model.outlineSource.worldGroupId, node)
      if (current.expectedRevision !== model.outlineSource.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_77b19cb6184ee561b274f33b', 'The original outline sources changed before dispatch.'))
    }
    if (model.proseSource) {
      if (target?.kind !== 'prose' || target.operation !== model.proseSource.operation || target.outlineNodeId !== model.proseSource.outlineNodeId
        || target.chapterId !== model.proseSource.chapterId) throw new McpActionError('conflict', new ProjectCopyText('/source_2e1705246ab4c28a8add702e', 'The original prose target differs from the author-approved target.'))
      const current = await describeNodeProseSource(owner, model.proseSource.worldGroupId, node)
      if (current.expectedRevision !== model.proseSource.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_79dea784761c1ea810920b24', 'The original chapter or its sources changed before dispatch.'))
    }
    if (model.detailSource) {
      if (target?.kind !== 'detail' || !model.detailSource.targets.some(row => row.outlineNodeId === target.outlineNodeId)) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_3e4dc94788c34ef55ea66b84', 'The original scene-plan target differs from the author-approved targets.'))
      }
      const current = await describeNodeDetailSource(owner, model.detailSource.worldGroupId, node)
      if (current.expectedRevision !== model.detailSource.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_4f4a68251d890ae249ea1da3', 'The original detail sources changed before dispatch.'))
    }
    if (model.savedChapterSource) {
      if (target?.kind !== 'saved-chapter' || !model.savedChapterSource.chapters.some(row => row.chapterId === target.chapterId)) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_bb0db1c2211ec421dcca7b8b', 'The original manuscript target differs from the author-approved targets.'))
      }
      const current = await describeNodeSavedChapterSource(owner, model.savedChapterSource.worldGroupId, node)
      if (current.expectedRevision !== model.savedChapterSource.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_82c4c23dbf6908d6c9c4bb97', 'The original manuscript or scope changed before dispatch.'))
    }
    if (model.draftSource && (await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId: model.draftSource.worldGroupId })).vectorHash
      !== model.draftSource.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_0b62c68f05ee3f7db5cdd27a', 'The original draft node sources changed before dispatch.'))
    const key = node.id + ':' + index
    if (!requests.has(key) && requests.size >= maxCalls) throw new McpActionError('conflict', new ProjectCopyText('/source_3459b27156054891a14ec457', 'The approved model-call budget is exhausted.'))
    requests.add(key)
    await assertWorkspaceCommitAuthority(auth)
  }
}

export async function previewMcpNodeRun(owner: Owner, input: Start, modelExecution: boolean) {
  const prepared = await getMcpNodeRunPlan(owner, input)
  if (prepared.detail.planHash !== input.planHash) throw new McpActionError('conflict', new ProjectCopyText('/source_1824645ebacc10295c3e2caa', 'Read the exact native node execution plan again.'))
  if (!prepared.plan) throw new McpActionError('invalid_input', prepared.detail.issues[0]?.message ?? new ProjectCopyText('/source_a0c9201fb1c605cfbfc0f2dd', 'The selected native graph cannot run.'))
  if (modelExecution ? !prepared.detail.authorizedModelExecution : !prepared.detail.localExecution) {
    throw new McpActionError('conflict', modelExecution ? new ProjectCopyText('/source_2849161861c4aa0d2afeb479', 'Select a branch with supported native model nodes.')
      : new ProjectCopyText('/source_436fcee298f79719d9a76451', 'The selected branch requires separate model authorization.'))
  }
  const models = modelExecution ? await planNodeModelApprovals(owner, prepared.flow.worldGroupId ?? null, prepared.graph, prepared.nodes) : []
  const review: NodeFlowReview = { label: prepared.flow.name, action: input.rerun ? 'rerun' : 'run', after: { ...prepared.detail,
    chapterReviews: models.flatMap(item => item.qualitySource && item.callIndex !== 1 ? [item.qualitySource] : []),
    relationshipSources: models.flatMap(item => item.relationshipSource ? [item.relationshipSource] : []),
    characterDimensions: models.flatMap(item => item.characterDimensionSource ? [item.characterDimensionSource] : []),
    characterProfiles: models.flatMap(item => item.characterProfileSource ? [item.characterProfileSource] : []),
    outlineTargets: models.flatMap(item => item.outlineSource ? [item.outlineSource] : []),
    proseTargets: models.flatMap(item => item.proseSource ? [item.proseSource] : []),
    detailTargets: models.flatMap(item => item.detailSource ? [item.detailSource] : []),
    savedChapterTargets: models.flatMap(item => item.savedChapterSource ? [item.savedChapterSource] : []) },
    models: models.map(({ node, model, provider, destination }) => ({ node, model, provider, destination })) }
  return { ...prepared, plan: prepared.plan, review, models }
}

function describeNativeRun(row: NodeRunRecord, planHash: string, expectedRevision: string) {
  return { flowId: row.flowId, runId: row.id, status: row.status, planHash, expectedRevision, startedAt: row.startedAt, completedAt: row.completedAt ?? null }
}

export async function recoverMcpLocalNodeRun(owner: Owner, operationId: string): Promise<McpResult | undefined> {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const started = proof?.receipt.nodeRunStarted
  if (!started) return undefined
  const row = await db.nodeRuns.get(started.runId)
  if (!row || row.flowId !== started.flowId || !await assertRecordInScope(owner.scope, 'nodeRuns', row, { owner: 'work' })) return undefined
  const state = row.status === 'completed' ? (started.modelExecution ? 'candidate_ready' : 'completed')
    : row.status === 'cancelled' ? 'cancelled' : row.status === 'failed' ? 'failed' : 'needs_verification'
  return { state, result: { ...describeNativeRun(row, started.planHash, await hashCanonicalValue(row)),
    ...(started.resumedFromRevision && { resumedFromRevision: started.resumedFromRevision }), ...(started.rerun && { rerun: started.rerun }) } }
}

export async function startMcpNodeRun(owner: Owner, auth: McpAuthorization, input: Start, operationId: string, approved: NodeModelApproval[] | undefined) {
  const modelExecution = approved !== undefined
  const prepared = await previewMcpNodeRun(owner, input, modelExecution)
  if (modelExecution && await hashCanonicalValue(prepared.models) !== await hashCanonicalValue(approved)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_f31aa272eb4596f0c4030e3f', 'The approved node model connections changed.'))
  }
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_e9259b9a93a0446cbc86b789'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const rerun = input.rerun
  const result = await runAuthoringGraph({ flow: prepared.flow, targetNodeId: input.targetNodeId, baseRunId: rerun?.runId, signal: auth.signal, startAuthority: {
    assertCurrent: async (flow, transaction) => {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if (hashCanonicalValueInTransactionV1(flow) !== input.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_736509eee7fe0c3a92cfc5aa', 'The original graph changed before execution.'))
    },
    ...(rerun && { rerun: { selection: rerun.mode, assertReviewed(base, checked) {
      if (hashCanonicalValueInTransactionV1(base) !== rerun.expectedRevision
        || JSON.stringify(describeRerun(rerun, checked)) !== JSON.stringify(prepared.detail.rerun)) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_427d4f27b8aa74cb38f091ce', 'The original run or native rerun selection changed before execution.'))
      }
    } } }),
    recordStarted: async (saved, transaction, captured) => {
      const actualPlan = parseAuthoringExecutionPlan(saved.executionPlanJson)
      if (saved.id === undefined || saved.flowId !== input.flowId || saved.graphSnapshotJson !== safeAuthoringGraphJson(prepared.flow.graphJson)
        || !actualPlan || canonicalStringify(actualPlan) !== canonicalStringify({ ...prepared.plan, ...captured })) {
        throw new ProjectCopyError('/source_50744f7563eb459f2740128d', 'The original native node execution plan could not be verified.')
      }
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1, postStateHash: input.planHash,
        nodeRunStarted: { flowId: input.flowId, runId: saved.id, planHash: input.planHash, ...(modelExecution && { modelExecution }), ...(rerun && { rerun }) } }, transaction)
    },
    authorizeFieldDispatch: approved ? authorizeNodeDispatch(owner, auth, approved, prepared.plan.estimatedMaxAiCalls) : undefined,
    assertMayPersist: transaction => {
      if (transaction) guardMcpTransaction(auth, transaction)
      return assertWorkspaceCommitAuthority(auth, transaction)
    },
  } })
  const proof = await recoverMcpLocalNodeRun(owner, operationId)
  if (!proof || !proof.result || !('runId' in proof.result) || proof.result.runId !== result.run.id) throw new ProjectCopyError('/source_1b8c90222a19bff5cf7b175b', 'The original node run could not be verified.')
  return proof
}

const recoveryChanged = () => new McpActionError('conflict', new ProjectCopyText('/source_4e4bc9bc22ac25aeac93fe44', 'The original node canvas or saved run changed. Review the latest revision.'))

export async function previewMcpNodeRunRecovery(owner: Owner, input: Recover) {
  const { flow, row } = await readMcpNodeRun(owner, input)
  if (await hashCanonicalValue(flow) !== input.flowRevision) throw recoveryChanged()
  const plan = parseAuthoringExecutionPlan(row.executionPlanJson)
  const review: NodeFlowReview = { label: flow.name, action: 'recover', before: { runId: row.id, status: row.status,
    pendingNodeIds: plan?.pendingNodeIds ?? [] }, after: { recoverSavedResults: true, modelRequests: 0 } }
  return { flow, review }
}

export async function recoverMcpNodeRecoveryReceipt(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const recovered = proof?.receipt.nodeRunRecovered
  return recovered && { ...recovered, expectedRevision: proof.receipt.postStateHash }
}

export async function recoverMcpNodeRun(owner: Owner, auth: McpAuthorization, input: Recover, operationId: string) {
  const { flow } = await previewMcpNodeRunRecovery(owner, input)
  const { scope } = owner
  let snapshotId: number | undefined
  const recovered = await recoverInterruptedAuthoringRun({ flow, runId: input.runId, scope, authority: {
    tables: [db.snapshots],
    async assertReviewed(currentFlow, currentRun) {
      if (await hashCanonicalValue(currentFlow) !== input.flowRevision || await hashCanonicalValue(currentRun) !== input.expectedRevision) throw recoveryChanged()
      const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
      snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_1e558930327062887f2ec604'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
    },
    async assertWritable(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
    },
    async record(run, transaction) {
      if (run.id !== input.runId || run.flowId !== input.flowId || snapshotId == null) throw recoveryChanged()
      const postStateHash = await Dexie.waitFor(hashCanonicalValue(run))
      const changed = postStateHash !== input.expectedRevision
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: Number(changed), changeCount: Number(changed), postStateHash,
        nodeRunRecovered: { flowId: run.flowId, runId: run.id, previousRevision: input.expectedRevision, status: run.status,
          pendingNodeIds: parseAuthoringExecutionPlan(run.executionPlanJson)?.pendingNodeIds ?? [], changed } }, transaction)
    },
  } }).catch(error => {
    if (error instanceof AuthoringFlowBusyError) throw new McpActionError('conflict', new ProjectCopyText('/source_9ada58fbefb53086babbe131', 'The original node run is still active in StoryForge.'))
    throw error
  })
  const result = await recoverMcpNodeRecoveryReceipt(owner, operationId)
  if (!result || result.expectedRevision !== await hashCanonicalValue(recovered)) throw new ProjectCopyError('/source_46f6b9ec986d1add4be75b0b', 'The native node recovery receipt could not be verified.')
  const store = useNodeFlowStore.getState()
  if (store.projectId === scope.projectId && store.workId === scope.workId) await store.loadRuns(scope, input.flowId)
  return result
}

export async function getMcpNodeResumePlan(owner: Owner, input: ResumePlan) {
  const { flow, row } = await readMcpNodeRun(owner, input)
  if (await hashCanonicalValue(flow) !== input.flowRevision) throw recoveryChanged()
  let graph: AuthoringNodeGraph
  let pending: ReturnType<typeof prepareAuthoringResumeV1>
  try {
    graph = parseAuthoringGraph(flow.graphJson)
    pending = prepareAuthoringResumeV1({ graph, storedFlow: flow, worldGroupId: flow.worldGroupId ?? null, run: row })
  } catch (error) { throw new McpActionError('conflict', error instanceof Error ? error.message : new ProjectCopyText('/source_8b0b23b76d67f09f9bc3130c', 'The saved node checkpoint is unavailable.')) }
  const branch = authoringExecutionSubgraph(graph, pending.plan.targetNodeId)
  const issues = validateAuthoringGraph(branch)
  const modelNodes = pending.ordered.filter(authoringNodeRequiresModel)
  const usesServiceCapacity = modelNodes.some(usesCapacityService)
  const limits = buildAuthoringExecutionPlan({ graph, targetNodeId: pending.plan.targetNodeId, runNodeIds: new Set(pending.plan.pendingNodeIds) })
  const detail = { flowId: input.flowId, flowRevision: input.flowRevision, runId: input.runId, expectedRevision: input.expectedRevision,
    completedNodeIds: pending.plan.completedNodeIds, pendingNodes: pending.ordered.map(({ id, title, templateId }) => ({ id, title, templateId })),
    modelNodes: modelNodes.map(node => node.id), issues, estimatedAiCalls: limits.estimatedAiCalls,
    estimatedMaxAiCalls: limits.estimatedMaxAiCalls, estimatedMaxOutputTokens: usesServiceCapacity ? null : limits.estimatedMaxOutputTokens,
    ...(usesServiceCapacity && { usesServiceCapacity }) }
  return { flow, graph, pending, detail: { ...detail, planHash: await hashCanonicalValue(detail), localExecution: !issues.length && !modelNodes.length,
    fieldModelExecution: !issues.length && modelNodes.length > 0 && modelNodes.every(fieldProducerNodeV1),
    authorizedModelExecution: !issues.length && modelNodes.length > 0 && modelNodes.every(supportsAuthoringModelApprovalV1) } }
}

export async function previewMcpNodeRunResume(owner: Owner, input: Resume) {
  const prepared = await getMcpNodeResumePlan(owner, input)
  if (prepared.detail.planHash !== input.planHash || (!prepared.detail.localExecution && !prepared.detail.authorizedModelExecution)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_4a03fbdd862cba16b2de3b5b', 'Review the current native continuation with its supported nodes.'))
  }
  const models = await planNodeModelApprovals(owner, prepared.flow.worldGroupId ?? null, prepared.graph, prepared.pending.ordered)
  const review: NodeFlowReview = { label: prepared.flow.name, action: 'resume', after: { ...prepared.detail,
    chapterReviews: models.flatMap(item => item.qualitySource && item.callIndex !== 1 ? [item.qualitySource] : []),
    relationshipSources: models.flatMap(item => item.relationshipSource ? [item.relationshipSource] : []),
    characterDimensions: models.flatMap(item => item.characterDimensionSource ? [item.characterDimensionSource] : []),
    characterProfiles: models.flatMap(item => item.characterProfileSource ? [item.characterProfileSource] : []),
    outlineTargets: models.flatMap(item => item.outlineSource ? [item.outlineSource] : []),
    proseTargets: models.flatMap(item => item.proseSource ? [item.proseSource] : []),
    detailTargets: models.flatMap(item => item.detailSource ? [item.detailSource] : []),
    savedChapterTargets: models.flatMap(item => item.savedChapterSource ? [item.savedChapterSource] : []) },
    models: models.map(({ node, model, provider, destination }) => ({ node, model, provider, destination })) }
  return { ...prepared, models, review }
}

export async function resumeMcpNodeRun(owner: Owner, auth: McpAuthorization, input: Resume, operationId: string, approved: NodeModelApproval[]) {
  const prepared = await previewMcpNodeRunResume(owner, input)
  if (await hashCanonicalValue(prepared.models) !== await hashCanonicalValue(approved)) throw recoveryChanged()
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_1698084d816bc03db8fa01be'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const result = await runAuthoringGraph({ flow: prepared.flow, resumeRunId: input.runId, signal: auth.signal, resumeAuthority: {
    tables: [db.snapshots],
    async assertCurrent(flow, run, transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if (await Dexie.waitFor(hashCanonicalValue(flow)) !== input.flowRevision
        || await Dexie.waitFor(hashCanonicalValue(run)) !== input.expectedRevision) throw recoveryChanged()
    },
    async recordClaimed(run, transaction) {
      const plan = parseAuthoringExecutionPlan(run.executionPlanJson)
      if (run.id !== input.runId || run.flowId !== input.flowId || !plan
        || JSON.stringify(plan.pendingNodeIds) !== JSON.stringify(prepared.pending.plan.pendingNodeIds)) throw recoveryChanged()
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1, postStateHash: input.planHash,
        nodeRunStarted: { flowId: run.flowId, runId: run.id, planHash: input.planHash, resumedFromRevision: input.expectedRevision,
          ...(approved.length && { modelExecution: true }) } }, transaction)
    },
    authorizeFieldDispatch: approved.length ? authorizeNodeDispatch(owner, auth, approved, prepared.detail.estimatedMaxAiCalls) : undefined,
    assertMayPersist: transaction => {
      if (transaction) guardMcpTransaction(auth, transaction)
      return assertWorkspaceCommitAuthority(auth, transaction)
    },
  } }).catch(error => {
    if (error instanceof AuthoringFlowBusyError) throw new McpActionError('conflict', new ProjectCopyText('/source_9ada58fbefb53086babbe131', 'The original node run is still active in StoryForge.'))
    throw error
  })
  const proof = await recoverMcpLocalNodeRun(owner, operationId)
  if (!proof || !proof.result || !('runId' in proof.result) || proof.result.runId !== result.run.id) throw new ProjectCopyError('/source_b74f50b7f27a91d1d7f6d1f3', 'The native node continuation could not be verified.')
  return proof
}
