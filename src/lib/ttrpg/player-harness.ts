import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import { parseStructuredOutputV1, StructuredOutputPipelineErrorV1 } from '../agent/structured-output-pipeline';
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { estimateTokens } from '../ai/context-budget'
import { assertTtrpgCompleteContextV1 } from './prompt-context'
import { computeKnownCostUsd } from '../ai/usage-log'
import { createAgentSkillExecutionBindingV1 } from '../agent/execution-binding'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import { createContextManifestFromAssemblyV1 } from '../agent/run/context-manifest'
import { recordCreationModelRequestV1, recordCreationModelResponseV1, recordUnavailableCreationResponseV1 } from '../agent/run/creation-response-evidence'
import {
  appendAgentRunEventV1,
  appendRuntimeCandidateAdoptedV1,
  createAgentRunV1,
  readInstanceAgentRunV1,
  type AgentRunSnapshotV1,
} from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import {
  assertTtrpgPlayerRuntimeHarnessFreshV1,
  captureTtrpgPlayerRuntimeHarnessBoundaryV1,
} from '../agent/run/runtime-scope'
import { createVerificationReceiptV1 } from '../agent/run/verification-receipt'
import { hashStateJson } from '../product/runtime-core'
import { assembleContext } from '../registry/assemble-context'
import {
  commitTtrpgPlayerActionFromHarnessV1,
  readProductRuntimeState,
} from './runtime-api'
import type {
  AIConfig,
  ChatMessage,
  ProductRuntimeEvent,
  TtrpgRuntimeModelEvidenceV1,
  WorkspaceScope,
} from '../types'
import { loadTtrpgPlayerRuntimeViewV1, type TtrpgPlayerRuntimeViewV1 } from './player-context'
import { assertReviewedTtrpgCandidateV1, rejectReviewedTtrpgCandidateV1,
  type TtrpgCandidateAdoptionV1, type TtrpgCandidateAuthorityV1, type TtrpgCandidateReviewV1 } from './decision-harness'

export const TTRPG_PLAYER_RUNTIME_STEP_ID_V1 = 'ttrpg:player-action-candidate' as const
export const TTRPG_PLAYER_RUNTIME_VERIFIER_SET_V1 = 'ttrpg-player-runtime-terminal-v1' as const

export interface TtrpgPlayerActionCandidateV1 {
  schema: 'storyforge.ttrpg-player-action-candidate'
  version: 1
  portable: false
  runId: number
  productRuntimeSessionId: number
  baseSequence: number
  stateHash: string
  visibilityHash: string
  releaseHash: string
  contextManifestHash: string
  coordinatorKey: string
  seatKey: string
  actorKey: string
  viewerKey: string
  controller: 'ai' | 'hybrid'
  activation: 'manual' | 'initiative' | 'natural' | 'pooled'
  requiresHumanConfirmation: boolean
  actionKey: string
  actionName: string
  targetKey: string | null
  targetName: string | null
  defaultDifficulty: number | null
  approach: string
  spokenIntent: string | null
  modelEvidence: TtrpgRuntimeModelEvidenceV1
  modelCalls: TtrpgRuntimeModelEvidenceV1[]
  repairEvidence?: {
    initialIssue: string
    initialOutputHash: string
    repairedOutputHash: string
  }
  candidateHash: string
}

type RunAI = (messages: ChatMessage[], signal?: AbortSignal) => Promise<string>

