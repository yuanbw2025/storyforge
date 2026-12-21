import { ProjectCopyError as SfProjectCopyError2, ProjectCopyDiagnosticError, ProjectCopyText } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import Dexie from 'dexie'
import { db } from '../../db/schema'
import { adoptionTransactionTablesV1 } from '../../registry/adopt'
import type { WorkspaceScope } from '../../types'
import { assembleContext } from '../../registry/assemble-context'
import type { ImpactHandoffV2 } from '../../consistency/impact-handoff'
import type { ImpactRemediationPlanV1 } from '../../consistency/impact-remediation-plan'
import { hashChapterText } from '../../ai/chapter-memory/text-normalization'
import { assertRecordInScope, getTableSpec } from '../../workspace/scope'
import {
  resolveCurrentImpactHandoffTargetV2,
  validateCurrentImpactHandoffV2,
  type CurrentImpactHandoffTargetV2,
} from './impact-handoff-durable'
import { readFrozenImpactAuthorReviewsV1 } from './impact-review-durable'
import {
  appendAgentRunEventV1,
  appendAgentRunEventWithSettlementInTransactionV1,
  withAgentRunMutationLockV1,
  agentRunScopeTransactionTablesV1,
  readVerifiedAgentRunInTransactionV1,
  createAgentRunV1,
  readAgentRunChildV1,
  readAgentRunV1,
  staleAgentRunVerificationV1,
  type AgentRunSnapshotV1,
} from './event-store'
import {
  beginAgentRunRecoveryV1,
  completeAgentRunRecoveryV1,
  createAgentRunCheckpointV1,
  readLatestVerifiedAgentRunCheckpointV1,
} from './checkpoint'
import { createContextManifestFromAssemblyV1 } from './context-manifest'
import { createVerificationReceiptV1 } from './verification-receipt'
import { parseAgentRunEventV1 } from './event-schema'
import { hashCanonicalValue } from './hash'

export const IMPACT_MANUAL_CORRECTION_STEP_ID_V1 = 'impact-remediation:manual-correction' as const
export const IMPACT_MANUAL_CORRECTION_VERIFIER_SET_V1 = 'impact-manual-correction-terminal-v1' as const

export interface ImpactManualCorrectionBaselineV1 {
  version: 1
  kind: 'impact-manual-correction-baseline'
  portable: false
  projectId: number
  handoff: ImpactHandoffV2
  plan: ImpactRemediationPlanV1
  target: CurrentImpactHandoffTargetV2
  targetPreStateHash: string
  contextManifestHash: string
  /** Exact saved target selected by the first completion request. */
  completionPostStateHash?: string
}

export interface ImpactManualCorrectionStateV1 {
  snapshot: AgentRunSnapshotV1
  baseline: ImpactManualCorrectionBaselineV1
  reused: boolean
}

export interface ImpactManualCorrectionCompletionV1 {
  snapshot: AgentRunSnapshotV1
  receiptHash: string
  targetPreStateHash: string
  targetPostStateHash: string
  reused: boolean
}

export interface CompletedImpactManualCorrectionV1 extends ImpactManualCorrectionCompletionV1 {
  baseline: ImpactManualCorrectionBaselineV1
}

export class ImpactManualCorrectionConflictError extends ProjectCopyDiagnosticError {}

type CorrectionAuthority = { expectedTargetHash: string; assertCommitAuthority: () => Promise<void> }

async function childRelation(handoff: ImpactHandoffV2): Promise<string> {
  return `impact-correction:${await hashCanonicalValue({
    version: 1,
    itemId: handoff.itemId,
    planHash: handoff.planHash,
    targetTable: handoff.table,
    targetRecordId: handoff.recordId,
  })}`
}

