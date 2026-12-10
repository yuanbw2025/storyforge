import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { prepareRegisteredContextLocale } from '../../../i18n/registered-context'
import { requireFixedBudgetValueV1 } from '../finite-budget'
import type {
  AgentRunContractV1,
  AgentRunEventTypeV1,
  AgentRunProjectionV1,
  WorkspaceScope,
} from '../../types'
import {
  AGENT_READ_CONTEXT_SOURCE_KEYS,
  AGENT_READ_TOOLS,
} from '../tool-registry'
import type { AgentToolExecutionContext } from '../types'
import {
  resolveReadOnlyAgentLimits,
  runReadOnlyAgent,
  resolveReadOnlyAgentLocaleV1,
  type ReadOnlyAgentExecutionSummary,
  type ReadOnlyAgentExecutionTrace,
  type ReadOnlyAgentLimits,
  type ReadOnlyAgentResult,
  type RunReadOnlyAgentInput,
} from '../runner'
import {
  beginAgentRunRecoveryV1,
  completeAgentRunRecoveryV1,
  createAgentRunCheckpointV1,
  readLatestVerifiedAgentRunCheckpointV1,
} from './checkpoint'
import { acceptAgentRunContractV1 } from './contract'
import {
  appendAgentRunEventV1,
  createAgentRunV1,
  readAgentRunV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { hashCanonicalValue } from './hash'

export const READ_ONLY_AGENT_DURABLE_STEP_ID_V1 = 'read-only-audit'
export const READ_ONLY_AGENT_DURABLE_ADAPTER_VERSION_V1 = 'read-only-durable-v1'

const RESULT_KIND = 'read-only-agent-result'
const DEFAULT_MAX_ATTEMPTS = 3
const HARD_MAX_ATTEMPTS = 5

export interface ReadOnlyAgentExecutionBindingV1 {
  provider: string
  model: string
  adapterVersion: string
  capabilityProfileHash?: string
  reasoningEffort?: string
}

export interface ReadOnlyAgentDurableBoundaryV1 {
  type: AgentRunEventTypeV1
  runId: number
  sequence: number
}

export interface DurableReadOnlyAgentResultV1 {
  runId: number
  stepId: typeof READ_ONLY_AGENT_DURABLE_STEP_ID_V1
  resumed: boolean
  execution: ReadOnlyAgentExecutionSummary
  liveResult: ReadOnlyAgentResult | null
  projection: AgentRunProjectionV1
}

export interface RunDurableReadOnlyAgentInputV1 extends Omit<
  RunReadOnlyAgentInput,
  'context' | 'executionTrace'
> {
  scope: WorkspaceScope
  worldGroupId: number | null
  context: AgentToolExecutionContext
  executionBinding: ReadOnlyAgentExecutionBindingV1
  runId?: number
  maxAttemptsPerStep?: number
  now?: () => number
  onDurableBoundary?: (boundary: ReadOnlyAgentDurableBoundaryV1) => void | Promise<void>
}

interface ReadOnlyAgentResultCheckpointV1 extends ReadOnlyAgentExecutionSummary {
  version: 1
  kind: typeof RESULT_KIND
  stepId: typeof READ_ONLY_AGENT_DURABLE_STEP_ID_V1
  attempt: number
}

function clampAttempts(value: number | undefined): number {
  if (!Number.isFinite(value) || value == null) return DEFAULT_MAX_ATTEMPTS
  return Math.max(1, Math.min(HARD_MAX_ATTEMPTS, Math.floor(value)))
}

function nonEmptyBindingValue(value: string, field: string): string {
  const normalized = value.trim()
  if (!normalized || normalized.length > 160) throw ((sfErrorP04) => new SfProjectCopyError("/source_b5db83de2fe4c78c60ae9740", `${sfErrorP04} 必须是 1-160 字符`, {p0: sfErrorP04}))(`${(field)}`)
  return normalized
}

function normalizeExecutionBinding(
  binding: ReadOnlyAgentExecutionBindingV1,
): ReadOnlyAgentExecutionBindingV1 {
  return {
    provider: nonEmptyBindingValue(binding.provider, 'executionBinding.provider'),
    model: nonEmptyBindingValue(binding.model, 'executionBinding.model'),
    adapterVersion: nonEmptyBindingValue(binding.adapterVersion, 'executionBinding.adapterVersion'),
    ...(binding.capabilityProfileHash
      ? { capabilityProfileHash: nonEmptyBindingValue(binding.capabilityProfileHash, 'executionBinding.capabilityProfileHash') }
      : {}),
    ...(binding.reasoningEffort
      ? { reasoningEffort: nonEmptyBindingValue(binding.reasoningEffort, 'executionBinding.reasoningEffort') }
      : {}),
  }
}

export function buildReadOnlyAgentRunContractV1(input: {
  goal: string
  projectId: number
  worldGroupId: number | null
  limits?: Partial<ReadOnlyAgentLimits>
  maxAttemptsPerStep?: number
  runtimeBindingHash: string
}): AgentRunContractV1 {
  const objective = input.goal.trim()
  if (!objective) throw new SfProjectCopyError("/source_0cdec70c60f2e5a06a304f87", 'Agent 目标不能为空')
  if (!/^[0-9a-f]{64}$/u.test(input.runtimeBindingHash)) {
    throw new SfProjectCopyError("/source_fa2a57050c238f196e165ef6", 'runtimeBindingHash 必须是 SHA-256')
  }
  const limits = resolveReadOnlyAgentLimits(input.limits)
  return {
    version: 1,
    objective,
    workflowKind: 'read-only-audit',
    scope: {
      projectId: input.projectId,
      worldGroupId: input.worldGroupId,
    },
    permissions: {
      contextSourceKeys: [...AGENT_READ_CONTEXT_SOURCE_KEYS],
      writeTargets: [],
    },
    runtimeBindingHash: input.runtimeBindingHash,
    budget: {
      maxModelCalls: limits.maxSteps,
      maxToolCalls: limits.maxToolCalls,
      // Historical token fields record forecasts; Runner measures usage without a local token ceiling.
      maxInputTokens: limits.maxTotalTokens,
      maxOutputTokens: limits.maxTotalTokens,
      maxAttemptsPerStep: clampAttempts(input.maxAttemptsPerStep),
      maxToolResultTokens: limits.maxToolResultTokens,
      maxProtocolErrors: limits.maxProtocolErrors,
    },
    acceptance: [{ id: 'readonly.output', kind: 'output-present', required: true }],
    verificationPlan: [{
      id: 'readonly.terminal',
      kind: 'terminal',
      verifier: 'read-only-terminal-v1',
      criterionIds: ['readonly.output'],
    }],
    failurePolicy: {
      onProtocolError: limits.maxProtocolErrors > 0 ? 'retry' : 'fail',
      onVerificationFailure: 'fail',
      onStaleInput: 'restart-step',
    },
  }
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value)
  return actual.length === keys.length && actual.every(key => keys.includes(key))
}

