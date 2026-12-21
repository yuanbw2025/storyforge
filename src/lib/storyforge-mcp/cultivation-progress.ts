import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie, { type Transaction } from 'dexie'
import { useAIConfigStore } from '../../stores/ai-config'
import { useBackupStore } from '../../stores/backup'
import { refreshCultivationProgressForScopeV1 } from '../../stores/cultivation-progress'
import {
  abandonCultivationProgressExtractionRunV1, adoptCultivationProgressExtractionCandidateV1, CULTIVATION_PROGRESS_EXTRACTION_STEP_ID_V1,
  CultivationProgressStaleError, generateCultivationProgressExtractionCandidateV1, readCultivationProgressExtractionRunV1,
  readCultivationProgressExtractionSourceV1, rejectCultivationProgressExtractionCandidateV1,
} from '../agent/run/cultivation-progress-extraction-durable'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { resolveRequestConfig } from '../ai/client'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { isAIConfigReady } from '../ai/config-readiness'
import { deleteCultivationProgressEvent, readCultivationProgressPathV1, sortProgressRows } from '../cultivation/progress'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import type { CultivationProgress } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { updateActiveWork } from '../workspace/works'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { authorRunCancellationFingerprint, hasAuthorRunCancellation } from './author-run-cancellation'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import { chapterFor } from './prose'

export const CULTIVATION_PROGRESS_MODEL_CATEGORY = 'cultivation.progress'
type Owner = WorkspaceOwnershipResolution
type List = McpToolArguments['storyforge_work_cultivation_progress_list']
type RecordRequest = McpToolArguments['storyforge_work_cultivation_progress_read']
type Generate = McpToolArguments['storyforge_work_cultivation_progress_generate']
type Candidate = McpToolArguments['storyforge_work_cultivation_progress_candidate_read']
type Response = McpToolArguments['storyforge_work_cultivation_progress_response_read']
type Decide = McpToolArguments['storyforge_work_cultivation_progress_decide']
type Abandon = McpToolArguments['storyforge_work_cultivation_progress_abandon']
type ContextSetting = McpToolArguments['storyforge_work_cultivation_progress_context']
export type CultivationProgressConsent = { title: string; chapterTitle?: string; sources?: readonly string[]; event?: CultivationProgress;
  decision?: 'adopt' | 'reject' | 'abandon' | 'remove'; rows?: object[]; revision?: string; context?: { enabled: boolean; requested: boolean } }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_3ad64f431538faf278fe3505', 'The native cultivation source, event, or run changed. Read its current revision.'))

function nativeError(error: unknown): never {
  const cause = error instanceof ModelDispatchGuardRejectedV1 ? error.cause : error
  if (cause instanceof CultivationProgressStaleError) throw changed()
  throw cause
}

function eventRevision(row: CultivationProgress, path: Awaited<ReturnType<typeof readCultivationProgressPathV1>>) {
  return hashCanonicalValue({ row, path })
}

export async function listMcpCultivationProgress(owner: Owner, input: List) {
  assertMcpNarrativeWorkbenchOwner(owner)
  if (input.characterId != null && !await assertRecordInScope(owner.scope, 'characters', await db.characters.get(input.characterId), { owner: 'world' })) {
    throw mcpUnavailable()
  }
  const rows = (await readOwnedRows<CultivationProgress>(owner.scope, 'cultivationProgress', { owner: 'work' }))
    .filter((row): row is CultivationProgress & { id: number } => row.id != null && (input.characterId == null || row.characterId === input.characterId))
  const page = rows.filter(row => row.id > (input.afterEventId ?? 0)).sort((left, right) => left.id - right.id).slice(0, 51)
  const confirmed = input.characterId == null ? [] : await sortProgressRows(owner.scope, rows.filter(row => row.status === 'confirmed'))
  const current = confirmed[confirmed.length - 1]
  const paths = new Map<string, ReturnType<typeof readCultivationProgressPathV1>>()
  const pathFor = (row: CultivationProgress) => {
    const key = `${row.characterId ?? ''}:${row.cultivationSystemId ?? ''}`
    const existing = paths.get(key)
    if (existing) return existing
    const path = readCultivationProgressPathV1(owner.scope, row)
    paths.set(key, path)
    return path
  }
  const events = await Promise.all(page.slice(0, 50).map(async row => ({ eventId: row.id, characterId: row.characterId ?? null,
    characterName: row.characterName, stageName: row.stageName, transition: row.transition, chapterId: row.sourceChapterId ?? null,
    status: row.status, expectedRevision: await eventRevision(row, await pathFor(row)) })))
  return { events, nextAfterEventId: page.length > 50 ? page[49].id : null, path: workPath(owner, 'cultivation-progress'),
    context: { enabled: Boolean(owner.work.includeCultivationProgressInAI), updatedAt: owner.work.updatedAt },
    current: current ? { eventId: current.id, stageId: current.stageId, stageName: current.stageName } : null }
}

