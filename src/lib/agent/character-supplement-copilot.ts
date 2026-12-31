import { withModelDispatchCheckV1 } from '../ai/model-dispatch-check'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { Table, Transaction } from 'dexie'
import { usePromptStore } from '../../stores/prompt'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../i18n/builtin-prompts'
import { useAIConfigStore } from '../../stores/ai-config'
import { chat, resolveRequestConfig, type AICallMeta, type ChatResult } from '../ai/client'
import { appendLanguageOutputConstraint } from '../ai/adapters/prompt-guards'
import { characterAuthoringTranslator, characterDimensionLabel, characterInputGuidance, prepareCharacterAuthoringLocale, assertCurrentCharacterInstructionLanguageV1, CharacterAuthoringErrorV1 } from '../../i18n/character-authoring'
import { parseCharacterInstructionLanguageV1, type CharacterInstructionLanguageV1 } from '../character/instruction-language'
import { CHARACTER_DIMENSIONS, type CharacterDimensionKey } from '../character/character-dimensions'
import { db } from '../db/schema'
import { captureWorkspaceContentRevisionV1, contentRevisionTableSpecsV1, verifyWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import {
  prepareGenerationNode,
  type GenerationGateIssue,
  type GenerationNode,
  type PreparedGenerationNode,
} from '../generation/generation-node'
import { adopt, adoptionTransactionTablesV1 } from '../registry/adopt'
import type { AdoptResult, AssembleContextResult } from '../registry/types'
import type { AIConfig, Character, ChatMessage, WorkspaceScope } from '../types'
import {
  assertWorkContentRevisionRowInTransactionV1,
  readOwnedRows,
  resolveReadScopeLike,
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
  buildAgentSkillInputGuidanceV1,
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
import { hashCanonicalValue } from './run/hash'
import {
  freezePromptExecutionOptionsV1, parsePromptExecutionOptionsV1, renderFrozenPromptExecutionV1,
  type PromptExecutionEvidenceV1, type PromptExecutionOptionsV1,
} from './prompt-execution'
import { CANON_RESOURCE_PROVIDER_V1 } from '../context-gateway/canon-provider'
import { parseStructuredOutputV1 } from './structured-output-pipeline'

const MAX_CANDIDATE_CHARS = 240_000
const MAX_FIELD_CHARS = 20_000
const DIMENSION_KEYS = CHARACTER_DIMENSIONS.map(dimension => dimension.key)
const DIMENSION_KEY_SET = new Set<CharacterDimensionKey>(DIMENSION_KEYS)
const DIMENSION_ORDER = new Map(DIMENSION_KEYS.map((key, index) => [key, index]))

export interface CharacterSupplementTaskInputV1 {
  characterId: number
  dimensions: CharacterDimensionKey[]
  useEvidence: boolean
  instructionLanguage?: CharacterInstructionLanguageV1
}

export interface CharacterSupplementCandidateV1 {
  version: 1
  patch: Partial<Record<CharacterDimensionKey, string>>
}

export interface CharacterSupplementSourceBindingV1 {
  key: string
  sourceHash: string
}

export interface CharacterSupplementCopilotSnapshotV1 {
  version: 1
  request: CharacterSupplementTaskInputV1
  sourceBindings: CharacterSupplementSourceBindingV1[]
  serialized: string
}

interface CharacterSupplementCopilotInputV1 {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  authorRequest: string
  inputGuidance: string
  assembled: AssembleContextResult
  snapshot: CharacterSupplementCopilotSnapshotV1
  characterName: string
  frozenPromptMessages?: ChatMessage[]
  config: AIConfig
  routingCategory: string
  generationOverrides?: { temperature?: number; maxTokens?: number }
  signal?: AbortSignal
  beforeModelDispatch?: () => Promise<void>
  authorizeModelDispatch?: (config: AIConfig) => Promise<void>
}

export interface PreparedCharacterSupplementCopilotV1 {
  node: GenerationNode<
    CharacterSupplementCopilotInputV1,
    CharacterSupplementCandidateV1,
    { characterId: number; fields: CharacterDimensionKey[] }
  >
  prepared: PreparedGenerationNode
  promptExecutionEvidence?: PromptExecutionEvidenceV1
  input: CharacterSupplementCopilotInputV1
  contextSources: string[]
  contextEvidence: AgentContextEvidence
  snapshot: CharacterSupplementCopilotSnapshotV1
  label: string
  modelIdentity: MasterCandidateModelIdentityV1
  contextGatewayExecution?: ContextGatewayExecutionV1
  runRaw: (messages: ChatMessage[], result?: ChatResult) => Promise<string>
}

interface CharacterSupplementCopilotDependenciesV1 {
  runAI?: (messages: ChatMessage[]) => Promise<string>
  readCurrentSourceBindings?: () => Promise<CharacterSupplementSourceBindingV1[]>
}

export class CharacterSupplementCopilotStaleError extends CharacterAuthoringErrorV1 {
  constructor() {
    super('errorStaleSupplement')
    this.name = 'CharacterSupplementCopilotStaleError'
  }
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw ((sfErrorP08) => new SfProjectCopyError("/source_4a747097b1adff315666fc8a", `${sfErrorP08} 必须是对象。`, {p0: sfErrorP08}))(sfCopyParameter(label))
  return value as Record<string, unknown>
}

function exactKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  required: readonly string[],
  label: string | SfProjectCopyFragment,
): void {
  const allowedSet = new Set(allowed)
  const missing = required.filter(key => !Object.prototype.hasOwnProperty.call(value, key))
  const unknown = Object.keys(value).filter(key => !allowedSet.has(key))
  if (missing.length) throw ((sfErrorP07, sfErrorP12) => new SfProjectCopyError("/source_ba5cfb04047cd4ace4fc8581", `${sfErrorP07} 缺少字段：${sfErrorP12}。`, {p0: sfErrorP07, p1: sfErrorP12}))(sfCopyParameter(label), `${(missing.join('、'))}`)
  if (unknown.length) throw ((sfErrorP06, sfErrorP1) => new SfProjectCopyError("/source_dc5eb3cf34875a2c5cf6a1a9", `${sfErrorP06} 包含不允许的字段：${sfErrorP1}。`, {p0: sfErrorP06, p1: sfErrorP1}))(sfCopyParameter(label), `${(unknown.join('、'))}`)
}

function positiveInteger(value: unknown, label: string | SfProjectCopyFragment): number {
  if (!Number.isInteger(value) || Number(value) < 1) throw ((sfErrorP05) => new SfProjectCopyError("/source_14ae2f3347e1f2f223c1c489", `${sfErrorP05} 必须是正整数。`, {p0: sfErrorP05}))(sfCopyParameter(label))
  return Number(value)
}

function requiredText(value: unknown, label: string | SfProjectCopyFragment, _max = MAX_FIELD_CHARS): string {
  if (typeof value !== 'string') throw ((sfErrorP04) => new SfProjectCopyError("/source_e7e8bfab087e745aea9a16c7", `${sfErrorP04} 必须是字符串。`, {p0: sfErrorP04}))(sfCopyParameter(label))
  const trimmed = value.trim()
  if (!trimmed) throw ((sfErrorP03) => new SfProjectCopyError("/source_53a50cc7d2d3288a1d813318", `${sfErrorP03} 不能为空。`, {p0: sfErrorP03}))(sfCopyParameter(label))
  return trimmed
}

export function parseCharacterSupplementTaskInputV1(value: unknown): CharacterSupplementTaskInputV1 {
  const source = record(value, new SfProjectCopyText("/source_6bf1820f99f92ae4b88b1b9d",'角色补全任务输入'))
  exactKeys(source, ['characterId', 'dimensions', 'useEvidence', 'instructionLanguage'], ['characterId', 'dimensions', 'useEvidence'], new SfProjectCopyText("/source_6bf1820f99f92ae4b88b1b9d",'角色补全任务输入'))
  if (!Array.isArray(source.dimensions) || source.dimensions.length < 1 || source.dimensions.length > DIMENSION_KEYS.length) {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_b1735bc18f3d2bd321c553b1", `角色补全任务 dimensions 必须是 1-${sfErrorP02} 项数组。`, {p0: sfErrorP02}))(`${(DIMENSION_KEYS.length)}`)
  }
  const dimensions = source.dimensions.map((value, index) => {
    if (typeof value !== 'string' || !DIMENSION_KEY_SET.has(value as CharacterDimensionKey)) {
      throw ((sfErrorP0) => new SfProjectCopyError("/source_cf34fff658ff38fb1c867b47", `角色补全任务 dimensions[${sfErrorP0}] 不是可补全字段。`, {p0: sfErrorP0}))(`${(index)}`)
    }
    return value as CharacterDimensionKey
  })
  if (new Set(dimensions).size !== dimensions.length) throw new SfProjectCopyError("/source_d45d24dbd5d84215515a0966", '角色补全任务 dimensions 不得重复。')
  if (typeof source.useEvidence !== 'boolean') throw new SfProjectCopyError("/source_75d56ec6ae5fff408008334c", '角色补全任务 useEvidence 必须是布尔值。')
  return {
    characterId: positiveInteger(source.characterId, new SfProjectCopyText("/source_6833512b66e76cde864bd19c",'角色补全任务 characterId')),
    dimensions: [...dimensions].sort((left, right) => DIMENSION_ORDER.get(left)! - DIMENSION_ORDER.get(right)!),
    useEvidence: source.useEvidence,
    ...(Object.prototype.hasOwnProperty.call(source, 'instructionLanguage')
      ? { instructionLanguage: parseCharacterInstructionLanguageV1(source.instructionLanguage) } : {}),
  }
}

export function parseCharacterSupplementCandidateDraftV1(
  raw: string,
  request: CharacterSupplementTaskInputV1,
): CharacterSupplementCandidateV1 {
  const parsedRequest = parseCharacterSupplementTaskInputV1(request)
  return parseStructuredOutputV1({
    raw,
    contract: {
      version: 1,
      schemaId: 'character-supplement-candidate.v1',
      target: `character:${parsedRequest.characterId}:dimensions:${parsedRequest.dimensions.join(',')}`,
      root: 'object',
      maxChars: MAX_CANDIDATE_CHARS,
      allowedRootFields: ['version', 'patch'],
      requiredRootFields: ['version', 'patch'],
      unknownRootFieldMessage: '角色补全候选包含不允许的字段。',
    },
    parse: value => {
      const root = record(value, new SfProjectCopyText("/source_592c811f60a819790a5b6e81",'角色补全候选'))
      exactKeys(root, ['version', 'patch'], ['version', 'patch'], new SfProjectCopyText("/source_592c811f60a819790a5b6e81",'角色补全候选'))
      if (root.version !== 1) throw new SfProjectCopyError("/source_2d03f7538059c59c7f33eb79", '角色补全候选版本不受支持。')
      const patchSource = record(root.patch, new SfProjectCopyText("/source_f99bc2cf3ffe1ae8fa2d526d",'角色补全候选 patch'))
      exactKeys(patchSource, parsedRequest.dimensions, parsedRequest.dimensions, new SfProjectCopyText("/source_f99bc2cf3ffe1ae8fa2d526d",'角色补全候选 patch'))
      const patch: Partial<Record<CharacterDimensionKey, string>> = {}
      for (const dimension of parsedRequest.dimensions) {
        patch[dimension] = requiredText(patchSource[dimension], ((sfDetailP0)=>new SfProjectCopyText("/source_2acb9d2bdb98cb3a10a75e4f",`角色补全候选 patch.${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(dimension)))
      }
      return { version: 1, patch }
    },
  })
}

export function serializeCharacterSupplementCandidateV1(
  candidate: CharacterSupplementCandidateV1,
  request: CharacterSupplementTaskInputV1,
): string {
  const parsed = parseCharacterSupplementCandidateDraftV1(JSON.stringify(candidate), request)
  return JSON.stringify(parsed, null, 2)
}

async function gatewayDecisionHash(input: {
  resourceKey: string
  contentRevision: number | string
  contentHash: string
  policyRevision: number
  policyHash: string
  sourceRefs: unknown
}): Promise<string> {
  return hashCanonicalValue({
    version: 1,
    resourceKey: input.resourceKey,
    contentRevision: input.contentRevision,
    contentHash: input.contentHash,
    policyRevision: input.policyRevision,
    policyHash: input.policyHash,
    sourceRefs: input.sourceRefs,
  })
}

async function gatewaySourceBindings(
  execution: ContextGatewayExecutionV1,
): Promise<CharacterSupplementSourceBindingV1[]> {
  const decisions = [
    ...execution.retrievalTrace.mandatory,
    ...execution.retrievalTrace.autoSelected,
    ...execution.retrievalTrace.agentReads,
  ]
  return Promise.all([...decisions]
    .sort((left, right) => left.resourceKey.localeCompare(right.resourceKey))
    .map(async decision => ({
      key: decision.resourceKey,
      sourceHash: await gatewayDecisionHash({
        resourceKey: decision.resourceKey,
        contentRevision: decision.revision,
        contentHash: decision.contentHash,
        policyRevision: decision.policyRevision ?? 0,
        policyHash: decision.policyHash ?? '',
        sourceRefs: decision.sourceRefs,
      }),
    })))
}

async function currentGatewaySourceBindings(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  expected: readonly CharacterSupplementSourceBindingV1[]
}): Promise<CharacterSupplementSourceBindingV1[]> {
  const wanted = new Set(input.expected.map(binding => binding.key))
  const found = new Map<string, CharacterSupplementSourceBindingV1>()
  let cursor: string | undefined
  do {
    const page = await CANON_RESOURCE_PROVIDER_V1.listMetadata({
      scope: {
        projectId: input.scope.projectId,
        worldId: input.scope.worldId,
        workId: input.scope.workId,
        worldGroupId: input.worldGroupId,
      },
      kinds: [...CANON_RESOURCE_PROVIDER_V1.kinds],
      limit: 100,
      cursor,
    })
    for (const descriptor of page.items) {
      if (!wanted.has(descriptor.resourceKey)) continue
      found.set(descriptor.resourceKey, {
        key: descriptor.resourceKey,
        sourceHash: await gatewayDecisionHash({
          resourceKey: descriptor.resourceKey,
          contentRevision: descriptor.contentRevision,
          contentHash: descriptor.contentHash,
          policyRevision: descriptor.policyRevision,
          policyHash: descriptor.policyHash,
          sourceRefs: descriptor.sourceRefs,
        }),
      })
    }
    cursor = page.nextCursor ?? undefined
  } while (cursor && found.size < wanted.size)
  return input.expected.map(binding => found.get(binding.key) ?? { key: binding.key, sourceHash: 'missing' })
}

function buildSnapshot(
  request: CharacterSupplementTaskInputV1,
  bindings: CharacterSupplementSourceBindingV1[],
): CharacterSupplementCopilotSnapshotV1 {
  const body = { version: 1 as const, request, sourceBindings: bindings }
  return { ...body, serialized: JSON.stringify(body) }
}

function parseSnapshot(value: CharacterSupplementCopilotSnapshotV1): CharacterSupplementCopilotSnapshotV1 {
  const source = record(value, new SfProjectCopyText("/source_523f2bfae27328329889b171",'角色补全快照'))
  exactKeys(source, ['version', 'request', 'sourceBindings', 'serialized'], ['version', 'request', 'sourceBindings', 'serialized'], new SfProjectCopyText("/source_523f2bfae27328329889b171",'角色补全快照'))
  if (source.version !== 1 || typeof source.serialized !== 'string') throw new SfProjectCopyError("/source_5bb3182544ecbd303dfd85ca", '角色补全快照版本或序列化证据无效。')
  const request = parseCharacterSupplementTaskInputV1(source.request)
  if (!Array.isArray(source.sourceBindings)) throw new SfProjectCopyError("/source_9a7991117a453713602cbe1f", '角色补全快照 sourceBindings 必须是数组。')
  const bindings = source.sourceBindings.map((item, index) => {
    const binding = record(item, ((sfDetailP02)=>new SfProjectCopyText("/source_4a9c53fcc07524c743d5e180",`角色补全快照 sourceBindings[${sfDetailP02}]`,{p0:sfDetailP02}))(sfCopyParameter(index)))
    exactKeys(binding, ['key', 'sourceHash'], ['key', 'sourceHash'], ((sfDetailP03)=>new SfProjectCopyText("/source_4a9c53fcc07524c743d5e180",`角色补全快照 sourceBindings[${sfDetailP03}]`,{p0:sfDetailP03}))(sfCopyParameter(index)))
    const key = requiredText(binding.key, ((sfDetailP04)=>new SfProjectCopyText("/source_9f3eeb1e9074cf5f121c4c91",`角色补全快照 sourceBindings[${sfDetailP04}].key`,{p0:sfDetailP04}))(sfCopyParameter(index)), 120)
    const sourceHash = requiredText(binding.sourceHash, ((sfDetailP05)=>new SfProjectCopyText("/source_a954e2e60499b5ea13ea64bd",`角色补全快照 sourceBindings[${sfDetailP05}].sourceHash`,{p0:sfDetailP05}))(sfCopyParameter(index)), 64)
    if (!/^[a-f0-9]{64}$/.test(sourceHash)) throw new SfProjectCopyError("/source_b39aa47ce5b0fb3d31cd4d71", '角色补全快照来源哈希无效。')
    return { key, sourceHash }
  })
  if (new Set(bindings.map(binding => binding.key)).size !== bindings.length) {
    throw new SfProjectCopyError("/source_4e3cdf31dfc8baf08c14bb6e", '角色补全快照来源不得重复。')
  }
  const parsed = buildSnapshot(request, bindings)
  if (parsed.serialized !== source.serialized) throw new SfProjectCopyError("/source_d5a83c572269e4d18ac6ec67", '角色补全快照序列化证据不匹配。')
  return parsed
}

async function readTargetCharacter(
  projectId: number,
  scope: WorkspaceScope | undefined,
  worldGroupId: number | null,
  characterId: number,
  transaction?: Transaction,
): Promise<Character> {
  const readScope = scope ?? await resolveReadScopeLike(projectId)
  const character = transaction ? await transaction.table<Character, number>(db.characters.name).get(characterId)
    : (await readOwnedRows<Character>(readScope, 'characters', { owner: 'world' })).find(row => row.id === characterId)
  if (!character || transaction && !await assertWorkContentRevisionRowInTransactionV1(transaction, readScope, 'characters', character, { owner: 'world' })) {
    throw new SfProjectCopyError("/source_89279b688acdf508766c541b", '目标角色不存在或不属于当前世界。')
  }
  if (
    worldGroupId != null
    && !character.isCrossWorld
    && (character.homeWorldGroupId ?? null) !== worldGroupId
  ) throw new SfProjectCopyError("/source_a43b1f793e3ce952ac8b2543", '目标角色不属于本次执行世界。')
  return character
}

export function readCharacterSupplementTargetV1(scope: WorkspaceScope, worldGroupId: number | null, characterId: number) {
  return readTargetCharacter(scope.projectId, scope, worldGroupId, characterId)
}

function supplementContract(input: CharacterSupplementCopilotInputV1) {
  const { request } = input.snapshot
  const locale = request.instructionLanguage?.locale ?? 'zh-CN'
  const t = characterAuthoringTranslator(locale)
  const fields = request.dimensions.map(key => t('generation_fieldItem', { key, label: characterDimensionLabel(locale, key) })).join('\n')
  const patch = Object.fromEntries(request.dimensions.map(key => [key, t('generation_fieldExample')]))
  const packet = input.assembled.text || t('generation_noContext')
  return {
    locale, fields, packet,
    hardSystem: [t('generation_supplementIntro'), t('generation_supplementScope'), t('generation_supplementGrounding'),
      t(request.useEvidence ? 'generation_evidenceOn' : 'generation_evidenceOff'), t('generation_fieldString'), t('generation_json')].join('\n'),
    target: t('generation_targetCharacter', { name: input.characterName }),
    fieldList: t('generation_fields', { fields }),
    context: t('generation_context', { context: packet }),
    output: t('generation_output', { example: JSON.stringify({ version: 1, patch }, null, 2) }),
  }
}

function buildMessages(input: CharacterSupplementCopilotInputV1): ChatMessage[] {
  if (input.frozenPromptMessages) return structuredClone(input.frozenPromptMessages)
  // Historical requests without a template keep the original renderer.
  const { locale, hardSystem, target, fieldList, context, output } = supplementContract(input)
  const author = characterAuthoringTranslator(locale)('generation_author', { request: input.authorRequest })
  return appendLanguageOutputConstraint([
    { role: 'system', content: hardSystem },
    { role: 'user', content: [input.inputGuidance, author, target, fieldList, context, output].join('\n\n') },
  ], locale, !input.snapshot.request.instructionLanguage)
}

function candidateIssues(
  candidate: CharacterSupplementCandidateV1,
  request: CharacterSupplementTaskInputV1,
): GenerationGateIssue[] {
  try {
    parseCharacterSupplementCandidateDraftV1(JSON.stringify(candidate), request)
    return []
  } catch (error) {
    return [{
      code: 'character-supplement-contract',
      message: error instanceof Error ? error.message : String(error),
    }]
  }
}

interface CharacterSupplementCandidateAdoptionV1 {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  snapshot: CharacterSupplementCopilotSnapshotV1
  draft: string
  readCurrentSourceBindings?: () => Promise<CharacterSupplementSourceBindingV1[]>
  authority?: { tables: readonly Table[]; assertCurrent: (transaction: Transaction) => Promise<void>;
    record: (result: { character: Character; fields: CharacterDimensionKey[]; adopted: AdoptResult }, transaction: Transaction) => Promise<void> }
}

async function applyCandidate(input: CharacterSupplementCandidateAdoptionV1): Promise<{ characterId: number; fields: CharacterDimensionKey[] }> {
  const snapshot = parseSnapshot(input.snapshot)
  const candidate = parseCharacterSupplementCandidateDraftV1(input.draft, snapshot.request)
  const scope = input.scope ?? await resolveReadScopeLike(input.projectId)
  const { authority, worldGroupId } = input
  const revision = authority ? await captureWorkspaceContentRevisionV1({ scope, worldGroupId }) : undefined
  const currentBindings = input.readCurrentSourceBindings
    ? await input.readCurrentSourceBindings()
    : await currentGatewaySourceBindings({ scope, worldGroupId, expected: snapshot.sourceBindings })
  if (JSON.stringify(currentBindings) !== JSON.stringify(snapshot.sourceBindings)) {
    throw new CharacterSupplementCopilotStaleError()
  }
  const { characterId, dimensions: fields } = snapshot.request
  const write = async (transaction?: Transaction) => {
    const adopted = await adopt({ projectId: scope.projectId, scope, worldGroupId,
      target: 'characters', recordId: characterId, mode: 'merge-diffs', data: candidate.patch },
    transaction && { transaction, bindCharacterSupplementTransaction: true })
    if (adopted.unknown.length || adopted.typeErrors.length || adopted.fkErrors.length) {
      throw new SfProjectCopyError("/source_3d277c9fd48d882b4d18aa7e", '角色补全候选未能通过统一写回层。')
    }
    const character = await readTargetCharacter(scope.projectId, scope, worldGroupId, characterId, transaction)
    if (!fields.every(key => character[key] === candidate.patch[key])) throw new SfProjectCopyError("/source_c940879a0b6931e1addda07d", '角色补全写回后的正式数据与候选不一致。')
    return { character, fields, adopted }
  }
  if (authority && revision) {
    const tables = scopeTransactionTables(...contentRevisionTableSpecsV1().map(spec => spec.table),
      ...adoptionTransactionTablesV1('characters', candidate.patch), ...authority.tables)
    await db.transaction('rw', tables, async transaction => {
      await authority.assertCurrent(transaction)
      if (!(await verifyWorkspaceContentRevisionV1(revision, { scope, worldGroupId, transaction })).fresh) {
        throw new CharacterSupplementCopilotStaleError()
      }
      const result = await write(transaction)
      await authority.record(result, transaction)
    })
  } else await write()
  return { characterId, fields }
}

export async function adoptRestoredCharacterSupplementCandidateV1(input: Omit<CharacterSupplementCandidateAdoptionV1, 'readCurrentSourceBindings'>) {
  return applyCandidate(input)
}

export async function characterSupplementCandidateMatchesBusinessStateV1(input: {
  scope: WorkspaceScope
  snapshot: CharacterSupplementCopilotSnapshotV1
  draft: string
}): Promise<boolean> {
  const snapshot = parseSnapshot(input.snapshot)
  const candidate = parseCharacterSupplementCandidateDraftV1(input.draft, snapshot.request)
  const character = (await readOwnedRows<Character>(input.scope, 'characters', { owner: 'world' }))
    .find(row => row.id === snapshot.request.characterId)
  return Boolean(character && snapshot.request.dimensions.every(key => character[key] === candidate.patch[key]))
}

export async function prepareCharacterSupplementCopilotV1(
  input: {
    projectId: number
    scope?: WorkspaceScope
    worldGroupId: number | null
    request: CharacterSupplementTaskInputV1
    promptExecution?: PromptExecutionOptionsV1
    useActiveTemplate?: boolean
    authorRequest: string
    skillId?: AgentSkillId
    routingCategory?: string
    contextProfile?: AgentContextProfile
    configOverride?: AIConfig
    generationOverrides?: { temperature?: number; maxTokens?: number }
    contextCompressionRuntime?: AgentContextCompressionRuntimeV1
    signal?: AbortSignal
    beforeModelDispatch?: () => Promise<void>
    authorizeModelDispatch?: (config: AIConfig) => Promise<void>
  },
  dependencies: CharacterSupplementCopilotDependenciesV1 = {},
): Promise<PreparedCharacterSupplementCopilotV1> {
  input = { ...input, scope: input.scope && { ...input.scope }, generationOverrides: input.generationOverrides && { ...input.generationOverrides } }
  let prompt = input.promptExecution ? parsePromptExecutionOptionsV1(input.promptExecution, 'character.dimension') : undefined
  const request = parseCharacterSupplementTaskInputV1(input.request)
  const authorRequest = requiredText(input.authorRequest, new SfProjectCopyText("/source_da776dd500f35f33e83d1c94",'角色补全作者目标'), 1_000)
  const skill = resolveAgentSkillV1('character', input.skillId ?? 'character.supplement')
  const locale = request.instructionLanguage?.locale ?? 'zh-CN', t = characterAuthoringTranslator(locale)
  if (!prompt && input.useActiveTemplate && request.instructionLanguage) {
    const source = structuredClone(usePromptStore.getState().getActive('character.dimension', 'zh-CN'))
    await prepareBuiltinPromptLocale(locale)
    prompt = await freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey: 'character.dimension' },
      template: resolveBuiltinPrompt(source, locale), instructionLocale: locale })
  }
  if (request.instructionLanguage) { await prepareCharacterAuthoringLocale(locale); await assertCurrentCharacterInstructionLanguageV1(request.instructionLanguage) }
  if (skill.executionMode !== 'supplement') {
    throw new SfProjectCopyError("/source_27f3a860aa2919b08234ae1c", '角色补全 Copilot 只接受 character.supplement Skill。')
  }
  const project = await db.projects.get(input.projectId)
  if (!project) throw new SfProjectCopyError("/source_0f5ac0f0ed2a30154840433e", '项目不存在。')
  if (project.enableMultiWorld && input.worldGroupId == null) {
    throw new SfProjectCopyError("/source_c9267709f0effefd035b8c4f", '多世界项目必须先确定目标角色所属世界。')
  }
  const readScope = input.scope ?? await resolveReadScopeLike(input.projectId)
  const scope = readScope
  const character = await readTargetCharacter(input.projectId, scope, input.worldGroupId, request.characterId)
  const routingCategory = input.routingCategory ?? 'agent.character.supplement'
  const config = input.configOverride ?? resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: routingCategory },
  ).config
  const contextProfile = input.contextProfile ?? 'balanced'
  const contextPolicy = resolveAgentContextPolicy(skill.contextTaskKind, contextProfile)
  const writeTarget = `characters.${request.dimensions[0]}`
  const gatewayRequired = isContextGatewayRequiredForWriteTargetV1(skill, writeTarget)
  if (gatewayRequired && !scope) {
    throw new SfProjectCopyError("/source_d28ebbaf4e862786c1a888a5", '角色补全 Gateway required 入口需要完整的当前 WorkspaceScope。')
  }
  if (!character.ragDocumentId) {
    throw new SfProjectCopyError("/source_335db91242a8aa49f2c13d38", '目标角色缺少有效的 portable resource UID，拒绝继续执行。')
  }
  const targetResourceKey = `character:${character.ragDocumentId}`
  const contextGatewayExecution = gatewayRequired
    ? await executeContextGatewayV1({
    modelConfig: config,
        skill,
        scope: scope!,
        locale,
        worldGroupId: project.enableMultiWorld ? input.worldGroupId : null,
        budgetTokens: Math.min(contextPolicy.maxInputTokens, skill.contextGateway!.maxRetrievedTokens),
        query: [
          t('generation_supplementQuery', { name: character.name, fields: request.dimensions.join(locale === 'zh-CN' ? '、' : ', ') }),
          t('generation_queryRelated'), t(request.useEvidence ? 'generation_queryEvidenceOn' : 'generation_queryEvidenceOff'), authorRequest,
        ].join('\n'),
        mandatoryResourceKeys: [targetResourceKey],
        mandatoryFullResourceKeys: [targetResourceKey],
        targetResourceKeys: [targetResourceKey],
        entityKeys: [targetResourceKey],
        ...(request.useEvidence ? {} : {
          excludedResourceKinds: ['chapter', 'fact', 'foreshadow'] as const,
        }),
        additionalReadsEnabled: false,
        signal: input.signal,
      })
    : undefined
  if (!contextGatewayExecution) {
    throw new SfProjectCopyError("/source_bc13588855e9ec3781be648a", '角色补全正式入口缺少 required Context Gateway。')
  }
  const assembled = assembleContextGatewayPacketV1(
    contextGatewayExecution,
    contextPolicy.maxInputTokens,
  )
  const inputState = projectContextGatewayInputStateV1(skill, contextGatewayExecution, assembled)
  if (inputState.state === 'empty') {
    throw inputState.handling === 'require-author-input'
      ? inputState.missingSourceKeys.includes('targetCharacter')
        ? new SfProjectCopyError('/source_89279b688acdf508766c541b', '目标角色不存在或不属于当前世界。')
        : new SfProjectCopyError('/source_64205395e401959009d4c8b8', '角色补全缺少作者输入。')
      : new SfProjectCopyError('/source_5617dba88614132cf5102101', '角色补全上下文不可用。')
  }
  const bindings = await gatewaySourceBindings(contextGatewayExecution)
  const snapshot = buildSnapshot(request, bindings)
  const contextEvidence = attachAgentContextInputStateV1(
    evidenceFromContextResult(contextProfile, assembled),
    inputState,
  )
  contextEvidence.inputStateSourceKeys = contextGatewayInputStateSourceKeysV1(skill, contextGatewayExecution)
  const nodeInput: CharacterSupplementCopilotInputV1 = {
    projectId: input.projectId,
    scope,
    worldGroupId: project.enableMultiWorld ? input.worldGroupId : null,
    authorRequest,
    inputGuidance: locale === 'zh-CN' ? buildAgentSkillInputGuidanceV1(skill, inputState) : characterInputGuidance(locale, skill, inputState),
    assembled,
    snapshot,
    characterName: character.name,
    config,
    routingCategory,
    generationOverrides: input.generationOverrides,
    signal: input.signal,
    beforeModelDispatch: request.instructionLanguage ? async () => {
      await assertCurrentCharacterInstructionLanguageV1(request.instructionLanguage!)
      await input.beforeModelDispatch?.()
    } : input.beforeModelDispatch,
    authorizeModelDispatch: input.authorizeModelDispatch,
  }
  let promptExecutionEvidence: PromptExecutionEvidenceV1 | undefined
  if (prompt) {
    if (!request.instructionLanguage || (prompt.instructionLocale ?? 'zh-CN') !== locale) throw new CharacterAuthoringErrorV1('errorInstructionChanged')
    const { fields, packet, hardSystem, target, fieldList, context, output } = supplementContract(nodeInput)
    // The gateway supplies a single ragSelection packet including the target.
    // Older custom templates may bind either name. The stock template uses it once.
    const rendered = await renderFrozenPromptExecutionV1({
      options: prompt, locale,
      context: { characterName: character.name, dimension: fields, characterInfo: packet, worldContext: packet },
      hardSystem, authorInstruction: authorRequest,
      additionalUserMessages: [nodeInput.inputGuidance, target, fieldList, output],
    })
    // An author template may omit context. Mandatory evidence must still reach the model.
    if (!rendered.messages.some(message => message.content.includes(packet))) {
      rendered.messages.splice(-1, 0, { role: 'user', content: context })
    }
    nodeInput.frozenPromptMessages = appendLanguageOutputConstraint(rendered.messages, locale)
    nodeInput.generationOverrides = { ...rendered.generationOverrides, ...input.generationOverrides }
    promptExecutionEvidence = {
      ...rendered.evidence, renderedPromptHash: await hashCanonicalValue(nodeInput.frozenPromptMessages),
      effectiveTemperature: nodeInput.generationOverrides.temperature ?? config.temperature ?? null,
      effectiveMaxTokens: nodeInput.generationOverrides.maxTokens ?? null,
    }
  }
  const runRaw: PreparedCharacterSupplementCopilotV1['runRaw'] = dependencies.runAI
    ?? ((messages, result) => runCharacterSupplementModelV1(nodeInput, messages, result))
  const node = createCharacterSupplementCopilotNodeV1(nodeInput, { ...dependencies, runAI: runRaw })
  return {
    node,
    prepared: prepareGenerationNode(node, nodeInput),
    ...(promptExecutionEvidence ? { promptExecutionEvidence } : {}),
    input: nodeInput,
    contextSources: contextEvidence.included,
    contextEvidence,
    snapshot,
    label: t('generation_supplementLabel', { name: character.name, count: request.dimensions.length }),
    modelIdentity: { provider: config.provider, model: config.model },
    contextGatewayExecution,
    runRaw,
  }
}

export function characterSupplementModelRouteV1(input: Pick<CharacterSupplementCopilotInputV1,
  'routingCategory' | 'projectId' | 'generationOverrides'>): AICallMeta {
  return {
    category: input.routingCategory,
    projectId: input.projectId,
    // B20a: only an explicit author limit caps the wire output; without one,
    // dispatch follows the bound connection's evidenced capacity (the old
    // fixed 8k application quota is gone).
    configOverrides: {
      ...(input.generationOverrides?.maxTokens != null
        ? { maxTokens: input.generationOverrides.maxTokens }
        : {}),
      temperature: input.generationOverrides?.temperature ?? 0.35,
    },
    contextOverflowPolicy: 'reject',
  }
}

function runCharacterSupplementModelV1(input: CharacterSupplementCopilotInputV1, messages: ChatMessage[], result?: ChatResult) {
  const route = characterSupplementModelRouteV1(input)
  const meta = { ...route, category: route.category }
  const authorize = input.authorizeModelDispatch
  const receipt = withModelDispatchCheckV1(result, input.beforeModelDispatch)
  const resolution = authorize ? resolveRequestConfig(input.config, route) : undefined
  if (authorize && resolution) {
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

export function createCharacterSupplementCopilotNodeV1(
  input: CharacterSupplementCopilotInputV1,
  dependencies: CharacterSupplementCopilotDependenciesV1 = {},
): PreparedCharacterSupplementCopilotV1['node'] {
  const runAI = dependencies.runAI ?? (messages => runCharacterSupplementModelV1(input, messages))
  return {
    id: `agent.character.supplement:${input.projectId}:${input.snapshot.request.characterId}`,
    kind: 'character.supplement',
    editableInput: true,
    assembleInput: buildMessages,
    run: async messages => {
      if (input.snapshot.request.instructionLanguage) await assertCurrentCharacterInstructionLanguageV1(input.snapshot.request.instructionLanguage)
      return parseCharacterSupplementCandidateDraftV1(await runAI(messages), input.snapshot.request)
    },
    gate: output => {
      const issues = candidateIssues(output, input.snapshot.request)
      return { status: issues.length ? 'blocked' : 'pass', issues }
    },
    adopt: output => applyCandidate({
      projectId: input.projectId,
      scope: input.scope,
      worldGroupId: input.worldGroupId,
      snapshot: input.snapshot,
      draft: serializeCharacterSupplementCandidateV1(output, input.snapshot.request),
      readCurrentSourceBindings: dependencies.readCurrentSourceBindings,
    }),
  }
}
