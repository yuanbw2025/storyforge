import { getProjectCopy } from '../../i18n/project-copy-browser'
import { formatProjectCopyText, ProjectCopyDiagnosticError, ProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertCurrentProseInstructionLanguageV1 } from '../../i18n/prose-authoring'
import { parseProseInstructionLanguageV1, ProseInstructionErrorV1, type ProseInstructionLanguageV1 } from '../../i18n/prose-authoring-source'
import { parseStoryArcInstructionLanguageV1, StoryArcInstructionErrorV1, type StoryArcInstructionLanguageV1 } from '../../i18n/story-arc-generation-source'
import { assertCurrentNodeContextLanguageV1 } from '../../i18n/node-context'
import { parseNodeContextLanguageV1, NodeContextLanguageErrorV1, type NodeContextLanguageV1 } from '../../i18n/node-context-source'
import { authoringNodeRequestV1, assertNodeSystemTextLanguageCurrentV1, type NodeSystemTextLanguageV1 } from '../../i18n/node-defaults'
import { nodeExecutionTranslatorV1, parseNodeExecutionInstructionLanguageV1, assertNodeExecutionInstructionsCurrentV1, NodeExecutionInstructionErrorV1, type NodeExecutionInstructionLanguageV1 } from '../../i18n/node-execution'
import { authoringTemplatePresentation } from '../../i18n/node-catalog'
import { captureCharacterInstructionLanguageV1 } from '../../i18n/character-authoring'
import { prepareWorldFieldGenerationLocale } from '../../i18n/world-field-generation'
import type { LangCode } from '../../i18n/catalog'
import Dexie, { type Table, type Transaction } from 'dexie'
import { modelDispatchWasCancelledV1, ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import {
  adoptCharacterCopilotCandidate,
  characterProfileModelRouteV1,
  parseCharacterCandidateDraft,
  prepareCharacterCopilot,
} from '../agent/character-copilot'
import {
  WORLDVIEW_AGENT_FIELDS,
  adoptRestoredWorldviewFieldCandidate,
  formatWorldviewFieldGenerationRequestV1,
  prepareWorldviewFieldCopilot,
  type WorldviewAgentField,
} from '../agent/worldview-field-copilot'
import {
  STORY_CORE_FIELDS,
  adoptRestoredStoryCoreCandidate,
  formatStoryCoreGenerationRequestV1,
  prepareStoryCoreCopilot,
  type StoryCoreField,
} from '../agent/story-core-copilot'
import {
  adoptRestoredCharacterSupplementCandidateV1,
  characterSupplementModelRouteV1,
  prepareCharacterSupplementCopilotV1,
} from '../agent/character-supplement-copilot'
import {
  adoptRestoredStoryArcCandidate,
  prepareStoryArcCopilot,
  runStoryArcCreativeReliabilityV1,
  storyArcModelRouteV1,
} from '../agent/story-arc-copilot'
import {
  adoptCharacterRelationshipCandidateV1,
  generateCharacterRelationshipCandidateV1,
} from '../agent/run/character-relationship-durable'
import {
  CHARACTER_DIMENSIONS,
  type CharacterDimensionKey,
} from '../character/character-dimensions'
import { hashCanonicalValue } from '../agent/run/hash'
import {
  prepareOutlineCopilot,
  adoptRestoredOutlineCandidate,
  outlineCopilotModelRouteV1,
  runOutlineCreativeReliabilityV1,
  type OutlineCopilotMode,
} from '../agent/outline-copilot'
import {
  prepareProseCopilot,
  adoptRestoredProseCandidate,
  proseCopilotModelRouteV1,
  runProseCreativeReliabilityV1,
  type ProseCopilotOperation,
} from '../agent/prose-copilot'
import { buildEnhancedDetailPrompt } from '../ai/adapters/detail-scene-adapter'
import { restoreEnhancedDetailInstructionsV1, assertDetailSceneInstructionsCurrentV1 } from '../../i18n/detail-generation'
import { detailGenerationTranslatorV1, parseDetailInstructionLanguageV1, DetailGenerationChangedErrorV1, DetailNodeErrorV1, type DetailInstructionLanguageV1 } from '../../i18n/detail-generation-source'
import { createDetailedOutlineCreativeArtifactV1 } from '../agent/detailed-outline-copilot'
import {
  type CreativeArtifactV1,
  type CreativeQualityModeV1,
} from '../agent/creative-reliability'
import { buildNarrativeBriefV1, formatNarrativeBriefForPromptV1 } from '../agent/narrative-brief'
import {
  isChapterOrganizationCurrent,
  persistChapterOrganizationCandidate,
  adoptChapterOrganizationSelection,
  selectAllChapterOrganizationCandidates,
  type ChapterOrganizationCandidate,
} from '../agent/chapter-organization'
import { AgentTeamBudgetTracker, type AgentTeamBudgetProfile } from '../agent/team-budget'
import { hashChapterText, normalizeChapterText } from '../ai/chapter-memory/text-normalization'
import {
  parseCanonicalFactCandidateDraftV1,
  parseFactExtractResult,
} from '../ai/adapters/fact-extract-adapter'
import { adoptFactCandidates } from '../fact-ledger/fact-ledger'
import { adoptChapterOutlineWorkshopResult } from '../outline/adopt-workshop'
import { captureWorkspaceContentRevisionV1, contentRevisionTableSpecsV1, verifyWorkspaceContentRevisionV1, type WorkspaceContentRevisionVectorV1 } from '../authoring/content-revision'
import { adoptionTransactionTablesV1 } from '../registry/adopt'
import { assembleContext } from '../registry/assemble-context'
import { db } from '../db/schema'
import type { AIConfig, Chapter, Character, DetailedOutline, Foreshadow, OutlineNode, WorkspaceScope } from '../types'
import type { AdoptResult } from '../registry/types'
import { AUTHORING_NODE_BY_ID } from './catalog'
import {
  readAuthoringCanonBinding,
  resolveAuthoringBoundRecordId,
  type AuthoringSourceEvidenceV1,
} from './bindings'
import { chapterNodeContextPolicy, readFactNodeSource, readOrganizationNodeSource } from './chapter-source'
import type {
  AuthoringCandidateDomain,
  AuthoringInputEnvelope,
  AuthoringModelTargetV1,
  AuthoringNodeInstance,
  AuthoringSemantic,
} from './contracts'
import { assertRecordInScope, assertWorkContentRevisionRowInTransactionV1, readOwnedRows, readWorkContentRevisionRowsInTransactionV1, resolveScopeLike, scopeTransactionTables } from '../workspace/scope'
import { executeQualityAuthoringNodeV1, executeQualityRevisionAuthoringNodeV1, adoptQualityAuthoringRevisionV1 } from './quality-execution'
import { createNodeFieldProducerV1 } from './field-producer'

export interface DomainExecutionResult {
  output: string
  variants?: string[]
  creativeArtifacts?: CreativeArtifactV1[]
  sourceKeys?: string[]
  sourceHash?: string
  sourceEvidence?: AuthoringSourceEvidenceV1
  semantic: AuthoringSemantic
  domain: AuthoringCandidateDomain
}

export interface DomainExecutionInput {
  node: AuthoringNodeInstance
  inputs: AuthoringInputEnvelope[]
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  aiConfig: AIConfig
  creativeReliability?: {
    qualityMode: CreativeQualityModeV1
    budgetProfile: AgentTeamBudgetProfile
  }
  signal?: AbortSignal
  /** Actual registered correlation; never used as an AgentRun identity. */
  nodeRunId?: number
  assertResumeSourcesCurrent?: () => Promise<void>
  detailInstructionLanguage?: DetailInstructionLanguageV1
  systemTextLanguage?: NodeSystemTextLanguageV1
  instructionLanguage?: NodeExecutionInstructionLanguageV1
  storyArcInstructionLanguage?: StoryArcInstructionLanguageV1
  proseInstructionLanguage?: ProseInstructionLanguageV1
  contextLanguage?: NodeContextLanguageV1
  authorizeFieldDispatch?: (config: AIConfig, variantIndex: number, target?: AuthoringModelTargetV1) => Promise<void>
  assertMayPersist?: (transaction?: Transaction) => Promise<void>
}

async function resolveDomainScope(input: Pick<DomainExecutionInput, 'projectId' | 'scope'>): Promise<WorkspaceScope> {
  return input.scope ?? resolveScopeLike(input.projectId)
}

function configText(node: AuthoringNodeInstance, key: string): string {
  return typeof node.config[key] === 'string' ? String(node.config[key]).trim() : ''
}

function configNumber(node: AuthoringNodeInstance, key: string, fallback: number): number {
  const value = node.config[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function inputControl(inputs: AuthoringInputEnvelope[], semantic: string): string {
  return inputs.find(input => input.semantic === semantic)?.content.trim() ?? ''
}

function nonControlInput(inputs: AuthoringInputEnvelope[], locale: LangCode = 'zh-CN'): string {
  const t = nodeExecutionTranslatorV1(locale)
  return inputs
    .filter(input => input.state !== 'control' && input.content.trim())
    .map(input => t('inputSection', { port: input.targetPortId, semantic: input.semantic, content: input.content.trim() }))
    .join('\n\n')
}

const executionLocale = (input: DomainExecutionInput) => input.instructionLanguage?.locale ?? input.storyArcInstructionLanguage?.locale ?? input.proseInstructionLanguage?.locale ?? input.contextLanguage?.locale ?? 'zh-CN'
const executionText = (input: DomainExecutionInput) => nodeExecutionTranslatorV1(executionLocale(input))
function executionLabel(input: DomainExecutionInput): string {
  return input.instructionLanguage ? authoringTemplatePresentation(executionLocale(input), input.node.templateId).label
    : AUTHORING_NODE_BY_ID.get(input.node.templateId)?.label ?? registeredSingleField(input)
}

function requestFor(node: AuthoringNodeInstance, fallback: string): string {
  return configText(node, 'request') || fallback
}

function profileForBudget(value: number): 'lean' | 'balanced' | 'full' {
  if (value <= 14_000) return 'lean'
  if (value <= 32_000) return 'balanced'
  return 'full'
}

function organizationBudgetProfile(value: number): AgentTeamBudgetProfile {
  if (value <= 14_000) return 'economy'
  if (value <= 32_000) return 'balanced'
  return 'expanded'
}

function creativeReliabilitySettings(input: DomainExecutionInput) {
  return input.creativeReliability ?? {
    qualityMode: 'balanced' as const,
    budgetProfile: 'balanced' as const,
  }
}

function registeredSingleField(input: DomainExecutionInput): string {
  const fields = AUTHORING_NODE_BY_ID.get(input.node.templateId)?.writes?.fields ?? []
  if (fields.length !== 1) throw ((sfErrorP04) => new SfProjectCopyError("/source_17e7f6df2faa66c0b7f5076c", `节点 ${sfErrorP04} 缺少唯一字段写回契约。`, {p0: sfErrorP04}))(`${(input.node.templateId)}`)
  return fields[0]!
}

async function domainBinding(input: DomainExecutionInput) {
  const scope = await resolveDomainScope(input)
  return readAuthoringCanonBinding({
    ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}),
    node: input.node,
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    contextBudget: typeof input.node.config.contextBudget === 'number'
      ? input.node.config.contextBudget
      : undefined,
  })
}

async function executeWorldviewField(input: DomainExecutionInput, sourceNode: AuthoringNodeInstance): Promise<DomainExecutionResult> {
  if (input.instructionLanguage) await prepareWorldFieldGenerationLocale(input.instructionLanguage.locale)
  const count = generationCount(input.node, input.inputs)
  if (input.nodeRunId == null) throw new SfProjectCopyError("/source_4b11c5312c8c8650d3089b16", '正式世界观节点需要真实 NodeRun；未发送模型请求。')
  let producer: ReturnType<typeof createNodeFieldProducerV1> | undefined
  const scope = await resolveDomainScope(input)
  const targetField = registeredSingleField(input)
  if (!WORLDVIEW_AGENT_FIELDS.includes(targetField as WorldviewAgentField)) {
    throw ((sfErrorP03, sfErrorP13) => new SfProjectCopyError("/source_0eb59fa05b361e55c9352533", `世界观节点 ${sfErrorP03} 的字段 ${sfErrorP13} 未登记为可生成字段。`, {p0: sfErrorP03, p1: sfErrorP13}))(`${(input.node.templateId)}`, `${(targetField)}`)
  }
  const field = targetField as WorldviewAgentField
  const prepared = await prepareWorldviewFieldCopilot({
    ...(input.instructionLanguage ? { instructionLocale: input.instructionLanguage.locale } : {}),
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    authorRequest: formatWorldviewFieldGenerationRequestV1({
      ...(input.instructionLanguage ? { locale: input.instructionLanguage.locale } : {}),
      field,
      mode: 'expand',
      hint: requestFor(input.node, executionText(input)('generateField', { label: executionLabel(input) })),
    }),
    supplementalContext: nonControlInput(input.inputs, executionLocale(input)),
    routingCategory: AUTHORING_NODE_BY_ID.get(input.node.templateId)?.promptModuleKey,
    contextProfile: profileForBudget(contextBudget(input.node, input.inputs, 28_500)),
    configOverride: input.aiConfig,
    generationOverrides: generationOverrides(input.node, input.inputs),
    signal: input.signal,
  }, { runModel: (assertCurrent, ...args) => {
    if (!producer) throw new SfProjectCopyError("/source_2a5667849d879d8991c0d6c3", '世界观候选尚未绑定真实生产槽位。')
    return producer.runModel(assertCurrent, ...args)
  } })
  if (prepared.targetField !== field) throw new SfProjectCopyError("/source_d50c3b4bf7bacc16b873ba5a", '世界观节点与字段 Copilot 解析出的目标不一致。')
  const binding = await domainBinding(input)
  const variants: string[] = []
  const creativeArtifacts: CreativeArtifactV1[] = []
  const domain: Extract<AuthoringCandidateDomain, { kind: 'worldview-field' }> = { kind: 'worldview-field', targetField: field, snapshot: prepared.snapshot }
  for (let index = 0; index < count; index += 1) {
    producer = createNodeFieldProducerV1({ scope, worldGroupId: input.worldGroupId, nodeRunId: input.nodeRunId,
      ...(input.instructionLanguage ? { instructionLocale: input.instructionLanguage.locale } : {}),
      node: sourceNode, variantIndex: index, family: 'worldview', targetField: field,
      assembled: prepared.input.assembled, gateway: prepared.contextGatewayExecution, targetSnapshot: prepared.snapshot,
      assertResumeSourcesCurrent: input.assertResumeSourcesCurrent, authorizeFieldDispatch: input.authorizeFieldDispatch })
    try {
      const payload = await prepared.node.run(prepared.prepared.messages)
      const gate = await prepared.node.gate?.(payload)
      if (gate?.status !== 'pass') throw new ProjectCopyDiagnosticError(gate?.issues.map(issue => issue.message).join('；') || new ProjectCopyText('/source_b935822d8e94d474c2ed0f72', '原字段候选硬校验未通过。'))
      const sealed = await producer.sealCandidate({ payload, domain, sourceBinding: binding,
        qualityMode: creativeReliabilitySettings(input).qualityMode })
      variants.push(sealed.output)
      creativeArtifacts.push(sealed.artifact)
    } catch (error) { return producer.fail(error) }
  }
  return {
    output: variants[0] ?? '',
    variants,
    creativeArtifacts,
    semantic: input.node.outputs[0]?.semantic ?? 'world.setting',
    sourceKeys: binding.sourceKeys,
    sourceHash: binding.sourceHash,
    sourceEvidence: binding,
    domain,
  }
}

async function executeStoryCoreField(input: DomainExecutionInput, sourceNode: AuthoringNodeInstance): Promise<DomainExecutionResult> {
  const count = generationCount(input.node, input.inputs)
  if (input.nodeRunId == null) throw new SfProjectCopyError("/source_f4e4078c0a0bda8fb59ca413", '正式故事核心节点需要真实 NodeRun；未发送模型请求。')
  let producer: ReturnType<typeof createNodeFieldProducerV1> | undefined
  const scope = await resolveDomainScope(input)
  const targetField = registeredSingleField(input)
  if (!STORY_CORE_FIELDS.includes(targetField as StoryCoreField)) {
    throw ((sfErrorP02, sfErrorP12) => new SfProjectCopyError("/source_8f82920d2679dc85876c3ee9", `故事节点 ${sfErrorP02} 的字段 ${sfErrorP12} 未登记为可生成字段。`, {p0: sfErrorP02, p1: sfErrorP12}))(`${(input.node.templateId)}`, `${(targetField)}`)
  }
  const field = targetField as StoryCoreField
  const prepared = await prepareStoryCoreCopilot({
    ...(input.instructionLanguage ? { locale: input.instructionLanguage.locale } : {}),
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    authorRequest: formatStoryCoreGenerationRequestV1({
      ...(input.instructionLanguage ? { locale: input.instructionLanguage.locale } : {}),
      field,
      mode: 'expand',
      hint: requestFor(input.node, executionText(input)('generateField', { label: executionLabel(input) })),
    }),
    supplementalContext: nonControlInput(input.inputs, executionLocale(input)),
    routingCategory: AUTHORING_NODE_BY_ID.get(input.node.templateId)?.promptModuleKey,
    contextProfile: profileForBudget(contextBudget(input.node, input.inputs, 28_500)),
    configOverride: input.aiConfig,
    generationOverrides: generationOverrides(input.node, input.inputs),
    signal: input.signal,
  }, { runModel: (assertCurrent, ...args) => {
    if (!producer) throw new SfProjectCopyError("/source_55d8cdf20e3fc1ac572e7cd0", '故事核心候选尚未绑定真实生产槽位。')
    return producer.runModel(assertCurrent, ...args)
  } })
  if (prepared.targetField !== field) throw new SfProjectCopyError("/source_3f7041cdbea205462b110e29", '故事节点与字段 Copilot 解析出的目标不一致。')
  const binding = await domainBinding(input)
  const variants: string[] = []
  const creativeArtifacts: CreativeArtifactV1[] = []
  const domain: Extract<AuthoringCandidateDomain, { kind: 'story-core-field' }> = { kind: 'story-core-field', targetField: field, snapshot: prepared.snapshot }
  for (let index = 0; index < count; index += 1) {
    producer = createNodeFieldProducerV1({ scope, worldGroupId: input.worldGroupId, nodeRunId: input.nodeRunId,
      ...(input.instructionLanguage ? { instructionLocale: input.instructionLanguage.locale } : {}),
      node: sourceNode, variantIndex: index, family: 'story-core', targetField: field,
      assembled: prepared.input.assembled, gateway: prepared.contextGatewayExecution, targetSnapshot: prepared.snapshot,
      assertResumeSourcesCurrent: input.assertResumeSourcesCurrent, authorizeFieldDispatch: input.authorizeFieldDispatch })
    try {
      const payload = await prepared.node.run(prepared.prepared.messages)
      const gate = await prepared.node.gate?.(payload)
      if (gate?.status !== 'pass') throw new ProjectCopyDiagnosticError(gate?.issues.map(issue => issue.message).join('；') || new ProjectCopyText('/source_b935822d8e94d474c2ed0f72', '原字段候选硬校验未通过。'))
      const sealed = await producer.sealCandidate({ payload, domain, sourceBinding: binding,
        qualityMode: creativeReliabilitySettings(input).qualityMode })
      variants.push(sealed.output)
      creativeArtifacts.push(sealed.artifact)
    } catch (error) { return producer.fail(error) }
  }
  return {
    output: variants[0] ?? '',
    variants,
    creativeArtifacts,
    semantic: input.node.outputs[0]?.semantic ?? 'story.theme',
    sourceKeys: binding.sourceKeys,
    sourceHash: binding.sourceHash,
    sourceEvidence: binding,
    domain,
  }
}

async function executeCharacterSupplement(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const scope = await resolveDomainScope(input)
  const targetField = registeredSingleField(input)
  const dimension = CHARACTER_DIMENSIONS.find(item => item.key === targetField)?.key
  if (!dimension) throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_9bcd15c70cc259331ee9bca5", `角色节点 ${sfErrorP0} 的字段 ${sfErrorP1} 未登记为角色维度。`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(input.node.templateId)}`, `${(targetField)}`)
  const characterId = await resolveAuthoringBoundRecordId({
    node: input.node,
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    target: 'characters',
  })
  if (characterId == null) throw new SfProjectCopyError("/source_3c414d75194978e249bdb379", '角色维度节点必须先绑定一个目标角色，才能复用分步骤补全流程。')
  const authorize = input.authorizeFieldDispatch
  let variantIndex = 0
  const prepared = await prepareCharacterSupplementCopilotV1({
    useActiveTemplate: true,
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    request: { characterId, dimensions: [dimension as CharacterDimensionKey], useEvidence: true,
      ...(input.instructionLanguage ? { instructionLanguage: await captureCharacterInstructionLanguageV1(input.instructionLanguage.locale) } : {}) },
    authorRequest: requestFor(input.node, executionText(input)('supplementField', { label: executionLabel(input) })),
    routingCategory: AUTHORING_NODE_BY_ID.get(input.node.templateId)?.promptModuleKey,
    contextProfile: profileForBudget(contextBudget(input.node, input.inputs, 28_500)),
    configOverride: input.aiConfig,
    generationOverrides: generationOverrides(input.node, input.inputs),
    signal: input.signal,
    beforeModelDispatch: input.assertResumeSourcesCurrent,
    authorizeModelDispatch: authorize && (config => authorize(config, variantIndex)),
  })
  const binding = await domainBinding(input)
  const variants: string[] = []
  for (; variantIndex < generationCount(input.node, input.inputs); variantIndex += 1) {
    if (input.assertResumeSourcesCurrent) await input.assertResumeSourcesCurrent()
    variants.push(JSON.stringify(await prepared.node.run(prepared.prepared.messages), null, 2))
  }
  return {
    output: variants[0] ?? '',
    variants,
    semantic: 'character.profile',
    sourceKeys: binding.sourceKeys,
    sourceHash: binding.sourceHash,
    sourceEvidence: binding,
    domain: { kind: 'character-supplement', snapshot: prepared.snapshot },
  }
}

export function characterSupplementAuthoringModelRouteV1(projectId: number, node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[]) {
  return characterSupplementModelRouteV1({ projectId,
    routingCategory: AUTHORING_NODE_BY_ID.get(node.templateId)?.promptModuleKey ?? 'agent.character.supplement',
    generationOverrides: generationOverrides(node, inputs),
  })
}

async function executeStoryArc(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const scope = await resolveDomainScope(input)
  const reliability = creativeReliabilitySettings(input)
  const prepared = await prepareStoryArcCopilot({
    ...(input.storyArcInstructionLanguage ? { mutationRequest: { operation: 'create' as const, instructionLanguage: input.storyArcInstructionLanguage } } : {}),
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    authorRequest: requestFor(input.node, executionText(input)('arcRequest')),
    supplementalContext: nonControlInput(input.inputs, executionLocale(input)),
    routingCategory: AUTHORING_NODE_BY_ID.get(input.node.templateId)?.promptModuleKey,
    contextProfile: profileForBudget(contextBudget(input.node, input.inputs, 32_000)),
    configOverride: input.aiConfig,
    generationOverrides: generationOverrides(input.node, input.inputs),
    signal: input.signal,
  })
  const binding = await domainBinding(input)
  const variants: string[] = []
  const creativeArtifacts: CreativeArtifactV1[] = []
  const authorize = input.authorizeFieldDispatch
  for (let index = 0; index < generationCount(input.node, input.inputs); index += 1) {
    const result = await runStoryArcCreativeReliabilityV1({
      prepared,
      assertBeforeModelCall: input.assertResumeSourcesCurrent,
      authorizeModelDispatch: authorize && ((config, callIndex) => authorize(config, index * 2 + callIndex)),
      budget: new AgentTeamBudgetTracker(reliability.budgetProfile),
      qualityMode: reliability.qualityMode,
    })
    variants.push(result.draft)
    creativeArtifacts.push(result.artifact)
  }
  return {
    output: variants[0] ?? '',
    variants,
    creativeArtifacts,
    semantic: 'story.arc',
    sourceKeys: binding.sourceKeys,
    sourceHash: binding.sourceHash,
    sourceEvidence: binding,
    domain: { kind: 'story-arc', snapshot: prepared.snapshot, mutation: prepared.mutation, requestKind: prepared.kind },
  }
}

export function storyArcAuthoringModelRouteV1(projectId: number, node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[]) {
  return storyArcModelRouteV1({ projectId, routingCategory: AUTHORING_NODE_BY_ID.get(node.templateId)?.promptModuleKey,
    generationOverrides: generationOverrides(node, inputs) })
}

async function executeCharacterRelation(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const scope = await resolveDomainScope(input)
  const generated = await generateCharacterRelationshipCandidateV1({
    scope,
    worldGroupId: input.worldGroupId,
    aiConfig: characterRelationshipAuthoringConfigV1(input.aiConfig, input.node, input.inputs),
    authorRequest: configText(input.node, 'request'),
    assertBeforeDispatch: input.assertResumeSourcesCurrent,
    authorizeModelDispatch: input.authorizeFieldDispatch && (config => input.authorizeFieldDispatch!(config, 0)),
    signal: input.assertResumeSourcesCurrent || input.authorizeFieldDispatch ? input.signal : undefined,
  })
  const binding = await domainBinding(input)
  const output = JSON.stringify(generated.candidate, null, 2)
  return {
    output,
    variants: [output],
    semantic: 'character.relation',
    sourceKeys: binding.sourceKeys,
    sourceHash: binding.sourceHash,
    sourceEvidence: binding,
    domain: {
      kind: 'character-relation',
      producerRunId: generated.snapshot.run.id,
      candidateHash: generated.candidate.candidateHash,
      candidateCount: generated.candidate.relations.length,
    },
  }
}

export function characterRelationshipAuthoringConfigV1(config: AIConfig, node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[]): AIConfig {
  return { ...config, ...generationOverrides(node, inputs) }
}

function generationOverrides(node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[]) {
  const temperature = Number(inputControl(inputs, 'control.temperature') || configNumber(node, 'temperature', NaN))
  const maxTokens = Number(inputControl(inputs, 'control.max-tokens') || configNumber(node, 'maxTokens', NaN))
  return {
    ...(Number.isFinite(temperature) ? { temperature } : {}),
    ...(Number.isFinite(maxTokens) && maxTokens > 0
      ? { maxTokens: Math.round(maxTokens) }
      : {}),
  }
}

function generationCount(node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[]): number {
  const raw = Number(inputControl(inputs, 'control.count') || configNumber(node, 'candidateCount', 1))
  return Math.min(8, Math.max(1, Number.isFinite(raw) ? Math.round(raw) : 1))
}

// Recovery reads the same frozen count rule; it does not prepare or generate.
export { generationCount as readNodeFieldCandidateCountV1 }

function contextBudget(node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[], fallback: number): number {
  const value = Number(inputControl(inputs, 'control.context-budget') || configNumber(node, 'contextBudget', fallback))
  return Number.isFinite(value) && value > 0 ? Math.round(value) : fallback
}

function structuredTitleInput(inputs: AuthoringInputEnvelope[], semantic: AuthoringSemantic): string {
  const content = inputs.find(input => input.semantic === semantic && input.content.trim())?.content.trim()
  if (!content) return ''
  try {
    const parsed = JSON.parse(content) as unknown
    const first = Array.isArray(parsed) ? parsed[0] : parsed
    if (first && typeof first === 'object' && !Array.isArray(first)) {
      const title = (first as Record<string, unknown>).title
      if (typeof title === 'string') return title.trim()
    }
  } catch {
    // Free-form upstream content remains available as supplemental context, but is not a safe target key.
  }
  return ''
}

function targetTitle(
  node: AuthoringNodeInstance,
  inputs: AuthoringInputEnvelope[],
  key: string,
  semantic: AuthoringSemantic,
): string {
  return configText(node, key) || structuredTitleInput(inputs, semantic)
}

async function executeCharacter(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const scope = await resolveDomainScope(input)
  const supplementalContext = nonControlInput(input.inputs, executionLocale(input))
  const budget = contextBudget(input.node, input.inputs, 28_500)
  const authorize = input.authorizeFieldDispatch
  let variantIndex = 0
  const prepared = await prepareCharacterCopilot({
    ...(input.instructionLanguage ? { locale: input.instructionLanguage.locale } : {}),
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    authorRequest: requestFor(input.node, executionText(input)('characterRequest')),
    supplementalContext,
    routingCategory: AUTHORING_NODE_BY_ID.get(input.node.templateId)?.promptModuleKey,
    contextProfile: profileForBudget(budget),
    configOverride: input.aiConfig,
    generationOverrides: generationOverrides(input.node, input.inputs),
    signal: input.signal,
    beforeModelDispatch: input.assertResumeSourcesCurrent,
    authorizeModelDispatch: authorize && (config => authorize(config, variantIndex)),
  })
  const binding = await readAuthoringCanonBinding({
    ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}),
    node: input.node,
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    contextBudget: typeof input.node.config.contextBudget === 'number' ? input.node.config.contextBudget : undefined,
  })
  const variants: string[] = []
  for (; variantIndex < generationCount(input.node, input.inputs); variantIndex += 1) {
    if (input.assertResumeSourcesCurrent) await input.assertResumeSourcesCurrent()
    const candidate = await prepared.node.run(prepared.prepared.messages)
    variants.push(JSON.stringify(candidate, null, 2))
  }
  return {
    output: variants[0] ?? '',
    variants,
    semantic: 'character.profile',
    sourceKeys: binding.sourceKeys,
    sourceHash: binding.sourceHash,
    sourceEvidence: binding,
    domain: { kind: 'character', rosterSnapshot: prepared.snapshot.serialized },
  }
}

