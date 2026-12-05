import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { usePromptStore } from '../../stores/prompt'
import { flushCandidateDraftsV1 } from '../agent/candidate-draft-coordinator'
import { getOrCreateAgentConversation, MASTER_AUTHOR_CONVERSATION_PURPOSE, readActiveAgentConversationV1, readAgentEvents,
  WORLD_HISTORY_MASTER_PURPOSE_V1 } from '../agent/conversation-channel'
import { appendAgentEvent, updateAgentEventCandidate } from '../agent/conversations'
import { assertHistoryEventCandidateReadyV1, historyEventModelCategoryV1 } from '../agent/history-events-copilot'
import { assertHistoryTextCandidateReadyV1, HISTORY_TEXT_LABELS_V1, HISTORY_TEXT_MODEL_CATEGORY_V1, historyTextCandidateMatchesBusinessV1,
  historyTextPromptModuleV1, parseHistoryTextOutputV1, parseHistoryTextSnapshotV1, type HistoryTextRequestV1 } from '../agent/history-text-copilot'
import { masterConversationPendingCandidatesV1, prepareMasterConversationExecutionV1, recordMasterConversationRequestV1 } from '../agent/master-conversation-workflow'
import { bindMasterCopilotStopV1, claimMasterCopilotScope, isMasterCopilotScopeBusy, masterCopilotAuthorScopeKeyV1,
  masterCopilotStopTokenV1, readVisibleCandidateDraft, releaseMasterCopilotScope, stopMasterCopilotV1 } from '../agent/master-copilot-session'
import { createMasterAgentPlan, type PinnedMasterAgentTaskV1 } from '../agent/orchestrator'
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
import { parseHistoryEventCreationSnapshotV1, readHistoryEventCreationResultsV1 } from '../history/event-creation-adoption'
import { parseHistoryEventCandidatesV1, type HistoryEventCreationRequestV1 } from '../history/event-creation-contract'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { parseAgentEventPayload, type AgentRunContract } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { getMcpHistoryAuthorScope, getMcpHistoryPartition } from './history'
import { describeMcpHistoryEventReferences, prepareMcpHistoryEventTask, readMcpHistoryEventSource, staleHistoryEvents,
  type McpHistoryEventReference } from './history-event-authoring'
import { assertMcpHistoryKeywordCandidateReady, describeHistoryKeywordRun, historyKeywordRunMetadata, historyKeywordRunRequest,
  isHistoryKeywordSkill, keywordCandidateReferences, prepareMcpHistoryKeywordTask, readMcpHistoryKeywordResult,
  readMcpHistoryKeywordSource, staleHistoryKeywordSource, validateMcpHistoryKeywordDraft, type HistoryKeywordRunMode,
  type HistoryKeywordRunRequest, type McpHistoryKeywordReference } from './history-keyword-authoring'
import { readMcpHistoryTextSource, staleHistoryText } from './history-text'
import { assertMcpModelUnchanged, captureMcpModel } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Status = McpToolArguments['storyforge_history_text_run_status']['target']
type TextStart = McpToolArguments['storyforge_history_text_run_start']
type Start = TextStart | McpToolArguments['storyforge_history_event_run_start'] | McpToolArguments['storyforge_history_keyword_run_start']
type Read = McpToolArguments['storyforge_history_text_run_read']
type Change = McpToolArguments['storyforge_history_text_run_change']
type Model = Awaited<ReturnType<typeof captureMcpModel>>
export type HistoryRunRecovery = { action: Change['change']['kind']; sequence: number }
export type HistoryRunKind = 'text' | 'event' | 'keyword'
type RunRequest = { kind: 'text'; request: HistoryTextRequestV1 } | { kind: 'event'; request: HistoryEventCreationRequestV1 }
  | { kind: 'keyword'; request: HistoryKeywordRunRequest }
const textSkill = 'world-origin.history-text'
const openStates = ['planned', 'running', 'paused', 'recovering', 'awaiting_confirmation', 'verifying']
const interruptibleStates = ['planned', 'running', 'paused', 'recovering']
const changed = () => new McpActionError('conflict', 'The native history run or author draft changed. Review its current state again.')
const operationFingerprintKeys = { text: 'historyTextOperation', event: 'historyEventOperation', keyword: 'historyKeywordOperation' }
const fingerprint = (operationId: string, kind: HistoryRunKind) => hashCanonicalValue({ [operationFingerprintKeys[kind]]: operationId })

