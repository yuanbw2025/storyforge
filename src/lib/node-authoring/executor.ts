import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyDiagnosticError, ProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { captureProseInstructionLanguageV1, assertCurrentProseInstructionLanguageV1 } from '../../i18n/prose-authoring'
import { parseProseInstructionLanguageV1, ProseInstructionErrorV1, type ProseInstructionLanguageV1 } from '../../i18n/prose-authoring-source'
import { captureStoryArcInstructionLanguageV1, assertCurrentStoryArcInstructionLanguageV1 } from '../../i18n/story-arc-generation'
import { captureNodeContextLanguageV1, assertCurrentNodeContextLanguageV1, prepareNodeContextLocaleV1 } from '../../i18n/node-context'
import { parseNodeContextLanguageV1, NodeContextLanguageErrorV1, type NodeContextLanguageV1 } from '../../i18n/node-context-source'
import { parseStoryArcInstructionLanguageV1, type StoryArcInstructionLanguageV1 } from '../../i18n/story-arc-generation-source'
import { authoringConfigSignatureInputV1 } from './system-text-contract'
import { nodeExecutionErrorTextV1, nodeExecutionTranslatorV1, captureNodeExecutionInstructionLanguageV1, parseNodeExecutionInstructionLanguageV1, assertNodeExecutionInstructionsCurrentV1, NodeExecutionInstructionErrorV1, type NodeExecutionInstructionLanguageV1 } from '../../i18n/node-execution'
import { authoringTemplateLabelCopyV1, authoringTemplatePresentation } from '../../i18n/node-catalog'
import { authoringNodeTitleV1, authoringNodeRequestV1, captureNodeSystemTextLanguageV1, parseNodeSystemTextLanguageV1, assertNodeSystemTextLanguageCurrentV1, type NodeSystemTextLanguageV1 } from '../../i18n/node-defaults'
import { CREATIVE_REPAIR_PRE_DISPATCH_CANCELLED_V1 } from '../agent/creative-execution'
import { getLang } from '../../i18n'
import { isLangCode, type LangCode } from '../../i18n/catalog'
import { captureEnhancedDetailInstructionLanguageV1, assertCurrentEnhancedDetailInstructionLanguageV1 } from '../../i18n/detail-generation'
import { parseDetailInstructionLanguageV1, DetailGenerationChangedErrorV1, DetailNodeErrorV1, type DetailInstructionLanguageV1 } from '../../i18n/detail-generation-source'
import Dexie, { type Table, type Transaction } from 'dexie'
import { assertCurrentProductEntryV1, productCatalogIdForWorkV1 } from '../product/product-catalog'
import { renderAuthoringPromptControl } from './prompt-control'
import { estimateTokens } from '../ai/context-budget'
import { chat, resolveRequestConfig, type AICallMeta, type ChatResult } from '../ai/client'
import { resolveAIConfigPresetV1, useAIConfigStore } from '../../stores/ai-config'
import { isAIConfigReady } from '../ai/config-readiness'
import {
  parseCreativeArtifactV1,
  resolveCreativeQualityPolicyV1,
} from '../agent/creative-reliability'
import { db } from '../db/schema'
import { canonicalStringify } from '../agent/run/hash'
import { adopt } from '../registry/adopt'
import { projectScopedTables } from '../registry/lifecycle'
import type { AdoptResult } from '../registry/types'
import type { AIConfig, Chapter, Character, DetailedOutline, NodeFlow, NodeRunRecord, OutlineNode, StoryArc, WorkspaceScope } from '../types'
import type { NodeRunStopReceiptV1 } from '../types/node-flow'
import { AUTHORING_NODE_BY_ID } from './catalog'
import {
  hashAuthoringText,
  readAuthoringCanonBinding,
  readAuthoringTargetFingerprint,
  resolveAuthoringBoundRecordId,
  captureAuthoringCanonReceipt,
  readAuthoringReceiptRows,
  assertAuthoringCanonReceipt,
  type AuthoringSourceEvidenceV1,
} from './bindings'
import { authoringExecutionSubgraph, describeAuthoringGraphIssues, authoringGraphFailure, topologicalAuthoringOrder } from './graph'
import { parseAuthoringGraph } from './graph-codec'
import type {
  AuthoringCandidate,
  AuthoringCandidateDomain,
  AuthoringInputEnvelope,
  AuthoringModelTargetV1,
  AuthoringNodeGraph,
  AuthoringNodeInstance,
  AuthoringRunSignature,
} from './contracts'
import { safeAuthoringGraphJson } from './contracts'
import { adoptDomainCandidate, executeDomainNode, readNodeFieldCandidateCountV1 } from './domain-execution'
import { executionInput, readNodeFieldProducerPrefixV1 } from './field-producer'
import { confirmNodeFieldAdoptionIntentV1, commitNodeFieldBusinessV1,
  prepareNodeFieldAdoptionCompletionV1, readNodeFieldAdoptionProofV1,
  type NodeFieldAdoptionInputV1 } from './field-adoption'
import { withAgentRunMutationLockV1 } from '../agent/run/event-store'
import type { CharacterRelationshipProjectionChangeV1 } from '../agent/run/character-relationship-durable'
import { authoringDomainActionBindingV1 } from './domain-action-registry'
import { rejectQualityAuthoringRevisionV1 } from './quality-execution'
import { authoringCanonReadBudgetV1, inspectAuthoringGraphFreshness, staleAuthoringNodeIdsV1 } from './freshness'
import { appendAuthoringRunStopReceipt, createAuthoringRunControl } from './run-control'
import { assertRecordInScope, assertWorkContentRevisionRowInTransactionV1, readOwnedRows, resolveReadScope, resolveScopeLike, scopeTransactionTables, stampNewRecord } from '../workspace/scope'

export interface AuthoringRunSnapshot {
  effectiveConfig?: Record<string, unknown>
  nodeId: string
  nodeTitle: string
  config: Record<string, unknown>
  inputs: AuthoringInputEnvelope[]
  totalTokens: number
  sourceKeys?: string[]
  sourceHash?: string
  sourceEvidence?: AuthoringSourceEvidenceV1
}

export type AuthoringRunSnapshotMap = Record<string, AuthoringRunSnapshot>
export type AuthoringCandidateMap = Record<string, AuthoringCandidate>

export function canRefreshAuthoringNodeLocally(node: AuthoringNodeInstance): boolean {
  const template = AUTHORING_NODE_BY_ID.get(node.templateId)
  return template?.capability === 'read-canon' || template?.capability === 'manual-draft'
    || template?.class === 'control' || node.templateId === 'processor.compose'
}

export function authoringNodeRequiresModel(node: AuthoringNodeInstance): boolean {
  if (node.binding?.mode === 'live' && node.binding.ref) return false
  const capability = AUTHORING_NODE_BY_ID.get(node.templateId)?.capability
  return capability === 'generate-field' || capability === 'generate-collection'
    || (capability === 'transform' && node.templateId !== 'processor.compose')
}

export function editableAuthoringDraftNodeV1(node: AuthoringNodeInstance): boolean {
  const template = AUTHORING_NODE_BY_ID.get(node.templateId)
  return !node.disabled && node.binding?.mode !== 'live' && (experimentalAuthoringNodeV1(node) || (!template?.writes
    && (template?.capability === 'manual-draft' || template?.capability === 'transform' || template?.class === 'control')))
}

export interface AuthoringRunUpdate {
  run: NodeRunRecord
  snapshots: AuthoringRunSnapshotMap
  candidates: AuthoringCandidateMap
}

export interface AuthoringExecutionPlan {
  version: 1
  graphHash: string
  targetNodeId: string | null
  orderedNodeIds: string[]
  completedNodeIds: string[]
  pendingNodeIds: string[]
  estimatedAiCalls: number
  estimatedMaxAiCalls: number
  estimatedMaxOutputTokens: number
  createdAt: number
  /** Only the enhanced-detail action consumes this captured instruction record. */
  detailInstructionLanguage?: DetailInstructionLanguageV1
  /** Frozen language only for provenance-bound software defaults. */
  systemTextLanguage?: NodeSystemTextLanguageV1
  /** Frozen system wrappers for newly started runs; omitted in old plans. */
  instructionLanguage?: NodeExecutionInstructionLanguageV1
  storyArcInstructionLanguage?: StoryArcInstructionLanguageV1
  proseInstructionLanguage?: ProseInstructionLanguageV1
  contextLanguage?: NodeContextLanguageV1
}

function stringConfig(node: AuthoringNodeInstance, key: string, fallback = ''): string {
  const value = node.config[key]
  return typeof value === 'string' ? value : fallback
}

