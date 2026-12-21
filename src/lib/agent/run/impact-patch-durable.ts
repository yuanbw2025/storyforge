import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyDiagnosticError, ProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import Dexie from 'dexie'
import { db } from '../../db/schema'
import { parseAgentEventPayload, type AgentEvent, type WorkspaceScope } from '../../types'
import { appendAgentEvent, getOrCreateAgentConversation } from '../conversations'
import { assembleContext } from '../../registry/assemble-context'
import { adopt, adoptionTransactionTablesV1 } from '../../registry/adopt'
import { buildEditImpactGraphV1, type EditImpactGraphV1 } from '../../consistency/impact-analysis'
import { createContextManifestFromAssemblyV1 } from './context-manifest'
import {
  createAgentRunV1, appendAgentRunEventV1, readAgentRunV1, type AgentRunSnapshotV1,
  withAgentRunMutationLockV1, agentRunScopeTransactionTablesV1,
  readVerifiedAgentRunInTransactionV1, appendAgentRunEventWithSettlementInTransactionV1,
} from './event-store'
import { parseAgentRunEventV1 } from './event-schema'
import { contentRevisionTableSpecsV1 } from '../../authoring/content-revision'
import { createVerificationReceiptV1 } from './verification-receipt'
import { hashCanonicalValue } from './hash'
import { hashChapterText } from '../../ai/chapter-memory/text-normalization'
import { assertRecordInScope, readOwnedRows } from '../../workspace/scope'

export const IMPACT_PATCH_RUN_VERSION_V1 = 1 as const
export const IMPACT_PATCH_CANDIDATE_TYPE_V1 = 'impact-patch-candidate' as const
export const IMPACT_PATCH_STEP_ID_V1 = 'impact-patch:apply' as const
export const IMPACT_PATCH_VERIFIER_SET_V1 = 'impact-patch-terminal-v1' as const

/** HARNESS-44 deliberately starts with one upstream, unwritten planning field. */
export interface ImpactPatchProposalV1 {
  target: 'outlineNodes'
  recordId: number
  fields: { summary: string }
  reason: string
  evidenceRefs: string[]
}

export interface ImpactPatchDurableEvidenceV1 {
  runId: number
  stepId: typeof IMPACT_PATCH_STEP_ID_V1
  attempt: 1
  contextManifestHash: string
  candidateHash: string
}

export interface ImpactPatchCandidateV1 {
  version: typeof IMPACT_PATCH_RUN_VERSION_V1
  type: typeof IMPACT_PATCH_CANDIDATE_TYPE_V1
  projectId: number
  worldGroupId: number | null
  sourceChapterId: number
  sourceTextHash: string
  sourceGraphHash: string
  /** Original full target row; absent on older read-only candidates. */
  targetPreStateHash?: string
  proposal: ImpactPatchProposalV1
  createdAt: number
  durable: ImpactPatchDurableEvidenceV1
}

function isImpactPatchCandidate(value: unknown): value is ImpactPatchCandidateV1 {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<ImpactPatchCandidateV1>
  if (
    candidate.version !== IMPACT_PATCH_RUN_VERSION_V1
    || candidate.type !== IMPACT_PATCH_CANDIDATE_TYPE_V1
    || typeof candidate.projectId !== 'number'
    || typeof candidate.sourceChapterId !== 'number'
    || typeof candidate.sourceTextHash !== 'string'
    || typeof candidate.sourceGraphHash !== 'string'
    || (candidate.targetPreStateHash !== undefined
      && !/^[a-f0-9]{64}$/.test(candidate.targetPreStateHash))
    || typeof candidate.createdAt !== 'number'
    || !candidate.durable
  ) return false
  try {
    assertProposal(candidate.proposal as ImpactPatchProposalV1)
  } catch {
    return false
  }
  const durable = candidate.durable as Partial<ImpactPatchDurableEvidenceV1>
  return durable.stepId === IMPACT_PATCH_STEP_ID_V1
    && durable.attempt === 1
    && typeof durable.runId === 'number'
    && typeof durable.contextManifestHash === 'string'
    && typeof durable.candidateHash === 'string'
}

