import { formatProjectCopyText, ProjectCopyDiagnosticError as LocalizedFailure, ProjectCopyText as FailureMessage } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { prepareMasterGenerationLocale, masterGenerationTranslator } from '../../i18n/master-generation'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../i18n/builtin-prompts'
import { resolvePromptExecutionInstructionLocaleV1 } from './prompt-execution'
import { buildCoreSkillInputGuidanceV1 } from './core-input-guidance'
import { hashCanonicalValue } from './run/hash'
import type { Transaction } from 'dexie'
import { usePromptStore } from '../../stores/prompt'
import { INSPIRATION_PREPARATION_MODULES } from '../inspiration/preparation-contract'
import { freezePromptExecutionOptionsV1, parsePromptExecutionOptionsV1, renderFrozenPromptExecutionV1, type PromptExecutionOptionsV1, type PromptExecutionEvidenceV1 } from './prompt-execution'
import { supportsVerifiedJsonObjectResponseForModelV1 } from '../ai/provider-capabilities'
import { buildInspirationPreparationPrompt, inspirationPreparationModeFromRequest, inspirationDirectionIndexFromRequest, isInspirationPreparationMode, parseInspirationPreparationDraft, type InspirationPreparationResult } from '../inspiration/preparation'
import { useAIConfigStore } from '../../stores/ai-config'
import { readInspirationWorkspaceV1, saveInspirationVersionInTransactionV1, useInspirationWorkspaceStore } from '../../stores/inspiration-workspace'
import {
  buildInspirationReverseMultiWorldPrompt,
  buildInspirationReversePrompt,
  parseReverseMultiWorldOutput,
  parseReverseOutput,
  type ReverseMultiWorldResult,
  type ReverseResult,
} from '../ai/inspiration-reverse'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { db } from '../db/schema'
import type {
  GenerationGateIssue,
  GenerationNode,
  PreparedGenerationNode,
} from '../generation/generation-node'
import { prepareGenerationNode } from '../generation/generation-node'
import {
  latestInspirationVersion,
  MAX_INSPIRATION_RESULT_CHARS,
  parseInspirationFragments,
  parseInspirationVersions,
} from '../inspiration/workspace'
import type { AIConfig } from '../types'
import type { WorkspaceScope } from '../types/world-ownership'
import type {
  InspirationResultMode,
  InspirationVersion,
  InspirationWorkspace,
} from '../types/inspiration-workspace'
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
import { executeAgentTool } from './tool-registry'
import {
  resolveAgentSkillInputStateV1,
  resolveAgentSkillV1,
  type AgentSkillId,
} from './skill-registry'
import type { MasterCandidateModelIdentityV1 } from './master-candidate-semantic-review'
import { parseStructuredOutputV1 } from './structured-output-pipeline'
import {
  resolveReadScopeLike,
  type WorkspaceScopeLike,
} from '../workspace/scope'

export type InspirationCopilotResult = ReverseResult | ReverseMultiWorldResult | InspirationPreparationResult

export interface InspirationWorkspaceSnapshot {
  id: number | null
  updatedAt: number | null
  fragments: string
  versions: string
}

export interface InspirationCopilotInput {
  instructionLocale?: LangCode
  projectId: number
  scope?: WorkspaceScope
  projectName: string
  genres: string
  mode: InspirationResultMode
  authorRequest: string
  contextText: string
  inputGuidance: string
  selectedFragmentIds: string[]
  parentVersionId: string | null
  snapshot: InspirationWorkspaceSnapshot
  config: AIConfig
  routingCategory?: string
  frozenPromptMessages?: import('../types').ChatMessage[]
  promptExecutionEvidence?: PromptExecutionEvidenceV1
  generationOverrides?: { temperature?: number; maxTokens?: number }
  signal?: AbortSignal
}

