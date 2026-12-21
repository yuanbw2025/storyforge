import { ProjectCopyError as SfProjectCopyError2 } from "../../../i18n/project-copy-value"
import { getLang, type LangCode } from '../../../i18n'
import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { isLangCode } from '../../../i18n/catalog'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError, ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import { requireFixedBudgetValueV1 } from '../finite-budget'
import { supportsAgnesThinkingModeV1 } from '../../ai/agnes-parameters'
import { chat, resolveRequestConfig, type AICallMeta, type ChatRequestOptions, type ChatResult } from '../../ai/client'
import { ModelDispatchGuardRejectedV1, modelDispatchWasCancelledV1 } from '../../ai/codex-transport'
import { evidencedInputBudgetV1, prepareModelCapacityV1 } from '../../ai/model-capacity'
import {
  buildVoronoiMapPromptFromRegisteredContextV1,
  parseVoronoiMapConfig,
  readVoronoiMapPromptTemplateSnapshotV1,
} from '../../ai/adapters/voronoi-map-adapter'
import type { AIConfig, ChatMessage, WorkspaceScope, WorldNode } from '../../types'
import type { AgentRunEventPayloadByTypeV1, AgentRunRecord } from '../../types/agent-run'
import { atlasDraftPrompt, parseAtlasDraft } from '../../world-map/atlas/draft'
import type { MapGenConfig } from '../../world-map/engine'
import { assembleContext } from '../../registry/assemble-context'
import { adopt, hashAdoptFieldValueV1 } from '../../registry/adopt'
import { db } from '../../db/schema'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../../workspace/scope'
import { getAgentSkillV1 } from '../skill-registry'
import { createAgentSkillExecutionBindingV1 } from '../execution-binding'
import {
  appendAgentRunEventV1,
  appendAgentRunEventWithSettlementInTransactionV1,
  createAgentRunV1,
  readAgentRunV1,
  readVerifiedAgentRunInTransactionV1,
  staleAgentRunVerificationV1,
  withAgentRunMutationLockV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { parseAgentRunEventV1 } from './event-schema'
import { createContextManifestFromAssemblyV1 } from './context-manifest'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from './checkpoint'
import { createVerificationReceiptV1 } from './verification-receipt'
import { canonicalStringify, hashCanonicalValue } from './hash'

export const WORLD_MAP_CONFIG_STEP_ID_V1 = 'world-origin:map-config' as const

export class WorldMapConfigRunConflictV1 extends ProjectCopyDiagnosticError {
  constructor() { super(new SfProjectCopyText('/source_8b6a76b6bd0227bcfbe8f078', '当前世界节点已有地图运行或待确认候选，请先处理原运行。')) }
}

/**
 * B20a: the frozen contract budget is an accounting/governance ceiling, never a
 * substitute for the author's own choice. `maxTokens: 0` means automatic, so it
 * must stay automatic instead of being fabricated into a 6k dispatch cap; only
 * an explicit author limit is narrowed by the contract ceiling.
 */
export function worldMapDraftDispatchConfigV1(config: AIConfig, contractCeiling: number | null): AIConfig {
  const explicit = config.maxTokens
  if (!Number.isInteger(explicit) || explicit <= 0) return config
  if (contractCeiling === null || !Number.isSafeInteger(contractCeiling) || contractCeiling <= 0) return config
  return { ...config, maxTokens: Math.min(explicit, contractCeiling) }
}
export const WORLD_MAP_CONFIG_VERIFIER_SET_V1 = 'world-map-config-terminal-v1' as const
export const WORLD_MAP_CONTEXT_SOURCE_KEYS_V1 = ['worldview', 'geography', 'codex', 'locations'] as const

type RunAI = (messages: ChatMessage[]) => Promise<string>

export interface WorldMapConfigCandidateV1 {
  instructionLocale?: LangCode
  version: 1
  kind: 'world-map-config-candidate'
  portable: false
  projectId: number
  worldId: number
  workId: number
  worldGroupId: number | null
  worldNodeId: number
  worldNodeName: string
  worldNodeNameHash: string
  originalConfigHash: string
  contextManifestHash: string
  contextInputHash: string
  promptTemplateHash: string
  promptHash: string
  modelOutputHash: string
  mapConfig: MapGenConfig
  mapConfigJSON: string
  mapConfigHash: string
  candidateHash: string
}

interface WorldMapConfigAdoptionIntentV1 {
  version: 1
  kind: 'world-map-config-adoption-intent'
  portable: false
  candidate: WorldMapConfigCandidateV1
  authorOperationId?: string
  intentHash: string
}

export type WorldMapConfigBoundaryV1 =
  | 'model.requested'
  | 'model.responded'
  | 'candidate.checkpoint'
  | 'candidate.persisted'
  | 'intent.checkpoint'
  | 'confirmation.recorded'
  | 'adoption.started'
  | 'formal.written'
  | 'adoption.committed'
  | 'step.succeeded'
  | 'verification.started'
  | 'verification.accepted'

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

function isAuthorOperationId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 200
}

function assertExactKeys(row: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  if (Object.keys(row).length !== keys.length || Object.keys(row).some(key => !keys.includes(key))) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_a6e54eb748fde1ce88ff6aa2", `${sfErrorP0}字段不在允许闭集。`, {p0: sfErrorP0}))(sfCopyParameter(label))
  }
}

async function append(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: any,
  assertCommitAuthority?: (transaction?: Transaction) => void | Promise<void>,
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
    assertCommitAuthority: assertCommitAuthority && (async (transaction?: Transaction) => { await assertCommitAuthority(transaction) }),
  } as any)
}

function sameWorldGroup(left: number | null | undefined, right: number | null | undefined): boolean {
  return (left ?? null) === (right ?? null)
}

