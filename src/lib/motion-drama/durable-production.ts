import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { MotionMessageErrorV1, motionOwnedDiagnosticParamV1, motionDiagnosticTextV1 } from '../../i18n/motion-diagnostics'
import type { LangCode } from '../../i18n/catalog'
import { isLangCode } from '../../i18n/catalog'
import { LocalizedDomainError } from '../../i18n/domain-error'
import { motionModelTargetV1, prepareMotionGenerationLocaleV1, motionGenerationTextV1 } from '../../i18n/motion-generation'
import { motionPromptMetadataV1 } from '../../i18n/motion-metadata'
import Dexie, { type Transaction } from 'dexie'
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import { recordCreationModelRequestV1, recordCreationModelResponseV1, recordUnavailableCreationResponseV1 } from '../agent/run/creation-response-evidence'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { evidencedInputBudgetV1, prepareModelCapacityV1 } from '../ai/model-capacity'
import { useAIConfigStore } from '../../stores/ai-config'
import type { AgentRunRecord, AgentEvent, AgentConversation, AIConfig, ChatMessage, MotionDramaPromptStageV1, WorkspaceScope } from '../types'
import type { AgentRunEventPayloadByTypeV1, AgentRunEventTypeV1 } from '../types/agent-run'
import { db } from '../db/schema'
import { assembleContext } from '../registry/assemble-context'
import { createAgentSkillExecutionBindingV1 } from '../agent/execution-binding'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1, resumeVerifiedAgentRunCheckpointInTransactionV1 } from '../agent/run/checkpoint'
import { createContextManifestFromAssemblyV1 } from '../agent/run/context-manifest'
import { appendAgentRunEventV1, createAgentRunV1, readAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { parseAgentRunEventV1 } from '../agent/run/event-schema'
import { agentRunScopeTransactionTablesV1, appendAgentRunEventWithSettlementInTransactionV1, appendPrivilegedAgentRunEventInTransactionV1,
  readVerifiedAgentRunInTransactionV1, withAgentRunMutationLockV1 } from '../agent/run/event-store'
import { createVerificationReceiptV1 } from '../agent/run/verification-receipt'
import { readOwnedRows } from '../workspace/scope'
import { appendAgentEvent, getOrCreateAgentConversation } from '../agent/conversations'
import { assertExactRunArtifactBodySafeV1 } from '../memory/evidence-policy'
import { inspectAdaptationFreshness } from '../adaptation/source-manifest'
import { parseScreenplayModelJsonV1 } from '../screenplay/model-json'
import { parseMotionDramaCandidatePayloadV1 } from './contracts'
import { resolveMotionDramaPromptV1 } from './prompts'
import { adoptMotionDramaCandidateV1, requireMotionDramaRootsV1, type MotionDramaCandidatePayloadV1 } from './service'

export interface MotionDramaProfessionalCandidateV1 {
  locale?: LangCode
  version: 1
  kind: 'motion-drama-professional-candidate'
  portable: false
  stage: MotionDramaPromptStageV1
  projectId: number
  worldId: number
  workId: number
  adaptationProjectId: number
  adaptationRevision: number
  productionRevision: number
  episodeNumber: number
  sourceManifestVersion: number
  sourceManifestHash: string
  sourceUnitKeys: string[]
  contextManifestHash: string
  promptHash: string
  promptVersionHash: string
  modelOutputHash: string
  payload: MotionDramaCandidatePayloadV1
  payloadHash: string
  candidateHash: string
}

interface MotionDramaProfessionalIntentV1 {
  version: 1
  kind: 'motion-drama-professional-intent'
  candidate: MotionDramaProfessionalCandidateV1
  authorPayload: MotionDramaCandidatePayloadV1
  authorPayloadHash: string
  operationId?: string
  intentHash: string
}

interface MotionDramaCandidateAuthority {
  operationId: string
  expectedLastSequence?: number
  assertCommitAuthority: (transaction?: Transaction) => Promise<void>
}

const STAGES: Record<MotionDramaPromptStageV1, { skillId: string; role: string; category: string }> = {
  'series-bible': { skillId: 'motion-drama.series-bible', role: motionDiagnosticTextV1('zh-CN', 'msg_6c55773d2f'), category: 'motion-drama.series-bible' },
  'asset-bible': { skillId: 'motion-drama.asset-bible', role: motionDiagnosticTextV1('zh-CN', 'msg_4657b53dd9'), category: 'motion-drama.asset-bible' },
  'episode-outline': { skillId: 'motion-drama.episode-outline', role: motionDiagnosticTextV1('zh-CN', 'msg_a602be1c25'), category: 'motion-drama.episode-outline' },
  'episode-script': { skillId: 'motion-drama.episode-script', role: motionDiagnosticTextV1('zh-CN', 'msg_a6dfe4f5e4'), category: 'motion-drama.episode-script' },
  'shot-design': { skillId: 'motion-drama.shot-design', role: motionDiagnosticTextV1('zh-CN', 'msg_3f14677962'), category: 'motion-drama.shot-design' },
  'image-prompts': { skillId: 'motion-drama.image-prompts', role: motionDiagnosticTextV1('zh-CN', 'msg_679a8dd81d'), category: 'motion-drama.image-prompts' },
  'video-prompts': { skillId: 'motion-drama.video-prompts', role: motionDiagnosticTextV1('zh-CN', 'msg_67b7714157'), category: 'motion-drama.video-prompts' },
  'quality-review': { skillId: 'motion-drama.quality-review', role: motionDiagnosticTextV1('zh-CN', 'msg_3bd665e663'), category: 'motion-drama.quality-review' },
}

export const motionDramaStageModelCategoryV1 = (stage: MotionDramaPromptStageV1) => STAGES[stage].category

function stepId(stage: MotionDramaPromptStageV1): string { return `motion-drama:${stage}` }

/** B31c：漫剧前期阶段输入预算跟随已绑定连接的已证实容量（按本阶段最坏两次
 * 输出预留），不再使用固定 64k 应用额度。容量未知时保留缺省下限，不放大作者
 * 显式上限；请求级装配/准入继续兜底。 */
const MOTION_DRAMA_STAGE_DEFAULT_INPUT_TOKENS_V1 = 64_000

export async function motionDramaStageInputBudgetV1(input: {
  aiConfig?: AIConfig
  projectId: number
  category: string
  outputReservation: number
}): Promise<number> {
  const resolved = input.aiConfig
    ?? resolveRequestConfig(useAIConfigStore.getState().config, { category: input.category, projectId: input.projectId }).config
  try {
    const prepared = await prepareModelCapacityV1(resolved)
    const value = evidencedInputBudgetV1({ config: prepared, outputReservation: input.outputReservation })
    if (value != null) return Math.max(MOTION_DRAMA_STAGE_DEFAULT_INPUT_TOKENS_V1, value)
  } catch {
    // 容量未证实（离线/未知模型）时退回缺省参考。
  }
  return MOTION_DRAMA_STAGE_DEFAULT_INPUT_TOKENS_V1
}

function contract(scope: WorkspaceScope, stage: MotionDramaPromptStageV1, inputBudgetTokens: number, locale:LangCode='zh-CN') {
  const config = STAGES[stage]; const skill = getAgentSkillV1(config.skillId); const step = stepId(stage)
  return {
    version: 1 as const, objective: motionGenerationTextV1(locale, 'msg_13ff95cb92', { p0: motionPromptMetadataV1(locale,stage).agentRole, p1: stage }), workflowKind: 'plan-execute' as const,
    scope: { projectId: scope.projectId, worldGroupId: null },
    permissions: { contextSourceKeys: [...skill.contextSourceKeys], writeTargets: skill.writeTargets.map(target => ({ table: target.table, fields: [...target.fields], mode: 'author-confirmed' as const })) },
    executionBindings: [{ stepId: step, ...createAgentSkillExecutionBindingV1(skill) }],
    budget: { maxModelCalls: 2, maxToolCalls: 0, maxInputTokens: inputBudgetTokens, maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens) * 2, maxAttemptsPerStep: 2, maxProtocolErrors: 1 },
    acceptance: [
      { id: `${step}.candidate`, kind: 'output-present' as const, required: true },
      { id: `${step}.author`, kind: 'author-confirmed' as const, required: true },
      { id: `${step}.post-state`, kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{ id: `${step}.terminal`, kind: 'terminal' as const, verifier: `motion-drama-${stage}-terminal-v1`, criterionIds: [`${step}.candidate`, `${step}.author`, `${step}.post-state`] }],
    failurePolicy: { onProtocolError: 'retry' as const, onVerificationFailure: 'fail' as const, onStaleInput: 'pause-for-author' as const },
  }
}

async function append(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: Parameters<typeof appendAgentRunEventV1>[0]['type'], payload: any): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({ scope, runId: snapshot.run.id, type, payload, expectedLastSequence: snapshot.projection.lastSequence } as any)
}