function readCount(value: unknown, field: string): number {
  if (!Number.isInteger(value) || Number(value) < 0) throw ((sfErrorP03) => new SfProjectCopyError("/source_6bc1458ac1d6445b8c3294a0", `${sfErrorP03} 不是非负整数`, {p0: sfErrorP03}))(`${(field)}`)
  return Number(value)
}

function parseResultCheckpoint(value: unknown): ReadOnlyAgentResultCheckpointV1 | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const keys = [
    'version', 'kind', 'stepId', 'attempt', 'status', 'answer', 'steps',
    'toolCalls', 'totalTokens', 'toolResultTokens',
  ] as const
  if (!exactKeys(record, keys)) throw new SfProjectCopyError("/source_73ffaa1b8a8c34008aa73b11", '只读 Agent 检查点字段不合法')
  if (record.version !== 1 || record.kind !== RESULT_KIND) return null
  if (record.stepId !== READ_ONLY_AGENT_DURABLE_STEP_ID_V1) {
    throw new SfProjectCopyError("/source_ddba037d91bcc16a101c09c4", '只读 Agent 检查点 stepId 不匹配')
  }
  if (record.status !== 'completed') throw new SfProjectCopyError("/source_35c07e52c7d8366d7a79557f", '只读 Agent 结果检查点不是成功执行结果')
  if (typeof record.answer !== 'string' || !record.answer) {
    throw new SfProjectCopyError("/source_e445f8445e4cea18fc3e8632", '只读 Agent 检查点 answer 缺失或超出上限')
  }
  return {
    version: 1,
    kind: RESULT_KIND,
    stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1,
    attempt: readCount(record.attempt, 'checkpoint.attempt'),
    status: 'completed',
    answer: record.answer,
    steps: readCount(record.steps, 'checkpoint.steps'),
    toolCalls: readCount(record.toolCalls, 'checkpoint.toolCalls'),
    totalTokens: readCount(record.totalTokens, 'checkpoint.totalTokens'),
    toolResultTokens: readCount(record.toolResultTokens, 'checkpoint.toolResultTokens'),
  }
}

