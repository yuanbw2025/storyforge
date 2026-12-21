import { ProjectCopyDiagnosticError, ProjectCopyFragment, ProjectCopyText, projectCopyErrorMessage } from '../../../i18n/project-copy-value'
import type {
  AgentRunEventV1,
  AgentRunEventTypeV1,
  AgentRunProjectionBodyV1,
  AgentRunProjectionV1,
  AgentRunState,
  AgentRunStepProjectionV1,
  AnyAgentRunEventV1,
} from '../../types/agent-run'
import { parseAgentRunEventV1 } from './event-schema'
import { hashCanonicalValue } from './hash'

const TERMINAL_STATES: readonly AgentRunState[] = ['completed', 'failed', 'cancelled', 'recovery_required']

class ProjectionError extends ProjectCopyDiagnosticError {}

function expectState(projection: AgentRunProjectionV1, eventType: AgentRunEventTypeV1, allowed: AgentRunState[]): void {
  if (!allowed.includes(projection.state)) {
    throw new ProjectionError(((p0, p1) => new ProjectCopyText('/source_3fd32ff50fce7d84bb66f2d4', `${p0} 不能从 ${p1} 状态执行`, { p0, p1 }))(eventType, projection.state))
  }
}

function stepFor(projection: AgentRunProjectionV1, stepId: string): AgentRunStepProjectionV1 {
  const step = projection.steps[stepId]
  if (!step) throw new ProjectionError(((p0) => new ProjectCopyText('/source_0af987c0b97e6b92fce50491', `步骤 ${p0} 尚未调度`, { p0 }))(stepId))
  return step
}

function assertAttempt(step: AgentRunStepProjectionV1, attempt: number): void {
  if (step.attempt !== attempt) {
    throw new ProjectionError(((p0, p1, p2) => new ProjectCopyText('/source_d3a256bf7e2766919853b7a1', `步骤 ${p0} attempt 不匹配：期望 ${p1}，收到 ${p2}`, { p0, p1, p2 }))(step.stepId, step.attempt, attempt))
  }
}

function assertCandidate(step: AgentRunStepProjectionV1, candidateHash: string): void {
  if (!step.candidateHash || step.candidateHash !== candidateHash) {
    throw new ProjectionError(((p0) => new ProjectCopyText('/source_d18c0118d332eaf0853ea99e', `步骤 ${p0} candidateHash 不匹配`, { p0 }))(step.stepId))
  }
}

function assertActiveStep(
  projection: AgentRunProjectionV1,
  payload: { stepId: string; attempt: number },
): AgentRunStepProjectionV1 {
  const step = stepFor(projection, payload.stepId)
  if (step.status !== 'running') throw new ProjectionError(((p0) => new ProjectCopyText('/source_3d7238c3d658f19f4cdb30f8', `步骤 ${p0} 当前不是 running`, { p0 }))(payload.stepId))
  assertAttempt(step, payload.attempt)
  return step
}

function refreshRunningState(projection: AgentRunProjectionV1): void {
  const steps = Object.values(projection.steps)
  const hasExecutable = steps.some(step => (
    step.status === 'scheduled' || step.status === 'running' || step.status === 'failed'
  ))
  projection.state = hasExecutable
    ? 'running'
    : steps.some(step => step.status === 'awaiting_confirmation')
      ? 'awaiting_confirmation'
      : 'running'
}