class TaskStoppedWaitingError extends MotionMessageErrorV1 {
  constructor() { super('msg_f559a6225c'); this.name = 'TaskStoppedWaitingError' }
}
class TaskSourceChangedError extends MotionMessageErrorV1 {
  constructor() { super('msg_20e83eb88f'); this.name = 'TaskSourceChangedError' }
}
interface TaskWaitControlV1 {
  version: 1
  kind: 'motion-drama-task-control'
  action: 'stop-waiting'
  generation: number
  throughSequence: number
  stepId: string
  operationId?: string
}

function taskStage(snapshot: AgentRunSnapshotV1): MotionDramaPromptStageV1 {
  const bindings = snapshot.contract.executionBindings ?? []
  if (bindings.length !== 1 || !bindings[0].stepId.startsWith('motion-drama:')) throw new MotionMessageErrorV1('msg_4ba64ea050')
  const stage = bindings[0].stepId.slice('motion-drama:'.length) as MotionDramaPromptStageV1
  if (!Object.prototype.hasOwnProperty.call(STAGES, stage) || bindings[0].skillId !== STAGES[stage].skillId) throw new MotionMessageErrorV1('msg_a6929017ef')
  return stage
}

async function taskChannelEvents(scope: WorkspaceScope): Promise<AgentEvent[]> {
  const conversations = (await readOwnedRows<AgentConversation>(scope, 'agentConversations', { owner: 'work' })).filter(row => row.purpose === 'motion-drama-tasks')
  const ids = new Set(conversations.map(row => row.id))
  return (await readOwnedRows<AgentEvent>(scope, 'agentEvents', { owner: 'work' })).filter(row => ids.has(row.conversationId))
}

function taskWaitControl(snapshot: AgentRunSnapshotV1, events: readonly AgentEvent[]): { event: AgentEvent; payload: TaskWaitControlV1 } | null {
  const stage = taskStage(snapshot)
  const expectedStepId = `motion-drama:${stage}`
  const controls: Array<{ event: AgentEvent; payload: TaskWaitControlV1 }> = []
  for (const event of events) {
    if (event.durableRunId !== snapshot.run.id || event.kind !== 'task') continue
    let value: unknown
    try { value = JSON.parse(event.payload) } catch { throw new MotionMessageErrorV1('msg_bde22661c0') }
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new MotionMessageErrorV1('msg_f189a4586e')
    const row = value as Record<string, unknown>
    const keys = ['version', 'kind', 'action', 'generation', 'throughSequence', 'stepId', ...(row.operationId === undefined ? [] : ['operationId'])]
    if (Object.keys(row).length !== keys.length || keys.some(key => !Object.prototype.hasOwnProperty.call(row, key))
      || event.role !== 'user' || row.version !== 1 || row.kind !== 'motion-drama-task-control' || row.action !== 'stop-waiting'
      || !Number.isSafeInteger(row.generation) || Number(row.generation) < 1 || Number(row.generation) > snapshot.projection.generation
      || !Number.isSafeInteger(row.throughSequence) || Number(row.throughSequence) < 1 || Number(row.throughSequence) > snapshot.projection.lastSequence
      || typeof row.stepId !== 'string' || !row.stepId.startsWith('motion-drama:')
      || (row.operationId !== undefined && (typeof row.operationId !== 'string' || !/^op_[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(row.operationId)))) {
      throw new MotionMessageErrorV1('msg_4b5ec9fd5c')
    }
    const prefix = snapshot.events.find(item => item.sequence === row.throughSequence)
    if (!prefix || prefix.generation !== row.generation) throw new MotionMessageErrorV1('msg_8fdfac0519')
    if (row.generation !== snapshot.projection.generation) continue
    if (row.stepId !== expectedStepId) throw new MotionMessageErrorV1('msg_0a1a8abd25')
    controls.push({ event, payload: row as unknown as TaskWaitControlV1 })
  }
  return controls.sort((a, b) => (a.event.id ?? 0) - (b.event.id ?? 0))[0] ?? null
}

async function assertTaskHasNoFrozenAdoption(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1): Promise<void> {
  if (snapshot.events.some(event => event.generation === snapshot.projection.generation && (
    event.type === 'adoption.started' || event.type === 'adoption.committed'
    || (event.type === 'confirmation.recorded' && event.payload.decision === 'adopt')
  ))) throw new MotionMessageErrorV1('msg_36a21d2488')
  if (snapshot.projection.lastCheckpointHash) {
    const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, snapshot.run.id)
    const payload = checkpoint?.resumePayload
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new MotionMessageErrorV1('msg_6d2c55417e')
    const kind = (payload as { kind?: unknown }).kind
    if (kind === 'motion-drama-professional-intent') throw new MotionMessageErrorV1('msg_c2fcfc879a')
    if (kind !== 'motion-drama-professional-candidate') throw new MotionMessageErrorV1('msg_e6267beab1')
  }
}

/** Product UI policy only. Does not claim remote cancellation or mutate the Run. */
export async function stopWaitingMotionDramaTaskV1(scope: WorkspaceScope, runId: number, expected: { generation: number; lastSequence: number }, locale:LangCode='zh-CN', authority?: {
  operationId: string; assertCommitAuthority: () => Promise<void>
}): Promise<AgentEvent> {
  const captured = { scope: { ...scope }, runId, generation: expected.generation, lastSequence: expected.lastSequence }
  if (!Number.isSafeInteger(captured.generation) || captured.generation < 1 || !Number.isSafeInteger(captured.lastSequence) || captured.lastSequence < 1) throw new MotionMessageErrorV1('msg_e9c4fcec7f')
  const initial = await readAgentRunV1(captured.scope, captured.runId)
  taskStage(initial)
  const existing = taskWaitControl(initial, await taskChannelEvents(captured.scope))
  const readExisting = (record: NonNullable<typeof existing>) => {
    if (authority && record.payload.operationId !== authority.operationId) throw new SfProjectCopyError('/source_d839231df167761e41021a8c', '[motion-drama-task] 原任务已由另一项作者确认停止等待')
    return record.event
  }
  if (existing?.payload.generation === captured.generation) return readExisting(existing)
  await assertTaskHasNoFrozenAdoption(captured.scope, initial)
  return withAgentRunMutationLockV1(captured.runId, () => db.transaction('rw', agentRunScopeTransactionTablesV1(captured.runId,
    db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints, db.agentConversations, db.agentEvents,
  ), async () => {
    const current = await readVerifiedAgentRunInTransactionV1(captured.scope, captured.runId)
    const stage = taskStage(current)
    const prior = taskWaitControl(current, await taskChannelEvents(captured.scope))
    if (prior?.payload.generation === captured.generation) return readExisting(prior)
    if (current.projection.generation !== captured.generation || current.projection.lastSequence !== captured.lastSequence) throw new MotionMessageErrorV1('msg_d71c7c91f2')
    if (!['planned', 'running', 'paused', 'awaiting_confirmation'].includes(current.projection.state)) throw new MotionMessageErrorV1('msg_0277c967a0')
    await assertTaskHasNoFrozenAdoption(captured.scope, current)
    await authority?.assertCommitAuthority()
    const payload: TaskWaitControlV1 = { version: 1, kind: 'motion-drama-task-control', action: 'stop-waiting', generation: current.projection.generation,
      throughSequence: current.projection.lastSequence, stepId: `motion-drama:${stage}`, ...(authority ? { operationId: authority.operationId } : {}) }
    const conversation = await getOrCreateAgentConversation({ projectId: captured.scope.projectId, scope: captured.scope, worldGroupId: null, purpose: 'motion-drama-tasks', title: motionDiagnosticTextV1(locale, 'msg_9ef528cde8') })
    const recorded = await appendAgentEvent({ projectId: captured.scope.projectId, scope: captured.scope, conversationId: conversation.id!, durableRunId: captured.runId, kind: 'task', role: 'user', content: motionDiagnosticTextV1(locale, 'msg_bf083f1fbd'), payload })
    await authority?.assertCommitAuthority()
    return recorded
  }))
}

