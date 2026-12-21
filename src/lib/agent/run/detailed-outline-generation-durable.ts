import { ProjectCopyText as NativeText } from '../../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import type { LangCode } from '../../../i18n/catalog'
import { detailGenerationTranslatorV1 } from '../../../i18n/detail-generation-source'
import Dexie from 'dexie'
import { db } from '../../db/schema'
import { adoptionTransactionTablesV1 } from '../../registry/adopt'
import { parseAgentRunEventV1 } from './event-schema'
import type { AgentConversation, AgentEvent, ChatMessage, WorkspaceScope } from '../../types'
import type {
  AgentRunFormalAIEntryBindingV1,
  AgentRunContractV3,
  ContextManifestV1,
  ContextManifestV2,
  ContextManifestV3,
  AgentRunRecord,
} from '../../types/agent-run'
import {
  appendAgentEvent,
  getOrCreateAgentConversation,
  readAgentEvents,
} from '../conversations'
import {
  appendAgentRunEventV1,
  createAgentRunV1,
  readAgentRunV1,
  readVerifiedAgentRunInTransactionV1,
  appendAgentRunEventWithSettlementInTransactionV1,
  withAgentRunMutationLockV1,
  agentRunScopeTransactionTablesV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { createVerificationReceiptV1 } from './verification-receipt'
import { hashCanonicalValue } from './hash'
import { createContextManifestFromAssemblyV1, createContextManifestV2FromV1 } from './context-manifest'
import type { AssembleContextResult } from '../../registry/types'
import {
  assertRecordInScope,
  readOwnedRows,
  scopeTransactionTables,
} from '../../workspace/scope'
import {
  getAgentSkillV1,
  OUTLINE_DETAIL_CONTEXT_SOURCE_KEYS,
  resolveAgentSkillContextSourceKeysV1,
} from '../skill-registry'
import {
  assertAgentSkillExecutionBindingIntegrityV2,
  assertAgentSkillExecutionBindingV1,
  createAgentSkillExecutionBindingV2,
  createAgentSkillExecutionBindingV1,
} from '../execution-binding'
import {
  creativeArtifactCanAdoptV1,
  parseCreativeArtifactV1,
  type CreativeArtifactV1,
} from '../creative-reliability'
import { parseNarrativeBriefV1, type NarrativeBriefV1 } from '../narrative-brief'
import {
  assertWorkspaceContentRevisionFreshV1,
  captureWorkspaceContentRevisionV1,
  contentRevisionTableSpecsV1,
  parseWorkspaceContentRevisionV1,
  type WorkspaceContentRevisionVectorV1,
} from '../../authoring/content-revision'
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

export const DETAILED_OUTLINE_GENERATION_STEP_ID_V1 = 'detailed-outline.generate'
export const DETAILED_OUTLINE_GENERATION_CONVERSATION_PURPOSE_V1 = 'detailed-outline-generation'
export const DETAILED_OUTLINE_GENERATION_CANDIDATE_TYPE_V1 = 'detailed-outline-generation-candidate'

/**
 * This is the exact CONTEXT_SOURCES allow-list used by the single-chapter
 * detailed-outline UI. The prompt builder may trim individual sections, but
 * it may not silently read a source that is absent from the run contract.
 */
export const DETAILED_OUTLINE_GENERATION_SOURCE_KEYS_V1 = OUTLINE_DETAIL_CONTEXT_SOURCE_KEYS

export type DetailedOutlineGenerationOperationV1 = 'scenes' | 'enhanced'

export function detailedOutlineFormalEntryIdV1(operation: DetailedOutlineGenerationOperationV1): string {
  return operation === 'scenes' ? 'outline.detail.scene' : 'outline.detail.enhance'
}

export interface DetailedOutlineGenerationCandidateV1 {
  version: 1
  type: typeof DETAILED_OUTLINE_GENERATION_CANDIDATE_TYPE_V1
  projectId: number
  outlineNodeId: number
  worldGroupId: number | null
  operation: DetailedOutlineGenerationOperationV1
  sourceSummaryHash: string
  output: string
  outputHash: string
  contextManifestHash: string
  /** Present when exact Context Gateway V3 evidence is required for adoption. */
  gatewayEvidenceVersion?: 3
  /** Absent on candidates generated before WEH-0C. */
  contentRevision?: WorkspaceContentRevisionVectorV1
  /** Absent on candidates generated before CREL-8. */
  creativeArtifact?: CreativeArtifactV1
  /** Absent on candidates generated before CREL-8. */
  narrativeBrief?: NarrativeBriefV1
  workspaceScope: WorkspaceScope
  createdAt: number
  durable: {
    runId: number
    stepId: typeof DETAILED_OUTLINE_GENERATION_STEP_ID_V1
    attempt: number
    candidateHash: string
  }
}

export interface DetailedOutlineGenerationAdoptionResultV1 {
  snapshot: AgentRunSnapshotV1
  receiptHash: string
  postStateHash: string
}

export async function hashDetailedOutlineGenerationCandidateV1(
  candidate: DetailedOutlineGenerationCandidateV1,
): Promise<string> {
  if (candidate.gatewayEvidenceVersion === 3
    && candidate.durable.candidateHash === candidate.outputHash) {
    return candidate.outputHash
  }
  return hashCanonicalValue({
    draft: candidate.output,
    payload: {
      version: 1,
      type: DETAILED_OUTLINE_GENERATION_CANDIDATE_TYPE_V1,
      projectId: candidate.projectId,
      runId: candidate.durable.runId,
      runStepId: candidate.durable.stepId,
      outlineNodeId: candidate.outlineNodeId,
      operation: candidate.operation,
      sourceSummaryHash: candidate.sourceSummaryHash,
      outputHash: candidate.outputHash,
      contextManifestHash: candidate.contextManifestHash,
      ...(candidate.gatewayEvidenceVersion ? { gatewayEvidenceVersion: candidate.gatewayEvidenceVersion } : {}),
      ...(candidate.contentRevision ? { contentRevision: candidate.contentRevision } : {}),
      ...(candidate.creativeArtifact ? { creativeArtifact: candidate.creativeArtifact } : {}),
      ...(candidate.narrativeBrief ? { narrativeBrief: candidate.narrativeBrief } : {}),
      workspaceScope: {
        projectId: candidate.workspaceScope.projectId,
        worldId: candidate.workspaceScope.worldId,
        workId: candidate.workspaceScope.workId,
      },
    },
  })
}

export function buildDetailedOutlineGenerationRunContractV1(input: {
  instructionLocale?: LangCode
  projectId: number
  worldGroupId: number | null
  outlineNodeId: number
  operation: DetailedOutlineGenerationOperationV1
  formalEntry?: AgentRunFormalAIEntryBindingV1
}) {
  const skill = getAgentSkillV1('outline.details', 'outline')
  return {
    version: 1 as const,
    objective: detailGenerationTranslatorV1(input.instructionLocale ?? 'zh-CN')(input.operation === 'scenes' ? 'objectiveScenes' : 'objectiveEnhanced', { id: String(input.outlineNodeId) }),
    workflowKind: 'long-running-resumable' as const,
    scope: {
      projectId: input.projectId,
      worldGroupId: input.worldGroupId,
      outlineNodeIds: [input.outlineNodeId],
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
    executionBindings: [{
      stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
      ...createAgentSkillExecutionBindingV1(skill),
      ...(input.instructionLocale ? { instructionLocale: input.instructionLocale } : {}),
      ...(input.formalEntry ? { formalEntry: input.formalEntry } : {}),
    }],
    budget: {
      maxModelCalls: 1,
      maxToolCalls: 0,
      maxInputTokens: 16_000,
      maxOutputTokens: 8_000,
      maxAttemptsPerStep: 2,
      maxProtocolErrors: 1,
    },
    acceptance: [
      { id: 'detailed-outline.output', kind: 'output-present' as const, required: true },
      { id: 'detailed-outline.confirmed', kind: 'author-confirmed' as const, required: true },
      { id: 'detailed-outline.adopted', kind: 'adoption-committed' as const, required: true },
      { id: 'detailed-outline.post-state', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'detailed-outline.terminal',
      kind: 'terminal' as const,
      verifier: 'detailed-outline-terminal-v1',
      criterionIds: [
        'detailed-outline.output',
        'detailed-outline.confirmed',
        'detailed-outline.adopted',
        'detailed-outline.post-state',
      ],
    }],
    failurePolicy: {
      onProtocolError: 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

/** Formal DETAIL-1 contract freezes the complete Skill/Gateway policy snapshot. */
export async function buildDetailedOutlineGenerationRunContractV3(input: {
  instructionLocale?: LangCode
  projectId: number
  worldGroupId: number | null
  outlineNodeId: number
  operation: DetailedOutlineGenerationOperationV1
  formalEntry: AgentRunFormalAIEntryBindingV1
}): Promise<AgentRunContractV3> {
  const baseContract = buildDetailedOutlineGenerationRunContractV1(input)
  const skill = getAgentSkillV1('outline.details', 'outline')
  const binding = await createAgentSkillExecutionBindingV2(skill, {
    writeTargets: skill.writeTargets.map(target => ({
      table: target.table,
      fields: [...target.fields],
      mode: 'author-confirmed' as const,
      ...(target.adoptionExtension ? { adoptionExtension: target.adoptionExtension } : {}),
    })),
  })
  await assertAgentSkillExecutionBindingIntegrityV2(binding, new NativeText('/source_10adad0392eccf6544489de8', '细纲正式生成 binding'))
  return {
    ...baseContract,
    version: 3,
    executionBoundary: 'formal',
    permissions: {
      contextSourceKeys: [...binding.contextSourceKeys],
      writeTargets: binding.writeTargets.map(target => ({ ...target, fields: [...target.fields] })),
    },
    executionBindings: [{
      stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
      ...binding,
      ...(input.instructionLocale ? { instructionLocale: input.instructionLocale } : {}),
      formalEntry: input.formalEntry,
    }],
  }
}

export function assertDetailedOutlineGenerationExecutionBindingV1(
  snapshot: AgentRunSnapshotV1,
): void {
  if (!snapshot.contract.executionBindings) return
  if (snapshot.contract.executionBindings.length !== 1) {
    throw new SfProjectCopyError("/source_7c03d7d29607d149e07e848f", '细纲生成 RunContract execution binding 数量无效。')
  }
  const binding = snapshot.contract.executionBindings[0]
  if (binding?.stepId !== DETAILED_OUTLINE_GENERATION_STEP_ID_V1) {
    throw new SfProjectCopyError("/source_235869daafe54ede0a3813e4", '细纲生成 RunContract execution binding 步骤无效。')
  }
  const { stepId: _stepId, formalEntry: _formalEntry, instructionLocale: _instructionLocale, ...skillBinding } = binding
  if (skillBinding.version === 2) {
    if (skillBinding.skillId !== 'outline.details'
      || !skillBinding.contextSourceKeys.includes('ragSelection')
      || !skillBinding.writeTargets.some(target => target.table === 'detailedOutlines')) {
      throw new SfProjectCopyError("/source_d9047aae720bcbd0b7fdab6f", '细纲生成 V2 Skill 执行绑定与 required Gateway/写目标不匹配。')
    }
    return
  }
  assertAgentSkillExecutionBindingV1(
    skillBinding,
    getAgentSkillV1('outline.details', 'outline'),
    new NativeText('/source_dd452055696ddcd2f298f7e5', '细纲生成'),
  )
}

export async function createDetailedOutlineGenerationDurableRunV1(input: {
  instructionLocale?: LangCode
  scope: WorkspaceScope
  worldGroupId: number | null
  outlineNodeId: number
  operation: DetailedOutlineGenerationOperationV1
}): Promise<AgentRunSnapshotV1> {
  const formalEntry = await freezeFormalAIEntryBindingV1(detailedOutlineFormalEntryIdV1(input.operation))
  const conversation = await getOrCreateAgentConversation({
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    purpose: DETAILED_OUTLINE_GENERATION_CONVERSATION_PURPOSE_V1,
    title: detailGenerationTranslatorV1(input.instructionLocale ?? 'zh-CN')('conversation'),
    scope: input.scope,
  })
  return createAgentRunV1({
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    conversationId: conversation.id ?? null,
    contract: await buildDetailedOutlineGenerationRunContractV3({
      ...(input.instructionLocale ? { instructionLocale: input.instructionLocale } : {}),
      projectId: input.scope.projectId,
      worldGroupId: input.worldGroupId,
      outlineNodeId: input.outlineNodeId,
      operation: input.operation,
      formalEntry,
    }),
  })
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

async function appendAdoptionInTransaction(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: unknown,
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventWithSettlementInTransactionV1({
    scope, snapshot,
    event: parseAgentRunEventV1({
      version: 1, runId: snapshot.run.id, sequence: snapshot.projection.lastSequence + 1,
      generation: snapshot.projection.generation, projectId: snapshot.run.projectId,
      worldGroupId: snapshot.run.worldGroupId ?? null, contractHash: snapshot.projection.contractHash,
      type, payload, createdAt: Date.now(),
    }),
  })
}

export interface DetailedOutlineGatewayAttemptV1 {
  execution: ContextGatewayExecutionV1
  baseManifest: ContextManifestV2
  preflight: ContextGatewayPreflightEvidenceV1
}

/** Required-Gateway detail path: exact preflight is persisted before model.requested. */
export async function beginDetailedOutlineGenerationGatewayStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  worldGroupId: number | null
  outlineNodeId: number
  assembled: AssembleContextResult
  messages: ChatMessage[]
  binding: {
    operation: DetailedOutlineGenerationOperationV1
    sourceSummaryHash: string
    promptHash: string
  }
}): Promise<{ snapshot: AgentRunSnapshotV1; attempt: DetailedOutlineGatewayAttemptV1 }> {
  assertDetailedOutlineGenerationExecutionBindingV1(input.snapshot)
  const frozenSkillBinding = input.snapshot.contract.executionBindings?.[0]
  if (frozenSkillBinding?.version === 2) {
    const { stepId: _stepId, formalEntry: _formalEntry, instructionLocale: _instructionLocale, ...skillBinding } = frozenSkillBinding
    await assertAgentSkillExecutionBindingIntegrityV2(skillBinding, new NativeText('/source_e0926448d152ed5c0fd10b66', '细纲 required Gateway binding'))
  }
  const execution = detailedOutlineGatewayExecutionFromAssemblyV1(input.assembled)
  if (!execution) throw new SfProjectCopyError("/source_489df6310dfcea6ed421e7fb", '正式细纲生成缺少 required Context Gateway 执行结果。')
  const formalEntry = input.snapshot.contract.executionBindings?.[0]?.formalEntry
  if (!formalEntry) throw new SfProjectCopyError("/source_cd6d340ac039750e7b6868d6", '细纲生成 RunContract 缺少 FormalAIEntry snapshot。')
  const entry = await assertFormalAIEntrySnapshotIntegrityV1(formalEntry)
  if (entry.entryId !== detailedOutlineFormalEntryIdV1(input.binding.operation)
    || entry.skillId !== 'outline.details' || !entry.adoptAllowed
    || !entry.adoptionTargets.includes('detailedOutlines')) {
    throw new SfProjectCopyError("/source_1d0e1932febd9fb486d3e79a", '细纲生成 FormalAIEntry 与 operation/Skill/采纳目标不匹配。')
  }
  const manifestV1 = await detailedOutlineManifestV1({
    runId: input.snapshot.run.id,
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    outlineNodeId: input.outlineNodeId,
    assembled: input.assembled,
  })
  const baseManifest = await createContextManifestV2FromV1({ manifest: manifestV1, scope: input.scope })
  let snapshot = await append(input.scope, input.snapshot, 'step.scheduled', {
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
  })
  snapshot = await append(input.scope, snapshot, 'step.started', {
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
    attempt: 1,
  })
  const recorded = await recordContextGatewayPreflightEvidenceV1({
    scope: input.scope,
    runId: snapshot.run.id,
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
    attempt: 1,
    contextPacket: execution.contextPacket,
    selector: execution.selector,
    renderedRequest: input.messages,
    sourceSnapshots: execution.sourceSnapshots,
    toolTranscript: execution.toolTranscript,
    expectedLastSequence: snapshot.projection.lastSequence,
  })
  snapshot = await append(input.scope, recorded.snapshot, 'model.requested', {
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
    attempt: 1,
    bindingHash: await hashCanonicalValue(input.binding),
  })
  return { snapshot, attempt: { execution, baseManifest, preflight: recorded.evidence } }
}

export async function beginDetailedOutlineGenerationStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  contextManifest: ContextManifestV1
  binding: {
    operation: DetailedOutlineGenerationOperationV1
    sourceSummaryHash: string
    promptHash: string
  }
}): Promise<AgentRunSnapshotV1> {
  const { snapshot, contextManifest } = input
  assertDetailedOutlineGenerationExecutionBindingV1(snapshot)
  const formalEntry = snapshot.contract.executionBindings?.[0]?.formalEntry
  if (!formalEntry) throw new SfProjectCopyError("/source_cd6d340ac039750e7b6868d6", '细纲生成 RunContract 缺少 FormalAIEntry snapshot。')
  const binding = await assertFormalAIEntrySnapshotIntegrityV1(formalEntry)
  if (binding.entryId !== detailedOutlineFormalEntryIdV1(input.binding.operation)
    || binding.skillId !== 'outline.details'
    || !binding.adoptAllowed
    || !binding.adoptionTargets.includes('detailedOutlines')) {
    throw new SfProjectCopyError("/source_1d0e1932febd9fb486d3e79a", '细纲生成 FormalAIEntry 与 operation/Skill/采纳目标不匹配。')
  }
  if (contextManifest.runId !== snapshot.run.id
    || contextManifest.stepId !== DETAILED_OUTLINE_GENERATION_STEP_ID_V1) {
    throw new SfProjectCopyError("/source_e7a66a83ad02e41495808fb6", '细纲生成 Context Manifest 与 durable run 不匹配。')
  }
  let next = await append(input.scope, snapshot, 'step.scheduled', {
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
  })
  next = await append(input.scope, next, 'step.started', {
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
    attempt: 1,
  })
  next = await append(input.scope, next, 'context.assembled', {
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
    attempt: 1,
    manifestHash: contextManifest.manifestHash,
  })
  return append(input.scope, next, 'model.requested', {
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
    attempt: 1,
    bindingHash: await hashCanonicalValue(input.binding),
  })
}

export async function recordDetailedOutlineGenerationModelOutputV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  output: string
}): Promise<AgentRunSnapshotV1> {
  assertDetailedOutlineGenerationExecutionBindingV1(input.snapshot)
  const step = input.snapshot.projection.steps[DETAILED_OUTLINE_GENERATION_STEP_ID_V1]
  if (!step || step.status !== 'running' || step.attempt !== 1) {
    throw new SfProjectCopyError("/source_8c14a58071f8006405091589", '细纲生成 durable step 不在模型响应状态。')
  }
  return append(input.scope, input.snapshot, 'model.responded', {
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
    attempt: 1,
    outputHash: await hashCanonicalValue(input.output),
  })
}

