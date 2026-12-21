import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { prepareRegisteredContextLocale, REGISTERED_CONTEXT_SOURCE_HASH } from '../../../i18n/registered-context'
import { getLang } from '../../../i18n'
import type { LangCode } from '../../../i18n/catalog'
import { prepareProseGenerationLocale, PROSE_GENERATION_SOURCE_HASH } from '../../../i18n/prose-generation'
import { CONSISTENCY_AUDIT_PROMPT_VERSION_V1 } from '../../ai/adapters/consistency-audit-adapter'
import { requireFixedBudgetValueV1 } from '../finite-budget'
import { db } from '../../db/schema'
import type { AIRequestSettingsV1 } from '../../ai/client'
import { ModelDispatchGuardRejectedV1 } from '../../ai/codex-transport'
import type {
  AIConfig,
  AgentRunContractV1,
  AgentRunEventTypeV1,
  AgentRunRecord,
  WorkspaceScope,
} from '../../types'
import { hashChapterText, normalizeChapterText } from '../../ai/chapter-memory/text-normalization'
import { assertRecordInScope, readOwnedRows } from '../../workspace/scope'
import {
  CONSISTENCY_AGENT_DEEP_SOURCES_V1,
  CONSISTENCY_AGENT_FAST_SOURCES_V1,
  CONSISTENCY_AGENT_INPUT_BUDGET_V1,
  CONSISTENCY_AGENT_OUTPUT_BUDGET_V1,
  hashConsistencyAgentCandidateV1,
  isConsistencyAgentCandidateV1,
  persistConsistencyAgentCandidate,
  runConsistencyAgent,
  type ConsistencyAgentCandidate,
  type ConsistencyAgentMode,
  type ConsistencyAgentRun,
} from '../consistency-agent'
import { AgentTeamBudgetTracker } from '../team-budget'
import { captureWorkspaceContentRevisionV1 } from '../../authoring/content-revision'
import { recordAgentRunArtifactV1 } from '../../memory/artifact-store'
import {
  beginAgentRunRecoveryV1,
  completeAgentRunRecoveryV1,
  createAgentRunCheckpointV1,
  readLatestVerifiedAgentRunCheckpointV1,
} from './checkpoint'
import { createContextManifestFromAssemblyV1 } from './context-manifest'
import {
  appendAgentRunEventV1,
  createAgentRunV1,
  readAgentRunV1,
  staleAgentRunVerificationV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { hashCanonicalValue } from './hash'
import { createVerificationReceiptV1 } from './verification-receipt'

export const CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1 = 'chapter:consistency-audit' as const
export const CONSISTENCY_AUDIT_VERIFIER_SET_V1 = 'chapter-consistency-audit-terminal-v1' as const
export const CONSISTENCY_AUDIT_ADAPTER_VERSION_V1 = 'chapter-consistency-audit-durable-v6' as const

const ACTIVE_STATES = new Set(['planned', 'running', 'paused', 'awaiting_confirmation', 'verifying'])
const AUDIT_IN_FLIGHT = new Map<string, Promise<DurableConsistencyAuditResultV1>>()

export type ConsistencyAuditDurableBoundaryV1 =
  | 'context.assembled'
  | 'model.requested'
  | 'model.responded'
  | 'candidate.checkpoint'
  | 'candidate.persisted'
  | 'compatibility.persisted'
  | 'step.succeeded'
  | 'verification.started'
  | 'verification.accepted'

export interface DurableConsistencyAuditResultV1 {
  snapshot: AgentRunSnapshotV1
  run: ConsistencyAgentRun
  candidate: ConsistencyAgentCandidate
  reusedCheckpoint: boolean
}

export interface RunDurableConsistencyAuditInputV1 {
  locale?: LangCode
  scope: WorkspaceScope
  chapterId: number
  chapterTitle: string
  worldGroupId: number | null
  outlineNodeId?: number | null
  chapterContent: string
  mode: ExplicitConsistencyModeV1
  provider?: string
  model?: string
  modelConfig?: AIConfig
  requestSettings?: AIRequestSettingsV1
  budget: AgentTeamBudgetTracker
  call: Parameters<typeof runConsistencyAgent>[0]['call']
  onRunPrepared?: (runId: number) => Promise<void>
  assertMayPersist?: () => Promise<void>
  onDurableBoundary?: (boundary: ConsistencyAuditDurableBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}

type ExplicitConsistencyModeV1 = Exclude<ConsistencyAgentMode, 'background'>

function sourceKeys(mode: ExplicitConsistencyModeV1): readonly string[] {
  return mode === 'fast' ? CONSISTENCY_AGENT_FAST_SOURCES_V1 : CONSISTENCY_AGENT_DEEP_SOURCES_V1
}

function auditObjective(input: {
  chapterId: number
  mode: ExplicitConsistencyModeV1
  sourceTextHash: string
}): string {
  return `章节 #${input.chapterId} ${input.mode} 一致性审计（正文 ${input.sourceTextHash}）`
}

export function buildConsistencyAuditRunContractV1(input: {
  projectId: number
  worldGroupId: number | null
  chapterId: number
  outlineNodeId?: number | null
  mode: ExplicitConsistencyModeV1
  sourceTextHash: string
  runtimeBindingHash: string
}): AgentRunContractV1 {
  const keys = [...sourceKeys(input.mode)]
  return {
    version: 1,
    objective: auditObjective(input),
    workflowKind: 'read-only-audit',
    scope: {
      projectId: input.projectId,
      worldGroupId: input.worldGroupId,
      chapterIds: [input.chapterId],
      ...(input.outlineNodeId == null ? {} : { outlineNodeIds: [input.outlineNodeId] }),
    },
    permissions: {
      contextSourceKeys: keys,
      writeTargets: [],
    },
    runtimeBindingHash: input.runtimeBindingHash,
    budget: {
      maxModelCalls: 1,
      maxToolCalls: 0,
      maxInputTokens: CONSISTENCY_AGENT_INPUT_BUDGET_V1[input.mode],
      maxOutputTokens: CONSISTENCY_AGENT_OUTPUT_BUDGET_V1[input.mode],
      maxAttemptsPerStep: 1,
      maxProtocolErrors: 0,
    },
    acceptance: [
      { id: 'consistency-audit.output', kind: 'output-present', required: true },
      { id: 'consistency-audit.freshness', kind: 'deterministic-check', required: true },
    ],
    verificationPlan: [{
      id: 'consistency-audit.terminal',
      kind: 'terminal',
      verifier: CONSISTENCY_AUDIT_VERIFIER_SET_V1,
      criterionIds: ['consistency-audit.output', 'consistency-audit.freshness'],
    }],
    failurePolicy: {
      onProtocolError: 'fail',
      onVerificationFailure: 'fail',
      onStaleInput: 'pause-for-author',
    },
  }
}

async function append<T extends AgentRunEventTypeV1>(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: T,
  payload: Parameters<typeof appendAgentRunEventV1<T>>[0]['payload'],
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
  })
}

