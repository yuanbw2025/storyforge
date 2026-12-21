import { ProjectCopyError } from '../../i18n/project-copy-value'
import { withModelDispatchCheckV1 } from '../ai/model-dispatch-check'
import { useAIConfigStore } from '../../stores/ai-config'
import type { Transaction } from 'dexie'
import { usePromptStore } from '../../stores/prompt'
import { appendLanguageOutputConstraint, appendUserConstraint } from '../ai/adapters/prompt-guards'
import type { LangCode } from '../../i18n/catalog'
import { outlineRulesGenerationTranslator, outlineRulesInputGuidance, explicitCreativeRuleFieldFromRequestV1, type OutlineRulesGenerationKey } from '../../i18n/outline-rules-generation'
import { captureOutlineRulesPromptV1, prepareCapturedOutlineRulesPromptV1, freezeOutlineRulesPromptV1, outlineRulesDispatchGuardV1, type OutlineRulesPromptRuntimeV1 } from './outline-rules-prompt'
import type { PromptExecutionOptionsV1, PromptExecutionEvidenceV1 } from './prompt-execution'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { renderPrompt } from '../ai/prompt-engine'
import { db } from '../db/schema'
import type {
  GenerationGateIssue,
  GenerationNode,
  PreparedGenerationNode,
} from '../generation/generation-node'
import { prepareGenerationNode } from '../generation/generation-node'
import { adopt } from '../registry/adopt'
import { assembleContext } from '../registry/assemble-context'
import type { AdoptResult, AssembleContextResult } from '../registry/types'
import type { AIConfig, ChatMessage, CreativeRules, WorkspaceScope } from '../types'
import {
  readOwnedRows,
  readWorkContentRevisionRowsInTransactionV1,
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
  buildAgentSkillInputGuidanceV1,
  resolveAgentSkillInputStateV1,
  resolveAgentSkillV1,
  type AgentSkillId,
} from './skill-registry'
import { OutlineRulesCopilotErrorV1, OutlineRulesCopilotGateErrorV1, parseOutlineRulesStructuredOutputV1, outlineCopilotGateIssueV1 } from './outline-rules-errors'
import type { SystemFictionElementsV1 } from '../types/creative-rules'
import { createSystemFictionElementsV1, parseSystemFictionElementsV1 } from '../prose/system-fiction-contract'

export const CREATIVE_RULES_FIELDS = [
  'writingStyle',
  'atmosphere',
  'specialRequirements',
  'systemFictionElements',
] as const

export type CreativeRulesField = typeof CREATIVE_RULES_FIELDS[number]

export type CreativeRulesCopilotCandidateV1 =
  | { field: Exclude<CreativeRulesField, 'systemFictionElements'>; value: string }
  | { field: 'systemFictionElements'; value: SystemFictionElementsV1 }

export interface CreativeRulesCopilotSnapshotV1 {
  id: number | null
  updatedAt: number | null
  serialized: string
  values: Record<CreativeRulesField, string>
}

interface CreativeRulesCopilotInputV1 extends OutlineRulesPromptRuntimeV1 {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  authorRequest: string
  supplementalContext: string
  inputGuidance: string
  targetField: CreativeRulesField
  assembled: AssembleContextResult
  snapshot: CreativeRulesCopilotSnapshotV1
  projectName: string
  genres: string
  config: AIConfig
  routingCategory: string
  generationOverrides?: { temperature?: number; maxTokens?: number }
  signal?: AbortSignal
}

export interface PreparedCreativeRulesCopilotV1 {
  promptExecutionEvidence?: PromptExecutionEvidenceV1
  node: GenerationNode<CreativeRulesCopilotInputV1, CreativeRulesCopilotCandidateV1, AdoptResult>
  prepared: PreparedGenerationNode
  runRaw: (messages: ChatMessage[], result?: ChatResult) => Promise<string>
  input: CreativeRulesCopilotInputV1
  contextSources: string[]
  contextEvidence: AgentContextEvidence
  snapshot: CreativeRulesCopilotSnapshotV1
  targetField: CreativeRulesField
  label: string
  modelIdentity: MasterCandidateModelIdentityV1
}

interface CreativeRulesCopilotDependenciesV1 {
  runAI?: (messages: ChatMessage[], result?: ChatResult) => Promise<string>
  readCurrent?: () => Promise<CreativeRulesCopilotSnapshotV1>
  adoptOutput?: (candidate: CreativeRulesCopilotCandidateV1) => Promise<AdoptResult>
}