function assertProposal(input: ImpactPatchProposalV1): void {
  if (!input || typeof input !== 'object') throw new SfProjectCopyError("/source_30fe7a0c4995617ab6d7203e", '影响 patch 候选格式无效。')
  if (input.target !== 'outlineNodes') throw new SfProjectCopyError("/source_7e78a179ca7b1628f1cd1826", '影响 patch 当前只允许写入 outlineNodes。')
  if (!Number.isInteger(input.recordId) || input.recordId < 1) throw new SfProjectCopyError("/source_34615ea73719febd9b1ac930", '影响 patch 目标大纲节点无效。')
  if (!input.fields || typeof input.fields !== 'object'
    || Object.keys(input.fields).length !== 1
    || typeof input.fields.summary !== 'string'
    || !input.fields.summary.trim()) {
    throw new SfProjectCopyError("/source_e91e7e4bf5f9e83be9a42909", '影响 patch 只允许提供非空 summary 字段。')
  }
  if (input.fields.summary.length > 20_000) throw new SfProjectCopyError("/source_786c411817e1f932ceda1259", '影响 patch 摘要超过长度上限。')
  if (typeof input.reason !== 'string' || !input.reason.trim() || input.reason.length > 2_000) {
    throw new SfProjectCopyError("/source_7ea6da38649e5f4b45df1457", '影响 patch 缺少有效修改理由。')
  }
  if (!Array.isArray(input.evidenceRefs)
    || input.evidenceRefs.some(ref => typeof ref !== 'string' || !ref.trim())
    || input.evidenceRefs.length > 12) {
    throw new SfProjectCopyError("/source_c04a7eb656728c2d7a967907", '影响 patch 证据引用无效或过多。')
  }
}

async function hashCandidateWithoutDurable(candidate: Omit<ImpactPatchCandidateV1, 'durable'>): Promise<string> {
  return hashCanonicalValue(candidate)
}