function applyEvent(projection: AgentRunProjectionV1, event: AnyAgentRunEventV1): void {
  if (
    TERMINAL_STATES.includes(projection.state)
    && event.type !== 'verification.staled'
    && event.type !== 'memory.settlement.recorded'
  ) {
    throw new ProjectionError(((p0, p1) => new ProjectCopyText('/source_89904a8ced8161a64bc116d0', `终态 ${p0} 后不得追加 ${p1}`, { p0, p1 }))(projection.state, event.type))
  }
  switch (event.type) {
    case 'run.created':
      throw new ProjectionError(new ProjectCopyText('/source_efa97432da090148ef68f031', 'run.created 只能作为首个事件'))
    case 'contract.accepted':
      expectState(projection, event.type, ['planned'])
      break
    case 'contract.revised':
      if (event.payload.previousContractHash !== projection.contractHash) {
        throw new ProjectionError(new ProjectCopyText('/source_46709f3d6ce99d2c2f845fef', 'contract.revised 的 previousContractHash 不匹配'))
      }
      if (event.generation !== projection.generation + 1) {
        throw new ProjectionError(new ProjectCopyText('/source_7c1edfc94f8fb49ee9aa8d54', 'contract.revised 必须将 generation 递增 1'))
      }
      projection.generation = event.generation
      projection.contractHash = event.contractHash
      projection.steps = {}
      projection.state = 'planned'
      break
    case 'plan.replanned':
      expectState(projection, event.type, ['planned'])
      break
    case 'step.scheduled':
      expectState(projection, event.type, ['planned', 'running'])
      if (projection.steps[event.payload.stepId]) throw new ProjectionError(((p0) => new ProjectCopyText('/source_befbd697c4a98a12bfeef16c', `步骤 ${p0} 重复调度`, { p0 }))(event.payload.stepId))
      projection.steps[event.payload.stepId] = {
        stepId: event.payload.stepId,
        status: 'scheduled',
        attempt: 0,
      }
      projection.state = 'running'
      break
    case 'step.started': {
      expectState(projection, event.type, ['running'])
      const step = stepFor(projection, event.payload.stepId)
      const expectedAttempt = step.status === 'scheduled' ? 1 : step.status === 'failed' ? step.attempt + 1 : -1
      if (event.payload.attempt !== expectedAttempt) throw new ProjectionError(((p0, p1) => new ProjectCopyText('/source_43c78d3a3ae0ca92644e92f7', `步骤 ${p0} attempt 必须为 ${p1}`, { p0, p1 }))(step.stepId, expectedAttempt))
      step.status = 'running'
      step.attempt = event.payload.attempt
      step.failureCode = undefined
      break
    }
    case 'step.succeeded': {
      const step = assertActiveStep(projection, event.payload)
      step.status = 'succeeded'
      step.outputHash = event.payload.outputHash
      refreshRunningState(projection)
      break
    }
    case 'step.failed': {
      const step = assertActiveStep(projection, event.payload)
      step.status = 'failed'
      step.failureCode = event.payload.code
      refreshRunningState(projection)
      break
    }
    case 'context.assembled':
    case 'model.requested':
    case 'model.responded':
    case 'tool.called':
    case 'tool.returned':
      expectState(projection, event.type, ['running'])
      assertActiveStep(projection, event.payload)
      break
    case 'evidence.artifact.recorded':
      expectState(projection, event.type, ['planned', 'running', 'awaiting_confirmation', 'verifying'])
      if (event.payload.stepId != null && event.payload.attempt != null) {
        const step = stepFor(projection, event.payload.stepId)
        assertAttempt(step, event.payload.attempt)
      }
      break
    case 'candidate.persisted': {
      expectState(projection, event.type, ['running'])
      const step = assertActiveStep(projection, event.payload)
      step.candidateHash = event.payload.candidateHash
      if (event.payload.requiresConfirmation) {
        step.status = 'awaiting_confirmation'
        refreshRunningState(projection)
      }
      break
    }
    case 'candidate.revised': {
      expectState(projection, event.type, ['running', 'awaiting_confirmation'])
      const step = stepFor(projection, event.payload.stepId)
      if (step.status !== 'awaiting_confirmation') {
        throw new ProjectionError(((p0) => new ProjectCopyText('/source_810d1ed2f1d9e7b41a13849d', `步骤 ${p0} 不在等待确认，不能修订候选`, { p0 }))(event.payload.stepId))
      }
      assertAttempt(step, event.payload.attempt)
      assertCandidate(step, event.payload.previousCandidateHash)
      if (step.confirmation) throw new ProjectionError(new ProjectCopyText('/source_4ce42ee73e4b2a93428c8c78', '候选已经确认，不能再修订'))
      step.candidateHash = event.payload.candidateHash
      break
    }
    case 'candidate.staled': {
      const step = stepFor(projection, event.payload.stepId)
      assertCandidate(step, event.payload.candidateHash)
      step.status = 'stale'
      projection.state = 'paused'
      break
    }
    case 'candidate.carried-forward': {
      expectState(projection, event.type, ['running'])
      if (event.payload.sourceGeneration >= projection.generation) {
        throw new ProjectionError(new ProjectCopyText('/source_81b77d3ac00d19efa25f9cc3', 'candidate.carried-forward 必须引用旧 generation'))
      }
      const step = stepFor(projection, event.payload.stepId)
      if (step.status !== 'scheduled' || step.attempt !== 0) {
        throw new ProjectionError(((p0) => new ProjectCopyText('/source_2138460d347981b2fe772d06', `步骤 ${p0} 不是可跨代保留的 scheduled 状态`, { p0 }))(event.payload.stepId))
      }
      step.status = 'awaiting_confirmation'
      step.attempt = 1
      step.candidateHash = event.payload.candidateHash
      refreshRunningState(projection)
      break
    }
    case 'runtime.candidate.adopted': {
      expectState(projection, event.type, ['running', 'awaiting_confirmation'])
      const step = stepFor(projection, event.payload.stepId)
      assertCandidate(step, event.payload.candidateHash)
      if (step.status !== 'awaiting_confirmation' && step.status !== 'running') {
        throw new ProjectionError(((p0) => new ProjectCopyText('/source_05077a12958611390329bff6', `步骤 ${p0} 不在可采用状态`, { p0 }))(step.stepId))
      }
      step.status = 'running'
      step.adoptionHash = event.payload.adoptionHash
      refreshRunningState(projection)
      break
    }
    case 'step.verification.accepted': {
      expectState(projection, event.type, ['running', 'awaiting_confirmation'])
      const receipt = event.payload.receipt
      const step = stepFor(projection, receipt.stepId)
      if (step.status !== 'awaiting_confirmation') {
        throw new ProjectionError(((p0) => new ProjectCopyText('/source_95d8193a3d0caa4a0000e25f', `步骤 ${p0} 不在等待确认，不能签发步骤回执`, { p0 }))(receipt.stepId))
      }
      assertAttempt(step, receipt.attempt)
      assertCandidate(step, receipt.candidateHash)
      step.verificationReceiptHash = receipt.receiptHash
      break
    }
    case 'step.verification.staled': {
      const step = stepFor(projection, event.payload.stepId)
      if (step.verificationReceiptHash !== event.payload.previousReceiptHash) {
        throw new ProjectionError(new ProjectCopyText('/source_919962364e2bec5c9ce4fde5', 'step.verification.staled 的 previousReceiptHash 不匹配'))
      }
      step.verificationReceiptHash = undefined
      break
    }
    case 'confirmation.recorded': {
      expectState(projection, event.type, ['running', 'awaiting_confirmation'])
      const step = stepFor(projection, event.payload.stepId)
      if (step.status !== 'awaiting_confirmation') throw new ProjectionError(((p0) => new ProjectCopyText('/source_b2a804d0632bbfa01d8953b4', `步骤 ${p0} 不在等待确认`, { p0 }))(step.stepId))
      assertCandidate(step, event.payload.candidateHash)
      step.confirmation = event.payload.decision
      if (event.payload.decision === 'reject') {
        step.status = 'failed'
        step.failureCode = 'author_rejected'
      } else {
        step.status = 'running'
      }
      refreshRunningState(projection)
      break
    }
    case 'adoption.started': {
      expectState(projection, event.type, ['running'])
      const step = stepFor(projection, event.payload.stepId)
      assertCandidate(step, event.payload.candidateHash)
      if (step.confirmation !== 'adopt') throw new ProjectionError(new ProjectCopyText('/source_d4c869b494f59b3f860d2d85', '未记录作者采纳确认'))
      break
    }
    case 'adoption.committed': {
      expectState(projection, event.type, ['running'])
      const step = stepFor(projection, event.payload.stepId)
      assertCandidate(step, event.payload.candidateHash)
      if (step.confirmation !== 'adopt') throw new ProjectionError(new ProjectCopyText('/source_d4c869b494f59b3f860d2d85', '未记录作者采纳确认'))
      step.adoptionHash = event.payload.adoptionHash
      break
    }
    case 'adoption.rejected': {
      expectState(projection, event.type, ['running'])
      const step = stepFor(projection, event.payload.stepId)
      assertCandidate(step, event.payload.candidateHash)
      step.status = 'failed'
      step.failureCode = event.payload.code
      break
    }
    case 'verification.started':
      expectState(projection, event.type, ['running'])
      if (Object.keys(projection.steps).length === 0) throw new ProjectionError(new ProjectCopyText('/source_5b583a84768662ef06c4308a', '没有可验证的步骤'))
      if (Object.values(projection.steps).some(step => step.status !== 'succeeded')) {
        throw new ProjectionError(new ProjectCopyText('/source_aaa1749efb558b536e592954', '仍有步骤未成功，不能开始终态验证'))
      }
      projection.state = 'verifying'
      break
    case 'verification.accepted':
      expectState(projection, event.type, ['verifying'])
      projection.terminalReceiptHash = event.payload.receiptHash
      projection.state = 'completed'
      break
    case 'memory.settlement.recorded':
      expectState(projection, event.type, ['completed', 'failed', 'cancelled'])
      if (projection.memorySettlement) {
        throw new ProjectionError(new ProjectCopyText('/source_c16af3f10ffae332d7bc3409', '当前终态已经存在记忆结算，不得重复签发'))
      }
      if ((projection.terminalReceiptHash ?? null) !== event.payload.terminalReceiptHash) {
        throw new ProjectionError(new ProjectCopyText('/source_33a6cca8d90d83fcd40fcf0d', '记忆结算引用的 terminal receipt 与运行投影不匹配'))
      }
      if (event.payload.state === 'settled' && projection.state !== 'completed') {
        throw new ProjectionError(new ProjectCopyText('/source_0eea16bc2ca08d1505fb037d', '未完成的 Harness 终态不得伪造 settled 记忆结算'))
      }
      projection.memorySettlement = {
        receiptHash: event.payload.receiptHash,
        terminalReceiptHash: event.payload.terminalReceiptHash,
        state: event.payload.state,
        artifactIndexHash: event.payload.artifactIndexHash,
        workspaceDirty: event.payload.workspaceDirty,
        recordedAt: event.createdAt,
      }
      break
    case 'verification.rejected':
      expectState(projection, event.type, ['verifying'])
      projection.state = event.payload.retryable ? 'running' : 'failed'
      break
    case 'verification.staled':
      expectState(projection, event.type, ['completed'])
      if (projection.terminalReceiptHash !== event.payload.previousReceiptHash) {
        throw new ProjectionError(new ProjectCopyText('/source_025f091cd06400083eda164a', 'verification.staled 的 previousReceiptHash 不匹配'))
      }
      projection.terminalReceiptHash = undefined
      projection.memorySettlement = undefined
      projection.state = 'running'
      break
    case 'checkpoint.created':
      if (event.payload.throughSequence !== event.sequence - 1) {
        throw new ProjectionError(new ProjectCopyText('/source_2faa74dd4f2a97488d0e96da', 'checkpoint throughSequence 必须指向前一个事件'))
      }
      projection.lastCheckpointHash = event.payload.checkpointHash
      break
    case 'recovery.started':
      expectState(projection, event.type, ['paused'])
      if (projection.lastCheckpointHash !== event.payload.checkpointHash) {
        throw new ProjectionError(new ProjectCopyText('/source_482ea64346c853edf8a0fd80', '恢复使用的 checkpoint 不是当前最新 checkpoint'))
      }
      projection.state = 'recovering'
      break
    case 'recovery.completed':
      expectState(projection, event.type, ['recovering'])
      if (projection.lastCheckpointHash !== event.payload.checkpointHash) {
        throw new ProjectionError(new ProjectCopyText('/source_4e59e0592aaafef6b4df5c48', '恢复完成的 checkpoint 不匹配'))
      }
      refreshRunningState(projection)
      break
    case 'budget.reserved':
    case 'budget.settled':
      expectState(projection, event.type, ['running'])
      stepFor(projection, event.payload.stepId)
      break
    case 'budget.exhausted':
      expectState(projection, event.type, ['running', 'verifying'])
      projection.state = 'failed'
      break
    case 'run.paused':
      expectState(projection, event.type, ['running', 'awaiting_confirmation'])
      projection.state = 'paused'
      break
    case 'run.cancelled':
      expectState(projection, event.type, ['planned', 'running', 'awaiting_confirmation', 'verifying', 'paused'])
      projection.state = 'cancelled'
      break
    case 'run.failed':
      expectState(projection, event.type, ['planned', 'running', 'awaiting_confirmation', 'verifying', 'paused', 'recovering'])
      projection.state = 'failed'
      break
  }
}

