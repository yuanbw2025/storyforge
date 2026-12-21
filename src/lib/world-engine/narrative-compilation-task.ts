import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyText, ProjectCopyDiagnosticError, projectCopyErrorMessage, readPreparedProjectCopy, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import { getLang } from '../../i18n'
import { prepareProjectCopyLocale } from '../../i18n/project-copy'
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../db/schema'
import type { WorkspaceScope, AgentRunEventTypeV1, AgentRunEventPayloadByTypeV1 } from '../types'
import type { NarrativeCompilationResultV1, NarrativeIncrementalBaseV1 } from './narrative-incremental'
import { agentRunScopeTransactionTablesV1, appendAgentRunEventV1, appendAgentRunEventWithSettlementInTransactionV1,
  createAgentRunV1, readAgentRunV1, readVerifiedAgentRunInTransactionV1, withAgentRunMutationLockV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { createAgentRunCheckpointInTransactionV1, readLatestVerifiedAgentRunCheckpointV1,
  beginAgentRunRecoveryV1, completeAgentRunRecoveryV1 } from '../agent/run/checkpoint'
import { parseAgentRunEventV1 } from '../agent/run/event-schema'
import { captureWorldReleaseInputInTransactionV4, captureWorldReleaseInputV4, narrativeReleaseCaptureTablesV4,
  type WorldReleaseInputV4 } from './narrative-release-capture'
import type { NarrativeDomainCompilerV4 } from '../types/narrative-release'
import { compileNarrativeReleaseInWorkerV1, type NarrativeCompileProgressV1 } from './narrative-release-worker'
import { canonicalNarrativeJsonV1, hashNarrativeValueV1 } from './narrative-json'
import { readOwnedRows } from '../workspace/scope'
import { sealPreparedNarrativeWorldRevisionV4, WorldReleaseConflictError, type NarrativeWorldRevisionAuthorityV4 } from './releases'

export const NARRATIVE_COMPILATION_STEP_V1 = 'world.narrative.compile-v4'
const STEP = NARRATIVE_COMPILATION_STEP_V1, MAX_ATTEMPTS = 3
const active = new Map<number, AbortController>()
export interface NarrativeCompilationCheckpointV1 {
  version: 1
  kind: 'narrative-compilation-v1'
  portable: false
  scope: WorkspaceScope
  selectedTables: string[]
  includeWorkSources: boolean
  input: WorldReleaseInputV4
  inputHash: string
  baseline?: NarrativeIncrementalBaseV1
  baseRevisionId?: number
  result?: Omit<NarrativeCompilationResultV1, 'manifestJson'>
  receipt?: { schema: 'storyforge.narrative-compilation-receipt'; version: 1; inputHash: string; contentHash: string; indexHash: string; compilerVersion: string; modelCalls: 0; impactPlanHash?: string; operationKey?: string }
  receiptHash?: string
}
type NarrativeCompilationTask = { snapshot: AgentRunSnapshotV1; checkpoint: NarrativeCompilationCheckpointV1 }
export interface NarrativeCompilationAuthorityV1 {
  tables: readonly Table[]
  before(transaction: Transaction): Promise<void>
  record(task: NarrativeCompilationTask, transaction: Transaction): Promise<void>
}
type CompilationSelection = { scope: WorkspaceScope; selectedTables?: string[]; includeWorkSources?: boolean;
  baseRevisionId?: number; baseRevisionHash?: string; compilerVersion?: NarrativeDomainCompilerV4 }
type TaskExpectation = { lastSequence: number; inputHash: string }

async function bindingHash(state: NarrativeCompilationCheckpointV1) {
  return state.baseline ? hashNarrativeValueV1({ inputHash: state.inputHash, baseline: state.baseline,
    ...(state.baseRevisionId !== undefined && { baseRevisionId: state.baseRevisionId }) }) : state.inputHash
}
function append<T extends AgentRunEventTypeV1>(scope: WorkspaceScope, run: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T]) {
  return appendAgentRunEventV1({ scope, runId: run.run.id, expectedLastSequence: run.projection.lastSequence, type, payload })
}
function appendInTransaction<T extends AgentRunEventTypeV1>(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1,
  type: T, payload: AgentRunEventPayloadByTypeV1[T]) {
  const event = parseAgentRunEventV1({ version: 1, runId: snapshot.run.id, projectId: snapshot.run.projectId,
    worldGroupId: snapshot.run.worldGroupId ?? null, contractHash: snapshot.run.contractHash, generation: snapshot.run.generation,
    sequence: snapshot.projection.lastSequence + 1, createdAt: Date.now(), type, payload })
  return Dexie.Promise.resolve(appendAgentRunEventWithSettlementInTransactionV1({ snapshot, event, scope }))
}
async function assertSourceCurrent(state: NarrativeCompilationCheckpointV1): Promise<void> {
  const current = await captureWorldReleaseInputV4({ scope: state.scope, selectedTables: state.selectedTables,
    includeWorkSources: state.includeWorkSources, compilerVersion: state.input.compilerVersion })
  if (await hashNarrativeValueV1(current.input) !== state.inputHash) throw new SfProjectCopyError("/source_48ad5c5b972bd4047775ba1e", '[narrative-compile-task:stale] 来源、权限或审核已变化，请重新捕获')
}

