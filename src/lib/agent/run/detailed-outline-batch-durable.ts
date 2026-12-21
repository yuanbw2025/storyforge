import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import type { LangCode } from '../../../i18n/catalog'
import { detailGenerationTranslatorV1 } from '../../../i18n/detail-generation-source'
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../../db/schema'
import type { AgentConversation, AgentEvent, ChatMessage, WorkspaceScope } from '../../types'
import type { AssembleContextResult } from '../../registry/types'
import type {
  AgentRunFormalAIEntryBindingV1,
  AgentRunContractV3,
  ContextManifestV1,
  ContextManifestV2,
  ContextManifestV3,
} from '../../types/agent-run'
import {
  appendAgentEvent,
  getOrCreateAgentConversation,
  readAgentEvents,
} from '../conversations'
import {
  appendAgentRunEventV1,
  appendPrivilegedAgentRunEventInTransactionV1,
  createAgentRunV1,
  readAgentRunV1,
  withAgentRunMutationLockV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { createVerificationReceiptV1 } from './verification-receipt'
import { beginAgentRunRecoveryV1, completeAgentRunRecoveryV1, createAgentRunCheckpointV1 } from './checkpoint'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from './hash'
import { parseAgentRunEventV1 } from './event-schema'
import { adoptionTransactionTablesV1 } from '../../registry/adopt'
import { createContextManifestFromAssemblyV1, createContextManifestV2FromV1 } from './context-manifest'
import {
  assertRecordInScope,
  readOwnedRows,
  scopeTransactionTables,
} from '../../workspace/scope'
import { DETAILED_OUTLINE_GENERATION_SOURCE_KEYS_V1 } from './detailed-outline-generation-durable'
import {
  assertAgentSkillExecutionBindingIntegrityV2,
  createAgentSkillExecutionBindingV1,
  createAgentSkillExecutionBindingV2,
  assertAgentSkillExecutionBindingV1,
} from '../execution-binding'
import { getAgentSkillV1, resolveAgentSkillContextSourceKeysV1 } from '../skill-registry'
import {
  assertFormalAIEntrySnapshotIntegrityV1,
  freezeFormalAIEntryBindingV1,
} from '../formal-ai-entry'
import {
  finalizeContextGatewayAttemptEvidenceV1,
  recordContextGatewayPreflightEvidenceV1,
  type ContextGatewayPreflightEvidenceV1,
} from '../../context-gateway/attempt-evidence'
import type { ContextGatewayExecutionV1 } from '../../context-gateway/execution'
import { assertContextGatewayCandidateAdoptableV1 } from '../../context-gateway/execution'
import { detailedOutlineGatewayExecutionFromAssemblyV1 } from '../../outline/detail-gateway-context'
import { assertDetailedOutlineTargetsUnwrittenFutureV1 } from '../../outline/future-boundary'

export const DETAILED_OUTLINE_BATCH_GENERATION_CONVERSATION_PURPOSE_V1 = 'detailed-outline-batch-generation'
export const DETAILED_OUTLINE_BATCH_GENERATION_CANDIDATE_TYPE_V1 = 'detailed-outline-batch-candidate'
export const DETAILED_OUTLINE_BATCH_GENERATION_VERIFIER_V1 = 'detailed-outline-batch-terminal-v1'
export const DETAILED_OUTLINE_BATCH_FORMAL_ENTRY_ID_V1 = 'outline.detail.batch'
export const DETAILED_OUTLINE_BATCH_STARTED_V1 = 'detailed-outline-batch-started'
export const DETAILED_OUTLINE_BATCH_ADOPTED_V1 = 'detailed-outline-batch-adopted'

export interface DetailedOutlineBatchAuthorityV1 {
  operationFingerprint?: string
  assertCommitAuthority: (transaction?: Transaction) => Promise<void>
}

export interface DetailedOutlineBatchDecisionProofV1 extends DetailedOutlineBatchAuthorityV1 {
  expectedLastSequence: number
  assertBeforeAdoption?: (transaction: Transaction) => Promise<void>
}

export type DetailedOutlineBatchOperationV1 = 'enhanced'

export function detailedOutlineBatchStepIdV1(outlineNodeId: number): string {
  return `detailed-outline.batch:${outlineNodeId}`
}

export interface DetailedOutlineBatchCandidateV1 {
  version: 1
  type: typeof DETAILED_OUTLINE_BATCH_GENERATION_CANDIDATE_TYPE_V1
  projectId: number
  runId: number
  stepId: string
  outlineNodeId: number
  worldGroupId: number | null
  operation: DetailedOutlineBatchOperationV1
  sourceSummaryHash: string
  output: string
  outputHash: string
  contextManifestHash: string
  gatewayEvidenceVersion?: 3
  workspaceScope: WorkspaceScope
  createdAt: number
  durable: {
    runId: number
    stepId: string
    attempt: number
    candidateHash: string
  }
}

function isCandidate(value: unknown): value is DetailedOutlineBatchCandidateV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const candidate = value as Partial<DetailedOutlineBatchCandidateV1>
  return candidate.version === 1
    && candidate.type === DETAILED_OUTLINE_BATCH_GENERATION_CANDIDATE_TYPE_V1
    && typeof candidate.projectId === 'number'
    && typeof candidate.runId === 'number'
    && typeof candidate.stepId === 'string'
    && typeof candidate.outlineNodeId === 'number'
    && candidate.operation === 'enhanced'
    && typeof candidate.sourceSummaryHash === 'string'
    && typeof candidate.output === 'string'
    && typeof candidate.outputHash === 'string'
    && typeof candidate.contextManifestHash === 'string'
    && (candidate.gatewayEvidenceVersion === undefined || candidate.gatewayEvidenceVersion === 3)
    && !!candidate.workspaceScope
    && candidate.workspaceScope.projectId === candidate.projectId
    && !!candidate.durable
    && candidate.durable.runId === candidate.runId
    && candidate.durable.stepId === candidate.stepId
    && typeof candidate.durable.attempt === 'number'
    && typeof candidate.durable.candidateHash === 'string'
}