/** Finalizes exact response + ContextManifestV3 before candidate.persisted. */
export async function finalizeDetailedOutlineGenerationGatewayStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  attempt: DetailedOutlineGatewayAttemptV1
  output: string
}): Promise<{ snapshot: AgentRunSnapshotV1; manifest: ContextManifestV3 }> {
  const outputHash = await hashCanonicalValue(input.output)
  let snapshot = await append(input.scope, input.snapshot, 'model.responded', {
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
    attempt: 1,
    outputHash,
  })
  const finalized = await finalizeContextGatewayAttemptEvidenceV1({
    scope: input.scope,
    runId: snapshot.run.id,
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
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
  snapshot = finalized.snapshot
  return { snapshot, manifest: finalized.manifest }
}

export async function failDetailedOutlineGenerationStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  code: string
  retryable?: boolean
}): Promise<AgentRunSnapshotV1> {
  const step = input.snapshot.projection.steps[DETAILED_OUTLINE_GENERATION_STEP_ID_V1]
  if (!step || step.status !== 'running') return input.snapshot
  return append(input.scope, input.snapshot, 'step.failed', {
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
    attempt: step.attempt,
    code: input.code.trim().slice(0, 160) || 'detailed_outline_generation_failed',
    retryable: input.retryable ?? true,
  })
}