export interface PreparedInspirationCopilot {
  node: GenerationNode<InspirationCopilotInput, InspirationCopilotResult, InspirationVersion>
  prepared: PreparedGenerationNode
  runRaw: (messages: import('../types').ChatMessage[], result?: ChatResult) => Promise<string>
  mode: InspirationResultMode
  previousResult: InspirationCopilotResult | null
  contextSources: string[]
  selectedFragmentIds: string[]
  snapshot: InspirationWorkspaceSnapshot
  contextEvidence: AgentContextEvidence
  modelIdentity: MasterCandidateModelIdentityV1
  promptExecutionEvidence?: PromptExecutionEvidenceV1
}

interface InspirationCopilotDependencies {
  runAI?: (
    messages: ReturnType<typeof buildInspirationReversePrompt>,
    result?: ChatResult,
  ) => Promise<string>
  readCurrent?: () => Promise<InspirationWorkspaceSnapshot>
  saveVersion?: (result: InspirationCopilotResult) => Promise<InspirationVersion>
}

export class InspirationCopilotStaleError extends LocalizedFailure {
  constructor() {
    super(new FailureMessage('/source_9ecdf30a95d0434ff9190414', '灵感工作区已在候选生成后发生变化。为避免覆盖新版本，请重新生成候选。'))
    this.name = 'InspirationCopilotStaleError'
  }
}

export function inspirationWorkspaceSnapshotV1(row: InspirationWorkspace | null): InspirationWorkspaceSnapshot {
  return {
    id: row?.id ?? null,
    updatedAt: row?.updatedAt ?? null,
    fragments: row?.fragments ?? '[]',
    versions: row?.versions ?? '[]',
  }
}

function sameSnapshot(
  left: InspirationWorkspaceSnapshot,
  right: InspirationWorkspaceSnapshot,
): boolean {
  return left.id === right.id
    && left.updatedAt === right.updatedAt
    && left.fragments === right.fragments
    && left.versions === right.versions
}

async function snapshotFromResolvedScope(scope: WorkspaceScope): Promise<InspirationWorkspaceSnapshot> {
  return inspirationWorkspaceSnapshotV1(await readInspirationWorkspaceV1(scope))
}

async function readWorkspaceSnapshot(scopeInput: WorkspaceScopeLike): Promise<InspirationWorkspaceSnapshot> {
  return snapshotFromResolvedScope(await resolveReadScopeLike(scopeInput))
}

function assertAuthorRequest(value: string): string {
  const request = value.trim()
  if (request.length < 2) throw new SfProjectCopyError("/source_c13fa4ed1825b99b0f102957", '请至少输入 2 个字符的本轮反推要求。')
  return request
}

export function hasInspirationCandidateMaterialV1(
  result: InspirationCopilotResult,
  mode: InspirationResultMode,
): boolean {
  if (isInspirationPreparationMode(mode)) return !!(result as InspirationPreparationResult).summary.trim()
  if (mode === 'multiworld') {
    const candidate = result as ReverseMultiWorldResult
    return candidate.worlds.some(world => [
      world.worldOrigin,
      world.powerHierarchy,
      world.continentLayout,
      world.climateByRegion,
      world.historyOverview,
      world.races,
      world.factionLayout,
      world.entryCondition,
      world.powerRestriction,
    ].some(value => value.trim().length > 0))
      || Object.values(candidate.storyCore).some(value => value.trim())
      || candidate.characters.some(character => character.name.trim())
  }
  const candidate = result as ReverseResult
  return Object.values(candidate.worldview).some(value => value.trim())
    || candidate.history.overview.trim().length > 0
    || Object.values(candidate.storyCore).some(value => value.trim())
    || candidate.characters.some(character => character.name.trim())
}

function parseResult(output: string, mode: InspirationResultMode): InspirationCopilotResult | null {
  if (isInspirationPreparationMode(mode)) return parseInspirationPreparationDraft(output, mode)
  return mode === 'multiworld'
    ? parseReverseMultiWorldOutput(output)
    : parseReverseOutput(output)
}

