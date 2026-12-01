import { requireFixedBudgetValueV1 } from '../finite-budget'
import { chat, resolveRequestConfig } from '../../ai/client'
import { AICompletionResponseErrorV1 } from '../../ai/completion-response'
import { evidencedInputBudgetV1, prepareModelCapacityV1 } from '../../ai/model-capacity'
import {
  buildVoronoiMapPromptFromRegisteredContextV1,
  parseVoronoiMapConfig,
  readVoronoiMapPromptTemplateSnapshotV1,
} from '../../ai/adapters/voronoi-map-adapter'
import type { AIConfig, ChatMessage, WorkspaceScope, WorldNode } from '../../types'
import { atlasDraftPrompt, parseAtlasDraft } from '../../world-map/atlas/draft'
import { atlasSourcePlanPromptV1, atlasGeometryPromptV1, parseAtlasPlanV1, composeAtlasDraftV1, type AtlasPlanV1 } from '../../world-map/atlas/planning'
import { atlasCompositionIssues, ATLAS_COMPOSITION_REPAIR_V1 } from '../../world-map/atlas/composition'
import { buildProceduralAtlas, ATLAS_PROCEDURAL_REVISION } from '../../world-map/atlas/procedural'
import { completeWorldMapOutputV1, WORLD_MAP_MAX_PARTS_PER_STAGE_V1, WORLD_MAP_CONTINUATION_INSTRUCTION_V1, WorldMapOutputIncompleteErrorV1 } from '../../world-map/atlas/complete-output'
import type { MapGenConfig } from '../../world-map/engine'
import { assembleContext } from '../../registry/assemble-context'
import { adopt, hashAdoptFieldValueV1 } from '../../registry/adopt'
import { db } from '../../db/schema'
import { assertRecordInScope, readOwnedRows } from '../../workspace/scope'
import { getAgentSkillV1 } from '../skill-registry'
import { createAgentSkillExecutionBindingV1 } from '../execution-binding'
import {
  appendAgentRunEventV1,
  createAgentRunV1,
  readAgentRunV1,
  staleAgentRunVerificationV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { createContextManifestFromAssemblyV1 } from './context-manifest'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from './checkpoint'
import { createVerificationReceiptV1 } from './verification-receipt'
import { canonicalStringify, hashCanonicalValue } from './hash'

export const WORLD_MAP_CONFIG_STEP_ID_V1 = 'world-origin:map-config' as const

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
class WorldMapProtocolErrorV1 extends Error {}

export interface WorldMapConfigCandidateV1 {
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
  intentHash: string
}

export type WorldMapConfigBoundaryV1 =
  | 'model.requested'
  | 'sources.reused'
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

function assertExactKeys(row: Record<string, unknown>, keys: readonly string[], label: string): void {
  if (Object.keys(row).length !== keys.length || Object.keys(row).some(key => !keys.includes(key))) {
    throw new Error(`${label}字段不在允许闭集。`)
  }
}

async function append(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: any,
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
  } as any)
}

function sameWorldGroup(left: number | null | undefined, right: number | null | undefined): boolean {
  return (left ?? null) === (right ?? null)
}

function contractTargetsWorldNode(contractJson: unknown, worldNodeId: number): boolean {
  if (typeof contractJson !== 'string') return false
  try {
    const objective = (JSON.parse(contractJson) as Record<string, unknown>).objective
    return typeof objective === 'string' && objective.startsWith(`为世界节点 #${worldNodeId} `)
  } catch {
    return false
  }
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
  ) throw new Error('目标世界节点不存在或不属于当前 World/世界组。')
  return node as WorldNode & { id: number }
}