function numberConfig(node: AuthoringNodeInstance, key: string, fallback: number): number {
  const value = node.config[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function arrayConfig(node: AuthoringNodeInstance, key: string): string[] {
  const value = node.config[key]
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function incomingFor(
  graph: AuthoringNodeGraph,
  node: AuthoringNodeInstance,
  candidates: AuthoringCandidateMap,
): AuthoringInputEnvelope[] {
  const sourceById = new Map(graph.nodes.map(item => [item.id, item]))
  const targetPorts = new Map(node.inputs.map(port => [port.id, port]))
  return graph.edges
    .filter(edge => edge.targetNodeId === node.id)
    .map(edge => {
      const source = sourceById.get(edge.sourceNodeId)
      const targetPort = targetPorts.get(edge.targetPortId)
      const result = candidates[edge.sourceNodeId]
      const content = result?.output ?? ''
      return {
        sourceNodeId: edge.sourceNodeId,
        sourcePortId: edge.sourcePortId,
        targetPortId: edge.targetPortId,
        semantic: source?.outputs.find(port => port.id === edge.sourcePortId)?.semantic ?? 'any',
        cardinality: source?.outputs.find(port => port.id === edge.sourcePortId)?.cardinality ?? 'one',
        state: source?.outputs.find(port => port.id === edge.sourcePortId)?.state ?? 'any',
        content,
        sourceHash: hashAuthoringText(content),
        tokens: estimateTokens(content),
        ...(edge.mapping?.maxTokens ? { trimmed: [] } : {}),
        ...(targetPort?.maxTokens ? { tokens: Math.min(estimateTokens(content), targetPort.maxTokens) } : {}),
      } satisfies AuthoringInputEnvelope
    })
    .sort((left, right) => right.tokens - left.tokens)
}

function composeInputs(inputs: AuthoringInputEnvelope[], locale: LangCode = 'zh-CN'): string {
  const t = nodeExecutionTranslatorV1(locale)
  return inputs
    .filter(input => input.content.trim())
    .map(input => t('inputSection', { port: input.targetPortId, semantic: input.semantic, content: input.content }))
    .join('\n\n')
}

function inputSignature(inputs: AuthoringInputEnvelope[]): string {
  return hashAuthoringText(inputs.map(input => `${input.sourceNodeId}:${input.targetPortId}:${input.content}`).join('\n'))
}

export function requestedAIConfig(node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[] = []) {
  const state = useAIConfigStore.getState()
  const presetId = inputControl(inputs, 'control.ai-profile')
    || stringConfig(node, 'aiPresetId')
    || stringConfig(node, 'presetId')
    || stringConfig(node, 'ai-profile')
  const preset = presetId ? state.presets.find(item => item.id === presetId) : undefined
  if (!presetId) return { ...state.config }
  if (!preset) throw new SfProjectCopyError("/source_f3075a209f0f6504b9bc2f57", '所选 AI 配置预设不存在，请重新选择预设。')
  const config = resolveAIConfigPresetV1(preset, state.config)
  if (!isAIConfigReady(config)) throw new SfProjectCopyError("/source_fa8aad4733ee8db01084ff49", '所选 AI 配置预设缺少 API Key，请在设置中补齐该预设的凭据。')
  return config
}

function inputControl(inputs: AuthoringInputEnvelope[], semantic: string): string | undefined {
  return inputs.find(input => input.semantic === semantic)?.content.trim() || undefined
}

function controlNumber(inputs: AuthoringInputEnvelope[], semantic: string, fallback: number): number {
  const value = Number(inputControl(inputs, semantic))
  return Number.isFinite(value) ? value : fallback
}

function graphControlNumber(
  graph: AuthoringNodeGraph,
  node: AuthoringNodeInstance,
  semantic: string,
  fallback: number,
): number {
  const edge = graph.edges.find(item => item.targetNodeId === node.id && (
    graph.nodes.find(source => source.id === item.sourceNodeId)
      ?.outputs.find(port => port.id === item.sourcePortId)?.semantic === semantic
  ))
  const source = edge ? graph.nodes.find(item => item.id === edge.sourceNodeId) : undefined
  const value = Number(source?.config.value)
  return Number.isFinite(value) ? value : fallback
}

export function authoringExecutionGraphHash(graph: AuthoringNodeGraph): string {
  return hashAuthoringText(JSON.stringify({
    version: graph.version,
    nodes: graph.nodes.map(({ id, templateId, templateVersion, config, binding, inputs, outputs, disabled, systemTextV1 }) => ({ id, templateId, templateVersion, config, binding, inputs, outputs, disabled, ...(systemTextV1?.config?.request ? { systemTextConfig: systemTextV1.config } : {}) })),
    edges: graph.edges,
  }))
}

function executionGraphMatches(hash: string, graph: AuthoringNodeGraph): boolean {
  return hash === authoringExecutionGraphHash(graph) || hash === hashAuthoringText(JSON.stringify(graph))
}

export function buildAuthoringExecutionPlan(input: {
  graph: AuthoringNodeGraph
  targetNodeId?: string | null
  runNodeIds?: ReadonlySet<string>
}): AuthoringExecutionPlan {
  const allOrdered = topologicalAuthoringOrder(input.graph, input.targetNodeId)
  const ordered = input.runNodeIds
    ? allOrdered.filter(node => input.runNodeIds?.has(node.id))
    : allOrdered
  let estimatedAiCalls = 0
  let estimatedMaxAiCalls = 0
  let estimatedMaxOutputTokens = 0
  const aiState = useAIConfigStore.getState()
  const defaultMaxTokens = aiState.config.maxTokens > 0 ? aiState.config.maxTokens : 16_000
  const reliabilityPolicy = resolveCreativeQualityPolicyV1(aiState.creativeQualityMode)
  for (const node of ordered) {
    if (!authoringNodeRequiresModel(node)) continue
    const singleCall = ['character.relation', 'chapter.quality-review', 'chapter.organize', 'continuity.fact'].includes(node.templateId)
    const count = singleCall ? 1 : node.templateId === 'chapter.quality-revision' ? 2 : Math.min(8, Math.max(1, Math.round(graphControlNumber(
      input.graph,
      node,
      'control.count',
      numberConfig(node, 'candidateCount', 1),
    ))))
    const requestedMaxTokens = graphControlNumber(
      input.graph,
      node,
      'control.max-tokens',
      numberConfig(node, 'maxTokens', defaultMaxTokens),
    )
    const maxTokens = requestedMaxTokens > 0
      ? Math.max(100, Math.round(requestedMaxTokens))
      : 16_000
    const canRepairOnce = reliabilityPolicy.allowAutomaticRepair
      && (node.templateId === 'outline.volume'
        || node.templateId === 'outline.chapter'
        || node.templateId === 'chapter.prose' || storyArcAuthoringNodeV1(node))
    const maxCalls = canRepairOnce ? count * 2 : count
    estimatedAiCalls += count
    estimatedMaxAiCalls += maxCalls
    estimatedMaxOutputTokens += maxCalls * maxTokens
  }
  const orderedNodeIds = ordered.map(node => node.id)
  return {
    version: 1,
    graphHash: authoringExecutionGraphHash(input.graph),
    targetNodeId: input.targetNodeId ?? null,
    orderedNodeIds,
    completedNodeIds: [],
    pendingNodeIds: [...orderedNodeIds],
    estimatedAiCalls,
    estimatedMaxAiCalls,
    estimatedMaxOutputTokens,
    createdAt: Date.now(),
  }
}

export function parseAuthoringExecutionPlan(value: string | null | undefined): AuthoringExecutionPlan | null {
  if (!value?.trim()) return null
  try {
    const parsed = JSON.parse(value) as Partial<AuthoringExecutionPlan>
    if (
      parsed.version !== 1
      || typeof parsed.graphHash !== 'string'
      || !Array.isArray(parsed.orderedNodeIds)
      || !Array.isArray(parsed.completedNodeIds)
      || !Array.isArray(parsed.pendingNodeIds)
    ) return null
    const estimatedAiCalls = Number.isInteger(parsed.estimatedAiCalls) && (parsed.estimatedAiCalls ?? -1) >= 0
      ? parsed.estimatedAiCalls!
      : 0
    const estimatedMaxAiCalls = Number.isInteger(parsed.estimatedMaxAiCalls)
      && (parsed.estimatedMaxAiCalls ?? -1) >= estimatedAiCalls
      ? parsed.estimatedMaxAiCalls!
      : estimatedAiCalls
    const instructionLanguage = parsed.instructionLanguage === undefined ? undefined : parseNodeExecutionInstructionLanguageV1(parsed.instructionLanguage)
    if (instructionLanguage && [parsed.systemTextLanguage, parsed.detailInstructionLanguage, parsed.storyArcInstructionLanguage, parsed.contextLanguage, parsed.proseInstructionLanguage]
      .some(language => language !== undefined && language.locale !== instructionLanguage.locale)) throw new NodeExecutionInstructionErrorV1('errorInvalid')
    const contextLanguage = parsed.contextLanguage === undefined ? undefined : parseNodeContextLanguageV1(parsed.contextLanguage)
    if (contextLanguage && [parsed.systemTextLanguage, parsed.detailInstructionLanguage, parsed.storyArcInstructionLanguage, parsed.proseInstructionLanguage]
      .some(language => language !== undefined && language.locale !== contextLanguage.locale)) throw new NodeContextLanguageErrorV1('errorInvalid')
    return {
      ...(parsed as AuthoringExecutionPlan),
      ...(parsed.detailInstructionLanguage === undefined ? {} : { detailInstructionLanguage: parseDetailInstructionLanguageV1(parsed.detailInstructionLanguage) }),
      ...(parsed.systemTextLanguage === undefined ? {} : { systemTextLanguage: parseNodeSystemTextLanguageV1(parsed.systemTextLanguage) }),
      ...(instructionLanguage ? { instructionLanguage } : {}),
      ...(parsed.storyArcInstructionLanguage === undefined ? {} : { storyArcInstructionLanguage: parseStoryArcInstructionLanguageV1(parsed.storyArcInstructionLanguage) }),
      ...(parsed.proseInstructionLanguage === undefined ? {} : { proseInstructionLanguage: parseProseInstructionLanguageV1(parsed.proseInstructionLanguage) }),
      ...(contextLanguage ? { contextLanguage } : {}),
      estimatedAiCalls,
      estimatedMaxAiCalls,
    }
  } catch {
    return null
  }
}

function parseRunMaps(run: NodeRunRecord): {
  snapshots: AuthoringRunSnapshotMap
  candidates: AuthoringCandidateMap
} {
  try {
    const snapshots = JSON.parse(run.inputSnapshotsJson || '{}') as AuthoringRunSnapshotMap
    const candidates = JSON.parse(run.nodeResultsJson || '{}') as AuthoringCandidateMap
    for (const [nodeId, candidate] of Object.entries(candidates)) {
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
        throw ((sfErrorP07) => new SfProjectCopyError("/source_c864189b6ef4b18f16e6aa62", `节点 ${sfErrorP07} 的候选记录无效。`, {p0: sfErrorP07}))(`${(nodeId)}`)
      }
      if (candidate.canonReceipt !== undefined) assertAuthoringCanonReceipt(candidate.canonReceipt)
      if (candidate.creativeArtifacts !== undefined) {
        if (!Array.isArray(candidate.creativeArtifacts) || candidate.creativeArtifacts.length > 8) {
          throw ((sfErrorP06) => new SfProjectCopyError("/source_9a2e15fd82e655affe67fbcb", `节点 ${sfErrorP06} 的创作产物证据无效。`, {p0: sfErrorP06}))(`${(nodeId)}`)
        }
        candidate.creativeArtifacts = candidate.creativeArtifacts.map(item => parseCreativeArtifactV1(item))
      }
    }
    return { snapshots, candidates }
  } catch {
    throw new SfProjectCopyError("/source_83cc37393e3ddea5342d6d7d", '节点运行记录损坏，不能作为恢复或重跑基线。')
  }
}

export function readAuthoringRunCandidate(run: NodeRunRecord, nodeId: string): AuthoringCandidate | undefined {
  const { candidates } = parseRunMaps(run)
  return Object.prototype.hasOwnProperty.call(candidates, nodeId) ? candidates[nodeId] : undefined
}

/** The shared engine serves released longform as well as other Work owners.
 * Node UI maturity is checked at its own creation/interaction entry. */
async function assertAuthoringWorkProductEntryV1(scope: Awaited<ReturnType<typeof resolveReadScope>>): Promise<void> {
  if (!Number.isInteger(scope.workId)) throw new SfProjectCopyError("/source_abdc404d44e610ad8e72995f", '[product-catalog] 节点执行缺少确定的 Work owner')
  const work = await db.works.get(scope.workId!)
  if (!work || work.id !== scope.workId || work.projectId !== scope.projectId || work.worldId !== scope.worldId) {
    throw new SfProjectCopyError("/source_3b3fdb78184a9ee458983d5d", '[product-catalog] 节点执行的 Work owner 不存在或跨作用域')
  }
  assertCurrentProductEntryV1(productCatalogIdForWorkV1(work))
}

function prepareDraftAuthoringModelCall(config: AIConfig, route: AICallMeta, input: {
  signal?: AbortSignal
  assertResumeSourcesCurrent?: () => Promise<void>
  authorizeFieldDispatch?: (config: AIConfig, variantIndex: number) => Promise<void>
}) {
  const authorize = input.authorizeFieldDispatch
  const resolution = authorize && resolveRequestConfig(config, route)
  return async (index: number, messages: Parameters<typeof chat>[0]) => {
    const meta = { ...route, category: route.category }
    await input.assertResumeSourcesCurrent?.()
    const guard: ChatResult | undefined = authorize || input.assertResumeSourcesCurrent ? { async beforeModelDispatch() {
      await input.assertResumeSourcesCurrent?.()
      if (authorize && resolution) await authorize(resolution.config, index)
    } } : undefined
    if (resolution) return chat(messages, config, meta, input.signal, guard, undefined, resolution)
    return guard ? chat(messages, config, meta, input.signal, guard) : chat(messages, config, meta, input.signal)
  }
}

async function executeNode(input: {
  node: AuthoringNodeInstance
  inputs: AuthoringInputEnvelope[]
  projectId: number
  scope: WorkspaceScope
  worldGroupId: number | null
  signal?: AbortSignal
  nodeRunId: number
  assertResumeSourcesCurrent?: () => Promise<void>
  detailInstructionLanguage?: DetailInstructionLanguageV1
  systemTextLanguage?: NodeSystemTextLanguageV1
  instructionLanguage?: NodeExecutionInstructionLanguageV1
  storyArcInstructionLanguage?: StoryArcInstructionLanguageV1
  proseInstructionLanguage?: ProseInstructionLanguageV1
  contextLanguage?: NodeContextLanguageV1
  authorizeFieldDispatch?: (config: AIConfig, variantIndex: number, target?: AuthoringModelTargetV1) => Promise<void>
  assertMayPersist?: (transaction?: Transaction) => Promise<void>
}): Promise<{
  output: string
  variants?: string[]
  originalModelResponses?: string[]
  sourceKeys?: string[]
  sourceHash?: string
  sourceEvidence?: AuthoringRunSnapshot['sourceEvidence']
  semantic: AuthoringCandidate['semantic']
  domain?: AuthoringCandidateDomain
  creativeArtifacts?: AuthoringCandidate['creativeArtifacts']
}> {
  const locale = input.instructionLanguage?.locale ?? 'zh-CN', t = nodeExecutionTranslatorV1(locale)
  if (input.contextLanguage) {
    const language = parseNodeContextLanguageV1(input.contextLanguage), previous = input.assertResumeSourcesCurrent
    assertCurrentNodeContextLanguageV1(language)
    input = { ...input, contextLanguage: language, assertResumeSourcesCurrent: async () => {
      assertCurrentNodeContextLanguageV1(language); await previous?.(); assertCurrentNodeContextLanguageV1(language)
    } }
  }
  if (input.instructionLanguage) {
    const language = parseNodeExecutionInstructionLanguageV1(input.instructionLanguage), previous = input.assertResumeSourcesCurrent
    assertNodeExecutionInstructionsCurrentV1(language)
    input = { ...input, instructionLanguage: language, assertResumeSourcesCurrent: async () => {
      assertNodeExecutionInstructionsCurrentV1(language)
      await previous?.()
    } }
  }
  await assertAuthoringWorkProductEntryV1(input.scope)
  const template = AUTHORING_NODE_BY_ID.get(input.node.templateId)
  if (!template) throw ((sfErrorP05) => new SfProjectCopyError("/source_962be62450a209e37379b298", `节点模板不存在：${sfErrorP05}`, {p0: sfErrorP05}))(`${(input.node.templateId)}`)
  const { node, inputs } = input
  if (node.binding?.mode === 'live' && node.binding.ref) {
    const binding = await readAuthoringCanonBinding({
      ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}),
      node,
      projectId: input.projectId,
      scope: input.scope,
      worldGroupId: input.worldGroupId,
      contextBudget: authoringCanonReadBudgetV1(node),
    })
    if (binding.missing.length) throw ((sfErrorP04) => new SfProjectCopyError("/source_80264b478793a4670c9ae58e", `绑定来源已不存在：${sfErrorP04}`, {p0: sfErrorP04}))(`${(binding.missing.join('、'))}`)
    return {
      output: binding.content,
      sourceKeys: binding.sourceKeys,
      sourceHash: binding.sourceHash,
      sourceEvidence: binding,
      semantic: node.outputs[0]?.semantic ?? template.outputs[0]?.semantic ?? 'any',
    }
  }
  if (node.templateId === 'control.prompt') return renderAuthoringPromptControl({ ...input, ...(input.instructionLanguage ? { instructionLocale: locale } : {}) })
  if (node.templateId === 'input.manual-text') {
    return { output: stringConfig(node, 'text'), semantic: 'text' }
  }
  if (template.capability === 'read-canon') {
    const configuredSourceKeys = arrayConfig(node, 'sourceKeys')
    const sourceKeys = configuredSourceKeys.length
      ? arrayConfig(node, 'sourceKeys')
      : template.reads?.sourceKeys ?? []
    if (!sourceKeys.length) throw new SfProjectCopyError("/source_6f80730475386844343d1f5f", '项目资料节点尚未选择资料来源。')
    if (sourceKeys.includes('ragSelection') && !arrayConfig(node, 'ragEntryKeys').length) {
      throw new SfProjectCopyError("/source_4b91f3d793e2748b4de528e5", '项目资料节点选择了精确资料，但尚未绑定任何资料字段。')
    }
    const binding = await readAuthoringCanonBinding({
      ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}),
      node,
      projectId: input.projectId,
      scope: input.scope,
      worldGroupId: input.worldGroupId,
      contextBudget: authoringCanonReadBudgetV1(node),
    })
    return {
      output: binding.content,
      sourceKeys,
      sourceHash: binding.sourceHash,
      sourceEvidence: binding,
      semantic: 'world.setting',
    }
  }
  if (template.capability === 'transform') {
    if (node.templateId === 'processor.compose') {
      const templateText = stringConfig(node, 'template')
      return {
        output: templateText.trim()
          ? inputs.reduce((text, item) => text.split(`{{${item.targetPortId}}}`).join(item.content), templateText)
          : composeInputs(inputs, locale),
        semantic: 'text',
      }
    }
    const instruction = stringConfig(node, 'instruction').trim()
    if (!instruction) throw new SfProjectCopyError("/source_b1e44a80841761bb05b38915", '自由创作节点缺少创作指令。')
    const aiConfig = requestedAIConfig(node, inputs)
    const promptTemplate = inputControl(inputs, 'control.prompt')
    const generationCount = Math.min(8, Math.max(1, Math.round(controlNumber(inputs, 'control.count', numberConfig(node, 'candidateCount', 1)))))
    const call = prepareDraftAuthoringModelCall(aiConfig, draftAuthoringModelRouteV1(input.projectId, node, inputs, aiConfig), input)
    const variants: string[] = []
    const originalModelResponses: string[] | undefined = input.authorizeFieldDispatch ? [] : undefined
    for (let index = 0; index < generationCount; index += 1) {
      const result = await call(index, [
        { role: 'system', content: stringConfig(node, 'systemPrompt', t('freeSystem')) },
        { role: 'user', content: (promptTemplate ? t('promptSupplement', { prompt: promptTemplate }) : '')
          + t('freeUser', { instruction, content: composeInputs(inputs, locale) || t('noUpstream') })
          + (generationCount > 1 ? t('candidateOrdinal', { index: index + 1, count: generationCount }) : '') },
      ])
      originalModelResponses?.push(result)
      variants.push(result.trim())
    }
    return { output: variants.join(t('candidateSeparator')), variants, originalModelResponses, semantic: 'candidate' }
  }
  if (template.capability === 'generate-field' || template.capability === 'generate-collection') {
    const actionBinding = authoringDomainActionBindingV1(template)
    const aiState = useAIConfigStore.getState()
    await assertAuthoringWorkProductEntryV1(input.scope)
    if (input.assertResumeSourcesCurrent) await input.assertResumeSourcesCurrent()
    const domain = await executeDomainNode({
      node,
      inputs,
      projectId: input.projectId,
      scope: input.scope,
      worldGroupId: input.worldGroupId,
      aiConfig: requestedAIConfig(node, inputs),
      creativeReliability: {
        qualityMode: aiState.creativeQualityMode,
        budgetProfile: aiState.agentTeamBudgetProfile,
      },
      signal: input.signal,
      nodeRunId: input.nodeRunId,
      assertResumeSourcesCurrent: input.assertResumeSourcesCurrent,
      ...(node.templateId === 'outline.plan' && input.detailInstructionLanguage ? { detailInstructionLanguage: input.detailInstructionLanguage } : {}),
      ...(input.systemTextLanguage ? { systemTextLanguage: input.systemTextLanguage } : {}),
      ...(input.instructionLanguage ? { instructionLanguage: input.instructionLanguage } : {}),
      ...(input.storyArcInstructionLanguage ? { storyArcInstructionLanguage: input.storyArcInstructionLanguage } : {}),
      ...(input.proseInstructionLanguage !== undefined ? { proseInstructionLanguage: input.proseInstructionLanguage } : {}),
      ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}),
      authorizeFieldDispatch: input.authorizeFieldDispatch,
      assertMayPersist: input.assertMayPersist,
    })
    if (domain) return domain
    if (actionBinding?.mode === 'formal-domain-action') {
      throw ((sfErrorP03) => new SfProjectCopyError("/source_172d4b00c3e580d6ef8ba596", `节点 ${sfErrorP03} 已登记正式领域动作，但执行器没有返回领域候选；已阻止回退到通用生成。`, {p0: sfErrorP03}))(authoringTemplateLabelCopyV1(template.id))
    }
    const sourceKeys = template.reads?.sourceKeys ?? []
    const presentation = input.instructionLanguage ? authoringTemplatePresentation(locale, template.id) : template
    const upstream = composeInputs(inputs.filter(item => item.state !== 'control'), locale)
    const binding = !upstream && sourceKeys.length
      ? await readAuthoringCanonBinding({
          ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}),
          node,
          projectId: input.projectId,
          scope: input.scope,
          worldGroupId: input.worldGroupId,
          contextBudget: numberConfig(node, 'contextBudget', 16_000),
        })
      : null
    const assembled = upstream || binding?.content || ''
    const controlNotes = inputs
      .filter(item => item.state === 'control')
      .map(item => `${item.semantic}=${item.content}`)
      .join('\n')
    const aiConfig = requestedAIConfig(node, inputs)
    const promptTemplate = inputControl(inputs, 'control.prompt')
    const generationCount = Math.min(8, Math.max(1, Math.round(controlNumber(inputs, 'control.count', numberConfig(node, 'candidateCount', 1)))))
    const call = prepareDraftAuthoringModelCall(aiConfig, draftAuthoringModelRouteV1(input.projectId, node, inputs, aiConfig), input)
    const variants: string[] = []
    const originalModelResponses: string[] | undefined = input.authorizeFieldDispatch ? [] : undefined
    for (let index = 0; index < generationCount; index += 1) {
      await assertAuthoringWorkProductEntryV1(input.scope)
      const result = await call(index, [
        {
          role: 'system',
          content: t('genericSystem', { label: presentation.label }),
        },
        {
          role: 'user',
          content: (promptTemplate ? t('promptSupplement', { prompt: promptTemplate }) : '')
            + t('genericUser', { description: presentation.description, parameters: controlNotes || t('defaultParameters'), content: assembled || t('noMaterial') })
            + (generationCount > 1 ? t('candidateOrdinal', { index: index + 1, count: generationCount }) : ''),
        },
      ])
      originalModelResponses?.push(result)
      variants.push(result.trim())
    }
    return {
      output: variants.join(t('candidateSeparator')),
      variants,
      originalModelResponses,
      sourceKeys,
      sourceHash: binding?.sourceHash,
      sourceEvidence: binding ?? undefined,
      semantic: template.outputs[0]?.semantic ?? 'candidate',
    }
  }
  if (template.capability === 'validate') {
    const output = composeInputs(inputs, locale)
    const required = stringConfig(node, 'requiredTerms').split(/[\n,，]/).map(item => item.trim()).filter(Boolean)
    const forbidden = stringConfig(node, 'forbiddenTerms').split(/[\n,，]/).map(item => item.trim()).filter(Boolean)
    const issues = [
      ...(!output.trim() ? [t('validationEmpty')] : []),
      ...required.filter(term => !output.includes(term)).map(term => t('validationRequired', { term })),
      ...forbidden.filter(term => output.includes(term)).map(term => t('validationForbidden', { term })),
    ]
    if (issues.length) throw new Error(issues.join(t('issueSeparator')))
    return { output, semantic: 'candidate' }
  }
  if (template.capability === 'adopt') {
    return { output: composeInputs(inputs, locale), semantic: inputs[0]?.semantic ?? 'candidate' }
  }
  if (template.class === 'control') {
    return { output: String(node.config.value ?? node.config.presetId ?? ''), semantic: template.outputs[0]?.semantic ?? 'control.count' }
  }
  return { output: composeInputs(inputs, locale), semantic: template.outputs[0]?.semantic ?? 'any' }
}