function checkpointFromSummary(
  summary: ReadOnlyAgentExecutionSummary,
  attempt: number,
): ReadOnlyAgentResultCheckpointV1 {
  if (summary.status !== 'completed' || !summary.answer) {
    throw new SfProjectCopyError("/source_08a50e57b2400c87e566c287", '只有模型按协议返回 final 后才能持久化只读 Agent 结果')
  }

  return {
    version: 1,
    kind: RESULT_KIND,
    stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1,
    attempt,
    ...summary,
  }
}

function assertContextScope(input: RunDurableReadOnlyAgentInputV1): AgentToolExecutionContext {
  if (input.context.projectId !== input.scope.projectId) {
    throw new SfProjectCopyError("/source_9c8a6f9c7fbdc2c7ac2e2757", 'Agent context.projectId 与 WorkspaceScope 不一致')
  }
  if (input.context.scope && (
    input.context.scope.projectId !== input.scope.projectId
    || input.context.scope.worldId !== input.scope.worldId
    || input.context.scope.workId !== input.scope.workId
  )) throw new SfProjectCopyError("/source_5075dae9b40e68527bdeb8c7", 'Agent context.scope 与 durable WorkspaceScope 不一致')
  if (
    Object.prototype.hasOwnProperty.call(input.context, 'worldGroupId')
    && input.context.worldGroupId !== undefined
    && input.context.worldGroupId !== input.worldGroupId
  ) throw new SfProjectCopyError("/source_5c517483879a204974eef0fc", 'Agent context.worldGroupId 与 durable run 不一致')
  return {
    ...input.context,
    projectId: input.scope.projectId,
    scope: input.scope,
    worldGroupId: input.worldGroupId,
  }
}

function summaryFromCheckpoint(
  checkpoint: ReadOnlyAgentResultCheckpointV1,
): ReadOnlyAgentExecutionSummary {
  return {
    status: checkpoint.status,
    answer: checkpoint.answer,
    steps: checkpoint.steps,
    toolCalls: checkpoint.toolCalls,
    totalTokens: checkpoint.totalTokens,
    toolResultTokens: checkpoint.toolResultTokens,
  }
}

function result(input: {
  snapshot: AgentRunSnapshotV1
  resumed: boolean
  execution: ReadOnlyAgentExecutionSummary
  liveResult: ReadOnlyAgentResult | null
}): DurableReadOnlyAgentResultV1 {
  return {
    runId: input.snapshot.run.id,
    stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1,
    resumed: input.resumed,
    execution: input.execution,
    liveResult: input.liveResult,
    projection: input.snapshot.projection,
  }
}

function terminalResource(status: ReadOnlyAgentExecutionSummary['status']):
  'model-calls' | 'tool-calls' | 'input-tokens' | null {
  if (status === 'max_steps') return 'model-calls'
  if (status === 'max_tool_calls') return 'tool-calls'
  if (status === 'token_budget') return 'input-tokens'
  return null
}

async function notifyBoundary(
  callback: RunDurableReadOnlyAgentInputV1['onDurableBoundary'],
  snapshot: AgentRunSnapshotV1,
  type: AgentRunEventTypeV1,
): Promise<void> {
  await callback?.({
    type,
    runId: snapshot.run.id,
    sequence: snapshot.projection.lastSequence,
  })
}

