import { formatProjectCopyText as sfInstructionText2 } from "../../i18n/project-copy-value"
import { formatProjectCopyText as sfInstructionText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertCurrentStorylineInstructionLanguageV1, parseStorylineInstructionLanguageV1, storylinePolicyInstructionV1, type StorylineInstructionLanguageV1 } from '../../i18n/storyline-generation'
import { prepareRegisteredContextLocale } from '../../i18n/registered-context'
import { LocalizedDomainError } from '../../i18n/domain-error'
import { sharedErrorCopy } from '../../i18n/shared-error-copy'
import type { Transaction } from 'dexie'
import { useAIConfigStore } from '../../stores/ai-config'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { supportsVerifiedJsonObjectResponseForModelV1 } from '../ai/provider-capabilities'
import { resolveStorylineModelEvidenceV1, storylineEvidenceAnchorsV1 } from '../storyline/evidence-anchors'
import type {
  GenerationGateIssue,
  GenerationNode,
  PreparedGenerationNode,
} from '../generation/generation-node'
import { prepareGenerationNode } from '../generation/generation-node'
import { assembleContext } from '../registry/assemble-context'
import type { AdoptResult, AssembleContextResult } from '../registry/types'
import type {
  AIConfig,
  Chapter,
  ChatMessage,
  StoryArc,
  StorylineCrossing,
  StorylineProgress,
  WorkspaceScope,
} from '../types'
import {
  adoptStorylineAnalysisCandidates,
  buildStorylineProgressPrompt,
  parseCanonicalStorylineCandidateV1,
  parseStorylineProgressResult,
  validateCanonicalStorylineCandidateV1,
  type StorylineAnalysisCandidates,
} from '../storyline/storyline-progress'
import {
  readOwnedRows,
  readWorkContentRevisionRowsInTransactionV1,
  resolveReadScopeLike,
} from '../workspace/scope'
import {
  attachAgentContextInputStateV1,
  evidenceFromContextResult,
  resolveAgentContextPolicy,
  type AgentContextEvidence,
  type AgentContextProfile,
} from './context-policy'
import {
  createAgentContextCompressionSessionV1,
  type AgentContextCompressionRuntimeV1,
} from './context-compression'
import {
  buildAgentSkillInputGuidanceV1,
  resolveAgentSkillInputStateV1,
  resolveAgentSkillV1,
  type AgentSkillId,
} from './skill-registry'
import { parseStructuredOutputV1 } from './structured-output-pipeline'
import { hashCanonicalValueInTransactionV1 } from './run/hash'
import type { MasterCandidateModelIdentityV1 } from './master-candidate-semantic-review'
import { htmlToPlainText } from '../utils/html'
import { db } from '../db/schema'

export interface StorylineProgressCopilotSnapshotV1 {
  chapterId: number
  chapterUpdatedAt: number | null
  chapterContentHash: string
  arcs: Array<Pick<StoryArc, 'id' | 'name' | 'type' | 'description' | 'stages'>>
  serialized: string
}

interface StorylineProgressCopilotInputV1 {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  chapterId: number
  chapterTitle: string
  chapterContent: string
  authorRequest: string
  supplementalContext: string
  inputGuidance: string
  assembled: AssembleContextResult
  snapshot: StorylineProgressCopilotSnapshotV1
  config: AIConfig
  routingCategory: string
  generationOverrides?: { temperature?: number; maxTokens?: number }
  signal?: AbortSignal
  instructionLanguage?: StorylineInstructionLanguageV1
}

export interface PreparedStorylineProgressCopilotV1 {
  node: GenerationNode<
    StorylineProgressCopilotInputV1,
    StorylineAnalysisCandidates,
    AdoptResult
  >
  prepared: PreparedGenerationNode
  input: StorylineProgressCopilotInputV1
  contextSources: string[]
  contextEvidence: AgentContextEvidence
  snapshot: StorylineProgressCopilotSnapshotV1
  chapterId: number
  label: string
  modelIdentity: MasterCandidateModelIdentityV1
}

