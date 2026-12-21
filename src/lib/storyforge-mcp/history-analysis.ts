import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import {
  abandonHistoryAgentRunV1, adoptHistoryAgentCandidateV1, generateHistoryAgentCandidateV1,
  previewHistoryAgentSourceV1, readHistoryAgentResponseV1, readHistoryAgentRunV1,
  readRecoverableHistoryAgentRunV1, rejectHistoryAgentCandidateV1, type HistoryAgentRequestV1,
} from '../agent/run/history-agent-durable'
import { hashCanonicalValue } from '../agent/run/hash'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { getMcpHistoryAuthorScope, getMcpHistoryPartition } from './history'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Source = McpToolArguments['storyforge_history_analysis_source']
type StatusTarget = McpToolArguments['storyforge_history_analysis_status']['target']
type Start = McpToolArguments['storyforge_history_analysis_start']
type Read = McpToolArguments['storyforge_history_analysis_read']
type Control = McpToolArguments['storyforge_history_analysis_control']
type NativeRun = Awaited<ReturnType<typeof readHistoryAgentRunV1>>
type Model = Awaited<ReturnType<typeof captureMcpModel>>

export interface HistoryAnalysisReview {
  action: 'start' | 'adopt' | 'reject' | 'end' | 'read-candidate' | 'read-response'
  mode: Source['mode']
  item?: string
  targetKind?: Source['targetKind']
  targetId?: number
  group?: string
  runId?: number
  sources?: readonly string[]
  instructions?: string
  candidateText?: string
  responseHash?: string
  continuingAdoption?: boolean
}

const activeExecutions = new Map<number, AbortController>()
const conflict = (message: string | ProjectCopyFragment) => new McpActionError('conflict', message)
const operationFingerprint = (operationId: string) => hashCanonicalValue({ historyAnalysisOperation: operationId })
const resultField = (mode: Source['mode']) => mode === 'consult' ? 'aiConsult' : 'aiBrainstorm'
export const mcpHistoryAnalysisModelCategory = (mode: Source['mode']) => mode === 'consult' ? 'history.consult' : 'history.storm'

function request(source: Source): HistoryAgentRequestV1 {
  return { worldGroupId: source.worldGroupId ?? null, targetKind: source.targetKind, targetId: source.targetId, mode: source.mode }
}

async function readSource(owner: Owner, source: Source) {
  const origin = await getMcpHistoryPartition(owner, source.worldGroupId ?? null)
  const preview = await previewHistoryAgentSourceV1(origin.scope, request(source)).catch(() => { throw mcpUnavailable() })
  const target = preview.target
  const metadata = { sourceHash: preview.sourceHash, sources: preview.sources, targetId: source.targetId, targetKind: source.targetKind,
    name: target.kind === 'event' ? target.item.title : target.item.keyword, mode: source.mode, worldGroupId: origin.worldGroupId,
    field: resultField(source.mode), group: origin.groupName }
  return { metadata, instructions: source.mode === 'consult' ? target.item.consultPrompt : target.item.stormPrompt }
}

export async function getMcpHistoryAnalysisSource(owner: Owner, source: Source) {
  return (await readSource(owner, source)).metadata
}

async function readRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  const scope = getMcpHistoryAuthorScope(owner)
  const run = await readHistoryAgentRunV1(scope, runId).catch(() => { throw mcpUnavailable() })
  const origin = await getMcpHistoryPartition(owner, run.snapshot.run.worldGroupId ?? null)
  if (expectedLastSequence !== undefined && expectedLastSequence !== run.snapshot.projection.lastSequence) {
    throw conflict(new ProjectCopyText('/source_3406e9c4142b628145aa0649', 'Read the current native history run sequence.'))
  }
  return { run, origin }
}

function describe(run: NativeRun, lastSequence = run.snapshot.projection.lastSequence, state = run.snapshot.projection.state) {
  const prefix = run.snapshot.events.filter(event => event.sequence <= lastSequence)
  const original = new Set(prefix.flatMap(event => event.type === 'evidence.artifact.recorded'
    && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : []))
  const terminal = prefix.find(event => event.type === 'verification.accepted')
  const pauses = prefix.filter(event => event.type === 'run.paused')
  const pause = pauses[pauses.length - 1]
  return { runId: run.snapshot.run.id, runState: state, lastSequence, mode: run.mode, field: resultField(run.mode),
    targetKind: run.request?.targetKind ?? null, targetId: run.request?.targetId ?? null, worldGroupId: run.snapshot.run.worldGroupId ?? null,
    candidateHash: run.candidate?.candidateHash ?? null, resultHash: run.candidate?.resultHash ?? null,
    adoptionPending: Boolean(run.intent && (state === 'awaiting_confirmation' || state === 'running' || state === 'verifying')
      && state === run.snapshot.projection.state),
    originalResponses: run.responses.filter(response => original.has(response.responseHash)),
    receiptHash: terminal?.type === 'verification.accepted' ? terminal.payload.receiptHash : null,
    ...(pause?.type === 'run.paused' ? { pausedReason: pause.payload.reason } : {}),
  }
}