export async function hashDetailedOutlineBatchCandidateV1(
  candidate: DetailedOutlineBatchCandidateV1,
): Promise<string> {
  if (candidate.gatewayEvidenceVersion === 3
    && candidate.durable.candidateHash === candidate.outputHash) {
    return candidate.outputHash
  }
  return hashCanonicalValue({
    draft: candidate.output,
    payload: {
      version: candidate.version,
      type: candidate.type,
      projectId: candidate.projectId,
      runId: candidate.runId,
      stepId: candidate.stepId,
      outlineNodeId: candidate.outlineNodeId,
      worldGroupId: candidate.worldGroupId,
      operation: candidate.operation,
      sourceSummaryHash: candidate.sourceSummaryHash,
      outputHash: candidate.outputHash,
      contextManifestHash: candidate.contextManifestHash,
      ...(candidate.gatewayEvidenceVersion ? { gatewayEvidenceVersion: candidate.gatewayEvidenceVersion } : {}),
      workspaceScope: candidate.workspaceScope,
    },
  })
}

export function buildDetailedOutlineBatchRunContractV1(input: {
  instructionLocale?: LangCode
  projectId: number
  worldGroupId: number | null
  outlineNodeIds: number[]
  formalEntry?: AgentRunFormalAIEntryBindingV1
}) {
  const ids = [...new Set(input.outlineNodeIds)]
  if (!ids.length) throw new SfProjectCopyError("/source_982db05c5ec9abd845c4fd7c", '批量细纲任务至少需要一个章节。')
  const skill = getAgentSkillV1('outline.details', 'outline')
  return {
    version: 1 as const,
    objective: detailGenerationTranslatorV1(input.instructionLocale ?? 'zh-CN')('objectiveBatch', { count: String(ids.length) }),
    workflowKind: 'long-running-resumable' as const,
    scope: {
      projectId: input.projectId,
      worldGroupId: input.worldGroupId,
      outlineNodeIds: ids,
    },
    permissions: {
      contextSourceKeys: resolveAgentSkillContextSourceKeysV1(skill),
      writeTargets: skill.writeTargets.map(target => ({
        table: target.table,
        fields: [...target.fields],
        mode: 'author-confirmed' as const,
        ...(target.adoptionExtension ? { adoptionExtension: target.adoptionExtension } : {}),
      })),
    },
    executionBindings: ids.map(outlineNodeId => ({
      stepId: detailedOutlineBatchStepIdV1(outlineNodeId),
      ...createAgentSkillExecutionBindingV1(skill),
      ...(input.instructionLocale ? { instructionLocale: input.instructionLocale } : {}),
      ...(input.formalEntry ? { formalEntry: input.formalEntry } : {}),
    })),
    budget: {
      maxModelCalls: ids.length,
      maxToolCalls: 0,
      maxInputTokens: 16_000 * ids.length,
      maxOutputTokens: 8_000 * ids.length,
      maxAttemptsPerStep: 2,
      maxProtocolErrors: ids.length,
    },
    acceptance: [
      { id: 'detailed-outline-batch.candidates', kind: 'output-present' as const, required: true },
      { id: 'detailed-outline-batch.confirmed', kind: 'author-confirmed' as const, required: true },
      { id: 'detailed-outline-batch.adopted', kind: 'adoption-committed' as const, required: true },
      { id: 'detailed-outline-batch.post-state', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'detailed-outline-batch.terminal',
      kind: 'terminal' as const,
      verifier: DETAILED_OUTLINE_BATCH_GENERATION_VERIFIER_V1,
      criterionIds: [
        'detailed-outline-batch.candidates',
        'detailed-outline-batch.confirmed',
        'detailed-outline-batch.adopted',
        'detailed-outline-batch.post-state',
      ],
    }],
    failurePolicy: {
      onProtocolError: 'retry' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

/** Formal batch DETAIL-1 contract freezes the same V2 Skill/Gateway snapshot per chapter step. */
export async function buildDetailedOutlineBatchRunContractV3(input: {
  instructionLocale?: LangCode
  projectId: number
  worldGroupId: number | null
  outlineNodeIds: number[]
  formalEntry: AgentRunFormalAIEntryBindingV1
}): Promise<AgentRunContractV3> {
  const baseContract = buildDetailedOutlineBatchRunContractV1(input)
  const skill = getAgentSkillV1('outline.details', 'outline')
  const binding = await createAgentSkillExecutionBindingV2(skill, {
    writeTargets: skill.writeTargets.map(target => ({
      table: target.table,
      fields: [...target.fields],
      mode: 'author-confirmed' as const,
      ...(target.adoptionExtension ? { adoptionExtension: target.adoptionExtension } : {}),
    })),
  })
  await assertAgentSkillExecutionBindingIntegrityV2(binding, getProjectCopy().text('/source_79e64cdceb86dd250bb5d2a8'))
  const ids = [...new Set(input.outlineNodeIds)]
  return {
    ...baseContract,
    version: 3,
    executionBoundary: 'formal',
    permissions: {
      contextSourceKeys: [...binding.contextSourceKeys],
      writeTargets: binding.writeTargets.map(target => ({ ...target, fields: [...target.fields] })),
    },
    executionBindings: ids.map(outlineNodeId => ({
      stepId: detailedOutlineBatchStepIdV1(outlineNodeId),
      ...binding,
      ...(input.instructionLocale ? { instructionLocale: input.instructionLocale } : {}),
      formalEntry: input.formalEntry,
    })),
  }
}

export async function createDetailedOutlineBatchDurableRunV1(input: {
  instructionLocale?: LangCode
  scope: WorkspaceScope
  worldGroupId: number | null
  outlineNodeIds: number[]
  authority?: DetailedOutlineBatchAuthorityV1
  targetRevisions?: Readonly<Record<number, string>>
  requestedNodeIds?: number[]
}): Promise<AgentRunSnapshotV1> {
  const formalEntry = await freezeFormalAIEntryBindingV1(DETAILED_OUTLINE_BATCH_FORMAL_ENTRY_ID_V1)
  const conversation = await getOrCreateAgentConversation({
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    purpose: DETAILED_OUTLINE_BATCH_GENERATION_CONVERSATION_PURPOSE_V1,
    title: detailGenerationTranslatorV1(input.instructionLocale ?? 'zh-CN')('batchConversation'),
    scope: input.scope,
    assertCommitAuthority: input.authority?.assertCommitAuthority,
  })
  return createAgentRunV1({
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    conversationId: conversation.id ?? null,
    ...(input.authority && { initialize: {
      tables: [db.agentConversations, db.agentEvents],
      async record(snapshot, transaction) {
        await input.authority!.assertCommitAuthority(transaction)
        if (conversation.id == null) throw new SfProjectCopyError('/source_545521aa1e14702c67a62756', '批量细纲运行缺少原生会谈。')
        await appendAgentEvent({ projectId: input.scope.projectId, scope: input.scope, conversationId: conversation.id,
          durableRunId: snapshot.run.id, kind: 'task', content: getProjectCopy(input.instructionLocale).text('/source_6774a237fa0774e170d078cb'), payload: {
            version: 1, type: DETAILED_OUTLINE_BATCH_STARTED_V1, runId: snapshot.run.id,
            operationFingerprint: input.authority!.operationFingerprint, targetRevisions: input.targetRevisions, requestedNodeIds: input.requestedNodeIds,
          } }, transaction)
        return snapshot
      },
    } }),
    contract: await buildDetailedOutlineBatchRunContractV3({
      ...(input.instructionLocale ? { instructionLocale: input.instructionLocale } : {}),
      projectId: input.scope.projectId,
      worldGroupId: input.worldGroupId,
      outlineNodeIds: input.outlineNodeIds,
      formalEntry,
    }),
  })
}

function assertDetailedOutlineBatchExecutionBindingV1(
  snapshot: AgentRunSnapshotV1,
  outlineNodeId: number,
): void {
  if (!snapshot.contract.executionBindings) return
  const stepId = detailedOutlineBatchStepIdV1(outlineNodeId)
  const binding = snapshot.contract.executionBindings.find(item => item.stepId === stepId)
  if (!binding) throw ((sfErrorP02) => new SfProjectCopyError("/source_dc7690a75e343efb62a08e34", `批量细纲 RunContract 缺少 ${sfErrorP02} 执行绑定。`, {p0: sfErrorP02}))(`${(stepId)}`)
  const { stepId: _stepId, formalEntry: _formalEntry, instructionLocale: _instructionLocale, ...skillBinding } = binding
  if (skillBinding.version === 2) {
    if (skillBinding.skillId !== 'outline.details'
      || !skillBinding.contextSourceKeys.includes('ragSelection')
      || !skillBinding.writeTargets.some(target => target.table === 'detailedOutlines')) {
      throw new SfProjectCopyError("/source_bb33eb31cc34e71553d95ff4", '批量细纲 V2 Skill 执行绑定与 required Gateway/写目标不匹配。')
    }
    return
  }
  assertAgentSkillExecutionBindingV1(skillBinding, getAgentSkillV1('outline.details', 'outline'), getProjectCopy().text('/source_6f0111a74604836435b2492c'))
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

export async function beginDetailedOutlineBatchStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  contextManifest: ContextManifestV1
  binding: {
    outlineNodeId: number
    sourceSummaryHash: string
    promptHash: string
  }
}): Promise<AgentRunSnapshotV1> {
  const stepId = detailedOutlineBatchStepIdV1(input.binding.outlineNodeId)
  if (input.contextManifest.runId !== input.snapshot.run.id
    || input.contextManifest.stepId !== stepId) {
    throw new SfProjectCopyError("/source_fe8f9a2d26b1793c689df4d7", '批量细纲 Context Manifest 与 durable run 不匹配。')
  }
  let next = await append(input.scope, input.snapshot, 'step.scheduled', { stepId })
  next = await append(input.scope, next, 'step.started', { stepId, attempt: 1 })
  next = await append(input.scope, next, 'context.assembled', {
    stepId,
    attempt: 1,
    manifestHash: input.contextManifest.manifestHash,
  })
  return append(input.scope, next, 'model.requested', {
    stepId,
    attempt: 1,
    bindingHash: await hashCanonicalValue(input.binding),
  })
}

export interface DetailedOutlineBatchGatewayAttemptV1 {
  execution: ContextGatewayExecutionV1
  baseManifest: ContextManifestV2
  preflight: ContextGatewayPreflightEvidenceV1
}

/** Batch DETAIL-1 path: exact Gateway preflight is durable before the model request. */
export async function beginDetailedOutlineBatchGatewayStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  worldGroupId: number | null
  outlineNodeId: number
  assembled: AssembleContextResult
  messages: ChatMessage[]
  binding: {
    sourceSummaryHash: string
    promptHash: string
  }
}): Promise<{ snapshot: AgentRunSnapshotV1; attempt: DetailedOutlineBatchGatewayAttemptV1 }> {
  assertDetailedOutlineBatchExecutionBindingV1(input.snapshot, input.outlineNodeId)
  const frozenSkillBinding = input.snapshot.contract.executionBindings
    ?.find(item => item.stepId === detailedOutlineBatchStepIdV1(input.outlineNodeId))
  if (frozenSkillBinding?.version === 2) {
    const { stepId: _stepId, formalEntry: _formalEntry, instructionLocale: _instructionLocale, ...skillBinding } = frozenSkillBinding
    await assertAgentSkillExecutionBindingIntegrityV2(skillBinding, getProjectCopy().text('/source_1cf8bfdc2ee2ecf08716290c'))
  }
  const execution = detailedOutlineGatewayExecutionFromAssemblyV1(input.assembled)
  if (!execution) throw new SfProjectCopyError("/source_3926100a486eb9ec2a390562", '正式批量细纲缺少 required Context Gateway 执行结果。')
  const stepId = detailedOutlineBatchStepIdV1(input.outlineNodeId)
  const formalEntry = input.snapshot.contract.executionBindings
    ?.find(item => item.stepId === stepId)?.formalEntry
  if (!formalEntry) throw new SfProjectCopyError("/source_9743154b8062539f97badc1c", '批量细纲 RunContract 缺少 FormalAIEntry snapshot。')
  const entry = await assertFormalAIEntrySnapshotIntegrityV1(formalEntry)
  if (entry.entryId !== DETAILED_OUTLINE_BATCH_FORMAL_ENTRY_ID_V1
    || entry.skillId !== 'outline.details' || !entry.adoptAllowed
    || !entry.adoptionTargets.includes('detailedOutlines')) {
    throw new SfProjectCopyError("/source_c6a5f1408b9c16b63adfff67", '批量细纲 FormalAIEntry 与 Skill/采纳目标不匹配。')
  }
  const manifestV1 = await detailedOutlineBatchManifestV1({
    runId: input.snapshot.run.id,
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    outlineNodeId: input.outlineNodeId,
    assembled: input.assembled,
  })
  const baseManifest = await createContextManifestV2FromV1({ manifest: manifestV1, scope: input.scope })
  let snapshot = await append(input.scope, input.snapshot, 'step.scheduled', { stepId })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId, attempt: 1 })
  const recorded = await recordContextGatewayPreflightEvidenceV1({
    scope: input.scope,
    runId: snapshot.run.id,
    stepId,
    attempt: 1,
    contextPacket: execution.contextPacket,
    selector: execution.selector,
    renderedRequest: input.messages,
    sourceSnapshots: execution.sourceSnapshots,
    toolTranscript: execution.toolTranscript,
    expectedLastSequence: snapshot.projection.lastSequence,
  })
  snapshot = await append(input.scope, recorded.snapshot, 'model.requested', {
    stepId,
    attempt: 1,
    bindingHash: await hashCanonicalValue({ outlineNodeId: input.outlineNodeId, ...input.binding }),
  })
  return { snapshot, attempt: { execution, baseManifest, preflight: recorded.evidence } }
}

