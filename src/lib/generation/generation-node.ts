import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ChatMessage } from '../types'

export type GenerationGateStatus = 'pass' | 'blocked'

export interface GenerationGateIssue {
  code: string
  message: string
}

export interface GenerationGateResult {
  status: GenerationGateStatus
  issues: GenerationGateIssue[]
}

/**
 * 透明生成管线的最小运行时单元。
 *
 * 节点不拥有数据读取策略：assembleInput 的 input 必须来自既有
 * assembleContext / 已确认的前序节点产物。adopt 默认不会执行，必须由前台
 * 在作者确认后显式传入 adopt=true。
 */
export interface GenerationNode<TInput, TOutput, TAdoption = never> {
  id: string
  kind: string
  editableInput: boolean
  assembleInput: (input: TInput) => ChatMessage[]
  run: (messages: ChatMessage[]) => Promise<TOutput>
  gate?: (output: TOutput) => Promise<GenerationGateResult> | GenerationGateResult
  adopt?: (output: TOutput) => Promise<TAdoption>
}

export interface PreparedGenerationNode {
  nodeId: string
  kind: string
  editableInput: boolean
  messages: ChatMessage[]
}

export interface GenerationNodeRunResult<TOutput, TAdoption> {
  output: TOutput
  gate: GenerationGateResult | null
  adopted: boolean
  adoption: TAdoption | null
}

export interface GenerationNodeShadowTrace {
  beforeModel: (input: {
    prepared: PreparedGenerationNode
    messages: ChatMessage[]
  }) => Promise<void>
  modelResponded: (output: unknown) => Promise<void>
  candidateReady?: (output: unknown) => Promise<void>
  stepSucceeded: (output: unknown) => Promise<void>
  stepFailed: (input: {
    phase: 'model' | 'gate' | 'adoption'
    error: unknown
  }) => Promise<void>
  onTraceError?: (error: unknown) => void
}

export type GenerationNodeAdoptionResult<TOutput, TAdoption> =
  GenerationNodeRunResult<TOutput, TAdoption>

function cloneMessages(messages: ChatMessage[]): ChatMessage[] {
  return messages.map(message => ({ ...message }))
}

function assertMessages(messages: ChatMessage[]): void {
  if (messages.length === 0) throw new SfProjectCopyError("/source_68c3f892ef6cabcdf8e77fb2", '生成节点没有可发送的消息。')
  if (messages.some(message => !message.content.trim())) {
    throw new SfProjectCopyError("/source_3a3dcf1e1ff096080f5ce1ab", '生成节点包含空消息，已阻止调用模型。')
  }
}

async function notifyShadowTrace(
  trace: GenerationNodeShadowTrace | undefined,
  notify: (trace: GenerationNodeShadowTrace) => Promise<void>,
  failureMode: 'ignore' | 'throw' = 'ignore',
): Promise<void> {
  if (!trace) return
  try {
    await notify(trace)
  } catch (error) {
    if (failureMode === 'throw') throw error
    try {
      trace.onTraceError?.(error)
    } catch {
      // H0 shadow tracing must never change the production generation result.
    }
  }
}

/** 装配并冻结一次会话级输入快照；不会写库。 */
export function prepareGenerationNode<TInput, TOutput, TAdoption>(
  node: GenerationNode<TInput, TOutput, TAdoption>,
  input: TInput,
): PreparedGenerationNode {
  const messages = cloneMessages(node.assembleInput(input))
  assertMessages(messages)
  return {
    nodeId: node.id,
    kind: node.kind,
    editableInput: node.editableInput,
    messages,
  }
}

/**
 * 执行已准备节点。消息覆盖仅作用于本次调用；默认停在 output/gate，
 * 不自动采纳，确保前台作者确认线不被运行器绕过。
 */