function contractTargetsWorldNode(contractJson: unknown, worldNodeId: number): boolean {
  if (typeof contractJson !== 'string') return false
  try {
    const objective = (JSON.parse(contractJson) as Record<string, unknown>).objective
    // The first #<id> token precedes the author-provided name in all six templates.
    return typeof objective === 'string' && /^[^#]*#([1-9]\d*)\s/u.exec(objective)?.[1] === String(worldNodeId)
  } catch {
    return false
  }
}

function targetsMapNode(row: AgentRunRecord, worldGroupId: number | null, worldNodeId: number): boolean {
  return sameWorldGroup(row.worldGroupId, worldGroupId)
    && typeof row.contractJson === 'string' && row.contractJson.includes('world-origin.map-config')
    && contractTargetsWorldNode(row.contractJson, worldNodeId)
}

async function readTargetNode(
  scope: WorkspaceScope,
  worldGroupId: number | null,
  worldNodeId: number,
): Promise<WorldNode & { id: number }> {
  const node = await db.worldNodes.get(worldNodeId)
  if (
    !node?.id
    || !await assertRecordInScope(scope, 'worldNodes', node, { owner: 'world' })
    || !sameWorldGroup(node.worldGroupId, worldGroupId)
  ) throw new SfProjectCopyError("/source_2f9e46187f87d49fc4230451", '目标世界节点不存在或不属于当前 World/世界组。')
  return node as WorldNode & { id: number }
}

function contract(scope: WorkspaceScope, worldGroupId: number | null, node: WorldNode & { id: number }, locale: LangCode, atlas = false, inputBudgetTokens: number = WORLD_MAP_DEFAULT_INPUT_TOKENS_V1) {
  const copy = getProjectCopy(locale)
  const skill = getAgentSkillV1('world-origin.map-config', 'world-origin')
  return {
    version: 1 as const,
    objective: copy.text('/source_953e7e9c0c2aae1de2a4e5c8', { p0: node.id, p1: node.name, p2: atlas ? copy.text('/source_6498154366a3d4d57eb4bada') : '' }).trimEnd(),
    workflowKind: 'plan-execute' as const,
    scope: { projectId: scope.projectId, worldGroupId },
    permissions: {
      contextSourceKeys: [...WORLD_MAP_CONTEXT_SOURCE_KEYS_V1],
      writeTargets: skill.writeTargets.map(target => ({
        table: target.table,
        fields: [...target.fields],
        mode: 'author-confirmed' as const,
      })),
    },
    executionBindings: [{ stepId: WORLD_MAP_CONFIG_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(skill) }],
    budget: {
      maxModelCalls: 1,
      maxToolCalls: 0,
      maxInputTokens: inputBudgetTokens,
      maxOutputTokens: skill.maxOutputTokens,
      maxAttemptsPerStep: 1,
      maxProtocolErrors: 0,
    },
    acceptance: [
      { id: 'world-map.candidate', kind: 'output-present' as const, required: true },
      { id: 'world-map.author', kind: 'author-confirmed' as const, required: true },
      { id: 'world-map.post-state', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'world-map.terminal',
      kind: 'terminal' as const,
      verifier: WORLD_MAP_CONFIG_VERIFIER_SET_V1,
      criterionIds: ['world-map.candidate', 'world-map.author', 'world-map.post-state'],
    }],
    failurePolicy: {
      onProtocolError: 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

/**
 * B34：世界地图的四类登记来源都是 L2 非原子来源，固定装配预算会静默裁剪它们，
 * 而提示词只使用 assembled.text——地图证据可能在作者不知情的情况下丢失。
 * 这里改为显式完整性门：非空来源必须完整进入；登记装配器明确记录为空的来源
 * 可以省略。无证据的遗漏或截断仍失败且不发起模型生成，不做静默截断。
 */
export function assertWorldMapContextCompleteV1(input: {
  included: readonly string[]
  trimmed: readonly string[]
  sourceEvidence?: ReadonlyArray<{ key: string; delivery?: string; status?: string; originalCharacters?: number }>
}): void {
  const incomplete = WORLD_MAP_CONTEXT_SOURCE_KEYS_V1.filter(key => (
    (!input.included.includes(key) && !input.sourceEvidence?.some(source => source.key === key
      && source.status === 'omitted' && source.delivery === 'none' && source.originalCharacters === 0))
    || input.trimmed.includes(key)
    || input.sourceEvidence?.some(source => source.key === key && source.delivery === 'truncated')
  ))
  if (incomplete.length) {
    const sources = incomplete.join('、')
    throw new SfProjectCopyError('/source_e9fdd9039fd62647ff08a20c', `世界地图登记来源未完整进入上下文预算：${sources}；`
      + '请缩小材料或改用更大上下文模型后重试，未发起模型生成。', {p0: sources})
  }
}

/** B34：装配预算跟随实际生成路由的已证实容量并预留输出。
 * 仅未知容量使用旧缺省；已证实的小窗口也不能被缺省放大。 */
export const WORLD_MAP_DEFAULT_INPUT_TOKENS_V1 = 30_000

export async function worldMapInputBudgetV1(input: {
  aiConfig?: AIConfig
  projectId: number
  outputReservation: number
}): Promise<number> {
  if (!input.aiConfig) return WORLD_MAP_DEFAULT_INPUT_TOKENS_V1
  try {
    const resolved = resolveRequestConfig(input.aiConfig, {
      category: 'geography.world-map', projectId: input.projectId,
    }).config
    const prepared = await prepareModelCapacityV1(resolved)
    const value = evidencedInputBudgetV1({ config: prepared, outputReservation: input.outputReservation })
    if (value != null && prepared.modelCapacity?.confidence !== 'fallback') return value
  } catch {
    // 容量未证实（离线/未知模型）时退回缺省下限。
  }
  return WORLD_MAP_DEFAULT_INPUT_TOKENS_V1
}

/** 恢复/stale 重核使用冻结合同的预算，保证与生成时冻结值一致。 */
export function frozenWorldMapInputBudgetV1(snapshot: AgentRunSnapshotV1): number {
  const value = (snapshot as unknown as { contract?: { budget?: { maxInputTokens?: unknown } } }).contract?.budget?.maxInputTokens
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : WORLD_MAP_DEFAULT_INPUT_TOKENS_V1
}

async function assembleWorldMapContext(
  scope: WorkspaceScope,
  locale: LangCode,
  worldGroupId: number | null,
  inputBudgetTokens: number = WORLD_MAP_DEFAULT_INPUT_TOKENS_V1,
) {
  const assembled = await assembleContext({
    locale,
    projectId: scope.projectId,
    scope,
    worldGroupId,
    sourceKeys: [...WORLD_MAP_CONTEXT_SOURCE_KEYS_V1],
    inputBudgetTokens,
  })
  assertWorldMapContextCompleteV1(assembled)
  return assembled
}

async function promptEvidence(contextText: string, nodeName: string, locale: LangCode, atlas = false) {
  if (atlas) {
    const messages = atlasDraftPrompt(contextText, nodeName, locale)
    const template = atlasDraftPrompt('{{REGISTERED_CONTEXT}}', '{{TARGET_WORLD_NODE}}', locale)
    return {
      messages,
      promptTemplateHash: await hashCanonicalValue(template),
      promptHash: await hashCanonicalValue(messages),
    }
  }
  const messages = buildVoronoiMapPromptFromRegisteredContextV1(contextText, nodeName, locale)
  return {
    messages,
    promptTemplateHash: await hashCanonicalValue(readVoronoiMapPromptTemplateSnapshotV1(locale)),
    promptHash: await hashCanonicalValue(messages),
  }
}

async function contextInputHash(assembled: Awaited<ReturnType<typeof assembleWorldMapContext>>): Promise<string> {
  return hashCanonicalValue({ text: assembled.text, sourceEvidence: assembled.sourceEvidence })
}

async function parseCandidate(value: unknown): Promise<WorldMapConfigCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_d5241b28f944d7deb2409431", '世界地图候选检查点无效。')
  const row = value as Record<string, any>
  const keys = [
    ...(isLangCode(row.instructionLocale) ? ['instructionLocale'] : []),
    'version', 'kind', 'portable', 'projectId', 'worldId', 'workId', 'worldGroupId',
    'worldNodeId', 'worldNodeName', 'worldNodeNameHash', 'originalConfigHash',
    'contextManifestHash', 'contextInputHash', 'promptTemplateHash', 'promptHash',
    'modelOutputHash', 'mapConfig', 'mapConfigJSON', 'mapConfigHash', 'candidateHash',
  ] as const
  assertExactKeys(row, keys, new SfProjectCopyText("/source_fb40bb05a87a74540564523e",'世界地图候选'))
  if (
    row.version !== 1
    || row.kind !== 'world-map-config-candidate'
    || row.portable !== false
    || ![row.projectId, row.worldId, row.workId, row.worldNodeId].every(Number.isInteger)
    || (row.worldGroupId !== null && !Number.isInteger(row.worldGroupId))
    || typeof row.worldNodeName !== 'string'
    || typeof row.mapConfigJSON !== 'string'
    || ![
      row.worldNodeNameHash, row.originalConfigHash, row.contextManifestHash,
      row.contextInputHash, row.promptTemplateHash, row.promptHash, row.modelOutputHash,
      row.mapConfigHash, row.candidateHash,
    ].every(isHash)
  ) throw new SfProjectCopyError("/source_da3cd52374d09a940a000b90", '世界地图候选检查点不完整。')
  let parsedConfig: unknown
  try { parsedConfig = JSON.parse(row.mapConfigJSON) } catch { throw new SfProjectCopyError("/source_a5c59a04cb8a63a258d32d2f", '世界地图候选配置 JSON 损坏。') }
  if (
    canonicalStringify(row.mapConfig) !== row.mapConfigJSON
    || canonicalStringify(parsedConfig) !== row.mapConfigJSON
    || await hashCanonicalValue(row.mapConfig) !== row.mapConfigHash
    || await hashCanonicalValue({ name: row.worldNodeName }) !== row.worldNodeNameHash
  ) throw new SfProjectCopyError("/source_fdd833883c01df7b4b4c498c", '世界地图候选内部证据不一致。')
  const { candidateHash, ...body } = row
  if (await hashCanonicalValue(body) !== candidateHash) throw new SfProjectCopyError("/source_e6c7e2c6c719335761cf3cfd", '世界地图候选 hash 不匹配。')
  return row as WorldMapConfigCandidateV1
}

async function parseState(value: unknown): Promise<{
  candidate: WorldMapConfigCandidateV1
  intent: WorldMapConfigAdoptionIntentV1 | null
}> {
  if (value && typeof value === 'object' && !Array.isArray(value)
    && (value as Record<string, unknown>).kind === 'world-map-config-adoption-intent') {
    const row = value as Record<string, any>
    const authorOperationId = row.authorOperationId
    const operationKey = authorOperationId === undefined ? [] : ['authorOperationId']
    assertExactKeys(row, ['version', 'kind', 'portable', 'candidate', 'intentHash', ...operationKey], new SfProjectCopyText("/source_0f1bd0324dc48e123766dbf4",'世界地图采纳意图'))
    if (row.version !== 1 || row.portable !== false || !isHash(row.intentHash)
      || authorOperationId !== undefined && !isAuthorOperationId(authorOperationId)) {
      throw new SfProjectCopyError("/source_56d97940ec64748c2cbfea71", '世界地图采纳意图无效。')
    }
    const candidate = await parseCandidate(row.candidate)
    const body = { version: 1 as const, kind: 'world-map-config-adoption-intent' as const, portable: false as const, candidate,
      ...(authorOperationId !== undefined && { authorOperationId }) }
    if (await hashCanonicalValue(body) !== row.intentHash) throw new SfProjectCopyError("/source_04d25eaba71a0e7de7e513fb", '世界地图采纳意图 hash 不匹配。')
    return { candidate, intent: row as WorldMapConfigAdoptionIntentV1 }
  }
  return { candidate: await parseCandidate(value), intent: null }
}

async function latestState(scope: WorkspaceScope, runId: number) {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new SfProjectCopyError("/source_25b22e21fd38bf75a66d58a8", '世界地图运行缺少可验证检查点。')
  return parseState(checkpoint.resumePayload)
}

function assertCandidateTarget(
  scope: WorkspaceScope,
  worldGroupId: number | null,
  snapshot: AgentRunSnapshotV1,
  candidate: WorldMapConfigCandidateV1,
): void {
  if (
    candidate.projectId !== scope.projectId
    || candidate.worldId !== scope.worldId
    || candidate.workId !== scope.workId
    || snapshot.run.projectId !== scope.projectId
    || !sameWorldGroup(snapshot.run.worldGroupId, worldGroupId)
    || !sameWorldGroup(candidate.worldGroupId, worldGroupId)
  ) throw new SfProjectCopyError("/source_94f2ed11d8588d55575dc994", '世界地图候选与当前 World、Work 或世界组不匹配。')
}

async function currentEvidence(
  scope: WorkspaceScope,
  candidate: WorldMapConfigCandidateV1,
  inputBudgetTokens: number = WORLD_MAP_DEFAULT_INPUT_TOKENS_V1,
) {
  const node = await readTargetNode(scope, candidate.worldGroupId, candidate.worldNodeId)
  const locale = candidate.instructionLocale ?? 'zh-CN'
  const assembled = await assembleWorldMapContext(scope, locale, candidate.worldGroupId, inputBudgetTokens)
  const prompt = await promptEvidence(assembled.text, node.name, locale, !!candidate.mapConfig.atlasDraft)
  const currentConfigHash = await hashAdoptFieldValueV1(node.mapConfigJSON)
  return {
    node,
    sourceFresh: await contextInputHash(assembled) === candidate.contextInputHash,
    nodeNameFresh: await hashCanonicalValue({ name: node.name }) === candidate.worldNodeNameHash,
    promptFresh: prompt.promptTemplateHash === candidate.promptTemplateHash && prompt.promptHash === candidate.promptHash,
    baselineFresh: currentConfigHash === candidate.originalConfigHash,
    expectedMatches: node.mapConfigJSON === candidate.mapConfigJSON,
  }
}

async function pauseUnsafeRun(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, reason: string) {
  if (snapshot.projection.state === 'running' || snapshot.projection.state === 'awaiting_confirmation') {
    return append(scope, snapshot, 'run.paused', { reason, recoverable: false })
  }
  return snapshot
}

async function assertFreshBeforeWrite(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: WorldMapConfigCandidateV1,
): Promise<AgentRunSnapshotV1> {
  const evidence = await currentEvidence(scope, candidate, frozenWorldMapInputBudgetV1(snapshot))
  if (evidence.sourceFresh && evidence.nodeNameFresh && evidence.promptFresh && evidence.baselineFresh) return snapshot
  const reason = !evidence.baselineFresh
    ? 'world-map-config-baseline-changed'
    : !evidence.nodeNameFresh
      ? 'world-map-config-node-name-changed'
      : !evidence.sourceFresh
        ? 'world-map-config-context-changed'
        : 'world-map-config-prompt-changed'
  const next = await append(scope, snapshot, 'candidate.staled', {
    stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
    candidateHash: candidate.candidateHash,
    reason,
  })
  throw Object.assign(new SfProjectCopyError("/source_42447f28945bb40149b42b95", '世界地图来源、节点名称、Prompt 或正式配置已变化，请重新生成。'), { snapshot: next })
}

export async function generateWorldMapConfigCandidateV1(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  worldNodeId: number
  atlasDraft?: boolean
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  authorizeModelDispatch?: (config: AIConfig) => Promise<void>
  onDurableBoundary?: (boundary: WorldMapConfigBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: WorldMapConfigCandidateV1 }> {
  if (!input.runAI && !input.aiConfig) throw new SfProjectCopyError("/source_12576bce81429a1c7a9dccde", '世界地图生成缺少 AI 配置。')
  const locale = getLang()
  if (input.authorizeModelDispatch && input.runAI) throw new SfProjectCopyError('/source_2e9ea4ac54f39ca9026a4aa3', '授权的世界地图生成需要可核验的模型连接。')
  const node = await readTargetNode(input.scope, input.worldGroupId, input.worldNodeId)
  const inputBudgetTokens = await worldMapInputBudgetV1({
    aiConfig: input.aiConfig,
    projectId: input.scope.projectId,
    outputReservation: requireFixedBudgetValueV1(getAgentSkillV1('world-origin.map-config', 'world-origin').maxOutputTokens),
  })
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    contract: contract(input.scope, input.worldGroupId, node, locale, input.atlasDraft, inputBudgetTokens),
    initialize: {
      tables: [],
      async record(created, transaction) {
        const active = await transaction.table<AgentRunRecord, number>(db.agentRuns.name)
          .where('workId').equals(input.scope.workId).and(row =>
            row.id !== created.run.id && row.projectId === input.scope.projectId
            && ['running', 'paused', 'awaiting_confirmation', 'verifying'].includes(row.status)
            && targetsMapNode(row, input.worldGroupId, input.worldNodeId)).first()
        if (active) throw new WorldMapConfigRunConflictV1()
        // Commit the initial running state with the Run so other windows can
        // see it immediately and recovery can find it after a process exit.
        const scheduled = await appendMapRunEventInTransaction(input.scope, created, 'step.scheduled', { stepId: WORLD_MAP_CONFIG_STEP_ID_V1 })
        return appendMapRunEventInTransaction(input.scope, scheduled, 'step.started', { stepId: WORLD_MAP_CONFIG_STEP_ID_V1, attempt: 1 })
      },
    },
  })

  const assembled = await assembleWorldMapContext(input.scope, locale, input.worldGroupId, inputBudgetTokens)
  const manifest = await createContextManifestFromAssemblyV1({
    runId: snapshot.run.id,
    stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
    attempt: 1,
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    declaredSourceKeys: [...WORLD_MAP_CONTEXT_SOURCE_KEYS_V1],
    assembled,
    readerVersion: 'world-map-context-v1',
  })
  snapshot = await append(input.scope, snapshot, 'context.assembled', {
    stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
    attempt: 1,
    manifestHash: manifest.manifestHash,
  })
  const prompt = await promptEvidence(assembled.text, node.name, locale, input.atlasDraft)
  snapshot = await append(input.scope, snapshot, 'model.requested', {
    stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
    attempt: 1,
    bindingHash: await hashCanonicalValue(snapshot.contract.executionBindings?.[0]),
  })
  let raw: string
  let dispatch: ChatResult | undefined
  try {
    await input.onDurableBoundary?.('model.requested', snapshot)
    const aiConfig = input.aiConfig && input.atlasDraft
      ? worldMapDraftDispatchConfigV1(input.aiConfig, snapshot.contract.budget.maxOutputTokens)
      : input.aiConfig
    const meta: AICallMeta = {
      category: 'geography.world-map', projectId: input.scope.projectId,
      contextOverflowPolicy: 'reject', transportRetryPolicy: 'none',
    }
    const authorize = input.authorizeModelDispatch
    const resolution = aiConfig && !input.runAI ? resolveRequestConfig(aiConfig, meta) : undefined
    // These Agnes models can consume the entire response budget on reasoning
    // before producing the closed JSON object the native map parser requires.
    const requestOptions: ChatRequestOptions | undefined = resolution && supportsAgnesThinkingModeV1(resolution.config)
      ? { responseFormat: 'json_object', thinkingMode: 'disabled' }
      : input.atlasDraft ? { responseFormat: 'json_object' } : undefined
    if (authorize && resolution) dispatch = { beforeModelDispatch: () => authorize(resolution.config) }
    raw = await (input.runAI
      ? input.runAI(prompt.messages)
      : chat(prompt.messages, aiConfig!, meta, input.signal, dispatch, requestOptions, resolution))
  } catch (error) {
    if (error instanceof ModelDispatchGuardRejectedV1 || modelDispatchWasCancelledV1(dispatch)) {
      await append(input.scope, snapshot, 'run.cancelled', { reason: 'world-map-model-dispatch-prevented' })
      throw error instanceof ModelDispatchGuardRejectedV1 ? error.cause : error
    }
    await pauseUnsafeRun(input.scope, snapshot, 'world-map-model-outcome-unknown')
    throw error
  }
  snapshot = await append(input.scope, snapshot, 'model.responded', {
    stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
    attempt: 1,
    outputHash: await hashCanonicalValue({ raw }),
  })
  try {
    await input.onDurableBoundary?.('model.responded', snapshot)
  } catch (error) {
    await pauseUnsafeRun(input.scope, snapshot, 'world-map-model-result-uncheckpointed')
    throw error
  }

  let mapConfig: MapGenConfig
  try {
    mapConfig = input.atlasDraft ? parseAtlasDraft(raw, assembled.text, { existingNamesOnly: true }) : parseVoronoiMapConfig(raw, assembled.text)
    if (mapConfig.mapName !== node.name) throw new SfProjectCopyError("/source_5de49b9dc361caf33663d63e", '模型返回的 mapName 与冻结目标世界节点名称不一致。')
  } catch (error) {
    snapshot = await append(input.scope, snapshot, 'step.failed', {
      stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
      attempt: 1,
      code: 'world-map-protocol-failed',
      retryable: false,
      category: 'protocol',
      action: 'fail',
    })
    await append(input.scope, snapshot, 'run.failed', { code: 'world-map-protocol-failed', retryable: false })
    throw error
  }

  const mapConfigJSON = canonicalStringify(mapConfig)
  const body = {
    version: 1 as const,
    kind: 'world-map-config-candidate' as const,
    instructionLocale: locale,
    portable: false as const,
    projectId: input.scope.projectId,
    worldId: input.scope.worldId,
    workId: input.scope.workId,
    worldGroupId: input.worldGroupId,
    worldNodeId: node.id,
    worldNodeName: node.name,
    worldNodeNameHash: await hashCanonicalValue({ name: node.name }),
    originalConfigHash: await hashAdoptFieldValueV1(node.mapConfigJSON),
    contextManifestHash: manifest.manifestHash,
    contextInputHash: await contextInputHash(assembled),
    promptTemplateHash: prompt.promptTemplateHash,
    promptHash: prompt.promptHash,
    modelOutputHash: await hashCanonicalValue({ raw }),
    mapConfig,
    mapConfigJSON,
    mapConfigHash: await hashCanonicalValue(mapConfig),
  }
  const candidate = { ...body, candidateHash: await hashCanonicalValue(body) }
  const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: candidate })
  snapshot = saved.snapshot
  await input.onDurableBoundary?.('candidate.checkpoint', snapshot)
  snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
    stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
    attempt: 1,
    candidateHash: candidate.candidateHash,
    requiresConfirmation: true,
  })
  await input.onDurableBoundary?.('candidate.persisted', snapshot)
  return { snapshot, candidate }
}

