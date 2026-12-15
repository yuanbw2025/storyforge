import { ProjectCopyDiagnosticError, ProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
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
import { modelDispatchWasCancelledV1, ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import {
  adoptCharacterCopilotCandidate,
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
  prepareCharacterSupplementCopilotV1,
} from '../agent/character-supplement-copilot'
import {
  adoptRestoredStoryArcCandidate,
  prepareStoryArcCopilot,
  runStoryArcCreativeReliabilityV1,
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
  runOutlineCreativeReliabilityV1,
  type OutlineCopilotMode,
} from '../agent/outline-copilot'
import {
  prepareProseCopilot,
  adoptRestoredProseCandidate,
  runProseCreativeReliabilityV1,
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
import { assembleContext } from '../registry/assemble-context'
import { db } from '../db/schema'
import type { AIConfig, WorkspaceScope } from '../types'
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
  AuthoringNodeInstance,
  AuthoringSemantic,
} from './contracts'
import { assertRecordInScope, readOwnedRows, resolveScopeLike } from '../workspace/scope'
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
      assertResumeSourcesCurrent: input.assertResumeSourcesCurrent })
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
      assertResumeSourcesCurrent: input.assertResumeSourcesCurrent })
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
  const prepared = await prepareCharacterSupplementCopilotV1({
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
  })
  const binding = await domainBinding(input)
  const variants: string[] = []
  for (let index = 0; index < generationCount(input.node, input.inputs); index += 1) {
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
  for (let index = 0; index < generationCount(input.node, input.inputs); index += 1) {
    const result = await runStoryArcCreativeReliabilityV1({
      prepared,
      assertBeforeModelCall: input.assertResumeSourcesCurrent,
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
    domain: { kind: 'story-arc', snapshot: prepared.snapshot, mutation: prepared.mutation },
  }
}

async function executeCharacterRelation(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const scope = await resolveDomainScope(input)
  const generated = await generateCharacterRelationshipCandidateV1({
    scope,
    worldGroupId: input.worldGroupId,
    aiConfig: { ...input.aiConfig, ...generationOverrides(input.node, input.inputs) },
    authorRequest: configText(input.node, 'request'),
    assertBeforeDispatch: input.assertResumeSourcesCurrent,
    signal: input.assertResumeSourcesCurrent ? input.signal : undefined,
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
  for (let index = 0; index < generationCount(input.node, input.inputs); index += 1) {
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

async function executeOutline(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const scope = await resolveDomainScope(input)
  const supplementalContext = nonControlInput(input.inputs, executionLocale(input)), t = executionText(input)
  const template = AUTHORING_NODE_BY_ID.get(input.node.templateId)
  const mode: OutlineCopilotMode = input.node.templateId === 'outline.volume' ? 'volumes' : 'chapters'
  const configuredVolume = configText(input.node, 'volumeTitle')
  const request = requestFor(
    input.node,
    t(mode === 'volumes' ? 'volumeRequest' : 'chapterRequest'),
  )
  const modeHint = mode === 'volumes' && !/卷纲|卷级|分卷|全书大纲|规划.{0,6}卷/.test(request)
    ? t('volumeModeHint', { request })
    : request
  const requestWithTarget = configuredVolume && !modeHint.includes(configuredVolume)
    ? t('volumeTarget', { request: modeHint, title: configuredVolume })
    : modeHint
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
    authorRequest: requestWithTarget,
    supplementalContext,
    routingCategory: template?.promptModuleKey,
    contextProfile: profileForBudget(contextBudget(input.node, input.inputs, 48_000)),
    parameterValues,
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
    const result = await runOutlineCreativeReliabilityV1({
      prepared,
      assertBeforeModelCall: input.assertResumeSourcesCurrent,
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
  const allNodes = await readOwnedRows<any>(scope, 'outlineNodes', { owner: 'work' })
  const title = targetTitle(input.node, input.inputs, 'chapterTitle', 'outline.chapter')
  const candidates = allNodes.filter(node => (
    node.type === 'chapter'
    && (node.worldGroupId ?? null) === input.worldGroupId
    && (!title || node.title === title || nonControlInput(input.inputs).includes(node.title))
  ))
  if (candidates.length !== 1 || candidates[0]?.id == null) {
    throw new DetailNodeErrorV1(locale, title ? 'nodeTargetAmbiguous' : 'nodeTargetRequired', title ? { title } : undefined)
  }
  const outline = candidates[0]!
  const outlineId = outline.id!
  const siblings = allNodes
    .filter(node => node.type === 'chapter' && node.parentId === outline.parentId && (node.worldGroupId ?? null) === input.worldGroupId)
    .sort((left, right) => left.order - right.order)
  const index = siblings.findIndex(node => node.id === outline.id)
  const callMeta = {
    category: 'detail.chapter-planning',
    projectId: input.projectId,
    configOverrides: generationOverrides(input.node, input.inputs),
    contextOverflowPolicy: 'reject' as const,
  }
  const resolved = resolveRequestConfig(input.aiConfig, callMeta)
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
    const result: ChatResult = input.assertResumeSourcesCurrent || assertInstructions ? { beforeModelDispatch: async () => {
      await input.assertResumeSourcesCurrent?.()
      await assertInstructions?.()
    } } : {}
    const startedAt = Date.now()
    let raw: string
    try {
      raw = await chat(messages, input.aiConfig, {
        category: 'detail.chapter-planning',
        projectId: input.projectId,
        configOverrides: generationOverrides(input.node, input.inputs),
        contextOverflowPolicy: 'reject',
      }, input.signal, result, undefined, resolved)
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
    domain: { kind: 'detail', outlineNodeId: outlineId, chapterSummary: outline.summary },
  }
}

async function executeProse(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const scope = await resolveDomainScope(input)
  const configuredTitle = configText(input.node, 'chapterTitle')
  const t = executionText(input)
  const baseRequest = requestFor(input.node, t('proseRequest'))
  const request = configuredTitle && !baseRequest.includes(configuredTitle)
    ? t('chapterTarget', { request: baseRequest, title: configuredTitle })
    : baseRequest
  const supplementalContext = nonControlInput(input.inputs, executionLocale(input))
  const prepared = await prepareProseCopilot({
    projectId: input.projectId,
    scope,
    worldGroupId: input.worldGroupId,
    authorRequest: request,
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

async function resolveOrganizationChapter(input: DomainExecutionInput) {
  const scope = await resolveDomainScope(input)
  const title = configText(input.node, 'chapterTitle') || targetTitle(input.node, input.inputs, 'chapterTitle', 'outline.chapter')
  const [chapters, outlines] = await Promise.all([
    readOwnedRows<any>(scope, 'chapters', { owner: 'work' }),
    readOwnedRows<any>(scope, 'outlineNodes', { owner: 'work' }),
  ])
  const outlineById = new Map(outlines.flatMap(item => item.id == null ? [] : [[item.id, item] as const]))
  const candidates = chapters.filter(chapter => {
    const outline = outlineById.get(chapter.outlineNodeId)
    return (outline?.worldGroupId ?? null) === input.worldGroupId
      && (!title || chapter.title === title || outline?.title === title)
  })
  if (candidates.length !== 1 || candidates[0]?.id == null) {
    throw title
      ? new SfProjectCopyError('/source_a4155c7a4583ee1cbc16cf28', `找不到唯一的目标章节《${title}》。`, { p0: title })
      : new SfProjectCopyError('/source_8c770598740fd9b72064e1a0', '整理本章节点需要填写唯一的目标章节标题。')
  }
  const chapter = candidates[0]!
  const outline = outlineById.get(chapter.outlineNodeId)
  if (!outline?.id) throw new SfProjectCopyError("/source_c7ca6d984348c9b4c7222bbd", '目标章节缺少有效的大纲节点。')
  return { chapter, outline, scope }
}

async function executeChapterOrganization(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const { chapter, scope } = await resolveOrganizationChapter(input)
  const contextBudgetValue = contextBudget(input.node, input.inputs, 28_000)
  const canonicalContext = chapterNodeContextPolicy(input.node.templateId, contextBudgetValue, input.aiConfig)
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
  const dispatchResult: ChatResult | undefined = input.assertResumeSourcesCurrent
    ? { beforeModelDispatch: input.assertResumeSourcesCurrent } : undefined
  try {
    raw = await chat(messages, input.aiConfig, {
      category: 'chapter.continuity',
      projectId: input.projectId,
      configOverrides: generationOverrides(input.node, input.inputs),
      contextOverflowPolicy: 'reject',
    }, input.signal, ...(dispatchResult ? [dispatchResult] as const : [] as const))
    tracker.settleCall(trackerReservation, raw)
  } catch (error) {
    if (error instanceof ModelDispatchGuardRejectedV1 || modelDispatchWasCancelledV1(dispatchResult)) tracker.releaseUnsentCall(trackerReservation)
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
    },
  }
}

async function executeFactNode(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const { chapter, scope } = await resolveOrganizationChapter(input)
  const contextBudgetValue = contextBudget(input.node, input.inputs, 20_000)
  const canonicalContext = chapterNodeContextPolicy(input.node.templateId, contextBudgetValue, input.aiConfig)
  const { assembled, chapterText, messages, sourceHash } = await readFactNodeSource({
    projectId: input.projectId, scope, worldGroupId: input.worldGroupId, chapter, policy: canonicalContext,
    ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}),
  })
  if (!chapterText) throw new SfProjectCopyError("/source_9c1de95088cc47e82bea5733", '目标章节没有可抽取事实的正文。')
  if (configText(input.node, 'request')) messages.push({ role: 'user', content: configText(input.node, 'request') })
  if (input.assertResumeSourcesCurrent) await input.assertResumeSourcesCurrent()
  const raw = await chat(messages, input.aiConfig, {
    category: 'chapter.continuity',
    projectId: input.projectId,
    configOverrides: generationOverrides(input.node, input.inputs),
    contextOverflowPolicy: 'reject',
  }, input.signal, ...(input.assertResumeSourcesCurrent
      ? [{ beforeModelDispatch: input.assertResumeSourcesCurrent }] as const : [] as const))
  const candidates = parseFactExtractResult({ raw, chapterContent: chapterText })
  const sourceTextHash = await hashChapterText(chapter.content || '')
  return {
    output: JSON.stringify({ facts: candidates }, null, 2),
    semantic: 'continuity.fact',
    sourceKeys: assembled.included,
    sourceHash,
    sourceEvidence: { canonicalContext, ...(input.contextLanguage ? { contextLanguage: input.contextLanguage } : {}), included: assembled.included, omitted: assembled.omitted, trimmed: assembled.trimmed, missing: [] },
    domain: { kind: 'facts', chapterId: chapter.id!, sourceTextHash, candidateJson: JSON.stringify(candidates) },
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
    const outlineNodeId = input.domain.outlineNodeId
    const current = await db.outlineNodes.get(outlineNodeId)
    if (!current
      || !await assertRecordInScope(scope, 'outlineNodes', current, { owner: 'work' })
      || current.summary !== input.domain.chapterSummary) {
      throw new SfProjectCopyError("/source_6a989ad9228657e7797dcc00", '目标章纲已变化，请重新运行细纲节点后再采纳。')
    }
    const [characters, foreshadows] = await Promise.all([
      readOwnedRows<any>(scope, 'characters', { owner: 'world' }),
      readOwnedRows<any>(scope, 'foreshadows', { owner: 'work' }),
    ])
    const visibleCharacters = characters.filter(character => (
      Boolean(character.isCrossWorld) || (character.homeWorldGroupId ?? null) === input.worldGroupId
    ))
    const result = await adoptChapterOutlineWorkshopResult({
      raw: input.output,
      projectId: input.projectId,
      scope,
      outlineNodeId,
      chapterSummary: current.summary,
      validCharacterIds: new Set(visibleCharacters.flatMap(row => row.id == null ? [] : [row.id])),
      // 伏笔是项目级共享表，可跨世界引用；埋设/呼应/回收章节仍由其软引用处理。
      validForeshadowIds: new Set(foreshadows.flatMap(row => row.id == null ? [] : [row.id])),
    })
    if (!result.ok) throw new ProjectCopyDiagnosticError(result.reason ?? new ProjectCopyText('/source_96f28dcbcbebe7fc80a26e02', '细纲候选未能采纳。'))
    const saved = (await readOwnedRows<any>(scope, 'detailedOutlines', { owner: 'work' }))
      .filter(row => row.outlineNodeId === outlineNodeId)
    const latest = saved.sort((left, right) => right.updatedAt - left.updatedAt)[0]
    return { ...emptyAdoptResult(), written: [{ id: latest?.id ?? 0, fields: ['scenes', 'openingHook', 'endingCliffhanger'] }] }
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