interface StorylineProgressCopilotDependenciesV1 {
  runAI?: (messages: ChatMessage[]) => Promise<string>
  observeModel?: (run: (messages: ChatMessage[], result?: ChatResult) => Promise<string>, contextEvidence: AgentContextEvidence) =>
    (messages: ChatMessage[]) => Promise<string>
  readCurrent?: () => Promise<StorylineProgressCopilotSnapshotV1>
  adoptOutput?: (candidate: StorylineAnalysisCandidates) => Promise<AdoptResult>
}

export class StorylineProgressCopilotStaleError extends LocalizedDomainError {
  constructor() {
    super('目标章节或故事线状态已在候选生成后发生变化，请重新映射。')
    this.name = 'StorylineProgressCopilotStaleError'
  }
  formatNative(locale: import('../../i18n/catalog').LangCode): string { return sharedErrorCopy(locale, '/source_d789b319838484472ec58ae5') }
}

function arcBoundaries(rows: StoryArc[]): StorylineProgressCopilotSnapshotV1['arcs'] {
  return rows
    .filter(row => row.id != null)
    .map(row => ({
      id: row.id!,
      name: row.name,
      type: row.type,
      description: row.description ?? '',
      stages: row.stages,
    }))
    .sort((left, right) => left.id - right.id)
}

export async function readStorylineProgressTargetV1(
  projectId: number,
  chapterId: number,
  scope?: WorkspaceScope,
  transaction?: Transaction,
) {
  const resolved = scope ?? await resolveReadScopeLike(projectId)
  const read = <T,>(table: string) => transaction
    ? readWorkContentRevisionRowsInTransactionV1<T>(transaction, resolved, table, { owner: 'work' })
    : readOwnedRows<T>(resolved, table, { owner: 'work' })
  const [chapters, arcs, progress, crossings] = await Promise.all([
    read<Chapter>('chapters'),
    read<StoryArc>('storyArcs'),
    read<StorylineProgress>('storylineProgress'),
    read<StorylineCrossing>('storylineCrossings'),
  ])
  const chapter = chapters.find(row => row.id === chapterId)
  if (!chapter) throw new SfProjectCopyError("/source_11dccbbb25c52ff4128aec49", '目标章节不存在或不属于当前作品。')
  const chapterContent = htmlToPlainText(chapter.content || '').trim()
  if (!chapterContent) throw new SfProjectCopyError("/source_8146223815663ae1eed3a7d6", '目标章节没有可映射的正文。')
  const boundaries = arcBoundaries(arcs)
  if (!boundaries.length) throw new SfProjectCopyError("/source_4db92837249ac0da9f9af8a0", '当前作品尚未登记故事线。')
  const chapterContentHash = hashCanonicalValueInTransactionV1(chapterContent)
  const chapterUpdatedAt = chapter.updatedAt ?? null
  const serialized = JSON.stringify({
    chapterId,
    chapterUpdatedAt,
    chapterContentHash,
    arcs: boundaries,
    progress: progress
      .map(row => ({ id: row.id ?? null, arcId: row.arcId, updatedAt: row.updatedAt ?? null }))
      .sort((left, right) => (left.id ?? 0) - (right.id ?? 0)),
    crossings: crossings
      .map(row => ({ id: row.id ?? null, arcIdA: row.arcIdA, arcIdB: row.arcIdB, chapterId: row.chapterId, updatedAt: row.updatedAt ?? null }))
      .sort((left, right) => (left.id ?? 0) - (right.id ?? 0)),
  })
  const snapshot: StorylineProgressCopilotSnapshotV1 = { chapterId, chapterUpdatedAt, chapterContentHash, arcs: boundaries, serialized }
  return { chapter, chapterContent, snapshot }
}