export function parseInspirationCandidateDraft(
  draft: string,
  mode: InspirationResultMode,
): InspirationCopilotResult {
  if (isInspirationPreparationMode(mode)) return parseInspirationPreparationDraft(draft, mode)
  const fields = inspirationReverseRootFieldsV1(mode)
  return parseStructuredOutputV1({
    raw: draft,
    contract: {
      version: 1,
      schemaId: `inspiration-reverse-${mode}.v1`,
      target: mode === 'multiworld'
        ? 'worldGroups+worldviews+histories+storyCores+characters'
        : 'worldviews+histories+storyCores+characters',
      root: 'object',
      maxChars: MAX_INSPIRATION_RESULT_CHARS,
      allowedRootFields: fields,
      requiredRootFields: fields,
    },
    parse: value => {
      const parsed = parseResult(JSON.stringify(value), mode)
      if (!parsed) throw new SfProjectCopyError("/source_11cd322fe03fe34bf5a80ebe", '候选不是有效的灵感反推 JSON 结构。')
      return parsed
    },
  })
}

export async function assertInspirationCandidateSourceV1(scope: WorkspaceScope, expected: InspirationWorkspaceSnapshot, transaction?: Transaction) {
  if (!sameSnapshot(expected, inspirationWorkspaceSnapshotV1(await readInspirationWorkspaceV1(scope, transaction)))) throw new InspirationCopilotStaleError()
}

export async function adoptRestoredInspirationCandidateV1(input: { scope: WorkspaceScope; snapshot: InspirationWorkspaceSnapshot;
  mode: InspirationResultMode; selectedFragmentIds: string[]; draft: string; transaction?: Transaction }) {
  const { scope, snapshot, mode, selectedFragmentIds, transaction } = input
  const result = parseInspirationCandidateDraft(input.draft, mode)
  if (!hasInspirationCandidateMaterialV1(result, mode)) throw new SfProjectCopyError('/source_64eebd1158fd275c648fa8e4', '候选没有可用的灵感内容。')
  const version = { mode, parentVersionId: latestInspirationVersion(parseInspirationVersions(snapshot.versions), mode)?.id ?? null,
    fragmentIds: selectedFragmentIds, result }
  if (transaction) return saveInspirationVersionInTransactionV1(scope, version, transaction, current => {
    if (!sameSnapshot(snapshot, inspirationWorkspaceSnapshotV1(current))) throw new InspirationCopilotStaleError()
  })
  await assertInspirationCandidateSourceV1(scope, snapshot)
  await useInspirationWorkspaceStore.getState().load(scope)
  return useInspirationWorkspaceStore.getState().saveVersion(scope, version)
}

/** The prompt and deterministic parser use the same existing root contract. */
export function inspirationReverseRootFieldsV1(mode: 'single' | 'multiworld'): string[] {
  return mode === 'multiworld' ? ['storyCore', 'worlds', 'characters'] : ['worldview', 'history', 'storyCore', 'characters']
}

/**
 * 只把作者明确选择的灵感碎片交给正式 Agent read tool，再冻结候选写回快照。
 * 用户本轮要求是手动输入，不作为项目事实写库。
 */