export interface NodeCandidateWriteAuthority {
  assertCurrent: (transaction?: Transaction) => Promise<void>
  record: (run: NodeRunRecord, transaction: Transaction) => Promise<void>
}

/** Explicit author confirmation boundary for generated node candidates. */
export async function adoptAuthoringCandidate(input: {
  flow: NodeFlow
  nodeId: string
  output: string
  runId?: number
  scope?: WorkspaceScope
  authority?: NodeCandidateWriteAuthority
}): Promise<AdoptResult & { recovered?: boolean }> {
  if (input.flow.id == null) throw new SfProjectCopyError("/source_b42997ce522902c84e910286", '请先保存节点图。')
  return withAuthoringExecutionOwner(input.flow.id, () => adoptIdleAuthoringCandidate(input))
}

async function adoptIdleAuthoringCandidate(input: Parameters<typeof adoptAuthoringCandidate>[0]) {
  if (input.flow.id == null) throw new SfProjectCopyError("/source_b42997ce522902c84e910286", '请先保存节点图。')
  const scope = await resolveReadScope({ projectId: input.flow.projectId, scope: input.scope })
  const storedFlow = await db.nodeFlows.get(input.flow.id)
  if (!storedFlow || !await assertRecordInScope(scope, 'nodeFlows', storedFlow, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_3fef58c699a20ddea6f68d72", '节点图不存在或不属于当前作品。')
  }
  const graph = parseAuthoringGraph(input.flow.graphJson)
  const node = graph.nodes.find(item => item.id === input.nodeId)
  if (!node) throw new SfProjectCopyError("/source_002f1e1f963a297b934d387a", '候选节点不存在。')
  if (node.binding?.mode === 'live') throw new SfProjectCopyError("/source_0b4c8b2229df4ac82ad29fdf", '实时 Canon 绑定节点只读，不能重复采纳；请采纳它的下游候选节点。')
  const template = AUTHORING_NODE_BY_ID.get(node.templateId)
  const actionBinding = template ? authoringDomainActionBindingV1(template) : null
  if (input.authority && !fieldProducerNodeV1(node)) throw new SfProjectCopyError('/source_3ae5dbde21dcb790bd713270', '所选授权需要正式字段节点。')
  const latestRuns = (await readOwnedRows<NodeRunRecord>(scope, 'nodeRuns', { owner: 'work' }))
    .filter(run => run.flowId === input.flow.id && (input.runId == null || run.id === input.runId))
  latestRuns.sort((left, right) => right.startedAt - left.startedAt)
  if (fieldProducerNodeV1(node)) {
    const run = latestRuns.find(value => parseRunMaps(value).candidates[node.id])
    const candidate = run ? parseRunMaps(run).candidates[node.id] : undefined
    if (run?.id == null || !candidate?.signature || candidate.output !== input.output) {
      throw new SfProjectCopyError("/source_3129589a4c487e97e217ca17", '缺少原封存候选的签名或最新作者稿；保留原文只读核对，不能重新签名后采纳。')
    }
    const choice: NodeFieldAdoptionInputV1 = { scope, flow: input.flow, runId: run.id,
      nodeId: node.id, selectedVariantIndex: candidate.selectedVariantIndex ?? 0, draft: input.output,
      assertCommitAuthority: input.authority?.assertCurrent }
    const existing = await readNodeFieldAdoptionProofV1(choice)
    if (existing.state !== 'committed') await assertAuthoringWorkProductEntryV1(scope)
    if (existing.state === 'unconfirmed') await confirmNodeFieldAdoptionIntentV1(choice)
    if (existing.state !== 'committed') await assertAuthoringWorkProductEntryV1(scope)
    const business = await commitNodeFieldBusinessV1(choice)
    const terminal = await prepareNodeFieldAdoptionCompletionV1(choice)
    const terminalTables = input.authority ? [...terminal.tables, db.snapshots] : terminal.tables
    await withAgentRunMutationLockV1(terminal.runId, () => db.transaction('rw', terminalTables, async transaction => {
      await input.authority?.assertCurrent(transaction)
      await Dexie.Promise.resolve(terminal.commitInTransaction())
      const current = await db.nodeRuns.get(run.id!)
      const saved = current ? parseRunMaps(current).candidates[node.id] : undefined
      if (saved?.status === 'adopted') {
        if (saved.output !== input.output || canonicalStringify(saved.canonReceipt) !== canonicalStringify(terminal.canonReceipt)) {
          throw new SfProjectCopyError("/source_a847faab865b8604c04b4110", '已采纳的节点投影与原正式回执不同，未覆盖作者内容。')
        }
        return
      }
      const updated = await Dexie.Promise.resolve(recordAdoptedAuthoringCandidate({ flow: input.flow, scope,
        runId: run.id!, nodeId: node.id, output: input.output, canonReceipt: terminal.canonReceipt }))
      if (input.authority) await Dexie.Promise.resolve(input.authority.record(updated, transaction))
    }))
    return { ...(business.result ?? { written: [], unknown: [], typeErrors: [], fkErrors: [], skipped: [] }),
      recovered: !business.writtenNow }
  }
  await assertAuthoringWorkProductEntryV1(scope)
  let expectedSignature: AuthoringRunSignature | undefined
  let latestDomain: AuthoringCandidate['domain']
  let selectedRunId: number | undefined
  for (const run of latestRuns) {
    const { candidates } = parseRunMaps(run)
    const candidate = candidates[input.nodeId]
    if (!candidate?.signature) continue
    if (candidate.status === 'adopted' || candidate.status === 'rejected') throw new SfProjectCopyError("/source_d9dd79bbca99911b34bd4428", '该候选已处理，请重新生成后再采纳。')
    const originalGraph = parseAuthoringGraph(run.graphSnapshotJson ?? input.flow.graphJson)
    const originalNode = originalGraph.nodes.find(item => item.id === node.id)
    if (!originalNode || authoringExecutionGraphHash(authoringExecutionSubgraph(originalGraph, node.id)) !== authoringExecutionGraphHash(authoringExecutionSubgraph(graph, node.id))) {
      throw new SfProjectCopyError("/source_bd14d317edeaac07204cc70b", '节点参数或写入目标已变化；请重新运行后再采纳。')
    }
    expectedSignature = candidate.signature
    latestDomain = candidate.domain
    if (latestDomain?.kind === 'prose') {
      const plan = parseAuthoringExecutionPlan(run.executionPlanJson)
      if (!plan) throw new ProseInstructionErrorV1('errorInvalid')
      const language = latestDomain.snapshot.instructionLanguage === undefined ? undefined : parseProseInstructionLanguageV1(latestDomain.snapshot.instructionLanguage)
      if (JSON.stringify(language) !== JSON.stringify(plan.proseInstructionLanguage)) throw new ProseInstructionErrorV1('errorInvalid')
    }
    selectedRunId = run.id
    break
  }
  if (expectedSignature?.targetHash && expectedSignature.executorVersion === 'FLOW-3B.2') {
    const currentTarget = await readAuthoringTargetFingerprint({
      node,
      projectId: input.flow.projectId,
      scope,
      worldGroupId: input.flow.worldGroupId ?? null,
    })
    if (currentTarget && !currentTarget.ambiguous && currentTarget.hash !== expectedSignature.targetHash) {
      throw new SfProjectCopyError("/source_4d7a05645ae731d6d9164482", '目标内容已在分步骤模式或其它入口中更新；请重新运行节点后再采纳，避免覆盖新内容。')
    }
  }
  if (selectedRunId == null) throw new SfProjectCopyError("/source_a9e94efdd2fd8e35bead1b64", '没有当前作用域的正式节点候选，不能采纳。')
  const target = template?.writes?.target
  const beforeIds = new Set(target ? (await readAuthoringReceiptRows(scope, target))
    .flatMap(row => typeof row.id === 'number' ? [row.id] : []) : [])
  const confirm = async (result: AdoptResult): Promise<AdoptResult> => {
    if (!result.written.length || result.unknown.length || result.typeErrors.length
      || result.fkErrors.length || result.skipped.length) return result
    const canonReceipt = target ? await captureAuthoringCanonReceipt({
      scope, target, beforeIds, result, output: input.output, graph, nodeId: node.id,
    }) : undefined
    await recordAdoptedAuthoringCandidate({
      flow: input.flow, runId: selectedRunId!, nodeId: node.id, output: input.output, canonReceipt,
    })
    return result
  }
  if (latestDomain) {
    await assertAuthoringWorkProductEntryV1(scope)
    const adopted = await adoptDomainCandidate({
      node,
      domain: latestDomain,
      output: input.output,
      projectId: input.flow.projectId,
      scope,
      worldGroupId: input.flow.worldGroupId ?? null,
    })
    if (adopted) return confirm(adopted)
  }
  if (actionBinding?.mode === 'formal-domain-action') {
    throw new SfProjectCopyError("/source_14e48270ba7d76c5bbf92890", '该正式节点缺少分步骤领域候选证据；请用当前版本重新运行节点后再采纳。')
  }
  if (actionBinding?.mode === 'experimental-draft') {
    throw new SfProjectCopyError("/source_9f6d7dd22dc51846aefe6307", '实验性自由节点只生成候选草稿，不能直接写入 Canon；请接入已登记的正式领域节点后再采纳。')
  }
  if (!template?.writes) throw new SfProjectCopyError("/source_7019f96d5717398a925db831", '该节点没有登记可采纳的写回契约。')
  const write = template.writes
  if (write.fields?.length === 1 && (write.mode === 'replace' || write.mode === 'merge-diffs')) {
    const recordId = await resolveAuthoringBoundRecordId({
      node,
      projectId: input.flow.projectId,
      scope,
      worldGroupId: input.flow.worldGroupId ?? null,
      target: write.target,
    })
    if (write.target === 'characters' && recordId == null) {
      throw new SfProjectCopyError("/source_ef18720cea83d898c575b379", '角色维度节点需要先绑定一个目标角色，避免把内容写入错误角色。')
    }
    await assertAuthoringWorkProductEntryV1(scope)
    return confirm(await adopt({
      projectId: input.flow.projectId,
      scope,
      worldGroupId: input.flow.worldGroupId ?? null,
      target: write.target,
      ...(recordId == null ? {} : { recordId }),
      mode: 'replace',
      data: { [write.fields[0]]: input.output },
    }))
  }
  let data: Record<string, unknown>[]
  try {
    const parsedOutput = JSON.parse(input.output) as unknown
    data = Array.isArray(parsedOutput)
      ? parsedOutput.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item))
      : [parsedOutput as Record<string, unknown>]
  } catch {
    throw new SfProjectCopyError("/source_164cf09931323c0ba9252a30", '集合节点的候选必须是合法 JSON；请先编辑为 JSON 后再采纳。')
  }
  if (!data.length) throw new SfProjectCopyError("/source_419c31a60166c417d46d0dcb", '候选没有可采纳的记录。')
  await assertAuthoringWorkProductEntryV1(scope)
  return confirm(await adopt({
    projectId: input.flow.projectId,
    scope,
    worldGroupId: input.flow.worldGroupId ?? null,
    target: write.target,
    mode: write.mode === 'replace' ? 'add-many' : write.mode,
    data,
  }))
}

export interface AuthoringFieldAdoptionViewV1 {
  locked: true
  completed: boolean
  canContinue: boolean
  message: string
  /** Transient display identity; never persisted in run or adoption evidence. */
  presentation: 'adoptionVerifying' | 'adoptionUnverified' | 'adoptionCompleted' | 'adoptionRecorded' | 'adoptionConfirmed'
  diagnostic?: unknown
}

/** A view of the existing native ledger; it never confirms, adopts or resends. */
export async function readAuthoringFieldAdoptionViewsV1(input: {
  flow: NodeFlow; runId: number; scope?: WorkspaceScope
}): Promise<Record<string, AuthoringFieldAdoptionViewV1>> {
  const scope = await resolveReadScope({ projectId: input.flow.projectId, scope: input.scope })
  const run = await db.nodeRuns.get(input.runId)
  if (!run || run.flowId !== input.flow.id || !await assertRecordInScope(scope, 'nodeRuns', run, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_71eb0e4fd932fe91e858de62", '原节点运行或作品已变化。')
  }
  const { snapshots, candidates } = parseRunMaps(run)
  const result: Record<string, AuthoringFieldAdoptionViewV1> = {}
  for (const node of parseAuthoringGraph(run.graphSnapshotJson).nodes.filter(fieldProducerNodeV1)) {
    const candidate = candidates[node.id], snapshot = snapshots[node.id]
    if (!candidate?.signature || !snapshot) continue
    const read = await readNodeFieldProducerPrefixV1({ scope, nodeRun: run, node,
      requestedCount: readNodeFieldCandidateCountV1(node, snapshot.inputs) }, { includeDecided: true })
    if (!read.producerSnapshots.some(value => value.events.some(event => event.type === 'adoption.started'
      && event.payload.stepId === 'node-field:generate'))) continue
    try {
      const choice = { scope, flow: input.flow, runId: input.runId, nodeId: node.id,
        selectedVariantIndex: candidate.selectedVariantIndex ?? 0, draft: candidate.output }
      const proof = await readNodeFieldAdoptionProofV1(choice)
      let completed = false
      if (proof.state === 'committed' && proof.snapshot.projection.state === 'completed') {
        completed = (await prepareNodeFieldAdoptionCompletionV1(choice)).completed
      }
      result[node.id] = { locked: true, completed, canContinue: true,
        presentation: completed ? 'adoptionCompleted' : proof.state === 'committed' ? 'adoptionRecorded' : 'adoptionConfirmed',
        message: completed ? getProjectCopy().text('/source_f92d7f04032991988d609b1c')
          : proof.state === 'committed' ? getProjectCopy().text('/source_59e1086a1d646044718935e6')
          : getProjectCopy().text('/source_6da4e72d7375e65754b365ff') }
    } catch (cause) {
      result[node.id] = { locked: true, completed: false, canContinue: false,
        presentation: 'adoptionUnverified', diagnostic: cause,
        message: getProjectCopy().text('/source_e7bdfc54e3be3f07d04940dc', { p0: `${(cause instanceof Error ? cause.message : String(cause))}` }) }
    }
  }
  return result
}

async function persistAuthoringRun(
  runId: number,
  status: NodeRunRecord['status'],
  snapshots: AuthoringRunSnapshotMap,
  candidates: AuthoringCandidateMap,
  plan: AuthoringExecutionPlan,
  completedAt?: number | null,
  options?: { stopReceipt?: NodeRunStopReceiptV1; transaction?: Transaction },
) {
  const patch = {
    status,
    inputSnapshotsJson: JSON.stringify(snapshots),
    nodeResultsJson: JSON.stringify(candidates),
    executionPlanJson: JSON.stringify(plan),
    updatedAt: Date.now(),
    completedAt,
  }
  const stopReceipt = options?.stopReceipt
  if (!stopReceipt) {
    const runs = options?.transaction ? options.transaction.table<NodeRunRecord, number>(db.nodeRuns.name) : db.nodeRuns
    await runs.update(runId, patch)
    return
  }
  await db.transaction('rw', db.nodeRuns, async () => {
    const run = await db.nodeRuns.get(runId)
    if (!run || run.status !== 'running') throw new SfProjectCopyError('/source_ddd636d9cb9ca8b90d8700ce', '原节点运行已停止或变化；未覆盖结果。')
    if (await db.nodeRuns.update(runId, { ...patch, stopReceipts: appendAuthoringRunStopReceipt(run, stopReceipt) }) !== 1) {
      throw new SfProjectCopyError('/source_13fc389ee40d6a7e4ecd36f6', '未能保存原节点运行的停止回执。')
    }
  })
}

// Freeze only the two field producers' existing NodeRun input JSON before
// generation. This native CAS covers the row/graph write, not a network call.
async function persistFieldNodeInputSnapshot(input: {
  scope: WorkspaceScope; flowId: number; runId: number; node: AuthoringNodeInstance; snapshots: AuthoringRunSnapshotMap
}) {
  const fixed = { scope: { ...input.scope }, flowId: input.flowId, runId: input.runId,
    node: structuredClone(input.node), nextJson: JSON.stringify(input.snapshots) }
  const expected = await db.nodeRuns.get(fixed.runId)
  await db.transaction('rw', scopeTransactionTables(db.nodeRuns, db.nodeFlows), async () => {
    const current = await db.nodeRuns.get(fixed.runId)
    const flow = await db.nodeFlows.get(fixed.flowId)
    if (!expected || !current || !flow || current.flowId !== fixed.flowId || current.status !== 'running'
      || canonicalStringify(current) !== canonicalStringify(expected)
      || !await assertRecordInScope(fixed.scope, 'nodeRuns', current, { owner: 'work' })
      || !await assertRecordInScope(fixed.scope, 'nodeFlows', flow, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_aaa26274a4a424cd10e74bf2", '节点输入快照的原作品、运行或当前状态已变化，未开始生成。')
    }
    const original = parseAuthoringGraph(current.graphSnapshotJson)
    const live = parseAuthoringGraph(flow.graphJson)
    const originalNode = original.nodes.find(node => node.id === fixed.node.id)
    const captured = { ...original, nodes: original.nodes.map(node => node.id === fixed.node.id ? fixed.node : node) }
    if (!originalNode || canonicalStringify(executionInput(original, fixed.node.id))
        !== canonicalStringify(executionInput(captured, fixed.node.id))
      || authoringExecutionGraphHash(authoringExecutionSubgraph(original, fixed.node.id))
        !== authoringExecutionGraphHash(authoringExecutionSubgraph(live, fixed.node.id))) {
      throw new SfProjectCopyError("/source_313bfd1f6e6e4058f5e0a6b0", '节点输入快照的原图或当前执行图已变化，未开始生成。')
    }
    await db.nodeRuns.update(fixed.runId, { inputSnapshotsJson: fixed.nextJson, updatedAt: Date.now() })
  })
}

// A flow has one executing owner across tabs. Recovery may only claim an idle flow.
const activeAuthoringFlows = new Set<number>()

export class AuthoringFlowBusyError extends ProjectCopyDiagnosticError {
  constructor() { super(new ProjectCopyText('/source_a156b16106e052db0953aabb', '节点图正在其他页面运行或恢复，请先在原页面停止，避免重复生成。')) }
}

export async function withAuthoringExecutionOwner<T>(flowId: number, operation: () => Promise<T>, recovery = false): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request(`storyforge:authoring-flow:${flowId}`, { ifAvailable: true }, lock => {
      if (!lock) throw new AuthoringFlowBusyError()
      return operation()
    })
  }
  if (activeAuthoringFlows.has(flowId)) throw new AuthoringFlowBusyError()
  if (recovery && typeof window !== 'undefined') throw new SfProjectCopyError("/source_387682ee84207ce39b8f6f1d", '当前浏览器无法确认其他页面是否仍在运行；请保留记录并在支持安全恢复的浏览器重试。')
  activeAuthoringFlows.add(flowId)
  try { return await operation() } finally { activeAuthoringFlows.delete(flowId) }
}