function parseCandidateDraft(
  draft: string,
  input: Pick<StorylineProgressCopilotInputV1, 'chapterContent' | 'snapshot'>,
): StorylineAnalysisCandidates {
  return parseStructuredOutputV1({
    raw: draft,
    contract: {
      version: 1,
      schemaId: 'storyline-progress-analysis.v2',
      target: `chapter:${input.snapshot.chapterId}:storyline-progress`,
      root: 'object',
      maxChars: 120_000,
      allowedRootFields: ['progress', 'crossings', 'newArcs'],
      requiredRootFields: ['progress', 'crossings', 'newArcs'],
    },
    parse: value => {
      const source = value as Record<string, unknown>
      if (!Array.isArray(source.progress) || !Array.isArray(source.crossings) || !Array.isArray(source.newArcs)) {
        throw new SfProjectCopyError("/source_2a562018960b85754ec18a0f", '故事线进度候选的三个字段都必须是数组。')
      }
      const normalized = parseStorylineProgressResult({
        raw: JSON.stringify(resolveStorylineModelEvidenceV1(source, input.chapterContent)),
        chapterContent: input.chapterContent,
        arcs: input.snapshot.arcs,
      })
      if (
        source.progress.length !== normalized.progress.length
        || source.crossings.length !== normalized.crossings.length
        || source.newArcs.length !== normalized.newArcs.length
      ) throw new SfProjectCopyError("/source_4b93ca96d1870d4ed6da6216", '候选没有通过故事线闭集或正文逐字证据校验。')
      if (normalized.progress.length + normalized.crossings.length + normalized.newArcs.length === 0) {
        throw new SfProjectCopyError("/source_52a80959c4e4c7fe51902f26", '本章没有足够证据映射到故事线。')
      }
      return normalized
    },
  })
}

function candidateIssues(
  candidate: StorylineAnalysisCandidates,
  input: Pick<StorylineProgressCopilotInputV1, 'chapterContent' | 'snapshot' | 'instructionLanguage'>,
): GenerationGateIssue[] {
  const sfInstructionLocale = input.instructionLanguage?.locale
  try {
    validateCanonicalStorylineCandidateV1({
      candidate,
      chapterContent: input.chapterContent,
      arcs: input.snapshot.arcs,
    })
    return []
  } catch (error) {
    return [{
      code: 'storyline-progress-invalid',
      message: error instanceof Error ? sfInstructionLocale && error instanceof LocalizedDomainError ? error.formatNative(sfInstructionLocale) : error.message : sfInstructionText2(sfInstructionLocale,"/source_9b141a1ae4c62b81bf0524a8",'故事线进度候选无效。'),
    }]
  }
}

function buildMessages(input: StorylineProgressCopilotInputV1): ChatMessage[] {
  const sfInstructionLocale = input.instructionLanguage?.locale
  const supplemental = input.supplementalContext.trim()
    ? ((sfPromptP04)=>sfInstructionText(sfInstructionLocale,"/source_5ea165a06de934edd21b5e72",`\n\n【本轮已验证上游候选（尚未采纳，不属于 Canon）】\n${sfPromptP04}`,{p0:sfPromptP04}))(`${(input.supplementalContext.trim())}`)
    : ''
  // Frozen write-target bindings and chapter body are derived from the same
  // registered storyArcs/chapterContent snapshot that adoption validates.
  const [contract, targetInput] = buildStorylineProgressPrompt({ chapterTitle: input.chapterTitle, chapterContent: input.chapterContent, arcs: input.snapshot.arcs, evidenceAnchors: storylineEvidenceAnchorsV1(input.chapterContent).map(({ anchorId, quote }) => ({ anchorId, quote })), instructionLocale: sfInstructionLocale })
  return [
    {
      role: 'system',
      content: ((sfPromptP03)=>sfInstructionText(sfInstructionLocale,"/source_aa29fbddf9f633fb373a4466",`你是StoryForge大纲Agent，当前执行storyline-progress Skill，形成作者确认候选，不改写正文或自动改变故事线规划。\n${sfPromptP03}`,{p0:sfPromptP03}))(`${(contract.content)}`),
    },
    {
      role: 'user',
      content: [
        input.inputGuidance,
        targetInput.content,
        ((sfPromptP02,sfPromptP1)=>sfInstructionText(sfInstructionLocale,"/source_c45618507eb38b672138b5f4",`【作者要求】\n${sfPromptP02}${sfPromptP1}`,{p0:sfPromptP02,p1:sfPromptP1}))(`${(input.authorRequest)}`,`${(supplemental)}`),
        ((sfPromptP0)=>sfInstructionText(sfInstructionLocale,"/source_7d931806d3856158d4452e44",`【正式上下文】\n${sfPromptP0}`,{p0:sfPromptP0}))(`${(input.assembled.text || sfInstructionText(sfInstructionLocale,"/source_8e5e683b4afb0a84b684e3c7",'（当前没有可用的正式上下文）'))}`),
        sfInstructionText(sfInstructionLocale,"/source_19f1411e175c56e01dbac95e",'请只输出本章有逐字证据支持的故事线映射 JSON。'),
      ].join('\n\n'),
    },
  ]
}