/** Finalizes the exact batch response and ContextManifestV3 before candidate.persisted. */
export async function finalizeDetailedOutlineBatchGatewayStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  outlineNodeId: number
  attempt: DetailedOutlineBatchGatewayAttemptV1
  output: string
}): Promise<{ snapshot: AgentRunSnapshotV1; manifest: ContextManifestV3 }> {
  const stepId = detailedOutlineBatchStepIdV1(input.outlineNodeId)
  const outputHash = await hashCanonicalValue(input.output)
  const snapshot = await append(input.scope, input.snapshot, 'model.responded', {
    stepId, attempt: 1, outputHash,
  })
  const finalized = await finalizeContextGatewayAttemptEvidenceV1({
    scope: input.scope,
    runId: snapshot.run.id,
    stepId,
    attempt: 1,
    baseManifest: input.attempt.baseManifest,
    preflight: input.attempt.preflight,
    selector: input.attempt.execution.selector,
    sufficiency: input.attempt.execution.sufficiency,
    retrievalTrace: input.attempt.execution.retrievalTrace,
    gatewayVersionHash: input.attempt.execution.contextPacket.gatewayVersionHash,
    policyHash: input.attempt.execution.contextPacket.policyHash,
    rawResponse: input.output,
    candidateHash: outputHash,
    expectedLastSequence: snapshot.projection.lastSequence,
  })
  return { snapshot: finalized.snapshot, manifest: finalized.manifest }
}

