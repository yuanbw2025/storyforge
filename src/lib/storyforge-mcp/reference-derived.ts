import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import {
  abandonReferenceDerivedRunV1, adoptReferenceDerivedCandidateV1, generateReferenceDerivedCandidateV1,
  previewReferenceDerivedInputV1, readLatestReferenceDerivedRunIdV1, readReferenceDerivedRunV1, rejectReferenceDerivedCandidateV1,
} from '../agent/run/reference-derived-durable'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpActualModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import { readMcpReceipt } from './receipts'
import { readMcpReference } from './reference-analysis'

type Lane = Omit<McpToolArguments['storyforge_document_reference_derived_status'], 'runId'>
type Start = McpToolArguments['storyforge_document_reference_derived_start']
type Read = McpToolArguments['storyforge_document_reference_derived_read']
type Decide = McpToolArguments['storyforge_document_reference_derived_decide']
type Owner = WorkspaceOwnershipResolution
type NativeRun = Awaited<ReturnType<typeof readReferenceDerivedRunV1>>
export type McpReferenceDerivedOperation = Lane & { decision?: Decide['decision'] }

const conflict = () => new McpActionError('conflict', new ProjectCopyText('/source_de3c39bac7e4dd41a78e3dd3', 'The selected bookshelf analysis, derived run or candidate changed. Inspect its current revision.'))
const runRequest = (input: Lane) => ({ runId: input.analysisRunId, mode: input.mode })
const settled = (run: NativeRun) => ['completed', 'failed', 'cancelled'].includes(run.snapshot.projection.state)

export function referenceDerivedModelCategory(mode: Lane['mode']) {
  return mode === 'summary' ? 'reference.summary' : 'reference.characters'
}

async function laneReference(owner: Owner, input: Lane) {
  const reference = await readMcpReference(owner, input.referenceId)
  const analysis = await db.referenceAnalysisRuns.get(input.analysisRunId)
  if (analysis?.referenceId !== input.referenceId || !await assertRecordInScope(owner.scope, 'referenceAnalysisRuns', analysis, { owner: 'work' })) {
    throw mcpUnavailable()
  }
  return reference
}

function readRun(owner: Owner, input: Lane, runId: number) {
  return readReferenceDerivedRunV1(owner.scope, runId, runRequest(input)).catch(() => { throw mcpUnavailable() })
}

function describe(input: Lane, run: NativeRun) {
  const { run: native, projection } = run.snapshot
  return { referenceId: input.referenceId, analysisRunId: input.analysisRunId, mode: input.mode, runId: native.id,
    state: projection.state, lastSequence: projection.lastSequence, candidateHash: run.candidate?.candidateHash ?? null,
    resultHash: run.candidate?.resultHash ?? null, receiptHash: projection.terminalReceiptHash ?? null,
    adoptionPending: !!run.intent && projection.state !== 'completed', safeToResumeGeneration: run.resumable, originals: run.originals }
}

export async function readMcpReferenceDerivedStatus(owner: Owner, input: Lane & { runId?: number }) {
  await laneReference(owner, input)
  const [preview, runId] = await Promise.all([
    previewReferenceDerivedInputV1(owner.scope, runRequest(input)).catch(() => null),
    input.runId ?? readLatestReferenceDerivedRunIdV1(owner.scope, runRequest(input)),
  ])
  return { referenceId: input.referenceId, analysisRunId: input.analysisRunId, mode: input.mode, input: preview,
    run: runId ? describe(input, await readRun(owner, input, runId)) : null }
}

export async function previewMcpReferenceDerivedStart(owner: Owner, input: Start) {
  await flushPendingEditsV1()
  await laneReference(owner, input)
  const [preview, latestId] = await Promise.all([
    previewReferenceDerivedInputV1(owner.scope, runRequest(input)).catch(() => { throw conflict() }),
    readLatestReferenceDerivedRunIdV1(owner.scope, runRequest(input)),
  ])
  if (preview.inputHash !== input.inputHash) throw conflict()
  const latest = latestId ? await readRun(owner, input, latestId) : undefined
  if (input.resume ? !latest?.resumable || latestId !== input.resume.runId || latest.snapshot.projection.lastSequence !== input.resume.expectedLastSequence
    : latest && !settled(latest)) throw conflict()
  return preview
}