export function characterProfileAuthoringModelRouteV1(projectId: number, node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[]) {
  return characterProfileModelRouteV1({ projectId, routingCategory: AUTHORING_NODE_BY_ID.get(node.templateId)?.promptModuleKey,
    generationOverrides: generationOverrides(node, inputs) })
}

export function outlineAuthoringRequestV1(node: AuthoringNodeInstance, locale: LangCode = 'zh-CN') {
  const t = nodeExecutionTranslatorV1(locale)
  const mode: OutlineCopilotMode = node.templateId === 'outline.volume' ? 'volumes' : 'chapters'
  const configuredVolume = configText(node, 'volumeTitle')
  const request = requestFor(
    node,
    t(mode === 'volumes' ? 'volumeRequest' : 'chapterRequest'),
  )
  const modeHint = mode === 'volumes' && !/卷纲|卷级|分卷|全书大纲|规划.{0,6}卷/.test(request)
    ? t('volumeModeHint', { request })
    : request
  const requestWithTarget = configuredVolume && !modeHint.includes(configuredVolume)
    ? t('volumeTarget', { request: modeHint, title: configuredVolume })
    : modeHint
  return { executionMode: mode, authorRequest: requestWithTarget, targetVolumeTitle: configuredVolume || undefined }
}

export function outlineAuthoringModelRouteV1(projectId: number, node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[]) {
  return outlineCopilotModelRouteV1({ projectId, routingCategory: AUTHORING_NODE_BY_ID.get(node.templateId)?.promptModuleKey,
    generationOverrides: generationOverrides(node, inputs) })
}