export async function getMcpHistoryAnalysisStatus(owner: Owner, target: StatusTarget) {
  if ('runId' in target) return describe((await readRun(owner, target.runId)).run)
  const origin = await getMcpHistoryPartition(owner, target.worldGroupId ?? null)
  const active = await readRecoverableHistoryAgentRunV1({ scope: origin.scope, worldGroupId: origin.worldGroupId, mode: target.mode })
  return { active: active ? describe((await readRun(owner, active.snapshot.run.id)).run) : null }
}

export async function prepareMcpHistoryAnalysisStart(owner: Owner, input: Start): Promise<HistoryAnalysisReview> {
  const { metadata: source, instructions } = await readSource(owner, input)
  if (source.sourceHash !== input.sourceHash) throw conflict(new ProjectCopyText('/source_f40d79cf652935280208a37b', 'The saved history source changed. Request a new review.'))
  const status = await getMcpHistoryAnalysisStatus(owner, { worldGroupId: input.worldGroupId, mode: input.mode })
  if ('active' in status && status.active) throw conflict(new ProjectCopyText('/source_c446465953a53c375d94d57d', 'Resolve the original analysis in this partition before starting another.'))
  const category = mcpHistoryAnalysisModelCategory(input.mode)
  if (!isAIConfigReady(resolveRequestConfig(useAIConfigStore.getState().config, { category, projectId: owner.scope.projectId }).config)) {
    throw conflict(new ProjectCopyText('/source_a398ee91dca0cc094afd1170', 'Set a model for history analysis in StoryForge.'))
  }
  return { ...source, action: 'start', item: source.name, instructions }
}

export async function startMcpHistoryAnalysis(owner: Owner, auth: McpAuthorization, input: Start, model: Model | undefined,
  onRunPrepared: (runId: number) => Promise<void>): Promise<McpResult> {
  await prepareMcpHistoryAnalysisStart(owner, input)
  const { scope } = await getMcpHistoryPartition(owner, input.worldGroupId ?? null)
  const controller = new AbortController()
  let runId: number | undefined
  try {
    const result = await generateHistoryAgentCandidateV1({ ...request(input), scope, aiConfig: useAIConfigStore.getState().config,
      expectedSourceHash: input.sourceHash, signal: AbortSignal.any([auth.signal, controller.signal]),
      async assertDispatchAuthority() {
        await readAuthorizedWorkspace(auth)
        await assertMcpModelUnchanged(model)
      },
      async onRunPrepared(id) {
        runId = id
        activeExecutions.set(id, controller)
        await onRunPrepared(id)
      },
    })
    const { run } = await readRun(owner, result.snapshot.run.id)
    return { state: 'candidate_ready', result: describe(run) }
  } finally {
    if (runId !== undefined && activeExecutions.get(runId) === controller) activeExecutions.delete(runId)
  }
}

function describeReview(run: NativeRun, group?: string) {
  const target = run.candidate?.baseline.target
  return { runId: run.snapshot.run.id, mode: run.mode, group, targetKind: run.request?.targetKind, targetId: run.request?.targetId,
    item: target ? (target.kind === 'event' ? target.item.title : target.item.keyword) : undefined }
}

export async function readMcpHistoryAnalysisPart(owner: Owner, input: Read) {
  const { run, origin } = await readRun(owner, input.runId, input.expectedLastSequence)
  const { part } = input
  const review = describeReview(run, origin.groupName)
  if (part.kind === 'candidate') {
    if (!run.candidate || run.candidate.candidateHash !== part.candidateHash) throw conflict(new ProjectCopyText('/source_8be78739184d9e8698b36568', 'Read the original history candidate identity.'))
    return { content: run.candidate.result, review: { ...review, action: 'read-candidate', candidateText: run.candidate.result } satisfies HistoryAnalysisReview }
  }
  const response = await readHistoryAgentResponseV1(origin.scope, input.runId, part.responseHash).catch(() => { throw mcpUnavailable() })
  if (response.snapshot.projection.lastSequence !== input.expectedLastSequence) throw conflict(new ProjectCopyText('/source_efcdd62b918c23ff993652f1', 'The model response run advanced during disclosure.'))
  return { content: response.raw, review: { ...review, action: 'read-response', responseHash: part.responseHash } satisfies HistoryAnalysisReview }
}