export async function recordDetailedOutlineBatchModelOutputV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  outlineNodeId: number
  output: string
}): Promise<AgentRunSnapshotV1> {
  const stepId = detailedOutlineBatchStepIdV1(input.outlineNodeId)
  const step = input.snapshot.projection.steps[stepId]
  if (!step || step.status !== 'running') throw new SfProjectCopyError("/source_f2b77451c5cbc12c143c585f", '批量细纲步骤不在模型响应状态。')
  return append(input.scope, input.snapshot, 'model.responded', {
    stepId,
    attempt: step.attempt,
    outputHash: await hashCanonicalValue(input.output),
  })
}

export async function failDetailedOutlineBatchStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  outlineNodeId: number
  code: string
  retryable?: boolean
}): Promise<AgentRunSnapshotV1> {
  const stepId = detailedOutlineBatchStepIdV1(input.outlineNodeId)
  let next = input.snapshot
  let step = next.projection.steps[stepId]
  if (!step) {
    next = await append(input.scope, next, 'step.scheduled', { stepId })
    next = await append(input.scope, next, 'step.started', { stepId, attempt: 1 })
    step = next.projection.steps[stepId]
  }
  if (!step || !['running', 'scheduled'].includes(step.status)) return next
  if (step.status === 'scheduled') {
    next = await append(input.scope, next, 'step.started', { stepId, attempt: 1 })
  }
  return append(input.scope, next, 'step.failed', {
    stepId,
    attempt: step.status === 'scheduled' ? 1 : step.attempt,
    code: input.code.trim().slice(0, 160) || 'detailed_outline_batch_failed',
    retryable: input.retryable ?? true,
  })
}

export async function pauseDetailedOutlineBatchRunV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  reason: string
  authority?: DetailedOutlineBatchAuthorityV1
}): Promise<AgentRunSnapshotV1> {
  if (!['running', 'awaiting_confirmation'].includes(input.snapshot.projection.state)) {
    return input.snapshot
  }
  return appendAgentRunEventV1({
    scope: input.scope, runId: input.snapshot.run.id, expectedLastSequence: input.snapshot.projection.lastSequence,
    type: 'run.paused', assertCommitAuthority: input.authority?.assertCommitAuthority,
    payload: { reason: input.reason.trim().slice(0, 1_000) || getProjectCopy().text('/source_f14f53dcefdbdafcd923a7d0'), recoverable: true,
      ...(input.authority?.operationFingerprint && { operationFingerprint: input.authority.operationFingerprint }) },
  })
}

export async function cancelDetailedOutlineBatchRunV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  reason?: string
  authority?: DetailedOutlineBatchAuthorityV1
}): Promise<AgentRunSnapshotV1> {
  if (['completed', 'failed', 'cancelled'].includes(input.snapshot.projection.state)) {
    return input.snapshot
  }
  return appendAgentRunEventV1({
    scope: input.scope, runId: input.snapshot.run.id, expectedLastSequence: input.snapshot.projection.lastSequence,
    type: 'run.cancelled', assertCommitAuthority: input.authority?.assertCommitAuthority,
    payload: { reason: input.reason?.trim().slice(0, 1_000) || getProjectCopy().text('/source_0fb95dba12607cfde4f35e28'),
      ...(input.authority?.operationFingerprint && { operationFingerprint: input.authority.operationFingerprint }) },
  })
}