async function authorizeMotionModelRequest(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, stage: MotionDramaPromptStageV1, attempt: number, contextManifestHash: string, expectedRoot: Awaited<ReturnType<typeof requireMotionDramaRootsV1>>['adaptation'], expectedProduction: Awaited<ReturnType<typeof requireMotionDramaRootsV1>>['production']): Promise<AgentRunSnapshotV1> {

  const captured = {
    scope: { ...scope }, runId: snapshot.run.id, generation: snapshot.projection.generation,
    lastSequence: snapshot.projection.lastSequence, contractHash: snapshot.projection.contractHash,
    stage, stepId: `motion-drama:${stage}`, attempt, contextManifestHash,
    rootId: expectedRoot.id!, rootRevision: expectedRoot.revision,
    sourceVersion: expectedRoot.activeSourceManifestVersion, sourceHash: expectedRoot.activeSourceManifestHash,
    productionId: expectedProduction.id, productionRevision: expectedProduction.revision, episodeNumber: expectedProduction.currentEpisodeNumber,
  }
  const bindingHash = await hashCanonicalValue(snapshot.contract.executionBindings?.[0])
  return withAgentRunMutationLockV1(captured.runId, () => db.transaction('rw', agentRunScopeTransactionTablesV1(captured.runId,
    db.agentRuns, db.agentRunEvents, db.agentConversations, db.agentEvents,
    // This is the existing inspectAdaptationFreshness read closure, not a
    // second source resolver or a full workspace table inventory.
    db.adaptationProjects, db.adaptationSourceUnits, db.outlineNodes, db.chapters, db.storyCores,
    db.motionDramaProductions,
  ), async () => {
    const current = await readVerifiedAgentRunInTransactionV1(captured.scope, captured.runId)
    if (current.projection.generation !== captured.generation || current.projection.lastSequence !== captured.lastSequence
      || current.projection.contractHash !== captured.contractHash || taskStage(current) !== captured.stage) throw new MotionMessageErrorV1('msg_1ae357eb70')
    if (taskWaitControl(current, await taskChannelEvents(captured.scope))) throw new TaskStoppedWaitingError()
    const root = await db.adaptationProjects.get(captured.rootId)
    if (!root || root.medium !== 'motion-drama' || root.projectId !== captured.scope.projectId || root.worldId !== captured.scope.worldId
      || root.workId !== captured.scope.workId || root.revision !== captured.rootRevision
      || root.activeSourceManifestVersion !== captured.sourceVersion || root.activeSourceManifestHash !== captured.sourceHash) throw new TaskSourceChangedError()
    const production = await db.motionDramaProductions.get(captured.productionId)
    if (!production || production.projectId !== captured.scope.projectId || production.worldId !== captured.scope.worldId
      || production.workId !== captured.scope.workId || production.adaptationProjectId !== captured.rootId
      || production.revision !== captured.productionRevision || production.currentEpisodeNumber !== captured.episodeNumber) throw new TaskSourceChangedError()
    if ((await inspectAdaptationFreshness(captured.rootId)).status !== 'unchanged') throw new TaskSourceChangedError()
    // The existing Motion repair reuses its original frozen context. Verify
    // its exact recorded hash instead of manufacturing a new manifest.
    if (!current.events.some(event => event.type === 'context.assembled' && event.payload.stepId === captured.stepId && event.payload.manifestHash === captured.contextManifestHash)) throw new MotionMessageErrorV1('msg_5ea5ed0b4a')
    const event = parseAgentRunEventV1({ version: 1, runId: captured.runId, sequence: current.projection.lastSequence + 1,
      generation: current.projection.generation, projectId: current.run.projectId, worldGroupId: current.run.worldGroupId ?? null,
      contractHash: current.run.contractHash, type: 'model.requested', createdAt: Date.now(), payload: { stepId: captured.stepId, attempt: captured.attempt, bindingHash } })
    return appendAgentRunEventWithSettlementInTransactionV1({ snapshot: current, event, scope: captured.scope, workspaceDirty: true })
  }))
}

async function recordMotionGenerationFailure(scope: WorkspaceScope, runId: number, stage: MotionDramaPromptStageV1, phase: string, error: unknown, responseObserved: boolean, expected: { generation: number; contractHash: string }, responseEvidence?: { observation: unknown; persistenceFailures: readonly unknown[] }, locale:LangCode='zh-CN'): Promise<unknown> {
  const failures: unknown[] = [...(responseEvidence?.persistenceFailures ?? [])]
  let message = error instanceof Error ? error.message : String(error)
  let name = error instanceof Error ? error.name : 'Error'
  let detailOmitted = false
  try {
    // Validation only: the stored record below is a product Agent error event.
    assertExactRunArtifactBodySafeV1({ artifactKind: 'tool-result', body: { message } })
  } catch {
    message = motionDiagnosticTextV1(locale, 'msg_cd725891cf')
    detailOmitted = true
  }
  try { assertExactRunArtifactBodySafeV1({ artifactKind: 'tool-result', body: { name } }) }
  catch { name = 'Error'; detailOmitted = true }
  try {
    await withAgentRunMutationLockV1(runId, () => db.transaction('rw', agentRunScopeTransactionTablesV1(runId,
      db.agentRuns, db.agentRunEvents, db.agentConversations, db.agentEvents,
    ), async () => {
      const current = await readVerifiedAgentRunInTransactionV1(scope, runId)
      if (taskStage(current) !== stage || current.projection.generation !== expected.generation || current.projection.contractHash !== expected.contractHash) throw new MotionMessageErrorV1('msg_7f0c518e84')
      const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId: null, purpose: 'motion-drama-tasks', title: motionDiagnosticTextV1(locale, 'msg_9ef528cde8') })
      await appendAgentEvent({ projectId: scope.projectId, scope, conversationId: conversation.id!, durableRunId: runId, kind: 'error', role: 'system', content: message, payload: { version: 1, kind: 'motion-drama-task-error', stage, phase, name, message, detailOmitted } })
    }))
  } catch (cause) { failures.push(cause) }
  try {
    const current = await readAgentRunV1(scope, runId)
    if (taskStage(current) !== stage || current.projection.generation !== expected.generation || current.projection.contractHash !== expected.contractHash) throw new MotionMessageErrorV1('msg_e213c7f3a1')
    if (['planned', 'running'].includes(current.projection.state)) {
      let hasCandidate = false
      try { hasCandidate = Boolean((await latest(scope, runId)).candidate) } catch { /* Missing or damaged candidates are not resume authority. */ }
      const requests = current.events.filter(event => event.type === 'model.requested').length
      const responses = current.events.filter(event => event.type === 'model.responded').length
      if (error instanceof TaskStoppedWaitingError && requests === 0) {
        await append(scope, current, 'run.cancelled', { reason: 'author-stopped-before-model-dispatch' })
      } else if (hasCandidate || current.projection.lastCheckpointHash || error instanceof TaskStoppedWaitingError || error instanceof TaskSourceChangedError || (requests > responses && !responseObserved)) {
        await append(scope, current, 'run.paused', { reason: `motion-drama-${stage}-${hasCandidate ? 'candidate-persistence-interrupted' : current.projection.lastCheckpointHash ? 'checkpoint-verification-unavailable' : error instanceof TaskStoppedWaitingError ? 'author-stopped-waiting' : error instanceof TaskSourceChangedError ? 'source-stale' : 'model-outcome-unknown'}`, recoverable: hasCandidate })
      } else {
        await append(scope, current, 'run.failed', { code: `motion-drama-${stage}-${phase}-failed`, retryable: false })
      }
    }
  } catch (cause) { failures.push(cause) }
  if (failures.length) {
    throw Object.assign(new MotionMessageErrorV1('msg_55517347a7', { p0: motionOwnedDiagnosticParamV1(String(message)) }), { cause: error, persistenceFailures: failures, ...(responseEvidence ? { observation: responseEvidence.observation } : {}) })
  }
  // Classify and persist with the original error above. Only the UI-facing
  // wrapper is sanitized; its cause keeps the original type/status evidence.
  return detailOmitted ? Object.assign(new Error(message), { name, cause: error }) : error
}

export function motionDramaProtocolV1(stage: MotionDramaPromptStageV1,locale:LangCode='zh-CN'): string {
  if (stage === 'series-bible') return motionGenerationTextV1(locale, 'msg_0f7215c8cb')
  if (stage === 'asset-bible') return motionGenerationTextV1(locale, 'msg_45c6d8f8cb')
  if (stage === 'episode-outline') return motionGenerationTextV1(locale, 'msg_b537041568')
  if (stage === 'episode-script') return motionGenerationTextV1(locale, 'msg_d7210dd3b5')
  if (stage === 'shot-design') return motionGenerationTextV1(locale, 'msg_6dbf0faa0a')
  if (stage === 'image-prompts') return motionGenerationTextV1(locale, 'msg_6df7e09514')
  if (stage === 'video-prompts') return motionGenerationTextV1(locale, 'msg_55b7db3337')
  return motionGenerationTextV1(locale, 'msg_da42330a15')
}

function messagesFor(stage: MotionDramaPromptStageV1, profession: string, resolvedInstruction: string, context: string, target: unknown, episodeNumber: number, authorInstruction: string,locale:LangCode='zh-CN'): ChatMessage[] {
  return [
    { role: 'system', content: motionGenerationTextV1(locale, 'msg_0b97469376', { p0: profession, p1: resolvedInstruction, p2: motionDramaProtocolV1(stage,locale) }) },
    { role: 'user', content: [motionGenerationTextV1(locale, 'msg_605025b54e', { p0: JSON.stringify(motionModelTargetV1(target,locale)) }), motionGenerationTextV1(locale, 'msg_f8df768f7d', { p0: episodeNumber }), authorInstruction.trim() ? motionGenerationTextV1(locale, 'msg_14f0ae471c', { p0: authorInstruction.trim() }) : '', motionGenerationTextV1(locale, 'msg_ac1775cc77', { p0: context })].filter(Boolean).join('\n\n') },
  ]
}

