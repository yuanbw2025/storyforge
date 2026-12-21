import { ProjectCopyDiagnosticError as LocalizedFailure, ProjectCopyText as FailureMessage, joinProjectCopyMessages } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie from 'dexie'
import { workAuthoringIntentResourceKeyV1 } from '../context-gateway/work-intent-provider'
import type { LangCode } from '../../i18n/catalog'
import { prepareMasterGenerationLocale, masterGenerationTranslator } from '../../i18n/master-generation'
import { masterUITranslator } from '../../i18n/master-ui'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../i18n/builtin-prompts'
import { storyCoreFieldLabelV1, storyCoreHardSystemV1 } from '../../i18n/core-generation'
import { buildCoreSkillInputGuidanceV1 } from './core-input-guidance'
import { usePromptStore } from '../../stores/prompt'
import { storyCoreMethodFlags } from '../creation/story-core-content-skill'
import { prepareModelCapacityV1, getModelCapacityV1, modelInputBudgetV1 } from '../ai/model-capacity'
import { resolveFieldGenerationRequestModeV1 } from './field-generation-request-mode'
import { useAIConfigStore } from '../../stores/ai-config'
import { chat, resolveRequestConfig, type ChatResult, type AIRequestConfigResolution } from '../ai/client'
import type { FieldGenerationMode } from '../ai/field-generation-context'
import { db } from '../db/schema'
import type {
  GenerationGateIssue,
  GenerationNode,
  PreparedGenerationNode,
} from '../generation/generation-node'
import { prepareGenerationNode } from '../generation/generation-node'
import { adopt } from '../registry/adopt'
import { assembleContext } from '../registry/assemble-context'
import {
  STORY_CORE_GENERATABLE_FIELD_SPECS,
  type StoryCoreGeneratableField,
} from '../registry/field-registry'
import type { AdoptResult, AssembleContextResult } from '../registry/types'
import type { AIConfig, ChatMessage, StoryCore } from '../types'
import type { WorkspaceScope } from '../types/world-ownership'
import {
  readOwnedRows,
  resolveReadScopeLike,
  resolveScope,
  scopeTransactionTables,
} from '../workspace/scope'
import {
  createAgentContextCompressionSessionV1,
  type AgentContextCompressionRuntimeV1,
} from './context-compression'
import {
  attachAgentContextInputStateV1,
  evidenceFromContextResult,
  resolveAgentContextPolicy,
  type AgentContextEvidence,
  type AgentContextProfile,
} from './context-policy'
import type { MasterCandidateModelIdentityV1 } from './master-candidate-semantic-review'
import {
  resolveAgentSkillInputStateV1,
  resolveAgentSkillV1,
  type AgentSkillId,
} from './skill-registry'
import {
  executeContextGatewayV1,
  type ContextGatewayExecutionV1,
} from '../context-gateway/execution'
import { isContextGatewayRequiredForWriteTargetV1 } from '../context-gateway/skill-policy'
import {
  assembleContextGatewayPacketV1,
  contextGatewayInputStateSourceKeysV1,
  projectContextGatewayInputStateV1,
} from './context-gateway-input'
import { parseStructuredOutputV1 } from './structured-output-pipeline'
import {
  freezePromptExecutionOptionsV1,
  parsePromptExecutionOptionsV1,
  resolvePromptExecutionInstructionLocaleV1,
  renderFrozenPromptExecutionV1,
  type PromptExecutionEvidenceV1,
  type PromptExecutionOptionsV1,
} from './prompt-execution'

export const STORY_CORE_FIELDS = STORY_CORE_GENERATABLE_FIELD_SPECS.map(spec => spec.field)

export type StoryCoreField = StoryCoreGeneratableField
export type StoryCoreFieldOperationV1 = 'create' | FieldGenerationMode

export interface StoryCoreCopilotCandidate {
  field: StoryCoreField
  value: string
}