type FieldPrefixReadV1 = Awaited<ReturnType<typeof readNodeFieldProducerPrefixV1>>

export interface AuthoringRunRecoveryAuthority {
  tables: readonly Table[]
  assertReviewed(flow: NodeFlow, run: NodeRunRecord): Promise<void>
  assertWritable(transaction: Transaction): Promise<void>
  record(run: NodeRunRecord, transaction: Transaction): Promise<void>
}

export function fieldProducerNodeV1(node: AuthoringNodeInstance): boolean {
  const template = AUTHORING_NODE_BY_ID.get(node.templateId)
  const action = template ? authoringDomainActionBindingV1(template) : null
  return !node.disabled && node.binding?.mode !== 'live' && action?.mode === 'formal-domain-action'
    && (action.actionId === 'worldview-field-copilot' || action.actionId === 'story-core-field-copilot')
}

export function supportsAuthoringModelApprovalV1(node: AuthoringNodeInstance): boolean {
  return fieldProducerNodeV1(node) || node.templateId === 'character.relation'
    || node.templateId === 'chapter.quality-review' || node.templateId === 'chapter.quality-revision' || node.templateId === 'processor.free-generation'
    || characterSupplementAuthoringNodeV1(node) || characterProfileAuthoringNodeV1(node) || storyArcAuthoringNodeV1(node)
    || outlineAuthoringNodeV1(node) || proseAuthoringNodeV1(node) || detailAuthoringNodeV1(node) || factAuthoringNodeV1(node)
    || organizationAuthoringNodeV1(node) || experimentalAuthoringNodeV1(node)
}

export function outlineAuthoringNodeV1(node: AuthoringNodeInstance): boolean {
  return !node.disabled && node.binding?.mode !== 'live' && (node.templateId === 'outline.volume' || node.templateId === 'outline.chapter')
}

export function proseAuthoringNodeV1(node: AuthoringNodeInstance): boolean {
  return !node.disabled && node.binding?.mode !== 'live' && node.templateId === 'chapter.prose'
}

export function detailAuthoringNodeV1(node: AuthoringNodeInstance): boolean {
  return !node.disabled && node.binding?.mode !== 'live' && node.templateId === 'outline.plan'
}

export function factAuthoringNodeV1(node: AuthoringNodeInstance): boolean {
  return !node.disabled && node.binding?.mode !== 'live' && node.templateId === 'continuity.fact'
}

export function organizationAuthoringNodeV1(node: AuthoringNodeInstance): boolean {
  return !node.disabled && node.binding?.mode !== 'live' && node.templateId === 'chapter.organize'
}

export function storyArcAuthoringNodeV1(node: AuthoringNodeInstance): boolean {
  return !node.disabled && node.binding?.mode !== 'live' && (node.templateId === 'story.arc' || node.templateId === 'continuity.storyline')
}

export function characterProfileAuthoringNodeV1(node: AuthoringNodeInstance): boolean {
  return !node.disabled && node.binding?.mode !== 'live' && node.templateId === 'character.profile'
}

export function characterSupplementAuthoringNodeV1(node: AuthoringNodeInstance): boolean {
  const template = AUTHORING_NODE_BY_ID.get(node.templateId)
  return !node.disabled && node.binding?.mode !== 'live' && Boolean(template && authoringDomainActionBindingV1(template)?.actionId === 'character-supplement-copilot')
}

export function experimentalAuthoringNodeV1(node: AuthoringNodeInstance): boolean {
  const template = AUTHORING_NODE_BY_ID.get(node.templateId)
  return !node.disabled && node.binding?.mode !== 'live' && Boolean(template && authoringDomainActionBindingV1(template)?.mode === 'experimental-draft')
}

export function draftAuthoringModelRouteV1(projectId: number, node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[], aiConfig: AIConfig): AICallMeta {
  const category = node.templateId === 'processor.free-generation' ? 'node.creation' : AUTHORING_NODE_BY_ID.get(node.templateId)?.promptModuleKey ?? 'node.creation'
  return { category, projectId, contextOverflowPolicy: 'reject', configOverrides: {
    temperature: controlNumber(inputs, 'control.temperature', numberConfig(node, 'temperature', aiConfig.temperature)),
    maxTokens: controlNumber(inputs, 'control.max-tokens', numberConfig(node, 'maxTokens', aiConfig.maxTokens)),
  } }
}

function retainFieldPrefixV1(input: {
  node: AuthoringNodeInstance
  previous: AuthoringCandidate | undefined
  read: FieldPrefixReadV1
  error?: unknown
}): AuthoringCandidate {
  const prefix = input.read.prefix
  if (!prefix) throw new SfProjectCopyError("/source_29ad2bb18558ef5dad4cb603", '没有已核验的字段候选前缀。')
  const previous = input.previous
  if (previous?.status === 'adopted' || previous?.status === 'rejected') return previous
  if (previous?.variants?.some((value, index) => prefix.variants[index] !== value)
    || previous?.creativeArtifacts?.some((value, index) => !prefix.creativeArtifacts[index]
      || canonicalStringify(prefix.creativeArtifacts[index]) !== canonicalStringify(value))
    || (previous?.domain && canonicalStringify(previous.domain) !== canonicalStringify(prefix.domain))) {
    throw new SfProjectCopyError("/source_3bcb20916515183c9f50147c", '已有候选与原封存前缀不一致；保留原结果，未覆盖作者内容。')
  }
  if (previous?.selectedVariantIndex != null && (!Number.isInteger(previous.selectedVariantIndex)
    || previous.selectedVariantIndex < 0 || previous.selectedVariantIndex >= prefix.variants.length)) {
    throw new SfProjectCopyError("/source_a12c7a3d0aa6ffe4c665b6af", '已有作者选择无法与原封存前缀对应。')
  }
  const errors = [...(previous?.errors ?? [])]
  if (input.error != null) errors.push(input.error instanceof Error ? input.error.message : String(input.error))
  errors.push(getProjectCopy().text('/source_2e2207ddab1c402a1712a457'))
  return {
    ...previous,
    nodeId: input.node.id,
    status: 'blocked',
    output: previous?.authorEditedAfterArtifact || previous?.selectedVariantIndex != null
      ? previous.output : prefix.variants[0],
    variants: [...prefix.variants],
    creativeArtifacts: [...prefix.creativeArtifacts],
    selectedVariantIndex: previous?.selectedVariantIndex ?? 0,
    domain: prefix.domain,
    semantic: input.node.outputs[0]?.semantic ?? 'any',
    errors: Array.from(new Set(errors)),
    createdAt: previous?.createdAt ?? prefix.createdAt,
    // Existing author flags/signature remain above. A missing old signature
    // is deliberately not minted from today's Canon or target fingerprint.
  }
}

function restoreFieldSourceV1(snapshot: AuthoringRunSnapshot, read: FieldPrefixReadV1) {
  const source = read.prefix?.sourceBinding
  if (!source) return
  if (snapshot.sourceHash != null && snapshot.sourceHash !== source.sourceHash) {
    throw new SfProjectCopyError("/source_d9a10461fe270d16c90f75a0", '原输入快照与封存候选的来源不一致；未用当前资料替换旧依据。')
  }
  snapshot.sourceHash = source.sourceHash
  snapshot.sourceKeys = [...source.sourceKeys]
  snapshot.sourceEvidence = structuredClone(source)
}

async function recordAuthoringRunRecovery(authority: AuthoringRunRecoveryAuthority, expected: NodeRunRecord, transaction: Transaction) {
  const saved = await db.nodeRuns.get(expected.id!)
  if (!saved || canonicalStringify(saved) !== canonicalStringify(expected)) throw new SfProjectCopyError('/source_7fd31145d090b8a5aa4d277c', '未能精确回读原节点运行的恢复结果。')
  await authority.record(saved, transaction)
}