async function executeOutline(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const scope = await resolveDomainScope(input)
  const request = outlineAuthoringRequestV1(input.node, executionLocale(input))
  const mode = request.executionMode
  const route = outlineAuthoringModelRouteV1(input.projectId, input.node, input.inputs)
  const parameterValues = {
    ...(mode === 'volumes'
      ? { volumeCount: Number(inputControl(input.inputs, 'control.volume-count')) || '' }
      : { chaptersPerVolume: Number(inputControl(input.inputs, 'control.chapter-count')) || '' }),
  }
  const prepared = await prepareOutlineCopilot({
    ...(input.instructionLanguage ? { locale: input.instructionLanguage.locale, skillId: mode === 'volumes' ? 'outline.volumes' as const : 'outline.chapters' as const } : {}),
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    ...request,
    supplementalContext: nonControlInput(input.inputs),
    routingCategory: route.category,
    contextProfile: profileForBudget(contextBudget(input.node, input.inputs, 48_000)),
    parameterValues,
    configOverride: input.aiConfig,
    generationOverrides: route.configOverrides,
    signal: input.signal,
  })
  const reliability = creativeReliabilitySettings(input)
  const binding = await readAuthoringCanonBinding({
    ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}),
    node: input.node,
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    contextBudget: typeof input.node.config.contextBudget === 'number' ? input.node.config.contextBudget : undefined,
  })
  const variants: string[] = []
  const creativeArtifacts: CreativeArtifactV1[] = []
  for (let index = 0; index < generationCount(input.node, input.inputs); index += 1) {
    const result = await runOutlineCreativeReliabilityV1({
      prepared,
      assertBeforeModelCall: input.assertResumeSourcesCurrent,
      authorizeModelDispatch: input.authorizeFieldDispatch && ((config, phase) => input.authorizeFieldDispatch!(config, index * 2 + phase,
        { kind: 'outline', mode: prepared.mode, parentVolumeId: prepared.parentVolumeId })),
      budget: new AgentTeamBudgetTracker(reliability.budgetProfile),
      qualityMode: reliability.qualityMode,
    })
    variants.push(result.draft)
    creativeArtifacts.push(result.artifact)
  }
  return {
    output: variants[0] ?? '',
    variants,
    creativeArtifacts,
    semantic: mode === 'volumes' ? 'outline.volume' : 'outline.chapter',
    sourceKeys: binding.sourceKeys,
    sourceHash: binding.sourceHash,
    sourceEvidence: binding,
    domain: {
      kind: 'outline',
      mode: prepared.mode,
      parentVolumeId: prepared.parentVolumeId,
      snapshot: prepared.snapshot,
    },
  }
}