export interface StoryCoreCopilotSnapshot {
  id: number | null
  ragDocumentId: string | null
  updatedAt: number | null
  serialized: string
  values: Record<StoryCoreField, string>
}

export interface StoryCoreCopilotInput {
  instructionLocale?: LangCode
  projectId: number
  projectName: string
  scope?: WorkspaceScope
  worldGroupId: number | null
  authorRequest: string
  supplementalContext: string
  inputGuidance: string
  targetField: StoryCoreField
  mode: StoryCoreFieldOperationV1
  assembled: AssembleContextResult
  snapshot: StoryCoreCopilotSnapshot
  config: AIConfig
  routingCategory: string
  generationOverrides?: { temperature?: number; maxTokens?: number }
  frozenPromptMessages?: ChatMessage[]
  promptExecutionEvidence?: PromptExecutionEvidenceV1
  signal?: AbortSignal
  modelAuthority?: { resolution: AIRequestConfigResolution; assertMayDispatch: () => Promise<void> }
}

export interface PreparedStoryCoreCopilot {
  node: GenerationNode<StoryCoreCopilotInput, StoryCoreCopilotCandidate, AdoptResult>
  prepared: PreparedGenerationNode
  input: StoryCoreCopilotInput
  contextSources: string[]
  contextEvidence: AgentContextEvidence
  snapshot: StoryCoreCopilotSnapshot
  targetField: StoryCoreField
  label: string
  modelIdentity: MasterCandidateModelIdentityV1
  /** Team-budget reservation forecast — an accounting number, never a
   * dispatch cap. Explicit author limits lead; the capacity-derived
   * outputBudget follows (B20a: this is the same number old runs reserved,
   * kept so the real pre-dispatch budget gate and restored-run accounting
   * stay unchanged while the wire dispatch no longer projects it). */
  outputForecastTokens: number
  promptExecutionEvidence?: PromptExecutionEvidenceV1
  contextGatewayExecution?: ContextGatewayExecutionV1
}

interface StoryCoreCopilotDependencies {
  runAI?: (messages: ChatMessage[]) => Promise<string>
  /** Opt-in durable owner of the same request, before schema handling. */
  runModel?: (assertCurrent: () => Promise<void>, ...request: Parameters<typeof chat>) => ReturnType<typeof chat>
  observeModel?: (send: (messages: ChatMessage[], result: ChatResult) => Promise<string>, messages: ChatMessage[]) => Promise<string>
  readCurrent?: () => Promise<StoryCoreCopilotSnapshot>
  adoptOutput?: (candidate: StoryCoreCopilotCandidate) => Promise<AdoptResult>
}

export const STORY_CORE_FIELD_CAPABILITIES = new Map(
  STORY_CORE_GENERATABLE_FIELD_SPECS.map(spec => [spec.field, spec.aiGeneration]),
) as ReadonlyMap<StoryCoreField, typeof STORY_CORE_GENERATABLE_FIELD_SPECS[number]['aiGeneration']>

export const STORY_CORE_FIELD_LABELS = Object.fromEntries(
  STORY_CORE_GENERATABLE_FIELD_SPECS.map(spec => [spec.field, spec.aiGeneration.label]),
) as Record<StoryCoreField, string>