function isCandidate(value: unknown): value is DetailedOutlineGenerationCandidateV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const candidate = value as Partial<DetailedOutlineGenerationCandidateV1>
  const baseValid = candidate.version === 1
    && candidate.type === DETAILED_OUTLINE_GENERATION_CANDIDATE_TYPE_V1
    && typeof candidate.projectId === 'number'
    && typeof candidate.outlineNodeId === 'number'
    && (candidate.operation === 'scenes' || candidate.operation === 'enhanced')
    && typeof candidate.sourceSummaryHash === 'string'
    && typeof candidate.output === 'string'
    && typeof candidate.outputHash === 'string'
    && typeof candidate.contextManifestHash === 'string'
    && !!candidate.workspaceScope
    && candidate.workspaceScope.projectId === candidate.projectId
    && !!candidate.durable
    && candidate.durable.stepId === DETAILED_OUTLINE_GENERATION_STEP_ID_V1
    && typeof candidate.durable.runId === 'number'
    && typeof candidate.durable.candidateHash === 'string'
    && (candidate.gatewayEvidenceVersion === undefined || candidate.gatewayEvidenceVersion === 3)
  if (!baseValid) return false
  if (candidate.contentRevision !== undefined) {
    try {
      candidate.contentRevision = parseWorkspaceContentRevisionV1(candidate.contentRevision)
    } catch {
      return false
    }
  }
  if ((candidate.creativeArtifact === undefined) !== (candidate.narrativeBrief === undefined)) return false
  if (candidate.creativeArtifact !== undefined) {
    try {
      candidate.creativeArtifact = parseCreativeArtifactV1(candidate.creativeArtifact)
      candidate.narrativeBrief = parseNarrativeBriefV1(candidate.narrativeBrief)
    } catch {
      return false
    }
  }
  return true
}