function scopeMatches(projection: AgentRunProjectionV1, event: AnyAgentRunEventV1): boolean {
  return event.runId === projection.runId
    && event.projectId === projection.projectId
    && event.worldGroupId === projection.worldGroupId
}

// Replay stops on the first error. The evidence snapshot and its digest keep
// the original strings. Only this in-memory replay can supply a native message.
const replayFailures = new WeakMap<AgentRunProjectionV1, ProjectCopyFragment>()

export function replayFailureMessage(projection: AgentRunProjectionV1): string | ProjectCopyFragment {
  const tagged = replayFailures.get(projection)
  if (tagged && projection.errors.length === 1 && tagged.original === projection.errors[0]) return tagged
  return projection.errors.join('；')
}

function appendError(projection: AgentRunProjectionV1, message: string | ProjectCopyFragment): AgentRunProjectionV1 {
  if (message instanceof ProjectCopyFragment) replayFailures.set(projection, message)
  projection.errors.push(String(message))
  projection.state = 'recovery_required'
  return projection
}

export function replayAgentRunEventsV1(values: readonly unknown[]): AgentRunProjectionV1 {
  if (values.length === 0) throw new ProjectionError(new ProjectCopyText('/source_fd2a73d02e2b163842ca376d', 'run event 不能为空'))
  const first = parseAgentRunEventV1(values[0])
  const projection: AgentRunProjectionV1 = {
    version: 1,
    runId: first.runId,
    projectId: first.projectId,
    worldGroupId: first.worldGroupId,
    generation: first.generation,
    contractHash: first.contractHash,
    state: 'planned',
    lastSequence: 0,
    steps: {},
    errors: [],
  }
  if (first.type !== 'run.created') return appendError(projection, new ProjectCopyText('/source_bf4b8a2b7146071439891f3e', '首个事件必须是 run.created'))
  if (first.sequence !== 1) return appendError(projection, new ProjectCopyText('/source_7aba146dd0aa3e76dfc1cc2f', 'run.created 的 sequence 必须是 1'))
  projection.lastSequence = 1

  for (let index = 1; index < values.length; index += 1) {
    let event: AnyAgentRunEventV1
    try {
      event = parseAgentRunEventV1(values[index])
    } catch (error) {
      return appendError(projection, error instanceof Error ? projectCopyErrorMessage(error) ?? error.message : new ProjectCopyText('/source_db4cbdd6f22a54050fc328b0', '事件解析失败'))
    }
    if (event.sequence !== projection.lastSequence + 1) {
      return appendError(projection, ((p0, p1) => new ProjectCopyText('/source_705a063fd0f38e3b5bbbc7dc', `事件序列不连续：期望 ${p0}，收到 ${p1}`, { p0, p1 }))(projection.lastSequence + 1, event.sequence))
    }
    if (!scopeMatches(projection, event)) return appendError(projection, ((p0) => new ProjectCopyText('/source_4872ea5d63a97cd0239d6728', `事件 ${p0} scope 不匹配`, { p0 }))(event.sequence))
    if (event.type !== 'contract.revised') {
      if (event.generation !== projection.generation || event.contractHash !== projection.contractHash) {
        return appendError(projection, ((p0) => new ProjectCopyText('/source_ab30619cb1af38ad05e3c6a3', `事件 ${p0} contract generation/hash 不匹配`, { p0 }))(event.sequence))
      }
    }
    try {
      applyEvent(projection, event)
    } catch (error) {
      return appendError(projection, error instanceof Error ? projectCopyErrorMessage(error) ?? error.message : new ProjectCopyText('/source_f08ad34397267f9e7986e21a', '状态转换失败'))
    }
    projection.lastSequence = event.sequence
  }
  return projection
}