async function recoverCachedResult(input: {
  request: RunDurableReadOnlyAgentInputV1
  snapshot: AgentRunSnapshotV1
  checkpoint: ReadOnlyAgentResultCheckpointV1
}): Promise<DurableReadOnlyAgentResultV1> {
  let snapshot = input.snapshot
  const step = snapshot.projection.steps[READ_ONLY_AGENT_DURABLE_STEP_ID_V1]
  if (!step || step.attempt !== input.checkpoint.attempt) {
    throw new SfProjectCopyError("/source_925fb4915c3edb94c5324b24", '只读 Agent 结果检查点与当前 attempt 不匹配')
  }
  const lastEvent = snapshot.events[snapshot.events.length - 1]
  const alreadyWaitingForVerifier = snapshot.projection.state === 'paused'
    && step.status === 'succeeded'
    && lastEvent?.type === 'run.paused'
    && lastEvent.payload.reason === 'awaiting_terminal_verification'
  if (!alreadyWaitingForVerifier) {
    if (snapshot.projection.state === 'running') {
      snapshot = await appendAgentRunEventV1({
        scope: input.request.scope,
        runId: snapshot.run.id,
        type: 'run.paused',
        payload: { reason: 'interrupted_after_result_checkpoint', recoverable: true },
        expectedLastSequence: snapshot.projection.lastSequence,
        now: input.request.now?.(),
      })
      await notifyBoundary(input.request.onDurableBoundary, snapshot, 'run.paused')
    }
    if (snapshot.projection.state === 'paused' || snapshot.projection.state === 'recovering') {
      const wasRecovering = snapshot.projection.state === 'recovering'
      const plan = await beginAgentRunRecoveryV1({
        scope: input.request.scope,
        runId: snapshot.run.id,
        expectedLastSequence: snapshot.projection.lastSequence,
        now: input.request.now?.(),
      })
      snapshot = plan.snapshot
      if (!wasRecovering) await notifyBoundary(input.request.onDurableBoundary, snapshot, 'recovery.started')
      snapshot = await completeAgentRunRecoveryV1({
        scope: input.request.scope,
        runId: snapshot.run.id,
        checkpointHash: plan.checkpointHash,
        expectedLastSequence: snapshot.projection.lastSequence,
        now: input.request.now?.(),
      })
      await notifyBoundary(input.request.onDurableBoundary, snapshot, 'recovery.completed')
    }
    const recoveredStep = snapshot.projection.steps[READ_ONLY_AGENT_DURABLE_STEP_ID_V1]
    if (recoveredStep?.status === 'running') {
      snapshot = await appendAgentRunEventV1({
        scope: input.request.scope,
        runId: snapshot.run.id,
        type: 'step.succeeded',
        payload: {
          stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1,
          attempt: input.checkpoint.attempt,
          outputHash: await hashCanonicalValue(input.checkpoint.answer),
        },
        expectedLastSequence: snapshot.projection.lastSequence,
        now: input.request.now?.(),
      })
      await notifyBoundary(input.request.onDurableBoundary, snapshot, 'step.succeeded')
    } else if (recoveredStep?.status !== 'succeeded') {
      throw ((sfErrorP02) => new SfProjectCopyError("/source_085fd240fb29596268715793", `只读 Agent 结果恢复遇到不可接受的步骤状态 ${sfErrorP02}`, {p0: sfErrorP02}))(`${(recoveredStep?.status ?? 'missing')}`)
    }
    if (snapshot.projection.state === 'running') {
      snapshot = await appendAgentRunEventV1({
        scope: input.request.scope,
        runId: snapshot.run.id,
        type: 'run.paused',
        payload: { reason: 'awaiting_terminal_verification', recoverable: true },
        expectedLastSequence: snapshot.projection.lastSequence,
        now: input.request.now?.(),
      })
      await notifyBoundary(input.request.onDurableBoundary, snapshot, 'run.paused')
    }
  }
  return result({
    snapshot,
    resumed: true,
    execution: summaryFromCheckpoint(input.checkpoint),
    liveResult: null,
  })
}