async function prerequisites(scope: WorkspaceScope, stage: MotionDramaPromptStageV1, episodeNumber: number) {
  const roots = await requireMotionDramaRootsV1(scope, true)
  if (roots.adaptation.sourceCoverage !== 'full-text') throw new MotionMessageErrorV1('msg_1afc0395ee')
  const [bibleCount, assetCount, episode, sceneCount, shots, packCount] = await Promise.all([
    db.motionDramaSeriesBibles.where('adaptationProjectId').equals(roots.adaptation.id).count(),
    db.motionDramaAssetSubjects.where('adaptationProjectId').equals(roots.adaptation.id).count(),
    db.motionDramaEpisodes.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.episodeNumber === episodeNumber).first(),
    db.motionDramaScriptScenes.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.episodeNumber === episodeNumber).count(),
    db.motionDramaShots.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.episodeNumber === episodeNumber).toArray(),
    db.motionDramaPromptPacks.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.episodeNumber === episodeNumber).count(),
  ])
  if (stage !== 'series-bible' && bibleCount === 0) throw new MotionMessageErrorV1('msg_960babb61b')
  if (['episode-outline', 'episode-script', 'shot-design', 'image-prompts', 'video-prompts', 'quality-review'].includes(stage) && assetCount === 0) throw new MotionMessageErrorV1('msg_be4b83f998')
  if (['episode-script', 'shot-design', 'image-prompts', 'video-prompts', 'quality-review'].includes(stage) && !episode) throw new MotionMessageErrorV1('msg_aed3d4674c')
  if (['shot-design', 'image-prompts', 'video-prompts', 'quality-review'].includes(stage) && sceneCount === 0) throw new MotionMessageErrorV1('msg_c01daa21d5')
  if (['image-prompts', 'video-prompts', 'quality-review'].includes(stage) && shots.length === 0) throw new MotionMessageErrorV1('msg_78148af8e8')
  if (stage === 'video-prompts' && shots.some(shot => !shot.imagePrompt.trim())) throw new MotionMessageErrorV1('msg_376250cddf')
  if (stage === 'quality-review' && (!packCount || shots.some(shot => !shot.videoPrompt.trim()))) throw new MotionMessageErrorV1('msg_4173326ec1')
  const units = await db.adaptationSourceUnits.where('[adaptationProjectId+manifestVersion]').equals([roots.adaptation.id, roots.adaptation.activeSourceManifestVersion]).sortBy('order')
  if (!units.length) throw new MotionMessageErrorV1('msg_490d6b4d71')
  return { ...roots, sourceUnitKeys: units.map(row => row.sourceUnitKey) }
}

export async function previewMotionDramaGenerationV1(scope: WorkspaceScope, stage: MotionDramaPromptStageV1, episodeNumber: number) {
  const result = await prerequisites(scope, stage, episodeNumber)
  if (result.production.currentEpisodeNumber !== episodeNumber) throw new SfProjectCopyError("/source_06dbb7cbe8983b9eb3721c98", '[motion-drama-run] 当前集已变化，请刷新')
  const prompt = await resolveMotionDramaPromptV1(scope, stage, episodeNumber)
  return { ...result, promptVersionHash: prompt.contentHash }
}

export async function generateMotionDramaCandidateV1(input: { locale?: LangCode; scope: WorkspaceScope; stage: MotionDramaPromptStageV1; episodeNumber: number; authorInstruction?: string; aiConfig?: AIConfig; runAI?: (messages: ChatMessage[]) => Promise<string>; onTaskCreated?: (task: Readonly<{ runId: number; generation: number; lastSequence: number }>) => void | Promise<void>; signal?: AbortSignal;
  assertMayDispatch?: () => Promise<void> }): Promise<{ snapshot: AgentRunSnapshotV1; candidate: MotionDramaProfessionalCandidateV1 }> {
  const locale=input.locale??'zh-CN'
  await prepareMotionGenerationLocaleV1(locale)
  const callbackReceiver = input
  const runAI = input.runAI
  const onTaskCreated = input.onTaskCreated
  input = { ...input, scope: { ...input.scope }, aiConfig: input.aiConfig ? { ...input.aiConfig } : undefined }
  if (!input.aiConfig && !input.runAI) throw new MotionMessageErrorV1('msg_411fe3b1fd')
  const roots = await prerequisites(input.scope, input.stage, input.episodeNumber)
  if (roots.production.currentEpisodeNumber !== input.episodeNumber) throw new MotionMessageErrorV1('msg_b183a86863')
  const config = STAGES[input.stage]; const skill = getAgentSkillV1(config.skillId); const step = stepId(input.stage)
  const inputBudgetTokens = await motionDramaStageInputBudgetV1({
    aiConfig: input.aiConfig, projectId: roots.scope.projectId, category: 'motion-drama.professional',
    outputReservation: requireFixedBudgetValueV1(skill.maxOutputTokens) * 2,
  })
  await input.assertMayDispatch?.()
  let snapshot = await createAgentRunV1({ scope: roots.scope, worldGroupId: null, contract: contract(roots.scope, input.stage, inputBudgetTokens,locale) })
  let phase = 'preparation'
  let responseObserved = false
  let unavailableResponse: Awaited<ReturnType<typeof recordUnavailableCreationResponseV1>> | undefined
  try {
  await onTaskCreated?.call(callbackReceiver, Object.freeze({ runId: snapshot.run.id, generation: snapshot.projection.generation, lastSequence: snapshot.projection.lastSequence }))
  snapshot = await append(roots.scope, snapshot, 'step.scheduled', { stepId: step })
  snapshot = await append(roots.scope, snapshot, 'step.started', { stepId: step, attempt: 1 })
  const assembled = await assembleContext({ locale, projectId: roots.scope.projectId, scope: roots.scope, sourceKeys: [...skill.contextSourceKeys], adaptationProjectId: roots.adaptation.id, adaptationSourceManifestVersion: roots.adaptation.activeSourceManifestVersion, adaptationSourceUnitKeys: roots.sourceUnitKeys, modelConfig: input.aiConfig, provider: input.aiConfig?.provider, model: input.aiConfig?.model, inputBudgetMaxTokens: inputBudgetTokens })
  const contextManifest = await createContextManifestFromAssemblyV1({ runId: snapshot.run.id, stepId: step, attempt: 1, projectId: roots.scope.projectId, worldGroupId: null, declaredSourceKeys: [...skill.contextSourceKeys], assembled, readerVersion: `motion-drama-${input.stage}-context-v1` })
  snapshot = await append(roots.scope, snapshot, 'context.assembled', { stepId: step, attempt: 1, manifestHash: contextManifest.manifestHash })
  const resolvedPrompt = await resolveMotionDramaPromptV1(roots.scope, input.stage, input.episodeNumber,locale)
  const baseMessages = messagesFor(input.stage, resolvedPrompt.definition.profession, resolvedPrompt.instruction, assembled.text, roots.adaptation.targetSpec, input.episodeNumber, input.authorInstruction ?? '',locale)
  const runModel = async (messages: ChatMessage[], attempt: number) => {
    await input.assertMayDispatch?.()
    phase = 'request'; responseObserved = false
    const prepared = await recordCreationModelRequestV1({ scope: roots.scope, snapshot, stepId: step, attempt,
      contextManifestHash: contextManifest.manifestHash, messages })
    snapshot = prepared.snapshot
    snapshot = await authorizeMotionModelRequest(roots.scope, snapshot, input.stage, attempt, contextManifest.manifestHash, roots.adaptation, roots.production)
    await input.assertMayDispatch?.()
    const result: ChatResult = {}
    let output: string
    try { output = await (runAI ? runAI.call(callbackReceiver, messages) : chat(messages, input.aiConfig!, { category: config.category, projectId: roots.scope.projectId, configOverrides: { maxTokens: 0 }, contextOverflowPolicy: 'reject' }, input.signal, result)) }
    catch (error) {
      const failed = await recordUnavailableCreationResponseV1({ snapshot, request: prepared.request, result, error })
      unavailableResponse = failed
      snapshot = failed.snapshot
      throw failed.error
    }
    responseObserved = true; phase = 'response-persistence'
    snapshot = await recordCreationModelResponseV1({ snapshot, request: prepared.request, raw: output, result })
    snapshot = await append(roots.scope, snapshot, 'model.responded', { stepId: step, attempt, outputHash: await hashCanonicalValue({ raw: output }) })
    phase = 'protocol'
    return output
  }
  let finalMessages = baseMessages; let finalAttempt = 1; let raw = await runModel(baseMessages, 1); let payload: MotionDramaCandidatePayloadV1
  try { payload = parseMotionDramaCandidatePayloadV1(input.stage, parseScreenplayModelJsonV1(raw)) as MotionDramaCandidatePayloadV1 }
  catch (firstError) {
    const issue = input.locale!==undefined&&firstError instanceof LocalizedDomainError?firstError.formatNative(locale):firstError instanceof Error?firstError.message:String(firstError)
    snapshot = await append(roots.scope, snapshot, 'step.failed', { stepId: step, attempt: 1, code: `motion-drama-${input.stage}-repairable-protocol`, retryable: true, category: 'protocol', action: 'retry' })
    snapshot = await append(roots.scope, snapshot, 'step.started', { stepId: step, attempt: 2 }); finalAttempt = 2
    finalMessages = [...baseMessages, { role: 'user', content: motionGenerationTextV1(locale, 'msg_1778cdb8fa', { p0: issue.slice(0, 1200), p1: raw }) }]
    raw = await runModel(finalMessages, 2)
    try { payload = parseMotionDramaCandidatePayloadV1(input.stage, parseScreenplayModelJsonV1(raw)) as MotionDramaCandidatePayloadV1 }
    catch (cause) {
      snapshot = await append(roots.scope, snapshot, 'step.failed', { stepId: step, attempt: 2, code: `motion-drama-${input.stage}-protocol-failed`, retryable: false, category: 'protocol', action: 'fail' })
      await append(roots.scope, snapshot, 'run.failed', { code: `motion-drama-${input.stage}-protocol-failed`, retryable: false }); throw cause
    }
  }
  phase = 'candidate-persistence'
  const body = { ...(input.locale===undefined?{}:{locale}), version: 1 as const, kind: 'motion-drama-professional-candidate' as const, portable: false as const, stage: input.stage, projectId: roots.scope.projectId, worldId: roots.scope.worldId, workId: roots.scope.workId, adaptationProjectId: roots.adaptation.id, adaptationRevision: roots.adaptation.revision, productionRevision: roots.production.revision, episodeNumber: input.episodeNumber, sourceManifestVersion: roots.adaptation.activeSourceManifestVersion, sourceManifestHash: roots.adaptation.activeSourceManifestHash, sourceUnitKeys: roots.sourceUnitKeys, contextManifestHash: contextManifest.manifestHash, promptHash: await hashCanonicalValue(finalMessages), promptVersionHash: resolvedPrompt.contentHash, modelOutputHash: await hashCanonicalValue({ raw }), payload, payloadHash: await hashCanonicalValue(payload) }
  const candidate: MotionDramaProfessionalCandidateV1 = { ...body, candidateHash: await hashCanonicalValue(body) }
  const saved = await createAgentRunCheckpointV1({ scope: roots.scope, runId: snapshot.run.id, resumePayload: candidate }); snapshot = saved.snapshot
  snapshot = await append(roots.scope, snapshot, 'candidate.persisted', { stepId: step, attempt: finalAttempt, candidateHash: candidate.candidateHash, requiresConfirmation: true })
  return { snapshot, candidate }
  } catch (error) {
    throw await recordMotionGenerationFailure(roots.scope, snapshot.run.id, input.stage, phase, error, responseObserved, { generation: snapshot.projection.generation, contractHash: snapshot.projection.contractHash }, unavailableResponse,locale)
  }
}