/** Captures one author-selected input without compiling or publishing it. The
 * zero-model run owns only a deterministic result/checkpoint, no Canon writes.
 * A later seal action must separately pass the source CAS in releases.ts. */
export async function captureNarrativeCompilationSelectionV1(input: CompilationSelection) {
  const request = { scope: { ...input.scope }, selectedTables: input.selectedTables && [...input.selectedTables],
    includeWorkSources: input.includeWorkSources, compilerVersion: input.compilerVersion }
  const locale = getLang()
  await prepareProjectCopyLocale(locale)
  const captured = await captureWorldReleaseInputV4(request)
  const state: NarrativeCompilationCheckpointV1 = { version: 1, kind: 'narrative-compilation-v1', portable: false,
    scope: request.scope, selectedTables: captured.input.selectedTables, includeWorkSources: request.includeWorkSources === true,
    input: captured.input, inputHash: await hashNarrativeValueV1(captured.input) }
  if (input.baseRevisionId !== undefined) {
    const revision = await db.worldRevisions.get(input.baseRevisionId)
    if (!revision || revision.projectId !== request.scope.projectId || revision.worldId !== request.scope.worldId) throw new SfProjectCopyError("/source_4cf4c7ed47624d17d0a912da", '[narrative-compile-task] 比较基准不属于当前世界')
    if (input.baseRevisionHash !== undefined && revision.contentHash !== input.baseRevisionHash) throw new WorldReleaseConflictError(new ProjectCopyText('/source_b125f038c5528361f2a82a6e', '比较基准已变化'))
    if (JSON.parse(revision.manifestJson).version !== 4) throw new SfProjectCopyError("/source_12314dfe5c43f023251ce2ad", '[narrative-compile-task] 增量比较只接受已冻结的叙事 v4 修订')
    state.baseline = { version: 1, manifestJson: revision.manifestJson, contentHash: revision.contentHash }
    if (input.baseRevisionHash !== undefined) state.baseRevisionId = input.baseRevisionId
  }
  return { checkpoint: state, inputJson: captured.inputJson }
}