async function notify(
  callback: ((boundary: ConsistencyAuditDurableBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>) | undefined,
  boundary: ConsistencyAuditDurableBoundaryV1,
  snapshot: AgentRunSnapshotV1,
): Promise<void> {
  await callback?.(boundary, snapshot)
}

function isMatchingRun(row: AgentRunRecord, objective: string): boolean {
  if (!row.contractJson || !ACTIVE_STATES.has(row.status)) return false
  try {
    const contract = JSON.parse(row.contractJson) as AgentRunContractV1
    return contract.workflowKind === 'read-only-audit'
      && contract.objective === objective
      && contract.verificationPlan.some(step => step.verifier === CONSISTENCY_AUDIT_VERIFIER_SET_V1)
  } catch {
    return false
  }
}

async function assertCandidateFresh(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  candidate: ConsistencyAgentCandidate
}): Promise<void> {
  const chapter = await db.chapters.get(input.candidate.chapterId)
  if (!chapter || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_bf351eaf1f095ec20e4ec7a9", '一致性审计候选章节不存在或越过当前 Work。')
  }
  if (await hashChapterText(chapter.content ?? '') !== input.candidate.sourceTextHash) {
    throw new SfProjectCopyError("/source_c3a5995f1f10794930aab2e3", '一致性审计候选已过期，正文内容发生变化。')
  }
  if (input.candidate.context.contentRevisionHash && input.candidate.context.contentRevisionHash !== (
    await captureWorkspaceContentRevisionV1({ scope: input.scope, worldGroupId: input.candidate.worldGroupId })
  ).vectorHash) throw new SfProjectCopyError("/source_36ff70a38cd510a67ef7bf21", '一致性审计候选已过期，作品资料发生变化。')
  const durable = input.candidate.durable
  if (!durable
    || durable.runId !== input.snapshot.run.id
    || durable.stepId !== CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1
    || durable.attempt !== 1
    || durable.candidateHash !== await hashConsistencyAgentCandidateV1(input.candidate)) {
    throw new SfProjectCopyError("/source_bff20967a83e071b933d4af6", '一致性审计候选与 durable Run 证据不匹配。')
  }
  const contextEvent = input.snapshot.events.find(event => (
    event.type === 'context.assembled'
    && event.payload.stepId === CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1
    && event.payload.manifestHash === durable.contextManifestHash
  ))
  if (!contextEvent) throw new SfProjectCopyError("/source_40571f2646ed98e0f20905db", '一致性审计候选缺少匹配的 ContextManifest。')
}