export class StoryCoreCopilotStaleError extends LocalizedFailure {
  constructor() {
    super(new FailureMessage('/source_8e1879632cee0bab2324ea46', '故事核心已在候选生成后发生变化。为避免覆盖作者的新修改，请重新生成候选。'))
    this.name = 'StoryCoreCopilotStaleError'
  }
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function valuesOf(row: StoryCore | null): Record<StoryCoreField, string> {
  return {
    logline: asText(row?.logline),
    concept: asText(row?.concept),
    theme: asText(row?.theme),
    centralConflict: asText(row?.centralConflict),
    plotPattern: asText(row?.plotPattern),
    mainPlot: asText(row?.mainPlot),
    subPlots: asText(row?.subPlots),
  }
}

function snapshotOf(row: StoryCore | null): StoryCoreCopilotSnapshot {
  const values = valuesOf(row)
  return {
    id: row?.id ?? null,
    ragDocumentId: row?.ragDocumentId ?? null,
    updatedAt: row?.updatedAt ?? null,
    serialized: JSON.stringify({
      id: row?.id ?? null,
      ragDocumentId: row?.ragDocumentId ?? null,
      updatedAt: row?.updatedAt ?? null,
      values,
    }),
    values,
  }
}

async function readSnapshot(
  projectId: number,
  scope?: WorkspaceScope,
): Promise<StoryCoreCopilotSnapshot> {
  const resolved = scope ?? await resolveReadScopeLike(projectId)
  const row = (await readOwnedRows<StoryCore>(resolved, 'storyCores', { owner: 'work' }))[0] ?? null
  return snapshotOf(row)
}

function assertAuthorRequest(value: string): string {
  const request = value.trim()
  if (request.length < 2) throw new SfProjectCopyError("/source_928e5e53e49a54eb3d7ea31f", '请至少输入 2 个字符的故事核心要求。')
  return request
}

export function resolveStoryCoreFieldV1(request: string): StoryCoreField {
  const explicit = /(?:目标字段|\btargetField)\s*=\s*(logline|concept|theme|centralConflict|plotPattern|mainPlot|subPlots)\b/i.exec(request)?.[1]
  if (explicit) {
    return STORY_CORE_FIELDS.find(field => field.toLowerCase() === explicit.toLowerCase())!
  }
  const aliases: Array<[StoryCoreField, RegExp]> = [
    ['logline', /一句话故事|故事梗概句/],
    ['concept', /故事概念|高概念/],
    ['theme', /故事主题|主题命题/],
    ['centralConflict', /核心冲突|中心冲突/],
    ['plotPattern', /故事模式|情节模式/],
    ['mainPlot', /故事主线|主情节/],
    ['subPlots', /故事复线|故事副线/],
  ]
  const matched = aliases.find(([, pattern]) => pattern.test(request))?.[0]
  if (!matched) throw new SfProjectCopyError("/source_260525fc634f6beee375806c", '故事核心任务缺少明确的目标字段。')
  return matched
}

export function resolveStoryCoreModeV1(request: string): FieldGenerationMode {
  return resolveFieldGenerationRequestModeV1(request)
}

export function parseStoryCoreCandidateDraft(draft: string): StoryCoreCopilotCandidate {
  return parseStructuredOutputV1({
    raw: draft,
    contract: {
      version: 1,
      schemaId: 'story-core-candidate.v1',
      target: 'storyCores.field',
      root: 'object',
      maxChars: Infinity,
      allowedRootFields: ['field', 'value'],
      requiredRootFields: ['field', 'value'],
      unknownRootFieldMessage: '故事核心候选只能包含 field 和 value。',
      missingRootFieldMessage: '故事核心候选只能包含 field 和 value。',
    },
    parse: value => {
      const source = value as Record<string, unknown>
      if (!STORY_CORE_FIELDS.includes(source.field as StoryCoreField)) {
        throw new SfProjectCopyError("/source_f00fc7605ecf43d5b3cf86d8", '故事核心候选 field 不在允许范围。')
      }
      const field = source.field as StoryCoreField
      if (typeof source.value !== 'string' || source.value.trim().length < 2) {
        throw ((sfErrorP03) => new SfProjectCopyError("/source_41bda980ee29d5144dbcf289", `故事核心候选 ${sfErrorP03}.value 至少需要 2 个字符。`, {p0: sfErrorP03}))(`${(field)}`)
      }
      const fieldValue = source.value.trim()

      return { field, value: fieldValue }
    },
  })
}

function candidateIssues(
  candidate: StoryCoreCopilotCandidate,
  input: Pick<StoryCoreCopilotInput, 'targetField' | 'snapshot'>,
  rejectInvalid = false,
): GenerationGateIssue[] {
  let parsed: StoryCoreCopilotCandidate
  try {
    parsed = parseStoryCoreCandidateDraft(JSON.stringify(candidate))
  } catch (error) {
    const fallback = new FailureMessage('/source_62809ef76ea4348d80ef1919', '故事核心候选结构无效。')
    if (rejectInvalid) throw error instanceof Error ? error : new LocalizedFailure(fallback)
    return [{
      code: 'story-core-invalid-structure',
      message: error instanceof Error ? error.message : fallback.original,
    }]
  }
  const issues: { code: string; message: FailureMessage }[] = []
  if (parsed.field !== input.targetField) {
    issues.push({
      code: 'story-core-field-mismatch',
      message: new FailureMessage('/source_0fe5e3c49e4f4b4c0c571541', `本轮只允许修改 ${input.targetField}，候选却请求修改 ${parsed.field}。`, { p0: input.targetField, p1: parsed.field }),
    })
  }
  if (parsed.value === input.snapshot.values[input.targetField].trim()) {
    issues.push({ code: 'story-core-unchanged', message: new FailureMessage('/source_bd922c61181261f8a02a2bc1', '候选与目标字段当前内容完全相同。') })
  }
  if (rejectInvalid && issues.length) throw new LocalizedFailure(joinProjectCopyMessages(issues.map(issue => issue.message), '；'))
  return issues.map(({ code, message }) => ({ code, message: message.original }))
}

function storyCoreHardSystem(input: StoryCoreCopilotInput): string {
  return storyCoreHardSystemV1(input.instructionLocale ?? 'zh-CN', {
    field: input.targetField, mode: input.mode,
    dependencies: STORY_CORE_FIELD_CAPABILITIES.get(input.targetField)!.directDependencies,
  })
}

function buildStoryCoreMessages(input: StoryCoreCopilotInput): ChatMessage[] {
  if (input.frozenPromptMessages) return input.frozenPromptMessages.map(message => ({ ...message }))
  const t = masterGenerationTranslator(input.instructionLocale ?? 'zh-CN')
  const supplemental = input.supplementalContext.trim()
    ? '\n\n' + t('storySupplemental', { text: input.supplementalContext.trim() })
    : ''
  return [{
    role: 'system',
    content: storyCoreHardSystem(input),
  }, {
    role: 'user',
    content: [
      input.inputGuidance,
      t('storyAuthorRequest', { text: input.authorRequest + supplemental }),
      t('storyWorkTitle', { text: input.projectName }),
      t('storyContext', { text: input.assembled.text || t('officialEmpty') }),
    ].join('\n\n'),
  }]
}

async function adoptCandidate(input: {
  projectId: number
  scope?: WorkspaceScope
  snapshot: StoryCoreCopilotSnapshot
  targetField: StoryCoreField
  candidate: StoryCoreCopilotCandidate
  assertCommitAuthority?: () => Promise<void>
}): Promise<AdoptResult> {
  const scope = await resolveScope({ projectId: input.projectId, scope: input.scope })
  return db.transaction(
    'rw',
    scopeTransactionTables(db.storyCores, db.temporalFacts),
    async () => {
      await input.assertCommitAuthority?.()
      const current = await readSnapshot(input.projectId, scope)
      if (current.serialized !== input.snapshot.serialized) throw new StoryCoreCopilotStaleError()
      candidateIssues(input.candidate, {
        targetField: input.targetField,
        snapshot: current,
      }, true)
      const request = {
        projectId: input.projectId,
        scope,
        target: 'storyCores',
        mode: 'replace' as const,
        data: { [input.targetField]: input.candidate.value },
      }
      const result = input.assertCommitAuthority
        ? await Dexie.Promise.resolve(adopt(request, { transaction: Dexie.currentTransaction! }))
        : await adopt(request)
      if (
        result.written.length !== 1
        || result.unknown.length
        || result.typeErrors.length
        || result.fkErrors.length
        || result.skipped.length
        || !result.written[0]?.fields.includes(input.targetField)
      ) throw new SfProjectCopyError("/source_a51d5cdfeb664e423950fddc", '故事核心候选没有完整通过字段注册表校验，已回滚。')
      await input.assertCommitAuthority?.()
      return result
    },
  )
}

export { candidateIssues as storyCoreCandidateIssuesV1 }

export async function adoptRestoredStoryCoreCandidate(input: {
  projectId: number
  scope?: WorkspaceScope
  snapshot: StoryCoreCopilotSnapshot
  targetField: StoryCoreField
  draft: string
  assertCommitAuthority?: () => Promise<void>
}): Promise<AdoptResult> {
  return adoptCandidate({
    ...input,
    candidate: parseStoryCoreCandidateDraft(input.draft),
  })
}

export function storyCoreCandidateMatchesRowV1(
  candidate: StoryCoreCopilotCandidate,
  row: StoryCore | null | undefined,
): boolean {
  return valuesOf(row ?? null)[candidate.field] === candidate.value
}

export async function prepareStoryCoreCopilot(
  input: {
    locale?: LangCode
    projectId: number
    scope?: WorkspaceScope
    worldGroupId: number | null
    authorRequest: string
    skillId?: AgentSkillId
    supplementalContext?: string
    routingCategory?: string
    contextProfile?: AgentContextProfile
    configOverride?: AIConfig
    generationOverrides?: { temperature?: number; maxTokens?: number }
    promptExecution?: PromptExecutionOptionsV1
    contextCompressionRuntime?: AgentContextCompressionRuntimeV1
    signal?: AbortSignal
    modelAuthority?: StoryCoreCopilotInput['modelAuthority']
  },
  dependencies: StoryCoreCopilotDependencies = {},
): Promise<PreparedStoryCoreCopilot> {
  const suppliedPrompt = input.promptExecution ? parsePromptExecutionOptionsV1(input.promptExecution, 'story.generate') : undefined
  const locale = resolvePromptExecutionInstructionLocaleV1(suppliedPrompt, input.locale)
  const templateSnapshot = !suppliedPrompt && usePromptStore.getState().loaded
    ? structuredClone(usePromptStore.getState().getActive('story.generate', 'zh-CN')) : undefined
  await prepareMasterGenerationLocale(locale)
  await prepareBuiltinPromptLocale(locale)
  const t = masterGenerationTranslator(locale)
  const request = assertAuthorRequest(input.authorRequest)
  const skill = resolveAgentSkillV1('world-origin', input.skillId ?? 'world-origin.story-core')
  if (skill.executionMode !== 'story-core') throw new SfProjectCopyError("/source_132a2d0ca82f3fe41040bb35", '故事核心 Copilot 只接受 world-origin.story-core Skill。')
  const project = await db.projects.get(input.projectId)
  if (!project) throw new SfProjectCopyError("/source_0f5ac0f0ed2a30154840433e", '项目不存在。')
  if (project.enableMultiWorld && input.worldGroupId == null) {
    throw new SfProjectCopyError("/source_047b09b54316a1fa6a44601d", '多世界项目必须先选择一个世界，才能生成故事核心。')
  }
  const worldGroupId = project.enableMultiWorld ? input.worldGroupId : null
  const readScope = input.scope ?? await resolveReadScopeLike(input.projectId)
  const scope = readScope
  const work = await db.works.get(scope.workId)
  if (!work || work.projectId !== input.projectId) throw new SfProjectCopyError("/source_bbd013684d6c0b64282461ac", '当前作品不存在。')
  const before = await readSnapshot(input.projectId, scope)
  const targetField = resolveStoryCoreFieldV1(request)
  const capability = STORY_CORE_FIELD_CAPABILITIES.get(targetField)
  if (!capability) throw ((sfErrorP02) => new SfProjectCopyError("/source_75827ebe9a82aa9186cf9813", `故事核心字段 ${sfErrorP02} 缺少可生成能力声明。`, {p0: sfErrorP02}))(`${(targetField)}`)
  const requestedMode = resolveStoryCoreModeV1(request)
  if (!capability.modes.includes(requestedMode)) {
    throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_f6bc6f5ec5be073c41294cf7", `故事核心字段 ${sfErrorP0} 不支持 ${sfErrorP1} 模式。`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(targetField)}`, `${(requestedMode)}`)
  }
  const routingCategory = input.routingCategory ?? 'agent.world-foundation.story-core'
  const config = await prepareModelCapacityV1(input.modelAuthority?.resolution.config ?? input.configOverride ?? resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: routingCategory },
  ).config)
  // B20a: capacity-derived budgets legitimately bound context assembly (input
  // side, evidence-based); only the wire dispatch no longer projects
  // outputBudget as an explicit quota (see createStoryCoreCopilotNode).
  const capacityBudget = modelInputBudgetV1(getModelCapacityV1(config), input.generationOverrides?.maxTokens ?? config.maxTokens)
  const contextProfile = input.contextProfile ?? 'balanced'
  const contextPolicy = resolveAgentContextPolicy(skill.contextTaskKind, contextProfile)
  const compression = input.contextCompressionRuntime
    ? createAgentContextCompressionSessionV1({
        locale,
        policy: skill.contextCompression,
        config,
        projectId: input.projectId,
        authorRequest: request,
        routingCategory,
        signal: input.signal,
        runtime: input.contextCompressionRuntime,
      })
    : undefined
  const gatewayRequired = isContextGatewayRequiredForWriteTargetV1(skill, `storyCores.${targetField}`)
  if (gatewayRequired && !scope) {
    throw new SfProjectCopyError("/source_a7cbdee6b855c9bd44776f8e", '故事核心 Gateway required 字段需要完整的当前 WorkspaceScope。')
  }
  const targetResourceKey = before.values[targetField].trim() && before.ragDocumentId
    ? `story-core-field:${before.ragDocumentId}:field:${targetField}`
    : undefined
  const contextGatewayExecution = gatewayRequired
    ? await executeContextGatewayV1({
    locale,
    modelConfig: config,
        skill,
        scope: scope!,
        worldGroupId,
        budgetTokens: capacityBudget.inputBudget,
        query: t('storyGatewayQuery', { label: storyCoreFieldLabelV1(locale, targetField), mode: requestedMode, request }),
        ...(targetResourceKey ? {
          mandatoryResourceKeys: [workAuthoringIntentResourceKeyV1(work), targetResourceKey],
          mandatoryFullResourceKeys: [workAuthoringIntentResourceKeyV1(work)],
          mandatoryOriginalResourceKeys: [targetResourceKey],
          targetResourceKeys: [targetResourceKey],
        } : { mandatoryResourceKeys: [workAuthoringIntentResourceKeyV1(work)], mandatoryFullResourceKeys: [workAuthoringIntentResourceKeyV1(work)] }),
        additionalReadsEnabled: false,
        signal: input.signal,
      })
    : undefined
  const assembled = contextGatewayExecution
    ? assembleContextGatewayPacketV1(contextGatewayExecution, capacityBudget.inputBudget)
    : await assembleContext({
        locale,
        projectId: input.projectId,
        scope,
        worldGroupId,
        modelConfig: config, provider: config.provider,
        model: config.model,
        sourceKeys: [...skill.contextSourceKeys],
        inputBudgetMaxTokens: capacityBudget.inputBudget,
        sourceBudgetScale: contextPolicy.sourceBudgetScale,
        sourceTransformer: compression?.sourceTransformer,
      })
  const snapshot = await readSnapshot(input.projectId, scope)
  if (before.serialized !== snapshot.serialized) throw new StoryCoreCopilotStaleError()
  const inputState = contextGatewayExecution
    ? projectContextGatewayInputStateV1(skill, contextGatewayExecution, assembled)
    : resolveAgentSkillInputStateV1(skill, [assembled])
  const contextEvidence = attachAgentContextInputStateV1(
    evidenceFromContextResult(contextProfile, assembled),
    inputState,
  )
  if (contextGatewayExecution) {
    contextEvidence.inputStateSourceKeys = contextGatewayInputStateSourceKeysV1(skill, contextGatewayExecution)
  }
  const nodeInput: StoryCoreCopilotInput = {
    ...(locale === 'zh-CN' ? {} : { instructionLocale: locale }),
    projectId: input.projectId,
    projectName: work.title,
    scope,
    worldGroupId,
    authorRequest: request,
    supplementalContext: input.supplementalContext ?? '',
    inputGuidance: buildCoreSkillInputGuidanceV1(skill, inputState, locale),
    targetField,
    mode: snapshot.values[targetField].trim() ? requestedMode : 'create',
    assembled,
    snapshot,
    config,
    routingCategory,
    generationOverrides: input.generationOverrides,
    signal: input.signal,
    modelAuthority: input.modelAuthority,
  }
  {
    if (!suppliedPrompt && !usePromptStore.getState().loaded) await usePromptStore.getState().init()
    const promptExecution = suppliedPrompt ?? await freezePromptExecutionOptionsV1({
      request: { version: 1, moduleKey: 'story.generate' },
      instructionLocale: locale,
      template: resolveBuiltinPrompt(templateSnapshot ?? usePromptStore.getState().getActive('story.generate', 'zh-CN'), locale),
    })
    const rendered = await renderFrozenPromptExecutionV1({
      locale,
      options: promptExecution,
      context: {
        ...storyCoreMethodFlags(targetField, nodeInput.mode),
        projectName: work.title,
        genres: work.genres.join('/'),
        dimension: storyCoreFieldLabelV1(locale, targetField),
        worldContext: assembled.text || t('officialEmpty'),
        storyCore: assembled.text || '',
        currentValue: snapshot.values[targetField],
        generationMode: nodeInput.mode,
        userHint: '',
      },
      hardSystem: storyCoreHardSystem(nodeInput),
      authorInstruction: request,
      additionalUserMessages: [
        nodeInput.inputGuidance,
        ...(nodeInput.supplementalContext.trim()
          ? [t('storySupplemental', { text: nodeInput.supplementalContext.trim() })]
          : []),
        t('storyHarnessContext', { text: assembled.text || t('officialEmpty') }),
      ],
    })
    const generationOverrides = {
      temperature: 0.5,
      ...rendered.generationOverrides,
      ...input.generationOverrides,
    }

    nodeInput.frozenPromptMessages = rendered.messages
    nodeInput.promptExecutionEvidence = {
      ...rendered.evidence,
      effectiveTemperature: generationOverrides.temperature ?? null,
      effectiveMaxTokens: generationOverrides.maxTokens ?? null,
    }
    nodeInput.generationOverrides = generationOverrides
  }
  const node = createStoryCoreCopilotNode(nodeInput, dependencies)
  return {
    node,
    prepared: prepareGenerationNode(node, nodeInput),
    input: nodeInput,
    contextSources: assembled.included,
    contextEvidence,
    snapshot,
    targetField,
    label: storyCoreFieldLabelV1(locale, targetField),
    modelIdentity: { provider: config.provider, model: config.model },
    // Accounting forecast only (see PreparedStoryCoreCopilot): explicit author
    // limit leads, capacity-derived outputBudget follows — the exact value
    // old runs reserved, so the pre-dispatch budget gate and restored-run
    // accounting are unchanged while dispatch carries no application quota.
    outputForecastTokens: input.generationOverrides?.maxTokens ?? capacityBudget.outputBudget,
    promptExecutionEvidence: nodeInput.promptExecutionEvidence,
    contextGatewayExecution,
  }
}

