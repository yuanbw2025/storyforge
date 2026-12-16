import { ProjectCopyError as SfProjectCopyError2 } from "../../i18n/project-copy-value"
import { withModelDispatchCheckV1 } from '../ai/model-dispatch-check'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { useAIConfigStore } from '../../stores/ai-config'
import type { Transaction } from 'dexie'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { appendLanguageOutputConstraint } from '../ai/adapters/prompt-guards'
import { characterAuthoringTranslator, characterInputGuidance, prepareCharacterAuthoringLocale, assertCurrentCharacterInstructionLanguageV1, CharacterAuthoringErrorV1 } from '../../i18n/character-authoring'
import { parseCharacterInstructionLanguageV1, type CharacterInstructionLanguageV1 } from '../character/instruction-language'
import {
  prepareGenerationNode,
  type GenerationNode,
  type PreparedGenerationNode,
} from '../generation/generation-node'
import { adopt } from '../registry/adopt'
import { db } from '../db/schema'
import type { AssembleContextResult } from '../registry/types'
import type {
  AIConfig,
  Character,
  CharacterNarrativeStatus,
  ChatMessage,
  Chapter,
  StoryArc,
  WorkspaceScope,
} from '../types'
import { readOwnedRows, resolveReadScopeLike, scopeTransactionTables } from '../workspace/scope'
import { executeContextGatewayV1, type ContextGatewayExecutionV1 } from '../context-gateway/execution'
import { isContextGatewayRequiredForWriteTargetV1 } from '../context-gateway/skill-policy'
import {
  assembleContextGatewayPacketV1,
  contextGatewayInputStateSourceKeysV1,
  projectContextGatewayInputStateV1,
} from './context-gateway-input'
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
  resolveAgentSkillV1,
  type AgentSkillId,
} from './skill-registry'
import { parseStructuredOutputV1 } from './structured-output-pipeline'

export const CHARACTER_NARRATIVE_STATUSES = [
  'planned', 'active', 'inactive', 'retired', 'deceased',
] as const satisfies readonly CharacterNarrativeStatus[]

export interface CharacterLifecycleTaskInputV1 {
  characterId: number
  targetStatus: CharacterNarrativeStatus
  evidenceChapterId: number | null
  evidenceStoryArcId: number | null
  instructionLanguage?: CharacterInstructionLanguageV1
}

export interface CharacterLifecycleCandidateV1 {
  version: 1
  characterId: number
  fromStatus: CharacterNarrativeStatus
  targetStatus: CharacterNarrativeStatus
  reason: string
  ending: string
  activeChapterRange: string
}

interface CharacterLifecycleEvidenceSnapshotV1 {
  table: 'chapters' | 'storyArcs'
  id: number
  ragDocumentId: string
  updatedAt: number
}

export interface CharacterLifecycleSnapshotV1 {
  version: 1
  request: CharacterLifecycleTaskInputV1
  character: {
    id: number
    ragDocumentId: string
    updatedAt: number
    homeWorldGroupId: number | null
    isCrossWorld: boolean
    narrativeStatus: CharacterNarrativeStatus
    exitChapterId: number | null
    ending: string
    activeChapterRange: string
  }
  evidence: CharacterLifecycleEvidenceSnapshotV1[]
  serialized: string
}

interface CharacterLifecycleNodeInputV1 {
  projectId: number
  scope: WorkspaceScope
  worldGroupId: number | null
  authorRequest: string
  inputGuidance: string
  assembled: AssembleContextResult
  snapshot: CharacterLifecycleSnapshotV1
  characterName: string
  config: AIConfig
  routingCategory: string
  signal?: AbortSignal
}

export interface PreparedCharacterLifecycleCopilotV1 {
  node: GenerationNode<CharacterLifecycleNodeInputV1, CharacterLifecycleCandidateV1, { characterId: number; status: CharacterNarrativeStatus }>
  prepared: PreparedGenerationNode
  input: CharacterLifecycleNodeInputV1
  snapshot: CharacterLifecycleSnapshotV1
  contextSources: string[]
  contextEvidence: AgentContextEvidence
  label: string
  modelIdentity: MasterCandidateModelIdentityV1
  contextGatewayExecution: ContextGatewayExecutionV1
}

interface CharacterLifecycleDependenciesV1 {
  runAI?: (messages: ChatMessage[]) => Promise<string>
  readCurrentSnapshot?: () => Promise<CharacterLifecycleSnapshotV1>
  observeModel?: (run: (messages: ChatMessage[], result: ChatResult) => Promise<string>, messages: ChatMessage[]) => Promise<string>
}