export async function createNarrativeCompilationTaskV1(input: CompilationSelection & { expectedInputHash?: string },
  authority?: NarrativeCompilationAuthorityV1): Promise<NarrativeCompilationTask> {
  const locale = getLang()
  const { checkpoint: state, inputJson } = await captureNarrativeCompilationSelectionV1(input)
  const scope = state.scope
  if (input.expectedInputHash !== undefined && input.expectedInputHash !== state.inputHash) throw new WorldReleaseConflictError(new ProjectCopyText('/source_e93af2c0ee9920e0aaebbe0b', '原生编译来源已变化'))
  const snapshot = await createAgentRunV1({ scope, contract: {
    version: 1, objective: readPreparedProjectCopy(locale).text('/source_a82c00de2a35bba224629f3c'), workflowKind: 'plan-execute',
    scope: { projectId: scope.projectId, worldGroupId: null }, runtimeBindingHash: await bindingHash(state),
    permissions: { contextSourceKeys: [], writeTargets: [] },
    budget: { maxModelCalls: 0, maxToolCalls: MAX_ATTEMPTS, maxInputTokens: 0, maxOutputTokens: 0, maxAttemptsPerStep: MAX_ATTEMPTS, maxProtocolErrors: 0 },
    acceptance: [{ id: 'narrative.compiled-result', kind: 'output-present', required: true }],
    verificationPlan: [{ id: 'narrative.compilation', kind: 'terminal', verifier: state.input.compilerVersion, criterionIds: ['narrative.compiled-result'] }],
    failurePolicy: { onProtocolError: 'fail', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author' },
  }, initialize: {
    tables: [db.agentRunCheckpoints, ...(authority ? [...narrativeReleaseCaptureTablesV4(), db.worldRevisions, ...authority.tables] : [])],
    async record(initial, transaction) {
      if (authority) {
        await authority.before(transaction)
        const current = await Dexie.Promise.resolve(captureWorldReleaseInputInTransactionV4({ scope, selectedTables: state.selectedTables,
          includeWorkSources: state.includeWorkSources, compilerVersion: state.input.compilerVersion }))
        if (canonicalNarrativeJsonV1(current) !== inputJson) throw new WorldReleaseConflictError(new ProjectCopyText('/source_b5bf8d7209dae51ebb31c2cc', '原生编译来源在捕获过程中已变化'))
        if (state.baseRevisionId !== undefined) {
          const base = await db.worldRevisions.get(state.baseRevisionId)
          if (base?.projectId !== scope.projectId || base.worldId !== scope.worldId || base.contentHash !== state.baseline?.contentHash
            || base.manifestJson !== state.baseline?.manifestJson) throw new WorldReleaseConflictError(new ProjectCopyText('/source_b125f038c5528361f2a82a6e', '比较基准已变化'))
        }
      }
      let run = await appendInTransaction(scope, initial, 'step.scheduled', { stepId: STEP })
      run = (await Dexie.Promise.resolve(createAgentRunCheckpointInTransactionV1({ snapshot: run, resumePayload: state }))).snapshot
      run = await appendInTransaction(scope, run, 'run.paused', { reason: 'narrative-input-captured', recoverable: true })
      if (authority) await authority.record({ snapshot: run, checkpoint: state }, transaction)
      return run
    },
  } })
  return { snapshot, checkpoint: state }
}

export async function readNarrativeCompilationTaskV1(scope: WorkspaceScope, runId: number) {
  const saved = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  const state = saved?.resumePayload as NarrativeCompilationCheckpointV1 | undefined
  if (!saved || !state || state.version !== 1 || state.kind !== 'narrative-compilation-v1' || state.portable !== false
    || saved.snapshot.contract.runtimeBindingHash !== await bindingHash(state) || await hashNarrativeValueV1(state.input) !== state.inputHash) throw new SfProjectCopyError("/source_62f720c3c7cdf4bec61bdd57", '[narrative-compile-task] 检查点或输入绑定无效')
  const historicalOnly = canonicalNarrativeJsonV1(scope) !== canonicalNarrativeJsonV1(state.scope)
    || saved.snapshot.events.some(event => event.type === 'run.cancelled' && event.payload.reason === 'project-import-nonportable-checkpoint')
  if (state.result && (!state.receipt || !state.receiptHash || await hashNarrativeValueV1(state.receipt) !== state.receiptHash
    || state.receipt.inputHash !== state.inputHash || state.receipt.contentHash !== state.result.contentHash
    || state.receipt.indexHash !== state.result.index.indexHash)) throw new SfProjectCopyError("/source_3314de74494018c6c0bfc45a", '[narrative-compile-task] 编译结果回执无效')
  if (state.result?.update) {
    const update = state.result.update, { planHash, ...plan } = update.impact
    if (!state.baseline || state.receipt?.impactPlanHash !== planHash || state.receipt.operationKey !== update.impact.operationKey
      || await hashNarrativeValueV1(plan) !== planHash || update.baseContentHash !== state.baseline.contentHash
      || update.impact.nextRevisionVector.semanticRootHash !== state.result.manifest.semanticRootHash) throw new SfProjectCopyError("/source_4343a8148806ccfa3c93831e", '[narrative-compile-task] 版本向量或修改影响回执无效')
  } else if (state.baseline && state.result) throw new SfProjectCopyError("/source_d4506dab0ddb05596d2d2582", '[narrative-compile-task] 增量任务缺少修改影响回执')
  let staleReasonCopy: string | ProjectCopyFragment | null = historicalOnly
    ? new ProjectCopyText('/source_49f691e9451d6abcf437bd4f', '导入历史副本只可查看，不能恢复原工作区编译') : null
  if (!staleReasonCopy) try { await assertSourceCurrent(state) } catch (error) {
    staleReasonCopy = projectCopyErrorMessage(error) ?? (error instanceof Error ? error.message : new ProjectCopyText('/source_2afe57ef9374c47d13639b52', '来源已失效'))
  }
  const staleReason = staleReasonCopy === null ? null : String(staleReasonCopy)
  return { snapshot: saved.snapshot, checkpoint: state, historicalOnly, staleReason, staleReasonCopy }
}

export async function listNarrativeCompilationTasksV1(scope: WorkspaceScope) {
  return (await readOwnedRows<{ id?: number; contractJson: string; status: string; updatedAt: number }>(scope, 'agentRuns', { owner: 'work' }))
    .filter(row => {
      if (row.id == null) return false
      try {
        const contract = JSON.parse(row.contractJson)
        return contract.workflowKind === 'plan-execute'
          && Array.isArray(contract.acceptance) && contract.acceptance.some((item: { id?: unknown }) => item?.id === 'narrative.compiled-result')
          && Array.isArray(contract.verificationPlan) && contract.verificationPlan.some((item: { id?: unknown }) => item?.id === 'narrative.compilation')
      } catch { return false }
    })
    .sort((a, b) => b.updatedAt - a.updatedAt || b.id! - a.id!)
    .map(row => ({ id: row.id!, status: row.status }))
}

/** Requires a separate author action; neither create nor continue calls this. */
export async function sealNarrativeCompilationTaskV1(input: { scope: WorkspaceScope; runId: number; label: string; parentRevisionId?: number | null;
  expectedReceiptHash?: string; expectedLastSequence?: number }, authority?: NarrativeWorldRevisionAuthorityV4) {
  const request = { ...input, scope: { ...input.scope } }
  const loaded = await readNarrativeCompilationTaskV1(request.scope, request.runId)
  if (loaded.historicalOnly || loaded.staleReason) {
    if (authority) throw new WorldReleaseConflictError(loaded.staleReason ?? getProjectCopy().text('/source_982517c18b44a12446ddb5dd'))
    throw new ProjectCopyDiagnosticError(loaded.staleReasonCopy ?? loaded.staleReason ?? new ProjectCopyText('/source_982517c18b44a12446ddb5dd', '历史副本不可封存'))
  }
  if ((request.expectedLastSequence !== undefined && loaded.snapshot.projection.lastSequence !== request.expectedLastSequence)
    || (request.expectedReceiptHash !== undefined && loaded.checkpoint.receiptHash !== request.expectedReceiptHash)) {
    throw new WorldReleaseConflictError(new ProjectCopyText('/source_9f392814c65f3d4033fdcf3b', '原生编译任务或完成回执已变化'))
  }
  if (loaded.snapshot.projection.state !== 'completed' || !loaded.checkpoint.result) throw new SfProjectCopyError("/source_e849a266a2677aad0d5e0081", '[narrative-compile-task] 编译尚未完成')
  if (loaded.checkpoint.baseline) {
    const base = request.parentRevisionId == null ? null : await db.worldRevisions.get(request.parentRevisionId)
    if (!base || (loaded.checkpoint.baseRevisionId !== undefined && base.id !== loaded.checkpoint.baseRevisionId)
      || base.contentHash !== loaded.checkpoint.baseline.contentHash || base.manifestJson !== loaded.checkpoint.baseline.manifestJson
      || base.projectId !== request.scope.projectId || base.worldId !== request.scope.worldId) throw new SfProjectCopyError("/source_e95b4d1b0baaaf3a8f275e50", '[narrative-compile-task] 冻结父版本与修改影响基准不一致')
    const { planNarrativeReleaseUpdateV1 } = await import('./narrative-incremental')
    const { verifyWorldReleaseContentV4 } = await import('./narrative-release-v4')
    const baseline = await verifyWorldReleaseContentV4({ manifest: base.manifestJson, expectedContentHash: base.contentHash })
    const next = loaded.checkpoint.result.manifest
    const expected = await planNarrativeReleaseUpdateV1(baseline.manifest, next, next.semanticRootHash)
    if (canonicalNarrativeJsonV1(expected) !== canonicalNarrativeJsonV1(loaded.checkpoint.result.update?.impact)) throw new SfProjectCopyError("/source_ae5ea77fd3d105121eb23902", '[narrative-compile-task:stale] 依赖图已变化，请重新规划')
  }
  return sealPreparedNarrativeWorldRevisionV4({ scope: request.scope, label: request.label, parentRevisionId: request.parentRevisionId,
    includeWorkSources: loaded.checkpoint.includeWorkSources, capturedInput: loaded.checkpoint.input, result: loaded.checkpoint.result }, authority)
}

async function finish(run: AgentRunSnapshotV1, state: NarrativeCompilationCheckpointV1, result: NarrativeCompilationResultV1,
  authority?: NarrativeCompilationAuthorityV1) {
  const { manifestJson: _manifestJson, ...storedResult } = result
  const receipt: NonNullable<NarrativeCompilationCheckpointV1['receipt']> = { schema: 'storyforge.narrative-compilation-receipt', version: 1,
    inputHash: state.inputHash, contentHash: result.contentHash, indexHash: result.index.indexHash, compilerVersion: result.manifest.compilerVersion, modelCalls: 0,
    ...(result.update ? { impactPlanHash: result.update.impact.planHash, operationKey: result.update.impact.operationKey } : {}) }
  const receiptHash = await hashNarrativeValueV1(receipt)
  const completed = { ...state, result: storedResult, receipt, receiptHash }
  const tables = agentRunScopeTransactionTablesV1(run.run.id, db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints, ...(authority?.tables ?? []))
  return withAgentRunMutationLockV1(run.run.id, () => db.transaction('rw', tables, async transaction => {
    let current = await readVerifiedAgentRunInTransactionV1(state.scope, run.run.id)
    if (current.projection.lastSequence !== run.projection.lastSequence || current.projection.state !== 'running') throw new SfProjectCopyError("/source_c7eb88f2fe71ffdd6894145d", '[narrative-compile-task] 编译记录已被另一窗口推进或取消')
    if (authority) await authority.before(transaction)
    current = (await Dexie.Promise.resolve(createAgentRunCheckpointInTransactionV1({ snapshot: current, resumePayload: completed }))).snapshot
    const attempt = current.projection.steps[STEP].attempt
    current = await appendInTransaction(state.scope, current, 'tool.returned', { stepId: STEP, attempt, toolName: STEP, resultHash: result.contentHash })
    current = await appendInTransaction(state.scope, current, 'step.succeeded', { stepId: STEP, attempt, outputHash: result.contentHash })
    current = await appendInTransaction(state.scope, current, 'verification.started', { verifierSetVersion: state.input.compilerVersion })
    current = await appendInTransaction(state.scope, current, 'verification.accepted', { receiptHash })
    const completedTask = { snapshot: current, checkpoint: completed }
    if (authority) await authority.record(completedTask, transaction)
    return completedTask
  }))
}

type ContinueCompilation = { scope: WorkspaceScope; runId: number; signal?: AbortSignal;
  onProgress?: (phase: NarrativeCompileProgressV1) => void; expected?: TaskExpectation }

function assertTaskExpected(task: NarrativeCompilationTask, expected: TaskExpectation | undefined) {
  if (expected && (task.snapshot.projection.lastSequence !== expected.lastSequence || task.checkpoint.inputHash !== expected.inputHash)) {
    throw new WorldReleaseConflictError(new ProjectCopyText('/source_81b6fd42d8d28a8536ea8e4e', '原生编译任务或输入已变化'))
  }
}

/** Every retry is an explicit call and is bounded. Resuming a running record
 * after a reload never assumes that its old worker completed. Compilation is
 * pure; only its verified result is resumed, never a prior write transaction. */
export function continueNarrativeCompilationTaskV1(input: ContinueCompilation, authority?: NarrativeCompilationAuthorityV1) {
  const locks = globalThis.navigator?.locks
  if (!locks) return continueCompilation(input, authority)
  return locks.request(`storyforge:narrative-compilation:${input.runId}`, { ifAvailable: true }, lock => {
    if (!lock) throw new WorldReleaseConflictError(new ProjectCopyText('/source_e36bc73d920484aa81726797', '原生编译已在一个作者窗口运行'))
    return continueCompilation(input, authority)
  })
}

async function continueCompilation(input: ContinueCompilation, authority?: NarrativeCompilationAuthorityV1) {
  const scope = { ...input.scope }, runId = input.runId
  if (active.has(runId)) throw new SfProjectCopyError("/source_875ce6ea40a8c4ff937cec9d", '[narrative-compile-task] 当前窗口已在编译这个任务')
  input.signal?.throwIfAborted()
  const loaded = await readNarrativeCompilationTaskV1(scope, runId)
  assertTaskExpected(loaded, input.expected)
  if (loaded.historicalOnly || loaded.staleReason) throw new ProjectCopyDiagnosticError(loaded.staleReasonCopy ?? loaded.staleReason ?? new ProjectCopyText('/source_be9be37c25f657b9eb931a82', '历史副本不可恢复'))
  if (loaded.snapshot.projection.state === 'completed') return loaded
  if (['failed', 'cancelled'].includes(loaded.snapshot.projection.state)) throw new SfProjectCopyError("/source_afa13ddcd88760d83156a59b", '[narrative-compile-task] 终态任务不能再次派发')
  input.signal?.throwIfAborted()
  let run = loaded.snapshot
  if (run.projection.state === 'running') run = await append(scope, run, 'run.paused', { reason: 'narrative-worker-reload-recovery', recoverable: true })
  if (run.projection.state === 'paused' || run.projection.state === 'recovering') {
    const recovery = await beginAgentRunRecoveryV1({ scope, runId, expectedLastSequence: run.projection.lastSequence })
    run = await completeAgentRunRecoveryV1({ scope, runId, checkpointHash: recovery.checkpointHash, expectedLastSequence: recovery.snapshot.projection.lastSequence })
  }
  const previous = run.projection.steps[STEP]
  if (previous.attempt >= MAX_ATTEMPTS) {
    await append(scope, run, 'budget.exhausted', { resource: 'attempts' })
    throw new SfProjectCopyError("/source_f734d0ec6c99f234ff6d0eb4", '[narrative-compile-task] 已达到三次显式编译上限，请重新创建任务')
  }
  if (previous.status === 'running') run = await append(scope, run, 'step.failed', { stepId: STEP, attempt: previous.attempt, code: 'narrative-worker-interrupted', retryable: true })
  const attempt = previous.status === 'scheduled' ? 1 : previous.attempt + 1
  run = await append(scope, run, 'step.started', { stepId: STEP, attempt })
  run = await append(scope, run, 'tool.called', { stepId: STEP, attempt, toolName: STEP, callHash: loaded.checkpoint.inputHash })
  const controller = new AbortController(), onAbort = () => controller.abort()
  active.set(runId, controller)
  input.signal?.addEventListener('abort', onAbort, { once: true })
  if (input.signal?.aborted) controller.abort()
  try {
    const result = await compileNarrativeReleaseInWorkerV1(loaded.checkpoint.input, { baseline: loaded.checkpoint.baseline, signal: controller.signal, onProgress: input.onProgress })
    await assertSourceCurrent(loaded.checkpoint)
    if (controller.signal.aborted) throw new ProjectCopyAbortError(new ProjectCopyText('/source_2b8f6e18855d02a9a3c9844c', '编译已停止'))
    return await finish(run, loaded.checkpoint, result, authority)
  } catch (error) {
    const current = await readAgentRunV1(scope, runId)
    if (current.projection.state === 'running' && current.projection.lastSequence === run.projection.lastSequence) {
      await append(scope, current, 'run.paused', { reason: error instanceof Error ? error.message.slice(0, 500) : 'narrative-worker-failed', recoverable: true })
    }
    throw error
  } finally { input.signal?.removeEventListener('abort', onAbort); active.delete(runId) }
}

export async function cancelNarrativeCompilationTaskV1(scope: WorkspaceScope, runId: number,
  expected?: TaskExpectation, authority?: NarrativeCompilationAuthorityV1) {
  const loaded = await readNarrativeCompilationTaskV1(scope, runId)
  assertTaskExpected(loaded, expected)
  if (loaded.historicalOnly) throw new SfProjectCopyError("/source_84e42a72209912c1f4c55b38", '[narrative-compile-task] 历史副本不可操作')
  if (['completed', 'failed', 'cancelled'].includes(loaded.snapshot.projection.state)) return loaded.snapshot
  const cancelled = await appendAgentRunEventV1({ scope, runId, expectedLastSequence: loaded.snapshot.projection.lastSequence,
    type: 'run.cancelled', payload: { reason: getProjectCopy().text('/source_e290572b975b1d0ae8517510') },
    ...(authority && { assertCommitAuthority: transaction => authority.before(transaction!), commitRecord: {
      tables: authority.tables,
      write: (transaction, snapshot) => authority.record({ snapshot, checkpoint: loaded.checkpoint }, transaction),
    } }),
  })
  active.get(runId)?.abort()
  return cancelled
}