async function readChapterContent(
  projectId: number,
  chapterId: number,
  scope?: WorkspaceScope,
): Promise<string> {
  const resolved = scope ?? await resolveReadScopeLike(projectId)
  const row = (await readOwnedRows<Chapter>(resolved, 'chapters', { owner: 'work' }))
    .find(chapter => chapter.id === chapterId)
  const content = htmlToPlainText(row?.content || '').trim()
  if (!content) throw new SfProjectCopyError("/source_8146223815663ae1eed3a7d6", '目标章节没有可映射的正文。')
  return content
}

export async function prepareStorylineProgressCopilotV1(
  input: {
    projectId: number
    scope?: WorkspaceScope
    worldGroupId: number | null
    chapterId: number
    authorRequest: string
    skillId?: AgentSkillId
    supplementalContext?: string
    routingCategory?: string
    contextProfile?: AgentContextProfile
    configOverride?: AIConfig
    generationOverrides?: { temperature?: number; maxTokens?: number }
    contextCompressionRuntime?: AgentContextCompressionRuntimeV1
    signal?: AbortSignal
    instructionLanguage?: StorylineInstructionLanguageV1
  },
  dependencies: StorylineProgressCopilotDependenciesV1 = {},
): Promise<PreparedStorylineProgressCopilotV1> {
  const instructionLanguage = input.instructionLanguage === undefined ? undefined : parseStorylineInstructionLanguageV1(input.instructionLanguage)
  const sfInstructionLocale = instructionLanguage?.locale
  if (instructionLanguage) {
    await assertCurrentStorylineInstructionLanguageV1(instructionLanguage)
    await prepareRegisteredContextLocale(instructionLanguage.locale)
  }
  const request = input.authorRequest.trim()
  if (request.length < 2) throw new SfProjectCopyError("/source_b040e35f462e3498df8a905b", '请至少输入 2 个字符的故事线映射要求。')
  const skill = resolveAgentSkillV1('outline', input.skillId ?? 'outline.storyline-progress')
  if (skill.executionMode !== 'storyline-progress') {
    throw new SfProjectCopyError("/source_fbcdd13b37c6f5c04d1fc2bf", '故事线进度 Copilot 只接受 outline.storyline-progress Skill。')
  }
  const project = await db.projects.get(input.projectId)
  if (!project) throw new SfProjectCopyError("/source_0f5ac0f0ed2a30154840433e", '项目不存在。')
  if (project.enableMultiWorld && input.worldGroupId == null) throw new SfProjectCopyError("/source_68cc45d66e1abfd127c0f962", '多世界项目必须先选择一个世界。')
  const worldGroupId = project.enableMultiWorld ? input.worldGroupId : null
  const readScope = input.scope ?? await resolveReadScopeLike(input.projectId)
  const scope = readScope
  const { snapshot: before } = await readStorylineProgressTargetV1(input.projectId, input.chapterId, scope)
  const routingCategory = input.routingCategory ?? 'agent.outline.storyline-progress'
  const config = input.configOverride ?? resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: routingCategory },
  ).config
  const contextProfile = input.contextProfile ?? 'balanced'
  const contextPolicy = resolveAgentContextPolicy(skill.contextTaskKind, contextProfile)
  const compression = input.contextCompressionRuntime
    ? createAgentContextCompressionSessionV1({
        locale: sfInstructionLocale ?? 'zh-CN',
        policy: skill.contextCompression,
        config,
        projectId: input.projectId,
        authorRequest: request,
        routingCategory,
        signal: input.signal,
        runtime: input.contextCompressionRuntime,
      })
    : undefined
  const assembled = await assembleContext({
    ...(instructionLanguage ? { locale: instructionLanguage.locale } : {}),
    projectId: input.projectId,
    scope,
    worldGroupId,
    chapterId: input.chapterId,
    modelConfig: config, provider: config.provider,
    model: config.model,
    sourceKeys: [...skill.contextSourceKeys],
    inputBudgetMaxTokens: contextPolicy.maxInputTokens,
    sourceBudgetScale: contextPolicy.sourceBudgetScale,
    sourceTransformer: compression?.sourceTransformer,
  })
  const { snapshot, chapter, chapterContent } = await readStorylineProgressTargetV1(input.projectId, input.chapterId, scope)
  if (before.serialized !== snapshot.serialized) throw new StorylineProgressCopilotStaleError()
  const inputState = resolveAgentSkillInputStateV1(skill, [assembled])
  const contextEvidence = attachAgentContextInputStateV1(
    evidenceFromContextResult(contextProfile, assembled),
    inputState,
  )
  const nodeInput: StorylineProgressCopilotInputV1 = {
    projectId: input.projectId,
    scope,
    worldGroupId,
    chapterId: input.chapterId,
    chapterTitle: chapter.title,
    chapterContent,
    authorRequest: request,
    supplementalContext: input.supplementalContext ?? '',
    inputGuidance: buildAgentSkillInputGuidanceV1(skill, inputState, instructionLanguage ? {
      locale: instructionLanguage.locale, instruction: await storylinePolicyInstructionV1(skill, inputState, instructionLanguage.locale),
    } : undefined),
    assembled,
    snapshot,
    config,
    routingCategory,
    generationOverrides: input.generationOverrides,
    signal: input.signal,
    ...(instructionLanguage ? { instructionLanguage } : {}),
  }
  const runAI = dependencies.runAI ?? dependencies.observeModel?.(
    (messages, result) => callStorylineProgressModel(nodeInput, messages, result), contextEvidence,
  )
  const node = createStorylineProgressCopilotNodeV1(nodeInput, { ...dependencies, runAI })
  return {
    node,
    prepared: prepareGenerationNode(node, nodeInput),
    input: nodeInput,
    contextSources: assembled.included,
    contextEvidence,
    snapshot,
    chapterId: input.chapterId,
    label: ((sfPromptP05)=>sfInstructionText2(sfInstructionLocale,"/source_9a69cefc2a5dbc8efabd7884",`映射章节“${sfPromptP05}”的故事线进度`,{p0:sfPromptP05}))(`${(chapter.title)}`),
    modelIdentity: { provider: config.provider, model: config.model },
  }
}