async function prepareAttempt(input: {
  request: RunDurableReadOnlyAgentInputV1
  snapshot: AgentRunSnapshotV1
}): Promise<{ snapshot: AgentRunSnapshotV1; attempt: number }> {
  let snapshot = input.snapshot
  if (snapshot.projection.state === 'recovering') {
    const plan = await beginAgentRunRecoveryV1({
      scope: input.request.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      now: input.request.now?.(),
    })
    snapshot = await completeAgentRunRecoveryV1({
      scope: input.request.scope,
      runId: snapshot.run.id,
      checkpointHash: plan.checkpointHash,
      expectedLastSequence: snapshot.projection.lastSequence,
      now: input.request.now?.(),
    })
    await notifyBoundary(input.request.onDurableBoundary, snapshot, 'recovery.completed')
  }
  if (snapshot.projection.state !== 'planned' && snapshot.projection.state !== 'running') {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_7f18ef88bf907c5fbc34e721", `只读 Agent run 当前状态 ${sfErrorP0} 不能执行`, {p0: sfErrorP0}))(`${(snapshot.projection.state)}`)
  }

  let step = snapshot.projection.steps[READ_ONLY_AGENT_DURABLE_STEP_ID_V1]
  if (!step) {
    snapshot = await appendAgentRunEventV1({
      scope: input.request.scope,
      runId: snapshot.run.id,
      type: 'step.scheduled',
      payload: { stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1 },
      expectedLastSequence: snapshot.projection.lastSequence,
      now: input.request.now?.(),
    })
    await notifyBoundary(input.request.onDurableBoundary, snapshot, 'step.scheduled')
    step = snapshot.projection.steps[READ_ONLY_AGENT_DURABLE_STEP_ID_V1]
  } else if (step.status === 'running') {
    snapshot = await appendAgentRunEventV1({
      scope: input.request.scope,
      runId: snapshot.run.id,
      type: 'step.failed',
      payload: {
        stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1,
        attempt: step.attempt,
        code: 'host_interrupted',
        retryable: true,
      },
      expectedLastSequence: snapshot.projection.lastSequence,
      now: input.request.now?.(),
    })
    await notifyBoundary(input.request.onDurableBoundary, snapshot, 'step.failed')
    step = snapshot.projection.steps[READ_ONLY_AGENT_DURABLE_STEP_ID_V1]
  } else if (step.status === 'succeeded') {
    snapshot = await appendAgentRunEventV1({
      scope: input.request.scope,
      runId: snapshot.run.id,
      type: 'run.failed',
      payload: { code: 'readonly_result_checkpoint_missing', retryable: false },
      expectedLastSequence: snapshot.projection.lastSequence,
      now: input.request.now?.(),
    })
    await notifyBoundary(input.request.onDurableBoundary, snapshot, 'run.failed')
    throw new SfProjectCopyError("/source_90568a941d847848039ebfce", '只读 Agent 步骤已成功但结果检查点缺失，已拒绝重新调用模型')
  }

  const attempt = step.status === 'scheduled' ? 1 : step.attempt + 1
  if (attempt > snapshot.contract.budget.maxAttemptsPerStep) {
    snapshot = await appendAgentRunEventV1({
      scope: input.request.scope,
      runId: snapshot.run.id,
      type: 'budget.exhausted',
      payload: { resource: 'attempts' },
      expectedLastSequence: snapshot.projection.lastSequence,
      now: input.request.now?.(),
    })
    await notifyBoundary(input.request.onDurableBoundary, snapshot, 'budget.exhausted')
    throw new SfProjectCopyError("/source_10a71ca254c30e2d4a44bbfa", '只读 Agent 恢复 attempt 已耗尽')
  }
  snapshot = await appendAgentRunEventV1({
    scope: input.request.scope,
    runId: snapshot.run.id,
    type: 'step.started',
    payload: { stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1, attempt },
    expectedLastSequence: snapshot.projection.lastSequence,
    now: input.request.now?.(),
  })
  await notifyBoundary(input.request.onDurableBoundary, snapshot, 'step.started')
  snapshot = await appendAgentRunEventV1({
    scope: input.request.scope,
    runId: snapshot.run.id,
    type: 'budget.reserved',
    payload: {
      stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1,
      modelCalls: requireFixedBudgetValueV1(snapshot.contract.budget.maxModelCalls),
      toolCalls: snapshot.contract.budget.maxToolCalls,
      tokens: requireFixedBudgetValueV1(snapshot.contract.budget.maxInputTokens),
    },
    expectedLastSequence: snapshot.projection.lastSequence,
    now: input.request.now?.(),
  })
  await notifyBoundary(input.request.onDurableBoundary, snapshot, 'budget.reserved')
  return { snapshot, attempt }
}