async function resumeFromCheckpoint(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
): Promise<AgentRunSnapshotV1> {
  if (snapshot.projection.state !== 'paused') return snapshot
  const started = await beginAgentRunRecoveryV1({
    scope,
    runId: snapshot.run.id,
    expectedLastSequence: snapshot.projection.lastSequence,
  })
  return completeAgentRunRecoveryV1({
    scope,
    runId: snapshot.run.id,
    checkpointHash: started.checkpointHash,
    expectedLastSequence: started.snapshot.projection.lastSequence,
  })
}

async function finalizeCandidate(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  candidate: ConsistencyAgentCandidate
  onDurableBoundary?: (boundary: ConsistencyAuditDurableBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
  assertMayPersist?: () => Promise<void>
}): Promise<DurableConsistencyAuditResultV1> {
  await input.assertMayPersist?.()
  let snapshot = await resumeFromCheckpoint(input.scope, input.snapshot)
  await assertCandidateFresh({ scope: input.scope, snapshot, candidate: input.candidate })
  const durable = input.candidate.durable!
  let step = snapshot.projection.steps[CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1]
  if (!step?.candidateHash) {
    snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
      stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1,
      attempt: 1,
      candidateHash: durable.candidateHash,
      requiresConfirmation: false,
    })
    await notify(input.onDurableBoundary, 'candidate.persisted', snapshot)
    step = snapshot.projection.steps[CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1]
  }
  if (step?.candidateHash !== durable.candidateHash) {
    throw new SfProjectCopyError("/source_5cf6442913d60248b9839ff6", '一致性审计 Run 已存在不同候选，拒绝覆盖。')
  }
  await input.assertMayPersist?.()
  const run = await persistConsistencyAgentCandidate(input.candidate)
  await notify(input.onDurableBoundary, 'compatibility.persisted', snapshot)
  if (step.status === 'running') {
    snapshot = await append(input.scope, snapshot, 'step.succeeded', {
      stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1,
      attempt: 1,
      outputHash: durable.candidateHash,
    })
    await notify(input.onDurableBoundary, 'step.succeeded', snapshot)
  }
  if (snapshot.projection.state === 'running') {
    snapshot = await append(input.scope, snapshot, 'verification.started', {
      verifierSetVersion: CONSISTENCY_AUDIT_VERIFIER_SET_V1,
    })
    await notify(input.onDurableBoundary, 'verification.started', snapshot)
  }
  if (snapshot.projection.state === 'verifying') {
    const postStateHash = await hashCanonicalValue({
      version: 1,
      chapterId: input.candidate.chapterId,
      mode: input.candidate.mode,
      sourceTextHash: input.candidate.sourceTextHash,
      candidateHash: durable.candidateHash,
    })
    const receipt = await createVerificationReceiptV1({
      version: 1,
      runId: snapshot.run.id,
      generation: snapshot.projection.generation,
      contractHash: snapshot.projection.contractHash,
      contextManifestHashes: [durable.contextManifestHash],
      candidateHashes: [durable.candidateHash],
      adoptionEventIds: [],
      postStateHash,
      verifierSetVersion: CONSISTENCY_AUDIT_VERIFIER_SET_V1,
      criteria: [
        {
          id: 'consistency-audit.output',
          status: 'passed',
          evidenceRefs: [`candidate:${durable.candidateHash}`],
        },
        {
          id: 'consistency-audit.freshness',
          status: 'passed',
          evidenceRefs: [`chapter:${input.candidate.chapterId}`, `source:${input.candidate.sourceTextHash}`],
        },
      ],
      acceptedAt: Date.now(),
    })
    snapshot = await append(input.scope, snapshot, 'verification.accepted', {
      receiptHash: receipt.receiptHash,
    })
    await notify(input.onDurableBoundary, 'verification.accepted', snapshot)
  }
  if (snapshot.projection.state !== 'completed'
    || snapshot.projection.memorySettlement?.state !== 'settled') {
    throw new SfProjectCopyError("/source_aff723f8af78411a2280b9e8", '一致性审计未形成完整终态与记忆结算。')
  }
  return { snapshot, run, candidate: input.candidate, reusedCheckpoint: true }
}