export interface CharacterLifecycleModelAuthorityV1 {
  config: AIConfig
  assertMayDispatch: () => Promise<void>
}

export function characterLifecycleAdoptionTablesV1() {
  return scopeTransactionTables(db.characters, db.chapters, db.storyArcs, db.temporalFacts)
}

export class CharacterLifecycleStaleError extends CharacterAuthoringErrorV1 {
  constructor() {
    super('errorStaleLifecycle')
    this.name = 'CharacterLifecycleStaleError'
  }
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw ((sfErrorP07) => new SfProjectCopyError("/source_4a747097b1adff315666fc8a", `${sfErrorP07} 必须是对象。`, {p0: sfErrorP07}))(sfCopyParameter(label))
  return value as Record<string, unknown>
}

function positiveId(value: unknown, label: string | SfProjectCopyFragment): number {
  if (!Number.isInteger(value) || Number(value) < 1) throw ((sfErrorP06) => new SfProjectCopyError("/source_14ae2f3347e1f2f223c1c489", `${sfErrorP06} 必须是正整数。`, {p0: sfErrorP06}))(sfCopyParameter(label))
  return Number(value)
}

function nullableId(value: unknown, label: string | SfProjectCopyFragment): number | null {
  return value == null ? null : positiveId(value, label)
}

function status(value: unknown, label: string | SfProjectCopyFragment): CharacterNarrativeStatus {
  if (!CHARACTER_NARRATIVE_STATUSES.includes(value as CharacterNarrativeStatus)) {
    throw ((sfErrorP05) => new SfProjectCopyError("/source_f682bd232201b971e1250cd1", `${sfErrorP05} 不是支持的角色状态。`, {p0: sfErrorP05}))(sfCopyParameter(label))
  }
  return value as CharacterNarrativeStatus
}

function text(value: unknown, label: string | SfProjectCopyFragment, options: { required?: boolean; max?: number } = {}): string {
  if (typeof value !== 'string') throw ((sfErrorP04) => new SfProjectCopyError("/source_e7e8bfab087e745aea9a16c7", `${sfErrorP04} 必须是字符串。`, {p0: sfErrorP04}))(sfCopyParameter(label))
  const result = value.trim()
  if (options.required && !result) throw ((sfErrorP03) => new SfProjectCopyError("/source_53a50cc7d2d3288a1d813318", `${sfErrorP03} 不能为空。`, {p0: sfErrorP03}))(sfCopyParameter(label))
  return result
}

function exactKeys(value: Record<string, unknown>, allowed: readonly string[], label: string | SfProjectCopyFragment, required: readonly string[] = allowed): void {
  const allowedSet = new Set(allowed)
  const missing = required.filter(key => !Object.prototype.hasOwnProperty.call(value, key))
  const unknown = Object.keys(value).filter(key => !allowedSet.has(key))
  if (missing.length) throw ((sfErrorP02, sfErrorP12) => new SfProjectCopyError("/source_ba5cfb04047cd4ace4fc8581", `${sfErrorP02} 缺少字段：${sfErrorP12}。`, {p0: sfErrorP02, p1: sfErrorP12}))(sfCopyParameter(label), `${(missing.join('、'))}`)
  if (unknown.length) throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_dc5eb3cf34875a2c5cf6a1a9", `${sfErrorP0} 包含不允许的字段：${sfErrorP1}。`, {p0: sfErrorP0, p1: sfErrorP1}))(sfCopyParameter(label), `${(unknown.join('、'))}`)
}

export function parseCharacterLifecycleTaskInputV1(value: unknown): CharacterLifecycleTaskInputV1 {
  const source = record(value, new SfProjectCopyText("/source_9f4076701623e41111858a14",'角色生命周期任务'))
  const keys = ['characterId', 'targetStatus', 'evidenceChapterId', 'evidenceStoryArcId'] as const
  exactKeys(source, [...keys, 'instructionLanguage'], new SfProjectCopyText("/source_9f4076701623e41111858a14",'角色生命周期任务'), keys)
  const result = {
    characterId: positiveId(source.characterId, 'characterId'),
    targetStatus: status(source.targetStatus, 'targetStatus'),
    evidenceChapterId: nullableId(source.evidenceChapterId, 'evidenceChapterId'),
    evidenceStoryArcId: nullableId(source.evidenceStoryArcId, 'evidenceStoryArcId'),
    ...(Object.prototype.hasOwnProperty.call(source, 'instructionLanguage')
      ? { instructionLanguage: parseCharacterInstructionLanguageV1(source.instructionLanguage) } : {}),
  }
  if (result.evidenceChapterId == null && result.evidenceStoryArcId == null) {
    throw new SfProjectCopyError("/source_e7dae78ef16fdc835386f70c", '角色状态变化必须绑定触发章节或故事线证据。')
  }
  return result
}