function segmentText(assembled: Awaited<ReturnType<typeof assembleContext>>, key: string): string {
  const index = assembled.included.indexOf(key)
  return index >= 0 ? assembled.segments[index]?.content ?? '' : ''
}

export async function readDetailAuthoringTargetsV1(scope: WorkspaceScope, worldGroupId: number | null, node: AuthoringNodeInstance) {
  const configuredTitle = configText(node, 'chapterTitle')
  const outlines = await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })
  const targets = outlines.filter(row => row.id != null && row.type === 'chapter' && (row.worldGroupId ?? null) === worldGroupId
    && (!configuredTitle || row.title === configuredTitle))
  return { outlines, targets, configuredTitle }
}

export function detailAuthoringModelRouteV1(projectId: number, node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[]) {
  return { category: 'detail.chapter-planning', projectId, configOverrides: generationOverrides(node, inputs), contextOverflowPolicy: 'reject' as const }
}

async function executeDetail(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const locale = input.detailInstructionLanguage?.locale ?? 'zh-CN'
  const t = detailGenerationTranslatorV1(locale)
  const nativeFailure = (error: unknown): never => {
    if (error instanceof DetailGenerationChangedErrorV1) throw new DetailNodeErrorV1(locale, 'changed')
    throw error
  }
  const instructions = input.detailInstructionLanguage ? await restoreEnhancedDetailInstructionsV1(input.detailInstructionLanguage).catch(nativeFailure) : undefined
  const assertInstructions = instructions ? async () => { await assertDetailSceneInstructionsCurrentV1(instructions, 'enhanced').catch(nativeFailure) } : undefined
  const scope = await resolveDomainScope(input)
  const project = await db.projects.get(input.projectId)
  if (!project) throw new DetailNodeErrorV1(locale, 'nodeProjectMissing')
  const { outlines: allNodes, targets, configuredTitle } = await readDetailAuthoringTargetsV1(scope, input.worldGroupId, input.node)
  const title = targetTitle(input.node, input.inputs, 'chapterTitle', 'outline.chapter')
  const upstream = nonControlInput(input.inputs)
  const candidates = configuredTitle ? targets : targets.filter(node => !title || node.title === title || upstream.includes(node.title))
  if (candidates.length !== 1 || candidates[0]?.id == null) {
    throw new DetailNodeErrorV1(locale, title ? 'nodeTargetAmbiguous' : 'nodeTargetRequired', title ? { title } : undefined)
  }
  const outline = candidates[0]!
  const outlineId = outline.id!
  const siblings = allNodes
    .filter(node => node.type === 'chapter' && node.parentId === outline.parentId && (node.worldGroupId ?? null) === input.worldGroupId)
    .sort((left, right) => left.order - right.order)
  const index = siblings.findIndex(node => node.id === outline.id)
  const route = detailAuthoringModelRouteV1(input.projectId, input.node, input.inputs)
  const callMeta = { ...route, category: route.category }
  const resolved = resolveRequestConfig(input.aiConfig, callMeta)
  const contentRevision = input.authorizeFieldDispatch && await captureWorkspaceContentRevisionV1({ scope, worldGroupId: input.worldGroupId })
  const assembled = await assembleContext({
    locale,
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    outlineNodeId: outlineId,
    sourceKeys: AUTHORING_NODE_BY_ID.get(input.node.templateId)?.reads?.sourceKeys,
    inputBudgetTokens: contextBudget(input.node, input.inputs, 16_000),
    modelConfig: resolved.config, provider: resolved.config.provider,
    model: resolved.config.model,
  })
  const binding = await readAuthoringCanonBinding({
    ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}),
    node: input.node,
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    contextBudget: typeof input.node.config.contextBudget === 'number' ? input.node.config.contextBudget : undefined,
  })
  const reliability = creativeReliabilitySettings(input)
  const narrativeBrief = buildNarrativeBriefV1({
    authorRequest: requestFor(input.node, t('requestEnhanced', { title: String(outline.title) })),
    assembled,
    ...(instructions ? { locale, messages: instructions.brief } : {}),
  })
  const baseMessages = buildEnhancedDetailPrompt(
    outline.title,
    outline.summary,
    siblings[index - 1]?.summary ?? '',
    siblings[index + 1]?.summary ?? '',
    segmentText(assembled, 'worldview'),
    segmentText(assembled, 'characters'),
    segmentText(assembled, 'foreshadows'),
    undefined,
    instructions ?? { locale },
  )
  const messages = [{ role: 'system' as const, content: formatNarrativeBriefForPromptV1(narrativeBrief, instructions?.locale, instructions?.brief) }, ...baseMessages]
  const variants: string[] = []
  const creativeArtifacts: CreativeArtifactV1[] = []
  for (let index = 0; index < generationCount(input.node, input.inputs); index += 1) {
    if (input.assertResumeSourcesCurrent) await input.assertResumeSourcesCurrent()
    if (assertInstructions) await assertInstructions()
    const budget = new AgentTeamBudgetTracker(reliability.budgetProfile)
    const reservation = budget.reserveCall({
      label: t('nodeCallLabel'),
      messages,
      maxOutputTokens: resolved.config.maxTokens > 0 ? resolved.config.maxTokens : 16_000,
    })
    const authorize = input.authorizeFieldDispatch
    const result: ChatResult = {
      beforeModelDispatch: async () => {
        await input.assertResumeSourcesCurrent?.()
        await assertInstructions?.()
        await authorize?.(resolved.config, index, { kind: 'detail', outlineNodeId: outlineId })
      },
    }
    const startedAt = Date.now()
    let raw: string
    try {
      raw = await chat(messages, input.aiConfig, callMeta, input.signal, result, undefined, resolved)
      budget.settleCall(reservation, raw)
    } catch (error) {
      if (error instanceof ModelDispatchGuardRejectedV1 || modelDispatchWasCancelledV1(result)) budget.releaseUnsentCall(reservation)
      else budget.settleFailedCall(reservation)
      throw error
    }
    const artifact = await createDetailedOutlineCreativeArtifactV1({
      raw,
      operation: 'enhanced',
      narrativeBrief,
      qualityMode: reliability.qualityMode,
      modelIdentity: {
        provider: resolved.config.provider,
        model: resolved.config.model,
      },
      inputText: messages.map(message => message.content).join('\n'),
      durationMs: Math.max(0, Date.now() - startedAt),
      ...(result.usage ? { usage: result.usage } : {}),
    })
    variants.push(artifact.editableText)
    creativeArtifacts.push(artifact)
  }
  return {
    output: variants[0] ?? '',
    variants,
    creativeArtifacts,
    semantic: 'outline.plan',
    sourceKeys: binding.sourceKeys,
    sourceHash: binding.sourceHash,
    sourceEvidence: binding,
    domain: { kind: 'detail', outlineNodeId: outlineId, chapterSummary: outline.summary, ...(contentRevision && { contentRevision }) },
  }
}