function contract(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  handoff: ImpactHandoffV2
  reviewRunId: number
  reviewReceiptHash: string
  relation: string
  runtimeBindingHash: string
}) {
  return {
    version: 1 as const,
    objective: `证明人工修正 ${input.handoff.itemId}`,
    workflowKind: 'long-running-resumable' as const,
    lineage: {
      parent: {
        runId: input.reviewRunId,
        receiptHash: input.reviewReceiptHash,
        relation: input.relation,
        artifactHash: input.handoff.planHash,
      },
    },
    scope: {
      projectId: input.scope.projectId,
      worldGroupId: input.worldGroupId,
      chapterIds: [input.handoff.sourceChapterId],
      ...(input.handoff.sourceOutlineNodeId == null
        ? {}
        : { outlineNodeIds: [input.handoff.sourceOutlineNodeId] }),
    },
    permissions: {
      contextSourceKeys: ['chapterContent'],
      writeTargets: [],
    },
    runtimeBindingHash: input.runtimeBindingHash,
    budget: {
      // RunContract V1 currently requires a positive model ceiling even for a
      // zero-model durable workflow. No model event is emitted by this unit.
      maxModelCalls: 1,
      maxToolCalls: 0,
      maxInputTokens: 1,
      maxOutputTokens: 1,
      maxAttemptsPerStep: 1,
      maxProtocolErrors: 0,
    },
    acceptance: [
      { id: 'impact-correction.target-changed', kind: 'deterministic-check' as const, required: true },
      { id: 'impact-correction.post-state', kind: 'post-state-matches' as const, required: true },
      { id: 'impact-correction.lineage', kind: 'deterministic-check' as const, required: true },
    ],
    verificationPlan: [{
      id: 'impact-correction.terminal',
      kind: 'terminal' as const,
      verifier: IMPACT_MANUAL_CORRECTION_VERIFIER_SET_V1,
      criterionIds: [
        'impact-correction.target-changed',
        'impact-correction.post-state',
        'impact-correction.lineage',
      ],
    }],
    failurePolicy: {
      onProtocolError: 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

function targetStateBody(record: Record<string, unknown>): Record<string, unknown> {
  // updatedAt alone is not a business correction. Keep identity, ownership and
  // every other persisted field in the hash so changing the wrong row cannot
  // satisfy the verifier.
  const { updatedAt: _updatedAt, ...body } = record
  return body
}

export async function readImpactManualCorrectionTargetV1(input: {
  scope: WorkspaceScope
  target: CurrentImpactHandoffTargetV2
}): Promise<{ hash: string; record: Record<string, unknown> }> {
  const spec = getTableSpec(input.target.table)
  const record = await spec.table.get(input.target.recordId) as Record<string, unknown> | undefined
  if (!record || !await assertRecordInScope(input.scope, input.target.table, record)) {
    throw new SfProjectCopyError("/source_3e2b121bfc16dc8a03eb13a6", '人工修正目标不存在或不属于当前 World/Work。')
  }
  const body = targetStateBody(record)
  const hash = await Dexie.waitFor(hashCanonicalValue({
    version: 1,
    table: input.target.table,
    recordId: input.target.recordId,
    state: body,
  }))
  return { hash, record: body }
}

export async function hashImpactManualCorrectionTargetV1(input: Parameters<typeof readImpactManualCorrectionTargetV1>[0]): Promise<string> {
  return (await Dexie.Promise.resolve(readImpactManualCorrectionTargetV1(input))).hash
}

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

function parseBaseline(value: unknown): ImpactManualCorrectionBaselineV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_bfcccb587a22aa8e441a8b96", '人工修正检查点基线无效。')
  const row = value as Record<string, any>
  if (
    row.version !== 1
    || row.kind !== 'impact-manual-correction-baseline'
    || row.portable !== false
    || !Number.isInteger(row.projectId)
    || !row.handoff
    || !row.plan
    || !row.target
    || !isHash(row.targetPreStateHash)
    || !isHash(row.contextManifestHash)
    || (row.completionPostStateHash !== undefined
      && (!isHash(row.completionPostStateHash) || row.completionPostStateHash === row.targetPreStateHash))
  ) throw new SfProjectCopyError("/source_d94e7a553e7bd22a24b7797d", '人工修正检查点基线不完整。')
  if (
    row.plan.planHash !== row.handoff.planHash
    || row.plan.graphHash !== row.handoff.graphHash
    || row.plan.source?.sourceTextHash !== row.handoff.sourceTextHash
    || row.target.table !== (row.handoff.action === 'review-source' ? 'chapters' : row.handoff.table)
    || !Number.isInteger(row.target.recordId)
    || !Number.isInteger(row.target.moduleRecordId)
  ) throw new SfProjectCopyError("/source_e633d0656d115bc8345030bb", '人工修正检查点基线证据不一致。')
  return row as ImpactManualCorrectionBaselineV1
}

async function assertFrozenLineage(input: {
  scope: WorkspaceScope
  baseline: ImpactManualCorrectionBaselineV1
  snapshot: AgentRunSnapshotV1
}): Promise<void> {
  const { baseline, scope, snapshot } = input
  if (baseline.projectId !== scope.projectId) {
    throw new SfProjectCopyError("/source_9b5fec8d2614564e016967ff", '人工修正检查点不便携；项目导入后必须重新建立当前交接。')
  }
  if (
    snapshot.contract.lineage?.parent.runId !== baseline.handoff.reviewRunId
    || snapshot.contract.lineage.parent.receiptHash !== baseline.handoff.reviewReceiptHash
    || snapshot.contract.lineage.parent.artifactHash !== baseline.plan.planHash
  ) throw new SfProjectCopyError("/source_3e9729eb4fd65040ca070ae6", '人工修正 Run 的父复核 lineage 已损坏。')

  const chapter = await db.chapters.get(baseline.handoff.sourceChapterId)
  if (!chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_8118b546fc1c0412e494563b", '人工修正来源章节不存在或越界。')
  }
  const correctsSourceChapter = baseline.target.table === 'chapters'
    && baseline.target.recordId === baseline.handoff.sourceChapterId
  if (!correctsSourceChapter && await Dexie.waitFor(hashChapterText(chapter.content ?? '')) !== baseline.handoff.sourceTextHash) {
    throw new SfProjectCopyError("/source_6900f107ec71f19f974a302f", '人工修正期间来源正文已变化，旧完成证明不能继续。')
  }

  const reviews = await readFrozenImpactAuthorReviewsV1({ scope, plan: baseline.plan })
  const latest = reviews.find(record => record.output.itemId === baseline.handoff.itemId)
  if (
    !latest
    || latest.output.decision !== 'needs-manual-action'
    || latest.runId !== baseline.handoff.reviewRunId
    || latest.receiptHash !== baseline.handoff.reviewReceiptHash
  ) throw new SfProjectCopyError("/source_edcb458a04712b8f8b33e299", '人工修正引用的 needs-manual-action 已被覆盖或损坏。')

  const target = await resolveCurrentImpactHandoffTargetV2({ scope, handoff: baseline.handoff })
  if (
    !target
    || target.table !== baseline.target.table
    || target.recordId !== baseline.target.recordId
    || target.moduleRecordId !== baseline.target.moduleRecordId
  ) throw new SfProjectCopyError("/source_a38405c16fb9ef16f0d00b2a", '人工修正目标已删除、越界或不再匹配原交接。')
}

async function readExisting(input: {
  scope: WorkspaceScope
  handoff: ImpactHandoffV2
  relation: string
  allowIncompleteStart?: boolean
}): Promise<ImpactManualCorrectionStateV1 | null> {
  const snapshot = await readAgentRunChildV1({
    scope: input.scope,
    parentRunId: input.handoff.reviewRunId,
    relation: input.relation,
  })
  if (!snapshot) return null
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, snapshot.run.id)
  if (!checkpoint) {
    if (input.allowIncompleteStart) return null
    throw new SfProjectCopyError("/source_e2a2b3772f8137c599a3f919", '人工修正 Run 缺少可信 pre-state 检查点。')
  }
  const baseline = parseBaseline(checkpoint.resumePayload)
  if (
    baseline.handoff.reviewRunId !== input.handoff.reviewRunId
    || baseline.handoff.reviewReceiptHash !== input.handoff.reviewReceiptHash
    || baseline.handoff.itemId !== input.handoff.itemId
    || baseline.handoff.planHash !== input.handoff.planHash
  ) throw new SfProjectCopyError("/source_46ab681f62a1869e5eef6c71", '人工修正 Run 与当前交接地址不一致。')
  await assertFrozenLineage({ scope: input.scope, baseline, snapshot })
  if (snapshot.projection.state === 'completed') {
    const expectedPostStateHash = snapshot.projection.steps[IMPACT_MANUAL_CORRECTION_STEP_ID_V1]?.outputHash
    const currentPostStateHash = await hashImpactManualCorrectionTargetV1({
      scope: input.scope,
      target: baseline.target,
    })
    if (!expectedPostStateHash || currentPostStateHash !== expectedPostStateHash) {
      await staleAgentRunVerificationV1({
        scope: input.scope,
        runId: snapshot.run.id,
        reason: 'impact-manual-correction-target-changed-after-verification',
      })
      throw new SfProjectCopyError("/source_6f9724d5dce5efbf13655559", '人工修正完成证明已过期；目标在终验后再次变化，请返回来源重新规划。')
    }
  }
  return { snapshot, baseline, reused: true }
}

/** Read the exact native checkpoint and current target without altering either. */
export async function readImpactManualCorrectionRunV1(input: { scope: WorkspaceScope; runId: number; chapterId: number }) {
  const { snapshot, baseline } = await readImpactManualCorrectionEvidenceV1(input)
  await assertFrozenLineage({ scope: input.scope, baseline, snapshot })
  const target = await readImpactManualCorrectionTargetV1({ scope: input.scope, target: baseline.target })
  return { snapshot, baseline, targetHash: target.hash, record: target.record }
}

export async function readImpactManualCorrectionEvidenceV1(input: { scope: WorkspaceScope; runId: number; chapterId: number }) {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId)
  if (!checkpoint) throw new SfProjectCopyError2("/source_e2a2b3772f8137c599a3f919", '人工修正 Run 缺少可信 pre-state 检查点。')
  const baseline = parseBaseline(checkpoint.resumePayload)
  if (baseline.projectId !== input.scope.projectId || baseline.handoff.sourceChapterId !== input.chapterId ||
    snapshot.contract.lineage?.parent.runId !== baseline.handoff.reviewRunId ||
    snapshot.contract.lineage.parent.receiptHash !== baseline.handoff.reviewReceiptHash ||
    snapshot.contract.lineage.parent.artifactHash !== baseline.plan.planHash ||
    snapshot.contract.lineage.parent.relation !== await childRelation(baseline.handoff)) throw new SfProjectCopyError('/source_97645709024c01db7d986612', '人工修正运行不属于指定章节或来源。')
  const accepted = snapshot.events.find(event => event.type === 'verification.accepted')
  return { snapshot, baseline, originalReceiptHash: accepted?.payload.receiptHash }
}