async function parseCandidate(value: unknown): Promise<MotionDramaProfessionalCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new MotionMessageErrorV1('msg_cc9e2e15f3')
  const row = value as MotionDramaProfessionalCandidateV1
  if(row.locale!==undefined&&!isLangCode(row.locale))throw new MotionMessageErrorV1('msg_9dbe46fe1f')
  if (row.version !== 1 || row.kind !== 'motion-drama-professional-candidate' || row.portable !== false || !Object.prototype.hasOwnProperty.call(STAGES, row.stage)) throw new MotionMessageErrorV1('msg_9dbe46fe1f')
  row.payload = parseMotionDramaCandidatePayloadV1(row.stage, row.payload) as MotionDramaCandidatePayloadV1
  if (await hashCanonicalValue(row.payload) !== row.payloadHash) throw new MotionMessageErrorV1('msg_7156975059')
  const { candidateHash: _hash, ...body } = row
  if (await hashCanonicalValue(body) !== row.candidateHash) throw new MotionMessageErrorV1('msg_7c6f0ec11d')
  return row
}

async function latest(scope: WorkspaceScope, runId: number): Promise<{ candidate: MotionDramaProfessionalCandidateV1; intent: MotionDramaProfessionalIntentV1 | null }> {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new MotionMessageErrorV1('msg_fb0711d420')
  const value = checkpoint.resumePayload as any
  if (value?.kind === 'motion-drama-professional-intent') {
    const candidate = await parseCandidate(value.candidate); const authorPayload = parseMotionDramaCandidatePayloadV1(candidate.stage, value.authorPayload) as MotionDramaCandidatePayloadV1
    if (await hashCanonicalValue(authorPayload) !== value.authorPayloadHash) throw new MotionMessageErrorV1('msg_a406e03d33')
    const { intentHash: _hash, ...body } = value
    if (await hashCanonicalValue(body) !== value.intentHash) throw new MotionMessageErrorV1('msg_0b82c62063')
    return { candidate, intent: value as MotionDramaProfessionalIntentV1 }
  }
  return { candidate: await parseCandidate(value), intent: null }
}


export interface MotionDramaTaskV1 {
  id: number
  stage: MotionDramaPromptStageV1 | null
  status: AgentRunSnapshotV1['projection']['state'] | 'unverified'
  verified: boolean
  generation: number
  lastSequence: number
  requestedAttempts: number
  respondedAttempts: number
  hasUnresolvedRequest: boolean
  candidateState: 'missing' | 'available' | 'intent' | 'unchecked' | 'unverified'
  stoppedWaiting: boolean
  controlVerified: boolean
  resuming: boolean
  canStopWaiting: boolean
  canRecoverCandidate: boolean
  diagnostics: string[]
  rawResponseReferences: string[]
}

interface MotionDramaTaskDetailV1 {
  task: MotionDramaTaskV1
  snapshot: AgentRunSnapshotV1
  candidate?: MotionDramaProfessionalCandidateV1
  authorPayload?: MotionDramaCandidatePayloadV1
  decisionOperationId?: string
  stopWaitingOperationId?: string
}

async function inspectTask(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, channelEvents: readonly AgentEvent[], verifyCandidate = true): Promise<MotionDramaTaskDetailV1> {
  const stage = taskStage(snapshot)
  const requests = snapshot.events.filter(event => event.type === 'model.requested').length
  const responses = snapshot.events.filter(event => event.type === 'model.responded').length
  const task: MotionDramaTaskV1 = {
    id: snapshot.run.id, stage, status: snapshot.projection.state, verified: true,
    generation: snapshot.projection.generation, lastSequence: snapshot.projection.lastSequence,
    requestedAttempts: requests, respondedAttempts: responses, hasUnresolvedRequest: requests > responses,
    candidateState: snapshot.projection.lastCheckpointHash ? 'unchecked' : 'missing', stoppedWaiting: false, controlVerified: true,
    resuming: false, canStopWaiting: false, canRecoverCandidate: false, diagnostics: [],
    rawResponseReferences: snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : []),
  }
  let stopWaitingOperationId: string | undefined
  try {
    const control = taskWaitControl(snapshot, channelEvents)
    task.stoppedWaiting = !!control
    stopWaitingOperationId = control?.payload.operationId
  }
  catch (error) { task.controlVerified = false; task.diagnostics.push(error instanceof Error ? error.message : String(error)) }
  for (const event of channelEvents) {
    if (event.durableRunId !== snapshot.run.id || event.kind !== 'error') continue
    try {
      const payload = JSON.parse(event.payload) as Record<string, unknown>
      if (payload.version === 1 && payload.kind === 'motion-drama-task-error' && payload.stage === stage && typeof payload.message === 'string') task.diagnostics.push(payload.message)
    } catch { task.diagnostics.push(motionDiagnosticTextV1('zh-CN', 'msg_82bb6b8000')) }
  }
  if (!task.diagnostics.length) {
    const failure = [...snapshot.events].reverse().find(event => event.type === 'run.failed' || event.type === 'run.paused' || event.type === 'step.failed')
    if (failure?.type === 'run.paused') task.diagnostics.push(failure.payload.reason)
    else if (failure?.type === 'run.failed' || failure?.type === 'step.failed') task.diagnostics.push(failure.payload.code)
  }
  const detail: MotionDramaTaskDetailV1 = { task, snapshot, stopWaitingOperationId }
  const hasAdoption = snapshot.events.some(event => event.generation === snapshot.projection.generation && (
    event.type === 'adoption.started' || event.type === 'adoption.committed' || (event.type === 'confirmation.recorded' && event.payload.decision === 'adopt')
  ))
  if (verifyCandidate && (snapshot.projection.lastCheckpointHash || Object.values(snapshot.projection.steps).some(step => step.candidateHash))) {
    try {
      const state = await latest(scope, snapshot.run.id)
      const candidate = state.candidate
      const current = await readAgentRunV1(scope, snapshot.run.id)
      if (current.projection.generation !== snapshot.projection.generation || current.projection.lastSequence !== snapshot.projection.lastSequence || current.projection.contractHash !== snapshot.projection.contractHash) throw new MotionMessageErrorV1('msg_cae2491485')
      if (candidate.projectId !== scope.projectId || candidate.worldId !== scope.worldId || candidate.workId !== scope.workId || candidate.stage !== stage) throw new MotionMessageErrorV1('msg_32da2ef044')
      detail.candidate = candidate
      if (state.intent) {
        detail.authorPayload = state.intent.authorPayload
        detail.decisionOperationId = state.intent.operationId
      }
      task.candidateState = state.intent ? 'intent' : 'available'
      task.resuming = Boolean(state.intent) && ['running', 'awaiting_confirmation', 'verifying'].includes(snapshot.projection.state)
      const step = snapshot.projection.steps[`motion-drama:${stage}`]
      task.canRecoverCandidate = !state.intent && !step?.candidateHash && step?.status === 'running' && ['running', 'paused', 'recovering'].includes(snapshot.projection.state) && task.controlVerified
    } catch (error) {
      task.candidateState = 'unverified'
      task.diagnostics.push(error instanceof Error ? error.message : String(error))
    }
  }
  task.canStopWaiting = task.controlVerified && !task.stoppedWaiting && !hasAdoption && task.candidateState !== 'intent' && task.candidateState !== 'unverified'
    && ['planned', 'running', 'paused', 'awaiting_confirmation'].includes(snapshot.projection.state)
  return detail
}