async function append(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: any,
  assertCommitAuthority?: () => Promise<void>,
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
    assertCommitAuthority,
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

function buildImpactPatchContract(input: {
  projectId: number
  worldGroupId: number | null
  sourceChapterId: number
  targetOutlineNodeId: number
  runtimeBindingHash: string
}) {
  return {
    version: 1 as const,
    objective: `根据章节 #${input.sourceChapterId} 的影响图，提出一次作者确认式后续大纲摘要修订`,
    workflowKind: 'plan-execute' as const,
    scope: {
      projectId: input.projectId,
      worldGroupId: input.worldGroupId,
      chapterIds: [input.sourceChapterId],
      outlineNodeIds: [input.targetOutlineNodeId],
    },
    permissions: {
      contextSourceKeys: ['chapterContent'],
      writeTargets: [{ table: 'outlineNodes', fields: ['summary'], mode: 'author-confirmed' as const }],
    },
    runtimeBindingHash: input.runtimeBindingHash,
    budget: {
      // RunContract keeps a positive ceiling even for deterministic work;
      // this step records modelCalls=0 in evidence and never emits a request.
      maxModelCalls: 1,
      maxToolCalls: 0,
      maxInputTokens: 8_000,
      maxOutputTokens: 1,
      maxAttemptsPerStep: 1,
      maxProtocolErrors: 0,
    },
    acceptance: [
      { id: 'impact-patch.candidate', kind: 'author-confirmed' as const, required: true },
      { id: 'impact-patch.adoption', kind: 'adoption-committed' as const, required: true },
      { id: 'impact-patch.post-state', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'impact-patch.terminal',
      kind: 'terminal' as const,
      verifier: IMPACT_PATCH_VERIFIER_SET_V1,
      criterionIds: ['impact-patch.candidate', 'impact-patch.adoption', 'impact-patch.post-state'],
    }],
    failurePolicy: {
      onProtocolError: 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

async function readTargetOutline(scope: WorkspaceScope, recordId: number): Promise<Record<string, any>> {
  const rows = await readOwnedRows<Record<string, any>>(scope, 'outlineNodes', { owner: 'work' })
  const row = rows.find(candidate => candidate.id === recordId)
  if (!row) throw new SfProjectCopyError("/source_0b1e35ac8e87fb40a48a8dcc", '影响 patch 目标大纲节点不存在或越界。')
  return row
}

async function currentPostStateHash(scope: WorkspaceScope, candidate: ImpactPatchCandidateV1): Promise<string> {
  const target = await readTargetOutline(scope, candidate.proposal.recordId)
  const source = await db.chapters.get(candidate.sourceChapterId)
  return Dexie.waitFor(hashCanonicalValue({
    version: IMPACT_PATCH_RUN_VERSION_V1,
    sourceChapterId: candidate.sourceChapterId,
    sourceTextHash: await Dexie.waitFor(hashChapterText(source?.content ?? '')),
    target: { id: target.id, summary: target.summary ?? '' },
  }))
}

/** Create a durable, author-confirmed candidate without modifying Canon. */
export async function createImpactPatchCandidateV1(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  sourceChapterId: number
  proposal: ImpactPatchProposalV1
  authority?: {
    assertCurrent: (source: { graphHash: string; targetPreStateHash: string }) => Promise<void>
    assertCommitAuthority: () => Promise<void>
    onRunPrepared: (runId: number) => Promise<void>
  }
}): Promise<{
  snapshot: AgentRunSnapshotV1
  candidate: ImpactPatchCandidateV1
  event: AgentEvent
  graph: EditImpactGraphV1
}> {
  const { authority, ...data } = input
  input = { ...structuredClone(data), authority }
  assertProposal(input.proposal)
  const source = await db.chapters.get(input.sourceChapterId)
  if (!source || !await assertRecordInScope(input.scope, 'chapters', source, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_b70450ed90fa5ab5bd7c026c", '影响 patch 来源章节不存在或越界。')
  }
  const graph = await buildEditImpactGraphV1(input.scope, input.sourceChapterId)
  if (!graph.nodes.some(node => node.kind === 'outline' && node.recordId === input.proposal.recordId)) {
    throw new SfProjectCopyError("/source_98553dfb9a0b4254990e9f42", '影响 patch 目标必须来自当前影响图的大纲依赖节点。')
  }
  const targetPreStateHash = await hashCanonicalValue(await readTargetOutline(input.scope, input.proposal.recordId))
  if (input.authority) await input.authority.assertCurrent({ graphHash: graph.graphHash, targetPreStateHash })
  const conversation = await getOrCreateAgentConversation({
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    purpose: 'impact-patch',
    title: getProjectCopy().text('/source_339cc8e99fbc2bdd740df9eb'),
    scope: input.scope,
  })
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    conversationId: conversation.id,
    contract: buildImpactPatchContract({
      projectId: input.scope.projectId,
      worldGroupId: input.worldGroupId,
      sourceChapterId: input.sourceChapterId,
      targetOutlineNodeId: input.proposal.recordId,
      runtimeBindingHash: await hashCanonicalValue({
        schema: 'storyforge.impact-patch-runtime',
        version: 1,
        stepId: IMPACT_PATCH_STEP_ID_V1,
        verifierSet: IMPACT_PATCH_VERIFIER_SET_V1,
      }),
    }),
  })
  if (input.authority) await input.authority.onRunPrepared(snapshot.run.id)
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: IMPACT_PATCH_STEP_ID_V1 })
  const assembled = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    chapterId: input.sourceChapterId,
    sourceKeys: ['chapterContent'],
    inputBudgetMaxTokens: 8_000,
  })
  const manifest = await createContextManifestFromAssemblyV1({
    runId: snapshot.run.id,
    stepId: IMPACT_PATCH_STEP_ID_V1,
    attempt: 1,
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    declaredSourceKeys: ['chapterContent'],
    assembled,
    boundary: { chapterId: input.sourceChapterId },
    readerVersion: 'impact-patch-context-v1',
  })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: IMPACT_PATCH_STEP_ID_V1, attempt: 1 })
  snapshot = await append(input.scope, snapshot, 'context.assembled', {
    stepId: IMPACT_PATCH_STEP_ID_V1,
    attempt: 1,
    manifestHash: manifest.manifestHash,
  })
  const unsigned: Omit<ImpactPatchCandidateV1, 'durable'> = {
    version: IMPACT_PATCH_RUN_VERSION_V1,
    type: IMPACT_PATCH_CANDIDATE_TYPE_V1,
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    sourceChapterId: input.sourceChapterId,
    sourceTextHash: graph.source.sourceTextHash,
    sourceGraphHash: graph.graphHash,
    targetPreStateHash,
    proposal: input.proposal,
    createdAt: Date.now(),
  }
  const candidateHash = await hashCandidateWithoutDurable(unsigned)
  const candidate: ImpactPatchCandidateV1 = {
    ...unsigned,
    durable: {
      runId: snapshot.run.id,
      stepId: IMPACT_PATCH_STEP_ID_V1,
      attempt: 1,
      contextManifestHash: manifest.manifestHash,
      candidateHash,
    },
  }
  if (input.authority) await input.authority.assertCurrent({ graphHash: graph.graphHash, targetPreStateHash })
  const event = await appendAgentEvent({
    projectId: input.scope.projectId,
    conversationId: conversation.id!,
    durableRunId: snapshot.run.id,
    kind: 'candidate',
    role: 'assistant',
    content: getProjectCopy().text('/source_5834b0c1d47e09dc3e82a205', { p0: `${(input.proposal.reason)}` }),
    payload: candidate,
    scope: input.scope,
  })
  snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
    stepId: IMPACT_PATCH_STEP_ID_V1,
    attempt: 1,
    candidateHash,
    requiresConfirmation: true,
  }, input.authority?.assertCommitAuthority)
  return { snapshot, candidate, event, graph }
}