async function publishFieldRecoveryV1(input: {
  scope: WorkspaceScope
  expected: NodeRunRecord
  flow: NodeFlow
  next: NodeRunRecord
  reads: FieldPrefixReadV1[]
  authority?: AuthoringRunRecoveryAuthority
}) {
  await db.transaction('rw', scopeTransactionTables(db.nodeRuns, db.nodeFlows, db.agentRuns,
    db.agentRunEvents, db.agentRunArtifacts, db.agentRunCheckpoints, ...(input.authority?.tables ?? [])), async transaction => {
    await input.authority?.assertWritable(transaction)
    const current = await db.nodeRuns.get(input.expected.id!), flow = await db.nodeFlows.get(input.flow.id!)
    if (!current || !flow || canonicalStringify(current) !== canonicalStringify(input.expected)
      || canonicalStringify(flow) !== canonicalStringify(input.flow)
      || !await assertRecordInScope(input.scope, 'nodeRuns', current, { owner: 'work' })
      || !await assertRecordInScope(input.scope, 'nodeFlows', flow, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_a76960a87e25c3cc33adb3ba", '恢复期间原作品、节点图或作者结果已变化；未覆盖新内容。')
    }
    for (const read of input.reads) await read.assertCurrent()
    if (input.next !== input.expected) await db.nodeRuns.put(input.next)
    if (input.authority) await recordAuthoringRunRecovery(input.authority, input.next, transaction)
  })
}

function authoringResumeTables(hasSourceProof: boolean) {
  // Registered readers may use any workspace-owned table. Legacy Prompt
  // references also read the existing global template table. Declare this
  // conservative read set only when a saved prefix actually needs proof.
  const sourceTables = hasSourceProof ? [...projectScopedTables().map(spec => spec.table), db.promptTemplates] : []
  return scopeTransactionTables(db.nodeRuns, db.nodeFlows, db.agentRuns, ...sourceTables)
}

async function readOwnedAuthoringResumeV1(input: {
  scope: WorkspaceScope; flowId: number; worldGroupId: number | null; runId: number; graphHash: string
}) {
  const current = await db.nodeRuns.get(input.runId), flow = await db.nodeFlows.get(input.flowId)
  if (!current || !flow || current.flowId !== input.flowId
    || !await assertRecordInScope(input.scope, 'nodeRuns', current, { owner: 'work' })
    || !await assertRecordInScope(input.scope, 'nodeFlows', flow, { owner: 'work' })
    || (flow.worldGroupId ?? null) !== input.worldGroupId
    || !executionGraphMatches(input.graphHash, parseAuthoringGraph(flow.graphJson))) {
    throw new SfProjectCopyError("/source_646225f8b8770c2d1fde0ee5", '原断点、节点图或作品已变化；未继续生产。')
  }
  return { current, flow }
}

// Claim the exact saved checkpoint and graph for every resume. Formal field
// producers also retain their pending-request admission check in this write.
async function beginAuthoringResumeV1(input: {
  scope: WorkspaceScope; flowId: number; worldGroupId: number | null; expected: NodeRunRecord;
  ordered: AuthoringNodeInstance[]; plan: AuthoringExecutionPlan; now: number
  verifyReusedSources?: (flow: NodeFlow) => Promise<void>
  authority?: AuthoringRunResumeAuthority
}): Promise<void> {
  const pendingFields = new Set(input.ordered.filter(fieldProducerNodeV1).map(node => node.id))
  const tables = [...new Set([...authoringResumeTables(Boolean(input.verifyReusedSources)), ...(input.authority?.tables ?? [])])]
  await db.transaction('rw', tables, async transaction => {
    const { current, flow } = await readOwnedAuthoringResumeV1({ ...input, runId: input.expected.id!, graphHash: input.plan.graphHash })
    if (canonicalStringify(current) !== canonicalStringify(input.expected)) {
      throw new SfProjectCopyError("/source_646225f8b8770c2d1fde0ee5", '原断点、节点图或作品已变化；未继续生产。')
    }
    await input.authority?.assertCurrent(flow, current, transaction)
    if (pendingFields.size) {
      const known = new Set(parseAuthoringGraph(current.graphSnapshotJson ?? flow.graphJson).nodes.map(node => node.id))
      const rows = await db.agentRuns.where('workId').equals(input.scope.workId)
        .filter(row => row.nodeRunId === current.id).toArray()
      if (rows.some(row => !row.nodeProducerNodeId || !known.has(row.nodeProducerNodeId)
        || pendingFields.has(row.nodeProducerNodeId))) {
        throw new SfProjectCopyError("/source_9bff16f4df47f4ab3cf160e9", '原断点已有候选或未确认请求；请先恢复并核对保存的结果，不能再次发送原请求。')
      }
    }
    // The source witness and resume claim share this native transaction. Only
    // local read/hash work belongs here; provider execution starts after it.
    // Registered assembly keeps only its own WebCrypto awaits alive; wrapping
    // the database reads in waitFor would block them behind this transaction.
    if (input.verifyReusedSources) await input.verifyReusedSources(flow)
    const change = { status: 'running' as const, updatedAt: input.now, completedAt: null, executionPlanJson: JSON.stringify(input.plan) }
    if (await db.nodeRuns.update(current.id!, change) !== 1) throw new SfProjectCopyError('/source_f69219688e56ea6b4e247ace', '未能保存原节点运行的续跑状态。')
    if (input.authority) {
      const saved = await db.nodeRuns.get(current.id!)
      if (!saved || canonicalStringify(saved) !== canonicalStringify({ ...current, ...change })) throw new SfProjectCopyError('/source_9bc3c8e2390aee5193066182', '未能精确回读原节点运行的续跑状态。')
      await input.authority.recordClaimed(saved, transaction)
    }
  })
}

async function recoverFieldPrefixesV1(input: { scope: WorkspaceScope; flow: NodeFlow; expected: NodeRunRecord; authority?: AuthoringRunRecoveryAuthority }, lockedNodes: ReadonlySet<string> = new Set()) {
  const { expected } = input
  if (expected.status !== 'running' && expected.status !== 'failed' && expected.status !== 'paused') {
    if (input.authority) await publishFieldRecoveryV1({ ...input, next: expected, reads: [] })
    return expected
  }
  const plan = parseAuthoringExecutionPlan(expected.executionPlanJson)
  if (!plan) throw new SfProjectCopyError("/source_b6555aa3c708f36767d1374e", '运行计划损坏，请保留记录并开始新的运行。')
  const { snapshots, candidates } = parseRunMaps(expected)
  const original = parseAuthoringGraph(expected.graphSnapshotJson ?? input.flow.graphJson)
  const reads: FieldPrefixReadV1[] = []
  for (const node of original.nodes.filter(node => fieldProducerNodeV1(node) && plan.pendingNodeIds.includes(node.id) && !lockedNodes.has(node.id))) {
    const snapshot = snapshots[node.id]
    if (!snapshot || candidates[node.id]?.status === 'adopted' || candidates[node.id]?.status === 'rejected') continue
    const read = await readNodeFieldProducerPrefixV1({ scope: input.scope, nodeRun: expected,
      node, requestedCount: readNodeFieldCandidateCountV1(node, snapshot.inputs) })
    reads.push(read)
    if (!read.prefix) continue
    candidates[node.id] = retainFieldPrefixV1({ node, previous: candidates[node.id], read })
    restoreFieldSourceV1(snapshot, read)
  }
  if (reads.some(read => read.hasProducerEvidence) && !reads.some(read => read.prefix)) {
    throw new SfProjectCopyError("/source_d6ce64def533effdf9d33868", '原请求尚无可核验的封存候选；原证据保留，未重新调用模型。')
  }
  const next = { ...expected,
    status: expected.status === 'running' ? plan.pendingNodeIds.length ? 'paused' as const : 'completed' as const : expected.status,
    inputSnapshotsJson: JSON.stringify(snapshots), nodeResultsJson: JSON.stringify(candidates), updatedAt: Date.now() }
  const changed = expected.status === 'running' || next.inputSnapshotsJson !== expected.inputSnapshotsJson || next.nodeResultsJson !== expected.nodeResultsJson
  const recovered = changed ? next : expected
  if (changed || input.authority) await publishFieldRecoveryV1({ ...input, next: recovered, reads })
  return recovered
}

async function retainPaidFieldPrefixV1(input: {
  scope: WorkspaceScope; runId: number; node: AuthoringNodeInstance; error: unknown;
  signal?: AbortSignal; control?: ReturnType<typeof createAuthoringRunControl>
}): Promise<AuthoringRunUpdate | null> {
  if (!fieldProducerNodeV1(input.node)) return null
  const expected = await db.nodeRuns.get(input.runId)
  const flow = expected ? await db.nodeFlows.get(expected.flowId) : undefined
  if (!expected || !flow || !await assertRecordInScope(input.scope, 'nodeRuns', expected, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_138921b8b9a5b82ba7962c53", '原节点运行或作品已变化，未覆盖结果。')
  }
  const { snapshots, candidates } = parseRunMaps(expected)
  const snapshot = snapshots[input.node.id]
  if (!snapshot) throw new SfProjectCopyError("/source_7e4eca4e3f488c13f5025176", '缺少原节点输入快照；不能用当前资料补造旧候选。')
  const read = await readNodeFieldProducerPrefixV1({ scope: input.scope, nodeRun: expected,
    node: input.node, requestedCount: readNodeFieldCandidateCountV1(input.node, snapshot.inputs) })
  if (!read.prefix) return null
  candidates[input.node.id] = retainFieldPrefixV1({ node: input.node, previous: candidates[input.node.id], read, error: input.error })
  restoreFieldSourceV1(snapshot, read)
  const completedAt = Date.now()
  const status: NodeRunRecord['status'] = expected.status === 'completed' || expected.status === 'cancelled' ? expected.status
    : input.signal?.aborted ? input.signal.reason === 'paused' ? 'paused' : 'cancelled' : 'failed'
  const stopReceipt = input.control?.stopReceipt(status, completedAt, parseAuthoringExecutionPlan(expected.executionPlanJson)?.pendingNodeIds ?? [])
  const next = { ...expected, status, inputSnapshotsJson: JSON.stringify(snapshots),
    nodeResultsJson: JSON.stringify(candidates), updatedAt: completedAt, completedAt,
    ...(stopReceipt && { stopReceipts: appendAuthoringRunStopReceipt(expected, stopReceipt) }) }
  await publishFieldRecoveryV1({ scope: input.scope, expected, flow, next, reads: [read] })
  return { run: next, snapshots, candidates }
}

/** Recover durable evidence only. Continuing production requires a separate author action. */
export async function recoverInterruptedAuthoringRun(input: { flow: NodeFlow; runId: number; scope?: WorkspaceScope; authority?: AuthoringRunRecoveryAuthority }): Promise<NodeRunRecord> {
  if (input.flow.id == null) throw new SfProjectCopyError("/source_b42997ce522902c84e910286", '请先保存节点图。')
  return withAuthoringExecutionOwner(input.flow.id, () => recoverIdleAuthoringRun(input), true)
}

async function recoverIdleAuthoringRun(input: Parameters<typeof recoverInterruptedAuthoringRun>[0]): Promise<NodeRunRecord> {
  const { authority } = input
  const scope = await resolveReadScope({ projectId: input.flow.projectId, scope: input.scope })
  const flow = await db.nodeFlows.get(input.flow.id!)
  if (!flow || !await assertRecordInScope(scope, 'nodeFlows', flow, { owner: 'work' })) throw new SfProjectCopyError("/source_3fef58c699a20ddea6f68d72", '节点图不存在或不属于当前作品。')
  const storedRun = await db.nodeRuns.get(input.runId)
  if (!storedRun || storedRun.flowId !== flow.id || !await assertRecordInScope(scope, 'nodeRuns', storedRun, { owner: 'work' })) throw new SfProjectCopyError("/source_f0ed55224c62a726359411f7", '运行不存在或不属于当前作品。')
  await authority?.assertReviewed(flow, storedRun)
  let expected: NodeRunRecord = storedRun
  const original = parseAuthoringGraph(expected.graphSnapshotJson ?? flow.graphJson)
  if (original.nodes.some(fieldProducerNodeV1)) {
    const views = await readAuthoringFieldAdoptionViewsV1({ flow, runId: input.runId, scope })
    const lockedNodes = new Set(Object.keys(views))
    for (const [nodeId, view] of Object.entries(views)) {
      const candidate = parseRunMaps(expected).candidates[nodeId]
      if (!view.completed || candidate?.status === 'adopted') continue
      if (!candidate) throw new SfProjectCopyError("/source_e8802f0cd1db2dfc3cdba50f", '原作者稿缺失，不能恢复已采纳标记。')
      const terminal = await prepareNodeFieldAdoptionCompletionV1({ scope, flow, runId: input.runId,
        nodeId, selectedVariantIndex: candidate.selectedVariantIndex ?? 0, draft: candidate.output })
      if (!terminal.completed) throw new SfProjectCopyError("/source_5ca64604dfa233f0a0503d25", '原终验已变化；没有代作者继续确认或写入。')
      expected = await withAgentRunMutationLockV1(terminal.runId, () => db.transaction('rw',
        authority ? scopeTransactionTables(...terminal.tables, ...authority.tables) : terminal.tables, async transaction => {
        await authority?.assertWritable(transaction)
        await Dexie.Promise.resolve(terminal.commitInTransaction())
        return Dexie.Promise.resolve(recordAdoptedAuthoringCandidate({ scope, flow, runId: input.runId,
          nodeId, output: candidate.output, canonReceipt: terminal.canonReceipt }))
      }))
    }
    return recoverFieldPrefixesV1({ scope, flow, expected, authority }, lockedNodes)
  }
  const tables = authority ? scopeTransactionTables(db.nodeRuns, db.nodeFlows, ...authority.tables) : [db.nodeRuns]
  return db.transaction('rw', tables, async transaction => {
    await authority?.assertWritable(transaction)
    const run = await db.nodeRuns.get(input.runId)
    if (!run || run.flowId !== flow.id || !await assertRecordInScope(scope, 'nodeRuns', run, { owner: 'work' })) throw new SfProjectCopyError("/source_f0ed55224c62a726359411f7", '运行不存在或不属于当前作品。')
    if (authority && (canonicalStringify(run) !== canonicalStringify(storedRun) || canonicalStringify(await db.nodeFlows.get(flow.id!)) !== canonicalStringify(flow))) {
      throw new SfProjectCopyError('/source_bceec385c3d177ef024cefec', '恢复期间原作品或节点图已变化；未覆盖新内容。')
    }
    let recovered = run
    if (run.status === 'running') {
      const plan = parseAuthoringExecutionPlan(run.executionPlanJson)
      if (!plan) throw new SfProjectCopyError("/source_b6555aa3c708f36767d1374e", '运行计划损坏，请保留记录并开始新的运行。')
      parseRunMaps(run)
      recovered = { ...run, status: plan.pendingNodeIds.length ? 'paused' : 'completed', updatedAt: Date.now() }
      await db.nodeRuns.put(recovered)
    }
    if (authority) await recordAuthoringRunRecovery(authority, recovered, transaction)
    return recovered
  })
}

function candidateNeedsAuthorRepair(candidate: AuthoringCandidate | undefined): boolean {
  if (!candidate || candidate.status === 'adopted') return false
  const artifact = candidate.creativeArtifacts?.[candidate.selectedVariantIndex ?? 0]
  return candidate.status === 'blocked' || artifact?.status === 'blocked' || artifact?.status === 'manual-repair'
}

export async function reviseAuthoringCandidate(input: {
  flow: NodeFlow
  runId: number
  nodeId: string
  output?: string
  selectedVariantIndex?: number
  reject?: boolean
  scope?: WorkspaceScope
  authority?: NodeCandidateWriteAuthority
}): Promise<NodeRunRecord> {
  if (input.flow.id == null) throw new SfProjectCopyError("/source_b42997ce522902c84e910286", '请先保存节点图。')
  return withAuthoringExecutionOwner(input.flow.id, () => reviseIdleAuthoringCandidate(input))
}

async function reviseIdleAuthoringCandidate(input: Parameters<typeof reviseAuthoringCandidate>[0]): Promise<NodeRunRecord> {
  const scope = await resolveReadScope({ projectId: input.flow.projectId, scope: input.scope })
  const flow = await db.nodeFlows.get(input.flow.id!)
  if (!flow || !await assertRecordInScope(scope, 'nodeFlows', flow, { owner: 'work' })) throw new SfProjectCopyError("/source_3fef58c699a20ddea6f68d72", '节点图不存在或不属于当前作品。')
  const original = await db.nodeRuns.get(input.runId)
  if (!original || original.flowId !== input.flow.id || !await assertRecordInScope(scope, 'nodeRuns', original, { owner: 'work' })) throw new SfProjectCopyError("/source_d353fa23b3f9b7d30db0e5b2", '候选运行不存在或不属于当前作品。')
  const frozen = parseRunMaps(original).candidates[input.nodeId]
  const originalNode = parseAuthoringGraph(original.graphSnapshotJson ?? flow.graphJson).nodes.find(row => row.id === input.nodeId)
  if (input.authority && (!originalNode || !(fieldProducerNodeV1(originalNode) || (editableAuthoringDraftNodeV1(originalNode) && !frozen?.domain)
    || (characterSupplementAuthoringNodeV1(originalNode) && frozen?.domain?.kind === 'character-supplement')
    || (characterProfileAuthoringNodeV1(originalNode) && frozen?.domain?.kind === 'character')
    || (storyArcAuthoringNodeV1(originalNode) && frozen?.domain?.kind === 'story-arc')
    || (outlineAuthoringNodeV1(originalNode) && frozen?.domain?.kind === 'outline')
    || (proseAuthoringNodeV1(originalNode) && frozen?.domain?.kind === 'prose')
    || (detailAuthoringNodeV1(originalNode) && frozen?.domain?.kind === 'detail')
    || (factAuthoringNodeV1(originalNode) && frozen?.domain?.kind === 'facts')
    || (organizationAuthoringNodeV1(originalNode) && frozen?.domain?.kind === 'chapter-organization')))) {
    throw new SfProjectCopyError('/source_98af7c93375ff2b3f6eadec9', '所选授权需要正式字段或支持修改的原生草稿节点。')
  }
  let fieldRead: FieldPrefixReadV1 | null = null
  if (originalNode && fieldProducerNodeV1(originalNode)) {
    const savedInput = parseRunMaps(original).snapshots[input.nodeId]
    if (!savedInput) throw new SfProjectCopyError("/source_659dd3e5c244ef88d9ed22a0", '原封存候选缺少输入快照；当前仅供核对。')
    fieldRead = await readNodeFieldProducerPrefixV1({ scope, nodeRun: original, node: originalNode,
      requestedCount: readNodeFieldCandidateCountV1(originalNode, savedInput.inputs) }, { includeDecided: true })
    if (!fieldRead.hasProducerEvidence) throw new SfProjectCopyError("/source_c1c6be9548ab072843a9d7f3", '原封存候选证据缺失；当前仅供核对。')
    if (fieldRead.producerSnapshots.some(snapshot => snapshot.events.some(
      event => event.type === 'adoption.started' && event.payload.stepId === 'node-field:generate'))) {
      throw new SfProjectCopyError("/source_ef828f330f099c0ccd8d65f0", '作者首次确认已固定版本和原稿；请完成原采纳，不能改选、编辑或拒绝。')
    }
  }
  if (frozen?.domain?.kind === 'quality-revision') {
    if (!input.reject) throw new SfProjectCopyError("/source_7ff2798e1dd47185d7f7f114", '范围修订候选只读，请编辑原稿或开启明确的新一轮审修。')
    if (original.status === 'running' || frozen.status === 'adopted' || frozen.status === 'rejected') throw new SfProjectCopyError("/source_58f3f100bfd685e57bc047b4", '候选不存在、正在执行或已处理。')
    const node = parseAuthoringGraph(original.graphSnapshotJson ?? flow.graphJson).nodes.find(row => row.id === input.nodeId)
    if (!node) throw new SfProjectCopyError("/source_945d3f771ce67cde95634702", '修订节点证据缺失。')
    await assertAuthoringWorkProductEntryV1(scope)
    await rejectQualityAuthoringRevisionV1({ projectId: input.flow.projectId, worldGroupId: input.flow.worldGroupId ?? null, node, domain: frozen.domain })
  }
  const tables = fieldRead ? scopeTransactionTables(db.nodeRuns, db.nodeFlows,
    db.agentRuns, db.agentRunEvents, db.agentRunArtifacts, db.agentRunCheckpoints, ...(input.authority ? [db.snapshots] : []))
    : input.authority ? scopeTransactionTables(db.nodeRuns, db.nodeFlows, db.snapshots) : [db.nodeRuns, db.works]
  return db.transaction('rw', tables, async transaction => {
    await input.authority?.assertCurrent(transaction)
    if (fieldRead) await fieldRead.assertCurrent()
    const run = await db.nodeRuns.get(input.runId)
    if (!run || run.flowId !== input.flow.id || !await assertRecordInScope(scope, 'nodeRuns', run, { owner: 'work' })) throw new SfProjectCopyError("/source_d353fa23b3f9b7d30db0e5b2", '候选运行不存在或不属于当前作品。')
    if (run.status === 'running') throw new SfProjectCopyError("/source_b4dfbe273201d8b31ea13076", '运行尚未结束，请停止或等待后再修改候选。')
    const { candidates } = parseRunMaps(run)
    const candidate = candidates[input.nodeId]
    if (!candidate || candidate.status === 'adopted' || candidate.status === 'rejected') throw new SfProjectCopyError("/source_ff7cb3004ad19e551206ed93", '候选不存在或已处理。')
    if (candidate.domain?.kind === 'quality-revision' && (frozen?.domain?.kind !== 'quality-revision' || candidate.domain.candidateHash !== frozen.domain.candidateHash)) throw new SfProjectCopyError("/source_1fae6fca57f046c8e16e6d99", '修订候选已变化，未更新节点决定。')
    if (candidate.domain?.kind === 'quality-review' && !input.reject) throw new SfProjectCopyError("/source_8183934763d3977775b0711f", '阅读报告只读，请在审修面板选择问题，不得改写原评审证据。')
    if (input.reject) candidates[input.nodeId] = rejectedAuthoringCandidate(candidate)
    else if (input.selectedVariantIndex != null) {
      const index = input.selectedVariantIndex
      const output = candidate.variants?.[index]
      if (!Number.isInteger(index) || output == null) throw new SfProjectCopyError("/source_68e35f3e1899062f7ff61aa3", '候选版本不存在。')
      const artifact = candidate.creativeArtifacts?.[index]
      candidates[input.nodeId] = { ...candidate, output: input.output ?? output, selectedVariantIndex: index, authorEditedAfterArtifact: input.output != null, status: artifact?.status === 'blocked' || artifact?.status === 'manual-repair' ? 'blocked' : input.output != null ? 'draft' : 'candidate' }
    } else {
      if (input.output == null) throw new SfProjectCopyError("/source_06fe32f02f801157bfc55e98", '缺少候选修订内容。')
      candidates[input.nodeId] = { ...candidate, output: input.output, status: candidateNeedsAuthorRepair(candidate) ? 'blocked' : 'draft', authorEditedAfterArtifact: true }
    }
    const updated = { ...run, nodeResultsJson: JSON.stringify(candidates), updatedAt: Date.now() }
    await assertAuthoringWorkProductEntryV1(scope)
    await db.nodeRuns.put(updated)
    if (input.authority) await Dexie.Promise.resolve(input.authority.record(updated, transaction))
    return updated
  })
}

/**
 * Called only after the normal domain adoption path succeeds. It records the
 * author's edited candidate without starting another model call, so a failed
 * graph can resume from the next node instead of paying to regenerate the same
 * artifact.
 */
async function recordAdoptedAuthoringCandidate(input: {
  flow: NodeFlow
  runId: number
  nodeId: string
  output: string
  canonReceipt?: AuthoringCandidate['canonReceipt']
  scope?: WorkspaceScope
  transaction?: Transaction
}): Promise<NodeRunRecord> {
  if (input.flow.id == null) throw new SfProjectCopyError("/source_b42997ce522902c84e910286", '请先保存节点图。')
  // This helper also runs in the receipt's parent transaction. Rejoin after
  // nested async helpers before its next native database operation.
  const scope = input.transaction && input.scope ? input.scope
    : await Dexie.Promise.resolve(resolveReadScope({ projectId: input.flow.projectId, scope: input.scope }))
  const runs = input.transaction ? input.transaction.table<NodeRunRecord, number>(db.nodeRuns.name) : db.nodeRuns
  const run = await runs.get(input.runId)
  if (!run || run.flowId !== input.flow.id
    || !await assertRecordInScope(scope, 'nodeRuns', run, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_5c99bc5714745e2638660a1a", '节点运行记录不存在或不属于当前节点图。')
  }
  const plan = parseAuthoringExecutionPlan(run.executionPlanJson)
  if (!plan) throw new SfProjectCopyError("/source_60633fde4d5530696a1b1575", '节点运行计划损坏，不能保存作者修复。')
  const { snapshots, candidates } = parseRunMaps(run)
  const candidate = candidates[input.nodeId]
  if (!candidate) throw new SfProjectCopyError("/source_e6814dcc180c8b0874481579", '当前运行中没有这个候选。')
  const edited = input.output !== candidate.output
  const { errors: _errors, ...candidateWithoutErrors } = candidate
  candidates[input.nodeId] = {
    ...candidateWithoutErrors,
    output: input.output,
    status: 'adopted',
    ...(input.canonReceipt ? { canonReceipt: input.canonReceipt } : {}),
    ...(edited || candidate.authorEditedAfterArtifact ? { authorEditedAfterArtifact: true } : {}),
  }
  const stillBlocked = plan.completedNodeIds.some(nodeId => candidateNeedsAuthorRepair(candidates[nodeId]) || candidates[nodeId]?.status === 'rejected')
  const completed = plan.pendingNodeIds.length === 0 && !stillBlocked
  const updatedAt = Date.now()
  const status = completed ? 'completed' : run.status
  const completedAt = completed ? updatedAt : run.completedAt
  await Dexie.Promise.resolve(persistAuthoringRun(input.runId, status, snapshots, candidates, plan, completedAt, { transaction: input.transaction }))
  const saved = await runs.get(input.runId)
  if (!saved) throw new SfProjectCopyError("/source_708be524a7a1a53b60c6add3", '已采纳节点投影没有持久化，保留原业务凭据待恢复。')
  return saved
}

function rejectedAuthoringCandidate(candidate: AuthoringCandidate): AuthoringCandidate {
  return { ...candidate, status: 'rejected' }
}

/** Project the same reviewed chapter decision inside the native decision transaction. */
export async function recordQualityAuthoringNodeDecisionV1(input: { scope: WorkspaceScope; flow: NodeFlow; run: NodeRunRecord;
  nodeId: string; chapterId: number; candidateHash: string; decision: 'adopt' | 'reject'; adopted?: AdoptResult; transaction: Transaction }) {
  const { scope, flow, run, nodeId, transaction } = input
  const { candidates } = parseRunMaps(run)
  const candidate = candidates[nodeId]
  if (run.id == null || run.status === 'running' || candidate?.status === 'adopted' || candidate?.status === 'rejected'
    || candidate?.domain?.kind !== 'quality-revision' || candidate.domain.candidateHash !== input.candidateHash) {
    throw new SfProjectCopyError('/source_937ecdf51724ac780a85f907', '原节点修订候选已变化，未记录章节决定。')
  }
  if (input.decision === 'adopt') {
    if (!input.adopted?.written.some(item => item.id === input.chapterId && item.fields.includes('content'))) {
      throw new SfProjectCopyError('/source_3ed03a620c453e97c67138a5', '节点采纳需要同一原生事务的实际章节写入结果。')
    }
    const actualChapter = await transaction.table<Record<string, unknown>, number>(db.chapters.name).get(input.chapterId)
    if (!actualChapter || !await assertWorkContentRevisionRowInTransactionV1(transaction, scope, 'chapters', actualChapter, { owner: 'work' })) {
      throw new SfProjectCopyError('/source_78173bb169087722b135589f', '未能回读原作品的章节修订。')
    }
    const graph = parseAuthoringGraph(run.graphSnapshotJson ?? flow.graphJson)
    const canonReceipt = await Dexie.Promise.resolve(captureAuthoringCanonReceipt({ scope, target: 'chapters', beforeIds: new Set([input.chapterId]),
      result: input.adopted, output: candidate.output, graph, nodeId, verifiedRows: [actualChapter] }))
    if (!canonReceipt) throw new SfProjectCopyError('/source_ccaa59e92fd752c4148c1166', '未能回读原章节修订写入凭据。')
    return recordAdoptedAuthoringCandidate({ scope, flow, runId: run.id, nodeId, output: candidate.output, canonReceipt, transaction })
  }
  return recordRejectedAuthoringCandidateV1(run, nodeId, candidates, transaction)
}

/** Retain the exact graph candidate for the native World relationship decision. */
export async function recordRelationshipAuthoringNodeDecisionV1(input: { scope: WorkspaceScope; flow: NodeFlow; run: NodeRunRecord;
  nodeId: string; change: CharacterRelationshipProjectionChangeV1; transaction: Transaction }) {
  const { scope, flow, run, nodeId, change, transaction } = input
  const { candidates } = parseRunMaps(run)
  const candidate = candidates[nodeId]
  if (run.id == null || run.status === 'running' || candidate?.status === 'adopted' || candidate?.status === 'rejected'
    || candidate?.domain?.kind !== 'character-relation' || candidate.domain.candidateHash !== change.candidateHash
    || candidate.domain.producerRunId !== change.runId) throw new SfProjectCopyError('/source_832840b377de679711dc7c7a', '原节点角色关系候选已变化。')
  if (change.decision === 'reject') return recordRejectedAuthoringCandidateV1(run, nodeId, candidates, transaction)
  const graph = parseAuthoringGraph(run.graphSnapshotJson ?? flow.graphJson)
  const canonReceipt = await captureAuthoringCanonReceipt({ scope, target: 'characterRelations', beforeIds: new Set(),
    result: change.adopted, output: candidate.output, graph, nodeId, verifiedRows: change.rows.map(row => ({ ...row })) })
  if (!canonReceipt) throw new SfProjectCopyError('/source_2fb0201d8e8fa6bca65da8fb', '未能回读原候选采纳的角色关系记录。')
  return recordAdoptedAuthoringCandidate({ scope, flow, runId: run.id, nodeId, output: candidate.output, canonReceipt, transaction })
}

export async function recordStoryArcAuthoringNodeAdoptionV1(input: { scope: WorkspaceScope; flow: NodeFlow; run: NodeRunRecord;
  nodeId: string; rows: StoryArc[]; adopted: AdoptResult; transaction: Transaction }) {
  const { scope, flow, run, nodeId, rows, adopted, transaction } = input
  const candidate = readAuthoringRunCandidate(run, nodeId)
  if (run.id == null || run.status === 'running' || candidate?.status === 'adopted' || candidate?.status === 'rejected'
    || candidate?.domain?.kind !== 'story-arc' || rows.some(row => row.id == null || !adopted.written.some(item => item.id === row.id))) {
    throw new SfProjectCopyError('/source_1b686ba7661c025e9a24d0a6', '原故事线候选或新增故事线已变化。')
  }
  const canonReceipt = await captureAuthoringCanonReceipt({ scope, target: 'storyArcs', beforeIds: new Set(), result: adopted,
    graph: parseAuthoringGraph(run.graphSnapshotJson ?? flow.graphJson), nodeId, output: candidate.output, verifiedRows: rows.map(row => ({ ...row })) })
  if (!canonReceipt) throw new SfProjectCopyError('/source_3266b036c39814df478b0f08', '未能回读原故事线候选采纳后的凭据。')
  return recordAdoptedAuthoringCandidate({ scope, flow, runId: run.id, nodeId, output: candidate.output, canonReceipt, transaction })
}

export async function recordOutlineAuthoringNodeAdoptionV1(input: { scope: WorkspaceScope; flow: NodeFlow; run: NodeRunRecord;
  nodeId: string; rows: OutlineNode[]; adopted: AdoptResult; transaction: Transaction }) {
  const { scope, flow, run, nodeId, rows, adopted, transaction } = input
  const candidate = readAuthoringRunCandidate(run, nodeId)
  if (run.id == null || run.status === 'running' || candidate?.status === 'adopted' || candidate?.status === 'rejected'
    || candidate?.domain?.kind !== 'outline' || rows.some(row => row.id == null || !adopted.written.some(item => item.id === row.id))) {
    throw new SfProjectCopyError('/source_6055e5b3f066df900c6bfedb', '原节点大纲候选或新增大纲已变化。')
  }
  const canonReceipt = await captureAuthoringCanonReceipt({ scope, target: 'outlineNodes', beforeIds: new Set(), result: adopted,
    graph: parseAuthoringGraph(run.graphSnapshotJson ?? flow.graphJson), nodeId, output: candidate.output, verifiedRows: rows.map(row => ({ ...row })) })
  if (!canonReceipt) throw new SfProjectCopyError('/source_4bbfbf257e900bc3feaaba9a', '未能回读原大纲候选采纳后的凭据。')
  return recordAdoptedAuthoringCandidate({ scope, flow, runId: run.id, nodeId, output: candidate.output, canonReceipt, transaction })
}

export async function recordProseAuthoringNodeAdoptionV1(input: { scope: WorkspaceScope; flow: NodeFlow; run: NodeRunRecord;
  nodeId: string; chapter: Chapter; adopted: AdoptResult; transaction: Transaction }) {
  const { scope, flow, run, nodeId, chapter, adopted, transaction } = input
  const candidate = readAuthoringRunCandidate(run, nodeId)
  if (run.id == null || run.status === 'running' || candidate?.status === 'adopted' || candidate?.status === 'rejected'
    || candidate?.domain?.kind !== 'prose' || chapter.id == null || chapter.outlineNodeId !== candidate.domain.outlineNodeId) {
    throw new SfProjectCopyError('/source_3e6cfa64e636fe5980137c87', '原节点正文候选或目标章节已变化。')
  }
  const beforeIds = new Set(candidate.domain.snapshot.chapterId == null ? [] : [candidate.domain.snapshot.chapterId])
  const canonReceipt = await captureAuthoringCanonReceipt({ scope, target: 'chapters', beforeIds, result: adopted,
    graph: parseAuthoringGraph(run.graphSnapshotJson ?? flow.graphJson), nodeId, output: candidate.output, verifiedRows: [{ ...chapter }] })
  if (!canonReceipt) throw new SfProjectCopyError('/source_4ea7d8a02387b4ab50f64730', '未能回读原正文候选采纳后的凭据。')
  return recordAdoptedAuthoringCandidate({ scope, flow, runId: run.id, nodeId, output: candidate.output, canonReceipt, transaction })
}

export async function recordDetailAuthoringNodeAdoptionV1(input: { scope: WorkspaceScope; flow: NodeFlow; run: NodeRunRecord;
  nodeId: string; detail: DetailedOutline; previousId: number | undefined; adopted: AdoptResult; transaction: Transaction }) {
  const { scope, flow, run, nodeId, detail, previousId, adopted, transaction } = input
  const candidate = readAuthoringRunCandidate(run, nodeId)
  if (run.id == null || run.status === 'running' || candidate?.status === 'adopted' || candidate?.status === 'rejected'
    || candidate?.domain?.kind !== 'detail' || detail.id == null || detail.outlineNodeId !== candidate.domain.outlineNodeId) {
    throw new SfProjectCopyError('/source_5130e2e443245937c0fa8ef8', '原节点细纲候选或目标章纲已变化。')
  }
  const canonReceipt = await captureAuthoringCanonReceipt({ scope, target: 'detailedOutlines', beforeIds: new Set(previousId == null ? [] : [previousId]),
    result: adopted, graph: parseAuthoringGraph(run.graphSnapshotJson ?? flow.graphJson), nodeId, output: candidate.output, verifiedRows: [{ ...detail }] })
  if (!canonReceipt) throw new SfProjectCopyError('/source_87483df7632a2d887b3b4910', '未能回读原细纲候选采纳后的凭据。')
  return recordAdoptedAuthoringCandidate({ scope, flow, runId: run.id, nodeId, output: candidate.output, canonReceipt, transaction })
}

export async function recordChapterContinuityAuthoringNodeAdoptionV1(input: { scope: WorkspaceScope; flow: NodeFlow; run: NodeRunRecord;
  nodeId: string; chapterId: number; kind: 'facts' | 'chapter-organization'; transaction: Transaction }) {
  const { scope, flow, run, nodeId, chapterId, kind, transaction } = input
  const candidate = readAuthoringRunCandidate(run, nodeId)
  if (run.id == null || run.status === 'running' || candidate?.status === 'adopted' || candidate?.status === 'rejected'
    || candidate?.domain?.kind !== kind || candidate.domain.chapterId !== chapterId) {
    throw new SfProjectCopyError('/source_e014ab48f37e734bade55a04', '原节点候选或来源章节已变化。')
  }
  return recordAdoptedAuthoringCandidate({ scope, flow, runId: run.id, nodeId, output: candidate.output, transaction })
}

export async function recordNewCharacterAuthoringNodeAdoptionV1(input: { scope: WorkspaceScope; flow: NodeFlow; run: NodeRunRecord;
  nodeId: string; character: Character; adopted: AdoptResult; transaction: Transaction }) {
  const { scope, flow, run, nodeId, character, adopted, transaction } = input
  const candidate = readAuthoringRunCandidate(run, nodeId)
  if (run.id == null || run.status === 'running' || candidate?.status === 'adopted' || candidate?.status === 'rejected'
    || candidate?.domain?.kind !== 'character' || character.id == null || !adopted.written.some(row => row.id === character.id)) {
    throw new SfProjectCopyError('/source_2357eea7a43d8d292b505935', '原角色候选或新增主档已变化。')
  }
  const canonReceipt = await captureAuthoringCanonReceipt({ scope, target: 'characters', beforeIds: new Set(), result: adopted,
    graph: parseAuthoringGraph(run.graphSnapshotJson ?? flow.graphJson), nodeId, output: candidate.output, verifiedRows: [{ ...character }] })
  if (!canonReceipt) throw new SfProjectCopyError('/source_76245480c45070a9050cd982', '未能回读原角色候选采纳后的主档凭据。')
  return recordAdoptedAuthoringCandidate({ scope, flow, runId: run.id, nodeId, output: candidate.output, canonReceipt, transaction })
}

export async function recordCharacterSupplementAuthoringNodeAdoptionV1(input: { scope: WorkspaceScope; flow: NodeFlow; run: NodeRunRecord;
  nodeId: string; character: Character; fields: string[]; adopted: AdoptResult; transaction: Transaction }) {
  const { scope, flow, run, nodeId, character, fields, adopted, transaction } = input
  const candidate = readAuthoringRunCandidate(run, nodeId)
  if (run.id == null || run.status === 'running' || candidate?.status === 'adopted' || candidate?.status === 'rejected'
    || candidate?.domain?.kind !== 'character-supplement' || character.id !== candidate.domain.snapshot.request.characterId
    || canonicalStringify(fields) !== canonicalStringify(candidate.domain.snapshot.request.dimensions)) throw new SfProjectCopyError('/source_3c76c621b24f59e8a8d45c98', '原角色维度候选已变化。')
  const written = adopted.written.find(row => row.id === character.id)
  if (!written || !fields.every(field => written.fields.includes(field))) throw new SfProjectCopyError('/source_147476eeeac1032670cb72b9', '未能回读原角色维度的正式写入。')
  const canonReceipt = await captureAuthoringCanonReceipt({ scope, target: 'characters', beforeIds: new Set([character.id!]),
    result: { ...adopted, written: [{ id: character.id!, fields }] }, output: candidate.output,
    graph: parseAuthoringGraph(run.graphSnapshotJson ?? flow.graphJson), nodeId, verifiedRows: [{ ...character }] })
  if (!canonReceipt) throw new SfProjectCopyError('/source_37d06983202014f12355bd86', '未能回读原角色维度的正式凭据。')
  return recordAdoptedAuthoringCandidate({ scope, flow, runId: run.id, nodeId, output: candidate.output, canonReceipt, transaction })
}

async function recordRejectedAuthoringCandidateV1(run: NodeRunRecord, nodeId: string, candidates: AuthoringCandidateMap, transaction: Transaction) {
  candidates[nodeId] = rejectedAuthoringCandidate(candidates[nodeId])
  const updated = { ...run, nodeResultsJson: JSON.stringify(candidates), updatedAt: Date.now() }
  const runs = transaction.table<NodeRunRecord, number>(db.nodeRuns.name)
  await runs.put(updated)
  const saved = await runs.get(run.id!)
  if (!saved || canonicalStringify(saved) !== canonicalStringify(updated)) throw new SfProjectCopyError('/source_950cd164c4954547c9b85d6a', '未能回读原候选的节点拒绝结果。')
  return saved
}

/** Compatibility readback: only the actual governed adoption can mint confirmation. */
export async function persistAdoptedAuthoringCandidate(input: {
  flow: NodeFlow
  runId: number
  nodeId: string
  output: string
  scope?: WorkspaceScope
}): Promise<NodeRunRecord> {
  const scope = await resolveReadScope({ projectId: input.flow.projectId, scope: input.scope })
  const run = await db.nodeRuns.get(input.runId)
  if (!run || run.flowId !== input.flow.id
    || !await assertRecordInScope(scope, 'nodeRuns', run, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_5c99bc5714745e2638660a1a", '节点运行记录不存在或不属于当前节点图。')
  }
  const candidate = parseRunMaps(run).candidates[input.nodeId]
  if (candidate?.status !== 'adopted' || candidate.output !== input.output) {
    throw new SfProjectCopyError("/source_fab429788a729ed140ff5bbe", '候选尚未通过正式采纳，不能只保存已采纳标记。')
  }
  return run
}

type AuthorizeFieldDispatch = (node: AuthoringNodeInstance, config: AIConfig, variantIndex: number, target?: AuthoringModelTargetV1) => Promise<void>

export interface AuthoringRunResumeAuthority {
  tables: readonly Table[]
  assertCurrent(flow: NodeFlow, run: NodeRunRecord, transaction: Transaction): Promise<void>
  recordClaimed(run: NodeRunRecord, transaction: Transaction): Promise<void>
  authorizeFieldDispatch?: AuthorizeFieldDispatch
  assertMayPersist?: (transaction?: Transaction) => Promise<void>
}

/** The native resume command and its preview use the same frozen frontier. */
export function prepareAuthoringResumeV1(input: { run: NodeRunRecord; graph: AuthoringNodeGraph; storedFlow: NodeFlow; worldGroupId: number | null }) {
  const { run, graph, storedFlow } = input
  if (run.status !== 'paused' && run.status !== 'failed') throw new SfProjectCopyError("/source_58cd3bba194639dd6ee0b2a3", '只有已暂停或失败的运行可以从断点恢复。')
  const previousPlan = parseAuthoringExecutionPlan(run.executionPlanJson)
  if (!previousPlan || !executionGraphMatches(previousPlan.graphHash, graph)
    || !executionGraphMatches(previousPlan.graphHash, parseAuthoringGraph(storedFlow.graphJson))
    || (storedFlow.worldGroupId ?? null) !== input.worldGroupId) throw new SfProjectCopyError("/source_c69ddcae4df85e5922ad4857", '节点图已变化，不能继续旧断点；请开始一次新的运行。')
  const { snapshots, candidates } = parseRunMaps(run)
  const completed = new Set(previousPlan.completedNodeIds)
  if (previousPlan.completedNodeIds.some(nodeId => candidateNeedsAuthorRepair(candidates[nodeId]) || candidates[nodeId]?.status === 'rejected')) {
    throw new SfProjectCopyError("/source_110ec0f2f19ce73435f0c0ab", '上次运行保留了需要手动修复的候选；请先编辑并确认采纳，再继续下游节点。')
  }
  const ordered = previousPlan.orderedNodeIds.filter(nodeId => !completed.has(nodeId)).map(nodeId => graph.nodes.find(node => node.id === nodeId))
    .filter((node): node is AuthoringNodeInstance => Boolean(node))
  if (!ordered.length) throw new SfProjectCopyError("/source_7004656131acb7b0d57cdd04", '该运行没有待恢复节点。')
  return { snapshots, candidates, ordered, plan: { ...previousPlan, pendingNodeIds: ordered.map(node => node.id) } }
}

/** Compare saved evidence and determine the native rerun order without writing or dispatching. */
export async function prepareAuthoringRerunV1(input: {
  scope: WorkspaceScope; flow: NodeFlow; base: NodeRunRecord; graph: AuthoringNodeGraph;
  targetNodeId?: string | null; runNodeIds?: ReadonlySet<string>; selection?: 'stale' | 'target'
}) {
  const { scope, flow, base, graph, targetNodeId } = input
  if (base.id == null || base.flowId !== flow.id || !await assertRecordInScope(scope, 'nodeRuns', base, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_829c595b94b1902a9d13e1e9", '过期重跑基线不存在或不属于当前节点图。')
  }
  if (input.selection && base.status === 'running') throw new SfProjectCopyError('/source_88efdb5d3bebba94268b607d', '请先停止或恢复原运行，再核对重跑。')
  const basePlan = parseAuthoringExecutionPlan(base.executionPlanJson)
  if (!basePlan || (!executionGraphMatches(basePlan.graphHash, graph) && (!(input.runNodeIds || input.selection) || !base.graphSnapshotJson))) {
    throw new SfProjectCopyError("/source_34685c89df2a841195c91f57", '节点图已变化，不能复用旧运行候选；请开始一次新的运行。')
  }
  const { snapshots, candidates } = parseRunMaps(base)
  const branch = topologicalAuthoringOrder(graph, targetNodeId)
  const checkingSavedEvidence = input.selection || input.runNodeIds
  const freshness = checkingSavedEvidence ? await inspectAuthoringGraphFreshness({ flow, scope, snapshots, candidates }) : {}
  const selected = input.selection === 'stale' ? staleAuthoringNodeIdsV1(freshness, candidates)
    : input.selection === 'target' && targetNodeId ? new Set([targetNodeId]) : input.runNodeIds
  const requested = branch.filter(node => !selected || selected.has(node.id))
  const rerunNodes = new Set(requested.map(node => node.id))
  if (selected && requested.length) {
    const originalGraph = parseAuthoringGraph(base.graphSnapshotJson ?? flow.graphJson)
    for (const upstream of branch.filter(node => !rerunNodes.has(node.id))) {
      const refreshLocal = canRefreshAuthoringNodeLocally(upstream)
      const candidate = candidates[upstream.id], current = freshness[upstream.id]
      if ((!refreshLocal && !candidate) || !originalGraph.nodes.some(node => node.id === upstream.id)
        || authoringExecutionGraphHash(authoringExecutionSubgraph(originalGraph, upstream.id)) !== authoringExecutionGraphHash(authoringExecutionSubgraph(graph, upstream.id))
        || (!refreshLocal && current?.status !== 'fresh'
          && !(candidate.status === 'adopted' && candidate.canonReceipt && current?.reasons.every(reason => reason === 'upstream-stale')))) {
        const reason = current?.reasons.join('、') || new ProjectCopyText('/source_27d44059a04d88b8a716ae0e', '节点结构变化')
        throw new SfProjectCopyError('/source_12c95771628478df2766508b', `要复用的上游节点、连线或来源已变化；请先重新运行上游。（${upstream.title}：${reason}）`, {
          p0: upstream.title, p1: reason,
        })
      }
      // Refresh local Canon and controls instead of consuming their old payloads.
      if (refreshLocal) rerunNodes.add(upstream.id)
    }
  }
  const ordered = branch.filter(node => rerunNodes.has(node.id))
  if (input.selection && ordered.some(fieldProducerNodeV1)) {
    const producers = await db.agentRuns.where('workId').equals(scope.workId)
      .filter(row => row.nodeRunId === base.id && !!row.nodeProducerNodeId && rerunNodes.has(row.nodeProducerNodeId)).toArray()
    if (producers.some(row => ['running', 'paused', 'recovering', 'recovery_required', 'verifying'].includes(row.status))) {
      throw new SfProjectCopyError('/source_863a43492508b54e993587d7', '所选节点的原模型结果尚待核验；请先恢复原运行。')
    }
  }
  return { snapshots, candidates, ordered, plan: buildAuthoringExecutionPlan({ graph, targetNodeId, runNodeIds: rerunNodes }),
    requested: requested.map(({ id }) => ({ id, reasons: freshness[id]?.reasons ?? [] })),
    reusedNodeIds: branch.filter(node => !rerunNodes.has(node.id)).map(node => node.id) }
}

type AuthoringPreparedRerun = Awaited<ReturnType<typeof prepareAuthoringRerunV1>>

export async function runAuthoringGraph(input: {
  flow: NodeFlow
  /** The UI may capture its single app language before saving pending edits.
   * Resuming an existing run still uses that run's original frozen plan. */
  instructionLocale?: LangCode
  targetNodeId?: string | null
  /** Resume updates the same run only after graph, owner and reused-input verification. */
  resumeRunId?: number
  /** A stale rerun creates a new run while reusing unchanged upstream evidence. */
  baseRunId?: number
  runNodeIds?: ReadonlySet<string>
  signal?: AbortSignal
  onUpdate?: (update: AuthoringRunUpdate) => void
  startAuthority?: {
    rerun?: { selection: 'stale' | 'target'; assertReviewed: (run: NodeRunRecord, rerun: AuthoringPreparedRerun) => void }
    assertCurrent: (flow: NodeFlow, transaction: Transaction) => Promise<void>
    /** Only these values are captured at start, independently of the stored row. */
    recordStarted: (run: NodeRunRecord, transaction: Transaction, captured: Pick<AuthoringExecutionPlan,
      'createdAt' | 'instructionLanguage' | 'systemTextLanguage' | 'contextLanguage' | 'detailInstructionLanguage'
      | 'storyArcInstructionLanguage' | 'proseInstructionLanguage'>) => Promise<void>
    authorizeFieldDispatch?: AuthorizeFieldDispatch
    assertMayPersist?: (transaction?: Transaction) => Promise<void>
  }
  resumeAuthority?: AuthoringRunResumeAuthority
}): Promise<AuthoringRunUpdate> {
  if (input.flow.id == null) throw new SfProjectCopyError("/source_b42997ce522902c84e910286", '请先保存节点图。')
  const locale = input.instructionLocale === undefined ? getLang() : input.instructionLocale
  if (!isLangCode(locale)) throw new Error('I18N_NODE_RUN_LOCALE_INVALID')
  return withAuthoringExecutionOwner(input.flow.id, async () => {
    const control = createAuthoringRunControl(input.signal)
    try { return await runOwnedAuthoringGraph({ ...input, signal: control.signal }, control, locale) }
    finally { control.close() }
  })
}

async function runOwnedAuthoringGraph(input: Parameters<typeof runAuthoringGraph>[0], control: ReturnType<typeof createAuthoringRunControl>, locale: LangCode): Promise<AuthoringRunUpdate> {
  if (input.flow.id == null) throw new SfProjectCopyError("/source_b42997ce522902c84e910286", '请先保存节点图。')
  const { startAuthority, resumeAuthority } = input
  if (startAuthority && (input.resumeRunId != null || Boolean(startAuthority.rerun) !== (input.baseRunId != null))) {
    throw new SfProjectCopyError('/source_80ec6538b64f8bd45d1826a7', '所选运行授权必须匹配这次新运行或重跑。')
  }
  if (resumeAuthority && input.resumeRunId == null) throw new SfProjectCopyError('/source_22a399deb1e98eb08be5d00e', '续跑授权必须绑定原生运行断点。')
  const { authorizeFieldDispatch, assertMayPersist } = startAuthority ?? resumeAuthority ?? {}
  const scope = await resolveScopeLike(input.flow.projectId)
  const storedFlow = await db.nodeFlows.get(input.flow.id)
  if (!storedFlow || !await assertRecordInScope(scope, 'nodeFlows', storedFlow, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_3fef58c699a20ddea6f68d72", '节点图不存在或不属于当前作品。')
  }
  const graph = parseAuthoringGraph(input.flow.graphJson)
  const restoring = input.resumeRunId == null ? null : await db.nodeRuns.get(input.resumeRunId)
  const targetNodeId = input.targetNodeId ?? parseAuthoringExecutionPlan(restoring?.executionPlanJson)?.targetNodeId
  const issues = describeAuthoringGraphIssues(authoringExecutionSubgraph(graph, targetNodeId))
  if (issues.length) throw authoringGraphFailure(issues)
  let ordered = topologicalAuthoringOrder(graph, targetNodeId)
  if (input.runNodeIds) ordered = ordered.filter(node => input.runNodeIds?.has(node.id))
  if (!ordered.length) throw new SfProjectCopyError("/source_fbc3ecc2afbd1d25b60baa99", '本次执行计划没有需要运行的节点。')
  await assertAuthoringWorkProductEntryV1(scope)
  const now = Date.now()
  let plan = buildAuthoringExecutionPlan({
    graph,
    targetNodeId,
    runNodeIds: input.runNodeIds,
  })
  let snapshots: AuthoringRunSnapshotMap = {}
  let candidates: AuthoringCandidateMap = {}
  let run: NodeRunRecord
  let runId: number
  let resumedSourceProof: { before: NodeRunRecord; assertCurrent: () => Promise<void> } | undefined

  if (input.resumeRunId != null) {
    const existing = await db.nodeRuns.get(input.resumeRunId)
    if (!existing || existing.flowId !== input.flow.id
      || !await assertRecordInScope(scope, 'nodeRuns', existing, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_cbc1b5dac497eba31ba3592a", '要恢复的运行记录不存在或不属于当前节点图。')
    }
    ;({ ordered, plan, snapshots, candidates } = prepareAuthoringResumeV1({ run: existing, graph, storedFlow, worldGroupId: input.flow.worldGroupId ?? null }))
    if (resumeAuthority && ordered.some(node => authoringNodeRequiresModel(node)
      && (!authorizeFieldDispatch || !supportsAuthoringModelApprovalV1(node)))) throw new SfProjectCopyError('/source_9c1a272f8a9d82cc0ba1a1e4', '待续跑节点需要对应的模型授权。')

    if (plan.instructionLanguage) assertNodeExecutionInstructionsCurrentV1(plan.instructionLanguage)
    if (plan.contextLanguage) {
      await prepareNodeContextLocaleV1(plan.contextLanguage.locale)
      assertCurrentNodeContextLanguageV1(plan.contextLanguage)
    }
    if (plan.storyArcInstructionLanguage && ordered.some(node => ['story.arc', 'continuity.storyline'].includes(node.templateId))) await assertCurrentStoryArcInstructionLanguageV1(plan.storyArcInstructionLanguage)
    if (plan.proseInstructionLanguage !== undefined && ordered.some(node => node.templateId === 'chapter.prose')) await assertCurrentProseInstructionLanguageV1(plan.proseInstructionLanguage)
    if (plan.systemTextLanguage) assertNodeSystemTextLanguageCurrentV1(plan.systemTextLanguage)
    if (plan.detailInstructionLanguage && ordered.some(node => node.templateId === 'outline.plan')) {
      try { await assertCurrentEnhancedDetailInstructionLanguageV1(plan.detailInstructionLanguage) }
      catch (error) {
        if (error instanceof DetailGenerationChangedErrorV1) throw new DetailNodeErrorV1(plan.detailInstructionLanguage.locale, 'changed')
        throw error
      }
    }
    // Check only the saved prefix consumed by the pending branch. Rereading
    // Canon/Prompt fingerprints is local work; stale history cannot become a
    // verified input or trigger a new paid upstream run on resume.
    const pending = new Set(plan.pendingNodeIds)
    const reused = new Set<string>()
    for (const node of ordered) {
      for (const upstream of authoringExecutionSubgraph(graph, node.id).nodes) {
        if (!pending.has(upstream.id)) reused.add(upstream.id)
      }
    }
    const verifyReusedSources = reused.size ? async (liveFlow: NodeFlow) => {
      const freshness = await inspectAuthoringGraphFreshness({ flow: liveFlow, scope, snapshots, candidates })
      for (const node of graph.nodes.filter(item => reused.has(item.id))) {
        const candidate = candidates[node.id], snapshot = snapshots[node.id], current = freshness[node.id]
        const sourceNode = node.templateId === 'control.prompt' || (node.binding?.mode === 'live' && node.binding.ref)
          || AUTHORING_NODE_BY_ID.get(node.templateId)?.capability === 'read-canon'
        const sourceProofMissing = sourceNode && (!snapshot?.sourceHash
          || candidate?.signature?.executorVersion !== 'FLOW-3B.2' || candidate.signature.sourceHash !== snapshot.sourceHash)
        if (!candidate || !snapshot || sourceProofMissing || candidate.status === 'rejected'
          || candidate.status === 'stale' || candidateNeedsAuthorRepair(candidate) || current?.status !== 'fresh') {
          throw ((sfErrorP02) => new SfProjectCopyError("/source_372acd862d5959fcbc800f2a", `断点上游“${sfErrorP02}”的来源、候选或证据已变化；旧断点已保留，请核对资料后开始新的运行。`, {p0: sfErrorP02}))(`${(node.title)}`)
        }
      }
    } : undefined
    if (verifyReusedSources) await verifyReusedSources(storedFlow)
    await beginAuthoringResumeV1({ scope, flowId: input.flow.id, worldGroupId: input.flow.worldGroupId ?? null,
      expected: existing, ordered, plan, now, verifyReusedSources, authority: resumeAuthority })
    if (verifyReusedSources) {
      const identity = { scope, flowId: input.flow.id, worldGroupId: input.flow.worldGroupId ?? null,
        runId: existing.id!, graphHash: plan.graphHash }
      resumedSourceProof = { before: existing, assertCurrent: () => db.transaction('r', authoringResumeTables(true), async () => {
        const { current, flow } = await readOwnedAuthoringResumeV1(identity)
        if (current.status !== 'running') throw new SfProjectCopyError("/source_2af50558e97498f929c3bab7", '原断点已停止；未继续生产。')
        await verifyReusedSources(flow)
      }) }
    }
    for (const node of ordered) {
      if (candidates[node.id]?.status === 'blocked') delete candidates[node.id]
    }
    runId = existing.id!
    run = { ...existing, status: 'running', updatedAt: now, completedAt: null, executionPlanJson: JSON.stringify(plan) }
  } else {
    // Load language resources before opening the authorized write transaction.
    if (ordered.some(node => node.systemTextV1?.config?.request)) {
      for (const node of ordered) authoringNodeRequestV1(node, locale)
      plan = { ...plan, systemTextLanguage: captureNodeSystemTextLanguageV1(locale) }
    }
    if (ordered.some(node => node.templateId === 'outline.plan')) {
      plan = { ...plan, detailInstructionLanguage: await captureEnhancedDetailInstructionLanguageV1(locale) }
    }
    plan = { ...plan, instructionLanguage: captureNodeExecutionInstructionLanguageV1(locale) }
    if (ordered.some(node => node.binding?.mode === 'live' || AUTHORING_NODE_BY_ID.get(node.templateId)?.reads?.sourceKeys?.length)) {
      await prepareNodeContextLocaleV1(locale)
      plan = { ...plan, contextLanguage: captureNodeContextLanguageV1(locale) }
    }
    if (ordered.some(node => ['story.arc', 'continuity.storyline'].includes(node.templateId))) plan = { ...plan, storyArcInstructionLanguage: await captureStoryArcInstructionLanguageV1(locale) }
    if (ordered.some(node => node.templateId === 'chapter.prose')) plan = { ...plan, proseInstructionLanguage: await captureProseInstructionLanguageV1(locale) }
    const capturedLanguage = {
      instructionLanguage: plan.instructionLanguage,
      ...(plan.systemTextLanguage && { systemTextLanguage: plan.systemTextLanguage }),
      ...(plan.contextLanguage && { contextLanguage: plan.contextLanguage }),
      ...(plan.detailInstructionLanguage && { detailInstructionLanguage: plan.detailInstructionLanguage }),
      ...(plan.storyArcInstructionLanguage && { storyArcInstructionLanguage: plan.storyArcInstructionLanguage }),
      ...(plan.proseInstructionLanguage && { proseInstructionLanguage: plan.proseInstructionLanguage }),
    }
    const prepareRow = async (flow: NodeFlow, transaction?: Transaction) => {
      if (input.baseRunId != null) {
        const runs = transaction?.table<NodeRunRecord, number>(db.nodeRuns.name) ?? db.nodeRuns
        const base = await runs.get(input.baseRunId)
        if (!base) throw new SfProjectCopyError("/source_829c595b94b1902a9d13e1e9", '过期重跑基线不存在或不属于当前节点图。')
        const prepared = await prepareAuthoringRerunV1({ scope, flow, base, graph, targetNodeId,
          runNodeIds: input.runNodeIds, selection: startAuthority?.rerun?.selection })
        startAuthority?.rerun?.assertReviewed(base, prepared)
        ;({ snapshots, candidates, ordered } = prepared)
        plan = { ...prepared.plan, ...capturedLanguage }
        if (!ordered.length) throw new SfProjectCopyError("/source_fbc3ecc2afbd1d25b60baa99", '本次执行计划没有需要运行的节点。')
      }
      return stampNewRecord(scope, 'nodeRuns', {
        projectId: input.flow.projectId, flowId: input.flow.id, status: 'running',
        inputSnapshotsJson: JSON.stringify(snapshots), nodeResultsJson: JSON.stringify(candidates),
        executionPlanJson: JSON.stringify(plan), graphSnapshotJson: safeAuthoringGraphJson(input.flow.graphJson),
        startedAt: now, updatedAt: now, completedAt: null,
      } as NodeRunRecord, { owner: 'work' })
    }
    if (startAuthority) {
      const tables = startAuthority.rerun ? [...new Set([...authoringResumeTables(true), db.snapshots])]
        : scopeTransactionTables(db.nodeFlows, db.nodeRuns, db.snapshots)
      run = await db.transaction('rw', tables, async transaction => {
        const current = await db.nodeFlows.get(input.flow.id!)
        if (!current || !await assertRecordInScope(scope, 'nodeFlows', current, { owner: 'work' })
          || input.signal?.aborted) throw new SfProjectCopyError('/source_59a8628cab46907593e9d409', '原生节点图或运行授权已变化。')
        await startAuthority.assertCurrent(current, transaction)
        const row = await prepareRow(current, transaction)
        if (ordered.some(node => authoringNodeRequiresModel(node)
          && (!authorizeFieldDispatch || !supportsAuthoringModelApprovalV1(node)))) throw new SfProjectCopyError('/source_6e05053ea26b08c639600a3d', '所选节点需要对应的模型授权。')
        const runs = transaction.table<NodeRunRecord, number>(db.nodeRuns.name)
        const id = await runs.add(row)
        const saved = await runs.get(id)
        if (!saved || saved.flowId !== current.id || saved.executionPlanJson !== JSON.stringify(plan)
          || !await assertRecordInScope(scope, 'nodeRuns', saved, { owner: 'work' })) throw new SfProjectCopyError('/source_8f0707566631a71b4d4f3abb', '原生节点运行未能回读。')
        await startAuthority.recordStarted(saved, transaction, { ...capturedLanguage, createdAt: plan.createdAt })
        return saved
      })
      runId = run.id!
    } else {
      const row = await prepareRow(input.flow)
      runId = await db.nodeRuns.add(row) as number
      run = { ...row, id: runId }
    }
  }
  const emit = (nextRun: NodeRunRecord) => input.onUpdate?.({ run: nextRun, snapshots: { ...snapshots }, candidates: { ...candidates } })
  control.register(scope, input.flow.id, runId)
  emit(run)
  if (resumedSourceProof) {
    try { await resumedSourceProof.assertCurrent() }
    catch (cause) {
      // Nothing downstream has consumed this claim yet. Restore only our
      // exact transition; never overwrite a later revision from another owner.
      const before = resumedSourceProof.before
      const restored = await db.transaction('rw', scopeTransactionTables(db.nodeRuns), async () => {
        const current = await db.nodeRuns.get(runId)
        if (!current || canonicalStringify(current) !== canonicalStringify(run)
          || !await assertRecordInScope(scope, 'nodeRuns', current, { owner: 'work' })) return false
        await db.nodeRuns.put(before)
        return true
      })
      if (restored) {
        ;({ snapshots, candidates } = parseRunMaps(before))
        emit(before)
      }
      throw cause
    }
  }

  for (const node of ordered) {
    if (input.signal?.aborted) break
    const inputs = incomingFor(graph, node, candidates)
    if (inputs.some(item => candidates[item.sourceNodeId]?.status === 'rejected' || candidateNeedsAuthorRepair(candidates[item.sourceNodeId]))) {
      const completedAt = Date.now()
      candidates[node.id] = { nodeId: node.id, status: 'blocked', output: '', semantic: 'any', errors: [getProjectCopy().text('/source_fc5249753559d4fd4275db5a')], createdAt: completedAt }
      await persistAuthoringRun(runId, 'failed', snapshots, candidates, plan, completedAt)
      const failed = { ...run, status: 'failed' as const, updatedAt: completedAt, completedAt, executionPlanJson: JSON.stringify(plan) }
      emit(failed)
      return { run: failed, snapshots, candidates }
    }
    const priorSnapshot = snapshots[node.id]
    const guardedDraft = node.templateId === 'processor.free-generation' || characterSupplementAuthoringNodeV1(node)
      || characterProfileAuthoringNodeV1(node) || storyArcAuthoringNodeV1(node) || outlineAuthoringNodeV1(node) || proseAuthoringNodeV1(node)
      || detailAuthoringNodeV1(node) || factAuthoringNodeV1(node)
      || organizationAuthoringNodeV1(node) || experimentalAuthoringNodeV1(node)
      ? assertMayPersist : undefined
    snapshots[node.id] = {
      nodeId: node.id,
      nodeTitle: node.title,
      config: structuredClone(node.config),
      inputs,
      totalTokens: inputs.reduce((total, item) => total + item.tokens, 0),
      sourceKeys: AUTHORING_NODE_BY_ID.get(node.templateId)?.reads?.sourceKeys,
    }
    try {
      if (plan.systemTextLanguage) {
        assertNodeSystemTextLanguageCurrentV1(plan.systemTextLanguage)
        snapshots[node.id].nodeTitle = authoringNodeTitleV1(node, plan.systemTextLanguage.locale)
        snapshots[node.id].effectiveConfig = { ...structuredClone(node.config),
          ...(typeof node.config.request === 'string' ? { request: authoringNodeRequestV1(node, plan.systemTextLanguage.locale) } : {}) }
      }
      const template = AUTHORING_NODE_BY_ID.get(node.templateId)
      const action = template ? authoringDomainActionBindingV1(template) : null
      if (action?.mode === 'formal-domain-action'
        && (action.actionId === 'worldview-field-copilot' || action.actionId === 'story-core-field-copilot')) {
        await persistFieldNodeInputSnapshot({ scope, flowId: input.flow.id, runId, node, snapshots })
      }
      const executed = await executeNode({
        node,
        inputs,
        projectId: input.flow.projectId,
        scope,
        worldGroupId: input.flow.worldGroupId ?? null,
        signal: input.signal,
        nodeRunId: runId,
        assertResumeSourcesCurrent: resumedSourceProof?.assertCurrent,
        ...(node.templateId === 'outline.plan' && plan.detailInstructionLanguage ? { detailInstructionLanguage: plan.detailInstructionLanguage } : {}),
        ...(plan.systemTextLanguage ? { systemTextLanguage: plan.systemTextLanguage } : {}),
        ...(plan.instructionLanguage ? { instructionLanguage: plan.instructionLanguage } : {}),
        ...(plan.contextLanguage ? { contextLanguage: plan.contextLanguage } : {}),
        ...(['story.arc', 'continuity.storyline'].includes(node.templateId) && plan.storyArcInstructionLanguage ? { storyArcInstructionLanguage: plan.storyArcInstructionLanguage } : {}),
        ...(node.templateId === 'chapter.prose' && plan.proseInstructionLanguage !== undefined ? { proseInstructionLanguage: plan.proseInstructionLanguage } : {}),
        authorizeFieldDispatch: authorizeFieldDispatch && ((config, index, target) => target
          ? authorizeFieldDispatch(node, config, index, target) : authorizeFieldDispatch(node, config, index)),
        assertMayPersist,
      })
      const targetFingerprint = await readAuthoringTargetFingerprint({
        node,
        projectId: input.flow.projectId,
        scope,
        worldGroupId: input.flow.worldGroupId ?? null,
      })
      snapshots[node.id].sourceHash = executed.sourceHash
      snapshots[node.id].sourceKeys = executed.sourceKeys ?? snapshots[node.id].sourceKeys
      snapshots[node.id].sourceEvidence = executed.sourceEvidence
      const signature: AuthoringRunSignature = {
        nodeConfigHash: hashAuthoringText(JSON.stringify(authoringConfigSignatureInputV1(node))),
        upstreamHash: inputSignature(inputs),
        sourceHash: executed.sourceHash ?? hashAuthoringText(''),
        ...(!targetFingerprint?.ambiguous && targetFingerprint?.hash ? { targetHash: targetFingerprint.hash } : {}),
        promptVersion: AUTHORING_NODE_BY_ID.get(node.templateId)?.promptModuleKey,
        aiPresetId: stringConfig(node, 'aiPresetId') || undefined,
        executorVersion: 'FLOW-3B.2',
      }
      const selectedArtifact = executed.creativeArtifacts?.[0]
      const reliabilityBlocked = selectedArtifact?.status === 'manual-repair'
        || selectedArtifact?.status === 'blocked'
      const candidate: AuthoringCandidate = {
        nodeId: node.id,
        status: node.binding?.mode === 'live' ? 'adopted' : reliabilityBlocked ? 'blocked' : 'candidate',
        output: executed.output,
        ...(executed.variants ? { variants: executed.variants } : {}),
        ...(executed.originalModelResponses ? { originalModelResponses: executed.originalModelResponses } : {}),
        ...(executed.creativeArtifacts ? {
          creativeArtifacts: executed.creativeArtifacts,
          selectedVariantIndex: 0,
        } : {}),
        ...('domain' in executed ? { domain: executed.domain } : {}),
        semantic: executed.semantic,
        signature,
        ...(reliabilityBlocked ? {
          errors: selectedArtifact.issues.map(issue => issue.message),
        } : {}),
        createdAt: Date.now(),
      }
      const nextPlan = {
        ...plan,
        completedNodeIds: Array.from(new Set([...plan.completedNodeIds, node.id])),
        pendingNodeIds: plan.pendingNodeIds.filter(nodeId => nodeId !== node.id),
      }
      if (guardedDraft) {
        if (input.signal?.aborted && selectedArtifact?.issues.some(issue => issue.code === CREATIVE_REPAIR_PRE_DISPATCH_CANCELLED_V1)) break
        const status = reliabilityBlocked ? 'failed' : 'running'
        const completedAt = reliabilityBlocked ? Date.now() : null
        await db.transaction('rw', scopeTransactionTables(db.nodeRuns), async transaction => {
          await guardedDraft(transaction)
          await persistAuthoringRun(runId, status, snapshots, { ...candidates, [node.id]: candidate }, nextPlan, completedAt, { transaction })
          await guardedDraft(transaction)
        })
        candidates[node.id] = candidate
        plan = nextPlan
        const saved: NodeRunRecord = { ...run, status, updatedAt: Date.now(), completedAt, executionPlanJson: JSON.stringify(plan) }
        emit(saved)
        if (reliabilityBlocked) return { run: saved, snapshots, candidates }
        continue
      }
      candidates[node.id] = candidate
      plan = nextPlan
      // Keep the first received artifact and finish through the existing
      // cancelled/paused path when a repair never left the local process.
      if (input.signal?.aborted && selectedArtifact?.issues.some(
        issue => issue.code === CREATIVE_REPAIR_PRE_DISPATCH_CANCELLED_V1,
      )) break
      if (reliabilityBlocked) {
        const completedAt = Date.now()
        await persistAuthoringRun(runId, 'failed', snapshots, candidates, plan, completedAt)
        const failed = {
          ...run,
          status: 'failed' as const,
          updatedAt: completedAt,
          completedAt,
          executionPlanJson: JSON.stringify(plan),
        }
        emit(failed)
        return { run: failed, snapshots, candidates }
      }
      await persistAuthoringRun(runId, 'running', snapshots, candidates, plan, null)
      emit({ ...run, updatedAt: Date.now(), executionPlanJson: JSON.stringify(plan) })
    } catch (error) {
      if (fieldProducerNodeV1(node)) {
        try {
          const retained = await retainPaidFieldPrefixV1({ scope, runId, node, error, signal: input.signal, control })
          if (retained) { input.onUpdate?.(retained); return retained }
        } catch (recoveryFailure) {
          throw Object.assign(new Error(Array.from(new Set([nodeExecutionErrorTextV1(plan.instructionLanguage?.locale ?? locale, error),
            nodeExecutionErrorTextV1(plan.instructionLanguage?.locale ?? locale, recoveryFailure)])).join('\n')), {
            cause: error, persistenceFailures: [recoveryFailure],
          })
        }
      }
      if (guardedDraft) {
        if (priorSnapshot) snapshots[node.id] = priorSnapshot
        else delete snapshots[node.id]
      }
      if (input.signal?.aborted) break
      candidates[node.id] = {
        nodeId: node.id,
        status: 'blocked',
        output: '',
        semantic: AUTHORING_NODE_BY_ID.get(node.templateId)?.outputs[0]?.semantic ?? 'any',
        errors: [nodeExecutionErrorTextV1(plan.instructionLanguage?.locale ?? locale, error)],
        createdAt: Date.now(),
      }
      const completedAt = Date.now()
      await persistAuthoringRun(runId, 'failed', snapshots, candidates, plan, completedAt)
      const failed = { ...run, status: 'failed' as const, updatedAt: completedAt, completedAt, executionPlanJson: JSON.stringify(plan) }
      emit(failed)
      return { run: failed, snapshots, candidates }
    }
  }

  const completedAt = Date.now()
  const status = input.signal?.aborted
    ? input.signal.reason === 'paused' ? 'paused' : 'cancelled'
    : 'completed'
  await persistAuthoringRun(runId, status, snapshots, candidates, plan, completedAt, { stopReceipt: control.stopReceipt(status, completedAt, plan.pendingNodeIds) })
  const completed = { ...run, status: status as NodeRunRecord['status'], updatedAt: completedAt, completedAt, executionPlanJson: JSON.stringify(plan) }
  emit(completed)
  return { run: completed, snapshots, candidates }
}