export async function readMcpCultivationProgressRecord(owner: Owner, input: RecordRequest) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const event = await db.cultivationProgress.get(input.eventId)
  if (!event || !await assertRecordInScope(owner.scope, 'cultivationProgress', event, { owner: 'work' })) throw mcpUnavailable()
  if (await eventRevision(event, await readCultivationProgressPathV1(owner.scope, event)) !== input.expectedRevision) throw changed()
  return { event, path: workPath(owner, 'cultivation-progress') }
}

export async function recoverMcpCultivationProgressRemove(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const removal = proof?.receipt.cultivationProgressDelete
  return proof && removal ? { ...removal, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash,
    path: workPath(owner, 'cultivation-progress') } : undefined
}

export async function removeMcpCultivationProgress(owner: Owner, auth: McpAuthorization, input: RecordRequest, operationId: string) {
  await readMcpCultivationProgressRecord(owner, input)
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_8ad05eea737ed3e491bf7415'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority })
  await deleteCultivationProgressEvent(owner.scope, input.eventId, {
    verify: async (row, path) => {
      await Dexie.Promise.resolve(assertCommitAuthority())
      if (await Dexie.waitFor(eventRevision(row, path)) !== input.expectedRevision) throw changed()
    },
    record: async (remaining, transaction) => {
      const postStateHash = await Dexie.waitFor(hashCanonicalValue({ deleted: input.eventId, remaining }))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash, changedRecords: 1, changeCount: 1,
        cultivationProgressDelete: { eventId: input.eventId, remainingEventIds: remaining.map(row => row.id!) } }, transaction)
    },
  })
  const result = await recoverMcpCultivationProgressRemove(await readAuthorizedWorkspace(auth), operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_ef22784f841861a16987ec84', 'The original cultivation progress removal receipt could not be verified.')
  await refreshCultivationProgressForScopeV1(owner.scope).catch(() => undefined)
  return result
}

export function previewMcpCultivationProgressContext(owner: Owner, input: ContextSetting): CultivationProgressConsent {
  assertMcpNarrativeWorkbenchOwner(owner)
  if (owner.work.updatedAt !== input.expectedUpdatedAt) throw changed()
  return { title: owner.work.title, context: { enabled: Boolean(owner.work.includeCultivationProgressInAI), requested: input.enabled } }
}

export async function recoverMcpCultivationProgressContext(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const context = proof?.receipt.cultivationProgressContext
  return proof && context ? { ...context, changed: true, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash,
    path: workPath(owner, 'cultivation-progress') } : undefined
}

export async function saveMcpCultivationProgressContext(owner: Owner, auth: McpAuthorization, input: ContextSetting, operationId: string) {
  const { context } = previewMcpCultivationProgressContext(owner, input)
  if (context!.enabled === input.enabled) return { enabled: input.enabled, updatedAt: owner.work.updatedAt, changed: false }
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_ac1d5f39e028bb3815a6c3c3'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority })
  await updateActiveWork(owner.scope.projectId, { includeCultivationProgressInAI: input.enabled }, owner.scope, async current => {
    await Dexie.Promise.resolve(assertCommitAuthority())
    if (current.updatedAt !== input.expectedUpdatedAt || Boolean(current.includeCultivationProgressInAI) !== context!.enabled) throw changed()
  }, { tables: [db.snapshots], record: async (saved, transaction) => {
    if (saved.includeCultivationProgressInAI !== input.enabled) throw new ProjectCopyError('/source_50a124ef588428fbb586fa97', 'The original Work writing setting did not persist.')
    const actual = { enabled: saved.includeCultivationProgressInAI, updatedAt: saved.updatedAt }
    const postStateHash = await Dexie.waitFor(hashCanonicalValue(actual))
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash, changedRecords: 1, changeCount: 1,
      cultivationProgressContext: actual }, transaction)
  } })
  const result = await recoverMcpCultivationProgressContext(await readAuthorizedWorkspace(auth), operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_9c1fe4e9a367b069c82dddc9', 'The original Work writing setting receipt could not be verified.')
  return result
}