/** Freeze the exact target state after authenticating the current handoff. */
export async function beginImpactManualCorrectionV1(input: {
  scope: WorkspaceScope
  handoff: ImpactHandoffV2
  authority?: CorrectionAuthority
  onRunPrepared?: (runId: number) => Promise<void>
}): Promise<ImpactManualCorrectionStateV1> {
  const relation = await childRelation(input.handoff)
  const existing = await readExisting({ ...input, relation, allowIncompleteStart: true })
  if (existing) {
    if (input.authority) {
      const actual = await hashImpactManualCorrectionTargetV1({ scope: input.scope, target: existing.baseline.target })
      if (actual !== input.authority.expectedTargetHash || existing.baseline.targetPreStateHash !== actual) {
        throw new ImpactManualCorrectionConflictError(new ProjectCopyText('/source_f524bd6e2888808474b1651d', '原人工修正或目标已推进。'))
      }
      await input.authority.assertCommitAuthority()
    }
    await input.onRunPrepared?.(existing.snapshot.run.id)
    const step = existing.snapshot.projection.steps[IMPACT_MANUAL_CORRECTION_STEP_ID_V1]
    if (existing.snapshot.projection.state === 'running' && step?.status === 'running' && !existing.baseline.completionPostStateHash) {
      const snapshot = await appendAgentRunEventV1({ scope: input.scope, runId: existing.snapshot.run.id,
        expectedLastSequence: existing.snapshot.projection.lastSequence, type: 'run.paused',
        payload: { reason: 'awaiting-manual-correction-save', recoverable: true }, assertCommitAuthority: input.authority?.assertCommitAuthority })
      return { ...existing, snapshot }
    }
    return existing
  }

  const current = await validateCurrentImpactHandoffV2(input)
  if (!current) throw new SfProjectCopyError("/source_926efe2062f81892d1873f89", '人工修正只能从当前可信 handoff 开始。')
  const reviewRun = await readAgentRunV1(input.scope, current.review.runId)
  const targetPreStateHash = await hashImpactManualCorrectionTargetV1({
    scope: input.scope,
    target: current.target,
  })
  if (input.authority) {
    if (targetPreStateHash !== input.authority.expectedTargetHash) throw new ImpactManualCorrectionConflictError(new ProjectCopyText('/source_3f1ee2da755c035aded376f8', '人工修正目标已变化。'))
    await input.authority.assertCommitAuthority()
  }
  const runtimeBindingHash = await hashCanonicalValue({ schema: 'storyforge.impact-manual-correction-runtime', version: 2,
    stepId: IMPACT_MANUAL_CORRECTION_STEP_ID_V1, verifierSet: IMPACT_MANUAL_CORRECTION_VERIFIER_SET_V1, targetPreStateHash })
  const interrupted = await readAgentRunChildV1({ scope: input.scope, parentRunId: current.review.runId, relation })
  if (interrupted && (interrupted.contract.runtimeBindingHash !== runtimeBindingHash || interrupted.projection.state !== 'running')) {
    throw new ImpactManualCorrectionConflictError(new ProjectCopyText('/source_2f3fbdf21bcee45536742efb', '未完成交接的原目标状态已变化。'))
  }
  let snapshot = interrupted ?? await createAgentRunV1({
    scope: input.scope,
    worldGroupId: reviewRun.run.worldGroupId ?? null,
    contract: contract({
      scope: input.scope,
      worldGroupId: reviewRun.run.worldGroupId ?? null,
      handoff: input.handoff,
      reviewRunId: current.review.runId,
      reviewReceiptHash: current.review.receiptHash,
      relation,
      runtimeBindingHash,
    }),
  })
  await input.onRunPrepared?.(snapshot.run.id)
  if (!snapshot.projection.steps[IMPACT_MANUAL_CORRECTION_STEP_ID_V1]) snapshot = await appendAgentRunEventV1({
    scope: input.scope,
    runId: snapshot.run.id,
    type: 'step.scheduled',
    payload: { stepId: IMPACT_MANUAL_CORRECTION_STEP_ID_V1 },
    assertCommitAuthority: input.authority?.assertCommitAuthority,
    expectedLastSequence: snapshot.projection.lastSequence,
  })
  if (snapshot.projection.steps[IMPACT_MANUAL_CORRECTION_STEP_ID_V1]?.status === 'scheduled') snapshot = await appendAgentRunEventV1({
    scope: input.scope,
    runId: snapshot.run.id,
    type: 'step.started',
    payload: { stepId: IMPACT_MANUAL_CORRECTION_STEP_ID_V1, attempt: 1 },
    assertCommitAuthority: input.authority?.assertCommitAuthority,
    expectedLastSequence: snapshot.projection.lastSequence,
  })
  const assembled = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    worldGroupId: reviewRun.run.worldGroupId ?? null,
    chapterId: input.handoff.sourceChapterId,
    sourceKeys: ['chapterContent'],
    inputBudgetMaxTokens: 8_000,
  })
  const manifest = await createContextManifestFromAssemblyV1({
    runId: snapshot.run.id,
    stepId: IMPACT_MANUAL_CORRECTION_STEP_ID_V1,
    attempt: 1,
    projectId: input.scope.projectId,
    worldGroupId: reviewRun.run.worldGroupId ?? null,
    declaredSourceKeys: ['chapterContent'],
    assembled,
    readerVersion: 'impact-manual-correction-context-v1',
  })
  const originalContext = snapshot.events.find(event => event.type === 'context.assembled' && event.payload.stepId === IMPACT_MANUAL_CORRECTION_STEP_ID_V1)
  if (originalContext?.type === 'context.assembled' && originalContext.payload.manifestHash !== manifest.manifestHash) {
    throw new ImpactManualCorrectionConflictError(new ProjectCopyText('/source_f7eeafc82949d5c64e11cee6', '未完成交接的原登记上下文已变化。'))
  }
  if (!originalContext) snapshot = await appendAgentRunEventV1({
    scope: input.scope,
    runId: snapshot.run.id,
    type: 'context.assembled',
    payload: {
      stepId: IMPACT_MANUAL_CORRECTION_STEP_ID_V1,
      attempt: 1,
      manifestHash: manifest.manifestHash,
    },
    assertCommitAuthority: input.authority?.assertCommitAuthority,
    expectedLastSequence: snapshot.projection.lastSequence,
  })
  const baseline: ImpactManualCorrectionBaselineV1 = {
    version: 1,
    kind: 'impact-manual-correction-baseline',
    portable: false,
    projectId: input.scope.projectId,
    handoff: input.handoff,
    plan: current.plan,
    target: current.target,
    targetPreStateHash,
    contextManifestHash: manifest.manifestHash,
  }
  if (input.authority) {
    const latest = await validateCurrentImpactHandoffV2(input)
    if (!latest || await hashImpactManualCorrectionTargetV1({ scope: input.scope, target: latest.target }) !== targetPreStateHash) {
      throw new ImpactManualCorrectionConflictError(new ProjectCopyText('/source_91e4a031ca5ca3127f907781', '原人工修正交接或目标已变化。'))
    }
    await input.authority.assertCommitAuthority()
  }
  const saved = await createAgentRunCheckpointV1({
    scope: input.scope,
    runId: snapshot.run.id,
    resumePayload: baseline,
    expectedLastSequence: snapshot.projection.lastSequence,
  })
  snapshot = await appendAgentRunEventV1({
    scope: input.scope,
    runId: snapshot.run.id,
    type: 'run.paused',
    payload: { reason: 'awaiting-manual-correction-save', recoverable: true },
    assertCommitAuthority: input.authority?.assertCommitAuthority,
    expectedLastSequence: saved.snapshot.projection.lastSequence,
  })
  return { snapshot, baseline, reused: false }
}

