import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { usePromptStore } from '../../stores/prompt'
import { flushCandidateDraftsV1 } from '../agent/candidate-draft-coordinator'
import { getOrCreateAgentConversation, MASTER_AUTHOR_CONVERSATION_PURPOSE, readActiveAgentConversationV1, readAgentEvents,
  WORLD_HISTORY_MASTER_PURPOSE_V1 } from '../agent/conversation-channel'
import { appendAgentEvent, updateAgentEventCandidate } from '../agent/conversations'
import { assertHistoryTextCandidateReadyV1, HISTORY_TEXT_LABELS_V1, HISTORY_TEXT_MODEL_CATEGORY_V1, historyTextCandidateMatchesBusinessV1,
  historyTextPromptModuleV1, parseHistoryTextOutputV1, parseHistoryTextSnapshotV1 } from '../agent/history-text-copilot'
import { masterConversationPendingCandidatesV1, prepareMasterConversationExecutionV1, recordMasterConversationRequestV1 } from '../agent/master-conversation-workflow'
import { bindMasterCopilotStopV1, claimMasterCopilotScope, isMasterCopilotScopeBusy, masterCopilotAuthorScopeKeyV1,
  masterCopilotStopTokenV1, readVisibleCandidateDraft, releaseMasterCopilotScope, stopMasterCopilotV1 } from '../agent/master-copilot-session'
import { createMasterAgentPlan } from '../agent/orchestrator'
import { parseAgentRunContract } from '../agent/run/contract'
import { appendAgentRunEventV1, readAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import type { MasterAgentCandidateAuthorityV1 } from '../agent/run/master-adoption'
import { restoreMasterAgentCandidatesV1 } from '../agent/run/master-durable'
import { adoptMasterWithWorldviewV2, findResumableMasterAgentRunV1, rejectMasterWithWorldviewV2,
  runMasterWithWorldviewV2, verifyMasterWithWorldviewV2 } from '../agent/run/master-worldview-v2'
import { isMasterAgentRunWorkflowKindV1 } from '../agent/workflow-catalog'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { parseAgentEventPayload, type AgentRunContract } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { getMcpHistoryAuthorScope, getMcpHistoryPartition } from './history'
import { readMcpHistoryTextSource, staleHistoryText } from './history-text'
import { assertMcpModelUnchanged, captureMcpModel } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Status = McpToolArguments['storyforge_history_text_run_status']['target']
type Start = McpToolArguments['storyforge_history_text_run_start']
type Read = McpToolArguments['storyforge_history_text_run_read']
type Change = McpToolArguments['storyforge_history_text_run_change']
type Model = Awaited<ReturnType<typeof captureMcpModel>>
export type HistoryTextRunRecovery = { action: Change['change']['kind']; sequence: number }
const skillId = 'world-origin.history-text'
const openStates = ['planned', 'running', 'paused', 'recovering', 'awaiting_confirmation', 'verifying']
const changed = () => new McpActionError('conflict', 'The native history run or author draft changed. Review its current state again.')
const fingerprint = (operationId: string) => hashCanonicalValue({ historyTextOperation: operationId })

export type McpHistoryTextRunReview = {
  action: 'start' | 'candidate' | 'response' | Change['change']['kind']
  label: string
  group?: string
  mode: Start['mode']
  text?: string
  template?: string
  prompt?: Start['prompt']
  runId?: number
}

function isHistoryTextContract(contract: AgentRunContract) {
  const tasks = contract.executionBindings?.filter(binding => binding.stepId.startsWith('master:'))
  return isMasterAgentRunWorkflowKindV1(contract.workflowKind) && tasks?.length === 1 && tasks[0].skillId === skillId
}

async function channelFor(owner: Owner, worldGroupId: number | null) {
  const partition = await getMcpHistoryPartition(owner, worldGroupId)
  const worldHistory = partition.scope.workId === undefined
  const purpose = worldHistory ? WORLD_HISTORY_MASTER_PURPOSE_V1 : MASTER_AUTHOR_CONVERSATION_PURPOSE
  const conversation = await readActiveAgentConversationV1(partition.scope, purpose, worldGroupId)
  const scopeKey = masterCopilotAuthorScopeKeyV1(owner.scope, worldGroupId, worldHistory)
  return { ...partition, purpose, conversationId: conversation?.id, scopeKey }
}

type Channel = Awaited<ReturnType<typeof channelFor>>

async function channelRuns({ scope, conversationId, worldGroupId }: Channel, beforeRunId = Infinity) {
  if (conversationId === undefined) return []
  const rows = await db.agentRuns.where('conversationId').equals(conversationId).toArray()
  return rows.filter(row => {
    if (row.id === undefined || row.id >= beforeRunId || row.projectId !== scope.projectId || (row.worldGroupId ?? null) !== worldGroupId) return false
    if (scope.workId === undefined ? row.worldId !== scope.worldId || row.workId != null : row.workId !== scope.workId) return false
    try { return isHistoryTextContract(parseAgentRunContract(JSON.parse(row.contractJson))) } catch { return false }
  }).sort((left, right) => right.id! - left.id!)
}

async function readRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  const scope = getMcpHistoryAuthorScope(owner)
  const identity = await readAgentRunV1(scope, runId).catch(() => { throw mcpUnavailable() })
  if (!isHistoryTextContract(identity.contract)) throw mcpUnavailable()
  const channel = await channelFor(owner, identity.run.worldGroupId ?? null)
  if (channel.conversationId === undefined || identity.run.conversationId !== channel.conversationId) throw mcpUnavailable()
  const { snapshot, candidates, plan } = await restoreMasterAgentCandidatesV1({ scope, runId })
  const task = plan.tasks[0]
  if (plan.tasks.length !== 1 || task.skillId !== skillId || !task.historyTextRequest) throw mcpUnavailable()
  if (expectedLastSequence !== undefined && snapshot.projection.lastSequence !== expectedLastSequence) throw changed()
  const step = snapshot.projection.steps['master:' + task.id]
  const candidate = candidates.find(item => item.event.id && item.payload.candidateHash === step?.candidateHash)
  return { snapshot, candidate, channel, step, request: task.historyTextRequest }
}