function contract(scope: WorkspaceScope, worldGroupId: number | null, node: WorldNode & { id: number }, atlas = false, inputBudgetTokens: number = WORLD_MAP_DEFAULT_INPUT_TOKENS_V1, grounded = false, procedural = false) {
  const skill = getAgentSkillV1('world-origin.map-config', 'world-origin')
  return {
    version: 1 as const,
    objective: `为世界节点 #${node.id} “${node.name}”生成可确认地图配置${atlas ? grounded ? '（地理资料整理与地图绘制）' : '（兼容坐标草图）' : ''}`,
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
      maxModelCalls: atlas && grounded ? (procedural ? 1 : 3) * WORLD_MAP_MAX_PARTS_PER_STAGE_V1 : 1,
      maxToolCalls: 0,
      maxInputTokens: inputBudgetTokens,
      maxOutputTokens: atlas && grounded ? requireFixedBudgetValueV1(skill.maxOutputTokens) * (procedural ? 1 : 3) * WORLD_MAP_MAX_PARTS_PER_STAGE_V1 : skill.maxOutputTokens,
      maxAttemptsPerStep: 1,
      maxProtocolErrors: atlas && grounded ? 1 : 0,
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
    throw new Error(`世界地图登记来源未完整进入上下文预算：${incomplete.join('、')}；`
      + '请缩小材料或改用更大上下文模型后重试，未发起模型生成。')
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
  worldGroupId: number | null,
  inputBudgetTokens: number = WORLD_MAP_DEFAULT_INPUT_TOKENS_V1,
) {
  const assembled = await assembleContext({
    projectId: scope.projectId,
    scope,
    worldGroupId,
    sourceKeys: [...WORLD_MAP_CONTEXT_SOURCE_KEYS_V1],
    inputBudgetTokens,
  })
  assertWorldMapContextCompleteV1(assembled)
  return assembled
}

async function promptEvidence(contextText: string, nodeName: string, atlas = false, grounded = atlas, procedural = false) {
  if (atlas) {
    const messages = grounded ? atlasSourcePlanPromptV1(contextText, nodeName) : atlasDraftPrompt(contextText, nodeName)
    const template = grounded && procedural ? { sources: atlasSourcePlanPromptV1('{{REGISTERED_CONTEXT}}', '{{TARGET_WORLD_NODE}}'),
      layout: ATLAS_PROCEDURAL_REVISION, continuation: WORLD_MAP_CONTINUATION_INSTRUCTION_V1 }
      : grounded ? { sources: atlasSourcePlanPromptV1('{{REGISTERED_CONTEXT}}', '{{TARGET_WORLD_NODE}}'),
      geometry: atlasGeometryPromptV1('{{REGISTERED_CONTEXT}}', '{{TARGET_WORLD_NODE}}', '{{VERIFIED_GEOGRAPHY_PLAN}}'),
      continuation: WORLD_MAP_CONTINUATION_INSTRUCTION_V1, compositionRepair: ATLAS_COMPOSITION_REPAIR_V1,
      dispatch: { sources: 'structured', geometry: 'direct-json-text' } }
      : { layout: atlasDraftPrompt('{{REGISTERED_CONTEXT}}', '{{TARGET_WORLD_NODE}}') }
    return {
      messages,
      promptTemplateHash: await hashCanonicalValue(template),
      promptHash: await hashCanonicalValue(messages),
    }
  }
  const messages = buildVoronoiMapPromptFromRegisteredContextV1(contextText, nodeName)
  return {
    messages,
    promptTemplateHash: await hashCanonicalValue(readVoronoiMapPromptTemplateSnapshotV1()),
    promptHash: await hashCanonicalValue(messages),
  }
}

/** Re-parse a saved answer locally after a protocol fix. Matching the complete
 * source prompt prevents reuse across worlds, targets, edits or prompt changes. */
async function reusableAtlasPlan(scope: WorkspaceScope, worldGroupId: number | null, nodeId: number, promptHash: string, source: string, target: string, allowGeometryReuse: boolean) {
  let sourceOnly: { raw: string; plan: AtlasPlanV1; geometryRaw?: string; contractHash: string; checkpointHash: string } | null = null
  const runs = (await readOwnedRows<any>(scope, 'agentRuns', { owner: 'work' }))
    .filter(row => row.status === 'failed' && sameWorldGroup(row.worldGroupId, worldGroupId)
      && contractTargetsWorldNode(row.contractJson, nodeId)).sort((a,b) => (b.id ?? 0) - (a.id ?? 0))
  for (const row of runs) {
    try {
      const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, row.id)
      const payload = checkpoint?.resumePayload as { kind?: string; raw?: string; geographyRaw?: string; promptHash?: string } | undefined
      if (!checkpoint || payload?.promptHash !== promptHash) continue
      const raw = payload.kind === 'world-map-source-plan' ? payload.raw : payload.geographyRaw
      if (typeof raw !== 'string') continue
      const plan = parseAtlasPlanV1(raw, source, target)
      let geometryRaw: string | undefined
      if (allowGeometryReuse && payload.kind === 'world-map-geometry-output' && typeof payload.raw === 'string') {
        const geometry = atlasGeometryPromptV1(source, target, JSON.stringify(plan))
        const expectedBinding = await hashCanonicalValue({ binding: checkpoint.snapshot.contract.executionBindings?.[0], phase: 'geometry', geometry })
        const requested = checkpoint.snapshot.events.some(event => event.type === 'model.requested'
          && event.payload.bindingHash === expectedBinding)
        if (requested) {
          try {
            parseAtlasDraft(composeAtlasDraftV1(plan, payload.raw), source, { requireSourcePlan: true, existingNamesOnly: true })
            geometryRaw = payload.raw
          } catch { /* Keep the valid source plan, request new geometry only after an explicit click. */ }
        }
      }
      const reusable = { raw, plan, geometryRaw, contractHash: checkpoint.checkpoint.contractHash, checkpointHash: checkpoint.checkpoint.checkpointHash }
      if (geometryRaw !== undefined) return reusable
      sourceOnly ??= reusable
    } catch { /* Invalid or stale answers remain auditable, never reused. */ }
  }
  return sourceOnly
}