async function matchingActiveRun(input: {
  scope: WorkspaceScope
  objective: string
}): Promise<AgentRunSnapshotV1 | null> {
  const rows = await readOwnedRows<AgentRunRecord>(input.scope, 'agentRuns', { owner: 'work' })
  const row = rows
    .filter(candidate => isMatchingRun(candidate, input.objective))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))[0]
  return row?.id ? readAgentRunV1(input.scope, row.id) : null
}

async function recoverCandidate(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
): Promise<ConsistencyAgentCandidate | null> {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, snapshot.run.id)
  const value = checkpoint?.resumePayload
  return isConsistencyAgentCandidateV1(value) && value.durable?.runId === snapshot.run.id ? value : null
}

export async function readDurableConsistencyAuditV1(input: { scope: WorkspaceScope; chapterId: number; runId: number }) {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  const contract = snapshot.contract
  const match = /^章节 #(\d+) (fast|deep) 一致性审计（正文 ([0-9a-f]{64})）$/u.exec(contract.objective)
  if (contract.workflowKind !== 'read-only-audit' || contract.scope.chapterIds?.length !== 1 || contract.scope.chapterIds[0] !== input.chapterId
    || Number(match?.[1]) !== input.chapterId || !contract.verificationPlan.some(step => step.verifier === CONSISTENCY_AUDIT_VERIFIER_SET_V1)) {
    throw new SfProjectCopyError('/source_0398c9cfbc72632b14c259fe', '运行不属于当前章节的原生一致性审计。')
  }
  const mode = match![2] as ExplicitConsistencyModeV1
  const sourceTextHash = match![3]
  const candidate = await recoverCandidate(input.scope, snapshot)
  const step = snapshot.projection.steps[CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1]
  if (candidate && (candidate.chapterId !== input.chapterId || candidate.mode !== mode || candidate.sourceTextHash !== sourceTextHash
    || candidate.durable?.candidateHash !== await hashConsistencyAgentCandidateV1(candidate)
    || (step?.candidateHash != null && step.candidateHash !== candidate.durable?.candidateHash))) throw new SfProjectCopyError('/source_40bf3e17da67785f54f70081', '审计报告和运行检查点不一致。')
  return { snapshot, mode, sourceTextHash, candidate, step }
}

function auditFlightKey(scope: WorkspaceScope, chapterId: number, mode: ExplicitConsistencyModeV1, sourceTextHash: string) {
  return [scope.projectId, scope.workId, chapterId, mode, sourceTextHash].join(':')
}

/** Finalize an already received report without invoking a provider. */
export async function resumeDurableConsistencyAuditV1(input: { scope: WorkspaceScope; chapterId: number; runId: number;
  expectedLastSequence: number; candidateHash: string; assertMayPersist?: () => Promise<void> }) {
  const current = await readDurableConsistencyAuditV1(input)
  const { snapshot, candidate } = current
  if (!candidate || snapshot.projection.lastSequence !== input.expectedLastSequence || candidate.durable?.candidateHash !== input.candidateHash
    || !/^[a-f0-9]{64}$/u.test(candidate.context.citationIndexHash ?? '') || !ACTIVE_STATES.has(snapshot.projection.state)) {
    throw new SfProjectCopyError('/source_243f6cb4d814c63201fe5ee5', '该运行没有当前可恢复的原生一致性报告。')
  }
  const key = auditFlightKey(input.scope, input.chapterId, current.mode, current.sourceTextHash)
  if (AUDIT_IN_FLIGHT.has(key)) throw new SfProjectCopyError('/source_e001393c6982416106510f2c', '一致性审计仍在本机执行。')
  const pending = finalizeCandidate({ scope: input.scope, candidate, snapshot, assertMayPersist: input.assertMayPersist })
  AUDIT_IN_FLIGHT.set(key, pending)
  return pending.finally(() => { if (AUDIT_IN_FLIGHT.get(key) === pending) AUDIT_IN_FLIGHT.delete(key) })
}