export function createStoryCoreCopilotNode(
  input: StoryCoreCopilotInput,
  dependencies: StoryCoreCopilotDependencies = {},
): PreparedStoryCoreCopilot['node'] {
  const readCurrent = dependencies.readCurrent ?? (() => readSnapshot(input.projectId, input.scope))
  const expectedSerialized = input.snapshot.serialized
  const assertCurrent = async () => {
    if ((await readCurrent()).serialized !== expectedSerialized) throw new StoryCoreCopilotStaleError()
  }
  const adoptOutput = dependencies.adoptOutput ?? (candidate => adoptCandidate({
    projectId: input.projectId,
    scope: input.scope,
    snapshot: input.snapshot,
    targetField: input.targetField,
    candidate,
  }))
  const runAI = dependencies.runAI ?? (async messages => {
    const requestMessages = dependencies.runModel ? structuredClone(messages) : messages
    const requestConfig = dependencies.runModel ? { ...input.config } : input.config
    const signal = input.signal
    const send = async (rendered: ChatMessage[], result: ChatResult) => {
      const authority = input.modelAuthority
      const meta = {
        category: input.routingCategory,
        projectId: input.projectId,
        // 只有作者显式给定的上限随请求发送，默认沿用连接的已验证容量。
        configOverrides: {
          ...(input.generationOverrides?.maxTokens != null ? { maxTokens: input.generationOverrides.maxTokens } : {}),
          temperature: input.generationOverrides?.temperature ?? 0.5,
        },
        contextOverflowPolicy: 'reject' as const,
        ...(authority && { transportRetryPolicy: 'none' as const }),
      }
      const frozen = authority && { ...authority.resolution, config: { ...requestConfig, temperature: meta.configOverrides.temperature } }
      if (authority) result.beforeModelDispatch = async () => { await authority.assertMayDispatch(); await assertCurrent() }
      if (dependencies.runModel) await assertCurrent()
      return dependencies.runModel ? dependencies.runModel(assertCurrent, rendered, requestConfig, meta, signal, result)
        : chat(rendered, requestConfig, meta, signal, result, undefined, frozen)
    }
    const raw = dependencies.observeModel ? await dependencies.observeModel(send, requestMessages) : await send(requestMessages, {})
    if (dependencies.runModel || input.modelAuthority) {
      signal?.throwIfAborted()
      await assertCurrent()
    }
    return raw
  })
  return {
    id: `agent.world-foundation.story-core:${input.projectId}:${input.targetField}:${input.snapshot.updatedAt ?? 0}`,
    kind: 'world-foundation.story-core',
    editableInput: true,
    assembleInput: buildStoryCoreMessages,
    run: async messages => parseStoryCoreCandidateDraft(await runAI(messages)),
    gate: output => {
      const issues = candidateIssues(output, input)
      return { status: issues.length ? 'blocked' : 'pass', issues }
    },
    adopt: async output => {
      const current = await readCurrent()
      if (current.serialized !== input.snapshot.serialized) throw new StoryCoreCopilotStaleError()
      const candidate = parseStoryCoreCandidateDraft(JSON.stringify(output))
      candidateIssues(candidate, input, true)
      return adoptOutput(candidate)
    },
  }
}

export function formatStoryCoreGenerationRequestV1(input: {
  field: StoryCoreField
  mode: FieldGenerationMode
  locale?: LangCode
  hint?: string
  parameterValues?: Record<string, unknown>
  systemOverride?: string | null
  userOverride?: string | null
}): string {
  const t = masterUITranslator(input.locale ?? 'zh-CN')
  const parts = [t('storyRequest', { field: input.field, mode: input.mode })]
  const hint = (input.hint ?? '').trim()
  if (hint) parts.push(t('storyAuthorHint', { hint }))
  const request = parts.join('\n')
  return request
}