export async function prepareInspirationCopilot(input: {
  locale?: LangCode
  projectId: number
  scope?: WorkspaceScope
  selectedFragmentIds: string[]
  authorRequest: string
  skillId?: AgentSkillId
  routingCategory?: string
  contextProfile?: AgentContextProfile
  contextCompressionRuntime?: AgentContextCompressionRuntimeV1
  promptExecution?: PromptExecutionOptionsV1
  signal?: AbortSignal
}, dependencies: InspirationCopilotDependencies = {}): Promise<PreparedInspirationCopilot> {
  const suppliedPrompt = input.promptExecution ? parsePromptExecutionOptionsV1(input.promptExecution) : undefined
  const locale = resolvePromptExecutionInstructionLocaleV1(suppliedPrompt, input.locale)
  const preparationMode = input.skillId === 'inspiration.prepare' ? inspirationPreparationModeFromRequest(input.authorRequest) : undefined
  const moduleKeys = preparationMode ? [INSPIRATION_PREPARATION_MODULES[preparationMode]] as const
    : ['inspiration.reverse', 'inspiration.reverse.multiworld'] as const
  // Capture the active raw template before any resource or database wait.
  const templateSnapshots = !suppliedPrompt ? new Map(moduleKeys.map(key => [key, structuredClone(usePromptStore.getState().getActive(key, 'zh-CN'))])) : undefined
  await prepareMasterGenerationLocale(locale)
  await prepareBuiltinPromptLocale(locale)
  const t = masterGenerationTranslator(locale)
  const project = await db.projects.get(input.projectId)
  if (!project) throw new SfProjectCopyError("/source_0f5ac0f0ed2a30154840433e", '项目不存在。')
  const mode: InspirationResultMode = preparationMode ?? (project.enableMultiWorld ? 'multiworld' : 'single')
  const readScope = await resolveReadScopeLike(input.scope ?? input.projectId)
  const scope = readScope
  const work = await db.works.get(scope.workId)
  if (!work || work.projectId !== input.projectId) throw new SfProjectCopyError("/source_bbd013684d6c0b64282461ac", '当前作品不存在。')
  const snapshot = await snapshotFromResolvedScope(readScope)
  const fragments = parseInspirationFragments(snapshot.fragments)
  const selectedFragmentIds = [...new Set(input.selectedFragmentIds)]
  if (
    selectedFragmentIds.length === 0
  ) throw new SfProjectCopyError("/source_9fdadfe77843dafac9e20888", `请选择已保存的灵感碎片。`)
  const existingIds = new Set(fragments.map(fragment => fragment.id))
  if (selectedFragmentIds.some(id => !existingIds.has(id))) {
    throw new SfProjectCopyError("/source_015c6dfaa214a32faac3bed6", '所选灵感碎片已不存在或不属于当前项目。')
  }

  const routingCategory = input.routingCategory ?? 'inspiration.reverse'
  const config = resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: routingCategory, projectId: input.projectId },
  ).config
  const contextProfile = input.contextProfile ?? 'full'
  const skill = resolveAgentSkillV1('inspiration', input.skillId)
  const authorRequest = assertAuthorRequest(input.authorRequest)
  const compression = input.contextCompressionRuntime
    ? createAgentContextCompressionSessionV1({
        locale,
        policy: skill.contextCompression,
        config,
        projectId: input.projectId,
        authorRequest,
        routingCategory,
        signal: input.signal,
        runtime: input.contextCompressionRuntime,
      })
    : undefined
  const directionIndex = ['deepen', 'position-defined'].includes(mode) ? inspirationDirectionIndexFromRequest(authorRequest) : undefined
  const [readToolName] = skill.readToolNames
  if (!readToolName || skill.readToolNames.length !== 1) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_3c3dae04edbe75f05594c612", `Agent Skill ${sfErrorP0} 的只读工具契约无效`, {p0: sfErrorP0}))(`${(skill.id)}`)
  }
  const contextPolicy = resolveAgentContextPolicy(skill.contextTaskKind, contextProfile)
  const context = await executeAgentTool(
    readToolName,
    {
      projectId: input.projectId,
      scope,
      provider: config.provider,
      model: config.model,
      contextPolicy,
      sourceTransformer: compression?.sourceTransformer,
      ...(locale === 'zh-CN' ? {} : { locale }),
    },
    { fragmentIds: selectedFragmentIds, mode, ...(directionIndex != null ? { directionIndex } : {}) },
  )
  if (!context.ok || !context.meta.included.includes('inspirationWorkspace')) {
    throw new LocalizedFailure(context.error || new FailureMessage('/source_ccb182feeae5a6e8f3ffd825', '当前选择没有可用的灵感上下文。'))
  }

  if (isInspirationPreparationMode(mode) && (context.meta.trimmed.includes('inspirationWorkspace')
    || context.meta.sourceEvidence?.some(source => source.key === 'inspirationWorkspace' && source.delivery === 'truncated'))) {
    throw new SfProjectCopyError("/source_255ae9cd4fa41fa9874ab73b", '所选素材与上一版准备内容超过本次上下文预算，请减少选择或缩小任务；未截断材料生成。')
  }

  const versions = parseInspirationVersions(snapshot.versions)
  const parent = latestInspirationVersion(versions, mode)
  let previousResult: InspirationCopilotResult | null = null
  if (parent) previousResult = parseResult(parent.resultJson, mode)

  const inputState = resolveAgentSkillInputStateV1(skill, [context.meta])
  const contextEvidence = attachAgentContextInputStateV1(
    evidenceFromContextResult(contextProfile, context.meta),
    inputState,
  )
  const inputGuidance = buildCoreSkillInputGuidanceV1(skill, inputState, locale)
  const nodeInput: InspirationCopilotInput = {
    ...(locale === 'zh-CN' ? {} : { instructionLocale: locale }),
    projectId: input.projectId,
    scope,
    projectName: work.title,
    genres: work.genres.join('/'),
    mode,
    authorRequest,
    contextText: `${inputGuidance}\n\n${context.content}`,
    inputGuidance,
    selectedFragmentIds,
    parentVersionId: parent?.id ?? null,
    snapshot,
    config,
    routingCategory,
    signal: input.signal,
  }
  if (isInspirationPreparationMode(mode) || suppliedPrompt || input.locale !== undefined || locale !== 'zh-CN') {
    const moduleKey = isInspirationPreparationMode(mode) ? INSPIRATION_PREPARATION_MODULES[mode] : mode === 'multiworld' ? 'inspiration.reverse.multiworld' : 'inspiration.reverse'
    const options = suppliedPrompt
      ? parsePromptExecutionOptionsV1(suppliedPrompt, moduleKey)
      : await freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey }, instructionLocale: locale,
        template: resolveBuiltinPrompt(templateSnapshots!.get(moduleKey)!, locale) })
    const rendered = await renderFrozenPromptExecutionV1({
      options,
      context: { inspiration: nodeInput.contextText, userHint: authorRequest, projectName: work.title, genres: work.genres.join('/') },
      hardSystem: isInspirationPreparationMode(mode) ? t('inspirationPreparationHard', { mode })
        : t('inspirationReverseHard', { fields: inspirationReverseRootFieldsV1(mode).join(t('inputSeparator')) }),
      authorInstruction: authorRequest,
    })
    if (!rendered.messages.some(message => message.content.includes(nodeInput.contextText))) {
      rendered.messages.push({ role: 'user', content: t('inspirationRegisteredMaterial', { context: nodeInput.contextText }) })
      rendered.evidence.renderedPromptHash = await hashCanonicalValue(rendered.messages)
    }
    // B20a: the registered Skill limit is a governance ceiling for the author's
    // own template override — it must not become a fabricated default dispatch
    // cap. Without an explicit override the wire follows the connection's
    // evidenced capacity (0/absent = automatic).
    const explicitMaxTokens = rendered.generationOverrides.maxTokens
    nodeInput.frozenPromptMessages = rendered.messages
    nodeInput.generationOverrides = { ...rendered.generationOverrides }
    nodeInput.promptExecutionEvidence = { ...rendered.evidence, effectiveMaxTokens: explicitMaxTokens ?? null }
  }
  const runRaw = dependencies.runAI ?? createInspirationModelCallV1(nodeInput)
  const node = createInspirationCopilotNode(nodeInput, { ...dependencies, runAI: runRaw })
  return {
    node,
    prepared: prepareGenerationNode(node, nodeInput), runRaw,
    mode,
    previousResult,
    contextSources: context.meta.included,
    selectedFragmentIds,
    snapshot,
    contextEvidence,
    modelIdentity: { provider: config.provider, model: config.model },
    promptExecutionEvidence: nodeInput.promptExecutionEvidence,
  }
}