function commitAuthority(auth: McpAuthorization) {
  return (transaction?: Transaction) => {
    if (transaction) guardMcpTransaction(auth, transaction)
    return assertWorkspaceCommitAuthority(auth, transaction)
  }
}

export async function startMcpReferenceDerived(owner: Owner, auth: McpAuthorization, input: Start,
  model: McpCapturedModel | undefined, onRunCreated: (runId: number) => Promise<void>) {
  await previewMcpReferenceDerivedStart(owner, input)
  const config = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_ac7c40dad1554f69314bbb33', 'Configure the StoryForge model connection before generating a reference report.'))
  const category = referenceDerivedModelCategory(input.mode)
  const native = await generateReferenceDerivedCandidateV1({ scope: owner.scope, ...runRequest(input), aiConfig: config,
    expectedInputHash: input.inputHash, resumeRunId: input.resume?.runId, expectedResumeSequence: input.resume?.expectedLastSequence,
    signal: auth.signal, onRunCreated, assertRunCreationAuthority: commitAuthority(auth), assertBeforeModel: async actual => {
      await assertWorkspaceCommitAuthority(auth)
      if (!actual) throw conflict()
      await assertMcpActualModel([model], actual, category)
    },
  })
  const run = await readRun(await readAuthorizedWorkspace(auth), input, native.snapshot.run.id)
  if (run.candidate?.candidateHash !== native.candidate.candidateHash) throw new ProjectCopyError('/source_3658a438749477b6380df614', 'The saved reference candidate could not be verified.')
  return describe(input, run)
}

async function reviewedArtifact(owner: Owner, input: Read) {
  const reference = await laneReference(owner, input)
  const run = await readRun(owner, input, input.runId)
  const artifact = input.artifact
  if (artifact.kind === 'candidate' && run.candidate?.candidateHash === artifact.candidateHash) {
    return { title: reference.title, digest: artifact.candidateHash, candidate: run.candidate.resultJson }
  }
  if (artifact.kind === 'original' && run.originals.some(item => item.contentHash === artifact.contentHash)) {
    return { title: reference.title, digest: artifact.contentHash }
  }
  throw conflict()
}

export const previewMcpReferenceDerivedRead = reviewedArtifact

export async function readMcpReferenceDerivedArtifact(owner: Owner, input: Read) {
  const artifact = await reviewedArtifact(owner, input)
  const filename = `reference-${input.mode}-${input.runId}`
  if (artifact.candidate !== undefined) return { digest: artifact.digest, content: artifact.candidate,
    filename: `${filename}.json`, mimeType: 'application/json' }
  const stored = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId,
    artifactKind: 'raw-response', contentHash: artifact.digest })
  const { version, raw } = JSON.parse(stored) as { version?: string; raw?: unknown }
  if (version !== 'creation-model-response-v1' || typeof raw !== 'string') throw mcpUnavailable()
  return { digest: artifact.digest, content: raw, filename: `${filename}.txt`, mimeType: 'text/plain;charset=utf-8' }
}

function operationFingerprint(operationId: string) {
  return hashCanonicalValue({ kind: 'reference-derived-author-decision', operationId })
}

async function adoptionFingerprint(auth: McpAuthorization, input: Decide, operationId?: string) {
  if (input.decision.kind === 'adopt' && input.decision.resumeOperationId) {
    const original = await readMcpReceipt(auth.scopeKey, input.decision.resumeOperationId)
    const link = original?.nativeReferenceDerivedOperation
    if (original?.name !== 'storyforge_document_reference_derived_decide' || !['running', 'needs_verification'].includes(original.state)
      || original.nativeRunId !== input.runId || link?.mode !== input.mode || link.referenceId !== input.referenceId
      || link.analysisRunId !== input.analysisRunId || link.decision?.kind !== 'adopt'
      || link.decision.candidateHash !== input.decision.candidateHash || link.decision.resumeOperationId) throw conflict()
    return operationFingerprint(original.id)
  }
  return operationId ? operationFingerprint(operationId) : undefined
}