export function parseCharacterLifecycleCandidateV1(
  raw: string,
  snapshot: CharacterLifecycleSnapshotV1,
): CharacterLifecycleCandidateV1 {
  return parseStructuredOutputV1({
    raw,
    contract: {
      version: 1,
      schemaId: 'character-lifecycle-candidate.v1',
      target: `characters.${snapshot.character.id}.narrativeStatus`,
      root: 'object',
      maxChars: 40_000,
      allowedRootFields: ['version', 'characterId', 'fromStatus', 'targetStatus', 'reason', 'ending', 'activeChapterRange'],
      requiredRootFields: ['version', 'characterId', 'fromStatus', 'targetStatus', 'reason', 'ending', 'activeChapterRange'],
      unknownRootFieldMessage: '角色生命周期候选包含越权字段。',
    },
    parse: value => {
      const source = record(value, new SfProjectCopyText("/source_fec81e89142b2162cc28055b",'角色生命周期候选'))
      exactKeys(source, ['version', 'characterId', 'fromStatus', 'targetStatus', 'reason', 'ending', 'activeChapterRange'], new SfProjectCopyText("/source_fec81e89142b2162cc28055b",'角色生命周期候选'))
      if (source.version !== 1) throw new SfProjectCopyError("/source_86bd06d08c0cd5ac6024205e", '角色生命周期候选版本无效。')
      const candidate: CharacterLifecycleCandidateV1 = {
        version: 1,
        characterId: positiveId(source.characterId, 'characterId'),
        fromStatus: status(source.fromStatus, 'fromStatus'),
        targetStatus: status(source.targetStatus, 'targetStatus'),
        reason: text(source.reason, 'reason', { required: true, max: 8_000 }),
        ending: text(source.ending, 'ending', { max: 12_000 }),
        activeChapterRange: text(source.activeChapterRange, 'activeChapterRange', { max: 2_000 }),
      }
      if (candidate.characterId !== snapshot.character.id
        || candidate.fromStatus !== snapshot.character.narrativeStatus
        || candidate.targetStatus !== snapshot.request.targetStatus) {
        throw new SfProjectCopyError("/source_202dcfb09bc8f606316f60e8", '角色生命周期候选改变了冻结目标、原状态或目标状态。')
      }
      return candidate
    },
  })
}

export function serializeCharacterLifecycleCandidateV1(
  candidate: CharacterLifecycleCandidateV1,
  snapshot: CharacterLifecycleSnapshotV1,
): string {
  return JSON.stringify(parseCharacterLifecycleCandidateV1(JSON.stringify(candidate), snapshot), null, 2)
}

function snapshotBody(input: Omit<CharacterLifecycleSnapshotV1, 'serialized'>) {
  return input
}

function makeSnapshot(input: Omit<CharacterLifecycleSnapshotV1, 'serialized'>): CharacterLifecycleSnapshotV1 {
  const body = snapshotBody(input)
  return { ...body, serialized: JSON.stringify(body) }
}