/** Read historical evidence only. An exact final import-scope stale event may
 * retain its completed prefix; it never makes the current Run completed or
 * grants adoption, retry or write authority. Other stale reasons/tails fail. */
export function completedAgentRunEvidencePrefixV1(events: readonly AnyAgentRunEventV1[]): AgentRunProjectionV1 | null {
  if (!events.length) return null
  const current = replayAgentRunEventsV1(events)
  if (current.errors.length) return null
  if (current.state === 'completed' && current.terminalReceiptHash) return current
  const last = events[events.length - 1]!
  if (current.state !== 'running' || last.type !== 'verification.staled'
    || last.payload.reason !== 'project-import-scope-rebound') return null
  const prefix = replayAgentRunEventsV1(events.slice(0, -1))
  return prefix.errors.length === 0 && prefix.state === 'completed' && prefix.terminalReceiptHash === last.payload.previousReceiptHash ? prefix : null
}

export async function hashAgentRunProjectionV1(projection: AgentRunProjectionV1): Promise<string> {
  return hashCanonicalValue(projection)
}

export function toAgentRunProjectionBodyV1(
  projection: AgentRunProjectionV1,
): AgentRunProjectionBodyV1 {
  return {
    version: 1,
    generation: projection.generation,
    state: projection.state,
    lastSequence: projection.lastSequence,
    steps: projection.steps,
    terminalReceiptHash: projection.terminalReceiptHash,
    memorySettlement: projection.memorySettlement,
    lastCheckpointHash: projection.lastCheckpointHash,
    errors: projection.errors,
  }
}

export async function hashAgentRunProjectionBodyV1(
  projection: AgentRunProjectionV1,
): Promise<string> {
  return hashCanonicalValue(toAgentRunProjectionBodyV1(projection))
}

export function isAgentRunCompletedV1(projection: AgentRunProjectionV1): boolean {
  return projection.state === 'completed' && !!projection.terminalReceiptHash && projection.errors.length === 0
}

export function agentRunEventV1<T extends AgentRunEventTypeV1>(
  event: AgentRunEventV1<T>,
): AgentRunEventV1<T> {
  return event
}