function callStorylineProgressModel(input: StorylineProgressCopilotInputV1, messages: ChatMessage[], result?: ChatResult) {
  return chat(messages, input.config, {
    category: input.routingCategory,
    projectId: input.projectId,
    // B20a: only an explicit author limit caps the wire output; without one,
    // dispatch follows the bound connection's evidenced capacity (the old
    // fixed 8k application quota is gone).
    configOverrides: {
      ...(input.generationOverrides?.maxTokens != null
        ? { maxTokens: input.generationOverrides.maxTokens }
        : {}),
      temperature: input.generationOverrides?.temperature ?? 0.2,
    },
    contextOverflowPolicy: 'reject',
  }, input.signal, result, supportsVerifiedJsonObjectResponseForModelV1(input.config) ? { responseFormat: 'json_object' } : undefined)
}

export function createStorylineProgressCopilotNodeV1(
  input: StorylineProgressCopilotInputV1,
  dependencies: StorylineProgressCopilotDependenciesV1 = {},
): PreparedStorylineProgressCopilotV1['node'] {
  const readCurrent = dependencies.readCurrent ??
    (async () => (await readStorylineProgressTargetV1(input.projectId, input.chapterId, input.scope)).snapshot)
  const adoptOutput = dependencies.adoptOutput ?? (candidate => adoptStorylineAnalysisCandidates({
    projectId: input.projectId,
    scope: input.scope,
    chapterId: input.chapterId,
    snapshot: input.snapshot,
    candidate,
  }))
  const runAI = dependencies.runAI ?? (messages => callStorylineProgressModel(input, messages))
  return {
    id: `agent.outline.storyline-progress:${input.projectId}:${input.chapterId}:${input.snapshot.chapterContentHash.slice(0, 12)}`,
    kind: 'outline.storyline-progress',
    editableInput: true,
    assembleInput: buildMessages,
    run: async messages => parseCandidateDraft(await runAI(messages), input),
    gate: output => {
      const issues = candidateIssues(output, input)
      return { status: issues.length ? 'blocked' : 'pass', issues }
    },
    adopt: async output => {
      const current = await readCurrent()
      if (current.serialized !== input.snapshot.serialized) throw new StorylineProgressCopilotStaleError()
      const chapterContent = await readChapterContent(input.projectId, input.chapterId, input.scope)
      const candidate = validateCanonicalStorylineCandidateV1({
        candidate: output,
        chapterContent,
        arcs: current.arcs,
      })
      return adoptOutput(candidate)
    },
  }
}