async function contextInputHash(assembled: Awaited<ReturnType<typeof assembleWorldMapContext>>): Promise<string> {
  return hashCanonicalValue({ text: assembled.text, sourceEvidence: assembled.sourceEvidence })
}

async function parseCandidate(value: unknown): Promise<WorldMapConfigCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('世界地图候选检查点无效。')
  const row = value as Record<string, any>
  const keys = [
    'version', 'kind', 'portable', 'projectId', 'worldId', 'workId', 'worldGroupId',
    'worldNodeId', 'worldNodeName', 'worldNodeNameHash', 'originalConfigHash',
    'contextManifestHash', 'contextInputHash', 'promptTemplateHash', 'promptHash',
    'modelOutputHash', 'mapConfig', 'mapConfigJSON', 'mapConfigHash', 'candidateHash',
  ] as const
  assertExactKeys(row, keys, '世界地图候选')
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
  ) throw new Error('世界地图候选检查点不完整。')
  let parsedConfig: unknown
  try { parsedConfig = JSON.parse(row.mapConfigJSON) } catch { throw new Error('世界地图候选配置 JSON 损坏。') }
  if (
    canonicalStringify(row.mapConfig) !== row.mapConfigJSON
    || canonicalStringify(parsedConfig) !== row.mapConfigJSON
    || await hashCanonicalValue(row.mapConfig) !== row.mapConfigHash
    || await hashCanonicalValue({ name: row.worldNodeName }) !== row.worldNodeNameHash
  ) throw new Error('世界地图候选内部证据不一致。')
  const { candidateHash, ...body } = row
  if (await hashCanonicalValue(body) !== candidateHash) throw new Error('世界地图候选 hash 不匹配。')
  return row as WorldMapConfigCandidateV1
}

async function parseState(value: unknown): Promise<{
  candidate: WorldMapConfigCandidateV1
  intent: WorldMapConfigAdoptionIntentV1 | null
}> {
  if (value && typeof value === 'object' && !Array.isArray(value)
    && (value as Record<string, unknown>).kind === 'world-map-config-adoption-intent') {
    const row = value as Record<string, any>
    assertExactKeys(row, ['version', 'kind', 'portable', 'candidate', 'intentHash'], '世界地图采纳意图')
    if (row.version !== 1 || row.portable !== false || !isHash(row.intentHash)) throw new Error('世界地图采纳意图无效。')
    const candidate = await parseCandidate(row.candidate)
    const body = { version: 1 as const, kind: 'world-map-config-adoption-intent' as const, portable: false as const, candidate }
    if (await hashCanonicalValue(body) !== row.intentHash) throw new Error('世界地图采纳意图 hash 不匹配。')
    return { candidate, intent: row as WorldMapConfigAdoptionIntentV1 }
  }
  return { candidate: await parseCandidate(value), intent: null }
}