export async function runDurableReadOnlyAgentV1(
  input: RunDurableReadOnlyAgentInputV1,
): Promise<DurableReadOnlyAgentResultV1> {
  const locale = resolveReadOnlyAgentLocaleV1(input)
  const context = assertContextScope(input)
  const limits = resolveReadOnlyAgentLimits(input.limits)
  const executionBinding = normalizeExecutionBinding(input.executionBinding)
  const allowedToolNames = [...input.allowedToolNames]
  if (new Set(allowedToolNames).size !== allowedToolNames.length) {
    throw new SfProjectCopyError("/source_e87ab0d02d428d7a680e82d1", '只读 Agent 工具授权不得重复')
  }
  const allowedToolSet = new Set(allowedToolNames)
  const allowedTools = AGENT_READ_TOOLS.filter(tool => allowedToolSet.has(tool.name))
  if (allowedTools.length !== allowedToolNames.length) {
    throw new SfProjectCopyError("/source_0291c8daa8a5529ade65a8ba", '只读 Agent 工具授权包含未登记工具')
  }
  const toolSchemaSetHash = await hashCanonicalValue(allowedTools.map(tool => ({
    name: tool.name,
    risk: tool.risk,
    parameters: tool.parameters,
    sourceKeys: tool.sourceKeys,
    inputBudgetTokens: tool.inputBudgetTokens,
  })))
  const { prepareAgentToolPresentationV1, agentToolPresentationVersionV1 } = await import('../../../i18n/agent-tool-presentation')
  await prepareAgentToolPresentationV1(locale)
  const runtimeBindingHash = await hashCanonicalValue({
    executionBinding,
    allowedToolNames,
    toolSchemaSetHash,
    ...(locale === 'zh-CN' ? {} : { instructionLanguage: { locale, resourceVersion: agentToolPresentationVersionV1(locale, allowedToolNames) } }),
  })
  if (locale !== 'zh-CN') await prepareRegisteredContextLocale(locale)
  const existingSnapshot = input.runId == null
    ? null
    : await readAgentRunV1(input.scope, input.runId)
  const contract = buildReadOnlyAgentRunContractV1({
    goal: input.goal,
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    limits,
    maxAttemptsPerStep: input.maxAttemptsPerStep,
    runtimeBindingHash,
  })
  const accepted = await acceptAgentRunContractV1(contract)
  let snapshot: AgentRunSnapshotV1
  if (existingSnapshot) {
    snapshot = existingSnapshot
  } else if (input.runId == null) {
    snapshot = await createAgentRunV1({
      scope: input.scope,
      worldGroupId: input.worldGroupId,
      contract,
      now: input.now?.(),
    })
  } else {
    snapshot = await readAgentRunV1(input.scope, input.runId)
  }
  if (snapshot.run.contractHash !== accepted.contractHash) {
    throw new SfProjectCopyError("/source_43fecd2cfdf9380cc83f2ef0", '现有只读 Agent run 与本次目标、权限或预算契约不一致')
  }
  if (snapshot.contract.workflowKind !== 'read-only-audit') {
    throw new SfProjectCopyError("/source_9642d20e1d2d5d69abd28e8a", '现有 run 不是 read-only-audit')
  }
  if (snapshot.contract.permissions.writeTargets.length > 0) {
    throw new SfProjectCopyError("/source_d05802e2aeb0c522998d0981", '只读 Agent run 含有写权限')
  }

  const latest = await readLatestVerifiedAgentRunCheckpointV1(input.scope, snapshot.run.id)
  const cached = parseResultCheckpoint(latest?.resumePayload ?? null)
  if (cached) {
    return recoverCachedResult({ request: input, snapshot: latest!.snapshot, checkpoint: cached })
  }

  const prepared = await prepareAttempt({ request: input, snapshot })
  snapshot = prepared.snapshot
  const attempt = prepared.attempt
  const append = async <T extends AgentRunEventTypeV1>(
    type: T,
    payload: Parameters<typeof appendAgentRunEventV1<T>>[0]['payload'],
  ) => {
    snapshot = await appendAgentRunEventV1({
      scope: input.scope,
      runId: snapshot.run.id,
      type,
      payload,
      expectedLastSequence: snapshot.projection.lastSequence,
      now: input.now?.(),
    })
    await notifyBoundary(input.onDurableBoundary, snapshot, type)
  }

  const trace: ReadOnlyAgentExecutionTrace = {
    async beforeModel({ step, messages, estimatedInputTokens }) {
      await append('model.requested', {
        stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1,
        attempt,
        bindingHash: await hashCanonicalValue({
          executionBinding,
          toolSchemaSetHash,
          runnerStep: step,
          estimatedInputTokens,
          messages,
        }),
      })
    },
    async modelResponded({ output }) {
      await append('model.responded', {
        stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1,
        attempt,
        outputHash: await hashCanonicalValue(output),
      })
    },
    async toolCalled({ name, arguments: toolArguments }) {
      await append('tool.called', {
        stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1,
        attempt,
        toolName: name,
        callHash: await hashCanonicalValue({ name, arguments: toolArguments }),
      })
    },
    async toolReturned({ name, arguments: toolArguments, result: toolResult }) {
      await append('tool.returned', {
        stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1,
        attempt,
        toolName: name,
        resultHash: await hashCanonicalValue({
          name,
          arguments: toolArguments,
          ok: toolResult.ok,
          content: toolResult.content,
          error: toolResult.error,
          meta: toolResult.meta,
        }),
      })
    },
    async stopped(execution) {
      await append('budget.settled', {
        stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1,
        modelCalls: execution.steps,
        toolCalls: execution.toolCalls,
        tokens: execution.totalTokens,
      })
      if (execution.status === 'completed') {
        let checkpoint: ReadOnlyAgentResultCheckpointV1
        try {
          checkpoint = checkpointFromSummary(execution, attempt)
        } catch (error) {
          await append('step.failed', {
            stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1,
            attempt,
            code: 'readonly_result_not_durable',
            retryable: false,
          })
          await append('run.failed', { code: 'readonly_result_not_durable', retryable: false })
          throw error
        }
        const saved = await createAgentRunCheckpointV1({
          scope: input.scope,
          runId: snapshot.run.id,
          resumePayload: checkpoint,
          expectedLastSequence: snapshot.projection.lastSequence,
          now: input.now?.(),
        })
        snapshot = saved.snapshot
        await notifyBoundary(input.onDurableBoundary, snapshot, 'checkpoint.created')
        await append('step.succeeded', {
          stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1,
          attempt,
          outputHash: await hashCanonicalValue(execution.answer),
        })
        // H1 records an executable result. H2 is the only layer allowed to
        // issue verification.accepted and move this run to completed.
        await append('run.paused', {
          reason: 'awaiting_terminal_verification',
          recoverable: true,
        })
        return
      }

      await append('step.failed', {
        stepId: READ_ONLY_AGENT_DURABLE_STEP_ID_V1,
        attempt,
        code: `readonly_${execution.status}`,
        retryable: false,
      })
      if (execution.status === 'aborted') {
        await append('run.cancelled', { reason: 'readonly_aborted' })
        return
      }
      const resource = terminalResource(execution.status)
      if (resource) {
        await append('budget.exhausted', { resource })
        return
      }
      await append('run.failed', { code: `readonly_${execution.status}`, retryable: false })
    },
  }

  const liveResult = await runReadOnlyAgent({
    locale,
    goal: input.goal,
    context,
    model: input.model,
    limits,
    signal: input.signal,
    onEvent: input.onEvent,
    executionTrace: trace,
    allowedToolNames: input.allowedToolNames,
  })
  snapshot = await readAgentRunV1(input.scope, snapshot.run.id)
  return result({ snapshot, resumed: false, execution: liveResult, liveResult })
}