function fail(message: string): never { throw new Error(`[ttrpg-player-harness] ${message}`) }
function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${label}必须是对象`)
  return value as Record<string, unknown>
}
function exact(value: Record<string, unknown>, keys: readonly string[], label: string): void {
  if (Object.keys(value).length !== keys.length || Object.keys(value).some(key => !keys.includes(key))) {
    fail(`${label}字段不在允许闭集`)
  }
}
function parseJson(output: string): Record<string, unknown> {
  try {
    return parseStructuredOutputV1({
      raw: output,
      contract: { version: 1, schemaId: 'storyforge.ttrpg-player-output', target: 'runtime-candidate',
        root: 'object', maxChars: 100_000, allowedRootFields: ['actionKey', 'targetKey', 'approach', 'spokenIntent'],
        requiredRootFields: ['actionKey', 'targetKey', 'approach', 'spokenIntent'], unknownRootFieldMessage: '模型输出字段不在允许闭集' },
      parse: value => record(value, '模型输出'),
    });
  } catch (error) {
    if (error instanceof StructuredOutputPipelineErrorV1
      && error.evidence.issues.some(issue => issue.category === 'parse')) fail('模型输出不是有效 JSON');
    throw error;
  }
}
function boundedText(value: unknown, label: string, maximum: number, nullable = false): string | null {
  if (nullable && value == null) return null
  if (typeof value !== 'string') fail(`${label}必须是文本${nullable ? '或 null' : ''}`)
  const parsed = value.trim().normalize('NFC')
  if (!parsed || parsed.length > maximum) fail(`${label}无效`)
  return parsed
}

function messages(objective: string, context: string): ChatMessage[] {
  return [{
    role: 'system',
    content: [
      '你是 StoryForge 的隔离 AI 玩家行动提议器，只扮演上下文 seat.actorKey 对应的一个玩家角色。',
      '你只能从 projection.availableActions 选择 actionKey，只能选择 projection.actors 中按行动 target 允许的可见目标。',
      'target=scene 的行动（例如调查或克服）必须输出真正的 JSON null，不能把 sceneKey、地点名、物件名或字符串“null”填入 targetKey。target=self 使用当前 actorKey；单体角色行动才使用合法目标的 actorKey。',
      '你不能读取或猜测 KP 秘密、未探索场景、未发现线索、其他角色私密目标；不能替其他真人角色说话、决定或描述内心。',
      '你只提出行动意图，不生成骰点、难度、修正、成功失败、伤害、资源/状态变化、奖励、线索发现、场景推进或世界事实。',
      'approach 说明角色尝试怎么做；spokenIntent 只允许该角色自己当下说出的一句话，无台词时为 null。',
      '只输出严格 JSON，不要 Markdown、解释或额外字段：',
      '{"actionKey":"availableActions 中的 key","targetKey":null,"approach":"角色要尝试的做法","spokenIntent":null}',
    ].join('\n'),
  }, { role: 'user', content: `【行动目标】${objective}\n\n【冻结单角色玩家上下文】\n${context}` }]
}

function parseDraft(output: string, view: TtrpgPlayerRuntimeViewV1) {
  const source = parseJson(output)
  exact(source, ['actionKey', 'targetKey', 'approach', 'spokenIntent'], 'AI 玩家候选')
  const actionKey = boundedText(source.actionKey, 'actionKey', 200)!
  const targetKey = source.targetKey == null ? null : boundedText(source.targetKey, 'targetKey', 200)!
  const approach = boundedText(source.approach, 'approach', 4_000)!
  const spokenIntent = boundedText(source.spokenIntent, 'spokenIntent', 2_000, true)
  const action = view.projection.availableActions.find(item => item.actionKey === actionKey)
    ?? fail('actionKey 不在当前玩家可用行动闭集')
  const actor = view.projection.actors.find(item => item.actorKey === view.seat.actorKey)
    ?? fail('玩家投影缺少本席位角色')
  const target = targetKey == null ? null : view.projection.actors.find(item => item.actorKey === targetKey)
    ?? fail('targetKey 不在玩家可见当前场景角色中')
  if (action.target === 'self' && targetKey !== actor.actorKey) fail('自身行动必须以本角色为 targetKey')
  if (action.target === 'scene' && targetKey != null) fail('场景行动的 targetKey 必须为 null')
  if (action.target === 'single-ally'
    && (!target || target.actorKey === actor.actorKey || target.role !== 'player')) fail('友方单体行动目标无效')
  if (action.target === 'single-enemy' && (!target || target.role !== 'npc')) fail('敌方单体行动目标无效')
  if (/(?:掷|骰|d\d+|dc\s*\d+|难度\s*\d+|成功|失败|伤害\s*\d+|获得\s*\d+|失去\s*\d+)/iu.test(approach)) {
    fail('approach 夹带骰点、难度或尚未结算的机械结果')
  }
  return {
    actionKey: action.actionKey,
    actionName: action.name,
    targetKey,
    targetName: target?.name ?? null,
    defaultDifficulty: action.defaultDifficulty,
    approach,
    spokenIntent,
  }
}

export function evaluateTtrpgPlayerCandidateOutputV1(
  output: string,
  view: TtrpgPlayerRuntimeViewV1,
): { accepted: true; draft: ReturnType<typeof parseDraft> } | { accepted: false; reason: string } {
  try { return { accepted: true, draft: parseDraft(output, view) } }
  catch (error) { return { accepted: false, reason: error instanceof Error ? error.message : String(error) } }
}

function contract(input: {
  objective: string
  boundary: Awaited<ReturnType<typeof captureTtrpgPlayerRuntimeHarnessBoundaryV1>>
  runtimeBindingHash: string
  requiresHumanConfirmation: boolean
}) {
  const skill = getAgentSkillV1('prose.ttrpg-player-intent')
  const authorityCriterion = input.requiresHumanConfirmation
    ? { id: 'runtime.human-confirmed', kind: 'author-confirmed' as const, required: true }
    : { id: 'runtime.ai-seat-authorized', kind: 'deterministic-check' as const, required: true }
  return {
    version: 1 as const,
    objective: input.objective,
    workflowKind: 'direct-generation' as const,
    scope: input.boundary.scope,
    permissions: { contextSourceKeys: ['ttrpgPlayerRuntime'], writeTargets: [] },
    runtimeBindingHash: input.runtimeBindingHash,
    executionBindings: [{ stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(skill) }],
    budget: { maxModelCalls: 2, maxToolCalls: 0, maxInputTokens: 30_000, maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens) * 2, maxAttemptsPerStep: 2 },
    acceptance: [
      { id: 'runtime.player-candidate', kind: 'output-present' as const, required: true },
      { id: 'runtime.player-freshness', kind: 'deterministic-check' as const, required: true },
      authorityCriterion,
      { id: 'runtime.rulepack-commit', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'runtime.player-terminal', kind: 'terminal' as const,
      verifier: TTRPG_PLAYER_RUNTIME_VERIFIER_SET_V1,
      criterionIds: ['runtime.player-candidate', 'runtime.player-freshness', authorityCriterion.id, 'runtime.rulepack-commit'],
    }],
    failurePolicy: { onProtocolError: 'retry' as const, onVerificationFailure: 'fail' as const, onStaleInput: 'pause-for-author' as const },
  }
}

async function append(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: unknown,
  assertCommitAuthority?: TtrpgCandidateReviewV1['assertRunCommit'],
) {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    productRuntimeSessionId: snapshot.run.productRuntimeSessionId ?? fail('运行时事件缺少 Instance owner'),
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
    assertCommitAuthority,
  } as Parameters<typeof appendAgentRunEventV1>[0])
}

function repairable(error: unknown): boolean {
  return /不是有效 JSON|字段不在允许闭集|必须是文本|无效|targetKey 不在|actionKey 不在|targetKey 必须|自身行动必须/u.test(error instanceof Error ? error.message : String(error))
}
function repairPrompt(original: ChatMessage[], output: string, issue: string): ChatMessage[] {
  return [...original, { role: 'assistant', content: output }, {
    role: 'user',
    content: `上一次输出未通过协议校验：${issue.slice(0, 1_000)}。只修复为 actionKey、targetKey、approach、spokenIntent 四字段严格 JSON；不得添加结果或新事实。`,
  }]
}
function aggregateEvidence(calls: TtrpgRuntimeModelEvidenceV1[]): TtrpgRuntimeModelEvidenceV1 {
  const first = calls[0] ?? fail('AI 玩家缺少模型调用证据')
  const inputTokens = calls.reduce((sum, call) => sum + call.inputTokens, 0)
  const outputTokens = calls.reduce((sum, call) => sum + call.outputTokens, 0)
  const costs = calls.map(call => call.estimatedCostUsd)
  return {
    provider: first.provider, model: first.model,
    usageSource: calls.every(call => call.usageSource === 'provider') ? 'provider' : 'estimated',
    inputTokens, outputTokens, totalTokens: inputTokens + outputTokens,
    latencyMs: calls.reduce((sum, call) => sum + call.latencyMs, 0),
    estimatedCostUsd: costs.every((cost): cost is number => cost != null)
      ? costs.reduce((sum, cost) => sum + cost, 0) : null,
  }
}

export async function generateTtrpgPlayerActionCandidateV1(input: TtrpgCandidateAuthorityV1 & {
  scope: WorkspaceScope
  productRuntimeSessionId: number
  actorKey: string
  objective: string
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  onRunCreated?: (runId: number) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: TtrpgPlayerActionCandidateV1 }> {
  const objective = input.objective.trim()
  if (!objective) fail('行动目标无效')
  if (!input.runAI && !input.aiConfig) fail('缺少 AI 配置')
  const view = await loadTtrpgPlayerRuntimeViewV1(input)
  const requiresHumanConfirmation = input.requireHumanConfirmation === true || view.seat.requiresHumanConfirmation
  const skill = getAgentSkillV1('prose.ttrpg-player-intent')
  const boundary = await captureTtrpgPlayerRuntimeHarnessBoundaryV1(input)
  const resolvedConfig = input.aiConfig ? resolveRequestConfig(input.aiConfig, {
    category: 'runtime.ttrpg-player', projectId: input.scope.projectId, contextOverflowPolicy: 'reject',
  }) : null
  const modelIdentity = input.runAI
    ? { provider: 'test-adapter', model: 'injected', transport: 'chat-v1' }
    : { provider: resolvedConfig?.config.provider ?? fail('缺少 AI provider'), model: resolvedConfig?.config.model ?? fail('缺少 AI model'), transport: 'chat-v1' }
  const runtimeBindingHash = await hashCanonicalValue({
    executionBinding: createAgentSkillExecutionBindingV1(skill), modelIdentity,
  })
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
    worldGroupId: boundary.scope.worldGroupId,
    contract: contract({ objective, boundary, runtimeBindingHash, requiresHumanConfirmation }),
  })
  let activeAttempt: 1 | 2 = 1
  try {
    await input.onRunCreated?.(snapshot.run.id)
    snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1 })
    snapshot = await append(input.scope, snapshot, 'step.started', { stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1, attempt: 1 })
    const assembled = await assembleContext({
      projectId: input.scope.projectId, scope: input.scope,
      worldGroupId: boundary.scope.worldGroupId,
      productRuntimeSessionId: input.productRuntimeSessionId,
      ttrpgPlayerActorKey: view.seat.actorKey,
      sourceKeys: ['ttrpgPlayerRuntime'],
      modelConfig: input.aiConfig, provider: input.aiConfig?.provider, model: input.aiConfig?.model,
      inputBudgetMaxTokens: 15_000,
    })
    if (!assembled.included.includes('ttrpgPlayerRuntime')) fail('正式 TTRPG 玩家上下文为空')
    assertTtrpgCompleteContextV1(assembled, 'ttrpgPlayerRuntime')
    await assertTtrpgPlayerRuntimeHarnessFreshV1({
      scope: input.scope, contractScope: snapshot.contract.scope, actorKey: view.seat.actorKey,
    })
    const manifest = await createContextManifestFromAssemblyV1({
      runId: snapshot.run.id, stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1, attempt: 1,
      projectId: input.scope.projectId, worldGroupId: boundary.scope.worldGroupId,
      declaredSourceKeys: ['ttrpgPlayerRuntime'], assembled,
      readerVersion: 'ttrpg-player-runtime-view-v2',
    })
    snapshot = await append(input.scope, snapshot, 'context.assembled', {
      stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1, attempt: 1, manifestHash: manifest.manifestHash,
    })
    const prompt = messages(objective, assembled.text)
    const call = async (attemptPrompt: ChatMessage[], attempt: 1 | 2) => {
      const prepared = await recordCreationModelRequestV1({ scope: input.scope, snapshot, stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1,
        attempt, contextManifestHash: manifest.manifestHash, messages: attemptPrompt })
      snapshot = prepared.snapshot
      snapshot = await append(input.scope, snapshot, 'model.requested', {
        stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1, attempt,
        bindingHash: await hashCanonicalValue({ runtimeBindingHash, manifestHash: manifest.manifestHash, messages: attemptPrompt }),
      })
      const chatResult: ChatResult = {}
      const startedAt = Date.now()
      let output: string
      try {
        if (input.assertModelAuthority) await input.assertModelAuthority(resolvedConfig?.config ?? fail('缺少真实模型连接'), snapshot.run.id)
        output = input.runAI ? await input.runAI(attemptPrompt, input.signal) : await chat(attemptPrompt, input.aiConfig!, {
            category: 'runtime.ttrpg-player', projectId: input.scope.projectId, contextOverflowPolicy: 'reject',
          }, input.signal, chatResult, undefined, resolvedConfig!)
      } catch (error) {
        const unavailable = await recordUnavailableCreationResponseV1({ snapshot, request: prepared.request, result: chatResult, error })
        snapshot = unavailable.snapshot
        throw unavailable.report
      }
      snapshot = await recordCreationModelResponseV1({ snapshot, request: prepared.request, raw: output, result: chatResult })
      const estimatedInputTokens = attemptPrompt.reduce((sum, message) => sum + estimateTokens(message.content), 0)
      const inputTokens = chatResult.usage?.inputTokens ?? estimatedInputTokens
      const outputTokens = chatResult.usage?.outputTokens ?? estimateTokens(output)
      const evidence: TtrpgRuntimeModelEvidenceV1 = {
        provider: modelIdentity.provider, model: modelIdentity.model,
        usageSource: chatResult.usage ? 'provider' : 'estimated', inputTokens, outputTokens,
        totalTokens: inputTokens + outputTokens, latencyMs: Math.max(0, Date.now() - startedAt),
        estimatedCostUsd: computeKnownCostUsd(modelIdentity.model, inputTokens, outputTokens),
      }
      snapshot = await append(input.scope, snapshot, 'model.responded', {
        stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1, attempt, outputHash: await hashCanonicalValue(output),
      })
      return { output, evidence }
    }
    const first = await call(prompt, 1)
    const calls = [first.evidence]
    let draft: ReturnType<typeof parseDraft>
    let repairEvidence: TtrpgPlayerActionCandidateV1['repairEvidence']
    try { draft = parseDraft(first.output, view) }
    catch (error) {
      if (!repairable(error)) throw error
      const issue = error instanceof Error ? error.message : String(error)
      snapshot = await append(input.scope, snapshot, 'step.failed', {
        stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1, attempt: 1,
        code: 'ttrpg-player-repairable-protocol', retryable: true, category: 'protocol', action: 'retry',
      })
      snapshot = await append(input.scope, snapshot, 'step.started', { stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1, attempt: 2 })
      activeAttempt = 2
      await assertTtrpgPlayerRuntimeHarnessFreshV1({
        scope: input.scope, contractScope: snapshot.contract.scope, actorKey: view.seat.actorKey,
      })
      const second = await call(repairPrompt(prompt, first.output, issue), 2)
      calls.push(second.evidence)
      draft = parseDraft(second.output, view)
      repairEvidence = {
        initialIssue: issue.slice(0, 1_000),
        initialOutputHash: await hashCanonicalValue(first.output),
        repairedOutputHash: await hashCanonicalValue(second.output),
      }
    }
    await assertTtrpgPlayerRuntimeHarnessFreshV1({ scope: input.scope, contractScope: snapshot.contract.scope, actorKey: view.seat.actorKey })
    const body = {
      schema: 'storyforge.ttrpg-player-action-candidate' as const,
      version: 1 as const, portable: false as const, runId: snapshot.run.id,
      ...boundary.scope.runtime,
      contextManifestHash: manifest.manifestHash,
      coordinatorKey: `ttrpg-player:${input.productRuntimeSessionId}:${boundary.scope.runtime.baseSequence}:${view.seat.actorKey}`,
      seatKey: view.seat.seatKey, actorKey: view.seat.actorKey, viewerKey: view.seat.viewerKey,
      controller: view.seat.controller, activation: view.seat.activation,
      requiresHumanConfirmation,
      ...draft,
      modelEvidence: aggregateEvidence(calls), modelCalls: calls,
      ...(repairEvidence ? { repairEvidence } : {}),
    }
    const candidate: TtrpgPlayerActionCandidateV1 = { ...body, candidateHash: await hashCanonicalValue(body) }
    snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
      stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1, attempt: repairEvidence ? 2 : 1,
      candidateHash: candidate.candidateHash,
      requiresConfirmation: candidate.requiresHumanConfirmation,
    })
    const saved = await createAgentRunCheckpointV1({
      scope: input.scope, runId: snapshot.run.id, productRuntimeSessionId: input.productRuntimeSessionId,
      resumePayload: candidate, expectedLastSequence: snapshot.projection.lastSequence,
    })
    return { snapshot: saved.snapshot, candidate }
  } catch (error) {
    const current = await readInstanceAgentRunV1(input.scope, snapshot.run.id)
    if (current.projection.steps[TTRPG_PLAYER_RUNTIME_STEP_ID_V1]?.status === 'running') {
      snapshot = await append(input.scope, current, 'step.failed', {
        stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1, attempt: activeAttempt,
        code: input.signal?.aborted ? 'ttrpg-player-cancelled' : 'ttrpg-player-generation-failed',
        retryable: false, category: input.signal?.aborted ? 'cancelled' : 'protocol', action: 'fail',
      })
    }
    if (!['failed', 'cancelled'].includes(snapshot.projection.state)) {
      await append(input.scope, snapshot, input.signal?.aborted ? 'run.cancelled' : 'run.failed',
        input.signal?.aborted ? { reason: 'ttrpg-player-cancelled' } : { code: 'ttrpg-player-generation-failed', retryable: false })
    }
    throw error
  }
}

function candidateBody(candidate: TtrpgPlayerActionCandidateV1) {
  const { candidateHash: _candidateHash, ...body } = candidate
  return body
}
function isCandidate(value: unknown): value is TtrpgPlayerActionCandidateV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const row = value as Partial<TtrpgPlayerActionCandidateV1>
  return row.schema === 'storyforge.ttrpg-player-action-candidate' && row.version === 1 && row.portable === false
    && Number.isInteger(row.runId) && Number.isInteger(row.productRuntimeSessionId) && Number.isInteger(row.baseSequence)
    && typeof row.stateHash === 'string' && typeof row.visibilityHash === 'string' && typeof row.releaseHash === 'string'
    && typeof row.contextManifestHash === 'string' && typeof row.coordinatorKey === 'string'
    && typeof row.seatKey === 'string' && typeof row.actorKey === 'string' && typeof row.viewerKey === 'string'
    && (row.controller === 'ai' || row.controller === 'hybrid') && typeof row.actionKey === 'string'
    && typeof row.approach === 'string' && typeof row.candidateHash === 'string'
}

export async function readTtrpgPlayerActionCandidateV1(input: Pick<TtrpgCandidateReviewV1, 'scope' | 'runId'>) {
  const saved = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId, { owner: 'instance' })
  if (!saved || !isCandidate(saved.resumePayload)) fail('运行缺少可恢复的 AI 玩家候选')
  const candidate = saved.resumePayload
  if (candidate.runId !== input.runId || await hashCanonicalValue(candidateBody(candidate)) !== candidate.candidateHash) {
    fail('候选哈希或运行绑定不匹配')
  }
  return { snapshot: saved.snapshot, candidate }
}

export async function adoptTtrpgPlayerActionCandidateV1(input: TtrpgCandidateAdoptionV1):
Promise<{ snapshot: AgentRunSnapshotV1; candidate: TtrpgPlayerActionCandidateV1; event: ProductRuntimeEvent; receiptHash: string }> {
  const saved = await readTtrpgPlayerActionCandidateV1(input)
  assertReviewedTtrpgCandidateV1(saved, input)
  const { candidate } = saved
  let { snapshot } = saved
  const priorAdoption = snapshot.events.find(event => event.type === 'runtime.candidate.adopted')
  let committed = await import('../db/schema').then(({ db }) => db.productRuntimeEvents.where('sessionId')
    .equals(candidate.productRuntimeSessionId).and(event => event.commandId === `ttrpg-ai-player:${candidate.runId}:${candidate.candidateHash.slice(0, 32)}`).first())
  if (!committed) {
    try {
      await assertTtrpgPlayerRuntimeHarnessFreshV1({
        scope: input.scope, contractScope: snapshot.contract.scope, actorKey: candidate.actorKey,
      })
      const currentView = await loadTtrpgPlayerRuntimeViewV1({
        scope: input.scope, productRuntimeSessionId: candidate.productRuntimeSessionId, actorKey: candidate.actorKey,
      })
      const revalidated = parseDraft(JSON.stringify({
        actionKey: candidate.actionKey, targetKey: candidate.targetKey,
        approach: candidate.approach, spokenIntent: candidate.spokenIntent,
      }), currentView)
      if (revalidated.defaultDifficulty !== candidate.defaultDifficulty) fail('候选默认难度已变化')
    } catch (error) {
      if (snapshot.projection.steps[TTRPG_PLAYER_RUNTIME_STEP_ID_V1]?.status === 'awaiting_confirmation') {
        snapshot = await append(input.scope, snapshot, 'candidate.staled', {
          stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1, candidateHash: candidate.candidateHash,
          reason: error instanceof Error ? error.message.slice(0, 1_000) : 'runtime-input-stale',
        }, input.assertRunCommit)
      }
      throw Object.assign(error instanceof Error ? error : new Error('AI 玩家候选已过期'), { snapshot })
    }
    const step = snapshot.projection.steps[TTRPG_PLAYER_RUNTIME_STEP_ID_V1]
    if (candidate.requiresHumanConfirmation) {
      if (step?.status === 'awaiting_confirmation') {
        snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
          stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1, candidateHash: candidate.candidateHash, decision: 'adopt',
        }, input.assertRunCommit)
      } else if (step?.confirmation !== 'adopt') fail('混合席位候选当前不等待真人确认')
    } else if (candidate.controller !== 'ai' || step?.status !== 'running') {
      fail('自动 AI 席位候选状态无效')
    }
    committed = await commitTtrpgPlayerActionFromHarnessV1({
      sessionId: candidate.productRuntimeSessionId, runId: candidate.runId, candidateHash: candidate.candidateHash,
      assertCurrentCommit: input.assertCurrentCommit,
    })
  }
  const payload = JSON.parse(committed.payloadJson) as Record<string, any>
  if (committed.type !== 'ttrpg.rule.action.resolved'
    || payload.result?.actorKey !== candidate.actorKey || payload.result?.actionKey !== candidate.actionKey
    || payload.result?.targetKey !== candidate.targetKey
    || payload.result?.actorAuthority?.candidateHash !== candidate.candidateHash
    || payload.result?.actorAuthority?.runId !== candidate.runId) {
    fail('已提交规则行动与 AI 玩家候选不一致')
  }
  const state = await readProductRuntimeState(candidate.productRuntimeSessionId, committed.sequence)
  const result = state.ttrpg?.product?.actionHistory.find(item => item.eventSequence === committed.sequence)
  if (!result || result.actorAuthority?.candidateHash !== candidate.candidateHash) fail('AI 玩家行动提交后状态验证失败')
  const stateHash = await hashStateJson(JSON.stringify(state))
  const adoptionHash = await hashCanonicalValue({
    candidateHash: candidate.candidateHash, eventId: committed.id,
    resultingSequence: committed.sequence, resultingStateHash: stateHash,
  })
  snapshot = await readInstanceAgentRunV1(input.scope, snapshot.run.id)
  if (!priorAdoption && !snapshot.events.some(event => event.type === 'runtime.candidate.adopted')) {
    snapshot = await appendRuntimeCandidateAdoptedV1({
      scope: input.scope, runId: snapshot.run.id, expectedLastSequence: snapshot.projection.lastSequence,
      assertCommitAuthority: input.assertRunCommit,
      payload: {
        stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1, candidateHash: candidate.candidateHash,
        adoptionHash, commandIds: [committed.commandId ?? fail('AI 玩家规则事件缺少 commandId')], baseSequence: candidate.baseSequence,
        resultingSequence: committed.sequence,
      },
    })
  }
  if (snapshot.projection.steps[TTRPG_PLAYER_RUNTIME_STEP_ID_V1]?.status !== 'succeeded') {
    snapshot = await append(input.scope, snapshot, 'step.succeeded', {
      stepId: TTRPG_PLAYER_RUNTIME_STEP_ID_V1,
      attempt: snapshot.projection.steps[TTRPG_PLAYER_RUNTIME_STEP_ID_V1]?.attempt ?? 1,
      outputHash: adoptionHash,
    }, input.assertRunCommit)
  }
  if (snapshot.projection.state !== 'verifying' && snapshot.projection.state !== 'completed') {
    snapshot = await append(input.scope, snapshot, 'verification.started', { verifierSetVersion: TTRPG_PLAYER_RUNTIME_VERIFIER_SET_V1 }, input.assertRunCommit)
  }
  if (snapshot.projection.state === 'completed') {
    return { snapshot, candidate, event: committed, receiptHash: snapshot.projection.terminalReceiptHash ?? fail('完成运行缺少回执') }
  }
  const authorityCriterionId = candidate.requiresHumanConfirmation ? 'runtime.human-confirmed' : 'runtime.ai-seat-authorized'
  const receipt = await createVerificationReceiptV1({
    version: 1, runId: snapshot.run.id, generation: snapshot.projection.generation,
    contractHash: snapshot.run.contractHash, contextManifestHashes: [candidate.contextManifestHash],
    candidateHashes: [candidate.candidateHash], adoptionEventIds: [], postStateHash: stateHash,
    verifierSetVersion: TTRPG_PLAYER_RUNTIME_VERIFIER_SET_V1,
    criteria: [
      { id: 'runtime.player-candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: 'runtime.player-freshness', status: 'passed', evidenceRefs: [`base:${candidate.baseSequence}:${candidate.stateHash}`] },
      { id: authorityCriterionId, status: 'passed', evidenceRefs: [`seat:${candidate.seatKey}:${candidate.controller}`] },
      { id: 'runtime.rulepack-commit', status: 'passed', evidenceRefs: [`sim-event:${committed.id ?? committed.sequence}`] },
    ],
    acceptedAt: Date.now(),
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash }, input.assertRunCommit)
  return { snapshot, candidate, event: committed, receiptHash: receipt.receiptHash }
}

export async function rejectTtrpgPlayerActionCandidateV1(input: TtrpgCandidateReviewV1 & { note?: string }): Promise<AgentRunSnapshotV1> {
  const saved = await readTtrpgPlayerActionCandidateV1(input)
  return rejectReviewedTtrpgCandidateV1(input, saved, TTRPG_PLAYER_RUNTIME_STEP_ID_V1, input.note?.trim().slice(0, 1_000) || '真人玩家拒绝 AI 行动建议')
}