/**
 * One explicit author click creates at most one model call and one durable
 * audit Run. A checkpointed report is finalized without another call; an
 * unresolved unknown model outcome is cancelled before a new explicit run.
 */
async function executeDurableConsistencyAuditV1(
  input: RunDurableConsistencyAuditInputV1,
): Promise<DurableConsistencyAuditResultV1> {
  const chapter = await db.chapters.get(input.chapterId)
  if (!chapter || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_bd33fdcd955a0c28b5b1d711", '一致性审计章节不存在或越过当前 Work。')
  }
  const sourceTextHash = await hashChapterText(normalizeChapterText(input.chapterContent))
  if (await hashChapterText(chapter.content ?? '') !== sourceTextHash) {
    throw new SfProjectCopyError("/source_a0df151d34c379f40fa131ff", '编辑器正文尚未稳定保存，不能创建一致性审计 Run。')
  }
  const contentRevision = await captureWorkspaceContentRevisionV1({ scope: input.scope, worldGroupId: input.worldGroupId })
  const runtimeBindingHash = await hashCanonicalValue({
    version: 1,
    adapterVersion: CONSISTENCY_AUDIT_ADAPTER_VERSION_V1,
    requestSettings: input.requestSettings ?? null,
    provider: input.provider?.trim() || 'unknown-provider',
    model: input.model?.trim() || 'unknown-model',
    mode: input.mode,
    ...(input.locale === 'zh-CN' ? {} : { instructionBinding: { locale: input.locale, sourceHash: PROSE_GENERATION_SOURCE_HASH, registeredContextSourceHash: REGISTERED_CONTEXT_SOURCE_HASH, promptVersion: CONSISTENCY_AUDIT_PROMPT_VERSION_V1 } }),
  })
  const contract = buildConsistencyAuditRunContractV1({
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    chapterId: input.chapterId,
    outlineNodeId: input.outlineNodeId,
    mode: input.mode,
    sourceTextHash,
    runtimeBindingHash,
  })
  const existing = await matchingActiveRun({ scope: input.scope, objective: contract.objective })
  if (existing) {
    const checkpointed = await recoverCandidate(input.scope, existing)
    if (checkpointed) {
      await input.onRunPrepared?.(existing.run.id)
      await input.assertMayPersist?.()
      if (!/^[a-f0-9]{64}$/u.test(checkpointed.context?.citationIndexHash ?? '')) {
        await append(input.scope, existing, 'run.cancelled', { reason: 'legacy-consistency-audit-citations-unverified' })
        throw new SfProjectCopyError("/source_b8e70debdfa08297c8385989", '旧审计候选未核验引文来源，不能补签；如需新报告，请再次明确开始。')
      }
      return finalizeCandidate({
        scope: input.scope,
        snapshot: existing,
        candidate: checkpointed,
        onDurableBoundary: input.onDurableBoundary,
        assertMayPersist: input.assertMayPersist,
      })
    }
    await input.assertMayPersist?.()
    await append(input.scope, existing, 'run.cancelled', {
      reason: 'author-explicitly-restarted-consistency-audit-without-checkpoint',
    })
  }

  let snapshot = await createAgentRunV1({
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    contract,
  })
  await input.onRunPrepared?.(snapshot.run.id)
  snapshot = await append(input.scope, snapshot, 'step.scheduled', {
    stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1,
  })
  snapshot = await append(input.scope, snapshot, 'step.started', {
    stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1,
    attempt: 1,
  })
  snapshot = await append(input.scope, snapshot, 'budget.reserved', {
    stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1,
    modelCalls: 1,
    toolCalls: 0,
    tokens: requireFixedBudgetValueV1(contract.budget.maxInputTokens) + requireFixedBudgetValueV1(contract.budget.maxOutputTokens),
  })
  let manifestHash = ''
  let modelRequested = false
  let modelResponded = false
  let candidate: ConsistencyAgentCandidate
  try {
    candidate = await runConsistencyAgent({
      locale: input.locale,
      projectId: input.scope.projectId,
      scope: input.scope,
      chapterId: input.chapterId,
      chapterTitle: input.chapterTitle,
      worldGroupId: input.worldGroupId,
      outlineNodeId: input.outlineNodeId,
      chapterContent: input.chapterContent,
      mode: input.mode,
      provider: input.provider as Parameters<typeof runConsistencyAgent>[0]['provider'],
      model: input.model,
      modelConfig: input.modelConfig,
      budget: input.budget,
      call: input.call,
      trace: {
        contextAssembled: async ({ assembled, messages, citationIndex, citationIndexHash }) => {
          snapshot = (await recordAgentRunArtifactV1({
            scope: input.scope, runId: snapshot.run.id,
            stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1, attempt: 1,
            artifactKind: 'rendered-request',
            content: JSON.stringify({ version: 'consistency-audit-request-v2', messages, citationIndex, citationIndexHash, provider: input.provider, model: input.model, settings: input.requestSettings }),
            expectedLastSequence: snapshot.projection.lastSequence,
          })).snapshot
          const manifest = await createContextManifestFromAssemblyV1({
            runId: snapshot.run.id,
            stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1,
            attempt: 1,
            projectId: input.scope.projectId,
            worldGroupId: input.worldGroupId,
            declaredSourceKeys: [...sourceKeys(input.mode)],
            assembled,
            readerVersion: CONSISTENCY_AUDIT_ADAPTER_VERSION_V1,
          })
          manifestHash = manifest.manifestHash
          snapshot = await append(input.scope, snapshot, 'context.assembled', {
            stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1,
            attempt: 1,
            manifestHash,
          })
          await notify(input.onDurableBoundary, 'context.assembled', snapshot)
        },
        modelRequested: async ({ messages }) => {
          snapshot = await append(input.scope, snapshot, 'model.requested', {
            stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1,
            attempt: 1,
            bindingHash: await hashCanonicalValue({ runtimeBindingHash, messages }),
          })
          modelRequested = true
          await notify(input.onDurableBoundary, 'model.requested', snapshot)
        },
        modelResponded: async ({ raw, completion, finishReason }) => {
          snapshot = (await recordAgentRunArtifactV1({
            scope: input.scope, runId: snapshot.run.id,
            stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1, attempt: 1,
            artifactKind: 'raw-response', content: JSON.stringify({ version: 'consistency-audit-received-v1', raw, completion, finishReason }),
            expectedLastSequence: snapshot.projection.lastSequence,
          })).snapshot
          snapshot = await append(input.scope, snapshot, 'model.responded', {
            stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1,
            attempt: 1,
            outputHash: await hashCanonicalValue({ raw }),
          })
          modelResponded = true
          await notify(input.onDurableBoundary, 'model.responded', snapshot)
        },
      },
    })
  } catch (error) {
    const used = input.budget.snapshot()
    if (snapshot.projection.state === 'running') {
      snapshot = await append(input.scope, snapshot, 'budget.settled', {
        stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1,
        modelCalls: used.calls,
        toolCalls: 0,
        tokens: used.usedTokens,
      })
    }
    if (snapshot.projection.state === 'running' && modelRequested && !modelResponded) {
      await append(input.scope, snapshot, 'run.paused', {
        reason: error instanceof ModelDispatchGuardRejectedV1 ? 'consistency-audit-dispatch-cancelled' : 'consistency-audit-model-outcome-unknown',
        recoverable: false,
      })
    } else if (snapshot.projection.state === 'running') {
      snapshot = await append(input.scope, snapshot, 'step.failed', {
        stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1,
        attempt: 1,
        code: modelResponded ? 'consistency-audit-protocol-failed' : 'consistency-audit-preflight-failed',
        retryable: false,
        category: modelResponded ? 'protocol' : 'deterministic',
        action: 'fail',
      })
      await append(input.scope, snapshot, 'run.failed', {
        code: modelResponded ? 'consistency-audit-protocol-failed' : 'consistency-audit-preflight-failed',
        retryable: false,
      })
    }
    throw error
  }
  if (!manifestHash) throw new SfProjectCopyError("/source_7bb712e956fdee764e2a0835", '一致性审计没有生成 ContextManifest。')
  candidate = { ...candidate, context: { ...candidate.context, contentRevisionHash: contentRevision.vectorHash } }
  const used = input.budget.snapshot()
  snapshot = await append(input.scope, snapshot, 'budget.settled', {
    stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1,
    modelCalls: used.calls,
    toolCalls: 0,
    tokens: used.usedTokens,
  })
  const candidateHash = await hashConsistencyAgentCandidateV1(candidate)
  const durableCandidate: ConsistencyAgentCandidate = {
    ...candidate,
    durable: {
      runId: snapshot.run.id,
      stepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1,
      attempt: 1,
      contextManifestHash: manifestHash,
      candidateHash,
    },
  }
  const checkpoint = await createAgentRunCheckpointV1({
    scope: input.scope,
    runId: snapshot.run.id,
    resumePayload: durableCandidate,
    expectedLastSequence: snapshot.projection.lastSequence,
  })
  snapshot = checkpoint.snapshot
  await notify(input.onDurableBoundary, 'candidate.checkpoint', snapshot)
  const finalized = await finalizeCandidate({
    scope: input.scope,
    snapshot,
    candidate: durableCandidate,
    onDurableBoundary: input.onDurableBoundary,
    assertMayPersist: input.assertMayPersist,
  })
  return { ...finalized, reusedCheckpoint: false }
}