export type McpHistoryRunReview = {
  action: 'start' | 'candidate' | 'response' | Change['change']['kind']
  label: string
  group?: string
  mode: HistoryTextRequestV1['mode'] | HistoryEventCreationRequestV1['mode'] | HistoryKeywordRunMode
  kind: HistoryRunKind
  text?: string
  template?: string
  prompt?: Start['prompt']
  runId?: number
  count?: number
  references?: (McpHistoryEventReference | McpHistoryKeywordReference)[]
}

function historySkillKind(skillId: string | undefined): HistoryRunKind | undefined {
  if (skillId === textSkill) return 'text'
  if (skillId === 'world-origin.history-events' || skillId === 'world-origin.history-event-refine') return 'event'
  if (isHistoryKeywordSkill(skillId)) return 'keyword'
}

function historyContractKind(contract: AgentRunContract) {
  const tasks = contract.executionBindings?.filter(binding => binding.stepId.startsWith('master:'))
  return isMasterAgentRunWorkflowKindV1(contract.workflowKind) && tasks?.length === 1 ? historySkillKind(tasks[0].skillId) : undefined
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

async function channelRuns({ scope, conversationId, worldGroupId }: Channel, kind?: HistoryRunKind, beforeRunId = Infinity) {
  if (conversationId === undefined) return []
  const rows = await db.agentRuns.where('conversationId').equals(conversationId).toArray()
  return rows.filter(row => {
    if (row.id === undefined || row.id >= beforeRunId || row.projectId !== scope.projectId || (row.worldGroupId ?? null) !== worldGroupId) return false
    if (scope.workId === undefined ? row.worldId !== scope.worldId || row.workId != null : row.workId !== scope.workId) return false
    try {
      const nativeKind = historyContractKind(parseAgentRunContract(JSON.parse(row.contractJson)))
      return nativeKind !== undefined && (kind === undefined || nativeKind === kind)
    } catch { return false }
  }).sort((left, right) => right.id! - left.id!)
}

async function readRun(owner: Owner, kind: HistoryRunKind, runId: number, expectedLastSequence?: number) {
  const scope = getMcpHistoryAuthorScope(owner)
  const identity = await readAgentRunV1(scope, runId).catch(() => { throw mcpUnavailable() })
  if (historyContractKind(identity.contract) !== kind) throw mcpUnavailable()
  const channel = await channelFor(owner, identity.run.worldGroupId ?? null)
  if (channel.conversationId === undefined || identity.run.conversationId !== channel.conversationId) throw mcpUnavailable()
  const { snapshot, candidates, plan } = await restoreMasterAgentCandidatesV1({ scope, runId })
  const task = plan.tasks[0]
  if (plan.tasks.length !== 1 || historySkillKind(task.skillId) !== kind) throw mcpUnavailable()
  const selection = selectRunRequest(kind, task)
  if (!selection) throw mcpUnavailable()
  if (expectedLastSequence !== undefined && snapshot.projection.lastSequence !== expectedLastSequence) throw changed()
  const step = snapshot.projection.steps['master:' + task.id]
  const candidate = candidates.find(item => item.event.id && item.payload.candidateHash === step?.candidateHash)
  return { snapshot, candidate, channel, step, selection }
}

type NativeRun = Awaited<ReturnType<typeof readRun>>

function selectRunRequest(kind: HistoryRunKind, task: Parameters<typeof historyKeywordRunRequest>[0]): RunRequest | undefined {
  if (kind === 'text' && task.historyTextRequest) return { kind, request: task.historyTextRequest }
  if (kind === 'event' && task.historyEventRequest) return { kind, request: task.historyEventRequest }
  if (kind === 'keyword') {
    const request = historyKeywordRunRequest(task)
    if (request) return { kind, request }
  }
}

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

function describeRequest(selection: RunRequest) {
  switch (selection.kind) {
    case 'text': return { field: selection.request.field, mode: selection.request.mode }
    case 'event': return { mode: selection.request.mode, count: selection.request.draftIds.length, anchorIds: selection.request.anchorIds,
      targetId: selection.request.targetId, fields: selection.request.fields }
    case 'keyword': return describeHistoryKeywordRun(selection.request)
  }
}

function describe(run: NativeRun) {
  const { snapshot, candidate, step, channel, selection } = run
  return { runId: snapshot.run.id, state: snapshot.projection.state, lastSequence: snapshot.projection.lastSequence,
    ...describeRequest(selection), worldGroupId: channel.worldGroupId, group: channel.groupName ?? null,
    authorOwner: channel.scope.workId === undefined ? 'world' : 'work', receiptHash: snapshot.projection.terminalReceiptHash ?? null,
    candidate: candidate && step ? { eventId: candidate.event.id!, hash: step.candidateHash!, state: step.status,
      confirmation: step.confirmation ?? null, adoptionHash: step.adoptionHash ?? null } : null,
    responses: responseArtifacts(snapshot), unknownResponse: unknownResponse(snapshot),
    canStop: !candidate && interruptibleStates.includes(snapshot.projection.state) && !!masterCopilotStopTokenV1(channel.scopeKey, snapshot.run.id) }
}

export async function describeMcpHistoryRun(owner: Owner, kind: HistoryRunKind, target: Status) {
  if ('runId' in target) return describe(await readRun(owner, kind, target.runId))
  const channel = await channelFor(owner, target.worldGroupId ?? null)
  const rows = await channelRuns(channel, kind, target.beforeRunId)
  const page = rows.slice(0, 25)
  return { worldGroupId: channel.worldGroupId, group: channel.groupName ?? null,
    runs: page.map(row => ({ runId: row.id!, state: row.status, lastSequence: row.lastSequence, updatedAt: row.updatedAt })),
    nextBeforeRunId: rows.length > page.length ? page[page.length - 1].id! : null }
}

async function readStartSource(owner: Owner, input: Start) {
  const group = input.worldGroupId ?? null
  if ('keywordTask' in input) {
    const keywordId = input.keywordTask.kind === 'refine' ? input.keywordTask.keywordId : undefined
    const source = await readMcpHistoryKeywordSource(owner, group, keywordId)
    if (source.revision !== input.expectedRevision) throw staleHistoryKeywordSource()
    return { kind: 'keyword' as const, input, source }
  }
  if ('generation' in input) {
    const source = await readMcpHistoryEventSource(owner, group)
    if (source.revision !== input.expectedRevision) throw staleHistoryEvents()
    return { kind: 'event' as const, input, source }
  }
  const source = await readMcpHistoryTextSource(owner, group)
  if (source.revision !== input.expectedRevision) throw staleHistoryText()
  return { kind: 'text' as const, input, source }
}

async function readSource(owner: Owner, input: Start) {
  const selected = await readStartSource(owner, input)
  const channel = await channelFor(owner, selected.source.partition.worldGroupId)
  const events = channel.conversationId === undefined ? [] : await readAgentEvents(channel.conversationId, channel.scope)
  if (masterConversationPendingCandidatesV1(events).length || (await channelRuns(channel)).some(row => openStates.includes(row.status))) {
    throw new McpActionError('conflict', 'Resolve the original history run or pending candidate before starting another.')
  }
  return { selected, channel, head: events[events.length - 1]?.sequence ?? 0 }
}

function prepareTextTask(input: TextStart) {
  const fieldLabel = HISTORY_TEXT_LABELS_V1[input.field]
  const instruction = input.instruction?.trim() || '保持已确认世界约束；空白可从幻想设想起步。'
  const task: PinnedMasterAgentTaskV1 = { id: `history-${crypto.randomUUID()}`, agentId: 'world-origin', skillId: textSkill,
    instruction: `只创作${fieldLabel}。${instruction}`, historyTextRequest: { field: input.field, mode: input.mode },
    promptExecution: { version: 1, moduleKey: historyTextPromptModuleV1(input.field), ...input.prompt } }
  return { task, label: fieldLabel, mode: input.mode, text: instruction, modelCategory: HISTORY_TEXT_MODEL_CATEGORY_V1,
    authorRequest: `起草${fieldLabel}，等待我确认。${input.instruction ?? ''}` }
}

export async function prepareMcpHistoryRunStart(owner: Owner, input: Start) {
  const { selected, channel, head } = await readSource(owner, input)
  if (isMasterCopilotScopeBusy(channel.scopeKey)) throw changed()
  let setup
  try {
    switch (selected.kind) {
      case 'text': setup = prepareTextTask(selected.input); break
      case 'event': setup = prepareMcpHistoryEventTask(selected.input, selected.source); break
      case 'keyword': setup = await prepareMcpHistoryKeywordTask(selected.input, selected.source); break
    }
  }
  catch (error) {
    if (error instanceof McpActionError) throw error
    throw new McpActionError('invalid_input', error instanceof Error ? error.message : 'The native history request is invalid.')
  }
  const { config } = resolveRequestConfig(useAIConfigStore.getState().config, { category: setup.modelCategory })
  if (!isAIConfigReady(config)) throw new McpActionError('conflict', 'Set a model for history drafting in StoryForge.')
  if (!usePromptStore.getState().loaded) await usePromptStore.getState().init()
  const plan = await createMasterAgentPlan({ projectId: channel.scope.projectId, scope: channel.scope, worldGroupId: channel.worldGroupId,
    conversationId: channel.conversationId, request: setup.authorRequest, pinnedTask: setup.task }).catch(error => {
    throw new McpActionError('invalid_input', error instanceof Error ? error.message : 'The native history prompt is invalid.')
  })
  const review: McpHistoryRunReview = { action: 'start', kind: selected.kind, label: setup.label, mode: setup.mode, group: channel.groupName,
    text: setup.text, template: plan.tasks[0]?.promptExecution?.template.name, prompt: input.prompt,
    ...('references' in setup && { references: setup.references }), ...('count' in setup && { count: setup.count }) }
  return { kind: selected.kind, channel, head, plan, request: setup.authorRequest, modelCategory: setup.modelCategory, review }
}

export type HistoryRunStartReview = Awaited<ReturnType<typeof prepareMcpHistoryRunStart>>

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

export async function startMcpHistoryRun(owner: Owner, auth: McpAuthorization, input: Start, prepared: HistoryRunStartReview,
  model: Model | undefined, operationId: string, onRunPrepared: (runId: number) => Promise<void>,
): Promise<McpResult> {
  return withHistoryRun(prepared.channel, auth, async (signal, bindRun) => {
    const { channel, head } = await readSource(owner, input)
    if (channel.conversationId !== prepared.channel.conversationId || head !== prepared.head) throw changed()
    const assertMayDispatch = async () => {
      signal.throwIfAborted()
      await assertWorkspaceCommitAuthority(auth)
      await assertMcpModelUnchanged(model)
      await readStartSource(owner, input)
    }
    await assertMayDispatch()
    const assertCommitAuthority = writer(auth)
    const conversation = await getOrCreateAgentConversation({ ...channel, projectId: channel.scope.projectId, assertCommitAuthority })
    const target = { ...channel, projectId: channel.scope.projectId, conversationId: conversation.id! }
    const operationFingerprint = await fingerprint(operationId, prepared.kind)
    const request = await recordMasterConversationRequestV1(target, prepared.request, { assertCommitAuthority, expectedLastSequence: head }, operationFingerprint)
    const plan = await prepareMasterConversationExecutionV1(target, prepared.plan, { confirmed: false, operationFingerprint,
      authority: { assertCommitAuthority, expectedLastSequence: request.sequence } })
    const execution = await runMasterWithWorldviewV2({ ...target, plan, signal, authority: {
      assertMayDispatch, async onRunPrepared(runId) { bindRun(runId); await onRunPrepared(runId) },
    } })
    await assertWorkspaceCommitAuthority(auth)
    return executionResult(await readRun(owner, prepared.kind, execution.runId))
  })
}

function runReview(run: NativeRun, action: McpHistoryRunReview['action'], text?: string): McpHistoryRunReview {
  const { selection, candidate } = run
  const review = { action, kind: selection.kind, group: run.channel.groupName, runId: run.snapshot.run.id, text }
  switch (selection.kind) {
    case 'text': return { ...review, label: HISTORY_TEXT_LABELS_V1[selection.request.field], mode: selection.request.mode }
    case 'event': {
      const snapshot = candidate ? parseHistoryEventCreationSnapshotV1(candidate.payload.baseSnapshot) : undefined
      return { ...review, label: selection.request.mode === 'refine' ? '完善已有历史事件' : '历史事件候选', mode: selection.request.mode,
        references: snapshot ? describeMcpHistoryEventReferences(snapshot.request, snapshot.baseline.events) : undefined }
    }
    case 'keyword': return { ...review, label: historyKeywordRunMetadata(selection.request).label, mode: describeHistoryKeywordRun(selection.request).mode,
      references: candidate ? keywordCandidateReferences(selection.request, candidate.payload.baseSnapshot) : undefined }
  }
}

export async function readMcpHistoryRunPart(owner: Owner, kind: HistoryRunKind, input: Read) {
  const run = await readRun(owner, kind, input.runId, input.expectedLastSequence)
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

async function readChange(owner: Owner, kind: HistoryRunKind, input: Change) {
  const run = await readRun(owner, kind, input.runId, input.expectedLastSequence)
  const { change } = input
  if ('candidateHash' in change) {
    if (!run.candidate || run.step?.candidateHash !== change.candidateHash
      || (run.step.status !== 'awaiting_confirmation' && !(change.kind === 'reject' && run.step.status === 'stale'))) throw changed()
    if (change.kind === 'edit') {
      if (change.draft === run.candidate.draft) throw new McpActionError('invalid_input', 'Enter a changed history candidate.')
      try {
        if (run.selection.kind === 'event') parseHistoryEventCandidatesV1(change.draft, run.selection.request)
        else if (run.selection.kind === 'keyword') validateMcpHistoryKeywordDraft(run.selection.request, change.draft)
        else parseHistoryTextOutputV1(change.draft, run.selection.request)
      } catch { throw new McpActionError('invalid_input', 'Supply the original history candidate JSON fields and identities.') }
    }
    if (change.kind === 'adopt') {
      const { baseSnapshot } = run.candidate.payload
      const entry = { scope: run.channel.scope, worldGroupId: run.channel.worldGroupId, draft: run.candidate.draft }
      try {
        if (run.selection.kind === 'event') await assertHistoryEventCandidateReadyV1({ ...entry, snapshot: parseHistoryEventCreationSnapshotV1(baseSnapshot) })
        else if (run.selection.kind === 'keyword') await assertMcpHistoryKeywordCandidateReady(run.selection.request, entry, baseSnapshot)
        else await assertHistoryTextCandidateReadyV1({ ...entry, snapshot: parseHistoryTextSnapshotV1(baseSnapshot) })
      } catch (error) { throw new McpActionError('conflict', error instanceof Error ? error.message : changed().message) }
    }
    return { run, review: runReview(run, change.kind, change.kind === 'edit' ? change.draft : run.candidate.draft), stopToken: undefined }
  }
  if (run.candidate || !interruptibleStates.includes(run.snapshot.projection.state)) throw changed()
  const stopToken = change.kind === 'stop' ? masterCopilotStopTokenV1(run.channel.scopeKey, input.runId) : undefined
  if (change.kind === 'stop' && !stopToken) throw changed()
  if (change.kind === 'resume' && (unknownResponse(run.snapshot)
    || await findResumableMasterAgentRunV1({ scope: run.channel.scope, conversationId: run.channel.conversationId! }) !== input.runId)) {
    throw new McpActionError('conflict', 'The original model request cannot be safely resumed. Check the run evidence or end it.')
  }
  return { run, stopToken, review: runReview(run, change.kind) }
}

export async function prepareMcpHistoryRunChange(owner: Owner, kind: HistoryRunKind, input: Change) {
  const { run, stopToken, review } = await readChange(owner, kind, input)
  if (input.change.kind !== 'stop' && isMasterCopilotScopeBusy(run.channel.scopeKey)) throw changed()
  const modelCategory = input.change.kind === 'resume' ? historyRunModelCategory(run.selection) : undefined
  return { review, stopToken, modelCategory }
}

function historyRunModelCategory(selection: RunRequest) {
  switch (selection.kind) {
    case 'text': return HISTORY_TEXT_MODEL_CATEGORY_V1
    case 'event': return historyEventModelCategoryV1(selection.request.mode)
    case 'keyword': return historyKeywordRunMetadata(selection.request).modelCategory
  }
}

export type HistoryRunChangeReview = Awaited<ReturnType<typeof prepareMcpHistoryRunChange>>

function executionResult(run: NativeRun): McpResult {
  const result = describe(run)
  if (result.candidate) return { state: 'candidate_ready', result }
  if (result.state === 'cancelled') return { state: 'cancelled', result }
  if (result.state === 'failed') return { state: 'failed', result }
  return { state: 'needs_verification', result }
}

export async function recoverMcpHistoryRun(owner: Owner, kind: HistoryRunKind, runId: number, operationId: string, change?: HistoryRunRecovery): Promise<McpResult | undefined> {
  const run = await readRun(owner, kind, runId)
  if (change === undefined) return executionResult(run)
  const { action, sequence } = change
  const operationFingerprint = await fingerprint(operationId, kind)
  if (action === 'stop') {
    const cancellation = run.snapshot.events.find(event => event.type === 'run.cancelled' && event.sequence > sequence
      && event.payload.reason === 'master_agent_aborted' && event.payload.operationFingerprint === operationFingerprint)
    if (cancellation) return { state: 'completed', result: { runId, requested: 'stop', state: 'cancelled', cancellationSequence: cancellation.sequence,
      unknownResponse: unknownResponse(run.snapshot) } }
    if (run.candidate) return { state: 'conflict', message: 'The original candidate became ready before a matching cancellation was recorded.', result: describe(run) }
    return undefined
  }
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
  if (run.selection.kind === 'event') {
    const snapshot = parseHistoryEventCreationSnapshotV1(candidate.payload.baseSnapshot)
    const selected = parseHistoryEventCandidatesV1(candidate.draft, snapshot.request)
    const events = await readHistoryEventCreationResultsV1(snapshot, selected).catch(() => null)
    return { state: 'committed', result: { ...result, liveStateMatches: events !== null, events: events ?? [] } }
  }
  if (run.selection.kind === 'keyword') {
    const readback = await readMcpHistoryKeywordResult(run.selection.request, candidate.payload.baseSnapshot, candidate.draft)
    return { state: 'committed', result: { ...result, ...readback } }
  }
  const liveStateMatches = await historyTextCandidateMatchesBusinessV1({ scope: run.channel.scope, worldGroupId: run.channel.worldGroupId,
    snapshot: parseHistoryTextSnapshotV1(candidate.payload.baseSnapshot), draft: candidate.draft }).catch(() => false)
  return { state: 'committed', result: { ...result, liveStateMatches } }
}

export async function changeMcpHistoryRun(owner: Owner, auth: McpAuthorization, kind: HistoryRunKind, input: Change, prepared: HistoryRunChangeReview,
  model: Model | undefined, operationId: string,
): Promise<McpResult> {
  const { change } = input
  if (change.kind === 'stop') {
    const operationFingerprint = await fingerprint(operationId, kind)
    const run = await readRun(owner, kind, input.runId)
    const stopToken = masterCopilotStopTokenV1(run.channel.scopeKey, input.runId)
    await assertWorkspaceCommitAuthority(auth)
    // The original attempt may append progress while the author reviews the stop.
    if (run.candidate || !stopToken || stopToken !== prepared.stopToken
      || !stopMasterCopilotV1(run.channel.scopeKey, stopToken, operationFingerprint)) throw changed()
    return { state: 'needs_verification', message: 'The stop was requested. Check this operation for the original run’s cancellation.',
      result: { runId: input.runId, requested: 'stop' } }
  }
  const { run } = await readChange(owner, kind, input)
  const { channel } = run
  await assertWorkspaceCommitAuthority(auth)
  return withHistoryRun(channel, auth, async (signal, bindRun) => {
    const current = (await readChange(owner, kind, input)).run
    const scope = current.channel.scope
    const assertCommitAuthority = writer(auth)
    const operationFingerprint = await fingerprint(operationId, kind)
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
    return await recoverMcpHistoryRun(owner, kind, input.runId, operationId, { action: change.kind, sequence: input.expectedLastSequence })
      ?? { state: 'needs_verification' }
  })
}