function createInspirationModelCallV1(input: InspirationCopilotInput): NonNullable<InspirationCopilotDependencies['runAI']> {
  return (messages, result) => chat(messages, input.config, {
    category: input.routingCategory ?? 'inspiration.reverse',
    projectId: input.projectId,
    // B20a: only an explicit author limit caps the wire output; without one,
    // dispatch follows the bound connection's evidenced capacity (the old
    // fixed 6k application quota is gone). renderFrozenPromptExecutionV1
    // upstream already clamps template overrides against the Skill's
    // registered maxOutputTokens before reaching here.
    configOverrides: { ...input.generationOverrides },
    contextOverflowPolicy: 'reject',
    ...(result?.beforeModelDispatch && { transportRetryPolicy: 'none' as const }),
  }, input.signal, result, isInspirationPreparationMode(input.mode) ? {
    ...(supportsVerifiedJsonObjectResponseForModelV1(input.config) ? { responseFormat: 'json_object' as const } : {}),
    ...(input.config.provider === 'agnes' && input.config.model === 'agnes-2.5-flash' ? { thinkingMode: 'disabled' as const } : {}),
  } : undefined)
}

/** Generate a structured inspiration version and save it after author confirmation. */
export function createInspirationCopilotNode(
  input: InspirationCopilotInput,
  dependencies: InspirationCopilotDependencies = {},
): GenerationNode<InspirationCopilotInput, InspirationCopilotResult, InspirationVersion> {
  const scopeInput = input.scope ?? input.projectId
  const readCurrent = dependencies.readCurrent ?? (() => readWorkspaceSnapshot(scopeInput))
  const saveVersion = dependencies.saveVersion ?? (async result => {
    await useInspirationWorkspaceStore.getState().load(scopeInput)
    return useInspirationWorkspaceStore.getState().saveVersion(scopeInput, {
      mode: input.mode,
      parentVersionId: input.parentVersionId,
      fragmentIds: input.selectedFragmentIds,
      result,
    })
  })
  const runAI = dependencies.runAI ?? createInspirationModelCallV1(input)

  return {
    id: `agent.chat-copilot.inspiration:${input.projectId}:${input.mode}:${input.snapshot.updatedAt ?? 0}:${input.parentVersionId ?? 'root'}`,
    kind: isInspirationPreparationMode(input.mode) ? 'inspiration.prepare' : input.mode === 'multiworld' ? 'inspiration.reverse.multiworld' : 'inspiration.reverse',
    editableInput: true,
    assembleInput: current => current.frozenPromptMessages?.map(message => ({ ...message })) ?? (isInspirationPreparationMode(current.mode)
      ? buildInspirationPreparationPrompt(current.mode, current.contextText, current.authorRequest, current.instructionLocale ?? 'zh-CN')
      : current.mode === 'multiworld'
      ? buildInspirationReverseMultiWorldPrompt(
          current.projectName,
          current.genres,
          current.contextText,
          current.authorRequest,
          current.instructionLocale ?? 'zh-CN',
        )
      : buildInspirationReversePrompt(
          current.projectName,
          current.genres,
          current.contextText,
          current.authorRequest,
          current.instructionLocale ?? 'zh-CN',
        )),
    run: async messages => {
      return parseInspirationCandidateDraft(await runAI(messages), input.mode)
    },
    gate: output => {
      const issues: GenerationGateIssue[] = []
      try {
        JSON.stringify(output)
      } catch {
        issues.push({ code: 'inspiration-not-serializable', message: formatProjectCopyText(input.instructionLocale, '/source_f2dbeb4765994cc4a3643a49', '候选无法序列化为 JSON。') })
      }
      if (!hasInspirationCandidateMaterialV1(output, input.mode)) {
        issues.push({ code: 'inspiration-empty-shell', message: formatProjectCopyText(input.instructionLocale, '/source_34fac4b5b7cfa5c43bcfedc2', '候选没有可用的世界、故事或角色内容。') })
      }
      if (input.mode === 'multiworld' && (output as ReverseMultiWorldResult).worlds.length === 0) {
        issues.push({ code: 'inspiration-no-world', message: formatProjectCopyText(input.instructionLocale, '/source_24eb2e2e51a7c2194eded7bd', '多世界候选至少需要一个世界。') })
      }
      return { status: issues.length ? 'blocked' : 'pass', issues }
    },
    adopt: async output => {
      if (!sameSnapshot(input.snapshot, await readCurrent())) {
        throw new InspirationCopilotStaleError()
      }
      return saveVersion(output)
    },
  }
}
