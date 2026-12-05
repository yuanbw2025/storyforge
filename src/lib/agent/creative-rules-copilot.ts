import { useAIConfigStore } from '../../stores/ai-config'
import type { Transaction } from 'dexie'
import { usePromptStore } from '../../stores/prompt'
import { appendSimplifiedChineseOutputConstraint, appendUserConstraint } from '../ai/adapters/prompt-guards'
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
import { parseStructuredOutputV1 } from './structured-output-pipeline'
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

interface CreativeRulesCopilotInputV1 {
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

const FIELD_LABELS: Record<CreativeRulesField, string> = {
  writingStyle: '写作风格',
  atmosphere: '基调和氛围',
  specialRequirements: '特殊创作要求',
  systemFictionElements: '系统文元素',
}



export class CreativeRulesCopilotStaleError extends Error {
  constructor() {
    super('创作规则已在候选生成后发生变化。为避免覆盖作者的新修改，请重新生成候选。')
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
  if (rows.length > 1) throw new Error('创作规则记录不唯一，请核对原作品。')
  return snapshotOf(rows[0] ?? null)
}

export async function assertCreativeRulesCandidateSourceV1(scope: WorkspaceScope, expected: CreativeRulesCopilotSnapshotV1, transaction?: Transaction) {
  if ((await readSnapshot(scope.projectId, scope, transaction)).serialized !== expected.serialized) throw new CreativeRulesCopilotStaleError()
}

function assertAuthorRequest(value: string): string {
  const request = value.trim()
  if (request.length < 2) throw new Error('请至少输入 2 个字符的创作规则要求。')

  return request
}

export function resolveCreativeRulesFieldV1(request: string): CreativeRulesField {
  const explicit = /目标字段\s*=\s*(writingStyle|atmosphere|specialRequirements|systemFictionElements)\b/i.exec(request)?.[1]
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
  if (!matched) throw new Error('创作规则任务缺少明确的目标字段。')
  return matched
}

export function parseCreativeRulesCandidateDraftV1(
  draft: string,
): CreativeRulesCopilotCandidateV1 {
  return parseStructuredOutputV1({
    raw: draft,
    contract: {
      version: 1,
      schemaId: 'creative-rules-candidate.v1',
      target: 'creativeRules.field',
      root: 'object',
      maxChars: 45_000,
      allowedRootFields: ['field', 'value'],
      requiredRootFields: ['field', 'value'],
      unknownRootFieldMessage: '创作规则候选只能包含 field 和 value。',
      missingRootFieldMessage: '创作规则候选只能包含 field 和 value。',
    },
    parse: value => {
      const source = value as Record<string, unknown>
      if (!CREATIVE_RULES_FIELDS.includes(source.field as CreativeRulesField)) {
        throw new Error('创作规则候选 field 不在允许范围。')
      }
      const field = source.field as CreativeRulesField
      if (field === 'systemFictionElements') return { field, value: parseSystemFictionElementsV1(source.value) }
      if (typeof source.value !== 'string' || source.value.trim().length < 2) {
        throw new Error(`创作规则候选 ${field}.value 至少需要 2 个字符。`)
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
    return [{
      code: 'creative-rules-invalid-structure',
      message: error instanceof Error ? error.message : '创作规则候选结构无效。',
    }]
  }
  const issues: GenerationGateIssue[] = []
  if (parsed.field !== input.targetField) {
    issues.push({
      code: 'creative-rules-field-mismatch',
      message: `本轮只允许修改 ${input.targetField}，候选却请求修改 ${parsed.field}。`,
    })
  }
  const candidateValue = parsed.field === 'systemFictionElements' ? JSON.stringify(parsed.value) : parsed.value
  if (candidateValue === input.snapshot.values[input.targetField].trim()) {
    issues.push({ code: 'creative-rules-unchanged', message: '候选与目标字段当前内容完全相同。' })
  }
  return issues
}

function buildMessages(input: CreativeRulesCopilotInputV1): ChatMessage[] {
  const template = usePromptStore.getState().getActive('rules.generate')
  const rendered = renderPrompt(template, {
    projectName: input.projectName,
    genres: input.genres,
    dimension: FIELD_LABELS[input.targetField],
    worldContext: '',
    storyCore: '',
    userHint: '',
  }).messages
  const supplemental = input.supplementalContext.trim()
    ? `\n\n【本轮已验证上游候选（尚未采纳，不属于 Canon）】\n${input.supplementalContext.trim()}`
    : ''
  return appendSimplifiedChineseOutputConstraint(appendUserConstraint(rendered, [
    input.inputGuidance,
    `【作者要求】\n${input.authorRequest}${supplemental}`,
    `【正式上下文】\n${input.assembled.text || '（当前没有已填写的正式设定）'}`,
    '【创作规则候选硬约束】',
    `1. 本轮目标字段是 ${input.targetField}（${FIELD_LABELS[input.targetField]}），只允许建议这个字段。`,
    '2. 世界观、故事核心和其它已确认创作规则都是约束；缺失内容可以做最小建议，但不得声称已经成为 Canon。',
    '3. 建议必须具体、可执行，同时写清应做什么和应避免什么；不得顺手改写其它规则字段。',
    input.targetField === 'systemFictionElements'
      ? `4. 只输出严格 JSON 对象：{"field":"systemFictionElements","value":${JSON.stringify(createSystemFictionElementsV1())}}。value 为当前版本对象，五项允许留白，不改已确认事实。默认 enabled=false；作者确认后自行启用。不要附解释或其它字段。当前元素（仅供本字段编辑参考）：${input.snapshot.values.systemFictionElements || '未设置'}。`
      : `4. 只输出严格 JSON 对象，不输出 Markdown 围栏、解释或额外字段：{"field":"${input.targetField}","value":"候选正文"}`,
  ].join('\n\n')))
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
    if (issues.length) throw new Error(issues.map(issue => issue.message).join('；'))
    const result = await adopt({
      projectId: input.projectId, scope, target: 'creativeRules', mode: 'replace', data: { [input.targetField]: input.candidate.value },
    }, { transaction, bindCreativeRulesTransaction: true })
    if (result.written.length !== 1 || result.unknown.length || result.typeErrors.length || result.fkErrors.length || result.skipped.length
      || !result.written[0]?.fields.includes(input.targetField)) throw new Error('创作规则候选没有完整通过字段注册表校验，已回滚。')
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
  const request = assertAuthorRequest(input.authorRequest)
  const skill = resolveAgentSkillV1('world-origin', input.skillId ?? 'world-origin.creative-rules')
  if (skill.executionMode !== 'creative-rules') {
    throw new Error('创作规则 Copilot 只接受 world-origin.creative-rules Skill。')
  }
  const project = await db.projects.get(input.projectId)
  if (!project) throw new Error('项目不存在。')
  if (project.enableMultiWorld && input.worldGroupId == null) {
    throw new Error('多世界项目必须先选择一个世界，才能生成创作规则。')
  }
  const worldGroupId = project.enableMultiWorld ? input.worldGroupId : null
  const readScope = input.scope ?? await resolveReadScopeLike(input.projectId)
  const scope = readScope
  const work = await db.works.get(scope.workId)
  if (!work || work.projectId !== input.projectId) throw new Error('当前作品不存在。')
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
    projectId: input.projectId,
    scope,
    worldGroupId,
    authorRequest: request,
    supplementalContext: input.supplementalContext ?? '',
    inputGuidance: buildAgentSkillInputGuidanceV1(skill, inputState),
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
    label: FIELD_LABELS[targetField],
    modelIdentity: { provider: config.provider, model: config.model },
  }
}

function createCreativeRulesModelCallV1(input: CreativeRulesCopilotInputV1): NonNullable<CreativeRulesCopilotDependenciesV1['runAI']> {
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
  }, input.signal, result)
}

export function createCreativeRulesCopilotNodeV1(
  input: CreativeRulesCopilotInputV1,
  dependencies: CreativeRulesCopilotDependenciesV1 = {},
): PreparedCreativeRulesCopilotV1['node'] {
  const readCurrent = dependencies.readCurrent ?? (() => readSnapshot(input.projectId, input.scope))
  const adoptOutput = dependencies.adoptOutput ?? (candidate => adoptCandidate({
    projectId: input.projectId, scope: input.scope, snapshot: input.snapshot, targetField: input.targetField, candidate,
  }))
  const runAI = dependencies.runAI ?? createCreativeRulesModelCallV1(input)
  return {
    id: `agent.world-foundation.creative-rules:${input.projectId}:${input.targetField}:${input.snapshot.updatedAt ?? 0}`,
    kind: 'world-foundation.creative-rules',
    editableInput: true,
    assembleInput: buildMessages,
    run: async messages => parseCreativeRulesCandidateDraftV1(await runAI(messages)),
    gate: output => {
      const issues = candidateIssues(output, input)
      return { status: issues.length ? 'blocked' : 'pass', issues }
    },
    adopt: async output => {
      const current = await readCurrent()
      if (current.serialized !== input.snapshot.serialized) throw new CreativeRulesCopilotStaleError()
      const candidate = parseCreativeRulesCandidateDraftV1(JSON.stringify(output))
      const issues = candidateIssues(candidate, input)
      if (issues.length) throw new Error(issues.map(issue => issue.message).join('；'))
      return adoptOutput(candidate)
    },
  }
}

export function formatCreativeRulesGenerationRequestV1(input: {
  field: CreativeRulesField
}): string {
  return `生成创作规则字段。目标字段=${input.field}。`
}