async function prepareControl(owner: Owner, input: Control) {
  const current = await readRun(owner, input.runId, input.expectedLastSequence)
  const { run, origin } = current
  const { state } = run.snapshot.projection
  const action = input.change.kind
  const review: HistoryAnalysisReview = { ...describeReview(run, origin.groupName), action }
  if (input.change.kind === 'end') {
    if (run.candidate || run.intent || !['running', 'paused'].includes(state)) throw conflict(new ProjectCopyText('/source_32c0ddeef9331590b476b3b4', 'Choose an unresolved history run without a saved candidate.'))
  } else {
    if (!run.candidate || run.candidate.candidateHash !== input.change.candidateHash || !['running', 'awaiting_confirmation', 'verifying'].includes(state)
      || (action === 'reject' && run.intent)) throw conflict(new ProjectCopyText('/source_d8e29b5dabb13c06e6123ade', 'Read the current native history candidate and author decision state.'))
    review.candidateText = run.candidate.result
    review.continuingAdoption = Boolean(run.intent)
  }
  return { ...current, review }
}

export async function prepareMcpHistoryAnalysisControl(owner: Owner, input: Control): Promise<HistoryAnalysisReview> {
  return (await prepareControl(owner, input)).review
}

export async function executeMcpHistoryAnalysisControl(owner: Owner, auth: McpAuthorization, input: Control, operationId: string): Promise<McpResult> {
  const { origin, run } = await prepareControl(owner, input)
  const guarded = new WeakSet<Transaction>()
  const parameters = { scope: origin.scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence,
    operationFingerprint: await operationFingerprint(operationId), async assertCommitAuthority(transaction?: Transaction) {
      if (transaction && !guarded.has(transaction)) {
        guardMcpTransaction(auth, transaction)
        guarded.add(transaction)
      }
      await assertWorkspaceCommitAuthority(auth, transaction)
    } }
  if (input.change.kind === 'adopt') {
    try { await adoptHistoryAgentCandidateV1(parameters) } catch (error) {
      const current = await readHistoryAgentRunV1(origin.scope, input.runId).catch(() => null)
      if (current?.snapshot.events.some(event => event.sequence > input.expectedLastSequence && event.type === 'candidate.staled'
        && event.payload.candidateHash === run.candidate?.candidateHash)) throw conflict(new ProjectCopyText('/source_300a7002f68d3d7b5c358e9f', 'The registered history source changed before adoption.'))
      throw error
    }
  } else if (input.change.kind === 'reject') await rejectHistoryAgentCandidateV1(parameters)
  else {
    await abandonHistoryAgentRunV1(parameters)
    activeExecutions.get(input.runId)?.abort()
  }
  const actual = await recoverMcpHistoryAnalysis(owner, input.runId, operationId)
  if (actual.state === 'needs_verification') throw new ProjectCopyError('/source_deb185bfd5475969c28aaf64', 'The native author decision has no matching terminal receipt.')
  return actual
}

export async function recoverMcpHistoryAnalysis(owner: Owner, runId: number, operationId?: string): Promise<McpResult> {
  const { run } = await readRun(owner, runId)
  if (operationId) {
    const fingerprint = await operationFingerprint(operationId)
    const actual = run.snapshot.events.find(event => (event.type === 'verification.accepted' || event.type === 'run.cancelled')
      && event.payload.operationFingerprint === fingerprint)
    if (actual?.type === 'verification.accepted' || actual?.type === 'run.cancelled') {
      const through = run.snapshot.events.some(event => event.sequence === actual.sequence + 1 && event.type === 'memory.settlement.recorded')
        ? actual.sequence + 1 : actual.sequence
      return actual.type === 'verification.accepted'
        ? { state: 'committed', result: describe(run, through, 'completed') }
        : { state: 'cancelled', result: describe(run, through, 'cancelled') }
    }
    return { state: 'needs_verification', result: describe(run) }
  }
  const saved = run.snapshot.events.find(event => event.type === 'candidate.persisted' && event.payload.candidateHash === run.candidate?.candidateHash)
  if (saved) return { state: 'candidate_ready', result: { ...describe(run, saved.sequence, 'awaiting_confirmation'), adoptionPending: false } }
  if (run.snapshot.projection.state === 'failed') return { state: 'failed', result: describe(run) }
  if (run.snapshot.projection.state === 'cancelled') return { state: 'cancelled', result: describe(run) }
  return { state: 'needs_verification', result: describe(run) }
}