export async function persistDetailedOutlineBatchCandidateV1(input: {
  scope: WorkspaceScope
  candidate: DetailedOutlineBatchCandidateV1
}): Promise<{ conversation: AgentConversation & { id: number }; event: AgentEvent & { id: number } }> {
  if (input.candidate.projectId !== input.scope.projectId
    || input.candidate.workspaceScope.projectId !== input.scope.projectId
    || input.candidate.workspaceScope.worldId !== input.scope.worldId
    || input.candidate.workspaceScope.workId !== input.scope.workId) {
    throw new SfProjectCopyError("/source_57a57bf31d969f52d98bfac3", '批量细纲候选 WorkspaceScope 不匹配。')
  }
  const outline = await db.outlineNodes.get(input.candidate.outlineNodeId)
  if (!outline || !await assertRecordInScope(input.scope, 'outlineNodes', outline, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_ab60ebf6a27709b935ed05c8", '批量细纲候选的大纲节点不存在或越界。')
  }
  const conversation = await getOrCreateAgentConversation({
    projectId: input.scope.projectId,
    worldGroupId: input.candidate.worldGroupId,
    purpose: DETAILED_OUTLINE_BATCH_GENERATION_CONVERSATION_PURPOSE_V1,
    title: getProjectCopy().text('/source_60a10eaf97240d3e975b6ade'),
    scope: input.scope,
  })
  if (conversation.id == null) throw new SfProjectCopyError("/source_11ecdbfe4be560c80d4243cd", '批量细纲候选对话缺少持久化 ID。')
  const event = await appendAgentEvent({
    projectId: input.scope.projectId,
    conversationId: conversation.id,
    durableRunId: input.candidate.runId,
    kind: 'candidate',
    content: input.candidate.output,
    payload: {
      version: input.candidate.version,
      type: input.candidate.type,
      projectId: input.candidate.projectId,
      runId: input.candidate.runId,
      runStepId: input.candidate.stepId,
      outlineNodeId: input.candidate.outlineNodeId,
      worldGroupId: input.candidate.worldGroupId,
      operation: input.candidate.operation,
      sourceSummaryHash: input.candidate.sourceSummaryHash,
      outputHash: input.candidate.outputHash,
      contextManifestHash: input.candidate.contextManifestHash,
      ...(input.candidate.gatewayEvidenceVersion
        ? { gatewayEvidenceVersion: input.candidate.gatewayEvidenceVersion }
        : {}),
      workspaceScope: input.candidate.workspaceScope,
      candidateHash: input.candidate.durable.candidateHash,
    },
    scope: input.scope,
  })
  return {
    conversation: conversation as AgentConversation & { id: number },
    event: event as AgentEvent & { id: number },
  }
}

export async function recordDetailedOutlineBatchCandidateV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  candidate: DetailedOutlineBatchCandidateV1
}): Promise<AgentRunSnapshotV1> {
  const step = input.snapshot.projection.steps[input.candidate.stepId]
  if (!isCandidate(input.candidate)
    || input.candidate.runId !== input.snapshot.run.id
    || !step
    || step.status !== 'running'
    || step.attempt !== input.candidate.durable.attempt) {
    throw new SfProjectCopyError("/source_08eb4a5cf58bcdac223e6346", '批量细纲候选 durable evidence 不匹配。')
  }
  if (await hashDetailedOutlineBatchCandidateV1(input.candidate) !== input.candidate.durable.candidateHash) {
    throw new SfProjectCopyError("/source_e93e10fc586702542a84010d", '批量细纲候选 hash 不匹配。')
  }
  const responded = input.snapshot.events.some(event => (
    event.type === 'model.responded'
      && event.payload.stepId === input.candidate.stepId
      && event.payload.attempt === input.candidate.durable.attempt
  ))
  let next = input.snapshot
  if (!responded) {
    next = await append(input.scope, next, 'model.responded', {
      stepId: input.candidate.stepId,
      attempt: input.candidate.durable.attempt,
      outputHash: input.candidate.outputHash,
    })
  }
  return append(input.scope, next, 'candidate.persisted', {
    stepId: input.candidate.stepId,
    attempt: input.candidate.durable.attempt,
    candidateHash: input.candidate.gatewayEvidenceVersion === 3
      ? input.candidate.outputHash
      : input.candidate.durable.candidateHash,
    requiresConfirmation: true,
  })
}

export async function readLatestDetailedOutlineBatchCandidatesV1(input: {
  scope: WorkspaceScope
  runId: number
  includeSucceeded?: boolean
  includeRejected?: boolean
  recover?: boolean
}): Promise<DetailedOutlineBatchCandidateV1[]> {
  const conversations = (await readOwnedRows<AgentConversation>(input.scope, 'agentConversations', { owner: 'work' }))
    .filter(row => row.purpose === DETAILED_OUTLINE_BATCH_GENERATION_CONVERSATION_PURPOSE_V1)
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const candidates: DetailedOutlineBatchCandidateV1[] = []
  for (const conversation of conversations) {
    if (conversation.id == null) continue
    for (const event of await readAgentEvents(conversation.id, input.scope)) {
      if (event.kind !== 'candidate') continue
      let raw: Record<string, any>
      try { raw = JSON.parse(event.payload) as Record<string, any> } catch { continue }
      const candidate: DetailedOutlineBatchCandidateV1 = {
        version: raw.version,
        type: raw.type,
        projectId: raw.projectId,
        runId: raw.runId,
        stepId: raw.runStepId,
        outlineNodeId: raw.outlineNodeId,
        worldGroupId: raw.worldGroupId ?? conversation.worldGroupId ?? null,
        operation: raw.operation,
        sourceSummaryHash: raw.sourceSummaryHash,
        output: event.content,
        outputHash: raw.outputHash,
        contextManifestHash: raw.contextManifestHash,
        gatewayEvidenceVersion: raw.gatewayEvidenceVersion,
        workspaceScope: raw.workspaceScope,
        createdAt: event.createdAt,
        durable: {
          runId: raw.runId,
          stepId: raw.runStepId,
          attempt: 1,
          candidateHash: raw.candidateHash,
        },
      }
      if (!isCandidate(candidate) || candidate.runId !== input.runId) continue
      if (await hashDetailedOutlineBatchCandidateV1(candidate) !== candidate.durable.candidateHash) continue
      const step = snapshot.projection.steps[candidate.stepId]
      if (input.recover !== false && step?.status === 'running' && !step.candidateHash) {
        snapshot = await recordDetailedOutlineBatchCandidateV1({
          scope: input.scope,
          snapshot,
          candidate,
        })
      }
      const recoveredStep = snapshot.projection.steps[candidate.stepId]
      if ((recoveredStep?.status === 'awaiting_confirmation' || (
        input.includeSucceeded && recoveredStep?.status === 'succeeded'
      ) || (input.includeRejected && recoveredStep?.confirmation === 'reject'))
        && recoveredStep?.candidateHash === candidate.durable.candidateHash) {
        candidates.push(candidate)
      }
    }
  }
  return candidates.sort((left, right) => left.createdAt - right.createdAt)
}