export async function persistDetailedOutlineGenerationCandidateV1(input: {
  scope: WorkspaceScope
  candidate: DetailedOutlineGenerationCandidateV1
}): Promise<{ conversation: AgentConversation & { id: number }; event: AgentEvent & { id: number } }> {
  if (input.candidate.projectId !== input.scope.projectId
    || input.candidate.workspaceScope.projectId !== input.scope.projectId
    || input.candidate.workspaceScope.worldId !== input.scope.worldId
    || input.candidate.workspaceScope.workId !== input.scope.workId) {
    throw new SfProjectCopyError("/source_2133e43a2fda1043d46d7aa7", '细纲生成候选 WorkspaceScope 不匹配。')
  }
  const outline = await db.outlineNodes.get(input.candidate.outlineNodeId)
  if (!outline || !await assertRecordInScope(input.scope, 'outlineNodes', outline, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_245a71e03ba5c2b9af9ca287", '细纲生成候选的章节大纲不存在或越界。')
  }
  const conversation = await getOrCreateAgentConversation({
    projectId: input.scope.projectId,
    worldGroupId: input.candidate.worldGroupId,
    purpose: DETAILED_OUTLINE_GENERATION_CONVERSATION_PURPOSE_V1,
    title: '细纲生成记录',
    scope: input.scope,
  })
  if (conversation.id == null) throw new SfProjectCopyError("/source_3aeba0bba4c6c67627f171e4", '细纲生成候选对话缺少持久化 ID。')
  const payload = {
    version: 1,
    type: DETAILED_OUTLINE_GENERATION_CANDIDATE_TYPE_V1,
    projectId: input.candidate.projectId,
    runId: input.candidate.durable.runId,
    runStepId: input.candidate.durable.stepId,
    outlineNodeId: input.candidate.outlineNodeId,
    operation: input.candidate.operation,
    sourceSummaryHash: input.candidate.sourceSummaryHash,
    outputHash: input.candidate.outputHash,
    contextManifestHash: input.candidate.contextManifestHash,
    ...(input.candidate.gatewayEvidenceVersion
      ? { gatewayEvidenceVersion: input.candidate.gatewayEvidenceVersion }
      : {}),
    ...(input.candidate.contentRevision ? { contentRevision: input.candidate.contentRevision } : {}),
    ...(input.candidate.creativeArtifact
      ? { creativeArtifact: input.candidate.creativeArtifact }
      : {}),
    ...(input.candidate.narrativeBrief ? { narrativeBrief: input.candidate.narrativeBrief } : {}),
    workspaceScope: input.candidate.workspaceScope,
    candidateHash: input.candidate.durable.candidateHash,
  }
  const event = await appendAgentEvent({
    projectId: input.scope.projectId,
    conversationId: conversation.id,
    durableRunId: input.candidate.durable.runId,
    kind: 'candidate',
    content: input.candidate.output,
    payload,
    scope: input.scope,
  })
  return { conversation: conversation as AgentConversation & { id: number }, event: event as AgentEvent & { id: number } }
}

export async function recordDetailedOutlineGenerationCandidateV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  candidate: DetailedOutlineGenerationCandidateV1
}): Promise<AgentRunSnapshotV1> {
  assertDetailedOutlineGenerationExecutionBindingV1(input.snapshot)
  if (!isCandidate(input.candidate) || input.candidate.durable.runId !== input.snapshot.run.id) {
    throw new SfProjectCopyError("/source_0d7730369321d94d7cc57c31", '细纲生成候选 durable evidence 不匹配。')
  }
  const step = input.snapshot.projection.steps[DETAILED_OUTLINE_GENERATION_STEP_ID_V1]
  if (!step || step.status !== 'running' || step.attempt !== input.candidate.durable.attempt) {
    throw new SfProjectCopyError("/source_db51809c1579569c7e93c763", '细纲生成 durable step 不在候选持久化状态。')
  }
  const expected = await hashDetailedOutlineGenerationCandidateV1(input.candidate)
  if (expected !== input.candidate.durable.candidateHash) {
    throw new SfProjectCopyError("/source_2242386a6b7004c15706b956", '细纲生成候选 hash 不匹配。')
  }
  return append(input.scope, input.snapshot, 'candidate.persisted', {
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
    attempt: input.candidate.durable.attempt,
    candidateHash: input.candidate.gatewayEvidenceVersion === 3
      ? input.candidate.outputHash
      : input.candidate.durable.candidateHash,
    requiresConfirmation: true,
  })
}