/** Read-only inspection: never repairs events or dispatches a model. */
export async function readMotionDramaTaskV1(scope: WorkspaceScope, runId: number): Promise<MotionDramaTaskDetailV1> {
  const capturedScope = { ...scope }
  const snapshot = await readAgentRunV1(capturedScope, runId)
  return inspectTask(capturedScope, snapshot, await taskChannelEvents(capturedScope))
}

async function postState(stage: MotionDramaPromptStageV1, candidate: MotionDramaProfessionalCandidateV1): Promise<unknown> {
  const id = candidate.adaptationProjectId; const episode = candidate.episodeNumber
  if (stage === 'series-bible') return db.motionDramaSeriesBibles.where('adaptationProjectId').equals(id).last()
  if (stage === 'asset-bible') return db.motionDramaAssetSubjects.where('adaptationProjectId').equals(id).sortBy('stableKey')
  if (stage === 'episode-outline') return db.motionDramaEpisodes.where('adaptationProjectId').equals(id).filter(row => row.episodeNumber === episode).first()
  if (stage === 'episode-script') return db.motionDramaScriptScenes.where('adaptationProjectId').equals(id).filter(row => row.episodeNumber === episode).sortBy('order')
  if (stage === 'shot-design' || stage === 'image-prompts' || stage === 'video-prompts') return db.motionDramaShots.where('adaptationProjectId').equals(id).filter(row => row.episodeNumber === episode).sortBy('order')
  return db.motionDramaReviewIssues.where('adaptationProjectId').equals(id).filter(row => row.episodeNumber === episode).sortBy('stableKey')
}

const ASSET_FIELDS = ['stableKey', 'kind', 'label', 'identity', 'appearance', 'palette', 'materials', 'continuityLocks', 'prohibitedChanges', 'basePrompt', 'negativePrompt', 'referenceBrief', 'sourceUnitKeys'] as const
const EPISODE_FIELDS = ['stableKey', 'episodeNumber', 'title', 'logline', 'synopsis', 'openingHook', 'beats', 'endHook', 'continuityIn', 'continuityOut', 'sourceUnitKeys'] as const
const SCENE_FIELDS = ['stableKey', 'episodeNumber', 'sceneNumber', 'order', 'heading', 'location', 'timeOfDay', 'dramaticPurpose', 'entryState', 'exitState', 'visibleAction', 'dialogue', 'narration', 'soundCues', 'emotionalTurn', 'estimatedSeconds', 'characterKeys', 'sourceUnitKeys'] as const
const SHOT_FIELDS = ['stableKey', 'episodeNumber', 'sceneKey', 'shotNumber', 'order', 'narrativeFunction', 'targetSeconds', 'shotSize', 'cameraAngle', 'cameraMovement', 'composition', 'visibleAction', 'performance', 'lighting', 'transitionIn', 'transitionOut', 'dialogue', 'narration', 'soundPlan', 'subjectKeys', 'sourceUnitKeys', 'imagePrompt', 'negativeImagePrompt', 'firstFramePrompt', 'keyFramePrompt', 'lastFramePrompt', 'videoPrompt', 'negativeVideoPrompt'] as const
const ISSUE_FIELDS = ['stableKey', 'episodeNumber', 'sceneKey', 'shotKey', 'subjectKey', 'category', 'severity', 'evidence', 'problem', 'suggestion'] as const

function selectFields(row: Record<string, any>, fields: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(fields.map(field => [field, structuredClone(row[field])]))
}

async function formalAlreadyApplied(candidate: MotionDramaProfessionalCandidateV1, payload: MotionDramaCandidatePayloadV1): Promise<boolean> {
  const production = await db.motionDramaProductions.where('workId').equals(candidate.workId).first()
  if (production?.revision !== candidate.productionRevision + 1) return false
  const id = candidate.adaptationProjectId; const episode = candidate.episodeNumber
  if (candidate.stage === 'series-bible') {
    const row = await db.motionDramaSeriesBibles.where('adaptationProjectId').equals(id).last()
    return Boolean(row && await hashCanonicalValue(row.bible) === await hashCanonicalValue(payload))
  }
  if (candidate.stage === 'asset-bible') {
    const rows = await db.motionDramaAssetSubjects.where('adaptationProjectId').equals(id).toArray()
    const expected = payload as Array<Record<string, any>>; const byKey = new Map(rows.map(row => [row.stableKey, row]))
    return expected.every(item => byKey.has(item.stableKey)) && await hashCanonicalValue(expected.map(item => selectFields(item, ASSET_FIELDS)).sort((a, b) => String(a.stableKey).localeCompare(String(b.stableKey)))) === await hashCanonicalValue(expected.map(item => selectFields(byKey.get(item.stableKey)!, ASSET_FIELDS)).sort((a, b) => String(a.stableKey).localeCompare(String(b.stableKey))))
  }
  if (candidate.stage === 'episode-outline') {
    const row = await db.motionDramaEpisodes.where('adaptationProjectId').equals(id).filter(item => item.episodeNumber === episode).first()
    return Boolean(row && await hashCanonicalValue(selectFields(row, EPISODE_FIELDS)) === await hashCanonicalValue(selectFields(payload as Record<string, any>, EPISODE_FIELDS)))
  }
  if (candidate.stage === 'episode-script') {
    const rows = await db.motionDramaScriptScenes.where('adaptationProjectId').equals(id).filter(item => item.episodeNumber === episode).sortBy('order')
    return await hashCanonicalValue(rows.map(row => selectFields(row, SCENE_FIELDS))) === await hashCanonicalValue((payload as Array<Record<string, any>>).map(row => selectFields(row, SCENE_FIELDS)))
  }
  if (candidate.stage === 'shot-design') {
    const rows = await db.motionDramaShots.where('adaptationProjectId').equals(id).filter(item => item.episodeNumber === episode).sortBy('order')
    return await hashCanonicalValue(rows.map(row => selectFields(row, SHOT_FIELDS))) === await hashCanonicalValue((payload as Array<Record<string, any>>).map(row => selectFields(row, SHOT_FIELDS)))
  }
  if (candidate.stage === 'image-prompts' || candidate.stage === 'video-prompts') {
    const rows = await db.motionDramaShots.where('adaptationProjectId').equals(id).filter(item => item.episodeNumber === episode).toArray(); const byKey = new Map(rows.map(row => [row.stableKey, row]))
    return (payload as Array<Record<string, any>>).every(item => {
      const row = byKey.get(String(item.shotKey)); if (!row || row.revision !== Number(item.expectedRevision) + 1) return false
      const fields = candidate.stage === 'image-prompts' ? ['imagePrompt', 'negativeImagePrompt', 'firstFramePrompt', 'keyFramePrompt', 'lastFramePrompt'] : ['videoPrompt', 'negativeVideoPrompt']
      return fields.every(field => row[field as keyof typeof row] === item[field])
    })
  }
  const rows = await db.motionDramaReviewIssues.where('adaptationProjectId').equals(id).filter(item => item.episodeNumber === episode).sortBy('stableKey')
  return await hashCanonicalValue(rows.map(row => selectFields(row, ISSUE_FIELDS))) === await hashCanonicalValue((payload as Array<Record<string, any>>).sort((a, b) => String(a.stableKey).localeCompare(String(b.stableKey))).map(row => selectFields(row, ISSUE_FIELDS)))
}

async function candidateFresh(scope: WorkspaceScope, candidate: MotionDramaProfessionalCandidateV1): Promise<void> {
  const roots = await requireMotionDramaRootsV1(scope)
  if (roots.adaptation.id !== candidate.adaptationProjectId || roots.adaptation.revision !== candidate.adaptationRevision || roots.production.revision !== candidate.productionRevision || roots.production.currentEpisodeNumber !== candidate.episodeNumber || roots.adaptation.activeSourceManifestVersion !== candidate.sourceManifestVersion || roots.adaptation.activeSourceManifestHash !== candidate.sourceManifestHash || (await inspectAdaptationFreshness(roots.adaptation.id)).status !== 'unchanged') throw new MotionMessageErrorV1('msg_da07e3d49c')
}