export async function readImpactPatchCandidateRunV1(scope: WorkspaceScope, runId: number) {
  const snapshot = await readAgentRunV1(scope, runId)
  const step = snapshot.projection.steps[IMPACT_PATCH_STEP_ID_V1]
  if (!step?.candidateHash) return null
  const rows = await db.agentEvents.where('durableRunId').equals(runId).toArray()
  for (const row of rows) {
    if (row.kind !== 'candidate' || !await assertRecordInScope(scope, 'agentEvents', row, { owner: 'work' })) continue
    const candidate = parseAgentEventPayload<unknown>(row, null)
    if (!isImpactPatchCandidate(candidate) || candidate.projectId !== scope.projectId || candidate.durable.runId !== runId ||
      candidate.durable.candidateHash !== step.candidateHash || snapshot.contract.scope.chapterIds?.length !== 1 ||
      snapshot.contract.scope.chapterIds[0] !== candidate.sourceChapterId || snapshot.contract.scope.outlineNodeIds?.length !== 1 ||
      snapshot.contract.scope.outlineNodeIds[0] !== candidate.proposal.recordId) continue
    const { durable: _durable, ...unsigned } = candidate
    if (await hashCandidateWithoutDurable(unsigned) === step.candidateHash) return { candidate, snapshot, step }
  }
  return null
}

/** Recover the newest candidate that is still at the author confirmation boundary. */
export async function readLatestImpactPatchCandidateV1(input: {
  scope: WorkspaceScope
  sourceChapterId: number
}): Promise<ImpactPatchCandidateV1 | null> {
  const events = await readOwnedRows<AgentEvent>(input.scope, 'agentEvents', { owner: 'work' })
  const candidates = events
    .filter(event => event.kind === 'candidate')
    .map(event => parseAgentEventPayload<unknown>(event, null))
    .filter((value): value is ImpactPatchCandidateV1 => isImpactPatchCandidate(value))
    .filter(candidate => (
      candidate.projectId === input.scope.projectId
      && candidate.sourceChapterId === input.sourceChapterId
    ))
    .sort((left, right) => right.createdAt - left.createdAt)
  for (const candidate of candidates) {
    try {
      const { durable: _durable, ...withoutDurable } = candidate
      if (await hashCandidateWithoutDurable(withoutDurable) !== candidate.durable.candidateHash) continue
      const graph = await buildEditImpactGraphV1(input.scope, candidate.sourceChapterId)
      if (graph.graphHash !== candidate.sourceGraphHash || graph.source.sourceTextHash !== candidate.sourceTextHash) continue
      const snapshot = await readAgentRunV1(input.scope, candidate.durable.runId)
      const step = snapshot.projection.steps[IMPACT_PATCH_STEP_ID_V1]
      if (step?.status === 'awaiting_confirmation' && step.candidateHash === candidate.durable.candidateHash) {
        return candidate
      }
    } catch {
      // Damaged or cross-scope candidates remain auditable but are not recoverable.
    }
  }
  return null
}