export function proseAuthoringRequestV1(node: AuthoringNodeInstance, locale?: LangCode) {
  const configuredTitle = configText(node, 'chapterTitle')
  const baseRequest = requestFor(node, formatProjectCopyText(locale, '/source_e60d8ce33173a509c2837d2c', '根据当前章纲生成正文。'))
  const authorRequest = configuredTitle && !baseRequest.includes(configuredTitle)
    ? getProjectCopy(locale).text('/source_434b0c96435835f188e8465b', { p0: baseRequest, p1: configuredTitle })
    : baseRequest
  return { authorRequest, targetChapterTitle: configuredTitle || undefined }
}

export function proseAuthoringModelRouteV1(projectId: number, node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[], operation: ProseCopilotOperation) {
  return proseCopilotModelRouteV1({ projectId, operation, routingCategory: AUTHORING_NODE_BY_ID.get(node.templateId)?.promptModuleKey,
    generationOverrides: generationOverrides(node, inputs) })
}

async function executeProse(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const scope = await resolveDomainScope(input)
  const supplementalContext = nonControlInput(input.inputs, executionLocale(input))
  const prepared = await prepareProseCopilot({
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    ...proseAuthoringRequestV1(input.node, executionLocale(input)),
    instructionLanguage: input.proseInstructionLanguage,
    beforeModelDispatch: input.assertResumeSourcesCurrent,
    supplementalContext,
    routingCategory: AUTHORING_NODE_BY_ID.get(input.node.templateId)?.promptModuleKey,
    contextProfile: profileForBudget(contextBudget(input.node, input.inputs, 64_000)),
    parameterValues: { wordCount: inputControl(input.inputs, 'control.word-count') },
    configOverride: input.aiConfig,
    generationOverrides: generationOverrides(input.node, input.inputs),
    signal: input.signal,
  })
  const reliability = creativeReliabilitySettings(input)
  const binding = await readAuthoringCanonBinding({
    ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}),
    node: input.node,
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    contextBudget: typeof input.node.config.contextBudget === 'number' ? input.node.config.contextBudget : undefined,
  })
  const variants: string[] = []
  const creativeArtifacts: CreativeArtifactV1[] = []
  for (let index = 0; index < generationCount(input.node, input.inputs); index += 1) {
    const result = await runProseCreativeReliabilityV1({
      prepared,
      assertBeforeModelCall: input.assertResumeSourcesCurrent,
      authorizeModelDispatch: input.authorizeFieldDispatch && ((config, phase) => input.authorizeFieldDispatch!(config, index * 2 + phase,
        { kind: 'prose', operation: prepared.operation, outlineNodeId: prepared.outlineNodeId, chapterId: prepared.snapshot.chapterId })),
      budget: new AgentTeamBudgetTracker(reliability.budgetProfile),
      qualityMode: reliability.qualityMode,
    })
    variants.push(result.draft)
    creativeArtifacts.push(result.artifact)
  }
  return {
    output: variants[0] ?? '',
    variants,
    creativeArtifacts,
    semantic: 'chapter.prose',
    sourceKeys: binding.sourceKeys,
    sourceHash: binding.sourceHash,
    sourceEvidence: binding,
    domain: {
      kind: 'prose',
      operation: prepared.operation,
      outlineNodeId: prepared.outlineNodeId,
      snapshot: prepared.snapshot,
    },
  }
}