async function readPendingDetailedOutlineCandidatesV1(input: {
  scope: WorkspaceScope
  outlineNodeId?: number
  recover: boolean
}): Promise<Array<{ candidate: DetailedOutlineGenerationCandidateV1; event: AgentEvent & { id: number } }>> {
  // 在任何异步 hash/验证事务前读取注册的运行元数据，使 liveQuery 确实观察状态变更。
  const runStates = new Map((await readOwnedRows<Pick<AgentRunRecord, 'id' | 'status'>>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => row.id != null).map(row => [row.id!, row.status]))
  const conversations = (await readOwnedRows<AgentConversation>(input.scope, 'agentConversations', { owner: 'work' }))
    .filter(row => row.purpose === DETAILED_OUTLINE_GENERATION_CONVERSATION_PURPOSE_V1)
  const candidates: Array<{ candidate: DetailedOutlineGenerationCandidateV1; event: AgentEvent & { id: number } }> = []
  for (const conversation of conversations) {
    if (conversation.id == null) continue
    for (const event of await readAgentEvents(conversation.id, input.scope)) {
      if (event.kind !== 'candidate' || event.id == null) continue
      let payload: unknown
      try { payload = JSON.parse(event.payload) } catch { continue }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
      const raw = payload as Record<string, unknown>
      const candidate = {
        version: raw.version,
        type: raw.type,
        projectId: raw.projectId,
        outlineNodeId: raw.outlineNodeId,
        worldGroupId: conversation.worldGroupId ?? null,
        operation: raw.operation,
        sourceSummaryHash: raw.sourceSummaryHash,
        output: event.content,
        outputHash: raw.outputHash,
        contextManifestHash: raw.contextManifestHash,
        gatewayEvidenceVersion: raw.gatewayEvidenceVersion,
        contentRevision: raw.contentRevision,
        creativeArtifact: raw.creativeArtifact,
        narrativeBrief: raw.narrativeBrief,
        workspaceScope: raw.workspaceScope,
        createdAt: event.createdAt,
        durable: {
          runId: raw.runId,
          stepId: raw.runStepId,
          attempt: 1,
          candidateHash: raw.candidateHash,
        },
      } as DetailedOutlineGenerationCandidateV1
      if (!isCandidate(candidate) || (input.outlineNodeId !== undefined && candidate.outlineNodeId !== input.outlineNodeId)) continue
      if (['completed', 'failed', 'cancelled'].includes(runStates.get(candidate.durable.runId) ?? '')) continue
      const expected = await hashDetailedOutlineGenerationCandidateV1(candidate)
      if (expected !== candidate.durable.candidateHash) continue
      let snapshot = await readAgentRunV1(input.scope, candidate.durable.runId)
      assertDetailedOutlineGenerationExecutionBindingV1(snapshot)
      const step = snapshot.projection.steps[DETAILED_OUTLINE_GENERATION_STEP_ID_V1]
      if (input.recover && step?.status === 'running' && step.candidateHash == null) {
        snapshot = await recoverDetailedOutlineGenerationCandidateV1({
          scope: input.scope,
          candidate,
        }) ?? snapshot
      }
      const recoveredStep = snapshot.projection.steps[DETAILED_OUTLINE_GENERATION_STEP_ID_V1]
      if ((recoveredStep?.status === 'awaiting_confirmation' && recoveredStep.candidateHash === candidate.durable.candidateHash)
        || (!input.recover && step?.status === 'running' && step.candidateHash == null)) {
        candidates.push({ candidate, event: event as AgentEvent & { id: number } })
      }
    }
  }
  return candidates
}

