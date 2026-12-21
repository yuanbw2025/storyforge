import { ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import type { WorldRevision } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { cancelNarrativeCompilationTaskV1, captureNarrativeCompilationSelectionV1, continueNarrativeCompilationTaskV1,
  createNarrativeCompilationTaskV1, listNarrativeCompilationTasksV1, NARRATIVE_COMPILATION_STEP_V1,
  readNarrativeCompilationTaskV1, sealNarrativeCompilationTaskV1, type NarrativeCompilationAuthorityV1 } from '../world-engine/narrative-compilation-task'
import { canonicalNarrativeJsonV1, hashNarrativeValueV1 } from '../world-engine/narrative-json'
import { listWorldRevisions, WORLD_RELEASE_SECTIONS, worldReleaseSectionTables, WorldReleaseConflictError } from '../world-engine/releases'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError,
  mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import type { McpReceipt, McpResult } from './receipts'
import { assertWorldDraft } from './world-release'
import { recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

type Owner = WorkspaceOwnershipResolution
type Preview = McpToolArguments['storyforge_world_narrative_compile_preview']
type Start = McpToolArguments['storyforge_world_narrative_compile_start']
type Read = McpToolArguments['storyforge_world_narrative_compile_read']
type Control = McpToolArguments['storyforge_world_narrative_compile_control']
type Seal = McpToolArguments['storyforge_world_narrative_compile_seal']
type NativeTask = Awaited<ReturnType<typeof readNarrativeCompilationTaskV1>>
type TaskCheckpoint = Pick<NativeTask, 'snapshot' | 'checkpoint'>
type Operation = Pick<McpReceipt, 'id' | 'expiresAt' | 'name'>

const conflict = (message: string | ProjectCopyFragment = new ProjectCopyText('/source_a45c1e88a299e84dc4ad28df', 'The original World sources, compilation, or revision changed.')) => new McpActionError('conflict', message)

function assertPreview(owner: Owner, auth: McpAuthorization) {
  assertMcpAuthorization(auth)
  assertWorldDraft(owner)
  if (!import.meta.env.DEV || auth.narrativePreview !== true) throw mcpUnavailable()
}

function nativePath(owner: Owner) {
  return `/world/versions?project=${owner.scope.projectId}&narrative-preview=1`
}

function revisionInfo(row: WorldRevision) {
  return { revisionId: row.id!, revision: row.revision, revisionHash: row.contentHash, parentRevisionId: row.parentRevisionId,
    label: row.label, createdAt: row.createdAt }
}

async function checkedRevision(owner: Owner, ref: NonNullable<Preview['base']>) {
  const row = await db.worldRevisions.get(ref.revisionId)
  if (!row || row.projectId !== owner.scope.projectId || row.worldId !== owner.scope.worldId) throw mcpUnavailable()
  if (row.contentHash !== ref.revisionHash) throw conflict(new ProjectCopyText('/source_74e75cf71093cf596de2f714', 'Select the exact native revision and its hash.'))
  return row
}

function selection(owner: Owner, input: Preview) {
  const sections = WORLD_RELEASE_SECTIONS.filter(section => !input.sections || input.sections.includes(section.key))
  const selectedTables = [...new Set(sections.flatMap(section => worldReleaseSectionTables(section.key, 4)))]
  return { scope: owner.scope, selectedTables, sections, includeWorkSources: input.includeWorkSources === true,
    ...(input.base && { baseRevisionId: input.base.revisionId, baseRevisionHash: input.base.revisionHash }) }
}

function boundaryIssue(error: unknown) {
  const cause = error instanceof Error && 'cause' in error ? error.cause : undefined
  const reason = cause instanceof Error ? cause : error
  if (reason instanceof McpActionError) return reason
  if (reason instanceof WorldReleaseConflictError) return conflict()
}

function translateConflict(error: unknown): never {
  throw boundaryIssue(error) ?? error
}

export async function previewMcpNarrativeCompilation(owner: Owner, auth: McpAuthorization, input: Preview) {
  assertPreview(owner, auth)
  const plan = selection(owner, input)
  const base = input.base ? await checkedRevision(owner, input.base) : undefined
  if (base && JSON.parse(base.manifestJson).version !== 4) throw new McpActionError('invalid_input', new ProjectCopyText('/source_7b5675262b1ed475644e22b5', 'The comparison baseline must be a frozen narrative v4 revision.'))
  const { checkpoint } = await captureNarrativeCompilationSelectionV1(plan).catch(translateConflict)
  return { inputHash: checkpoint.inputHash, compilerVersion: checkpoint.input.compilerVersion,
    modelCalls: 0 as const, sections: plan.sections, selectedTables: checkpoint.selectedTables,
    includeWorkSources: checkpoint.includeWorkSources, sourceWorkCode: checkpoint.includeWorkSources ? owner.work.code : null,
    recordCount: Object.values(checkpoint.input.records).reduce((count, rows) => count + rows.length, 0),
    ...(base && { base: revisionInfo(base) }), path: nativePath(owner) }
}

export async function listMcpNarrativeCompilations(owner: Owner, auth: McpAuthorization, beforeRunId?: number) {
  assertPreview(owner, auth)
  const matching = (await listNarrativeCompilationTasksV1(owner.scope)).filter(row => row.id < (beforeRunId ?? Infinity))
    .sort((a, b) => b.id - a.id)
  const tasks = matching.slice(0, 30).map(row => ({ runId: row.id, state: row.status }))
  return { tasks, nextBeforeRunId: matching.length > tasks.length ? tasks[tasks.length - 1].runId : null, path: nativePath(owner) }
}

async function readTask(owner: Owner, auth: McpAuthorization, runId: number) {
  assertPreview(owner, auth)
  const task = await readNarrativeCompilationTaskV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  assertMcpAuthorization(auth)
  return task
}

async function parts(checkpoint: TaskCheckpoint['checkpoint']) {
  if (!checkpoint.result || !checkpoint.receipt || !checkpoint.receiptHash) return []
  return [
    { kind: 'receipt' as const, value: checkpoint.receipt, hash: checkpoint.receiptHash },
    { kind: 'manifest' as const, value: checkpoint.result.manifest, hash: checkpoint.result.contentHash },
    ...(checkpoint.result.update ? [{ kind: 'update' as const, value: checkpoint.result.update,
      hash: await hashNarrativeValueV1(checkpoint.result.update) }] : []),
  ]
}

async function describeTask(owner: Owner, task: TaskCheckpoint & Partial<Pick<NativeTask, 'historicalOnly' | 'staleReason'>>) {
  const { snapshot, checkpoint } = task
  const update = checkpoint.result?.update
  return { runId: snapshot.run.id, lastSequence: snapshot.projection.lastSequence, state: snapshot.projection.state,
    attempt: snapshot.projection.steps[NARRATIVE_COMPILATION_STEP_V1].attempt, maxAttempts: snapshot.contract.budget.maxAttemptsPerStep,
    inputHash: checkpoint.inputHash, historicalOnly: task.historicalOnly === true, stale: Boolean(task.staleReason), modelCalls: 0 as const,
    selectedTables: checkpoint.selectedTables, includeWorkSources: checkpoint.includeWorkSources,
    baseline: checkpoint.baseline ? { revisionId: checkpoint.baseRevisionId ?? null, revisionHash: checkpoint.baseline.contentHash } : null,
    receiptHash: checkpoint.receiptHash ?? null, contentHash: checkpoint.result?.contentHash ?? null, indexHash: checkpoint.result?.index.indexHash ?? null,
    parts: (await parts(checkpoint)).map(({ kind, hash }) => ({ kind, hash })),
    impact: update ? { changed: update.impact.changedSemanticIds.length, stale: update.impact.staleSemanticIds.length,
      needsReview: update.impact.reviewKeys.length, rebuiltSources: update.indexReuse.rebuiltSources.length,
      reusedSources: update.indexReuse.reusedSources.length } : null, path: nativePath(owner) }
}

export async function getMcpNarrativeCompilation(owner: Owner, auth: McpAuthorization, runId: number) {
  const task = await readTask(owner, auth, runId)
  return describeTask(owner, task)
}

export async function readMcpNarrativeCompilationPart(owner: Owner, auth: McpAuthorization, input: Read, includeOriginal = false) {
  const task = await readTask(owner, auth, input.runId)
  const part = (await parts(task.checkpoint)).find(item => item.kind === input.part.kind)
  if (!part) throw mcpUnavailable()
  if (part.hash !== input.part.hash) throw conflict(new ProjectCopyText('/source_3bec330e2a1194dda4a756d1', 'Select the exact original compilation artifact.'))
  const content = includeOriginal ? canonicalNarrativeJsonV1(part.value) : undefined
  return { kind: part.kind, hash: part.hash, content }
}

export async function prepareMcpNarrativeCompilationControl(owner: Owner, auth: McpAuthorization, input: Control) {
  const task = await readTask(owner, auth, input.runId)
  if (task.historicalOnly) throw mcpUnavailable()
  if (task.checkpoint.inputHash !== input.expectedInputHash || task.snapshot.projection.lastSequence !== input.expectedLastSequence) throw conflict()
  if (['completed', 'cancelled', 'failed'].includes(task.snapshot.projection.state)) throw conflict(new ProjectCopyText('/source_64e78901d38d1847ebb45582', 'The native compilation already has a terminal result.'))
  if (input.action === 'resume' && task.staleReason) throw conflict(new ProjectCopyText('/source_9928f4b38eff03e1d2aa9f9c', 'The captured World sources changed. Capture the new source before compiling.'))
  return describeTask(owner, task)
}

export async function prepareMcpNarrativeCompilationSeal(owner: Owner, auth: McpAuthorization, input: Seal) {
  const task = await readTask(owner, auth, input.runId)
  if (task.historicalOnly) throw mcpUnavailable()
  if (task.staleReason || task.snapshot.projection.lastSequence !== input.expectedLastSequence || task.checkpoint.receiptHash !== input.expectedReceiptHash
    || task.snapshot.projection.state !== 'completed' || !task.checkpoint.result) throw conflict()
  const { baseline, baseRevisionId } = task.checkpoint
  const available = (await listWorldRevisions(owner.scope)).filter(row => row.id != null && row.projectId === owner.scope.projectId)
  const parent = input.parent ? await checkedRevision(owner, input.parent) : baseline
    ? available.find(row => (baseRevisionId === undefined || row.id === baseRevisionId) && row.contentHash === baseline.contentHash && row.manifestJson === baseline.manifestJson)
    : available[0]
  if (baseline && (!parent || parent.contentHash !== baseline.contentHash || parent.manifestJson !== baseline.manifestJson
    || baseRevisionId !== undefined && parent.id !== baseRevisionId)) throw conflict(new ProjectCopyText('/source_6731c12daf993ae39e4ad93d', 'The parent must match the exact frozen comparison baseline.'))
  return { parent: parent ? revisionInfo(parent) : null, contentHash: task.checkpoint.result.contentHash,
    receiptHash: task.checkpoint.receiptHash, inputHash: task.checkpoint.inputHash, selectedTables: task.checkpoint.selectedTables,
    includeWorkSources: task.checkpoint.includeWorkSources }
}

type CompileSummary = Awaited<ReturnType<typeof describeTask>>
export type McpNarrativeCompilationEvidence = { change: 'capture-narrative-compilation'; runId: number; inputHash: string }
  | { change: 'settle-narrative-compilation'; state: 'completed' | 'cancelled'; result: CompileSummary }
  | { change: 'seal-narrative-compilation'; result: ReturnType<typeof revisionInfo> & { runId: number; receiptHash: string; path: string } }

const resultOperation = (operation: Operation) => ({ ...operation, id: `${operation.id}:result` })
const receiptTables = [db.workNoteOperationReceipts]

function guard(auth: McpAuthorization, transaction: Transaction) {
  guardMcpTransaction(auth, transaction)
  return assertWorkspaceCommitAuthority(auth, transaction)
}

function settleAuthority(owner: Owner, auth: McpAuthorization, operation: Operation, state: 'completed' | 'cancelled'): NarrativeCompilationAuthorityV1 {
  return { tables: receiptTables, before: transaction => guard(auth, transaction), async record(task, transaction) {
    // The checkpoint has already been verified. Keep the original public
    // result in the same transaction as the native completion or cancellation.
    const result = await Dexie.waitFor(describeTask(owner, task))
    await recordMcpWorkEdit(auth, transaction, resultOperation(operation), { change: 'settle-narrative-compilation', state, result })
  } }
}

export async function recoverMcpNarrativeCompilation(owner: Owner, auth: McpAuthorization, operation: Operation & { nativeRunId?: number }) {
  assertPreview(owner, auth)
  const original = await recoverMcpWorkEdit(auth, resultOperation(operation).id)
  if (original?.change === 'settle-narrative-compilation') return { state: original.state, result: original.result }
  if (original?.change === 'seal-narrative-compilation') return { state: 'committed' as const, result: original.result }
  if (operation.name === 'storyforge_world_narrative_compile_seal') return { state: 'needs_verification' as const,
    result: { runId: operation.nativeRunId ?? null }, message: 'This request has no original native seal receipt.' }
  const capture = await recoverMcpWorkEdit(auth, operation.id)
  const runId = capture?.change === 'capture-narrative-compilation' ? capture.runId : operation.nativeRunId
  if (runId !== undefined) {
    const task = await getMcpNarrativeCompilation(owner, auth, runId).catch(() => null)
    return { state: 'needs_verification' as const, result: task ?? { runId },
      message: 'Read the native task before continuing. This request has no original completion receipt.' }
  }
}

async function continueTask(owner: Owner, auth: McpAuthorization, operation: Operation, runId: number,
  expected: { lastSequence: number; inputHash: string }, stop: AbortSignal): Promise<McpResult> {
  const signal = AbortSignal.any([auth.signal, stop])
  try {
    await continueNarrativeCompilationTaskV1({ scope: owner.scope, runId, signal, expected },
      settleAuthority(owner, auth, operation, 'completed'))
    const result = await recoverMcpNarrativeCompilation(owner, auth, operation)
    if (result?.state === 'completed') return result
    throw conflict()
  } catch (error) {
    if (error instanceof WorldReleaseConflictError || error instanceof McpActionError) translateConflict(error)
    const task = await readTask(owner, auth, runId)
    if (task.staleReason && task.snapshot.projection.lastSequence === expected.lastSequence) throw conflict()
    if (task.snapshot.projection.state === 'failed') return { state: 'failed', result: await describeTask(owner, task),
      message: 'The native compilation ended without a complete result.' }
    return { state: 'needs_verification', result: await describeTask(owner, task),
      message: 'The native compilation did not finish this request. Inspect the same task before continuing.' }
  }
}

export async function startMcpNarrativeCompilation(owner: Owner, auth: McpAuthorization, input: Start, operation: Operation, stop: AbortSignal): Promise<McpResult> {
  assertPreview(owner, auth)
  if (stop.aborted) return { state: 'cancelled' }
  const captured = await createNarrativeCompilationTaskV1({ ...selection(owner, input), expectedInputHash: input.expectedInputHash }, {
    tables: receiptTables, async before(transaction) {
      stop.throwIfAborted()
      await guard(auth, transaction)
    }, async record({ snapshot, checkpoint }, transaction) {
      stop.throwIfAborted()
      await recordMcpWorkEdit(auth, transaction, operation, { change: 'capture-narrative-compilation', runId: snapshot.run.id, inputHash: checkpoint.inputHash })
    },
  }).catch(error => {
    if (stop.aborted && !auth.signal.aborted && error instanceof DOMException && error.name === 'AbortError') return null
    return translateConflict(error)
  })
  if (!captured) return { state: 'cancelled' }
  return continueTask(owner, auth, operation, captured.snapshot.run.id,
    { lastSequence: captured.snapshot.projection.lastSequence, inputHash: captured.checkpoint.inputHash }, stop)
}

export async function controlMcpNarrativeCompilation(owner: Owner, auth: McpAuthorization, input: Control, operation: Operation, stop?: AbortSignal): Promise<McpResult> {
  assertPreview(owner, auth)
  const expected = { lastSequence: input.expectedLastSequence, inputHash: input.expectedInputHash }
  if (input.action === 'resume') {
    if (!stop) throw mcpUnavailable()
    return continueTask(owner, auth, operation, input.runId, expected, stop)
  }
  await cancelNarrativeCompilationTaskV1(owner.scope, input.runId, expected, settleAuthority(owner, auth, operation, 'cancelled')).catch(translateConflict)
  const recorded = await recoverMcpNarrativeCompilation(owner, auth, operation)
  if (recorded?.state !== 'cancelled') throw conflict()
  return recorded
}

export async function sealMcpNarrativeCompilation(owner: Owner, auth: McpAuthorization, input: Seal,
  plan: Awaited<ReturnType<typeof prepareMcpNarrativeCompilationSeal>>, operation: Operation): Promise<McpResult> {
  assertPreview(owner, auth)
  const current = await readAuthorizedWorkspace(auth)
  const { parent, contentHash } = plan
  const receipt = (revision: WorldRevision) => ({ ...revisionInfo(revision), runId: input.runId,
    receiptHash: input.expectedReceiptHash, path: nativePath(owner) })
  try {
    const sealed = await sealNarrativeCompilationTaskV1({ scope: current.scope, runId: input.runId, label: input.label,
      parentRevisionId: parent?.revisionId, expectedReceiptHash: input.expectedReceiptHash, expectedLastSequence: input.expectedLastSequence }, {
      tables: receiptTables, async before(transaction) {
        await guard(auth, transaction)
        if (parent) await checkedRevision(current, parent)
      },
      async record(revision, transaction) {
        if (revision.id == null || revision.projectId !== owner.scope.projectId || revision.worldId !== owner.scope.worldId
          || revision.contentHash !== contentHash) throw conflict()
        await recordMcpWorkEdit(auth, transaction, resultOperation(operation), { change: 'seal-narrative-compilation', result: receipt(revision) })
      },
    })
    return { state: 'committed', result: receipt(sealed) }
  } catch (error) {
    const denied = boundaryIssue(error)
    if (denied) throw denied
    const original = await recoverMcpWorkEdit(auth, resultOperation(operation).id)
    if (original?.change === 'seal-narrative-compilation') return { state: 'committed', result: original.result }
    return { state: 'failed', result: { runId: input.runId, receiptHash: input.expectedReceiptHash },
      message: 'The original native seal did not commit a revision and receipt.' }
  }
}