async function readSnapshot(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  request: CharacterLifecycleTaskInputV1
}): Promise<{ snapshot: CharacterLifecycleSnapshotV1; character: Character; mandatoryKeys: string[] }> {
  const characters = await readOwnedRows<Character>(input.scope, 'characters', { owner: 'world' })
  const character = characters.find(row => row.id === input.request.characterId)
  if (!character?.id || !character.ragDocumentId) throw new SfProjectCopyError("/source_4fc6469b5767596fd58e6b95", '目标角色不存在或缺少资料身份。')
  if (!character.isCrossWorld
    && (character.homeWorldGroupId ?? null) !== input.worldGroupId) {
    throw new SfProjectCopyError("/source_bce8afad3d4400c0070c15a9", '目标角色不属于当前世界，不能生成状态变化候选。')
  }
  const evidence: CharacterLifecycleEvidenceSnapshotV1[] = []
  const mandatoryKeys = [`character:${character.ragDocumentId}`]
  if (input.request.evidenceChapterId != null) {
    const chapter = (await readOwnedRows<Chapter>(input.scope, 'chapters', { owner: 'work' }))
      .find(row => row.id === input.request.evidenceChapterId)
    if (!chapter?.id || !chapter.ragDocumentId) throw new SfProjectCopyError("/source_d80b7de76aab18f7a7d19af6", '触发章节不存在或缺少资料身份。')
    evidence.push({ table: 'chapters', id: chapter.id, ragDocumentId: chapter.ragDocumentId, updatedAt: chapter.updatedAt })
    mandatoryKeys.push(`chapter:${chapter.ragDocumentId}`)
  }
  if (input.request.evidenceStoryArcId != null) {
    const arc = (await readOwnedRows<StoryArc & { ragDocumentId?: string }>(input.scope, 'storyArcs', { owner: 'work' }))
      .find(row => row.id === input.request.evidenceStoryArcId)
    if (!arc?.id || !arc.ragDocumentId) throw new SfProjectCopyError("/source_840a1ae2a5a19de103cb5a71", '触发故事线不存在或缺少资料身份。')
    evidence.push({ table: 'storyArcs', id: arc.id, ragDocumentId: arc.ragDocumentId, updatedAt: arc.updatedAt })
    mandatoryKeys.push(`story-arc:${arc.ragDocumentId}`)
  }
  return {
    character,
    mandatoryKeys,
    snapshot: makeSnapshot({
      version: 1,
      request: input.request,
      character: {
        id: character.id,
        ragDocumentId: character.ragDocumentId,
        updatedAt: character.updatedAt,
        homeWorldGroupId: character.homeWorldGroupId ?? null,
        isCrossWorld: Boolean(character.isCrossWorld),
        narrativeStatus: character.narrativeStatus ?? 'active',
        exitChapterId: character.exitChapterId ?? null,
        ending: character.ending ?? '',
        activeChapterRange: character.activeChapterRange ?? '',
      },
      evidence,
    }),
  }
}

export async function readCharacterLifecycleSnapshotV1(scope: WorkspaceScope, worldGroupId: number | null, input: CharacterLifecycleTaskInputV1) {
  const request = parseCharacterLifecycleTaskInputV1(input)
  const { snapshot, character } = await readSnapshot({ scope, worldGroupId, request })
  if (snapshot.character.narrativeStatus === request.targetStatus) throw new SfProjectCopyError2("/source_ce789c233a40c186fa80b5d8", '目标角色已经处于该状态，无需生成变化候选。')
  return { snapshot, character }
}

function messages(input: CharacterLifecycleNodeInputV1): ChatMessage[] {
  const locale = input.snapshot.request.instructionLanguage?.locale ?? 'zh-CN', t = characterAuthoringTranslator(locale)
  return appendLanguageOutputConstraint([{
    role: 'system',
    content: [t('generation_lifecycleIntro'), t('generation_lifecycleScope'), t('generation_lifecycleGrounding'), t('generation_lifecycleJson')].join('\n'),
  }, {
    role: 'user',
    content: [input.inputGuidance, t('generation_lifecycleGoal', { request: input.authorRequest }), t('generation_lifecycleCharacter', { name: input.characterName }),
      t('generation_lifecycleTransition', { from: input.snapshot.character.narrativeStatus, target: input.snapshot.request.targetStatus }),
      t('generation_context', { context: input.assembled.text }), t('generation_output', { example: JSON.stringify({
        version: 1, characterId: input.snapshot.character.id, fromStatus: input.snapshot.character.narrativeStatus, targetStatus: input.snapshot.request.targetStatus,
        reason: t('generation_reasonExample'), ending: t('generation_endingExample'), activeChapterRange: t('generation_rangeExample'),
      }, null, 2) })].join('\n\n'),
  }], locale, !input.snapshot.request.instructionLanguage)
}