export async function rejectImpactPatchCandidateV1(input: {
  scope: WorkspaceScope
  candidate: ImpactPatchCandidateV1
  assertCommitAuthority?: () => Promise<void>
}): Promise<AgentRunSnapshotV1> {
  assertProposal(input.candidate.proposal)
  const { durable: _durable, ...withoutDurable } = input.candidate
  if (await hashCandidateWithoutDurable(withoutDurable) !== input.candidate.durable.candidateHash) {
    throw new SfProjectCopyError("/source_4ddcbd54f8f65c5bba1c5fba", '影响 patch 候选 hash 不匹配。')
  }
  const snapshot = await readAgentRunV1(input.scope, input.candidate.durable.runId)
  const step = snapshot.projection.steps[IMPACT_PATCH_STEP_ID_V1]
  if (step?.status === 'failed' && step.confirmation === 'reject') return snapshot
  if (step?.status !== 'awaiting_confirmation' || step.candidateHash !== input.candidate.durable.candidateHash) {
    throw new SfProjectCopyError("/source_b8e6e284e56a92574ac95a6c", '影响 patch 当前不在作者确认边界。')
  }
  return append(input.scope, snapshot, 'confirmation.recorded', {
    stepId: IMPACT_PATCH_STEP_ID_V1,
    candidateHash: input.candidate.durable.candidateHash,
    decision: 'reject',
  }, input.assertCommitAuthority)
}