export class CreativeRulesCopilotStaleError extends OutlineRulesCopilotErrorV1 {
  constructor() {
    super('rulesStale')
    this.name = 'CreativeRulesCopilotStaleError'
  }
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function valuesOf(row: CreativeRules | null): Record<CreativeRulesField, string> {
  return {
    writingStyle: asText(row?.writingStyle),
    atmosphere: asText(row?.atmosphere),
    specialRequirements: asText(row?.specialRequirements),
    systemFictionElements: row?.systemFictionElements === undefined ? '' : JSON.stringify(parseSystemFictionElementsV1(row.systemFictionElements)),
  }
}

function snapshotOf(row: CreativeRules | null): CreativeRulesCopilotSnapshotV1 {
  const values = valuesOf(row)
  return {
    id: row?.id ?? null,
    updatedAt: row?.updatedAt ?? null,
    serialized: JSON.stringify({
      id: row?.id ?? null,
      updatedAt: row?.updatedAt ?? null,
      values: { ...values, systemFictionElements: row?.systemFictionElements === undefined ? undefined : values.systemFictionElements },
      narrativePOV: asText(row?.narrativePOV),
      prohibitions: asText(row?.prohibitions),
      consistencyRules: asText(row?.consistencyRules),
      citedReferenceIds: asText(row?.citedReferenceIds),
      citedInsightIds: asText(row?.citedInsightIds),
    }),
    values,
  }
}

async function readSnapshot(
  projectId: number,
  scope?: WorkspaceScope,
  transaction?: Transaction,
): Promise<CreativeRulesCopilotSnapshotV1> {
  const resolved = scope ?? await resolveReadScopeLike(projectId)
  const rows = transaction ? await readWorkContentRevisionRowsInTransactionV1<CreativeRules>(transaction, resolved, 'creativeRules', { owner: 'work' })
    : await readOwnedRows<CreativeRules>(resolved, 'creativeRules', { owner: 'work' })
  if (rows.length > 1) throw new ProjectCopyError('/source_9b4dea100fa75c913137e664', '创作规则记录不唯一，请核对原作品。')
  return snapshotOf(rows[0] ?? null)
}

export async function assertCreativeRulesCandidateSourceV1(scope: WorkspaceScope, expected: CreativeRulesCopilotSnapshotV1, transaction?: Transaction) {
  if ((await readSnapshot(scope.projectId, scope, transaction)).serialized !== expected.serialized) throw new CreativeRulesCopilotStaleError()
}

function assertAuthorRequest(value: string): string {
  const request = value.trim()
  if (request.length < 2) throw new OutlineRulesCopilotErrorV1('rulesRequestMin')

  return request
}

export function resolveCreativeRulesFieldV1(request: string): CreativeRulesField {
  const explicit = explicitCreativeRuleFieldFromRequestV1(request)
  if (explicit) {
    return CREATIVE_RULES_FIELDS.find(field => field.toLowerCase() === explicit.toLowerCase())!
  }
  const aliases: Array<[CreativeRulesField, RegExp]> = [
    ['systemFictionElements', /系统文元素|系统文(?:机制|设置|写作)/],
    ['writingStyle', /写作风格|文风/],
    ['atmosphere', /基调(?:和|与)?氛围|基调|氛围/],
    ['specialRequirements', /特殊创作要求|特殊要求/],
  ]
  const matched = aliases.find(([, pattern]) => pattern.test(request))?.[0]
  if (!matched) throw new OutlineRulesCopilotErrorV1('rulesTarget')
  return matched
}

export function parseCreativeRulesCandidateDraftV1(
  draft: string,
): CreativeRulesCopilotCandidateV1 {
  return parseOutlineRulesStructuredOutputV1({
    raw: draft,
    contract: {
      version: 1,
      schemaId: 'creative-rules-candidate.v1',
      target: 'creativeRules.field',
      root: 'object',
      maxChars: 45_000,
      allowedRootFields: ['field', 'value'],
      requiredRootFields: ['field', 'value'],
      unknownRootFieldMessage: new OutlineRulesCopilotErrorV1('rulesFields').message,
      missingRootFieldMessage: new OutlineRulesCopilotErrorV1('rulesFields').message,
    },
    parse: value => {
      const source = value as Record<string, unknown>
      if (!CREATIVE_RULES_FIELDS.includes(source.field as CreativeRulesField)) {
        throw new OutlineRulesCopilotErrorV1('rulesField')
      }
      const field = source.field as CreativeRulesField
      if (field === 'systemFictionElements') return { field, value: parseSystemFictionElementsV1(source.value) }
      if (typeof source.value !== 'string' || source.value.trim().length < 2) {
        throw new OutlineRulesCopilotErrorV1('rulesValue', { field })
      }
      const fieldValue = source.value.trim()

      return { field, value: fieldValue }
    },
  })
}

function candidateIssues(
  candidate: CreativeRulesCopilotCandidateV1,
  input: Pick<CreativeRulesCopilotInputV1, 'targetField' | 'snapshot'>,
): GenerationGateIssue[] {
  let parsed: CreativeRulesCopilotCandidateV1
  try {
    parsed = parseCreativeRulesCandidateDraftV1(JSON.stringify(candidate))
  } catch (error) {
    return [outlineCopilotGateIssueV1('creative-rules-invalid-structure', error instanceof Error ? error : new OutlineRulesCopilotErrorV1('rulesInvalid'))]
  }
  const issues: GenerationGateIssue[] = []
  if (parsed.field !== input.targetField) {
    issues.push(outlineCopilotGateIssueV1('creative-rules-field-mismatch', new OutlineRulesCopilotErrorV1('rulesMismatch', { expected: input.targetField, actual: parsed.field })))
  }
  const candidateValue = parsed.field === 'systemFictionElements' ? JSON.stringify(parsed.value) : parsed.value
  if (candidateValue === input.snapshot.values[input.targetField].trim()) {
    issues.push(outlineCopilotGateIssueV1('creative-rules-unchanged', new OutlineRulesCopilotErrorV1('rulesUnchanged')))
  }
  return issues
}

function creativeRulesConstraints(input: CreativeRulesCopilotInputV1, includeCurrent = true): string[] {
  const t = outlineRulesGenerationTranslator(input.instructionLocale ?? 'zh-CN')
  const example = JSON.stringify({ field: input.targetField, value: input.targetField === 'systemFictionElements' ? createSystemFictionElementsV1() : t('candidateText') })
  return [t('rules_heading'), t('rules_target', { field: input.targetField, label: t(('field_' + input.targetField) as OutlineRulesGenerationKey) }),
    t('rules_boundaries'), t('rules_specific'),
    input.targetField === 'systemFictionElements'
      ? t('rules_schemaElements', { example }) + (includeCurrent ? t('rules_currentElements', { current: input.snapshot.values.systemFictionElements || t('notSet') }) : '')
      : t('rules_schemaText', { example }),
  ]
}

function buildMessages(input: CreativeRulesCopilotInputV1): ChatMessage[] {
  if (input.frozenPromptMessages) return input.frozenPromptMessages.map(message => ({ ...message }))
  const locale = input.instructionLocale ?? 'zh-CN', t = outlineRulesGenerationTranslator(locale)
  const template = usePromptStore.getState().getActive('rules.generate', locale)
  const rendered = renderPrompt(template, {
    projectName: input.projectName,
    genres: input.genres,
    dimension: t(('field_' + input.targetField) as OutlineRulesGenerationKey),
    worldContext: '',
    storyCore: '',
    userHint: '',
  }, { locale }).messages
  const supplemental = input.supplementalContext.trim()
    ? t('rules_supplemental', { text: input.supplementalContext.trim() })
    : ''
  return appendLanguageOutputConstraint(appendUserConstraint(rendered, [
    input.inputGuidance,
    t('rules_author', { request: input.authorRequest, supplemental }),
    t('rules_context', { text: input.assembled.text || t('emptyContext') }),
    ...creativeRulesConstraints(input),
  ].join('\n\n')), locale, input.instructionLocale === undefined && input.instructionResourceVersion === undefined)
}

async function adoptCandidate(input: {
  projectId: number
  scope?: WorkspaceScope
  snapshot: CreativeRulesCopilotSnapshotV1
  targetField: CreativeRulesField
  candidate: CreativeRulesCopilotCandidateV1
  transaction?: Transaction
}): Promise<AdoptResult> {
  const scope = await resolveScope({ projectId: input.projectId, scope: input.scope }, input.transaction)
  const commit = async (transaction: Transaction) => {
    const current = await readSnapshot(input.projectId, scope, transaction)
    if (current.serialized !== input.snapshot.serialized) throw new CreativeRulesCopilotStaleError()
    const issues = candidateIssues(input.candidate, { targetField: input.targetField, snapshot: current })
    if (issues.length) throw new OutlineRulesCopilotGateErrorV1(issues)
    const result = await adopt({
      projectId: input.projectId, scope, target: 'creativeRules', mode: 'replace', data: { [input.targetField]: input.candidate.value },
    }, { transaction, bindCreativeRulesTransaction: true })
    if (result.written.length !== 1 || result.unknown.length || result.typeErrors.length || result.fkErrors.length || result.skipped.length
      || !result.written[0]?.fields.includes(input.targetField)) throw new OutlineRulesCopilotErrorV1('rulesWrite')
    return result
  }
  return input.transaction ? commit(input.transaction) : db.transaction('rw', scopeTransactionTables(db.creativeRules, db.temporalFacts), commit)
}

export async function adoptRestoredCreativeRulesCandidateV1(input: {
  projectId: number
  scope?: WorkspaceScope
  snapshot: CreativeRulesCopilotSnapshotV1
  targetField: CreativeRulesField
  draft: string
  transaction?: Transaction
}): Promise<AdoptResult> {
  return adoptCandidate({
    ...input,
    candidate: parseCreativeRulesCandidateDraftV1(input.draft),
  })
}

export function creativeRulesCandidateMatchesRowV1(
  candidate: CreativeRulesCopilotCandidateV1,
  row: CreativeRules | null | undefined,
): boolean {
  const value = candidate.field === 'systemFictionElements' ? JSON.stringify(candidate.value) : candidate.value
  return valuesOf(row ?? null)[candidate.field] === value
}

export async function prepareCreativeRulesCopilotV1(
  input: {
    locale?: LangCode
    promptExecution?: PromptExecutionOptionsV1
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
    contextCompressionRuntime?: AgentContextCompressionRuntimeV1
    signal?: AbortSignal
  },
  dependencies: CreativeRulesCopilotDependenciesV1 = {},
): Promise<PreparedCreativeRulesCopilotV1> {
  const prompt = captureOutlineRulesPromptV1('rules.generate', input)
  input = { ...input, ...(input.scope ? { scope: { ...input.scope } } : {}), ...(input.generationOverrides ? { generationOverrides: { ...input.generationOverrides } } : {}) }
  const locale = prompt.locale, t = outlineRulesGenerationTranslator(locale)
  const request = assertAuthorRequest(input.authorRequest)
  const skill = resolveAgentSkillV1('world-origin', input.skillId ?? 'world-origin.creative-rules')
  if (skill.executionMode !== 'creative-rules') {
    throw new OutlineRulesCopilotErrorV1('rulesSkill')
  }
  await prepareCapturedOutlineRulesPromptV1(prompt)
  const project = await db.projects.get(input.projectId)
  if (!project) throw new OutlineRulesCopilotErrorV1('projectMissing')
  if (project.enableMultiWorld && input.worldGroupId == null) {
    throw new OutlineRulesCopilotErrorV1('rulesWorld')
  }
  const worldGroupId = project.enableMultiWorld ? input.worldGroupId : null
  const readScope = input.scope ?? await resolveReadScopeLike(input.projectId)
  const scope = readScope
  const work = await db.works.get(scope.workId)
  if (!work || work.projectId !== input.projectId) throw new OutlineRulesCopilotErrorV1('workMissing')
  const before = await readSnapshot(input.projectId, scope)
  const routingCategory = input.routingCategory ?? 'agent.world-foundation.creative-rules'
  const config = input.configOverride ?? resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: routingCategory, projectId: input.projectId },
  ).config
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
  const assembled = await assembleContext({
    locale,
    projectId: input.projectId,
    scope,
    worldGroupId,
    modelConfig: config, provider: config.provider,
    model: config.model,
    sourceKeys: [...skill.contextSourceKeys],
    inputBudgetMaxTokens: contextPolicy.maxInputTokens,
    sourceBudgetScale: contextPolicy.sourceBudgetScale,
    sourceTransformer: compression?.sourceTransformer,
  })
  const snapshot = await readSnapshot(input.projectId, scope)
  if (before.serialized !== snapshot.serialized) throw new CreativeRulesCopilotStaleError()
  const inputState = resolveAgentSkillInputStateV1(skill, [assembled])
  const contextEvidence = attachAgentContextInputStateV1(
    evidenceFromContextResult(contextProfile, assembled),
    inputState,
  )
  const targetField = resolveCreativeRulesFieldV1(request)
  const nodeInput: CreativeRulesCopilotInputV1 = {
    ...(locale === 'zh-CN' ? {} : { instructionLocale: locale }),
    projectId: input.projectId,
    scope,
    worldGroupId,
    authorRequest: request,
    supplementalContext: input.supplementalContext ?? '',
    inputGuidance: outlineRulesInputGuidance(locale, skill, inputState, () => buildAgentSkillInputGuidanceV1(skill, inputState)),
    targetField,
    assembled,
    snapshot,
    projectName: work.title,
    genres: work.genres.join('、'),
    config,
    routingCategory,
    generationOverrides: input.generationOverrides,
    signal: input.signal,
  }
  Object.assign(nodeInput, await freezeOutlineRulesPromptV1(prompt, {
    context: { projectName: nodeInput.projectName, genres: nodeInput.genres, dimension: t(('field_' + targetField) as OutlineRulesGenerationKey), worldContext: '', storyCore: '', userHint: '' },
    hardSystem: [nodeInput.inputGuidance, ...creativeRulesConstraints(nodeInput, false)].join('\n\n'), authorInstruction: request,
    additionalUserMessages: [t('rules_context', { text: assembled.text || t('emptyContext') }),
      ...(nodeInput.supplementalContext.trim() ? [t('rules_supplemental', { text: nodeInput.supplementalContext.trim() })] : []),
      ...(targetField === 'systemFictionElements' ? [t('rules_currentElements', { current: snapshot.values.systemFictionElements || t('notSet') })] : [])],
    generationOverrides: input.generationOverrides, defaultTemperature: 0.45,
  }))
  const runRaw = dependencies.runAI ?? createCreativeRulesModelCallV1(nodeInput)
  const node = createCreativeRulesCopilotNodeV1(nodeInput, { ...dependencies, runAI: runRaw })
  return {
    node,
    prepared: prepareGenerationNode(node, nodeInput), runRaw,
    input: nodeInput,
    contextSources: assembled.included,
    contextEvidence,
    snapshot,
    targetField,
    label: t(('field_' + targetField) as OutlineRulesGenerationKey),
    ...(nodeInput.promptExecutionEvidence ? { promptExecutionEvidence: nodeInput.promptExecutionEvidence } : {}),
    modelIdentity: { provider: config.provider, model: config.model },
  }
}