async function adoptCandidate(input: {
  projectId: number
  scope: WorkspaceScope
  worldGroupId: number | null
  snapshot: CharacterLifecycleSnapshotV1
  candidate: CharacterLifecycleCandidateV1
  producerRunContractHash?: string | null
  producerCandidateHash?: string | null
  owner?: { transaction: Transaction }
}): Promise<{ characterId: number; status: CharacterNarrativeStatus }> {
  const current = (await readSnapshot({
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    request: input.snapshot.request,
  })).snapshot
  if (current.serialized !== input.snapshot.serialized) throw new CharacterLifecycleStaleError()
  const candidate = parseCharacterLifecycleCandidateV1(JSON.stringify(input.candidate), input.snapshot)
  const departing = candidate.targetStatus === 'retired' || candidate.targetStatus === 'deceased'
  const result = await adopt({
    projectId: input.projectId,
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    target: 'characters',
    recordId: candidate.characterId,
    mode: 'merge-diffs',
    data: {
      narrativeStatus: candidate.targetStatus,
      statusEvidenceChapterId: input.snapshot.request.evidenceChapterId,
      statusEvidenceStoryArcId: input.snapshot.request.evidenceStoryArcId,
      statusReason: candidate.reason,
      statusProducerContractHash: input.producerRunContractHash ?? null,
      statusProducerCandidateHash: input.producerCandidateHash ?? null,
      ...(candidate.activeChapterRange ? { activeChapterRange: candidate.activeChapterRange } : {}),
      ...(departing ? {
        exitChapterId: input.snapshot.request.evidenceChapterId,
        ...(candidate.ending ? { ending: candidate.ending } : {}),
      } : {}),
    },
  }, input.owner)
  if (result.unknown.length || result.typeErrors.length || result.fkErrors.length) {
    throw new SfProjectCopyError("/source_0b3f85fb86900f4c886f13ff", '角色状态候选未能通过统一写回层。')
  }
  return { characterId: candidate.characterId, status: candidate.targetStatus }
}

export async function adoptRestoredCharacterLifecycleCandidateV1(input: {
  projectId: number
  scope: WorkspaceScope
  worldGroupId: number | null
  snapshot: CharacterLifecycleSnapshotV1
  draft: string
  producerRunContractHash?: string | null
  producerCandidateHash?: string | null
  owner?: { transaction: Transaction }
}) {
  return adoptCandidate({
    ...input,
    candidate: parseCharacterLifecycleCandidateV1(input.draft, input.snapshot),
  })
}