export function parseStorylineProgressCandidateDraftV1(draft: string): StorylineAnalysisCandidates {
  return parseStructuredOutputV1({
    raw: draft,
    contract: {
      version: 1,
      schemaId: 'storyline-progress-candidate.v1',
      target: 'storyline-progress:restored-candidate',
      root: 'object',
      maxChars: 120_000,
      allowedRootFields: ['progress', 'crossings', 'newArcs'],
      requiredRootFields: ['progress', 'crossings', 'newArcs'],
    },
    parse: value => {
      const raw = value as Record<string, unknown>
      if (!Array.isArray(raw.progress) || !Array.isArray(raw.crossings) || !Array.isArray(raw.newArcs)) {
        throw new SfProjectCopyError("/source_995895ce74bd608646816855", '故事线进度候选缺少三个数组字段。')
      }
      return parseCanonicalStorylineCandidateV1(raw)
    },
  })
}

export async function adoptRestoredStorylineProgressCandidateV1(input: {
  projectId: number
  scope?: WorkspaceScope
  chapterId: number
  snapshot: StorylineProgressCopilotSnapshotV1
  draft: string
}, transaction?: Transaction): Promise<AdoptResult> {
  const { snapshot, chapterContent } = await readStorylineProgressTargetV1(input.projectId, input.chapterId, input.scope, transaction)
  if (snapshot.serialized !== input.snapshot.serialized) throw new StorylineProgressCopilotStaleError()
  const candidate = validateCanonicalStorylineCandidateV1({
    candidate: parseStorylineProgressCandidateDraftV1(input.draft),
    chapterContent,
    arcs: snapshot.arcs,
  })
  return adoptStorylineAnalysisCandidates({
    projectId: input.projectId,
    scope: input.scope,
    chapterId: input.chapterId,
    snapshot,
    candidate,
  }, transaction)
}