export async function readLatestRecoverableDetailedOutlineBatchCandidateV1(input: {
  scope: WorkspaceScope
}): Promise<DetailedOutlineBatchCandidateV1 | null> {
  const conversations = (await readOwnedRows<AgentConversation>(input.scope, 'agentConversations', { owner: 'work' }))
    .filter(row => row.purpose === DETAILED_OUTLINE_BATCH_GENERATION_CONVERSATION_PURPOSE_V1)
  const runIds = new Set<number>()
  for (const conversation of conversations) {
    if (conversation.id == null) continue
    for (const event of await readAgentEvents(conversation.id, input.scope)) {
      if (event.kind !== 'candidate') continue
      try {
        const payload = JSON.parse(event.payload) as Record<string, unknown>
        if (typeof payload.runId === 'number') runIds.add(payload.runId)
      } catch {
        // Damaged conversational evidence is ignored; the durable run remains authoritative.
      }
    }
  }
  const candidates: DetailedOutlineBatchCandidateV1[] = []
  for (const runId of runIds) {
    try {
      candidates.push(...await readLatestDetailedOutlineBatchCandidatesV1({ scope: input.scope, runId }))
    } catch {
      // Cross-work or damaged runs are not recoverable in the current workspace.
    }
  }
  return candidates.sort((left, right) => right.createdAt - left.createdAt)[0] ?? null
}

/** Explicit author decisions may resume a paused candidate, never replay its model. */
async function resumeBatchCandidateDecision(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1): Promise<AgentRunSnapshotV1> {
  if (snapshot.projection.state === 'paused') {
    const saved = await createAgentRunCheckpointV1({ scope, runId: snapshot.run.id, expectedLastSequence: snapshot.projection.lastSequence })
    snapshot = saved.snapshot
  }
  if (snapshot.projection.state === 'paused' || snapshot.projection.state === 'recovering') {
    const plan = await beginAgentRunRecoveryV1({ scope, runId: snapshot.run.id, expectedLastSequence: snapshot.projection.lastSequence })
    return completeAgentRunRecoveryV1({ scope, runId: snapshot.run.id, checkpointHash: plan.checkpointHash, expectedLastSequence: plan.snapshot.projection.lastSequence })
  }
  return snapshot
}

function appendBatchDecisionEvent(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, transaction: Transaction,
  type: 'confirmation.recorded' | 'adoption.started' | 'adoption.committed' | 'step.succeeded' | 'run.paused', payload: unknown,
) {
  return Dexie.Promise.resolve(appendPrivilegedAgentRunEventInTransactionV1(snapshot, parseAgentRunEventV1({
    version: 1, runId: snapshot.run.id, sequence: snapshot.projection.lastSequence + 1, createdAt: Date.now(),
    generation: snapshot.projection.generation, projectId: scope.projectId, worldGroupId: snapshot.run.worldGroupId ?? null,
    contractHash: snapshot.projection.contractHash, type, payload,
  }), undefined, transaction))
}

function writeVerifiedBatchDecision<T>(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, proof: DetailedOutlineBatchDecisionProofV1,
  tables: Table[], write: (transaction: Transaction) => Promise<T>,
): Promise<T> {
  return withAgentRunMutationLockV1(snapshot.run.id, () => db.transaction('rw',
    scopeTransactionTables(db.agentRuns, db.agentRunEvents, ...tables), transaction => Dexie.Promise.resolve(proof.assertCommitAuthority(transaction))
      .then(() => transaction.table(db.agentRuns.name).get(snapshot.run.id))
      .then(row => {
        if (!row || row.projectionHash !== snapshot.run.projectionHash || row.lastSequence !== snapshot.projection.lastSequence
          || row.workId !== scope.workId || row.projectId !== scope.projectId) throw new SfProjectCopyError('/source_24456579e50ab80a556ae75a', '批量细纲运行已推进，请重新核对。')
        return write(transaction)
      }),
  ))
}

export async function rejectDetailedOutlineBatchCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  candidate: DetailedOutlineBatchCandidateV1
  pauseReason?: string
  proof?: DetailedOutlineBatchDecisionProofV1
}): Promise<AgentRunSnapshotV1> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  if (input.proof && snapshot.projection.lastSequence !== input.proof.expectedLastSequence) throw new SfProjectCopyError('/source_24456579e50ab80a556ae75a', '批量细纲运行已推进，请重新核对。')
  const step = snapshot.projection.steps[input.candidate.stepId]
  if (!step || step.status !== 'awaiting_confirmation' || step.candidateHash !== input.candidate.durable.candidateHash) {
    throw new SfProjectCopyError("/source_0734e7801e7720e93fa17204", '批量细纲候选当前不等待作者确认。')
  }
  await input.proof?.assertCommitAuthority()
  snapshot = await resumeBatchCandidateDecision(input.scope, snapshot)
  const decision = {
    stepId: input.candidate.stepId,
    candidateHash: input.candidate.durable.candidateHash,
    decision: 'reject' as const,
  }
  const pause = {
    reason: input.pauseReason ?? getProjectCopy().text('/source_a7d727f372e61fb57f9be1bd'),
    recoverable: true,
    ...(input.proof?.operationFingerprint && { operationFingerprint: input.proof.operationFingerprint }),
  }
  if (input.proof) {
    const original = snapshot
    return writeVerifiedBatchDecision(input.scope, original, input.proof, [], tx =>
      appendBatchDecisionEvent(input.scope, original, tx, 'confirmation.recorded', decision)
        .then(confirmed => appendBatchDecisionEvent(input.scope, confirmed, tx, 'run.paused', pause)))
  }
  snapshot = await append(input.scope, snapshot, 'confirmation.recorded', decision)
  return append(input.scope, snapshot, 'run.paused', pause)
}

export async function commitDetailedOutlineBatchCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  candidate: DetailedOutlineBatchCandidateV1
  output: string
  currentSourceSummaryHash: () => Promise<string>
  adopt: (transaction?: Transaction) => Promise<void>
  postState: (transaction?: Transaction) => Promise<unknown>
  postStateMatches?: (postState: unknown) => boolean
  proof?: DetailedOutlineBatchDecisionProofV1
}): Promise<AgentRunSnapshotV1> {
  await assertDetailedOutlineTargetsUnwrittenFutureV1({
    scope: input.scope,
    worldGroupId: input.candidate.worldGroupId,
    outlineNodeId: input.candidate.outlineNodeId,
  })
  if (input.output !== input.candidate.output
    || await hashCanonicalValue(input.output) !== input.candidate.outputHash
    || await hashDetailedOutlineBatchCandidateV1(input.candidate) !== input.candidate.durable.candidateHash) {
    throw new SfProjectCopyError("/source_62bb595068b975ebbb9ec464", '批量细纲候选已变化或 hash 校验失败。')
  }
  const beforeDecision = await readAgentRunV1(input.scope, input.runId)
  if (input.proof && beforeDecision.projection.lastSequence !== input.proof.expectedLastSequence) throw new SfProjectCopyError('/source_24456579e50ab80a556ae75a', '批量细纲运行已推进，请重新核对。')
  const pendingStep = beforeDecision.projection.steps[input.candidate.stepId]
  if (!pendingStep || pendingStep.status !== 'awaiting_confirmation' || pendingStep.candidateHash !== input.candidate.durable.candidateHash) {
    throw new SfProjectCopyError("/source_7680c39f29c63f705cb63a51", '批量细纲候选不在等待作者确认状态。')
  }
  await input.proof?.assertCommitAuthority()
  await resumeBatchCandidateDecision(input.scope, beforeDecision)
  if (await input.currentSourceSummaryHash() !== input.candidate.sourceSummaryHash) {
    let stale = await readAgentRunV1(input.scope, input.runId)
    const step = stale.projection.steps[input.candidate.stepId]
    if (step?.status === 'awaiting_confirmation') {
      stale = await append(input.scope, stale, 'candidate.staled', {
        stepId: input.candidate.stepId,
        candidateHash: input.candidate.durable.candidateHash,
        reason: 'source_changed',
      })
    }
    throw new SfProjectCopyError("/source_c9e01fdff51c73222388764d", '章节大纲已变化，批量细纲候选已过期。')
  }
  if (input.candidate.gatewayEvidenceVersion === 3) {
    await assertContextGatewayCandidateAdoptableV1({
      skill: getAgentSkillV1('outline.details', 'outline'),
      writeTarget: 'detailedOutlines.scenes',
      scope: input.scope,
      worldGroupId: input.candidate.worldGroupId,
      runId: input.runId,
      stepId: input.candidate.stepId,
      attempt: input.candidate.durable.attempt,
      candidateHash: input.candidate.durable.candidateHash,
      contextManifestHash: input.candidate.contextManifestHash,
    })
  }
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const step = snapshot.projection.steps[input.candidate.stepId]
  if (!step || step.status !== 'awaiting_confirmation' || step.candidateHash !== input.candidate.durable.candidateHash) {
    throw new SfProjectCopyError("/source_7680c39f29c63f705cb63a51", '批量细纲候选不在等待作者确认状态。')
  }
  if (input.proof) {
    const { scope, candidate, proof } = input
    const original = snapshot
    const stepId = candidate.stepId
    const candidateHash = candidate.durable.candidateHash
    const intentHash = await hashCanonicalValue({ candidateHash })
    return writeVerifiedBatchDecision(scope, original, proof,
      scopeTransactionTables(db.chapters, db.agentConversations, db.agentEvents, ...adoptionTransactionTablesV1('detailedOutlines', undefined, { callerOwned: true })),
      async transaction => {
        await proof.assertBeforeAdoption?.(transaction)
        await assertDetailedOutlineTargetsUnwrittenFutureV1({ scope, outlineNodeId: candidate.outlineNodeId, worldGroupId: candidate.worldGroupId, transaction })
        let current = await appendBatchDecisionEvent(scope, original, transaction, 'confirmation.recorded', { stepId, candidateHash, decision: 'adopt' })
        current = await appendBatchDecisionEvent(scope, current, transaction, 'adoption.started', { stepId, candidateHash, intentHash })
        await input.adopt(transaction)
        const stored = await input.postState(transaction)
        if (!stored || !input.postStateMatches?.(stored)) throw new SfProjectCopyError('/source_bde39e975a7cfb8e05b4897c', '批量细纲采纳后无法按原候选核验正式数据。')
        const postStateHash = hashCanonicalValueInTransactionV1(stored)
        if (current.run.conversationId == null) throw new SfProjectCopyError('/source_34ccc0e37be73f1bb36abf81', '批量细纲采纳缺少原生会谈。')
        await appendAgentEvent({ projectId: scope.projectId, scope, conversationId: current.run.conversationId, durableRunId: input.runId,
          kind: 'confirmation', content: getProjectCopy().text('/source_795419646821c1ce3ca5b851'), payload: {
            version: 1, type: DETAILED_OUTLINE_BATCH_ADOPTED_V1, runId: input.runId, outlineNodeId: candidate.outlineNodeId,
            candidateHash, postStateHash, operationFingerprint: proof.operationFingerprint,
          } }, transaction)
        current = await appendBatchDecisionEvent(scope, current, transaction, 'adoption.committed', {
          stepId, candidateHash, adoptionHash: hashCanonicalValueInTransactionV1({ candidateHash, postStateHash }),
        })
        return appendBatchDecisionEvent(scope, current, transaction, 'step.succeeded', {
          stepId, attempt: candidate.durable.attempt, outputHash: candidateHash,
        })
      })
  }
  snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
    stepId: input.candidate.stepId,
    candidateHash: input.candidate.durable.candidateHash,
    decision: 'adopt',
  })
  snapshot = await append(input.scope, snapshot, 'adoption.started', {
    stepId: input.candidate.stepId,
    candidateHash: input.candidate.durable.candidateHash,
    intentHash: await hashCanonicalValue({ candidateHash: input.candidate.durable.candidateHash }),
  })
  try {
    await input.adopt()
    const postState = await input.postState()
    if (postState == null) throw new SfProjectCopyError("/source_16b440fea9e466c41702f012", '批量细纲采纳后正式数据不存在。')
    if (input.postStateMatches && !input.postStateMatches(postState)) {
      throw new SfProjectCopyError("/source_84b30594c280e31bbb328ff8", '批量细纲采纳后的正式数据与作者确认候选不一致。')
    }
    const postStateHash = await hashCanonicalValue(postState)
    snapshot = await append(input.scope, snapshot, 'adoption.committed', {
      stepId: input.candidate.stepId,
      candidateHash: input.candidate.durable.candidateHash,
      adoptionHash: await hashCanonicalValue({ candidateHash: input.candidate.durable.candidateHash, postStateHash }),
    })
    return append(input.scope, snapshot, 'step.succeeded', {
      stepId: input.candidate.stepId,
      attempt: input.candidate.durable.attempt,
      outputHash: input.candidate.durable.candidateHash,
    })
  } catch (error) {
    await append(input.scope, snapshot, 'adoption.rejected', {
      stepId: input.candidate.stepId,
      candidateHash: input.candidate.durable.candidateHash,
      code: (error instanceof Error ? error.message : 'detailed_outline_batch_adoption_failed').slice(0, 160),
    })
    throw error
  }
}