export async function runGenerationNode<TInput, TOutput, TAdoption>(
  node: GenerationNode<TInput, TOutput, TAdoption>,
  prepared: PreparedGenerationNode,
  options: {
    messages?: ChatMessage[]
    adopt?: boolean
    /**
     * Some durable nodes stop at an author-confirmed candidate. In that mode
     * the durable runner owns step.succeeded and records it only after
     * adoption; the model/gate lifecycle remains unchanged.
     */
    deferStepSucceeded?: boolean
    shadowTrace?: GenerationNodeShadowTrace
    /** Formal durable entries must fail closed when evidence persistence fails. */
    traceFailureMode?: 'ignore' | 'throw'
  } = {},
): Promise<GenerationNodeRunResult<TOutput, TAdoption>> {
  if (prepared.nodeId !== node.id || prepared.kind !== node.kind) {
    throw new SfProjectCopyError("/source_6baad85ff0b0db177be29f62", '生成节点输入快照与当前节点不匹配。')
  }
  const messages = cloneMessages(options.messages ?? prepared.messages)
  assertMessages(messages)
  const traceFailureMode = options.traceFailureMode ?? 'ignore'
  await notifyShadowTrace(options.shadowTrace, trace => trace.beforeModel({ prepared, messages }), traceFailureMode)
  let output: TOutput
  try {
    output = await node.run(messages)
  } catch (error) {
    await notifyShadowTrace(options.shadowTrace, trace => trace.stepFailed({ phase: 'model', error }), traceFailureMode)
    throw error
  }
  await notifyShadowTrace(options.shadowTrace, trace => trace.modelResponded(output), traceFailureMode)
  let gate: GenerationGateResult | null
  try {
    gate = node.gate ? await node.gate(output) : null
  } catch (error) {
    await notifyShadowTrace(options.shadowTrace, trace => trace.stepFailed({ phase: 'gate', error }), traceFailureMode)
    throw error
  }
  if (gate?.status === 'blocked') {
    await notifyShadowTrace(options.shadowTrace, trace => trace.stepFailed({
      phase: 'gate',
      error: new Error(gate.issues.map(issue => issue.code).join(',') || 'generation_gate_blocked'),
    }), traceFailureMode)
    return { output, gate, adopted: false, adoption: null }
  }
  await notifyShadowTrace(options.shadowTrace, trace => (
    trace.candidateReady?.(output) ?? Promise.resolve()
  ), traceFailureMode)
  if (options.adopt === true && node.adopt) {
    let adoption: TAdoption
    try {
      adoption = await node.adopt(output)
    } catch (error) {
      await notifyShadowTrace(options.shadowTrace, trace => trace.stepFailed({ phase: 'adoption', error }), traceFailureMode)
      throw error
    }
    if (!options.deferStepSucceeded) {
      await notifyShadowTrace(options.shadowTrace, trace => trace.stepSucceeded(output), traceFailureMode)
    }
    return { output, gate, adopted: true, adoption }
  }
  if (!options.deferStepSucceeded) {
    await notifyShadowTrace(options.shadowTrace, trace => trace.stepSucceeded(output), traceFailureMode)
  }
  return { output, gate, adopted: false, adoption: null }
}

/**
 * 采纳作者眼前已经确认的候选，不再次调用模型。
 *
 * 对话副驾等“先预览、后确认”入口必须使用本函数，避免在确认瞬间重新生成一份
 * 作者没有看过的输出。gate 会针对可能被作者编辑过的最终候选重新执行。
 */
export async function adoptGenerationNodeOutput<TInput, TOutput, TAdoption>(
  node: GenerationNode<TInput, TOutput, TAdoption>,
  output: TOutput,
): Promise<GenerationNodeAdoptionResult<TOutput, TAdoption>> {
  const gate = node.gate ? await node.gate(output) : null
  if (gate?.status === 'blocked' || !node.adopt) {
    return { output, gate, adopted: false, adoption: null }
  }
  const adoption = await node.adopt(output)
  return { output, gate, adopted: true, adoption }
}