export async function prepareCharacterLifecycleCopilotV1(
  input: {
    projectId: number
    scope?: WorkspaceScope
    worldGroupId: number | null
    request: CharacterLifecycleTaskInputV1
    authorRequest: string
    skillId?: AgentSkillId
    contextProfile?: AgentContextProfile
    configOverride?: AIConfig
    modelAuthority?: CharacterLifecycleModelAuthorityV1
    signal?: AbortSignal
  },
  dependencies: CharacterLifecycleDependenciesV1 = {},
): Promise<PreparedCharacterLifecycleCopilotV1> {
  input = { ...input, scope: input.scope && { ...input.scope } }
  const request = parseCharacterLifecycleTaskInputV1(input.request)
  const authorRequest = text(input.authorRequest, new SfForwardedCopy("/source_c8ca1b7f79c8b5b8bd5f5053",'作者目标'), { required: true, max: 1_000 })
  const locale = request.instructionLanguage?.locale ?? 'zh-CN', t = characterAuthoringTranslator(locale)
  if (request.instructionLanguage) { await prepareCharacterAuthoringLocale(locale); await assertCurrentCharacterInstructionLanguageV1(request.instructionLanguage) }
  await input.modelAuthority?.assertMayDispatch()
  const skill = resolveAgentSkillV1('character', input.skillId ?? 'character.lifecycle')
  if (skill.executionMode !== 'lifecycle') throw new SfProjectCopyError("/source_ef7e33048a3303dce99379ff", '角色状态 Copilot 只接受 character.lifecycle Skill。')
  const readScope = input.scope ?? await resolveReadScopeLike(input.projectId)
  const before = await readSnapshot({ scope: readScope, worldGroupId: input.worldGroupId, request })
  if (before.snapshot.character.narrativeStatus === request.targetStatus) {
    throw new SfProjectCopyError("/source_ce789c233a40c186fa80b5d8", '目标角色已经处于该状态，无需生成变化候选。')
  }
  const routingCategory = 'agent.character.lifecycle'
  const config = input.modelAuthority?.config ?? input.configOverride ?? resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: routingCategory },
  ).config
  const contextProfile = input.contextProfile ?? 'balanced'
  const contextPolicy = resolveAgentContextPolicy(skill.contextTaskKind, contextProfile)
  if (!isContextGatewayRequiredForWriteTargetV1(skill, 'characters.narrativeStatus')) {
    throw new SfProjectCopyError("/source_d4b552668b3b6b9ab422f6eb", '角色状态正式入口未启用 required Context Gateway。')
  }
  const execution = await executeContextGatewayV1({
    modelConfig: config,
    skill,
    scope: readScope,
    locale,
    worldGroupId: input.worldGroupId,
    query: t('generation_lifecycleQuery', { name: before.character.name, from: before.snapshot.character.narrativeStatus, target: request.targetStatus, request: authorRequest }),
    budgetTokens: Math.min(contextPolicy.maxInputTokens, skill.contextGateway!.maxRetrievedTokens),
    mandatoryResourceKeys: before.mandatoryKeys,
    mandatoryFullResourceKeys: [before.mandatoryKeys[0]!],
    targetResourceKeys: [before.mandatoryKeys[0]!],
    entityKeys: [before.mandatoryKeys[0]!],
    additionalReadsEnabled: false,
    signal: input.signal,
  })
  const assembled = assembleContextGatewayPacketV1(execution, contextPolicy.maxInputTokens)
  const after = await readSnapshot({ scope: readScope, worldGroupId: input.worldGroupId, request })
  if (before.snapshot.serialized !== after.snapshot.serialized) throw new CharacterLifecycleStaleError()
  const inputState = projectContextGatewayInputStateV1(skill, execution, assembled)
  const contextEvidence = attachAgentContextInputStateV1(
    evidenceFromContextResult(contextProfile, assembled),
    inputState,
  )
  contextEvidence.inputStateSourceKeys = contextGatewayInputStateSourceKeysV1(skill, execution)
  const nodeInput: CharacterLifecycleNodeInputV1 = {
    projectId: input.projectId,
    scope: readScope,
    worldGroupId: input.worldGroupId,
    authorRequest,
    inputGuidance: locale === 'zh-CN' ? buildAgentSkillInputGuidanceV1(skill, inputState) : characterInputGuidance(locale, skill, inputState),
    assembled,
    snapshot: after.snapshot,
    characterName: after.character.name,
    config,
    routingCategory,
    signal: input.signal,
  }
  const runModel = async (prompt: ChatMessage[], result: ChatResult = {}) => {
    const language = request.instructionLanguage
    if (language) await assertCurrentCharacterInstructionLanguageV1(language)
    const authorized = withModelDispatchCheckV1(result, input.modelAuthority?.assertMayDispatch)
    const receipt = withModelDispatchCheckV1(authorized, language ? () => assertCurrentCharacterInstructionLanguageV1(language) : undefined)
    return dependencies.runAI ? dependencies.runAI(prompt) : chat(prompt, config, {
      category: routingCategory,
      projectId: input.projectId,
      // The Skill's registered maxOutputTokens is the team-budget reservation.
      configOverrides: { temperature: 0.3 },
      contextOverflowPolicy: 'reject',
    }, input.signal, receipt)
  }
  const node: GenerationNode<CharacterLifecycleNodeInputV1, CharacterLifecycleCandidateV1, { characterId: number; status: CharacterNarrativeStatus }> = {
    id: `agent.character.lifecycle:${input.projectId}:${request.characterId}`,
    kind: 'character.lifecycle',
    editableInput: true,
    assembleInput: messages,
    run: async prompt => parseCharacterLifecycleCandidateV1(
      await (dependencies.observeModel ? dependencies.observeModel(runModel, prompt) : runModel(prompt)),
      after.snapshot,
    ),
    gate: output => {
      try {
        parseCharacterLifecycleCandidateV1(JSON.stringify(output), after.snapshot)
        return { status: 'pass', issues: [] }
      } catch (error) {
        return { status: 'blocked', issues: [{ code: 'character-lifecycle-contract', message: error instanceof Error ? error.message : String(error) }] }
      }
    },
    adopt: output => adoptCandidate({
      projectId: input.projectId,
      scope: readScope,
      worldGroupId: input.worldGroupId,
      snapshot: after.snapshot,
      candidate: output,
    }),
  }
  return {
    node,
    prepared: prepareGenerationNode(node, nodeInput),
    input: nodeInput,
    snapshot: after.snapshot,
    contextSources: assembled.included,
    contextEvidence,
    label: t('generation_lifecycleLabel', { name: after.character.name, from: after.snapshot.character.narrativeStatus, target: request.targetStatus }),
    modelIdentity: { provider: config.provider, model: config.model },
    contextGatewayExecution: execution,
  }
}