export async function verifyDetailedOutlineBatchRunV1(input: {
  scope: WorkspaceScope
  runId: number
  candidates: DetailedOutlineBatchCandidateV1[]
  postStates: unknown[]
}): Promise<{ snapshot: AgentRunSnapshotV1; receiptHash: string }> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const expectedIds = snapshot.contract.scope.outlineNodeIds ?? []
  if (expectedIds.some(id => snapshot.projection.steps[detailedOutlineBatchStepIdV1(id)]?.status !== 'succeeded')) {
    throw new SfProjectCopyError("/source_745c9e4badf70fd7f2264b59", '批量细纲任务仍有未完成章节，不能终态验证。')
  }
  const candidateByOutline = new Map(input.candidates.map(candidate => [candidate.outlineNodeId, candidate]))
  if (input.candidates.length !== expectedIds.length
    || candidateByOutline.size !== expectedIds.length
    || input.postStates.length !== expectedIds.length) {
    throw new SfProjectCopyError("/source_59ad220f619c8f3fca7dcfc5", '批量细纲任务缺少候选或正式后状态证据。')
  }
  for (const outlineNodeId of expectedIds) {
    const candidate = candidateByOutline.get(outlineNodeId)
    if (!candidate
      || candidate.runId !== input.runId
      || candidate.stepId !== detailedOutlineBatchStepIdV1(outlineNodeId)
      || await hashDetailedOutlineBatchCandidateV1(candidate) !== candidate.durable.candidateHash) {
      throw ((sfErrorP0) => new SfProjectCopyError("/source_15aec33e022deddff1d40b33", `批量细纲章节 ${sfErrorP0} 的候选证据无效。`, {p0: sfErrorP0}))(`${(outlineNodeId)}`)
    }
  }
  snapshot = await append(input.scope, snapshot, 'verification.started', {
    verifierSetVersion: DETAILED_OUTLINE_BATCH_GENERATION_VERIFIER_V1,
  })
  const runEvents = await db.agentRunEvents.where('runId').equals(input.runId).toArray()
  const adoptionEventIds = runEvents
    .filter(event => event.type === 'adoption.committed' && event.id != null)
    .map(event => event.id!)
  if (adoptionEventIds.length !== expectedIds.length) throw new SfProjectCopyError("/source_e372d71c8450bba88eba5e6e", '批量细纲缺少逐章采纳事件证据。')
  const postStateHash = await hashCanonicalValue(input.postStates)
  const receipt = await createVerificationReceiptV1({
    version: 1,
    runId: input.runId,
    generation: snapshot.projection.generation,
    contractHash: snapshot.projection.contractHash,
    contextManifestHashes: [...new Set(input.candidates.map(candidate => candidate.contextManifestHash))],
    candidateHashes: input.candidates.map(candidate => candidate.durable.candidateHash),
    adoptionEventIds,
    postStateHash,
    verifierSetVersion: DETAILED_OUTLINE_BATCH_GENERATION_VERIFIER_V1,
    criteria: [
      { id: 'detailed-outline-batch.candidates', status: 'passed', evidenceRefs: input.candidates.map(candidate => `candidate:${candidate.durable.candidateHash}`) },
      { id: 'detailed-outline-batch.confirmed', status: 'passed', evidenceRefs: [`run:${input.runId}:confirmation`] },
      { id: 'detailed-outline-batch.adopted', status: 'passed', evidenceRefs: adoptionEventIds.map(id => `event:${id}`) },
      { id: 'detailed-outline-batch.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
    ],
    acceptedAt: Date.now(),
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
  return { snapshot, receiptHash: receipt.receiptHash }
}

export async function detailedOutlineBatchManifestV1(input: {
  runId: number
  scope: WorkspaceScope
  worldGroupId: number | null
  outlineNodeId: number
  assembled: AssembleContextResult
}): Promise<ContextManifestV1> {
  return createContextManifestFromAssemblyV1({
    runId: input.runId,
    stepId: detailedOutlineBatchStepIdV1(input.outlineNodeId),
    attempt: 1,
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    declaredSourceKeys: [...DETAILED_OUTLINE_GENERATION_SOURCE_KEYS_V1],
    assembled: input.assembled,
    boundary: { outlineNodeId: input.outlineNodeId },
    readerVersion: 'detailed-outline-batch-context-v1',
  })
}