export const configuredChapterNodeTitleV1 = (node: AuthoringNodeInstance) => configText(node, 'chapterTitle')

export async function readChapterContinuityTargetsV1(scope: WorkspaceScope, worldGroupId: number | null, title: string) {
  const [chapters, outlines] = await Promise.all([
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
  ])
  const outlineById = new Map(outlines.flatMap(item => item.id == null ? [] : [[item.id, item] as const]))
  return chapters.flatMap(chapter => {
    const outline = outlineById.get(chapter.outlineNodeId)
    return chapter.id != null && outline?.id != null && (outline.worldGroupId ?? null) === worldGroupId
      && (!title || chapter.title === title || outline.title === title) ? [{ chapter, outline }] : []
  })
}

async function resolveOrganizationChapter(input: DomainExecutionInput) {
  const scope = await resolveDomainScope(input)
  const title = targetTitle(input.node, input.inputs, 'chapterTitle', 'outline.chapter')
  const candidates = await readChapterContinuityTargetsV1(scope, input.worldGroupId, title)
  if (candidates.length !== 1) {
    throw title
      ? new SfProjectCopyError('/source_a4155c7a4583ee1cbc16cf28', `找不到唯一的目标章节《${title}》。`, { p0: title })
      : new SfProjectCopyError('/source_8c770598740fd9b72064e1a0', '整理本章节点需要填写唯一的目标章节标题。')
  }
  return { ...candidates[0], scope }
}

export function chapterContinuityAuthoringModelRouteV1(projectId: number, node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[]) {
  return { category: 'chapter.continuity', projectId, configOverrides: generationOverrides(node, inputs), contextOverflowPolicy: 'reject' as const }
}

function prepareChapterContinuityDispatch(input: DomainExecutionInput, chapterId: number) {
  const route = chapterContinuityAuthoringModelRouteV1(input.projectId, input.node, input.inputs)
  const authorize = input.authorizeFieldDispatch
  const resolution = authorize && resolveRequestConfig(input.aiConfig, route)
  const beforeModelDispatch = authorize && resolution ? async () => {
    await input.assertResumeSourcesCurrent?.()
    await authorize(resolution.config, 0, { kind: 'saved-chapter', chapterId })
  } : input.assertResumeSourcesCurrent
  const result: ChatResult | undefined = beforeModelDispatch && { beforeModelDispatch }
  return { result, config: resolution?.config ?? input.aiConfig, run(messages: Parameters<typeof chat>[0]) {
    const meta = { ...route, category: route.category }
    if (resolution) return chat(messages, input.aiConfig, meta, input.signal, result, undefined, resolution)
    return result ? chat(messages, input.aiConfig, meta, input.signal, result) : chat(messages, input.aiConfig, meta, input.signal)
  } }
}

async function executeChapterOrganization(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const { chapter, scope } = await resolveOrganizationChapter(input)
  const contextBudgetValue = contextBudget(input.node, input.inputs, 28_000)
  const dispatch = prepareChapterContinuityDispatch(input, chapter.id!)
  const canonicalContext = chapterNodeContextPolicy(input.node.templateId, contextBudgetValue, dispatch.config)
  const { assembled, chapterText, messages, sourceHash, characters, visibleRelations, foreshadows } = await readOrganizationNodeSource({
    projectId: input.projectId, scope, worldGroupId: input.worldGroupId, chapter, policy: canonicalContext,
    ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}),
  })
  if (!chapterText) throw new SfProjectCopyError("/source_410e1210c54b7f56487fb080", '目标章节没有可整理的正文。')
  const tracker = new AgentTeamBudgetTracker(organizationBudgetProfile(contextBudgetValue))
  if (configText(input.node, 'request')) messages.push({ role: 'user', content: configText(input.node, 'request') })
  if (input.assertResumeSourcesCurrent) await input.assertResumeSourcesCurrent()
  const trackerReservation = tracker.reserveCall({ label: executionLabel(input), messages, maxOutputTokens: 8_000 })
  let raw: string
  try {
    raw = await dispatch.run(messages)
    tracker.settleCall(trackerReservation, raw)
  } catch (error) {
    if (error instanceof ModelDispatchGuardRejectedV1 || modelDispatchWasCancelledV1(dispatch.result)) tracker.releaseUnsentCall(trackerReservation)
    else tracker.settleFailedCall(trackerReservation)
    throw error
  }
  const sourceTextHash = await hashChapterText(chapter.content || '')
  const parsed = (await import('../agent/chapter-organization')).parseChapterOrganizationOutput({
    raw,
    projectId: input.projectId,
    chapterId: chapter.id!,
    chapterTitle: chapter.title,
    worldGroupId: input.worldGroupId,
    chapterText,
    sourceTextHash,
    characters,
    existingRelations: visibleRelations,
    foreshadows,
    budget: tracker.snapshot(),
  })
  if (!parsed) throw new SfProjectCopyError("/source_c53c24a7895a41b936967c79", '整理本章返回的 JSON 无法解析；没有写入任何项目数据。')
  return {
    output: JSON.stringify(parsed, null, 2),
    semantic: 'continuity.report',
    sourceKeys: assembled.included,
    sourceHash,
    sourceEvidence: {
      canonicalContext,
      ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}),
      included: assembled.included,
      omitted: assembled.omitted,
      trimmed: assembled.trimmed,
      missing: [],
    },
    domain: {
      kind: 'chapter-organization',
      chapterId: chapter.id!,
      chapterTitle: chapter.title,
      sourceTextHash,
      candidateJson: JSON.stringify(parsed),
      originalResponse: raw,
    },
  }
}

async function executeFactNode(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const { chapter, scope } = await resolveOrganizationChapter(input)
  const contextBudgetValue = contextBudget(input.node, input.inputs, 20_000)
  const dispatch = prepareChapterContinuityDispatch(input, chapter.id!)
  const canonicalContext = chapterNodeContextPolicy(input.node.templateId, contextBudgetValue, dispatch.config)
  const { assembled, chapterText, messages, sourceHash } = await readFactNodeSource({
    projectId: input.projectId, scope, worldGroupId: input.worldGroupId, chapter, policy: canonicalContext,
    ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}),
  })
  if (!chapterText) throw new SfProjectCopyError("/source_9c1de95088cc47e82bea5733", '目标章节没有可抽取事实的正文。')
  if (configText(input.node, 'request')) messages.push({ role: 'user', content: configText(input.node, 'request') })
  if (input.assertResumeSourcesCurrent) await input.assertResumeSourcesCurrent()
  const raw = await dispatch.run(messages)
  const candidates = parseFactExtractResult({ raw, chapterContent: chapterText })
  const sourceTextHash = await hashChapterText(chapter.content || '')
  return {
    output: JSON.stringify({ facts: candidates }, null, 2),
    semantic: 'continuity.fact',
    sourceKeys: assembled.included,
    sourceHash,
    sourceEvidence: { canonicalContext, ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}), included: assembled.included, omitted: assembled.omitted, trimmed: assembled.trimmed, missing: [] },
    domain: { kind: 'facts', chapterId: chapter.id!, sourceTextHash, candidateJson: JSON.stringify(candidates), originalResponse: raw },
  }
}