/** Same-tab single-flight guard for one chapter/mode/source. The event ledger's
 * unique run sequences remain the authority after a Run has been allocated. */
export async function runDurableConsistencyAuditV1(
  input: RunDurableConsistencyAuditInputV1,
): Promise<DurableConsistencyAuditResultV1> {
  const locale = input.locale ?? getLang()
  input = { ...input, locale, scope: { ...input.scope } }
  // Reserve the first author request synchronously. Locale loading and native
  // hashing can finish out of order; neither may choose a later click's locale.
  // This private transient key has the same normalized-text equality as the
  // persisted hash, and is never stored, logged or used as source authority.
  const key = auditFlightKey(input.scope, input.chapterId, input.mode, normalizeChapterText(input.chapterContent))
  const existing = AUDIT_IN_FLIGHT.get(key)
  if (existing) return existing.then(async result => {
    await input.onRunPrepared?.(result.snapshot.run.id)
    return result
  })
  const pending = (async () => {
    await prepareProseGenerationLocale(locale)
    await prepareRegisteredContextLocale(locale)
    return executeDurableConsistencyAuditV1(input)
  })()
  AUDIT_IN_FLIGHT.set(key, pending)
  return pending.finally(() => {
    if (AUDIT_IN_FLIGHT.get(key) === pending) AUDIT_IN_FLIGHT.delete(key)
  })
}

