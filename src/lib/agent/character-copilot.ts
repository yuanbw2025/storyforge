import { withModelDispatchCheckV1 } from '../ai/model-dispatch-check'
import { characterDimensionLabel } from '../../i18n/character-authoring'
import { agentProtocolFailureTextV1 } from '../../i18n/agent-protocol-failure'
import { prepareProjectCopyLocale } from '../../i18n/project-copy'
import { formatProjectCopyText, ProjectCopyError as SfProjectCopyError } from '../../i18n/project-copy-value'
import { characterAxesSummary, characterUiTranslator, CharacterUiGuardErrorV1 } from '../../i18n/character-ui'
import { requireFixedBudgetValueV1 } from './finite-budget'
import type { LangCode } from '../../i18n/catalog'
import { prepareMasterGenerationLocale, masterGenerationTranslator } from '../../i18n/master-generation'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../i18n/builtin-prompts'
import { characterHardSystemV1 } from '../../i18n/core-generation'
import { usePromptStore } from '../../stores/prompt'
import { buildCoreSkillInputGuidanceV1 } from './core-input-guidance'
import type { Table, Transaction } from 'dexie'
import { useAIConfigStore } from '../../stores/ai-config'
import { buildCharacterPrompt } from '../ai/adapters/character-adapter'
import { chat, resolveRequestConfig, type AICallMeta, type ChatResult } from '../ai/client'
import {
  MORAL_AXES,
  ORDER_AXES,
  ROLE_WEIGHTS,
} from '../character/character-axes'
import {
  CHARACTER_DIMENSIONS,
  type CharacterDimensionKey,
} from '../character/character-dimensions'
import { db } from '../db/schema'
import type {
  GenerationGateIssue,
  GenerationNode,
  PreparedGenerationNode,
} from '../generation/generation-node'
import { prepareGenerationNode } from '../generation/generation-node'
import { adopt, adoptionTransactionTablesV1 } from '../registry/adopt'
import type { AdoptResult } from '../registry/types'
import type { AssembleContextResult } from '../registry/types'
import type {
  AIConfig,
  Character,
  CharacterMoralAxis,
  CharacterOrderAxis,
  CharacterRoleWeight,
  WorkspaceScope,
} from '../types'
import {
  assertWorkContentRevisionRowInTransactionV1,
  readOwnedRows,
  readWorkContentRevisionRowsInTransactionV1,
  resolveReadScopeLike,
  resolveScope,
  scopeTransactionTables,
} from '../workspace/scope'
import {
  attachAgentContextInputStateV1,
  evidenceFromContextResult,
  resolveAgentContextPolicy,
  type AgentContextEvidence,
  type AgentContextProfile,
} from './context-policy'
import type { AgentContextCompressionRuntimeV1 } from './context-compression'
import {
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
import type { MasterCandidateModelIdentityV1 } from './master-candidate-semantic-review'
import { parseStructuredOutputV1 } from './structured-output-pipeline'
import {
  freezePromptExecutionOptionsV1,
  parsePromptExecutionOptionsV1,
  resolvePromptExecutionInstructionLocaleV1,
  renderFrozenPromptExecutionV1,
  type PromptExecutionEvidenceV1,
  type PromptExecutionOptionsV1,
} from './prompt-execution'
import type { ChatMessage } from '../types'

export const MAX_CHARACTER_CANDIDATE_CHARS = 40_000
const MAX_CHARACTER_NAME_CHARS = 80
const MAX_CHARACTER_SUMMARY_CHARS = 800
const MAX_CHARACTER_FIELD_CHARS = 6_000

export type CharacterCopilotCandidate = {
  name: string
  roleWeight: CharacterRoleWeight
  moralAxis: CharacterMoralAxis
  orderAxis: CharacterOrderAxis
  relationships: string
} & Record<CharacterDimensionKey, string>

export interface CharacterRosterSnapshot {
  serialized: string
  visibleNames: string[]
}

export interface CharacterCopilotInput {
  instructionLocale?: LangCode
  projectId: number
  scope?: WorkspaceScope
  projectName: string
  genres: string
  worldGroupId: number | null
  authorRequest: string
  inputGuidance: string
  assembled: AssembleContextResult
  worldContext: string
  characterContext: string
  contextSources: string[]
  snapshot: CharacterRosterSnapshot
  config: AIConfig
  generationOverrides?: { temperature?: number; maxTokens?: number }
  frozenPromptMessages?: ChatMessage[]
  promptExecutionEvidence?: PromptExecutionEvidenceV1
  routingCategory?: string
  signal?: AbortSignal
  beforeModelDispatch?: () => Promise<void>
  authorizeModelDispatch?: (config: AIConfig) => Promise<void>
}

export interface PreparedCharacterCopilot {
  node: GenerationNode<CharacterCopilotInput, CharacterCopilotCandidate, AdoptResult>
  prepared: PreparedGenerationNode
  input: CharacterCopilotInput
  contextSources: string[]
  snapshot: CharacterRosterSnapshot
  contextEvidence: AgentContextEvidence
  modelIdentity: MasterCandidateModelIdentityV1
  promptExecutionEvidence?: PromptExecutionEvidenceV1
  contextGatewayExecution?: ContextGatewayExecutionV1
  runRaw: (messages: ChatMessage[], result?: ChatResult) => Promise<string>
}

interface CharacterCopilotDependencies {
  runAI?: (
    messages: ReturnType<typeof buildCharacterPrompt>,
  ) => Promise<string>
  readCurrent?: () => Promise<CharacterRosterSnapshot>
  saveCharacter?: (candidate: CharacterCopilotCandidate) => Promise<AdoptResult>
}

export class CharacterCopilotStaleError extends CharacterUiGuardErrorV1 {
  constructor() {
    super('errorRosterChanged')
    this.name = 'CharacterCopilotStaleError'
  }
}

export class CharacterCopilotDuplicateError extends CharacterUiGuardErrorV1 {
  constructor(name: string) {
    super('errorDuplicate', { name })
    this.name = 'CharacterCopilotDuplicateError'
  }
}

const CANDIDATE_FIELDS = [
  'name',
  'roleWeight',
  'moralAxis',
  'orderAxis',
  'relationships',
  ...CHARACTER_DIMENSIONS.map(dimension => dimension.key),
] as const
const CANDIDATE_FIELD_SET = new Set<string>(CANDIDATE_FIELDS)

function normalizeName(name: string): string {
  return name.normalize('NFKC').trim().toLocaleLowerCase('zh-CN')
}

function isVisibleInScope(character: Character, worldGroupId: number | null): boolean {
  return Boolean(character.isCrossWorld)
    || (character.homeWorldGroupId ?? null) === worldGroupId
}

export async function readCharacterRosterSnapshot(
  projectId: number,
  worldGroupId: number | null,
  scope?: WorkspaceScope,
  transaction?: Transaction,
): Promise<CharacterRosterSnapshot> {
  const resolved = scope ?? await resolveReadScopeLike(projectId)
  const rows = transaction ? await readWorkContentRevisionRowsInTransactionV1<Character>(transaction, resolved, 'characters', { owner: 'world' })
    : await readOwnedRows<Character>(resolved, 'characters', { owner: 'world' })
  const serialized = JSON.stringify(
    rows
      .map(character => ({
        id: character.id ?? null,
        updatedAt: character.updatedAt,
        name: character.name,
        homeWorldGroupId: character.homeWorldGroupId ?? null,
        isCrossWorld: Boolean(character.isCrossWorld),
      }))
      .sort((left, right) => (left.id ?? 0) - (right.id ?? 0)),
  )
  return {
    serialized,
    visibleNames: rows
      .filter(character => isVisibleInScope(character, worldGroupId))
      .map(character => normalizeName(character.name)),
  }
}

function assertAuthorRequest(value: string): string {
  const request = value.trim()
  if (request.length < 2) throw new SfProjectCopyError("/source_75af5f99e5496058843b7261", '请至少输入 2 个字符的角色要求。')

  return request
}

function stringField(
  source: Record<string, unknown>,
  field: string,
  options: { required?: boolean; max?: number } = {},
): string {
  const raw = source[field]
  if (raw == null && !options.required) return ''
  if (typeof raw !== 'string') throw ((sfErrorP03) => new SfProjectCopyError("/source_99d6f57be434f957ec368b14", `角色候选字段 ${sfErrorP03} 必须是字符串。`, {p0: sfErrorP03}))(`${(field)}`)
  const value = raw.trim()
  if (options.required && !value) throw ((sfErrorP02) => new SfProjectCopyError("/source_1924f5a904a26200697f23db", `角色候选缺少 ${sfErrorP02}。`, {p0: sfErrorP02}))(`${(field)}`)

  return value
}

export function parseCharacterCandidateDraft(draft: string): CharacterCopilotCandidate {
  return parseStructuredOutputV1({
    raw: draft,
    contract: {
      version: 1,
      schemaId: 'character-candidate.v1',
      target: 'characters.add',
      root: 'object',
      maxChars: MAX_CHARACTER_CANDIDATE_CHARS,
      allowedRootFields: [...CANDIDATE_FIELDS],
      requiredRootFields: ['name', 'roleWeight', 'moralAxis', 'orderAxis', 'shortDescription'],
      unknownRootFieldMessage: '角色候选包含不允许的字段。',
    },
    parse: value => {
      const source = value as Record<string, unknown>
      const unknown = Object.keys(source).filter(field => !CANDIDATE_FIELD_SET.has(field))
      if (unknown.length) throw ((sfErrorP0) => new SfProjectCopyError("/source_7fcd7cb229ca1b9c91d35578", `角色候选包含不允许的字段：${sfErrorP0}。`, {p0: sfErrorP0}))(`${(unknown.join('、'))}`)

      const roleWeight = source.roleWeight
      const moralAxis = source.moralAxis
      const orderAxis = source.orderAxis
      if (!ROLE_WEIGHTS.includes(roleWeight as CharacterRoleWeight)) {
        throw new SfProjectCopyError("/source_c9c13721c7a5d45f88e3182f", 'roleWeight 只能是 main / secondary / npc / extra。')
      }
      if (!MORAL_AXES.includes(moralAxis as CharacterMoralAxis)) {
        throw new SfProjectCopyError("/source_c318eec1a50c0a5744ef6659", 'moralAxis 只能是 good / neutral / evil。')
      }
      if (!ORDER_AXES.includes(orderAxis as CharacterOrderAxis)) {
        throw new SfProjectCopyError("/source_b629c76fb5ad161f962c76f5", 'orderAxis 只能是 lawful / neutral / chaotic。')
      }

      const dimensions = Object.fromEntries(
        CHARACTER_DIMENSIONS.map(dimension => [
          dimension.key,
          stringField(source, dimension.key, {
            required: dimension.key === 'shortDescription',
            max: dimension.key === 'shortDescription'
              ? MAX_CHARACTER_SUMMARY_CHARS
              : MAX_CHARACTER_FIELD_CHARS,
          }),
        ]),
      ) as Record<CharacterDimensionKey, string>
      const result: CharacterCopilotCandidate = {
        name: stringField(source, 'name', { required: true, max: MAX_CHARACTER_NAME_CHARS }),
        roleWeight: roleWeight as CharacterRoleWeight,
        moralAxis: moralAxis as CharacterMoralAxis,
        orderAxis: orderAxis as CharacterOrderAxis,
        relationships: stringField(source, 'relationships'),
        ...dimensions,
      }

      return result
    },
  })
}

function characterHardSystem(input: CharacterCopilotInput): string {
  return characterHardSystemV1(input.instructionLocale ?? 'zh-CN', input.inputGuidance, CHARACTER_DIMENSIONS)
}

function buildCharacterCopilotPrompt(input: CharacterCopilotInput) {
  if (input.frozenPromptMessages) return input.frozenPromptMessages.map(message => ({ ...message }))
  const messages = buildCharacterPrompt(
    input.projectName,
    input.genres,
    input.worldContext,
    input.characterContext,
    input.authorRequest,
    { locale: input.instructionLocale ?? 'zh-CN' },
  )
  const contract = characterHardSystem(input)
  const systemIndex = messages.findIndex(message => message.role === 'system')
  if (systemIndex >= 0) {
    messages[systemIndex] = {
      ...messages[systemIndex],
      content: `${messages[systemIndex].content}\n\n${contract}`,
    }
  } else {
    messages.unshift({ role: 'system', content: contract })
  }
  return messages
}

function candidateIssues(
  output: CharacterCopilotCandidate,
  snapshot: CharacterRosterSnapshot,
  locale?: LangCode,
): GenerationGateIssue[] {
  const issues: GenerationGateIssue[] = []
  let parsed: CharacterCopilotCandidate | null = null
  try {
    parsed = parseCharacterCandidateDraft(JSON.stringify(output))
  } catch (error) {
    issues.push({
      code: 'character-invalid-structure',
      message: error instanceof Error
        ? agentProtocolFailureTextV1(locale, error, error.message)
        : formatProjectCopyText(locale, '/source_144158060786b68afd17c755', '角色候选结构无效。'),
    })
  }
  if (parsed && snapshot.visibleNames.includes(normalizeName(parsed.name))) {
    issues.push({
      code: 'character-duplicate-name',
      message: formatProjectCopyText(locale, '/source_a1594ad2a52a85e10c800850', `当前世界已经存在名为“${parsed.name}”的可见角色。`, { p0: parsed.name }),
    })
  }
  return issues
}

export async function prepareCharacterCopilot(input: {
  locale?: LangCode
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  authorRequest: string
  skillId?: AgentSkillId
  /** 主 Agent 可把尚未写库的上游候选作为本轮显式证据传入，绝不冒充 Canon。 */
  supplementalContext?: string
  routingCategory?: string
  contextProfile?: AgentContextProfile
  /** 节点级 AI preset 的解析结果；未提供时沿用全局路由配置。 */
  configOverride?: AIConfig
  generationOverrides?: { temperature?: number; maxTokens?: number }
  promptExecution?: PromptExecutionOptionsV1
  contextCompressionRuntime?: AgentContextCompressionRuntimeV1
  signal?: AbortSignal
  beforeModelDispatch?: () => Promise<void>
  authorizeModelDispatch?: (config: AIConfig) => Promise<void>
}): Promise<PreparedCharacterCopilot> {
  const suppliedPrompt = input.promptExecution ? parsePromptExecutionOptionsV1(input.promptExecution, 'character.generate') : undefined
  const locale = resolvePromptExecutionInstructionLocaleV1(suppliedPrompt, input.locale)
  const usesFrozenTemplate = Boolean(suppliedPrompt) || input.locale !== undefined || locale !== 'zh-CN'
  const templateSnapshot = !suppliedPrompt && usesFrozenTemplate && usePromptStore.getState().loaded
    ? structuredClone(usePromptStore.getState().getActive('character.generate', 'zh-CN')) : undefined
  await Promise.all([prepareMasterGenerationLocale(locale), prepareBuiltinPromptLocale(locale), prepareProjectCopyLocale(locale)])
  const t = masterGenerationTranslator(locale)
  const project = await db.projects.get(input.projectId)
  if (!project) throw new SfProjectCopyError("/source_0f5ac0f0ed2a30154840433e", '项目不存在。')
  if (project.enableMultiWorld && input.worldGroupId == null) {
    throw new SfProjectCopyError("/source_76458432e1042ff8c96e58ea", '多世界项目必须先选择一个世界，才能生成角色。')
  }
  const worldGroupId = project.enableMultiWorld ? input.worldGroupId : null
  const readScope = input.scope ?? await resolveReadScopeLike(input.projectId)
  const scope = readScope
  const work = await db.works.get(scope.workId)
  if (!work || work.projectId !== input.projectId) throw new SfProjectCopyError("/source_bbd013684d6c0b64282461ac", '当前作品不存在。')
  const beforeRead = await readCharacterRosterSnapshot(input.projectId, worldGroupId, scope)
  const routingCategory = input.routingCategory ?? 'character.generate'
  const config = input.configOverride ?? resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: routingCategory },
  ).config
  const contextProfile = input.contextProfile ?? 'full'
  const skill = resolveAgentSkillV1('character', input.skillId)
  const authorRequest = assertAuthorRequest(input.authorRequest)
  const contextPolicy = resolveAgentContextPolicy(skill.contextTaskKind, contextProfile)
  const gatewayRequired = isContextGatewayRequiredForWriteTargetV1(skill, 'characters.name')
  if (gatewayRequired && !scope) {
    throw new SfProjectCopyError("/source_2ac69e4e097b394032746176", '角色创建 Gateway required 入口需要完整的当前 WorkspaceScope。')
  }
  const contextGatewayExecution = gatewayRequired
    ? await executeContextGatewayV1({
    locale,
    modelConfig: config,
        skill,
        scope: scope!,
        worldGroupId,
        budgetTokens: Math.min(requireFixedBudgetValueV1(contextPolicy.maxInputTokens), skill.contextGateway!.maxRetrievedTokens),
        query: t('characterGatewayQuery', { request: authorRequest }),
        additionalReadsEnabled: false,
        signal: input.signal,
      })
    : undefined
  if (!contextGatewayExecution) {
    throw new SfProjectCopyError("/source_54be068ae50574230cfbd651", '角色创建正式入口缺少 required Context Gateway。')
  }
  const assembled = assembleContextGatewayPacketV1(
    contextGatewayExecution,
    requireFixedBudgetValueV1(contextPolicy.maxInputTokens),
  )
  const afterRead = await readCharacterRosterSnapshot(input.projectId, worldGroupId, scope)
  if (beforeRead.serialized !== afterRead.serialized) throw new CharacterCopilotStaleError()

  const inputState = projectContextGatewayInputStateV1(skill, contextGatewayExecution, assembled)
  const contextEvidence = attachAgentContextInputStateV1(
    evidenceFromContextResult(contextProfile, assembled),
    inputState,
  )
  contextEvidence.inputStateSourceKeys = contextGatewayInputStateSourceKeysV1(skill, contextGatewayExecution)
  const inputGuidance = buildCoreSkillInputGuidanceV1(skill, inputState, locale)
  const nodeInput: CharacterCopilotInput = {
    ...(locale === 'zh-CN' ? {} : { instructionLocale: locale }),
    projectId: input.projectId,
    scope,
    projectName: work.title,
    genres: work.genres.join('/'),
    worldGroupId,
    authorRequest,
    inputGuidance,
    assembled,
    worldContext: [
      assembled.text,
      input.supplementalContext?.trim()
        ? t('characterSupplemental', { text: input.supplementalContext.trim() })
        : '',
    ].filter(Boolean).join('\n\n'),
    characterContext: '',
    contextSources: assembled.included,
    snapshot: afterRead,
    config,
    generationOverrides: input.generationOverrides,
    routingCategory,
    signal: input.signal,
    beforeModelDispatch: input.beforeModelDispatch,
    authorizeModelDispatch: input.authorizeModelDispatch,
  }
  if (usesFrozenTemplate) {
    if (!suppliedPrompt && !usePromptStore.getState().loaded) await usePromptStore.getState().init()
    const options = suppliedPrompt ?? await freezePromptExecutionOptionsV1({
      request: { version: 1, moduleKey: 'character.generate' }, instructionLocale: locale,
      template: resolveBuiltinPrompt(templateSnapshot ?? usePromptStore.getState().getActive('character.generate', 'zh-CN'), locale),
    })
    const rendered = await renderFrozenPromptExecutionV1({
      locale,
      options,
      context: {
        projectName: work.title,
        genres: nodeInput.genres,
        worldContext: nodeInput.worldContext || t('emptyContext'),
        existingCharacters: nodeInput.characterContext || t('emptyContext'),
        characters: nodeInput.characterContext || t('emptyContext'),
        userHint: '',
      },
      hardSystem: characterHardSystem(nodeInput),
      authorInstruction: authorRequest,
      additionalUserMessages: [
        t('characterContextWorld', { text: nodeInput.worldContext || t('emptyContext') }),
        t('characterContextCharacters', { text: nodeInput.characterContext || t('emptyContext') }),
      ],
    })
    // B20a：模板未设输出上限时不得伪造固定 6k；只有作者显式上限进入派发，
    // 无上限按连接已核实容量执行（effectiveMaxTokens 如实为 null）。
    const generationOverrides = {
      temperature: nodeInput.config.temperature,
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
  const runRaw: PreparedCharacterCopilot['runRaw'] = (messages, result) => runCharacterModel(nodeInput, messages, result)
  const node = createCharacterCopilotNode(nodeInput, { runAI: runRaw })
  return {
    node,
    prepared: prepareGenerationNode(node, nodeInput),
    input: nodeInput,
    contextSources: nodeInput.contextSources,
    snapshot: afterRead,
    contextEvidence,
    modelIdentity: { provider: config.provider, model: config.model },
    promptExecutionEvidence: nodeInput.promptExecutionEvidence,
    contextGatewayExecution,
    runRaw,
  }
}

export function characterProfileModelRouteV1(input: Pick<CharacterCopilotInput, 'projectId' | 'routingCategory' | 'generationOverrides'>): AICallMeta {
  return {
    category: input.routingCategory ?? 'character.generate',
    projectId: input.projectId,
    configOverrides: {
      ...(input.generationOverrides?.maxTokens != null ? { maxTokens: input.generationOverrides.maxTokens } : {}),
      ...(input.generationOverrides?.temperature != null ? { temperature: input.generationOverrides.temperature } : {}),
    },
    contextOverflowPolicy: 'reject',
  }
}

function runCharacterModel(input: CharacterCopilotInput, messages: ChatMessage[], result?: ChatResult) {
  const route = characterProfileModelRouteV1(input)
  const meta = { ...route, category: route.category }
  const authorize = input.authorizeModelDispatch
  const receipt = withModelDispatchCheckV1(result, input.beforeModelDispatch)
  if (authorize) {
    const resolution = resolveRequestConfig(input.config, meta)
    const evidence = receipt ?? {}
    const upstream = evidence.beforeModelDispatch
    evidence.beforeModelDispatch = async () => {
      await upstream?.()
      await authorize(resolution.config)
    }
    return chat(messages, input.config, meta, input.signal, evidence, undefined, resolution)
  }
  return chat(messages, input.config, meta, input.signal, receipt)
}

/**
 * Phase 27.1-d 角色领域节点：只生成一个新角色候选，作者确认后才写角色主档。
 */
export function createCharacterCopilotNode(
  input: CharacterCopilotInput,
  dependencies: CharacterCopilotDependencies = {},
): GenerationNode<CharacterCopilotInput, CharacterCopilotCandidate, AdoptResult> {
  const readCurrent = dependencies.readCurrent
    ?? (() => readCharacterRosterSnapshot(input.projectId, input.worldGroupId, input.scope))
  const saveCharacter = dependencies.saveCharacter ?? (candidate => adoptCharacterCopilotCandidate({ projectId: input.projectId, scope: input.scope,
    worldGroupId: input.worldGroupId, snapshot: input.snapshot, candidate }))
  const runAI = dependencies.runAI ?? (messages => runCharacterModel(input, messages))

  return {
    id: `agent.chat-copilot.character:${input.projectId}:${input.worldGroupId ?? 'global'}:${input.snapshot.serialized.length}`,
    kind: 'character.generate',
    editableInput: true,
    assembleInput: buildCharacterCopilotPrompt,
    run: async messages => parseCharacterCandidateDraft(await runAI(messages)),
    gate: output => {
      const issues = candidateIssues(output, input.snapshot, input.instructionLocale)
      return { status: issues.length ? 'blocked' : 'pass', issues }
    },
    adopt: async output => {
      const current = await readCurrent()
      if (current.serialized !== input.snapshot.serialized) {
        throw new CharacterCopilotStaleError()
      }
      const parsed = parseCharacterCandidateDraft(JSON.stringify(output))
      if (current.visibleNames.includes(normalizeName(parsed.name))) {
        throw new CharacterCopilotDuplicateError(parsed.name)
      }
      const result = await saveCharacter(parsed)
      if (
        result.written.length !== 1
        || result.unknown.length > 0
        || result.typeErrors.length > 0
        || result.fkErrors.length > 0
        || result.skipped.length > 0
      ) {
        throw new SfProjectCopyError("/source_98e23d0f3b9aa4ef06ee5353", '角色候选未能经正式注册表新增一条完整主档。')
      }
      return result
    },
  }
}

/** 节点执行器与聊天副驾共用的正式角色采纳入口。 */
export function assertCharacterCopilotRosterV1(current: CharacterRosterSnapshot, snapshot: CharacterRosterSnapshot, candidate: CharacterCopilotCandidate) {
  if (current.serialized !== snapshot.serialized) throw new CharacterCopilotStaleError()
  if (current.visibleNames.includes(normalizeName(candidate.name))) throw new CharacterCopilotDuplicateError(candidate.name)
}

export async function adoptCharacterCopilotCandidate(input: {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  snapshot: CharacterRosterSnapshot
  candidate: CharacterCopilotCandidate
  authority?: { tables: readonly Table[]; assertCurrent: (transaction: Transaction) => Promise<void>;
    record: (created: Character, adopted: AdoptResult, transaction: Transaction) => Promise<void> }
}): Promise<AdoptResult> {
  const parsed = parseCharacterCandidateDraft(JSON.stringify(input.candidate))
  const data = { ...parsed, isCrossWorld: false }
  const workspaceScope = await resolveScope({ projectId: input.projectId, scope: input.scope })
  const { authority } = input
  return db.transaction(
    'rw',
    scopeTransactionTables(...adoptionTransactionTablesV1('characters', data, { callerOwned: true }), ...(authority?.tables ?? [])),
    async transaction => {
      await authority?.assertCurrent(transaction)
      const current = await readCharacterRosterSnapshot(input.projectId, input.worldGroupId, workspaceScope, authority && transaction)
      assertCharacterCopilotRosterV1(current, input.snapshot, parsed)
      const result = await adopt({
        projectId: input.projectId,
        scope: workspaceScope,
        worldGroupId: input.worldGroupId,
        target: 'characters',
        mode: 'add',
        data,
      }, authority && { transaction, bindNewCharacterTransaction: true })
      if (authority) {
        const id = result.written.length === 1 ? result.written[0].id : undefined
        const created = id == null ? undefined : await transaction.table<Character, number>(db.characters.name).get(id)
        if (!created || !await assertWorkContentRevisionRowInTransactionV1(transaction, workspaceScope, 'characters', created, { owner: 'world' })
          || (created.homeWorldGroupId ?? null) !== input.worldGroupId || created.isCrossWorld
          || Object.entries(parsed).some(([key, value]) => (created[key as keyof Character] ?? '') !== value)) {
          throw new SfProjectCopyError('/source_eb273a92e10f6a903fe08a5a', '未能回读原 World 中新增的完整角色。')
        }
        await authority.record(created, result, transaction)
      }
      return result
    },
  )
}

/**
 * 分步骤角色面板与主 Agent 共用的任务合同入口。
 * Prompt 参数仍可见、可审计，但不再由组件直接拼接上下文或决定写回路径。
 */
export function formatCharacterGenerationRequestV1(input: {
  hint?: string
  parameterValues?: Record<string, unknown>
  systemOverride?: string | null
  userOverride?: string | null
}, locale: LangCode = 'zh-CN'): string {
  const t = characterUiTranslator(locale), parts = [t('generation_createBase')]
  const hint = (input.hint ?? '').trim()
  if (hint) parts.push(t('generation_createHint', { hint }))
  return parts.join('\n')
}

export function buildCharacterGenerationRequestV1(input: {
  characters: readonly Character[]
  dimensions: ReadonlySet<CharacterDimensionKey>
  hint?: string
}, locale: LangCode = 'zh-CN') {
  const { characters, dimensions, hint } = input
  const counts: Record<CharacterRoleWeight, number> = { main: 0, secondary: 0, npc: 0, extra: 0 }
  for (const character of characters) counts[character.roleWeight]++
  const t = characterUiTranslator(locale), separator = locale === 'zh-CN' ? '、' : ', '
  const roster = t('generation_roster', Object.fromEntries(Object.entries(counts).map(([key, value]) => [key, String(value)])))
  const existing = characters.map(character => t('generation_rosterItem', { name: character.name, axes: characterAxesSummary(locale, character) })).join(separator)
  const labels = CHARACTER_DIMENSIONS.filter(dimension => dimensions.has(dimension.key)).map(dimension => characterDimensionLabel(locale, dimension.key)).join(separator)
  const scope = dimensions.size === 0 ? '' : t(dimensions.size < CHARACTER_DIMENSIONS.length ? 'generation_partialDimensions' : 'generation_allDimensions', { labels })
  return formatCharacterGenerationRequestV1({ hint: [hint, roster, scope, t('generation_existing', { characters: existing || t('generation_none') })].filter(Boolean).join('\n') }, locale)
}