export async function adoptImpactPatchCandidateV1(input: {
  scope: WorkspaceScope
  candidate: ImpactPatchCandidateV1
  assertCommitAuthority?: () => Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; receiptHash: string; adoption: { id: number; fields: string[] } }> {
  input = { ...structuredClone({ scope: input.scope, candidate: input.candidate }), assertCommitAuthority: input.assertCommitAuthority }
  return withAgentRunMutationLockV1(input.candidate.durable.runId, () => db.transaction(
    'rw',
    agentRunScopeTransactionTablesV1(input.candidate.durable.runId,
      ...adoptionTransactionTablesV1('outlineNodes', input.candidate.proposal.fields),
      ...contentRevisionTableSpecsV1().map(spec => spec.table),
      db.retrievalChunks, db.narrativeSummaryNodes, db.agentRuns, db.agentRunEvents,
    ),
    async () => {
      assertProposal(input.candidate.proposal)
      const durable = input.candidate.durable
      const { durable: _durable, ...withoutDurable } = input.candidate
      if (await Dexie.waitFor(hashCandidateWithoutDurable(withoutDurable)) !== durable.candidateHash) {
        throw new SfProjectCopyError("/source_4ddcbd54f8f65c5bba1c5fba", '影响 patch 候选 hash 不匹配。')
      }
      const graph = await buildEditImpactGraphV1(input.scope, input.candidate.sourceChapterId)
      if (graph.graphHash !== input.candidate.sourceGraphHash || graph.source.sourceTextHash !== input.candidate.sourceTextHash) {
        throw new SfProjectCopyError("/source_281458ffffee77089f0e1360", '影响 patch 来源正文或影响图已变化，候选已过期。')
      }
      const target = await readTargetOutline(input.scope, input.candidate.proposal.recordId)
      let snapshot = await readVerifiedAgentRunInTransactionV1(input.scope, durable.runId)
      if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash) {
        // This is a checked projection of the recorded write, never a new AdoptResult.
        const adoption = { id: input.candidate.proposal.recordId, fields: ['summary', 'updatedAt'] }
        const proofHash = await Dexie.waitFor(hashCanonicalValue({ candidateHash: durable.candidateHash, adoption }))
        const committed = snapshot.events.find(event => event.type === 'adoption.committed'
          && event.payload.stepId === IMPACT_PATCH_STEP_ID_V1
          && event.payload.candidateHash === durable.candidateHash && event.payload.adoptionHash === proofHash)
        if (!committed || target.summary !== input.candidate.proposal.fields.summary) {
          throw new SfProjectCopyError("/source_f10dc2355a17cd039f1ec9ad", '影响 patch 完成证明与原确认或当前正式摘要不一致。')
        }
        return { snapshot, receiptHash: snapshot.projection.terminalReceiptHash, adoption }
      }
      if (!input.candidate.targetPreStateHash
        || await Dexie.waitFor(hashCanonicalValue(target)) !== input.candidate.targetPreStateHash) {
        throw new SfProjectCopyError("/source_89c61ac1b869d87b9dbf6763", '影响 patch 目标基线缺失或正式数据已变化，请重新创建候选。')
      }
      const step = snapshot.projection.steps[IMPACT_PATCH_STEP_ID_V1]
      if (!step || step.status !== 'awaiting_confirmation' || step.candidateHash !== durable.candidateHash) {
        throw new SfProjectCopyError("/source_b8e6e284e56a92574ac95a6c", '影响 patch 当前不在作者确认边界。')
      }
      if (input.assertCommitAuthority) await Dexie.waitFor(input.assertCommitAuthority())
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'confirmation.recorded', {
        stepId: IMPACT_PATCH_STEP_ID_V1,
        candidateHash: durable.candidateHash,
        decision: 'adopt',
      })
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'adoption.started', {
        stepId: IMPACT_PATCH_STEP_ID_V1,
        candidateHash: durable.candidateHash,
        intentHash: await Dexie.waitFor(hashCanonicalValue({ kind: 'impact-patch', candidateHash: durable.candidateHash })),
      })
      const result = await Dexie.Promise.resolve(adopt({
        projectId: input.scope.projectId,
        scope: input.scope,
        recordId: target.id,
        target: 'outlineNodes',
        mode: 'merge-diffs',
        data: input.candidate.proposal.fields,
      }))
      const adoption = result.written.find(row => row.id === target.id)
      if (!adoption || result.unknown.length || result.typeErrors.length || result.fkErrors.length || result.skipped.length) {
        throw new ProjectCopyDiagnosticError(result.skipped[0]?.reason ?? new ProjectCopyText('/source_9d1da13121f5a6e701c09d1f', '影响 patch 未完整写入目标大纲。'))
      }
      const writtenTarget = await readTargetOutline(input.scope, target.id)
      if (writtenTarget.summary !== input.candidate.proposal.fields.summary) {
        throw new SfProjectCopyError("/source_cde9470dd8d12efbd1205ab1", '影响 patch 实际正式后态与冻结确认不一致。')
      }
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'adoption.committed', {
        stepId: IMPACT_PATCH_STEP_ID_V1,
        candidateHash: durable.candidateHash,
        adoptionHash: await Dexie.waitFor(hashCanonicalValue({ candidateHash: durable.candidateHash, adoption })),
      })
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'step.succeeded', {
        stepId: IMPACT_PATCH_STEP_ID_V1,
        attempt: durable.attempt,
        outputHash: await Dexie.waitFor(hashCanonicalValue({ candidateHash: durable.candidateHash, adoption })),
      })
      const postStateHash = await currentPostStateHash(input.scope, input.candidate)
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'verification.started', { verifierSetVersion: IMPACT_PATCH_VERIFIER_SET_V1 })
      const adoptionEventIds = (await db.agentRunEvents.where('runId').equals(snapshot.run.id).toArray())
        .filter(row => row.type === 'adoption.committed' && row.id != null)
        .map(row => row.id!)
      const manifestHash = [...snapshot.events].reverse().find(event => event.type === 'context.assembled')?.payload.manifestHash
      if (!manifestHash) throw new SfProjectCopyError("/source_9f085c1e1756cbe4573c1743", '影响 patch 缺少 Context Manifest 证据。')
      const receipt = await Dexie.waitFor(createVerificationReceiptV1({
        version: 1,
        runId: snapshot.run.id,
        generation: snapshot.projection.generation,
        contractHash: snapshot.projection.contractHash,
        contextManifestHashes: [manifestHash],
        candidateHashes: [durable.candidateHash],
        adoptionEventIds,
        postStateHash,
        verifierSetVersion: IMPACT_PATCH_VERIFIER_SET_V1,
        criteria: [
          { id: 'impact-patch.candidate', status: 'passed', evidenceRefs: [`candidate:${durable.candidateHash}`] },
          { id: 'impact-patch.adoption', status: 'passed', evidenceRefs: adoptionEventIds.map(id => `event:${id}`) },
          { id: 'impact-patch.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
        ],
        acceptedAt: Date.now(),
      }))
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
      if (input.assertCommitAuthority) await Dexie.waitFor(input.assertCommitAuthority())
      return { snapshot, receiptHash: receipt.receiptHash, adoption }
    },
  ))
}