export async function adoptMotionDramaProfessionalCandidateV1(input: { scope: WorkspaceScope; runId: number; authorPayload?: unknown;
  authority?: MotionDramaCandidateAuthority & { assertReviewedDraft?: (transaction: Transaction) => Promise<void> };
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: MotionDramaProfessionalCandidateV1; receiptHash: string }> {
  const scope = { ...input.scope }; const runId = input.runId
  let snapshot = await readAgentRunV1(scope, runId); const state = await latest(scope, runId); const candidate = state.candidate; const step = stepId(candidate.stage); let intent = state.intent
  if (candidate.projectId !== scope.projectId || candidate.worldId !== scope.worldId || candidate.workId !== scope.workId) throw new MotionMessageErrorV1('msg_7eb4e79dda')
  const current = await readAgentRunV1(scope, runId)
  if (current.projection.generation !== snapshot.projection.generation || current.projection.lastSequence !== snapshot.projection.lastSequence || current.projection.contractHash !== snapshot.projection.contractHash) throw new MotionMessageErrorV1('msg_634cdcfd38')
  if (input.authority?.expectedLastSequence !== undefined && input.authority.expectedLastSequence !== current.projection.lastSequence) {
    throw new SfProjectCopyError('/source_6b4220d2385d1f7acd021043', '[motion-drama-run] 待确认运行已推进，请重新核对候选')
  }
  if (taskStage(snapshot) !== candidate.stage || snapshot.projection.steps[step]?.candidateHash !== candidate.candidateHash) throw new MotionMessageErrorV1('msg_fc0d59900e')
  if (input.authority && intent && intent.operationId !== input.authority.operationId) throw new SfProjectCopyError('/source_922a1f144d9ea2648ccadae8', '[motion-drama-run] 只能恢复原作者确认绑定的操作')
  await input.authority?.assertCommitAuthority()
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash) return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash }
  // A nonportable imported intent is evidence, never fresh write authority.
  // This preflight does not make the existing domain/receipt crash window atomic.
  if (!['awaiting_confirmation', 'running', 'verifying'].includes(snapshot.projection.state)) throw new MotionMessageErrorV1('msg_a2bd5bf93d')
  const roots = await requireMotionDramaRootsV1(scope)
  if (roots.adaptation.id !== candidate.adaptationProjectId) throw new MotionMessageErrorV1('msg_f21d30158b')
  if (snapshot.projection.state === 'awaiting_confirmation' && !intent) {
    await candidateFresh(scope, candidate)
    const authorPayload = parseMotionDramaCandidatePayloadV1(candidate.stage, input.authorPayload ?? candidate.payload) as MotionDramaCandidatePayloadV1
    const body = { version: 1 as const, kind: 'motion-drama-professional-intent' as const, candidate, authorPayload, authorPayloadHash: await hashCanonicalValue(authorPayload),
      ...(input.authority ? { operationId: input.authority.operationId } : {}) }
    intent = { ...body, intentHash: await hashCanonicalValue(body) }
    const authority = input.authority
    const saved = await createAgentRunCheckpointV1({
      scope, runId, resumePayload: intent, expectedLastSequence: snapshot.projection.lastSequence,
      ...(authority && {
        commitTables: authority.assertReviewedDraft ? [db.agentConversations, db.agentEvents] : undefined,
        assertCommitAuthority: async transaction => {
          await authority.assertCommitAuthority(transaction)
          await authority.assertReviewedDraft?.(transaction)
        },
      }),
    })
    snapshot = saved.snapshot
    snapshot = await append(scope, snapshot, 'confirmation.recorded', { stepId: step, candidateHash: candidate.candidateHash, decision: 'adopt' })
    snapshot = await append(scope, snapshot, 'adoption.started', { stepId: step, candidateHash: candidate.candidateHash, intentHash: intent.intentHash })
  }
  if (!intent) throw new MotionMessageErrorV1('msg_5a06dca15d')
  // Resume from the frozen author intent even if interruption happened between
  // checkpoint, confirmation and adoption events. Never replace author edits.
  if (snapshot.projection.state === 'awaiting_confirmation') snapshot = await append(scope, snapshot, 'confirmation.recorded', { stepId: step, candidateHash: candidate.candidateHash, decision: 'adopt' })
  if (!snapshot.events.some(event => event.type === 'adoption.started')) snapshot = await append(scope, snapshot, 'adoption.started', { stepId: step, candidateHash: candidate.candidateHash, intentHash: intent.intentHash })
  let adoptionHash = snapshot.projection.steps[step]?.adoptionHash
  if (!adoptionHash) {
    const roots = await requireMotionDramaRootsV1(scope)
    if (roots.production.revision === candidate.productionRevision) await adoptMotionDramaCandidateV1({ scope: scope, stage: candidate.stage, payload: intent.authorPayload, expectedAdaptationRevision: candidate.adaptationRevision, expectedProductionRevision: candidate.productionRevision, episodeNumber: candidate.episodeNumber,
      assertCommitAuthority: input.authority?.assertCommitAuthority })
    else if (!await formalAlreadyApplied(candidate, intent.authorPayload)) throw new MotionMessageErrorV1('msg_7103dfe34a')
    const stateHash = await hashCanonicalValue(await postState(candidate.stage, candidate)); adoptionHash = await hashCanonicalValue({ intentHash: intent.intentHash, stateHash })
    snapshot = await append(scope, snapshot, 'adoption.committed', { stepId: step, candidateHash: candidate.candidateHash, adoptionHash })
  }
  const stateHash = await hashCanonicalValue(await postState(candidate.stage, candidate))
  if (snapshot.projection.steps[step]?.status === 'running') snapshot = await append(scope, snapshot, 'step.succeeded', { stepId: step, attempt: snapshot.projection.steps[step]?.attempt ?? 1, outputHash: adoptionHash })
  if (snapshot.projection.state === 'running') snapshot = await append(scope, snapshot, 'verification.started', { verifierSetVersion: `motion-drama-${candidate.stage}-terminal-v1` })
  const receipt = await createVerificationReceiptV1({ version: 1, runId: snapshot.run.id, generation: snapshot.projection.generation, contractHash: snapshot.projection.contractHash, contextManifestHashes: [candidate.contextManifestHash], candidateHashes: [candidate.candidateHash], adoptionEventIds: [], postStateHash: stateHash, verifierSetVersion: `motion-drama-${candidate.stage}-terminal-v1`, criteria: [
    { id: `${step}.candidate`, status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
    { id: `${step}.author`, status: 'passed', evidenceRefs: [`intent:${intent.intentHash}`] },
    { id: `${step}.post-state`, status: 'passed', evidenceRefs: [`post-state:${stateHash}`] },
  ], acceptedAt: Date.now() })
  snapshot = await append(scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
  return { snapshot, candidate, receiptHash: receipt.receiptHash }
}

export async function readPendingMotionDramaCandidateV1(scope: WorkspaceScope): Promise<{ snapshot: AgentRunSnapshotV1; candidate: MotionDramaProfessionalCandidateV1; authorPayload?: MotionDramaCandidatePayloadV1; resuming?: boolean } | null> {
  const capturedScope = { ...scope }
  const tasks = (await listMotionMaterialTasks(capturedScope)).sort((a, b) => Number(b.resuming) - Number(a.resuming) || b.id - a.id)
  for (const task of tasks) {
    if (!task.verified || (!task.resuming && (!task.controlVerified || task.stoppedWaiting || task.status !== 'awaiting_confirmation'))) continue
    try {
      const detail = await readMotionDramaTaskV1(capturedScope, task.id)
      if (!detail.candidate) continue
      if (detail.task.resuming) return { snapshot: detail.snapshot, candidate: detail.candidate, authorPayload: detail.authorPayload, resuming: true }
      if (detail.task.controlVerified && !detail.task.stoppedWaiting && detail.task.status === 'awaiting_confirmation') return { snapshot: detail.snapshot, candidate: detail.candidate }
    } catch { /* Read-only history retains the task even without a candidate. */ }
  }
  return null
}

export async function rejectMotionDramaProfessionalCandidateV1(scope: WorkspaceScope, runId: number,
  authority?: MotionDramaCandidateAuthority & { candidateHash: string }): Promise<void> {
  let snapshot = await readAgentRunV1(scope, runId); const state = await latest(scope, runId)
  if (state.intent || snapshot.projection.state !== 'awaiting_confirmation') throw new MotionMessageErrorV1('msg_bd57d8b6cb')
  const step = stepId(state.candidate.stage)
  if (authority) {
    await withAgentRunMutationLockV1(runId, () => db.transaction('rw', agentRunScopeTransactionTablesV1(runId, db.agentRuns, db.agentRunEvents), async transaction => {
      const current = await readVerifiedAgentRunInTransactionV1(scope, runId)
      if (state.candidate.candidateHash !== authority.candidateHash
        || current.projection.lastSequence !== (authority.expectedLastSequence ?? snapshot.projection.lastSequence)
        || current.projection.state !== 'awaiting_confirmation') throw new SfProjectCopyError('/source_7c49d4f1f9531a0b9ad1251c', '[motion-drama-run] 当前候选已变化')
      await authority.assertCommitAuthority(transaction)
      const record = async <T extends AgentRunEventTypeV1>(from: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T]) => {
        const event = parseAgentRunEventV1({ version: 1, runId, sequence: from.projection.lastSequence + 1, generation: from.projection.generation,
          projectId: scope.projectId, worldGroupId: from.run.worldGroupId ?? null, contractHash: from.projection.contractHash,
          type, createdAt: Date.now(), payload })
        return appendAgentRunEventWithSettlementInTransactionV1({ scope, snapshot: from, event, workspaceDirty: true })
      }
      const confirmed = await record(current, 'confirmation.recorded', { stepId: step, candidateHash: authority.candidateHash, decision: 'reject' })
      await record(confirmed, 'run.cancelled', { reason: 'author-rejected-motion-drama:' + authority.operationId })
      await authority.assertCommitAuthority(transaction)
    }))
    return
  }
  snapshot = await append(scope, snapshot, 'confirmation.recorded', { stepId: step, candidateHash: state.candidate.candidateHash, decision: 'reject' })
  await append(scope, snapshot, 'run.cancelled', { reason: `author-rejected-motion-drama-${state.candidate.stage}` })
}