/** 侧栏只读索引：不 checkpoint、不恢复运行、不发模型请求。 */
export async function readPendingDetailedOutlineNodeIdsV1(scope: WorkspaceScope): Promise<Set<number>> {
  return new Set((await readPendingDetailedOutlineCandidatesV1({ scope, recover: false })).map(row => row.candidate.outlineNodeId))
}

export async function readLatestDetailedOutlineGenerationCandidateV1(input: {
  scope: WorkspaceScope
  outlineNodeId: number
  recover?: boolean
}): Promise<{ candidate: DetailedOutlineGenerationCandidateV1; event: AgentEvent & { id: number }; snapshot: AgentRunSnapshotV1 } | null> {
  const candidates = await readPendingDetailedOutlineCandidatesV1({ ...input, recover: input.recover ?? true })
  const latest = candidates.sort((left, right) => (right.event.sequence ?? 0) - (left.event.sequence ?? 0))[0]
  if (!latest) return null
  return {
    ...latest,
    snapshot: await readAgentRunV1(input.scope, latest.candidate.durable.runId),
  }
}

interface DetailedOutlineDecisionProof {
  assertCommitAuthority: () => Promise<void>
  recordDecision: (result: AgentRunSnapshotV1, postStateHash: string) => Promise<void>
}

export async function recoverDetailedOutlineGenerationCandidateV1(input: {
  scope: WorkspaceScope
  candidate: DetailedOutlineGenerationCandidateV1
}): Promise<AgentRunSnapshotV1 | null> {
  const snapshot = await readAgentRunV1(input.scope, input.candidate.durable.runId)
  assertDetailedOutlineGenerationExecutionBindingV1(snapshot)
  const step = snapshot.projection.steps[DETAILED_OUTLINE_GENERATION_STEP_ID_V1]
  if (step?.candidateHash === input.candidate.durable.candidateHash) return snapshot
  if (!step || step.status !== 'running') return null
  return append(input.scope, snapshot, 'candidate.persisted', {
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
    attempt: input.candidate.durable.attempt,
    candidateHash: input.candidate.durable.candidateHash,
    requiresConfirmation: true,
  })
}

export async function rejectDetailedOutlineGenerationCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  candidate: DetailedOutlineGenerationCandidateV1
  proof?: DetailedOutlineDecisionProof
}): Promise<AgentRunSnapshotV1> {
  return db.transaction('rw', scopeTransactionTables(db.agentRuns, db.agentRunEvents, ...(input.proof ? [db.snapshots] : [])), async () => {
    let snapshot = await readAgentRunV1(input.scope, input.runId)
    assertDetailedOutlineGenerationExecutionBindingV1(snapshot)
    await input.proof?.assertCommitAuthority()
    const step = snapshot.projection.steps[DETAILED_OUTLINE_GENERATION_STEP_ID_V1]
    if (input.proof && (step?.status !== 'awaiting_confirmation' || step.candidateHash !== input.candidate.durable.candidateHash)) {
      throw new SfProjectCopyError('/source_42a033e2466e01c3835d7104', '细纲候选已变化，不能拒绝旧候选。')
    }
    if (!(step?.status === 'failed' && step.confirmation === 'reject')) {
      if (!step || step.status !== 'awaiting_confirmation') throw new SfProjectCopyError("/source_4272d27ff57d31685d5a925e", '细纲候选当前不等待作者确认。')
      snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
        stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
        candidateHash: input.candidate.durable.candidateHash,
        decision: 'reject',
      })
    }
    if (['completed', 'failed', 'cancelled', 'recovery_required'].includes(snapshot.projection.state)) return snapshot
    const final = await append(input.scope, snapshot, 'run.failed', { code: 'author_rejected', retryable: false })
    await input.proof?.recordDecision(final, final.run.projectionHash)
    return final
  })
}