async function repairCandidateEventIfNeeded(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: WorldMapConfigCandidateV1,
): Promise<AgentRunSnapshotV1> {
  const step = snapshot.projection.steps[WORLD_MAP_CONFIG_STEP_ID_V1]
  if (step?.candidateHash) return snapshot
  if (step?.status !== 'running') throw new SfProjectCopyError("/source_3af04671196b8ff181b13910", '世界地图候选事件无法安全重建。')
  return append(scope, snapshot, 'candidate.persisted', {
    stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
    attempt: 1,
    candidateHash: candidate.candidateHash,
    requiresConfirmation: true,
  })
}

export async function readPendingWorldMapConfigCandidateV1(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  worldNodeId: number
  repairCheckpoint?: boolean
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: WorldMapConfigCandidateV1; adoptionOperationId?: string } | null> {
  const rows = (await readOwnedRows<AgentRunRecord>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => (
      ['awaiting_confirmation', 'running', 'verifying'].includes(row.status)
      && targetsMapNode(row, input.worldGroupId, input.worldNodeId)
    ))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    try {
      let snapshot = await readAgentRunV1(input.scope, row.id)
      const state = await latestState(input.scope, row.id)
      assertCandidateTarget(input.scope, input.worldGroupId, snapshot, state.candidate)
      if (state.candidate.worldNodeId !== input.worldNodeId) continue
      if (input.repairCheckpoint === false) {
        if (snapshot.projection.state === 'running'
          && (!state.intent || snapshot.projection.steps[WORLD_MAP_CONFIG_STEP_ID_V1]?.confirmation !== 'adopt')) continue
      } else {
        snapshot = await repairCandidateEventIfNeeded(input.scope, snapshot, state.candidate)
      }
      return { snapshot, candidate: state.candidate, adoptionOperationId: state.intent?.authorOperationId }
    } catch {
      // Damaged or out-of-scope historical runs remain auditable, not resumable.
    }
  }
  return null
}