/** 领域节点专用执行器；返回 null 时由通用 FLOW-3 执行器处理。 */
export async function executeDomainNode(input: DomainExecutionInput): Promise<DomainExecutionResult | null> {
  if (input.contextLanguage !== undefined) {
    const language = parseNodeContextLanguageV1(input.contextLanguage), previous = input.assertResumeSourcesCurrent
    if ([input.instructionLanguage, input.systemTextLanguage, input.detailInstructionLanguage, input.storyArcInstructionLanguage, input.proseInstructionLanguage]
      .some(value => value !== undefined && value.locale !== language.locale)) throw new NodeContextLanguageErrorV1('errorInvalid')
    assertCurrentNodeContextLanguageV1(language)
    input = { ...input, contextLanguage: language, assertResumeSourcesCurrent: async () => {
      assertCurrentNodeContextLanguageV1(language); await previous?.(); assertCurrentNodeContextLanguageV1(language)
    } }
  }
  if (input.proseInstructionLanguage !== undefined) {
    const language = parseProseInstructionLanguageV1(input.proseInstructionLanguage)
    if (input.node.templateId !== 'chapter.prose'
      || [input.instructionLanguage, input.contextLanguage, input.systemTextLanguage].some(value => value !== undefined && value.locale !== language.locale)) throw new ProseInstructionErrorV1('errorInvalid')
    await assertCurrentProseInstructionLanguageV1(language)
    input = { ...input, proseInstructionLanguage: language }
  }
  if (input.storyArcInstructionLanguage !== undefined) {
    const language = parseStoryArcInstructionLanguageV1(input.storyArcInstructionLanguage)
    if (!['story.arc', 'continuity.storyline'].includes(input.node.templateId)
      || input.instructionLanguage && input.instructionLanguage.locale !== language.locale) throw new StoryArcInstructionErrorV1('errorInvalid')
    input = { ...input, storyArcInstructionLanguage: language }
  }
  if (input.instructionLanguage !== undefined) {
    const language = parseNodeExecutionInstructionLanguageV1(input.instructionLanguage), previous = input.assertResumeSourcesCurrent
    if ([input.systemTextLanguage, input.detailInstructionLanguage].some(value => value !== undefined && value.locale !== language.locale)) throw new NodeExecutionInstructionErrorV1('errorInvalid')
    assertNodeExecutionInstructionsCurrentV1(language)
    input = { ...input, instructionLanguage: language, node: structuredClone(input.node), inputs: structuredClone(input.inputs),
      aiConfig: { ...input.aiConfig }, ...(input.scope ? { scope: { ...input.scope } } : {}),
      assertResumeSourcesCurrent: async () => { assertNodeExecutionInstructionsCurrentV1(language); await previous?.() } }
  }
  if (input.detailInstructionLanguage !== undefined) {
    if (input.node.templateId !== 'outline.plan') throw new DetailGenerationChangedErrorV1()
    input = { ...input, detailInstructionLanguage: parseDetailInstructionLanguageV1(input.detailInstructionLanguage) }
  }
  if (input.node.templateId.startsWith('world.')
    || (input.node.templateId.startsWith('story.') && input.node.templateId !== 'story.arc')) {
    // Only plain request inputs are copied. Signals and model callbacks retain
    // their original identities, and unrelated domain paths are unchanged.
    input = { ...input, node: structuredClone(input.node), inputs: structuredClone(input.inputs),
      aiConfig: { ...input.aiConfig }, ...(input.scope ? { scope: { ...input.scope } } : {}) }
  }
  const sourceNode = input.node
  if (input.systemTextLanguage) {
    assertNodeSystemTextLanguageCurrentV1(input.systemTextLanguage)
    input = { ...input, node: { ...input.node, config: { ...input.node.config,
      ...(typeof input.node.config.request === 'string' ? { request: authoringNodeRequestV1(input.node, input.systemTextLanguage.locale) } : {}) } } }
  }
  if (input.node.templateId === 'chapter.quality-review') return executeQualityAuthoringNodeV1(input)
  if (input.node.templateId === 'chapter.quality-revision') return executeQualityRevisionAuthoringNodeV1(input)
  // Preserve the formal action's schema prompt; the selected author template
  // supplements its request instead of replacing the domain contract.
  const prompt = inputControl(input.inputs, 'control.prompt')
  if (prompt) {
    if (input.node.templateId === 'outline.plan') {
      const t = detailGenerationTranslatorV1(input.detailInstructionLanguage?.locale ?? 'zh-CN')
      input = { ...input, node: { ...input.node, config: { ...input.node.config, request: t('nodePromptSupplement', {
        request: configText(input.node, 'request') || t('nodePromptDefault'), prompt,
      }) } } }
    } else {
      const description = input.instructionLanguage ? authoringTemplatePresentation(executionLocale(input), input.node.templateId).description : AUTHORING_NODE_BY_ID.get(input.node.templateId)?.description ?? ''
      input = { ...input, node: { ...input.node, config: { ...input.node.config, request: executionText(input)('authorPrompt', { request: configText(input.node, 'request') || description, prompt }) } } }
    }
  }
  if (input.node.templateId.startsWith('world.')) return executeWorldviewField(input, sourceNode)
  if (input.node.templateId.startsWith('story.') && input.node.templateId !== 'story.arc') {
    return executeStoryCoreField(input, sourceNode)
  }
  if (input.node.templateId.startsWith('character.field.')) return executeCharacterSupplement(input)
  switch (input.node.templateId) {
    case 'character.profile': return executeCharacter(input)
    case 'character.relation': return executeCharacterRelation(input)
    case 'story.arc':
    case 'continuity.storyline': return executeStoryArc(input)
    case 'outline.volume':
    case 'outline.chapter': return executeOutline(input)
    case 'outline.plan': return executeDetail(input)
    case 'chapter.prose': return executeProse(input)
    case 'chapter.organize': return executeChapterOrganization(input)
    case 'continuity.fact': return executeFactNode(input)
    default: return null
  }
}

function emptyAdoptResult(): AdoptResult {
  return { written: [], unknown: [], typeErrors: [], fkErrors: [], skipped: [] }
}

export class DetailAuthoringStaleError extends ProjectCopyDiagnosticError {
  constructor() {
    super(new ProjectCopyText('/source_7da4e80250486279a22c5ece', '目标章纲或细纲来源已变化，请重新运行细纲节点后再采纳。'))
    this.name = 'DetailAuthoringStaleError'
  }
}

export async function adoptDetailAuthoringCandidateV1(input: { scope: WorkspaceScope; worldGroupId: number | null;
  outlineNodeId: number; chapterSummary: string; contentRevision?: WorkspaceContentRevisionVectorV1; draft: string;
  authority?: { tables: Table[]; assertCurrent(transaction: Transaction): Promise<void>;
    record(saved: DetailedOutline, previousId: number | undefined, adopted: AdoptResult, transaction: Transaction): Promise<void> } }): Promise<AdoptResult> {
  const { authority, contentRevision, scope, outlineNodeId } = input
  const execute = async (transaction?: Transaction) => {
    const outlines = transaction?.table<OutlineNode, number>(db.outlineNodes.name) ?? db.outlineNodes
    if (transaction && authority) await Dexie.Promise.resolve(authority.assertCurrent(transaction))
    if (contentRevision && !(await verifyWorkspaceContentRevisionV1(contentRevision, { scope, worldGroupId: input.worldGroupId, transaction })).fresh) {
      throw new DetailAuthoringStaleError()
    }
    const current = await outlines.get(outlineNodeId)
    const inScope = current && await (transaction
      ? assertWorkContentRevisionRowInTransactionV1(transaction, scope, db.outlineNodes.name, current, { owner: 'work' })
      : assertRecordInScope(scope, db.outlineNodes.name, current, { owner: 'work' }))
    if (!current || !inScope || current.type !== 'chapter' || (current.worldGroupId ?? null) !== input.worldGroupId
      || current.summary !== input.chapterSummary) throw new DetailAuthoringStaleError()
    const read = <T>(name: string, owner: 'work' | 'world') => transaction
      ? readWorkContentRevisionRowsInTransactionV1<T>(transaction, scope, name, { owner }) : readOwnedRows<T>(scope, name, { owner })
    const [characters, foreshadows] = await Dexie.Promise.all([read<Character>('characters', 'world'), read<Foreshadow>('foreshadows', 'work')])
    const visible = characters.filter(character => character.isCrossWorld || (character.homeWorldGroupId ?? null) === input.worldGroupId)
    const idSet = (rows: { id?: number }[]) => new Set(rows.flatMap(row => row.id == null ? [] : [row.id]))
    const previous = transaction && (await read<DetailedOutline>('detailedOutlines', 'work')).find(row => row.outlineNodeId === outlineNodeId)
    let adoptedResult: AdoptResult | undefined
    const result = await adoptChapterOutlineWorkshopResult({ raw: input.draft, projectId: scope.projectId, scope, outlineNodeId,
      chapterSummary: current.summary, validCharacterIds: idSet(visible), validForeshadowIds: idSet(foreshadows) }, transaction && {
      transaction,
      async record(adopted) {
        const id = adopted.written[0]?.id
        if (id == null || adopted.written.length !== 1 || adopted.skipped.length || adopted.fkErrors.length || adopted.typeErrors.length || adopted.unknown.length) {
          throw new SfProjectCopyError('/source_fbacc0229a0ecb8c9ba03628', '原生细纲候选未能完整写入。')
        }
        const row = await transaction.table<DetailedOutline, number>(db.detailedOutlines.name).get(id)
        if (!row || row.outlineNodeId !== outlineNodeId || row.lastUsedSummary !== current.summary
          || !await assertWorkContentRevisionRowInTransactionV1(transaction, scope, db.detailedOutlines.name, row, { owner: 'work' })) {
          throw new SfProjectCopyError('/source_40e442444e259e8dca8d4303', '未能回读原章纲下的细纲。')
        }
        await authority?.record(row, previous ? previous.id : undefined, adopted, transaction)
        adoptedResult = adopted
      },
    })
    if (!result.ok) throw new ProjectCopyDiagnosticError(result.reason ?? new ProjectCopyText('/source_96f28dcbcbebe7fc80a26e02', '细纲候选未能采纳。'))
    if (adoptedResult) return adoptedResult
    const saved = (await read<DetailedOutline>('detailedOutlines', 'work')).filter(row => row.outlineNodeId === outlineNodeId)
      .sort((left, right) => right.updatedAt - left.updatedAt)[0]
    return { ...emptyAdoptResult(), written: [{ id: saved?.id ?? 0, fields: ['scenes', 'openingHook', 'endingCliffhanger'] }] }
  }
  if (!authority && !contentRevision) return execute()
  const tables = scopeTransactionTables(...adoptionTransactionTablesV1('detailedOutlines', undefined, { callerOwned: true }), db.foreshadows,
    db.worldGroups, ...(contentRevision ? contentRevisionTableSpecsV1().map(spec => spec.table) : []), ...(authority?.tables ?? []))
  return db.transaction('rw', tables, transaction => execute(transaction))
}