/** Mark a completed explicit audit stale when its chapter or frozen Canon changed.
 * Background/post-adoption reports keep their own lifecycle authorities. */
export async function refreshDurableConsistencyAuditFreshnessV1(input: {
  scope: WorkspaceScope
  candidate: ConsistencyAgentCandidate
}): Promise<{ current: boolean; snapshot: AgentRunSnapshotV1 | null }> {
  const durable = input.candidate.durable
  if (!durable || durable.stepId !== CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1) {
    const chapter = await db.chapters.get(input.candidate.chapterId)
    return {
      current: Boolean(
        chapter
        && await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })
        && await hashChapterText(chapter.content ?? '') === input.candidate.sourceTextHash
      ),
      snapshot: null,
    }
  }
  const snapshot = await readAgentRunV1(input.scope, durable.runId)
  const chapter = await db.chapters.get(input.candidate.chapterId)
  const current = Boolean(
    chapter
    && await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })
    && await hashChapterText(chapter.content ?? '') === input.candidate.sourceTextHash
    && (!input.candidate.context.contentRevisionHash || input.candidate.context.contentRevisionHash === (
      await captureWorkspaceContentRevisionV1({ scope: input.scope, worldGroupId: input.candidate.worldGroupId })
    ).vectorHash)
  )
  if (current || snapshot.projection.state !== 'completed') return { current, snapshot }
  return {
    current: false,
    snapshot: await staleAgentRunVerificationV1({
      scope: input.scope,
      runId: snapshot.run.id,
      reason: `chapter-or-context-source-changed:${input.candidate.sourceTextHash}`,
    }),
  }
}