export async function readRecoverableWorldMapConfigRunV1(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  worldNodeId: number
}): Promise<{ snapshot: AgentRunSnapshotV1; safeToResume: boolean; candidateHash?: string } | null> {
  const rows = (await readOwnedRows<AgentRunRecord>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => (
      ['running', 'paused'].includes(row.status)
      && targetsMapNode(row, input.worldGroupId, input.worldNodeId)
    ))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    const snapshot = await readAgentRunV1(input.scope, row.id)
    try {
      const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, row.id)
      if (checkpoint) {
        const state = await parseState(checkpoint.resumePayload)
        if (state.candidate.worldNodeId !== input.worldNodeId) continue
        return { snapshot, safeToResume: true, candidateHash: state.candidate.candidateHash }
      }
    } catch {
      // Fall through to conservative unsafe result.
    }
    return { snapshot, safeToResume: false }
  }
  return null
}

export async function adoptWorldMapConfigCandidateV1(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  runId: number
  authorOperationId?: string
  assertCommitAuthority?: (transaction?: Transaction) => void | Promise<void>
  onDurableBoundary?: (boundary: WorldMapConfigBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: WorldMapConfigCandidateV1; receiptHash: string }> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const state = await latestState(input.scope, input.runId)
  const candidate = state.candidate
  let intent = state.intent
  assertCandidateTarget(input.scope, input.worldGroupId, snapshot, candidate)
  if (input.authorOperationId !== undefined && !isAuthorOperationId(input.authorOperationId)) throw new SfProjectCopyError('/source_eca1af9c8c86ff924ea40394', '世界地图采纳意图的作者操作标识无效。')
  if (input.authorOperationId && intent?.authorOperationId && input.authorOperationId !== intent.authorOperationId) {
    throw new SfProjectCopyError('/source_6e3e80de0e255df56a7a7fc6', '世界地图采纳意图与作者确认的原操作不符。')
  }
  await input.assertCommitAuthority?.()

  let evidence = await currentEvidence(input.scope, candidate, frozenWorldMapInputBudgetV1(snapshot))
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash && intent) {
    if (!evidence.expectedMatches || !evidence.sourceFresh || !evidence.nodeNameFresh || !evidence.promptFresh) {
      snapshot = await staleAgentRunVerificationV1({
        scope: input.scope,
        runId: snapshot.run.id,
        reason: 'world-map-terminal-evidence-stale',
      })
      await append(input.scope, snapshot, 'candidate.staled', {
        stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
        candidateHash: candidate.candidateHash,
        reason: 'world-map-terminal-evidence-stale',
      })
      throw new SfProjectCopyError("/source_88252fd4b36329f7cd48bd77", '世界地图完成回执已过期；正式配置、来源、节点名或 Prompt 已变化。')
    }
    return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash }
  }

  if (snapshot.projection.state === 'awaiting_confirmation') {
    snapshot = await assertFreshBeforeWrite(input.scope, snapshot, candidate)
    if (!intent) {
      const body = {
        version: 1 as const,
        kind: 'world-map-config-adoption-intent' as const,
        portable: false as const,
        candidate,
        ...(input.authorOperationId && { authorOperationId: input.authorOperationId }),
      }
      intent = { ...body, intentHash: await hashCanonicalValue(body) }
      const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: intent,
        expectedLastSequence: snapshot.projection.lastSequence,
        assertCommitAuthority: input.assertCommitAuthority && (async transaction => { await input.assertCommitAuthority?.(transaction) }) })
      snapshot = saved.snapshot
      await input.onDurableBoundary?.('intent.checkpoint', snapshot)
    }
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      decision: 'adopt',
    }, input.assertCommitAuthority)
    await input.onDurableBoundary?.('confirmation.recorded', snapshot)
    snapshot = await append(input.scope, snapshot, 'adoption.started', {
      stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      intentHash: intent.intentHash,
    }, input.assertCommitAuthority)
    await input.onDurableBoundary?.('adoption.started', snapshot)
  } else if (snapshot.projection.steps[WORLD_MAP_CONFIG_STEP_ID_V1]?.confirmation !== 'adopt' || !intent) {
    throw new SfProjectCopyError("/source_3c44b6db41c066c265e64b6c", '世界地图候选不在可恢复采纳状态。')
  }

  let adoptionHash = snapshot.projection.steps[WORLD_MAP_CONFIG_STEP_ID_V1]?.adoptionHash
  if (!adoptionHash) {
    evidence = await currentEvidence(input.scope, candidate, frozenWorldMapInputBudgetV1(snapshot))
    if (!evidence.expectedMatches) {
      snapshot = await assertFreshBeforeWrite(input.scope, snapshot, candidate)
      const result = await adopt({
        projectId: input.scope.projectId,
        scope: input.scope,
        target: 'worldNodes',
        recordId: candidate.worldNodeId,
        mode: 'replace',
        data: { mapConfigJSON: candidate.mapConfigJSON },
        compareAndSet: {
          kind: 'record-field-value-hash',
          field: 'mapConfigJSON',
          expectedHash: candidate.originalConfigHash,
          assertCommitAuthority: input.assertCommitAuthority,
        },
      })
      if (!result.written.some(row => row.id === candidate.worldNodeId && row.fields.includes('mapConfigJSON'))) {
        throw new ProjectCopyDiagnosticError(result.skipped[0]?.reason ?? new SfProjectCopyText('/source_3e07d3c68d086c66c46e14bf', '世界地图候选未写入目标节点。'))
      }
      evidence = await currentEvidence(input.scope, candidate, frozenWorldMapInputBudgetV1(snapshot))
    }
    if (!evidence.expectedMatches) {
      await pauseUnsafeRun(input.scope, snapshot, 'world-map-formal-state-diverged')
      throw new SfProjectCopyError("/source_090158d068bb6dfc774a8ade", '正式地图配置与冻结意图不一致。')
    }
    await input.onDurableBoundary?.('formal.written', snapshot)
    adoptionHash = await hashCanonicalValue({
      intentHash: intent.intentHash,
      worldNodeId: candidate.worldNodeId,
      mapConfigHash: candidate.mapConfigHash,
    })
    snapshot = await append(input.scope, snapshot, 'adoption.committed', {
      stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      adoptionHash,
    })
    await input.onDurableBoundary?.('adoption.committed', snapshot)
  }

  evidence = await currentEvidence(input.scope, candidate, frozenWorldMapInputBudgetV1(snapshot))
  if (!evidence.expectedMatches || !evidence.sourceFresh || !evidence.nodeNameFresh || !evidence.promptFresh) {
    await pauseUnsafeRun(input.scope, snapshot, 'world-map-terminal-evidence-stale')
    throw new SfProjectCopyError("/source_03a209b06a4f07b31e817738", '正式写入后地图配置、来源、节点名或 Prompt 变化，本次回执不会通过终验。')
  }
  if (snapshot.projection.steps[WORLD_MAP_CONFIG_STEP_ID_V1]?.status === 'running') {
    snapshot = await append(input.scope, snapshot, 'step.succeeded', {
      stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
      attempt: 1,
      outputHash: adoptionHash,
    })
    await input.onDurableBoundary?.('step.succeeded', snapshot)
  }
  if (snapshot.projection.state === 'running') {
    snapshot = await append(input.scope, snapshot, 'verification.started', {
      verifierSetVersion: WORLD_MAP_CONFIG_VERIFIER_SET_V1,
    })
    await input.onDurableBoundary?.('verification.started', snapshot)
  }
  const postStateHash = await hashCanonicalValue({
    worldNodeId: candidate.worldNodeId,
    mapConfigHash: candidate.mapConfigHash,
    contextInputHash: candidate.contextInputHash,
    promptHash: candidate.promptHash,
  })
  const receipt = await createVerificationReceiptV1({
    version: 1,
    runId: snapshot.run.id,
    generation: snapshot.projection.generation,
    contractHash: snapshot.projection.contractHash,
    contextManifestHashes: [candidate.contextManifestHash],
    candidateHashes: [candidate.candidateHash],
    adoptionEventIds: [],
    postStateHash,
    verifierSetVersion: WORLD_MAP_CONFIG_VERIFIER_SET_V1,
    criteria: [
      { id: 'world-map.candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: 'world-map.author', status: 'passed', evidenceRefs: [`intent:${intent.intentHash}`] },
      { id: 'world-map.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
    ],
    acceptedAt: Date.now(),
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
  await input.onDurableBoundary?.('verification.accepted', snapshot)
  return { snapshot, candidate, receiptHash: receipt.receiptHash }
}

export async function readWorldMapConfigAdoptionV1(input: { scope: WorkspaceScope; worldNodeId: number; runId: number; operationId: string }) {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  const receiptHash = snapshot.projection.terminalReceiptHash
  if (snapshot.projection.state !== 'completed' || !receiptHash || !contractTargetsWorldNode(snapshot.run.contractJson, input.worldNodeId)) return undefined
  const { candidate, intent } = await latestState(input.scope, input.runId)
  if (intent?.authorOperationId !== input.operationId || candidate.worldNodeId !== input.worldNodeId) return undefined
  assertCandidateTarget(input.scope, candidate.worldGroupId, snapshot, candidate)
  return { snapshot, candidate, receiptHash }
}

const mapRejectionReason = (operationId?: string) => 'author-rejected-world-map-config' + (operationId ? `:${operationId}` : '')

function appendMapRunEventInTransaction<T extends 'step.scheduled' | 'step.started' | 'confirmation.recorded' | 'run.cancelled' | 'candidate.persisted'>(scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T]) {
  const event = parseAgentRunEventV1({ version: 1, runId: snapshot.run.id, projectId: snapshot.run.projectId,
    worldGroupId: snapshot.run.worldGroupId ?? null, generation: snapshot.projection.generation,
    contractHash: snapshot.run.contractHash, sequence: snapshot.projection.lastSequence + 1,
    type, payload, createdAt: Date.now() })
  return Dexie.Promise.resolve(appendAgentRunEventWithSettlementInTransactionV1({ snapshot, scope, event }))
}

export async function rejectWorldMapConfigCandidateV1(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  runId: number
  authority?: {
    operationId: string
    worldNodeId: number
    candidateHash: string
    assertMayCommit: (transaction: Transaction) => Promise<void>
  }
}): Promise<AgentRunSnapshotV1> {
  const { scope, runId, authority } = input
  const before = await readAgentRunV1(scope, runId)
  const { candidate } = await latestState(scope, runId)
  assertCandidateTarget(scope, input.worldGroupId, before, candidate)
  if (authority && (authority.worldNodeId !== candidate.worldNodeId || authority.candidateHash !== candidate.candidateHash)) {
    throw new SfProjectCopyError('/source_2174be4617b6d193b4dcfb9d', '世界地图候选与作者确认的目标不符。')
  }
  return withAgentRunMutationLockV1(runId, () => db.transaction('rw', scopeTransactionTables(db.agentRuns, db.agentRunEvents), async transaction => {
    let current = await readVerifiedAgentRunInTransactionV1(scope, runId)
    if (current.projection.lastSequence !== before.projection.lastSequence) throw new SfProjectCopyError('/source_b5a5f80d4070c65087e87933', '世界地图候选的原运行已推进。')
    if (authority) await Dexie.waitFor(authority.assertMayCommit(transaction))
    const step = current.projection.steps[WORLD_MAP_CONFIG_STEP_ID_V1]
    if (current.projection.state === 'awaiting_confirmation') {
      current = await appendMapRunEventInTransaction(scope, current, 'confirmation.recorded', {
        stepId: WORLD_MAP_CONFIG_STEP_ID_V1, candidateHash: candidate.candidateHash, decision: 'reject',
      })
    } else if (authority || current.projection.state !== 'running'
      || step?.confirmation !== 'reject' || step.candidateHash !== candidate.candidateHash) {
      throw new SfProjectCopyError("/source_9aa64ead00771c1b600c78a4", '世界地图候选不在等待确认状态。')
    }
    const cancelled = await appendMapRunEventInTransaction(scope, current, 'run.cancelled', { reason: mapRejectionReason(authority?.operationId) })
    if (authority) await Dexie.waitFor(authority.assertMayCommit(transaction))
    return cancelled
  }))
}

export async function readWorldMapConfigRejectionV1(input: {
  scope: WorkspaceScope
  worldNodeId: number
  runId: number
  operationId: string
}) {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  if (snapshot.projection.state !== 'cancelled' || !contractTargetsWorldNode(snapshot.run.contractJson, input.worldNodeId)) return undefined
  const eventIndex = snapshot.events.findIndex(event => event.type === 'run.cancelled' && event.payload.reason === mapRejectionReason(input.operationId))
  const decision = snapshot.events[eventIndex - 1]
  if (decision?.type !== 'confirmation.recorded' || decision.payload.stepId !== WORLD_MAP_CONFIG_STEP_ID_V1
    || decision.payload.decision !== 'reject') return undefined
  return { snapshot, candidateHash: decision.payload.candidateHash }
}

export type WorldMapConfigRecovery = { action: 'restore-candidate'; candidateHash: string } | { action: 'abandon-run' }
type WorldMapRecoveryTarget = {
  scope: WorkspaceScope
  worldNodeId: number
  worldGroupId: number | null
  runId: number
  expectedLastSequence: number
  change: WorldMapConfigRecovery
  operationId: string
}

function assertWorldMapRecoveryRun(snapshot: AgentRunSnapshotV1, target: WorldMapRecoveryTarget) {
  if (!contractTargetsWorldNode(snapshot.run.contractJson, target.worldNodeId)
    || !sameWorldGroup(snapshot.run.worldGroupId, target.worldGroupId)
    || !snapshot.contract.executionBindings?.some(binding => binding.skillId === 'world-origin.map-config')) {
    throw new SfProjectCopyError('/source_95943c1ddf188b50f7cdef7f', '世界地图运行与当前地图或世界组不一致。')
  }
}

const mapAbandonReason = (operationId?: string) => 'author-abandoned-world-map-config' + (operationId ? ':' + operationId : '')

export async function applyWorldMapConfigRecoveryV1(input: WorldMapRecoveryTarget & {
  assertMayCommit: (transaction: Transaction) => Promise<void>
}) {
  const { scope, runId, change } = input
  return withAgentRunMutationLockV1(runId, async () => {
    const verified = change.action === 'restore-candidate' ? await readLatestVerifiedAgentRunCheckpointV1(scope, runId) : null
    const saved = verified ? await parseState(verified.resumePayload) : null
    return db.transaction('rw', scopeTransactionTables(db.worldNodes, db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints), async transaction => {
      const snapshot = await readVerifiedAgentRunInTransactionV1(scope, runId)
      assertWorldMapRecoveryRun(snapshot, input)
      if (snapshot.projection.lastSequence !== input.expectedLastSequence) throw new SfProjectCopyError('/source_1ad3035c7fb87c1defe79270', '世界地图运行已推进。')
      await Dexie.waitFor(input.assertMayCommit(transaction))
      let restored: AgentRunSnapshotV1
      if (change.action === 'restore-candidate') {
        const step = snapshot.projection.steps[WORLD_MAP_CONFIG_STEP_ID_V1]
        if (!saved || !verified || saved.intent || snapshot.projection.state !== 'running' || step?.status !== 'running'
          || step.candidateHash || saved.candidate.worldNodeId !== input.worldNodeId || saved.candidate.candidateHash !== change.candidateHash) {
          throw new SfProjectCopyError('/source_1f79fdc5becb248faeb2edb0', '世界地图候选无法从原检查点恢复。')
        }
        assertCandidateTarget(scope, input.worldGroupId, snapshot, saved.candidate)
        const latest = await db.agentRunCheckpoints.where('[runId+throughSequence]').between(
          [runId, Dexie.minKey], [runId, Dexie.maxKey], true, true,
        ).last()
        if (!latest || latest.id !== verified.checkpoint.id || canonicalStringify(latest) !== canonicalStringify(verified.checkpoint)) {
          throw new SfProjectCopyError('/source_197035ce098cfb679960dc5f', '世界地图检查点已更新。')
        }
        restored = await appendMapRunEventInTransaction(scope, snapshot, 'candidate.persisted', {
          stepId: WORLD_MAP_CONFIG_STEP_ID_V1, attempt: 1, candidateHash: saved.candidate.candidateHash, requiresConfirmation: true,
        })
      } else {
        if (!['running', 'paused'].includes(snapshot.projection.state)) throw new SfProjectCopyError2("/source_3dfe9044aae4465b86e16b57", '世界地图运行不在可放弃状态。')
        restored = await appendMapRunEventInTransaction(scope, snapshot, 'run.cancelled', { reason: mapAbandonReason(input.operationId) })
      }
      await Dexie.waitFor(input.assertMayCommit(transaction))
      return { snapshot: restored, candidate: saved?.candidate ?? null }
    })
  })
}

export async function readWorldMapConfigRecoveryReceiptV1(input: WorldMapRecoveryTarget) {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  assertWorldMapRecoveryRun(snapshot, input)
  const actual = snapshot.events.find(event => event.sequence === input.expectedLastSequence + 1)
  if (input.change.action === 'abandon-run') {
    if (actual?.type !== 'run.cancelled' || actual.payload.reason !== mapAbandonReason(input.operationId)) return undefined
    return { snapshot, candidate: null }
  }
  if (actual?.type !== 'candidate.persisted' || actual.payload.stepId !== WORLD_MAP_CONFIG_STEP_ID_V1
    || actual.payload.candidateHash !== input.change.candidateHash) return undefined
  const { candidate } = await latestState(input.scope, input.runId)
  assertCandidateTarget(input.scope, input.worldGroupId, snapshot, candidate)
  if (candidate.worldNodeId !== input.worldNodeId || candidate.candidateHash !== input.change.candidateHash) return undefined
  return { snapshot, candidate }
}

export async function abandonWorldMapConfigRunV1(input: {
  scope: WorkspaceScope
  runId: number
}): Promise<AgentRunSnapshotV1> {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  if (!['running', 'paused', 'awaiting_confirmation', 'verifying'].includes(snapshot.projection.state)) {
    throw new SfProjectCopyError("/source_3dfe9044aae4465b86e16b57", '世界地图运行不在可放弃状态。')
  }
  return append(input.scope, snapshot, 'run.cancelled', { reason: mapAbandonReason() })
}