export async function commitDetailedOutlineGenerationAdoptionV1(input: {
  scope: WorkspaceScope
  runId: number
  candidate: DetailedOutlineGenerationCandidateV1
  output: string
  adopt: () => Promise<void>
  postState: () => Promise<unknown>
  currentSourceSummaryHash: () => Promise<string>
  currentContextManifestHash?: () => Promise<string>
  postStateMatches?: (postState: unknown) => boolean
  proof?: DetailedOutlineDecisionProof
}): Promise<DetailedOutlineGenerationAdoptionResultV1> {
  input = { ...input, scope: { ...input.scope }, candidate: structuredClone(input.candidate) }
  const adoptionRevision = await captureWorkspaceContentRevisionV1({
    scope: input.scope, worldGroupId: input.candidate.worldGroupId,
  })
  await assertDetailedOutlineTargetsUnwrittenFutureV1({
    scope: input.scope,
    worldGroupId: input.candidate.worldGroupId,
    outlineNodeId: input.candidate.outlineNodeId,
  })
  if (await hashDetailedOutlineGenerationCandidateV1(input.candidate)
    !== input.candidate.durable.candidateHash) {
    throw new SfProjectCopyError("/source_38861eafdee21842bc3c16aa", '细纲候选 hash 校验失败，请重新生成。')
  }
  if (await hashCanonicalValue(input.candidate.output) !== input.candidate.outputHash) {
    throw new SfProjectCopyError("/source_8c7fae1dc226ee8bdd41bbdd", '细纲候选输出 hash 校验失败，请重新生成。')
  }
  if (input.runId !== input.candidate.durable.runId || input.output !== input.candidate.output) {
    throw new SfProjectCopyError("/source_5116fffa24c70197079e7b7c", '细纲采纳内容或 Run 与作者确认候选不一致。')
  }
  const previous = await readAgentRunV1(input.scope, input.runId)
  assertDetailedOutlineGenerationExecutionBindingV1(previous)
  if (previous.projection.state === 'completed' && previous.projection.terminalReceiptHash) {
    const outline = await db.outlineNodes.get(input.candidate.outlineNodeId)
    const rows = await db.detailedOutlines.where('outlineNodeId').equals(input.candidate.outlineNodeId).toArray()
    const owned: typeof rows = []
    for (const row of rows) {
      if (await assertRecordInScope(input.scope, 'detailedOutlines', row, { owner: 'work' })) owned.push(row)
    }
    const postStateHash = owned.length === 1 ? await hashCanonicalValue(owned[0]) : null
    const committedHash = postStateHash ? await hashCanonicalValue({
      candidateHash: input.candidate.durable.candidateHash, postStateHash,
    }) : null
    const committed = previous.events.find(event => event.type === 'adoption.committed'
      && event.payload.stepId === DETAILED_OUTLINE_GENERATION_STEP_ID_V1
      && event.payload.candidateHash === input.candidate.durable.candidateHash
      && event.payload.adoptionHash === committedHash)
    if (!outline || !postStateHash || !committed
      || await hashDetailedOutlineSourceSummaryV1(outline.summary ?? '') !== input.candidate.sourceSummaryHash
      || (input.postStateMatches && !input.postStateMatches(owned[0]))) {
      throw new SfProjectCopyError("/source_40018cce657a0c8c195a0824", '细纲完成证明与原候选或当前正式后态不一致，不能重放采纳。')
    }
    return { snapshot: previous, receiptHash: previous.projection.terminalReceiptHash, postStateHash }
  }
  if (input.candidate.contentRevision) {
    try {
      await assertWorkspaceContentRevisionFreshV1(input.candidate.contentRevision, {
        scope: input.scope,
        worldGroupId: input.candidate.worldGroupId,
      })
    } catch (error) {
      const stale = await readAgentRunV1(input.scope, input.runId)
      const step = stale.projection.steps[DETAILED_OUTLINE_GENERATION_STEP_ID_V1]
      if (step?.status === 'awaiting_confirmation') {
        await append(input.scope, stale, 'candidate.staled', {
          stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
          candidateHash: input.candidate.durable.candidateHash,
          reason: error instanceof Error ? error.message : 'content_revision_changed',
        })
      }
      throw ((sfErrorP0) => new SfProjectCopyError("/source_ae36352c642afddf4efb4d21", `细纲候选已过期：${sfErrorP0}`, {p0: sfErrorP0}))(`${(error instanceof Error ? error.message : String(error))}`)
    }
  }
  if (
    input.candidate.creativeArtifact
    && !creativeArtifactCanAdoptV1(input.candidate.creativeArtifact)
  ) throw new SfProjectCopyError("/source_7b2f264650a66b1833151728", '细纲候选仍有未修复的结构问题，不能采纳。')
  if (input.output !== input.candidate.output) throw new SfProjectCopyError("/source_c6e40519ff1e3f0244c926c9", '细纲采纳内容与作者确认候选不一致。')
  let snapshot = previous
  assertDetailedOutlineGenerationExecutionBindingV1(snapshot)
  const governed = snapshot.contract.executionBindings !== undefined
  const summaryChanged = await input.currentSourceSummaryHash() !== input.candidate.sourceSummaryHash
  if (input.candidate.gatewayEvidenceVersion === 3) {
    await assertContextGatewayCandidateAdoptableV1({
      skill: getAgentSkillV1('outline.details', 'outline'),
      writeTarget: 'detailedOutlines.scenes',
      scope: input.scope,
      worldGroupId: input.candidate.worldGroupId,
      runId: input.runId,
      stepId: input.candidate.durable.stepId,
      attempt: input.candidate.durable.attempt,
      candidateHash: input.candidate.durable.candidateHash,
      contextManifestHash: input.candidate.contextManifestHash,
    })
  }
  const contextChanged = input.candidate.gatewayEvidenceVersion === 3
    ? false
    : input.currentContextManifestHash
    ? await input.currentContextManifestHash() !== input.candidate.contextManifestHash
    : false
  if (governed && input.candidate.gatewayEvidenceVersion !== 3 && !input.currentContextManifestHash) {
    throw new SfProjectCopyError("/source_010ead23bb08a70fb7fde630", '细纲采纳缺少当前 Context Manifest 校验。')
  }
  if (summaryChanged || contextChanged) {
    const stale = snapshot
    const step = stale.projection.steps[DETAILED_OUTLINE_GENERATION_STEP_ID_V1]
    if (step?.status === 'awaiting_confirmation') {
      await append(input.scope, stale, 'candidate.staled', {
        stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
        candidateHash: input.candidate.durable.candidateHash,
        reason: 'source_changed',
      })
    }
    throw contextChanged
      ? new SfProjectCopyError('/source_d6cc3df5b5786845d1165d65', '细纲生成所依据的正式上下文已变化，候选已过期，请重新生成。')
      : new SfProjectCopyError('/source_29407c8bc1d856445dde1922', '章节大纲已变化，细纲候选已过期，请重新生成。')
  }
  const step = snapshot.projection.steps[DETAILED_OUTLINE_GENERATION_STEP_ID_V1]
  if (!step || step.status !== 'awaiting_confirmation' || step.candidateHash !== input.candidate.durable.candidateHash) {
    throw new SfProjectCopyError("/source_709d74744d7f0be7a2fed630", '细纲 durable run 尚未满足作者采纳条件。')
  }
  const preflightSequence = snapshot.projection.lastSequence
  const intentHash = await hashCanonicalValue({
    kind: DETAILED_OUTLINE_GENERATION_CANDIDATE_TYPE_V1,
    candidateHash: input.candidate.durable.candidateHash,
  })
  return withAgentRunMutationLockV1(input.runId, () => db.transaction(
    'rw',
    agentRunScopeTransactionTablesV1(input.runId,
      ...adoptionTransactionTablesV1('detailedOutlines'),
      ...contentRevisionTableSpecsV1().map(spec => spec.table),
      db.agentRuns, db.agentRunEvents, ...(input.proof ? [db.snapshots] : []),
    ),
    async () => {
      snapshot = await readVerifiedAgentRunInTransactionV1(input.scope, input.runId)
      await input.proof?.assertCommitAuthority()
      if (snapshot.projection.lastSequence !== preflightSequence) {
        throw new SfProjectCopyError("/source_c16e6ee1a87208c3130de51b", '细纲 Run 已推进，请重新读取原候选后确认。')
      }
      await assertWorkspaceContentRevisionFreshV1(adoptionRevision, {
        scope: input.scope, worldGroupId: input.candidate.worldGroupId,
      })
      await assertDetailedOutlineTargetsUnwrittenFutureV1({
        scope: input.scope, worldGroupId: input.candidate.worldGroupId,
        outlineNodeId: input.candidate.outlineNodeId,
      })
      const outline = await db.outlineNodes.get(input.candidate.outlineNodeId)
      if (!outline || await Dexie.waitFor(hashDetailedOutlineSourceSummaryV1(outline.summary ?? ''))
        !== input.candidate.sourceSummaryHash) {
        throw new SfProjectCopyError("/source_29407c8bc1d856445dde1922", '章节大纲已变化，细纲候选已过期，请重新生成。')
      }
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'confirmation.recorded', {
        stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
        candidateHash: input.candidate.durable.candidateHash,
        decision: 'adopt',
      })
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'adoption.started', {
        stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
        candidateHash: input.candidate.durable.candidateHash,
        intentHash,
      })
      await input.adopt()
      const postState = await input.postState()
      if (postState == null || (input.postStateMatches && !input.postStateMatches(postState))) {
        throw postState == null
          ? new SfProjectCopyError('/source_403927718b6bb0c3ea1dcdd2', '细纲采纳后未找到正式数据，终态校验失败。')
          : new SfProjectCopyError('/source_0ec8a99022ebb4e3e1a494fd', '细纲采纳后的正式数据与作者确认候选不一致。')
      }
      if (governed && !input.postStateMatches) {
        throw new SfProjectCopyError("/source_243adeec7be760229dadd26c", '细纲采纳缺少正式后状态匹配校验。')
      }
      const formalRows = (await db.detailedOutlines.where('outlineNodeId').equals(input.candidate.outlineNodeId).toArray())
      const owned: typeof formalRows = []
      for (const row of formalRows) {
        if (await assertRecordInScope(input.scope, 'detailedOutlines', row, { owner: 'work' })) owned.push(row)
      }
      if (owned.length !== 1 || await Dexie.waitFor(hashCanonicalValue(owned[0]))
        !== await Dexie.waitFor(hashCanonicalValue(postState))) {
        throw new SfProjectCopyError("/source_cdf53d2f85751beac194c5b2", '细纲终验后态不是当前 Work 的唯一真实正式记录。')
      }
      const postStateHash = await Dexie.waitFor(hashCanonicalValue(postState))
      const adoptionHash = await Dexie.waitFor(hashCanonicalValue({
        candidateHash: input.candidate.durable.candidateHash,
        postStateHash,
      }))
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'adoption.committed', {
        stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
        candidateHash: input.candidate.durable.candidateHash,
        adoptionHash,
      })
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'step.succeeded', {
        stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
        attempt: input.candidate.durable.attempt,
        outputHash: input.candidate.durable.candidateHash,
      })
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'verification.started', {
        verifierSetVersion: 'detailed-outline-terminal-v1',
      })
      const adoptionEventIds = (await db.agentRunEvents.where('runId').equals(input.runId).toArray())
        .filter(event => event.type === 'adoption.committed' && event.id != null)
        .map(event => event.id!)
      const receipt = await Dexie.waitFor(createVerificationReceiptV1({
        version: 1,
        runId: input.runId,
        generation: snapshot.projection.generation,
        contractHash: snapshot.projection.contractHash,
        contextManifestHashes: [input.candidate.contextManifestHash],
        candidateHashes: [input.candidate.durable.candidateHash],
        adoptionEventIds,
        postStateHash,
        verifierSetVersion: 'detailed-outline-terminal-v1',
        criteria: [
          { id: 'detailed-outline.output', status: 'passed', evidenceRefs: [`candidate:${input.candidate.durable.candidateHash}`] },
          { id: 'detailed-outline.confirmed', status: 'passed', evidenceRefs: [`candidate:${input.candidate.durable.candidateHash}`] },
          { id: 'detailed-outline.adopted', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
          { id: 'detailed-outline.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
        ],
        acceptedAt: Date.now(),
      }))
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'verification.accepted', {
        receiptHash: receipt.receiptHash,
      })
      await input.proof?.recordDecision(snapshot, postStateHash)
      return { snapshot, receiptHash: receipt.receiptHash, postStateHash }
    },
  ))
}

export async function detailedOutlineManifestV1(input: {
  runId: number
  scope: WorkspaceScope
  worldGroupId: number | null
  outlineNodeId: number
  assembled: AssembleContextResult
}): Promise<ContextManifestV1> {
  return createContextManifestFromAssemblyV1({
    runId: input.runId,
    stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
    attempt: 1,
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    declaredSourceKeys: DETAILED_OUTLINE_GENERATION_SOURCE_KEYS_V1,
    assembled: input.assembled,
    boundary: { outlineNodeId: input.outlineNodeId },
    readerVersion: 'detailed-outline-generation-context-v1',
  })
}

export async function hashDetailedOutlineSourceSummaryV1(summary: string): Promise<string> {
  return hashCanonicalValue({ version: 1, summary: summary.trim() })
}