export async function getMcpCultivationProgressSource(owner: Owner, chapterId: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const chapter = await chapterFor(owner, chapterId)
  const outline = await db.outlineNodes.get(chapter.outlineNodeId)
  if (!outline || !await assertRecordInScope(owner.scope, 'outlineNodes', outline, { owner: 'work' })) throw mcpUnavailable()
  const source = await readCultivationProgressExtractionSourceV1(owner.scope, chapterId, outline.worldGroupId ?? null)
  return { title: owner.work.title, chapterTitle: chapter.title, ...source }
}

export async function previewMcpCultivationProgressGeneration(owner: Owner, input: Generate) {
  const source = await getMcpCultivationProgressSource(owner, input.chapterId)
  if (source.sourceHash !== input.sourceHash || source.unfinishedRunIds.length) throw changed()
  const config = useAIConfigStore.getState().config
  if (!isAIConfigReady(resolveRequestConfig(config, { category: CULTIVATION_PROGRESS_MODEL_CATEGORY, projectId: owner.scope.projectId }).config)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_2bec89779115bf90f47c8e79', 'Set an available model connection for cultivation progress in StoryForge.'))
  }
  return source
}

export async function generateMcpCultivationProgress(owner: Owner, auth: McpAuthorization, input: Generate,
  approved: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRun: (runId: number) => Promise<void>) {
  const source = await previewMcpCultivationProgressGeneration(owner, input)
  await assertMcpModelUnchanged(approved)
  const generated = await generateCultivationProgressExtractionCandidateV1({ scope: owner.scope, chapterId: input.chapterId,
    worldGroupId: source.worldGroupId, aiConfig: useAIConfigStore.getState().config, signal: auth.signal,
    authority: { sourceHash: input.sourceHash, assertDispatch: async config => {
      await readAuthorizedWorkspace(auth)
      await assertMcpModelUnchanged(approved)
      if (approved?.hash !== await hashMcpModelConfig(config)) throw changed()
    } },
    onDurableBoundary: async (boundary, snapshot) => { if (boundary === 'model.requested') await onRun(snapshot.run.id) },
  }).catch(nativeError)
  return recoverMcpCultivationProgress(await readAuthorizedWorkspace(auth), generated.snapshot.run.id, 'generate')
}

export async function getMcpCultivationProgressRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const run = await readCultivationProgressExtractionRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const { snapshot, chapterId, candidate, selectedIndexes } = run
  const { state, lastSequence, terminalReceiptHash } = snapshot.projection
  if (expectedLastSequence !== undefined && lastSequence !== expectedLastSequence) throw changed()
  const step = snapshot.projection.steps[CULTIVATION_PROGRESS_EXTRACTION_STEP_ID_V1]
  const responses = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' &&
    event.payload.stepId === CULTIVATION_PROGRESS_EXTRACTION_STEP_ID_V1 && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : [])
  const summary = { title: owner.work.title, runId, lastSequence, runState: state, responses, chapterId,
    chapterTitle: candidate?.baseline.chapter.title, candidateReady: Boolean(candidate && step?.status === 'awaiting_confirmation' && step.candidateHash === candidate.candidateHash),
    candidateHash: candidate?.candidateHash ?? null, receiptHash: terminalReceiptHash ?? null, confirmation: step?.confirmation ?? null,
    count: candidate?.events.length ?? null, selectedIndexes, written: terminalReceiptHash ? run.written : null, path: workPath(owner, 'cultivation-progress') }
  return { ...run, step, summary }
}

export async function readMcpCultivationProgressCandidate(owner: Owner, input: Candidate) {
  const run = await getMcpCultivationProgressRun(owner, input.runId, input.expectedLastSequence)
  if (!run.candidate || run.candidate.candidateHash !== input.candidateHash) throw changed()
  return { ...run, candidate: run.candidate }
}

export async function readMcpCultivationProgressResponse(owner: Owner, input: Response) {
  const { candidate, summary } = await getMcpCultivationProgressRun(owner, input.runId, input.expectedLastSequence)
  if (!summary.responses.includes(input.responseHash)) throw mcpUnavailable()
  const original = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: input.responseHash })
  if (candidate && candidate.modelOutputHash !== await hashCanonicalValue({ raw: original })) throw changed()
  return { original, summary }
}