async function latestState(scope: WorkspaceScope, runId: number) {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new Error('世界地图运行缺少可验证检查点。')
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
  ) throw new Error('世界地图候选与当前 World、Work 或世界组不匹配。')
}

async function currentEvidence(
  scope: WorkspaceScope,
  candidate: WorldMapConfigCandidateV1,
  inputBudgetTokens: number = WORLD_MAP_DEFAULT_INPUT_TOKENS_V1,
) {
  const node = await readTargetNode(scope, candidate.worldGroupId, candidate.worldNodeId)
  const assembled = await assembleWorldMapContext(scope, candidate.worldGroupId, inputBudgetTokens)
  const prompt = await promptEvidence(assembled.text, node.name, !!(candidate.mapConfig.atlasDraft || candidate.mapConfig.atlasScene), !!candidate.mapConfig.atlasSourcePlan,
    candidate.mapConfig.atlasLayout === 'procedural-v1')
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
  throw Object.assign(new Error('世界地图来源、节点名称、Prompt 或正式配置已变化，请重新生成。'), { snapshot: next })
}

export async function generateWorldMapConfigCandidateV1(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  worldNodeId: number
  atlasDraft?: boolean
  groundedAtlas?: boolean
  proceduralLayout?: boolean
  aiConfig?: AIConfig
  runAI?: RunAI
  onDurableBoundary?: (boundary: WorldMapConfigBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: WorldMapConfigCandidateV1 }> {
  if (!input.runAI && !input.aiConfig) throw new Error('世界地图生成缺少 AI 配置。')
  const node = await readTargetNode(input.scope, input.worldGroupId, input.worldNodeId)
  const inputBudgetTokens = await worldMapInputBudgetV1({
    aiConfig: input.aiConfig,
    projectId: input.scope.projectId,
    outputReservation: requireFixedBudgetValueV1(getAgentSkillV1('world-origin.map-config', 'world-origin').maxOutputTokens),
  })
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    contract: contract(input.scope, input.worldGroupId, node, input.atlasDraft, inputBudgetTokens, input.groundedAtlas !== false, input.proceduralLayout),
  })
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: WORLD_MAP_CONFIG_STEP_ID_V1 })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: WORLD_MAP_CONFIG_STEP_ID_V1, attempt: 1 })

  const assembled = await assembleWorldMapContext(input.scope, input.worldGroupId, inputBudgetTokens)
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
  const prompt = await promptEvidence(assembled.text, node.name, input.atlasDraft, input.atlasDraft && input.groundedAtlas !== false, input.proceduralLayout)
  const reusable = input.atlasDraft && input.groundedAtlas !== false
    ? await reusableAtlasPlan(input.scope, input.worldGroupId, node.id, prompt.promptHash, assembled.text, node.name, !node.mapConfigJSON && !input.proceduralLayout) : null
  if (!reusable) snapshot = await append(input.scope, snapshot, 'model.requested', {
    stepId: WORLD_MAP_CONFIG_STEP_ID_V1, attempt: 1,
    bindingHash: await hashCanonicalValue(snapshot.contract.executionBindings?.[0]),
  })
  let raw: string
  let responseRaw = ''
  let geographyPlan: AtlasPlanV1 | undefined
  let geographyRaw: string | undefined
  let proceduralConfig: MapGenConfig | undefined
  let repairDispatch: ((messages: ChatMessage[]) => Promise<string>) | undefined
  const failKnownResponse = async (error: AICompletionResponseErrorV1) => {
    const evidence = { problem: error.problem, responseSummary: error.responseSummary }
    snapshot = await append(input.scope, snapshot, 'model.responded', { stepId: WORLD_MAP_CONFIG_STEP_ID_V1, attempt: 1,
      outputHash: await hashCanonicalValue(evidence) })
    const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id,
      resumePayload: { version: 1, kind: 'world-map-provider-response-failed', ...evidence, geographyRaw, promptHash: prompt.promptHash } })
    snapshot = saved.snapshot
    snapshot = await append(input.scope, snapshot, 'step.failed', { stepId: WORLD_MAP_CONFIG_STEP_ID_V1, attempt: 1,
      code: 'world-map-provider-response-failed', retryable: false, category: 'protocol', action: 'fail' })
    await append(input.scope, snapshot, 'run.failed', { code: 'world-map-provider-response-failed', retryable: false })
  }
  try {
    if (!reusable) await input.onDurableBoundary?.('model.requested', snapshot)
    const aiConfig = input.aiConfig && input.atlasDraft
      ? worldMapDraftDispatchConfigV1(input.aiConfig, getAgentSkillV1('world-origin.map-config', 'world-origin').maxOutputTokens)
      : input.aiConfig
    const meta = {
      category: 'geography.world-map',
      projectId: input.scope.projectId,
      contextOverflowPolicy: 'reject' as const,
      transportRetryPolicy: 'none' as const,
    }
    // Options must follow the routed connection, and chat must use that same
    // resolution. Grounded extraction uses the verified structured/non-thinking
    // Agnes mode; legacy free-coordinate composition retains its planning mode.
    const resolved = !input.runAI ? resolveRequestConfig(aiConfig!, meta) : undefined
    const options = {
      responseFormat: 'json_object' as const,
      ...(resolved?.config.provider === 'agnes' && resolved.config.model === 'agnes-2.5-flash'
        ? { thinkingMode: input.groundedAtlas !== false ? 'disabled' as const : 'enabled' as const } : {}),
    }
    const dispatch = async (messages: ChatMessage[], phase: 'sources' | 'geometry' | 'composition'): Promise<string> => {
      if (!input.atlasDraft || input.groundedAtlas === false) return input.runAI
        ? input.runAI(messages) : chat(messages, resolved!.config, meta, undefined, undefined, options, resolved)
      const phaseOptions = phase !== 'sources' && resolved?.config.provider === 'agnes' && resolved.config.model === 'agnes-2.5-flash'
        ? { ...options, responseFormat: undefined } : options
      return completeWorldMapOutputV1({ messages,
        dispatch: async (partMessages, result, part) => {
          responseRaw = await (input.runAI ? input.runAI(partMessages)
            : chat(partMessages, resolved!.config, meta, undefined, result,
              part > 1 ? { ...phaseOptions, responseFormat: undefined } : phaseOptions, resolved))
          return responseRaw
        },
        savePartial: async (prefix, part) => {
          snapshot = await append(input.scope, snapshot, 'model.responded', {
            stepId: WORLD_MAP_CONFIG_STEP_ID_V1, attempt: 1, outputHash: await hashCanonicalValue({ raw: responseRaw }),
          })
          const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id,
            resumePayload: { version: 1, kind: 'world-map-partial-layout', phase, part, raw: prefix, responseRaw,
              finishReason: 'length', promptHash: prompt.promptHash } })
          snapshot = saved.snapshot
        },
        beforeContinue: async (partMessages, part) => {
          snapshot = await append(input.scope, snapshot, 'model.requested', {
            stepId: WORLD_MAP_CONFIG_STEP_ID_V1, attempt: 1,
            bindingHash: await hashCanonicalValue({ binding: snapshot.contract.executionBindings?.[0], phase, part, messages: partMessages }),
          })
          await input.onDurableBoundary?.('model.requested', snapshot)
        },
      })
    }
    repairDispatch = messages => dispatch(messages, 'composition')
    raw = reusable ? reusable.raw : await dispatch(prompt.messages, 'sources')
    if (input.atlasDraft && input.groundedAtlas !== false) {
      if (!reusable) snapshot = await append(input.scope, snapshot, 'model.responded', {
        stepId: WORLD_MAP_CONFIG_STEP_ID_V1, attempt: 1, outputHash: await hashCanonicalValue({ raw: responseRaw }),
      })
      const recorded = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id,
        resumePayload: { version: 1, kind: 'world-map-source-plan', raw, promptHash: prompt.promptHash,
          ...(reusable ? { reusedFrom: { contractHash: reusable.contractHash, checkpointHash: reusable.checkpointHash } } : {}) } })
      snapshot = recorded.snapshot
      if (reusable) await input.onDurableBoundary?.('sources.reused', snapshot)
      try {
        geographyPlan = parseAtlasPlanV1(raw, assembled.text, node.name)
        geographyRaw = raw
      } catch (error) {
        throw Object.assign(new WorldMapProtocolErrorV1(error instanceof Error ? error.message : '地图地理资料无效。'), { cause: error })
      }
      if (input.proceduralLayout) {
        try { proceduralConfig = buildProceduralAtlas(geographyPlan, assembled.text) }
        catch (error) { throw new WorldMapProtocolErrorV1(error instanceof Error ? error.message : '程序布局失败。') }
        raw = canonicalStringify(proceduralConfig)
      } else {
      const geometry = atlasGeometryPromptV1(assembled.text, node.name, JSON.stringify(geographyPlan))
      if (!reusable?.geometryRaw) snapshot = await append(input.scope, snapshot, 'model.requested', {
        stepId: WORLD_MAP_CONFIG_STEP_ID_V1, attempt: 1,
        bindingHash: await hashCanonicalValue({ binding: snapshot.contract.executionBindings?.[0], phase: 'geometry', geometry }),
      })
      if (!reusable?.geometryRaw) await input.onDurableBoundary?.('model.requested', snapshot)
      raw = reusable?.geometryRaw ?? await dispatch(geometry, 'geometry')
      }
    }
  } catch (error) {
    if (error instanceof AICompletionResponseErrorV1) { await failKnownResponse(error); throw error }
    if (error instanceof WorldMapOutputIncompleteErrorV1 || error instanceof WorldMapProtocolErrorV1) {
      const code = error instanceof WorldMapOutputIncompleteErrorV1 ? 'world-map-output-incomplete' : 'world-map-protocol-failed'
      snapshot = await append(input.scope, snapshot, 'step.failed', { stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
        attempt: 1, code, retryable: false, category: 'protocol', action: 'fail' })
      await append(input.scope, snapshot, 'run.failed', { code, retryable: false })
      throw error
    }
    await pauseUnsafeRun(input.scope, snapshot, 'world-map-model-outcome-unknown')
    throw error
  }
  if (!reusable?.geometryRaw && !proceduralConfig) snapshot = await append(input.scope, snapshot, 'model.responded', {
    stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
    attempt: 1,
    outputHash: await hashCanonicalValue({ raw: input.atlasDraft && input.groundedAtlas !== false ? responseRaw : raw }),
  })
  try {
    if (!reusable?.geometryRaw && !proceduralConfig) await input.onDurableBoundary?.('model.responded', snapshot)
    {
      const recorded = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id,
        resumePayload: { version: 1, kind: proceduralConfig ? 'world-map-procedural-layout' : input.atlasDraft ? 'world-map-geometry-output' : 'world-map-model-output', raw, responseRaw,
          ...(geographyRaw === undefined ? {} : { geographyRaw }), promptHash: prompt.promptHash } })
      snapshot = recorded.snapshot
    }
  } catch (error) {
    await pauseUnsafeRun(input.scope, snapshot, 'world-map-model-result-uncheckpointed')
    throw error
  }

  const parseOutput = async (terminal = true) => { try {
    const config = proceduralConfig ?? (input.atlasDraft ? parseAtlasDraft(geographyPlan ? composeAtlasDraftV1(geographyPlan, raw) : raw,
      assembled.text, { existingNamesOnly: true, requireSourcePlan: input.groundedAtlas !== false }) : parseVoronoiMapConfig(raw, assembled.text)
    )
    if (config.mapName !== node.name) throw new Error('模型返回的 mapName 与冻结目标世界节点名称不一致。')
    return config
  } catch (error) {
    if (!terminal) throw error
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
  } }
  let parsed: MapGenConfig | undefined
  let formatError: string | undefined
  try { parsed = await parseOutput(!geographyPlan) } catch (error) {
    if (!geographyPlan || !repairDispatch) throw error
    formatError = error instanceof Error ? error.message : '绘制 JSON 格式无效。'
  }
  const compositionIssues = () => parsed?.atlasScene && parsed.atlasSourcePlan
    ? atlasCompositionIssues(parsed.atlasScene, parsed.atlasSourcePlan) : []
  const defects = formatError ? [{ plane: geographyPlan!.primaryPlane, name: '绘制协议', severity: 'error' as const, message: formatError }] : proceduralConfig ? [] : compositionIssues()
  if (geographyPlan && defects.length && repairDispatch) {
    const messages = atlasGeometryPromptV1(assembled.text, node.name, JSON.stringify(geographyPlan))
    messages[0] = { ...messages[0], content: messages[0].content + '\n' + ATLAS_COMPOSITION_REPAIR_V1 }
    if (raw.length <= 24_000) messages.push({ role: 'assistant', content: raw })
    messages.push({ role: 'user', content: '程序定位的问题：\n' + JSON.stringify(defects)
      + '\n原答已完整保存。修正对象/数组括号和字段类型；planes 的每个元素必须是 {"name":"位面名","features":[]} 对象，标注级别必须是数字 0、1 或 2，不能是字符串。保持来源计划，返回完整绘制 JSON。' })
    snapshot = await append(input.scope, snapshot, 'model.requested', { stepId: WORLD_MAP_CONFIG_STEP_ID_V1, attempt: 1,
      bindingHash: await hashCanonicalValue({ binding: snapshot.contract.executionBindings?.[0], phase: 'composition', messages }) })
    try {
      await input.onDurableBoundary?.('model.requested', snapshot)
      raw = await repairDispatch(messages)
    } catch (error) {
      if (error instanceof AICompletionResponseErrorV1) await failKnownResponse(error)
      else if (error instanceof WorldMapOutputIncompleteErrorV1) {
        snapshot = await append(input.scope, snapshot, 'step.failed', { stepId: WORLD_MAP_CONFIG_STEP_ID_V1, attempt: 1,
          code: 'world-map-output-incomplete', retryable: false, category: 'protocol', action: 'fail' })
        await append(input.scope, snapshot, 'run.failed', { code: 'world-map-output-incomplete', retryable: false })
      } else await pauseUnsafeRun(input.scope, snapshot, 'world-map-model-outcome-unknown')
      throw error
    }
    snapshot = await append(input.scope, snapshot, 'model.responded', { stepId: WORLD_MAP_CONFIG_STEP_ID_V1, attempt: 1,
      outputHash: await hashCanonicalValue({ raw: responseRaw }) })
    try {
      const recorded = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id,
        resumePayload: { version: 1, kind: 'world-map-geometry-output', raw, responseRaw, geographyRaw,
          promptHash: prompt.promptHash, compositionDiagnostics: defects } })
      snapshot = recorded.snapshot
      await input.onDurableBoundary?.('model.responded', snapshot)
    } catch (error) { await pauseUnsafeRun(input.scope, snapshot, 'world-map-model-result-uncheckpointed'); throw error }
    parsed = await parseOutput()
    parsed.atlasQuality?.changes.push({ plane: parsed.atlasScene!.primaryPlane, name: formatError ? '绘制协议' : '画面构图',
      action: '保留初稿后已完成一次定向制图修正；轮廓仍为待作者确认的推测', quote: '' })
  }
  if (!parsed) throw Error('地图绘制结果未通过核对。')
  const mapConfig = parsed
  mapConfig.atlasQuality?.issues.push(...compositionIssues())

  const mapConfigJSON = canonicalStringify(mapConfig)
  const body = {
    version: 1 as const,
    kind: 'world-map-config-candidate' as const,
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
    modelOutputHash: await hashCanonicalValue(proceduralConfig ? { raw: geographyRaw } : geographyRaw === undefined ? { raw } : { geographyRaw, raw }),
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
  if (step?.status !== 'running') throw new Error('世界地图候选事件无法安全重建。')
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
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: WorldMapConfigCandidateV1 } | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => (
      ['awaiting_confirmation', 'running', 'verifying'].includes(row.status)
      && sameWorldGroup(row.worldGroupId, input.worldGroupId)
      && row.contractJson?.includes('world-origin.map-config')
      && contractTargetsWorldNode(row.contractJson, input.worldNodeId)
    ))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    try {
      let snapshot = await readAgentRunV1(input.scope, row.id)
      const state = await latestState(input.scope, row.id)
      assertCandidateTarget(input.scope, input.worldGroupId, snapshot, state.candidate)
      if (state.candidate.worldNodeId !== input.worldNodeId) continue
      snapshot = await repairCandidateEventIfNeeded(input.scope, snapshot, state.candidate)
      return { snapshot, candidate: state.candidate }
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
}): Promise<{ snapshot: AgentRunSnapshotV1; safeToResume: boolean } | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => (
      ['running', 'paused'].includes(row.status)
      && sameWorldGroup(row.worldGroupId, input.worldGroupId)
      && row.contractJson?.includes('world-origin.map-config')
      && contractTargetsWorldNode(row.contractJson, input.worldNodeId)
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
        return { snapshot, safeToResume: true }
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
  onDurableBoundary?: (boundary: WorldMapConfigBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: WorldMapConfigCandidateV1; receiptHash: string }> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const state = await latestState(input.scope, input.runId)
  const candidate = state.candidate
  let intent = state.intent
  assertCandidateTarget(input.scope, input.worldGroupId, snapshot, candidate)
  if (candidate.mapConfig.atlasQuality?.issues.some(issue => issue.severity === 'error')) {
    throw Error('地图仍有未解决的地理约束冲突，请先修正候选后再采纳。')
  }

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
      throw new Error('世界地图完成回执已过期；正式配置、来源、节点名或 Prompt 已变化。')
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
      }
      intent = { ...body, intentHash: await hashCanonicalValue(body) }
      const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: intent })
      snapshot = saved.snapshot
      await input.onDurableBoundary?.('intent.checkpoint', snapshot)
    }
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      decision: 'adopt',
    })
    await input.onDurableBoundary?.('confirmation.recorded', snapshot)
    snapshot = await append(input.scope, snapshot, 'adoption.started', {
      stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      intentHash: intent.intentHash,
    })
    await input.onDurableBoundary?.('adoption.started', snapshot)
  } else if (snapshot.projection.steps[WORLD_MAP_CONFIG_STEP_ID_V1]?.confirmation !== 'adopt' || !intent) {
    throw new Error('世界地图候选不在可恢复采纳状态。')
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
        },
      })
      if (!result.written.some(row => row.id === candidate.worldNodeId && row.fields.includes('mapConfigJSON'))) {
        throw new Error(result.skipped[0]?.reason ?? '世界地图候选未写入目标节点。')
      }
      evidence = await currentEvidence(input.scope, candidate, frozenWorldMapInputBudgetV1(snapshot))
    }
    if (!evidence.expectedMatches) {
      await pauseUnsafeRun(input.scope, snapshot, 'world-map-formal-state-diverged')
      throw new Error('正式地图配置与冻结意图不一致。')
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
    throw new Error('正式写入后地图配置、来源、节点名或 Prompt 变化，本次回执不会通过终验。')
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

export async function rejectWorldMapConfigCandidateV1(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  runId: number
}): Promise<AgentRunSnapshotV1> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const { candidate } = await latestState(input.scope, input.runId)
  assertCandidateTarget(input.scope, input.worldGroupId, snapshot, candidate)
  if (snapshot.projection.state !== 'awaiting_confirmation') throw new Error('世界地图候选不在等待确认状态。')
  snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
    stepId: WORLD_MAP_CONFIG_STEP_ID_V1,
    candidateHash: candidate.candidateHash,
    decision: 'reject',
  })
  return append(input.scope, snapshot, 'run.cancelled', { reason: 'author-rejected-world-map-config' })
}

export async function abandonWorldMapConfigRunV1(input: {
  scope: WorkspaceScope
  runId: number
}): Promise<AgentRunSnapshotV1> {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  if (!['running', 'paused', 'awaiting_confirmation', 'verifying'].includes(snapshot.projection.state)) {
    throw new Error('世界地图运行不在可放弃状态。')
  }
  return append(input.scope, snapshot, 'run.cancelled', { reason: 'author-abandoned-world-map-config' })
}
