import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import {estimateChatRequestOptionsTokens, type ChatRequestOptions} from '../ai/client'
import {estimateTokens} from '../ai/context-budget'
import {hashCanonicalValue} from '../agent/run/hash'
import type {AgentRunSnapshotV1} from '../agent/run/event-store'
import {readAgentRunArtifactExactV1} from '../memory/artifact-store'
import type {ChatMessage, WorkspaceScope} from '../types'
import {chatActionChoiceVersionForContractV1} from './action-choice-budget'
import {readChatActionOutputBudgetV1} from './action-choice-output-budget'

function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_99f45c140b6ee02fa543999f", `[chat-action-budget] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}

/** Same input estimate used by the client window guard. Includes all
 * system/user messages and schema options, not just registered source text.
 * This is an admission estimate, never a provider billing receipt. */
export function estimateChatActionRequestInputV1(messages: readonly ChatMessage[], options?: ChatRequestOptions): number {
  if (!Array.isArray(messages) || !messages.length || messages.some(message => !message
    || !['system', 'user', 'assistant'].includes(message.role) || typeof message.content !== 'string')) fail(new SfProjectCopyText("/source_bb8bc7c9a83f271bbd2b5ce2",'缺少完整的模型请求'))
  return messages.reduce((total, message) => total + estimateTokens(message.content), 0) + estimateChatRequestOptionsTokens(options)
}

/** Reconstruct only actually requested calls from immutable exact artifacts.
 * Prepared-but-unsent requests cost no call. Unknown requests are retained and
 * counted; neither missing evidence nor duplicate dispatch may reduce usage. */
export async function readChatActionChoiceInputBudgetV1(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1) {
  if (chatActionChoiceVersionForContractV1(snapshot.contract) !== 1) return null
  const calls: Array<{stepId: string; estimatedInputTokens: number}> = []
  for (const requested of snapshot.events.filter(event => event.type === 'model.requested')) {
    if (requested.type !== 'model.requested') continue
    const {stepId, attempt} = requested.payload
    if (attempt !== 1 || calls.some(call => call.stepId === stepId)
      || !snapshot.contract.executionBindings?.some(binding => binding.stepId === stepId)) fail(new SfProjectCopyText("/source_a890efe95859a03f1f6b4139",'调用次数或步骤超出冻结预算'))
    const artifacts = snapshot.events.filter(event => event.type === 'evidence.artifact.recorded' && event.payload.stepId === stepId
      && event.payload.attempt === attempt && event.payload.artifactKind === 'rendered-request')
    const assemblies = snapshot.events.filter(event => event.type === 'context.assembled' && event.payload.stepId === stepId && event.payload.attempt === attempt)
    if (artifacts.length !== 1 || artifacts[0].type !== 'evidence.artifact.recorded' || artifacts[0].sequence >= requested.sequence
      || assemblies.length !== 1 || assemblies[0].type !== 'context.assembled' || assemblies[0].sequence >= artifacts[0].sequence) fail(new SfProjectCopyText("/source_4303cfe4b6013444157b2020",'已发送请求缺少唯一的输入预算证据'))
    const delivered = JSON.parse(await readAgentRunArtifactExactV1({projectId: scope.projectId, artifactKind: 'rendered-request', contentHash: artifacts[0].payload.contentHash}))
    const messages = Array.isArray(delivered) ? delivered : delivered?.version === 1 ? delivered.messages : null
    const requestOptions = Array.isArray(delivered) ? undefined : delivered?.requestOptions
    const estimatedInputTokens = estimateChatActionRequestInputV1(messages, requestOptions)
    if (requested.payload.bindingHash !== await hashCanonicalValue({runtimeBindingHash: snapshot.contract.runtimeBindingHash,
      manifestHash: assemblies[0].payload.manifestHash, messages, ...(requestOptions ? {requestOptions} : {})})) fail(new SfProjectCopyText("/source_7ad9d0e4d83dbc3fc72c844d",'已发送请求的预算证据与原调用不一致'))
    calls.push({stepId, estimatedInputTokens})
  }
  const estimatedInputTokens = calls.reduce((total, call) => total + call.estimatedInputTokens, 0)
  // Whole-run token/call forecasts do not limit content. Exact registered
  // steps, one dispatch per step and immutable evidence still govern recovery;
  // the client checks the selected service's actual per-request window.
  return {version: 1 as const, estimator: 'chat-request-input-v1' as const, calls, estimatedInputTokens,
    maximumInputTokens: requireFixedBudgetValueV1(snapshot.contract.budget.maxInputTokens), maximumModelCalls: requireFixedBudgetValueV1(snapshot.contract.budget.maxModelCalls)}
}

/** Call immediately before recording a new model.requested under the existing
 * run lock. Recovery of a retained response never enters this dispatch guard. */
export async function assertChatActionChoiceInputBudgetV1(input: {scope: WorkspaceScope; snapshot: AgentRunSnapshotV1;
  stepId: string; messages: readonly ChatMessage[]; requestOptions?: ChatRequestOptions}) {
  const previous = await readChatActionChoiceInputBudgetV1(input.scope, input.snapshot)
  if (!previous) return
  if (previous.calls.some(call => call.stepId === input.stepId)) fail(new SfProjectCopyText("/source_cb2f99dbeb7a8b4d9305e834",'本步骤已经发送过请求，不能重复调用'))
  await readChatActionOutputBudgetV1(input.scope, input.snapshot)
  if (!input.snapshot.contract.executionBindings?.some(binding => binding.stepId === input.stepId)) fail(new SfProjectCopyText("/source_e8fe3e2131ecdbb482eb503a",'下一步未登记在原运行中'))
  estimateChatActionRequestInputV1(input.messages, input.requestOptions)
}