/** 领域节点专用采纳器；未命中领域候选时返回 null。 */
export async function adoptDomainCandidate(input: {
  node: AuthoringNodeInstance
  domain: AuthoringCandidateDomain
  output: string
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
}): Promise<AdoptResult | null> {
  const scope = await resolveDomainScope(input)
  if (input.domain.kind === 'quality-review') throw new SfProjectCopyError("/source_060ddff1231fa5f3a35158df", '全文阅读报告只读，不能采纳为正文；请打开审修面板选择问题。')
  if (input.domain.kind === 'quality-revision') {
    const result = await adoptQualityAuthoringRevisionV1({ ...input, domain: input.domain })
    return { ...emptyAdoptResult(), written: [{ id: result.chapterId, fields: ['content', 'wordCount'] }] }
  }
  if (input.domain.kind === 'worldview-field') {
    return adoptRestoredWorldviewFieldCandidate({
      projectId: input.projectId,
      scope,
      worldGroupId: input.worldGroupId,
      snapshot: input.domain.snapshot,
      targetField: input.domain.targetField as WorldviewAgentField,
      draft: input.output,
    })
  }
  if (input.domain.kind === 'story-core-field') {
    return adoptRestoredStoryCoreCandidate({
      projectId: input.projectId,
      scope,
      snapshot: input.domain.snapshot,
      targetField: input.domain.targetField as StoryCoreField,
      draft: input.output,
    })
  }
  if (input.domain.kind === 'character-supplement') {
    const result = await adoptRestoredCharacterSupplementCandidateV1({
      projectId: input.projectId,
      scope,
      worldGroupId: input.worldGroupId,
      snapshot: input.domain.snapshot,
      draft: input.output,
    })
    return { ...emptyAdoptResult(), written: [{ id: result.characterId, fields: result.fields }] }
  }
  if (input.domain.kind === 'story-arc') {
    const result = await adoptRestoredStoryArcCandidate({
      projectId: input.projectId,
      scope,
      worldGroupId: input.worldGroupId,
      snapshot: input.domain.snapshot,
      draft: input.output,
      mutation: input.domain.mutation,
    })
    return {
      ...emptyAdoptResult(),
      written: result.ids.map(id => ({ id, fields: ['name', 'type', 'description', 'stages'] })),
    }
  }
  if (input.domain.kind === 'character-relation') {
    let candidate: Record<string, unknown>
    try {
      candidate = JSON.parse(input.output) as Record<string, unknown>
    } catch {
      throw new SfProjectCopyError("/source_6cb6f378e1fe61eeccb55d24", '角色关系候选必须是合法 JSON；请重新运行关系节点。')
    }
    const { candidateHash: _candidateHash, ...body } = candidate
    const computedHash = await hashCanonicalValue(body)
    if (
      candidate.kind !== 'character-relationship-candidate'
      || candidate.candidateHash !== input.domain.candidateHash
      || computedHash !== input.domain.candidateHash
      || !Array.isArray(candidate.relations)
      || candidate.relations.length !== input.domain.candidateCount
    ) throw new SfProjectCopyError("/source_a8d095008f25644f7cb0e3d4", '角色关系候选已被编辑或证据不完整；请重新运行关系节点后再采纳。')
    const result = await adoptCharacterRelationshipCandidateV1({
      scope,
      runId: input.domain.producerRunId,
      selectedIndexes: Array.from({ length: input.domain.candidateCount }, (_, index) => index),
    })
    return {
      ...emptyAdoptResult(),
      written: Array.from({ length: result.written }, () => ({ id: 0, fields: ['relationType', 'label', 'description'] })),
    }
  }
  if (input.domain.kind === 'character') {
    const candidate = parseCharacterCandidateDraft(input.output)
    return adoptCharacterCopilotCandidate({
      projectId: input.projectId,
      scope,
      worldGroupId: input.worldGroupId,
      snapshot: { serialized: input.domain.rosterSnapshot, visibleNames: [] },
      candidate,
    })
  }
  if (input.domain.kind === 'outline') {
    const result = await adoptRestoredOutlineCandidate({
      projectId: input.projectId,
      scope,
      worldGroupId: input.worldGroupId,
      mode: input.domain.mode,
      parentVolumeId: input.domain.parentVolumeId,
      snapshot: input.domain.snapshot,
      draft: input.output,
    })
    const written = Array.from({ length: result.writtenCount }, (_, index) => ({
      id: index === 0 ? (result.firstId ?? 0) : 0,
      fields: ['title', 'summary'],
    }))
    return { ...emptyAdoptResult(), written, skipped: result.skippedReasons.map(reason => ({ reason, data: input.output })) }
  }
  if (input.domain.kind === 'detail') {
    return adoptDetailAuthoringCandidateV1({ ...input.domain, scope, worldGroupId: input.worldGroupId, draft: input.output })
  }
  if (input.domain.kind === 'prose') {
    const result = await adoptRestoredProseCandidate({
      projectId: input.projectId,
      scope,
      worldGroupId: input.worldGroupId,
      operation: input.domain.operation,
      outlineNodeId: input.domain.outlineNodeId,
      snapshot: input.domain.snapshot,
      draft: input.output,
    })
    return { ...emptyAdoptResult(), written: [{ id: result.chapterId, fields: ['content'] }] }
  }
  if (input.domain.kind === 'chapter-organization') {
    let candidate: ChapterOrganizationCandidate
    try {
      candidate = JSON.parse(input.output) as ChapterOrganizationCandidate
    } catch {
      throw new SfProjectCopyError("/source_bbae1aea697a36db5c02c80f", '整理本章候选必须是合法 JSON；请先修正候选后再采纳。')
    }
    if (
      candidate.type !== 'chapter-organization'
      || candidate.projectId !== input.projectId
      || candidate.chapterId !== input.domain.chapterId
      || candidate.sourceTextHash !== input.domain.sourceTextHash
    ) {
      throw new SfProjectCopyError("/source_5cfbd0a8ea06e166c2659f2e", '整理本章候选的项目、章节或来源 hash 不匹配，请重新运行节点。')
    }
    if (!await isChapterOrganizationCurrent(candidate)) {
      throw new SfProjectCopyError("/source_1c626f360e4f6a84003e1f12", '章节正文已变化，这批整理候选已过期；请重新运行“整理本章”。')
    }
    const run = await persistChapterOrganizationCandidate(candidate)
    const adopted = await adoptChapterOrganizationSelection({
      run,
      selection: selectAllChapterOrganizationCandidates(candidate),
    })
    const written = Object.entries(adopted.written).flatMap(([domain, count]) => (
      count > 0 ? [{ id: 0, fields: [domain] }] : []
    ))
    return { ...emptyAdoptResult(), written }
  }
  if (input.domain.kind === 'facts') {
    let candidates: Parameters<typeof adoptFactCandidates>[0]['candidates']
    try {
      const sourceChapter = await db.chapters.get(input.domain.chapterId)
      candidates = parseCanonicalFactCandidateDraftV1({
        raw: input.output,
        chapterContent: normalizeChapterText(sourceChapter?.content ?? ''),
      })
    } catch {
      throw new SfProjectCopyError("/source_8551d2caede9fa36ee4ca8ec", '事实候选必须是合法 JSON；请先修正候选后再采纳。')
    }
    const chapter = await db.chapters.get(input.domain.chapterId)
    if (!chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_e67e4d4577239fc41d527813", '事实候选来源章节不存在或不属于当前作品。')
    }
    if (await hashChapterText(chapter.content || '') !== input.domain.sourceTextHash) {
      throw new SfProjectCopyError("/source_a9958fac74831668fc30a16a", '章节正文已变化，这批事实候选已过期；请重新运行事实节点。')
    }
    const result = await adoptFactCandidates({
      projectId: input.projectId,
      scope,
      sourceChapterId: input.domain.chapterId,
      worldGroupId: input.worldGroupId,
      candidates,
    })
    return { ...emptyAdoptResult(), written: result.written ? [{ id: 0, fields: ['temporalFacts'] }] : [] }
  }
  return null
}