function createCreativeRulesModelCallV1(input: CreativeRulesCopilotInputV1): NonNullable<CreativeRulesCopilotDependenciesV1['runAI']> {
  const beforeDispatch = outlineRulesDispatchGuardV1('rules.generate', input)
  return (messages, result) => chat(messages, input.config, {
    category: input.routingCategory,
    projectId: input.projectId,
    // B20a: only an explicit author limit caps the wire output; without one,
    // dispatch follows the bound connection's evidenced capacity (the old
    // fixed 4k application quota is gone).
    configOverrides: {
      ...(input.generationOverrides?.maxTokens != null
        ? { maxTokens: input.generationOverrides.maxTokens }
        : {}),
      temperature: input.generationOverrides?.temperature ?? 0.45,
    },
    contextOverflowPolicy: 'reject',
    ...(result?.beforeModelDispatch && { transportRetryPolicy: 'none' as const }),
  }, input.signal, withModelDispatchCheckV1(result, beforeDispatch))
}

export function createCreativeRulesCopilotNodeV1(
  input: CreativeRulesCopilotInputV1,
  dependencies: CreativeRulesCopilotDependenciesV1 = {},
): PreparedCreativeRulesCopilotV1['node'] {
  const readCurrent = dependencies.readCurrent ?? (() => readSnapshot(input.projectId, input.scope))
  const adoptOutput = dependencies.adoptOutput ?? (candidate => adoptCandidate({
    projectId: input.projectId, scope: input.scope, snapshot: input.snapshot, targetField: input.targetField, candidate,
  }))
  const beforeDispatch = outlineRulesDispatchGuardV1('rules.generate', input)
  const runAI = dependencies.runAI ?? createCreativeRulesModelCallV1(input)
  return {
    id: `agent.world-foundation.creative-rules:${input.projectId}:${input.targetField}:${input.snapshot.updatedAt ?? 0}`,
    kind: 'world-foundation.creative-rules',
    editableInput: true,
    assembleInput: buildMessages,
    run: async messages => {
      if (beforeDispatch) await beforeDispatch()
      return parseCreativeRulesCandidateDraftV1(await runAI(messages))
    },
    gate: output => {
      const issues = candidateIssues(output, input)
      return { status: issues.length ? 'blocked' : 'pass', issues }
    },
    adopt: async output => {
      const current = await readCurrent()
      if (current.serialized !== input.snapshot.serialized) throw new CreativeRulesCopilotStaleError()
      const candidate = parseCreativeRulesCandidateDraftV1(JSON.stringify(output))
      const issues = candidateIssues(candidate, input)
      if (issues.length) throw new OutlineRulesCopilotGateErrorV1(issues)
      return adoptOutput(candidate)
    },
  }
}

export function formatCreativeRulesGenerationRequestV1(input: {
  field: CreativeRulesField
}, locale: LangCode = 'zh-CN'): string {
  const t = outlineRulesGenerationTranslator(locale)
  return t('requestRules', { marker: t('requestMarker'), field: input.field })
}