type NativeRun = Awaited<ReturnType<typeof readRun>>

function responseArtifacts(snapshot: AgentRunSnapshotV1) {
  return snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response'
    ? [{ hash: event.payload.contentHash, attempt: event.payload.attempt }] : [])
}

function unknownResponse(snapshot: AgentRunSnapshotV1) {
  let pending = false
  for (const event of snapshot.events) {
    if (event.type === 'model.requested') pending = true
    if (event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response') pending = false
  }
  return pending
}

function describe(run: NativeRun) {
  const { snapshot, candidate, step, channel, request } = run
  return { runId: snapshot.run.id, state: snapshot.projection.state, lastSequence: snapshot.projection.lastSequence,
    field: request.field, mode: request.mode, worldGroupId: channel.worldGroupId, group: channel.groupName ?? null,
    authorOwner: channel.scope.workId === undefined ? 'world' : 'work', receiptHash: snapshot.projection.terminalReceiptHash ?? null,
    candidate: candidate && step ? { eventId: candidate.event.id!, hash: step.candidateHash!, state: step.status,
      confirmation: step.confirmation ?? null, adoptionHash: step.adoptionHash ?? null } : null,
    responses: responseArtifacts(snapshot), unknownResponse: unknownResponse(snapshot), canStop: !!masterCopilotStopTokenV1(channel.scopeKey, snapshot.run.id) }
}

export async function describeMcpHistoryTextRun(owner: Owner, target: Status) {
  if ('runId' in target) return describe(await readRun(owner, target.runId))
  const channel = await channelFor(owner, target.worldGroupId ?? null)
  const rows = await channelRuns(channel, target.beforeRunId)
  const page = rows.slice(0, 25)
  return { worldGroupId: channel.worldGroupId, group: channel.groupName ?? null,
    runs: page.map(row => ({ runId: row.id!, state: row.status, lastSequence: row.lastSequence, updatedAt: row.updatedAt })),
    nextBeforeRunId: rows.length > page.length ? page[page.length - 1].id! : null }
}

async function readSource(owner: Owner, input: Start) {
  const source = await readMcpHistoryTextSource(owner, input.worldGroupId ?? null)
  if (source.revision !== input.expectedRevision) throw staleHistoryText()
  const channel = await channelFor(owner, source.partition.worldGroupId)
  const events = channel.conversationId === undefined ? [] : await readAgentEvents(channel.conversationId, channel.scope)
  if (masterConversationPendingCandidatesV1(events).length || (await channelRuns(channel)).some(row => openStates.includes(row.status))) {
    throw new McpActionError('conflict', 'Resolve the original history run or pending candidate before starting another.')
  }
  return { channel, head: events[events.length - 1]?.sequence ?? 0 }
}

export async function prepareMcpHistoryTextRunStart(owner: Owner, input: Start) {
  const { channel, head } = await readSource(owner, input)
  if (isMasterCopilotScopeBusy(channel.scopeKey)) throw changed()
  const { config } = resolveRequestConfig(useAIConfigStore.getState().config, { category: HISTORY_TEXT_MODEL_CATEGORY_V1 })
  if (!isAIConfigReady(config)) throw new McpActionError('conflict', 'Set a model for history drafting in StoryForge.')
  if (!usePromptStore.getState().loaded) await usePromptStore.getState().init()
  const fieldLabel = HISTORY_TEXT_LABELS_V1[input.field]
  const instruction = input.instruction?.trim() || '保持已确认世界约束；空白可从幻想设想起步。'
  const request = `起草${fieldLabel}，等待我确认。${input.instruction ?? ''}`
  const plan = await createMasterAgentPlan({ projectId: channel.scope.projectId, scope: channel.scope, worldGroupId: channel.worldGroupId,
    conversationId: channel.conversationId, request, pinnedTask: { id: `history-${crypto.randomUUID()}`, agentId: 'world-origin', skillId,
      instruction: `只创作${fieldLabel}。${instruction}`, historyTextRequest: { field: input.field, mode: input.mode },
      promptExecution: { version: 1, moduleKey: historyTextPromptModuleV1(input.field), ...input.prompt } } }).catch(error => {
    throw new McpActionError('invalid_input', error instanceof Error ? error.message : 'The native history prompt is invalid.')
  })
  const review: McpHistoryTextRunReview = { action: 'start', label: fieldLabel, mode: input.mode, group: channel.groupName,
    text: instruction, template: plan.tasks[0]?.promptExecution?.template.name, prompt: input.prompt }
  return { channel, head, plan, request, review }
}

export type HistoryTextRunStartReview = Awaited<ReturnType<typeof prepareMcpHistoryTextRunStart>>

function writer(auth: McpAuthorization) {
  return async (transaction?: Parameters<typeof guardMcpTransaction>[1]) => {
    if (transaction) guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
  }
}

async function withHistoryRun<T>(channel: Channel, auth: McpAuthorization,
  action: (signal: AbortSignal, bindRun: (runId: number) => void) => Promise<T>,
) {
  const owner = claimMasterCopilotScope(channel.scopeKey)
  if (!owner) throw changed()
  const controller = new AbortController()
  bindMasterCopilotStopV1(channel.scopeKey, owner, controller)
  try {
    await flushPendingEditsV1()
    await flushCandidateDraftsV1(channel.scopeKey + ':conversation:')
    return await action(AbortSignal.any([controller.signal, auth.signal]), runId => bindMasterCopilotStopV1(channel.scopeKey, owner, controller, runId))
  } finally { releaseMasterCopilotScope(channel.scopeKey, owner) }
}

export async function startMcpHistoryTextRun(owner: Owner, auth: McpAuthorization, input: Start, prepared: HistoryTextRunStartReview,
  model: Model | undefined, operationId: string, onRunPrepared: (runId: number) => Promise<void>,
): Promise<McpResult> {
  return withHistoryRun(prepared.channel, auth, async (signal, bindRun) => {
    const { channel, head } = await readSource(owner, input)
    if (channel.conversationId !== prepared.channel.conversationId || head !== prepared.head) throw changed()
    const assertMayDispatch = async () => {
      signal.throwIfAborted()
      await assertWorkspaceCommitAuthority(auth)
      await assertMcpModelUnchanged(model)
      if ((await readMcpHistoryTextSource(owner, channel.worldGroupId)).revision !== input.expectedRevision) throw staleHistoryText()
    }
    await assertMayDispatch()
    const assertCommitAuthority = writer(auth)
    const conversation = await getOrCreateAgentConversation({ ...channel, projectId: channel.scope.projectId, assertCommitAuthority })
    const target = { ...channel, projectId: channel.scope.projectId, conversationId: conversation.id! }
    const operationFingerprint = await fingerprint(operationId)
    const request = await recordMasterConversationRequestV1(target, prepared.request, { assertCommitAuthority, expectedLastSequence: head }, operationFingerprint)
    const plan = await prepareMasterConversationExecutionV1(target, prepared.plan, { confirmed: false, operationFingerprint,
      authority: { assertCommitAuthority, expectedLastSequence: request.sequence } })
    const execution = await runMasterWithWorldviewV2({ ...target, plan, signal, authority: {
      assertMayDispatch, async onRunPrepared(runId) { bindRun(runId); await onRunPrepared(runId) },
    } })
    await assertWorkspaceCommitAuthority(auth)
    return executionResult(await readRun(owner, execution.runId))
  })
}

function runReview(run: NativeRun, action: McpHistoryTextRunReview['action'], text?: string): McpHistoryTextRunReview {
  return { action, label: HISTORY_TEXT_LABELS_V1[run.request.field], mode: run.request.mode, group: run.channel.groupName, runId: run.snapshot.run.id, text }
}

export async function readMcpHistoryTextRunPart(owner: Owner, input: Read) {
  const run = await readRun(owner, input.runId, input.expectedLastSequence)
  const { part } = input
  if (part.kind === 'candidate') {
    if (!run.candidate || run.step?.candidateHash !== part.candidateHash) throw changed()
    return { review: runReview(run, 'candidate'), content: run.candidate.draft }
  }
  if (!responseArtifacts(run.snapshot).some(item => item.hash === part.artifactHash)) throw mcpUnavailable()
  const native = await readAgentRunArtifactExactV1({ projectId: run.channel.scope.projectId, artifactKind: 'raw-response', contentHash: part.artifactHash })
  const record = JSON.parse(native) as { version?: unknown; raw?: unknown }
  if (record.version !== 'creation-model-response-v1' || typeof record.raw !== 'string') throw mcpUnavailable()
  return { review: runReview(run, 'response', part.artifactHash), content: record.raw }
}

async function readChange(owner: Owner, input: Change) {
  const run = await readRun(owner, input.runId, input.expectedLastSequence)
  const { change } = input
  if ('candidateHash' in change) {
    if (!run.candidate || run.step?.candidateHash !== change.candidateHash
      || (run.step.status !== 'awaiting_confirmation' && !(change.kind === 'reject' && run.step.status === 'stale'))) throw changed()
    if (change.kind === 'edit') {
      if (change.draft === run.candidate.draft) throw new McpActionError('invalid_input', 'Enter a changed history candidate.')
      try { parseHistoryTextOutputV1(change.draft, run.request) }
      catch { throw new McpActionError('invalid_input', 'Supply the original history candidate JSON fields.') }
    }
    if (change.kind === 'adopt') {
      const baseline = parseHistoryTextSnapshotV1(run.candidate.payload.baseSnapshot)
      try { await assertHistoryTextCandidateReadyV1({ scope: run.channel.scope, worldGroupId: run.channel.worldGroupId, snapshot: baseline, draft: run.candidate.draft }) }
      catch (error) { throw new McpActionError('conflict', error instanceof Error ? error.message : changed().message) }
    }
    return { run, review: runReview(run, change.kind, change.kind === 'edit' ? change.draft : run.candidate.draft), stopToken: undefined }
  }
  if (run.candidate || !['planned', 'running', 'paused', 'recovering'].includes(run.snapshot.projection.state)) throw changed()
  const stopToken = change.kind === 'stop' ? masterCopilotStopTokenV1(run.channel.scopeKey, input.runId) : undefined
  if (change.kind === 'stop' && !stopToken) throw changed()
  if (change.kind === 'resume' && (unknownResponse(run.snapshot)
    || await findResumableMasterAgentRunV1({ scope: run.channel.scope, conversationId: run.channel.conversationId! }) !== input.runId)) {
    throw new McpActionError('conflict', 'The original model request cannot be safely resumed. Check the run evidence or end it.')
  }
  return { run, stopToken, review: runReview(run, change.kind) }
}

export async function prepareMcpHistoryTextRunChange(owner: Owner, input: Change) {
  const { run, stopToken, review } = await readChange(owner, input)
  if (input.change.kind !== 'stop' && isMasterCopilotScopeBusy(run.channel.scopeKey)) throw changed()
  return { review, stopToken }
}

export type HistoryTextRunChangeReview = Awaited<ReturnType<typeof prepareMcpHistoryTextRunChange>>

function executionResult(run: NativeRun): McpResult {
  const result = describe(run)
  if (result.candidate) return { state: 'candidate_ready', result }
  if (result.state === 'cancelled') return { state: 'cancelled', result }
  if (result.state === 'failed') return { state: 'failed', result }
  return { state: 'needs_verification', result }
}

export async function recoverMcpHistoryTextRun(owner: Owner, runId: number, operationId: string, change?: HistoryTextRunRecovery): Promise<McpResult | undefined> {
  const run = await readRun(owner, runId)
  if (change === undefined) return executionResult(run)
  const { action, sequence } = change
  if (action === 'stop') return undefined
  const operationFingerprint = await fingerprint(operationId)
  if (action === 'end') return run.snapshot.events.some(event => event.type === 'run.cancelled' && event.payload.operationFingerprint === operationFingerprint)
    ? { state: 'cancelled', result: describe(run) } : undefined
  const conversation = await readAgentEvents(run.channel.conversationId!, run.channel.scope)
  if (action === 'resume') {
    const proof = conversation.some(event => {
      if (event.kind !== 'task' || event.durableRunId !== runId) return false
      const payload = parseAgentEventPayload<{ operationFingerprint?: string; resumedFromSequence?: number }>(event, {})
      return payload.operationFingerprint === operationFingerprint && payload.resumedFromSequence === sequence
    })
    return proof && run.snapshot.projection.lastSequence > sequence ? executionResult(run) : undefined
  }
  const candidate = run.candidate
  if (!candidate) return undefined
  const decision = { edit: 'revised', adopt: 'adopted', reject: 'rejected' }[action]
  const proof = conversation.find(event => {
    if (event.kind !== (action === 'edit' ? 'task' : 'confirmation')) return false
    const payload = parseAgentEventPayload<{ operationFingerprint?: string; candidateEventId?: number; decision?: string }>(event, {})
    return payload.operationFingerprint === operationFingerprint && payload.candidateEventId === candidate.event.id && payload.decision === decision
  })
  if (!proof || (action === 'adopt' && !run.step?.adoptionHash)) return undefined
  const stored = parseAgentEventPayload<{ candidateHash?: string }>(proof, {})
  const result = { ...describe(run), action, authorEventId: proof.id!, appliedCandidateHash: stored.candidateHash ?? run.step?.candidateHash }
  if (action !== 'adopt') return { state: 'completed', result }
  const liveStateMatches = await historyTextCandidateMatchesBusinessV1({ scope: run.channel.scope, worldGroupId: run.channel.worldGroupId,
    snapshot: parseHistoryTextSnapshotV1(candidate.payload.baseSnapshot), draft: candidate.draft }).catch(() => false)
  return { state: 'committed', result: { ...result, liveStateMatches } }
}

export async function changeMcpHistoryTextRun(owner: Owner, auth: McpAuthorization, input: Change, prepared: HistoryTextRunChangeReview,
  model: Model | undefined, operationId: string,
): Promise<McpResult> {
  const { change } = input
  if (change.kind === 'stop') {
    const run = await readRun(owner, input.runId)
    const stopToken = masterCopilotStopTokenV1(run.channel.scopeKey, input.runId)
    await assertWorkspaceCommitAuthority(auth)
    // The original attempt may append progress while the author reviews the stop.
    if (run.candidate || !stopToken || stopToken !== prepared.stopToken || !stopMasterCopilotV1(run.channel.scopeKey, stopToken)) throw changed()
    return { state: 'completed', result: { runId: input.runId, requested: 'stop' } }
  }
  const { run } = await readChange(owner, input)
  const { channel } = run
  await assertWorkspaceCommitAuthority(auth)
  return withHistoryRun(channel, auth, async (signal, bindRun) => {
    const current = (await readChange(owner, input)).run
    const scope = current.channel.scope
    const assertCommitAuthority = writer(auth)
    const operationFingerprint = await fingerprint(operationId)
    if (change.kind === 'end') {
      await appendAgentRunEventV1({ scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence, type: 'run.cancelled',
        payload: { reason: 'author-ended-history-drafting', operationFingerprint }, assertCommitAuthority })
    } else if (change.kind === 'resume') {
      bindRun(input.runId)
      const assertMayDispatch = async () => { signal.throwIfAborted(); await assertWorkspaceCommitAuthority(auth); await assertMcpModelUnchanged(model) }
      await assertMayDispatch()
      await runMasterWithWorldviewV2({ scope, worldGroupId: channel.worldGroupId, runId: input.runId, signal, authority: { assertMayDispatch } })
      await appendAgentEvent({ scope, projectId: scope.projectId, conversationId: channel.conversationId!, durableRunId: input.runId, kind: 'task',
        content: '作者从原有检查点恢复了历史任务。', payload: { operationFingerprint, resumedFromSequence: input.expectedLastSequence },
        authority: { assertCommitAuthority } })
    } else {
      const candidateEventId = current.candidate!.event.id!
      const conversationId = current.channel.conversationId!
      if (readVisibleCandidateDraft(`${channel.scopeKey}:conversation:${conversationId}:candidate:${candidateEventId}`)) throw changed()
      const external: MasterAgentCandidateAuthorityV1 = { candidateHash: change.candidateHash,
        expectedLastSequence: input.expectedLastSequence, operationFingerprint, assertCommitAuthority }
      const ref = { scope, worldGroupId: channel.worldGroupId, runId: input.runId, candidateEventId, external }
      if (change.kind === 'edit') {
        await updateAgentEventCandidate(candidateEventId, scope.projectId, change.draft, scope, {
          revisionProof: { expectedCandidateHash: change.candidateHash, expectedLastSequence: input.expectedLastSequence,
            assertCommitAuthority, async recordRevision(candidateHash) {
              await appendAgentEvent({ scope, projectId: scope.projectId, conversationId, durableRunId: input.runId, kind: 'task',
                content: '作者已编辑原历史候选。', payload: { candidateEventId, decision: 'revised', operationFingerprint, candidateHash } })
            } },
        })
      } else if (change.kind === 'reject') await rejectMasterWithWorldviewV2(ref)
      else {
        await adoptMasterWithWorldviewV2(ref)
        await verifyMasterWithWorldviewV2({ scope, runId: input.runId })
      }
    }
    await assertWorkspaceCommitAuthority(auth)
    return await recoverMcpHistoryTextRun(owner, input.runId, operationId, { action: change.kind, sequence: input.expectedLastSequence })
      ?? { state: 'needs_verification' }
  })
}