/** Re-read the same governed row and sign completion only after real change. */
export async function completeImpactManualCorrectionV1(input: {
  scope: WorkspaceScope
  handoff: ImpactHandoffV2
  authority?: CorrectionAuthority & { expectedLastSequence: number }
}): Promise<ImpactManualCorrectionCompletionV1> {
  input = { ...input, scope: structuredClone(input.scope), handoff: structuredClone(input.handoff) }
  const relation = await childRelation(input.handoff)
  const existing = await readExisting({ ...input, relation })
  if (!existing) throw new SfProjectCopyError("/source_fbc16ddbb63963f71edcf54a", '人工修正尚未建立 pre-state，不能验证完成。')
  if (input.authority) {
    if (existing.snapshot.projection.lastSequence !== input.authority.expectedLastSequence) {
      throw new ImpactManualCorrectionConflictError(new ProjectCopyText('/source_089ab4db0d3bd43e8661e33a', '人工修正运行已推进。'))
    }
    await input.authority.assertCommitAuthority()
  }
  if (existing.snapshot.projection.state === 'completed' && existing.snapshot.projection.terminalReceiptHash) {
    const post = existing.snapshot.projection.steps[IMPACT_MANUAL_CORRECTION_STEP_ID_V1]?.outputHash
    if (!post) throw new SfProjectCopyError("/source_dfe3982a4fdcf81112cb55a4", '人工修正完成 Run 缺少 post-state hash。')
    if (input.authority && input.authority.expectedTargetHash !== post) throw new ImpactManualCorrectionConflictError(new ProjectCopyText('/source_ec64919d068f2ee27017ae0b', '原已确认目标已变化。'))
    return {
      snapshot: existing.snapshot,
      receiptHash: existing.snapshot.projection.terminalReceiptHash,
      targetPreStateHash: existing.baseline.targetPreStateHash,
      targetPostStateHash: post,
      reused: true,
    }
  }
  let snapshot = existing.snapshot
  if (!['paused', 'recovering', 'running', 'verifying'].includes(snapshot.projection.state)) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_ec49bae59677ed5df2f7dac0", `人工修正 Run 当前为 ${sfErrorP0}，不能签发完成证明。`, {p0: sfErrorP0}))(`${(snapshot.projection.state)}`)
  }
  const targetPostStateHash = await hashImpactManualCorrectionTargetV1({
    scope: input.scope,
    target: existing.baseline.target,
  })
  if (input.authority && input.authority.expectedTargetHash !== targetPostStateHash) {
    throw new ImpactManualCorrectionConflictError(new ProjectCopyText('/source_ec64919d068f2ee27017ae0b', '原已确认目标已变化。'))
  }
  if (targetPostStateHash === existing.baseline.targetPreStateHash) {
    throw new SfProjectCopyError("/source_fdbec11a39e0054581d2b77a", '目标正式状态没有变化；仅导航、打开或更新时间变化不能算修正完成。')
  }
  const step = snapshot.projection.steps[IMPACT_MANUAL_CORRECTION_STEP_ID_V1]
  // A pre-fix interrupted step already records its exact post-state. Otherwise
  // freeze the first completion request before advancing out of paused.
  const frozenPostStateHash = existing.baseline.completionPostStateHash
    ?? (step?.status === 'succeeded' ? step.outputHash : undefined)
  if (frozenPostStateHash && frozenPostStateHash !== targetPostStateHash) {
    throw new SfProjectCopyError("/source_ff6ecd0a892c3af1ef472266", '人工修正目标在完成确认后再次变化，不能用旧确认签发完成证明。')
  }
  if (!frozenPostStateHash) {
    if (snapshot.projection.state !== 'paused') {
      throw new SfProjectCopyError("/source_90e72de38b5f5bd1b7eb0cdd", '人工修正中断状态缺少冻结 post-state，不能推断原完成意图。')
    }
    const saved = await createAgentRunCheckpointV1({
      scope: input.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      resumePayload: { ...existing.baseline, completionPostStateHash: targetPostStateHash },
    })
    snapshot = saved.snapshot
  }

  if (snapshot.projection.state === 'paused' || snapshot.projection.state === 'recovering') {
    const recovery = await beginAgentRunRecoveryV1({
      scope: input.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = await completeAgentRunRecoveryV1({
      scope: input.scope,
      runId: snapshot.run.id,
      checkpointHash: recovery.checkpointHash,
      expectedLastSequence: recovery.snapshot.projection.lastSequence,
    })
  }
  const completedStep = snapshot.projection.steps[IMPACT_MANUAL_CORRECTION_STEP_ID_V1]
  if (completedStep?.status === 'succeeded') {
    if (completedStep.outputHash !== targetPostStateHash) {
      throw new SfProjectCopyError("/source_186248694df2725a4e6da558", '人工修正步骤的 post-state 与冻结完成意图不一致。')
    }
  } else {
    snapshot = await appendAgentRunEventV1({
      scope: input.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      type: 'step.succeeded',
      payload: {
        stepId: IMPACT_MANUAL_CORRECTION_STEP_ID_V1,
        attempt: 1,
        outputHash: targetPostStateHash,
      },
    })
  }
  if (snapshot.projection.state !== 'verifying') {
    snapshot = await appendAgentRunEventV1({
      scope: input.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      type: 'verification.started',
      payload: { verifierSetVersion: IMPACT_MANUAL_CORRECTION_VERIFIER_SET_V1 },
    })
  }
  await assertFrozenLineage({ scope: input.scope, baseline: existing.baseline, snapshot })
  if (await hashImpactManualCorrectionTargetV1({ scope: input.scope, target: existing.baseline.target })
    !== targetPostStateHash) {
    throw new SfProjectCopyError("/source_0484221c0d0cd483c84a6362", '人工修正目标在终验前再次变化，完成证明已停止。')
  }
  const receipt = await createVerificationReceiptV1({
    version: 1,
    runId: snapshot.run.id,
    generation: snapshot.projection.generation,
    contractHash: snapshot.projection.contractHash,
    contextManifestHashes: [existing.baseline.contextManifestHash],
    candidateHashes: [],
    adoptionEventIds: [],
    postStateHash: targetPostStateHash,
    verifierSetVersion: IMPACT_MANUAL_CORRECTION_VERIFIER_SET_V1,
    lineage: {
      runId: input.handoff.reviewRunId,
      receiptHash: input.handoff.reviewReceiptHash,
      relation: snapshot.contract.lineage!.parent.relation,
      artifactHash: input.handoff.planHash,
    },
    criteria: [
      {
        id: 'impact-correction.target-changed',
        status: 'passed',
        evidenceRefs: [
          `target:${existing.baseline.target.table}#${existing.baseline.target.recordId}`,
          `pre-state:${existing.baseline.targetPreStateHash}`,
          `post-state:${targetPostStateHash}`,
        ],
      },
      {
        id: 'impact-correction.post-state',
        status: 'passed',
        evidenceRefs: [`post-state:${targetPostStateHash}`],
      },
      {
        id: 'impact-correction.lineage',
        status: 'passed',
        evidenceRefs: [
          `review-run:${input.handoff.reviewRunId}`,
          `review-receipt:${input.handoff.reviewReceiptHash}`,
          `plan:${input.handoff.planHash}`,
        ],
      },
    ],
    acceptedAt: Date.now(),
  })
  const terminalSequence = snapshot.projection.lastSequence
  snapshot = await withAgentRunMutationLockV1(snapshot.run.id, () => db.transaction(
    'rw',
    agentRunScopeTransactionTablesV1(snapshot.run.id,
      db.agentRuns, db.agentRunEvents, db.chapters, db.outlineNodes,
      ...adoptionTransactionTablesV1(existing.baseline.target.table, {}),
    ),
    async () => {
      const current = await readVerifiedAgentRunInTransactionV1(input.scope, snapshot.run.id)
      if (current.projection.lastSequence !== terminalSequence || current.projection.state !== 'verifying') {
        throw new SfProjectCopyError("/source_65f695eb227494121d947955", '人工修正终验状态已推进，请重新读取原完成确认。')
      }
      // Re-read after receipt hashing, under the same native write fence as the
      // accepted event. No author write can slip between this check and signing.
      await assertFrozenLineage({ scope: input.scope, baseline: existing.baseline, snapshot: current })
      if (await hashImpactManualCorrectionTargetV1({ scope: input.scope, target: existing.baseline.target })
        !== targetPostStateHash) {
        throw new SfProjectCopyError("/source_0484221c0d0cd483c84a6362", '人工修正目标在终验前再次变化，完成证明已停止。')
      }
      if (input.authority) await Dexie.Promise.resolve(input.authority.assertCommitAuthority())
      const accepted = await Dexie.Promise.resolve(appendAgentRunEventWithSettlementInTransactionV1({
        scope: input.scope, snapshot: current,
        event: parseAgentRunEventV1({
          version: 1, runId: current.run.id, sequence: current.projection.lastSequence + 1,
          generation: current.projection.generation, projectId: current.run.projectId,
          worldGroupId: current.run.worldGroupId ?? null, contractHash: current.projection.contractHash,
          type: 'verification.accepted', payload: { receiptHash: receipt.receiptHash }, createdAt: Date.now(),
        }),
      }))
      if (input.authority) await Dexie.Promise.resolve(input.authority.assertCommitAuthority())
      return accepted
    },
  ))
  return {
    snapshot,
    receiptHash: receipt.receiptHash,
    targetPreStateHash: existing.baseline.targetPreStateHash,
    targetPostStateHash,
    reused: false,
  }
}

/** Recover a fresh completed proof without requiring the old plan to remain current. */
export async function readCompletedImpactManualCorrectionV1(input: {
  scope: WorkspaceScope
  handoff: ImpactHandoffV2
}): Promise<CompletedImpactManualCorrectionV1> {
  const relation = await childRelation(input.handoff)
  const existing = await readExisting({ ...input, relation })
  if (
    !existing
    || existing.snapshot.projection.state !== 'completed'
    || !existing.snapshot.projection.terminalReceiptHash
  ) throw new SfProjectCopyError("/source_c6b064e3969dd604f2733293", '人工修正尚无 fresh 完成证明，不能重新规划。')
  const targetPostStateHash = existing.snapshot.projection.steps[IMPACT_MANUAL_CORRECTION_STEP_ID_V1]?.outputHash
  if (!targetPostStateHash) throw new SfProjectCopyError("/source_106fd98af6811afab72b274f", '人工修正完成证明缺少目标 post-state。')
  return {
    snapshot: existing.snapshot,
    receiptHash: existing.snapshot.projection.terminalReceiptHash,
    targetPreStateHash: existing.baseline.targetPreStateHash,
    targetPostStateHash,
    reused: true,
    baseline: existing.baseline,
  }
}