/** Task history does not depend on the existence or validity of a candidate. */
export async function listMotionMaterialTasks(scope: WorkspaceScope): Promise<MotionDramaTaskV1[]> {
  const capturedScope = { ...scope }
  const rows = (await readOwnedRows<AgentRunRecord>(capturedScope, 'agentRuns', { owner: 'work' })).filter(row => row.contractJson.includes('motion-drama:'))
  const channelEvents = await taskChannelEvents(capturedScope)
  const tasks: MotionDramaTaskV1[] = []
  for (const row of rows) {
    if (!row.id) continue
    try {
      const snapshot = await readAgentRunV1(capturedScope, row.id)
      const terminal = ['completed', 'cancelled', 'failed'].includes(snapshot.projection.state)
      tasks.push((await inspectTask(capturedScope, snapshot, channelEvents, !terminal)).task)
    } catch (error) {
      tasks.push({ id: row.id, stage: null, status: 'unverified', verified: false,
        generation: row.generation, lastSequence: row.lastSequence, requestedAttempts: 0, respondedAttempts: 0,
        hasUnresolvedRequest: false, candidateState: 'unverified', stoppedWaiting: false, controlVerified: false,
        resuming: false, canStopWaiting: false, canRecoverCandidate: false,
        diagnostics: [error instanceof Error ? error.message : String(error)], rawResponseReferences: [] })
    }
  }
  return tasks.sort((a, b) => b.id - a.id)
}

interface MotionCandidateRecoveryV1 {
  version: 1
  kind: 'motion-drama-candidate-recovery'
  operationId: string
  runId: number
  generation: number
  recoveredSequence: number
  checkpointHash: string
  candidateHash: string
  stage: MotionDramaPromptStageV1
}

export async function readMotionCandidateRecoveryV1(scope: WorkspaceScope, runId: number, operationId: string) {
  const snapshot = await readAgentRunV1(scope, runId)
  const stage = taskStage(snapshot)
  const events = await taskChannelEvents(scope)
  for (const event of events) {
    if (event.durableRunId !== runId || event.kind !== 'message' || event.role !== 'user') continue
    let value: MotionCandidateRecoveryV1
    try { value = JSON.parse(event.payload) } catch { continue }
    if (value?.version !== 1 || value.kind !== 'motion-drama-candidate-recovery' || value.operationId !== operationId
      || value.stage !== stage || value.runId !== runId || !/^[a-f0-9]{64}$/.test(value.checkpointHash)) continue
    const recovered = snapshot.events.find(row => row.sequence === value.recoveredSequence)
    if (recovered?.type === 'candidate.persisted' && recovered.generation === value.generation
      && recovered.payload.candidateHash === value.candidateHash && recovered.payload.stepId === stepId(stage)
      && snapshot.events.some(row => row.type === 'checkpoint.created' && row.generation === value.generation
        && row.sequence < value.recoveredSequence && row.payload.checkpointHash === value.checkpointHash)) return value
  }
}

/** Explicit, zero-model recovery of an already verified candidate checkpoint. */
export async function recoverMotionDramaCandidateV1(scope: WorkspaceScope, runId: number,
  expected: { generation: number; lastSequence: number; candidateHash: string },
  authority?: { operationId: string; assertCommitAuthority: (transaction: Transaction) => Promise<void> },
): Promise<{ snapshot: AgentRunSnapshotV1; candidate: MotionDramaProfessionalCandidateV1 }> {
  const captured = { scope: { ...scope }, runId, generation: expected.generation, lastSequence: expected.lastSequence, candidateHash: expected.candidateHash }
  if (!/^[a-f0-9]{64}$/.test(captured.candidateHash)) throw new MotionMessageErrorV1('msg_7c7c569851')
  const verified = await readLatestVerifiedAgentRunCheckpointV1(captured.scope, captured.runId)
  if (!verified) throw new MotionMessageErrorV1('msg_b5911df669')
  const candidate = await parseCandidate(verified.resumePayload)
  const snapshot = verified.snapshot
  const stage = taskStage(snapshot)
  const step = `motion-drama:${stage}`
  if (candidate.projectId !== captured.scope.projectId || candidate.worldId !== captured.scope.worldId || candidate.workId !== captured.scope.workId
    || candidate.stage !== stage || candidate.candidateHash !== captured.candidateHash || snapshot.projection.generation !== captured.generation) throw new MotionMessageErrorV1('msg_9d484069ab')
  if (!authority && snapshot.projection.state === 'awaiting_confirmation' && snapshot.projection.steps[step]?.candidateHash === captured.candidateHash) return { snapshot, candidate }
  if (snapshot.projection.lastSequence !== captured.lastSequence || !['running', 'paused', 'recovering'].includes(snapshot.projection.state)) throw new MotionMessageErrorV1('msg_4e85c7a7fb')
  await assertTaskHasNoFrozenAdoption(captured.scope, snapshot)
  await candidateFresh(captured.scope, candidate)
  const checkpointHash = verified.checkpoint.checkpointHash
  return withAgentRunMutationLockV1(captured.runId, () => db.transaction('rw', agentRunScopeTransactionTablesV1(captured.runId,
    db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints, db.agentRunArtifacts, db.agentConversations, db.agentEvents,
    db.adaptationProjects, db.adaptationSourceUnits, db.outlineNodes, db.chapters, db.storyCores,
    db.motionDramaProductions,
  ), async transaction => {
    const latestCheckpoint = await readLatestVerifiedAgentRunCheckpointV1(captured.scope, captured.runId)
    if (!latestCheckpoint || latestCheckpoint.checkpoint.checkpointHash !== checkpointHash) throw new SfProjectCopyError("/source_7e52f1e662236e2d043b047a", '[motion-drama-task] 恢复依据已变化')
    let current = latestCheckpoint.snapshot
    if (taskStage(current) !== stage || current.projection.generation !== captured.generation) throw new MotionMessageErrorV1('msg_ffbb176ad5')
    taskWaitControl(current, await taskChannelEvents(captured.scope))
    if (!authority && current.projection.state === 'awaiting_confirmation' && current.projection.steps[step]?.candidateHash === candidate.candidateHash) return { snapshot: current, candidate }
    if (current.projection.lastSequence !== captured.lastSequence || !['running', 'paused', 'recovering'].includes(current.projection.state)) {
      throw new MotionMessageErrorV1('msg_7a1b0776ac')
    }
    await assertTaskHasNoFrozenAdoption(captured.scope, current)
    await candidateFresh(captured.scope, candidate)
    return Dexie.waitFor((async () => {
      if (authority) await authority.assertCommitAuthority(transaction)
      if (current.projection.state !== 'running') current = await resumeVerifiedAgentRunCheckpointInTransactionV1(latestCheckpoint, transaction)
      const activeStep = current.projection.steps[step]
      if (!activeStep || activeStep.status !== 'running' || activeStep.candidateHash) throw new MotionMessageErrorV1('msg_41b2de0a1a')
      const event = parseAgentRunEventV1({ version: 1, runId: captured.runId, sequence: current.projection.lastSequence + 1,
        generation: current.projection.generation, projectId: current.run.projectId, worldGroupId: current.run.worldGroupId ?? null,
        contractHash: current.run.contractHash, type: 'candidate.persisted', createdAt: Date.now(), payload: { stepId: step, attempt: activeStep.attempt, candidateHash: candidate.candidateHash, requiresConfirmation: true } })
      const recovered = await appendPrivilegedAgentRunEventInTransactionV1(current, event, undefined, transaction)
      if (authority) {
        const conversation = await getOrCreateAgentConversation({ projectId: captured.scope.projectId, scope: captured.scope,
          worldGroupId: null, purpose: 'motion-drama-tasks', title: '漫剧素材任务记录' }, transaction)
        const payload: MotionCandidateRecoveryV1 = { version: 1, kind: 'motion-drama-candidate-recovery', operationId: authority.operationId,
          runId: captured.runId, generation: captured.generation, recoveredSequence: event.sequence, checkpointHash, candidateHash: candidate.candidateHash, stage }
        await appendAgentEvent({ projectId: captured.scope.projectId, conversationId: conversation.id!, scope: captured.scope, durableRunId: captured.runId,
          kind: 'message', role: 'user', content: getProjectCopy().text('/source_cfb59c17c1833fcfda45225e'), payload }, transaction)
        await authority.assertCommitAuthority(transaction)
      }
      return { snapshot: recovered, candidate }
    })())
  }))
}