export async function previewMcpCultivationProgressDecision(owner: Owner, input: Decide) {
  const run = await readMcpCultivationProgressCandidate(owner, input)
  if (input.decision.action === 'reject') {
    if (!run.summary.candidateReady || run.selectedIndexes) throw changed()
    return { ...run, rows: [] }
  }
  if ((!run.summary.candidateReady && !run.selectedIndexes) || run.step?.status === 'stale' || run.summary.receiptHash) throw changed()
  const indexes = [...input.decision.selectedIndexes].sort((left, right) => left - right)
  if (new Set(indexes).size !== indexes.length || indexes.some(index => index >= run.candidate.events.length) ||
    (!indexes.length && run.candidate.events.length) || (run.selectedIndexes && canonicalStringify(indexes) !== canonicalStringify(run.selectedIndexes))) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_20a8c4d4228e1147e4323b40', 'Choose exact candidate rows or reuse the original frozen selection during recovery.'))
  }
  return { ...run, rows: indexes.map(index => {
    const event = run.candidate.events[index]
    const character = run.candidate.baseline.characters.find(row => row.id === event.characterId)
    const system = run.candidate.baseline.systems.find(row => row.id === character?.cultivationSystemId)
    return { ...event, characterName: character?.name, systemName: system?.name, stageName: system?.stages.find(row => row.id === event.stageId)?.name }
  }) }
}

export async function decideMcpCultivationProgress(owner: Owner, auth: McpAuthorization, input: Decide, operationId: string) {
  await previewMcpCultivationProgressDecision(owner, input)
  const authority = { candidateHash: input.candidateHash, lastSequence: input.expectedLastSequence,
    assertCommitAuthority: (transaction?: Transaction) => assertWorkspaceCommitAuthority(auth, transaction) }
  if (input.decision.action === 'reject') {
    await rejectCultivationProgressExtractionCandidateV1({ scope: owner.scope, runId: input.runId,
      authority, operationFingerprint: authorRunCancellationFingerprint(operationId) }).catch(nativeError)
  } else {
    await adoptCultivationProgressExtractionCandidateV1({ scope: owner.scope, runId: input.runId,
      selectedIndexes: input.decision.selectedIndexes, authority }).catch(nativeError)
    await refreshCultivationProgressForScopeV1(owner.scope).catch(() => undefined)
  }
  return recoverMcpCultivationProgress(await readAuthorizedWorkspace(auth), input.runId, input.decision.action, operationId)
}

export async function previewMcpCultivationProgressAbandon(owner: Owner, input: Abandon) {
  const { summary } = await getMcpCultivationProgressRun(owner, input.runId, input.expectedLastSequence)
  if (summary.runState !== 'paused' || summary.selectedIndexes || summary.confirmation === 'adopt') throw changed()
  return summary
}

export async function abandonMcpCultivationProgress(owner: Owner, auth: McpAuthorization, input: Abandon, operationId: string) {
  const summary = await previewMcpCultivationProgressAbandon(owner, input)
  await abandonCultivationProgressExtractionRunV1({ scope: owner.scope, runId: input.runId,
    operationFingerprint: authorRunCancellationFingerprint(operationId),
    authority: { lastSequence: input.expectedLastSequence, candidateHash: summary.candidateHash ?? undefined,
      assertCommitAuthority: transaction => assertWorkspaceCommitAuthority(auth, transaction) },
  }).catch(nativeError)
  return recoverMcpCultivationProgress(await readAuthorizedWorkspace(auth), input.runId, 'abandon', operationId)
}

export async function recoverMcpCultivationProgress(owner: Owner, runId: number, action: 'generate' | 'adopt' | 'reject' | 'abandon', operationId?: string) {
  const { snapshot, summary } = await getMcpCultivationProgressRun(owner, runId)
  if (action === 'generate' && summary.candidateReady) return { state: 'candidate_ready' as const, result: summary }
  if (action === 'adopt' && summary.runState === 'completed' && summary.receiptHash && summary.confirmation === 'adopt') {
    return { state: 'committed' as const, result: summary }
  }
  if (summary.runState === 'cancelled' && (action === 'abandon' || (action === 'reject' && summary.confirmation === 'reject'))
    && hasAuthorRunCancellation(snapshot.events, operationId)) {
    return { state: 'cancelled' as const, result: summary }
  }
  return { state: 'needs_verification' as const, result: summary }
}