export async function previewMcpReferenceDerivedDecision(owner: Owner, auth: McpAuthorization, input: Decide, operationId?: string) {
  await flushPendingEditsV1()
  const reference = await laneReference(owner, input)
  const run = await readRun(owner, input, input.runId)
  const { decision } = input
  const fingerprint = await adoptionFingerprint(auth, input, operationId)
  const { state, lastSequence, contractHash } = run.snapshot.projection
  if (lastSequence !== input.expectedLastSequence || settled(run)
    || (decision.kind !== 'abandon' && run.candidate?.candidateHash !== decision.candidateHash)) throw conflict()
  if (decision.kind === 'adopt') {
    if (run.step?.confirmation === 'reject' || !['running', 'awaiting_confirmation', 'verifying'].includes(state)
      || (run.intent?.operationFingerprint && fingerprint !== run.intent.operationFingerprint)
      || (decision.resumeOperationId && run.intent?.operationFingerprint !== fingerprint)) throw conflict()
  } else if (run.intent || !['planned', 'running', 'paused', 'awaiting_confirmation', 'verifying'].includes(state)
    || (decision.kind === 'reject' && state !== 'awaiting_confirmation' && !(state === 'running' && run.candidate))) throw conflict()
  return { title: reference.title, digest: decision.kind === 'abandon' ? contractHash : decision.candidateHash,
    candidate: decision.kind === 'adopt' ? run.candidate?.resultJson : undefined, fingerprint }
}

export async function decideMcpReferenceDerived(owner: Owner, auth: McpAuthorization, input: Decide, operationId: string) {
  const review = await previewMcpReferenceDerivedDecision(owner, auth, input, operationId)
  const { decision, runId, expectedLastSequence } = input
  const scope = owner.scope
  const guard = { scope, runId, expectedLastSequence, operationFingerprint: review.fingerprint, assertCommitAuthority: commitAuthority(auth) }
  if (decision.kind === 'adopt') {
    await adoptReferenceDerivedCandidateV1({ ...guard, expectedCandidateHash: decision.candidateHash })
  } else if (decision.kind === 'reject') {
    await rejectReferenceDerivedCandidateV1({ ...guard, expectedCandidateHash: decision.candidateHash })
  } else await abandonReferenceDerivedRunV1(guard)
  return describe(input, await readRun(await readAuthorizedWorkspace(auth), input, runId))
}

export async function recoverMcpReferenceDerived(owner: Owner, input: McpReferenceDerivedOperation, runId: number, operationId: string) {
  await laneReference(owner, input)
  const run = await readRun(owner, input, runId)
  const result = describe(input, run)
  if (!input.decision) return { state: run.candidate ? 'candidate_ready' as const : 'needs_verification' as const, result }
  const decision = input.decision
  const fingerprint = await operationFingerprint(decision.kind === 'adopt' && decision.resumeOperationId || operationId)
  if (decision.kind === 'adopt' && result.receiptHash && result.state === 'completed' && run.intent?.operationFingerprint === fingerprint
    && result.candidateHash === decision.candidateHash) return { state: 'committed' as const, result }
  const cancelled = run.snapshot.events.some(event => event.type === 'run.cancelled' && event.payload.operationFingerprint === fingerprint)
  if (decision.kind !== 'adopt' && cancelled && (decision.kind === 'abandon' || run.step?.confirmation === 'reject'
    && result.candidateHash === decision.candidateHash)) return { state: 'completed' as const, result }
  return { state: 'needs_verification' as const, result }
}
